addEventListener("fetch", event => {
  event.respondWith(handleRequest(event.request));
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

// Montpellier (TAM) : flux GTFS-RT bruts en protobuf. Depuis fin 2026 la TaM
// publie sur gtfsproxy.e-tam.fr (urbain et suburbain fusionnés, dossier COMMON) ;
// les anciennes URL data.montpellier3m.fr/GTFS/Urbain renvoient 404.
// Nîmes (Tango) : version corrigée de bus-tracker.fr, déjà exposée en JSON.
// liO Occitanie : cars interurbains régionaux (13 départements, dont le 66 —
// Pyrénées-Orientales — qui dessert Perpignan). Flux protobuf standard.
const ENDPOINTS = {
  "vehicle":              { url: "https://gtfsproxy.e-tam.fr/COMMON/VehiclePosition.pb", type: "application/octet-stream" },
  "tripupdate":           { url: "https://gtfsproxy.e-tam.fr/COMMON/TripUpdate.pb",     type: "application/octet-stream" },
  "nimes-vehicle":        { url: "https://gtfs.bus-tracker.fr/gtfs-rt/tango/vehicle-positions?format=json", type: "application/json" },
  "nimes-tripupdate":     { url: "https://gtfs.bus-tracker.fr/gtfs-rt/tango/trip-updates?format=json",       type: "application/json" },
  // Sankéo (Perpignan) : flux Zenbus des lignes SCOLAIRES (positions, trip updates,
  // alertes dans un seul FeedMessage). Les lignes régulières n'ont toujours que des
  // trip updates Mecatran, sans positions GPS.
  "perpignan-vehicle":    { url: "https://zenbus.net/gtfs/rt/poll.proto?src=true&dataset=sankeo-scolaire", type: "application/octet-stream" },
  "lio-vehicle":          { url: "https://lio.2cloud.app/api/gtfsrt/2.0/vehiclepositions/LIO65-6765-2617-7480/bin", type: "application/octet-stream" },
};

async function handleRequest(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: CORS });
  }

  const url = new URL(request.url);
  const feed = url.searchParams.get("feed") || "vehicle";
  const target = ENDPOINTS[feed] || ENDPOINTS["vehicle"];

  try {
    const response = await fetch(target.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; WimT/1.0)" },
    });
    let body = await response.arrayBuffer();
    const headers = {
      ...CORS,
      "Content-Type": target.type,
      "Cache-Control": "no-cache",
      "Vary": "Accept-Encoding",
    };
    // Compression gzip : Cloudflare ne compresse pas de lui-même le type
    // application/octet-stream des flux GTFS-RT (TripUpdate TaM : 174 Ko
    // envoyés à chaque appel, 49 Ko en gzip). Le navigateur décompresse
    // tout seul ; le contenu reçu par l'appli est identique.
    const acceptsGzip = /\bgzip\b/.test(request.headers.get("Accept-Encoding") || "");
    if (acceptsGzip && response.status === 200 && body.byteLength > 1024) {
      body = await new Response(
        new Blob([body]).stream().pipeThrough(new CompressionStream("gzip"))
      ).arrayBuffer();
      headers["Content-Encoding"] = "gzip";
    }
    return new Response(body, {
      status: response.status,
      headers,
      // Corps déjà compressé : Cloudflare ne doit pas le réencoder.
      encodeBody: headers["Content-Encoding"] ? "manual" : "automatic",
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
}

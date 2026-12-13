import { useState, useEffect } from "react";
import protobuf from "protobufjs";
import { Logo, BoardSkeleton } from "./ui";
import { BASE } from "../base.js";

// Tente de charger les stats live depuis le proxy Cloudflare
// On réutilise la même URL que useVehicles
const GTFS_RT_URL = import.meta.env.VITE_GTFS_RT_URL || "https://wimt-proxy.drivedemerde.workers.dev";

async function fetchStats() {
  const [routesText, protoText] = await Promise.all([
    fetch(`${BASE}routes.txt`).then(r => r.text()),
    fetch(`${BASE}gtfs-realtime.proto`).then(r => r.text()),
  ]);

  // Parse routes pour avoir les couleurs et types
  const routeMap = new Map();
  // Lecture par nom de colonne : l'ordre des colonnes de routes.txt change
  // d'un export TaM à l'autre.
  const [header, ...rows] = routesText.replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n");
  const col = Object.fromEntries(header.split(",").map((h, i) => [h.trim(), i]));
  rows.forEach(line => {
    if (!line.trim()) return;
    const cols = line.split(",");
    routeMap.set(cols[col.route_id]?.trim(), {
      short_name: cols[col.route_short_name]?.trim() || "?",
      type: parseInt(cols[col.route_type]) || 3,
      color: cols[col.route_color]?.trim() || "0074c9",
    });
  });

  const root = protobuf.parse(protoText).root;
  const FeedMessage = root.lookupType("transit_realtime.FeedMessage");

  const buf = await fetch(GTFS_RT_URL).then(r => r.arrayBuffer());
  const msg = FeedMessage.decode(new Uint8Array(buf));

  let trams = 0, brt = 0, bus = 0;
  const lignesActives = new Set();

  msg.entity.forEach(e => {
    if (!e.vehicle?.position) return;
    const rid = (e.vehicle.trip?.routeId || "").replace(/^.*:/, "").trim();
    const route = routeMap.get(rid);
    if (!route) return;
    const name = route.short_name.toUpperCase();
    lignesActives.add(name);
    if (name === "A") brt++;
    else if (route.type === 0 || ["1","2","3","4","5"].includes(name)) trams++;
    else bus++;
  });

  return { trams, brt, bus, lignes: lignesActives.size };
}

export default function SplashScreen({ onEnter }) {

  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [dots, setDots]       = useState("");

  // Animation des points de chargement
  useEffect(() => {
    const id = setInterval(() => setDots(d => d.length >= 3 ? "" : d + "."), 400);
    return () => clearInterval(id);
  }, []);

  // Fetch des stats en arrière-plan
  useEffect(() => {
    fetchStats()
      .then(s => { setStats(s); setLoading(false); })
      .catch(() => { setStats(null); setLoading(false); });
  }, []);

  // Animation d'entrée
  const [visible, setVisible] = useState(false);
  useEffect(() => { requestAnimationFrame(() => setVisible(true)); }, []);

  const handleEnter = () => {
    setVisible(false);
    setTimeout(onEnter, 300);
  };

  return (
    <div className={`splash${visible ? " is-visible" : ""}`}>
      <div className="splash-inner">

        <div className="splash-brand">
          <Logo size="lg" />
          <div>
            <h1>WimT</h1>
            <div className="kicker">Where is my TaM</div>
          </div>
        </div>

        <div className="board" aria-live="polite">
          {loading ? (
            <BoardSkeleton rows={["Trams", "BusTram", "Bus"]} />
          ) : stats === null ? (
            <div className="board-msg">
              <span className="dot is-late" aria-hidden="true" />
              <span><strong>Réseau inaccessible</strong>Le flux temps réel ne répond pas.</span>
            </div>
          ) : (
            <>
              <div className="board-head">
                <span className="dot is-ok" aria-hidden="true" />
                En service
                <span className="mono">{stats.lignes} ligne{stats.lignes > 1 ? "s" : ""}</span>
              </div>
              {[
                { type: "tram",    label: "Trams",   value: stats.trams },
                { type: "bustram", label: "BusTram", value: stats.brt },
                { type: "bus",     label: "Bus",     value: stats.bus },
              ].map(({ type, label, value }) => (
                <div key={type} className="board-row">
                  <span className={`ttag ttag--${type}`}>{label}</span>
                  <span className="mono">{value}</span>
                </div>
              ))}
            </>
          )}
        </div>

        <button type="button" className="btn btn--signal" onClick={handleEnter} disabled={loading}>
          {loading ? `Chargement${dots}` : "Ouvrir la carte"}
        </button>

        <div className="splash-src">Open data TaM · Montpellier Méditerranée Métropole</div>
      </div>
    </div>
  );
}

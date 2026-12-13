import { useState, useEffect, useMemo } from "react";
import { loadGtfsData } from "../hooks/useNextStop.js";
import { formatDelay } from "../lib/formatDelay.js";
import { Icon, LineBadge, typeLabel } from "./ui";

// ─── LineDrawer ─────────────────────────────────────────────────────────────
// Panneau ouvert par un clic sur le tracé d'une ligne sur la carte : thermomètre
// vertical (tous les arrêts de la ligne, empilés) avec les véhicules en
// service positionnés dessus. Cliquer un arrêt ouvre StopDetail à sa droite
// (géré par le parent via onOpenStop).
//
// Props:
//   dataBase     : "" | "nimes/" | "lio/" ...
//   line         : { short_name, color, type } — la ligne cliquée
//   vehicules    : véhicules du réseau (filtrés ici sur la ligne)
//   nextStops    : Map<vehicleId, nextStopInfo> (cf. useNextStop)
//   selectedVehicle / onVehicleClick(v) : clic sur un véhicule du thermomètre = centrage carte
//   onOpenStop(stopId, name, lat, lon, type) : ouvre l'arrêt dans le panneau suivant
//   onClose()

function distKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Fraction de position [0..1] d'un véhicule dans la séquence d'arrêts (même
// logique que ThermometresPanel, réutilisée ici à la verticale).
function vehicleProgress(ns, seqLen) {
  if (!ns || seqLen < 2) return -1;
  const { seqIndex, fullSequence, isAtStop, distM } = ns;
  const total = seqLen - 1;
  if (isAtStop) return seqIndex / total;
  if (seqIndex > 0 && seqIndex < fullSequence.length) {
    const prev = fullSequence[seqIndex - 1];
    const next = fullSequence[seqIndex];
    const d = distKm(prev.lat, prev.lon, next.lat, next.lon);
    const frac = d > 0 ? Math.min(1, Math.max(0, 1 - (distM / 1000) / d)) : 0.5;
    return (seqIndex - 1 + frac) / total;
  }
  return seqIndex / total;
}

export default function LineDrawer({ dataBase = "", line, vehicules = [], nextStops = new Map(), delays, selectedVehicle, onVehicleClick, onOpenStop, onClose }) {
  const [gtfsData, setGtfsData] = useState(null);
  const [dir, setDir] = useState("0");

  useEffect(() => { loadGtfsData(dataBase).then(setGtfsData); }, [dataBase]);

  // Revenir à la direction "0" à chaque nouvelle ligne cliquée
  useEffect(() => { setDir("0"); }, [line?.short_name]);

  const lineVehicles = useMemo(
    () => vehicules.filter(v => v.route_short_name === line?.short_name),
    [vehicules, line]
  );

  const routeData = gtfsData && line ? gtfsData[line.short_name] : null;
  const dirsAvailable = useMemo(() => {
    if (!routeData) return [];
    return ["0", "1"].filter(d => (routeData.traces?.[d]?.length || 0) > 1);
  }, [routeData]);

  const sequence = routeData?.traces?.[dir] || [];

  const headsign = useMemo(() => {
    const v = lineVehicles.find(v => String(v.direction_id) === dir);
    if (v) return v.headsign;
    return sequence.length ? sequence[sequence.length - 1].name : "";
  }, [lineVehicles, dir, sequence]);

  const positioned = useMemo(() => {
    const dirVehicles = lineVehicles.filter(v => String(v.direction_id) === dir);
    return dirVehicles
      .map(v => ({ v, ns: nextStops.get(v.id), progress: vehicleProgress(nextStops.get(v.id), sequence.length) }))
      .filter(x => x.progress >= 0)
      .sort((a, b) => a.progress - b.progress);
  }, [lineVehicles, dir, nextStops, sequence.length]);

  if (!line) return null;

  const color = `#${line.color || "0074c9"}`;
  const ROW_H = 40; // hauteur par arrêt, px (cf. --row dans panels.css)

  return (
    <div className="ld" style={{ "--line": color, "--line-fg": "#fff" }}>

      <div className="ld-head">
        <LineBadge name={line.short_name} color={color} type={line.type} size="lg" />
        <div className="ld-head-text">
          <div className="ld-head-title ellipsis">{typeLabel(line.type)} {line.short_name}</div>
          <div className="ld-head-meta">
            <span className="mono">{lineVehicles.length}</span> véhicule{lineVehicles.length > 1 ? "s" : ""} en ligne
          </div>
        </div>
        <button type="button" className="close-btn" onClick={onClose} aria-label="Fermer le panneau de ligne">
          <Icon name="close" />
        </button>
      </div>

      {/* Sélecteur de sens */}
      {dirsAvailable.length > 1 && (
        <div className="ld-dirs">
          <div className="seg seg--line" role="group" aria-label="Sens">
            {dirsAvailable.map(d => {
              const seq = routeData.traces[d];
              const label = seq[seq.length - 1]?.name || (d === "0" ? "Aller" : "Retour");
              return (
                <button key={d} type="button" aria-pressed={dir === d} onClick={() => setDir(d)} title={`Vers ${label}`}>
                  <Icon name="arrow" size={12} strokeWidth={2.2} />
                  <span className="ellipsis">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Plan de ligne vertical */}
      <div className="ld-body">
        {!gtfsData ? (
          <div className="empty">Chargement…</div>
        ) : sequence.length < 2 ? (
          <div className="empty">Séquence d'arrêts non disponible.</div>
        ) : (
          <div className="strip" style={{ minHeight: sequence.length * ROW_H }}>
            <div className="strip-rail" aria-hidden="true" />

            {/* Arrêts */}
            {sequence.map((stop, si) => {
              const isEnd = si === 0 || si === sequence.length - 1;
              const isNext = positioned.some(({ ns }) => ns?.seqIndex === si);
              return (
                <button
                  key={stop.id ?? si}
                  type="button"
                  className={`strip-stop${isEnd ? " is-end" : ""}${isNext ? " is-next" : ""}`}
                  style={{ top: si * ROW_H }}
                  onClick={() => onOpenStop?.({ id: stop.id, name: stop.name, lat: stop.lat, lon: stop.lon, type: line.type === "tram" ? "tram" : line.type === "bustram" ? "brt" : "bus" })}
                >
                  <span className="ellipsis">{stop.name}</span>
                </button>
              );
            })}

            {/* Véhicules, à gauche du rail */}
            {positioned.map(({ v, progress }) => {
              const top = ROW_H / 2 + progress * (sequence.length - 1) * ROW_H;
              const isMoving = (v.speed ?? 0) > 0;
              const delay = formatDelay(delays?.get(v.trip_id));
              return (
                <div key={v.id} className="strip-veh" style={{ top }}>
                  {delay && (
                    <span className="delay-tag" title={delay.title} style={{ "--delay": delay.color }}>{delay.label}</span>
                  )}
                  <button
                    type="button"
                    className={`veh-tag${selectedVehicle === v.id ? " is-selected" : ""}`}
                    onClick={() => onVehicleClick?.(v)}
                    title={`Centrer la carte sur ce véhicule (${isMoving ? `${Math.round(v.speed)} km/h` : "à l'arrêt"})`}
                  >
                    {isMoving ? `${Math.round(v.speed)} km/h` : "arrêt"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

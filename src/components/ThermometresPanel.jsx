// ThermometresPanel.jsx
// Tableau de bord : toutes les lignes actives avec leurs véhicules
// positionnés sur un diagramme horizontal (style intérieur tram).

import { useMemo } from "react";
import { LineBadge, typeLabel } from "./ui";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function distKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Calcule la fraction de position [0..1] d'un véhicule dans sa séquence d'arrêts
function vehicleProgress(ns) {
  if (!ns) return -1;
  const { seqIndex, fullSequence, isAtStop, distM } = ns;
  if (!fullSequence || fullSequence.length < 2) return -1;
  const total = fullSequence.length - 1;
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

// ─── Ligne individuelle ────────────────────────────────────────────────────────

function LineThermometre({ lineKey, vehicles, nextStops, onVehicleClick }) {
  const color = `#${vehicles[0].route_color || "0074c9"}`;
  const fg    = `#${vehicles[0].route_text_color || "ffffff"}`;
  const type  = vehicles[0].vehicleType;

  // Séparer les deux sens
  const dir0 = vehicles.filter(v => String(v.direction_id) === "0");
  const dir1 = vehicles.filter(v => String(v.direction_id) === "1");
  const dirs  = [dir0, dir1].filter(d => d.length > 0);

  return (
    <section className="thermo-line" style={{ "--line": color, "--line-fg": fg }} aria-label={`Ligne ${lineKey}`}>
      <div className="thermo-head">
        <LineBadge name={lineKey} color={color} textColor={fg} type={type} />
        <span className={`ttag ttag--${type}`}>{typeLabel(type)}</span>
        <span className="thermo-count">{vehicles.length} véh.</span>
      </div>

      {/* Un plan de ligne par direction */}
      {dirs.map((dirVehicles, di) => {
        // Récupérer la séquence du premier véhicule qui en a une
        let fullSequence = [];
        for (const v of dirVehicles) {
          const ns = nextStops?.get(v.id);
          if (ns?.fullSequence?.length > 1) { fullSequence = ns.fullSequence; break; }
        }
        if (fullSequence.length < 2) return null;

        const terminus = fullSequence[fullSequence.length - 1].name;

        // Véhicules avec leur position calculée
        const positioned = dirVehicles
          .map(v => ({ v, ns: nextStops?.get(v.id), progress: vehicleProgress(nextStops?.get(v.id)) }))
          .filter(x => x.progress >= 0)
          .sort((a, b) => a.progress - b.progress);

        // Largeur par arrêt (les libellés sont inclinés à 45°)
        const STOP_W = 52;
        const totalW = fullSequence.length * STOP_W;

        // Deux étages d'étiquettes : un véhicule trop proche du précédent
        // monte d'un cran pour que les étiquettes ne se chevauchent pas.
        const TAG_W = 64;
        const levels = [];
        let lastLeft = [-Infinity, -Infinity];
        positioned.forEach(({ progress }, i) => {
          const left = STOP_W / 2 + progress * (totalW - STOP_W);
          const lvl = left - lastLeft[0] >= TAG_W ? 0 : left - lastLeft[1] >= TAG_W ? 1 : 0;
          levels[i] = lvl;
          lastLeft[lvl] = left;
        });

        return (
          <div key={di} className="thermo-dir">
            <div className="thermo-dir-label">
              <span className="kicker">Vers</span>
              <strong className="ellipsis">{terminus}</strong>
              <span className="mono">{dirVehicles.length}</span>
            </div>

            <div className="thermo-scroll no-scrollbar">
              <div className="hstrip" style={{ minWidth: totalW }}>
                <div className="hstrip-rail" aria-hidden="true" />

                {fullSequence.map((stop, si) => {
                  const isEnd  = si === 0 || si === fullSequence.length - 1;
                  const isNext = positioned.some(({ ns }) => ns?.seqIndex === si);
                  const left   = si * STOP_W + STOP_W / 2;
                  const cls    = `${isEnd ? " is-end" : ""}${isNext ? " is-next" : ""}`;
                  return (
                    <div key={stop.id ?? si}>
                      <div className={`hstrip-dot${cls}`} style={{ left }} />
                      <div className={`hstrip-label${cls}`} style={{ left: left + 2 }}>{stop.name}</div>
                    </div>
                  );
                })}

                {positioned.map(({ v, progress }, i) => {
                  const left = STOP_W / 2 + progress * (totalW - STOP_W);
                  const isMoving = (v.speed ?? 0) > 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className="hstrip-veh"
                      style={{ left, "--top": `${levels[i] ? 0 : 22}px` }}
                      onClick={() => onVehicleClick(v)}
                      title={`${v.headsign}${isMoving ? ` · ${Math.round(v.speed)} km/h` : " · arrêté"}`}
                    >
                      <span className="veh-tag">{isMoving ? `${Math.round(v.speed)} km/h` : "arrêt"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

// ─── Panneau principal ─────────────────────────────────────────────────────────

export default function ThermometresPanel({ vehicules, nextStops, onVehicleClick }) {
  // Grouper les véhicules par ligne, triés trams d'abord puis bus
  const groupedLines = useMemo(() => {
    const map = Object.groupBy(vehicules, v => v.route_short_name);
    // Trier : trams (1-5) d'abord, BusTram (A), puis bus numériques
    return Object.entries(map).sort(([a, va], [b, vb]) => {
      const typeOrder = { tram: 0, bustram: 1, bus: 2 };
      const ta = typeOrder[va[0].vehicleType] ?? 2;
      const tb = typeOrder[vb[0].vehicleType] ?? 2;
      if (ta !== tb) return ta - tb;
      return a.localeCompare(b, undefined, { numeric: true });
    });
  }, [vehicules]);

  return (
    <>
      <div className="panel-head">
        <span className="kicker">Plans de ligne</span>
        <h2>Lignes en service</h2>
        <div className="meta">
          <span className="mono">{groupedLines.length}</span> lignes · <span className="mono">{vehicules.length}</span> véhicules
        </div>
      </div>

      <div className="panel-scroll">
        {groupedLines.length === 0 ? (
          <div className="empty">Aucun véhicule en service</div>
        ) : groupedLines.map(([lineKey, lineVehicles]) => (
          <LineThermometre
            key={lineKey}
            lineKey={lineKey}
            vehicles={lineVehicles}
            nextStops={nextStops}
            onVehicleClick={onVehicleClick}
          />
        ))}
      </div>
    </>
  );
}

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { BASE } from "../base.js";
import {
  loadServiceDates, fmtDate, addDaysStr, pickDefaultDate, ficheDateLabel,
  depToTimestamps, isServiceActiveFallback, activeServiceIdsNow, findVehicle,
  TYPE_CONFIG, TYPE_ORDER,
} from "../lib/stopSchedule.js";
import { Icon, LineBadge } from "./ui";

// ─── StopDetail ──────────────────────────────────────────────────────────────
// Vue détaillée d'un arrêt (mini-carte, prochains passages en direct, fiche
// horaire). Composant autonome (charge ses propres données) réutilisé par
// ArretPanel (onglet Arrêt) et par LineDrawer (clic sur une ligne -> arrêt).
//
// Props:
//   t            : thème
//   dataBase     : "" (Montpellier) | "nimes/" | "lio/" ...
//   group        : { name, entries: [{id,lat,lon,types}] } — l'arrêt physique
//                   courant + ses éventuels arrêts voisins du même nom
//   entry        : entrée courante de group.entries
//   vehicules, nextStops, onTrackVehicle : contexte véhicules (comme ArretPanel)
//   onSwitchEntry(entry) : appelé quand on change de type ou d'arrêt voisin
//   onClose()    : ferme le panneau
//   showMiniMap  : affiche la mini-carte (true par défaut)

export default function StopDetail({
  t, dataBase = "", group, entry, vehicules = [], nextStops = new Map(),
  onTrackVehicle, onSwitchEntry, onClose, showMiniMap = true,
}) {
  const [passages, setPassages]         = useState([]);
  const [rawPassages, setRawPassages]   = useState([]);
  const [serviceDates, setServiceDates] = useState(null);
  const [loading, setLoading]           = useState(false);
  const [loadedAt, setLoadedAt]         = useState(null);
  const [showFiche, setShowFiche]       = useState(false);
  const [ficheDate, setFicheDate]       = useState(null);
  const [ficheLine, setFicheLine]       = useState(null);
  const mapRef = useRef(null);

  useEffect(() => { loadServiceDates(dataBase).then(sd => { setServiceDates(sd); setFicheDate(pickDefaultDate(sd)); }); }, [dataBase]);

  const fetchPassages = useCallback(async (stopId) => {
    if (!stopId) return;
    setLoading(true);
    try {
      const data = await fetch(`${BASE}${dataBase}stops/${stopId}.json`).then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
      setRawPassages(data);
      setLoadedAt(new Date());
    } catch (err) {
      console.error("Passages fetch error:", err);
      setRawPassages([]);
    }
    setLoading(false);
  }, [dataBase]);

  useEffect(() => {
    if (!entry) return;
    setShowFiche(false);
    setFicheLine(null);
    fetchPassages(entry.id);
    const timer = setInterval(() => fetchPassages(entry.id), 30000);
    return () => clearInterval(timer);
  }, [entry, fetchPassages]);

  // Vue "live" : prochains passages dans les 90 prochaines minutes.
  useEffect(() => {
    const activeIds = activeServiceIdsNow(serviceDates);
    const now = Math.floor(Date.now() / 1000);
    const results = [];
    for (const p of rawPassages) {
      const services = Array.isArray(p.s) ? p.s : [p.s];
      const active = activeIds
        ? services.some(id => activeIds.has(id))
        : services.some(id => isServiceActiveFallback(id));
      if (!active) continue;
      const timestamps = depToTimestamps(p.dep);
      for (const ts of timestamps) {
        const mins = Math.round((ts - now) / 60);
        if (mins < -1 || mins > 90) continue;
        const parts = p.dep.split(":");
        const h = parseInt(parts[0], 10);
        const displayDep = h >= 24
          ? `${String(h - 24).padStart(2, "0")}:${parts[1]}`
          : p.dep.slice(0, 5);
        results.push({
          key: `${ts}|${p.n}|${p.h}`, ts, mins,
          dep: displayDep, name: p.n, headsign: p.h, color: p.c, dir: p.d,
        });
        break;
      }
    }
    const seen = new Set();
    const deduped = results
      .filter(r => { if (seen.has(r.key)) return false; seen.add(r.key); return true; })
      .sort((a, b) => a.ts - b.ts)
      .slice(0, 15);
    setPassages(deduped);
  }, [rawPassages, serviceDates]);

  const availableTypes = useMemo(() => {
    if (!group) return [];
    const typesSet = new Set(group.entries.flatMap(e => e.types));
    return TYPE_ORDER.filter(ty => typesSet.has(ty));
  }, [group]);

  const activeType = useMemo(() => {
    if (!entry) return null;
    return TYPE_ORDER.find(ty => entry.types.includes(ty)) || entry.types[0] || null;
  }, [entry]);

  const allEntries = group?.entries || [];

  const stopLines = useMemo(() => {
    const map = new Map();
    for (const p of rawPassages) if (!map.has(p.n)) map.set(p.n, p.c);
    return [...map.entries()]
      .map(([name, color]) => ({ name, color }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [rawPassages]);

  const ficheDateBounds = useMemo(() => {
    if (!serviceDates) return null;
    const dates = Object.keys(serviceDates).sort();
    return { min: dates[0], max: dates[dates.length - 1] };
  }, [serviceDates]);

  const ficheData = useMemo(() => {
    if (!showFiche || !ficheDate) return null;
    const activeIds = serviceDates ? new Set(serviceDates[ficheDate] || []) : null;
    const line = ficheLine || stopLines[0]?.name;
    if (!line) return { line: null, dirs: [] };

    const filtered = rawPassages.filter(p =>
      p.n === line && (activeIds ? (Array.isArray(p.s) ? p.s : [p.s]).some(id => activeIds.has(id)) : true)
    );

    const byDir = new Map();
    for (const p of filtered) {
      const key = String(p.d);
      if (!byDir.has(key)) byDir.set(key, { headsign: p.h, color: p.c, rows: new Map() });
      const parts = p.dep.split(":");
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const bucket = byDir.get(key);
      if (!bucket.rows.has(h)) bucket.rows.set(h, []);
      bucket.rows.get(h).push(m);
    }

    const nowMinuteOfDay = (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
    const isToday = ficheDate === fmtDate(new Date());

    const dirs = [...byDir.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dir, { headsign, color, rows }]) => ({
        dir, headsign, color,
        rows: [...rows.entries()]
          .sort(([h1], [h2]) => h1 - h2)
          .map(([h, mins]) => ({
            h,
            mins: mins.toSorted((a, b) => a - b).map(m => ({
              m, isNext: isToday && (h % 24) * 60 + m >= nowMinuteOfDay,
            })),
          })),
      }));

    return { line, dirs };
  }, [showFiche, ficheDate, ficheLine, serviceDates, rawPassages, stopLines]);

  const stopIcon = L.divIcon({
    className: "",
    html: `<div class="stop-pin"></div>`,
    iconSize: [16, 16], iconAnchor: [8, 8],
  });

  const switchType = (type) => {
    const e = group.entries.find(e => e.types.includes(type));
    if (e) onSwitchEntry?.(e);
  };

  if (!group || !entry) return null;

  return (
    <div className="stop">

      {/* Sélecteur de type (tram / bus) si plusieurs types disponibles */}
      {availableTypes.length > 1 && (
        <div className="stop-types">
          <div className="seg" role="group" aria-label="Quai">
            {availableTypes.map(type => (
              <button key={type} type="button" aria-pressed={activeType === type} onClick={() => switchType(type)}>
                <span className={`ttag ttag--${type} is-inherit`}>{TYPE_CONFIG[type].label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mini-carte */}
      {showMiniMap && (
        <div className="stop-map">
          <MapContainer center={[entry.lat, entry.lon]} zoom={15} ref={mapRef} zoomControl={false}>
            <TileLayer attribution="&copy; OpenStreetMap contributors &copy; CARTO" url={t.mapTile} />
            {allEntries.filter(e => e.id !== entry.id).map(e => (
              <CircleMarker key={e.id} center={[e.lat, e.lon]} radius={5}
                fillColor={e.types.includes("tram") ? "#5b9cf0" : "#f2b33d"} color="#fff" weight={1.5} fillOpacity={0.9}
                eventHandlers={{ click: () => onSwitchEntry?.(e) }}>
                <Popup><div className="popup-simple"><strong>{group.name}</strong><span>{e.types.join(" / ")}</span></div></Popup>
              </CircleMarker>
            ))}
            <Marker position={[entry.lat, entry.lon]} icon={stopIcon}>
              <Popup><div className="popup-simple"><strong>{group.name}</strong></div></Popup>
            </Marker>
          </MapContainer>
        </div>
      )}

      {/* Plaque de l'arrêt */}
      <div className="stop-plate">
        <div className="stop-plate-text">
          <div className="stop-plate-name ellipsis">{group.name}</div>
          <div className="stop-plate-meta">
            {loading ? "Chargement…" : loadedAt ? `Horaires du ${loadedAt.toLocaleDateString("fr-FR", { weekday: "long" })}` : ""}
          </div>
        </div>
        <button
          type="button"
          className="plate-btn"
          aria-pressed={showFiche}
          onClick={() => { setShowFiche(v => !v); if (!ficheDate) setFicheDate(pickDefaultDate(serviceDates)); }}
          title="Fiche horaire"
        >
          <Icon name="calendar" size={14} strokeWidth={2} />
          Fiche
        </button>
        {onClose && (
          <button type="button" className="close-btn" onClick={onClose} aria-label="Fermer l'arrêt">
            <Icon name="close" />
          </button>
        )}
      </div>

      {/* Départs / fiche horaire */}
      <div className="stop-body">
        {showFiche ? (
          <FicheHoraire
            stopLines={stopLines}
            ficheLine={ficheLine}
            setFicheLine={setFicheLine}
            ficheDate={ficheDate}
            setFicheDate={setFicheDate}
            ficheDateBounds={ficheDateBounds}
            ficheData={ficheData}
          />
        ) : loading && passages.length === 0 ? (
          <div className="empty">Chargement des prochains passages…</div>
        ) : passages.length === 0 ? (
          <div className="empty">
            <Icon name="clock" size={28} strokeWidth={1.5} />
            Aucun passage prévu dans la prochaine heure pour cet arrêt.
          </div>
        ) : (
          passages.map((p, i) => {
            const result = findVehicle(vehicules, nextStops, p, entry.id);
            return (
              <PassageRow
                key={p.key + i}
                p={p}
                matchResult={result}
                stopName={group.name}
                onTrack={result && onTrackVehicle ? () => onTrackVehicle(result.v) : null}
              />
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── Fiche horaire ─────────────────────────────────────────────────────────────
// Grille façon horaire papier : une ligne par heure, les minutes de départ
// en colonnes, groupées par sens (aller / retour).

function FicheHoraire({ stopLines, ficheLine, setFicheLine, ficheDate, setFicheDate, ficheDateBounds, ficheData }) {
  const isoDate = (s) => s ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : "";
  const fromIso = (s) => s ? s.replaceAll("-", "") : "";

  return (
    <div className="fiche">

      {stopLines.length > 1 && (
        <div className="fiche-lines" role="group" aria-label="Ligne">
          {stopLines.map(l => (
            <LineBadge
              key={l.name}
              as="button"
              type="button"
              name={l.name}
              color={l.color || "0074c9"}
              aria-pressed={(ficheLine || stopLines[0].name) === l.name}
              onClick={() => setFicheLine(l.name)}
            />
          ))}
        </div>
      )}

      <div className="fiche-date">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setFicheDate(addDaysStr(ficheDate, -1))}
          disabled={!ficheDateBounds || ficheDate <= ficheDateBounds.min}
          aria-label="Jour précédent"
        ><Icon name="chevL" size={16} strokeWidth={2} /></button>

        <div className="fiche-date-label">
          <strong>{ficheDateLabel(ficheDate)}</strong>
          {ficheDateBounds && (
            <input
              type="date"
              aria-label="Choisir la date de la fiche horaire"
              value={isoDate(ficheDate)}
              min={isoDate(ficheDateBounds.min)}
              max={isoDate(ficheDateBounds.max)}
              onChange={e => e.target.value && setFicheDate(fromIso(e.target.value))}
            />
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setFicheDate(addDaysStr(ficheDate, 1))}
          disabled={!ficheDateBounds || ficheDate >= ficheDateBounds.max}
          aria-label="Jour suivant"
        ><Icon name="chevR" size={16} strokeWidth={2} /></button>
      </div>

      {!ficheData || ficheData.dirs.length === 0 ? (
        <div className="empty">Aucun passage prévu ce jour-là pour cette ligne à cet arrêt.</div>
      ) : (
        ficheData.dirs.map(({ dir, headsign, color, rows }) => (
          <div key={dir} className="fiche-dir" style={{ "--line": `#${color || "0074c9"}` }}>
            <div className="fiche-dir-head">Vers {headsign}</div>
            <div className="fiche-table">
              {rows.map(({ h, mins }) => (
                <div key={h} className="fiche-row">
                  <div className="fiche-h">{String(h % 24).padStart(2, "0")}h{h >= 24 ? "⁺¹" : ""}</div>
                  <div className="fiche-mins">
                    {mins.map(({ m, isNext }, mi) => (
                      <span key={mi} className={isNext ? "is-next" : undefined}>{String(m).padStart(2, "0")}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// ─── Ligne de départ ──────────────────────────────────────────────────────────

function PassageRow({ p, matchResult, stopName, onTrack }) {
  const color = p.color ? `#${p.color}` : "#0074c9";
  const mins  = p.mins;

  let statusTitle = null;
  let statusSub   = null;

  if (matchResult) {
    const { ns, info } = matchResult;
    const stopsAway = info.stopsAway;
    const speed     = matchResult.v.speed ?? 0;

    if (ns.isAtStop) {
      statusTitle = `À l'arrêt « ${ns.currentStop} »`;
      statusSub   = stopsAway === 0
        ? `Prochain départ ici`
        : `Encore ${stopsAway} arrêt${stopsAway > 1 ? "s" : ""} avant ${stopName}`;
    } else if (stopsAway === 0) {
      const distM = Math.round(ns.distM);
      const distLabel = distM >= 1000 ? `${(distM / 1000).toFixed(1)} km` : `${distM} m`;
      statusTitle = `En approche · ${distLabel}`;
      statusSub   = speed > 1 ? `${Math.round(speed)} km/h` : "À l'arrêt précédent";
    } else {
      const prevStop = info.nextStopName;
      statusTitle = `Encore ${stopsAway} arrêt${stopsAway > 1 ? "s" : ""} avant ${stopName}`;
      statusSub   = prevStop ? `Prochain arrêt : ${prevStop}` : (speed > 1 ? `${Math.round(speed)} km/h` : null);
    }
  }

  const theoretical = !matchResult || matchResult.v?.estimated;

  return (
    <div className="dep">
      <div className="dep-main">
        <LineBadge name={p.name} color={color} />
        <div className="dep-text">
          <div className="dep-dest ellipsis">{p.headsign}</div>
          <div className="dep-sub">
            <span className="mono">{p.dep}</span>
            {theoretical && (
              <span className="dep-theo" title="Horaire théorique : aucun véhicule localisé en temps réel pour ce passage">
                <Icon name="warn" size={12} strokeWidth={2} /> théorique
              </span>
            )}
          </div>
        </div>
        <div className="dep-time">
          {mins <= 0
            ? <span className="now" title="Départ imminent">IMM.</span>
            : <><b>{mins}</b><small>min</small></>}
        </div>
      </div>

      {onTrack ? (
        <button type="button" className="dep-track" onClick={onTrack}>
          <span className="grow">
            {statusTitle && <span className="dep-track-title">{statusTitle}</span>}
            {statusSub   && <span className="dep-track-sub ellipsis">{statusSub}</span>}
          </span>
          <Icon name="arrow" size={14} strokeWidth={2} />
        </button>
      ) : (
        mins > 0 && mins <= 90 && (
          <div className="dep-wait">Véhicule pas encore localisé sur le réseau</div>
        )
      )}
    </div>
  );
}

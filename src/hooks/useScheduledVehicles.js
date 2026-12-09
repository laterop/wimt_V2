// useScheduledVehicles.js
// Position estimée des véhicules à partir des horaires théoriques, utilisée
// quand le flux temps réel ne répond pas (ex. Tango à Nîmes, flux coupé à la
// source). Pour chaque course en cours, on interpole la position entre les
// deux arrêts encadrant l'heure actuelle, le long du tracé de la ligne quand
// schedule.json le fournit (shapes), sinon en ligne droite entre arrêts.
// Données : <dataBase>schedule.json (scripts/build-schedule.mjs) et
// <dataBase>service-dates.json (calendriers actifs par date).

import { useState, useEffect, useRef } from "react";
import { BASE } from "../base.js";
import { classifyVehicleType } from "../lib/classifyVehicleType.js";
import { loadServiceDates, fmtDate, addDaysStr } from "../lib/stopSchedule.js";

const scheduleCache = new Map();
async function loadSchedule(dataBase) {
  if (scheduleCache.has(dataBase)) return scheduleCache.get(dataBase);
  const raw = await fetch(`${BASE}${dataBase}schedule.json`).then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });
  // Pré calcul de l'heure de fin de chaque course pour filtrer vite.
  const ends = raw.trips.map(row => {
    let t = row[2];
    for (let i = 3; i < row.length; i++) t += row[i];
    return t;
  });
  // Distance cumulée (m) de chaque point des tracés, pour avancer le long du tracé.
  const shapeCum = (raw.shapes || []).map(line => {
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + distM(line[i - 1], line[i]));
    return cum;
  });
  const data = { ...raw, ends, shapeCum };
  scheduleCache.set(dataBase, data);
  return data;
}

function distM(a, b) {
  const dy = (b[0] - a[0]) * 111320;
  const dx = (b[1] - a[1]) * 111320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

// Point situé à la distance d (m) le long du tracé, et cap du segment.
function pointAlong(line, cum, d) {
  if (d <= 0) return { p: line[0], a: line[0], b: line[1] };
  let lo = 0, hi = cum.length - 1;
  if (d >= cum[hi]) return { p: line[hi], a: line[hi - 1], b: line[hi] };
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= d) lo = m; else hi = m; }
  const seg = cum[hi] - cum[lo];
  const f = seg > 0 ? (d - cum[lo]) / seg : 0;
  const a = line[lo], b = line[hi];
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], a, b };
}

function bearingDeg(lat1, lon1, lat2, lon2) {
  const dLon = (lon2 - lon1) * Math.cos((lat1 * Math.PI) / 180);
  const dLat = lat2 - lat1;
  if (dLon === 0 && dLat === 0) return null;
  return ((Math.atan2(dLon, dLat) * 180) / Math.PI + 360) % 360;
}

function computePositions(sched, serviceDates, busTramPrefixes) {
  const now = new Date();
  const today = fmtDate(now);
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  // Courses du jour, et courses de la veille qui débordent après minuit (heures ≥ 24:00).
  const days = [
    { services: new Set(serviceDates?.[today] || []), t: nowSec },
    { services: new Set(serviceDates?.[addDaysStr(today, -1)] || []), t: nowSec + 86400 },
  ];
  const out = [];
  sched.trips.forEach((row, idx) => {
    const service = sched.services[row[1]];
    const start = row[2];
    const end = sched.ends[idx];
    for (const day of days) {
      if (!day.services.has(service)) continue;
      const t = day.t;
      if (t < start || t > end) continue;
      const [routeIdx, dir, headsign, seq, shapeIdx, dists] = sched.patterns[row[0]];
      // Segment courant : entre l'arrêt i et l'arrêt i+1.
      let cum = start;
      let i = 0;
      while (i < seq.length - 1 && cum + row[3 + i] < t) { cum += row[3 + i]; i++; }
      const a = sched.stops[seq[i]];
      const b = sched.stops[seq[Math.min(i + 1, seq.length - 1)]];
      const dt = row[3 + i] || 0;
      const frac = dt > 0 ? Math.min(1, Math.max(0, (t - cum) / dt)) : 0;
      const [routeId, short, color, textColor] = sched.routes[routeIdx];
      let lat = a[0] + (b[0] - a[0]) * frac;
      let lon = a[1] + (b[1] - a[1]) * frac;
      let bearing = bearingDeg(a[0], a[1], b[0], b[1]);
      if (shapeIdx != null && dists && sched.shapes?.[shapeIdx]) {
        const dA = dists[i];
        const dB = Math.max(dA, dists[Math.min(i + 1, dists.length - 1)]);
        const pt = pointAlong(sched.shapes[shapeIdx], sched.shapeCum[shapeIdx], dA + (dB - dA) * frac);
        [lat, lon] = pt.p;
        bearing = bearingDeg(pt.a[0], pt.a[1], pt.b[0], pt.b[1]) ?? bearing;
      }
      out.push({
        id: `theo-${idx}`,
        lat,
        lon,
        bearing,
        speed: null,
        route_id: routeId,
        trip_id: null,
        route_short_name: short,
        route_long_name: "",
        route_color: color,
        route_text_color: textColor,
        route_type: 3,
        vehicleType: classifyVehicleType(short, busTramPrefixes),
        headsign,
        direction_id: String(dir),
        estimated: true,
      });
      break;
    }
  });
  return out;
}

export function useScheduledVehicles({ dataBase, enabled, busTramPrefixes = [], refreshMs = 10000 }) {
  const [vehicules, setVehicules] = useState([]);
  const dataRef = useRef(null);

  useEffect(() => {
    if (!enabled) { setVehicules([]); return; }
    let cancelled = false;
    const tick = async () => {
      try {
        if (!dataRef.current) {
          const [sched, serviceDates] = await Promise.all([loadSchedule(dataBase), loadServiceDates(dataBase)]);
          dataRef.current = { sched, serviceDates };
        }
        const { sched, serviceDates } = dataRef.current;
        if (!cancelled) setVehicules(computePositions(sched, serviceDates, busTramPrefixes));
      } catch (err) {
        console.error("Horaires théoriques indisponibles :", err);
      }
    };
    tick();
    const id = setInterval(tick, refreshMs);
    return () => { cancelled = true; clearInterval(id); };
  }, [dataBase, enabled, busTramPrefixes, refreshMs]);

  return vehicules;
}

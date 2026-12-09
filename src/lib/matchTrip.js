// matchTrip.js
// Rattache un véhicule temps réel dont la ligne est inconnue du GTFS statique
// (ex : cars scolaires Sankéo, ids Zenbus) à une course théorique de trip-index.json
// (cf. scripts/build-trip-index.mjs) : même date, même heure de départ, et arrêt
// le plus proche de la position du véhicule.

import { BASE } from "../base.js";

const MAX_DIST_M = 2000;
const cache = new Map();

export async function loadTripIndex(dataBase) {
  if (!cache.has(dataBase)) {
    cache.set(dataBase, Promise.all([
      fetch(`${BASE}${dataBase}trip-index.json`).then(r => (r.ok ? r.json() : null)),
      fetch(`${BASE}${dataBase}service-dates.json`).then(r => (r.ok ? r.json() : null)),
    ]).then(([index, serviceDates]) => (index ? { index, serviceDates: serviceDates || {} } : null))
      .catch(() => null));
  }
  return cache.get(dataBase);
}

function distM(a, b) {
  const dy = (a[0] - b[0]) * 111000;
  const dx = (a[1] - b[1]) * 111000 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

// Renvoie { route_id, direction_id } ou null.
export function matchTrip(data, { startDate, startTime, lat, lon }) {
  if (!data || !startTime) return null;
  const services = new Set(data.serviceDates[startDate || todayStr()] || []);
  const time = String(startTime).padStart(8, "0");
  const pos = [lat, lon];
  let best = null;
  for (const [routeId, dir, service, dep, stopIdxs] of data.index.trips) {
    if (dep !== time || !services.has(service)) continue;
    let d = Infinity;
    for (const i of stopIdxs) d = Math.min(d, distM(pos, data.index.stops[i]));
    if (d < MAX_DIST_M && (!best || d < best.d)) best = { d, route_id: routeId, direction_id: dir };
  }
  return best;
}

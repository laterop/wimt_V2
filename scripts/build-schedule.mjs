#!/usr/bin/env node
/**
 * Génère schedule.json : les horaires théoriques de chaque course, sous une
 * forme compacte, pour estimer la position des véhicules quand le flux temps
 * réel ne répond pas (cf. src/hooks/useScheduledVehicles.js).
 *
 * Format :
 *   {
 *     stops:    [[lat, lon], ...],                  // index global des arrêts
 *     routes:   [[route_id, short_name, color, text_color], ...],
 *     patterns: [[routeIdx, direction_id, headsign, [stopIdx, ...], shapeIdx, [dist arrêt (m), ...]], ...],
 *     shapes:   [[[lat, lon], ...], ...],              // tracés simplifiés (shapes.txt)
 *     services: [service_id, ...],
 *     trips:    [[patternIdx, serviceIdx, départ (s), écart1 (s), écart2, ...], ...]
 *   }
 * Les écarts sont les secondes entre deux arrêts consécutifs de la course.
 * shapeIdx et les distances ne sont présents que si la course a un shape_id :
 * le client fait alors avancer le véhicule le long du tracé (distance de chaque
 * arrêt projeté sur le tracé) au lieu d'une ligne droite entre arrêts.
 *
 * Usage : node scripts/build-schedule.mjs <source_gtfs_dir> <output_public_dir>
 * Exemple : node scripts/build-schedule.mjs /tmp/tango-gtfs public/nimes
 */

import fs from "fs";
import path from "path";

const [, , srcArg, outArg] = process.argv;
if (!srcArg || !outArg) {
  console.error("Usage: node scripts/build-schedule.mjs <source_gtfs_dir> <output_public_dir>");
  process.exit(1);
}
const SRC = path.resolve(srcArg);
const OUT = path.resolve(outArg);

function unquote(s) {
  const t = s.trim();
  if (t.length >= 2 && t[0] === '"' && t[t.length - 1] === '"') return t.slice(1, -1);
  return t;
}

// Parcourt un CSV ligne par ligne (stop_times peut peser plusieurs dizaines de Mo).
function eachRow(file, fn) {
  const text = fs.readFileSync(path.join(SRC, file), "utf8").replace(/^﻿/, "").replace(/\r/g, "");
  let start = text.indexOf("\n");
  const headers = text.slice(0, start).split(",").map(unquote);
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  start++;
  while (start < text.length) {
    let end = text.indexOf("\n", start);
    if (end === -1) end = text.length;
    const line = text.slice(start, end);
    start = end + 1;
    if (!line.trim()) continue;
    const cols = line.split(",");
    fn(name => unquote(cols[idx[name]] ?? ""));
  }
}

const toSec = (t) => {
  const [h, m, s] = t.split(":").map(Number);
  return h * 3600 + m * 60 + (s || 0);
};

// Arrêts
const stopIndex = new Map();
const stops = [];
eachRow("stops.txt", get => {
  const lat = parseFloat(get("stop_lat"));
  const lon = parseFloat(get("stop_lon"));
  if (isNaN(lat) || isNaN(lon)) return;
  stopIndex.set(get("stop_id"), stops.length);
  stops.push([Math.round(lat * 1e6) / 1e6, Math.round(lon * 1e6) / 1e6]);
});

// Lignes
const routeIndex = new Map();
const routes = [];
eachRow("routes.txt", get => {
  routeIndex.set(get("route_id"), routes.length);
  routes.push([get("route_id"), get("route_short_name") || get("route_id"), get("route_color") || "0074c9", get("route_text_color") || "FFFFFF"]);
});

// Courses
const tripInfo = new Map();
eachRow("trips.txt", get => {
  tripInfo.set(get("trip_id"), {
    route: routeIndex.get(get("route_id")),
    dir: Number(get("direction_id") || 0),
    head: get("trip_headsign"),
    service: get("service_id"),
    shape: get("shape_id"),
  });
});

// Passages par course
const tripStops = new Map();
eachRow("stop_times.txt", get => {
  const tripId = get("trip_id");
  const stop = stopIndex.get(get("stop_id"));
  const time = get("departure_time") || get("arrival_time");
  if (stop == null || !time) return;
  if (!tripStops.has(tripId)) tripStops.set(tripId, []);
  tripStops.get(tripId).push([Number(get("stop_sequence")), stop, toSec(time)]);
});


// Tracés (shapes.txt, optionnel)
const shapePts = new Map();
if (fs.existsSync(path.join(SRC, "shapes.txt"))) {
  eachRow("shapes.txt", get => {
    const id = get("shape_id");
    if (!shapePts.has(id)) shapePts.set(id, []);
    shapePts.get(id).push([Number(get("shape_pt_sequence")), parseFloat(get("shape_pt_lat")), parseFloat(get("shape_pt_lon"))]);
  });
  for (const pts of shapePts.values()) pts.sort((a, b) => a[0] - b[0]);
}

// Coordonnées locales en mètres (équirectangulaire, suffisant à l'échelle d'une ville).
const M_LAT = 111320;
const xy = ([lat, lon]) => [lon * M_LAT * Math.cos((lat * Math.PI) / 180), lat * M_LAT];

// Douglas-Peucker (tolérance en mètres).
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const P = pts.map(xy);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = P[a], [bx, by] = P[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (P[i][0] - ax) - dx * (P[i][1] - ay)) / L;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Distance cumulée le long du tracé, et projection des arrêts dans l'ordre
// (recherche vers l'avant seulement, pour les lignes qui repassent au même endroit).
function projectStops(line, stopCoords) {
  const P = line.map(xy);
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const out = [];
  let from = 0;
  for (const c of stopCoords) {
    const [sx, sy] = xy(c);
    // Premier passage à moins de 50 m après l'arrêt précédent ; à défaut, le plus
    // proche sur la suite du tracé (arrêt un peu décalé de la chaussée).
    let best = Infinity, bestD = cum[from], bestSeg = from;
    for (let i = from; i < P.length - 1; i++) {
      const [ax, ay] = P[i], [bx, by] = P[i + 1];
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((sx - ax) * dx + (sy - ay) * dy) / L2)) : 0;
      const d = Math.hypot(ax + t * dx - sx, ay + t * dy - sy);
      if (d < best) { best = d; bestD = cum[i] + t * Math.sqrt(L2); bestSeg = i; }
      if (best < 50 && d > 200) break;
    }
    if (best > 300) return null; // arrêt trop loin du tracé : tracé incohérent, ligne droite
    out.push(Math.round(bestD));
    from = bestSeg;
  }
  return out;
}

const shapeIndex = new Map();
const shapes = [];
const patternIndex = new Map();
const patterns = [];
const serviceIndex = new Map();
const services = [];
const trips = [];

for (const [tripId, list] of tripStops) {
  const info = tripInfo.get(tripId);
  if (!info || info.route == null || list.length < 2) continue;
  list.sort((a, b) => a[0] - b[0]);
  const seq = list.map(x => x[1]);
  const key = `${info.route}|${info.dir}|${info.head}|${seq.join(",")}`;
  let p = patternIndex.get(key);
  if (p == null) {
    p = patterns.length;
    patternIndex.set(key, p);
    const pattern = [info.route, info.dir, info.head, seq];
    const pts = info.shape && shapePts.get(info.shape);
    if (pts && pts.length >= 2) {
      const line = simplify(pts.map(x => [x[1], x[2]]), 4).map(([la, lo]) => [Math.round(la * 1e5) / 1e5, Math.round(lo * 1e5) / 1e5]);
      const dists = projectStops(line, seq.map(i => stops[i]));
      if (dists) {
        let si = shapeIndex.get(info.shape);
        if (si == null) { si = shapes.length; shapeIndex.set(info.shape, si); shapes.push(line); }
        pattern.push(si, dists);
      }
    }
    patterns.push(pattern);
  }
  let s = serviceIndex.get(info.service);
  if (s == null) {
    s = services.length;
    serviceIndex.set(info.service, s);
    services.push(info.service);
  }
  const row = [p, s, list[0][2]];
  for (let i = 1; i < list.length; i++) row.push(Math.max(0, list[i][2] - list[i - 1][2]));
  trips.push(row);
}

const out = { stops, routes, patterns, services, trips, shapes };
fs.writeFileSync(path.join(OUT, "schedule.json"), JSON.stringify(out));
const kb = Math.round(fs.statSync(path.join(OUT, "schedule.json")).size / 1024);
const onShape = patterns.filter(p => p.length > 4).length;
console.log(`✅ schedule.json : ${trips.length} courses, ${patterns.length} parcours (${onShape} sur tracé), ${shapes.length} tracés, ${kb} Ko`);

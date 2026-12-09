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
 *     patterns: [[routeIdx, direction_id, headsign, [stopIdx, ...]], ...],
 *     services: [service_id, ...],
 *     trips:    [[patternIdx, serviceIdx, départ (s), écart1 (s), écart2, ...], ...]
 *   }
 * Les écarts sont les secondes entre deux arrêts consécutifs de la course.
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
    patterns.push([info.route, info.dir, info.head, seq]);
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

const out = { stops, routes, patterns, services, trips };
fs.writeFileSync(path.join(OUT, "schedule.json"), JSON.stringify(out));
const kb = Math.round(fs.statSync(path.join(OUT, "schedule.json")).size / 1024);
console.log(`✅ schedule.json : ${trips.length} courses, ${patterns.length} parcours, ${kb} Ko`);

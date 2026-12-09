#!/usr/bin/env node
/**
 * Génère trip-index.json : de quoi rattacher un véhicule temps réel dont la
 * ligne n'existe pas dans le GTFS statique (ids d'un autre système, ex : Zenbus
 * pour les cars scolaires Sankéo) à une course théorique.
 *
 * Le client cherche les courses actives à la date du véhicule dont l'heure de
 * départ vaut trip.start_time, puis garde celle dont un arrêt est le plus proche
 * de la position du véhicule (cf. src/lib/matchTrip.js).
 *
 * Format :
 *   {
 *     stops: [[lat, lon], ...],
 *     trips: [[route_id, direction_id, service_id, "HH:MM:SS", [stopIdx, ...]], ...]
 *   }
 *
 * Usage : node scripts/build-trip-index.mjs <source_gtfs_dir> <output_public_dir> [route_id,...]
 *   Sans liste de route_id, toutes les courses sont indexées.
 */

import fs from "fs";
import path from "path";

const [, , srcArg, outArg, routesArg] = process.argv;
if (!srcArg || !outArg) {
  console.error("Usage: node scripts/build-trip-index.mjs <source_gtfs_dir> <output_public_dir> [route_id,...]");
  process.exit(1);
}
const SRC = path.resolve(srcArg);
const OUT = path.resolve(outArg);
const ONLY = routesArg ? new Set(routesArg.split(",").map(s => s.trim())) : null;

function unquote(s) {
  const t = s.trim();
  return t.length >= 2 && t[0] === '"' && t[t.length - 1] === '"' ? t.slice(1, -1) : t;
}
function readCsv(file) {
  const lines = fs.readFileSync(path.join(SRC, file), "utf8")
    .replace(/^﻿/, "").replace(/\r/g, "").split("\n").filter(l => l.trim());
  const h = lines[0].split(",").map(unquote);
  return lines.slice(1).map(l => {
    const c = l.split(",");
    const o = {};
    h.forEach((k, i) => { o[k] = unquote(c[i] || ""); });
    return o;
  });
}

const trips = new Map();
for (const t of readCsv("trips.txt")) {
  if (!ONLY || ONLY.has(t.route_id)) trips.set(t.trip_id, t);
}
const stopTimes = new Map();
for (const st of readCsv("stop_times.txt")) {
  if (!trips.has(st.trip_id)) continue;
  if (!stopTimes.has(st.trip_id)) stopTimes.set(st.trip_id, []);
  stopTimes.get(st.trip_id).push(st);
}

const stopIdx = new Map();
const stops = [];
const stopPos = new Map(readCsv("stops.txt").map(s => [s.stop_id, [+(+s.stop_lat).toFixed(5), +(+s.stop_lon).toFixed(5)]]));
const out = [];
for (const [tripId, sts] of stopTimes) {
  sts.sort((a, b) => +a.stop_sequence - +b.stop_sequence);
  const t = trips.get(tripId);
  const idxs = [];
  for (const st of sts) {
    if (!stopPos.has(st.stop_id)) continue;
    if (!stopIdx.has(st.stop_id)) { stopIdx.set(st.stop_id, stops.length); stops.push(stopPos.get(st.stop_id)); }
    idxs.push(stopIdx.get(st.stop_id));
  }
  const dep = (sts[0].departure_time || sts[0].arrival_time).padStart(8, "0");
  out.push([t.route_id, +t.direction_id || 0, t.service_id, dep, idxs]);
}

fs.writeFileSync(path.join(OUT, "trip-index.json"), JSON.stringify({ stops, trips: out }));
console.log(`✅ trip-index.json : ${out.length} courses, ${stops.length} arrêts`);

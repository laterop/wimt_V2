#!/usr/bin/env node
/**
 * Fusionne plusieurs GTFS d'un même réseau en un seul dossier (ex : Sankéo publie
 * les lignes régulières et les lignes scolaires dans deux zips distincts, avec
 * des arrêts en commun). Les en-têtes sont unifiés (colonnes manquantes laissées
 * vides) et les lignes identiques en double (arrêts partagés) ne sont gardées
 * qu'une fois. Les ids ne sont pas réécrits : vérifier qu'ils ne se chevauchent pas.
 *
 * Usage : node scripts/merge-gtfs.mjs <dossier_sortie> <gtfs1> <gtfs2> [...]
 * Exemple : node scripts/merge-gtfs.mjs /tmp/sankeo /tmp/sankeo-reg /tmp/sankeo-sco
 */

import fs from "fs";
import path from "path";

const [, , outArg, ...srcArgs] = process.argv;
if (!outArg || srcArgs.length < 2) {
  console.error("Usage: node scripts/merge-gtfs.mjs <dossier_sortie> <gtfs1> <gtfs2> [...]");
  process.exit(1);
}
const OUT = path.resolve(outArg);
fs.mkdirSync(OUT, { recursive: true });

// Découpe une ligne CSV en respectant les guillemets (les champs restent tels quels).
function splitLine(line) {
  const out = [];
  let cur = "", q = false;
  for (const c of line) {
    if (c === '"') q = !q;
    if (c === "," && !q) { out.push(cur); cur = ""; } else cur += c;
  }
  out.push(cur);
  return out;
}

function readTable(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r/g, "");
  const lines = text.split("\n").filter(l => l.trim());
  const headers = splitLine(lines[0]).map(h => h.trim());
  return { headers, rows: lines.slice(1).map(splitLine) };
}

const files = new Set(srcArgs.flatMap(d => fs.readdirSync(d).filter(f => f.endsWith(".txt"))));
for (const file of files) {
  const tables = srcArgs
    .map(d => path.join(d, file))
    .filter(p => fs.existsSync(p))
    .map(readTable);
  const headers = [...new Set(tables.flatMap(t => t.headers))];
  const seen = new Set();
  const out = [headers.join(",")];
  let dup = 0;
  for (const t of tables) {
    const idx = headers.map(h => t.headers.indexOf(h));
    for (const r of t.rows) {
      const line = idx.map(i => (i >= 0 ? r[i] ?? "" : "")).join(",");
      if (seen.has(line)) { dup++; continue; }
      seen.add(line);
      out.push(line);
    }
  }
  fs.writeFileSync(path.join(OUT, file), out.join("\n") + "\n");
  console.log(`✅ ${file} : ${out.length - 1} lignes${dup ? ` (${dup} doublons retirés)` : ""}`);
}

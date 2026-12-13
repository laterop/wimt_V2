// SplashScreenGeneric.jsx
// Variante de SplashScreen.jsx pour les réseaux "GTFS standard" (JSON direct,
// pas de protobuf) : Nîmes, puis Perpignan.

import { useState, useEffect } from "react";
import protobuf from "protobufjs";
import { Logo, BoardSkeleton } from "./ui";
import { BASE } from "../base.js";

// Même décodage que useVehiclesGeneric : JSON direct (Nîmes) ou GTFS-RT
// protobuf (liO). Avant, le protobuf était lu en JSON et liO affichait
// toujours « Réseau inaccessible ».
async function fetchFeed(url, format) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  if (format !== "protobuf") return r.json();
  const [buf, protoText] = await Promise.all([
    r.arrayBuffer(),
    fetch(`${BASE}gtfs-realtime.proto`).then(res => res.text()),
  ]);
  const FeedMessage = protobuf.parse(protoText).root.lookupType("transit_realtime.FeedMessage");
  return FeedMessage.decode(new Uint8Array(buf));
}

async function fetchStats(vehiclePositionsUrl, format) {
  const msg = await fetchFeed(vehiclePositionsUrl, format);
  const lignesActives = new Set();
  let bus = 0;
  (msg.entity || []).forEach(e => {
    if (!e.vehicle?.position) return;
    const rid = e.vehicle.trip?.routeId;
    if (rid) lignesActives.add(String(rid));
    bus++;
  });
  return { bus, lignes: lignesActives.size };
}

export default function SplashScreenGeneric({ onEnter, network }) {
  const { cityName, tagline, vehiclePositionsUrl, operator, vehicleFormat } = network;

  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [dots, setDots]       = useState("");

  useEffect(() => {
    const id = setInterval(() => setDots(d => d.length >= 3 ? "" : d + "."), 400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetchStats(vehiclePositionsUrl, vehicleFormat)
      .then(s => { setStats(s); setLoading(false); })
      .catch(() => { setStats(null); setLoading(false); });
  }, [vehiclePositionsUrl, vehicleFormat]);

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
            <div className="kicker">{tagline}</div>
          </div>
        </div>

        <div className="board" aria-live="polite">
          {loading ? (
            <BoardSkeleton rows={network.scheduleAlways ? ["Scolaires en direct", "Lignes régulières"] : ["Bus"]} />
          ) : stats === null ? (
            <div className="board-msg is-top">
              <span className="dot is-late" aria-hidden="true" />
              <span>
                <strong>Temps réel indisponible</strong>
                Le flux des positions {operator} ne répond pas pour le moment. {network.scheduleFallback
                  ? "La carte affiche des positions estimées d'après les horaires théoriques."
                  : "Les véhicules réapparaîtront dès son retour."}
              </span>
            </div>
          ) : (
            <>
              <div className="board-head">
                <span className="dot is-ok" aria-hidden="true" />
                En service
                <span className="mono">{stats.lignes} ligne{stats.lignes > 1 ? "s" : ""}</span>
              </div>
              <div className="board-row">
                <span className="ttag ttag--bus">{network.scheduleAlways ? "Scolaires en direct" : "Bus"}</span>
                <span className="mono">{stats.bus}</span>
              </div>
              {network.scheduleAlways && (
                <div className="board-row" title="Positions calculées d'après les horaires théoriques, pas de temps réel">
                  <span className="ttag ttag--planned">Lignes régulières</span>
                  <span className="board-planned">Prévisionnel</span>
                </div>
              )}
            </>
          )}
        </div>

        <button type="button" className="btn btn--signal" onClick={handleEnter} disabled={loading}>
          {loading ? `Chargement${dots}` : "Ouvrir la carte"}
        </button>

        <div className="splash-src">Open data {operator} · {cityName}</div>
      </div>
    </div>
  );
}

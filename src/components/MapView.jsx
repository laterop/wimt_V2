import { useCallback, useEffect, useState } from "react";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import VehicleMarker from "./VehicleMarker";
import LineDrawer from "./LineDrawer";
import StopDetail from "./StopDetail";
import { Icon } from "./ui";

const MTP_CENTER = [43.6117, 3.8767];

// Centre la carte sur le véhicule sélectionné UNE fois, au moment de la
// sélection. Avant, l'effet dépendait du tableau [lat, lon] recréé à chaque
// rafraîchissement des positions : la carte se recentrait en boucle sur le
// bus et on ne pouvait plus en sortir en la déplaçant.
function FlyTo({ vehicleId, lat, lon }) {
  const map = useMap();
  useEffect(() => {
    if (vehicleId != null && lat != null && lon != null) map.flyTo([lat, lon], 16, { duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId, map]);
  return null;
}

// Échap = retour à la vue d'ensemble.
function EscapeToReset({ onReset }) {
  useEffect(() => {
    const h = e => { if (e.key === "Escape") onReset(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onReset]);
  return null;
}

// Recherche de ligne : cadre la carte sur le ou les tracés trouvés, une seule
// fois par nouvelle recherche (pas à chaque rafraîchissement des véhicules).
function FitToLines({ lines, allTraces }) {
  const map = useMap();
  const key = lines ? [...lines].sort().join("|") : "";
  useEffect(() => {
    if (!key || !allTraces) return;
    const pts = [];
    for (const n of key.split("|")) {
      const t = allTraces.get(n);
      if (t) for (const seg of t.segments) for (const p of seg) pts.push(p);
    }
    if (pts.length > 1) map.flyToBounds(pts, { padding: [60, 60], duration: 0.8, maxZoom: 15 });
  }, [key, allTraces, map]);
  return null;
}

// Remonte le niveau de zoom courant au parent : au zoom large, on allège les
// marqueurs (cône de direction, taille) pour éviter la bouillie visuelle
// quand beaucoup de véhicules sont proches en pixels malgré une grande
// distance réelle.
function ZoomWatcher({ onZoom }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  useEffect(() => { onZoom(map.getZoom()); }, [map, onZoom]);
  return null;
}

export default function MapView({
  theme, dataBase = "", vehicules = [], delays, sortedVehicles, selectedVehicle, selectedVehicleObj,
  selectedLine, selectedRouteData, nextStops, filters, mapRef, onVehicleClick, onDeselect,
  filtreLigne, setFiltreLigne, searchedLines, filterChips, toggleFilter, lastUpdate, error, allTraces,
  // Message affiché quand le flux temps réel ne répond pas (ex. source coupée).
  rtUnavailableMessage = null,
  // Positions calculées d'après les horaires (pas de temps réel) : statut
  // « Prévisionnel » au lieu de l'heure du dernier flux.
  planned = false,
  center = MTP_CENTER, zoom = 13,
  // Réglages de personnalisation (cf. useSettings) : flèche de direction sur
  // les marqueurs, allègement automatique au dézoom.
  showDirectionArrow = true, autoDeclutter = true,
  // Panneaux latéraux (vision desktop) : ligne (thermomètre vertical) puis,
  // à sa droite, arrêt. Pilotés par le parent (App.jsx / GenericApp.jsx) pour
  // que tout déclencheur (clic véhicule, thermomètre, arrêt) les ouvre pareil.
  lineDrawer, stopDrawer, onOpenLine, onCloseLine, onOpenStop, onCloseStop,
}) {
  const { isDark, mapTile } = theme;
  const [currentZoom, setCurrentZoom] = useState(zoom);

  // Paramètres visuels des tracés selon l'état de sélection
  const hasSelection = !!selectedLine;

  // Retour à la vue d'ensemble : désélectionne tout, ferme les panneaux,
  // vide la recherche et recadre sur le réseau.
  const resetView = useCallback(() => {
    onDeselect?.();
    setFiltreLigne?.("");
    mapRef.current?.setView(center, zoom);
  }, [onDeselect, setFiltreLigne, mapRef, center, zoom]);

  return (
    <div className="map">
      <MapContainer
        center={center}
        zoom={zoom}
        ref={mapRef}
        zoomControl={false}
      >
        <TileLayer attribution="&copy; OpenStreetMap contributors &copy; CARTO" url={mapTile} />
        <ZoomWatcher onZoom={setCurrentZoom} />
        {!hasSelection && <FitToLines lines={searchedLines} allTraces={allTraces} />}

        {/* ── Tracés permanents de toutes les lignes ── */}
        {allTraces && [...allTraces.entries()].map(([num, { color, type, segments }]) => {
          // Respecter les filtres de type
          if (type === "tram"    && !filters.showTrams)    return null;
          if (type === "bustram" && !filters.showBustrams) return null;
          if (type === "bus"     && !filters.showBus)      return null;

          // Une sélection (clic) prime sur la recherche ; sinon la recherche
          // met en valeur les lignes trouvées et atténue les autres.
          const isSearching = !hasSelection && !!searchedLines?.size;
          const isSelected = hasSelection
            ? selectedLine?.short_name === num
            : isSearching && searchedLines.has(num);
          const isDimmed   = (hasSelection || isSearching) && !isSelected;

          // Épaisseur : tram plus épais que bus, encore plus si sélectionné
          const weight = isSelected
            ? (type === "tram" || type === "bustram" ? 7 : 5)
            : (type === "tram" || type === "bustram" ? 3.5 : 2);

          // Opacité : mise en valeur de la ligne sélectionnée, atténuation des autres
          const opacity = isSelected ? 0.95 : isDimmed ? 0.12 : (type === "bus" ? 0.45 : 0.6);

          return segments.map((seg, si) =>
            seg.length > 1 ? (
              <Polyline
                key={`${num}-${si}`}
                positions={seg}
                // react-leaflet v4 ne met à jour le style qu'au travers de
                // pathOptions : avec color/weight/opacity en props directes,
                // la mise en valeur (sélection, recherche) ne s'appliquait jamais.
                pathOptions={{ color, weight, opacity, lineCap: "round", lineJoin: "round" }}
                eventHandlers={{
                  click: () => onOpenLine?.({ short_name: num, color: color.replace("#", ""), type }),
                }}
              />
            ) : null
          );
        })}

        {/* Arrêts de la ligne sélectionnée (si filtre activé) */}
        {filters.showStops && selectedRouteData?.stops?.map((s, i) => (
          <CircleMarker key={i} center={[s.lat, s.lon]} radius={5} fillColor="#fff" color={`#${selectedRouteData.color}`} weight={3} fillOpacity={1}>
            <Popup>
              <div className="popup-simple">
                <strong>{s.name}</strong>
                <span>Ligne {selectedRouteData.short_name}{s.count > 1 ? " · aller + retour" : ""}</span>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Marqueurs véhicules */}
        {sortedVehicles.filter(v => v.lat != null && v.lon != null).map(v => (
          <VehicleMarker key={v.id} v={v} isSelected={selectedVehicle === v.id} onClick={() => onVehicleClick(v)} isDark={isDark} zoom={currentZoom} delaySec={delays?.get(v.trip_id)} showArrow={showDirectionArrow} autoDeclutter={autoDeclutter} />
        ))}

        {selectedVehicleObj && <FlyTo vehicleId={selectedVehicleObj.id} lat={selectedVehicleObj.lat} lon={selectedVehicleObj.lon} />}
      </MapContainer>

      {(hasSelection || selectedVehicle != null) && <EscapeToReset onReset={resetView} />}

      {/* Bouton retour : visible dès qu'une ligne ou un véhicule est sélectionné */}
      {(hasSelection || selectedVehicle != null) && (
        <button type="button" className="reset-view" onClick={resetView} title="Retour à la vue d'ensemble (Échap)">
          <Icon name="back" size={16} strokeWidth={2} />
          Vue d'ensemble
          <kbd>Échap</kbd>
        </button>
      )}

      {/* Recherche + filtres */}
      <div className="map-top">
        <div className="map-searchrow">
          <div className="searchbox overlay wimt-search">
            <Icon name="search" size={16} strokeWidth={2} />
            <input
              type="text"
              placeholder="Ligne ou arrêt"
              aria-label="Filtrer par ligne ou arrêt"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              value={filtreLigne}
              onChange={e => setFiltreLigne(e.target.value)}
            />
            {filtreLigne && (
              <button type="button" className="close-btn" onClick={() => setFiltreLigne("")} aria-label="Effacer la recherche">
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
          <button
            type="button"
            className="icon-btn overlay"
            onClick={() => { mapRef.current?.setView(center, zoom); onDeselect(); }}
            title="Recentrer"
            aria-label="Recentrer la carte"
          >
            <Icon name="locate" size={18} />
          </button>
        </div>

        <div className="chips no-scrollbar" role="group" aria-label="Filtres">
          {filterChips.map(({ key, label, type, count }) => (
            <button
              key={key}
              type="button"
              className="chip"
              aria-pressed={!!filters[key]}
              onClick={() => toggleFilter(key)}
              style={{ "--chip": `var(--${type})` }}
            >
              <span className="chip-swatch" aria-hidden="true" />
              {label}
              {count != null && <span className="chip-count">{count}</span>}
            </button>
          ))}
          <button
            type="button"
            className="chip"
            aria-pressed={!!filters.showStops}
            onClick={() => toggleFilter("showStops")}
          >
            <span className="chip-swatch is-round" aria-hidden="true" />
            Arrêts
          </button>
        </div>
      </div>

      {/* Zoom */}
      <div className="zoom overlay">
        <button type="button" className="icon-btn" onClick={() => mapRef.current?.zoomIn()} aria-label="Zoomer"><Icon name="plus" /></button>
        <button type="button" className="icon-btn" onClick={() => mapRef.current?.zoomOut()} aria-label="Dézoomer"><Icon name="minus" /></button>
      </div>

      {/* Bandeau : flux temps réel indisponible à la source */}
      {error && rtUnavailableMessage && (
        <div className="rt-banner overlay" role="status">
          <Icon name="warn" size={14} strokeWidth={2} />
          <span>{rtUnavailableMessage}</span>
        </div>
      )}

      {/* Heure de la dernière mise à jour */}
      <div className="status overlay" role="status">
        {planned ? (
          <>
            <span className="dot is-planned" aria-hidden="true" />
            <span title="Positions calculées d'après les horaires théoriques, pas de temps réel">Prévisionnel</span>
          </>
        ) : (
          <>
            <span className={`dot ${error ? "is-late" : lastUpdate ? "is-ok" : "is-warn"}`} aria-hidden="true" />
            {error
              ? "Temps réel indisponible"
              : lastUpdate
                ? <span className="mono">{lastUpdate.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                : "Connexion…"}
          </>
        )}
      </div>

      {/* Panneaux ligne (plan vertical) + arrêt, ouverts par clic sur une
          ligne ou un véhicule. Côte à côte, défilement horizontal si l'écran
          est trop étroit pour les deux. */}
      {lineDrawer && (
        <div className="drawers">
          <div className="drawer">
            <LineDrawer
              dataBase={dataBase}
              line={lineDrawer}
              vehicules={vehicules}
              nextStops={nextStops}
              delays={delays}
              selectedVehicle={selectedVehicle}
              onVehicleClick={onVehicleClick}
              onOpenStop={onOpenStop}
              onClose={onCloseLine}
            />
          </div>

          {stopDrawer && (
            <div className="drawer">
              <StopDetail
                t={theme}
                dataBase={dataBase}
                group={{ name: stopDrawer.name, entries: [{ id: stopDrawer.id, lat: stopDrawer.lat, lon: stopDrawer.lon, types: [stopDrawer.type] }] }}
                entry={{ id: stopDrawer.id, lat: stopDrawer.lat, lon: stopDrawer.lon, types: [stopDrawer.type] }}
                vehicules={vehicules}
                nextStops={nextStops}
                onTrackVehicle={(v) => { onVehicleClick(v); }}
                onSwitchEntry={() => {}}
                onClose={onCloseStop}
                showMiniMap={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

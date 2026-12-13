import { useState, useRef, useCallback, useEffect, useMemo, lazy, Suspense } from "react";
import "leaflet/dist/leaflet.css";

import { useVehicles, GTFS_RT_URL } from "./hooks/useVehicles";
import { useNextStop } from "./hooks/useNextStop";
import { useAllTraces } from "./hooks/useAllTraces";
import { useTripDelays } from "./hooks/useTripDelays";
import { useSettings } from "./hooks/useSettings";
import { mergeStopsByProximity } from "./lib/mergeStops.js";
import { getTheme, applyTheme } from "./theme";
import SplashScreen from "./components/SplashScreen";
import SettingsPanel from "./components/SettingsPanel";
import TabBar from "./components/TabBar";
import { AppHeader, Icon, TABS, TabLoader } from "./components/ui";
import { matchLines, vehicleMatchesSearch } from "./lib/matchLines";

// ── Lazy imports : chaque onglet charge son code à la première visite ──────────
const MapView            = lazy(() => import("./components/MapView"));
const ArretPanel         = lazy(() => import("./components/ArretPanel"));
const ThermometresPanel  = lazy(() => import("./components/ThermometresPanel"));
const AboutPanel         = lazy(() => import("./components/AboutPanel"));

// ─────────────────────────────────────────────────────────────────────────────

const EMPTY_MAP = new Map();

// Filtres de la carte : une famille de véhicules par interrupteur.
const FILTER_CHIPS = [
  { key: "showTrams",    label: "Trams",   type: "tram" },
  { key: "showBustrams", label: "BusTram", type: "bustram" },
  { key: "showBus",      label: "Bus",     type: "bus" },
];

// ─────────────────────────────────────────────────────────────────────────────

export default function WimT() {
  const [showSplash, setShowSplash] = useState(true);

  const { vehicules, lastUpdate, error, gtfsRef } = useVehicles();
  const nextStops = useNextStop(vehicules);
  const allTraces = useAllTraces();
  // Retards en direct (secondes) par trip_id, fournis par TAM via le flux
  // TripUpdate. Uniquement Montpellier pour l'instant (seul réseau dont le
  // flux expose un delay déjà calculé).
  const delays = useTripDelays(`${GTFS_RT_URL}?feed=tripupdate`);
  const { settings, toggleSetting } = useSettings();

  const [theme, setTheme]     = useState(() => localStorage.getItem("wimt-theme") || "dark");
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState("live");
  const [filtreLigne, setFiltreLigne] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedLine, setSelectedLine] = useState(null);
  const [selectedRouteData, setSelectedRouteData] = useState(null);
  // Panneaux latéraux (vision desktop) : ligne (thermomètre vertical) puis,
  // à sa droite, arrêt. Remplacent l'ancien panneau horizontal du bas.
  const [lineDrawer, setLineDrawer] = useState(null); // { short_name, color, type }
  const [stopDrawer, setStopDrawer] = useState(null); // { id, name, lat, lon, type }
  const [filters, setFilters] = useState({
    showTrams: true, showBustrams: true, showBus: true,
    showStops: false,
  });

  const mapRef = useRef(null);
  const t = getTheme(theme === "dark");

  useEffect(() => {
    localStorage.setItem("wimt-theme", theme);
    // Variables CSS du thème + UI native du navigateur (scrollbars, champ
    // date, barre d'adresse mobile).
    applyTheme(theme);
  }, [theme]);

  const toggleFilter = useCallback((key) => setFilters(prev => ({ ...prev, [key]: !prev[key] })), []);

  const handleVehicleClick = useCallback((v) => {
    setSelectedVehicle(v.id);
    setActiveTab("live");
    if (mapRef.current) mapRef.current.flyTo([v.lat, v.lon], 16, { duration: 0.8 });
    setSelectedLine({
      short_name: v.route_short_name,
      color: v.route_color,
      text_color: v.route_text_color,
      type: v.vehicleType,
    });
    setLineDrawer({ short_name: v.route_short_name, color: v.route_color, type: v.vehicleType });
    setStopDrawer(null);
    const gtfs = gtfsRef.current;
    if (!gtfs) return;
    const num = v.route_short_name;
    const dir = v.direction_id === "1" || v.direction_id === 1 ? "retour" : "aller";
    let trace = [], stops = [];
    if (v.vehicleType === "tram") {
      const tr = gtfs.tramTraces.get(num);
      trace = tr ? (tr[dir].length ? tr[dir] : tr.aller) : [];
      stops = gtfs.tramStops.get(num) || [];
    } else {
      const tr = gtfs.busTraces.get(num);
      trace = tr ? (tr[dir].length ? tr[dir] : tr.aller) : [];
      stops = gtfs.busStops.get(num) || [];
    }
    setSelectedRouteData({ trace, stops: settings.mergeStops ? mergeStopsByProximity(stops) : stops, color: v.route_color, short_name: num });
  }, [gtfsRef, settings.mergeStops]);

  const handleDeselect = useCallback(() => {
    setSelectedVehicle(null);
    setSelectedLine(null);
    setSelectedRouteData(null);
    setLineDrawer(null);
    setStopDrawer(null);
  }, []);

  const searchedLines = useMemo(
    () => matchLines(filtreLigne, [...(allTraces ? allTraces.keys() : []), ...vehicules.map(v => v.route_short_name)]),
    [filtreLigne, allTraces, vehicules]
  );

  const vehiculesFiltres = vehicules.filter(v => {
    if (!filters.showTrams    && v.vehicleType === "tram")    return false;
    if (!filters.showBustrams && v.vehicleType === "bustram") return false;
    if (!filters.showBus      && v.vehicleType === "bus")     return false;
    return vehicleMatchesSearch(v, filtreLigne, searchedLines);
  });

  const sortedVehicles = vehiculesFiltres.toSorted((a, b) =>
    a.route_short_name.localeCompare(b.route_short_name, undefined, { numeric: true })
  );

  const selectedVehicleObj = vehicules.find(v => v.id === selectedVehicle);
  const lineVehicles = selectedLine
    ? vehicules.filter(v => v.route_short_name === selectedLine.short_name)
    : [];

  const isLiveTab = activeTab === "live";

  // Compteurs par famille, affichés dans les filtres de la carte
  const filterChips = FILTER_CHIPS.map(c => ({ ...c, count: vehicules.filter(v => v.vehicleType === c.type).length }));

  return (
    <div className="app">

      {showSplash && <SplashScreen onEnter={() => setShowSplash(false)} />}

      <AppHeader
        tagline="Where is my TaM"
        theme={theme}
        onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        onOpenSettings={() => setShowSettings(true)}
      />

      {showSettings && (
        <SettingsPanel settings={settings} onToggle={toggleSetting} onClose={() => setShowSettings(false)} />
      )}

      <div className="app-body">

        {/* Panneau plein écran (tous les onglets hors carte) */}
        <div className="app-panel" hidden={isLiveTab}>
          <Suspense fallback={<TabLoader kind={activeTab} />}>
            {activeTab === "thermo" && (
              <ThermometresPanel
                vehicules={vehicules}
                nextStops={nextStops}
                onVehicleClick={handleVehicleClick}
              />
            )}
            {activeTab === "arret" && (
              <ArretPanel
                theme={t}
                vehicules={vehicules}
                nextStops={nextStops}
                onTrackVehicle={(v) => { setActiveTab("live"); handleVehicleClick(v); }}
              />
            )}
            {activeTab === "about" && <AboutPanel />}
          </Suspense>
        </div>

        {/* Carte (toujours montée pour garder Leaflet vivant, cachée sur les autres onglets) */}
        <div className="app-panel" hidden={!isLiveTab}>
          <Suspense fallback={<TabLoader />}>
            <MapView
              theme={t}
              dataBase=""
              vehicules={vehicules}
              delays={settings.showDelayBadge ? delays : EMPTY_MAP}
              showDirectionArrow={settings.showDirectionArrow}
              autoDeclutter={settings.autoDeclutter}
              allTraces={allTraces}
              searchedLines={searchedLines}
              sortedVehicles={sortedVehicles}
              selectedVehicle={selectedVehicle}
              selectedVehicleObj={selectedVehicleObj}
              selectedLine={selectedLine}
              lineVehicles={lineVehicles}
              selectedRouteData={selectedRouteData}
              lineDrawer={lineDrawer}
              stopDrawer={stopDrawer}
              onOpenLine={l => { setLineDrawer(l); setStopDrawer(null); }}
              onCloseLine={() => { setLineDrawer(null); setStopDrawer(null); }}
              onOpenStop={setStopDrawer}
              onCloseStop={() => setStopDrawer(null)}
              filters={filters}
              mapRef={mapRef}
              onVehicleClick={handleVehicleClick}
              onDeselect={handleDeselect}
              filtreLigne={filtreLigne}
              setFiltreLigne={setFiltreLigne}
              filterChips={filterChips}
              toggleFilter={toggleFilter}
              lastUpdate={lastUpdate}
              error={error}
              nextStops={nextStops}
            />
          </Suspense>
        </div>
      </div>

      <TabBar
        tabs={TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        renderIcon={(tab) => <Icon name={tab.icon} size={20} />}
      />
    </div>
  );
}

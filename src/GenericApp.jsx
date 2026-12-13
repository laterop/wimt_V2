import { useState, useRef, useCallback, useEffect, useMemo, lazy, Suspense } from "react";
import "leaflet/dist/leaflet.css";

import { useScheduledVehicles } from "./hooks/useScheduledVehicles.js";
import { useVehiclesGeneric } from "./hooks/useVehiclesGeneric";
import { useTracesGeneric } from "./hooks/useTracesGeneric";
import { useNextStop } from "./hooks/useNextStop";
import { useSettings } from "./hooks/useSettings";
import { mergeStopsByProximity } from "./lib/mergeStops.js";
import { getTheme, applyTheme } from "./theme";
import SplashScreenGeneric from "./components/SplashScreenGeneric";
import SettingsPanel from "./components/SettingsPanel";
import TabBar from "./components/TabBar";
import { AppHeader, Icon, TABS, TabLoader } from "./components/ui";
import { matchLines, vehicleMatchesSearch } from "./lib/matchLines";

// App générique pour tout réseau "GTFS standard" (Nîmes, liO Occitanie...),
// piloté entièrement par l'objet `network` (voir src/networks.js).

const MapView            = lazy(() => import("./components/MapView"));
const ArretPanel         = lazy(() => import("./components/ArretPanel"));
const ThermometresPanel  = lazy(() => import("./components/ThermometresPanel"));
const AboutPanelGeneric  = lazy(() => import("./components/AboutPanelGeneric"));

const BUS_CHIP     = { key: "showBus",      label: "Bus",     type: "bus" };
const BUSTRAM_CHIP = { key: "showBustrams", label: "BusTram", type: "bustram" };

export default function GenericApp({ network }) {
  const [showSplash, setShowSplash] = useState(true);

  const hasBustram = (network.busTramPrefixes || []).length > 0;
  const FILTER_CHIPS = hasBustram ? [BUSTRAM_CHIP, BUS_CHIP] : [BUS_CHIP];

  const { vehicules: liveVehicules, lastUpdate, error, gtfsRef } = useVehiclesGeneric({
    dataBase: network.dataBase,
    vehiclePositionsUrl: network.vehiclePositionsUrl,
    format: network.vehicleFormat || "json",
    busTramPrefixes: network.busTramPrefixes || [],
    unknownRoute: network.unknownRoute,
    matchUnknownTrips: !!network.matchUnknownTrips,
  });
  // Sans temps réel (flux en erreur ou vide), on affiche des positions
  // estimées à partir des horaires théoriques, si le réseau le permet.
  const liveMissing = !!error || (lastUpdate != null && liveVehicules.length === 0);
  // scheduleAlways : le flux temps réel ne couvre qu'une partie du réseau
  // (Perpignan : cars scolaires seulement), les autres lignes sont toujours
  // estimées d'après les horaires et affichées à côté des véhicules live.
  const useEstimates = !!network.scheduleAlways || (!!network.scheduleFallback && liveMissing);
  const scheduledVehicules = useScheduledVehicles({
    dataBase: network.dataBase,
    enabled: useEstimates,
    busTramPrefixes: network.busTramPrefixes || [],
  });
  const vehicules = useMemo(
    () => network.scheduleAlways
      ? [...scheduledVehicules, ...liveVehicules]
      : (useEstimates ? scheduledVehicules : liveVehicules),
    [network.scheduleAlways, useEstimates, scheduledVehicules, liveVehicules],
  );
  const nextStops = useNextStop(vehicules, network.dataBase);
  const allTraces = useTracesGeneric(network.dataBase);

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
  const [lineDrawer, setLineDrawer] = useState(null);
  const [stopDrawer, setStopDrawer] = useState(null);
  const [filters, setFilters] = useState({ showBus: true, showBustrams: true, showStops: false });

  const mapRef = useRef(null);
  const t = getTheme(theme === "dark");

  useEffect(() => {
    localStorage.setItem("wimt-theme", theme);
    // Variables CSS du thème + UI native du navigateur.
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
    const gtfsData = gtfsRef.current;
    const route = gtfsData?.[v.route_id];
    const stops = route?.stops || [];
    setSelectedRouteData({
      trace: [],
      stops: settings.mergeStops ? mergeStopsByProximity(stops) : stops,
      color: v.route_color,
      short_name: v.route_short_name,
    });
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

      {showSplash && <SplashScreenGeneric network={network} onEnter={() => setShowSplash(false)} />}

      <AppHeader
        tagline={network.tagline}
        theme={theme}
        onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        onOpenSettings={() => setShowSettings(true)}
      />

      {showSettings && (
        <SettingsPanel settings={settings} onToggle={toggleSetting} onClose={() => setShowSettings(false)} />
      )}

      <div className="app-body">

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
                dataBase={network.dataBase}
                onTrackVehicle={(v) => { setActiveTab("live"); handleVehicleClick(v); }}
              />
            )}
            {activeTab === "about" && <AboutPanelGeneric network={network} />}
          </Suspense>
        </div>

        <div className="app-panel" hidden={!isLiveTab}>
          <Suspense fallback={<TabLoader />}>
            <MapView
              theme={t}
              dataBase={network.dataBase}
              vehicules={vehicules}
              showDirectionArrow={settings.showDirectionArrow}
              autoDeclutter={settings.autoDeclutter}
              allTraces={allTraces}
              searchedLines={searchedLines}
              center={network.center}
              zoom={network.zoom}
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
              error={error || (useEstimates && !network.scheduleAlways ? "Temps réel vide" : null)}
              rtUnavailableMessage={
                useEstimates
                  ? `Temps réel ${network.operator} indisponible : positions estimées d'après les horaires théoriques.`
                  : `Les positions des véhicules ${network.operator} ne sont pas disponibles pour le moment : ` +
                    `le flux temps réel publié par ${network.rtCreditLabel || network.dataSourceLabel} ne répond pas. ` +
                    `La carte se mettra à jour automatiquement dès son retour.`
              }
              planned={useEstimates}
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

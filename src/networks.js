// networks.js
// Configuration des réseaux "GTFS standard" (hors Montpellier, qui a son propre
// pipeline). Consommé par GenericApp.jsx via un main-<network>.jsx dédié.

export const NIMES = {
  id: "nimes",
  cityName: "Nîmes",
  locationLabel: "à Nîmes",
  operator: "Tango",
  tagline: "Where is my Tango",
  center: [43.8367, 4.3601],
  zoom: 13,
  dataBase: "nimes/",
  vehiclePositionsUrl: "https://wimt-proxy.drivedemerde.workers.dev?feed=nimes-vehicle",
  vehicleFormat: "json",
  // Lignes T1-T5 : BHNS / lignes premium Tango, distinctes des bus classiques.
  busTramPrefixes: ["T"],
  dataSourceLabel: "transport.data.gouv.fr",
  dataSourceUrl: "https://transport.data.gouv.fr/datasets/offre-de-transport-du-reseau-tango-de-nimes-metropole-gtfs-gtfs-rt",
  rtCreditLabel: "gtfs.bus-tracker.fr",
  rtCreditUrl: "https://gtfs.bus-tracker.fr",
  // Sans temps réel, positions estimées d'après les horaires (public/nimes/schedule.json).
  scheduleFallback: true,
};

// liO Occitanie : réseau régional de cars interurbains (13 départements).
// Ce n'est pas un réseau urbain — pas de bus de ville, mais des lignes qui
// relient les villes et villages d'un même département aux pôles urbains.
export const LIO = {
  id: "lio",
  cityName: "Occitanie",
  locationLabel: "en Occitanie",
  operator: "liO",
  tagline: "Where is my liO",
  // Centre approximatif de la région, zoom large car le réseau couvre
  // une grande partie de l'Occitanie (13 départements).
  center: [43.6, 2.3],
  zoom: 8,
  dataBase: "lio/",
  vehiclePositionsUrl: "https://wimt-proxy.drivedemerde.workers.dev?feed=lio-vehicle",
  vehicleFormat: "protobuf",
  // Réseau de cars uniquement, pas de ligne premium à distinguer.
  busTramPrefixes: [],
  dataSourceLabel: "transport.data.gouv.fr",
  dataSourceUrl: "https://transport.data.gouv.fr/datasets/reseau-lio-occitanie",
  rtCreditLabel: "lio.2cloud.app",
  rtCreditUrl: "https://transport.data.gouv.fr/resources/84094",
};

// Sankéo (Perpignan) : GTFS statique = lignes régulières + lignes scolaires
// fusionnées (ids Mecatran). Les régulières n'ont pas de GPS : positions estimées
// d'après les horaires (schedule.json, régulières seulement). Les cars scolaires
// sont live (flux Zenbus, ids zenbus:Line:… inconnus du GTFS) et rattachés à leur
// ligne via trip-index.json (heure de départ + position) ; à défaut, libellé "SCO".
export const PERPIGNAN = {
  id: "perpignan",
  cityName: "Perpignan",
  locationLabel: "à Perpignan",
  operator: "Sankéo",
  tagline: "Where is my Sankéo",
  center: [42.6986, 2.8956],
  zoom: 12,
  dataBase: "perpignan/",
  vehiclePositionsUrl: "https://wimt-proxy.drivedemerde.workers.dev?feed=perpignan-vehicle",
  vehicleFormat: "protobuf",
  busTramPrefixes: [],
  dataSourceLabel: "transport.data.gouv.fr",
  dataSourceUrl: "https://transport.data.gouv.fr/datasets/gtfs-sankeo",
  rtCreditLabel: "Zenbus",
  rtCreditUrl: "https://transport.data.gouv.fr/resources/82273",
  scheduleAlways: true,
  matchUnknownTrips: true,
  unknownRoute: { short_name: "SCO", long_name: "Ligne scolaire", color: "6b7280", text_color: "FFFFFF", type: 3 },
};

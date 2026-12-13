import L from "leaflet";
import { Marker, Popup } from "react-leaflet";
import { formatDelay } from "../lib/formatDelay.js";
import { Icon, LineBadge, typeLabel } from "./ui";

// Génère un point sur un cercle à partir d'un angle (en degrés, 0=haut, sens horaire)
function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function buildIcon({ bg, fg, label, dotSize, isSelected, bearing, showCone, showLabel, delay, showDelay, estimated, square }) {
  const hasBearing = showCone && bearing !== null && bearing !== undefined && !isNaN(bearing);
  const hasDelay   = showDelay && delay != null;

  // Dimensions du SVG global
  const r          = dotSize / 2;           // rayon du cercle du marqueur
  const arrowLen   = dotSize * 0.62;        // longueur de la flèche, au-delà du cercle
  const badgeW     = delay?.label.length > 2 ? 24 : 18;
  const padCone    = hasBearing ? arrowLen + 3 : 3;
  const padBadge   = hasDelay ? (r + badgeW - r * 0.75) : 3; // marge à droite pour le badge de retard
  const pad        = Math.max(padCone, padBadge, 3); // padding autour du dot
  const svgSize    = dotSize + pad * 2;     // taille totale du SVG
  const cx         = svgSize / 2;
  const cy         = svgSize / 2;
  const fontSize   = dotSize <= 22 ? 8 : 10;
  const ringW      = isSelected ? 2.5 : 1.8;

  // Flèche de direction : petit triangle plein, collé au bord du cercle et
  // pointant dans le sens du véhicule (bearing). Remplace l'ancien cône en
  // dégradé radial, dont la taille fixe en pixels créait des halos flous
  // superposés dès que plusieurs véhicules étaient proches à l'écran.
  const coneHtml = hasBearing ? (() => {
    const baseHalf = 11; // demi-largeur angulaire de la base, en degrés
    const tipR   = r + arrowLen;
    const baseR  = r + 1;
    const [tx, ty]   = polar(cx, cy, tipR, bearing);
    const [lx, ly]   = polar(cx, cy, baseR, bearing - baseHalf);
    const [rx, ry]   = polar(cx, cy, baseR, bearing + baseHalf);
    return `<path d="M ${tx} ${ty} L ${lx} ${ly} L ${rx} ${ry} Z" fill="${bg}" stroke="white" stroke-width="1.2" stroke-linejoin="miter"/>`;
  })() : "";

  // Cercle du marqueur
  // Sélection : liseré jaune signal, comme l'état actif de l'interface
  const ring = isSelected
    ? (square
        ? `<rect x="${cx - r - 4}" y="${cy - r - 4}" width="${2 * r + 8}" height="${2 * r + 8}" rx="3" fill="none" stroke="#ffc400" stroke-width="3"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="none" stroke="#ffc400" stroke-width="3"/>`)
    : "";

  // Badge de retard : petite pastille en haut à droite du marqueur, façon
  // badge de notification. "0" en vert = à l'heure, orange/rouge en retard,
  // bleu en avance.
  const badgeHtml = hasDelay ? (() => {
    const bx = cx + r * 0.72;
    const by = cy - r * 0.72;
    return `
      <rect x="${bx - badgeW / 2}" y="${by - 7}" width="${badgeW}" height="14" rx="2"
        fill="${delay.color}" stroke="white" stroke-width="1.3"/>
      <text x="${bx}" y="${by + 1}" text-anchor="middle" dominant-baseline="central"
        font-family="'Overpass Mono Variable',ui-monospace,monospace" font-size="9" font-weight="700" fill="#fff">${delay.label}</text>`;
  })() : "";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         width="${svgSize}" height="${svgSize}"
         viewBox="0 0 ${svgSize} ${svgSize}"
         style="overflow:visible;display:block;">
      ${coneHtml}
      ${ring}
      ${square
        ? `<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" rx="${Math.min(3, r / 3)}"`
        : `<circle cx="${cx}" cy="${cy}" r="${r}"`}
        fill="${bg}" ${estimated ? `fill-opacity="0.7"` : ""}
        stroke="white"
        stroke-width="${ringW}" ${estimated ? `stroke-dasharray="3 2"` : ""}/>
      ${showLabel ? `<text x="${cx}" y="${cy + fontSize * 0.08}"
        text-anchor="middle" dominant-baseline="central"
        font-family="'Overpass Variable',Arial,sans-serif"
        font-size="${fontSize}" font-weight="800"
        fill="${fg}">${label}</text>` : ""}
      ${badgeHtml}
    </svg>`;

  return L.divIcon({
    className: "",
    html: svg,
    iconSize:   [svgSize, svgSize],
    iconAnchor: [cx, cy],   // ancré sur le centre du cercle
  });
}

export default function VehicleMarker({ v, isSelected, onClick, isDark, zoom = 14, delaySec, showArrow = true, autoDeclutter = true }) {
  const bg    = `#${v.route_color || "0074c9"}`;
  const fg    = `#${v.route_text_color || "ffffff"}`;
  const label = v.route_short_name.length > 3
    ? v.route_short_name.slice(0, 3)
    : v.route_short_name;

  // Allègement des marqueurs au zoom large : le cône de direction a une
  // taille fixe en pixels, donc à l'échelle métropole il finit par recouvrir
  // toute la carte de halos superposés. Le sélectionné garde toujours son
  // détail complet, pour rester repérable même après un dézoom. Ces seuils
  // ne s'appliquent que si l'allègement auto est activé dans les réglages ;
  // la flèche de direction reste par ailleurs une option indépendante.
  const showCone  = showArrow && (isSelected || !autoDeclutter || zoom >= 14);
  const showLabel = isSelected || !autoDeclutter || zoom >= 12;
  const showDelay = isSelected || !autoDeclutter || zoom >= 14;
  const dotSize   = isSelected ? 30 : !autoDeclutter ? 22 : zoom >= 14 ? 22 : zoom >= 12 ? 16 : 9;
  const delay     = formatDelay(delaySec);

  const icon = buildIcon({
    bg, fg, label, dotSize, isSelected, showCone, showLabel, showDelay, delay,
    bearing: v.bearing,
    estimated: !!v.estimated,
    // Même code que les pastilles : rond pour tram/BusTram, carré pour bus
    square: v.vehicleType !== "tram" && v.vehicleType !== "bustram",
  });

  const dirLabel = (v.direction_id === 0 || v.direction_id === "0") ? "Aller" : "Retour";
  const moving = (v.speed ?? 0) > 0;

  return (
    <Marker position={[v.lat, v.lon]} icon={icon} eventHandlers={{ click: onClick }}>
      <Popup>
        <div className="vpop" style={{ "--line": bg, "--line-fg": fg }}>
          <div className="vpop-head">
            <LineBadge name={v.route_short_name} color={bg} textColor={fg} type={v.vehicleType} size="lg" />
            <div>
              <div className="vpop-title">Ligne {v.route_short_name}</div>
              <div className="vpop-type">{typeLabel(v.vehicleType)}</div>
            </div>
          </div>

          <div className="vpop-body">
            <div className="vpop-dir">
              <span className="kicker">Direction</span>
              {v.headsign}
            </div>

            <div className="vpop-tags">
              <span className="tag">{dirLabel}</span>
              {delay && (
                <span className="tag tag--delay" style={{ "--delay": delay.color }} title={delay.title}>
                  {delay.title}
                </span>
              )}
            </div>

            {v.estimated && (
              <div className="vpop-note">
                <Icon name="warn" size={14} strokeWidth={2} />
                Position estimée d'après les horaires théoriques, pas de temps réel.
              </div>
            )}

            {v.route_long_name && <div className="vpop-long">{v.route_long_name}</div>}

            <div className="vpop-foot">
              <span className={`dot ${moving ? "is-ok" : "is-warn"}`} aria-hidden="true" />
              <span className={moving ? "mono" : undefined}>
                {v.estimated ? "Estimé" : moving ? `${Math.round(v.speed)} km/h` : "À l'arrêt"}
              </span>
              <span className="mono">#{v.id}</span>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

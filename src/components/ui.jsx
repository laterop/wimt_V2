// ui.jsx
// Petites briques visuelles partagées : icônes au trait, pastilles de ligne,
// logo, en-tête d'appli. Les styles vivent dans src/styles/*.css ; ici on ne
// pose que des classes et, pour les couleurs de ligne venues du GTFS, une
// variable CSS (--line / --line-fg).

const PATHS = {
  home:     "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
  settings: "M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6",
  sun:      "M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  moon:     "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  search:   "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21",
  close:    "M6 6l12 12M18 6 6 18",
  locate:   "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4",
  plus:     "M12 5v14M5 12h14",
  minus:    "M5 12h14",
  back:     "M19 12H5M11 6l-6 6 6 6",
  arrow:    "M5 12h14M13 6l6 6-6 6",
  chevL:    "M15 6l-6 6 6 6",
  chevR:    "M9 6l6 6-6 6",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  map:      "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  lines:    "M5 3v18M5 7h14M5 12h10M5 17h12",
  pin:      "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  info:     "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5",
  warn:     "M12 3 2 20h20zM12 10v4M12 17v.5",
  clock:    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
};

export function Icon({ name, size = 18, className = "", strokeWidth = 1.75, ...rest }) {
  return (
    <svg
      aria-hidden="true" focusable="false"
      width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="square" strokeLinejoin="miter"
      className={`ico ${className}`} {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function GithubMark({ size = 18 }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width={size} height={size} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
    </svg>
  );
}

/** Libellé lisible d'un type de véhicule. */
export function typeLabel(type) {
  return type === "tram" ? "Tramway" : type === "bustram" || type === "brt" ? "BusTram" : "Bus";
}

/**
 * Pastille de ligne, comme sur les plans de réseau : ronde pour le tram et
 * le BusTram, carrée pour le bus. Couleur et texte issus du GTFS.
 */
export function LineBadge({ name, color, textColor, type = "bus", size = "md", className = "", as: Tag = "span", ...rest }) {
  const shape = type === "tram" || type === "bustram" || type === "brt" ? "is-round" : "is-square";
  const bg = color ? (color.startsWith("#") ? color : `#${color}`) : "var(--ink)";
  const fg = textColor ? (textColor.startsWith("#") ? textColor : `#${textColor}`) : "#fff";
  return (
    <Tag
      className={`badge badge--${size} ${shape} ${className}`}
      style={{ "--line": bg, "--line-fg": fg }}
      {...rest}
    >
      {name}
    </Tag>
  );
}

/** Marque WimT : un « W » noir sur plaque jaune, comme un repère de quai. */
export function Logo({ size = "md" }) {
  return <span className={`logo logo--${size}`} aria-hidden="true">W</span>;
}

/** Bandeau d'en-tête des cartes (Montpellier et réseaux génériques). */
export function AppHeader({ tagline, theme, onToggleTheme, onOpenSettings }) {
  const toLight = theme === "dark";
  return (
    <header className="appbar">
      <a href="/" className="appbar-brand" aria-label="WimT, retour à l'accueil">
        <Logo />
        <span className="appbar-name">WimT</span>
        <span className="appbar-tagline">{tagline}</span>
      </a>
      <div className="appbar-actions">
        <a href="/" className="icon-btn" title="Accueil" aria-label="Accueil">
          <Icon name="home" />
        </a>
        <button type="button" className="icon-btn" onClick={onOpenSettings} title="Réglages" aria-label="Réglages">
          <Icon name="settings" />
        </button>
        <button
          type="button" className="icon-btn" onClick={onToggleTheme}
          title={toLight ? "Passer en thème clair" : "Passer en thème sombre"}
          aria-label={toLight ? "Passer en thème clair" : "Passer en thème sombre"}
        >
          <Icon name={toLight ? "sun" : "moon"} />
        </button>
      </div>
    </header>
  );
}

export const TABS = [
  { id: "live",   label: "Live",   icon: "map" },
  { id: "thermo", label: "Lignes", icon: "lines" },
  { id: "arret",  label: "Arrêt",  icon: "pin" },
  { id: "about",  label: "Infos",  icon: "info" },
];

export function TabLoader() {
  return <div className="tab-loader">Chargement…</div>;
}

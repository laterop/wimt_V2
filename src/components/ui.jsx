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

// ── Squelettes de chargement ────────────────────────────────────────────────
// Ils reprennent les classes du rendu final avec un texte factice rendu
// transparent (.skel-text) : hauteurs de ligne, marges et pastilles sont donc
// exactement celles du contenu réel, et rien ne bouge quand il arrive.

/** Texte factice : sa longueur donne la largeur de la barre. */
export function SkelText({ children, className = "" }) {
  return <span className={`skel-text ${className}`}>{children}</span>;
}

/** Message lu par les lecteurs d'écran pendant que le squelette est affiché. */
function SkelLabel({ children = "Chargement…" }) {
  return <span className="sr-only">{children}</span>;
}

const STOP_NAMES = ["Comédie", "Gare Saint-Roch", "Place de l'Europe", "Corum", "Port Marianne",
  "Antigone", "Rives du Lez", "Odysseum", "Mosson", "Saint-Denis", "Hôtel de Ville", "Louis Blanc"];

/** Liste des arrêts (onglet Arrêt) pendant le chargement de stop-meta.json. */
export function StopListSkeleton() {
  return (
    <div className="stoplist" aria-busy="true">
      <SkelLabel>Chargement des arrêts…</SkelLabel>
      <div className="stoplist-count kicker" aria-hidden="true"><SkelText>673 arrêts</SkelText></div>
      {STOP_NAMES.map((name, i) => (
        <div key={name} className="row-btn" aria-hidden="true">
          <span className="name ellipsis"><SkelText>{name}</SkelText></span>
          <span className="ttags">
            <SkelText className="ttag">{i % 3 ? "Bus" : "Tram"}</SkelText>
          </span>
        </div>
      ))}
    </div>
  );
}

/** Prochains passages d'un arrêt pendant le chargement de stops/<id>.json. */
export function PassagesSkeleton() {
  return (
    <div aria-busy="true">
      <SkelLabel>Chargement des prochains passages…</SkelLabel>
      {["Odysseum", "Mosson", "Gare Saint-Roch", "Port Marianne"].map((dest, i) => (
        <div key={dest} className="dep" aria-hidden="true">
          <div className="dep-main">
            <span className="badge badge--md is-square skel-block" />
            <div className="dep-text">
              <div className="dep-dest"><SkelText>{dest}</SkelText></div>
              <div className="dep-sub"><SkelText className="mono">12:34</SkelText></div>
            </div>
            <div className="dep-time">
              <b className="skel-text">{12 + i * 9}</b>
              <small className="skel-text">min</small>
            </div>
          </div>
          <div className="dep-wait"><SkelText>Véhicule pas encore localisé sur le réseau</SkelText></div>
        </div>
      ))}
    </div>
  );
}

/**
 * Tableau d'affichage de l'écran d'entrée pendant la lecture du flux.
 * rows : libellés des lignes du tableau final (Trams, BusTram, Bus…).
 */
export function BoardSkeleton({ rows }) {
  return (
    <>
      <SkelLabel>Connexion au réseau…</SkelLabel>
      <div className="board-head" aria-hidden="true">
        <SkelText>En service</SkelText>
        <SkelText className="mono">29 lignes</SkelText>
      </div>
      {rows.map(label => (
        <div key={label} className="board-row" aria-hidden="true">
          <SkelText className="ttag">{label}</SkelText>
          <SkelText className="mono">00</SkelText>
        </div>
      ))}
    </>
  );
}

/**
 * Repli des onglets chargés à la demande (React.lazy). Le squelette reprend la
 * structure de l'onglet attendu ; la carte garde simplement son fond.
 */
export function TabLoader({ kind = "map" }) {
  if (kind === "arret") {
    return (
      <div className="arret" aria-busy="true">
        <div className="arret-top" aria-hidden="true">
          <div className="field"><Icon name="search" size={16} strokeWidth={2} /><SkelText>Rechercher un arrêt</SkelText></div>
          <div className="seg skel-seg" />
        </div>
        <StopListSkeleton />
      </div>
    );
  }
  if (kind === "thermo") {
    return (
      <div className="tab-skel" aria-busy="true">
        <SkelLabel />
        <div className="panel-head" aria-hidden="true">
          <SkelText className="kicker">Plans de ligne</SkelText>
          <h2><SkelText>Lignes en service</SkelText></h2>
          <div className="meta"><SkelText>29 lignes · 89 véhicules</SkelText></div>
        </div>
        <div className="panel-scroll" aria-hidden="true">
          {[0, 1, 2].map(i => (
            <div key={i} className="thermo-line">
              <div className="thermo-head">
                <span className="badge badge--md is-round skel-block" />
                <SkelText className="ttag">Tramway</SkelText>
                <SkelText className="thermo-count">4 véh.</SkelText>
              </div>
              <div className="thermo-dir"><div className="hstrip skel-strip" /></div>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (kind === "about") {
    return (
      <div className="about" aria-busy="true">
        <SkelLabel />
        <div className="about-inner" aria-hidden="true">
          <div className="about-hero">
            <span className="logo logo--lg skel-block" />
            <div>
              <h2><SkelText>WimT</SkelText></h2>
              <SkelText className="kicker">Where is my TaM</SkelText>
            </div>
          </div>
          {[0, 1].map(i => (
            <div key={i} className="about-sec">
              <SkelText className="kicker">À propos</SkelText>
              <p><SkelText>WimT affiche en direct la position des trams et des bus du réseau, à partir des données ouvertes publiées par l'exploitant.</SkelText></p>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <div className="tab-loader" aria-busy="true"><SkelLabel /></div>;
}

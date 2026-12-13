// Thème de l'appli. Les couleurs d'interface vivent dans src/styles/tokens.css
// (variables CSS, bascule via <html data-theme>). Ici ne restent que les
// valeurs dont JavaScript a besoin : fond de carte et couleur de la barre
// d'adresse mobile.
const CARTO_KEY = import.meta.env.VITE_CARTO_KEY;

export function getTheme(isDark) {
  return {
    isDark,
    // meta theme-color : même teinte que le bandeau d'en-tête
    chrome: "#141414",
    mapTile: isDark
      ? `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`
      : `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`,
  };
}

/** Pose le thème sur <html> : variables CSS, color-scheme natif, barre d'adresse. */
export function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#141414");
}

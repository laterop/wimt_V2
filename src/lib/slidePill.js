// Indicateur « pilule élastique » de la barre d'onglets.
//
// Mode complet : la pilule couvre toute la barre et seule la zone de l'onglet
// actif est visible grâce à clip-path: inset(). Le bord avant part en premier
// (0.36 s, power3.out) puis le bord arrière rattrape (0.55 s, power3.inOut),
// ce qui étire la pilule pendant le trajet.
//
// Mode light (navigateurs sans clip-path inset arrondi) : la pilule est un bloc
// positionné qui glisse avec une simple transition CSS sur left/width.
//
// prefers-reduced-motion: reduce : la pilule se place sans animation.

const LEAD_MS = 360;
const TRAIL_MS = 550;
const PAD_X = 6;
const PAD_Y = 4;
const RADIUS = 14;

const easeOut3 = p => 1 - Math.pow(1 - p, 3);
const easeInOut3 = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

let cachedMode;

/** "full" si clip-path inset arrondi et requestAnimationFrame sont gérés, sinon "light". */
export function pillMode() {
  if (cachedMode) return cachedMode;
  const w = typeof window !== "undefined" ? window : null;
  const supports = w && w.CSS && typeof w.CSS.supports === "function";
  const clip = supports && (
    w.CSS.supports("clip-path", "inset(1px 2px 3px 4px round 5px)") ||
    w.CSS.supports("-webkit-clip-path", "inset(1px 2px 3px 4px round 5px)")
  );
  cachedMode = clip && typeof w.requestAnimationFrame === "function" ? "full" : "light";
  return cachedMode;
}

function reducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const now = () => (typeof performance !== "undefined" && performance.now ? performance.now() : Date.now());

/** Position de l'onglet cible, en px, depuis chaque bord de la barre. */
function edgesOf(target, box) {
  const b = box.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  return {
    l: r.left - b.left + PAD_X,
    r: b.right - r.right + PAD_X,
    t: r.top - b.top + PAD_Y,
    b: b.bottom - r.bottom + PAD_Y,
  };
}

function paintClip(pill, st) {
  const v = `inset(${st.t}px ${st.r}px ${st.b}px ${st.l}px round ${RADIUS}px)`;
  pill.style.clipPath = v;
  pill.style.webkitClipPath = v;
}

/**
 * Amène la pilule sur l'onglet `target`.
 * `instant` : pas d'animation (premier rendu, redimensionnement).
 */
export function slidePill(pill, target, { instant = false } = {}) {
  const box = pill && pill.parentElement;
  if (!box || !target) return;
  const to = edgesOf(target, box);
  const still = instant || reducedMotion() || !pill.__st;

  if (pillMode() === "light") {
    const s = pill.style;
    s.transition = still ? "none" : "left 0.3s ease, width 0.3s ease";
    s.left = `${to.l}px`;
    s.top = `${to.t}px`;
    s.width = `${Math.max(0, box.clientWidth - to.l - to.r)}px`;
    s.height = `${Math.max(0, box.clientHeight - to.t - to.b)}px`;
    s.borderRadius = `${RADIUS}px`;
    pill.__st = to;
    return;
  }

  if (pill.__raf) cancelAnimationFrame(pill.__raf);
  pill.__raf = 0;

  if (still) {
    pill.__st = { ...to };
    paintClip(pill, pill.__st);
    return;
  }

  const from = { ...pill.__st };
  const st = pill.__st;
  const fwd = to.l > from.l;
  const lead = fwd ? "r" : "l";
  const trail = fwd ? "l" : "r";
  const start = now();

  const step = () => {
    const e = now() - start;
    const pl = Math.min(1, e / LEAD_MS);
    const pt = Math.min(1, e / TRAIL_MS);
    st[lead] = from[lead] + (to[lead] - from[lead]) * easeOut3(pl);
    for (const k of [trail, "t", "b"]) st[k] = from[k] + (to[k] - from[k]) * easeInOut3(pt);
    paintClip(pill, st);
    pill.__raf = pt < 1 ? requestAnimationFrame(step) : 0;
  };
  pill.__raf = requestAnimationFrame(step);
}

/** Styles de base de la pilule selon le mode. */
export function pillBaseStyle(color) {
  const base = {
    position: "absolute", background: color, opacity: 0.14,
    pointerEvents: "none", zIndex: 0,
  };
  return pillMode() === "full"
    ? { ...base, inset: 0, top: 0, right: 0, bottom: 0, left: 0, clipPath: "inset(50%)", WebkitClipPath: "inset(50%)" }
    : base;
}

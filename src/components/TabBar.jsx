import { useRef, useLayoutEffect, useEffect } from "react";
import { slidePill, pillBaseStyle } from "../lib/slidePill";

/**
 * Barre d'onglets du bas avec indicateur « pilule élastique ».
 * renderIcon(tab, isActive) fournit l'icône de chaque onglet.
 */
export default function TabBar({ tabs, activeTab, onChange, theme: t, renderIcon }) {
  const pillRef = useRef(null);
  const btnRefs = useRef({});
  const navRef = useRef(null);

  useLayoutEffect(() => {
    slidePill(pillRef.current, btnRefs.current[activeTab]);
  }, [activeTab]);

  // Recale la pilule sans animation si la barre change de taille.
  // Observateur créé une seule fois : ResizeObserver rappelle dès son
  // abonnement, ce qui couperait l'animation s'il était recréé à chaque onglet.
  const activeRef = useRef(activeTab);
  activeRef.current = activeTab;
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const snap = () => slidePill(pillRef.current, btnRefs.current[activeRef.current], { instant: true });
    if (typeof ResizeObserver === "function") {
      let lastW = nav.clientWidth, lastH = nav.clientHeight;
      const ro = new ResizeObserver(() => {
        if (nav.clientWidth === lastW && nav.clientHeight === lastH) return;
        lastW = nav.clientWidth; lastH = nav.clientHeight;
        snap();
      });
      ro.observe(nav);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", snap);
    return () => window.removeEventListener("resize", snap);
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label="Navigation principale"
      style={{ position: "relative", display: "flex", background: t.panelBg, borderTop: `0.5px solid ${t.border}`, flexShrink: 0, zIndex: 20 }}
    >
      <span ref={pillRef} aria-hidden="true" style={pillBaseStyle(t.accent)} />
      {tabs.map(tab => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={el => { btnRefs.current[tab.id] = el; }}
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(tab.id)}
            style={{
              position: "relative", zIndex: 1,
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
              gap: 3, padding: "8px 0 10px", background: "none", border: "none",
              cursor: "pointer", color: isActive ? t.accent : t.textHint,
              fontSize: 10, fontFamily: "'Inter',system-ui,sans-serif", fontWeight: isActive ? 600 : 400,
              transition: "color 0.15s",
            }}
          >
            {renderIcon(tab, isActive)}
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

import { useRef, useLayoutEffect, useEffect } from "react";
import { slidePill, pillBaseStyle } from "../lib/slidePill";

/**
 * Barre d'onglets du bas avec indicateur « pilule élastique ».
 * renderIcon(tab, isActive) fournit l'icône de chaque onglet.
 * Styles : .tabbar, .tab, .tabbar-pill (src/styles/app.css).
 */
export default function TabBar({ tabs, activeTab, onChange, renderIcon }) {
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
      className="tabbar"
    >
      <span ref={pillRef} aria-hidden="true" className="tabbar-pill" style={pillBaseStyle()} />
      {tabs.map(tab => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={el => { btnRefs.current[tab.id] = el; }}
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onChange(tab.id)}
            className="tab"
          >
            {renderIcon(tab, isActive)}
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}

// SettingsPanel.jsx
// Dialog modal (<dialog> natif) listant chaque fonctionnalité personnalisable de l'appli, avec un
// interrupteur on/off. Nouvelle feature visuelle -> une entrée ici.

import { useEffect, useRef } from "react";

const FEATURES = [
  {
    key: "showDelayBadge",
    label: "Badge de retard",
    desc: "Affiche les pastilles +1 / -4 (retard ou avance) sur les véhicules et dans le panneau ligne.",
  },
  {
    key: "showDirectionArrow",
    label: "Flèche de direction",
    desc: "Affiche la flèche de sens de circulation sur les marqueurs véhicules.",
  },
  {
    key: "mergeStops",
    label: "Fusion des arrêts aller/retour",
    desc: "Regroupe sur la carte les arrêts proches du même nom (aller + retour) en un seul marqueur.",
  },
  {
    key: "autoDeclutter",
    label: "Allègement automatique au zoom",
    desc: "Réduit le détail des marqueurs (flèche, étiquette, badge) en dézoomant, pour garder la carte lisible.",
  },
];

function Toggle({ checked, onChange, accent, labelledBy, describedBy }) {
  return (
    <button
      onClick={onChange}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      style={{
        width: 40, height: 24, borderRadius: 12, border: "none", cursor: "pointer",
        position: "relative", flexShrink: 0, padding: 0,
        background: checked ? accent : "rgba(122,127,148,0.35)",
        transition: "background 0.15s",
      }}
    >
      <span style={{
        position: "absolute", top: 3, left: checked ? 19 : 3,
        width: 18, height: 18, borderRadius: "50%", background: "#fff",
        transition: "left 0.15s", boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
      }} />
    </button>
  );
}

export default function SettingsPanel({ t, settings, onToggle, onClose }) {
  const dialogRef = useRef(null);

  // <dialog> natif ouvert en modal : top layer, page inerte, focus contenu,
  // Échap et geste retour gérés par le navigateur, focus rendu au bouton.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // Repli pour les navigateurs sans closedby (Safari) : clic hors du cadre.
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e) => { pressedOutside = outside(e); };
    const onUp = (e) => { if (pressedOutside && outside(e)) dialog.close(); };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="wimt-dialog"
      closedby="any"
      aria-labelledby="wimt-settings-title"
      onClose={onClose}
      style={{
        background: t.panelBg, color: t.text, borderRadius: 18, width: "min(440px, calc(100% - 32px))",
        maxHeight: "80dvh", overflowY: "auto", padding: 0, margin: "auto",
        border: `0.5px solid ${t.border}`,
        boxShadow: "0 24px 64px rgba(0,0,0,0.35)",
        fontFamily: "'Inter',system-ui,sans-serif",
      }}
    >
      <div style={{ padding: "16px 18px", borderBottom: `0.5px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, background: t.panelBg }}>
        <div>
          <h1 id="wimt-settings-title" style={{ fontSize: 15, fontWeight: 700, color: t.text }}>Réglages</h1>
          <p style={{ fontSize: 11, color: t.textSub, marginTop: 1 }}>Personnalise l'affichage, sauvegardé sur cet appareil</p>
        </div>
        <form method="dialog">
          <button aria-label="Fermer les réglages" style={{ background: "none", border: "none", cursor: "pointer", color: t.textHint, fontSize: 22, padding: 0, lineHeight: 1, minWidth: 24, minHeight: 24 }}>×</button>
        </form>
      </div>

      <div>
        {FEATURES.map(f => (
          <div key={f.key} style={{ padding: "14px 18px", borderBottom: `0.5px solid ${t.border}`, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div id={`wimt-setting-${f.key}`} style={{ fontSize: 13, fontWeight: 600, color: t.text }}>{f.label}</div>
              <div id={`wimt-setting-${f.key}-desc`} style={{ fontSize: 11, color: t.textSub, marginTop: 3, lineHeight: 1.5 }}>{f.desc}</div>
            </div>
            <Toggle
              checked={!!settings[f.key]}
              onChange={() => onToggle(f.key)}
              accent={t.accent}
              labelledBy={`wimt-setting-${f.key}`}
              describedBy={`wimt-setting-${f.key}-desc`}
            />
          </div>
        ))}
      </div>
    </dialog>
  );
}

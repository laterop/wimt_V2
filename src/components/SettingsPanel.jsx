// SettingsPanel.jsx
// Dialog modal (<dialog> natif) listant chaque fonctionnalité personnalisable de l'appli, avec un
// interrupteur on/off. Nouvelle feature visuelle -> une entrée ici.

import { useEffect, useRef } from "react";
import { Icon } from "./ui";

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

function Toggle({ checked, onChange, labelledBy, describedBy }) {
  return (
    <button
      onClick={onChange}
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
    />
  );
}

export default function SettingsPanel({ settings, onToggle, onClose }) {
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
    >
      <div className="dialog-head">
        <div>
          <span className="kicker">Affichage</span>
          <h1 id="wimt-settings-title">Réglages</h1>
          <p>Enregistrés sur cet appareil uniquement.</p>
        </div>
        <form method="dialog">
          <button className="close-btn" aria-label="Fermer les réglages"><Icon name="close" /></button>
        </form>
      </div>

      <div>
        {FEATURES.map(f => (
          <div key={f.key} className="setting">
            <div className="grow">
              <div id={`wimt-setting-${f.key}`} className="setting-label">{f.label}</div>
              <div id={`wimt-setting-${f.key}-desc`} className="setting-desc">{f.desc}</div>
            </div>
            <Toggle
              checked={!!settings[f.key]}
              onChange={() => onToggle(f.key)}
              labelledBy={`wimt-setting-${f.key}`}
              describedBy={`wimt-setting-${f.key}-desc`}
            />
          </div>
        ))}
      </div>
    </dialog>
  );
}

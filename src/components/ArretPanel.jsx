import { useState, useEffect, useMemo } from "react";
import { BASE } from "../base.js";
import { TYPE_ORDER } from "../lib/stopSchedule.js";
import StopDetail from "./StopDetail.jsx";
import { Icon, typeLabel, StopListSkeleton } from "./ui";

// ─── Cache ────────────────────────────────────────────────────────────────────
// Clé par dataBase ("" pour Montpellier à la racine, "nimes/", "lio/", ...)
// pour éviter qu'un réseau ne réutilise par erreur les données d'un autre.

const metaCache = new Map();
async function loadMeta(dataBase) {
  if (metaCache.has(dataBase)) return metaCache.get(dataBase);
  const data = await fetch(`${BASE}${dataBase}stop-meta.json`).then(r => r.json());
  metaCache.set(dataBase, data);
  return data;
}

// ─── Composant principal ──────────────────────────────────────────────────────

export default function ArretPanel({ theme: t, vehicules = [], nextStops = new Map(), onTrackVehicle, dataBase = "" }) {
  const [query, setQuery]               = useState("");
  const [allMeta, setAllMeta]           = useState(null);   // [{name, entries:[{id,lat,lon,types}]}], null tant que stop-meta.json charge
  const [suggestions, setSuggestions]   = useState([]);
  const [showDrop, setShowDrop]         = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [listTypeFilter, setListTypeFilter] = useState(null); // filtre type sur la liste

  useEffect(() => { loadMeta(dataBase).then(setAllMeta); }, [dataBase]);

  // Suggestions dropdown (seulement quand un arrêt est déjà sélectionné, sinon on utilise la liste)
  useEffect(() => {
    if (selectedGroup) {
      const q = query.trim().toLowerCase();
      if (q.length < 2) { setSuggestions([]); return; }
      const res = (allMeta || []).filter(m => m.name.toLowerCase().includes(q)).slice(0, 8);
      setSuggestions(res);
    } else {
      setSuggestions([]);
    }
  }, [query, allMeta, selectedGroup]);

  // Liste filtrée (utilisée quand aucun arrêt sélectionné)
  const filteredList = useMemo(() => {
    if (!allMeta) return null;
    let list = allMeta;
    if (listTypeFilter) {
      list = list.filter(m => m.entries.some(e => e.types.includes(listTypeFilter)));
    }
    const q = query.trim().toLowerCase();
    if (q.length >= 1) {
      list = list.filter(m => m.name.toLowerCase().includes(q));
    }
    return list;
  }, [allMeta, query, listTypeFilter]);

  // Sélectionner un groupe depuis la recherche
  const selectGroup = (group) => {
    setSelectedGroup(group);
    setQuery(group.name);
    setSuggestions([]);
    setShowDrop(false);

    const typesSet = new Set(group.entries.flatMap(e => e.types));
    const firstType = TYPE_ORDER.find(ty => typesSet.has(ty)) || null;
    const entry = firstType
      ? group.entries.find(e => e.types.includes(firstType)) || group.entries[0]
      : group.entries[0];
    setSelectedEntry(entry);
  };

  const showSugg = showDrop && suggestions.length > 0;

  return (
    <div className="arret">

      {/* ── Recherche + filtres ── */}
      <div className="arret-top">
        <div className="field wimt-search">
          <Icon name="search" size={16} strokeWidth={2} />
          <input
            type="text"
            placeholder="Rechercher un arrêt"
            aria-label="Rechercher un arrêt"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={e => { setQuery(e.target.value); setShowDrop(true); }}
            onFocus={() => setShowDrop(true)}
            onBlur={() => setTimeout(() => setShowDrop(false), 150)}
          />
          {query && (
            <button
              type="button"
              className="close-btn"
              onMouseDown={e => e.preventDefault()}
              onClick={() => { setQuery(""); setSelectedGroup(null); setSelectedEntry(null); setShowDrop(false); }}
              aria-label="Effacer la recherche"
            ><Icon name="close" size={16} /></button>
          )}
        </div>

        {/* Filtre par famille */}
        {!selectedGroup && (
          <div className="seg" role="group" aria-label="Type d'arrêt">
            {[null, "tram", "brt", "bus"].map(type => (
              <button key={String(type)} type="button" aria-pressed={listTypeFilter === type} onClick={() => setListTypeFilter(type)}>
                {type ? <span className={`ttag ttag--${type} is-inherit`}>{type === "tram" ? "Tram" : typeLabel(type)}</span> : "Tous"}
              </button>
            ))}
          </div>
        )}

        {/* Suggestions (uniquement quand un arrêt est déjà sélectionné) */}
        {showSugg && (
          <div className="suggest">
            {suggestions.map((s, i) => {
              const typesSet = new Set(s.entries.flatMap(e => e.types));
              const types = TYPE_ORDER.filter(ty => typesSet.has(ty));
              return (
                <button key={s.name + i} type="button" className="row-btn"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => selectGroup(s)}
                >
                  <Icon name="pin" size={14} />
                  <span className="name">{s.name}</span>
                  <TypeTags types={types} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Contenu ── */}
      {!selectedGroup ? (
        filteredList ? <StopList stops={filteredList} onSelect={selectGroup} /> : <StopListSkeleton />
      ) : (
        <StopDetail
          t={t}
          dataBase={dataBase}
          group={selectedGroup}
          entry={selectedEntry}
          vehicules={vehicules}
          nextStops={nextStops}
          onTrackVehicle={onTrackVehicle}
          onSwitchEntry={setSelectedEntry}
          onClose={() => { setSelectedGroup(null); setSelectedEntry(null); setQuery(""); }}
        />
      )}
    </div>
  );
}

function TypeTags({ types }) {
  return (
    <span className="ttags">
      {types.map(type => (
        <span key={type} className={`ttag ttag--${type}`}>{type === "tram" ? "Tram" : typeLabel(type)}</span>
      ))}
    </span>
  );
}

// ─── Liste de tous les arrêts ─────────────────────────────────────────────────

function StopList({ stops, onSelect }) {
  if (stops.length === 0) {
    return <div className="empty">Aucun arrêt trouvé</div>;
  }

  return (
    <div className="stoplist">
      <div className="stoplist-count kicker"><span className="mono">{stops.length}</span> arrêts</div>
      {stops.map((stop, i) => {
        const typesSet = new Set(stop.entries.flatMap(e => e.types));
        const types = ["tram", "brt", "bus"].filter(t => typesSet.has(t));
        return (
          <button key={stop.name + i} type="button" className="row-btn" onClick={() => onSelect(stop)}>
            <span className="name ellipsis">{stop.name}</span>
            <TypeTags types={types} />
          </button>
        );
      })}
    </div>
  );
}

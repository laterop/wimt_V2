import { Logo, LineBadge, GithubMark } from "./ui";

// Onglet Infos (Montpellier) : page éditoriale, sections séparées par des
// filets, étapes numérotées. Styles : .about* dans src/styles/panels.css.

const ext = { target: "_blank", rel: "noreferrer" };

const HOW = [
  {
    title: "Mise à jour toutes les 8 secondes",
    desc: "WimT interroge les serveurs Open Data de Montpellier Méditerranée Métropole via un proxy Cloudflare Workers pour récupérer le flux GTFS-RT. Ce flux contient la position GPS, la vitesse et la direction de chaque véhicule en service.",
  },
  {
    title: "Calcul du prochain arrêt",
    desc: "À partir de la position GPS du véhicule et des données horaires GTFS statiques (stop_times.txt), l'application calcule géométriquement l'arrêt le plus proche sur le trajet prévu et estime la progression entre deux arrêts.",
  },
  {
    title: "Affichage sur la carte",
    desc: "Chaque véhicule est représenté par un marqueur à la couleur de sa ligne, rond pour le tram, carré pour le bus. Une flèche indique le sens de déplacement. Un clic ouvre le plan de la ligne avec tous ses véhicules.",
  },
];

const TRAMS = [
  { num: "1", color: "#0074c9", from: "Mosson", to: "Gare Sud de France", detail: "31 stations · 16,7 km · livrée bleue (Garouste & Bonetti)" },
  { num: "2", color: "#e07b00", from: "Saint-Jean-de-Védas Centre", to: "Jacou", detail: "28 stations · 17,5 km · livrée florale orange (Garouste & Bonetti)" },
  { num: "3", color: "#00965e", from: "Juvignac", to: "Pérols Étang de l'Or", detail: "Dessert aussi Lattes Centre · thème mer (Christian Lacroix)" },
  { num: "4", color: "#c8a000", from: "Mosson", to: "Garcia Lorca", detail: "Boucle autour de l'hypercentre · motifs dorés (Christian Lacroix)" },
  { num: "5", color: "#6b8c42", from: "Clapiers", to: "Grès de Montpellier", detail: "27 stations · 16,3 km · inaugurée déc. 2025 · thème botanique (Barthélémy Toguo)" },
];

const TIPS = [
  { title: "Cliquer sur un véhicule", desc: "Appuie sur n'importe quel marqueur pour le sélectionner. Le plan de sa ligne s'ouvre à gauche avec la position de chaque véhicule." },
  { title: "Onglet Lignes", desc: "Vue d'ensemble de toutes les lignes actives, véhicules positionnés sur le plan de chaque ligne. Un clic sur un véhicule le retrouve sur la carte." },
  { title: "Onglet Arrêt", desc: "Recherche un arrêt par son nom et filtre par type (Tram, BusTram, Bus). Tu verras les prochains départs et la position du véhicule attendu." },
  { title: "Thème clair ou sombre", desc: "Le bouton en haut à droite bascule entre les deux. Ton choix est enregistré sur ton appareil." },
  { title: "Naviguer sur la carte", desc: "Pince pour zoomer, fais glisser pour te déplacer. Échap ramène à la vue d'ensemble." },
];

const RELEASES = [
  {
    version: "v1.2.0", date: "Avril 2026", current: true,
    items: [
      "Onglet Arrêts : liste complète avec recherche et filtres Tram/BusTram/Bus",
      "Thermomètres : labels à 45°, taille de texte augmentée",
      "Renommage BRT → BusTram dans toute l'interface",
      "Page À propos complète",
    ],
  },
  {
    version: "v1.1.0", date: "Mars 2026",
    items: [
      "Panneau de ligne horizontal (bande de route en bas de carte)",
      "Onglet Thermomètres : vue synthétique toutes lignes",
      "SplashScreen de chargement",
      "Thème clair / sombre persistant",
      "Proxy Cloudflare Workers pour contourner le CORS",
    ],
  },
  {
    version: "v1.0.0", date: "Janvier 2026",
    items: [
      "Première version publique",
      "Carte interactive avec marqueurs colorés par ligne",
      "Cône de direction selon le bearing GPS",
      "Calcul du prochain arrêt depuis GTFS statique",
      "Mise à jour automatique toutes les 8 secondes",
    ],
  },
];

export default function AboutPanel() {
  return (
    <div className="about">
      <div className="about-inner">

        <header className="about-hero">
          <Logo size="lg" />
          <div>
            <h2>WimT</h2>
            <div className="kicker">Where is my TaM</div>
          </div>
          <span className="mono">v1.2.0</span>
        </header>

        <section className="about-sec">
          <span className="kicker">À propos</span>
          <p>WimT est une application web indépendante qui affiche en temps réel la position des trams et bus du réseau <strong>TaM</strong> (Transports de l'agglomération de Montpellier).</p>
          <p>Elle est développée à titre personnel, sans affiliation avec TaM ou Montpellier Méditerranée Métropole.</p>
        </section>

        <section className="about-sec">
          <span className="kicker">Comment ça marche</span>
          <ol className="steps">
            {HOW.map(i => <li key={i.title}><div><h3>{i.title}</h3><p>{i.desc}</p></div></li>)}
          </ol>
        </section>

        <section className="about-sec">
          <span className="kicker">Le réseau TaM</span>
          <div className="linelist">
            {TRAMS.map(l => (
              <div key={l.num} className="linelist-item">
                <LineBadge name={l.num} color={l.color} type="tram" />
                <div>
                  <div className="route">{l.from}<span>↔</span>{l.to}</div>
                  <div className="detail">{l.detail}</div>
                </div>
              </div>
            ))}
            <div className="linelist-item">
              <LineBadge name="A" color="#00b4d8" type="bustram" />
              <div>
                <div className="route">Place de l'Europe<span>↔</span>Notre-Dame-de-Sablassou</div>
                <div className="detail">BusTram · 8 stations · inauguré mai 2025 · 1 passage toutes les 10 min · extension prévue vers Castries (2028)</div>
              </div>
            </div>
          </div>
          <div className="figures">
            <div className="figure"><b>5</b><span>lignes de tram, 72 km de rails</span></div>
            <div className="figure"><b>111</b><span>stations de tramway</span></div>
            <div className="figure"><b>1</b><span>BusTram (ligne A)</span></div>
            <div className="figure"><b>30+</b><span>lignes de bus urbaines</span></div>
          </div>
        </section>

        <section className="about-sec">
          <span className="kicker">Astuces</span>
          <ol className="steps">
            {TIPS.map(i => <li key={i.title}><div><h3>{i.title}</h3><p>{i.desc}</p></div></li>)}
          </ol>
        </section>

        <section className="about-sec">
          <span className="kicker">Données et sources</span>
          <dl className="deflist">
            <dt>Positions en temps réel</dt>
            <dd>GTFS-RT VehiclePosition, toutes les 8 secondes<small><a href="https://data.montpellier3m.fr/dataset/tam-gtfs-temps-reel" {...ext}>data.montpellier3m.fr</a></small></dd>
            <dt>Horaires des arrêts</dt>
            <dd>GTFS statique (stop_times, trips, routes)<small><a href="https://data.montpellier3m.fr/dataset/tam-gtfs-atp" {...ext}>data.montpellier3m.fr</a></small></dd>
            <dt>Fond de carte</dt>
            <dd>OpenStreetMap via CARTO<small><a href="https://www.openstreetmap.org/copyright" {...ext}>openstreetmap.org</a></small></dd>
          </dl>
        </section>

        <section className="about-sec">
          <span className="kicker">Journal des versions</span>
          <div className="changelog">
            {RELEASES.map(rel => (
              <div key={rel.version} className="release">
                <div className="release-head">
                  <b>{rel.version}</b>
                  {rel.current && <span className="tag">actuelle</span>}
                  <span className="date">{rel.date}</span>
                </div>
                <ul>{rel.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section className="about-sec">
          <span className="kicker">Open source</span>
          <div className="repo">
            <GithubMark size={22} />
            <div>
              <a href="https://github.com/laterop/wimt_V2" {...ext}>github.com/laterop/wimt_V2</a>
              <div className="repo-sub">Licence MIT, contributions bienvenues</div>
            </div>
          </div>
        </section>

        <section className="about-sec">
          <span className="kicker">Mentions légales</span>
          <dl className="deflist">
            <dt>Éditeur</dt>
            <dd>Application développée à titre personnel. Aucune société éditrice.</dd>
            <dt>Hébergement</dt>
            <dd><a href="https://vercel.com" {...ext}>Vercel Inc.</a>, San Francisco, CA, USA</dd>
            <dt>Données personnelles</dt>
            <dd>WimT ne collecte aucune donnée personnelle. Aucun cookie de traçage, aucun compte requis. Le thème (clair ou sombre) est enregistré localement sur ton appareil uniquement.</dd>
            <dt>Responsabilité</dt>
            <dd>Les données affichées proviennent de l'Open Data de Montpellier Méditerranée Métropole. WimT ne garantit pas leur exactitude ni leur disponibilité en temps réel. Pour des informations officielles, consulter <a href="https://www.tam-voyages.com" {...ext}>tam-voyages.com</a>.</dd>
            <dt>Licences des données</dt>
            <dd>Données TaM sous <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence" {...ext}>Licence Ouverte Etalab v2.0</a>. Données cartographiques © <a href="https://www.openstreetmap.org/copyright" {...ext}>OpenStreetMap contributors</a>, © <a href="https://carto.com/attributions" {...ext}>CARTO</a>.</dd>
          </dl>
        </section>

        <section className="about-sec">
          <span className="kicker">Stack technique</span>
          <p className="stack">React 18 · Vite 6 · React-Leaflet · GTFS-RT · protobuf.js · Cloudflare Workers · Vercel</p>
        </section>

        <div className="about-foot">Fait à Montpellier.</div>
      </div>
    </div>
  );
}

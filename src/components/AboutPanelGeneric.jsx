// AboutPanelGeneric.jsx
// Variante de AboutPanel.jsx pour les réseaux "GTFS standard" (Nîmes, Perpignan, liO).

import { Logo, GithubMark } from "./ui";

const ext = { target: "_blank", rel: "noreferrer" };

export default function AboutPanelGeneric({ network }) {
  const { cityName, operator, tagline, dataSourceLabel, dataSourceUrl, rtCreditLabel, rtCreditUrl, locationLabel } = network;
  const loc = locationLabel || `à ${cityName}`;

  const how = [
    { title: "Mise à jour toutes les 8 secondes", desc: "WimT interroge le flux GTFS-RT temps réel du réseau (position GPS, vitesse, direction de chaque véhicule) via un proxy Cloudflare Workers." },
    { title: "Calcul du prochain arrêt", desc: "À partir de la position GPS du véhicule et des données horaires GTFS statiques, l'application calcule géométriquement l'arrêt le plus proche sur le trajet prévu." },
    { title: "Affichage sur la carte", desc: "Chaque véhicule est représenté par un marqueur à la couleur de sa ligne. Une flèche indique le sens de déplacement." },
  ];
  const tips = [
    { title: "Cliquer sur un véhicule", desc: "Appuie sur n'importe quel marqueur pour le sélectionner. Le plan de sa ligne s'ouvre avec la position de chaque véhicule." },
    { title: "Onglet Lignes", desc: "Vue d'ensemble de toutes les lignes actives, véhicules positionnés sur le plan de chaque ligne." },
    { title: "Onglet Arrêt", desc: "Recherche un arrêt par son nom et retrouve les prochains départs en temps réel." },
    { title: "Thème clair ou sombre", desc: "Le bouton en haut à droite bascule entre les deux." },
  ];

  return (
    <div className="about">
      <div className="about-inner">

        <header className="about-hero">
          <Logo size="lg" />
          <div>
            <h2>WimT</h2>
            <div className="kicker">{tagline}</div>
          </div>
        </header>

        <section className="about-sec">
          <span className="kicker">À propos</span>
          <p>WimT est une application web indépendante qui affiche en temps réel la position des bus du réseau <strong>{operator}</strong> ({cityName}).</p>
          <p>Elle est développée à titre personnel, sans affiliation avec {operator} ou l'exploitant du réseau.</p>
        </section>

        <section className="about-sec">
          <span className="kicker">Comment ça marche</span>
          <ol className="steps">
            {how.map(i => <li key={i.title}><div><h3>{i.title}</h3><p>{i.desc}</p></div></li>)}
          </ol>
        </section>

        <section className="about-sec">
          <span className="kicker">Astuces</span>
          <ol className="steps">
            {tips.map(i => <li key={i.title}><div><h3>{i.title}</h3><p>{i.desc}</p></div></li>)}
          </ol>
        </section>

        <section className="about-sec">
          <span className="kicker">Données et sources</span>
          <dl className="deflist">
            <dt>Positions en temps réel</dt>
            <dd>GTFS-RT VehiclePosition<small><a href={rtCreditUrl} {...ext}>{rtCreditLabel}</a></small></dd>
            <dt>Horaires et lignes</dt>
            <dd>GTFS statique du réseau<small><a href={dataSourceUrl} {...ext}>{dataSourceLabel}</a></small></dd>
            <dt>Fond de carte</dt>
            <dd>OpenStreetMap via CARTO<small><a href="https://www.openstreetmap.org/copyright" {...ext}>openstreetmap.org</a></small></dd>
          </dl>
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
            <dt>Données personnelles</dt>
            <dd>WimT ne collecte aucune donnée personnelle. Aucun cookie de traçage, aucun compte requis.</dd>
            <dt>Responsabilité</dt>
            <dd>Les données affichées proviennent de l'Open Data du réseau {operator}. WimT ne garantit pas leur exactitude ni leur disponibilité en temps réel.</dd>
            <dt>Licences des données</dt>
            <dd>Données sous <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence" {...ext}>Licence Ouverte Etalab v2.0</a>. Données cartographiques © <a href="https://www.openstreetmap.org/copyright" {...ext}>OpenStreetMap contributors</a>, © <a href="https://carto.com/attributions" {...ext}>CARTO</a>.</dd>
          </dl>
        </section>

        <div className="about-foot">Fait {loc}.</div>
      </div>
    </div>
  );
}

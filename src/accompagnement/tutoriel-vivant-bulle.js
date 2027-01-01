/* Le tutoriel vivant, ce qu'on lit : l'accueil, le geste en cours, les gestes du jour, la classe inventée, la fin de la semaine,
   et les tampons (ce qui est fait, ce qui reste).
   · bulleHtml(etat) : le contenu de la bulle, selon l'écran où en est le tutoriel ;
   · cransHtml(gestes, faits) : les petits crans d'un jour, dans le ruban.
   Couche : haut (accompagnement/). Emploie icones.js, icones-illustrees.js et page.js (socle) ; employé par
     tutoriel-vivant.js et demonstration-ruban.js.
   Données : aucune ; les textes viennent de classe-de-demonstration/tutoriel-vivant.json.
   Accroches : aucune.
   Pourquoi ainsi : ces fonctions ne font que du HTML à partir d'un état ; ce que font les boutons ([data-tuto]) est dans
     tutoriel-vivant.js. */
import { nombreDeGestes } from "./tutoriel-vivant-parcours.js";
import { EN_LIGNE } from "../coeur/edition.js";
import { ADRESSE_VERSION_INSTALLEE } from "../coeur/en-ligne.js";
import { iconeOutil } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { typographieFrancaise } from "../coeur/temps.js";

/** @typedef {import("./tutoriel-vivant-reussite.js").Geste} Geste */
/** Un jour de la semaine : son heure et ses titres. @typedef {{date: string, heure: string, nom: string, titre: string}} JourDuTutoriel */
/** Une ligne de l'encadré « Une classe inventée ». @typedef {{icone: string, fort: string, texte: string}} LigneDInformation */
/** Le tutoriel d'une classe : son nom court (« cp »), celui qu'on lit et ce qu'on y trouve ; choix : l'accueil quand il y a
 *  plusieurs classes. @typedef {{classe: string, nom: string, resume: string, choix: {titre: string, texte: string}, accueil: {titre: string, texte: string},
 *  classeInventee: {titre: string, lignes: LigneDInformation[]}, fin: {titre: string, texte: string},
 *  retours: import("./tutoriel-vivant-reussite.js").Aide[], jours: JourDuTutoriel[], gestes: Geste[]}} Tutoriel */
/** Ce que montre la bulle. @typedef {"replie" | "accueil" | "inventee" | "geste" | "fin"} EcranDuTutoriel */
/** Ce qu'il faut pour dessiner la bulle : enCours est le geste affiché ; aide, la phrase qui dit où toucher ; guide, si le
 *  halo est demandé ; liste, si les gestes du jour sont dépliés.
 *  parcours : le tutoriel de chaque classe de la page ; choisie : la classe à montrer choisie, aucune à la première ouverture.
 *  @typedef {{tutoriel: Tutoriel, parcours: Tutoriel[], choisie?: string, faits: Set<string>, ecran: EcranDuTutoriel, enCours: Geste, aide: string, guide: boolean,
 *    liste: boolean}} EtatDeLaBulle */

/** Le tampon d'un geste : vert s'il est fait, sinon sa place en pointillé. @param {Geste} geste @param {boolean} fait */
const tamponHtml = (geste, fait) =>
  html`<span class="tutoTampon${fait ? " fait" : ""}" role="img" aria-label="${fait ? "Fait" : "À faire"}">${svg(geste.icone)}</span>`;

/** Les crans d'un jour dans le ruban : un par geste, plein s'il est fait. @param {Geste[]} gestes @param {Set<string>} faits */
const cransHtml = (gestes, faits) =>
  html`<span class="tutoCrans" aria-hidden="true">${gestes.map(geste => html`<i class="${faits.has(geste.id) ? "fait" : ""}"></i>`)}</span>`;

/** L'encadré « Une classe inventée ». @param {Tutoriel} tutoriel */
const classeInventeeHtml = ({ classeInventee: { titre, lignes } }) =>
  html`<div class="tutoInventee"><h3>${titre}</h3>${lignes.map(
    ({ icone, fort, texte }) => html`<p>${svg(icone)}<span><b>${fort}</b> ${texte}</span></p>`
  )}</div>`;

/** Le choix de la classe : un bouton par classe ; enfoncé, celui de la classe d'où l'on vient. @param {EtatDeLaBulle} etat */
const choixDeLaClasseHtml = ({ tutoriel, parcours, choisie }) => html`<h2 class="tutoTitre">${tutoriel.choix.titre}</h2>
    <p>${tutoriel.choix.texte}</p>
    <div class="tutoClasses">${parcours.map(
      ({ classe, nom, resume, gestes }) =>
        html`<button type="button" class="btn grand choixDeClasse${classe === choisie ? " on" : ""}" data-classe="${classe}"
          aria-pressed="${classe === choisie}"><b>${nom}</b><span>${resume}</span><span>${nombreDeGestes(gestes)}</span></button>`
    )}</div>${classeInventeeHtml(tutoriel)}
    <div class="tutoBoutons"><button type="button" class="btn grand" data-tuto="replier">Visiter librement</button></div>`;

/** L'accueil d'une seule classe : ce qui attend le visiteur, puis la classe inventée. @param {EtatDeLaBulle} etat */
const accueilHtml = ({ tutoriel }) => html`<h2 class="tutoTitre">${tutoriel.accueil.titre}</h2>
    <p>${tutoriel.accueil.texte}</p>${classeInventeeHtml(tutoriel)}
    <div class="tutoBoutons"><button type="button" class="btn grand actionPrincipale" data-tuto="commencer">Commencer ${tutoriel.jours[0].nom.toLowerCase()}</button>
      <button type="button" class="btn grand" data-tuto="replier">Visiter librement</button></div>`;

/** La classe inventée, seule : rouverte depuis le ruban. @param {EtatDeLaBulle} etat */
const inventeeHtml = ({ tutoriel }) => html`${classeInventeeHtml(tutoriel)}
    <div class="tutoBoutons"><button type="button" class="btn" data-tuto="reprendre">Revenir au tutoriel</button></div>`;

/** Installer Glacis (en ligne) ou quitter la démonstration (dans l'application). */
const sortieHtml = () =>
  EN_LIGNE
    ? html`<a class="btn grand actionPrincipale" href="${ADRESSE_VERSION_INSTALLEE}" target="_blank" rel="noopener">Installer Glacis</a>`
    : html`<button type="button" class="btn grand actionPrincipale" data-tuto="quitter">Revenir à ma classe</button>`;

/** La fin de la semaine : tous les tampons. @param {EtatDeLaBulle} etat */
const finHtml = ({
  tutoriel,
  faits,
}) => html`<h2 class="tutoTitre">${tutoriel.fin.titre}</h2><p>${tutoriel.fin.texte}</p>
    <ul class="tutoTampons">${tutoriel.gestes.map(geste => html`<li>${tamponHtml(geste, faits.has(geste.id))}${geste.titre}</li>`)}</ul>
    <div class="tutoBoutons">${sortieHtml()}<button type="button" class="btn grand" data-tuto="replier">Continuer librement</button>
      <button type="button" class="btn grand" data-tuto="recommencer">Recommencer</button></div>`;

/** Le geste à faire : la consigne, où toucher, et de quoi demander ou refuser l'aide. @param {EtatDeLaBulle} etat */
const aFaireHtml = ({ enCours, aide, guide }) => html`${iconeOutil(enCours.tuile, enCours.icone)}<div>
    <h3>${enCours.titre}</h3><p>${typographieFrancaise(enCours.consigne)}</p>
    <p class="tutoAide" aria-live="polite">${guide ? aide : ""}</p>
    <div class="tutoBoutons"><button type="button" class="btn" data-tuto="guider" aria-pressed="${guide}">${guide ? "Chercher sans aide" : "Me montrer"}</button>
      <button type="button" class="btn" data-tuto="suivant">Passer</button></div></div>`;

/** Le geste réussi : son tampon, ce qu'il apprend, et la suite. @param {EtatDeLaBulle} etat */
function reussiHtml({ tutoriel, enCours, faits }) {
  const jour = tutoriel.jours.find(({ date }) => date === enCours.jour),
    resteCeJour = tutoriel.gestes.some(geste => geste.jour === enCours.jour && !faits.has(geste.id)),
    toutEstFait = tutoriel.gestes.every(geste => faits.has(geste.id));
  let suite = "Geste suivant";
  if (toutEstFait) suite = "Terminer la semaine";
  else if (!resteCeJour) suite = `${jour?.nom} est fini : continuer`;
  return html`${tamponHtml(enCours, true)}<div>
    <h3>${enCours.titre}, c’est fait</h3><p aria-live="polite">${typographieFrancaise(enCours.decouverte)}</p>
    <div class="tutoBoutons"><button type="button" class="btn actionPrincipale" data-tuto="suivant">${suite}</button></div></div>`;
}

/** Les gestes du jour, pour en choisir un autre. @param {Geste[]} gestes @param {EtatDeLaBulle} etat */
const listeHtml = (gestes, { enCours, faits }) =>
  html`<ul class="tutoListe" id="tutoListe">${gestes.map(
    geste =>
      html`<li><button type="button" class="ligneDeMenu" data-geste="${geste.id}" aria-current="${geste === enCours}">${tamponHtml(geste, faits.has(geste.id))}${geste.titre}</button></li>`
  )}</ul>`;

/** Le geste en cours, sous le titre de son jour. @param {EtatDeLaBulle} etat */
function gesteHtml(etat) {
  const { tutoriel, enCours, faits, liste } = etat,
    jour = tutoriel.jours.find(({ date }) => date === enCours.jour),
    gestes = tutoriel.gestes.filter(geste => geste.jour === enCours.jour),
    nombreFaits = gestes.filter(geste => faits.has(geste.id)).length;
  return html`<div class="tutoEntete"><h2>${jour?.titre}</h2>
      <button type="button" class="btn mini" data-tuto="liste" aria-expanded="${liste}" aria-controls="tutoListe"
        title="Les gestes de ce jour">${nombreFaits} sur ${gestes.length}${svg(liste ? "haut" : "bas")}</button>
      <button type="button" class="btn mini boutonPictogramme" data-tuto="replier" aria-label="Replier" title="Replier">${svg("reduire")}</button></div>
    ${liste ? listeHtml(gestes, etat) : ""}
    <div class="tutoGeste${faits.has(enCours.id) ? " fait" : ""}">${faits.has(enCours.id) ? reussiHtml(etat) : aFaireHtml(etat)}</div>`;
}

const ECRANS = {
  accueil: (/** @type {EtatDeLaBulle} */ etat) =>
    etat.parcours.length > 1 ? choixDeLaClasseHtml(etat) : accueilHtml(etat),
  inventee: inventeeHtml,
  geste: gesteHtml,
  fin: finHtml,
  replie: () => html``,
};

/** Le contenu de la bulle. @param {EtatDeLaBulle} etat */
const bulleHtml = etat => ECRANS[etat.ecran](etat);

export { cransHtml, bulleHtml };

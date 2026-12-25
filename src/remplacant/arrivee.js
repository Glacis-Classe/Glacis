/* L'arrivée du remplaçant : trois repères à lire avant l'accueil des élèves (santé, appel et cantine, sortie), le mot du
   remplaçant précédent et celui de l'enseignant.
   Couche : fonctions (remplacant/). Emploie le socle, la notice rangée, l'emploi du temps (l'heure du début et de la fin) et
     les élèves (l'appel) ; employé par le panneau du remplaçant (onglet « Pour commencer ») et par la pochette à imprimer.
   Données : lit les sections « infosRemplacant » (le mot de l'enseignant) et « reperesRemplacant » des préférences, écrites
     par Réglages, et le mot de relais (coeur/travail-remplacant.js) ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : à 8 h 20, un remplaçant a dix minutes. Trois repères, ceux qui engagent sa responsabilité, passent avant
     toute visite de Glacis. Si la notice ne dit rien de la santé, l'écran le dit au lieu de se taire. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { heureTexte, maintenant, minutesDepuisMinuit } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { eleves, jour } from "../eleves/eleves-et-appel.js";
import { creneaux } from "../journee/edt-modele.js";

/** Ce que l'enseignant écrit dans Réglages, en une ligne chacun : la santé, l'appel, la sortie.
 *  @typedef {{sante?: string, appel?: string, sortie?: string}} ReperesDeLEnseignant */
/** Un repère de l'arrivée : ce qu'il dit, son détail, le geste de son bouton et le texte du bouton.
 *  @typedef {{titre: string, detail: string, geste: string, bouton: string, fait?: boolean}} Repere */

/** Un texte tapé dans Glacis, ses retours à la ligne en <br> (chaque ligne échappée par html``). @param {string} texte */
const avecRetours = texte => texte.split("\n").map((ligne, rang) => [rang ? html`<br>` : "", ligne]);

/** @returns {ReperesDeLEnseignant} */
const reperesDeLEnseignant = () => Prefs.lire().reperesRemplacant || {};

/** La santé des élèves : la notice en parle, ou l'écran dit de demander. @param {boolean} dansLaNotice @returns {Repere} */
function repereSante(dansLaNotice) {
  const { sante } = reperesDeLEnseignant();
  return {
    titre: dansLaNotice || sante ? "PAI et santé : à lire avant l'accueil" : "PAI non indiqués",
    detail:
      sante ||
      (dansLaNotice
        ? "Les élèves, les gestes et les trousses sont dans la partie confidentielle de la notice."
        : "Demandez à la direction avant l'accueil des élèves."),
    geste: dansLaNotice ? "sante" : "notice",
    bouton: dansLaNotice ? "Lire" : "Notice",
  };
}
/** L'appel et la cantine : faits ou à faire. @returns {Repere} */
function repereAppel() {
  const fait = !!jour().appel?.matin?.valide;
  return {
    titre: "Appel et cantine",
    detail: reperesDeLEnseignant().appel || "Touchez les absents, puis validez.",
    geste: "appel",
    bouton: fait ? "Appel fait" : "Faire l'appel",
    fait,
  };
}
/** L'heure de la sortie et ce que l'enseignant en dit. @param {?number} fin en minutes depuis minuit @returns {Repere} */
function repereSortie(fin) {
  return {
    titre: fin ? `Sortie à ${heureTexte(fin)}` : "Sortie des élèves",
    detail:
      reperesDeLEnseignant().sortie || "Demandez à la direction qui vient chercher les élèves, et par quelle porte.",
    geste: "notice",
    bouton: "Notice",
  };
}
/** Les trois repères, dans l'ordre où ils servent. @param {boolean} santeDansLaNotice @param {?number} [fin] @returns {Repere[]} */
const reperes = (santeDansLaNotice, fin = horaires().fin) => [
  repereSante(santeDansLaNotice),
  repereAppel(),
  repereSortie(fin),
];
/** Le début et la fin des cours, en minutes depuis minuit ; null un jour sans classe. */
function horaires(date = maintenant()) {
  const plan = creneaux(date) || [];
  if (!plan.length) return { debut: null, fin: null };
  return {
    debut: Math.min(...plan.map(creneau => minutesDepuisMinuit(creneau.debut))),
    fin: Math.max(...plan.map(creneau => minutesDepuisMinuit(creneau.fin))),
  };
}
/** @param {Repere} repere @param {number} rang */
const repereHtml = ({ titre, detail, geste, bouton, fait }, rang) =>
  html`<li><span class="remplacantRang">${rang + 1}</span><div><b>${titre}</b><p>${avecRetours(detail)}</p></div><button
    class="btn" data-aller="${geste}">${fait ? svg("coche") : ""}${bouton}</button></li>`;
/** Un mot encadré, avec son titre ; rien sans texte. @param {string} titre @param {string} [texte] */
const motHtml = (titre, texte) =>
  texte ? html`<h3>${titre}</h3><div class="motEnseignantRemplacant">${avecRetours(texte)}</div>` : "";

/** La classe en une phrase : combien d'élèves, à quelle heure commence la journée. @param {?number} debut */
function chapeauHtml(debut) {
  const nombre = eleves().length,
    pluriel = nombre > 1 ? "s" : "",
    classe = nombre ? `${nombre} élève${pluriel}. ` : "",
    journee = debut ? `La journée commence à ${heureTexte(debut)}.` : "Aucun cours prévu aujourd'hui.";
  return html`<p class="remplacantChapeau">${classe}${journee}</p>`;
}

/** L'onglet « Pour commencer ». @param {boolean} santeDansLaNotice */
function arriveeHtml(santeDansLaNotice) {
  const { debut, fin } = horaires(),
    { relais } = TravailRemplacant.lire();
  return html`<div class="remplacantArrivee"><h2>Bonjour et bienvenue</h2>
    ${chapeauHtml(debut)}
    <ol class="remplacantReperes">${reperes(santeDansLaNotice, fin).map(repereHtml)}</ol>
    ${motHtml("Le mot du remplaçant précédent", relais?.texte)}
    ${motHtml("Le mot de l'enseignant", Prefs.lire().infosRemplacant)}
    <p class="small">Tout se retrouve dans le bouton « Remplaçant·e », en haut de l'écran.</p>
    <div class="remplacantAller"><button class="btn" data-aller="mode">${svg("grille")} Utiliser Glacis</button><button
      class="btn actionPrincipale" data-aller="ferme">Voir la journée</button></div></div>`;
}

export { avecRetours, reperes, horaires, arriveeHtml };

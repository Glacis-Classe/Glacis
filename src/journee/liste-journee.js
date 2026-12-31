/* Le widget Journée debout (tailles « Moyen » et « Grand ») : la demi-journée en rangées, l'heure à gauche, une colonne par
   niveau ; l'autre demi-journée sur une ligne. En « Moyen », ce qui est fini tient sur une ligne « Avant ».
   Couche : fonctions (journee/). Emploie les rangées (demi-journee.js), les cellules (cellule-de-la-journee.js), les
     statuts du bilan et le socle ; employé par journee-affichee.js.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ce module n'écrit que la page ; les gestes et ce qui est ouvert sont dans journee-affichee.js. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { heureTexte, minutesDepuisMinuit, typographieFrancaise } from "../coeur/temps.js";
import { marqueDuNiveau, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { caseDuStatutHtml, celluleHtml } from "./cellule-de-la-journee.js";
import { couleur } from "./deroule.js";
import { pictogrammeDuCreneau } from "./pictogramme-du-creneau.js";
import { compterLesStatuts, estAReprendre } from "./statuts-du-bilan.js";

/** @typedef {import("./demi-journee.js").Rangee} Rangee */
/** @typedef {import("./demi-journee.js").NomDeLaDemiJournee} NomDeLaDemiJournee */
/** @typedef {import("./cellule-de-la-journee.js").Cellule} Cellule */
/** @typedef {import("./cellule-de-la-journee.js").JourMontre} JourMontre */
/** Une rangée et ses cellules, colonne par colonne. @typedef {{rangee: Rangee, colonnes: Cellule[][]}} RangeeDecrite */
/** Ce qu'il y a à dessiner : le jour, la demi-journée montrée et l'autre, la cellule ouverte (sa clé), et la taille
 *  « Moyen ». @typedef {{jour: JourMontre, demi: NomDeLaDemiJournee, montrees: RangeeDecrite[], autres: RangeeDecrite[],
 *    ouverte: ?string, moyen: boolean}} JourneeADessiner */

/** Le nom de chaque demi-journée. @type {Record<NomDeLaDemiJournee, string>} */
const NOMS_DES_DEMI_JOURNEES = { matin: "Matin", apresMidi: "Après-midi" };

/** L'autre demi-journée. @param {NomDeLaDemiJournee} demi @returns {NomDeLaDemiJournee} */
const autreDemiJournee = demi => (demi === "matin" ? "apresMidi" : "matin");

/** Les activités d'une demi-journée, sans les pauses. @param {RangeeDecrite[]} rangees */
const activitesDe = rangees =>
  rangees.flatMap(({ colonnes }) => colonnes.flat()).filter(({ creneau }) => creneau.type !== "pause");

/** Une rangée est finie quand tous les niveaux l'ont dépassée. @param {RangeeDecrite} decrite */
const estFinie = ({ colonnes }) => colonnes.flat().every(({ passee }) => passee);

/** L'heure d'une rangée ; l'heure qu'il est s'y pose dessous (journee-affichee.js). @param {Rangee} rangee */
const heureHtml = ({ debut }) =>
  html`<span class="heureDeRangee"><span>${heureTexte(minutesDepuisMinuit(debut))}</span><i class="heureActuelle"></i></span>`;

/** Ce que dit l'autre demi-journée : son bilan si tout est noté, sinon ses activités (une seule fois celle que plusieurs
 *  niveaux font chacun de leur côté). @param {RangeeDecrite[]} rangees */
function resumeHtml(rangees) {
  const activites = activitesDe(rangees),
    statuts = activites.map(({ statut }) => statut),
    parTitre = new Map(activites.map(({ creneau }) => [creneau.titre, creneau]));
  if (!statuts.every(Boolean))
    return html`${[...parTitre.values()].map(
      ({ type, titre, activites: [activite] }) =>
        html`<span class="activiteEnBref"><i style="--c:${couleur(type)}">${svg(pictogrammeDuCreneau(activite))}</i>${typographieFrancaise(titre)}</span>`
    )}`;
  const aReprendre = statuts.filter(estAReprendre).length,
    faites = compterLesStatuts(statuts).fait,
    accord = faites > 1 ? "s" : "",
    phrases = [faites && `${faites} faite${accord}`, aReprendre && `${aReprendre} à reprendre`].filter(Boolean);
  return html`<span class="activiteEnBref">${svg("coche")}${phrases.join(", ") || "rien de fait"}</span>`;
}

/** L'autre demi-journée, sur une ligne ; un clic l'ouvre. @param {JourneeADessiner} journee */
const autreDemiJourneeHtml = ({ demi, autres }) =>
  activitesDe(autres).length
    ? html`<button type="button" class="autreDemiJournee" data-demi-journee="${autreDemiJournee(demi)}">\
<b>${NOMS_DES_DEMI_JOURNEES[autreDemiJournee(demi)]}</b>${resumeHtml(autres)}</button>`
    : "";

/** En « Moyen » : ce qui est fini, sur une ligne, avec ses cases. @param {RangeeDecrite[]} finies @param {JourMontre} jour */
const activitesFiniesHtml = (finies, { seNote }) => {
  const activites = activitesDe(finies);
  return activites.length && seNote
    ? html`<div class="activitesFinies"><b>Avant</b>${activites.map(
        cellule =>
          html`<span data-cellule="${cellule.cle}">${caseDuStatutHtml(cellule)}${typographieFrancaise(`${cellule.commune ? "" : `${cellule.creneau.niveau} : `}${cellule.creneau.titre}`)}</span>`
      )}</div>`
    : "";
};

/** Une rangée : son heure, puis ses colonnes. @param {RangeeDecrite} decrite @param {JourneeADessiner} journee */
function rangeeHtml({ rangee, colonnes }, { jour: { seNote }, ouverte, moyen }) {
  const commence = minutesDepuisMinuit(rangee.debut),
    finit = minutesDepuisMinuit(rangee.fin),
    cellules = colonnes.flat(),
    estOuverte = cellules.some(({ cle }) => cle === ouverte),
    classes = [
      "rangeeDeLaJournee",
      rangee.pause && "pause",
      cellules.every(({ passee }) => passee) && "terminee",
      estOuverte && "ouverte",
    ].filter(Boolean);
  return html`<div class="${classes.join(" ")}" style="--duree:${finit - commence}" data-commence="${commence}" data-finit="${finit}">\
${heureHtml(rangee)}<div class="colonnesDeLaRangee">${colonnes.map(
    colonne =>
      html`<div class="colonneDeLaRangee">${colonne.map(cellule =>
        celluleHtml(cellule, { ouverte: cellule.cle === ouverte, avecPastille: moyen, seNote })
      )}</div>`
  )}</div></div>`;
}

/** Les noms des niveaux, au-dessus de leurs colonnes. @param {JourneeADessiner} journee */
const nomsDesNiveauxHtml = ({ montrees, moyen }) =>
  !moyen && montrees.some(({ rangee }) => !rangee.commune)
    ? html`<div class="nomsDesNiveaux">${niveauxClasse().map(
        niveau => html`<span class="pastilleNiveau${marqueDuNiveau(niveau)}">${niveau}</span>`
      )}</div>`
    : "";

/** La Journée debout. @param {JourneeADessiner} journee @returns {MorceauHtml} */
function listeDeLaJourneeHtml(journee) {
  const { jour, demi, montrees, moyen, ouverte } = journee,
    finies = moyen ? montrees.filter(estFinie) : [],
    aMontrer = montrees.filter(decrite => !finies.includes(decrite)),
    resume = moyen || ouverte ? "" : autreDemiJourneeHtml(journee);
  return html`${activitesFiniesHtml(finies, jour)}${demi === "apresMidi" ? resume : ""}${nomsDesNiveauxHtml(journee)}\
<div class="rangeesDeLaJournee">${aMontrer.map(decrite => rangeeHtml(decrite, journee))}</div>${demi === "matin" ? resume : ""}`;
}

export { NOMS_DES_DEMI_JOURNEES, autreDemiJournee, activitesDe, estFinie, listeDeLaJourneeHtml };

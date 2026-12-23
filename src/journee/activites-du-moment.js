/* Une ligne du widget Journée : les activités du même moment (autres niveaux d'un cours double, activités en parallèle),
   leurs colonnes par niveau, les documents joints au bout de la ligne, ses marques (pause, passée, en cours…) et les
   petits morceaux communs (picto de l'activité, pastille du niveau, crayon d'une note).
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js : couleur), le plan du jour (edt-modele.js), les
     documents liés (rapport.js), l'état de la classe (eleves/) et le socle.
   Données : aucune ; lit le plan du jour.
   Accroches : aucune ; rendu.js et carte-moment.js l'emploient.
   Pourquoi ainsi : ce qui se calcule pour une ligne (qui est au même moment, en quelles colonnes) est à part de son
     dessin (rendu.js), qui reste avec le lieu des activités. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { minutesDepuisMinuit } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { couleur } from "./deroule.js";
import { autresNiveaux, enMemeTemps } from "./edt-modele.js";
import { documentsLiesEnPieces } from "./rapport.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./pieces-jointes.js").PieceJointe} PieceJointe */
/** Le statut d'une activité dans le bilan du jour (STATUTS de deroule.js). @typedef {{icone: string, nom: string, cls: string}} StatutDuBilan */
/** Une colonne d'une ligne : son niveau (ou « ∥ » pour les activités en parallèle) et ses activités.
 *  @typedef {{niveau: string, activites: ActiviteDuJour[]}} ColonneDeNiveau */
/** Ce que le bilan note d'une activité (sa note, celle du remplaçant). @typedef {?{note?: string, noteRemplacant?: string}} EntreeDuBilan */

/** Les marques d'une ligne du widget Journée : pause, plusieurs activités, colonnes de niveau, passée, en cours,
 *  cliquable (aujourd'hui), statut du bilan. @param {ActiviteDuJour} creneau
 *  @param {{autres: ActiviteDuJour[], lanes: ?ColonneDeNiveau[], passe: boolean, enCours: boolean, aujourdhui: boolean,
 *  statut: ?StatutDuBilan}} marques @returns {string} */
function marquesDeLigne(creneau, { autres, lanes, passe, enCours, aujourdhui, statut }) {
  return [
    creneau.type === "pause" ? " pause" : "",
    autres.length ? " multi" : "",
    lanes ? " niveaux" : "",
    passe ? " passe" : "",
    enCours ? " cours" : "",
    aujourdhui ? " clic" : "",
    statut ? " " + statut.cls : "",
  ].join("");
}
/** Les documents et séances joints au bout d'une ligne : ceux de l'activité, ceux que cite son matériel, ceux des
 *  activités du même moment (sans doublon). @param {ActiviteDuJour} creneau @param {ActiviteDuJour[]} autres
 *  @returns {PieceJointe[]} */
function piecesDeLaLigne(creneau, autres) {
  if (creneau.type === "pause") return [];
  /** @type {PieceJointe["ressource"][]} */
  const propres = creneau.ressources || [];
  const desAutres = autres.flatMap(autre =>
    /** @type {PieceJointe["ressource"][]} */ (autre.ressources || [])
      .filter(ressource => !propres.includes(ressource))
      .map(ressource => ({ ressource: ressource, creneau: autre, de: autre }))
  );
  return [
    ...propres.map(ressource => ({ ressource: ressource, creneau: creneau })),
    ...documentsLiesEnPieces(creneau).map(ressource => ({
      ressource: /** @type {PieceJointe["ressource"]} */ (ressource),
      creneau: creneau,
    })),
    ...desAutres,
  ];
}
/** Les activités du même moment (autres niveaux, activités en parallèle) : côte à côte sur la même ligne.
 *  @param {ActiviteDuJour} creneau @param {?Date} dListe le jour de la liste @returns {ActiviteDuJour[]} */
function autresDuMoment(creneau, dListe) {
  /** @type {ActiviteDuJour[]} */
  const autres = [];
  if (creneau.type !== "pause" && dListe) {
    if (coursDouble())
      autres.push(
        ...autresNiveaux(dListe, creneau.debut, creneau.fin).flatMap(groupe =>
          /** @type {ActiviteDuJour[]} */ (groupe.creneaux).map(creneau => ({ ...creneau, niveau: groupe.niveau }))
        )
      );
    autres.push(.../** @type {ActiviteDuJour[]} */ (enMemeTemps(dListe, creneau)));
  }
  if (coursDouble() && creneau.variantesParNiveau && creneau.type !== "pause")
    Object.entries(creneau.variantesParNiveau).forEach(([niveau, variante]) => {
      if (!autres.some(autre => autre.niveau === niveau))
        autres.push({ ...creneau, ...variante, niveau, variantesParNiveau: undefined });
    });
  return autres;
}
/** Cours double : une colonne par niveau, son nom en tête, ses activités l'une sous l'autre ; null : pas de colonnes.
 *  @param {ActiviteDuJour} creneau @param {ActiviteDuJour[]} autres @returns {?ColonneDeNiveau[]} */
function colonnesDesNiveaux(creneau, autres) {
  const niveaux = niveauxClasse(),
    parNiv = coursDouble() && autres.some(autre => autre.niveau && autre.niveau !== creneau.niveau);
  if (!parNiv) return null;
  const libre = niveaux.find(niveau => !autres.some(autre => autre.niveau === niveau)) || niveaux[0],
    niveauActuel = creneau.niveau || libre;
  const colonnes = niveaux
    .map(niveau => ({
      niveau: niveau,
      activites: [
        ...(niveauActuel === niveau ? [{ ...creneau, principale: true }] : []),
        ...autres.filter(autre => autre.niveau === niveau),
      ].sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut)),
    }))
    .filter(colonne => colonne.activites.length);
  const pll = autres.filter(autre => !autre.niveau);
  if (pll.length) colonnes.push({ niveau: "∥", activites: pll });
  return colonnes;
}
/** Le niveau (cours double) ou « en parallèle » devant un titre. @param {ActiviteDuJour} x */
function badgeNiveau(x) {
  if (x.niveau && coursDouble())
    return html`<span class="pastilleNiveau${x.niveau !== niveauxClasse()[0] ? " n2" : ""}">${x.niveau}</span> `;
  return x.parallele ? html`<span class="pastilleNiveau pastilleParallele">∥</span> ` : "";
}
/** La couleur de la pastille d'une colonne : en parallèle (∥), premier niveau, ou autre niveau (n2).
 *  @param {string} niveau */
function marqueDeVoie(niveau) {
  if (niveau === "∥") return " pastilleParallele";
  return niveau !== niveauxClasse()[0] ? " n2" : "";
}
/** Le picto coloré d'une activité. @param {ActiviteDuJour} x */
const pictoHtml = x =>
  html`<div class="pictoActivite" style="background:${couleur(x.type)}">${svg(/** @type {string} */ (x.icone))}</div>`;
/** Le crayon d'une activité qui a une note (de l'enseignant ou du remplaçant). */
const MARQUE_NOTE = html` <span class="marqueNote" title="Note">✎</span>`;
/** Dit si le bilan a une note pour l'activité. @param {EntreeDuBilan} [entree] */
const aUneNote = entree => entree?.note || entree?.noteRemplacant;
/** Vrai si une activité du même moment n'a pas tout à fait le même horaire.
 *  @param {ActiviteDuJour} x @param {ActiviteDuJour} creneau */
const horaireDifferent = (x, creneau) => x.debut !== creneau.debut || x.fin !== creneau.fin;

export {
  marquesDeLigne,
  piecesDeLaLigne,
  autresDuMoment,
  colonnesDesNiveaux,
  badgeNiveau,
  marqueDeVoie,
  pictoHtml,
  MARQUE_NOTE,
  aUneNote,
  horaireDifferent,
};

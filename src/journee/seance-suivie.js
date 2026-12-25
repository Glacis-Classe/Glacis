/* La séance d'une activité, telle qu'on la suit en classe : son texte, ses étapes à leur place dans le temps, celles qui sont
   cochées, l'étape en cours, celle qu'on a choisie de montrer, et avec qui elles se font.
   Couche : fonctions (journee/), sans écran. Emploie le déroulé du jour, la séance préparée (cahier journal ou fiche), les
     étapes cochées et la présence de l'enseignant ; employé par la feuille de route, la carte « En ce moment », les colonnes
     des niveaux, le relais, le widget Journée et les consignes en grand.
   Données : aucune en propre ; lit les coches et les présences changées du déroulé.
   Accroches : aucune.
   Pourquoi ainsi : la feuille de route, l'en-tête d'une colonne, le relais et les consignes en grand doivent dire la même
     chose au même moment : ils lisent tous cette séance-là. L'étape choisie d'un clic n'est retenue que jusqu'à la prochaine
     coche : on revient alors de soi-même à l'étape en cours. */
import { Deroule } from "./deroule.js";
import { etapeEnCours, etapesCochees, presencesChangees } from "./etapes-cochees.js";
import { avecLEnseignantA, etapesPlacees, momentsDuNiveau } from "./presence-enseignant.js";
import { FichesLiees, seanceDeLActivite } from "./seance-preparee.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./presence-enseignant.js").EtapePlacee} EtapePlacee */
/** @typedef {import("./presence-enseignant.js").MomentPlace} MomentPlace */
/** Une séance suivie : son objectif et le texte autour des étapes (lue) ; où sont gardées ses coches (cleDesEtapes) ; les
 *  minutes écoulées depuis le début de l'activité ; commencee : le temps passe (ni avant la classe, ni en aperçu) ; ses étapes
 *  à leur place, avec qui elles se font aujourd'hui ; les moments de l'emploi du temps, pour une séance sans étapes ; la fiche
 *  de préparation liée, s'il y en a une.
 *  @typedef {{lue: import("./lecture-seance.js").SeanceLue, cle: string, ecoule: number, commencee: boolean,
 *    etapes: EtapePlacee[], moments: MomentPlace[], fiche: ?import("./seance-preparee.js").FicheLiee}} SeanceSuivie */
/** Un morceau de séance : une étape, ou un moment de l'emploi du temps quand il n'y a pas d'étapes ; en minutes depuis le
 *  début de l'activité. @typedef {{commence: number, finit: number, avec?: boolean, cochee: boolean}} MorceauDeSeance */

/** L'étape choisie d'un clic, par clé de séance. @type {Map<string, number>} */
const etapesChoisies = new Map();

/** La séance d'une activité, vue par un niveau. @param {ActiviteDuJour} creneau
 *  @param {{texte: string, cle: string, ecoule: number, commencee: boolean, niveau: string}} suivi le texte à lire (celui du
 *  cahier journal, sinon la description de l'emploi du temps) @returns {SeanceSuivie} */
function seanceSuivie(creneau, { texte, cle, ecoule, commencee, niveau }) {
  const activite = { ...creneau, contenu: texte };
  return {
    lue: seanceDeLActivite(activite),
    cle,
    ecoule,
    commencee,
    etapes: etapesPlacees(activite, niveau, presencesChangees(Deroule.etat(), cle)),
    moments: momentsDuNiveau(creneau, niveau),
    fiche: FichesLiees.lire(creneau),
  };
}

/** Le rang de l'étape en cours ; -1 : aucune étape, ou toutes cochées. Il change l'image de la journée (rendu.js).
 *  @param {SeanceSuivie} seance @returns {number} */
const rangDeLEtapeEnCours = ({ etapes, cle, ecoule }) =>
  etapeEnCours(etapes, etapesCochees(Deroule.etat(), cle), ecoule);

/** Le rang de l'étape à montrer en entier : celle qu'on a choisie, sinon l'étape en cours. @param {SeanceSuivie} seance
 *  @returns {number} */
function rangDeLEtapeMontree(seance) {
  const choisie = etapesChoisies.get(seance.cle) ?? -1;
  return seance.etapes[choisie] ? choisie : rangDeLEtapeEnCours(seance);
}

/** Montre une étape en entier ; null : revenir à l'étape en cours. @param {string} cle celle de la séance
 *  @param {?number} rang */
function choisirLEtape(cle, rang) {
  if (rang === null) etapesChoisies.delete(cle);
  else etapesChoisies.set(cle, rang);
}

/** Le temps passe-t-il pour cette étape ? Seulement pour celle qui est en cours. @param {SeanceSuivie} seance
 *  @param {number} rang */
const estEnTrainDeSeFaire = (seance, rang) => seance.commencee && rang === rangDeLEtapeEnCours(seance);

/** Les minutes qui restent à une étape avant l'heure où elle doit finir ; sa durée entière si elle n'est pas en cours.
 *  @param {SeanceSuivie} seance @param {number} rang @returns {number} */
function resteDeLEtape(seance, rang) {
  const { minutes, finit } = seance.etapes[rang];
  return estEnTrainDeSeFaire(seance, rang) ? Math.min(minutes, Math.max(0, finit - seance.ecoule)) : minutes;
}

/** La séance en morceaux : ses étapes, sinon les moments de l'emploi du temps. @param {SeanceSuivie} seance
 *  @returns {MorceauDeSeance[]} */
function morceauxDeLaSeance({ etapes, moments, cle }) {
  const cochees = etapesCochees(Deroule.etat(), cle);
  if (etapes.length)
    return etapes.map(({ commence, finit, avec }, rang) => ({ commence, finit, avec, cochee: cochees.includes(rang) }));
  return moments.map(moment => ({ ...moment, cochee: false }));
}

/** Le rang du morceau en cours ; -1 : tout est coché, ou rien n'est réglé. @param {SeanceSuivie} seance @returns {number} */
function rangDuMorceauEnCours(seance) {
  if (seance.etapes.length) return rangDeLEtapeEnCours(seance);
  const rang = seance.moments.findIndex(({ finit }) => seance.ecoule < finit);
  return rang < 0 ? seance.moments.length - 1 : rang;
}

/** En ce moment, avec l'enseignant (vrai), en autonomie (faux), ou rien de réglé (undefined). @param {SeanceSuivie} seance
 *  @returns {boolean|undefined} */
function avecLEnseignantMaintenant(seance) {
  const { etapes, moments, ecoule } = seance;
  if (!etapes.length) return avecLEnseignantA(moments, Math.max(0, ecoule));
  return (etapes[rangDeLEtapeEnCours(seance)] ?? etapes[etapes.length - 1]).avec;
}

export {
  seanceSuivie,
  rangDeLEtapeEnCours,
  rangDeLEtapeMontree,
  choisirLEtape,
  estEnTrainDeSeFaire,
  resteDeLEtape,
  morceauxDeLaSeance,
  rangDuMorceauEnCours,
  avecLEnseignantMaintenant,
};

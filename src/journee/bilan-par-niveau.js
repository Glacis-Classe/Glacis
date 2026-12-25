/* Le bilan d'un jour, niveau par niveau : toutes les activités à noter (celles de la classe, puis celles que les autres
   niveaux font à part), et noter un créneau pour toute la classe ou pour un seul niveau.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie les créneaux de chaque niveau
     (avance-par-niveau.js), les entrées du bilan (bilan-du-jour.js) et la lecture d'une séance ; employé par le déroulé, ses
     gestes, le bilan de Préparer, les rapports et l'assistant.
   Données : aucune en propre ; rend un nouveau bilan, que l'appelant enregistre.
   Accroches : aucune.
   Pourquoi ainsi : le bilan ne lisait que le fil principal (la classe et le premier niveau) ; les activités propres aux
     CE1 ou aux CE2 n'y étaient jamais. Une classe à un seul niveau retrouve ici exactement son plan du jour. */
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { creneauxDuNiveau, niveauxDuCreneau, titreDesActivites } from "./avance-par-niveau.js";
import { avecLeStatut, avecLeStatutDUnNiveau, entreeBilan, statutCommun } from "./bilan-du-jour.js";
import { creneaux } from "./edt-modele.js";
import {
  cleDesEtapes,
  etapesCochees,
  etapesRestantes,
  nomsDesEtapes,
  phraseDesEtapesRestantes,
} from "./etapes-cochees.js";
import { seanceDeLActivite } from "./seance-preparee.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** @typedef {import("./bilan-du-jour.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** Une activité à noter : elle-même, vue par son niveau (creneau.niveau) quand elle n'est pas pour toute la classe ; i : son
 *  rang dans le fil principal (aucun pour une activité propre à un autre niveau) ; rang : le créneau de la classe où elle se
 *  valide. @typedef {{creneau: ActiviteDuJour, i?: number, rang: number}} ActiviteANoter */
/** Ce qu'on lit du déroulé d'un jour pour noter. @typedef {{journal?: EntreeDuJournal[],
 *    etapes?: import("./etapes-cochees.js").EtapesDuJour}} DerouleANoter */

/** Un autre niveau fait cette activité de la classe à sa façon. @param {ActiviteDuJour} creneau */
const aDesVariantes = creneau =>
  niveauxClasse()
    .slice(1)
    .some(niveau => creneau.variantesParNiveau?.[niveau]);

/** Les activités d'un créneau de niveau, telles que le bilan les note. @param {CreneauDeNiveau} creneauDeNiveau
 *  @returns {ActiviteANoter[]} */
const activitesDuNiveau = ({ activites, partage, rang }) =>
  activites.map(creneau => (partage ? { creneau, i: rang, rang } : { creneau, rang }));

/** Toutes les activités d'un jour, pauses comprises : d'abord le fil principal, chacune à son rang, puis celles que les autres
 *  niveaux font à part. Le rang dans cette liste désigne une activité dans tous les gestes du bilan.
 *  @param {Date} date @returns {ActiviteANoter[]} */
function activitesANoter(date) {
  const plan = creneaux(date) || [],
    [premier, ...autres] = niveauxClasse(),
    pistes = autres.map(niveau => creneauxDuNiveau(date, niveau));
  if (!autres.length) return plan.map((creneau, rang) => ({ creneau, i: rang, rang }));
  /** @param {number} rang @returns {boolean} chaque autre niveau a la sienne, ou ne fait rien */
  const pourLePremier = rang => !pistes.some(piste => piste.some(autre => autre.partage && autre.rang === rang));
  return [
    ...plan.map((creneau, rang) => ({
      creneau: aDesVariantes(creneau) || pourLePremier(rang) ? { ...creneau, niveau: premier } : creneau,
      i: rang,
      rang,
    })),
    ...pistes
      .flat()
      .filter(({ partage, rang }) => !partage || aDesVariantes(plan[rang]))
      .flatMap(activitesDuNiveau),
  ];
}

/** Les mêmes, dans l'ordre où la journée se lit : par créneau de la classe, puis par niveau ; numero : leur rang dans
 *  activitesANoter.
 *  @param {Date} date @returns {Array<ActiviteANoter & {numero: number}>} */
const activitesEnOrdre = date =>
  activitesANoter(date)
    .map((activite, numero) => ({ ...activite, numero }))
    .sort((premier, second) => premier.rang - second.rang);

/** Le bilan d'un jour, dans l'ordre de lecture : chaque activité, sans les pauses, et son entrée.
 *  @param {EntreeDuJournal[]|undefined} journal @param {Date} date
 *  @returns {Array<ActiviteANoter & {numero: number, entree: ?EntreeDuJournal}>} */
const bilanEnOrdre = (journal, date) =>
  activitesEnOrdre(date)
    .filter(({ creneau }) => creneau.type !== "pause")
    .map(activite => ({ ...activite, entree: entreeBilan(journal, activite.creneau, activite.i) }));

/** « CE1 : Dictée » pour une activité que toute la classe ne fait pas. @param {ActiviteDuJour} creneau */
const nomAvecNiveau = ({ niveau, titre }) => (niveau && coursDouble() ? `${niveau} : ${titre}` : titre);

/** Ce qui désigne une activité dans une liste gardée (annuler « Tout est fait ») : son identifiant, à défaut son rang ; et le
 *  niveau, quand chacun la fait à sa façon. @param {ActiviteANoter} activite @returns {string|number} */
const cleDeLActivite = ({ creneau, i }) => {
  const cle = creneau.id || (i ?? creneau.titre);
  return creneau.niveau && creneau.variantesParNiveau ? `${cle}/${creneau.niveau}` : cle;
};

/** Le statut d'une activité dans le bilan. @param {EntreeDuJournal[]|undefined} journal @param {ActiviteANoter} activite */
const statutDe = (journal, { creneau, i }) => entreeBilan(journal, creneau, i)?.statut;

/** Le bilan où cette activité a ce statut (null : plus de statut) ; une variante ne change que son niveau.
 *  @param {EntreeDuJournal[]|undefined} journal @param {Date} date @param {ActiviteANoter} activite @param {?string} statut
 *  @returns {EntreeDuJournal[]} */
function noterLActivite(journal, date, { creneau, i }, statut) {
  const commune = i === undefined ? undefined : (creneaux(date) || [])[i];
  if (i === undefined || !commune || !creneau.niveau || commune.niveau)
    return avecLeStatut(journal, creneau, i, statut);
  const concernes = niveauxDuCreneau(date, i);
  return avecLeStatutDUnNiveau(journal, commune, i, { niveau: creneau.niveau, statut, concernes });
}

/** Les activités d'un créneau de la classe, à tous les niveaux, sans les pauses. @param {Date} date @param {number} rang */
const activitesDuCreneau = (date, rang) =>
  activitesANoter(date).filter(activite => activite.rang === rang && activite.creneau.type !== "pause");

/** Le statut commun de plusieurs activités ; aucun tant que l'une d'elles n'est pas notée.
 *  @param {EntreeDuJournal[]|undefined} journal @param {ActiviteANoter[]} activites @returns {string|undefined} */
function statutDesActivites(journal, activites) {
  const statuts = activites.map(activite => statutDe(journal, activite)).filter(statut => !!statut);
  if (!activites.length || statuts.length < activites.length) return undefined;
  return statutCommun(/** @type {string[]} */ (statuts));
}

/** Le statut d'un créneau de la classe, tous niveaux réunis ; aucun pour une pause, ni tant qu'un niveau ne l'a pas noté.
 *  @param {EntreeDuJournal[]|undefined} journal @param {Date} date @param {number} rang */
const statutDuCreneau = (journal, date, rang) => statutDesActivites(journal, activitesDuCreneau(date, rang));

/** Chaque niveau a-t-il un statut pour ce créneau de la classe ? Une pause n'en a jamais.
 *  @param {EntreeDuJournal[]|undefined} journal @param {Date} date @param {number} rang */
const creneauEstNote = (journal, date, rang) => !!statutDuCreneau(journal, date, rang);

/** Le bilan où un créneau de la classe a ce statut à tous les niveaux. @param {EntreeDuJournal[]|undefined} journal
 *  @param {Date} date @param {number} rang @param {?string} statut
 *  @param {(statutDAvant: string|undefined) => boolean} [aChanger] seulement les activités dont le statut répond à ce choix
 *  @returns {EntreeDuJournal[]} */
function noterLeCreneau(journal = [], date, rang, statut, aChanger = () => true) {
  return activitesDuCreneau(date, rang)
    .filter(activite => aChanger(statutDe(journal, activite)))
    .reduce((bilan, activite) => noterLActivite(bilan, date, activite, statut), journal);
}

/** Où sont gardées les étapes cochées d'une activité vue par un niveau : le premier niveau et la classe entière partagent la
 *  même clé. @param {ActiviteDuJour} creneau @param {number} rang celui du créneau de la classe */
const cleDesEtapesDe = (creneau, rang) =>
  cleDesEtapes(creneau, rang, creneau.niveau === niveauxClasse()[0] ? undefined : creneau.niveau);

/** Où en sont les étapes d'une activité : commencée (une étape est cochée), et ce qui en reste.
 *  @param {DerouleANoter} deroule @param {ActiviteANoter} activite */
function resteDeLActivite(deroule, { creneau, rang }) {
  const { etapes } = seanceDeLActivite(creneau),
    cochees = etapesCochees(deroule, cleDesEtapesDe(creneau, rang));
  return { titre: creneau.titre, commencee: !!cochees.length, restantes: etapesRestantes(etapes, cochees) };
}

/** Toutes les étapes d'une activité sont-elles cochées ? @param {DerouleANoter} deroule @param {ActiviteANoter} activite */
function estFinie(deroule, activite) {
  const { commencee, restantes } = resteDeLActivite(deroule, activite);
  return commencee && !restantes.length;
}

/** Ce qui reste d'un créneau commencé : « Il reste l'étape 4 » ; plusieurs activités à la suite : « Il reste Fichier (étape 3)
 *  et Dictée ». Vide quand aucune étape n'est cochée : on ne sait pas où il s'est arrêté.
 *  @param {DerouleANoter} deroule @param {ActiviteANoter[]} activites @returns {string} */
function phraseDuReste(deroule, activites) {
  const restes = activites.map(activite => resteDeLActivite(deroule, activite)),
    aFinir = restes.filter(({ commencee, restantes }) => !commencee || restantes.length);
  if (restes.length < 2) return phraseDesEtapesRestantes(restes[0]?.restantes ?? []);
  if (!aFinir.length || !restes.some(({ commencee }) => commencee)) return "";
  return `Il reste ${titreDesActivites(
    aFinir.map(({ titre, restantes }) => ({
      titre: restantes.length ? `${titre} (${nomsDesEtapes(restantes)})` : titre,
    }))
  )}`;
}

/** Le bilan où un niveau a validé son créneau. Il le note une fois pour toutes les activités qu'il y a enchaînées ; « en
 *  partie » laisse faites celles dont chaque étape est cochée.
 *  @param {DerouleANoter} deroule @param {Date} date @param {CreneauDeNiveau} creneauDeNiveau @param {?string} statut
 *  @returns {EntreeDuJournal[]} */
function noterPourLeNiveau(deroule, date, creneauDeNiveau, statut) {
  const activites = activitesDuNiveau(creneauDeNiveau);
  return activites.reduce((journal, activite) => {
    const finie = statut === "partiel" && activites.length > 1 && estFinie(deroule, activite);
    return noterLActivite(journal, date, activite, finie ? "fait" : statut);
  }, deroule.journal || []);
}

/** Le statut qu'un niveau a donné à tout son créneau. @param {EntreeDuJournal[]|undefined} journal
 *  @param {CreneauDeNiveau} creneau */
const statutPourLeNiveau = (journal, creneau) => statutDesActivites(journal, activitesDuNiveau(creneau));

/** Un niveau a-t-il noté tout son créneau ? @param {EntreeDuJournal[]|undefined} journal @param {CreneauDeNiveau} creneau */
const estNoteParLeNiveau = (journal, creneau) => !!statutPourLeNiveau(journal, creneau);

export {
  activitesDuNiveau,
  activitesANoter,
  activitesEnOrdre,
  bilanEnOrdre,
  nomAvecNiveau,
  cleDeLActivite,
  statutDe,
  noterLActivite,
  activitesDuCreneau,
  statutDuCreneau,
  creneauEstNote,
  noterLeCreneau,
  cleDesEtapesDe,
  phraseDuReste,
  noterPourLeNiveau,
  statutPourLeNiveau,
  estNoteParLeNiveau,
};

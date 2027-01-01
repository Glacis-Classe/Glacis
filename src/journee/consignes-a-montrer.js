/* Ce qu'on montre aux élèves qui travaillent seuls : l'activité de leur niveau, le temps qui lui reste, la phase de la fiche,
   les consignes, l'activité suivante.
   Couche : fonctions (journee/), sans écran. Emploie le déroulé et l'endroit où en est chaque niveau (deroule.js), la séance
     suivie (seance-suivie.js : la phase montrée est la même que dans « En ce moment »), les consignes écrites pour
     aujourd'hui (consignes-du-jour.js) ; employé par l'écran des consignes en grand (cours-double.js) et par le
     volet d'autonomie (volet-d-autonomie.js).
   Données : aucune en propre ; lit la section « consignes » du fichier du jour (ecrire-les-consignes.js l'écrit).
   Accroches : aucune.
   Pourquoi ainsi : les consignes se montrent à plusieurs tailles ; toutes demandent ici quoi montrer, elles ne peuvent donc
     pas se contredire. */
import { heureTexte, minutesDepuisMinuit, plage } from "../coeur/temps.js";
import { etapesConsigne } from "../documents/consignes.js";
import { jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { cleDesEtapesDe } from "./bilan-par-niveau.js";
import { consigneEcrite, consignesDeLaSeance } from "./consignes-du-jour.js";
import { Deroule, etatJournee, tempsActivite } from "./deroule.js";
import { texteDeLaSeance } from "./seance-preparee.js";
import { rangDeLEtapeMontree, seanceSuivie } from "./seance-suivie.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EtatDeLaJournee} EtatDeLaJournee */
/** @typedef {import("./seance-suivie.js").SeanceSuivie} SeanceSuivie */
/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** L'activité montrée en autonomie : son titre, sa matière, son pictogramme.
 *  @typedef {{titre: string, type?: string, icone?: string, modifType?: boolean}} ActiviteEnAutonomie */
/** Où en est un niveau, ou la classe : ce qu'il fait en ce moment et ses horaires (prevu), depuis combien de temps (temps ;
 *  null : pas commencé), l'activité montrée et sa séance, la suivante ; creneau et rang : l'activité de la classe à laquelle
 *  se rangent les consignes écrites ; ensemble : toute la classe fait la même chose en même temps.
 *  @typedef {{creneau: ActiviteDuJour, rang: number, prevu: {debut: string, fin: string},
 *    temps: ?{reste: number, ecoule: number}, activite: ActiviteEnAutonomie, seance: SeanceSuivie,
 *    ensemble: boolean, suite?: ActiviteEnAutonomie}} SituationMontree */
/** La phase montrée d'une fiche de préparation : la fiche (id), la séance qui la suit (cle), son nom et sa modalité (nom), ses
 *  consignes, son rang parmi nombre phases.
 *  @typedef {{id: string, cle: string, nom: string, consignes: string[], rang: number, nombre: number}} PhaseMontree */
/** Tout ce qu'on montre à un niveau (null : toute la classe) ; cleDuNiveau : sous quel nom ses consignes sont rangées ; phase :
 *  celle de la fiche, quand les consignes en viennent ; avecLEnseignant : le rang des étapes à faire avec lui, quand la séance
 *  en mêle d'autres faites seul ; apercu : le jour montré, quand c'est l'aperçu d'un autre jour.
 *  @typedef {SituationMontree & {niveau: ?string, cleDuNiveau: string, phase: ?PhaseMontree, etapes: string[],
 *    avecLEnseignant: number[], apercu: ?Date}} ConsignesMontrees */

/** Une activité du plan, telle qu'on la montre. @param {ActiviteDuJour} activite @returns {ActiviteEnAutonomie} */
const enAutonomie = ({ titre, type, icone, modifType }) => ({ titre, type, icone, modifType });

/** L'activité qu'un niveau fait en ce moment : de celles qu'il enchaîne pendant son créneau, la dernière commencée.
 *  @param {CreneauDeNiveau} creneau @param {number} ecoule minutes depuis le début du créneau */
function activiteDuNiveau({ activites, debut }, ecoule) {
  const commencees = activites.filter(
    activite => minutesDepuisMinuit(activite.debut) - minutesDepuisMinuit(debut) <= ecoule
  );
  return commencees.at(-1) || activites[0];
}

/** La séance suivie d'une activité, telle que la suit aussi la carte « En ce moment ». @param {ActiviteDuJour} activite
 *  @param {number} rang celui de son créneau dans la journée @param {string} niveau
 *  @param {number|undefined} ecoule minutes depuis son début ; absent : elle n'a pas commencé */
const seanceEnAutonomie = (activite, rang, niveau, ecoule) =>
  seanceSuivie(activite, {
    texte: texteDeLaSeance(activite),
    cle: cleDesEtapesDe(activite, rang),
    ecoule: ecoule ?? 0,
    commencee: ecoule !== undefined,
    niveau,
  });

/** La phase à montrer d'une séance écrite dans une fiche : celle que montre « En ce moment » ; toutes cochées, la dernière.
 *  null : la séance n'est pas dans une fiche, ou la fiche n'a pas de phases. @param {SeanceSuivie} seance @returns {?PhaseMontree} */
function phaseAMontrer(seance) {
  const { fiche, etapes, cle } = seance,
    nombre = fiche?.etapes.length ?? 0;
  if (!fiche || !nombre) return null;
  const montree = rangDeLEtapeMontree(seance),
    rang = montree < 0 ? nombre - 1 : montree,
    { titre, modalite, consigne } = etapes[rang];
  return {
    id: fiche.id,
    cle,
    nom: [titre, modalite].filter(Boolean).join(" · "),
    consignes: etapesConsigne(consigne),
    rang,
    nombre,
  };
}

/** Où en est la classe entière. @param {EtatDeLaJournee} etat @returns {SituationMontree} */
function situationDeLaClasse(etat) {
  const prevu = etat.plan[etat.i],
    suivante = etat.plan[etat.i + 1],
    temps = etat.debut ? tempsActivite(prevu, etat.debut) : null;
  return {
    creneau: prevu,
    rang: etat.i,
    prevu,
    temps,
    activite: enAutonomie(prevu),
    seance: seanceEnAutonomie(prevu, etat.i, niveauxClasse()[0], temps?.ecoule),
    ensemble: true,
    suite: suivante && enAutonomie(suivante),
  };
}

/** Où en est un niveau : son activité, là où il en est lui-même ; sans niveau, ou sans rien de prévu pour lui, la classe.
 *  @param {EtatDeLaJournee} etat @param {?string} niveau @returns {SituationMontree} */
function situationDuNiveau(etat, niveau) {
  const place = Deroule.places(etat).find(autre => autre.niveau === niveau);
  if (!place?.creneau) return situationDeLaClasse(etat);
  const { creneau: prevu, piste, k, depuis, seul } = place,
    temps = depuis ? tempsActivite(prevu, depuis) : null,
    activite = activiteDuNiveau(prevu, temps?.ecoule ?? 0),
    decalage = minutesDepuisMinuit(activite.debut) - minutesDepuisMinuit(prevu.debut),
    suivant = piste[k + 1];
  return {
    creneau: etat.plan[prevu.rang],
    rang: prevu.rang,
    prevu,
    temps,
    activite: enAutonomie(activite),
    seance: seanceEnAutonomie(activite, prevu.rang, prevu.niveau, temps ? temps.ecoule - decalage : undefined),
    ensemble: prevu.commun && !seul,
    suite: suivant && enAutonomie(activiteDuNiveau(suivant, 0)),
  };
}

/** Le rang des étapes à faire avec l'enseignant ; aucune quand toute la séance se fait avec lui, ou sans lui.
 *  @param {SeanceSuivie} seance @returns {number[]} */
function etapesAvecLEnseignant({ etapes }) {
  const rangs = etapes.flatMap(({ avec }, rang) => (avec ? [rang] : []));
  return rangs.length < etapes.length ? rangs : [];
}

/** La place d'un niveau qui ne travaille pas en ce moment : il attend les autres, il a fini, ou rien n'est prévu pour lui.
 *  @param {EtatDeLaJournee} etat @param {?string} niveau */
const placeSansTravail = (etat, niveau) =>
  Deroule.places(etat).find(place => place.niveau === niveau && (!place.creneau || place.attend.length));

/** Ce qu'on montre maintenant à un niveau, ou à toute la classe ; null : rien à faire en ce moment (rienAMontrer dit pourquoi).
 *  @param {?string} niveau null : toute la classe @returns {?ConsignesMontrees} */
function consignesAMontrer(niveau) {
  const etat = etatJournee();
  if (etat.type !== "cours" || placeSansTravail(etat, niveau)) return null;
  const situation = situationDuNiveau(etat, niveau),
    { creneau, rang, seance } = situation,
    cleDuNiveau = niveau || "_";
  /* dans cet ordre : la consigne écrite à la main pour aujourd'hui ; celle de la fiche de préparation, pour la phase que
     montre « En ce moment » ; les étapes de la séance */
  const apercu = etat.apercu ? etat.jour : null,
    duJour = apercu ? undefined : jour().consignes, // celles d'aujourd'hui ne sont pas celles du jour en aperçu
    ecrites = etapesConsigne(consigneEcrite(duJour, creneau, rang, cleDuNiveau)),
    phase = ecrites.length ? null : phaseAMontrer(seance),
    deLaSeance = !ecrites.length && !phase;
  return {
    ...situation,
    niveau,
    cleDuNiveau,
    phase,
    etapes: ecrites.length ? ecrites : (phase?.consignes ?? consignesDeLaSeance(seance.lue)),
    avecLEnseignant: deLaSeance ? etapesAvecLEnseignant(seance) : [],
    apercu,
  };
}

/** Pourquoi il n'y a rien à montrer à un niveau, et ce qu'il fera ensuite s'il attend les autres. Sans cela, il montrerait
 *  l'activité d'un autre niveau sous son nom. Hors des heures de classe, aucun niveau n'est nommé : c'est vrai de tous.
 *  @param {?string} niveau @returns {{titre: string, niveau: ?string, suite?: ActiviteEnAutonomie}} */
function rienAMontrer(niveau) {
  const etat = etatJournee(),
    place = etat.type === "cours" ? placeSansTravail(etat, niveau) : undefined;
  if (place?.creneau) return { titre: "En attente", niveau, suite: enAutonomie(activiteDuNiveau(place.creneau, 0)) };
  return { titre: place?.fini ? "La journée est finie" : "Pas d'activité en cours", niveau: place ? niveau : null };
}

/** Le temps qui reste à l'activité, ou son horaire prévu quand elle n'a pas encore commencé ; depasse : il est écoulé.
 *  @param {{temps: ?{reste: number}, prevu: {debut: string, fin: string}}} montrees @returns {{texte: string, depasse: boolean}} */
function tempsAMontrer({ temps, prevu }) {
  if (!temps) return { texte: `Prévu : ${plage(prevu)}`, depasse: false };
  if (temps.reste < 0) return { texte: "Temps écoulé", depasse: true };
  const reste = Math.ceil(temps.reste);
  return { texte: reste >= 60 ? `Encore ${heureTexte(reste)}` : `Encore ${reste} min`, depasse: false };
}

export { consignesAMontrer, rienAMontrer, tempsAMontrer };

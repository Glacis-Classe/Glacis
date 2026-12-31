/* Avec l'enseignant ou en autonomie : ce que chaque niveau fait de son créneau, moment par moment, dans l'emploi du temps et
   le cahier journal ; ce que devient chaque étape ; et où est l'enseignant, minute par minute. Ce module lit ; les réglages
   s'écrivent avec reglages-de-la-presence.js.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie le temps du socle et la séance d'une activité ;
     employé par le modèle de l'emploi du temps, la carte « En ce moment », le panneau d'une activité (preparer/), Excel et
     Word.
   Données : aucune en propre ; un créneau garde ses moments par niveau (enseignant), un ancien fichier Excel « avec ».
   Accroches : aucune.
   Pourquoi ainsi : trois réglages se complètent, le plus précis gagne : ce qu'on change en classe pour une étape, ce que
     l'étape dit elle-même, « (8 min, autonomie) », puis les moments du créneau. Rien de réglé : rien n'est affiché. */
import { heureTexte, minutesDepuisMinuit } from "../coeur/temps.js";
import { avecCetAutreContenu, sansSaFiche, seanceDeLActivite } from "./seance-preparee.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** @typedef {import("./lecture-seance.js").EtapeDeSeance} EtapeDeSeance */
/** Un moment d'un créneau, tel qu'il est écrit : avec l'enseignant ou en autonomie, jusqu'à tant de minutes après le début ;
 *  le dernier n'a pas de fin : il va jusqu'au bout, même si la durée change. @typedef {{avec: boolean, jusqua?: number}} Moment */
/** Les moments d'un créneau, par niveau. @typedef {Object<string, Moment[]>} MomentsParNiveau */
/** Un moment à sa place dans le créneau, en minutes depuis son début. @typedef {{commence: number, finit: number, avec: boolean}} MomentPlace */
/** Une étape à sa place, et avec qui elle se fait : prevu, d'après l'emploi du temps ; avec, pour de bon (rien de réglé :
 *  undefined). @typedef {EtapeDeSeance & {commence: number, finit: number, prevu?: boolean, avec?: boolean}} EtapePlacee */
/** Un passage de l'enseignant : les niveaux avec qui il est (aucun : tous en autonomie), en minutes de la journée.
 *  @typedef {{niveaux: string[], commence: number, finit: number}} Passage */

/** Les relais se règlent de cinq en cinq minutes. */
const PAS_DES_RELAIS = 5;

/** La durée d'une activité, en minutes. @param {{debut: string, fin: string}} creneau */
const dureeDe = ({ debut, fin }) => minutesDepuisMinuit(fin) - minutesDepuisMinuit(debut);

/** Les moments d'un niveau tels qu'ils sont écrits ; liste vide : rien n'est réglé. Un ancien fichier Excel ne dit qu'une
 *  chose pour tout le créneau (avec : « tous », ou le niveau qui a l'enseignant).
 *  @param {{enseignant?: MomentsParNiveau, avec?: string}} creneau @param {string} niveau @returns {Moment[]} */
function momentsEcrits({ enseignant, avec }, niveau) {
  if (enseignant?.[niveau]) return enseignant[niveau];
  return avec ? [{ avec: avec === "tous" || avec === niveau }] : [];
}

/** Les moments d'un niveau pendant un créneau, à leur place ; liste vide : rien n'est réglé.
 *  @param {{debut: string, fin: string, enseignant?: MomentsParNiveau, avec?: string}} creneau @param {string} niveau
 *  @returns {MomentPlace[]} */
function momentsDuNiveau(creneau, niveau) {
  const duree = dureeDe(creneau),
    ecrits = momentsEcrits(creneau, niveau);
  let commence = 0;
  return ecrits
    .map(({ avec, jusqua }, rang) => {
      const finit = rang === ecrits.length - 1 ? duree : Math.min(jusqua ?? duree, duree),
        moment = { commence, finit, avec };
      commence = Math.max(commence, finit);
      return moment;
    })
    .filter(moment => moment.finit > moment.commence);
}

/** Les moments tels qu'ils s'écrivent : deux moments semblables qui se suivent n'en font qu'un, le dernier n'a pas de fin.
 *  @param {MomentPlace[]} moments @returns {Moment[]} */
function momentsAEcrire(moments) {
  const reunis = moments.filter(({ avec }, rang) => avec !== moments[rang + 1]?.avec);
  return reunis.map(({ finit, avec }, rang) => (rang === reunis.length - 1 ? { avec } : { avec, jusqua: finit }));
}

/** Avec l'enseignant à cette minute du créneau ? Rien de réglé : undefined. @param {MomentPlace[]} moments
 *  @param {number} minute @returns {boolean|undefined} */
const avecLEnseignantA = (moments, minute) => (moments.find(({ finit }) => minute < finit) ?? moments.at(-1))?.avec;

/** Un créneau n'a pas le même réglage à tous ces niveaux. @param {ActiviteDuJour} creneau @param {string[]} niveaux */
const presenceDifferente = (creneau, niveaux) =>
  new Set(niveaux.map(niveau => JSON.stringify(momentsDuNiveau(creneau, niveau)))).size > 1;

/** Les étapes à leur place : l'une après l'autre ; celles qui n'ont pas de durée se partagent le temps qui reste.
 *  @param {EtapeDeSeance[]} etapes @param {number} duree celle de l'activité @returns {Array<EtapeDeSeance & {commence: number, finit: number}>} */
function placerLesEtapes(etapes, duree) {
  const ecrites = etapes.reduce((total, { minutes }) => total + minutes, 0),
    sansDuree = etapes.filter(({ minutes }) => !minutes).length,
    part = sansDuree ? Math.max(1, Math.floor((duree - ecrites) / sansDuree)) : 0;
  let commence = 0;
  return etapes.map(etape => {
    const placee = { ...etape, commence, finit: commence + (etape.minutes || part) };
    commence = placee.finit;
    return placee;
  });
}

/** Les étapes d'une activité et avec qui elles se font. L'emploi du temps donne à chacune ce qu'il prévoit en son milieu.
 *  @param {ActiviteDuJour} creneau l'activité vue par ce niveau @param {string} niveau
 *  @param {Object<string, boolean>} [changees] ce qu'on a changé aujourd'hui, par rang d'étape @returns {EtapePlacee[]} */
function etapesPlacees(creneau, niveau, changees = {}) {
  const moments = momentsDuNiveau(creneau, niveau);
  return placerLesEtapes(seanceDeLActivite(creneau).etapes, dureeDe(creneau)).map((etape, rang) => {
    const prevu = avecLEnseignantA(moments, (etape.commence + etape.finit) / 2);
    return { ...etape, prevu, avec: changees[rang] ?? etape.avec ?? prevu };
  });
}

/** Les moments d'un niveau pendant une activité, d'après ses étapes si elle en a, sinon d'après l'emploi du temps ; en
 *  minutes de la journée. @param {ActiviteDuJour} creneau @param {string} niveau @returns {MomentPlace[]} */
function momentsDansLaJournee(creneau, niveau) {
  const debut = minutesDepuisMinuit(creneau.debut),
    fin = minutesDepuisMinuit(creneau.fin),
    moments = momentsDuNiveau(creneau, niveau),
    etapes = etapesPlacees(creneau, niveau).flatMap(({ commence, finit, avec }) =>
      avec === undefined ? [] : [{ commence, finit, avec }]
    ),
    finDesEtapes = etapes.at(-1)?.finit ?? 0;
  return [...etapes, ...moments.map(moment => ({ ...moment, commence: Math.max(moment.commence, finDesEtapes) }))]
    .map(({ commence, finit, avec }) => ({ commence: debut + commence, finit: Math.min(debut + finit, fin), avec }))
    .filter(({ commence, finit }) => finit > commence);
}

/** Deux activités se passent-elles en partie en même temps ? @param {{debut: string, fin: string}} premiere
 *  @param {{debut: string, fin: string}} seconde */
const enMemeTempsQue = (premiere, seconde) => premiere.debut < seconde.fin && seconde.debut < premiere.fin;

/** Une activité de la classe avec ce qu'elle prévoit pour ce niveau, s'il a son propre travail.
 *  @template {ActiviteDuJour} T @param {T} creneau @param {string} niveau @returns {T} */
function vueAvecSaVariante(creneau, niveau) {
  const variante = creneau.variantesParNiveau?.[niveau];
  return variante ? avecCetAutreContenu(sansSaFiche(creneau), variante) : creneau;
}

/** Ce que fait un niveau, tel que son panneau et la classe le lisent : ses propres activités, sinon celles de toute la classe
 *  (avec son travail à part, s'il en a un). Un ancien fichier Excel ne dit avec qui est l'enseignant que sur l'activité du
 *  premier niveau : celle du même moment le reprend.
 *  @param {ActiviteDuJour[]} plan toutes les activités du jour @param {string} niveau @returns {ActiviteDuJour[]} */
function activitesDuNiveauDansLePlan(plan, niveau) {
  const propres = plan.filter(autre => autre.niveau === niveau && !autre.parallele);
  /** @param {ActiviteDuJour} propre */
  const avecQuiAlors = propre => propre.avec ?? plan.find(autre => autre.avec && enMemeTempsQue(autre, propre))?.avec;
  return [
    ...propres.map(propre => ({ ...propre, avec: avecQuiAlors(propre) })),
    ...plan
      .filter(autre => !autre.niveau && !autre.parallele && !propres.some(propre => enMemeTempsQue(propre, autre)))
      .map(autre => vueAvecSaVariante(autre, niveau)),
  ];
}

/** Où est l'enseignant pendant une activité, minute par minute : les passages, dans l'ordre. Un niveau dont rien n'est réglé
 *  n'y paraît pas ; aucun passage : rien n'est réglé pour personne.
 *  @param {ActiviteDuJour[]} plan toutes les activités du jour @param {string[]} niveaux ceux de la classe
 *  @param {{debut: string, fin: string}} creneau @returns {Passage[]} */
function passagesDeLEnseignant(plan, niveaux, { debut, fin }) {
  const presences = niveaux.map(niveau => ({
    niveau,
    moments: activitesDuNiveauDansLePlan(plan, niveau).flatMap(activite => momentsDansLaJournee(activite, niveau)),
  }));
  /** @type {Passage[]} */
  const passages = [];
  for (let minute = minutesDepuisMinuit(debut); minute < minutesDepuisMinuit(fin); minute++) {
    const alors = presences.flatMap(({ niveau, moments }) => {
      const moment = moments.find(({ commence, finit }) => minute >= commence && minute < finit);
      return moment ? [{ niveau, avec: moment.avec }] : [];
    });
    if (!alors.length) continue;
    const avec = alors.filter(present => present.avec).map(({ niveau }) => niveau),
      dernier = passages.at(-1);
    if (dernier?.finit === minute && dernier.niveaux.join() === avec.join()) dernier.finit = minute + 1;
    else passages.push({ niveaux: avec, commence: minute, finit: minute + 1 });
  }
  return passages;
}

/** « les CP », « les CP et les CE1 », « personne en particulier ». @param {string[]} niveaux */
function avecQui(niveaux) {
  if (!niveaux.length) return "personne en particulier";
  const noms = niveaux.map(niveau => `les ${niveau}`);
  return noms.length < 2 ? noms[0] : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}

/** « L'enseignant est avec les CP jusqu'à 9 h 20, puis les CE1. » ; vide quand rien n'est réglé. Une heure ne se coupe pas au
 *  bout d'une ligne (espaces insécables).
 *  @param {Passage[]} passages @returns {string} */
function phraseDesPassages(passages) {
  if (!passages.length) return "";
  const suite = passages.map(({ niveaux, finit }, rang) =>
    rang < passages.length - 1
      ? `${avecQui(niveaux)} jusqu'à ${heureTexte(finit).replaceAll(" ", "\u00a0")}`
      : avecQui(niveaux)
  );
  return `L'enseignant est avec ${suite.join(", puis ")}.`;
}

export {
  PAS_DES_RELAIS,
  dureeDe,
  momentsEcrits,
  momentsDuNiveau,
  momentsAEcrire,
  avecLEnseignantA,
  presenceDifferente,
  etapesPlacees,
  momentsDansLaJournee,
  enMemeTempsQue,
  vueAvecSaVariante,
  activitesDuNiveauDansLePlan,
  passagesDeLEnseignant,
  phraseDesPassages,
};

/* Régler avec qui est un niveau, dans l'emploi du temps ou un jour préparé : basculer un moment, ajouter ou déplacer un relais,
   répondre pour les autres niveaux au premier réglage, couper ou réunir deux activités ; et ce qu'un jour préparé garde pour
   lui, ou reprend de l'emploi du temps.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie la présence de l'enseignant (presence-enseignant.js) ;
     employé par le panneau d'une activité (preparer/), le modèle de l'emploi du temps et le cahier journal.
   Données : aucune en propre ; rend des moments à écrire dans « enseignant » (presence-enseignant.js).
   Accroches : aucune.
   Pourquoi ainsi : un jour n'écrit que ce qui diffère de l'emploi du temps, niveau par niveau ; le reste le suit donc,
     même quand l'emploi du temps change après coup. */
import { minutesDepuisMinuit } from "../coeur/temps.js";
import { dureeDe, momentsAEcrire, momentsDuNiveau, momentsEcrits, PAS_DES_RELAIS } from "./presence-enseignant.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** @typedef {import("./presence-enseignant.js").Moment} Moment */
/** @typedef {import("./presence-enseignant.js").MomentPlace} MomentPlace */
/** @typedef {import("./presence-enseignant.js").MomentsParNiveau} MomentsParNiveau */

/* ---------- un jour préparé et l'emploi du temps ---------- */

/** L'activité de l'emploi du temps que reprend celle d'un jour : la même, ou, pour un niveau dont le jour écrit l'activité à
 *  part (cahier journal Word), celle de toute la classe aux mêmes heures. @param {ActiviteDuJour} creneau
 *  @param {?ActiviteDuJour[]} type l'emploi du temps de ce jour */
function activitePrevue({ id, niveau, debut, fin }, type) {
  const meme = id && type?.find(autre => autre.id === id);
  if (meme || !niveau) return meme || undefined;
  return type?.find(autre => !autre.niveau && !autre.parallele && autre.debut === debut && autre.fin === fin);
}

/** Un jour préparé, complété par ce que l'emploi du temps prévoit pour les niveaux dont ce jour ne dit rien : il le suit
 *  donc, même s'il change après coup. @param {ActiviteDuJour[]} plan celui du jour @param {?ActiviteDuJour[]} type
 *  l'emploi du temps de ce jour @returns {ActiviteDuJour[]} */
function avecLaPresencePrevue(plan, type) {
  return plan.map(creneau => {
    const prevue = activitePrevue(creneau, type);
    if (!prevue || (!prevue.enseignant && prevue.avec === creneau.avec)) return creneau;
    return { ...creneau, enseignant: { ...prevue.enseignant, ...creneau.enseignant }, avec: prevue.avec };
  });
}

/** Le plan d'un jour tel qu'il s'enregistre : les niveaux réglés comme dans l'emploi du temps ne s'écrivent pas.
 *  @param {ActiviteDuJour[]} plan @param {?ActiviteDuJour[]} type l'emploi du temps de ce jour @returns {ActiviteDuJour[]} */
function sansLaPresencePrevue(plan, type) {
  return plan.map(creneau => {
    const { enseignant, avec, ...reste } = creneau;
    if (!enseignant && !avec) return creneau;
    const prevue = activitePrevue(creneau, type),
      propres = Object.entries(enseignant || {}).filter(
        ([niveau, moments]) => JSON.stringify(moments) !== JSON.stringify(prevue ? momentsEcrits(prevue, niveau) : [])
      );
    return {
      ...reste,
      ...(propres.length ? { enseignant: Object.fromEntries(propres) } : {}),
      ...(avec && !prevue ? { avec } : {}),
    };
  });
}

/* ---------- régler les moments d'un niveau ---------- */

/** Passe un moment de « enseignant » à « autonomie », ou l'inverse. @param {MomentPlace[]} moments @param {number} rang
 *  @returns {Moment[]} */
const basculerLeMoment = (moments, rang) =>
  momentsAEcrire(moments.map((moment, autre) => (autre === rang ? { ...moment, avec: !moment.avec } : moment)));

/** Ajoute un relais au milieu du moment le plus long, s'il dure assez. @param {MomentPlace[]} moments @returns {Moment[]} */
function ajouterUnRelais(moments) {
  const longs = [...moments].sort(
      (premier, second) => second.finit - second.commence - (premier.finit - premier.commence)
    ),
    aCouper = longs[0],
    milieu = Math.round((aCouper.commence + aCouper.finit) / 2 / PAS_DES_RELAIS) * PAS_DES_RELAIS;
  if (milieu <= aCouper.commence || milieu >= aCouper.finit) return momentsAEcrire(moments);
  return momentsAEcrire(
    moments.flatMap(moment =>
      moment === aCouper
        ? [
            { ...moment, finit: milieu },
            { commence: milieu, finit: moment.finit, avec: !moment.avec },
          ]
        : [moment]
    )
  );
}

/** Déplace un relais, la fin d'un moment, sans dépasser ses voisins. @param {MomentPlace[]} moments @param {number} rang le
 *  moment qui finit à ce relais @param {number} minute @returns {Moment[]} */
function deplacerLeRelais(moments, rang, minute) {
  const auPlusTot = moments[rang].commence + PAS_DES_RELAIS,
    auPlusTard = moments[rang + 1].finit - PAS_DES_RELAIS,
    place = Math.max(auPlusTot, Math.min(auPlusTard, Math.round(minute / PAS_DES_RELAIS) * PAS_DES_RELAIS));
  return momentsAEcrire(
    moments.map((moment, autre) => {
      if (autre === rang) return { ...moment, finit: place };
      return autre === rang + 1 ? { ...moment, commence: place } : moment;
    })
  );
}

/** Au premier réglage d'un créneau, ce que fait une autre activité du même moment : l'inverse pour un autre niveau (l'enseignant
 *  laisse les uns pour rejoindre les autres), la même chose pour ce niveau. Avant et après, rien ne change.
 *  @param {{debut: string, fin: string}} creneau cette autre activité @param {MomentPlace[]} reglage celui qu'on vient de
 *  poser, en minutes de la journée @param {boolean} memeNiveau @returns {Moment[]} */
function momentsEnFace(creneau, reglage, memeNiveau) {
  const debut = minutesDepuisMinuit(creneau.debut),
    duree = dureeDe(creneau),
    moments = reglage.map(({ commence, finit, avec }, rang) => ({
      commence: rang ? Math.max(0, commence - debut) : 0,
      finit: rang === reglage.length - 1 ? duree : Math.min(duree, finit - debut),
      avec: memeNiveau ? avec : !avec,
    }));
  return momentsAEcrire(moments.filter(({ commence, finit }) => finit > commence));
}

/** Les moments de chaque niveau dans une partie du créneau : l'activité est coupée en deux. @param {ActiviteDuJour} creneau
 *  @param {number} debut @param {number} fin en minutes depuis le début du créneau @returns {MomentsParNiveau|undefined} */
function momentsDUnePartie(creneau, debut, fin) {
  if (!creneau.enseignant) return undefined;
  return Object.fromEntries(
    Object.keys(creneau.enseignant).map(niveau => {
      const partie = momentsDuNiveau(creneau, niveau)
        .map(({ commence, finit, avec }) => ({
          commence: Math.max(commence, debut) - debut,
          finit: Math.min(finit, fin) - debut,
          avec,
        }))
        .filter(({ commence, finit }) => finit > commence);
      return [niveau, momentsAEcrire(partie)];
    })
  );
}

/** Les moments de deux activités qui se suivent et n'en font plus qu'une ; un niveau réglé dans une seule garde ce réglage.
 *  @param {ActiviteDuJour} premiere @param {ActiviteDuJour} seconde @returns {MomentsParNiveau|undefined} */
function momentsReunis(premiere, seconde) {
  const niveaux = Object.keys({ ...premiere.enseignant, ...seconde.enseignant }),
    decalage = dureeDe(premiere);
  if (!niveaux.length) return undefined;
  return Object.fromEntries(
    niveaux.map(niveau => {
      const avant = momentsDuNiveau(premiere, niveau),
        apres = momentsDuNiveau(seconde, niveau).map(({ commence, finit, avec }) => ({
          commence: commence + decalage,
          finit: finit + decalage,
          avec,
        }));
      return [niveau, momentsAEcrire([...avant, ...apres])];
    })
  );
}

export {
  avecLaPresencePrevue,
  sansLaPresencePrevue,
  basculerLeMoment,
  ajouterUnRelais,
  deplacerLeRelais,
  momentsEnFace,
  momentsDUnePartie,
  momentsReunis,
};

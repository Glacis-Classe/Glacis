/* Le pointeur du déroulé : l'activité en cours, telle qu'elle est écrite dans le fichier du jour ({i, id, titre, depuis}),
   et la place qu'elle désigne dans un plan. Un pointeur suit son activité par son identifiant quand le plan change.
   Couche : fonctions (journee/), sans écran. Emploie seulement le temps du socle ; employé par le déroulé (deroule.js), qui
     garde le pointeur de la classe, et par l'avance de chaque niveau (avance-par-niveau.js).
   Données : aucune en propre ; les pointeurs sont dans la section « deroule » du fichier du jour.
   Accroches : aucune.
   Pourquoi ainsi : la classe et chaque niveau d'un cours double suivent la même règle ; elle s'écrit une fois, à part du
     déroulé, et se vérifie sans navigateur. */
import { maintenant, minutesDepuisMinuit } from "../coeur/temps.js";

/** Le pointeur du déroulé (l'activité en cours) : son rang, son identifiant, son titre, depuis quand (ISO) ; ou la fin
 *  de la journée (fin) ; avant : le pointeur d'avant, pour revenir en arrière (niveau : celui qui vient d'avancer, quand
 *  tous les niveaux se sont retrouvés) ; seul : ce niveau a commencé une activité commune sans attendre les autres.
 *  @typedef {{i?: number, id?: string, titre?: string, depuis?: string, ancre?: boolean, fin?: boolean, seul?: boolean,
 *    niveau?: string, avant?: PointeurDuDeroule | null}} PointeurDuDeroule */
/** Ce qu'un pointeur lit d'une activité. @typedef {{id?: string, titre: string, type?: string, debut: string, fin: string}} Etape */
/** Une place dans un plan : le rang de l'activité (celui de la fin du plan : journée finie), et l'heure où elle a commencé.
 *  @typedef {{i: number, debut: ?Date}} PlaceDansLePlan */

/** Le jour date, à l'heure « HH:MM ». @param {Date} date @param {string} heure @returns {Date} */
const aLHeure = (date, heure) => {
  const [heures, minutes] = String(heure).split(":").map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), heures, minutes);
};

/** le rang de l'activité du pointeur : par son identifiant, puis par son rang s'il a gardé son titre, puis par son titre
 *  @param {PointeurDuDeroule} pointeur @param {Etape[]} plan @returns {number} */
function rangDuPointeur(pointeur, plan) {
  let i = pointeur.id ? plan.findIndex(creneau => creneau.id === pointeur.id) : -1;
  const memeRang = plan[pointeur.i ?? -1];
  if (i < 0 && memeRang && (!pointeur.titre || memeRang.titre === pointeur.titre))
    i = /** @type {number} */ (pointeur.i);
  if (i < 0 && pointeur.titre) i = plan.findIndex(creneau => creneau.titre === pointeur.titre);
  return i;
}

/** les pauses passées s'effacent seules : l'activité qui suit commence à la fin de la pause
 *  @param {Etape[]} plan @param {number} i @param {Date} debut @param {number} minutes @param {Date} date
 *  @returns {{i: number, debut: Date}} */
function sauterLesPausesPassees(plan, i, debut, minutes, date) {
  while (i < plan.length && plan[i].type === "pause" && minutes >= minutesDepuisMinuit(plan[i].fin)) {
    const finDeLaPause = aLHeure(date, plan[i].fin);
    if (finDeLaPause > debut) debut = finDeLaPause;
    i++;
  }
  return { i, debut };
}

/** Où est le pointeur dans un plan ; null s'il ne s'y retrouve plus (activité retirée du plan : l'horaire reprend la main).
 *  @param {?PointeurDuDeroule|undefined} pointeur @param {?Etape[]|undefined} plan @param {Date} [date]
 *  @returns {?PlaceDansLePlan} */
function placeDuPointeur(pointeur, plan, date = maintenant()) {
  if (!pointeur || !plan?.length) return null;
  if (pointeur.fin) return { i: plan.length, debut: null };
  const rang = rangDuPointeur(pointeur, plan);
  if (rang < 0) return null;
  const minutes = date.getHours() * 60 + date.getMinutes(),
    depuis = pointeur.depuis ? new Date(pointeur.depuis) : aLHeure(date, plan[rang].debut),
    { i, debut } = sauterLesPausesPassees(plan, rang, depuis, minutes, date);
  if (plan[i]?.type !== "pause") return { i, debut };
  return { i, debut: minutes >= minutesDepuisMinuit(plan[i].debut) ? aLHeure(date, plan[i].debut) : null };
}

/** l'ancien pointeur, gardé pour revenir en arrière (null s'il n'y en avait pas)
 *  @param {?PointeurDuDeroule|undefined} pointeur @returns {?PointeurDuDeroule} */
function pointeurDAvant(pointeur) {
  if (!pointeur) return null;
  if (pointeur.fin) return { fin: true, depuis: pointeur.depuis };
  return {
    i: pointeur.i,
    ...(pointeur.id ? { id: pointeur.id } : {}),
    titre: pointeur.titre,
    depuis: pointeur.depuis,
  };
}

/** Le pointeur posé sur l'activité de rang i, ou sur la fin de la journée ; l'ancien est gardé (avant).
 *  @param {Etape[]} plan @param {number} i @param {Date} depuis @param {?PointeurDuDeroule} [ancien]
 *  @returns {PointeurDuDeroule} */
function pointeurSur(plan, i, depuis, ancien) {
  const avant = pointeurDAvant(ancien),
    creneau = plan[i],
    identite = creneau?.id ? { id: creneau.id } : {},
    /** @type {PointeurDuDeroule} */
    pointeur = creneau
      ? { i, ...identite, titre: creneau.titre, depuis: depuis.toISOString() }
      : { fin: true, depuis: depuis.toISOString() };
  return avant ? { ...pointeur, avant } : pointeur;
}

export { aLHeure, placeDuPointeur, pointeurSur };

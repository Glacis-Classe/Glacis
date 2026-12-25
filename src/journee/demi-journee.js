/* Une journée en rangées et en demi-journées, pour le widget Journée : ce qui se passe au même moment sur la même rangée, une
   colonne par niveau quand ils ne font pas la même chose ; le matin et l'après-midi ; laquelle des deux montrer.
   Couche : fonctions (journee/), sans écran. Emploie le plan du jour (edt-modele.js), les créneaux de chaque niveau
     (avance-par-niveau.js) et le temps du socle ; employé par journee-affichee.js, qui dessine.
   Données : aucune en propre ; lit le plan du jour qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : la liste et le bandeau montrent les mêmes rangées, l'une debout, l'autre couchée. Une activité d'un
     niveau qui dure plus que celle de la classe réunit les rangées qu'elle touche : on la voit en face de ce qui se passe
     pendant ce temps, comme dans « Le jour » (rangees-de-creneaux.js). */
import { minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { creneauxDuNiveau } from "./avance-par-niveau.js";
import { creneaux } from "./edt-modele.js";

/** @typedef {import("./avance-par-niveau.js").CreneauDeNiveau} CreneauDeNiveau */
/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** Une rangée : les rangs des créneaux de la classe qu'elle réunit, ses heures, si ce n'est qu'une pause, si toute la classe
 *  y fait la même chose (une seule colonne), et ses colonnes : ce que chaque niveau y enchaîne.
 *  @typedef {{rangs: number[], debut: string, fin: string, pause: boolean, commune: boolean, colonnes: CreneauDeNiveau[][]}} Rangee */
/** Les deux moitiés d'une journée. @typedef {{matin: Rangee[], apresMidi: Rangee[]}} DemiJournees */
/** @typedef {keyof DemiJournees} NomDeLaDemiJournee */

/** Midi, et le milieu de la pause de midi, en minutes. */
const MIDI = 12 * 60,
  MIDI_ET_DEMI = MIDI + 30;

/** Les rangs du plan réunis en rangées : une activité propre à un niveau, commencée pendant un créneau et finie pendant un
 *  autre, réunit tous ceux qu'elle traverse. @param {ActiviteDuJour[]} plan @param {CreneauDeNiveau[]} propres celles qui ne
 *  sont pas les créneaux de la classe @returns {number[][]} */
function rangsParRangee(plan, propres) {
  /** @type {number[][]} */
  const rangees = [];
  plan.forEach((creneau, rang) => {
    const debuts = propres
        .filter(propre => propre.rang === rang)
        .map(propre => plan.findIndex(({ fin }) => minutesDepuisMinuit(fin) > minutesDepuisMinuit(propre.debut)))
        .filter(debut => debut >= 0),
      premier = Math.min(rang, ...debuts),
      rangs = [rang];
    while (rangees.length && /** @type {number} */ (rangees.at(-1)?.at(-1)) >= premier)
      rangs.unshift(.../** @type {number[]} */ (rangees.pop()));
    rangees.push(rangs);
  });
  return rangees;
}

/** Une rangée et ses colonnes, une par niveau de la classe. @param {ActiviteDuJour[]} plan @param {CreneauDeNiveau[][]} pistes
 *  les créneaux de chaque niveau @param {number[]} rangs @returns {Rangee} */
function rangee(plan, pistes, rangs) {
  const colonnes = pistes.map(piste => piste.filter(({ rang }) => rangs.includes(rang))),
    tous = colonnes.flat(),
    commune = rangs.length === 1 && tous.every(({ commun }) => commun),
    fins = [plan[rangs[rangs.length - 1]], ...tous].map(({ fin }) => fin);
  return {
    rangs,
    debut: plan[rangs[0]].debut,
    fin: fins.reduce((derniere, fin) => (minutesDepuisMinuit(fin) > minutesDepuisMinuit(derniere) ? fin : derniere)),
    pause: tous.every(({ type }) => type === "pause"),
    commune,
    colonnes: commune ? [colonnes[0]] : colonnes,
  };
}

/** Les rangées d'un jour, dans l'ordre des heures. @param {Date} date @returns {Rangee[]} */
function rangeesDuJour(date) {
  const plan = creneaux(date) || [],
    pistes = niveauxClasse().map(niveau => creneauxDuNiveau(date, niveau)),
    propres = pistes.flat().filter(({ partage }) => !partage);
  return rangsParRangee(plan, propres).map(rangs => rangee(plan, pistes, rangs));
}

/** La pause de midi : celle qui dure encore à midi et demi. @param {Rangee} rangee */
const estLaPauseDeMidi = ({ pause, debut, fin }) =>
  pause && minutesDepuisMinuit(debut) <= MIDI_ET_DEMI && minutesDepuisMinuit(fin) >= MIDI_ET_DEMI;

/** Le matin et l'après-midi. La pause de midi ferme le matin ; sans elle, on coupe à midi. @param {Rangee[]} rangees
 *  @returns {DemiJournees} */
function demiJournees(rangees) {
  const pause = rangees.findIndex(estLaPauseDeMidi),
    coupe = pause >= 0 ? pause + 1 : rangees.filter(({ debut }) => minutesDepuisMinuit(debut) < MIDI).length;
  return { matin: rangees.slice(0, coupe), apresMidi: rangees.slice(coupe) };
}

/** La demi-journée à montrer d'office : celle de l'activité en cours ; pendant la pause de midi ou la journée finie, celle de
 *  l'heure ; un autre jour, le matin. @param {DemiJournees} demis
 *  @param {{rangEnCours?: number, minutes?: number}} [moment] minutes : l'heure, si l'on regarde aujourd'hui
 *  @returns {NomDeLaDemiJournee} */
function demiJourneeDuMoment({ matin, apresMidi }, { rangEnCours = -1, minutes = 0 } = {}) {
  if (!matin.length || !apresMidi.length) return matin.length ? "matin" : "apresMidi";
  const enCours = [...matin, ...apresMidi].find(({ rangs }) => rangs.includes(rangEnCours));
  if (enCours && !estLaPauseDeMidi(enCours)) return matin.includes(enCours) ? "matin" : "apresMidi";
  return minutes < MIDI_ET_DEMI ? "matin" : "apresMidi";
}

export { rangeesDuJour, demiJournees, demiJourneeDuMoment };

/* Les activités d'un jour en rangées : celles qui ont lieu au même moment sont sur la même, et, en cours double, une colonne
   par niveau dans la rangée ; un trou de cinq minutes ou plus devient un « créneau libre ».
   Couche : fonctions (journee/), sans écran. Emploie le temps du socle et les niveaux de la classe ; employé par la liste
     « Le jour » et l'éditeur d'une journée (glisser-creneaux.js : Creneaux.rangees, Creneaux.html).
   Données : aucune ; travaille sur la liste qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : deux activités d'un même niveau qui se suivent pendant une longue activité de l'autre niveau prenaient
     chacune une colonne : on lisait trois niveaux au lieu de deux. */
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";

/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */
/** Une rangée de la liste (activités qui ont lieu au même moment) : les rangs de ses activités (k), son début et sa fin
 *  en minutes (debutEnMinutes, finEnMinutes) puis en « HH:MM » ; libre : un créneau libre de 5 minutes ou plus ; pause : une récréation.
 *  @typedef {{k: number[], debutEnMinutes: number, finEnMinutes: number, libre?: boolean, pause?: boolean, debut: string, fin: string}} RangeeDeCreneaux */

/** Les minutes depuis minuit ; 24 h si l'heure manque : l'activité se range à la fin. @param {string} heure « HH:MM »
 *  @returns {number} */
function minutesDUneHeure(heure) {
  const minutes = minutesDepuisMinuit(heure);
  return Number.isFinite(minutes) ? minutes : 24 * 60;
}

/** Les activités en rangées, dans l'ordre des heures ; un trou de 5 minutes ou plus devient un « créneau libre »
 *  @param {CreneauDuPlan[]} liste @returns {RangeeDeCreneaux[]} */
function rangeesDeCreneaux(liste) {
  const ordre = liste
      .map((creneau, i) => i)
      .sort(
        (premier, second) =>
          minutesDUneHeure(liste[premier].debut) - minutesDUneHeure(liste[second].debut) ||
          (liste[premier].parallele ? 1 : 0) - (liste[second].parallele ? 1 : 0) ||
          premier - second
      ),
    /** @type {Array<Omit<RangeeDeCreneaux, "debut" | "fin">>} */
    rangees = [];
  for (const i of ordre) {
    const creneau = liste[i],
      rangee = rangees.at(-1),
      debut = minutesDUneHeure(creneau.debut),
      fin = Math.max(debut, minutesDUneHeure(creneau.fin));
    if (rangee && !rangee.pause && creneau.type !== "pause" && debut < rangee.finEnMinutes) {
      rangee.k.push(i);
      rangee.finEnMinutes = Math.max(rangee.finEnMinutes, fin);
      continue;
    }
    if (rangee && debut - rangee.finEnMinutes >= 5 && debut < 24 * 60)
      rangees.push({ libre: true, k: [], debutEnMinutes: rangee.finEnMinutes, finEnMinutes: debut });
    rangees.push({ k: [i], debutEnMinutes: debut, finEnMinutes: fin, pause: creneau.type === "pause" });
  }
  return rangees.map(rangee => ({
    ...rangee,
    debut: heureVers(rangee.debutEnMinutes),
    fin: heureVers(rangee.finEnMinutes),
  }));
}

/** Les activités d'une rangée, en colonnes : une par niveau, dans l'ordre de la classe, où celles qui se suivent sont l'une sous
 *  l'autre ; les autres (toute la classe, en parallèle, un chevauchement à corriger) ont chacune la leur.
 *  @param {number[]} rangs @param {CreneauDuPlan[]} liste @returns {number[][]} */
function colonnesDeLaRangee(rangs, liste) {
  /** @type {number[][]} */
  const colonnes = [],
    niveauDe = (/** @type {number} */ rang) => (liste[rang].parallele ? "" : liste[rang].niveau || "");
  for (const rang of rangs) {
    const niveau = niveauDe(rang),
      colonne =
        niveau &&
        colonnes.find(
          autres => niveauDe(autres[0]) === niveau && liste[autres[autres.length - 1]].fin <= liste[rang].debut
        );
    if (colonne) colonne.push(rang);
    else colonnes.push([rang]);
  }
  const ordre = niveauxClasse();
  if (colonnes.every(([rang]) => niveauDe(rang)))
    colonnes.sort(([premier], [second]) => ordre.indexOf(niveauDe(premier)) - ordre.indexOf(niveauDe(second)));
  return colonnes;
}

export { minutesDUneHeure, rangeesDeCreneaux, colonnesDeLaRangee };

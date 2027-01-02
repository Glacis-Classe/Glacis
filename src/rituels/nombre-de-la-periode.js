/* Nombre proposé pour la période : le tirage commun aux deux vues d'« Explorer un nombre » (cartes et fleur).
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit ; les tirages faits depuis l'ouverture de la page sont comptés en mémoire.
   Accroches : aucune.
   Pourquoi ainsi : au cours moyen, grands entiers et décimaux se travaillent ensemble (BO n° 16 du 17 avril 2025). Le genre
     du nombre alterne donc, d'un jour d'école au suivant et d'un tirage au suivant : un tirage au sort pourrait donner
     des décimaux toute une semaine. */
import { Calendrier } from "../calendrier/calendrier.js";
import { maintenant } from "../coeur/temps.js";
import { alea } from "./rituels.js";

/** @typedef {import("./calculs-cp-bo.js").ContexteDeCalcul} ContexteDeCalcul */

/** Au cours moyen, le plus petit entier proposé : en dessous, « Arrondis-le au millier » ou « Lis-le par classes » ne
 *  travaillent rien. */
const PLUS_PETIT_GRAND_NOMBRE = 1000;
/** Les nombres déjà tirés depuis l'ouverture de la page, par niveau. @type {Map<string, number>} */
const tirages = new Map();

/** Dit si le prochain nombre du niveau est décimal : un jour d'école sur deux, puis un tirage sur deux.
 *  @param {string} niveau @returns {boolean} */
function auTourDunDecimal(niveau) {
  const rang = tirages.get(niveau) ?? 0;
  tirages.set(niveau, rang + 1);
  return ((Calendrier.rang(maintenant()) || maintenant().getDate()) + rang) % 2 === 0;
}
/** Un décimal dont le dernier chiffre n'est pas zéro (« 5,0 » serait un entier), sous la limite choisie.
 *  @param {number} decimales le nombre de chiffres après la virgule @param {?number} limite */
function decimalAuHasard(decimales, limite) {
  const plusGrand = limite ? Math.min(999, limite * 10 ** decimales) : 999,
    tirage = alea(11, plusGrand);
  return { n: (tirage % 10 ? tirage : tirage - 1) / 10 ** decimales, decimales };
}
/** Le nombre proposé pour la période : sous la limite choisie par l'enseignant, sinon sous le plus grand nombre conseillé.
 *  Au cours moyen, entiers et décimaux alternent dès la période 2.
 *  @param {ContexteDeCalcul} contexte @param {?number} limite @returns {{n: number, decimales: number}} */
function nombreDeLaPeriode(contexte, limite) {
  const coursMoyen = ["CM1", "CM2"].includes(contexte.niveau),
    plusGrand = limite || contexte.max;
  if (coursMoyen && contexte.periode >= 2 && auTourDunDecimal(contexte.niveau))
    return decimalAuHasard(contexte.periode >= 4 ? 2 : 1, limite);
  const plusPetit = coursMoyen && plusGrand > PLUS_PETIT_GRAND_NOMBRE ? PLUS_PETIT_GRAND_NOMBRE : 1;
  return { n: alea(plusPetit, plusGrand), decimales: 0 };
}

export { nombreDeLaPeriode };

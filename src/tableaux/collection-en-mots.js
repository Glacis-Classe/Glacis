/* Numération : une collection d'éléments en toutes lettres (« 6 dizaines et 12 unités »), d'après ce qu'on en a compté.
   Couche : fonctions (tableaux/).
   Données : aucune ; reçoit des comptes, rend un texte.
   Accroches : aucune.
   Pourquoi ainsi : une fonction sans écran, pour être vérifiée par les tests rapides
     (tests/logique/nombres-concurrents.test.js). */
import { RANGS } from "./tableaux.js";

/** Combien il y a d'un rang (u, d, c, m) dans une collection. @typedef {{rang: string, combien: number}} CompteDuRang */

/** « 1 dizaine », « 7 unités », « 0 unité ». @param {CompteDuRang} compte */
function compteEnMots({ rang, combien }) {
  return `${combien} ${combien > 1 ? RANGS[rang].nom : RANGS[rang].singulier}`;
}

/** Une collection en mots : « 6 dizaines et 12 unités » ; les rangs vides ne se disent pas (rien pour zéro).
 *  @param {CompteDuRang[]} comptes @returns {string} */
function collectionEnMots(comptes) {
  const parts = comptes.filter(compte => compte.combien).map(compteEnMots);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} et ${parts.at(-1)}` : parts.join("");
}

export { collectionEnMots };

/* Numération, plusieurs nombres : ce qu'on dit de deux ou trois nombres, sans rien dessiner : le signe qui les compare, leur
   ordre, le rang qui les départage (« 4 dizaines, c'est plus que 2 dizaines »), les chiffres d'un nombre rang par rang et
   leur écriture en mots (« 6 dizaines et 12 unités »).
   Couche : fonctions (tableaux/).
   Données : aucune ; reçoit des nombres, rend des textes et des listes.
   Accroches : aucune.
   Pourquoi ainsi : on compare d'abord les rangs les plus hauts, comme en classe ; la phrase dit donc le rang qui décide.
     Des fonctions sans écran, pour être vérifiées par les tests rapides (tests/logique/tableaux.test.js). */
import { RANGS } from "./tableaux.js";

/** Combien il y a d'un rang (u, d, c, m) dans un nombre ou une collection. @typedef {{rang: string, combien: number}} CompteDuRang */

/** Le signe entre deux nombres.
 *  @param {number} premier @param {number} second @returns {"<" | ">" | "="} */
function signeQuiCompare(premier, second) {
  if (premier === second) return "=";
  return premier < second ? "<" : ">";
}

/** Un nombre rang par rang, du plus haut au plus bas ; le rang le plus haut prend tout ce qui reste : 132 au CP fait
 *  13 dizaines et 2 unités.
 *  @param {number} n @param {string[]} rangs les rangs du niveau, des unités au plus haut @returns {CompteDuRang[]} */
function comptesParRang(n, rangs) {
  return rangs
    .map((rang, place) => {
      const combien = Math.floor(n / RANGS[rang].valeur);
      return { rang, combien: place === rangs.length - 1 ? combien : combien % 10 };
    })
    .reverse();
}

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

/** Le rang qui départage des nombres : le plus haut où ils n'ont pas tous le même compte ; null s'ils sont égaux.
 *  @param {number[]} nombres @param {string[]} rangs @returns {string | null} */
function rangQuiDepartage(nombres, rangs) {
  const comptes = nombres.map(nombre => comptesParRang(nombre, rangs));
  const place = comptes[0].findIndex((compte, i) => comptes.some(autre => autre[i].combien !== compte.combien));
  return place < 0 ? null : comptes[0][place].rang;
}

/** « de dizaines », « d'unités ». @param {string} rang */
const deCeRang = rang => (/^[aeiou]/.test(RANGS[rang].nom) ? "d'" : "de ") + RANGS[rang].nom;

/** Pourquoi deux nombres sont dans cet ordre : « 4 dizaines, c'est plus que 2 dizaines. », ou « Autant de dizaines : on
 *  regarde les unités. 7 unités, c'est plus que 5 unités. »
 *  @param {number} premier @param {number} second @param {string[]} rangs @returns {string} */
function pourquoiCetOrdre(premier, second, rangs) {
  const rang = rangQuiDepartage([premier, second], rangs);
  if (!rang) return "Autant à chaque rang : les deux nombres sont égaux.";
  const [duPremier, duSecond] = [premier, second].map(nombre => comptesParRang(nombre, rangs)),
    place = duPremier.findIndex(compte => compte.rang === rang),
    pareils = duPremier.slice(0, place).filter(compte => compte.combien);
  const avant = pareils.length
    ? `Autant ${pareils.map(compte => deCeRang(compte.rang)).join(" et ")} : on regarde les ${RANGS[rang].nom}. `
    : "";
  const comparaison = duPremier[place].combien > duSecond[place].combien ? "plus" : "moins";
  return `${avant}${compteEnMots(duPremier[place])}, c'est ${comparaison} que ${compteEnMots(duSecond[place])}.`;
}

/** Les places des nombres, du plus petit au plus grand (à égalité, dans l'ordre où ils sont posés).
 *  @param {number[]} nombres @returns {number[]} */
function placesDuPlusPetitAuPlusGrand(nombres) {
  return nombres.map((_, place) => place).sort((place, autre) => nombres[place] - nombres[autre]);
}

export {
  signeQuiCompare,
  comptesParRang,
  collectionEnMots,
  rangQuiDepartage,
  pourquoiCetOrdre,
  placesDuPlusPetitAuPlusGrand,
};

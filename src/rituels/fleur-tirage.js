/* RITUEL : LA FLEUR DES NOMBRES, le nombre au cœur de la fleur.
   Les plages de nombres de chaque niveau et palier, le nombre tapé par l'enseignant, et le tirage au hasard dans la
   plage du palier (entier, ou décimal à deux ou trois décimales).
   Couche : fonctions (rituels/), feuille : n'emploie que le hasard commun des rituels.
   Données : aucune (les réglages sont lus par fleur-des-nombres.js, qui appelle ces fonctions).
   Accroches : aucune.
   Pourquoi ainsi : coupé de fleur-des-nombres.js pour que chaque fichier se lise en entier ; la fleur garde seule les pétales
     et l'affichage. */
import { alea } from "./rituels.js";

/** Les plages de nombres de la fleur : par niveau, une pour chaque palier (étayé, attendu, expert) ; « d2 », « d3 » et « d3g » : décimaux à deux ou trois décimales.
 * @type {Record<string, Array<number[] | string>>} */
const FLR_PLAGES = {
  GS: [
    [1, 5],
    [1, 10],
    [6, 20],
  ],
  CP: [
    [11, 30],
    [11, 99],
    [50, 100],
  ],
  CE1: [
    [20, 99],
    [100, 999],
    [100, 999],
  ],
  CE2: [
    [100, 999],
    [1000, 9999],
    [10000, 99999],
  ],
  CM1: [[1000, 99999], "d2", "d3"],
  CM2: ["d2", "d3", "d3g"],
};

/** Le plus grand nombre de décimales d'un nombre de la fleur : les millièmes. */
const DECIMALES_MAXIMUM = 3;
/** Le nombre tapé par l'enseignant (« 8,35 » devient 8,35), arrondi au millième, et son nombre de décimales (« 2,50 » en
 *  garde deux) ; null s'il n'est pas valable. Arrondi ici : tous les pétales parlent alors du même nombre.
 *  @param {string|number|null|undefined} saisie @returns {?{n: number, decimales: number}} */
function nombreChoisi(saisie) {
  const texte = String(saisie).replace(/\s/g, "").replace(",", "."),
    valeur = parseFloat(texte);
  if (!isFinite(valeur) || valeur < 0) return null;
  const arrondi = +valeur.toFixed(DECIMALES_MAXIMUM),
    ecrites = (texte.split(".")[1] || "").length;
  return {
    n: arrondi,
    decimales: ecrites <= DECIMALES_MAXIMUM ? ecrites : (String(arrondi).split(".")[1] || "").length,
  };
}

/** Un nombre au hasard dans la plage du niveau et du palier : entier, ou décimal à deux ou trois décimales.
 *  @param {string} niveau @param {string} palier @returns {{n: number, decimales: number}} */
function nombreSelonLePalier(niveau, palier) {
  const plageNombres = (FLR_PLAGES[niveau] || FLR_PLAGES.CP)[{ etaye: 0, expert: 2 }[palier] ?? 1];
  if (Array.isArray(plageNombres)) return { n: alea(plageNombres[0], plageNombres[1]), decimales: 0 };
  const nombreDecimales = plageNombres === "d2" ? 2 : 3,
    e = plageNombres === "d3g" ? alea(10, 999) : alea(1, 99);
  let decimales = alea(1, 10 ** nombreDecimales - 1);
  if (decimales % 10 === 0) decimales++;
  return { n: +(e + decimales / 10 ** nombreDecimales).toFixed(nombreDecimales), decimales: nombreDecimales };
}

export { nombreChoisi, nombreSelonLePalier };

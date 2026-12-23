/* Fleur des nombres, dessins : les représentations d'un nombre qui servent au rituel « Explorer un nombre » et au tableau
   de numération (droite graduée, matériel, monnaie), le nombre écrit avec ses espaces, et les dessins du
   Flash Maths : dé, doigts, collection, bâtons (flrDe, flrDoigts, flrCollection, flrBatons).
   Couche : fonctions (outils/). Emploie numeration-dessin.js (les plaques, barres et cubes), monnaie.js et
     coeur/monnaie-images.js (les pièces et les billets) ; employé par outils/numeration-aides.js, rituels/fleur-des-nombres.js
     et rituels/rituels.js (REPS).
   Données : ne lit ni n'écrit rien : un nombre en entrée, du HTML ou du SVG en sortie.
   Accroches : aucune.
   Pourquoi ainsi : rangés dans outils/ avec les dessins du Flash Maths, et non dans la fleur des nombres ni dans
     rituels/ : le tableau de numération (outils/) n'a pas besoin des rituels pour dessiner, et outils/ n'emploie pas
     rituels/. */
import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { PIECES } from "./monnaie.js";
import { dessinBlocs } from "./numeration-dessin.js";

/** Les couleurs propres au dé et aux mains dessinés. */
const COULEURS_FLEUR = Object.freeze({ faceDuDe: "#fff", peau: "#f3c9a6", contourDeLaPeau: "#9a6a48" });

/* un nombre avec ses espaces entre les tranches de trois chiffres et sa virgule (nbDecimales : chiffres après la virgule) */
/** Un nombre écrit avec ses espaces de milliers et nbDecimales décimales (virgule).
 * @param {number} n
 * @param {number} [nombreDecimales] nombre de décimales
 * @returns {string} */
const flrFmt = (n, nombreDecimales) => {
  const texte = n.toFixed(nombreDecimales),
    [e, chiffres] = texte.split(".");
  return e.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (chiffres ? "," + chiffres : "");
};
/** Le début de la droite : l'unité (ou le dixième…) en dessous ; pour un entier, la dizaine en dessous, ou 5 avant une
 * dizaine ronde (sans descendre sous 0). @param {number} n @param {number} [nombreDecimales] @returns {number} */
function debutDeLaDroite(n, nombreDecimales) {
  if (nombreDecimales) return Math.floor(n * 10 ** (nombreDecimales - 1) + 1e-9) / 10 ** (nombreDecimales - 1);
  return n % 10 ? Math.floor(n / 10) * 10 : Math.max(0, n - 5);
}
/* droite graduée : 10 intervalles autour du nombre, flèche sur le nombre */
/** La droite graduée (10 intervalles) autour d'un nombre, avec une flèche sur le nombre.
 * @param {number} n
 * @param {number} [nombreDecimales] nombre de décimales
 * @returns {string} le SVG */
function flrDroite(n, nombreDecimales = 0) {
  const pas = nombreDecimales ? 10 ** -nombreDecimales : 1,
    debut = debutDeLaDroite(n, nombreDecimales);
  const fin = debut + 10 * pas,
    abscisse = (/** @type {number} */ valeur) => 22 + ((valeur - debut) / (fin - debut)) * 216,
    ecrire = (/** @type {number} */ valeur) => flrFmt(valeur, nombreDecimales),
    ecrireCourt = (/** @type {number} */ valeur) => flrFmt(valeur, Math.max(0, nombreDecimales - 1));
  let dessin = `<line x1="6" y1="40" x2="254" y2="40" stroke="${COULEURS_COMMUNES.encre}" stroke-width="2"/>`;
  for (let k = 0; k <= 10; k++) {
    const valeur = debut + k * pas,
      gros = k === 0 || k === 10 || k === 5;
    dessin += `<line x1="${abscisse(valeur)}" y1="${gros ? 31 : 34}" x2="${abscisse(valeur)}" y2="${gros ? 49 : 46}" stroke="${COULEURS_COMMUNES.encre}" stroke-width="${gros ? 2 : 1.3}"/>`;
  }
  dessin += `<text x="${abscisse(debut)}" y="68" class="fleurTexteDroite">${ecrireCourt(debut)}</text><text x="${abscisse(fin)}" y="68" class="fleurTexteDroite">${ecrireCourt(fin)}</text>`;
  dessin +=
    `<text x="${abscisse(n)}" y="12" class="fleurTexteDroite rouge">${ecrire(n)}</text>` +
    `<path d="M${abscisse(n)} 16v12m-4.5-5 4.5 5 4.5-5" stroke="${COULEURS_COMMUNES.rouge}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 260 76" class="fleurDessin">${dessin}</svg>`;
}
/* matériel : plaques, barres, cubes (même dessin que le tableau de numération) */
/** Le nombre en matériel de numération (plaques, barres, cubes).
 * @param {number} n
 * @returns {string} le HTML
 */
function flrMateriel(n) {
  const nombreCentaines = Math.floor(n / 100) % 10,
    nombreDizaines = Math.floor(n / 10) % 10,
    nombreUnites = n % 10,
    nombreMilliers = Math.floor(n / 1000);
  const paquets = [
    [3, nombreMilliers],
    [2, nombreCentaines],
    [1, nombreDizaines],
    [0, nombreUnites],
  ]
    .filter(([, quantite]) => quantite)
    .map(([rang, quantite]) => dessinBlocs(rang, quantite));
  let x = 0,
    dessin = "";
  const hauteur = Math.max(...paquets.map(paquet => paquet.hauteur), 14);
  for (const paquet of paquets) {
    dessin += `<g transform="translate(${x} ${hauteur - paquet.hauteur})">${paquet.blocs}</g>`;
    x += paquet.largeur + 22;
  }
  return `<svg viewBox="-4 -4 ${Math.max(20, x - 14)} ${hauteur + 8}" class="fleurDessin fleurMateriel">${dessin}</svg>`;
}
/* monnaie : greedy avec les vraies images ; mode « numération » (100 €, 10 €, 1 €) pour les entiers */
/** Un montant en pièces et billets ; avec numer, comme la représentation « Monnaie » du tableau de numération (pièce de 1 €,
 * billets de 10 € et de 100 €).
 * @param {number} cents le montant en centimes
 * @param {boolean} [numer]
 * @returns {string} le HTML */
function flrMonnaie(cents, numer) {
  const valeurs = numer ? [10000, 1000, 100] : [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
  /** @type {[number, number][]} */
  const lots = [];
  let reste = cents;
  for (const valeur of valeurs) {
    let k = 0;
    while (reste >= valeur && k < 9) {
      k++;
      reste -= valeur;
    }
    if (k) lots.push([valeur, k]);
  }
  const modeleDe = (/** @type {number} */ valeur) =>
    /** @type {(typeof PIECES)[number]} */ (PIECES.find(candidate => candidate.valeur === valeur));
  const billets = lots.filter(([valeur]) => modeleDe(valeur).w),
    pieces = lots.filter(([valeur]) => !modeleDe(valeur).w);
  /** Une pile de « k » images de la pièce ou du billet de valeur « valeur », qui se chevauchent un peu. */
  const image = (/** @type {number} */ valeur, /** @type {number} */ k) => {
    const modele = modeleDe(valeur),
      w = modele.w ? 4.3 : (Number(modele.diametre) / 25.75) * 2.1,
      recouvrement = `;margin-left:-${(w * (modele.w ? 0.7 : 0.5)).toFixed(2)}em`;
    return Array.from(
      { length: k },
      (_, i) =>
        `<img src="${/** @type {Record<number, string>} */ (MONNAIE_IMG)[valeur]}" class="${modele.w ? "b" : "p"}" ` +
        `style="width:${w.toFixed(2)}em${i ? recouvrement : ""}" alt="">`
    ).join("");
  };
  const ligne = (/** @type {[number, number][]} */ groupe) =>
    groupe.length
      ? `<div class="groupeDeMonnaie">${groupe.map(([valeur, quantite]) => `<span class="fleurPaquetDeMonnaie">${image(valeur, quantite)}</span>`).join("")}</div>`
      : "";
  return `<div class="fleurMonnaie">${ligne(billets)}${ligne(pieces)}</div>`;
}

/* ---------- représentations des nombres ---------- */
/** Les points d'un dé, de 1 à 6, sur une grille de 10 par 10. @type {Record<number, [number, number][]>} */
const PIPS = {
  1: [[5, 5]],
  2: [
    [2.6, 2.6],
    [7.4, 7.4],
  ],
  3: [
    [2.6, 2.6],
    [5, 5],
    [7.4, 7.4],
  ],
  4: [
    [2.6, 2.6],
    [7.4, 2.6],
    [2.6, 7.4],
    [7.4, 7.4],
  ],
  5: [
    [2.6, 2.6],
    [7.4, 2.6],
    [5, 5],
    [2.6, 7.4],
    [7.4, 7.4],
  ],
  6: [
    [2.6, 2.2],
    [7.4, 2.2],
    [2.6, 5],
    [7.4, 5],
    [2.6, 7.8],
    [7.4, 7.8],
  ],
};
/** Un dé (de 1 à 6 points). @param {number} n @returns {string} du SVG */
const deSvg = n =>
  `<svg viewBox="0 0 10 10" class="fleurDe">` +
  `<rect x=".4" y=".4" width="9.2" height="9.2" rx="1.6" fill="${COULEURS_FLEUR.faceDuDe}" stroke="${COULEURS_COMMUNES.encre}" stroke-width=".35"/>` +
  `${(PIPS[n] || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".95" fill="${COULEURS_COMMUNES.encre}"/>`).join("")}</svg>`;
/** Une main (gauche, ou son miroir) avec « levees » doigts levés, dans l'ordre : pouce, index, majeur, annulaire,
 *  auriculaire. @param {number} levees @param {boolean} miroir @returns {string} du SVG */
function main_(levees, miroir) {
  /* main gauche vue de face (pouce à droite) ; la seconde main est son miroir.
     Doigts levés dans l'ordre français : pouce, index, majeur, annulaire, auriculaire. */
  const peau = COULEURS_FLEUR.peau,
    trait = COULEURS_FLEUR.contourDeLaPeau,
    epaisseur = 2.2;
  const doigts = [
    [66, 20],
    [50, 12],
    [34, 18],
    [18, 30],
  ]
    .map(([gauche, haut], i) => {
      // index, majeur, annulaire, auriculaire
      const leve = levees > i + 1,
        y = leve ? haut : 56;
      return `<rect x="${gauche}" y="${y}" width="15" height="${84 - y}" rx="7.5" fill="${peau}" stroke="${trait}" stroke-width="${epaisseur}"/>`;
    })
    .join("");
  const pouce =
    levees >= 1
      ? `<rect x="77" y="52" width="16" height="48" rx="8" transform="rotate(34 85 100)" fill="${peau}" stroke="${trait}" stroke-width="${epaisseur}"/>`
      : "";
  const replie =
    levees >= 1
      ? ""
      : `<rect x="44" y="92" width="38" height="15" rx="7.5" transform="rotate(-14 63 99)" fill="${peau}" stroke="${trait}" stroke-width="${epaisseur}"/>`;
  const paume = `<rect x="16" y="66" width="70" height="76" rx="22" fill="${peau}" stroke="${trait}" stroke-width="${epaisseur}"/>`,
    pli = `<path d="M74 92q8 -2 12 -12" fill="none" stroke="${trait}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`;
  return (
    `<svg viewBox="0 0 128 150" class="dessinDeMain"${miroir ? ' style="transform:scaleX(-1)"' : ""}>` +
    `${doigts}${pouce}${paume}${levees >= 1 ? pli : ""}${replie}</svg>`
  );
}
/** « n » points posés au hasard, sans se chevaucher. @param {number} n @returns {string} du SVG */
function collection(n) {
  /** @type {[number, number][]} */
  const pts = [];
  let essais = 0;
  while (pts.length < n && essais++ < 4000) {
    const x = 8 + Math.random() * 84,
      y = 8 + Math.random() * 54;
    if (pts.every(([xPoint, yPoint]) => (xPoint - x) ** 2 + (yPoint - y) ** 2 > 190)) pts.push([x, y]);
  }
  return `<svg viewBox="0 0 100 70" class="fleurPointsColonne">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.2" fill="${COULEURS_COMMUNES.bleu}"/>`).join("")}</svg>`;
}
/** « n » bâtons groupés par cinq : le cinquième barre les quatre autres. @param {number} n @returns {string} du SVG */
function batons(n) {
  const groupes = [];
  for (let k = 0; k < n; k += 5) {
    const restant = Math.min(5, n - k);
    let traits = "";
    for (let i = 0; i < Math.min(restant, 4); i++)
      traits += `<line x1="${4 + i * 6}" y1="4" x2="${4 + i * 6}" y2="36" stroke="${COULEURS_COMMUNES.encre}" stroke-width="3" stroke-linecap="round"/>`;
    if (restant === 5)
      traits += `<line x1="0" y1="30" x2="26" y2="10" stroke="${COULEURS_COMMUNES.rouge}" stroke-width="3" stroke-linecap="round"/>`;
    groupes.push(`<svg viewBox="-2 0 32 40" class="fleurBatons">${traits}</svg>`);
  }
  return groupes.join("");
}
/** Le dé d'un nombre : un dé jusqu'à 6, deux dés au-delà (Flash Maths, aides du tableau de numération).
 * @param {number} n de 0 à 12 @returns {string} du SVG */
const dessinDuDe = n => (n <= 6 ? deSvg(n) : deSvg(6) + deSvg(n - 6));
/** Les doigts levés d'un nombre : une main jusqu'à 5, deux mains au-delà. @param {number} n de 0 à 10 @returns {string} du SVG */
const flrDoigts = n => main_(Math.min(n, 5), false) + (n > 5 ? main_(n - 5, true) : "");
/** Une collection de n points en désordre. @param {number} n @returns {string} du SVG */
const flrCollection = n => collection(n);
/** Les bâtons d'un nombre, groupés par cinq (le cinquième barre les quatre autres). @param {number} n @returns {string} du SVG */
const flrBatons = n => batons(n);

export { flrFmt, flrDroite, flrMateriel, flrMonnaie, dessinDuDe, flrDoigts, flrCollection, flrBatons };

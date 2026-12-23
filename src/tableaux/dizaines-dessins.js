/* Boîtes de dix et éléments de numération, dessins des représentations de la dizaine : boîte de dix, double constellation
   (5 + 5), barre de dix, bûchettes en fagots, boulier (perles) et monnaie, chacun en SVG ; l'unité de mesure est la case
   (10 unités SVG = 1 case).
   Couche : fonctions (tableaux/) ; lit les images de la monnaie de coeur/monnaie-images.js par ImgMonnaie.
   Données : lit le style des éléments qu'on lui donne ; n'écrit rien.
   Accroches : aucune ; dizaines.js choisit le dessin d'après la représentation (DESSINS_DIZ).
   Pourquoi ainsi : sorti de dizaines.js pour tenir le plafond de taille de ce fichier ; un dessin par représentation, pour
     qu'une nouvelle représentation s'ajoute sans toucher aux autres. Ce module n'importe rien de dizaines.js (ce serait
     une boucle) : les dessins reçoivent en dernier argument ce qu'ils lui empruntent (jeton, images de la monnaie,
     patrons des constellations, couleur d'un élément). */
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";

/** L'aspect des éléments (dizaines.js). @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** Un dessin : taille en cases et texte SVG. @typedef {import("./dizaines.js").Dessin} Dessin */
/** Ce que les dessins empruntent à dizaines.js.
 *  @typedef {{jeton: (style: StyleBoites, k: number, x: number, y: number) => string,
 *    ImgMonnaie: {image: (cle: string, x: number, y: number, w: number, h: number) => string},
 *    PATRON: Object<number, number[][]>}} Fournitures */

/* le trait fin qui sépare les cases d'une boîte de dix */
const COULEURS_DES_CASES = Object.freeze({ separation: "#9aa3ad" });

/* couleur de l'élément i d'une dizaine : st.teintes (couleurs gardées des unités d'un paquet, tableaux/manipulation.js), sinon
   la couleur du rang, ou la 2ᵉ couleur pour les 5 suivantes (« Deux couleurs : 5 + 5 ») */
/** @param {StyleBoites} style @param {number} i @returns {string} */
const couleurElement = (style, i) => style.teintes?.[i] || (style.cinq && i >= 5 ? style.couleur2 : style.couleur);
/* un dessin fait dans un sens (W × H, en unités : 10 = une case), tourné d'un quart de tour si demandé */
/** @param {number} largeurTotale @param {number} hauteurTotale @param {string} dessin @param {boolean} tourner @returns {Dessin} */
function orienterDessin(largeurTotale, hauteurTotale, dessin, tourner) {
  return tourner
    ? {
        w: hauteurTotale / 10,
        h: largeurTotale / 10,
        svg: `<svg viewBox="0 0 ${hauteurTotale} ${largeurTotale}"><g transform="translate(${hauteurTotale} 0) rotate(90)">${dessin}</g></svg>`,
      }
    : {
        w: largeurTotale / 10,
        h: hauteurTotale / 10,
        svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
      };
}
/* barre de dix : dix cubes collés ; unités : cubes isolés */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinBarre(style, k, unites, h, fond, fournitures) {
  if (unites) {
    // cubes isolés
    /** @param {number} i @returns {string} */
    const cube = i => {
      const teinte = couleurElement(style, i);
      const x = h ? i * 13 : 0,
        y = h ? 0 : i * 13;
      return (
        `<g transform="translate(${x} ${y})">` +
        `<rect x="1" y="3" width="8" height="8" fill="${teinte}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".6"/>` +
        `<path d="M1 3l2-2h8l-2 2z" fill="${teinte}" opacity=".65" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".4"/>` +
        `<path d="M9 3l2-2v8l-2 2z" fill="${teinte}" opacity=".8" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".4"/></g>`
      );
    };
    const longueur = k * 13 - 1;
    let dessin = "";
    for (let i = 0; i < k; i++) dessin += cube(i);
    return h
      ? { w: longueur / 10, h: 1.2, svg: `<svg viewBox="0 0 ${longueur} 12">${dessin}</svg>` }
      : { w: 1.2, h: longueur / 10, svg: `<svg viewBox="0 0 12 ${longueur}">${dessin}</svg>` };
  }
  let dessin = "";
  for (let i = 0; i < 10; i++) {
    const teinte = couleurElement(style, i);
    dessin += h
      ? `<rect x="${1 + i * 10}" y="3" width="10" height="10" fill="${teinte}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".6"/>`
      : `<rect x="1" y="${3 + i * 10}" width="10" height="10" fill="${teinte}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".6"/>`;
  }
  const couleursPerso = facesDeLaBarre(style, h);
  return h
    ? { w: 10.4, h: 1.4, svg: `<svg viewBox="0 0 104 14">${dessin}${couleursPerso}</svg>` }
    : { w: 1.4, h: 10.4, svg: `<svg viewBox="0 0 14 104">${dessin}${couleursPerso}</svg>` };
}
/* barre couchée : le dessus d'un cube (et le bout droit de la barre après le dernier) */
/** @param {StyleBoites} style @param {number} i @returns {string} */
function dessusDuCube(style, i) {
  const dessus =
    `<path d="M${1 + i * 10} 3l2-2h10l-2 2z" fill="${couleurElement(style, i)}" opacity=".6" ` +
    `stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".3"/>`;
  if (i !== 9) return dessus;
  return (
    dessus +
    `<path d="M101 3l2-2v10l-2 2z" fill="${couleurElement(style, 9)}" opacity=".8" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>`
  );
}
/* barre debout : le côté d'un cube (et le dessus de la barre au-dessus du premier) */
/** @param {StyleBoites} style @param {number} i @returns {string} */
function coteDuCube(style, i) {
  const cote =
    `<path d="M11 ${3 + i * 10}l2-2v10l-2 2z" fill="${couleurElement(style, i)}" opacity=".8" ` +
    `stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".3"/>`;
  if (i !== 0) return cote;
  return (
    cote +
    `<path d="M1 3l2-2h10l-2 2z" fill="${couleurElement(style, 0)}" opacity=".6" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>`
  );
}
/* faces du dessus et du côté d'une barre : une par cube quand chaque cube a sa couleur, sinon une seule pour la barre */
/** @param {StyleBoites} style @param {boolean} h @returns {string} */
function facesDeLaBarre(style, h) {
  if (style.teintes)
    return Array.from({ length: 10 }, (_, i) => (h ? dessusDuCube(style, i) : coteDuCube(style, i))).join("");
  if (h)
    return (
      `<path d="M1 3l2-2h100l-2 2z" fill="${style.couleur}" opacity=".6" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>` +
      `<path d="M101 3l2-2v10l-2 2z" fill="${style.cinq ? style.couleur2 : style.couleur}" opacity=".8" ` +
      `stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>`
    );
  return (
    `<path d="M1 3l2-2h10l-2 2z" fill="${style.couleur}" opacity=".6" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>` +
    `<path d="M11 3l2-2v100l-2 2z" fill="${style.couleur}" opacity=".8" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".5"/>`
  );
}
/** Dessine des bûchettes (paquets de dix et unités). */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinBuchettes(style, k, unites, h, fond, fournitures) {
  /* fagot : 10 bûchettes serrées, liées par un élastique (2ᵉ couleur si « 5 + 5 ») ; unités : bûchettes isolées ; dessinées debout */
  const longueur = 40,
    epaisseur = 2.2,
    pas = unites ? epaisseur + 2.4 : epaisseur + 0.25,
    largeurTotale = k ? (k - 1) * pas + epaisseur + 2 : 4,
    hauteurTotale = longueur + 2;
  let dessin = "";
  for (let i = 0; i < k; i++) {
    const x = 1 + i * pas;
    dessin +=
      `<rect x="${x}" y="1" width="${epaisseur}" height="${longueur}" rx="1.2" fill="${
        style.teintes ? couleurElement(style, i) : style.couleur
      }" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".45"/>` +
      `<rect x="${x + 0.55}" y="2.2" width=".7" height="${longueur - 2.4}" rx=".35" fill="${COULEURS_TABLEAUX.blanc}" opacity=".35"/>`;
  }
  if (!unites)
    dessin += `<rect x=".3" y="${longueur / 2 - 0.7}" width="${largeurTotale - 0.6}" height="3.4" rx="1.6" fill="${
      style.cinq ? style.couleur2 : COULEURS_TABLEAUX.encre
    }" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".4"/>`;
  return orienterDessin(largeurTotale, hauteurTotale, dessin, h);
}
/** Dessine un fil de perles. */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinPerles(style, k, unites, h, fond, fournitures) {
  /* boulier : une tige et ses 10 perles (forme des jetons au choix, 5 + 5 en deux couleurs) ; unités : perles sur une tige courte */
  const largeurTotale = Math.max(1, k) * 10 + 6,
    hauteurTotale = 12;
  let dessin = `<line x1="1" x2="${largeurTotale - 1}" y1="6" y2="6" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="1.3" stroke-linecap="round"/>`;
  if (!unites)
    dessin += `<rect x=".4" y="1.2" width="2" height="9.6" rx="1" fill="${COULEURS_TABLEAUX.encre}"/><rect x="${
      largeurTotale - 2.4
    }" y="1.2" width="2" height="9.6" rx="1" fill="${COULEURS_TABLEAUX.encre}"/>`;
  for (let i = 0; i < k; i++) dessin += fournitures.jeton(style, i, 3 + i * 10, 1);
  return orienterDessin(largeurTotale, hauteurTotale, dessin, !h);
}
/** Dessine des pièces et des billets. */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinMonnaie(style, k, unites, h, fond, fournitures) {
  /* monnaie : un billet de 10 € pour une dizaine, des pièces de 1 € pour les unités (vraies couleurs) */
  if (!unites)
    return {
      w: 6.4,
      h: 3.4,
      svg: `<svg viewBox="0 0 64 34">${fournitures.ImgMonnaie.image("1000", 0, 0, 64, 34)}</svg>`,
    };
  const largeurTotale = Math.max(1, k) * 13 - 1;
  let dessin = "";
  for (let i = 0; i < k; i++) dessin += fournitures.ImgMonnaie.image("100", i * 13, 0, 12, 12);
  return { w: largeurTotale / 10, h: 1.2, svg: `<svg viewBox="0 0 ${largeurTotale} 12">${dessin}</svg>` };
}
/** Dessine des étoiles groupées par cinq. */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinConstellation(style, k, unites, h, fond, fournitures) {
  /* un seul cadre contenant les deux constellations du 5 (5 + 5) */
  /** @param {number} n @param {number} depart @param {number} departX @param {number} departY @returns {string} */
  const pts = (n, depart, departX, departY) =>
    (fournitures.PATRON[n] || [])
      .map(([x, y], i) => fournitures.jeton(style, depart + i, departX + x - 5, departY + y - 5))
      .join("");
  const gauche = Math.min(k, 5),
    droite = Math.max(0, k - 5);
  const largeurTotale = h ? 74 : 34,
    hauteurTotale = h ? 34 : 74;
  const dessin =
    `<rect x="1" y="1" width="${largeurTotale - 2}" height="${hauteurTotale - 2}" rx="5" fill="${fond}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="1.4"/>` +
    pts(gauche, 0, 2, 2) +
    pts(droite, 5, h ? 42 : 2, h ? 2 : 42);
  return {
    w: largeurTotale / 10,
    h: hauteurTotale / 10,
    svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
  };
}
/** Dessine une boîte de dix cases avec ses jetons. */
/** @param {StyleBoites} style @param {number} k @param {boolean|undefined} unites @param {boolean} h @param {string} fond @param {Fournitures} fournitures @returns {Dessin} */
function dessinBoite(style, k, unites, h, fond, fournitures) {
  const colonnes = h ? 5 : 2,
    ligne = h ? 2 : 5,
    largeurTotale = colonnes * 10 + 2,
    hauteurTotale = ligne * 10 + 2;
  let dessin = `<rect x="1" y="1" width="${colonnes * 10}" height="${ligne * 10}" fill="${fond}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="1.6" rx="1"/>`;
  for (let colonne = 1; colonne < colonnes; colonne++)
    dessin += `<line x1="${1 + colonne * 10}" x2="${1 + colonne * 10}" y1="1" y2="${1 + ligne * 10}" stroke="${COULEURS_DES_CASES.separation}" stroke-width=".5"/>`;
  for (let rangee = 1; rangee < ligne; rangee++)
    dessin += `<line y1="${1 + rangee * 10}" y2="${1 + rangee * 10}" x1="1" x2="${1 + colonnes * 10}" stroke="${COULEURS_DES_CASES.separation}" stroke-width=".5"/>`;
  for (let i = 0; i < k; i++) {
    const rangee = h ? Math.floor(i / 5) : i % 5,
      colonne = h ? i % 5 : Math.floor(i / 5);
    dessin += fournitures.jeton(style, i, 1 + colonne * 10, 1 + rangee * 10);
  }
  return {
    w: largeurTotale / 10,
    h: hauteurTotale / 10,
    svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
  };
}
/** Les dessins de chaque représentation de la dizaine, par nom ; la boîte de dix sert quand la représentation est inconnue.
 *  @type {Object<string, (style: StyleBoites, k: number, unites: boolean|undefined, h: boolean, fond: string,
 *    fournitures: Fournitures) => Dessin>} */
const DESSINS_DIZ = {
  boite: dessinBoite,
  barre: dessinBarre,
  buchettes: dessinBuchettes,
  perles: dessinPerles,
  monnaie: dessinMonnaie,
  constellation: dessinConstellation,
};

export { couleurElement, DESSINS_DIZ };

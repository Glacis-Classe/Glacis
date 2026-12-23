/* Barre de menus transparente : son texte doit rester lisible sur le fond d'écran de N'IMPORTE quel thème.
   Couche : fonctions (themes/). Emploie le socle (el). N'emploie ni Themes ni les autres modules de thèmes.
   Données : aucune ; pose les classes « barreTexteClair » et « barreVoile » sur le corps de la page et la variable --bm-voile sur
     la racine (écrites seulement ici ; lues par coeur/acces-rapides.css).
   Accroches : aucune ; adapterLaBarre est appelé par ornements-themes.js à chaque pose d'un thème.
   Pourquoi ainsi : audit d'ergonomie : les thèmes d'origine sont clairs, mais un thème importé peut être sombre
     (nuit étoilée…). Texte clair (body.barreTexteClair) si le thème le demande (style.texteEntete clair) ou si son fond est
     sombre ; voile derrière la barre (body.barreVoile, --bm-voile) si le texte n'atteint pas 4,5 : 1 sur l'une des teintes
     du fond (dégradés de styles/verre.css : --bg, --motif en haut à gauche, --accent en haut à droite) ou si le thème a
     une image de fond, dont on ne connaît pas les couleurs. Les thèmes d'origine n'ont ni l'un ni l'autre. */
import { el } from "../coeur/page.js";

/** Une couleur en trois canaux, de 0 à 255. @typedef {number[]} Couleur [rouge, vert, bleu] */

/** La luminosité d'une couleur, de 0 (noir) à 1 (blanc) (formule du WCAG). @param {Couleur} couleur @returns {number} */
function luminosite(couleur) {
  const [rouge, vert, bleu] = couleur.map(canal => {
    const part = canal / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu;
}

/** Le mélange de deux couleurs : part = 0 donne la première, part = 1 la seconde.
 *  @param {Couleur} depart @param {Couleur} arrivee @param {number} part @returns {Couleur} */
const melangeDeCouleurs = (depart, arrivee, part) =>
  depart.map((canal, rang) => canal * (1 - part) + arrivee[rang] * part);

/** Le contraste entre deux couleurs (de 1 à 21 ; 4,5 au moins pour un texte lisible).
 *  @param {Couleur} premiere @param {Couleur} seconde @returns {number} */
function contrasteEntre(premiere, seconde) {
  const [haute, basse] = [luminosite(premiere), luminosite(seconde)].sort((premier, second) => second - premier);
  return (haute + 0.05) / (basse + 0.05);
}

/** La couleur du voile derrière la barre : la couleur d'en-tête du thème si elle va dans le bon sens, sinon un bleu nuit
 *  (texte clair) ou un blanc (texte sombre). @param {boolean} texteClair @param {Couleur | null} entete @returns {Couleur} */
function teinteDuVoile(texteClair, entete) {
  if (texteClair) return entete && luminosite(entete) < 0.12 ? entete : [20, 28, 42];
  return entete && luminosite(entete) > 0.7 ? entete : [255, 253, 248];
}

/** L'élément caché sur lequel le navigateur traduit une couleur CSS (créé au premier besoin). @type {HTMLElement | null} */
let sonde = null;

/** Lit une couleur CSS et la rend sous forme [rouge, vert, bleu] (rien si elle est invalide) : le navigateur la traduit
 *  sur un élément caché. @param {string | undefined} texte @returns {Couleur | null} */
function couleurEnRvb(texte) {
  if (!texte) return null;
  sonde ||= el("span", { style: "display:none" });
  if (!sonde.isConnected) document.body.append(sonde);
  sonde.style.color = "";
  sonde.style.color = texte;
  if (!sonde.style.color) return null;
  const composantes = getComputedStyle(sonde).color.match(/[\d.]+/g);
  return composantes ? composantes.slice(0, 3).map(Number) : null;
}

/** Les teintes du fond sous la barre du haut : le fond, et ses dégradés vers le motif et vers l'accent, teintés par la
 *  couleur d'en-tête du thème s'il en a une. @param {{ bg: string, motif: string, accent: string }} theme
 *  @param {Couleur | null} entete @returns {Couleur[]} */
function fondsSousLaBarre(theme, entete) {
  const fondBase = couleurEnRvb(theme.bg) || [238, 244, 251],
    motif = couleurEnRvb(theme.motif) || fondBase,
    accent = couleurEnRvb(theme.accent) || fondBase;
  const fonds = [fondBase, melangeDeCouleurs(fondBase, motif, 0.88), melangeDeCouleurs(fondBase, accent, 0.52)];
  return entete ? fonds.map(fond => melangeDeCouleurs(fond, entete, 0.14)) : fonds;
}

/** La couleur du voile posé derrière la barre : la teinte calculée pour le thème, à demi transparente.
 *  @param {Couleur} teinte @param {number} opacite @returns {string} */
const couleurDuVoile = (teinte, opacite) => `rgba(${teinte.map(Math.round).join(",")},${opacite})`;

/** Règle la barre de menus pour le thème : texte clair ou sombre, voile derrière la barre si le texte n'y serait pas
 *  lisible. @param {{ bg: string, motif: string, accent: string, fond?: unknown,
 *    style?: { entete?: string, texteEntete?: string } }} theme le thème qu'on pose */
function adapterLaBarre(theme) {
  const style = theme.style || {},
    racineStyle = document.documentElement.style;
  const entete = couleurEnRvb(style.entete),
    texteEntete = couleurEnRvb(style.texteEntete),
    fonds = fondsSousLaBarre(theme, entete);
  /** @type {Couleur} */
  const sombre = [32, 43, 55],
    clair = [255, 255, 255];
  /** Le pire contraste d'une teinte de texte sur les teintes du fond. @param {Couleur} teinte @returns {number} */
  const pire = teinte => Math.min(...fonds.map(fond => contrasteEntre(teinte, fond)));
  const texteClair = texteEntete ? luminosite(texteEntete) > 0.5 : pire(clair) > pire(sombre);
  const voile = !!theme.fond || pire(texteClair ? clair : sombre) < 4.5;
  document.body.classList.toggle("barreTexteClair", texteClair);
  document.body.classList.toggle("barreVoile", voile);
  if (!voile) {
    racineStyle.removeProperty("--bm-voile");
    return;
  }
  const base = teinteDuVoile(texteClair, entete);
  racineStyle.setProperty("--bm-voile", couleurDuVoile(base, texteClair ? 0.72 : 0.6));
}

export { adapterLaBarre };

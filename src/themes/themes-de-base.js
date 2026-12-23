/* Thèmes d'origine : le thème Glacis, les formes du décor, le thème choisi et sa pose sur la page.
   Couche : fonctions (themes/). Emploie themes-importes.js (Themes) : boucle de deux modules, voir « Pourquoi ainsi ».
   Données : écrit les sections « theme » et « themeAuto » des préférences (retenirTheme, seul point d'écriture) ; lit
     « projectionContrastee » ; pose --bg, --accent, --soft et --motif sur la page et dessine les formes du décor
     (#decoTop, #decoSide, #decoFond, #decoStart).
   Accroches : aucune écoutée ni annoncée ; appliquerTheme est appelé par demarrage/demarrage.js (au départ, à
     chaque rafraîchissement général, au changement de jour) et par accompagnement/reglages.js.
   Pourquoi ainsi : appliquerTheme demande à Themes (themes-importes.js) la définition du thème, ceux qui sont masqués et
     son décor, et Themes rappelle appliquerTheme, retenirTheme et themeCourant quand on choisit, importe ou retire un
     thème. Les deux modules racontent la même chose (le thème affiché) : la boucle reste entre eux seuls, themes-dossier.js
     en étant sorti (il s'inscrit auprès de Themes). */
import { $, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { dessinIsoleEnHtml } from "./identifiants-dessins.js";
import { FENETRE_DES_FORMES } from "./nettoyage-dessins.js";
import { Themes } from "./themes-importes.js";

/** Les thèmes d'origine, par identifiant. Un seul depuis le passage à Glacis (18 novembre 2026) : les thèmes de
 *  saison sont retirés ; les collègues importent leurs propres collections (themes-importes.js). */
const THEMES = {
  glacis: {
    nom: "Glacis",
    bg: "#f7f4ec",
    accent: "#2f4fa8",
    soft: "#e6edfb",
    motif: "#cfe3ff",
    forme: "point",
    style: { sansFormes: true, doux: true, seyes: true },
  }, // le fond du site vitrine : crème et bleu pâle, lignes de cahier très discrètes
};
/** Le thème de chaque mois (janvier à décembre) pour la collection d'origine : toujours « glacis ». */
const THEME_DU_MOIS = Array(12).fill("glacis");
/** Les formes d'origine du décor (point, étoile, feuille, goutte, flocon, fleur, soleil), en dessins SVG sur une grille de 24.
 *  @type {Record<string, string>} */
const FORMES = {
  point: '<circle cx="12" cy="12" r="7"/>',
  etoile: '<path stroke="none" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/>',
  feuille:
    '<path stroke="none" d="M4 20C4 10 10 3.5 21 3.5 21 14 14.5 20 4 20z"/><path fill="none" stroke-width="1.6" style="stroke:var(--rf-blanc);stroke-opacity:.7" d="M5 19L15 9"/>',
  goutte: '<path stroke="none" d="M12 2.5c4.3 5.2 6.5 8.6 6.5 11.7a6.5 6.5 0 0 1-13 0c0-3.1 2.2-6.5 6.5-11.7z"/>',
  flocon:
    '<path fill="none" stroke-width="2.2" stroke-linecap="round" d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 5l-2.5-2M12 5l2.5-2M12 19l-2.5 2M12 19l2.5 2"/>',
  fleur:
    '<g stroke="none"><circle cx="12" cy="6" r="4"/><circle cx="17.7" cy="10.2" r="4"/>' +
    '<circle cx="15.5" cy="17" r="4"/><circle cx="8.5" cy="17" r="4"/><circle cx="6.3" cy="10.2" r="4"/></g>' +
    '<circle cx="12" cy="12" r="3" style="fill:var(--rf-blanc)" stroke="none" opacity=".85"/>',
  soleil:
    '<circle cx="12" cy="12" r="5" stroke="none"/>' +
    '<path fill="none" stroke-width="2" stroke-linecap="round" d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/>',
};
const DECO_TOP = [
  [52, 24, 2.1, 10],
  [56, 66, 1.5, -20],
  [60, 28, 1.1, 35],
  [64, 62, 1.9, -8],
  [68, 20, 1.3, 25],
  [72, 58, 1.6, -30],
];
const DECO_SIDE = [
  [30, 22, 2.5, 10],
  [70, 45, 1.9, -25],
  [34, 68, 2.2, 30],
  [68, 88, 1.5, 0],
];
const DECO_FOND = [
  [7, 20, 9, 14],
  [22, 86, 7, -24],
  [45, 10, 5, 30],
  [63, 93, 8, -8],
  [86, 30, 10, 22],
  [93, 80, 6, -34],
  [36, 52, 4, 8],
  [74, 58, 5, 40],
]; // les formes du thème, en grand, sur le fond d'écran (styles/verre.css)
const DECO_START = [
  [8, 12, 5, 10],
  [86, 16, 4, -20],
  [14, 78, 4.5, 25],
  [80, 74, 6, -10],
  [50, 8, 3, 30],
  [30, 90, 3.5, 0],
  [66, 88, 3, 15],
  [92, 46, 3.5, 40],
  [4, 46, 3, -30],
];
/** Les décors de l'écran d'accueil laissent la place à la scène du thème (à droite, ou en bas à droite).
 *  @param {{ scene?: unknown, scenePlace?: string }} theme @returns {number[][]} */
function decorsDeLAccueil(theme) {
  if (!theme.scene) return DECO_START;
  if (theme.scenePlace === "droite") return DECO_START.filter(([x]) => x < 42);
  return DECO_START.filter(([x, y]) => !(x > 55 && y > 40));
}
/** Pose des copies d'une forme (ou de plusieurs) sur une zone du décor : leur place, leur taille, leur rotation et leur
 *  opacité. @param {HTMLElement | null} conteneur la zone (#decoTop…) @param {number[][]} positions [gauche, haut (en %),
 *  taille (en rem), rotation (en degrés)] @param {string | string[]} forme le nom d'une forme d'origine, ou un dessin SVG
 *  (thèmes importés), ou une liste de ces deux @param {number} opacite */
function dessinerDeco(conteneur, positions, forme, opacite) {
  if (!conteneur) return;
  const dessins = (Array.isArray(forme) ? forme : [forme]).map(nomForme => FORMES[nomForme] || nomForme);
  /** @param {number} rotation @returns {number} */
  const tourne = rotation => (dessins.length > 1 ? rotation / 3 : rotation);
  conteneur.innerHTML = html`${positions.map(([gauche, haut, taille, rotation], rang) => {
    const place = `left:${gauche}%;top:${haut}%;width:${taille}rem;height:${taille}rem`;
    const pose = `transform:translate(-50%,-50%) rotate(${tourne(rotation)}deg);opacity:${opacite}`;
    return html`<svg viewBox="${FENETRE_DES_FORMES}" style="${place};${pose}">${dessinIsoleEnHtml(dessins[rang % dessins.length])}</svg>`;
  })}`; // identifiants propres à chaque copie
}
/** Retient le thème choisi : seul point d'écriture des sections « theme » et « themeAuto » des préférences.
 *  @param {string} id le thème (« glacis », « collection/thème »…)
 *  @param {boolean} figer vrai : l'ancien réglage « selon le mois » est figé à faux en même temps */
function retenirTheme(id, figer = true) {
  if (figer) Prefs.ecrire({ themeAuto: false, theme: id });
  else Prefs.ecrire({ theme: id });
}
/** Le thème choisi (il reste en place). L'ancien réglage « selon le mois » est figé une fois : on garde le thème du jour.
 *  @returns {string} l'identifiant du thème (« glacis » ou « collection/thème ») */
function themeCourant() {
  const preferences = Prefs.lire();
  if (preferences.themeAuto) {
    // ancien réglage « selon le mois » : on garde le thème affiché aujourd'hui, une fois pour toutes
    const theme = Themes.duMois();
    retenirTheme(theme);
    return theme;
  }
  return Themes.definition(preferences.theme) && !Themes.masque(preferences.theme)
    ? preferences.theme
    : Themes.premier();
}
/** Pose le thème choisi sur la page : couleurs, formes du décor, puis décor enrichi (Themes.decor : fond, ornements, style). */
function appliquerTheme() {
  document.body.classList.toggle("projectionContrastee", !!Prefs.lire().projectionContrastee);
  const theme = /** @type {import("./themes-importes.js").ThemeDefini} */ (
      Themes.definition(themeCourant()) || Themes.definition("glacis")
    ),
    styleRacine = document.documentElement.style;
  styleRacine.setProperty("--bg", theme.bg);
  styleRacine.setProperty("--accent", theme.accent);
  styleRacine.setProperty("--soft", /** @type {string} */ (theme.soft));
  styleRacine.setProperty("--motif", theme.motif);
  const dessins = theme.svgs || [theme.svg],
    riche = !!(theme.fond || theme.scene || theme.mascotte || dessins.length > 1);
  dessinerDeco($("#decoTop"), DECO_TOP, dessins, riche ? 0.9 : 0.5);
  dessinerDeco($("#decoSide"), DECO_SIDE, dessins, 1);
  dessinerDeco($("#decoFond"), DECO_FOND, dessins, riche ? 0.4 : 0.26);
  dessinerDeco($("#decoStart"), decorsDeLAccueil(theme), dessins, riche ? 0.8 : 0.45);
  document.body.classList.toggle("themeRiche", riche);
  if (typeof Themes !== "undefined") Themes.decor(theme);
}

export { THEMES, THEME_DU_MOIS, FORMES, retenirTheme, themeCourant, appliquerTheme };

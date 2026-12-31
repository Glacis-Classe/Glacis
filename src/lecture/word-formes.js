/* Word, les formes et zones de texte : leur fond, et la couleur que la forme donne à son texte.
   Couche : fonctions (lecture/). Emploie coeur/fichiers-word.js, word-tableaux.js (parentWord) et word-theme.js.
   Données : aucune.
   Accroches : aucune ; employé par word-encres.js et documents/word-html.js.
   Pourquoi ainsi : une forme posée dans Word est bleue et écrit en blanc sans que ce blanc soit noté dans le texte ; il
     vient du style de la forme. Word range chaque forme deux fois (Choice, puis Fallback pour les anciens Word) : la
     copie suit la forme d'origine, sinon les deux ne se ressembleraient plus. */
import { enfantWord } from "../coeur/fichiers-word.js";
import { parentWord } from "./word-tableaux.js";
import { couleurDuDessin } from "./word-theme.js";

const FORMES_ANCIENNES = ["shape", "rect", "roundrect", "oval"];
const COULEURS_CLAIRES_DU_THEME = ["lt1", "bg1", "lt2", "bg2"];

/** Ce qu'une forme dit de son texte. fond : sa couleur (« rrggbb »), null si elle est transparente ; texteClair : vrai si
 *  elle écrit en clair. @typedef {{fond: ?string, texteClair: boolean}} FormeWord */

/** Dans la copie pour les anciens Word, la zone de texte d'origine ; ailleurs, la zone elle-même.
 *  @param {Element} zone w:txbxContent @returns {Element} */
function zoneDOrigine(zone) {
  const copie = parentWord(zone, "Fallback"),
    origine = enfantWord(copie?.parentElement, "Choice");
  if (!copie || !origine) return zone;
  const zonesDe = /** @param {Element} parent */ parent => [
    ...parent.getElementsByTagNameNS(zone.namespaceURI, "txbxContent"),
  ];
  return zonesDe(origine)[zonesDe(copie).indexOf(zone)] ?? zone;
}

/** Une forme des versions récentes de Word (wps:wsp). @param {Element} forme @param {import("./word-theme.js").ThemeWord} theme
 *  @returns {FormeWord} */
function formeRecente(forme, theme) {
  const proprietes = enfantWord(forme, "spPr"),
    style = enfantWord(forme, "style"),
    couleurDuTexte = enfantWord(enfantWord(style, "fontRef"), "schemeClr")?.getAttribute("val") ?? "",
    plein = enfantWord(proprietes, "solidFill"),
    duStyle = enfantWord(style, "fillRef"),
    vide = enfantWord(proprietes, "noFill") || (!plein && (duStyle?.getAttribute("idx") ?? "0") === "0");
  return {
    fond: vide ? null : couleurDuDessin(plein ?? duStyle, theme),
    texteClair: COULEURS_CLAIRES_DU_THEME.includes(couleurDuTexte),
  };
}

/** Une forme des anciennes versions (VML) : sa couleur s'écrit « #4472c4 [3204] », « black »…
 *  @param {Element} forme @returns {FormeWord} */
function formeAncienne(forme) {
  const ecrite = (forme.getAttribute("fillcolor") ?? "")
      .split(" ")[0]
      .replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3")
      .replace("#", ""),
    couleur = ecrite === "black" ? "000000" : ecrite.toLowerCase(),
    vide = ["f", "false"].includes(forme.getAttribute("filled") ?? "");
  return { fond: !vide && /^[0-9a-f]{6}$/.test(couleur) ? couleur : null, texteClair: false };
}

/** La forme qui porte une zone de texte. @param {Element} zone w:txbxContent @param {import("./word-theme.js").ThemeWord} theme
 *  les couleurs du document @returns {FormeWord} */
function formeDeLaZone(zone, theme) {
  let parent = zoneDOrigine(zone).parentElement;
  while (parent && !["r", "p"].includes(parent.localName)) {
    if (parent.localName === "wsp") return formeRecente(parent, theme);
    if (FORMES_ANCIENNES.includes(parent.localName)) return formeAncienne(parent);
    parent = parent.parentElement;
  }
  return { fond: null, texteClair: false };
}

export { formeDeLaZone };

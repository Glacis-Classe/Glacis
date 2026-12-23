/* Fichier de collection de thèmes : vérification d'un thème (couleurs, formes, illustrations, réglages facultatifs)
   et des thèmes de chaque mois, avant qu'une collection reçue d'un collègue entre dans le dossier.
   Couche : fonctions (themes/). Emploie les formes d'origine (themes-de-base.js) et le socle (texteDeRecherche).
   Données : aucune (fonctions pures : un fichier lu en entrée, une collection vérifiée en sortie).
   Accroches : aucune ; appelé par Themes.validerCollection (themes-importes.js).
   Pourquoi ainsi : themes-importes.js dépassait 1 000 lignes ; la vérification d'un thème ne dépend ni de la page ni
     du dossier, elle vit à part et se teste seule (tests/logique/themes.test.js). */
import { texteDeRecherche } from "../coeur/temps.js";
import { FORMES } from "./themes-de-base.js";

/** Le nom d'un thème, d'une forme ou d'une illustration dans une collection : minuscules sans accents, tirets
 *  (30 caractères au plus ; « t » si rien ne reste). @param {string} texte @returns {string} */
function nomDansLaCollection(texte) {
  return texteDeRecherche(texte).replace(/ /g, "-").slice(0, 30) || "t";
}
/** @typedef {import("./validation-themes.js").ThemeBrut} ThemeBrut */
/** @typedef {import("./validation-themes.js").ThemeDeCollection} ThemeDeCollection */
/** @typedef {import("./nettoyage-dessins.js").Illustration} Illustration */

/** Vrai si la teinte est une couleur de thème écrite #rrggbb. @param {unknown} teinte @returns {boolean} */
const estCouleurHex = teinte => typeof teinte === "string" && /^#[0-9a-f]{6}$/i.test(teinte);
/** Le nom d'une illustration nommée par un thème (ou rien) ; refuse un nom inconnu de la collection.
 *  @param {unknown} nomIllustration @param {string} cle le thème, pour le message
 *  @param {Record<string, Illustration>} illustrations @returns {string | null} */
function illustrationDuTheme(nomIllustration, cle, illustrations) {
  if (!nomIllustration) return null;
  const nom = nomDansLaCollection(/** @type {string} */ (nomIllustration));
  if (!illustrations[nom])
    throw new Error(`le thème « ${cle} » utilise une illustration inconnue : ${nomIllustration}`);
  return nom;
}
/** Les illustrations d'un bandeau, d'une colonne ou d'une scène : un nom seul ou une liste de noms.
 *  @param {unknown} valeur @param {string} cle @param {Record<string, Illustration>} illustrations
 *  @returns {Array<string | null>} */
function listeDIllustrations(valeur, cle, illustrations) {
  return (Array.isArray(valeur) ? valeur : [valeur]).map(nom => illustrationDuTheme(nom, cle, illustrations));
}
/** Les formes d'un thème (la première est sa forme principale) ; refuse une forme inconnue.
 *  @param {ThemeBrut & {formes?: unknown}} theme @param {string} cle @param {Record<string, string>} formes
 *  @returns {string[]} */
function formesDuTheme(theme, cle, formes) {
  const listeDonnee = Array.isArray(theme.formes) && theme.formes.length ? theme.formes : [theme.forme || "point"];
  const noms = /** @type {string[]} */ (listeDonnee).map(nomDansLaCollection);
  for (const nomForme of noms)
    if (!formes[nomForme] && !FORMES[nomForme])
      throw new Error(`le thème « ${cle} » utilise une forme inconnue : ${nomForme}`);
  return noms;
}
/** Les réglages facultatifs d'un thème : seulement ceux qu'il donne, nombres ramenés dans leurs bornes.
 *  @param {ThemeBrut} theme @param {string} cle @param {Record<string, Illustration>} illustrations
 *  @returns {Partial<ThemeDeCollection>} */
function reglagesFacultatifs(theme, cle, illustrations) {
  /** @param {number} valeur @param {number} min @param {number} max @returns {number} */
  const borne = (valeur, min, max) => Math.max(min, Math.min(max, valeur));
  return {
    ...(theme.bandeau ? { bandeau: listeDIllustrations(theme.bandeau, cle, illustrations) } : {}),
    ...(theme.colonne ? { colonne: listeDIllustrations(theme.colonne, cle, illustrations) } : {}),
    ...(theme.scenePlace === "droite" ? { scenePlace: "droite" } : {}),
    ...(typeof theme.sceneDuree === "number" ? { sceneDuree: borne(theme.sceneDuree, 4, 60) } : {}),
    ...(typeof theme.fondOpacite === "number" ? { fondOpacite: borne(theme.fondOpacite, 0, 1) } : {}),
  };
}
/* les quatre couleurs d'un thème, dans l'ordre où le fichier les range : fond, accent, teinte douce, motif */
const COULEURS_DU_THEME = /** @type {Array<"bg" | "accent" | "soft" | "motif">} */ (["bg", "accent", "soft", "motif"]);
/** Un thème d'une collection, vérifié : couleurs #rrggbb, formes et illustrations connues ; lève une erreur claire
 *  sinon. @param {ThemeBrut} theme @param {string} cle le nom du thème dans le fichier
 *  @param {Record<string, string>} formes @param {Record<string, Illustration>} illustrations celles de la collection
 *  @returns {ThemeDeCollection} */
function themeValide(theme, cle, formes, illustrations) {
  if (!theme || !COULEURS_DU_THEME.every(cle => estCouleurHex(theme[cle])))
    throw new Error(`le thème « ${cle} » a une couleur invalide (format #rrggbb attendu)`);
  const noms = formesDuTheme(theme, cle, formes);
  return /** @type {ThemeDeCollection} */ ({
    nom: String(theme.nom || cle).slice(0, 24),
    ...Object.fromEntries(COULEURS_DU_THEME.map(cle => [cle, theme[cle]])),
    forme: noms[0],
    ...(noms.length > 1 ? { formes: noms } : {}),
    fond: illustrationDuTheme(theme.fond, cle, illustrations),
    mascotte: illustrationDuTheme(theme.mascotte, cle, illustrations),
    scene: Array.isArray(theme.scene)
      ? listeDIllustrations(theme.scene, cle, illustrations).filter(Boolean)
      : illustrationDuTheme(theme.scene, cle, illustrations),
    ...reglagesFacultatifs(theme, cle, illustrations),
  });
}
/** Le thème de chacun des 12 mois, quand la collection les donne (nom inconnu : aucun) ; null sinon.
 *  @param {unknown} moisBruts @param {Record<string, ThemeDeCollection>} themes @returns {Array<string | null> | null} */
function moisDeLaCollection(moisBruts, themes) {
  if (!Array.isArray(moisBruts)) return null;
  return Array.from({ length: 12 }, (_, numeroMois) => {
    const nomTheme = moisBruts[numeroMois];
    return nomTheme && themes[nomDansLaCollection(nomTheme)] ? nomDansLaCollection(nomTheme) : null;
  });
}

export { nomDansLaCollection, estCouleurHex, themeValide, moisDeLaCollection };

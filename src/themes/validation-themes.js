/* Validation d'un fichier de thèmes reçu : format, formes, illustrations, thèmes, mois, puis ornements et style de
   chaque thème, avant que la collection entre dans le dossier de la classe.
   Couche : fonctions (themes/). Emploie le nettoyage des dessins (nettoyage-dessins.js), la vérification d'un thème
     (collection-themes.js) et les zones et couleurs d'un thème (ornements-themes.js). N'emploie pas Themes.
   Données : aucune (fonctions pures : un fichier lu en entrée, une collection vérifiée en sortie).
   Accroches : aucune ; appelé par Themes.valider et Themes.validerCollection (themes-importes.js).
   Pourquoi ainsi : un fichier de thèmes peut venir d'un collègue : rien n'y est repris tel quel (couleurs au format
     #rrggbb, nombres ramenés dans leurs bornes, noms en minuscules sans accents, dessins nettoyés) ; une erreur claire
     dit ce qui ne va pas, thème par thème. themes-importes.js dépassait 1 000 lignes : la validation, qui ne dépend ni
     de la page ni du dossier, vit à part et se teste seule (tests/logique/themes.test.js). */
import { estCouleurHex, moisDeLaCollection, nomDansLaCollection, themeValide } from "./collection-themes.js";
import { nettoyerForme } from "./nettoyage-dessins.js";
import { COULEURS_DU_STYLE, ZONES_DES_ORNEMENTS } from "./ornements-themes.js";

/** @typedef {import("./nettoyage-dessins.js").Illustration} Illustration */
/** Un ornement tel qu'il est enregistré : le nom de son illustration (Themes.definition la remplace par le dessin).
 *  @typedef {Omit<import("./ornements-themes.js").Ornement, "ill"> & {ill: string}} OrnementEnregistre */
/** Le style d'un thème tel qu'il est enregistré : ses couleurs et le nom de sa texture (Themes.definition y ajoute son dessin).
 *  @typedef {import("./ornements-themes.js").StyleDeTheme} StyleEnregistre */
/** Un thème d'une collection, vérifié : couleurs, formes, noms des illustrations et réglages facultatifs.
 *  @typedef {{nom: string, bg: string, accent: string, soft: string, motif: string, forme: string, formes?: string[],
 *    fond: ?string, mascotte: ?string, scene: ?string | Array<?string>, bandeau?: Array<?string>, colonne?: Array<?string>,
 *    scenePlace?: "droite", sceneDuree?: number, fondOpacite?: number, ornements?: OrnementEnregistre[],
 *    style?: StyleEnregistre}} ThemeDeCollection */
/** Une collection de thèmes vérifiée : ses formes et ses illustrations nettoyées, ses thèmes, le thème de chaque mois.
 *  @typedef {{ id: string, nom: string, auteur: string, description: string, version: number, formes: Record<string, string>,
 *    illustrations: Record<string, Illustration>, themes: Record<string, ThemeDeCollection>, mois: ?Array<?string>,
 *    integre?: boolean, _fichier?: string }} Collection */
/** Ce qu'un fichier de thèmes reçu prétend contenir : rien n'y est sûr, chaque champ est vérifié avant d'être repris.
 *  @typedef {Partial<Record<keyof ThemeDeCollection | keyof import("./ornements-themes.js").Ornement, unknown>>} ThemeBrut */
/** Une illustration du fichier reçu, avant nettoyage. @typedef {{viewBox?: unknown, svg?: unknown, cuire?: unknown}} IllustrationBrute */
/** Le fichier de thèmes reçu, avant vérification.
 *  @typedef {{format?: unknown, nom?: unknown, auteur?: unknown, description?: unknown, version?: number,
 *    formes?: Record<string, unknown>, illustrations?: Record<string, IllustrationBrute>,
 *    themes?: Record<string, ThemeBrut>, mois?: unknown}} FichierDeThemes */

/** Un nombre ramené dans ses bornes ; la valeur par défaut si ce n'est pas un nombre.
 *  @param {unknown} valeur @param {number} minimum @param {number} maximum @param {number} parDefaut @returns {number} */
const nombreBorne = (valeur, minimum, maximum, parDefaut) =>
  typeof valeur === "number" && isFinite(valeur) ? Math.max(minimum, Math.min(maximum, valeur)) : parDefaut;

/** Le nom d'une illustration que le thème désigne, vérifié contre celles de la collection ; lève une erreur claire si
 *  elle n'existe pas. @param {unknown} nomBrut @param {string} cle le thème, pour le message
 *  @param {Record<string, Illustration>} illustrations @param {string} sorte « illustration » ou « texture »
 *  @returns {string} le nom rangé */
function illustrationConnue(nomBrut, cle, illustrations, sorte) {
  const nom = nomDansLaCollection(/** @type {string} */ (nomBrut || ""));
  if (!illustrations[nom]) throw new Error(`le thème « ${cle} » utilise une ${sorte} inconnue : ${nomBrut}`);
  return nom;
}

/** Un ornement vérifié, tel qu'il est enregistré : le nom de son illustration (Themes.definition la remplace par le dessin),
 *  une zone connue, une place et une taille ramenées dans leurs bornes.
 *  @param {ThemeBrut} ornement un ornement du fichier reçu @param {string} cle le thème, pour le message
 *  @param {Record<string, Illustration>} illustrations @returns {OrnementEnregistre} */
function ornementValide(ornement, cle, illustrations) {
  const nomIllustration = illustrationConnue(ornement?.ill, cle, illustrations, "illustration");
  if (!(/** @type {string} */ (ornement.zone) in ZONES_DES_ORNEMENTS))
    throw new Error(`le thème « ${cle} » utilise une zone inconnue : ${ornement.zone}`);
  return {
    ill: nomIllustration,
    zone: /** @type {string} */ (ornement.zone),
    x: nombreBorne(ornement.x, -50, 150, 50),
    y: nombreBorne(ornement.y, -50, 150, 50),
    ...(typeof ornement.h === "number"
      ? { h: nombreBorne(ornement.h, 1, 300, 50) }
      : { w: nombreBorne(ornement.w, 1, 300, 20) }),
    rot: nombreBorne(ornement.rot, -360, 360, 0),
    ...(ornement.miroir ? { miroir: true } : {}),
    ...(ornement.dessus ? { dessus: true } : {}),
    opacite: nombreBorne(ornement.opacite, 0, 1, 1),
  };
}

/** Le style d'un thème vérifié : couleurs #rrggbb, texture connue, options à vrai seulement.
 *  @param {Record<string, unknown>} styleBrut @param {string} cle le thème, pour le message
 *  @param {Record<string, Illustration>} illustrations @returns {StyleEnregistre} */
function styleValide(styleBrut, cle, illustrations) {
  /** @type {Record<string, unknown>} */
  const style = {};
  for (const couleur of COULEURS_DU_STYLE) if (estCouleurHex(styleBrut[couleur])) style[couleur] = styleBrut[couleur];
  if (styleBrut.texture) {
    style.texture = illustrationConnue(styleBrut.texture, cle, illustrations, "texture");
    style.textureTaille = nombreBorne(styleBrut.textureTaille, 4, 60, 22);
  }
  for (const option of ["aquarelle", "sansFormes", "doux", "seyes"])
    if (styleBrut[option] === true) style[option] = true; // doux, seyes : le fond du thème Glacis
  return /** @type {StyleEnregistre} */ (style);
}

/** Les illustrations d'une collection (thèmes enrichis) : {viewBox, svg}, dessins nettoyés ; refuse une viewBox invalide.
 *  @param {Record<string, IllustrationBrute> | undefined} illustrationsBrutes @returns {Record<string, Illustration>} */
function illustrationsValides(illustrationsBrutes) {
  /** @type {Record<string, Illustration>} */
  const illustrations = {};
  for (const [cle, brute] of Object.entries(illustrationsBrutes || {})) {
    const illustration = brute;
    if (!illustration || !/^-?[\d.]+( -?[\d.]+){3}$/.test(String(illustration.viewBox || "").trim()))
      throw new Error(`l'illustration « ${cle} » n'a pas de viewBox valide`);
    illustrations[nomDansLaCollection(cle)] = {
      viewBox: String(illustration.viewBox).trim(),
      svg: nettoyerForme(String(illustration.svg || ""), illustration.cuire === true),
      ...(illustration.cuire === true ? { cuire: true } : {}),
    };
  }
  return illustrations;
}

/** Vérifie le fichier de collection : format, formes, illustrations, thèmes et mois ; lève une erreur claire sinon.
 *  @param {FichierDeThemes} brut le fichier lu @returns {Collection} */
function validerLeFichier(brut) {
  if (!brut || typeof brut !== "object" || brut.format !== "ma-classe-themes")
    throw new Error("ce n'est pas un fichier de thèmes « Glacis »");
  const nom = String(brut.nom || "Thèmes importés").slice(0, 40);
  /** @type {Record<string, string>} */
  const formes = {};
  /** @type {Record<string, ThemeDeCollection>} */
  const themes = {};
  for (const [cle, dessin] of Object.entries(brut.formes || {}))
    formes[nomDansLaCollection(cle)] = nettoyerForme(String(dessin));
  const illustrations = illustrationsValides(brut.illustrations);
  for (const [cle, theme] of Object.entries(brut.themes || {}))
    themes[nomDansLaCollection(cle)] = themeValide(theme, cle, formes, illustrations);
  if (!Object.keys(themes).length) throw new Error("aucun thème dans le fichier");
  return {
    id: nomDansLaCollection(nom),
    nom,
    auteur: String(brut.auteur || "").slice(0, 60),
    description: String(brut.description || "").slice(0, 300),
    version: brut.version || 1,
    formes,
    illustrations,
    themes,
    mois: moisDeLaCollection(brut.mois, themes),
  };
}

/** Vérifie le fichier de collection (validerLeFichier), puis les ornements et le style de chaque thème.
 *  @param {FichierDeThemes} brut le fichier lu @returns {Collection} */
function validerLesThemes(brut) {
  const validee = validerLeFichier(brut);
  for (const [cle, theme] of Object.entries(brut.themes || {})) {
    const cible = validee.themes[nomDansLaCollection(cle)];
    if (!cible) continue;
    const themeBrut = theme;
    if (Array.isArray(themeBrut.ornements))
      cible.ornements = themeBrut.ornements
        .slice(0, 60)
        .map(/** @param {ThemeBrut} ornement */ ornement => ornementValide(ornement, cle, validee.illustrations));
    if (themeBrut.style && typeof themeBrut.style === "object")
      cible.style = styleValide(/** @type {Record<string, unknown>} */ (themeBrut.style), cle, validee.illustrations);
  }
  return validee;
}

export { validerLeFichier, validerLesThemes };

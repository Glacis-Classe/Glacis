/* Nettoyage d'un dessin SVG reçu dans un fichier de thèmes : seules les balises et les attributs sûrs sont gardés.
   Couche : fonctions (themes/). N'emploie rien : une fonction pure sur du texte (elle lit le dessin avec l'analyseur du
     navigateur, DOMParser).
   Données : aucune.
   Accroches : aucune ; appelé par validation-themes.js (formes et illustrations d'une collection).
   Pourquoi ainsi : un fichier de thèmes peut venir d'un collègue. Le dessin n'entre dans le dossier qu'après ce
     nettoyage : rien qui exécute du code (script, évènement, adresse « javascript: »), des couleurs au format connu, des
     références url(#nom) limitées au même dessin, des images intégrées en « data: » de trois formats. Les filtres
     complets (turbulence, déplacement…) ne sont admis que pour un dessin « à cuire » (aquarelle.js). */

/** La grille des formes du décor (point, étoile, feuille…) : un carré de 24 sur 24, comme les pictogrammes. */
const FENETRE_DES_FORMES = "0 0 24 24";

/** Une illustration d'une collection de thèmes : sa fenêtre de dessin et son dessin nettoyé, avec « cuire » si c'est une
 *  aquarelle à calculer une fois en image (aquarelle.js).
 *  @typedef {{ viewBox: string, svg: string, cuire?: boolean }} Illustration */

const BALISES = new Set([
  "g",
  "path",
  "circle",
  "ellipse",
  "rect",
  "polygon",
  "polyline",
  "line",
  "defs",
  "linearGradient",
  "radialGradient",
  "stop",
  "filter",
  "feGaussianBlur",
  "clipPath",
  "mask",
  "image",
]);
const ATTRIBUTS_DE_FORME = new Set([
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "width",
  "height",
  "points",
  "x1",
  "x2",
  "y1",
  "y2",
  "transform",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "fill-opacity",
  "stroke-opacity",
  "fill-rule",
  "stroke-dasharray",
]);
const ATTRIBUTS_DE_DEGRADE = new Set([
  "id",
  "offset",
  "stop-color",
  "stop-opacity",
  "gradientUnits",
  "gradientTransform",
  "fx",
  "fy",
  "stdDeviation",
  "filter",
  "clip-path",
  "in",
  "mask",
  "maskUnits",
  "maskContentUnits",
  "href",
  "preserveAspectRatio",
]);
const CONTENANTS = new Set(["g", "defs", "linearGradient", "radialGradient", "filter", "clipPath", "mask"]);
/* dessin « à cuire » (aquarelle, docs/THEMES.md § 2 bis) : filtres complets, calculés une seule fois (aquarelle.js) */
const BALISES_CUITES = new Set([
  "feImage",
  "feTurbulence",
  "feDisplacementMap",
  "feMorphology",
  "feComposite",
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feFuncA",
  "feFuncR",
  "feFuncG",
  "feFuncB",
  "feFlood",
  "feOffset",
  "feMerge",
  "feMergeNode",
]);
const ATTRIBUTS_CUITS = new Set([
  "type",
  "baseFrequency",
  "numOctaves",
  "seed",
  "stitchTiles",
  "scale",
  "xChannelSelector",
  "yChannelSelector",
  "operator",
  "radius",
  "in2",
  "mode",
  "values",
  "result",
  "k1",
  "k2",
  "k3",
  "k4",
  "slope",
  "intercept",
  "amplitude",
  "exponent",
  "tableValues",
  "filterUnits",
  "primitiveUnits",
  "color-interpolation-filters",
  "flood-color",
  "flood-opacity",
  "dx",
  "dy",
]);

/** Vrai si la valeur est la référence d'un dégradé, d'un filtre ou d'un masque du même dessin : url(#nom).
 *  @param {string} valeur @returns {boolean} */
const estReference = valeur => /^url\(#[A-Za-z0-9_-]{1,40}\)$/.test(valeur.trim());

/** Vrai si la valeur est une couleur permise (ou une référence url(#nom)) : #rgb à #rrggbbaa, rgb(a), none, noms de base.
 *  @param {string} valeur @returns {boolean} */
const estCouleurPermise = valeur =>
  estReference(valeur) || /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\)|none|currentColor|white|black)$/i.test(valeur.trim());

/** Dit si un attribut du dessin est autorisé : nom connu, couleurs et références contrôlées, rien qui exécute du code.
 *  @param {Attr} attribut @param {boolean} cuit vrai pour un dessin à cuire (filtres complets admis) @returns {boolean} */
function attributAutorise(attribut, cuit) {
  const connu =
    ATTRIBUTS_DE_FORME.has(attribut.name) ||
    ATTRIBUTS_DE_DEGRADE.has(attribut.name) ||
    (cuit && ATTRIBUTS_CUITS.has(attribut.name));
  if (!connu) return false;
  if (/javascript|expression|[<>]/i.test(attribut.value)) return false;
  if (["fill", "stroke", "stop-color"].includes(attribut.name)) return estCouleurPermise(attribut.value);
  if (["filter", "clip-path", "mask"].includes(attribut.name)) return estReference(attribut.value);
  if (attribut.name === "href") return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(attribut.value);
  if (attribut.name === "id") return /^[A-Za-z0-9_-]{1,40}$/.test(attribut.value);
  return !/url\(/i.test(attribut.value);
}

/** Recopie les enfants d'un élément du dessin en ne gardant que les balises et les attributs autorisés.
 *  @param {Element} parent @param {boolean} cuit @returns {string} */
function recopierLesEnfants(parent, cuit) {
  let code = "";
  for (const enfant of parent.children) {
    const nomBalise = enfant.localName;
    if (!BALISES.has(nomBalise) && !(cuit && BALISES_CUITES.has(nomBalise))) continue;
    const attributs = [...enfant.attributes]
      .filter(attribut => attributAutorise(attribut, cuit))
      .map(attribut => `${attribut.name}="${attribut.value.replace(/[<>"&]/g, "")}"`)
      .join(" ");
    const contenant =
      CONTENANTS.has(nomBalise) || (cuit && (nomBalise === "feComponentTransfer" || nomBalise === "feMerge"));
    code += `<${nomBalise} ${attributs}>${contenant ? recopierLesEnfants(enfant, cuit) : ""}</${nomBalise}>`;
  }
  return code;
}

/** Nettoie un dessin SVG importé : ne garde que les balises et les attributs sûrs ; lève une erreur si le dessin est
 *  illisible ou vide. @param {string} dessin @param {boolean} [cuit] vrai pour une aquarelle à cuire @returns {string} */
function nettoyerForme(dessin, cuit = false) {
  const dessinLu = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${FENETRE_DES_FORMES}">${dessin}</svg>`,
    "image/svg+xml"
  );
  if (dessinLu.querySelector("parsererror")) throw new Error("dessin illisible");
  const propre = recopierLesEnfants(dessinLu.documentElement, cuit);
  if (!propre) throw new Error("dessin vide");
  return propre;
}

export { FENETRE_DES_FORMES, nettoyerForme };

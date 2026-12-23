/* Aquarelles des thèmes : le dessin à plat (sans filtres) et le dessin « cuit » (calculé une fois en image).
   Couche : fonctions (themes/). Emploie le socle (JournalErreurs) et les types de nettoyage-dessins.js.
   Données : un cache en mémoire des images cuites, une adresse d'objet par dessin ; il garde seulement les images du
     thème affiché (garderSeulement) : les autres adresses sont libérées (revokeObjectURL).
   Accroches : aucune ; cuireLeDessin, aplatirLeDessin et garderSeulement sont appelés par decor-fond.js.
   Pourquoi ainsi : un dessin qui porte « cuire » est calculé UNE fois en image (filtres de turbulence, flou, grain : trop
     lents pour être recalculés à chaque affichage d'un vieux PC), à la taille de l'écran, puis affiché comme une simple
     image (docs/THEMES.md § 2 bis). Le dessin à plat est le même dessin sans ses filtres (mode léger, attente de la
     cuisson) : un rectangle filtré n'est qu'un effet (grain du papier) et une tache très floue (ciel mouillé) n'a pas de
     forme montrable : ils disparaissent ; les autres formes restent, sans filtre. Chaque image cuite pèse plusieurs
     centaines de Ko : sans limite, changer de thème à chaque jour de classe les accumulerait ; le cache ne garde donc que
     celles du thème affiché. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";

/** Une image cuite : sa promesse, son adresse une fois prête, et si on l'a retirée du cache avant la fin du calcul.
 *  @typedef {{ promesse: Promise<string | null>, adresse: string | null, abandonnee: boolean }} ImageCuite */

/** @type {Map<string, ImageCuite>} les images cuites, par dessin (le texte du SVG) */
const IMAGES_CUITES = new Map();
/** @type {number | undefined} le temps de la dernière cuisson, en millisecondes (rien avant la première) */
let dureeCuisson;

/** Le temps pris par la dernière cuisson, en millisecondes (les scénarios le lisent). @returns {number | undefined} */
const dureeDeLaDerniereCuisson = () => dureeCuisson;

/** Le dessin d'une illustration sans ses filtres : le rectangle filtré (grain du papier) et les filtres de flou fort
 *  disparaissent, les autres formes perdent leur filtre. @param {string} dessin le SVG nettoyé @returns {string} */
function aplatirLeDessin(dessin) {
  const dessinLu = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${dessin}</svg>`,
      "image/svg+xml"
    ),
    racine = dessinLu.documentElement;
  if (dessinLu.querySelector("parsererror")) return "";
  const flous = new Set(
    [...racine.querySelectorAll("filter")]
      .filter(filtre =>
        [...filtre.querySelectorAll("feGaussianBlur")].some(
          flou => parseFloat(flou.getAttribute("stdDeviation") ?? "0") >= 8
        )
      )
      .map(filtre => filtre.id)
  );
  for (const forme of [...racine.querySelectorAll("[filter]")]) {
    const identifiant = ((forme.getAttribute("filter") ?? "").match(/^url\(#([A-Za-z0-9_-]+)\)$/) || [])[1];
    if (forme.localName === "rect" || flous.has(identifiant)) forme.remove();
    else forme.removeAttribute("filter");
  }
  const serialiseur = new XMLSerializer();
  return [...racine.childNodes]
    .map(noeud => serialiseur.serializeToString(noeud).replace(/ xmlns="[^"]*"/, ""))
    .join("");
}

/** Les dimensions de l'image cuite pour un dessin : celles de l'écran (densité 2 au plus), entre 960 et 2560 px de large.
 *  @param {number} largeurVue @param {number} hauteurVue celles du viewBox du dessin
 *  @returns {{ largeur: number, hauteur: number }} */
function dimensionsDeLImage(largeurVue, hauteurVue) {
  const densite = Math.min(2, window.devicePixelRatio || 1),
    largeurEcran = screen.width || 1920,
    hauteurEcran = screen.height || 1080;
  const largeur = Math.round(
    Math.min(2560, Math.max(960, Math.max(largeurEcran, (hauteurEcran * largeurVue) / hauteurVue) * densite))
  );
  return { largeur, hauteur: Math.round((largeur * hauteurVue) / largeurVue) };
}

/** Calcule l'image d'un dessin : le SVG est décodé comme une image, posé sur un canvas, puis converti en WebP.
 *  @param {import("./nettoyage-dessins.js").Illustration} illustration
 *  @returns {Promise<string | null>} l'adresse de l'image (à libérer), ou null si le dessin n'a pas de taille valide */
async function fabriquerLImage(illustration) {
  // la taille du dessin vient de son viewBox ; sans largeur ni hauteur valides, pas de cuisson
  const [, , largeurVue, hauteurVue] = String(illustration.viewBox)
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!(largeurVue > 0 && hauteurVue > 0)) return null;
  const { largeur, hauteur } = dimensionsDeLImage(largeurVue, hauteurVue),
    debut = performance.now();
  // le SVG passe par une adresse temporaire pour être décodé comme une image
  const dessin = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${illustration.viewBox}" width="${largeur}" height="${hauteur}">${illustration.svg}</svg>`;
  const adresseDuDessin = URL.createObjectURL(new Blob([dessin], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = adresseDuDessin;
    await image.decode();
    const toile = document.createElement("canvas");
    toile.width = largeur;
    toile.height = hauteur;
    toile.getContext("2d")?.drawImage(image, 0, 0, largeur, hauteur);
    const fichier = await new Promise(resoudre => toile.toBlob(resoudre, "image/webp", 0.9));
    dureeCuisson = Math.round(performance.now() - debut);
    return fichier ? URL.createObjectURL(fichier) : null;
  } finally {
    URL.revokeObjectURL(adresseDuDessin);
  }
}

/** « Cuit » un dessin : le transforme une fois en image à la taille de l'écran. Un dessin n'est cuit qu'une fois : la
 *  promesse du résultat est gardée sous son SVG. Un échec est rattrapé et noté au journal ; le résultat est alors null.
 *  @param {import("./nettoyage-dessins.js").Illustration} illustration
 *  @returns {Promise<string | null>} l'adresse de l'image cuite */
function cuireLeDessin(illustration) {
  const connue = IMAGES_CUITES.get(illustration.svg);
  if (connue) return connue.promesse;
  /** @type {ImageCuite} */
  const image = { promesse: Promise.resolve(null), adresse: null, abandonnee: false };
  image.promesse = fabriquerLImage(illustration)
    .then(adresse => {
      // le thème a changé pendant le calcul : l'image n'intéresse plus personne, son adresse est libérée aussitôt
      if (image.abandonnee) {
        if (adresse) URL.revokeObjectURL(adresse);
        return null;
      }
      image.adresse = adresse;
      return adresse;
    })
    .catch(erreur => {
      JournalErreurs.rattrapee(erreur, "aquarelle du thème");
      return null;
    });
  IMAGES_CUITES.set(illustration.svg, image);
  return image.promesse;
}

/** Ne garde en mémoire que les images cuites des dessins donnés (ceux du thème affiché) : les autres adresses sont
 *  libérées. Une image encore en calcul est abandonnée : son adresse sera libérée à la fin du calcul.
 *  @param {string[]} dessinsGardes les SVG des illustrations du thème affiché */
function garderSeulement(dessinsGardes) {
  for (const [dessin, image] of IMAGES_CUITES) {
    if (dessinsGardes.includes(dessin)) continue;
    image.abandonnee = true;
    if (image.adresse) URL.revokeObjectURL(image.adresse);
    IMAGES_CUITES.delete(dessin);
  }
}

export { dureeDeLaDerniereCuisson, aplatirLeDessin, cuireLeDessin, garderSeulement };

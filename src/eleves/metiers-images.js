/* =====================================================================
   IMAGES DES MÉTIERS de la classe : dix-huit images dessinées en code, à la place des pictogrammes au trait.
   · même gabarit que les icônes illustrées des outils (coeur/icones-illustrees.js) : tuile arrondie, grille de 64, un
     objet à plat en plusieurs couleurs, sans contour, sur un fond qui lui est propre ; l'objet se détache de son fond
     par un rapport de contraste d'au moins 3 (vérifié par tests/metiers_images.py) ;
   · le distributeur est dessiné sans main : trois feuilles en
     éventail.
   Chaque entrée de METIERS_ILLUSTRES : { nom, fond: [haut, bas] du dégradé, objet: la couleur principale de l'objet,
   dessin: le SVG }.
   =====================================================================
   Couche : élèves (eleves/), données. Emploie coeur/icones-illustrees.js et coeur/icones.js ; employé par
   eleves/metiers.js (panneau, éditeur) et journee/widgets-classe.js (widget Métiers).
   Données : aucune (un métier garde son champ « icone » : un pictogramme d'avant ou l'identifiant d'une image « metier-… »).
   Accroches : aucune.
   Pourquoi ainsi : un métier enregistré avec un ancien pictogramme continue de s'afficher ; les six pictogrammes des
   métiers du départ montrent d'office leur image (IMAGE_DU_PICTOGRAMME). Ces images n'entrent pas dans
   ICONES_ILLUSTREES : cette liste est celle du dock et d'Explorer. */
import { ILLU_K, tuileIllustree } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { couleurDeCharte } from "../coeur/palette.js";

/** Les couleurs des dessins des métiers, écrites une seule fois : d'abord celles des icônes illustrées de Glacis
 *  (ILLU_K, reprises telles quelles pour que les métiers aient les mêmes que le reste), puis celles d'un objet précis. */
const COULEURS_DES_METIERS = Object.freeze({
  ...ILLU_K,
  vertFonce: "#1f9a58",
  ardoise: "#2e5e4e",
  blanc: couleurDeCharte("blanc"),
  feuilleVertClair: "#9fe0bd",
  peau: "#f2c29b",
  potEnTerre: "#c8643b",
  rebordDuPot: "#a84e2c",
  halo: "#fff1a8",
  rabatDeCarton: "#d49158",
  poigneeDuCarton: "#8a5528",
  eau: "#8fd0f5",
  vitreDeLaPorte: "#ffb3a8",
});

/** Le fond de chaque image : les deux couleurs de son dégradé, du haut vers le bas. */
const FONDS_DES_METIERS = Object.freeze({
  distributeurs: ["#4a88de", "#3a74cc"],
  ramasseurs: ["#fffaea", "#fff1b8"],
  chefsDeRang: ["#f7fdf9", "#e4f6ea"],
  effaceurDuTableau: ["#fff0e0", "#f8cf9f"],
  facteurs: ["#7a7ee0", "#5a5fc8"],
  date: ["#ffffff", "#f1f3f7"],
  meteo: ["#2b66c8", "#2459b0"],
  bibliotheque: ["#fffcf5", "#fbefd9"],
  plantes: ["#f8fdf5", "#e8f6df"],
  lumieres: ["#34406b", "#1f2747"],
  rangement: ["#faf6ff", "#efe6fd"],
  triDesDechets: ["#fffef5", "#fff6cc"],
  tailleCrayons: ["#7a55c8", "#5d3fa8"],
  ordinateurs: ["#e8ecff", "#bcc6f8"],
  porte: ["#fffbf2", "#fff0d0"],
  presences: ["#f4fcfa", "#dff5f0"],
  animaux: ["#2aa0b0", "#1b8090"],
  materielDeRecre: ["#f6fdf5", "#e3f8e2"],
});

/* ----- petites aides de dessin (les mêmes que illuRond, illuRect, illuTrait dans Glacis) ----- */
/** Un disque. @param {number} x @param {number} y @param {number} rayon @param {string} teinte @returns {string} */
const rond = (x, y, rayon, teinte) => `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${teinte}"/>`;
/** Un rectangle aux coins arrondis.
 *  @param {number} x @param {number} y @param {number} largeur @param {number} hauteur @param {number} arrondi
 *  @param {string} teinte @returns {string} */
const rectangle = (x, y, largeur, hauteur, arrondi, teinte) =>
  `<rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" rx="${arrondi}" fill="${teinte}"/>`;
/** Une forme pleine donnée par son tracé. @param {string} trace @param {string} teinte @returns {string} */
const forme = (trace, teinte) => `<path d="${trace}" fill="${teinte}"/>`;
/** Un trait arrondi. @param {string} trace @param {string} teinte @param {number} epaisseur @returns {string} */
const trait = (trace, teinte, epaisseur) =>
  `<path d="${trace}" fill="none" stroke="${teinte}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Un dessin tourné d'un angle (en degrés) autour du point (x, y).
 *  @param {number} angle @param {number} x @param {number} y @param {string} dessinSvg @returns {string} */
const tourne = (angle, x, y, dessinSvg) => `<g transform="rotate(${angle} ${x} ${y})">${dessinSvg}</g>`;
/** Un personnage simple (tête et buste arrondi), centré en x, les pieds hors du cadre.
 *  @param {number} x @param {number} tete @param {string} teinte @param {string} [peau] @returns {string} */
const personnage = (x, tete, teinte, peau = COULEURS_DES_METIERS.peau) =>
  rond(x, tete, 6.5, peau) + forme(`M${x - 10} 64V${tete + 18}a10 10 0 0 1 20 0V64Z`, teinte);

/** Une image de métier : son nom, le dégradé de son fond, la couleur de son objet, son dessin SVG.
 *  @typedef {{nom: string, fond: string[], objet: string, dessin: string}} ImageDeMetier */

/** Les images des métiers : identifiant → { nom, fond, objet, dessin }.
 *  @type {Object<string, ImageDeMetier>} */
const METIERS_ILLUSTRES = {
  /* ----- les six métiers proposés au départ ----- */
  distrib: {
    nom: "Distributeurs",
    fond: FONDS_DES_METIERS.distributeurs,
    objet: COULEURS_DES_METIERS.papier,
    /* trois feuilles en éventail, comme quand on les distribue (sans main, elle était bizarre) */
    dessin:
      tourne(-22, 32, 58, rectangle(19, 12, 26, 34, 3, COULEURS_DES_METIERS.jaune)) +
      tourne(22, 32, 58, rectangle(19, 12, 26, 34, 3, COULEURS_DES_METIERS.feuilleVertClair)) +
      rectangle(19, 10, 26, 36, 3, COULEURS_DES_METIERS.blanc) +
      trait("M24 19h16M24 25h16M24 31h16M24 37h10", COULEURS_DES_METIERS.bleu, 2.2),
  },
  ramass: {
    nom: "Ramasseurs",
    fond: FONDS_DES_METIERS.ramasseurs,
    objet: COULEURS_DES_METIERS.bleu,
    dessin:
      rectangle(19, 10, 9, 26, 2, COULEURS_DES_METIERS.rouge) +
      rectangle(29, 8, 9, 28, 2, COULEURS_DES_METIERS.vert) +
      rectangle(39, 12, 8, 24, 2, COULEURS_DES_METIERS.violet) +
      forme("M10 30h44l-5 26a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3Z", COULEURS_DES_METIERS.bleu) +
      trait("M17 40h30M19 48h26", COULEURS_DES_METIERS.blanc, 2.4),
  },
  rang: {
    nom: "Chefs de rang",
    fond: FONDS_DES_METIERS.chefsDeRang,
    objet: COULEURS_DES_METIERS.rouge,
    dessin:
      personnage(48, 32, COULEURS_DES_METIERS.indigo) +
      personnage(32, 30, COULEURS_DES_METIERS.vertFonce) +
      personnage(15, 26, COULEURS_DES_METIERS.rouge) +
      trait("M22 37V8", COULEURS_DES_METIERS.encre, 2.4) +
      forme("M22 8h14l-4 5 4 5H22Z", COULEURS_DES_METIERS.jaune),
  },
  effaceur: {
    nom: "Effaceur du tableau",
    fond: FONDS_DES_METIERS.effaceurDuTableau,
    objet: COULEURS_DES_METIERS.ardoise,
    dessin:
      rectangle(6, 10, 52, 36, 4, COULEURS_DES_METIERS.bois) +
      rectangle(10, 14, 44, 28, 2, COULEURS_DES_METIERS.ardoise) +
      trait("M16 22c6-4 10 4 16 0s10-4 14 0", COULEURS_DES_METIERS.blanc, 2.4) +
      trait("M16 32c4-2 7 2 11 0", COULEURS_DES_METIERS.blanc, 2.4) +
      rectangle(30, 30, 22, 12, 3, COULEURS_DES_METIERS.bleu) +
      rectangle(30, 38, 22, 5, 2, COULEURS_DES_METIERS.gris) +
      rectangle(18, 50, 28, 4, 2, COULEURS_DES_METIERS.bois),
  },
  facteur: {
    nom: "Facteurs",
    fond: FONDS_DES_METIERS.facteurs,
    objet: COULEURS_DES_METIERS.papier,
    dessin:
      rectangle(8, 16, 48, 32, 5, COULEURS_DES_METIERS.blanc) +
      trait("M10 19l22 16 22-16", COULEURS_DES_METIERS.clair, 3) +
      rectangle(41, 21, 10, 11, 2, COULEURS_DES_METIERS.rouge) +
      trait("M14 40h14M14 44h9", COULEURS_DES_METIERS.gris, 2),
  },
  date: {
    nom: "Date",
    fond: FONDS_DES_METIERS.date,
    objet: COULEURS_DES_METIERS.rouge,
    dessin:
      rectangle(10, 10, 44, 46, 7, COULEURS_DES_METIERS.blanc) +
      forme("M10 17a7 7 0 0 1 7-7h30a7 7 0 0 1 7 7v7H10Z", COULEURS_DES_METIERS.rouge) +
      rectangle(20, 6, 4, 10, 2, COULEURS_DES_METIERS.encre) +
      rectangle(40, 6, 4, 10, 2, COULEURS_DES_METIERS.encre) +
      `<text x="32" y="49" font-size="24" font-weight="700" text-anchor="middle" fill="${COULEURS_DES_METIERS.encre}">3</text>`,
  },

  /* ----- d'autres métiers courants, pour la palette ----- */
  meteo: {
    nom: "Météo",
    fond: FONDS_DES_METIERS.meteo,
    objet: COULEURS_DES_METIERS.jaune,
    dessin:
      rond(26, 26, 13, COULEURS_DES_METIERS.jaune) +
      trait("M26 6v4M8 26h4M13 13l3 3M39 13l-3 3", COULEURS_DES_METIERS.jaune, 3) +
      forme("M18 52a10 10 0 0 1 2-20 13 13 0 0 1 25 3 9 9 0 0 1 1 17Z", COULEURS_DES_METIERS.blanc),
  },
  bibliotheque: {
    nom: "Bibliothèque",
    fond: FONDS_DES_METIERS.bibliotheque,
    objet: COULEURS_DES_METIERS.rouge,
    dessin:
      rectangle(10, 14, 9, 36, 2, COULEURS_DES_METIERS.rouge) +
      rectangle(20, 18, 8, 32, 2, COULEURS_DES_METIERS.bleu) +
      rectangle(29, 12, 10, 38, 2, COULEURS_DES_METIERS.vertFonce) +
      forme("M41 20l7-2 8 31-7 2Z", COULEURS_DES_METIERS.orange) +
      rectangle(6, 50, 52, 6, 2, COULEURS_DES_METIERS.bois) +
      trait("M12 22h5M31 20h6", COULEURS_DES_METIERS.blanc, 2),
  },
  plantes: {
    nom: "Plantes",
    fond: FONDS_DES_METIERS.plantes,
    objet: COULEURS_DES_METIERS.vertFonce,
    dessin:
      forme("M32 38c-10-2-16-10-15-22 10 1 16 9 15 22Z", COULEURS_DES_METIERS.vert) +
      forme("M32 38c2-12 9-19 19-19 0 11-8 18-19 19Z", COULEURS_DES_METIERS.vertFonce) +
      trait("M32 38V26", COULEURS_DES_METIERS.vertFonce, 3) +
      forme("M18 38h28l-4 18a3 3 0 0 1-3 2H25a3 3 0 0 1-3-2Z", COULEURS_DES_METIERS.potEnTerre) +
      rectangle(16, 36, 32, 6, 2, COULEURS_DES_METIERS.rebordDuPot),
  },
  lumieres: {
    nom: "Lumières",
    fond: FONDS_DES_METIERS.lumieres,
    objet: COULEURS_DES_METIERS.jaune,
    dessin:
      rond(32, 26, 16, COULEURS_DES_METIERS.halo) +
      rond(32, 26, 12, COULEURS_DES_METIERS.jaune) +
      forme("M25 38h14l-2 8H27Z", COULEURS_DES_METIERS.jaune) +
      rectangle(26, 46, 12, 4, 1.5, COULEURS_DES_METIERS.clair) +
      rectangle(27, 51, 10, 4, 1.5, COULEURS_DES_METIERS.gris) +
      trait("M32 4v3M12 12l2 2M52 12l-2 2M6 28h3M55 28h3", COULEURS_DES_METIERS.halo, 2.6),
  },
  rangement: {
    nom: "Rangement",
    fond: FONDS_DES_METIERS.rangement,
    objet: COULEURS_DES_METIERS.bois,
    dessin:
      rectangle(22, 8, 5, 26, 2, COULEURS_DES_METIERS.rouge) +
      rectangle(29, 12, 5, 22, 2, COULEURS_DES_METIERS.bleu) +
      rectangle(36, 9, 5, 25, 2, COULEURS_DES_METIERS.vert) +
      forme("M8 28h48l-4 28H12Z", COULEURS_DES_METIERS.bois) +
      forme("M8 28h48l-6 8H14Z", COULEURS_DES_METIERS.rabatDeCarton) +
      rectangle(26, 40, 12, 4, 2, COULEURS_DES_METIERS.poigneeDuCarton),
  },
  tri: {
    nom: "Tri des déchets",
    fond: FONDS_DES_METIERS.triDesDechets,
    objet: COULEURS_DES_METIERS.vertFonce,
    dessin:
      rond(40, 11, 6, COULEURS_DES_METIERS.blanc) +
      rectangle(12, 16, 40, 6, 3, COULEURS_DES_METIERS.vertFonce) +
      forme("M15 24h34l-3 32a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3Z", COULEURS_DES_METIERS.vert) +
      trait("M25 32l7-6 7 6M32 26v20M25 46h14", COULEURS_DES_METIERS.blanc, 2.6),
  },
  taille: {
    nom: "Taille-crayons",
    fond: FONDS_DES_METIERS.tailleCrayons,
    objet: COULEURS_DES_METIERS.jaune,
    dessin:
      forme("M8 46 38 16l8 8-30 30-10 2Z", COULEURS_DES_METIERS.jaune) +
      forme("M8 46l8 8-10 2Z", COULEURS_DES_METIERS.peau) +
      forme("M6 56l2-6 4 4Z", COULEURS_DES_METIERS.encre) +
      rectangle(38, 30, 18, 22, 4, COULEURS_DES_METIERS.bleu) +
      rond(47, 41, 4, COULEURS_DES_METIERS.encre) +
      trait("M44 58c2-2 4-2 6 0", COULEURS_DES_METIERS.bois, 2),
  },
  ordinateurs: {
    nom: "Ordinateurs",
    fond: FONDS_DES_METIERS.ordinateurs,
    objet: COULEURS_DES_METIERS.encre,
    dessin:
      rectangle(12, 12, 40, 28, 4, COULEURS_DES_METIERS.encre) +
      rectangle(16, 16, 32, 20, 2, COULEURS_DES_METIERS.turquoise) +
      forme("M6 44h52l-4 8H10Z", COULEURS_DES_METIERS.gris) +
      rectangle(26, 44, 12, 3, 1.5, COULEURS_DES_METIERS.clair) +
      trait("M22 24h12M22 29h18", COULEURS_DES_METIERS.blanc, 2),
  },
  porte: {
    nom: "Porte",
    fond: FONDS_DES_METIERS.porte,
    objet: COULEURS_DES_METIERS.rouge,
    dessin:
      rectangle(14, 6, 36, 54, 4, COULEURS_DES_METIERS.bois) +
      forme("M18 10h20l6 4v42l-6 2H18Z", COULEURS_DES_METIERS.rouge) +
      rond(38, 34, 2.8, COULEURS_DES_METIERS.jaune) +
      rectangle(22, 16, 12, 12, 2, COULEURS_DES_METIERS.vitreDeLaPorte),
  },
  presences: {
    nom: "Présences",
    fond: FONDS_DES_METIERS.presences,
    objet: COULEURS_DES_METIERS.bois,
    dessin:
      rectangle(12, 8, 40, 50, 5, COULEURS_DES_METIERS.bois) +
      rectangle(16, 14, 32, 40, 3, COULEURS_DES_METIERS.blanc) +
      rectangle(24, 5, 16, 8, 3, COULEURS_DES_METIERS.gris) +
      trait("M20 24l3 3 5-6M20 36l3 3 5-6", COULEURS_DES_METIERS.vertFonce, 2.6) +
      trait("M32 25h11M32 37h11M20 47h23", COULEURS_DES_METIERS.clair, 2.6),
  },
  animaux: {
    nom: "Animaux",
    fond: FONDS_DES_METIERS.animaux,
    objet: COULEURS_DES_METIERS.papier,
    dessin:
      forme("M14 24h36c4 6 6 12 6 18 0 10-10 18-24 18S8 52 8 42c0-6 2-12 6-18Z", COULEURS_DES_METIERS.blanc) +
      forme("M10 38h44c0 12-10 20-22 20s-22-8-22-20Z", COULEURS_DES_METIERS.eau) +
      forme("M22 44c6-6 14-6 18 0-4 6-12 6-18 0Z", COULEURS_DES_METIERS.orange) +
      forme("M40 44l7-5v10Z", COULEURS_DES_METIERS.orange) +
      rond(26, 43, 1.3, COULEURS_DES_METIERS.encre) +
      rectangle(12, 20, 40, 5, 2.5, COULEURS_DES_METIERS.clair),
  },
  recre: {
    nom: "Matériel de récré",
    fond: FONDS_DES_METIERS.materielDeRecre,
    objet: COULEURS_DES_METIERS.rouge,
    dessin:
      rond(22, 38, 13, COULEURS_DES_METIERS.rouge) +
      trait("M10 36c8 4 16 4 24 0M14 28c5 6 5 14 0 20", COULEURS_DES_METIERS.blanc, 2.4) +
      forme("M44 20l9 36H35Z", COULEURS_DES_METIERS.orange) +
      trait("M40 36h8M38 46h12", COULEURS_DES_METIERS.blanc, 3) +
      rectangle(32, 54, 24, 4, 2, COULEURS_DES_METIERS.orange),
  },
};

/** L'image qui remplace d'office chaque pictogramme des six métiers du départ : pictogramme → identifiant de l'image.
 *  @type {Object<string, string>} */
const IMAGE_DU_PICTOGRAMME = {
  distrib: "distrib",
  panier: "ramass",
  rang: "rang",
  gomme: "effaceur",
  lettre: "facteur",
  calendrier: "date",
};

/** L'identifiant de l'image d'un métier d'après son champ « icone » : « metier-meteo » → « meteo », un ancien pictogramme
   des métiers du départ → son image, tout autre pictogramme → null (il garde son dessin au trait).
   @param {string} icone @returns {string|null} */
function imageDuMetier(icone) {
  if (String(icone).startsWith("metier-")) {
    const identifiant = icone.slice("metier-".length);
    return METIERS_ILLUSTRES[identifiant] ? identifiant : null;
  }
  return IMAGE_DU_PICTOGRAMME[icone] || null;
}

/** L'icône d'un métier, prête à poser dans la page : son image (tuile illustrée) ou, à défaut, son pictogramme au trait.
   @param {string} icone le champ « icone » du métier @param {string} [classe] classe de la tuile @returns {MorceauHtml} */
function iconeDuMetier(icone, classe = "") {
  const identifiant = imageDuMetier(icone);
  return identifiant ? tuileIllustree(METIERS_ILLUSTRES[identifiant], classe) : svg(icone);
}

/** La clé sous laquelle un métier est choisi dans la palette de l'éditeur : « metier-… » pour une image (un ancien
   pictogramme des six métiers du départ compte comme son image), le nom du pictogramme sinon.
   @param {string} icone @returns {string} */
function cleDeLIcone(icone) {
  const identifiant = imageDuMetier(icone);
  return identifiant ? "metier-" + identifiant : icone;
}

/** Les identifiants (« metier-… ») des dix-huit images, dans l'ordre de la palette de l'éditeur. @returns {string[]} */
function imagesDesMetiers() {
  return Object.keys(METIERS_ILLUSTRES).map(identifiant => "metier-" + identifiant);
}

export { METIERS_ILLUSTRES, IMAGE_DU_PICTOGRAMME, imageDuMetier, iconeDuMetier, cleDeLIcone, imagesDesMetiers };

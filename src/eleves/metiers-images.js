/* =====================================================================
   IMAGES DES MÉTIERS de la classe (3 décembre 2026, demande du 2 décembre) : dix-huit images dessinées en code, à la place des pictogrammes au trait.
   · même gabarit que les icônes illustrées des outils (coeur/icones-illustrees.js) : tuile arrondie, grille de 64, un
     objet à plat en plusieurs couleurs, sans contour, sur un fond qui lui est propre ; l'objet se détache de son fond
     par un rapport de contraste d'au moins 3 (vérifié par tests/metiers_images.py) ;
   · le distributeur est dessiné sans main (choix retenu) : trois feuilles en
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
import { svg } from "../coeur/icones.js";
import { tuileIllustree } from "../coeur/icones-illustrees.js";

/** La palette des icônes illustrées de Glacis (ILLU_K), pour que les métiers aient les mêmes couleurs que le reste. */
const PALETTE = {
  encre: "#27323d",
  papier: "#fffdf9",
  rouge: "#ef5148",
  orange: "#f6902c",
  jaune: "#fbc531",
  vert: "#35b06a",
  vertFonce: "#1f9a58",
  turquoise: "#1fb5a8",
  bleu: "#2f80e8",
  indigo: "#5a63d8",
  violet: "#8f5cd6",
  rose: "#ea5b9c",
  gris: "#8a95a2",
  clair: "#dde3ea",
  bois: "#b9763a",
  ardoise: "#2e5e4e",
};

/* ----- petites aides de dessin (les mêmes que illuRond, illuRect, illuTrait dans Glacis) ----- */
/** Un disque. */
const rond = (x, y, rayon, teinte) => `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${teinte}"/>`;
/** Un rectangle aux coins arrondis. */
const rectangle = (x, y, largeur, hauteur, arrondi, teinte) =>
  `<rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" rx="${arrondi}" fill="${teinte}"/>`;
/** Une forme pleine donnée par son tracé. */
const forme = (trace, teinte) => `<path d="${trace}" fill="${teinte}"/>`;
/** Un trait arrondi. */
const trait = (trace, teinte, epaisseur) =>
  `<path d="${trace}" fill="none" stroke="${teinte}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Un dessin tourné d'un angle (en degrés) autour du point (x, y). */
const tourne = (angle, x, y, dessinSvg) => `<g transform="rotate(${angle} ${x} ${y})">${dessinSvg}</g>`;
/** Un personnage simple (tête et buste arrondi), centré en x, les pieds hors du cadre. */
const personnage = (x, tete, teinte, peau = "#f2c29b") =>
  rond(x, tete, 6.5, peau) + forme(`M${x - 10} 64V${tete + 18}a10 10 0 0 1 20 0V64Z`, teinte);

/** Les images des métiers : identifiant → { nom, fond, objet, dessin }. */
const METIERS_ILLUSTRES = {
  /* ----- les six métiers proposés au départ ----- */
  distrib: {
    nom: "Distributeurs",
    fond: ["#4a88de", "#3a74cc"],
    objet: PALETTE.papier,
    /* trois feuilles en éventail, comme quand on les distribue (sans main, elle était bizarre) */
    dessin:
      tourne(-22, 32, 58, rectangle(19, 12, 26, 34, 3, PALETTE.jaune)) +
      tourne(22, 32, 58, rectangle(19, 12, 26, 34, 3, "#9fe0bd")) +
      rectangle(19, 10, 26, 36, 3, "#ffffff") +
      trait("M24 19h16M24 25h16M24 31h16M24 37h10", PALETTE.bleu, 2.2),
  },
  ramass: {
    nom: "Ramasseurs",
    fond: ["#fffaea", "#fff1b8"],
    objet: PALETTE.bleu,
    dessin:
      rectangle(19, 10, 9, 26, 2, PALETTE.rouge) +
      rectangle(29, 8, 9, 28, 2, PALETTE.vert) +
      rectangle(39, 12, 8, 24, 2, PALETTE.violet) +
      forme("M10 30h44l-5 26a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3Z", PALETTE.bleu) +
      trait("M17 40h30M19 48h26", "#ffffff", 2.4),
  },
  rang: {
    nom: "Chefs de rang",
    fond: ["#f7fdf9", "#e4f6ea"],
    objet: PALETTE.rouge,
    dessin:
      personnage(48, 32, PALETTE.indigo) +
      personnage(32, 30, PALETTE.vertFonce) +
      personnage(15, 26, PALETTE.rouge) +
      trait("M22 37V8", PALETTE.encre, 2.4) +
      forme("M22 8h14l-4 5 4 5H22Z", PALETTE.jaune),
  },
  effaceur: {
    nom: "Effaceur du tableau",
    fond: ["#fff0e0", "#f8cf9f"],
    objet: PALETTE.ardoise,
    dessin:
      rectangle(6, 10, 52, 36, 4, PALETTE.bois) +
      rectangle(10, 14, 44, 28, 2, PALETTE.ardoise) +
      trait("M16 22c6-4 10 4 16 0s10-4 14 0", "#ffffff", 2.4) +
      trait("M16 32c4-2 7 2 11 0", "#ffffff", 2.4) +
      rectangle(30, 30, 22, 12, 3, PALETTE.bleu) +
      rectangle(30, 38, 22, 5, 2, PALETTE.gris) +
      rectangle(18, 50, 28, 4, 2, PALETTE.bois),
  },
  facteur: {
    nom: "Facteurs",
    fond: ["#7a7ee0", "#5a5fc8"],
    objet: PALETTE.papier,
    dessin:
      rectangle(8, 16, 48, 32, 5, "#ffffff") +
      trait("M10 19l22 16 22-16", PALETTE.clair, 3) +
      rectangle(41, 21, 10, 11, 2, PALETTE.rouge) +
      trait("M14 40h14M14 44h9", PALETTE.gris, 2),
  },
  date: {
    nom: "Date",
    fond: ["#ffffff", "#f1f3f7"],
    objet: PALETTE.rouge,
    dessin:
      rectangle(10, 10, 44, 46, 7, "#ffffff") +
      forme("M10 17a7 7 0 0 1 7-7h30a7 7 0 0 1 7 7v7H10Z", PALETTE.rouge) +
      rectangle(20, 6, 4, 10, 2, PALETTE.encre) +
      rectangle(40, 6, 4, 10, 2, PALETTE.encre) +
      `<text x="32" y="49" font-size="24" font-weight="700" text-anchor="middle" fill="${PALETTE.encre}">3</text>`,
  },

  /* ----- d'autres métiers courants, pour la palette ----- */
  meteo: {
    nom: "Météo",
    fond: ["#2b66c8", "#2459b0"],
    objet: PALETTE.jaune,
    dessin:
      rond(26, 26, 13, PALETTE.jaune) +
      trait("M26 6v4M8 26h4M13 13l3 3M39 13l-3 3", PALETTE.jaune, 3) +
      forme("M18 52a10 10 0 0 1 2-20 13 13 0 0 1 25 3 9 9 0 0 1 1 17Z", "#ffffff"),
  },
  bibliotheque: {
    nom: "Bibliothèque",
    fond: ["#fffcf5", "#fbefd9"],
    objet: PALETTE.rouge,
    dessin:
      rectangle(10, 14, 9, 36, 2, PALETTE.rouge) +
      rectangle(20, 18, 8, 32, 2, PALETTE.bleu) +
      rectangle(29, 12, 10, 38, 2, PALETTE.vertFonce) +
      forme("M41 20l7-2 8 31-7 2Z", PALETTE.orange) +
      rectangle(6, 50, 52, 6, 2, PALETTE.bois) +
      trait("M12 22h5M31 20h6", "#ffffff", 2),
  },
  plantes: {
    nom: "Plantes",
    fond: ["#f8fdf5", "#e8f6df"],
    objet: PALETTE.vertFonce,
    dessin:
      forme("M32 38c-10-2-16-10-15-22 10 1 16 9 15 22Z", PALETTE.vert) +
      forme("M32 38c2-12 9-19 19-19 0 11-8 18-19 19Z", PALETTE.vertFonce) +
      trait("M32 38V26", PALETTE.vertFonce, 3) +
      forme("M18 38h28l-4 18a3 3 0 0 1-3 2H25a3 3 0 0 1-3-2Z", "#c8643b") +
      rectangle(16, 36, 32, 6, 2, "#a84e2c"),
  },
  lumieres: {
    nom: "Lumières",
    fond: ["#34406b", "#1f2747"],
    objet: PALETTE.jaune,
    dessin:
      rond(32, 26, 16, "#fff1a8") +
      rond(32, 26, 12, PALETTE.jaune) +
      forme("M25 38h14l-2 8H27Z", PALETTE.jaune) +
      rectangle(26, 46, 12, 4, 1.5, PALETTE.clair) +
      rectangle(27, 51, 10, 4, 1.5, PALETTE.gris) +
      trait("M32 4v3M12 12l2 2M52 12l-2 2M6 28h3M55 28h3", "#fff1a8", 2.6),
  },
  rangement: {
    nom: "Rangement",
    fond: ["#faf6ff", "#efe6fd"],
    objet: PALETTE.bois,
    dessin:
      rectangle(22, 8, 5, 26, 2, PALETTE.rouge) +
      rectangle(29, 12, 5, 22, 2, PALETTE.bleu) +
      rectangle(36, 9, 5, 25, 2, PALETTE.vert) +
      forme("M8 28h48l-4 28H12Z", PALETTE.bois) +
      forme("M8 28h48l-6 8H14Z", "#d49158") +
      rectangle(26, 40, 12, 4, 2, "#8a5528"),
  },
  tri: {
    nom: "Tri des déchets",
    fond: ["#fffef5", "#fff6cc"],
    objet: PALETTE.vertFonce,
    dessin:
      rond(40, 11, 6, "#ffffff") +
      rectangle(12, 16, 40, 6, 3, PALETTE.vertFonce) +
      forme("M15 24h34l-3 32a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3Z", PALETTE.vert) +
      trait("M25 32l7-6 7 6M32 26v20M25 46h14", "#ffffff", 2.6),
  },
  taille: {
    nom: "Taille-crayons",
    fond: ["#7a55c8", "#5d3fa8"],
    objet: PALETTE.jaune,
    dessin:
      forme("M8 46 38 16l8 8-30 30-10 2Z", PALETTE.jaune) +
      forme("M8 46l8 8-10 2Z", "#f2c29b") +
      forme("M6 56l2-6 4 4Z", PALETTE.encre) +
      rectangle(38, 30, 18, 22, 4, PALETTE.bleu) +
      rond(47, 41, 4, PALETTE.encre) +
      trait("M44 58c2-2 4-2 6 0", PALETTE.bois, 2),
  },
  ordinateurs: {
    nom: "Ordinateurs",
    fond: ["#e8ecff", "#bcc6f8"],
    objet: PALETTE.encre,
    dessin:
      rectangle(12, 12, 40, 28, 4, PALETTE.encre) +
      rectangle(16, 16, 32, 20, 2, PALETTE.turquoise) +
      forme("M6 44h52l-4 8H10Z", PALETTE.gris) +
      rectangle(26, 44, 12, 3, 1.5, PALETTE.clair) +
      trait("M22 24h12M22 29h18", "#ffffff", 2),
  },
  porte: {
    nom: "Porte",
    fond: ["#fffbf2", "#fff0d0"],
    objet: PALETTE.rouge,
    dessin:
      rectangle(14, 6, 36, 54, 4, PALETTE.bois) +
      forme("M18 10h20l6 4v42l-6 2H18Z", PALETTE.rouge) +
      rond(38, 34, 2.8, PALETTE.jaune) +
      rectangle(22, 16, 12, 12, 2, "#ffb3a8"),
  },
  presences: {
    nom: "Présences",
    fond: ["#f4fcfa", "#dff5f0"],
    objet: PALETTE.bois,
    dessin:
      rectangle(12, 8, 40, 50, 5, PALETTE.bois) +
      rectangle(16, 14, 32, 40, 3, "#ffffff") +
      rectangle(24, 5, 16, 8, 3, PALETTE.gris) +
      trait("M20 24l3 3 5-6M20 36l3 3 5-6", PALETTE.vertFonce, 2.6) +
      trait("M32 25h11M32 37h11M20 47h23", PALETTE.clair, 2.6),
  },
  animaux: {
    nom: "Animaux",
    fond: ["#2aa0b0", "#1b8090"],
    objet: PALETTE.papier,
    dessin:
      forme("M14 24h36c4 6 6 12 6 18 0 10-10 18-24 18S8 52 8 42c0-6 2-12 6-18Z", "#ffffff") +
      forme("M10 38h44c0 12-10 20-22 20s-22-8-22-20Z", "#8fd0f5") +
      forme("M22 44c6-6 14-6 18 0-4 6-12 6-18 0Z", PALETTE.orange) +
      forme("M40 44l7-5v10Z", PALETTE.orange) +
      rond(26, 43, 1.3, PALETTE.encre) +
      rectangle(12, 20, 40, 5, 2.5, PALETTE.clair),
  },
  recre: {
    nom: "Matériel de récré",
    fond: ["#f6fdf5", "#e3f8e2"],
    objet: PALETTE.rouge,
    dessin:
      rond(22, 38, 13, PALETTE.rouge) +
      trait("M10 36c8 4 16 4 24 0M14 28c5 6 5 14 0 20", "#ffffff", 2.4) +
      forme("M44 20l9 36H35Z", PALETTE.orange) +
      trait("M40 36h8M38 46h12", "#ffffff", 3) +
      rectangle(32, 54, 24, 4, 2, PALETTE.orange),
  },
};

/** L'image qui remplace d'office chaque pictogramme des six métiers du départ : pictogramme → identifiant de l'image. */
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
   @param {string} icone le champ « icone » du métier @param {string} [classe] classe de la tuile @returns {string} */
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

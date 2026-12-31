/* =====================================================================
   IMAGES DES MÉTIERS de la classe : dix-huit images dessinées en code, à la place des pictogrammes au trait.
   · le trait d'encre et les crayons de la gamme des icônes (coeur/icones-gamme.js), sur une grille de 64 ;
   · une forme réservée aux métiers : la gommette ronde, au bord blanc et au fond pastel. Les outils sont carrés, sur une
     page de cahier : dans le widget de l'Accueil, un métier ne se prend pas pour un bouton d'outil ;
   · l'encre se détache de chaque pastel par un rapport de contraste d'au moins 3 (tests/logique/gamme-des-icones.test.js).
   Chaque entrée de METIERS_ILLUSTRES : { nom, fond: le pastel de la gommette, dessin: le SVG }.
   =====================================================================
   Couche : élèves (eleves/), données. Emploie coeur/icones-gamme.js et coeur/icones.js ; employé par
   eleves/metiers.js (panneau, éditeur) et journee/widgets-classe.js (widget Métiers).
   Données : aucune (un métier garde son champ « icone » : un pictogramme d'avant ou l'identifiant d'une image « metier-… »).
   Accroches : aucune.
   Pourquoi ainsi : un métier enregistré avec un ancien pictogramme continue de s'afficher ; les six pictogrammes des
   métiers du départ montrent d'office leur image (IMAGE_DU_PICTOGRAMME). Ces images n'entrent pas dans
   ICONES_ILLUSTREES : cette liste est celle du dock et d'Explorer. */
import {
  aplatSansTrait,
  CRAYONS,
  dessinReduit,
  dessinTourne,
  disqueCerne,
  formeCernee,
  PAPIER_DES_ICONES,
  pointPlein,
  rectangleCerne,
  traitDEncre,
} from "../coeur/icones-gamme.js";
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";

/** Les pastels des gommettes : les crayons de la gamme, très clairs. */
const PASTELS = Object.freeze({
  ciel: "#cfe2fd",
  miel: "#fde3a6",
  sauge: "#c5e6cd",
  corail: "#fbcdc6",
  lilas: "#ddd0f4",
});

/** Une image de métier : son nom, le pastel de sa gommette, son dessin SVG.
 *  @typedef {{nom: string, fond: string, dessin: string}} ImageDeMetier */

/** Les images des métiers : identifiant → { nom, fond, dessin }.
 *  @type {Object<string, ImageDeMetier>} */
const METIERS_ILLUSTRES = {
  /* ----- les six métiers proposés au départ ----- */
  /* trois feuilles en éventail, sans main */
  distrib: {
    nom: "Distributeurs",
    fond: PASTELS.ciel,
    dessin:
      dessinTourne(
        -20,
        32,
        58,
        rectangleCerne(20, 13, 24, 33, 3.5, CRAYONS.miel) +
          `</g><g transform="rotate(20 32 58)">` +
          rectangleCerne(20, 13, 24, 33, 3.5, CRAYONS.sauge)
      ) +
      rectangleCerne(19.5, 10, 25, 36, 3.5) +
      traitDEncre("M25.5 19.5h13M25.5 27h13M25.5 34.5h7"),
  },
  ramass: {
    nom: "Ramasseurs",
    fond: PASTELS.miel,
    dessin:
      rectangleCerne(18, 13, 9, 24, 2, CRAYONS.corail) +
      rectangleCerne(28, 9, 9, 28, 2, CRAYONS.miel) +
      rectangleCerne(38, 14, 8.5, 23, 2, CRAYONS.sauge) +
      formeCernee("M9.5 31h45l-4.5 20a4 4 0 0 1-3.9 3H17.9a4 4 0 0 1-3.9-3Z", CRAYONS.ciel) +
      traitDEncre("M22 39.5l1.5 7M32 39.5v7M42 39.5l-1.5 7", 2.3),
  },
  rang: {
    nom: "Chefs de rang",
    fond: PASTELS.lilas,
    dessin:
      traitDEncre("M23 32V8.5") +
      formeCernee("M23 9h15l-4 5 4 5H23Z", CRAYONS.miel) +
      formeCernee("M43 54v-6.5a7 7 0 0 1 14 0V54Z", CRAYONS.sauge) +
      disqueCerne(50, 33.5, 5.2, CRAYONS.sauge) +
      formeCernee("M26 54v-7.5a7.5 7.5 0 0 1 15 0V54Z", CRAYONS.ciel) +
      disqueCerne(33.5, 31.5, 5.5, CRAYONS.ciel) +
      formeCernee("M7.5 54V45a8.5 8.5 0 0 1 17 0v9Z", CRAYONS.corail) +
      disqueCerne(16, 28.5, 6.3, CRAYONS.corail),
  },
  effaceur: {
    nom: "Effaceur du tableau",
    fond: PASTELS.miel,
    dessin:
      rectangleCerne(8.5, 10.5, 47, 34, 4.5, CRAYONS.sauge) +
      traitDEncre("M16 21q4-6 8 0t8 0 8 0", 2.7, PAPIER_DES_ICONES) +
      traitDEncre("M15.5 53.5h33") +
      dessinTourne(
        -10,
        42,
        38,
        rectangleCerne(29, 31, 24, 8.5, 3, CRAYONS.miel) + rectangleCerne(29, 39.5, 24, 6, 2, PAPIER_DES_ICONES)
      ),
  },
  facteur: {
    nom: "Facteurs",
    fond: PASTELS.corail,
    dessin:
      rectangleCerne(8.5, 15, 47, 34, 5) +
      traitDEncre("M10.5 18.5 29.6 33a4 4 0 0 0 4.8 0L53.5 18.5") +
      formeCernee("M32 42.5c-6-3.7-5.5-9.5-2-9.5 1.3 0 2 1.3 2 1.3s.7-1.3 2-1.3c3.5 0 4 5.8-2 9.5Z", CRAYONS.corail, 2),
  },
  date: {
    nom: "Date",
    fond: PASTELS.ciel,
    dessin:
      rectangleCerne(10, 12, 44, 42, 6) +
      formeCernee("M10 25V18a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v7Z", CRAYONS.corail) +
      traitDEncre("M21 8.5V15M43 8.5V15", 3.2) +
      [18.5, 27.5, 36.5, 45.5].map(abscisse => pointPlein(abscisse, 33, 2.3)).join("") +
      [18.5, 36.5, 45.5].map(abscisse => pointPlein(abscisse, 45, 2.3)).join("") +
      disqueCerne(27.5, 45, 5, CRAYONS.miel, 2.3),
  },

  /* ----- d'autres métiers courants, pour la palette ----- */
  meteo: {
    nom: "Météo",
    fond: PASTELS.lilas,
    dessin:
      disqueCerne(24.5, 24.5, 9.5, CRAYONS.miel) +
      traitDEncre("M24.5 10V7.5M10 24.5H7.5M14.2 14.2l-1.8-1.8M34.8 14.2l1.8-1.8M14.2 34.8l-1.8 1.8") +
      formeCernee("M22.5 52.5a9 9 0 0 1-.5-18 12.5 12.5 0 0 1 23.8 1.5A8.4 8.4 0 0 1 46.5 52.5Z", CRAYONS.ciel),
  },
  bibliotheque: {
    nom: "Bibliothèque",
    fond: PASTELS.sauge,
    dessin:
      rectangleCerne(10, 13, 10, 38, 2, CRAYONS.corail) +
      rectangleCerne(20, 19, 9, 32, 2, CRAYONS.ciel) +
      rectangleCerne(29, 11, 10, 40, 2, CRAYONS.sauge) +
      formeCernee("M41 20.5l8-2.2 8 30.2-8 2.2Z", CRAYONS.miel) +
      traitDEncre("M10 21h10M29 19h10M29 43h10", 2.2) +
      traitDEncre("M7 52.5h50", 3.2),
  },
  plantes: {
    nom: "Plantes",
    fond: PASTELS.miel,
    dessin:
      traitDEncre("M32 38V25") +
      formeCernee("M32 33C21 32 14.5 25 14.5 13 25.5 13.5 32 21 32 33Z", CRAYONS.sauge) +
      formeCernee("M32 30c.5-9.5 7-15.5 17-15.5C49 24 42.5 30 32 30Z", CRAYONS.sauge) +
      formeCernee("M20 43.5h24l-2.7 9a2.5 2.5 0 0 1-2.4 1.8H25.1a2.5 2.5 0 0 1-2.4-1.8Z", CRAYONS.corail) +
      rectangleCerne(16.5, 36.5, 31, 7, 2.5, CRAYONS.corail),
  },
  lumieres: {
    nom: "Lumières",
    fond: PASTELS.ciel,
    dessin:
      formeCernee("M26 43c0-4-1.5-5.5-3.5-7.8a13 13 0 1 1 19 0C39.5 37.5 38 39 38 43Z", CRAYONS.miel) +
      traitDEncre("M29 29.5l3 3 3-3M32 32.5V43", 2.2) +
      rectangleCerne(26, 43, 12, 6, 2, CRAYONS.ciel) +
      traitDEncre("M29.5 54h5M32 8.5V7M13 14l-2-1.5M51 14l2-1.5M11 29H8.5M53 29h2.5"),
  },
  rangement: {
    nom: "Rangement",
    fond: PASTELS.lilas,
    dessin:
      rectangleCerne(17, 14, 7.5, 18, 2, CRAYONS.ciel) +
      disqueCerne(33, 23, 7, CRAYONS.corail) +
      formeCernee("M42 32V17l4-6 4 6v15Z", CRAYONS.miel) +
      formeCernee("M10 31h44v18.5a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5Z", PAPIER_DES_ICONES) +
      traitDEncre("M10 38.5h44") +
      traitDEncre("M26.5 46.5h11", 3),
  },
  tri: {
    nom: "Tri des déchets",
    fond: PASTELS.corail,
    dessin:
      formeCernee("M15 21h34l-3 29.5a4 4 0 0 1-4 3.5H22a4 4 0 0 1-4-3.5Z", CRAYONS.sauge) +
      rectangleCerne(11, 14, 42, 7, 3, CRAYONS.sauge) +
      traitDEncre("M26.5 14v-2.5a2.5 2.5 0 0 1 2.5-2.5h6a2.5 2.5 0 0 1 2.5 2.5V14") +
      traitDEncre(
        "M24.5 36a8 8 0 0 1 14-3.5M39.5 38.5a8 8 0 0 1-14 3.5M39.5 28.5v4.5H35M24.5 46v-4.5H29",
        2.6,
        PAPIER_DES_ICONES
      ),
  },
  taille: {
    nom: "Taille-crayons",
    fond: PASTELS.sauge,
    dessin:
      dessinTourne(
        -45,
        32,
        32,
        rectangleCerne(26, 27, 31, 10, 1.5, CRAYONS.miel) +
          formeCernee("M26 27 13 32l13 5Z", PAPIER_DES_ICONES) +
          traitDEncre("M51 27v10", 2.2)
      ) +
      formeCernee("M10 35.5h17a3 3 0 0 1 3 3V51a3 3 0 0 1-3 3H10Z", CRAYONS.ciel) +
      disqueCerne(20, 44.7, 4, PAPIER_DES_ICONES, 2.2) +
      pointPlein(20, 44.7, 1.2) +
      traitDEncre("M37 53q4-6 8 0t8 0", 2.5, CRAYONS.corail),
  },
  ordinateurs: {
    nom: "Ordinateurs",
    fond: PASTELS.miel,
    dessin:
      rectangleCerne(13, 12, 38, 28, 4, CRAYONS.ciel) +
      traitDEncre("M21 21.5h14M21 29h9") +
      formeCernee("M8.5 46h47l-2.5 5a4 4 0 0 1-3.6 2.3H14.6A4 4 0 0 1 11 51Z", PAPIER_DES_ICONES) +
      traitDEncre("M28 46h8", 3),
  },
  porte: {
    nom: "Porte",
    fond: PASTELS.sauge,
    dessin:
      traitDEncre("M9 54h46", 3) +
      formeCernee("M16 54V13a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4v41Z", PAPIER_DES_ICONES) +
      formeCernee("M21.5 54V14.5h21V54Z", CRAYONS.corail) +
      rectangleCerne(27, 20, 10, 10, 2, CRAYONS.ciel, 2.3) +
      pointPlein(38, 38, 2.3, CRAYONS.miel),
  },
  presences: {
    nom: "Présences",
    fond: PASTELS.corail,
    dessin:
      rectangleCerne(12, 13, 40, 41.5, 5) +
      rectangleCerne(23, 8.5, 18, 9, 3, CRAYONS.miel) +
      traitDEncre("M19 28l3 3 5-6M19 41l3 3 5-6", 3, CRAYONS.sauge) +
      traitDEncre("M33 28.5h12M33 41.5h12"),
  },
  animaux: {
    nom: "Animaux",
    fond: PASTELS.lilas,
    dessin:
      formeCernee(
        "M17 13h30M19 13c0 4-10 9-10 21.5C9 46.5 17 53.5 24 53.5h16c7 0 15-7 15-19C55 22 45 17 45 13",
        PAPIER_DES_ICONES
      ) +
      aplatSansTrait("M10.5 30h43c1.5 12-5.5 22-13.5 22.2H24C16 52 9 42 10.5 30Z", CRAYONS.ciel) +
      traitDEncre("M10.5 30h43") +
      formeCernee("M22 41c4-6 12-6 16 0-4 6-12 6-16 0ZM38 41l6-4.5v9Z", CRAYONS.corail, 2.3) +
      pointPlein(27, 40, 1.4),
  },
  recre: {
    nom: "Matériel de récré",
    fond: PASTELS.ciel,
    dessin:
      formeCernee("M31 53.5 41 14.5a2.7 2.7 0 0 1 5 0L56 53.5Z", CRAYONS.corail) +
      traitDEncre("M37.5 28.5h12M34.5 40h18", 4, PAPIER_DES_ICONES) +
      traitDEncre("M31 53.5 41 14.5a2.7 2.7 0 0 1 5 0L56 53.5Z") +
      disqueCerne(18.5, 42, 11.5, CRAYONS.miel) +
      traitDEncre("M7.5 39c7 1 14 5 17 12.5M13 32c4.5 6 11 8.5 17 8", 2.2),
  },
};

/** La gommette d'un métier : un bord blanc, un fond pastel, le dessin au milieu. @param {ImageDeMetier} image @returns {MorceauHtml} */
function gommette(image) {
  const dessinHtml =
    pointPlein(32, 32, 32, couleurDeCharte("blanc")) +
    pointPlein(32, 32, 29, image.fond) +
    dessinReduit(0.8, 32, 32, image.dessin);
  return html`<span class="gommetteDeMetier"><svg viewBox="0 0 64 64" aria-hidden="true">${html.brut(dessinHtml)}</svg></span>`;
}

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

/** L'icône d'un métier, prête à poser dans la page : sa gommette ou, à défaut, son pictogramme au trait.
   @param {string} icone le champ « icone » du métier @returns {MorceauHtml} */
function iconeDuMetier(icone) {
  const identifiant = imageDuMetier(icone);
  return identifiant ? gommette(METIERS_ILLUSTRES[identifiant]) : svg(icone);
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

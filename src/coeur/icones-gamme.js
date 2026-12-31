/* LA GAMME DES ICÔNES ILLUSTRÉES : ce qu'elles ont toutes en commun, écrit une seule fois.
   · une feuille : la page de cahier Seyès de l'icône de Glacis (papier crème, réglure bleue, marge rouge, reflet en
     biais) ; les essentielles ont en plus un dos de cahier de leur couleur ;
   · un trait : l'encre bleue, épaisse de 2,5 sur une grille de 64, bouts et angles ronds ;
   · cinq crayons de couleur (corail, miel, sauge, ciel, lilas) et le papier pour remplir.
   Les dessins sont dans icones-illustrees.js (fonctions et outils), dans les outils qui ont le leur, et dans
   eleves/metiers-images.js ; les couvertures colorées des applis sont dans atelier-applis/<appli>/icone.svg.
   Couche : socle (coeur/). Emploie page.js (esc) ; employé par les modules qui dessinent une icône.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : des fonctions de dessin qui ne reçoivent que des nombres et une couleur ; un dessin neuf écrit avec
     elles est d'office de la même famille que les autres. */
import { esc } from "./page.js";

/** L'encre des traits : le bleu de la marque. */
const ENCRE_DES_ICONES = "#2f4fa8";
/** Le blanc chaud de la page. */
const PAPIER_DES_ICONES = "#fffdf7";
/** Les cinq crayons de couleur de la gamme. */
const CRAYONS = Object.freeze({
  corail: "#ea6a5e",
  miel: "#f6b93f",
  sauge: "#459a66",
  ciel: "#a9cdfb",
  lilas: "#a78bdc",
});
/** La page de cahier : le dégradé du papier, les lignes, la marge et le reflet. */
const PAGE_DE_CAHIER = Object.freeze({
  haut: PAPIER_DES_ICONES,
  bas: "#f1ede2",
  ligne: "#8fa8e8",
  marge: "#e06b7a",
  reflet: "#9fd8ff",
  lumiereDuDos: "#ffffff",
});
/** L'épaisseur ordinaire du trait, sur la grille de 64. */
const EPAISSEUR = 2.5;
const BOUTS_RONDS = 'stroke-linecap="round" stroke-linejoin="round"';

/** Un trait d'encre, sans remplissage. @param {string} trace @param {number} [epaisseur] @param {string} [teinte] */
const traitDEncre = (trace, epaisseur = EPAISSEUR, teinte = ENCRE_DES_ICONES) =>
  `<path d="${trace}" fill="none" stroke="${teinte}" stroke-width="${epaisseur}" ${BOUTS_RONDS}/>`;
/** Une forme fermée, remplie et cernée d'encre. @param {string} trace @param {string} teinte @param {number} [epaisseur] */
const formeCernee = (trace, teinte, epaisseur = EPAISSEUR) =>
  `<path d="${trace}" fill="${teinte}" stroke="${ENCRE_DES_ICONES}" stroke-width="${epaisseur}" ${BOUTS_RONDS}/>`;
/** Une surface de couleur, sans contour. @param {string} trace @param {string} teinte */
const aplatSansTrait = (trace, teinte) => `<path d="${trace}" fill="${teinte}"/>`;
/** Un rectangle cerné d'encre.
 *  @param {number} x @param {number} y @param {number} largeur @param {number} hauteur @param {number} arrondi
 *  @param {string} [teinte] @param {number} [epaisseur] */
const rectangleCerne = (x, y, largeur, hauteur, arrondi, teinte = PAPIER_DES_ICONES, epaisseur = EPAISSEUR) =>
  `<rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" rx="${arrondi}" fill="${teinte}" stroke="${ENCRE_DES_ICONES}" stroke-width="${epaisseur}"/>`;
/** Un disque cerné d'encre.
 *  @param {number} x @param {number} y @param {number} rayon @param {string} [teinte] @param {number} [epaisseur] */
const disqueCerne = (x, y, rayon, teinte = PAPIER_DES_ICONES, epaisseur = EPAISSEUR) =>
  `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${teinte}" stroke="${ENCRE_DES_ICONES}" stroke-width="${epaisseur}"/>`;
/** Un point plein, sans contour. @param {number} x @param {number} y @param {number} rayon @param {string} [teinte] */
const pointPlein = (x, y, rayon, teinte = ENCRE_DES_ICONES) =>
  `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${teinte}"/>`;
/** Un nombre écrit à l'encre, centré sur x. @param {number} x @param {number} y @param {number|string} texte @param {number} corps */
const nombreALEncre = (x, y, texte, corps) =>
  `<text x="${x}" y="${y}" font-size="${corps}" font-weight="700" text-anchor="middle" fill="${ENCRE_DES_ICONES}">${esc(texte)}</text>`;
/** Les repères d'un cadran : des traits entre deux rayons, répartis sur le tour.
 *  @param {number} centreX @param {number} centreY @param {number} rayonInterieur @param {number} rayonExterieur
 *  @param {number} combien @param {number} epaisseur */
const reperesDuCadran = (centreX, centreY, rayonInterieur, rayonExterieur, combien, epaisseur) =>
  traitDEncre(
    Array.from({ length: combien }, (_, i) => {
      const angle = (i * 2 * Math.PI) / combien;
      const position = (/** @type {number} */ rayon) =>
        `${(centreX + Math.sin(angle) * rayon).toFixed(1)} ${(centreY - Math.cos(angle) * rayon).toFixed(1)}`;
      return `M${position(rayonInterieur)}L${position(rayonExterieur)}`;
    }).join(""),
    epaisseur
  );
/** Un dessin tourné d'un angle (en degrés) autour d'un point.
 *  @param {number} angle @param {number} x @param {number} y @param {string} dessin */
const dessinTourne = (angle, x, y, dessin) => `<g transform="rotate(${angle} ${x} ${y})">${dessin}</g>`;
/** Un dessin rapetissé, son centre posé en (x, y). @param {number} echelle @param {number} x @param {number} y @param {string} dessin */
const dessinReduit = (echelle, x, y, dessin) =>
  `<g transform="translate(${x} ${y}) scale(${echelle}) translate(-32 -32)">${dessin}</g>`;

/** La réglure Seyès, la marge et le reflet, sans le papier (posé par la feuille de style, en dégradé). Les lignes fines
 *  ont leur classe : elles s'effacent sur une petite tuile, où elles griseraient la page (styles/design-fenetres.css). */
const REGLURE =
  `<path d="M0 11H64M0 25H64M0 39H64M0 53H64" stroke="${PAGE_DE_CAHIER.ligne}" stroke-width=".7" opacity=".75"/>` +
  '<path class="lignesFinesDuCahier" d="M0 4H64M0 7.5H64M0 14.5H64M0 18H64M0 21.5H64M0 28.5H64M0 32H64M0 35.5H64M0 42.5H64' +
  `M0 46H64M0 49.5H64M0 56.5H64M0 60H64M0 63.5H64" stroke="${PAGE_DE_CAHIER.ligne}" stroke-width=".35" opacity=".5"/>` +
  `<path d="M6 0V64" stroke="${PAGE_DE_CAHIER.marge}" opacity=".9"/>` +
  `<path d="M-12 61 47 1h15L3 61Z" fill="${PAGE_DE_CAHIER.reflet}" opacity=".26"/>`;

/** Un dessin posé sur la page de cahier. @param {string} dessin @returns {string} */
const surLaPage = dessin => REGLURE + dessin;
/** Un dessin posé sur la page d'un cahier dont on voit le dos : il laisse la place au dos, à gauche.
 *  @param {string} dessin @param {string} teinteDuDos @returns {string} */
const surLeCahier = (dessin, teinteDuDos) =>
  REGLURE +
  aplatSansTrait("M0 0H11V64H0Z", teinteDuDos) +
  `<path d="M11 0V64" stroke="${ENCRE_DES_ICONES}" stroke-opacity=".28"/>` +
  `<path d="M3.2 0V64" stroke="${PAGE_DE_CAHIER.lumiereDuDos}" stroke-opacity=".38" stroke-width="1.5"/>` +
  dessinReduit(0.88, 37.5, 32, dessin);

export {
  ENCRE_DES_ICONES,
  PAPIER_DES_ICONES,
  CRAYONS,
  PAGE_DE_CAHIER,
  traitDEncre,
  formeCernee,
  aplatSansTrait,
  rectangleCerne,
  disqueCerne,
  pointPlein,
  nombreALEncre,
  reperesDuCadran,
  dessinTourne,
  dessinReduit,
  surLaPage,
  surLeCahier,
};

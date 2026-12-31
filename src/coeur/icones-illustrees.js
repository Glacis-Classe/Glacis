/* =====================================================================
   ICÔNES ILLUSTRÉES des outils et des fonctions : le dock de navigation, Explorer, la boîte à outils et le titre des
   fenêtres.
   · une seule gamme (coeur/icones-gamme.js) : la page de cahier de l'icône de Glacis, un trait d'encre, cinq crayons ;
   · un dessin par icône, son objet, sur une grille de 64 ; deux icônes n'ont jamais la même silhouette ;
   · les essentielles (Rituels, Tableaux, Élèves, Atelier, Préparer, Résultats, Documents) ont un dos de cahier, chacune
     de sa couleur : on les retrouve de loin parmi les outils ;
   · deux repères sortent de la page exprès : l'Accueil (ses widgets dans un cadre) et Explorer (sa mosaïque), sur fond clair.
   Les tuiles mates du dock des Tableaux restent dans coeur/icones-outils.js (DOCK_ICONES).
   =====================================================================
   Couche : socle (coeur/), données. Emploie la gamme et les icônes ; employé par le dock, Explorer et la navigation.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : une entrée ne porte que son dessin ; la page, le dos et le reflet sont posés par tuileIllustree. Changer
     la page change donc toutes les icônes d'un coup, et la languette « Outils » reprend le dessin sans la page. */
import {
  aplatSansTrait,
  CRAYONS,
  dessinReduit,
  dessinTourne,
  disqueCerne,
  ENCRE_DES_ICONES,
  formeCernee,
  nombreALEncre,
  PAGE_DE_CAHIER,
  PAPIER_DES_ICONES,
  pointPlein,
  rectangleCerne,
  reperesDuCadran,
  surLaPage,
  surLeCahier,
  traitDEncre,
} from "./icones-gamme.js";
import { svg } from "./icones.js";
import { html } from "./page.js";
import { maintenant } from "./temps.js";

/** La couleur du dos de chaque cahier. */
const DOS = Object.freeze({
  miel: CRAYONS.miel,
  sauge: CRAYONS.sauge,
  rose: "#e682ab",
  turquoise: "#35aaa2",
  encre: ENCRE_DES_ICONES,
  lilas: CRAYONS.lilas,
  bleu: "#6fa5ee",
});
/** Le fond des deux repères, l'Accueil et Explorer. */
const FOND_CLAIR = ["#ffffff", "#e9edf2"];
/** Les couleurs propres au dessin de l'Accueil : l'ombre des cartes, le soleil de la météo, la sélection, les punaises. */
const ACCUEIL = Object.freeze({ ombre: "#22397f", meteo: "#dd6321", selection: "#2f6fd6", punaise: "#d8453a" });
/** Les neuf teintes de la mosaïque d'Explorer. */
const MOSAIQUE = ["#ef5148", "#f6902c", "#fbc531", "#35b06a", "#1fb5a8", "#2f80e8", "#5a63d8", "#8f5cd6", "#ea5b9c"];

/** Un widget de l'Accueil en réduction : sa carte de papier et l'ombre dessous.
 *  @param {number} x @param {number} y @param {number} largeur @param {number} hauteur */
const carteDAccueil = (x, y, largeur, hauteur) =>
  `<rect x="${x}" y="${y + 1.3}" width="${largeur}" height="${hauteur}" rx="3" fill="${ACCUEIL.ombre}" opacity=".3"/>` +
  `<rect x="${x}" y="${y}" width="${largeur}" height="${hauteur}" rx="3" fill="${PAPIER_DES_ICONES}"/>`;
/** La punaise qui tient une carte de l'Accueil. @param {number} x */
const punaise = x => pointPlein(x, 13.9, 2.3, ACCUEIL.ombre) + pointPlein(x, 13, 2.3, ACCUEIL.punaise);

/** Une icône illustrée : son dessin (écrit, ou une fonction qui l'écrit) ; « dos » : la couleur de son dos de cahier ;
 *  « fond » : le dégradé d'un repère qui n'est pas sur la page de cahier.
 *  @typedef {{dessin: string|(() => string), dos?: string, fond?: string[]}} TuileIllustree */
/** Les icônes illustrées des fonctions et des outils : identifiant → dessin.
 *  @type {Record<string, TuileIllustree>} */
const ICONES_ILLUSTREES = {
  /* ---------- les deux repères ---------- */
  /* l'Accueil : ses widgets (la journée, une ligne de l'emploi du temps, les listes) dans un cadre ; le dégradé du cadre
     est écrit une seule fois, dans index.html, car l'icône est posée plusieurs fois dans la page */
  accueil: {
    fond: FOND_CLAIR,
    dessin: dessinReduit(
      0.9,
      31.8,
      31.8,
      rectangleCerne(7, 7, 50.5, 50.5, 5.5, "url(#degradeDuCadreDAccueil)", 2.6) +
        carteDAccueil(12, 12.5, 21.5, 23) +
        `<path d="M13 20.3h19.5M13 25.4h19.5M13 30.4h19.5" stroke="${PAGE_DE_CAHIER.ligne}" stroke-width=".9"/>` +
        `<path d="M17.2 13.5v21" stroke="${PAGE_DE_CAHIER.marge}" stroke-width="1.3"/>` +
        `<rect x="19.5" y="19" width="10.5" height="10.5" rx="2.8" fill="${ACCUEIL.meteo}"/>` +
        carteDAccueil(12, 39.5, 21.5, 12.5) +
        traitDEncre("M16.5 45.7h3", 5, ACCUEIL.selection) +
        traitDEncre("M24 45.7h5.5", 2.4) +
        carteDAccueil(37.5, 12.5, 15, 39.5) +
        traitDEncre("M42.3 21.8h5.4", 5.2, CRAYONS.corail) +
        traitDEncre("M42.3 33h5.4", 5.2, CRAYONS.sauge) +
        traitDEncre("M42.3 44.2h5.4", 5.2, CRAYONS.lilas) +
        punaise(22.7) +
        punaise(45)
    ),
  },
  explorer: {
    fond: FOND_CLAIR,
    dessin: MOSAIQUE.map(
      (teinte, i) =>
        `<rect x="${10.5 + (i % 3) * 15.5}" y="${10.5 + Math.floor(i / 3) * 15.5}" width="12" height="12" rx="3.6" fill="${teinte}"/>`
    ).join(""),
  },

  /* ---------- les essentielles : la page et son dos de couleur ---------- */
  /* le soleil du matin et l'horizon */
  rituels: {
    dos: DOS.miel,
    dessin:
      formeCernee("M17 43a15 15 0 0 1 30 0Z", CRAYONS.miel) +
      traitDEncre("M8.5 43h47M17 51h30") +
      traitDEncre("M32 20.5v-8M17.3 26.3l-5.3-5.3M46.7 26.3l5.3-5.3"),
  },
  /* un tableau sur ses pieds, une ligne d'écriture et une coche */
  tableau: {
    dos: DOS.sauge,
    dessin:
      traitDEncre("M23 44l-4.5 10.5M41 44l4.5 10.5") +
      rectangleCerne(8.5, 11, 47, 33, 4.5, CRAYONS.sauge) +
      traitDEncre("M16 23.5q4-7 8 0t8 0 8 0 8 0", 2.7, PAPIER_DES_ICONES) +
      traitDEncre("M16 34.5h15", 2.7, PAPIER_DES_ICONES) +
      traitDEncre("M39 33.5l3 3 5.5-6", 2.9, CRAYONS.miel),
  },
  /* trois enfants */
  eleves: {
    dos: DOS.rose,
    dessin:
      formeCernee("M7 53v-4a9 9 0 0 1 18 0v4Z", CRAYONS.ciel) +
      disqueCerne(16, 31.5, 6, CRAYONS.ciel) +
      formeCernee("M39 53v-4a9 9 0 0 1 18 0v4Z", CRAYONS.sauge) +
      disqueCerne(48, 31.5, 6, CRAYONS.sauge) +
      formeCernee("M18.5 53.5V48a13.5 12.5 0 0 1 27 0v5.5Z", CRAYONS.corail) +
      disqueCerne(32, 22.5, 9, CRAYONS.corail),
  },
  /* une fiche d'exercices et la paire de ciseaux qui la découpe */
  atelier: {
    dos: DOS.turquoise,
    dessin:
      rectangleCerne(10, 9, 34, 45, 4.5) +
      disqueCerne(19.5, 20, 4.5, CRAYONS.miel, 2.3) +
      formeCernee("M29 24.5l5-9.5 5 9.5Z", CRAYONS.sauge, 2.3) +
      traitDEncre("M16 33.5h12M16 41h9M16 47.5h9", 2.3) +
      traitDEncre("M39 26.5l10 18M54 26.5 43.5 44.5") +
      disqueCerne(41.5, 49, 4.7, CRAYONS.corail) +
      disqueCerne(51.5, 49, 4.7, CRAYONS.corail),
  },
  /* le cahier journal et le crayon : aucune autre icône ne prend ce crayon */
  preparer: {
    dos: DOS.encre,
    dessin:
      rectangleCerne(10, 10, 32, 44, 4.5, CRAYONS.corail) +
      traitDEncre("M17.5 10v44") +
      rectangleCerne(23, 18, 13, 10, 2, PAPIER_DES_ICONES, 2.2) +
      formeCernee("M47 17.5a3.5 3.5 0 0 1 7.5 0V45l-3.75 9L47 45Z", CRAYONS.miel) +
      traitDEncre("M47 21h7.5M47 45h7.5", 2.2),
  },
  /* trois barres d'un graphique */
  resultats: {
    dos: DOS.lilas,
    dessin:
      rectangleCerne(12, 34, 10.5, 18, 3, CRAYONS.ciel) +
      rectangleCerne(26.75, 23, 10.5, 29, 3, CRAYONS.miel) +
      rectangleCerne(41.5, 12, 10.5, 40, 3, CRAYONS.sauge) +
      traitDEncre("M8.5 53.5h47"),
  },
  /* Documents : une feuille sous la loupe */
  visu: {
    dos: DOS.bleu,
    dessin:
      rectangleCerne(11, 9, 32, 44, 4.5) +
      traitDEncre("M18 19h18M18 26.5h10M18 34h6") +
      disqueCerne(40, 37, 11.5, CRAYONS.ciel, 3) +
      traitDEncre("M48.5 45.5l7 7", 5),
  },

  /* ---------- les outils et les réglages : la page seule ---------- */
  /* une caisse ouverte d'où sortent une règle et un marteau */
  boiteOutils: {
    dessin:
      dessinTourne(
        -13,
        22,
        22,
        rectangleCerne(17, 8, 10.5, 26, 2, CRAYONS.ciel) + traitDEncre("M17 14h4M17 19.5h4", 2)
      ) +
      dessinTourne(
        13,
        42,
        22,
        rectangleCerne(39.5, 14, 5, 22, 2, CRAYONS.miel, 2.3) + rectangleCerne(33.5, 8, 17.5, 8.5, 2.5)
      ) +
      rectangleCerne(8.5, 30, 47, 23.5, 5, CRAYONS.corail) +
      traitDEncre("M8.5 39.5h17M38.5 39.5h17") +
      rectangleCerne(26, 35.5, 12, 8.5, 2.5, CRAYONS.miel, 2.4),
  },
  /* une équerre et un compas */
  outils: {
    dessin:
      formeCernee("M10 52V17.5a1.5 1.5 0 0 1 2.6-1L46 52Z", CRAYONS.sauge) +
      formeCernee("M18.5 43.5V33l10 10.5Z", PAPIER_DES_ICONES, 2.3) +
      traitDEncre("M44 17 33.5 52.5M44 17l10.5 35.5", 3) +
      traitDEncre("M44 13V8.5", 3.4) +
      disqueCerne(44, 17, 4.2, CRAYONS.corail, 2.5),
  },
  /* un écran entre ses quatre coins */
  ecran: {
    dessin:
      rectangleCerne(20, 23, 24, 18, 3.5, CRAYONS.ciel, 2.3) +
      traitDEncre(
        "M10.5 22.5V14.5a4 4 0 0 1 4-4h8M41.5 10.5h8a4 4 0 0 1 4 4v8M53.5 41.5v8a4 4 0 0 1-4 4h-8M22.5 53.5h-8a4 4 0 0 1-4-4v-8",
        3.7
      ),
  },
  /* une roue dentée */
  reglages: {
    dessin:
      formeCernee(
        "M27.5 15.6L28.1 9.3L35.9 9.3L36.5 15.6L40.4 17.2L45.3 13.2L50.8 18.7L46.8 23.6L48.4 27.5L54.7 28.1L54.7 35.9L48.4 36.5L46.8 40.4L50.8 45.3L45.3 50.8L40.4 46.8L36.5 48.4L35.9 54.7L28.1 54.7L27.5 48.4L23.6 46.8L18.7 50.8L13.2 45.3L17.2 40.4L15.6 36.5L9.3 35.9L9.3 28.1L15.6 27.5L17.2 23.6L13.2 18.7L18.7 13.2L23.6 17.2Z",
        CRAYONS.ciel,
        3
      ) + disqueCerne(32, 32, 7, PAPIER_DES_ICONES, 2.7),
  },
  /* carré, avec le disque du temps qui reste (le chronomètre, son voisin, est rond) */
  minuteur: {
    dessin:
      rectangleCerne(9.5, 9.5, 45, 45, 11) +
      aplatSansTrait("M32 32V15.5A16.5 16.5 0 1 1 15.5 32Z", CRAYONS.corail) +
      disqueCerne(32, 32, 16.5, "none", 2.3) +
      pointPlein(32, 32, 3.2),
  },
  chrono: {
    dessin:
      traitDEncre("M32 15.5V11M26.5 9.5h11M47 21l3.5-3.5", 3.4) +
      disqueCerne(32, 35.5, 19, CRAYONS.miel, 3) +
      reperesDuCadran(32, 35.5, 13, 15, 12, 1.7) +
      traitDEncre("M32 35.5V25.5", 3.2) +
      pointPlein(32, 35.5, 3),
  },
  /* une feuille d'éphéméride */
  calendrier: {
    /** La date du jour, lue à chaque dessin. */
    dessin: () =>
      rectangleCerne(10, 12, 44, 42, 6) +
      formeCernee("M10 25V18a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v7Z", CRAYONS.corail) +
      traitDEncre("M21 8.5V15M43 8.5V15", 3.2) +
      nombreALEncre(32, 47.5, maintenant().getDate(), 20),
  },
  horloge: {
    dessin:
      disqueCerne(32, 32, 22.5, PAPIER_DES_ICONES, 3.4) +
      reperesDuCadran(32, 32, 15.5, 18, 12, 1.9) +
      traitDEncre("M32 32l-7.5-5", 3.7) +
      traitDEncre("M32 32l10-7.5", 2.7) +
      pointPlein(32, 32, 2.7, CRAYONS.corail),
  },
  thermometre: {
    dessin:
      traitDEncre("M20.5 38.5V15a6.5 6.5 0 0 1 13 0v23.5a10 10 0 1 1-13 0Z") +
      aplatSansTrait("M24.3 25h5.4v17h-5.4Z", CRAYONS.corail) +
      pointPlein(27, 46, 6.2, CRAYONS.corail) +
      traitDEncre("M41 14.5h9M41 22h5.5M41 29.5h9M41 37h5.5"),
  },
  /* les trois grandeurs de l'outil : une longueur, une masse, une contenance */
  conversion: {
    dessin:
      rectangleCerne(9, 10.5, 11.5, 43, 3, CRAYONS.miel) +
      traitDEncre("M9 19h5M9 26h3.5M9 33h5M9 40h3.5M9 47h5", 2) +
      formeCernee("M26.5 53.5l3-20h7.5l3 20Z", ENCRE_DES_ICONES) +
      disqueCerne(33.2, 28.5, 4, "none", 2.7) +
      aplatSansTrait("M44.5 34h9V48a4 4 0 0 1-4 4h-1a4 4 0 0 1-4-4Z", CRAYONS.ciel) +
      traitDEncre("M42.5 14.5h13M44.5 14.5V48.5a4.5 4.5 0 0 0 9 0v-34M44.5 34h9"),
  },
  /* deux bonds sur la droite graduée */
  droite: {
    dessin:
      traitDEncre("M12 34q8-19 16-1M28 33q8-19 16-1", 3, CRAYONS.corail) +
      traitDEncre("M38.8 30l5.2 3 1.7-5.7", 3, CRAYONS.corail) +
      traitDEncre("M7.5 42.5h49", 3.2) +
      traitDEncre("M12 37v11M28 37v11M44 37v11") +
      traitDEncre("M20 39.5v6M36 39.5v6M52 39.5v6", 2),
  },
  /* une part retirée du disque */
  fractions: {
    dessin:
      formeCernee("M29.5 34.5V14A20.5 20.5 0 1 0 50 34.5Z", PAPIER_DES_ICONES) +
      traitDEncre("M29.5 34.5v20.5M29.5 34.5H9") +
      formeCernee("M36 28V9.5A18.5 18.5 0 0 1 54.5 28Z", CRAYONS.corail),
  },
  monnaie: {
    dessin:
      disqueCerne(20.5, 20.5, 11, CRAYONS.corail) +
      disqueCerne(20.5, 20.5, 6.5, "none", 1.7) +
      disqueCerne(38, 38, 17, CRAYONS.miel, 3) +
      traitDEncre("M44 31.5a8.3 8.3 0 1 0 0 13M28.5 35.8h10M28.5 40.2h10", 2.8),
  },
  balance: {
    dessin:
      traitDEncre("M32 19v33M21 53.5h22") +
      traitDEncre("M12 25.5l40-9", 3.2) +
      traitDEncre("M12 25.5 6.5 39M12 25.5 17.5 39M52 16.5 46.5 30M52 16.5 57.5 30", 1.9) +
      disqueCerne(12, 34.5, 4.5, CRAYONS.corail, 2.2) +
      formeCernee("M4.5 39h15a7.5 6 0 0 1-15 0ZM44.5 30h15a7.5 6 0 0 1-15 0Z", CRAYONS.ciel, 2.4) +
      disqueCerne(32, 21, 3.7, CRAYONS.miel, 2.4),
  },
  /* une grille et le signe « fois » */
  multiplication: {
    dessin:
      rectangleCerne(9.5, 9.5, 45, 45, 8) +
      traitDEncre("M24.5 9.5v45M39.5 9.5v45M9.5 24.5h45M9.5 39.5h45", 2.2) +
      rectangleCerne(24.5, 24.5, 15, 15, 0, CRAYONS.miel, 2.2) +
      traitDEncre("M28.7 28.7l6.6 6.6M35.3 28.7l-6.6 6.6", 3.2),
  },
  tabnombres: {
    dessin:
      rectangleCerne(9.5, 9.5, 45, 45, 8) +
      aplatSansTrait("M10.9 33.4h20.7v19.7H17a6.2 6.2 0 0 1-6.1-6.2Z", CRAYONS.ciel) +
      traitDEncre("M32 9.5v45M9.5 32h45") +
      nombreALEncre(20.7, 27, 1, 16) +
      nombreALEncre(43.2, 27, 2, 16) +
      nombreALEncre(20.7, 49.5, 11, 16) +
      nombreALEncre(43.2, 49.5, 12, 16),
  },
  /* une centaine, une dizaine, trois unités */
  numeration: {
    dessin:
      rectangleCerne(9, 10, 25, 25, 3, CRAYONS.ciel) +
      traitDEncre("M15.25 10v25M21.5 10v25M27.75 10v25M9 16.25h25M9 22.5h25M9 28.75h25", 1.5) +
      rectangleCerne(41, 10, 11, 25, 3, CRAYONS.miel) +
      traitDEncre("M41 16.25h11M41 22.5h11M41 28.75h11", 1.5) +
      rectangleCerne(9, 43, 10.5, 10.5, 3, CRAYONS.corail) +
      rectangleCerne(25.2, 43, 10.5, 10.5, 3, CRAYONS.corail) +
      rectangleCerne(41.5, 43, 10.5, 10.5, 3, CRAYONS.corail),
  },
  piano: {
    dessin:
      rectangleCerne(8.5, 13, 47, 38.5, 5) +
      traitDEncre("M20.25 32v19.5M32 13v38.5M43.75 32v19.5", 2.3) +
      rectangleCerne(16.7, 13, 7.2, 20, 1.5, ENCRE_DES_ICONES, 2) +
      rectangleCerne(40.2, 13, 7.2, 20, 1.5, ENCRE_DES_ICONES, 2) +
      aplatSansTrait("M33.3 42h9.1v8.2h-9.1Z", CRAYONS.miel),
  },
};

/** Le dessin d'une icône, posé sur sa page. @param {TuileIllustree} tuile @returns {string} */
function dessinSurSaPage(tuile) {
  const dessin = typeof tuile.dessin === "function" ? tuile.dessin() : tuile.dessin;
  if (tuile.fond) return dessin;
  return tuile.dos ? surLeCahier(dessin, tuile.dos) : surLaPage(dessin);
}

/** La tuile illustrée d'une fonction ou d'un outil : le papier en dégradé (styles/design-fenetres.css › .outIllu), puis la page et le dessin.
 *  @param {TuileIllustree} tuile @param {string} [classe]
 *  @returns {MorceauHtml} */
function tuileIllustree(tuile, classe = "") {
  const [haut, bas] = tuile.fond || [PAGE_DE_CAHIER.haut, PAGE_DE_CAHIER.bas];
  const dessinHtml = dessinSurSaPage(tuile); // un dessin écrit dans le code
  return html`<span class="dessinOutil tuileDOutil outIllu${classe ? " " + classe : ""}" style="--g1:${haut};--g2:${bas}">\
<svg viewBox="0 0 64 64" aria-hidden="true">${html.brut(dessinHtml)}</svg></span>`;
}

/** icône d'un outil : sa tuile illustrée s'il en a une (le piano de lecture garde la sienne tant que son pictogramme est
   le piano), sinon son pictogramme sur une tuile aux couleurs du thème. Rangée ici (avant : outils/outils-permanents.js) : le dock du socle et les outils s'en servent.
 *  @param {string} id @param {string} iconeSecours @returns {MorceauHtml} */
function iconeOutil(id, iconeSecours) {
  const tuile =
    ICONES_ILLUSTREES[id] || (iconeSecours === "piano" && String(id).startsWith("p:") ? ICONES_ILLUSTREES.piano : null);
  return tuile ? tuileIllustree(tuile) : html`<span class="dessinOutil">${svg(iconeSecours)}</span>`;
}

/** Un outil ajoute ses icônes illustrées (avant, il écrivait dans ICONES_ILLUSTREES). @param {typeof ICONES_ILLUSTREES} liste */
function declarerIconesIllustrees(liste) {
  Object.assign(ICONES_ILLUSTREES, liste);
}

export { ICONES_ILLUSTREES, tuileIllustree, iconeOutil, declarerIconesIllustrees };

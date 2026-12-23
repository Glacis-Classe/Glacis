/* =====================================================================
   ICÔNES ILLUSTRÉES des outils et des fonctions.
   · un seul gabarit : tuile arrondie (23 %), grille de 64, reflet et ombre communs (styles/design.css › .outIllu) ;
   · mais un dessin par icône : son objet, à plat, en plusieurs couleurs, sur un fond qui lui est propre
     (clair, sombre ou coloré) ; deux icônes n'ont jamais la même silhouette ni le même fond côte à côte ;
   · une seule palette (K), des formes arrondies, pas de contour, pas de dégradé dans le dessin, pas d'image.
   Chaque entrée : {fond: [haut, bas] (dégradé du fond), dessin: SVG ou fonction qui le renvoie}.
   Les tuiles mates du dock des Tableaux restent dans coeur/icones-outils.js (DOCK_ICONES).
   =====================================================================
   Couche : socle (coeur/), données. Emploie les icônes ; employé par le dock, Explorer et la navigation.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : les aides de dessin (illuRond, illuRect…) sont au premier niveau, sans fonction enveloppante. */
import { svg } from "./icones.js";
import { esc, html } from "./page.js";
import { maintenant } from "./temps.js";

/** Les couleurs des dessins illustrés, reprises par les images des métiers (eleves/metiers-images.js). */
const ILLU_K = {
  encre: "#27323d",
  papier: "#fffdf9",
  rouge: "#ef5148",
  orange: "#f6902c",
  jaune: "#fbc531",
  vert: "#35b06a",
  turquoise: "#1fb5a8",
  bleu: "#2f80e8",
  indigo: "#5a63d8",
  violet: "#8f5cd6",
  rose: "#ea5b9c",
  gris: "#8a95a2",
  clair: "#dde3ea",
  bois: "#b9763a",
};
/** Un rond SVG. @param {number|string} x @param {number|string} y @param {number|string} rayon @param {string} teinte @param {string} [options] */
const illuRond = (x, y, rayon, teinte, options = "") =>
  `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${teinte}"${options}/>`;
/** Un rectangle SVG. @param {number|string} x @param {number|string} y @param {number|string} w @param {number|string} h
 *  @param {number|string} rayon @param {string} teinte @param {string} [options] */
const illuRect = (x, y, w, h, rayon, teinte, options = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rayon}" fill="${teinte}"${options}/>`;
/** Un trait SVG. @param {string} trace @param {string} teinte @param {number|string} w @param {string} [options] */
const illuTrait = (trace, teinte, w, options = "") =>
  `<path d="${trace}" fill="none" stroke="${teinte}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${options}/>`;
/** Un texte SVG. @param {number|string} x @param {number|string} y @param {number|string} texte @param {number|string} tailleTexte
 *  @param {string} teinte @param {string} [options] */
const illuTexte = (x, y, texte, tailleTexte, teinte, options = "") =>
  `<text x="${x}" y="${y}" font-size="${tailleTexte}" font-weight="700" text-anchor="middle" fill="${teinte}"${options}>${esc(texte)}</text>`;
/** Les points d'un cadran : n repères entre les rayons r1 et r2 autour de (cx, cy).
 *  @param {number} centreX @param {number} centreY @param {number} rayonInterieur @param {number} rayonExterieur
 *  @param {number} n @param {string} teinte @param {number|string} w @param {string} [options] */
const illuReperes = (centreX, centreY, rayonInterieur, rayonExterieur, n, teinte, w, options = "") =>
  illuTrait(
    Array.from({ length: n }, (_, i) => {
      const angle = (i * 2 * Math.PI) / n,
        sinus = Math.sin(angle),
        k = -Math.cos(angle);
      const point = (/** @type {number} */ rayon) =>
        `${(centreX + sinus * rayon).toFixed(2)} ${(centreY + k * rayon).toFixed(2)}`;
      return `M${point(rayonInterieur)}L${point(rayonExterieur)}`;
    }).join(""),
    teinte,
    w,
    options
  );
const ILLU_VERT_FONCE = "#1f9a58";
const ILLU_CLAIR = ["#ffffff", "#e9edf2"],
  ILLU_SOMBRE = ["#3d4856", "#222b35"];
/** Une icône illustrée : le dégradé du fond et le dessin SVG (écrit, ou une fonction qui l'écrit). @typedef {{fond: string[], dessin: string|(() => string)}} TuileIllustree */
/** Les icônes illustrées des fonctions et des outils (dock, Explorer) : identifiant → {fond: dégradé, dessin: SVG}.
 *  @type {Record<string, TuileIllustree>} */
const ICONES_ILLUSTREES = {
  /* ---------- fonctions (dock de navigation, Explorer) ---------- */
  /* l'accueil : une maison à toit rouge arrondi sur un ciel
     pâle, posée sur la pelouse. Le fond est clair pour que le toit se détache (contraste de 3 à 4 ; sur l'ancien fond
     bleu, le rouge ne s'en distinguait que par sa teinte, contraste de 1,1 à 1,8). */
  accueil: {
    fond: ["#e3f0ff", "#b4d4fb"],
    dessin:
      illuRect(14, 30, 36, 34, 7, "#fff1c9") +
      illuRect(14, 30, 36, 6, 0, ILLU_K.bois, ' fill-opacity=".16"') +
      `<path d="M25.5 64V47a6.5 6.5 0 0 1 13 0V64Z" fill="${ILLU_K.bleu}"/>` +
      illuRond(35.6, 54, 1.3, ILLU_K.jaune) +
      `<path d="M12 31 32 15l20 16Z" fill="#d9382f" stroke="#d9382f" stroke-width="13" stroke-linejoin="round"/>` +
      `<path d="M-2 56q17-4.5 34-1t34-1V70H-2Z" fill="${ILLU_K.vert}"/>`,
  },
  /* Rituels (30 novembre 2026) : fond orange plus profond et colline brun foncé, pour que le soleil blanc se détache
     (contraste de 3,1 à 5,0 ; avant, blanc sur orange clair : 1,4 à 2,3) */
  rituels: {
    fond: ["#e8702a", "#c4421a"],
    dessin:
      illuTrait("M32 15v-6M17.2 22.2l-4.3-4.3M46.8 22.2l4.3-4.3M10 38H4.5M54 38h5.5", ILLU_K.papier, 3.6) +
      illuRond(32, 41, 14, ILLU_K.papier) +
      `<path d="M0 43c9-5 19-5 32 0s23 5 32 0v21H0Z" fill="#7a2a12"/>`,
  },
  tableau: {
    fond: ["#cf9153", "#a86a34"],
    dessin:
      illuRect(6, 7, 52, 41, 4, "#2c6a55") +
      illuTrait("M13 20q3.5-6.5 7 0t7 0 7 0", ILLU_K.papier, 2.5, ' stroke-opacity=".92"') +
      illuTrait("M13 30h23M13 38h14", ILLU_K.papier, 2.5, ' stroke-opacity=".55"') +
      illuTrait("M43 23l3.4 3.6 6-7.4", ILLU_K.jaune, 2.8) +
      illuRect(6, 50.5, 52, 5, 2.5, "#7f4f22") +
      illuRect(13, 47.6, 9, 3.4, 1.2, ILLU_K.papier) +
      illuRect(25, 47.6, 6, 3.4, 1.2, ILLU_K.jaune) +
      illuRect(41, 46, 11, 5, 1.6, ILLU_K.encre),
  },
  explorer: {
    fond: ILLU_CLAIR,
    dessin: [
      ILLU_K.rouge,
      ILLU_K.orange,
      ILLU_K.jaune,
      ILLU_K.vert,
      ILLU_K.turquoise,
      ILLU_K.bleu,
      ILLU_K.indigo,
      ILLU_K.violet,
      ILLU_K.rose,
    ]
      .map((teinte, i) => illuRect(10.5 + (i % 3) * 15.5, 10.5 + Math.floor(i / 3) * 15.5, 12, 12, 3.6, teinte))
      .join(""),
  },
  /* Élèves (30 novembre 2026) : le vert de la figure de droite est foncé (2,2 → 2,8 à 3,3 sur le fond jaune pâle) */
  eleves: {
    fond: ["#fff4c7", "#ffdf85"],
    dessin:
      illuRond(13.5, 31, 6.8, ILLU_K.rouge) +
      `<path d="M2 64V53a11.5 10.5 0 0 1 23 0v11Z" fill="${ILLU_K.rouge}"/>` +
      illuRond(50.5, 31, 6.8, ILLU_VERT_FONCE) +
      `<path d="M39 64V53a11.5 10.5 0 0 1 23 0v11Z" fill="${ILLU_VERT_FONCE}"/>` +
      illuRond(32, 24, 10.6, "#ffe9a3") +
      `<path d="M14.5 64V50.5a17.5 15.5 0 0 1 35 0V64Z" fill="#ffe9a3"/>` +
      illuRond(32, 24, 8.4, ILLU_K.bleu) +
      `<path d="M17 64V50.5a15 13.2 0 0 1 30 0V64Z" fill="${ILLU_K.bleu}"/>`,
  },
  preparer: {
    fond: ["#fff8ea", "#f3e2c1"],
    dessin:
      illuRect(9, 9, 34, 46, 5, ILLU_K.rouge) +
      `<path d="M14 9h2.5v46H14a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z" fill="#c23d2c"/>` +
      illuRect(21.5, 17, 16.5, 11, 2.2, ILLU_K.papier) +
      illuTrait("M24.6 21h10.4M24.6 24.4h6.6", ILLU_K.gris, 1.5) +
      illuRect(36.2, 9, 2.8, 46, 0, ILLU_K.encre, ' fill-opacity=".32"') +
      illuRect(48, 9, 7, 5.5, 2, ILLU_K.rose) +
      illuRect(48, 14, 7, 3.4, 0, ILLU_K.clair) +
      illuRect(48, 17.4, 7, 28, 0, ILLU_K.jaune) +
      `<path d="M48 45.4h7l-3.5 9.2Z" fill="#f2d4a4"/><path d="M50.5 52l1 2.6 1-2.6Z" fill="${ILLU_K.encre}" stroke="${ILLU_K.encre}" stroke-width=".8" stroke-linejoin="round"/>`,
  },
  /* l'Atelier : une fiche d'exercices (titre, droite graduée, figures, lignes) et la paire de ciseaux qui la découpe */
  atelier: {
    fond: ["#c9f2eb", "#52c6b6"],
    dessin:
      `<g transform="rotate(-7 28 32)">` +
      illuRect(10, 7.5, 35, 47, 4, ILLU_K.papier) +
      illuRect(15, 13, 17, 3.8, 1.9, ILLU_K.bleu) +
      illuTrait("M15 24.5h25M18 22v5M25.3 22v5M32.600 22v5M40 22v5", ILLU_K.encre, 1.6) +
      illuRect(15, 31, 8.5, 8.5, 1.8, ILLU_K.orange) +
      illuRond(30.5, 35.2, 4.4, ILLU_K.jaune) +
      `<path d="M36.500 39.500l3.800-8.500 3.800 8.500Z" fill="${ILLU_K.vert}"/>` +
      illuTrait("M15 45h25M15 49.500h16", "#a9bbe6", 1.6) +
      `</g>` +
      `<g transform="rotate(20 48 43)">` +
      illuTrait("M44 26.500l5.500 17", "#c7ced7", 3.6) +
      illuTrait("M52 26.500l-5.500 17", "#eef1f5", 3.6) +
      illuRond(48, 39.5, 1.5, ILLU_K.encre) +
      `<circle cx="43.5" cy="50.5" r="4.300" fill="none" stroke="${ILLU_K.rouge}" stroke-width="3.200"/>` +
      `<circle cx="52.5" cy="50.5" r="4.300" fill="none" stroke="${ILLU_K.rouge}" stroke-width="3.200"/></g>`,
  },
  /* la boîte à outils : une caisse
       rouge ouverte d'où sortent une règle bleue et un crayon jaune ; dessin sur une grille de 32, doublé ici */
  /* (30 novembre 2026, choix retenu) un marteau remplace le crayon jaune, déjà dans Préparer */
  boiteOutils: {
    fond: ["#eaf2ff", "#b9d1fb"],
    dessin:
      `<g transform="scale(2)"><g transform="rotate(-16 11 13)">` +
      `<rect x="8.2" y="2.5" width="5.6" height="17" rx="1" fill="${ILLU_K.bleu}"/>` +
      `<path d="M8.2 5.5h2.4M8.2 8.5h1.6M8.2 11.5h2.4M8.2 14.5h1.6" stroke="${ILLU_K.papier}" stroke-width="1.1"/></g>` +
      `<g transform="rotate(14 21 12)"><rect x="19.6" y="7" width="3.2" height="13" rx="1.2" fill="#b9763a"/>` +
      `<rect x="14.5" y="2.8" width="13" height="5.2" rx="1.4" fill="${ILLU_K.gris}"/>` +
      `<rect x="14.5" y="2.8" width="13" height="1.8" rx="1" fill="${ILLU_K.clair}"/></g>` +
      `<rect x="2.5" y="15" width="27" height="14.5" rx="3.2" fill="${ILLU_K.rouge}"/>` +
      `<path d="M5.7 15h20.6a3.2 3.2 0 0 1 3.2 3.2V21h-27v-2.8A3.2 3.2 0 0 1 5.7 15Z" fill="#c23d2c"/>` +
      `<rect x="13.4" y="18.6" width="5.2" height="4.8" rx="1.3" fill="${ILLU_K.jaune}"/>` +
      `<rect x="15.2" y="20.2" width="1.6" height="1.8" rx=".5" fill="${ILLU_K.encre}"/></g>`,
  },
  resultats: {
    fond: ILLU_SOMBRE,
    dessin:
      illuRect(10, 38, 11.5, 17, 3, ILLU_K.bleu) +
      illuRect(26.2, 27, 11.5, 28, 3, ILLU_K.jaune) +
      illuRect(42.5, 14, 11.5, 41, 3, ILLU_K.vert) +
      illuRect(7, 54, 50, 2.6, 1.3, ILLU_K.papier, ' fill-opacity=".42"'),
  },
  /* Outils : équerre et compas, sans crayon (le crayon jaune est celui de Préparer ;
     la boîte à outils, voisine, n'a plus de crayon non plus) */
  outils: {
    fond: ["#f3efff", "#dcd2fb"],
    dessin:
      `<path d="M8 54V18l36 36Zm7-7h13L15 34Z" fill="${ILLU_K.turquoise}" fill-rule="evenodd"/>` +
      illuTrait("M44 14 33 54M44 14 56 54", "#5f6a77", 3.8) +
      illuTrait("M44 8v6", ILLU_K.encre, 4.4) +
      illuRond(44, 15, 4.4, ILLU_K.rouge) +
      `<path d="M32 56l1.2-3.6 2.6 1.2Z" fill="${ILLU_K.encre}"/>`,
  },
  /* Documents (30 novembre 2026) : fond rose profond, car la feuille blanche se perdait sur le menthe pâle (1,1 à 1,3) */
  visu: {
    fond: ["#ee6a9f", "#d63f7d"],
    dessin:
      illuRect(11, 7, 31, 42, 4.5, ILLU_K.papier) +
      illuTrait("M17.5 16.5h18M17.5 23.5h18M17.5 30.5h9", ILLU_K.gris, 2.4, ' stroke-opacity=".7"') +
      illuRond(40, 38.5, 11.5, "#d6f0ff") +
      `<circle cx="40" cy="38.5" r="11.5" fill="none" stroke="${ILLU_K.encre}" stroke-width="4.2"/>` +
      illuTrait("M48.6 47.1l7.4 7.4", ILLU_K.encre, 5.6),
  },
  /* Plein écran (30 novembre 2026) : gris plus soutenu pour le cadre blanc (contraste de 3,6 à 6,9 ; avant 2,1 à 3,8) */
  ecran: {
    fond: ["#7d8794", "#4f5a67"],
    dessin: illuTrait("M13.5 25V13.5H25M39 13.5h11.5V25M50.5 39v11.5H39M25 50.5H13.5V39", ILLU_K.papier, 4.4),
  },
  reglages: {
    fond: ["#f1f3f6", "#cdd3da"],
    dessin:
      Array.from({ length: 8 }, (_, i) =>
        illuRect(28, 7.5, 8, 12, 2.4, "#5f6a77", ` transform="rotate(${i * 45} 32 32)"`)
      ).join("") +
      illuRond(32, 32, 17.5, "#5f6a77") +
      `<circle cx="32" cy="32" r="11.4" fill="none" stroke="#8892a0" stroke-width="2.2"/>` +
      illuRond(32, 32, 6.2, "#e2e6eb"),
  },

  /* ---------- outils ---------- */
  minuteur: {
    fond: ILLU_CLAIR,
    dessin:
      illuRond(32, 33, 25, ILLU_K.papier) +
      `<circle cx="32" cy="33" r="25" fill="none" stroke="${ILLU_K.clair}" stroke-width="1.6"/>` +
      illuReperes(32, 33, 20.2, 22.6, 12, ILLU_K.encre, 1.7, ' stroke-opacity=".55"') +
      `<path d="M32 33V15.5A17.5 17.5 0 1 0 47.16 41.75Z" fill="${ILLU_K.rouge}"/>` +
      illuRond(32, 33, 3.4, ILLU_K.encre) +
      illuRect(27.5, 3.5, 9, 5.5, 2.2, ILLU_K.encre),
  },
  chrono: {
    fond: ["#ffb057", "#f2771b"],
    dessin:
      illuRect(27.5, 5, 9, 9, 2.4, ILLU_K.papier) +
      illuRect(45, 11.5, 7, 7, 2, ILLU_K.papier, ' transform="rotate(42 48.5 15)"') +
      illuRond(32, 37, 21, ILLU_K.papier) +
      illuReperes(32, 37, 14.6, 17.2, 12, ILLU_K.encre, 1.7, ' stroke-opacity=".35"') +
      illuTrait("M32 37V24.5", ILLU_K.encre, 3.2) +
      illuTrait("M32 37l9.2-6.4", ILLU_K.rouge, 2.2) +
      illuRond(32, 37, 2.8, ILLU_K.encre),
  },
  calendrier: {
    fond: ILLU_CLAIR,
    /** Dessine le contenu de cette icône. */
    dessin: () =>
      `<path d="M0 0h64v19H0Z" fill="${ILLU_K.rouge}"/>` +
      illuRond(20, 9.5, 2.6, ILLU_K.papier, ' fill-opacity=".92"') +
      illuRond(44, 9.5, 2.6, ILLU_K.papier, ' fill-opacity=".92"') +
      illuTexte(32, 51.5, maintenant().getDate(), 31, ILLU_K.encre),
  },
  horloge: {
    fond: ILLU_SOMBRE,
    dessin:
      illuRond(32, 32, 24.5, ILLU_K.papier) +
      illuReperes(32, 32, 19.4, 22, 12, ILLU_K.encre, 1.6, ' stroke-opacity=".45"') +
      illuReperes(32, 32, 18.2, 22, 4, ILLU_K.encre, 2.6) +
      illuTrait("M32 32l-9.3-5.4", ILLU_K.encre, 3.6) +
      illuTrait("M32 32l13.6-7.9", ILLU_K.encre, 2.6) +
      illuTrait("M35 26.8 23.6 46.6", ILLU_K.rouge, 1.5) +
      illuRond(32, 32, 2.8, ILLU_K.encre) +
      illuRond(32, 32, 1.2, ILLU_K.rouge),
  },
  thermometre: {
    fond: ["#9bdcff", "#3f9eea"],
    dessin:
      illuRect(25, 6, 14, 40, 7, ILLU_K.papier) +
      illuRond(32, 47, 11, ILLU_K.papier) +
      illuRect(29.4, 22, 5.2, 24, 2.6, ILLU_K.rouge) +
      illuRond(32, 47, 7.2, ILLU_K.rouge) +
      illuTrait("M44.5 14h6M44.5 21h4M44.5 28h6M44.5 35h4", ILLU_K.papier, 2.4, ' stroke-opacity=".95"'),
  },
  /* Tableau de conversion : les trois grandeurs de l'outil, longueurs, masses et
     contenances (une règle, une masse « kg », un bécher) ; l'ancien compteur à rouleaux « 1 2 5 0 » se lisait comme un compteur */
  conversion: {
    fond: ["#bb99f3", "#8253d6"],
    dessin:
      illuRect(6, 10, 14, 44, 3.5, ILLU_K.jaune) +
      illuTrait("M6 17h6M6 24h4M6 31h6M6 38h4M6 45h6", ILLU_K.encre, 1.8) +
      `<path d="M27 26h10l5 24a2 2 0 0 1-2 2.5H24a2 2 0 0 1-2-2.5Z" fill="${ILLU_K.encre}"/>` +
      illuTrait("M29.5 26a2.5 2.5 0 0 1 5 0", ILLU_K.encre, 2.6) +
      illuTexte(32, 46, "kg", 11, ILLU_K.papier) +
      `<path d="M44 12h14l-1.5 38a3.5 3.5 0 0 1-3.5 3.5h-4A3.5 3.5 0 0 1 45.5 50Z" fill="${ILLU_K.papier}"/>` +
      `<path d="M45 34h12.5l-1 16a3.5 3.5 0 0 1-3.5 3.5h-4A3.5 3.5 0 0 1 46 50Z" fill="${ILLU_K.bleu}"/>` +
      illuTrait("M44 12h14", ILLU_K.papier, 3) +
      illuTrait("M50 22h5M50 29h3", ILLU_K.gris, 1.6),
  },
  droite: {
    fond: ["#fffaf0", "#f4e7cc"],
    dessin:
      illuTrait("M7 23.5q7.5-13 15 0M22 23.5q7.5-13 15 0", ILLU_K.rouge, 2.8) +
      illuTrait("M37 23.5q7.5-13 15 0", ILLU_K.bleu, 2.8) +
      illuTrait("M48.2 20.4l3.9 3.3 1.1-5", ILLU_K.bleu, 2.8) +
      illuTrait("M4.5 39h55", ILLU_K.encre, 3.2) +
      illuTrait("M7 33.5v11M22 33.5v11M37 33.5v11M52 33.5v11", ILLU_K.encre, 2.8) +
      illuTrait("M14.5 36v6M29.5 36v6M44.5 36v6", ILLU_K.encre, 1.8, ' stroke-opacity=".5"') +
      illuTexte(7, 57, 0, 11, ILLU_K.gris) +
      illuTexte(22, 57, 1, 11, ILLU_K.gris) +
      illuTexte(37, 57, 2, 11, ILLU_K.gris) +
      illuTexte(52, 57, 3, 11, ILLU_K.bleu),
  },
  fractions: {
    fond: ["#ffdb66", "#f6ae17"],
    dessin:
      `<path d="M30 35V13.5A21.5 21.5 0 1 0 51.5 35Z" fill="${ILLU_K.papier}"/>` +
      illuTrait("M30 35v21.5M30 35H8.5", "#f7b62a", 2.6) +
      `<path d="M35 30V8.5A21.5 21.5 0 0 1 56.5 30Z" fill="${ILLU_K.rouge}"/>`,
  },
  monnaie: {
    fond: ["#3bb277", "#1c7a4e"],
    dessin:
      illuRond(19.5, 19.5, 12, "#d88b4f") +
      `<circle cx="19.5" cy="19.5" r="8.4" fill="none" stroke="#b96d35" stroke-width="1.5"/>` +
      illuRond(37.5, 38.5, 22, "#278f5e") +
      illuRond(37.5, 38.5, 19.4, "#dfe3e8") +
      illuRond(37.5, 38.5, 12.6, "#f4c94e") +
      illuTexte(37.5, 44.4, "€", 17, "#8c6a12"),
  },
  balance: {
    fond: ["#868cee", "#4c53c6"],
    dessin:
      illuRect(21, 52.5, 22, 4.4, 2.2, ILLU_K.papier) +
      illuRect(30.3, 20, 3.4, 34, 1.5, ILLU_K.papier) +
      illuTrait("M11 26.5l42-9", ILLU_K.papier, 3.6) +
      illuTrait(
        "M11 26.5l-6.4 15M11 26.5l6.4 15M53 17.5l-6.4 14M53 17.5l6.4 14",
        ILLU_K.papier,
        1.6,
        ' stroke-opacity=".8"'
      ) +
      `<path d="M2.6 41.5h16.8a8.4 6.4 0 0 1-16.8 0ZM44.6 31.5h16.8a8.4 6.4 0 0 1-16.8 0Z" fill="${ILLU_K.papier}"/>` +
      illuRect(7, 33.5, 8, 8, 2, ILLU_K.rouge) +
      illuRond(53, 27.6, 3.9, ILLU_K.jaune) +
      illuRond(32, 21.8, 4.2, ILLU_K.jaune),
  },
  /* Table de multiplication : une grille 3 × 3 avec un « × » dans la case centrale,
     sur un fond corail (l'ancienne grille rose sur fond clair ressemblait à Explorer) */
  multiplication: {
    fond: ["#ff8a78", "#e0443a"],
    dessin:
      Array.from({ length: 9 }, (_, i) =>
        illuRect(
          6.25 + (i % 3) * 18,
          6.25 + Math.floor(i / 3) * 18,
          15.5,
          15.5,
          4,
          ILLU_K.papier,
          ' fill-opacity=".95"'
        )
      ).join("") +
      illuRect(24.25, 24.25, 15.5, 15.5, 4, ILLU_K.jaune) +
      illuTrait("M28.5 28.5l7 7M35.5 28.5l-7 7", ILLU_K.encre, 3.4),
  },
  tabnombres: {
    fond: ["#5fc784", "#2c9558"],
    dessin:
      illuRect(7, 7, 50, 50, 7, ILLU_K.papier) +
      Array.from({ length: 9 }, (_, i) => {
        const ligne = Math.floor(i / 3),
          colonne = i % 3,
          x = 10.5 + colonne * 14.6,
          y = 10.5 + ligne * 14.6;
        return (
          illuRect(x, y, 13.8, 13.8, 3, i === 4 ? ILLU_K.jaune : "#e4f5ea") +
          illuTexte(x + 6.9, y + 10.3, ligne * 10 + colonne, 9, i === 4 ? ILLU_K.encre : "#2c7f4d")
        );
      }).join(""),
  },
  numeration: {
    fond: ["#5a98f3", "#2860cd"],
    dessin:
      illuRect(7, 9, 27, 27, 2.6, ILLU_K.papier) +
      illuTrait("M12.4 9v27M17.8 9v27M23.2 9v27M28.6 9v27M7 14.4h27M7 19.8h27M7 25.2h27M7 30.6h27", "#b9d0f8", 1) +
      illuRect(39.5, 9, 6.4, 27, 1.8, ILLU_K.jaune) +
      illuRect(50, 9, 6.4, 27, 1.8, ILLU_K.jaune) +
      illuTrait(
        "M39.5 14.4h6.4M39.5 19.8h6.4M39.5 25.2h6.4M39.5 30.6h6.4M50 14.4h6.4M50 19.8h6.4M50 25.2h6.4M50 30.6h6.4",
        "#c99a12",
        1
      ) +
      [7, 17.5, 28].map(abscisse => illuRect(abscisse, 44.5, 8, 8, 2, ILLU_K.rouge)).join(""),
  },
  piano: {
    fond: ILLU_SOMBRE,
    dessin:
      illuRect(0, 17.5, 64, 3, 0, ILLU_K.rouge) +
      [0, 1, 2, 3, 4]
        .map(
          i =>
            `<path d="M${3.2 + i * 11.8} 22h10.4v36a3 3 0 0 1-3 3h-4.4a3 3 0 0 1-3-3Z" fill="${i === 2 ? ILLU_K.jaune : ILLU_K.papier}"/>`
        )
        .join("") +
      [14.2, 26, 49.6].map(abscisse => illuRect(abscisse - 3.6, 22, 7.2, 23, 1.6, "#222b35")).join(""),
  },
};
/** La tuile illustrée d'une fonction ou d'un outil : fond en dégradé (styles/design.css › .outIllu) et dessin plein cadre.
 *  @param {TuileIllustree} tuile @param {string} [classe]
 *  @returns {MorceauHtml} */
function tuileIllustree(tuile, classe = "") {
  const dessinHtml = typeof tuile.dessin === "function" ? tuile.dessin() : tuile.dessin; // un dessin écrit dans le code
  return html`<span class="dessinOutil tuileDOutil outIllu${classe ? " " + classe : ""}" style="--g1:${tuile.fond[0]};--g2:${tuile.fond[1]}">\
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

export { ILLU_K, ICONES_ILLUSTREES, tuileIllustree, iconeOutil, declarerIconesIllustrees };

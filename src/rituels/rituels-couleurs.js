/* =====================================================================
   COULEURS DES RITUELS : celles que plusieurs modules du dossier dessinent
   =====================================================================
   Couche : rituels (rituels/), données. N'emploie rien ; employé par les fiches imprimées (garder-imprimer.js, pdf.js,
   serie-de-cartes.js, fleur-des-nombres.js), les schémas des problèmes (problemes-dessins.js, problemes-manipuler.js) et
   la droite graduée (rituels-multi-niveaux.js) et la fleur des nombres (fleur-des-nombres.js, fleur-fiche-textes.js).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ce sont des couleurs de dessin et d'impression, qui ne doivent pas suivre le thème (une fiche se lit
   de la même façon quel que soit le thème de l'écran) ; chacune n'est écrite qu'ici. */

/** Les couleurs communes aux fiches à imprimer : l'encre, le filet des cases et les pointillés de découpe. */
const COULEURS_DES_FICHES = Object.freeze({
  encre: "#1d2733",
  filet: "#c7ced5",
  decoupe: "#9aa3ad",
});

/** Les couleurs d'un schéma de problème : l'écart d'une comparaison, les groupes égaux et ce qui reste neutre
 *  (accolade, objets sans groupe). */
const COULEURS_DES_SCHEMAS = Object.freeze({
  ecart: "#b07a14",
  groupesEgaux: "#7048c2",
  neutre: "#56687b",
});

/** Les couleurs des parties d'un schéma (bleu, orange, vert), reprises à tour de rôle. */
const COULEURS_DES_PARTIES = Object.freeze(["#2f6fd6", "#d9601f", "#2a8f51"]);

/** Les couleurs de la fleur des nombres dessinée (tige, feuille, cœur) et des titres de sa fiche imprimée. */
const COULEURS_DE_LA_FLEUR = Object.freeze({
  tige: "#3f9a5c",
  feuille: "#5bb37a",
  bordDeFeuille: "#2f7a4a",
  coeur: "#e8f6ea",
  titreDePetale: "#3a4652",
});
/** Les trois couleurs claires des pétales imprimés, reprises à tour de rôle. */
const COULEURS_DES_PETALES = Object.freeze(["#fff6c8", "#fde3e3", "#e4f1fb"]);

export { COULEURS_DES_FICHES, COULEURS_DES_SCHEMAS, COULEURS_DES_PARTIES, COULEURS_DE_LA_FLEUR, COULEURS_DES_PETALES };

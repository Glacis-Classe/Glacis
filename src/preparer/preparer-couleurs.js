/* PRÉPARER, les couleurs que plusieurs outils de Préparer dessinent : le papier et l'encre des feuilles, les crayons
   proposés et la réglure Seyès.
   Couche : fonctions (preparer/), données. Des valeurs écrites dans le code, sans état.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ces couleurs vont sur des feuilles imprimées et dans des dessins, qui ne doivent pas suivre le thème de
     l'écran : elles gardent leur valeur au lieu de passer par la palette de la charte (coeur/palette.js). Une couleur
     qu'un seul outil dessine reste dans son module. */

/** Les couleurs d'une feuille préparée : son papier, son encre, les gris de l'écrit et des traits, le rouge.
 *  @type {Readonly<Record<"papier" | "texteSurFonce" | "encre" | "encreArdoise" | "texteDiscret" | "repere" |
 *    "trait" | "traitLeger" | "filet" | "corrige" | "alerte" | "mesure", string>>} */
const COULEURS_PREPARER = Object.freeze({
  papier: "#fff",
  texteSurFonce: "#fff",
  encre: "#1d2733",
  encreArdoise: "#3a4552", // étiquettes et contours d'un dessin
  texteDiscret: "#5a6470",
  repere: "#6b7480", // graduations, minutes, pli
  trait: "#8a929c", // découpe, bordure de tableau
  traitLeger: "#9aa3ad",
  filet: "#c3c9cf",
  corrige: "#c23b3b", // réponse d'un corrigé
  alerte: "#c23b3b", // effectif trop chargé
  mesure: "#000", // tracé qui ne sert qu'à mesurer, jamais montré
});

/** Les crayons proposés pour les compteurs, les frises, les aiguilles et les modèles d'écriture.
 *  @type {Readonly<Record<"rouge" | "rougeVif" | "orange" | "orangeClair" | "jaune" | "vert" | "vertClair" |
 *    "bleu" | "violet", string>>} */
const COULEURS_CRAYONS_PREPARER = Object.freeze({
  rouge: "#d23b3b",
  rougeVif: "#e74c3c",
  orange: "#e0761e",
  orangeClair: "#f39c12",
  jaune: "#f1c40f",
  vert: "#2a8f51",
  vertClair: "#7bc043",
  bleu: "#2f6fd6",
  violet: "#8e44ad",
});

/** Les traits de la réglure Seyès violette d'un cahier.
 *  @type {Readonly<Record<"interligne" | "ligneForte" | "marge", string>>} */
const COULEURS_SEYES_PREPARER = Object.freeze({ interligne: "#cbc5ee", ligneForte: "#8c80d4", marge: "#e06a6a" });

/** Les fonds des quatre interlignes d'une réglure à interlignes colorés, du haut vers le bas du cycle. */
const COULEURS_ZONES_SEYES = Object.freeze(["#fff2b3", "#efe2cc", "#f2f7ff", "#e1eeff"]);

/** Les couleurs proposées pour les paliers d'un compteur. */
const CPT_COUL = [
  COULEURS_CRAYONS_PREPARER.rougeVif,
  COULEURS_CRAYONS_PREPARER.orangeClair,
  COULEURS_CRAYONS_PREPARER.jaune,
  COULEURS_CRAYONS_PREPARER.vertClair,
  COULEURS_CRAYONS_PREPARER.vert,
  COULEURS_CRAYONS_PREPARER.bleu,
  COULEURS_CRAYONS_PREPARER.violet,
];

/** nom d'une couleur des palettes de Préparer (Compteurs, Graphisme) : étiquette au survol et lecteur d'écran */
/** @type {Object<string, string>} */
const COUL_NOM = {
  [COULEURS_CRAYONS_PREPARER.rougeVif]: "Rouge",
  [COULEURS_CRAYONS_PREPARER.rouge]: "Rouge",
  [COULEURS_CRAYONS_PREPARER.orangeClair]: "Orange",
  [COULEURS_CRAYONS_PREPARER.orange]: "Orange",
  [COULEURS_CRAYONS_PREPARER.jaune]: "Jaune",
  [COULEURS_CRAYONS_PREPARER.vertClair]: "Vert clair",
  [COULEURS_CRAYONS_PREPARER.vert]: "Vert",
  [COULEURS_CRAYONS_PREPARER.bleu]: "Bleu",
  [COULEURS_CRAYONS_PREPARER.violet]: "Violet",
  [COULEURS_PREPARER.encre]: "Noir",
};

export {
  COULEURS_PREPARER,
  COULEURS_CRAYONS_PREPARER,
  COULEURS_SEYES_PREPARER,
  COULEURS_ZONES_SEYES,
  CPT_COUL,
  COUL_NOM,
};

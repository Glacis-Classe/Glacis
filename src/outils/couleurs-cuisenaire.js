/* Les couleurs des réglettes Cuisenaire (1 blanche, 2 rouge, 3 vert clair, 4 rose, 5 jaune, 6 vert foncé, 7 noire,
   8 marron, 9 bleue, 10 orange), partagées par l'outil Réglettes et les unités de la Droite graduée (29 novembre 2026).
   Couche : fonctions (outils/). N'emploie rien.
   Données : aucune.
   Accroches : aucune. */

/** Couleur de fond, couleur du texte et nom de chaque réglette, rangés par longueur (indice 0 inutilisé). */
const CUISENAIRE = {
  coul: [
    null,
    "#f4efe3",
    "#d9262f",
    "#62bd46",
    "#d863a6",
    "#f6cd2c",
    "#17733a",
    "#2b2b2e",
    "#8b5527",
    "#2c5ec6",
    "#f17a1c",
  ],
  texte: [
    null,
    "#2b2b2e",
    "#ffffff",
    "#163a14",
    "#ffffff",
    "#4a3800",
    "#ffffff",
    "#ffffff",
    "#ffffff",
    "#ffffff",
    "#3d1a00",
  ],
  nom: [null, "blanche", "rouge", "vert clair", "rose", "jaune", "vert foncé", "noire", "marron", "bleue", "orange"],
};

export { CUISENAIRE };

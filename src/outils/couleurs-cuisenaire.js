/* Les couleurs des réglettes Cuisenaire (1 blanche, 2 rouge, 3 vert clair, 4 rose, 5 jaune, 6 vert foncé, 7 noire,
   8 marron, 9 bleue, 10 orange), partagées par l'outil Réglettes et les unités de la Droite graduée (29 novembre 2026).
   Couche : fonctions (outils/). N'emploie rien.
   Données : aucune.
   Accroches : aucune. */

/** Les couleurs des réglettes et des nombres écrits dessus. */
const COULEURS_CUISENAIRE = Object.freeze({
  blanche: "#f4efe3",
  rouge: "#d9262f",
  vertClair: "#62bd46",
  rose: "#d863a6",
  jaune: "#f6cd2c",
  vertFonce: "#17733a",
  /** la réglette noire ; aussi le texte de la blanche et le contour des réglettes dessinées */
  noire: "#2b2b2e",
  marron: "#8b5527",
  bleue: "#2c5ec6",
  orange: "#f17a1c",
  /** le texte et les repères clairs posés sur une réglette foncée */
  clair: "#ffffff",
  texteSurVertClair: "#163a14",
  texteSurJaune: "#4a3800",
  texteSurOrange: "#3d1a00",
});

const { blanche, rouge, vertClair, rose, jaune, vertFonce, noire, marron, bleue, orange, clair } = COULEURS_CUISENAIRE;

/** Couleur de fond, couleur du texte et nom de chaque réglette, rangés par longueur (indice 0 inutilisé). */
const CUISENAIRE = {
  couleur: [null, blanche, rouge, vertClair, rose, jaune, vertFonce, noire, marron, bleue, orange],
  texte: [
    null,
    noire,
    clair,
    COULEURS_CUISENAIRE.texteSurVertClair,
    clair,
    COULEURS_CUISENAIRE.texteSurJaune,
    clair,
    clair,
    clair,
    clair,
    COULEURS_CUISENAIRE.texteSurOrange,
  ],
  nom: [null, "blanche", "rouge", "vert clair", "rose", "jaune", "vert foncé", "noire", "marron", "bleue", "orange"],
};

export { COULEURS_CUISENAIRE, CUISENAIRE };

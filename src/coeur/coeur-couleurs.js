/* =====================================================================
   COULEURS DE DESSIN PARTAGÉES : les teintes que plusieurs modules du cœur et des outils dessinent (feutres, jetons,
   blocs de numération, tuiles), écrites une seule fois et nommées par leur sens.
   =====================================================================
   Couche : socle (coeur/), données. N'emploie rien ; employé par des modules de coeur/ et de outils/.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : ce sont des couleurs de dessin, elles ne suivent pas le thème, même quand une valeur égale une
     couleur de la charte (un jeton bleu reste bleu). Une couleur d'interface passe par coeur/palette.js. */

/** Les teintes franches de la classe, le trait blanc des tuiles et la couleur de départ du minuteur. */
const COULEURS_COMMUNES = Object.freeze({
  /** l'encre foncée des traits : premier stylo, écriture, dés, bâtons */
  encre: "#1d2733",
  rouge: "#d23b3b",
  bleu: "#2f6fd6",
  vert: "#2a8f51",
  orange: "#e0761e",
  violet: "#7048c2",
  /** le pictogramme blanc posé sur une tuile de couleur */
  tracePictogramme: "#fff",
  /** la couleur du disque du minuteur tant que l'enseignant n'en choisit pas une autre */
  minuteur: "#d9601f",
});

export { COULEURS_COMMUNES };

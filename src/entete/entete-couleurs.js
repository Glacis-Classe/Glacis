/* Les couleurs des notes, partagées par le bloc-notes et le widget Notes de l'Accueil.
   Couche : données (entete/). N'emploie aucun module ; employé par notes.js et journee/widgets-notes.js.
   Données : aucune ; la couleur choisie est enregistrée avec la note (reglages/rappels.json).
   Accroches : aucune.
   Pourquoi ainsi : une couleur de note est une donnée de la note, gardée dans son fichier : elle ne suit pas le
     thème. */

/** Les couleurs qu'une note peut prendre, par nom. @type {Readonly<Record<string, string>>} */
const COULEURS_NOTES = Object.freeze({
  jaune: "#fff4b8",
  orange: "#ffd9b0",
  rose: "#fbd0dc",
  vert: "#d6f2d0",
  bleu: "#cfe6ff",
  violet: "#e3d7fb",
  gris: "#e8eaed",
});

export { COULEURS_NOTES };

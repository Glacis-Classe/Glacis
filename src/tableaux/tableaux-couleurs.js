/* Tableaux, couleurs partagées : les couleurs que plusieurs modules des tableaux dessinent (feutres et matériel, encre,
   blanc du papier, crayon, instruments, curseur d'écriture, tracé d'un paquet), chacune écrite une seule fois.
   Couche : fonctions (tableaux/), données. N'emploie rien.
   Données : aucune ; des valeurs que l'enseignant choisit parmi elles sont enregistrées avec ses tableaux.
   Accroches : aucune.
   Pourquoi ainsi : ce sont des couleurs de dessin, qui ne suivent pas le thème : un trait rouge déjà tracé reste rouge.
     Elles ne passent donc pas par la palette de la charte (coeur/palette.js), même quand la valeur est la même (le bleu
     des feutres et la couleur de sélection). Les changer changerait aussi des dessins enregistrés. */

/** Le nom d'une couleur partagée des tableaux.
 *  @typedef {"encre" | "rouge" | "bleu" | "vert" | "orange" | "violet" | "rose" | "jaune" | "blanc" | "crayonGris"
 *    | "figure" | "curseurDEcriture"} NomDeCouleurDesTableaux */

/** Les couleurs partagées des tableaux.
 *  @type {Readonly<Record<NomDeCouleurDesTableaux, string>>} */
const COULEURS_TABLEAUX = Object.freeze({
  /* les feutres et le matériel de numération */
  encre: "#1d2733",
  rouge: "#d23b3b",
  bleu: "#2f6fd6",
  vert: "#2a8f51",
  orange: "#e0761e",
  violet: "#7048c2",
  rose: "#d1497b",
  jaune: "#f2b705",
  /** le papier, les reflets */
  blanc: "#fff",
  /** la mine du crayon de papier */
  crayonGris: "#555555",
  /** la couleur de départ d'une figure ou d'un instrument de géométrie */
  figure: "#1f4e8c",
  /** le trait qui clignote là où l'on écrit */
  curseurDEcriture: "#d23b3b",
});

/** Le tracé « faire un paquet », le même sur les tableaux et sur le tapis des problèmes : un voile qui laisse voir les
 *  éléments entourés, et son contour en pointillés. */
const COULEURS_DU_LASSO = Object.freeze({
  voile: "rgba(242,183,5,.15)",
  contour: COULEURS_TABLEAUX.orange,
});

export { COULEURS_TABLEAUX, COULEURS_DU_LASSO };

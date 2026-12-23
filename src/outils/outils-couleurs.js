/* Couleurs de dessin des outils : les teintes vives, l'encre et le papier que plusieurs outils et leurs tuiles
   dessinent, écrites une seule fois.
   Couche : fonctions (outils/), données. N'emploie rien ; employé par des modules de outils/.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : à part de coeur/coeur-couleurs.js, car seuls les outils les dessinent. Ce sont des couleurs de
     dessin : elles ne suivent pas le thème. */

/** Les couleurs des dessins communs à plusieurs outils. */
const COULEURS_OUTILS = Object.freeze({
  rougeVif: "#ef5148",
  orangeVif: "#f6902c",
  jaune: "#fbc531",
  bleuVif: "#2f80e8",
  /** l'encre adoucie des dessins (tuiles, nombres comparés) */
  encreDouce: "#27323d",
  /** le blanc chaud du papier dessiné */
  papier: "#fffdf9",
});

export { COULEURS_OUTILS };

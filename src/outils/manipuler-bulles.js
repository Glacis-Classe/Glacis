/* Outils à manipuler, bulles : le texte et l'emplacement de la bulle d'aide de la zone de chaque outil.
   Couche : fonctions (outils/). N'emploie rien ; employé par outils/manipuler.js.
   Données : aucune ; ce sont des constantes.
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune) pour tenir sous 400 lignes ; MP_FEN reste dans manipuler.js
     parce que le contrôle du mode d'emploi (build/verifier-manuel.py) y relit l'identité des fenêtres. */

/** la bulle de la zone de chaque outil (le « ? » ajoute une bulle par action, ↶ et la corbeille)
 *  @type {Record<string, {sur: string, texte: string}>} */
const MP_ZONE = {
  boites: {
    sur: ".manipulerReserve",
    texte: "Un jeton : un clic le place dans la case libre suivante, ou le glisser dans une case.",
  },
  balance: {
    sur: ".balancePoidsReserve",
    texte: "Un poids : le glisser jusqu'à un crochet, ou cliquer sur un crochet.",
  },
  triangle: { sur: ".triangleReserve", texte: "Un nombre : le glisser sur un sommet du triangle." },
  reglettes: {
    sur: ".boiteDeReglettes",
    texte: "Une réglette : un clic la place au bout du dernier train, ou la glisser sur le tapis.",
  },
};

export { MP_ZONE };

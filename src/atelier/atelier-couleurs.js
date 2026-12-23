/* Atelier, couleurs partagées des fiches : le noir et le blanc des dessins, les encres proposées au ruban, les pastels et
   les couleurs que plusieurs dessins reprennent (axe de symétrie, parts coloriées, cases de titre).
   Couche : fonctions (atelier/), données. N'emploie aucun module ; employé par les modules de l'atelier qui dessinent ou
     mettent en forme une fiche.
   Données : aucune lue ni écrite. COULEURS_ATELIER : des valeurs fixes ; celles que l'enseignant choisit au ruban sont
     recopiées dans la fiche enregistrée (les changer ici ne recolorie pas les fiches déjà faites).
   Accroches : aucune.
   Pourquoi ainsi : une fiche s'imprime sur du papier, ses couleurs ne suivent donc ni la charte ni le thème de l'écran,
     même quand leur valeur est aussi dans la charte. Une couleur propre à un seul module reste en tête de ce module. */

/** Les couleurs que plusieurs modules de l'Atelier posent sur les fiches, écrites une seule fois. */
const COULEURS_ATELIER = Object.freeze({
  /** le noir des dessins : traits, points, texte des tableaux */
  noir: "#111",
  /** le blanc du papier : fond des cases et des figures, texte sur une couleur */
  papier: "#fff",
  /** quadrillage d'une opération, modèle d'écriture à repasser */
  traitPale: "#c3cad3",
  /** axe de symétrie d'un quadrillage ou d'une figure */
  axeDeSymetrie: "#d23b3b",
  /** un chiffre d'aide, écrit en gris dans une opération posée */
  chiffreDAide: "#8a94a3",
  /** parts coloriées d'une fraction, barres d'un graphique */
  partColoriee: "#bcd0f5",
  /** fond d'une case de titre dans un tableau (« Bleu des titres » au ruban) */
  fondDeTitre: "#e6ecf8",

  /* les encres proposées au ruban, reprises par les dessins ; leur valeur est enregistrée dans les fiches */
  encreNoire: "#111111",
  encreGrise: "#596575",
  encreBleue: "#2f4fa8",
  encreRouge: "#d23b3b",
  encreVerte: "#2a8f51",
  encreOrange: "#e07a26",
  encreViolette: "#7048c2",

  /* les pastels : surlignages du ruban, cases des frises, barres et matériel de numération */
  pastelJaune: "#fff3a3",
  pastelVert: "#d4f2d9",
  pastelVertPale: "#d8efe0",
  pastelBleu: "#dbe5fb",
  pastelRose: "#fbd9e1",
  pastelOrange: "#fde2c4",
  pastelViolet: "#e8dcfb",
});

/** La couleur du titre de chaque colonne d'un tableau de numération : milliers, centaines, dizaines, unités. */
const COULEURS_DES_RANGS = new Map([
  ["m", COULEURS_ATELIER.encreOrange],
  ["c", COULEURS_ATELIER.encreVerte],
  ["d", COULEURS_ATELIER.encreRouge],
  ["u", "#2f6fd6"],
]);

/** La couleur des pièces du matériel de numération. */
const COULEURS_DU_MATERIEL = Object.freeze({
  plaque: COULEURS_ATELIER.pastelVertPale,
  barre: "#f6d6d3",
  cube: COULEURS_ATELIER.pastelBleu,
  jeton: "#f0c54a",
});

export { COULEURS_ATELIER, COULEURS_DES_RANGS, COULEURS_DU_MATERIEL };

/* Atelier, champs de réglage d'écriture : les champs du volet de droite pour les lignes Seyès, les tableaux, les réponses, les
   liens à tracer, les étiquettes, les graphiques, les sons, les icônes et les images.
   Couche : fonctions (atelier/), données. Emploie atelier.js (les noms des icônes).
   Données : une table par type d'élément, rien ne s'enregistre ici ; atelier-reglages.js la range dans Atelier.CHAMPS.
   Accroches : aucune ; Atelier.CHAMPS (atelier-reglages.js) réunit les trois tables de champs.
   Pourquoi ainsi : atelier-reglages.js dépassait 700 lignes dont 420 de tables ; elles sont rangées par ce que l'élève fait de la
     page (écrire, nombrer, tracer), comme les dessins (atelier-dessins-*.js). */

import { Atelier } from "./atelier.js";

/** Les champs de réglage des éléments d'écriture : un type d'élément donne ses champs [clé, libellé, sorte de champ, choix ou aide].
 *  @type {import('./atelier.js').ChampsParSorte<"seyes" | "image" | "dessin" | "relier" | "etiquettes" | "graphique" | "sons" | "icone" | "tableau" | "reponse">} */
const CHAMPS_D_ECRITURE = {
  seyes: [
    [
      "pas",
      "Réglure",
      "sel",
      [
        [2, "Seyès 2 mm (cahier)"],
        [2.5, "Seyès 2,5 mm"],
        [3, "Seyès agrandi 3 mm"],
      ],
    ],
    [
      "style",
      "Écriture",
      "sel",
      [
        ["pointille", "en pointillés"],
        ["clair", "très claire"],
        ["plein", "modèle (foncé)"],
      ],
    ],
    ["vert", "Lignes verticales", "chk"],
  ],
  image: [
    ["prop", "Garder les proportions", "chk"],
    ["enNoirEtBlanc", "Noir et blanc (encre)", "chk"],
  ],
  dessin: [
    ["enNoirEtBlanc", "À colorier (sans couleurs)", "chk"],
    ["mot", "Mot écrit dessous", "txt", "rien"],
    ["cadre", "Cadre", "chk"],
  ],
  relier: [
    ["gauche", "Colonne de gauche", "txt", "séparés par « ; »"],
    ["dessinsAGauche", "À gauche : les dessins", "chk"],
    ["droite", "Colonne de droite", "txt", "séparés par « ; »"],
    ["dessinsADroite", "À droite : les dessins", "chk"],
    ["pas", "Écart entre les lignes (mm)", "num"],
  ],
  etiquettes: [
    ["mots", "Étiquettes", "txt", "séparées par « ; »"],
    [
      "style",
      "Bord",
      "sel",
      [
        ["decouper", "pointillés (à découper)"],
        ["cadre", "trait plein"],
      ],
    ],
  ],
  graphique: [
    ["donnees", "Données", "txt", "ex. lundi : 3 ; mardi : 5"],
    [
      "modele",
      "Barres",
      "sel",
      [
        ["barres", "dessinées"],
        ["vide", "à dessiner (grille seule)"],
      ],
    ],
    ["vides", "Barres à dessiner", "txt", "ex. mardi ; jeudi"],
    ["max", "Valeur la plus haute (0 : seule)", "num"],
    ["pas", "Graduation (0 : seule)", "num"],
    ["titre", "Titre", "txt", "aucun"],
  ],
  sons: [
    ["n", "Nombre de cases", "num"],
    [
      "forme",
      "Forme",
      "sel",
      [
        ["cases", "carrés"],
        ["ronds", "ronds"],
      ],
    ],
    ["caseColoriee", "Case coloriée (0 : aucune)", "num"],
  ],
  icone: [["i", "Icône", "sel", Object.entries(Atelier.ICONOM)]],
  tableau: [
    ["lignes", "Lignes", "num"],
    ["colonnes", "Colonnes", "num"],
    ["entete", "1re ligne en titre", "chk"],
    ["titres1", "1re colonne en titre", "chk"],
    [
      "largeurPremiereColonne",
      "1re colonne",
      "sel",
      [
        [1, "comme les autres"],
        [1.5, "1,5 fois plus large"],
        [2, "2 fois plus large"],
        [3, "3 fois plus large"],
      ],
    ],
    ["taille", "Taille du texte (points)", "num"],
    [
      "aligne",
      "Texte",
      "sel",
      [
        ["centre", "centré"],
        ["gauche", "à gauche"],
        ["droite", "à droite"],
      ],
    ],
  ],
  /** Les champs de réglage d'une zone de réponse. */
  reponse: e => [
    [
      "forme",
      "Forme",
      "sel",
      [
        ["lignes", "lignes"],
        ["cases", "cases"],
      ],
    ],
    ["label", "Début", "txt", "ex. Réponse :"],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.forme === "cases"
        ? [
            ["nbc", "Nombre de cases", "num"],
            [
              "esp",
              "Taille des cases",
              "sel",
              [
                [8, "8 mm"],
                [10, "1 cm"],
                [12, "12 mm"],
              ],
            ],
          ]
        : [
            ["n", "Nombre de lignes", "num"],
            [
              "esp",
              "Écart des lignes",
              "sel",
              [
                [8, "8 mm"],
                [10, "1 cm"],
                [12, "12 mm"],
              ],
            ],
            [
              "style",
              "Trait",
              "sel",
              [
                ["pointille", "pointillés"],
                ["plein", "trait fin"],
              ],
            ],
          ]
    ),
  ],
};

export { CHAMPS_D_ECRITURE };

/* Atelier, champs de réglage des tracés : les champs du volet de droite pour les figures, le quadrillage, les fractions et
   les frises.
   Couche : fonctions (atelier/), données. Emploie atelier.js (le type des champs).
   Données : une table par type d'élément, rien ne s'enregistre ici ; atelier-reglages.js la range dans Atelier.CHAMPS.
   Accroches : aucune ; Atelier.CHAMPS (atelier-reglages.js) réunit les trois tables de champs.
   Pourquoi ainsi : atelier-reglages.js dépassait 700 lignes dont 420 de tables ; ce qui se trace vit ici. */

/** Les champs de réglage des figures et des frises : un type d'élément donne ses champs [clé, libellé, sorte de champ, choix ou aide].
 *  @type {import('./atelier.js').ChampsParSorte<"figure" | "quadrillage" | "fraction" | "frise">} */
const CHAMPS_DES_TRACES = {
  /** Les champs de réglage d'une figure. */
  figure: e => [
    [
      "forme",
      "Forme",
      "sel",
      [
        ["carre", "carré, rectangle"],
        ["triangle", "triangle rectangle"],
        ["isocele", "triangle isocèle"],
        ["quelconque", "triangle quelconque"],
        ["losange", "losange"],
        ["parallelogramme", "parallélogramme"],
        ["trapeze", "trapèze"],
        ["polygone", "polygone régulier"],
        ["cercle", "cercle"],
        ["segment", "segment"],
      ],
    ],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.forme === "polygone" ? [["n", "Nombre de côtés", "num"]] : []
    ),
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      ["carre", "triangle", "segment", "cercle"].includes(e.forme) ? [["cotes", "Mesures affichées", "chk"]] : []
    ),
    [
      "points",
      e.forme === "cercle" ? "Centre (lettre)" : "Points (lettres)",
      "txt",
      e.forme === "cercle" ? "ex. O" : "ex. ABCD",
    ],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      ["carre", "triangle"].includes(e.forme) ? [["angles", "Angles droits codés", "chk"]] : []
    ),
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.forme === "cercle" ? [["centre", "Centre marqué", "chk"]] : []
    ),
    [
      "axe",
      "Axe de symétrie",
      "sel",
      [
        ["aucun", "aucun"],
        ["vertical", "vertical"],
        ["horizontal", "horizontal"],
      ],
    ],
  ],
  quadrillage: [
    [
      "pas",
      "Carreaux",
      "sel",
      [
        [5, "5 mm"],
        [10, "1 cm"],
      ],
    ],
    [
      "style",
      "Dessin",
      "sel",
      [
        ["lignes", "lignes"],
        ["points", "points (papier pointé)"],
      ],
    ],
    [
      "axe",
      "Axe de symétrie",
      "sel",
      [
        ["aucun", "aucun"],
        ["vertical", "vertical"],
        ["horizontal", "horizontal"],
      ],
    ],
  ],
  /** Les champs de réglage d'une fraction. */
  fraction: e => [
    [
      "modele",
      "Forme",
      "sel",
      [
        ["bande", "bande"],
        ["disque", "disque"],
        ["droite", "droite graduée"],
      ],
    ],
    ["n", e.modele === "droite" ? "Parts par unité" : "Parts", "num"],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.modele === "droite"
        ? [
            ["unites", "Unités", "num"],
            ["vides", "Cases à compléter", "txt", "ex. 1/4 3/2"],
          ]
        : [["partsColoriees", "Parts coloriées", "num"]]
    ),
  ],
  /** Les champs de réglage d'une frise. */
  frise: e => [
    [
      "modele",
      "Frise",
      "sel",
      [
        ["segments", "étapes ou périodes"],
        ["dates", "années (graduée)"],
      ],
    ],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.modele === "dates"
        ? [
            ["de", "De l'année", "num"],
            ["jusqua", "À l'année", "num"],
            ["pas", "Graduation (années)", "num"],
            [
              "etiq",
              "Années écrites",
              "sel",
              [
                [1, "toutes"],
                [2, "une sur deux"],
                [5, "toutes les 5"],
                [10, "toutes les 10"],
              ],
            ],
            ["evenements", "Évènements", "txt", "ex. 1969 : la Lune ; 1789 : ?"],
          ]
        : [
            ["cases", "Étapes", "txt", "séparées par « ; »"],
            ["vides", "Cases vides (rangs)", "txt", "ex. 2 4"],
            ["bornes", "Dates aux limites", "txt", "ex. 476 ; 1492 ; 1789"],
          ]
    ),
  ],
};

export { CHAMPS_DES_TRACES };

/* Atelier, champs de réglage des nombres : les champs du volet de droite pour les droites graduées, les tableaux de nombres,
   la numération, la balance, le matériel, la monnaie, l'horloge, les opérations posées et les barres.
   Couche : fonctions (atelier/), données. Emploie atelier.js (le type des champs).
   Données : une table par type d'élément, rien ne s'enregistre ici ; atelier-reglages.js la range dans Atelier.CHAMPS.
   Accroches : aucune ; Atelier.CHAMPS (atelier-reglages.js) réunit les trois tables de champs.
   Pourquoi ainsi : atelier-reglages.js dépassait 700 lignes dont 420 de tables ; tout ce qui se compte et se mesure vit ici. */

/** Les champs d'un schéma en barres selon son modèle (comparaison, parts égales, parties et tout).
 *  @type {Record<string, import('./atelier.js').ChampDeReglage[]>} */
const CHAMPS_DES_BARRES = {
  comparaison: [
    ["haut", "Grande quantité", "txt"],
    ["bas", "Petite quantité", "txt"],
    ["ecart", "Écart", "txt"],
  ],
  egales: [
    ["nbp", "Nombre de parts", "num"],
    ["part", "Une part", "txt"],
    ["total", "Le tout", "txt"],
  ],
  parties: [
    ["parts", "Parties", "txt", "ex. 12 ; ?"],
    ["total", "Le tout", "txt"],
  ],
};

/* le nom du champ des jetons : posés dans des cadres de dix, ou en vrac */
const nomDesJetons = (/** @type {string} */ modele) => (modele === "cadres" ? "Jetons dans les cadres" : "Jetons");

/** Les champs de réglage des éléments de nombres : un type d'élément donne ses champs [clé, libellé, sorte de champ, choix ou aide].
 *  @type {import('./atelier.js').ChampsParSorte<"droite" | "tabnombres" | "numeration" | "balance" | "materiel" | "horloge" | "monnaie" | "operation" | "barres">} */
const CHAMPS_DES_NOMBRES = {
  droite: [
    ["de", "De", "num"],
    ["jusqua", "À", "num"],
    ["pas", "Pas", "num"],
    [
      "etiq",
      "Nombres écrits",
      "sel",
      [
        [1, "tous"],
        [2, "un sur deux"],
        [5, "tous les 5"],
        [10, "tous les 10"],
        [0, "aucun"],
      ],
    ],
    ["vides", "Cases à compléter", "txt", "ex. 3 7 9"],
  ],
  tabnombres: [
    ["de", "Premier nombre", "num"],
    ["lignes", "Lignes", "num"],
    ["vides", "Cases vides", "txt", "ex. 4 12 15"],
  ],
  numeration: [
    [
      "rangs",
      "Colonnes",
      "sel",
      [
        ["du", "d · u"],
        ["cdu", "c · d · u"],
        ["mcdu", "m · c · d · u"],
      ],
    ],
    ["lignes", "Lignes", "num"],
    ["couleurs", "En couleurs", "chk"],
  ],
  balance: [
    ["gauche", "Plateau gauche", "txt"],
    ["droite", "Plateau droit", "txt"],
    [
      "etat",
      "Position",
      "sel",
      [
        ["equilibre", "en équilibre"],
        ["gauche", "penche à gauche"],
        ["droite", "penche à droite"],
      ],
    ],
  ],
  /** Les champs de réglage du matériel. */
  materiel: e => [
    [
      "modele",
      "Matériel",
      "sel",
      [
        ["base10", "plaques, barres, cubes"],
        ["cadres", "cadres de dix"],
        ["jetons", "jetons"],
      ],
    ],
    .../** @type {import('./atelier.js').ChampDeReglage[]} */ (
      e.modele === "base10"
        ? [
            ["centaines", "Plaques (centaines)", "num"],
            ["dizaines", "Barres (dizaines)", "num"],
            ["unites", "Cubes (unités)", "num"],
          ]
        : [["n", nomDesJetons(e.modele), "num"]]
    ),
    ["cote", "Taille (mm)", "num"],
  ],
  horloge: [
    ["heure", "Heure", "txt", "ex. 8:15"],
    ["aiguilles", "Aiguilles", "chk"],
    ["chiffres", "Chiffres 1 à 12", "chk"],
    ["minutes", "Minutes 5, 10, 15…", "chk"],
    [
      "numerique",
      "Affichage numérique",
      "sel",
      [
        ["aucun", "aucun"],
        ["vide", "à compléter"],
        ["heure", "avec l'heure"],
      ],
    ],
  ],
  monnaie: [
    ["valeurs", "Pièces et billets", "txt", "ex. 2 € ; 3 × 1 € ; 50 c"],
    [
      "billets",
      "Billets",
      "sel",
      [
        [0.3, "petits"],
        [0.4, "moyens"],
        [0.5, "grands"],
        [1, "taille réelle"],
      ],
    ],
  ],
  operation: [
    [
      "operation",
      "Opération",
      "sel",
      [
        ["+", "addition +"],
        ["−", "soustraction −"],
        ["×", "multiplication ×"],
        ["÷", "division ÷ (nombres entiers)"],
      ],
    ],
    ["premier", "Premier nombre", "txt", "ex. 246 ou 12,5"],
    ["second", "Deuxième nombre", "txt"],
    [
      "tailleCase",
      "Cases",
      "sel",
      [
        [5, "5 mm"],
        [6, "6 mm"],
        [8, "8 mm"],
        [10, "1 cm"],
      ],
    ],
    ["ret", "Ligne des retenues", "chk"],
    ["grille", "Cases dessinées", "chk"],
    ["avecResultat", "Résultat écrit (exemple, corrigé)", "chk"],
  ],
  /** Les champs de réglage d'un diagramme en barres. */
  barres: e => [
    [
      "modele",
      "Modèle",
      "sel",
      [
        ["parties", "parties et tout"],
        ["comparaison", "comparaison"],
        ["egales", "parts égales"],
      ],
    ],
    ...(Object.hasOwn(CHAMPS_DES_BARRES, e.modele) ? CHAMPS_DES_BARRES[e.modele] : CHAMPS_DES_BARRES.parties),
  ],
};

export { CHAMPS_DES_NOMBRES };

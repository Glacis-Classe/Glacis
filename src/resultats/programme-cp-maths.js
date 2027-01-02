/* Résultats › banque des attendus du programme de CP · les mathématiques.
   Objectifs d'apprentissage du niveau CP, reformulés au plus près du texte (B.O. n° 41 du
   31 octobre 2024) ; chaque attendu a un identifiant stable, auquel une compétence de la classe se relie.
   Couche : données (resultats/). N'emploie aucun module ; employé par programme-cp.js, qui les réunit.
   Données : des attendus [discipline, domaine, [[id, texte], …]] ; rien ne s'écrit.
   Accroches : aucune.
   Pourquoi ainsi : sortis de programme-cp.js (près de 500 lignes) : ce sont des textes à relire, pas du code, rangés par discipline. */
/** Les attendus de mathématiques du CP : nombres, opérations, calcul mental, grandeurs, espace, données, problèmes. @type {Array<[string, string, Array<[string, string]>]>} */
const ATTENDUS_CP_MATHS = [
  [
    "maths",
    "Nombres entiers (jusqu'à 100)",
    [
      ["ma-no1", "Comparer et dénombrer des collections en les organisant."],
      ["ma-no2", "Construire des collections de cardinal donné."],
      ["ma-no3", "Connaitre la suite écrite et la suite orale des nombres jusqu'à cent."],
      ["ma-no4", "Connaitre et utiliser diverses représentations d'un nombre et passer de l'une à l'autre."],
      ["ma-no5", "Connaitre la valeur des chiffres en fonction de leur position (unités, dizaines)."],
      ["ma-no6", "Écrire en lettres les nombres jusqu'à cinquante."],
      ["ma-no7", "Comparer, encadrer, intercaler des nombres entiers en utilisant les symboles =, < et >."],
      ["ma-no8", "Ordonner des nombres dans l'ordre croissant ou décroissant."],
      ["ma-no9", "Placer des nombres sur une demi-droite graduée de un en un."],
      ["ma-no10", "Connaitre, comprendre et utiliser les nombres ordinaux jusqu'à « vingtième »."],
      ["ma-no11", "Repérer un rang ou une position dans une file ou une liste."],
      ["ma-no12", "Faire le lien entre le rang d'un objet dans une liste et le nombre d'éléments qui le précèdent."],
      [
        "ma-no13",
        "Utiliser les nombres ordinaux dans l'étude de suites de symboles, de formes, de lettres ou de nombres.",
      ],
    ],
  ],
  [
    "maths",
    "Les quatre opérations",
    [
      ["ma-op1", "Comprendre le sens de l'addition et de la soustraction."],
      ["ma-op2", "Comprendre et utiliser les symboles +, − et =."],
      ["ma-op3", "Poser et effectuer des additions en colonnes."],
      ["ma-op4", "Comprendre le sens de la multiplication."],
    ],
  ],
  [
    "maths",
    "Calcul mental",
    [
      ["ma-cm1", "Connaitre dans les deux sens les tables d'addition."],
      ["ma-cm2", "Connaitre les doubles et les moitiés de nombres usuels."],
      ["ma-cm3", "Ajouter ou soustraire 1 ou 2 à un nombre."],
      ["ma-cm4", "Ajouter ou soustraire 10 à un nombre."],
      ["ma-cm5", "Ajouter ou soustraire 20, 30, 40… 90 à un nombre."],
      ["ma-cm6", "Trouver le complément d'un nombre à la dizaine supérieure."],
      ["ma-cm7", "Ajouter un nombre inférieur à 9 à un nombre."],
      ["ma-cm8", "Ajouter 9 à un nombre."],
      ["ma-cm9", "Ajouter deux nombres inférieurs à 100."],
      ["ma-cm10", "Déterminer la moitié d'un nombre pair."],
      ["ma-cm11", "Soustraire un nombre inférieur à 10 à un nombre entier de dizaines."],
    ],
  ],
  [
    "maths",
    "Résolution de problèmes",
    [
      ["ma-pb1", "Résoudre des problèmes additifs en une étape du type parties-tout."],
      ["ma-pb2", "Résoudre des problèmes additifs en deux étapes (nombres jusqu'à 30)."],
      ["ma-pb3", "Résoudre des problèmes multiplicatifs en une étape (nombres jusqu'à 30)."],
    ],
  ],
  [
    "maths",
    "Grandeurs et mesures",
    [
      ["ma-gm1", "Utiliser le lexique spécifique associé aux longueurs."],
      ["ma-gm2", "Comparer des objets et des segments selon leur longueur."],
      ["ma-gm3", "Mesurer la longueur d'un segment en utilisant une règle graduée."],
      ["ma-gm4", "Connaitre et utiliser le mètre et le centimètre ; savoir qu'un mètre est égal à cent centimètres."],
      ["ma-gm5", "Connaitre quelques longueurs de référence."],
      ["ma-gm6", "Utiliser le lexique associé aux masses et comparer des objets selon leur masse."],
      [
        "ma-gm7",
        "Utiliser le lexique de la monnaie ; comparer, déterminer et constituer des sommes avec pièces et billets.",
      ],
      ["ma-gm8", "Simuler des achats avec des pièces et des billets fictifs ; rendre la monnaie."],
      ["ma-gm9", "Lire l'heure entière sur une horloge à aiguilles et positionner les aiguilles."],
      ["ma-gm10", "Associer une heure à un moment de la journée."],
    ],
  ],
  [
    "maths",
    "Espace et géométrie",
    [
      ["ma-ge1", "Reconnaitre les solides usuels : cube, boule, cône, cylindre, pavé."],
      ["ma-ge2", "Nommer et décrire un cube et un pavé en utilisant le terme « face »."],
      ["ma-ge3", "Construire des cubes et des pavés."],
      ["ma-ge4", "Reconnaitre et nommer le disque, le carré, le rectangle et le triangle."],
      ["ma-ge5", "Décrire le carré, le rectangle, le triangle avec les termes « sommet » et « côté »."],
      ["ma-ge6", "Repérer des alignements ; utiliser la règle pour les vérifier et comme instrument de tracé."],
      ["ma-ge7", "Construire un carré, un rectangle, un triangle sur papier quadrillé ou pointé."],
      ["ma-ge8", "Connaitre et utiliser le vocabulaire lié aux positions relatives."],
      ["ma-ge9", "Construire et utiliser des représentations de la classe pour localiser un emplacement."],
      ["ma-ge10", "Construire et reproduire des assemblages de solides."],
      ["ma-ge11", "Utiliser et produire une suite d'instructions qui codent un déplacement."],
    ],
  ],
  [
    "maths",
    "Organisation et gestion de données",
    [
      ["ma-do1", "Collecter des données et les présenter sous forme d'un tableau ou d'un diagramme en barres."],
      ["ma-do2", "Construire et compléter un tableau à double entrée."],
    ],
  ],
];

export { ATTENDUS_CP_MATHS };

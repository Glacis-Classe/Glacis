/* Tutoriels de l'assistant, données du catalogue : les outils des nombres (tableau de nombres, numération, boîtes de
   dix, balance des nombres, triangle des opérations, réglettes, comparer, projecteur).
   Couche : haut (accompagnement/). N'emploie rien : la liste est ajoutée au catalogue (partie « rituelsOutils ») par
     tutoriels-rituels-outils.js.
   Données : une liste de tutoriels [id, nom, description, étapes] ; chaque étape est (repère, titre, texte, geste, préparation).
   Accroches : aucune.
   Pourquoi ainsi : les outils sont trop nombreux pour un seul fichier de moins de 400 lignes de code ; la liste est coupée
     en deux (mesures, puis nombres) et reste dans l'ordre de la liste « Apprendre ». */

/** @type {Array<[string, string, string, import("./assistant-tutoriels.js").LigneDeTutoriel[]]>} */
const tutoOutilsNombres = [
  [
    "tabnombres",
    "Tableau des nombres",
    "Lire les dizaines, cacher et colorier des régularités.",
    [
      [
        "@tabnombres.reglages",
        "Choisir la borne",
        "L’écrou ouvre ce tiroir, ouvert pour l’exemple : « ≤ 59 », « ≤ 79 », « ≤ 99 » ou « ≤ 100 » fixent l’étendue ;" +
          " « dès 0 » ou « dès 1 » choisit le premier nombre de chaque ligne. La disposition par dizaines" +
          " aide à comparer les lignes et les colonnes.",
        null,
        () => {
          if (!document.querySelector("#panneau-tabnombres .tiroirReglages.ouvert"))
            document.querySelector("#panneau-tabnombres .boutonReglagesPanneau")?.click();
        },
      ],
      [
        "#tableauNombresGrille",
        "Colorier une régularité",
        "Selon le mode choisi en haut (l’œil pour cacher, le pinceau pour colorier), un clic sur un nombre le cache ou" +
          " le colorie. Un clic sur un en-tête cache toute sa ligne ou toute sa colonne. Faites expliquer" +
          " ce qui change et ce qui reste identique.",
      ],
      [
        "#tableauNombresMystere",
        "Faire retrouver un nombre",
        "« Nombre mystère » remplace un nombre au hasard par un point d’interrogation, révélé d’un clic ; « Cacher au" +
          " hasard » masque dix nombres. Faites utiliser les voisins, les dizaines et les colonnes avant de révéler.",
      ],
      [
        "#tnEff",
        "Réinitialiser le bon élément",
        "La corbeille, en haut, efface seulement les couleurs ; « Tout montrer » (l’œil, en bas) révèle les nombres cachés, sans toucher aux couleurs. Ces deux commandes ont des effets différents.",
      ],
    ],
  ],
  [
    "numeration",
    "Outil de numération",
    "Écrire plusieurs nombres et changer de représentation.",
    [
      [
        "@numeration.reglages",
        "Choisir les rangs",
        "L’écrou ouvre ce tiroir, ouvert pour l’exemple : le niveau (« GS » à « CM2 ») propose des colonnes ; «" +
          " Colonnes » et « Décimales » les ajustent. Dans l’en-tête, « Chiffres » écrit des nombres, « Matériel » montre" +
          " cubes et barres à grouper. Nommez chaque colonne et sa valeur avant de placer un nombre.",
        null,
        () => {
          if (!document.querySelector("#panneau-numeration .tiroirReglages.ouvert"))
            document.querySelector("#panneau-numeration .boutonReglagesPanneau")?.click();
        },
      ],
      [
        "#numerationChampNombre",
        "Placer un nombre",
        "Écrivez un nombre puis « Placer » : il s’inscrit dans la ligne choisie. On peut aussi cliquer dans une case et" +
          " taper un chiffre. Les boutons de « Révéler » montrent lecture, décomposition, matériel, monnaie…",
        null,
        () => document.querySelector("#panneau-numeration")?.dispatchEvent(new Event("tiroir:ferme")),
      ],
      [
        "#zoneDeNumeration",
        "Comparer et manipuler",
        "En « Chiffres », le bouton plus de la capsule ajoute une ligne pour comparer ou ranger des nombres. En «" +
          " Matériel », on pose cubes, barres et plaques, puis on groupe dix éléments ou on en casse un." +
          " Gardez le sens de la valeur de position.",
      ],
      [
        "#numerationVider",
        "Réutiliser le support",
        "La corbeille efface les nombres écrits. Le dé remplace le nombre en cours par un autre au hasard : ne l’utilisez pas si vous voulez garder l’exemple affiché.",
      ],
    ],
  ],
  /* tutoriels ajoutés le 29 novembre 2026 : les quatre outils « vivants » qui n'en avaient pas */
  [
    "boitesDix",
    "Boîtes de 10",
    "Remplir des boîtes de dix avec des jetons de deux couleurs, cacher puis montrer le nombre.",
    [
      [
        "@manipuler.boites",
        "Poser des jetons",
        "Un clic sur un jeton rouge ou bleu le place dans la case libre suivante ; on peut aussi le glisser dans une" +
          " case précise. Deux couleurs permettent de montrer une décomposition : 7, c’est 5 rouges et 2 bleus.",
        [30, 80],
      ],
      [
        "#mpVoir",
        "Faire chercher avant de montrer",
        "« Montrer le nombre » affiche ou cache le nombre de jetons, les boîtes pleines et les couleurs. Cachez-le pendant que les élèves comptent, puis montrez-le pour vérifier.",
      ],
      [
        "@corps.boitesDix",
        "Régler les boîtes",
        "L’écrou ouvre les réglages : le nombre de boîtes et leur forme, une ligne de dix ou deux colonnes de cinq. Deux colonnes de cinq aident à voir 5 + 2 sans compter un par un.",
      ],
      [
        "@corps.boitesDix",
        "Reprendre ou recommencer",
        "En haut, « Annuler » défait le dernier geste (Ctrl+Z) et la corbeille enlève tous les jetons ; « Annuler » les remet. Le « ? » montre ces commandes une par une.",
      ],
    ],
  ],
  [
    "balanceNb",
    "Balance des nombres",
    "Accrocher des poids pour comparer deux côtés et écrire l’égalité.",
    [
      [
        "@manipuler.balance",
        "Accrocher des poids",
        "Glissez un poids de la réserve jusqu’à un crochet numéroté, ou cliquez sur un crochet : le poids s’y accroche et le fléau penche. Un poids sur 3 et un sur 5 équilibrent un poids sur 8.",
        [50, 85],
      ],
      [
        "#blCale",
        "Faire prévoir avant de lâcher",
        "« Caler le fléau » pose des cales : la balance reste horizontale. Les élèves prévoient de quel côté elle penchera, puis on retire les cales pour vérifier.",
      ],
      [
        "#blVoir",
        "Écrire ce que l’on voit",
        "L’œil montre ou cache l’égalité écrite sous la balance (3 + 5 = 8, ou < et > quand elle penche). Cachée, elle laisse les élèves la formuler eux-mêmes.",
      ],
      [
        "@corps.balanceNb",
        "Reprendre ou recommencer",
        "« Annuler » défait le dernier poids posé (Ctrl+Z) ; la corbeille vide les deux côtés, et « Annuler » les remet. Six poids au plus tiennent sur un même crochet.",
      ],
    ],
  ],
  [
    "triangleOps",
    "Triangle des opérations",
    "Placer trois nombres qui vont ensemble et faire rouler le triangle : addition et soustraction, multiplication et division.",
    [
      [
        "@manipuler.triangle",
        "Poser trois nombres",
        "Glissez un nombre sur un sommet du triangle : un sommet reçoit le tout, les deux autres les parties (leur nom" +
          " s’affiche au survol). Avec 8 pour le tout, 3 et 5 pour les parties, le triangle écrit 3 + 5 = 8. Le « ? »" +
          " posé sur un sommet en fait le nombre à trouver.",
        [50, 80],
      ],
      [
        "@manipuler.triangle",
        "Faire rouler le triangle",
        "Les flèches autour du triangle (ou les flèches du clavier) le font rouler à gauche ou à droite et le" +
          " retournent : la même famille de nombres donne 8 − 3 = 5, 8 − 5 = 3, 5 + 3 = 8. C’est" +
          " le lien entre addition et soustraction.",
      ],
      [
        "@corps.triangleOps",
        "Choisir les opérations",
        "L’écrou ouvre les réglages : « + et − » ou « × et ÷ », et « Autre nombre » pour écrire un nombre plus grand que ceux des tuiles.",
      ],
      [
        "@corps.triangleOps",
        "Reprendre ou recommencer",
        "« Annuler » défait le dernier geste (Ctrl+Z) ; la corbeille vide le triangle, et « Annuler » le remet.",
      ],
    ],
  ],
  [
    "reglettes",
    "Réglettes Cuisenaire",
    "Former des trains de réglettes, comparer leurs longueurs et écrire les calculs.",
    [
      [
        "@manipuler.reglettes",
        "Former des trains",
        "Un clic sur une réglette la place au bout du dernier train ; on peut aussi la glisser sur le tapis, à côté d’une autre. Chaque couleur a sa longueur : la blanche vaut 1, l’orange 10.",
        [20, 80],
      ],
      [
        "#rgEsc",
        "Montrer l’escalier",
        "« Escalier » pose les réglettes de la boîte de la plus petite à la plus grande : chaque marche a une unité de plus que la précédente.",
      ],
      [
        "#rgCmp",
        "Comparer deux trains",
        "« Comparer » tasse chaque rangée à gauche et montre l’écart avec le plus long train ; un clic sur l’écart y" +
          " pose la réglette qui le comble. « Écrire les calculs » ajoute 5 + 2 = 7 au bout de chaque train.",
      ],
      [
        "@corps.reglettes",
        "Régler la boîte et l’affichage",
        "L’écrou ouvre les réglages : une boîte de 1 à 5 ou de 1 à 10, et ce qui se voit sur les réglettes (nombres," +
          " unités, quadrillage, règle). « Annuler » et la corbeille reprennent ou vident le tapis.",
      ],
    ],
  ],
  [
    "comparer",
    "Comparer des nombres",
    "Deux nombres, cinq représentations à basculer sans les changer, le signe à faire prévoir, l’écart à montrer.",
    [
      [
        "@comparer.modes",
        "Choisir la représentation",
        "Les icônes du haut montrent les mêmes nombres en barres, en jetons alignés un à un, en dizaines et unités, sur" +
          " une droite graduée ou sur une balance. Changer de représentation garde les deux nombres : on" +
          " compare la même chose de plusieurs façons.",
      ],
      [
        "#cpA",
        "Régler les nombres",
        "− et + changent chaque nombre ; un clic sur un nombre permet de l’écrire. « Au hasard » en tire deux nouveaux et cache le signe. L’écrou règle la limite : 10, 20, 100 ou 1 000.",
      ],
      [
        "#boutonSigneComparaison",
        "Faire prévoir, puis vérifier",
        "Caché, le signe devient un point d’interrogation : les élèves disent lequel est le plus grand, puis un clic le" +
          " montre. L’écart montre ce que le plus grand a de plus : bout de barre," +
          " jetons sans partenaire, bond sur la droite.",
      ],
    ],
  ],
  [
    "projecteur",
    "Projecteur",
    "Éclairer une partie de l’écran et assombrir le reste, sur n’importe quel écran de Glacis.",
    [
      [
        "#pjForme",
        "Choisir la forme du faisceau",
        "« Rond » convient à une case ou à une image, « Rectangle » à une ligne de lecture. Le faisceau suit la souris" +
          " : un clic le fixe, et les clics passent alors dessous pour manipuler ce qui est éclairé.",
      ],
      [
        "#projecteurMoins",
        "Régler la taille",
        "« Plus petit » et « Plus grand » (touches − et +, ou la molette) adaptent le faisceau à ce que les élèves" +
          " doivent regarder. Une fois fixé, on le déplace par son bord et on le redimensionne par la poignée blanche.",
      ],
      [
        "#projecteurFixer",
        "Fixer ou laisser suivre",
        "« Fixer » (touche F) arrête le faisceau là où il est ; le même bouton le rend ensuite libre. La croix rouge" +
          " (ou Échap) éteint le projecteur. La touche P l’allume ou l’éteint depuis n’importe quel écran.",
      ],
    ],
  ],
];

export { tutoOutilsNombres };

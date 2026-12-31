/* Tutoriels de l'assistant, données du catalogue : les outils de mesure (minuteur, chrono, horloge, thermomètre,
   conversion, droite, fractions, monnaie, balance, multiplication).
   Couche : haut (accompagnement/). N'emploie rien : la liste est ajoutée au catalogue (partie « rituelsOutils ») par
     tutoriels-rituels-outils.js.
   Données : une liste de tutoriels [id, nom, description, étapes] ; chaque étape est (repère, titre, texte, geste, préparation).
   Accroches : aucune.
   Pourquoi ainsi : les outils sont trop nombreux pour un seul fichier de moins de 400 lignes de code ; la liste est coupée
     en deux (mesures, puis nombres) et reste dans l'ordre de la liste « Apprendre ». */

import { panneauOuvert } from "../coeur/panneaux-identifiants.js";
import { Minuteur } from "../outils/minuteur.js";

/* l'écrou d'un outil : ouvre (ou referme) son tiroir de réglages, le temps d'une étape */
const OUVRE_TIROIR = (/** @type {string} */ id) => () => {
  const panneau = panneauOuvert(id);
  if (!panneau?.querySelector(".tiroirReglages.ouvert"))
    /** @type {?HTMLElement} */ (panneau?.querySelector(".boutonReglagesPanneau"))?.click();
};
const FERME_TIROIR = (/** @type {string} */ id) => () => {
  const panneau = panneauOuvert(id);
  if (panneau?.querySelector(".tiroirReglages.ouvert"))
    /** @type {?HTMLElement} */ (panneau.querySelector(".boutonReglagesPanneau"))?.click();
};

/** @type {Array<[string, string, string, import("./assistant-tutoriels.js").LigneDeTutoriel[]]>} */
const tutoOutilsMesures = [
  [
    "minuteur",
    "Minuteur",
    "Choisir et ajuster une durée, lire le disque ou le cadran, comprendre pause et alerte.",
    [
      [
        "@minuteur.durees",
        "Choisir la durée",
        "Choisissez une durée (« 30 s » à « 1 h ») ou « Fin de l’activité », qui prend le temps restant de l’activité" +
          " en cours. Attention : choisir une durée pendant un décompte l’arrête et repart de la nouvelle durée. Vérifiez" +
          " le titre de l’activité, en haut. Ces réglages sont dans le tiroir, ouvert par l’écrou en haut de la fenêtre ;" +
          " il se referme quand on démarre le décompte.",
        null,
        () => Minuteur.deplier(),
      ],
      [
        "#minuteurDepart",
        "Démarrer ou suspendre",
        "Le même bouton démarre et met en pause. La pause fige le temps restant ; reprendre continue le décompte. «" +
          " Recommencer », à droite, revient à la durée choisie. Ce tutoriel ne démarre pas le minuteur.",
        null,
        FERME_TIROIR("minuteur"),
      ],
      [
        "@minuteur.ajuster",
        "Ajuster finement",
        "« − 5 min », « − 10 s », « + 10 s » et « + 5 min » ajustent la durée ; « − 1 min » et « + 1 min », de part et" +
          " d’autre du bouton de démarrage, restent visibles pendant le décompte. « Taper » (ou un clic sur les chiffres)" +
          " permet d’écrire la durée : 7, 7:30, 90 s ou 1 h 15, puis Entrée.",
        null,
        () => Minuteur.deplier(),
      ],
      [
        "#disqueDuMinuteur",
        "Lire le disque",
        "La part colorée part de midi et se vide vers midi au fil du temps ; elle change d’aspect dans la dernière" +
          " minute : c’est un repère pour la classe. « Disque » représente toute la durée choisie ; « Cadran 60 min »" +
          " montre les minutes qui restent sur un cadran d’une heure, numéroté dans le sens des aiguilles, et l’on peut" +
          " alors régler la durée en tirant la part colorée, à l’arrêt.",
      ],
      [
        "@minuteur.alerte",
        "Choisir l’affichage et l’alerte",
        "« Disque » ou « Cadran 60 min » choisit l’affichage ; les pastilles changent la couleur ; « Son à la fin »" +
          " prévient une minute avant la fin, puis à la fin. La pastille jaune « Réduire » range la fenêtre en bas de" +
          " l’écran. Le tutoriel ne touche pas à un minuteur déjà lancé.",
        null,
        () => Minuteur.deplier(),
      ],
    ],
  ],
  [
    "chrono",
    "Chronomètre",
    "Mesurer le temps écoulé et relever des tours.",
    [
      [
        "#chronometreChiffres",
        "Comprendre le compteur",
        "Le chronomètre compte le temps écoulé, alors que le minuteur décompte une durée. Le champ du haut rappelle ce" +
          " qui est mesuré ; les réglages (l’écrou ⚙) affichent ou masquent les dixièmes de seconde.",
      ],
      [
        "#chronometreDepart",
        "Démarrer et mettre en pause",
        "Le bouton lance ou suspend la mesure. Le temps cumulé est conservé à la reprise ; aucune mesure n’est lancée dans ce parcours.",
      ],
      [
        "#chronometreTour",
        "Noter un passage",
        "« Tour » relève un temps sans arrêter le compteur ; il ne s’active que pendant une mesure, d’où son aspect" +
          " grisé ici. « Remettre à zéro » efface la mesure et tous les tours : vérifiez avant de recommencer.",
      ],
    ],
  ],
  [
    "horloge",
    "Horloge",
    "Manipuler les aiguilles et faire lire ou placer une heure.",
    [
      [
        "@horloge.reglages",
        "Choisir la présentation",
        "Le niveau adapte les repères et la précision : heures entières au CP (case « demi-heures » pour aller plus" +
          " loin), demi-heures et quarts d’heure sur 24 heures au CE1, minutes et durées à partir du CE2. Commencez par" +
          " une présentation lisible, puis retirez progressivement les aides.",
        null,
        OUVRE_TIROIR("horloge"),
      ],
      [
        "#horlogeDessinSvg",
        "Déplacer les aiguilles",
        "Faites glisser une aiguille pour changer l’heure. Reliez le mouvement de la grande aiguille à celui de la petite, plutôt que de lire seulement l’heure écrite.",
        [90, 35],
        FERME_TIROIR("horloge"),
      ],
      [
        "#horlogeReponse",
        "Cacher l’heure écrite",
        "Masquez la réponse pour faire lire le cadran, puis révélez-la pour vérifier. Cette aide est indépendante du dessin des aiguilles.",
      ],
      [
        "#horlogePlacer",
        "Faire placer une heure",
        "« À placer » propose l’inverse : une heure écrite est donnée et l’on règle les aiguilles. Un bouton Vérifier" +
          " apparaît alors ; en cas d’erreur, la bonne position s’affiche en" +
          " pointillés. Le tutoriel ne lance pas d’exercice.",
      ],
    ],
  ],
  [
    "thermometre",
    "Thermomètre",
    "Lire l’échelle et relier les graduations à une température.",
    [
      [
        "@thermometre.reglages",
        "Choisir l’échelle",
        "L’écrou ouvre ce tiroir, ouvert pour l’exemple : la plage adapte les bornes et les graduations. Avant de lire une valeur, repérez l’unité et la valeur d’une graduation.",
        null,
        OUVRE_TIROIR("thermometre"),
      ],
      [
        "#thermometreDessinSvg",
        "Manipuler la température",
        "Faites glisser le liquide, utilisez la molette ou les boutons « Baisser » et « Monter » pour régler une" +
          " température. Comparez les valeurs de part et d’autre de zéro lorsque l’échelle le permet.",
        [0, 90],
        FERME_TIROIR("thermometre"),
      ],
      [
        "#thermometreCacher",
        "Faire chercher avant de révéler",
        "L’œil « Montrer ou cacher la valeur » masque la température écrite pour faire lire l’échelle. Le dé tire une" +
          " température au hasard, déjà cachée ; les repères de l’écrou ⚙ marquent" +
          " l’eau qui gèle, l’eau qui bout et le corps.",
      ],
    ],
  ],
  [
    "conversion",
    "Tableau de conversion",
    "Placer les unités avant de convertir une mesure.",
    [
      [
        "@conversion.familles",
        "Choisir la grandeur",
        "« Longueurs », « Masses », « Contenances » ou « Les trois » choisissent les unités du tableau. Le tableau sert" +
          " à aligner chaque chiffre avec son unité, pas à déplacer une virgule sans raison.",
      ],
      [
        "#conversionNombre",
        "Écrire la mesure",
        "Écrivez la mesure, choisissez son unité dans le menu voisin, puis « Placer » : le chiffre des unités va dans" +
          " la colonne de cette unité. On peut aussi cliquer dans une case et taper un chiffre.",
      ],
      [
        "#conversionConvertir",
        "Lire dans une autre unité",
        "Choisissez l’unité d’arrivée dans le menu après la flèche, puis « Convertir » : la virgule se déplace et les" +
          " zéros ajoutés apparaissent en orange. Faites expliquer pourquoi ces zéros sont nécessaires.",
      ],
    ],
  ],
  [
    "droite",
    "Droite graduée",
    "Choisir le pas, placer des nombres et faire des bonds.",
    [
      [
        "#droiteDebutValeur",
        "Repérer le début",
        "Le début de la droite et le pas donnent le sens des graduations ; on touche le début pour l’écrire. Faites lire deux repères avant de chercher un nombre intermédiaire.",
      ],
      [
        "#droitePasPlus",
        "Choisir le pas",
        "Les boutons moins et plus, à côté du pas, le font passer d’une unité à une dizaine ou à un nombre décimal : le" +
          " changer modifie la valeur des intervalles, pas seulement leur dessin. Attention, changer le pas ou le début" +
          " efface les points et les bonds. L’écrou garde aussi ces réglages, avec le" +
          " nombre de graduations et les nombres écrits.",
      ],
      [
        "#droiteDessinSvg",
        "Manipuler sur la droite",
        "Le mode choisi dans l’en-tête décide de l’effet d’un clic : « Nombres » cache ou montre un nombre, « Points »" +
          " place A, B, C…, « Bonds » relie un départ à une arrivée, « Zoom » agrandit un intervalle. Décrivez" +
          " chaque bond avec sa valeur et son sens.",
        [110, 0],
      ],
      [
        "#droiteLancerMystere",
        "Faire chercher un nombre",
        "« Nombre mystère » place un point d’interrogation sur une graduation au hasard ; un clic sur ce point révèle" +
          " le nombre, après justification. La corbeille, en haut, retire points, bonds et mystère.",
      ],
    ],
  ],
  [
    "fractions",
    "Fractions",
    "Choisir une représentation et comparer des parts.",
    [
      [
        "@fractions.formes",
        "Choisir le tout",
        "« Bande », « Disque », « Droite » et « Grille » représentent le tout de façons différentes ; la grille sert" +
          " aux fractions décimales. Vérifiez que les parts sont égales avant de nommer une fraction.",
      ],
      [
        "#fractionsZone",
        "Relier numérateur et dénominateur",
        "Le menu « parts », en bas, donne le dénominateur : le tout est partagé en parts égales ; − et +, à côté," +
          " donnent le numérateur : les parts coloriées. Un clic sur une part colorie jusqu’à elle.",
      ],
      [
        "#fractionComparer",
        "Comparer deux fractions",
        "Touchez « Comparer » en bas pour afficher une seconde fraction sous la première. Le signe <, > ou = reste" +
          " caché jusqu’au clic sur le bouton qui apparaît alors. Gardez le même tout pour comparer.",
      ],
    ],
  ],
  [
    "monnaie",
    "Monnaie",
    "Composer un prix, lire le total et vérifier un paiement.",
    [
      [
        "#monnaieReserveZone",
        "Prendre les pièces et billets",
        "Cliquez sur une pièce ou un billet de la réserve, ou faites-le glisser, pour le poser sur le tapis. L’écrou," +
          " en haut, propose les centimes (les pièces de 1 à 50 centimes) et les grands billets de 200 € et 500 €.",
      ],
      [
        "#tapisDeMonnaie",
        "Construire une somme",
        "Sur le tapis, on déplace une valeur en la tirant ; un clic la retire. Le bouton « Ranger » (en bas) aligne" +
          " billets et pièces par valeur, la corbeille (en haut) enlève tout. Une même" +
          " somme peut se composer de plusieurs façons.",
        [110, 20],
      ],
      [
        "#monnaieBasculeTotal",
        "Cacher ou révéler le total",
        "Le total peut rester caché pendant la recherche. Le montrer sert de vérification après les explications.",
      ],
      [
        "#monnaiePrix",
        "Travailler un paiement",
        "« Un prix » tire une somme à payer, vide le tapis et cache le total. Le bouton principal devient Vérifier, qui" +
          " contrôle le paiement, et une ampoule montre la solution : la façon de payer avec le moins de pièces et de" +
          " billets. Le tutoriel ne tire aucun prix.",
      ],
    ],
  ],
  [
    "balance",
    "Balance à plateaux",
    "Comparer des masses et raisonner sur l’équilibre.",
    [
      [
        "@balance.modes",
        "Choisir le type d’activité",
        "« Masses » utilise des masses marquées et des objets ; « Égalités », des jetons nombres et une valeur inconnue" +
          " à trouver. Changer de mode vide les plateaux. Précisez ce que représente chaque jeton avant de comparer.",
      ],
      [
        "#balanceDessin",
        "Déposer sur les plateaux",
        "Glissez un jeton du bas sur la moitié gauche ou droite de la balance : il se pose sur ce plateau. Un jeton" +
          " posé se glisse vers l’autre plateau, ou hors de la balance pour le retirer ; un simple clic le retire aussi." +
          " Un clic sur un jeton du bas le pose sur le dernier plateau utilisé. Le côté le plus lourd descend.",
        [85, 20],
      ],
      [
        "#balanceBasculeTotaux",
        "Différencier observation et calcul",
        "« Totaux » montre ou cache la masse de chaque plateau (l’œil dit ce qui est montré) : cachés, la recherche" +
          " s’appuie sur l’équilibre. « Masses des objets » révèle ensuite la masse de chaque objet pour vérifier.",
      ],
    ],
  ],
  [
    "multiplication",
    "Table de multiplication",
    "Lire les croisements, cacher des cases et utiliser le flash.",
    [
      [
        "@multiplication.reglages",
        "Choisir l’étendue",
        "L’écrou ouvre ce tiroir, ouvert pour l’exemple : « Jusqu’à » fixe la taille du tableau. Les boutons de «" +
          " Tables : » choisissent celles utilisées par les trous et le flash. Travaillez d’abord les" +
          " tables connues avant d’agrandir l’ensemble.",
        null,
        OUVRE_TIROIR("multiplication"),
      ],
      [
        "#multiplicationGrille",
        "Lire une intersection",
        "Une ligne et une colonne désignent les deux facteurs ; la case à leur croisement donne le produit. Un clic sur" +
          " une case la cache ou la montre ; un clic sur un nombre de la première ligne ou colonne surligne sa table.",
        null,
        FERME_TIROIR("multiplication"),
      ],
      [
        "#tableTrous",
        "Faire compléter des trous",
        "« Des trous » cache une case sur trois, au hasard, dans les tables choisies. « Tout cacher » et « Tout montrer » changent l’aide donnée, pas les tables choisies.",
      ],
      [
        "#multiplicationHasard",
        "Passer au flash",
        "« Flash » affiche une multiplication des tables choisies, réponse cachée. Laissez chercher puis révélez ; la" +
          " barre d’espace révèle puis passe à la suivante tant que le flash est" +
          " ouvert. Le tutoriel ne lance pas de flash.",
      ],
    ],
  ],
];

export { tutoOutilsMesures };

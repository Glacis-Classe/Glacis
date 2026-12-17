/* Tutoriels de l'assistant, catalogue : les rituels (quatre étapes par onglet), la boîte à outils, le calendrier et les outils personnels.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel),
     tutoriels-accueil.js (tutoRituel, tutoOutil) et les écrans des rituels et des outils.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { tutoOutil, tutoPanneau, tutoRituel } from "./tutoriels-accueil.js";
import { Tour } from "./visites-guidees.js";
import { VueCal } from "../calendrier/calendrier.js";
import { ONG_IC } from "../coeur/onglets.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Minuteur } from "../outils/minuteur.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { Outils } from "../outils/outils.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { ritPrefs, ritRegler } from "../rituels/rituels.js";

/* l'écrou d'un outil : ouvre (ou referme) son tiroir de réglages, le temps d'une étape */
const OUVRE_TIROIR = id => () => {
  if (!document.querySelector(`#p-${id} .tiroirReg.ouvert`))
    document.querySelector(`#p-${id} .boutonReglagesPanneau`)?.click();
};
const FERME_TIROIR = id => () => {
  if (document.querySelector(`#p-${id} .tiroirReg.ouvert`))
    document.querySelector(`#p-${id} .boutonReglagesPanneau`)?.click();
};

/* Rituels : quatre étapes propres à chaque onglet (revue du 9 novembre 2026 : libellés et commandes réels de chaque rituel) ;
     les réglages repliés sont dépliés le temps du tutoriel (prefs.rituels, rétabli à la fin). */
const tutoDeplier = () => {
  if (ritPrefs().optionsRepliees) {
    ritRegler(prefs => (prefs.optionsRepliees = false));
    Rituels.rendre();
  }
};
/** @type {Array<[string, string, string, Array<Array<*>>]>} */
const tutoRituels = [
  [
    "calcul",
    "Calcul mental",
    "Choisir l’activité et faire expliciter les procédures.",
    [
      [
        '#top [data-o="calcul"]',
        "Choisir ce que l’on travaille",
        "L’onglet « Calcul mental » réunit deux activités : le calcul réfléchi travaille une procédure, la fluence" +
          " automatise des faits déjà enseignés. On passe de l’une à l’autre avec le menu « Activité », juste en dessous.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "Réglez le « Niveau », le palier (« Avec aide », « En autonomie », « Approfondir ») et « Nombres jusqu’à » ;" +
          " les autres menus suivent l’« Activité » : objectif en calcul réfléchi, tâche et temps en fluence. La période" +
          " suit le calendrier, elle ne se choisit pas.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "Les cartes du centre sont projetées. « Suivant » (ou la flèche →) révèle la réponse suivante, un clic sur une" +
          " carte la montre ou la cache, l’œil « Tout montrer » révèle tout. Le dé « Nouvelle série » tire" +
          " d’autres calculs : le tutoriel ne le fait pas.",
      ],
      [
        "@rituels.garder",
        "Garder et reprendre",
        "Le cadenas « Garder cette série » fige ces calculs, même après fermeture ; « Imprimer » et « PDF » donnent une" +
          " fiche élève. « Séances » rouvre les rituels sauvegardés par « Sauvegarder les rituels », rangés par niveau et" +
          " période, ceux de la période en cours d’abord, si un dossier est relié." +
          " Le tutoriel ne garde ni n’imprime rien.",
      ],
    ],
  ],
  [
    "flash",
    "Flash Maths",
    "Régler un court rituel de reconnaissance ou de calcul.",
    [
      [
        '#top [data-o="flash"]',
        "Choisir ce que l’on travaille",
        "« Flash Maths » montre un nombre un court instant, sous une forme à reconnaître : dé, doigts, dizaines," +
          " collection… Il est proposé d’office en GS et au CP ; pour les autres niveaux, le rouage «" +
          " Choisir les onglets affichés » l’ajoute.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "Choisissez la plage (« Nombres de »), cochez les représentations (« Dé », « Doigts », « Dizaines »…) et la" +
          " durée d’« Affichage ». Le bouton « Conseillé » applique le réglage prévu pour la" +
          " période en cours, d’après le calendrier.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "« Suivant » montre un nombre pendant la durée d’« Affichage », puis le cache ; « Montrer la réponse » donne" +
          " ensuite sa valeur. Laissez répondre sur l’ardoise avant de révéler. Le tutoriel ne tire aucune carte.",
      ],
      [
        "#rsBarre",
        "Garder et reprendre",
        "Chaque carte est tirée sur le moment : pas de série à garder ni de fiche à imprimer. « Sauvegarder les rituels" +
          " » range tous les onglets, réglages de Flash Maths compris, et « Séances » les rouvre, rangés par" +
          " niveau et période, si un dossier est relié.",
      ],
    ],
  ],
  [
    "nombre",
    "Explorer un nombre",
    "Passer des cartes à la fleur et relier les représentations.",
    [
      [
        '#top [data-o="nombre"]',
        "Choisir ce que l’on travaille",
        "« Explorer un nombre » présente un même nombre sous plusieurs formes : en cartes de questions ou en fleur. Faites expliquer les liens entre les représentations.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "« Vue » présente le nombre en cartes ou en fleur. « Nombre » prend celui proposé pour la période, le nombre de" +
          " jours d’école ou un nombre choisi. Le palier (« Avec aide », « En autonomie », « Approfondir ») règle l’aide.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "Le nombre est projeté au centre avec ses questions. « Suivant » révèle les réponses une à une, un clic sur une" +
          " carte la montre ou la cache, l’œil « Tout montrer » révèle tout. En vue" +
          " fleur, on dévoile les pétales un par un.",
      ],
      [
        "@rituels.garder",
        "Garder et reprendre",
        "Le cadenas « Garder cette série » fige ce nombre et ses questions, en cartes comme en fleur ; « Imprimer » et" +
          " « PDF » donnent une fiche élève. « Séances » rouvre les rituels sauvegardés par « Sauvegarder les rituels »," +
          " rangés par niveau et période, ceux de la période en cours d’abord, si un dossier est relié.",
      ],
    ],
  ],
  [
    "lecture",
    "Lecture flash",
    "Choisir les mots et maîtriser leur durée d’affichage.",
    [
      [
        '#top [data-o="lecture"]',
        "Choisir ce que l’on travaille",
        "« Lecture flash » montre un mot un instant : la classe le lit à voix haute, en chœur ou un élève. Au CP, la" +
          " liste reprend les mots outils, ceux qui servent aussi à vérifier le mot et la phrase du jour.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "Le bouton ✎ Liste… du niveau ouvre la liste des mots, à modifier si besoin. Le palier règle la durée d’affichage : « Avec aide » 2 s, « En autonomie » 1 s, « Approfondir » 0,5 s.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "« Suivant » affiche un mot pendant la durée du palier, puis le cache ; « Remontrer le mot » le montre de nouveau, sans changer la série. Le tutoriel n’affiche aucun mot.",
      ],
      [
        "@rituels.garder",
        "Garder et reprendre",
        "Le cadenas « Garder cette série » conserve l’ordre des mots ; « Imprimer » prépare une grille de mots à lire" +
          " en une ou deux minutes, « PDF » l’enregistre. « Séances » rouvre les rituels sauvegardés par « Sauvegarder" +
          " les rituels », rangés par niveau et période, ceux de la période en cours d’abord, si un dossier est relié.",
      ],
    ],
  ],
  [
    "mot",
    "Mot et phrase du jour",
    "Construire un court travail de langue cohérent.",
    [
      [
        '#top [data-o="mot"]',
        "Choisir ce que l’on travaille",
        "« Mot et phrase du jour » écrit en cursive, sur des lignes Seyès, le mot et la phrase que vous tapez, avec un" +
          " défi adapté au niveau. Ce support sert à observer et à verbaliser ; il ne remplace pas votre consigne.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "Tapez le mot dans « Mot » et la phrase dans « Phrase » : ils sont enregistrés pour la journée. « vérifier »" +
          " signale ce qui n’est pas décodable d’après « Sons étudiés… », à tenir à jour. Le tutoriel n’écrit rien.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "Le mot et la phrase tapés s’affichent ici en grand, en cursive sur lignes Seyès, avec un défi du niveau. Tant" +
          " que « Mot » et « Phrase » sont vides, la zone l’indique. Le tutoriel ne saisit rien.",
      ],
      [
        "#rsBarre",
        "Garder et reprendre",
        "Le mot et la phrase restent enregistrés avec la journée : rien à garder ni à imprimer ici. « Sauvegarder les" +
          " rituels » range tous les onglets, mot et phrase compris, et « Séances » les rouvre, rangés par" +
          " niveau et période, si un dossier est relié.",
      ],
    ],
  ],
  [
    "pb",
    "Résoudre un problème",
    "Choisir l’objectif, révéler progressivement et reprendre.",
    [
      [
        '#top [data-o="pb"]',
        "Choisir ce que l’on travaille",
        "« Problèmes » propose un énoncé à résoudre, choisi selon le niveau et l’objectif. Présentez d’abord l’énoncé ; laissez chercher et expliquer avant de montrer une aide ou la réponse.",
      ],
      [
        "#ritReglages",
        "Adapter avant de commencer",
        "« Objectif » choisit le type de problème, avec les conseils de la période en cours ; « Pratique » propose" +
          " apprendre, s’entraîner ou revoir. « Nombres jusqu’à » limite les nombres des énoncés. La période" +
          " suit le calendrier, elle ne se choisit pas.",
        null,
        tutoDeplier,
      ],
      [
        "#ritZone",
        "Piloter le rythme",
        "L’énoncé est projeté ; l’adulte le lit à la classe. « Aide », « Représentation » et « Correction » se" +
          " dévoilent à la demande, ou dans l’ordre avec la flèche →, qui tire ensuite un nouveau problème. « Illustrer »" +
          " dessine dans les barres du schéma les objets de l’énoncé (des pièces de 1 € pour les prix ; au-delà de 20," +
          " des barquettes de 10), pour les quantités connues ; la correction complète le dessin. « Manipuler » pose ces" +
          " objets sur un tapis : on les déplace, on sélectionne une zone en maintenant le clic dans le vide, on fait des" +
          " paquets de 10 et on les casse, comme dans le tableau de numération. « Nouveau problème » en tire" +
          " un aussi ; le tutoriel n’en tire aucun.",
      ],
      [
        "@rituels.garder",
        "Garder et reprendre",
        "Le cadenas « Garder cette série » fige ce problème, même après fermeture ; « Imprimer » et « PDF » en font une" +
          " fiche. « Séances » rouvre les rituels sauvegardés par « Sauvegarder les rituels », rangés par niveau et" +
          " période, ceux de la période en cours d’abord, si un dossier est relié." +
          " Le tutoriel ne garde ni n’imprime rien.",
      ],
    ],
  ],
];
for (const [id, nom, description, etapes] of tutoRituels)
  AjouterTutoriel.rituelsOutils(
    "rituel-" + id,
    nom,
    description,
    "rituels",
    ONG_IC[id] || "rituel",
    ["rit:" + id],
    tutoRituel(id),
    etapes
  );
/** @type {Array<[string, string, string, Array<Array<*>>]>} */
const tutoOutils = [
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
        "#mnDisc",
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
        "#chTour",
        "Noter un passage",
        "« Tour » relève un temps sans arrêter le compteur ; il ne s’active que pendant une mesure, d’où son aspect" +
          " grisé ici. « Zéro » efface la mesure et tous les tours : vérifiez avant de recommencer.",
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
        "#hzPlac",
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
        "#thCach",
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
        "#frZone",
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
        "#mnTapis",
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
        "#balSvg",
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
        "#tmTrous",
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
          if (!document.querySelector("#p-tabnombres .tiroirReg.ouvert"))
            document.querySelector("#p-tabnombres .boutonReglagesPanneau")?.click();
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
        "#tnMyst",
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
          if (!document.querySelector("#p-numeration .tiroirReg.ouvert"))
            document.querySelector("#p-numeration .boutonReglagesPanneau")?.click();
        },
      ],
      [
        "#numerationChampNombre",
        "Placer un nombre",
        "Écrivez un nombre puis « Placer » : il s’inscrit dans la ligne choisie. On peut aussi cliquer dans une case et" +
          " taper un chiffre. Les boutons de « Révéler » montrent lecture, décomposition, matériel, monnaie…",
        null,
        () => document.querySelector("#p-numeration")?.dispatchEvent(new Event("tiroir:ferme")),
      ],
      [
        "#nmZone",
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
        "#cpSigne",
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
        "#pjMoins",
        "Régler la taille",
        "« Plus petit » et « Plus grand » (touches − et +, ou la molette) adaptent le faisceau à ce que les élèves" +
          " doivent regarder. Une fois fixé, on le déplace par son bord et on le redimensionne par la poignée blanche.",
      ],
      [
        "#pjFixer",
        "Fixer ou laisser suivre",
        "« Fixer » (touche F) arrête le faisceau là où il est ; le même bouton le rend ensuite libre. La croix rouge" +
          " (ou Échap) éteint le projecteur. La touche P l’allume ou l’éteint depuis n’importe quel écran.",
      ],
    ],
  ],
];
for (const [id, nom, description, lignes] of tutoOutils)
  AjouterTutoriel.rituelsOutils(
    "outil-" + id,
    nom,
    description,
    "outils",
    {
      chrono: "chrono",
      tabnombres: "tabNombres",
      thermometre: "thermo",
      numeration: "numer",
      conversion: "conv",
      multiplication: "multi",
      fractions: "fraction",
      boitesDix: "points",
      balanceNb: "balance",
      triangleOps: "operations",
      comparer: "comparer",
    }[id] || id,
    ["outil:" + id, "outils"],
    tutoOutil(id),
    lignes
  );
AjouterTutoriel.rituelsOutils(
  "calendrier",
  "Utiliser le calendrier",
  "Rituel de la date, mois et jours de classe.",
  "outils",
  "calendrier",
  ["outil:calendrier", "journee", "outils"],
  tutoPanneau("calendrier", () => VueCal.ouvrir()),
  [
    [
      "@corps.calendrier",
      "Lire le mois",
      "Les jours de classe sont en blanc ; les autres sont grisés, avec le nom des vacances et des jours fériés. «" +
        " Mois précédent », « Aujourd’hui » et « Mois suivant » changent de mois, comme les flèches ←" +
        " → du clavier, hors Tableaux et Rituels.",
    ],
    [
      "@calendrier.grille",
      "Faire le rituel de la date",
      "Un clic sur un jour le barre d’une croix rouge, ou retire la croix : c’est enregistré dans le calendrier. «" +
        " Cocher tous les jours passés de ce mois » barre d’un coup les jours passés" +
        " du mois. Le tutoriel ne barre aucun jour.",
    ],
    [
      "#calEdit",
      "Modifier le calendrier",
      "« Modifier », protégé par le code de la classe s’il existe, passe en modification : un clic sur un jour ouvre" +
        " alors son réglage (école ou pas, étiquette, note). À droite : le rang du jour d’école et les événements « À" +
        " venir ». Le tutoriel n’ouvre pas la modification.",
    ],
  ]
);
AjouterTutoriel.rituelsOutils(
  "outils-personnels",
  "Retrouver ou créer un outil personnel",
  "Choisir les outils affichés et préparer un support-image.",
  "outils",
  "outils",
  ["outils"],
  tutoPanneau("outils", () => Outils.ouvrir()),
  [
    [
      "@corps.outils",
      "La boîte à outils",
      "La languette à la mallette, au bord gauche sous l’ampoule (ou la touche O), ouvre cette fenêtre sur tous les" +
        " écrans, Tableaux compris : les outils de Glacis et vos outils-images ; un clic en prend un, le crayon ✎" +
        " modifie un outil-image. L’épingle garde la boîte ouverte quand on y prend un outil. Un outil masqué se" +
        " retrouve avec le rouage « Choisir les outils affichés ».",
      null,
      () => {
        if (document.querySelector("#p-outilEd") && !Tour.origine?.panneaux.has("p-outilEd"))
          Panneaux.fermer("outilEd");
        if (Outils.reglage) {
          Outils.retablir({ reglage: false });
          Outils.rendre();
        }
      },
    ],
    [
      "@corps.outils",
      "Adapter la grille",
      "Le rouage « Choisir les outils affichés » remplace la grille par cette liste : décochez un outil pour le" +
        " masquer, recochez-le pour le retrouver, puis « Terminé ». Le même choix vaut dans Explorer (onglet Outils, «" +
        " Choisir les outils affichés »). Chaque case s’enregistre aussitôt : le tutoriel n’en change aucune.",
      null,
      () => {
        if (document.querySelector("#p-outilEd") && !Tour.origine?.panneaux.has("p-outilEd"))
          Panneaux.fermer("outilEd");
        if (!Outils.reglage) {
          Outils.retablir({ reglage: true });
          Outils.rendre();
        }
      },
    ],
    [
      "@corps.outilEd",
      "Créer à partir d’une image",
      "« Nouvel outil » ouvre cette fenêtre : nom affiché, icône et image (« Choisir l’image… »), avec d’autres" +
        " onglets possibles. Rien n’est créé sans « Créer l’outil » ; la fenêtre se ferme à" +
        " la fin du tutoriel, sans fichier choisi.",
      null,
      () => {
        if (Outils.reglage) {
          Outils.retablir({ reglage: false });
          Outils.rendre();
        }
        if (!document.querySelector("#p-outilEd")) OutilsPerso.editer(null);
      },
    ],
  ]
);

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
import { tutoOutilsMesures } from "./tutoriels-outils-mesures.js";
import { tutoOutilsNombres } from "./tutoriels-outils-nombres.js";
import { Tour } from "./visites-guidees.js";
import { VueCal } from "../calendrier/calendrier.js";
import { ONG_IC } from "../coeur/onglets.js";
import { Panneaux } from "../coeur/panneaux.js";
import { OutilsPerso } from "../outils/outils-perso.js";
import { Outils } from "../outils/outils.js";
import { Rituels } from "../rituels/onglet-rituels.js";
import { ritPrefs, ritRegler } from "../rituels/rituels.js";

/* Rituels : quatre étapes propres à chaque onglet (revue du 9 novembre 2026 : libellés et commandes réels de chaque rituel) ;
     les réglages repliés sont dépliés le temps du tutoriel (prefs.rituels, rétabli à la fin). */
const tutoDeplier = () => {
  if (/** @type {{optionsRepliees?: boolean}} */ (ritPrefs()).optionsRepliees) {
    ritRegler(prefs => (prefs.optionsRepliees = false));
    Rituels.rendre();
  }
};
/** @type {Array<[string, string, string, import("./assistant-tutoriels.js").LigneDeTutoriel[]]>} */
const tutoRituels = [
  [
    "calcul",
    "Calcul mental",
    "Choisir l’activité et faire expliciter les procédures.",
    [
      [
        '#top [data-onglet-rituel="calcul"]',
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
        "#zoneDuRituel",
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
        '#top [data-onglet-rituel="flash"]',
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
        "#zoneDuRituel",
        "Piloter le rythme",
        "« Suivant » montre un nombre pendant la durée d’« Affichage », puis le cache ; « Montrer la réponse » donne" +
          " ensuite sa valeur. Laissez répondre sur l’ardoise avant de révéler. Le tutoriel ne tire aucune carte.",
      ],
      [
        "#barreDesSeancesDuRituel",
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
        '#top [data-onglet-rituel="nombre"]',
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
        "#zoneDuRituel",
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
        '#top [data-onglet-rituel="lecture"]',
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
        "#zoneDuRituel",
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
        '#top [data-onglet-rituel="mot"]',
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
        "#zoneDuRituel",
        "Piloter le rythme",
        "Le mot et la phrase tapés s’affichent ici en grand, en cursive sur lignes Seyès, avec un défi du niveau. Tant" +
          " que « Mot » et « Phrase » sont vides, la zone l’indique. Le tutoriel ne saisit rien.",
      ],
      [
        "#barreDesSeancesDuRituel",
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
        '#top [data-onglet-rituel="pb"]',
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
        "#zoneDuRituel",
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
    /** @type {Object<string, string>} */ (ONG_IC)[id] || "rituel",
    ["rit:" + id],
    tutoRituel(id),
    etapes
  );
for (const [id, nom, description, lignes] of [...tutoOutilsMesures, ...tutoOutilsNombres])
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
        if (
          document.querySelector("#panneau-editionOutilPerso") &&
          !Tour.origine?.panneaux.has("panneau-editionOutilPerso")
        )
          Panneaux.fermer("editionOutilPerso");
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
        if (
          document.querySelector("#panneau-editionOutilPerso") &&
          !Tour.origine?.panneaux.has("panneau-editionOutilPerso")
        )
          Panneaux.fermer("editionOutilPerso");
        if (!Outils.reglage) {
          Outils.retablir({ reglage: true });
          Outils.rendre();
        }
      },
    ],
    [
      "@corps.editionOutilPerso",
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
        if (!document.querySelector("#panneau-editionOutilPerso")) OutilsPerso.editer(null);
      },
    ],
  ]
);

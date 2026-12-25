/* Tutoriels de l'assistant, catalogue : les Résultats (appréciations, bilans), la fluence, les Réglages (thème,
   dossier, classe, remplacement), les rapports, la cantine à l'avance, Explorer, le dock, les sites, l'assistant ;
   puis les gestes à essayer en démonstration (essaiTutoriel), qui complètent des étapes d'ici ou d'autres modules.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel, essaiTutoriel),
     tutoriels-tableaux.js (tutoTabDans : la fluence, rangée ici), les tutoriels d'autres modules (essaiTutoriel attend
     leurs étapes, chargées avant ou après), assistant.js (l'ouvrir sur ses conseils) et les écrans concernés.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { ouvrirReglages, RubriquesReglages } from "./reglages.js";
import { tutoTabDans } from "./tutoriels-tableaux.js";
import { $ } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { Resultats } from "../resultats/resultats.js";
import { Fluence } from "../tableaux/fluence.js";
import { Lecture } from "../tableaux/lecture.js";
import { Tableau } from "../tableaux/tableaux.js";

/* Résultats : appréciations et livret, bilans et classeur Excel (espace protégé par le code) */
const tutoResultats = (/** @type {string} */ nomVue) => () => {
  if (vue !== "res") Resultats.ouvrir();
  if (Resultats.vue !== nomVue) {
    Resultats.choisirVue(nomVue);
    Resultats.rendre();
  }
};
AjouterTutoriel.reglages(
  "resultats-appreciations",
  "Rédiger les appréciations et le livret",
  "Brouillons proposés, périodes, informations du livret scolaire.",
  "classe",
  "bulle",
  ["res", "classe-privee"],
  () => {
    if (vue !== "res") return Resultats.ouvrir();
  },
  [
    [
      "@resultats.barre",
      "Ouvrir les appréciations",
      "« Appréciations » réunit, pour chaque période, l’appréciation générale et celles des disciplines. Elles" +
        " s’appuient sur ce qui a été noté dans « Saisie ». Évitez de projeter cet écran devant la classe.",
      null,
      tutoResultats("appr"),
    ],
    [
      "#resultatsSousOnglets",
      "Choisir la période et la vue",
      "P1 à P5 choisissent la période. « Par élève » montre tout le bilan d’un élève, « Par discipline » toute la classe pour une discipline. Le compteur indique combien de bilans sont complets.",
      null,
      tutoResultats("appr"),
    ],
    [
      "#resultatsZoneDeTravail",
      "Partir d’une proposition",
      "« Proposer » rédige un brouillon d’après la grille de la période : à relire et à corriger, toujours. « Amorces… » donne des débuts de phrase. Le tutoriel n’écrit rien.",
      null,
      tutoResultats("appr"),
    ],
    [
      "#resultatsInfosLivret",
      "Compléter le livret scolaire",
      "« Livret (LSU) » ouvre les informations qu’attend le livret scolaire unique : UAI de l’école, identifiant de" +
        " la classe, dates des périodes, INE des élèves. Le bouton signale ce qui manque encore.",
      null,
      tutoResultats("appr"),
    ],
  ],
  true
);
AjouterTutoriel.reglages(
  "resultats-bilans",
  "Lire les bilans et relier Excel",
  "Bilans de la classe, groupes de besoin, classeur lié, notation.",
  "classe",
  "resultats",
  ["res", "classe-privee"],
  () => {
    if (vue !== "res") return Resultats.ouvrir();
  },
  [
    [
      "#resultatsSousOnglets",
      "Choisir le bilan",
      "« La classe », « Un élève » ou « Par compétence » : trois lectures des mêmes résultats, pour l’année ou pour une période. « Imprimer » donne la page affichée.",
      null,
      tutoResultats("bilan"),
    ],
    [
      "#resultatsZoneDeTravail",
      "Former des groupes de besoin",
      "« Par compétence » range les élèves selon leur réussite : les colonnes des non acquis et des partiellement" +
        " acquis donnent des groupes de besoin tout prêts. Une case vide n’est" +
        " pas un échec : l’élève n’a pas été évalué.",
      null,
      tutoResultats("bilan"),
    ],
    [
      "#resultatsLierExcel",
      "Relier un classeur Excel",
      "Ce bouton relie les résultats à un classeur rangé dans le dossier de la classe : une feuille par discipline," +
        " mise à jour à chaque saisie et relue si vous la modifiez dans Excel. Sans dossier relié, il propose" +
        " d’exporter ou d’importer une copie. Le classeur porte les prénoms : il ne se diffuse pas.",
      null,
      tutoResultats("bilan"),
    ],
    [
      "#resultatsReglages",
      "Régler la notation",
      "Le rouage règle la notation (modèles du livret, acquis ou en cours, feu tricolore, visages, lettres), la note facultative et les périodes du livret. Le code peut être demandé.",
      null,
      tutoResultats("bilan"),
    ],
  ],
  true
);
/* Lecture : la fluence chronométrée */
const tutoTexteFluence = () => {
  if (!Lecture.reglages().source) {
    Tableau.regler(tableau => {
      tableau.lecture.source = { type: "texte" };
      tableau.lecture.texte = "Léo a vu la lune.\nElle brille dans le ciel.";
    });
    Tableau.rendre();
  }
};
const tutoFluenceOuverte = () => {
  tutoTexteFluence();
  if (!Fluence.actif) Fluence.basculer();
};
tutoTabDans(AjouterTutoriel.reglages)(
  "lecture-fluence",
  "Mesurer la fluence de lecture",
  "Chronométrer une lecture, noter les erreurs, suivre les progrès.",
  "lecture",
  [
    [
      "#acLFlu",
      "Ouvrir la fluence",
      "Si aucun support n’était ouvert, un court texte d’exemple est affiché jusqu’à la fin du tutoriel. « Fluence »," +
        " dans le dock, ouvre le chronomètre de lecture : il compte les mots correctement lus par minute.",
      null,
      tutoTexteFluence,
    ],
    [
      "@fluence.panneau",
      "Préparer la mesure",
      "La fenêtre « Fluence » est ouverte pour l’exemple, à droite du texte. Choisissez l’« Élève » et la « Durée » ;" +
        " cochez « texte préparé » si l’élève a déjà travaillé ce texte. Un clic sur" +
        " un mot du texte change le mot de départ.",
      null,
      tutoFluenceOuverte,
    ],
    [
      "#fluenceDepart",
      "Chronométrer",
      "« Top départ » (ou la barre d’espace) lance le chronomètre. Pendant la lecture, cliquez les mots mal lus ; à" +
        " la fin du temps, indiquez le dernier mot lu : Glacis calcule le score. Le tutoriel ne lance rien.",
      null,
      tutoFluenceOuverte,
    ],
    [
      "#boutonResultatsFluence",
      "Suivre les progrès",
      "« Résultats de la classe » réunit les mesures de chaque élève, avec les repères du programme pour le niveau. Elles sont rangées dans le dossier de la classe, jamais projetées par défaut.",
      null,
      tutoFluenceOuverte,
    ],
  ]
);
/* Réglages : thèmes, dossier et sauvegardes, classe et code, remplacement */
const tutoReglages = (/** @type {string} */ id) => () => RubriquesReglages.montrer(null, id),
  tutoReglagesOuvrir = () => {
    if (!$("#panneau-reglages")) return ouvrirReglages();
  };
AjouterTutoriel.reglages(
  "reglages-theme",
  "Changer de thème",
  "Choisir, masquer ou importer des thèmes.",
  "reglages",
  "palette",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#reglagesRubrique-apparence",
      "Ouvrir l’apparence",
      "La rubrique « Apparence » réunit le thème et l’affichage (projection contrastée, mode léger).",
      null,
      tutoReglages("apparence"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Choisir un thème",
      "Un clic sur un thème le choisit : il reste en place jusqu’au prochain choix, sans changer tout seul avec les" +
        " mois. La croix d’un thème d’origine le masque. « Importer des thèmes… » ajoute une collection ; « Collection" +
        " » passe de l’une à l’autre. Le tutoriel ne change pas de thème.",
      null,
      tutoReglages("apparence"),
    ],
  ],
  true
);
/* le mode TBI / ENI (29 novembre 2026, demande : savoir où il se trouve) */
AjouterTutoriel.reglages(
  "reglages-tbi",
  "Activer le mode TBI / ENI",
  "Écrire au stylet ou au doigt sur un tableau blanc interactif : où se règle le mode et ce qu’il ajoute.",
  "reglages",
  "stylo",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#reglagesRubrique-apparence",
      "Ouvrir l’apparence",
      "Le mode TBI se règle dans la rubrique « Apparence » des Réglages, avec l’affichage.",
      null,
      tutoReglages("apparence"),
    ],
    [
      "@reglages.affichage",
      "Cocher le mode TBI / ENI",
      "« Mode TBI / ENI (sur ce poste) » ne vaut que pour cet ordinateur : cochez-le sur le PC relié au tableau" +
        " interactif, pas sur celui de la maison. Les outils Écrire et Effacer se placent alors au début du dock des" +
        " Tableaux, et une pastille ronde, en bas à gauche, permet d’écrire par-dessus les" +
        " autres écrans. Le tutoriel ne coche rien.",
      null,
      tutoReglages("apparence"),
    ],
  ],
  true
);
AjouterTutoriel.reglages(
  "reglages-dossier",
  "Relier le dossier et sauvegarder",
  "Où sont les données de la classe, et leurs copies de secours.",
  "reglages",
  "dossier",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#reglagesRubrique-dossier",
      "Ouvrir la rubrique",
      "« Dossier et sauvegardes » : l’endroit où sont rangées les données de la classe, et leurs copies de secours.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Relier le dossier de la classe",
      "La première section relie le dossier de la classe, celui que votre service de synchronisation recopie : toutes" +
        " les données y sont rangées, et seulement là. Sur un autre ordinateur, relier" +
        " le même dossier suffit à tout retrouver.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Sauvegarder et restaurer",
      "« Sauvegardes » : une fois le dossier relié, Glacis copie les données chaque semaine et quand vous le" +
        " demandez, et garde les dernières copies. Restaurer une copie met d’abord de côté les données actuelles.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Nommer cet ordinateur",
      "« Ce poste » donne un nom à cet ordinateur : si Glacis est ouvert en même temps ailleurs avec le même dossier, un message prévient, pour éviter les doublons.",
      null,
      tutoReglages("dossier"),
    ],
  ],
  true
);
AjouterTutoriel.reglages(
  "reglages-classe",
  "Tenir la classe à jour",
  "Niveaux, liste des élèves, code de protection.",
  "reglages",
  "eleves",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#reglagesRubrique-classe",
      "Ouvrir la rubrique",
      "« La classe » réunit la configuration des niveaux, la liste des élèves et l’emploi du temps Excel.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Configurer les niveaux",
      "« Configuration de la classe » : cliquez sur les niveaux (trois au plus) pour une classe à un niveau, un cours" +
        " double ou triple, puis « Appliquer cette configuration… ». La journée, les rituels, les outils et les" +
        " résultats s’y adaptent. Le tutoriel n’applique rien.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#reglagesCorpsPanneau",
      "Modifier la liste des élèves",
      "« Modifier la liste des élèves… » ouvre la liste : ajouter un élève, le renommer partout, changer l’ordre de" +
        " l’appel, le retirer. C’est aussi là que se règlent le tirage au sort et les métiers de chacun.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#reglagesRubrique-code",
      "Protéger par un code",
      "« Code de protection » : un code à quatre chiffres protège les Réglages, les Résultats, les notes et les rapports quand l’ordinateur de la classe est en libre accès.",
      null,
      tutoReglages("code"),
    ],
  ],
  true
);
AjouterTutoriel.reglages(
  "reglages-remplacant",
  "Préparer un remplacement",
  "Trois repères, la notice et une pochette à imprimer pour la personne qui vous remplace.",
  "reglages",
  "personne",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#reglagesRubrique-remplacant",
      "Ouvrir la rubrique",
      "« Remplaçant » : ce que verra la personne qui vous remplace.",
      null,
      tutoReglages("remplacant"),
    ],
    [
      '#reglagesCorpsPanneau [data-repere="sante"]',
      "Écrire trois repères",
      "La santé, l’appel, la sortie : ces trois lignes s’affichent en premier à l’arrivée, avec votre mot. Elles se lisent" +
        " sans code : écrivez-les sans prénom.",
      null,
      tutoReglages("remplacant"),
    ],
    [
      "#reglagesNotice",
      "Importer la notice",
      "« Importer la notice (.docx)… » range votre notice Word : habitudes de la classe, contacts utiles, élèves à" +
        " besoins particuliers. Pas encore de notice ? « Créer une trame à remplir » en prépare une. Elle s’affiche quand" +
        " quelqu’un choisit « Je suis remplaçant·e » au démarrage ; ses parties confidentielles restent repliées.",
      null,
      tutoReglages("remplacant"),
    ],
    [
      "#reglagesPochette",
      "Imprimer la pochette",
      "« Imprimer la pochette… » prépare quatre pages pour une personne qui n’ouvre pas l’ordinateur : les repères, la" +
        " liste des élèves, la semaine type et un compte rendu à remplir.",
      null,
      tutoReglages("remplacant"),
    ],
  ],
  true
);
/* Journée : les rapports ; Cantine : à l'avance et historique ; Explorer ; l'assistant lui-même */
AjouterTutoriel.reglages(
  "rapports",
  "Lire le rapport du jour et de la semaine",
  "Ce qui a été fait, ce qui reste à reprendre.",
  "journee",
  "fichier",
  ["journee", "preparer", "classe-privee"],
  () => {
    if (!$("#panneau-rapportjour")) return JourneeFaites.ouvrir();
  },
  [
    [
      "@corps.rapportjour",
      "Lire le rapport du jour",
      "Le rapport reprend les cases cochées sur l’Accueil et le bilan de Préparer : activités faites, en partie, à" +
        " revoir, pas faites, et vos notes. Les flèches ‹ › changent de jour ; cochez ou décochez dans la journée, le rapport suit.",
    ],
    [
      "#boutonRapportSemaine",
      "Passer à la semaine",
      "« Rapport de la semaine » réunit les jours de classe de la semaine, la liste de ce qui est à reprendre et votre bilan de la semaine, à écrire si vous le souhaitez.",
    ],
    [
      "#boutonValiderRapportJour",
      "Garder le rapport",
      "Avec le dossier de la classe relié, le rapport s’enregistre dans son dossier des rapports. « Copier le texte » le place dans le presse-papiers et « Télécharger » en donne une copie.",
    ],
  ],
  true
);

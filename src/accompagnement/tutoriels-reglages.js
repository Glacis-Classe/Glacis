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

import { AjouterTutoriel, essaiTutoriel } from "./assistant-tutoriels.js";
import { Assistant } from "./assistant.js";
import { ouvrirReglages, RubriquesReglages } from "./reglages.js";
import { tutoJournee, tutoPanneau } from "./tutoriels-accueil.js";
import { tutoTabDans } from "./tutoriels-tableaux.js";
import { Applis } from "../applis/applis.js";
import { Actions } from "../coeur/actions.js";
import { creerSite } from "../coeur/liens-barre.js";
import { $ } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { vue } from "../coeur/vues.js";
import { Appel, appelDe } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { demiCourante, jour } from "../eleves/eleves-et-appel.js";
import { JourneeFaites } from "../journee/journee-faites.js";
import { Minuteur } from "../outils/minuteur.js";
import { Resultats } from "../resultats/resultats.js";
import { Fluence } from "../tableaux/fluence.js";
import { Lecture } from "../tableaux/lecture.js";
import { Tableau } from "../tableaux/tableaux.js";

/* Résultats : appréciations et livret, bilans et classeur Excel (espace protégé par le code) */
const tutoResultats = nomVue => () => {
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
      "#rsSous",
      "Choisir la période et la vue",
      "P1 à P5 choisissent la période. « Par élève » montre tout le bilan d’un élève, « Par discipline » toute la classe pour une discipline. Le compteur indique combien de bilans sont complets.",
      null,
      tutoResultats("appr"),
    ],
    [
      "#rsZone",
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
      "#rsSous",
      "Choisir le bilan",
      "« La classe », « Un élève » ou « Par compétence » : trois lectures des mêmes résultats, pour l’année ou pour une période. « Imprimer » donne la page affichée.",
      null,
      tutoResultats("bilan"),
    ],
    [
      "#rsZone",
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
  if (!Lecture.p().source) {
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
      "#fluRes",
      "Suivre les progrès",
      "« Résultats de la classe » réunit les mesures de chaque élève, avec les repères du programme pour le niveau. Elles sont rangées dans le dossier de la classe, jamais projetées par défaut.",
      null,
      tutoFluenceOuverte,
    ],
  ]
);
/* Réglages : thèmes, dossier et sauvegardes, classe et code, remplacement */
const tutoReglages = id => () => RubriquesReglages.montrer(null, id),
  tutoReglagesOuvrir = () => {
    if (!$("#p-reglages")) return ouvrirReglages();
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
      "#rgRub-apparence",
      "Ouvrir l’apparence",
      "La rubrique « Apparence » réunit le thème et l’affichage (projection contrastée, mode léger).",
      null,
      tutoReglages("apparence"),
    ],
    [
      "#rgCorps",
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
      "#rgRub-apparence",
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
      "#rgRub-dossier",
      "Ouvrir la rubrique",
      "« Dossier et sauvegardes » : l’endroit où sont rangées les données de la classe, et leurs copies de secours.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#rgCorps",
      "Relier le dossier de la classe",
      "La première section relie le dossier de la classe, celui que votre service de synchronisation recopie : toutes" +
        " les données y sont rangées, et seulement là. Sur un autre ordinateur, relier" +
        " le même dossier suffit à tout retrouver.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#rgCorps",
      "Sauvegarder et restaurer",
      "« Sauvegardes » : une fois le dossier relié, Glacis copie les données chaque semaine et quand vous le" +
        " demandez, et garde les dernières copies. Restaurer une copie met d’abord de côté les données actuelles.",
      null,
      tutoReglages("dossier"),
    ],
    [
      "#rgCorps",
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
      "#rgRub-classe",
      "Ouvrir la rubrique",
      "« La classe » réunit la configuration des niveaux, la liste des élèves et l’emploi du temps Excel.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#rgCorps",
      "Configurer les niveaux",
      "« Configuration de la classe » : cliquez sur les niveaux (trois au plus) pour une classe à un niveau, un cours" +
        " double ou triple, puis « Appliquer cette configuration… ». La journée, les rituels, les outils et les" +
        " résultats s’y adaptent. Le tutoriel n’applique rien.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#rgCorps",
      "Modifier la liste des élèves",
      "« Modifier la liste des élèves… » ouvre la liste : ajouter un élève, le renommer partout, changer l’ordre de" +
        " l’appel, le retirer. C’est aussi là que se règlent le tirage au sort et les métiers de chacun.",
      null,
      tutoReglages("classe"),
    ],
    [
      "#rgRub-code",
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
  "La notice de la classe pour la personne qui vous remplace.",
  "reglages",
  "personne",
  ["panneau:reglages"],
  tutoReglagesOuvrir,
  [
    [
      "#rgRub-remplacant",
      "Ouvrir la rubrique",
      "« Remplaçant » : ce que verra la personne qui vous remplace.",
      null,
      tutoReglages("remplacant"),
    ],
    [
      "#rgCorps",
      "Importer la notice",
      "« Importer la notice (.docx)… » range votre notice Word : habitudes de la classe, contacts utiles, élèves à" +
        " besoins particuliers. Elle s’affiche quand quelqu’un choisit « Je suis remplaçant·e » au démarrage ; ses" +
        " parties confidentielles restent repliées. En remplacement, l’appel, la cantine," +
        " Préparer et les Résultats ne sont pas proposés.",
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
    if (!$("#p-rapportjour")) return JourneeFaites.ouvrir();
  },
  [
    [
      "@corps.rapportjour",
      "Lire le rapport du jour",
      "Le rapport reprend les cases cochées sur l’Accueil et le bilan de Préparer : activités faites, en partie, pas" +
        " faites, et vos notes. Les flèches ‹ › changent de jour ; cochez ou décochez dans la journée, le rapport suit.",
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
AjouterTutoriel.reglages(
  "cantine-avance",
  "Inscrire à l’avance et relire le mois",
  "Listes d’un jour à venir, listes habituelles, historique.",
  "classe",
  "repas",
  ["panneau:cantine", "classe", "classe-privee"],
  () => {
    if (!$("#p-cantine") || Cantine.onglet === "appel") Cantine.ouvrir("inscrire");
    tutoPanneau("cantine", () => Cantine.ouvrir("inscrire"))();
  },
  [
    [
      "@corps.cantine",
      "Préparer un jour à venir",
      "« Inscrire à l'avance » prépare la liste d’un jour futur : les flèches ‹ › changent de jour, un clic sur un" +
        " prénom l’inscrit ou le retire. Le jour venu, l’appel de la cantine sera déjà" +
        " rempli. Le tutoriel n’inscrit personne.",
      null,
      () => {
        if (Cantine.onglet !== "inscrire") Cantine.ouvrir("inscrire");
      },
    ],
    [
      "#cantineInscriptionsMemoriser",
      "Mémoriser une liste habituelle",
      "« Mémoriser comme liste » garde la liste affichée pour ce jour de la semaine : elle remplira ensuite chaque" +
        " appel de ce jour-là. « Tout le monde » et « Personne » remplissent ou vident la liste.",
      null,
      () => {
        if (Cantine.onglet !== "inscrire") Cantine.ouvrir("inscrire");
      },
    ],
    [
      "@corps.cantine",
      "Relire le mois",
      "« Historique » montre chaque jour de classe du mois, les repas servis et le total par élève ; un clic sur un" +
        " jour permet de corriger. « Télécharger le mois (.csv) » donne le relevé à transmettre.",
      null,
      () => {
        if (Cantine.onglet !== "historique") Cantine.ouvrir("historique");
      },
    ],
  ]
);
AjouterTutoriel.reglages(
  "explorer",
  "Tout retrouver dans Explorer",
  "Applis, outils, sites et documents réunis, avec une recherche.",
  "outils",
  "applis",
  ["applis", "outils"],
  () => {
    if (!Applis.ouvert) Applis.ouvrir();
  },
  [
    [
      "#appliOnglets",
      "Choisir un onglet",
      "Explorer réunit ce qui s’ouvre : « Applis » (les applis livrées avec Glacis, comme les Échecs, et ses" +
        " fonctions : Élèves, Préparer, Résultats…), « Outils », « Sites web », « Documents », et vos" +
        " dossiers de documents ajoutés en onglets.",
    ],
    [
      "#appliRecherche",
      "Chercher partout",
      "Tapez quelques lettres, même sans cliquer dans le champ : la recherche parcourt tous les onglets, mot par mot et sans tenir compte des accents, jusque dans les sous-dossiers des documents.",
    ],
    [
      "#apCorps",
      "Ouvrir ou garder dans le dock",
      "Un clic sur une tuile ouvre l’outil, le site ou le document, et referme Explorer. Un clic droit propose de la" +
        " garder dans le dock (outils, applis, fonctions, sites et documents ; une petite épingle marque ce qui y est" +
        " gardé) ou de la masquer. Dans les onglets Applis et Outils, « Choisir… » montre tout : décochez ce que vous" +
        " ne voulez pas voir, recochez-le pour le retrouver. Dans l’onglet des sites web, la tuile Nouveau site en" +
        " enregistre un ; les documents viennent du dossier de la classe. Le tutoriel n’ouvre rien.",
    ],
  ]
);
/* le dock et les sites (14 novembre 2026) : sites et documents gardés dans le dock, « Nouveau site », ouverture dans le navigateur */
AjouterTutoriel.reglages(
  "dock",
  "Garder l’essentiel dans le dock",
  "Les applis ouvertes, ce que l’on garde, sites et documents compris.",
  "outils",
  "epingle",
  ["applis", "journee", "classe-privee"],
  tutoJournee,
  [
    [
      "#side",
      "Ce que montre le dock",
      "À droite, après « Explorer », le dock montre les applis ouvertes : elles y restent tant que vous ne les" +
        " quittez pas (allez aux Tableaux ou aux Rituels, un clic sur la tuile y revient, rien n’est perdu ; son bouton" +
        " Quitter, ou un clic droit sur sa tuile, la ferme). Après un filet vient ce que vous y gardez, dans l’ordre où" +
        " vous l’avez gardé. Un point à côté d’une tuile signale sa fenêtre ou son appli ouverte ; une pastille sur le" +
        " minuteur, ou sur Explorer, dit qu’un minuteur tourne.",
    ],
    [
      '#side [data-act="applis"]',
      "Garder ou retirer",
      "Clic droit (ou touche Menu) sur une tuile du dock ou d’Explorer : un petit menu propose de la garder dans le" +
        " dock, ou de l’en retirer. Rien ne se perd : tout se retrouve dans Explorer, où une" +
        " petite épingle marque ce qui est gardé.",
    ],
    [
      "#chipSites",
      "Un site ou un document aussi",
      "Un site (menu « Sites » ou Explorer, onglet des sites web) et un document (Explorer, onglet des documents) se" +
        " gardent de la même façon, par un clic droit. Leur tuile ouvre le site comme il est réglé, souvent dans le" +
        " navigateur, ou le document ; un document déplacé ou supprimé est signalé par un" +
        " message. Le tutoriel ne change rien au dock.",
    ],
  ]
);
AjouterTutoriel.reglages(
  "sites",
  "Créer un site et choisir où il s’ouvre",
  "Le menu « Sites », « Nouveau site », le navigateur ou Glacis.",
  "documents",
  "globe",
  ["site", "applis", "journee", "classe-privee"],
  tutoJournee,
  [
    [
      "#chipSites",
      "Le menu « Sites »",
      "Le bouton « Sites », en haut, ouvre les sites enregistrés : un clic sur l’un l’ouvre. En bas du menu, la tuile" +
        " Nouveau site en enregistre un autre ; la même tuile existe dans Explorer, onglet des sites web.",
    ],
    [
      "@dialogue",
      "Créer un site",
      "La fenêtre « Nouveau site » est ouverte pour l’exemple : écrivez l’« Adresse » (https:// s’ajoute seul) et un" +
        " « Nom ». « S’ouvre » est réglé sur « Dans le navigateur » : le site s’ouvre dans le navigateur de" +
        " l’ordinateur (Chrome, Edge…), pas dans Glacis. Deux cases le placent dans le menu « Sites » et dans" +
        " le dock. Le tutoriel ne crée aucun site.",
      null,
      () => {
        if (!document.querySelector("#adresseSiteAjoute")) creerSite();
      },
    ],
    [
      "#chipSites",
      "Changer d’avis",
      "Dans Réglages › Sites internet, le premier bouton de chaque site change sa façon de s’ouvrir : ↗ navigateur, ▣" +
        " ici (dans Glacis) ou ⧉ fenêtre. On y change aussi son icône et on y autorise le micro et la caméra. Un site" +
        " qui refuse de s’afficher dans Glacis s’ouvre sans souci dans le navigateur.",
    ],
  ]
);
/** Le geste d'un tutoriel qui ouvre l'assistant sur l'onglet « conseils ». */
const tutoAssistantOuvert = () => {
  Assistant.retablir({ onglet: "conseils" });
  if (!$("#p-assistant")) Assistant.ouvrir();
  else if ($("#asSuivi").hidden) Assistant.choisirOnglet("conseils");
};
AjouterTutoriel.reglages(
  "assistant-actions",
  "Laisser l’assistant agir",
  "La pastille, le point du jour, les cartes qui font et le journal.",
  "assistant",
  "assistant",
  ["journee", "classe-privee"],
  () => {},
  [
    [
      "#asPoignee",
      "L’ampoule et sa pastille",
      "La languette à l’ampoule dépasse à peine du bord gauche, sur tous les écrans ; survolée, elle ouvre" +
        " l’assistant, cliquée, elle le garde ouvert. Une pastille y compte ce qui attend : appel ou cantine à valider," +
        " rappels, documents introuvables, bilan à faire. Elle se met à jour seule, sans son et sans rien ouvrir.",
    ],
    [
      "#asSuivi",
      "Le point du jour et les conseils",
      "L’assistant est ouvert pour l’exemple sur « Conseils ». Avec le dossier de la classe relié, le point du jour" +
        " résume d’abord la situation (activité en cours, appel, cantine, documents) et propose les gestes de" +
        " l’activité : minuteur jusqu’à sa fin, pièces jointes. Viennent ensuite les conseils, du plus urgent au" +
        " moins urgent ; « Actualiser » les recalcule.",
      null,
      tutoAssistantOuvert,
    ],
    [
      "#asConseils",
      "Un bouton qui fait, un bouton qui ouvre",
      "Sur une carte, le bouton plein agit d’un clic : noter faites les activités sans bilan, valider la cantine," +
        " attribuer les métiers, écrire le rapport, reporter une reprise après un aperçu. Le bouton clair ouvre l’écran" +
        " pour vérifier. « Pourquoi ce conseil ? » dit d’où il vient. Chaque action est notée sous les conseils, avec" +
        " de quoi l’annuler. Le tutoriel ne clique rien.",
      null,
      tutoAssistantOuvert,
    ],
    [
      "#asPied",
      "Garder la main",
      "« Plus tard · 15 min » et « Masquer ce conseil » écartent une carte. Avec le dossier relié, un bouton au pied" +
        " des conseils règle chaque action : désactivée, proposée, ou automatique pour les métiers et le rapport du" +
        " jour seulement. L’appel n’est jamais validé à votre place.",
      null,
      tutoAssistantOuvert,
    ],
  ]
);
/* ---------- les gestes qui s'essaient pour de vrai, dans la classe de démonstration seulement ----------
     essai = {consigne, zone?, debut?(), fait(depart), faire()} (moteur : Tour.afficher, accompagnement/visites-guidees.js).
     Dans la vraie classe, ces étapes restent une démonstration visuelle et proposent « Essayer en démonstration ». */
const tutoClic = selection => () => document.querySelector(selection)?.click();
essaiTutoriel("appel", "Indiquer une absence", {
  consigne: "cliquez sur un prénom pour le marquer absent.",
  zone: "#apNoms",
  debut: () => JSON.stringify(appelDe(jour())),
  fait: avant => JSON.stringify(appelDe(jour())) !== avant,
  faire: tutoClic("#apNoms .tag:not(.absent)"),
});
essaiTutoriel("appel", "Valider après vérification", {
  consigne: "cliquez sur « Valider l'appel ».",
  zone: "#appelValider",
  fait: () => !!appelDe(jour())[Appel.demi || demiCourante()]?.valide,
  faire: tutoClic("#appelValider"),
});
essaiTutoriel("cantine", "Valider une liste vérifiée", {
  consigne: "cliquez sur « Valider et enregistrer ».",
  zone: "#cantineValider",
  fait: () => !!jour().cantine?.valide,
  faire: tutoClic("#cantineValider"),
});
essaiTutoriel("eleves-tirage", "Vérifier avant de lancer", {
  consigne: "cliquez sur « Tirer au sort ».",
  zone: "#btnTirer",
  debut: () => JSON.stringify(Store.get("tirage").passes || []),
  fait: avant => JSON.stringify(Store.get("tirage").passes || []) !== avant,
  faire: tutoClic("#btnTirer"),
});
essaiTutoriel("outil-minuteur", "Démarrer ou suspendre", {
  consigne: "cliquez sur le bouton pour lancer le minuteur.",
  zone: "#minuteurDepart",
  debut: () => !!Minuteur.fin,
  fait: avant => !!Minuteur.fin !== avant,
  faire: tutoClic("#minuteurDepart"),
});
essaiTutoriel("assistant-actions", "Un bouton qui fait, un bouton qui ouvre", {
  consigne: "dans la carte « Attribuer les métiers de la semaine », cliquez sur « Attribuer les métiers ».",
  zone: '#asConseils [data-as^="metiers"]',
  debut: () => Actions.prefs().journal.length,
  fait: avant => Actions.prefs().journal.length > avant,
  faire: tutoClic('#asConseils [data-as^="metiers"] [data-as-action]'),
});
essaiTutoriel("assistant-actions", "Garder la main", {
  consigne: "dans « Ce que j’ai fait aujourd’hui », cliquez sur « Annuler ».",
  zone: "#asJournal",
  debut: () => Actions.prefs().journal.filter(action => action.annule).length,
  fait: avant => Actions.prefs().journal.filter(action => action.annule).length > avant,
  faire: tutoClic("#asJournal [data-as-annuler]"),
});

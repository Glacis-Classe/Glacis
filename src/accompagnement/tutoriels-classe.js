/* Tutoriels de l'assistant, catalogue : la classe (appel, absences prévues, cantine, élèves, groupes, métiers), les
   documents et rappels, les Réglages, les Résultats, les outils de Préparer et les fiches de préparation.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel),
     tutoriels-accueil.js (tutoPanneau, tutoJournee…) et les écrans de la classe, des documents et de Préparer.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans l'ordre de la liste de l'assistant.
   Accroches : aucune.
   Pourquoi ainsi : coupé du moteur des tutoriels, qui serait sinon une seule fonction de 3 065 lignes ; les repères
     sont ceux des visites guidées (Reperes, visites-guidees.js) : « #id », « @nom » (data-tour), « #id [data-x="y"] »
     ; « a|b » : deux états possibles de l'écran, le test strict exige le premier dans l'état préparé. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { ouvrirReglages, RubriquesReglages } from "./reglages.js";
import { tutoPanneau } from "./tutoriels-accueil.js";
import { Code } from "../coeur/code-protection.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Docs } from "../documents/documents.js";
import { Appel } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { Metiers } from "../eleves/metiers.js";
import { Groupes, ongletEleves, PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";

const tutoAppel = tutoPanneau("appel", () => PanneauAppel.ouvrir());
AjouterTutoriel.classe(
  "appel",
  "Faire l’appel et enregistrer un retard",
  "Demi-journées, motifs et validation du bon jour.",
  "classe",
  "eleves",
  ["panneau:appel", "classe", "classe-privee"],
  tutoAppel,
  [
    [
      "@appel.barre",
      "Vérifier la demi-journée",
      "« Matin » et « Après-midi » ont chacun leur appel et leur validation ; « maintenant » signale la demi-journée" +
        " en cours. L’après-midi reprend d’abord les absents du matin, comme une proposition à vérifier.",
    ],
    [
      "#appelNoms|#appelPanneauContenu",
      "Indiquer une absence",
      "Un clic sur un prénom le marque absent, un second clic le remet présent. L’élève absent passe alors dans la" +
        " colonne de droite, où l’on choisit son motif. Le tutoriel ne marque personne absent.",
    ],
    [
      "@appel.retards|#appelPanneauContenu",
      "Enregistrer une arrivée tardive",
      "Cette colonne liste les absents de la demi-journée. À côté de chacun, un bouton Arrivé·e le note présent," +
        " arrivé en retard : retard et absence ne comptent pas pareil dans le" +
        " suivi. Sans absent, ce bouton n’apparaît pas.",
    ],
    [
      "#appelValider|@appel.barre",
      "Valider après vérification",
      "Après vérification, « Valider l'appel » enregistre la demi-journée affichée ; le matin et l’après-midi se" +
        " valident séparément. Une fois l’appel validé, un bouton Refaire l’appel permet de" +
        " le reprendre. Le tutoriel ne valide rien.",
    ],
  ]
);
AjouterTutoriel.classe(
  "absences-prevues",
  "Prévoir une absence future",
  "Saisir les dates et demi-journées sans valider l’appel futur.",
  "classe",
  "calendrier",
  ["panneau:appel", "panneau:historiqueAppel", "classe", "classe-privee"],
  tutoAppel,
  [
    [
      "#appelPrevoir",
      "Ouvrir la prévision",
      "« Prévoir une absence » note une absence annoncée pour un ou plusieurs jours à venir. Ne marquez pas l’élève absent aujourd’hui pour enregistrer un événement futur.",
    ],
    [
      "@appel.prevoir|#appelPrevoir",
      "Choisir la période",
      "Le formulaire « Prévoir une absence » est ouvert pour l’exemple (sauf code verrouillé) : « Élève », dates de" +
        " début et de fin, « Moment » et « Motif ». Relisez-les avant « Enregistrer » ;" +
        " ici, il se ferme sans rien enregistrer.",
      null,
      () => {
        if (!document.querySelector(".fondDeDialogue") && (!Code.defini() || Code.actif())) Appel.prevoir();
      },
    ],
    [
      "@corps.historiqueAppel",
      "Relire dans le registre",
      "Le registre « Historique de l'appel » est ouvert sur la « Grille du mois » : les absences prévues y sont en" +
        " bleu (« prévu »), hors statistiques avant leur date. Un clic sur une case les" +
        " corrige. Le jour venu, l’appel reste à valider.",
      null,
      () => {
        Appel.retablir({ vueH: "grille" });
        const panneau = document.querySelector("#panneau-historiqueAppel");
        if (!panneau) Appel.historique();
        else {
          Panneaux.devant(panneau);
          Appel.rendreHist();
        }
      },
    ],
  ]
);
AjouterTutoriel.classe(
  "cantine",
  "Valider les repas de cantine",
  "Vérifier la liste proposée et les inscriptions.",
  "classe",
  "repas",
  ["panneau:cantine", "classe", "classe-privee"],
  () => {
    tutoPanneau("cantine", () => Cantine.ouvrir("appel"))();
    if (Cantine.onglet !== "appel") Cantine.ouvrir("appel");
  },
  [
    [
      "@corps.cantine",
      "Relire la proposition",
      "L’onglet « Appel du jour » montre la date et l’origine de la liste : liste habituelle du jour, inscriptions" +
        " faites dans « Inscrire à l'avance », ou aucune. Vérifiez-la pour aujourd’hui avant de valider.",
    ],
    [
      "#cantineEtiquettes|@corps.cantine",
      "Corriger qui mange",
      "Un clic sur un prénom le fait passer de mange à ne mange pas ; chaque clic est enregistré aussitôt. « Tout le" +
        " monde » et « Personne » remplissent ou vident la liste ; les absents de l’appel sont signalés.",
    ],
    [
      "#cantineValider|@corps.cantine",
      "Valider une liste vérifiée",
      "« Valider et enregistrer » confirme la liste du jour. « Mémoriser comme liste » la reprend ensuite chaque même" +
        " jour de la semaine. Le tutoriel ne modifie aucune inscription et ne valide aucun repas.",
    ],
  ]
);
/** Le geste d'un tutoriel qui ouvre l'onglet des élèves demandé (groupes, métiers, tirage…). */
const tutoEleves = (/** @type {string} */ id) => () => {
  // L'ouverture des métiers attribue la semaine : rester sur Groupes si elle n'existe pas.
  const cible = id === "metiers" && !Metiers.data().semaines[Metiers.semaine()] ? "groupes" : id;
  if (!$("#panneau-tirage") || ongletEleves !== cible) Tirage.ouvrir(cible);
  tutoPanneau("tirage", () => Tirage.ouvrir(cible))();
};
AjouterTutoriel.classe(
  "eleves-tirage",
  "Tirer au sort équitablement",
  "Comprendre le tirage avant de lancer.",
  "classe",
  "eleves",
  ["panneau:tirage", "classe", "classe-privee"],
  tutoEleves("tirage"),
  [
    [
      '#ongletsDeLaClasse [data-mode="tirage"]',
      "Choisir Tirage au sort",
      "L’onglet « Tirage au sort » choisit parmi les présents ceux qui ne sont pas encore passés : chacun passe une" +
        " fois avant un nouveau tour. Les élèves exclus du tirage dans les Réglages ne sont jamais tirés au" +
        " hasard. Le tutoriel ne tire aucun prénom.",
    ],
    [
      "@tirage.reglages",
      "Vérifier avant de lancer",
      "« Combien ? » choisit de 1 à 4 élèves, puis « Tirer au sort » lance le tirage. Vérifiez d’abord l’appel : les absents ne sont jamais tirés. Le tutoriel ne lance rien.",
    ],
    [
      "#tirageEleves",
      "Ajuster qui est déjà passé",
      "Les prénoms déjà tirés sont cochés dans la liste. Un clic sur un prénom le note passé ou pas encore ; « Nouveau tour » remet tout le monde en attente. Le tutoriel ne modifie pas cette liste.",
    ],
  ]
);
AjouterTutoriel.classe(
  "eleves-groupes",
  "Constituer des groupes",
  "Taille, règles et ajustements après répartition.",
  "classe",
  "eleves",
  ["panneau:tirage", "classe", "classe-privee"],
  tutoEleves("groupes"),
  [
    [
      "@groupes.barre",
      "Choisir la taille",
      "« Groupes de » 2 à 6 règle l’effectif souhaité ; les absents ne sont pas comptés. En cours double, deux boutons choisissent aussi des groupes mélangés ou par niveau.",
    ],
    [
      "@corps.grRegles",
      "Préciser les contraintes",
      "Le tiroir « Règles des groupes » (l’écrou ⚙ de la fenêtre) est ouvert pour l’exemple : « Élèves placés à la" +
        " main » les retire de la répartition au hasard, « Ne jamais mettre ensemble » sépare deux élèves. Il se" +
        " referme à l’étape suivante, sans rien modifier.",
      null,
      () => Groupes.regles(),
    ],
    [
      "#groupesLancer",
      "Créer puis ajuster",
      "« Faire les groupes » répartit les présents au hasard en respectant les règles. Ensuite, un clic sur deux" +
        " prénoms les échange, ou un prénom puis un titre de groupe l’y déplace. Le" +
        " tutoriel ne crée ni ne remplace aucun groupe.",
      null,
      () => Groupes.fermerRegles(),
    ],
  ]
);
AjouterTutoriel.classe(
  "eleves-metiers",
  "Organiser les métiers",
  "Rotation hebdomadaire et remplacements.",
  "classe",
  "eleves",
  ["panneau:tirage", "classe", "classe-privee"],
  tutoEleves("metiers"),
  [
    [
      '@metiers.grille|#ongletsDeLaClasse [data-mode="metiers"]',
      "Comprendre la rotation",
      "« Métiers » montre les responsabilités de la semaine, réparties à tour de rôle d’une semaine à l’autre. Si" +
        " aucune répartition n’existe encore cette semaine, ouvrir l’onglet la crée : le tutoriel montre alors" +
        " seulement l’onglet, sans rien attribuer.",
    ],
    [
      "#metiersEditionListe",
      "Définir les responsabilités",
      "La fenêtre « Les métiers de la classe » est ouverte pour l’exemple : chaque ligne donne le nom du métier, son" +
        " nombre d’élèves et son icône ; « Nouveau métier » en ajoute un. Elle se ferme sans rien enregistrer.",
      null,
      () => {
        if (!document.querySelector(".fondDeDialogue")) Metiers.editer();
      },
    ],
    [
      '#metiersHistorique|#ongletsDeLaClasse [data-mode="metiers"]',
      "Vérifier et remplacer",
      "« Historique » montre qui a eu chaque métier, semaine après semaine ; « Sans métier » exclut des élèves ; «" +
        " Nouveau tirage des métiers » refait la semaine après confirmation. Un responsable absent reçoit un bouton" +
        " Remplacer. Le tutoriel n’effectue aucune de ces actions.",
    ],
  ]
);
AjouterTutoriel.classe(
  "documents",
  "Ouvrir et projeter un document",
  "PDF, Word et images : fenêtres, lecture et présentation.",
  "documents",
  "dossier",
  ["documents", "panneau:documents", "journee"],
  tutoPanneau("documents", () => Docs.ouvrirPanneau()),
  [
    [
      "@corps.documents",
      "Retrouver le dossier",
      "La fenêtre « Documents » liste les fichiers du dossier de la classe. Si aucun dossier n’est relié, un message" +
        " le signale : reliez-le dans les Réglages et rangez-y vos supports avant la classe.",
    ],
    [
      "@corps.documents",
      "Ouvrir le support",
      "Un clic sur un fichier de la liste l’ouvre dans sa propre fenêtre, déplaçable ; plusieurs supports peuvent" +
        " rester ouverts. « Ouvrir un fichier sans l'importer » ouvre un fichier de l’ordinateur. Aucun" +
        " document n’est ouvert pendant ce tutoriel.",
    ],
    [
      "@corps.documents",
      "Choisir le mode de lecture",
      "Ces commandes sont dans la barre de la fenêtre d’un document ouvert, non ouverte ici. Présenter (ou F5)" +
        " projette un PDF page par page, en plein écran ; Au tableau envoie un PDF ou un Word vers" +
        " Tableaux › Lecture et ses aides de décodage.",
    ],
    [
      "@corps.documents",
      "Revenir au travail",
      "En présentation (non ouverte ici), Échap revient à la fenêtre du document, à la même page ; les flèches, la" +
        " télécommande et M (miniatures) servent à naviguer. Dans la fenêtre, Page suivante et Page précédente tournent" +
        " les pages. Le fichier d’origine n’est jamais modifié.",
    ],
  ]
);
AjouterTutoriel.classe(
  "rappels",
  "Créer des alarmes et des notes",
  "Distinguer une sonnerie d’un simple rappel visuel.",
  "documents",
  "cloche",
  ["panneau:rappels", "journee"],
  tutoPanneau("rappels", () => Rappels.ouvrir()),
  [
    [
      "@corps.rappels",
      "Choisir le bon type",
      "L’onglet « Alarmes » sert aux rappels à heure fixe, avec un son possible ; l’onglet « Notes » sert de" +
        " bloc-notes ou de liste, avec un rappel visuel facultatif. Ces notes sont aussi celles du widget « Notes » de" +
        " l’Accueil : une note modifiée d’un côté l’est de l’autre. En mode remplaçant, l’onglet Notes n’apparaît pas :" +
        " les notes de l’enseignant restent à part.",
      null,
      () => {
        if (Rappels.edition?.__tuto) {
          Rappels.editer(null);
          Rappels.rendre(true);
        }
      },
    ],
    [
      "@corps.rappels",
      "Définir la répétition",
      "Le formulaire « Nouvelle alarme » est ouvert pour l’exemple : « Un jour précis », « Chaque semaine » (jours à" +
        " cocher) ou « Chaque jour de classe », puis l’heure et le son. Il se ferme sans rien enregistrer ; en classe," +
        " vérifiez la date et les jours avant « Enregistrer ».",
      null,
      () => {
        if (Rappels.edition) return;
        if (Rappels.onglet !== "alarmes") {
          Rappels.poserOnglet("alarmes");
          Rappels.rendre(true);
        }
        document.querySelector('#panneau-rappels [data-nouvelle-note-ou-alarme="alarme"]')?.click();
        Rappels.marquerEditionTuto();
      },
    ],
    [
      "#chipRappel",
      "Traiter un rappel",
      "Le « ! » devient jaune pour une note du jour et rouge clignotant quand une alarme sonne. Un bandeau propose" +
        " alors + 5 min, Couper le son ou C’est noté pour l’arrêter ; une note se coche une fois faite." +
        " Aucune alarme ne sonne pendant le tutoriel.",
      null,
      () => {
        if (Rappels.edition?.__tuto) {
          Rappels.editer(null);
          Rappels.rendre(true);
        }
      },
    ],
  ]
);
AjouterTutoriel.classe(
  "reglages",
  "Retrouver les réglages utiles",
  "Affichage, classe, protection et mises à jour.",
  "reglages",
  "rouage",
  ["panneau:reglages"],
  () => {
    if (!$("#panneau-reglages")) return ouvrirReglages();
  },
  [
    [
      "@reglages.rubriques",
      "Choisir une rubrique",
      "Les rubriques sont à gauche : « Apparence », « La classe », « Dossier et sauvegardes », « Code de protection" +
        " », « Mises à jour, à propos »… Un clic affiche son contenu à droite, sans parcourir toute la fenêtre.",
    ],
    [
      "@reglages.affichage",
      "Adapter au vidéoprojecteur",
      "Dans « Apparence », « Projection contrastée » renforce textes et contours pour le vidéoprojecteur, sans" +
        " changer le thème. « Mode léger (sur ce poste) » retire flous et animations sur un PC" +
        " peu puissant. Le tutoriel ne coche rien.",
      null,
      () => RubriquesReglages.montrer(null, "apparence"),
    ],
    [
      "#reglagesMisesAJour",
      "Vérifier avant de mettre à jour",
      "La rubrique « Mises à jour, à propos » donne la « Version installée ». Seules les versions stables sont" +
        " cherchées, sauf si « Proposer aussi les versions bêta » est cochée ; une version stable plus récente passe" +
        " toujours en premier. « Vérifier maintenant » cherche une nouvelle version ; le" +
        " tutoriel n’installe rien et ne coche rien.",
      null,
      () => RubriquesReglages.montrer(null, "systeme"),
    ],
  ],
  true
);

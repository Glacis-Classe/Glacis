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
import { tutoPanneau, tutoPrep } from "./tutoriels-accueil.js";
import { Code } from "../coeur/code-protection.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { vue } from "../coeur/vues.js";
import { Docs } from "../documents/documents.js";
import { Appel } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { Metiers } from "../eleves/metiers.js";
import { Groupes, ongletEleves, PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Rappels } from "../entete/rappels.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";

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
      "#apNoms|#appelPanneauContenu",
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
  ["panneau:appel", "panneau:apHist", "classe", "classe-privee"],
  tutoAppel,
  [
    [
      "#apPrevoir",
      "Ouvrir la prévision",
      "« Prévoir une absence » note une absence annoncée pour un ou plusieurs jours à venir. Ne marquez pas l’élève absent aujourd’hui pour enregistrer un événement futur.",
    ],
    [
      "@appel.prevoir|#apPrevoir",
      "Choisir la période",
      "Le formulaire « Prévoir une absence » est ouvert pour l’exemple (sauf code verrouillé) : « Élève », dates de" +
        " début et de fin, « Moment » et « Motif ». Relisez-les avant « Enregistrer » ;" +
        " ici, il se ferme sans rien enregistrer.",
      null,
      () => {
        if (!document.querySelector(".dlgFond") && (!Code.defini() || Code.actif())) Appel.prevoir();
      },
    ],
    [
      "@corps.apHist",
      "Relire dans le registre",
      "Le registre « Historique de l'appel » est ouvert sur la « Grille du mois » : les absences prévues y sont en" +
        " bleu (« prévu »), hors statistiques avant leur date. Un clic sur une case les" +
        " corrige. Le jour venu, l’appel reste à valider.",
      null,
      () => {
        Appel.retablir({ vueH: "grille" });
        const panneau = document.querySelector("#p-apHist");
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
      "#cnTags|@corps.cantine",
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
const tutoEleves = id => () => {
  // L'ouverture des métiers attribue la semaine : rester sur Groupes si elle n'existe pas.
  const cible = id === "metiers" && !Metiers.data().semaines[Metiers.semaine()] ? "groupes" : id;
  if (!$("#p-tirage") || ongletEleves !== cible) Tirage.ouvrir(cible);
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
      '#elTabs [data-e="tirage"]',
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
      '@metiers.grille|#elTabs [data-e="metiers"]',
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
        if (!document.querySelector(".dlgFond")) Metiers.editer();
      },
    ],
    [
      '#mtHist|#elTabs [data-e="metiers"]',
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
        document.querySelector('#p-rappels [data-nouvelle-note-ou-alarme="alarme"]')?.click();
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
    if (!$("#p-reglages")) return ouvrirReglages();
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
AjouterTutoriel.classe(
  "resultats",
  "Comprendre la saisie des résultats",
  "Compétences, statuts et bilans dans l’espace protégé.",
  "classe",
  "eleves",
  ["res", "classe-privee"],
  () => {
    if (vue !== "res") return Resultats.ouvrir();
  },
  [
    [
      "@resultats.barre",
      "Choisir la vue de suivi",
      "La barre propose trois écrans : « Saisie », « Appréciations » et « Bilan ». Le rouage règle la notation ; «" +
        " Excel » relie un classeur. Évitez de projeter des résultats individuels devant la classe.",
    ],
    [
      "#rsZone",
      "Renseigner une compétence",
      "Les compétences s’ajoutent par « Depuis le programme » (attendus officiels) ou « Compétence libre » ; elles" +
        " forment les colonnes de la grille. Un clic dans une case note A, PA, NA, D ou Abs, selon les" +
        " réglages. Le tutoriel n’ajoute ni ne note rien.",
      null,
      () => {
        if (Resultats.vue !== "saisie") {
          Resultats.choisirVue("saisie");
          Resultats.rendre();
        }
      },
    ],
    [
      "#rsSous",
      "Lire un bilan avec prudence",
      "L’écran « Bilan » résume ce qui est saisi : « La classe », « Un élève » ou « Par compétence », qui distingue" +
        " aussi les non évalués. Une case vide n’est pas un échec : vérifiez les données avant de former des" +
        " groupes de besoin. Le tutoriel ne saisit rien.",
      null,
      () => {
        if (Resultats.vue !== "bilan") {
          Resultats.choisirVue("bilan");
          Resultats.rendre();
        }
      },
    ],
  ],
  true
);

/* ---------- audit de l'assistant (12 novembre 2026) : les écrans qui n'avaient pas de tutoriel ---------- */
/* outils de Préparer : même trame (réglages à gauche, aperçu A4, impression) ; contexte « preparer:<outil> » */
const tutoPrepOutil = k => () => {
  if (vue !== "prep" || Preparer.outil !== k) Preparer.ouvrir(k);
};
/** Déclare un tutoriel d'un outil de Préparer : l'outil s'ouvre, puis les étapes s'enchaînent. */
const tutoOutilPrep = (k, id, nom, description, icone, lignes) =>
  AjouterTutoriel.classe(
    id,
    nom,
    description,
    "preparer",
    icone,
    ["preparer:" + k, "classe-privee"],
    tutoPrepOutil(k),
    lignes
  );
tutoOutilPrep(
  "ecriture",
  "prep-ecriture",
  "Imprimer des modèles d’écriture",
  "Lignage du cahier, police, lignes à repasser, bandes à coller.",
  "crayon",
  [
    [
      "#meForm",
      "Régler le cahier et l’écriture",
      "« 1. Le cahier » choisit le lignage (Seyès de 2 à 4 mm) et ses couleurs ; « 2. L'écriture », la police : au" +
        " CP, la cursive garde ses majuscules en bâtons. Ce sont les réglages du tableau avec lignages, pour que" +
        " le modèle ressemble au cahier des élèves.",
    ],
    [
      "#meForm",
      "Écrire les lignes",
      "Dans « 3. Les lignes du modèle », tapez le texte de chaque ligne. « 1re ligne en gris partout » recopie la" +
        " première en gris sur les autres, à repasser ; « Vider le reste » ne garde que la première. « 4. La page A4 »" +
        " règle l’orientation et le nombre de colonnes. Le tutoriel n’écrit rien.",
    ],
    [
      "#meZone",
      "Relire la page",
      "L’aperçu montre la page telle qu’elle sortira de l’imprimante, à l’échelle du cahier : des bandes à découper et à coller. Il suit chaque réglage.",
    ],
    [
      "#meImp",
      "Imprimer",
      "« Imprimer » ouvre l’impression, sur papier ou en PDF. Les réglages sont gardés pour la prochaine fois ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "graphisme",
  "prep-graphisme",
  "Préparer une fiche de graphisme",
  "Frises à repasser ou à continuer, sur un vrai lignage.",
  "graphisme",
  [
    [
      "#grForm",
      "Choisir le lignage et les frises",
      "« 1. Le lignage et la feuille » choisit la réglure (Seyès, petits carreaux, lignes de maternelle) et le format" +
        " : fiche A4 ou bandes à coller dans le cahier. « 2. Les frises » règle chaque frise (motif, hauteur, à" +
        " repasser ou à continuer) ; « + Ajouter une frise » en ajoute une.",
    ],
    [
      "#grZone",
      "Relire la fiche",
      "L’aperçu suit chaque réglage. Le dé « Frises au hasard » remplace les frises par une série tirée au hasard, pour varier d’un jour à l’autre : le tutoriel ne tire rien.",
    ],
    [
      "#grImp",
      "Imprimer",
      "« Imprimer » ouvre l’impression de la fiche, sur papier ou en PDF. Les réglages sont gardés ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "conjugaison",
  "prep-conjugaison",
  "Composer une fiche de conjugaison",
  "Verbes, temps, personnes, exercices et corrigé.",
  "conjug",
  [
    [
      "#cgForm",
      "Choisir verbes, temps et personnes",
      "« 1. Les verbes » : cochez les verbes, ou partez de « Sélection CP » ou de « Verbes du cycle 2 ». « 2. Les" +
        " temps » et « 3. Les personnes et les phrases » limitent la fiche à ce qui a été étudié.",
    ],
    [
      "#cgForm",
      "Doser les exercices",
      "« 4. Les exercices » fixe le nombre de questions de chaque sorte avec − et + : compléter une phrase, remplir" +
        " un tableau, récrire une phrase, retrouver l’infinitif. À zéro, l’exercice disparaît de la fiche.",
    ],
    [
      "#cgZone",
      "Relire la fiche et son corrigé",
      "L’œil « Voir le corrigé » montre les réponses dans l’aperçu ; le dé « Nouveau tirage » change les phrases en gardant vos réglages. Le tutoriel ne tire rien.",
    ],
    [
      "#cgImp",
      "Imprimer",
      "« Imprimer la fiche » ouvre l’impression de la fiche ; dans le petit groupe du corrigé, l’imprimante imprime" +
        " le corrigé ; chaque icône PDF enregistre le document correspondant. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "horloges",
  "prep-horloges",
  "Préparer une fiche d’horloges",
  "Lire l’heure ou placer les aiguilles, avec le corrigé.",
  "horlogeP",
  [
    [
      "#hgForm",
      "Choisir l’exercice",
      "« 1. L'exercice » : lire l’heure ou placer les aiguilles, et les minutes travaillées, de « Heures pleines » à" +
        " « Toutes les minutes ». « 2. Les horloges » règle leur nombre, la couleur des aiguilles et les chiffres du" +
        " cadran ; « Noir pour les deux » est plus lisible en photocopie.",
    ],
    [
      "#hgZone",
      "Relire la fiche",
      "L’œil « Voir le corrigé » montre les réponses dans l’aperçu ; le dé « Nouveau tirage » propose d’autres heures avec les mêmes réglages. Le tutoriel ne tire rien.",
    ],
    [
      "#hgImp",
      "Imprimer",
      "« Imprimer la fiche » ouvre l’impression de la fiche ; dans le petit groupe du corrigé, l’imprimante imprime" +
        " le corrigé ; chaque icône PDF enregistre le document correspondant. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "cartes",
  "prep-cartes",
  "Préparer une carte de géographie",
  "France, Europe, monde : légendée, muette ou à étiquettes.",
  "carteGeo",
  [
    [
      "#caForm",
      "Choisir le fond et ce qu’on voit",
      "« 1. Le fond de carte » : la France (régions ou départements), l’Europe, le monde ou un continent. « 2. Ce" +
        " qu'on voit » allume les couches (relief, fleuves, villes, mers) ; pour chacune," +
        " « nommer » écrit les noms sur la carte.",
    ],
    [
      "#caForm",
      "Choisir l’exercice et la feuille",
      "« 3. L'exercice » : une carte « Légendée », « Muette » ou « À étiquettes » à découper. « 4. La feuille » règle le format, la couleur ou le noir et blanc, le titre et la ligne du prénom.",
    ],
    [
      "#caZone",
      "Relire la carte",
      "L’aperçu montre la page des élèves ; « Voir le corrigé » affiche la carte complétée.",
    ],
    [
      "#caImp",
      "Imprimer",
      "« Imprimer » donne la carte des élèves, l’imprimante du groupe du corrigé la vôtre ; chaque icône PDF les enregistre. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "compteurs",
  "prep-compteurs",
  "Fabriquer un compteur de réussite",
  "Jauges à colorier avec des paliers : affiche ou vignettes.",
  "jauge",
  [
    [
      "#cptForm",
      "Choisir la jauge",
      "« 1. La jauge » : barre, thermomètre, crayon, chemin, escalier, fleur ou gommettes, et le nombre de crans (un" +
        " cran = une réussite). Deux réglages tout prêts pour la maternelle : « Chemin de 10 à colorier, 2 par page »" +
        " et « Gommettes : 12 cases, 4 par page ».",
    ],
    [
      "#cptForm",
      "Fixer les paliers et la page",
      "« 2. Les paliers de réussite » découpe la jauge en couleurs : « 4 quarts » et « Bronze · Argent · Or » posent" +
        " des paliers tout faits, « + Palier » en ajoute un. « 3. La page » choisit" +
        " une affiche ou des vignettes à découper.",
    ],
    [
      "#cptImp",
      "Relire et imprimer",
      "L’aperçu suit chaque réglage. « Imprimer » ouvre l’impression, sur papier ou en PDF ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "plan",
  "prep-plan",
  "Faire le plan de classe",
  "La salle à l’échelle, les élèves, les règles de placement.",
  "planClasse",
  [
    [
      "#plForm",
      "Dessiner la salle",
      "« La salle » : largeur et profondeur en mètres, puis une disposition toute faite (rangées, îlots, en U…) ou" +
        " des meubles ajoutés un à un : « + Table double », « + Bureau »… Tout est enregistré au fur et à mesure.",
    ],
    [
      "#plZone",
      "Placer les élèves",
      "Dans le plan, faites glisser un meuble pour le déplacer et un prénom vers une place. « Placement automatique »" +
        " remplit les places en suivant les règles ; « Vider les places » libère tout. Le tutoriel ne déplace rien.",
    ],
    [
      "#plForm",
      "Écrire les règles",
      "« Les règles » : séparer deux élèves, en mettre deux ensemble (tutorat), un élève seul à sa table, dans une" +
        " zone ou à une place fixe. Chaque règle est « Obligatoire » ou « Souhaitée » ; « Ajouter »" +
        " l’enregistre. Le tutoriel n’en ajoute aucune.",
    ],
    [
      "#plImp",
      "Imprimer et partager",
      "« Imprimer le plan » donne la feuille, « Image (PNG) » une image et « Étiquettes prénoms » les étiquettes des" +
        " tables. « Fichier du plan » sert à le rouvrir sur un autre ordinateur. Le plan porte les prénoms :" +
        " il ne se projette pas devant la classe.",
    ],
  ]
);
tutoOutilPrep(
  "structure",
  "prep-structure",
  "Préparer la structure de l’école",
  "Effectifs par niveau, répartitions, scénarios à comparer.",
  "groupe",
  [
    [
      "#structureNiveauAjout",
      "Saisir les effectifs",
      "Dans « Effectifs par niveau », tapez le nombre d’élèves de chaque niveau ; « + Niveau » en ajoute un. Les colonnes « Réparti » et « Reste » se calculent seules.",
    ],
    [
      "#seAddC",
      "Composer les classes",
      "« Ajouter une classe » crée une classe à remplir niveau par niveau ; « Propositions automatiques » laisse" +
        " Glacis proposer des répartitions à comparer. « Alerte au-delà de » signale les classes" +
        " trop chargées. Le tutoriel n’ajoute rien.",
    ],
    [
      "#seImp",
      "Comparer et imprimer",
      "En haut, l’icône « Nouveau scénario vide » crée un scénario vide et l’icône « Copier ce scénario » copie" +
        " celui-ci, pour comparer deux organisations. « Imprimer la structure » donne le" +
        " tableau à présenter en conseil des maîtres.",
    ],
  ]
);
AjouterTutoriel.classe(
  "prep-fiches",
  "Écrire une fiche de préparation",
  "Objectif, matériel, phases et consignes d’une séance.",
  "preparer",
  "fichePrep",
  ["preparer", "classe-privee"],
  tutoPrep("fiches"),
  [
    [
      "#ppTabs",
      "Ouvrir les fiches",
      "« Fiches de préparation », à côté de « Le jour », « La semaine » et « Emploi du temps », garde une fiche par séance : son objectif, le matériel, les phases et les consignes.",
    ],
    [
      "#fpNouv",
      "Créer une fiche",
      "« Nouvelle fiche » ouvre l’éditeur : titre, matière, objectif, matériel, puis les phases avec leur durée, ce" +
        " que vous faites et la consigne des élèves. L’aperçu de la page se tient à" +
        " droite. Le tutoriel ne crée aucune fiche.",
    ],
    [
      "#ppZone",
      "Lier, projeter, imprimer",
      "Une fiche se lie à une activité depuis la fiche elle-même ou depuis l’activité. Elle s’affiche alors sur" +
        " l’Accueil, phase par phase, dans le widget de l’activité en cours, et la consigne de la phase se montre en" +
        " grand. Depuis la fiche ouverte, on l’imprime ou on l’enregistre en PDF.",
    ],
  ]
);

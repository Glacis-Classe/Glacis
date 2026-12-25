/* Les visites guidées de base : l'accueil et la journée, l'appel, les rappels, les élèves, les tableaux, les rituels,
   les outils, les documents, le message ; leur ordre dans le menu.
   Couche : haut (accompagnement/). Emploie visites-guidees.js (Reperes, Tour), le registre des visites (coeur/visites.js) et les écrans qu'elles montrent.
   Données : aucune lue au chargement : chaque visite est une liste d'étapes (cible, titre, texte, avant), déclarée au registre des visites.
   Accroches : aucune.
   Pourquoi ainsi : sorti de visites-guidees.js pour tenir sous 400 lignes de code ; le moteur (Tour) ne connaît aucune visite en particulier. */

import { Tour } from "./visites-guidees.js";
import { Code } from "../coeur/code-protection.js";
import { Fenetres } from "../coeur/fenetres.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerVisite, ordonnerVisites } from "../coeur/visites.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Appel } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { Metiers } from "../eleves/metiers.js";
import { PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Widgets } from "../journee/widgets.js";
import { Minuteur } from "../outils/minuteur.js";
import { Outils } from "../outils/outils.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { BanqueImages } from "../tableaux/banque-images.js";
import { Tableau } from "../tableaux/tableaux.js";

/** Prépare l'écran d'une étape : ouvre le minuteur (ou le remet devant), et note s'il l'était déjà. */
function montrerLeMinuteur() {
  Panneaux.fermer("outils");
  const fenetre = $("#panneau-minuteur");
  Tour.noterMinuteurAvant(!!fenetre);
  if (!fenetre) Minuteur.ouvrir();
  else if (fenetre.classList.contains("reduit")) Fenetres.restaurer("minuteur");
  else Panneaux.devant(fenetre);
  Minuteur.deplier();
}

/* les visites de base (rituels, documents, rappels et message : visites-rituels-documents.js) ; Préparer et
   Résultats déclarent la leur (coeur/visites.js) */
Object.entries({
  journee: {
    titre: "L'accueil et la journée",
    icone: "maison",
    etapes: [
      {
        avant: () => afficherVue("journee"),
        cible: "#now",
        titre: "L'activité en cours",
        texte:
          "L'Accueil réunit des widgets. Le grand widget En ce moment montre l'activité du moment, l'horaire prévu et la séance préparée : objectif, étapes, matériel, documents." +
          " Cliquer sur le numéro d'une étape la coche : c'est un simple repère.",
      },
      {
        cible: "@journee.suivante",
        titre: "La journée avance quand vous validez",
        texte:
          "L'activité reste à l'écran tant que vous ne l'avez pas validée. Ce bouton (Valider)" +
          " la note faite et passe à la suivante ; cocher sa case dans la journée fait de même. La flèche à" +
          " côté la note plutôt en partie, à revoir ou pas faite. Les récréations" +
          " passent seules. Quand le temps prévu est dépassé, le bouton est cerclé et l'assistant propose de valider.",
      },
      {
        cible: "@journee.precedente",
        titre: "On n'a pas fini ?",
        texte:
          "Cette flèche remet l'activité précédente à l'écran, le temps de finir : sa coche s'en va. En retard de" +
          " plusieurs activités sur l'horaire, un bouton Tout est fait jusqu'ici apparaît sous la carte pour" +
          " rejoindre l'activité prévue maintenant.",
      },
      {
        cible: "#nowProg",
        titre: "Le temps restant",
        texte:
          "La barre indique le temps prévu restant. Elle devient rouge si l'activité dure plus longtemps que prévu : ce n'est qu'une indication.",
      },
      {
        cible: "#carteSuivante",
        titre: "Ensuite",
        texte: "Le widget du dessous annonce l'activité suivante, pour préparer la transition.",
      },
      {
        cible: "#rows",
        clic: true,
        titre: "La journée",
        texte:
          "Le widget Journée est le cahier journal du jour : une demi-journée en grand, l'autre d'un clic. Cliquez sur une" +
          " activité pour la déplier : ses étapes, son matériel, de quoi la noter ou dire que c'est elle qui est en" +
          " cours. Sa case la marque faite (celle de l'activité en cours la valide) ; le rapport du jour reprend ces coches.",
      },
      {
        cible: "#boutonApercuJournee",
        si: () => !Remplacant.restreint(),
        titre: "Voir une autre journée",
        texte:
          "L'icône de calendrier ouvre l'aperçu d'une journée préparée, comme en classe, pour la vérifier : on la parcourt avec" +
          " « Suivante », sans rien enregistrer. La visite ne l'ouvre pas ; un bouton" +
          " Quitter l'aperçu ramène ensuite à aujourd'hui.",
      },
      {
        cible: "#boutonModifierAccueil",
        si: () => !Widgets.restreint(),
        titre: "Organiser l'accueil",
        texte:
          "Le petit bouton en bas à droite, « Modifier l'accueil », permet de déplacer les widgets, de changer leur" +
          " taille, d'en retirer ou d'en ajouter (Horloge, Date, Minuteur, Tirage au sort, Notes…). La disposition est" +
          " enregistrée dans le dossier de la classe.",
      },
    ],
  },
  appel: {
    titre: "L'appel et la cantine",
    icone: "repas",
    etapes: [
      {
        avant: () => afficherVue("journee"),
        cible: "#chipPresents",
        clic: true,
        titre: "L'appel",
        texte: "Le nombre de présents est en haut de l'écran. Un clic ouvre l'appel, dans sa propre fenêtre.",
      },
      {
        avant: () => {
          if (!$("#panneau-appel")) PanneauAppel.ouvrir();
        },
        cible: "#appelNoms",
        clic: true,
        titre: "Marquer un absent",
        texte:
          "Dans l'appel, cliquez sur le prénom d'un absent : il est barré, un second clic le remet présent. L'absent" +
          " passe alors à droite, où l'on choisit son motif ; son bouton Arrivé·e note un" +
          " retard. La visite ne marque personne absent.",
      },
      {
        si: () => !Remplacant.restreint(),
        cible: "@appel.prevoir|#appelPrevoir",
        prep: () => {
          if (!document.querySelector(".fondDeDialogue") && (!Code.defini() || Code.actif())) Appel.prevoir();
        },
        titre: "Prévoir une absence",
        texte:
          "« Prévoir une absence » ouvre ce formulaire, montré pour l'exemple (sauf code verrouillé) : élève, dates et" +
          " demi-journées annoncées. Ces absences apparaissent en bleu dans l'historique de l'appel ; l'appel reste à" +
          " valider le jour venu. Le formulaire se ferme sans rien enregistrer.",
      },
      {
        cible: "#appelValider",
        clic: true,
        titre: "Valider l'appel",
        texte:
          "« Valider l'appel » enregistre la demi-journée : le matin, puis l'après-midi, qui reprend les absents du" +
          " matin. Tant que l'appel n'est pas validé, un point orange reste sur le" +
          " bouton des présents, en haut de l'écran.",
      },
      {
        avant: () => Panneaux.fermer("appel"),
        cible: "#chipCantine",
        clic: true,
        titre: "La cantine",
        texte:
          "Le bouton de la cantine, en haut, ouvre son appel. Le point orange signifie qu'il n'est pas encore validé.",
      },
      {
        avant: () => Cantine.ouvrir("appel"),
        cible: "#cantineEtiquettes",
        clic: true,
        titre: "Qui mange à la cantine ?",
        texte:
          "La liste est souvent déjà pré-remplie (liste habituelle ou inscriptions). Un clic sur un prénom le fait passer de mange à ne mange pas ; chaque clic est enregistré aussitôt.",
      },
      {
        cible: "#cantineValider",
        clic: true,
        titre: "Valider",
        texte:
          "Vérifiez puis cliquez sur « Valider et enregistrer » : le point orange disparaît. Chaque clic sur un prénom est de toute façon enregistré aussitôt.",
      },
      { avant: () => Panneaux.fermer("cantine") },
    ],
  },
  eleves: {
    titre: "Tirage, groupes et métiers",
    icone: "eleves",
    etapes: [
      {
        avant: () => Tirage.ouvrir("tirage"),
        cible: "@tirage.reglages",
        titre: "Le tirage au sort",
        texte:
          "Choisissez combien d'élèves tirer (1 à 4), puis « Tirer au sort ». Chacun passe une fois avant que quelqu'un repasse.",
      },
      {
        cible: "#btnTirer",
        clic: true,
        titre: "Tirer au sort",
        texte:
          "Un clic fait défiler les prénoms, puis le tirage s'arrête ; ceux déjà passés sont cochés en vert dans la liste. La visite ne lance aucun tirage.",
      },
      {
        avant: () => Tirage.ouvrir("groupes"),
        cible: "@groupes.barre",
        titre: "Faire des groupes",
        texte:
          "Choisissez la taille des groupes puis « Faire les groupes ». Une fois les groupes faits, cliquez sur deux prénoms pour les échanger.",
      },
      {
        cible: '@metiers.grille|#ongletsDeLaClasse [data-mode="metiers"]',
        prep: () => Tirage.ouvrir(Metiers.data().semaines[Metiers.semaine()] ? "metiers" : "groupes"),
        titre: "Les métiers de la semaine",
        texte:
          "Les responsabilités de la semaine, réparties à tour de rôle. Si un responsable est absent, un bouton Remplacer" +
          " propose un camarade. Sans répartition cette semaine, la visite montre seulement l'onglet «" +
          " Métiers » : l'ouvrir créerait la répartition.",
      },
      { avant: () => Panneaux.fermer("tirage") },
    ],
  },
  tableau: {
    titre: "Les tableaux", // « Tableaux » au pluriel, comme « Rituels »
    icone: "tableau",
    etapes: [
      {
        avant: () => Tableau.ouvrir("blanc"),
        cible: "@tableau.onglets",
        titre: "Les tableaux",
        texte:
          "Tableau blanc, tableau avec lignages (Seyès, majuscules bâtons pour le CP), numération, opérations posées," +
          " géométrie et lecture d'un texte en couleur. L'engrenage choisit les tableaux affichés.",
      },
      {
        cible: "#tbAnnuler",
        titre: "Annuler, rétablir, tout supprimer",
        texte:
          "Sur chaque tableau, en haut à droite : ↶ annule le dernier geste, ↷ le rétablit (Ctrl+Z, Ctrl+Y) ; la" +
          " corbeille rouge supprime tout ce qui est sur le tableau, sans confirmation, et ↶ remet tout.",
      },
      {
        cible: "#groupeOutilsDuDock",
        titre: "Les outils du tableau blanc",
        texte:
          "Le dock présente Bulle d’écriture, Banque d’images et Flèches ; avant eux, de quoi écrire, cacher et montrer." +
          " Les textes libres, les étiquettes et l’import d’images ou PDF restent dans les options du haut.",
      },
      {
        cible: "#tbEncreEcrire",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Écrire à la main",
        texte:
          "« Écrire » prend un stylo ou un surligneur : couleur et épaisseur se choisissent au-dessus. « Effacer » gomme" +
          " l’encre. Un second clic sur l’outil, ou Échap, le repose. Ce qui est écrit est gardé avec le tableau.",
      },
      {
        cible: "#tbRid",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Cacher et montrer",
        texte:
          "« Cache » masque le bas du tableau : glissez sa poignée pour découvrir ligne après ligne. « Pointeur » fait" +
          " suivre la souris par un gros rond, pour montrer un endroit à toute la classe.",
      },
      {
        cible: "#acBulle",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Écrire dans une bulle",
        texte:
          "« Bulle d’écriture » ouvre aussitôt une bulle lignée, prête à écrire en cursive : un clic sur une ligne pour" +
          " écrire, sa barre du haut pour la déplacer, son coin pour l’agrandir, sa petite croix pour" +
          " la fermer. La visite n’en ouvre aucune.",
      },
      {
        cible: "@dialogue",
        prep: () => {
          if (!document.querySelector("#banqueRecherche")) BanqueImages.ouvrir();
        },
        titre: "La banque d’images",
        texte:
          "« Banque d’images » ouvre cette fenêtre, utilisable hors ligne : cherchez un mot ou choisissez un thème dans «" +
          " Tous les thèmes ». « Ajouter aussi le mot » pose aussi son étiquette ; la" +
          " visite referme la fenêtre sans rien ajouter.",
      },
      {
        cible: "#acFleche",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Relier avec une flèche",
        texte:
          "« Flèches » prend l’outil et ouvre sa palette : forme, couleur, épaisseur. On trace la flèche en faisant" +
          " glisser la souris, comme dans un traitement de texte ; sélectionnée, ses" +
          " extrémités et son losange jaune l’ajustent.",
      },
      {
        cible: "#surfaceDuTableau",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Sélectionner, déplacer un groupe",
        texte:
          "Sans outil : un clic sélectionne un objet, un clic maintenu dans le vide trace un cadre de sélection, un clic" +
          " maintenu sur la sélection la déplace. Suppr la retire, Échap la vide." +
          " C’est pareil en Numération et en Géométrie.",
      },
      {
        avant: () => Tableau.ouvrir("geometrie"),
        cible: "#groupeOutilsDuDock",
        titre: "Les instruments de géométrie",
        texte:
          "« Règle » et « Équerre » proposent 10, 15 ou 20 cm ; « Compas », un écartement de 1 à 10 cm. On prend un" +
          " instrument n’importe où pour le déplacer et par un rond de côté pour le tourner, même crayon en main" +
          " ; un trait qui rejoint un bord le suit.",
      },
      {
        cible: "#geoCrayon",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "geometrie") Tableau.ouvrir("geometrie");
        },
        titre: "Le crayon",
        texte:
          "« Crayon » ouvre au-dessus sa palette : le gris crayonné d’abord, puis des couleurs et l’épaisseur. « Gomme »" +
          " efface seulement la zone parcourue. Recliquer sur l’outil pris le repose ;" +
          " les loupes du dock zooment sur le tableau.",
      },
      {
        avant: () => {
          Tableau.ouvrir("ops");
          if (!Tableau.dessin) $("#tbDes")?.click();
        },
        cible: '#dockDesOutils [data-outil-dessin="stylo"]',
        clic: true,
        titre: "Dessiner sur les autres tableaux",
        texte:
          "Sur les autres tableaux, comme « Opérations », « Dessiner » ouvre cette palette de dessin libre : stylo, couleurs et épaisseur. « Pointeur » et « Cache » y sont aussi.",
      },
      {
        cible: '#dockDesOutils [data-outil-dessin="gomme"]',
        titre: "Gommer, annuler",
        texte:
          "La gomme efface une partie du dessin. En haut à droite, ↶ et ↷ annulent ou rétablissent un trait comme tout" +
          " autre geste ; la corbeille rouge efface tout ce tableau, dessin compris, et ↶ le remet.",
      },
      {
        cible: '#dockDesOutils [data-outil-dessin="main"]',
        titre: "Écrire dans les cases",
        texte:
          "La main, premier bouton de la palette, repose le stylo : elle sert à écrire dans les cases (opérations, numération) et à déplacer les étiquettes.",
      },
      {
        cible: "#sauverLaPageDuTableau",
        titre: "Garder un tableau",
        texte:
          "L'icône d'enregistrement, en haut à droite, range le tableau dans Documents › tableaux. Il se retrouve dans le menu « Séances », juste à côté, qui réunit les séances de tous les tableaux.",
      },
      {
        avant: () => {
          if (Tableau.dessin) $("#tbDes")?.click();
          afficherVue("journee");
        },
      },
    ],
  },
  outils: {
    titre: "Outils et minuteur",
    icone: "outils",
    etapes: [
      {
        cible: "@corps.outils",
        clic: true,
        /** Prépare l'écran : montre la boîte à outils. */
        prep: () => {
          afficherVue("journee");
          const fenetre = $("#panneau-outils");
          if (fenetre) Panneaux.devant(fenetre);
          else Outils.ouvrir();
        },
        titre: "La boîte à outils",
        texte:
          "La touche O, ou la languette à la mallette au bord gauche (sous l'ampoule), ouvre cette fenêtre (les outils" +
          " sont aussi dans « Explorer », onglet Outils) : les outils de Glacis (minuteur, horloge, droite graduée," +
          " monnaie…) et vos outils-images (une image à montrer, que vous ajoutez vous-même). Le rouage «" +
          " Choisir les outils affichés » règle la grille.",
      },
      {
        cible: "@minuteur.durees",
        clic: true,
        prep: montrerLeMinuteur,
        titre: "Le minuteur",
        texte:
          "Choisissez une durée, ou « Fin de l’activité » ; « − 1 min », « + 1 min », « ± 10 s », « ± 5 min » l’ajustent," +
          " « Taper » permet de l’écrire ; tout cela est dans le tiroir de l’écrou. Le disque se vide ; si « Son à la" +
          " fin » est coché, un son prévient à la fin.",
      },
      {
        cible: "#minuteurDepart",
        clic: true,
        titre: "Démarrer et mettre en pause",
        texte:
          "Le même bouton démarre, met en pause et reprend le décompte. La fenêtre se déplace en la tirant par la petite poignée du haut ; la pastille jaune « Réduire » la range en bas de l’écran.",
      },
      {
        avant: () => {
          if (!Tour.minuteurAvant) Panneaux.fermer("minuteur");
        },
      },
    ],
  },
}).forEach(([id, visite]) => declarerVisite(id, visite));
ordonnerVisites(["journee", "appel", "rappels", "eleves", "tableau", "rituels", "outils", "documents", "message"]);

export { montrerLeMinuteur };

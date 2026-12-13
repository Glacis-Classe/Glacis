/* =====================================================================
   VISITES GUIDÉES : chaque étape met en lumière un élément réel de l'écran,
   un pointeur animé s'y déplace et « clique », une bulle explique.
   Rien n'est modifié : les panneaux sont seulement ouverts pour être montrés.
   =====================================================================
   Couche : haut (accompagnement/). Emploie les repères des écrans (Reperes), la classe de démonstration, les écrans qu'une
     visite ouvre et le socle ; employé par les tutoriels (Tour), l'assistant, les Réglages et le démarrage.
   Données : aucune écrite ; lit la clé de session MC + « -rg-rubrique » (Réglages ouverts pour une étape).
   Accroches : signale « tutoriel:essai » quand un geste essayé échoue ; les visites sont déclarées au registre
     coeur/visites.js. */
import { DEMO, MC } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { declarerVisite, ordonnerVisites, ORDRE_VISITE, Visites, VISITES } from "../coeur/visites.js";
import { $, el, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { Mouv } from "../coeur/animations.js";
import { Navigation } from "../coeur/navigation.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { Minuteur } from "../outils/minuteur.js";
import { Outils } from "../outils/outils.js";
import { Cantine } from "../eleves/cantine.js";
import { Docs } from "../documents/documents.js";
import { Tableau } from "../tableaux/tableaux.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { BanqueImages } from "../tableaux/banque-images.js";
import { Apercu } from "../journee/deroule.js";
import { Appel } from "../eleves/appel.js";
import { Metiers } from "../eleves/metiers.js";
import { afficherOngletEleves, choisirOngletEleves, ongletEleves, PanneauAppel } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Fluence } from "../tableaux/fluence.js";
import { Rappels } from "../entete/rappels.js";
import { Rituels } from "../rituels/problemes.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";
import { Fenetres } from "../coeur/fenetres.js";
import { Widgets } from "../journee/widgets.js";
import { Applis } from "../applis/applis.js";
import { Demonstration } from "./demonstration.js";

/** REPÈRES des visites et des tutoriels (phase 0 de l'assistant, 9 novembre 2026).
   Une cible s'écrit « #identifiant », « @nom » (élément portant data-tour="nom"),
   ou « #identifiant [data-attribut="valeur"] ». Jamais de classe CSS : la mise en forme change,
   pas ces repères. « a|b » décrit deux états de l'écran (le premier visible l'emporte) ;
   le test strict des tutoriels exige que le premier soit trouvé dans l'état préparé.
   Les corps de fenêtre s'appellent « @corps.<panneau> » (posés par Panneaux). */
const Reperes = {
  FORME: /^(#[\w-]+|@[\w.-]+|#[\w-]+ \[data-[\w-]+="[^"\]]+"\])$/,
  valide(cible) {
    return typeof cible === "string" && cible.split("|").every(alternative => this.FORME.test(alternative));
  },
  css(repere) {
    return repere.startsWith("@") ? `[data-tour="${repere.slice(1)}"]` : repere;
  },
  /** Rend les éléments visibles à l'écran qui correspondent au repère. */
  visibles(repere) {
    let elements;
    try {
      elements = [...document.querySelectorAll(this.css(repere))];
    } catch {
      return [];
    }
    return elements
      .map(element => (element.classList.contains("hCache") ? element.nextElementSibling : element))
      .filter(
        element => element && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden"
      );
  },
  /* → {el, rang (0 = premier état, -1 = absent), nombre d'éléments visibles pour ce repère, selecteur} */
  trouver(cible) {
    if (typeof cible === "function") {
      const e = cible();
      return { element: e || null, rang: e ? 0 : -1, nombre: e ? 1 : 0, selecteur: "(fonction)" };
    }
    const alts = String(cible || "").split("|");
    for (let i = 0; i < alts.length; i++) {
      const trouves = this.visibles(alts[i]);
      if (trouves.length) return { element: trouves[0], rang: i, nombre: trouves.length, selecteur: alts[i] };
    }
    /* rien de visible : le premier élément présent mais caché (languette fermée, navigation repliée…) que l'étape peut révéler */
    let cache = null;
    try {
      cache = document.querySelector(this.css(alts[0]));
    } catch {}
    return { element: null, cache, rang: -1, nombre: 0, selecteur: alts[0] };
  },
};
/* les visites de base ; Préparer et Résultats déclarent la leur (coeur/visites.js) */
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
          "L'Accueil réunit des widgets. Le grand widget En ce moment montre l'activité du moment, l'horaire prévu et ce que l'enseignant a préparé (contenu, matériel, documents).",
      },
      {
        cible: "@journee.suivante",
        titre: "La journée avance quand vous validez",
        texte:
          "L'activité reste à l'écran tant que vous ne l'avez pas validée. Ce bouton (Valider, suivi du nom de l'activité suivante) la note faite et passe à la suivante ; cocher sa case dans la journée fait de même. Les récréations passent seules. Quand le temps prévu est dépassé, le bouton est cerclé et l'assistant propose de valider.",
      },
      {
        cible: "@journee.precedente",
        titre: "On n'a pas fini ?",
        texte:
          "« Précédente » remet l'activité précédente à l'écran, le temps de finir : sa coche s'en va. En retard de plusieurs activités sur l'horaire, un bouton Tout est fait jusqu'ici apparaît sous la carte pour rejoindre l'activité prévue maintenant.",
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
        titre: "La liste de la journée",
        texte:
          "Le widget Journée est le cahier journal du jour. Cliquez sur une activité pour dire que c'est elle qui est en cours. La case devant l'heure la marque faite (celle de l'activité en cours la valide) ; le « Rapport du jour » reprend ces coches.",
      },
      {
        cible: "#btnApx",
        si: () => !Remplacant.restreint(),
        titre: "Voir une autre journée",
        texte:
          "« Autre jour » ouvre l'aperçu d'une journée préparée, comme en classe, pour la vérifier : on la parcourt avec « Suivante », sans rien enregistrer. La visite ne l'ouvre pas ; un bouton Quitter l'aperçu ramène ensuite à aujourd'hui.",
      },
      {
        cible: "#wgModifier",
        si: () => !Widgets.restreint(),
        titre: "Organiser l'accueil",
        texte:
          "Le petit bouton en bas à droite, « Modifier l'accueil », permet de déplacer les widgets, de changer leur taille, d'en retirer ou d'en ajouter (Horloge, Date, Minuteur, Tirage au sort, Notes…). La disposition est enregistrée dans le dossier de la classe.",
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
          if (!$("#p-appel")) PanneauAppel.ouvrir();
        },
        cible: "#apNoms",
        clic: true,
        titre: "Marquer un absent",
        texte:
          "Dans l'appel, cliquez sur le prénom d'un absent : il est barré, un second clic le remet présent. L'absent passe alors à droite, où l'on choisit son motif ; son bouton Arrivé·e note un retard. La visite ne marque personne absent.",
      },
      {
        cible: "@appel.prevoir|#apPrevoir",
        prep: () => {
          if (!document.querySelector(".dlgFond") && (!Code.defini() || Code.actif())) Appel.prevoir();
        },
        titre: "Prévoir une absence",
        texte:
          "« Prévoir une absence » ouvre ce formulaire, montré pour l'exemple (sauf code verrouillé) : élève, dates et demi-journées annoncées. Ces absences apparaissent en bleu dans l'historique de l'appel ; l'appel reste à valider le jour venu. Le formulaire se ferme sans rien enregistrer.",
      },
      {
        cible: "#appelValider",
        clic: true,
        titre: "Valider l'appel",
        texte:
          "« Valider l'appel » enregistre la demi-journée : le matin, puis l'après-midi, qui reprend les absents du matin. Tant que l'appel n'est pas validé, un point orange reste sur le bouton des présents, en haut de l'écran.",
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
        cible: "#cnTags",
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
        cible: '@metiers.grille|#elTabs [data-e="metiers"]',
        prep: () => Tirage.ouvrir(Metiers.data().semaines[Metiers.semaine()] ? "metiers" : "groupes"),
        titre: "Les métiers de la semaine",
        texte:
          "Les responsabilités de la semaine, réparties à tour de rôle. Si un responsable est absent, un bouton Remplacer propose un camarade. Sans répartition cette semaine, la visite montre seulement l'onglet « Métiers » : l'ouvrir créerait la répartition.",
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
          "Tableau blanc, tableau avec lignages (Seyès, majuscules bâtons pour le CP), numération, opérations posées, géométrie et lecture d'un texte en couleur. L'engrenage choisit les tableaux affichés.",
      },
      {
        cible: "#tbAnnuler",
        titre: "Annuler, rétablir, tout supprimer",
        texte:
          "Sur chaque tableau, en haut à droite : ↶ annule le dernier geste, ↷ le rétablit (Ctrl+Z, Ctrl+Y) ; la corbeille rouge supprime tout ce qui est sur le tableau, sans confirmation, et ↶ remet tout.",
      },
      {
        cible: "#tbActG",
        titre: "Les outils du tableau blanc",
        texte:
          "Le dock présente Bulle d’écriture, Banque d’images et Flèches. Les textes libres, les étiquettes et l’import d’images ou PDF restent dans les options du haut.",
      },
      {
        cible: "#acBulle",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Écrire dans une bulle",
        texte:
          "« Bulle d’écriture » ouvre aussitôt une bulle lignée, prête à écrire en cursive : un clic sur une ligne pour écrire, sa barre du haut pour la déplacer, son coin pour l’agrandir, sa petite croix pour la fermer. La visite n’en ouvre aucune.",
      },
      {
        cible: "@dialogue",
        prep: () => {
          if (!document.querySelector("#banqueRecherche")) BanqueImages.ouvrir();
        },
        titre: "La banque d’images",
        texte:
          "« Banque d’images » ouvre cette fenêtre, utilisable hors ligne : cherchez un mot ou choisissez un thème dans « Tous les thèmes ». « Ajouter aussi le mot » pose aussi son étiquette ; la visite referme la fenêtre sans rien ajouter.",
      },
      {
        cible: "#acFleche",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Relier avec une flèche",
        texte:
          "« Flèches » prend l’outil et ouvre sa palette : forme, couleur, épaisseur. On trace la flèche en faisant glisser la souris, comme dans un traitement de texte ; sélectionnée, ses extrémités et son losange jaune l’ajustent.",
      },
      {
        cible: "#tbFond",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "blanc") Tableau.ouvrir("blanc");
        },
        titre: "Sélectionner, déplacer un groupe",
        texte:
          "Sans outil : un clic sélectionne un objet, un clic maintenu dans le vide trace un cadre de sélection, un clic maintenu sur la sélection la déplace. Suppr la retire, Échap la vide. C’est pareil en Numération et en Géométrie.",
      },
      {
        avant: () => Tableau.ouvrir("geometrie"),
        cible: "#tbActG",
        titre: "Les instruments de géométrie",
        texte:
          "« Règle » et « Équerre » proposent 10, 15 ou 20 cm ; « Compas », un écartement de 1 à 10 cm. On prend un instrument n’importe où pour le déplacer et par un rond de côté pour le tourner, même crayon en main ; un trait qui rejoint un bord le suit.",
      },
      {
        cible: "#geoCrayon",
        prep: () => {
          if (vue !== "tab" || Tableau.prefs().type !== "geometrie") Tableau.ouvrir("geometrie");
        },
        titre: "Le crayon",
        texte:
          "« Crayon » ouvre au-dessus sa palette : le gris crayonné d’abord, puis des couleurs et l’épaisseur. « Gomme » efface seulement la zone parcourue. Recliquer sur l’outil pris le repose ; les loupes du dock zooment sur le tableau.",
      },
      {
        avant: () => {
          Tableau.ouvrir("ops");
          if (!Tableau.dessin) $("#tbDes")?.click();
        },
        cible: '#tbOutils [data-o="stylo"]',
        clic: true,
        titre: "Dessiner sur les autres tableaux",
        texte:
          "Sur les autres tableaux, comme « Opérations », « Dessiner » ouvre cette palette de dessin libre : stylo, couleurs et épaisseur. Le dock propose aussi « Pointeur » et « Cache ».",
      },
      {
        cible: '#tbOutils [data-o="gomme"]',
        titre: "Gommer, annuler",
        texte:
          "La gomme efface une partie du dessin. En haut à droite, ↶ et ↷ annulent ou rétablissent un trait comme tout autre geste ; la corbeille rouge efface tout ce tableau, dessin compris, et ↶ le remet.",
      },
      {
        cible: '#tbOutils [data-o="main"]',
        titre: "Écrire dans les cases",
        texte:
          "La main, premier bouton de la palette, repose le stylo : elle sert à écrire dans les cases (opérations, numération) et à déplacer les étiquettes.",
      },
      {
        cible: "#tbPgSauver",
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
  rituels: {
    titre: "Les rituels",
    icone: "rituel",
    etapes: [
      {
        avant: () => Rituels.ouvrir("calcul"),
        cible: "@rituels.onglets",
        titre: "Les rituels, du GS au CM2",
        texte:
          "Six onglets : « Calcul mental » (calcul réfléchi et fluence), « Explorer un nombre » (cartes ou fleur), « Lecture flash », « Mot et phrase du jour », « Problèmes » et, en GS-CP, Flash Maths. Réglez dessous le niveau et l’aide ; la période suit le calendrier.",
      },
      {
        cible: "#rcFormat",
        titre: "Calcul et fluence",
        texte:
          "Le menu « Activité » propose le calcul réfléchi ou la fluence. Les séries et réglages de chaque activité sont conservés.",
      },
      {
        avant: () => Rituels.ouvrir("nombre"),
        cible: "#reVue",
        titre: "Explorer un nombre",
        texte:
          "Le menu « Vue » présente le même nombre en cartes ou en fleur. On peut le choisir avec « Nombre », le garder et imprimer les deux présentations.",
      },
      {
        cible: "#rcImp",
        prep: () => Rituels.ouvrir("calcul"),
        titre: "Garder et imprimer",
        texte:
          "La série reste la même quand on change d’onglet. Le cadenas « Garder cette série » la fige, même après fermeture ; « Imprimer » donne une fiche pour les élèves, avec un corrigé si besoin.",
      },
      { avant: () => afficherVue("journee") },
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
          const fenetre = $("#p-outils");
          if (fenetre) Panneaux.devant(fenetre);
          else Outils.ouvrir();
        },
        titre: "La boîte à outils",
        texte:
          "La touche O, ou la languette à la mallette au bord gauche (sous l'ampoule), ouvre cette fenêtre (les outils sont aussi dans « Explorer », onglet Outils) : les outils de Glacis (minuteur, horloge, droite graduée, monnaie…) et vos outils-images (une image à montrer, que vous ajoutez vous-même). Le rouage « Choisir les outils affichés » règle la grille.",
      },
      {
        cible: "@minuteur.durees",
        clic: true,
        /** Prépare l'écran : ouvre le minuteur (ou le remet devant). */
        prep: () => {
          Panneaux.fermer("outils");
          const fenetre = $("#p-minuteur");
          Tour.minuteurAvant = !!fenetre;
          if (!fenetre) Minuteur.ouvrir();
          else if (fenetre.classList.contains("reduit")) Fenetres.restaurer("minuteur");
          else Panneaux.devant(fenetre);
          Minuteur.deplier();
        },
        titre: "Le minuteur",
        texte:
          "Choisissez une durée, ou « Fin de l’activité » ; « − 1 min », « + 1 min », « ± 10 s », « ± 5 min » l’ajustent, « Taper » permet de l’écrire ; tout cela est dans le tiroir de l’écrou. Le disque se vide ; si « Son à la fin » est coché, un son prévient à la fin.",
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
  documents: {
    titre: "Les documents",
    icone: "dossier",
    etapes: [
      {
        avant: () => {
          afficherVue("journee");
          Panneaux.fermer("documents");
        },
        cible: "#chipDocs",
        clic: true,
        titre: "Les documents de la classe",
        texte:
          "L'icône dossier, en haut, ouvre les fichiers préparés par l'enseignant : PDF, images, tableaux enregistrés, et textes Word à lire en couleur.",
      },
      {
        avant: () => {
          if (!$("#p-documents")) Docs.ouvrirPanneau();
        },
        cible: "@corps.documents",
        clic: true,
        titre: "Ouvrir un document",
        texte:
          "Cliquez sur un document de la liste : il s'ouvre dans sa propre fenêtre, où Page suivante et Page précédente (ou la télécommande) tournent les pages. Sans dossier relié, la liste est vide ; « Ouvrir un fichier sans l'importer » ouvre un fichier de l'ordinateur.",
      },
      {
        avant: () => Panneaux.fermer("documents"),
        cible: '#side [data-act="applis"]',
        titre: "Le calendrier",
        texte:
          "Le calendrier de l'année s'ouvre depuis « Explorer », onglet Outils (ou la touche C) ; il n'est pas ouvert pendant cette visite. Un clic sur un jour le barre, pour le rituel de la date ; les flèches ← → changent de mois.",
      },
    ],
  },
  rappels: {
    titre: "Rappels et affichage",
    icone: "cloche",
    etapes: [
      {
        avant: () => afficherVue("journee"),
        cible: "#chipRappel",
        clic: true,
        titre: "Les rappels",
        texte:
          "Le bouton « ! » ouvre les rappels : alarmes et, pour l'enseignant, notes. Il est gris quand il n'y a rien, jaune pour une note du jour, rouge clignotant (avec un son) quand une alarme sonne ; le bouton C'est noté de son bandeau l'arrête.",
      },
      {
        cible: "#top",
        clic: true,
        titre: "La barre de menus",
        texte:
          "Toujours en haut de l'écran. À droite : les rappels, les documents, les sites et, dans la classe, les présents et la cantine, puis la date et l'heure. À gauche : le nom de l'écran, ou ses onglets pendant les tableaux et les rituels. La barre de droite se range alors : sa languette Menu, au bord droit, la fait revenir.",
      },
      {
        cible: "#side",
        si: () => !Remplacant.restreint(),
        titre: "Le dock",
        texte:
          "À droite, après « Explorer », le dock montre les deux derniers outils ou fonctions ouverts, puis ce que vous y gardez. Un clic droit sur une tuile, ici ou dans Explorer, propose de la garder dans le dock : outils, applis, sites et documents compris.",
      },
    ],
  },
  message: {
    titre: "Laisser un message",
    icone: "message",
    si: () => Remplacant.actif,
    etapes: [
      // mode remplaçant de l'édition de la classe
      {
        avant: () => afficherVue("journee"),
        cible: "#chipRemp",
        clic: true,
        titre: "Votre message pour l'enseignant",
        texte:
          "À tout moment, et surtout en fin de journée, cliquez sur ce bouton en haut de l'écran, puis sur « ✉ Message pour l'enseignant ». Merci !",
      },
    ],
  },
}).forEach(([id, visite]) => declarerVisite(id, visite));
ordonnerVisites(["journee", "appel", "rappels", "eleves", "tableau", "rituels", "outils", "documents", "message"]);

/** Le moteur des visites et des tutoriels : lancer(visite, fin), afficher une étape (voile, bulle, pointeur), aller, fin. */
const Tour = {
  etapes: [],
  i: 0,
  actif: false,
  retour: null,
  typeTab: null,
  /* Les parcours détaillés reprennent ce moteur, avec retour à l'état de départ. */
  /* une étape montrée : une cible, et sa condition éventuelle (si) remplie dans cette édition */
  montre(e) {
    return !!e.cible && (!e.si || e.si());
  },
  /** Note l'état de l'écran avant la visite pour le remettre à la fin. */
  memoriser() {
    const prefs = Prefs.lire();
    // la rubrique ouverte des Réglages est gardée par le navigateur ; s'il refuse de la lire, on s'en passe
    let rubrique = null;
    try {
      rubrique = sessionStorage.getItem(MC + "-rg-rubrique");
    } catch {}
    // tout ce que la visite peut déplacer, pour tout remettre en place à la fin
    return {
      vue,
      // des copies des préférences (pas les originaux), puisque la visite peut les modifier
      prefs: Object.fromEntries(
        ["tableau", "rituels", "preparerBilanOuvert", "rappelsOnglet"].map(nom => [
          nom,
          prefs[nom] === undefined ? undefined : structuredClone(prefs[nom]),
        ])
      ),
      // l'état des écrans : résultats, rappels, Réglages, aperçu, accueil, fluence, Explorer
      ecrans: {
        resultats: Resultats.vue,
        rappels: Rappels.onglet,
        edition: Rappels.edition,
        rubrique,
        apercu: Apercu.date && { date: Apercu.date, i: Apercu.i },
        accueil: Widgets.edition,
        fluence: Fluence.actif,
        explorer: Applis.ouvert,
      },
      panneaux: new Set([...document.querySelectorAll(".panel[id]")].map(panneau => panneau.id)),
      prep: { outil: Preparer.outil, onglet: Preparer.onglet, date: Preparer.date, lundi: Preparer.lundi },
      eleves: ongletEleves,
      cantine: Cantine.onglet,
      dock: !!$("#tbOutils")?.classList.contains("ouvert"),
      focus: document.activeElement,
      // le tableau blanc, puis la géométrie
      tabEtat: {
        dessin: Tableau.dessin,
        outil: Tableau.outil,
        pointeur: Tableau.pointeur,
        rideau: Tableau.rideau,
        elementChoisi: Tableau.elementChoisi,
        outilBlanc: Tableau.outilBlanc,
        blancSel: new Set(Tableau.blancSel),
      },
      geometrie: {
        outil: Geometrie.outil,
        selection: Geometrie.selection,
        choisies: new Set(Geometrie.choisies),
        menu: Geometrie.menu,
      },
    };
  },
  /** Démarre une visite (ou une suite de visites) à la première étape. */
  lancer(noms, retour) {
    if (this.actif) this.fin(false);
    const detail = !Array.isArray(noms) && typeof noms === "object";
    this.origine = detail ? this.memoriser() : null;
    this.detaille = detail;
    this.jeton = (this.jeton || 0) + 1;
    this.guide = detail ? noms.id || null : null; // identifiant du tutoriel : pour le rouvrir dans la classe de démonstration
    Panneaux.fermer("visites");
    if (detail) this.etapes = noms.etapes.map(etape => ({ ...etape, visite: noms.titre }));
    else {
      noms = (Array.isArray(noms) ? noms : [noms]).filter(
        nomVisite => !VISITES[nomVisite].si || VISITES[nomVisite].si()
      );
      this.etapes = noms.flatMap(nom => VISITES[nom].etapes.map(etape => ({ ...etape, visite: VISITES[nom].titre })));
    }
    this.i = 0;
    this.actif = true;
    this.retour = retour || null;
    this.typeTab = Tableau.prefs().type;
    this.dessin0 = Tableau.dessin;
    this.panneaux0 = new Set([...document.querySelectorAll(".panel[id]")].map(panneau => panneau.id)); // visite : ne refermer que ce qu'elle a ouvert
    if (!detail) {
      Panneaux.fermer("remp");
      document.querySelector(".rmpBulle")?.remove();
    }
    if (!$("#tourFond")) {
      document.body.append(
        el("div", { id: "tourFond", class: "tourFond" }),
        el("div", { id: "tourTrou", class: "tourTrou" }),
        el("div", { id: "tourBulle", class: "tourBulle" }),
        el(
          "div",
          { id: "tourMain", class: "tourMain" },
          `<svg viewBox="0 0 32 40"><path d="M4 2l22 20-10 1.6 6.6 12.6-4.6 2.4-6.6-12.8L4 33z" fill="#fff" stroke="#1d2733" stroke-width="2.4" stroke-linejoin="round"/></svg><i></i>`
        )
      );
      $("#tourMain").style.cssText = `left:${innerWidth / 2}px;top:${innerHeight / 2}px`;
    }
    this.afficher();
  },
  /** Affiche l'étape en cours : trou dans le voile, bulle, pointeur. */
  async afficher() {
    const jeton = (this.jeton = (this.jeton || 0) + 1);
    let e = this.etapes[this.i];
    while (e && !this.montre(e)) {
      if (!e.cible) await e.avant?.();
      this.i++;
      e = this.etapes[this.i];
    } // étapes de rangement ou sans objet ici
    if (!this.actif || jeton !== this.jeton) return;
    if (!e) return this.fin();
    this.ranger();
    await e.avant?.();
    await e.prep?.(); // prep : montrer ce que décrit l'étape (fenêtre, onglet), sans rien enregistrer
    if (!this.actif || jeton !== this.jeton) return;
    const trouvee = await this.sortirCible(e, jeton);
    if (!trouvee) return;
    const element = trouvee.element,
      trou = $("#tourTrou"),
      bulle = $("#tourBulle"),
      main = $("#tourMain"),
      fond = $("#tourFond");
    let rectangle = element?.getBoundingClientRect();
    if (rectangle && (rectangle.width < 2 || rectangle.height < 2)) rectangle = null;
    /* ÉTAPE INTERACTIVE (audit de l'assistant) : dans la classe de démonstration seulement, l'étape peut être
       essayée pour de vrai. essai = {consigne, zone?, debut?(), fait(d), faire()} : la zone (sinon la cible) reçoit les
       clics, « fait » dit quand le geste est réussi, « faire » le fait à la place de l'utilisateur. La phrase finale
       « Le tutoriel ne … rien. » de l'étape, vraie partout ailleurs, n'est alors pas affichée. */
    let essai = this.detaille && DEMO && rectangle ? e.essai : null;
    clearInterval(this._essai);
    fond.style.clipPath = "";
    if (essai?.zone) {
      const zone = document.querySelector(essai.zone)?.getBoundingClientRect();
      if (zone && zone.width >= 2 && zone.height >= 2) rectangle = zone;
      else essai = null;
    } // zone absente (geste déjà fait) : l'étape redevient une simple explication
    /* trace lue par le test strict des tutoriels : quel état du repère a servi, combien d'éléments visibles */
    this.trace = {
      etape: this.i,
      selecteur: trouvee.selecteur,
      rang: rectangle ? trouvee.rang : -1,
      nombre: trouvee.nombre,
    };
    const marge = 8;
    if (rectangle) {
      Object.assign(trou.style, {
        display: "block",
        left: rectangle.left - marge + "px",
        top: rectangle.top - marge + "px",
        width: rectangle.width + 2 * marge + "px",
        height: rectangle.height + 2 * marge + "px",
      });
    } else trou.style.display = "none";
    const n = this.etapes.filter(etape => this.montre(etape)).length,
      k = this.etapes.slice(0, this.i + 1).filter(etape => this.montre(etape)).length;
    bulle.setAttribute("role", "dialog");
    bulle.setAttribute("aria-modal", "true");
    bulle.setAttribute("aria-label", e.visite);
    bulle.classList.toggle("tourDetail", !!this.detaille);
    bulle.innerHTML = this.htmlBulle(e, essai, rectangle, trouvee, k, n);
    this.brancherBulle(bulle, main, essai);
    if (essai) this.guetterEssai(essai, rectangle, marge, { fond, bulle, main }, jeton);
    else delete bulle.dataset.essai;
    this.placerBulle(bulle, rectangle, marge);
    this.pointer(main, rectangle, e);
    $('[data-t="n"]', bulle)?.focus({ preventScroll: true });
    this.vus = (this.vus || 0) + 1;
    bulle.dataset.vu = this.vus;
  },
  /* afficher, 1 : attendre la cible de l'étape e (panneau qui s'ouvre, vue qui se dessine) plutôt qu'un délai fixe :
     trouvée puis immobile deux images de suite, après un court temps d'installation ; au plus 1,5 s */
  async attendreCible(e, jeton, min = 200, max = 1500) {
    const depart = performance.now();
    let avant = null,
      stable = 0,
      trouvee = Reperes.trouver(e.cible);
    while (performance.now() - depart < max) {
      await new Promise(terminer => {
        requestAnimationFrame(terminer);
        setTimeout(terminer, 60);
      });
      if (!this.actif || jeton !== this.jeton) return null;
      trouvee = Reperes.trouver(e.cible);
      const boite = trouvee.element?.getBoundingClientRect(),
        sig =
          boite && boite.width >= 2 && boite.height >= 2
            ? [boite.left, boite.top, boite.width, boite.height].map(Math.round).join()
            : null;
      if (sig && sig === avant) {
        if (++stable >= 2 && performance.now() - depart >= min) return trouvee;
      } else stable = 0;
      avant = sig;
    }
    return trouvee;
  },
  /* afficher, 2 : la cible trouvée ; une cible dans la navigation repliée ou le dock en est sortie le temps de l'étape */
  async sortirCible(e, jeton) {
    let trouvee = await this.attendreCible(e, jeton);
    if (!trouvee) return null;
    /* une cible dans la navigation repliée ou le dock : on les sort le temps de l'étape (la barre de menus est toujours là) */
    const element = trouvee.element || trouvee.cache;
    let bouge = false;
    if (element?.closest("#side")) {
      Navigation.ouvrir();
      bouge = true;
    }
    if (element?.closest("#tbOutils")) {
      Tableau.afficherDock(true);
      bouge = true;
    }
    if (this.detaille && element?.getClientRects().length) {
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
      bouge = true;
    }
    if (bouge) {
      trouvee = await this.attendreCible(e, jeton, 120);
      if (!trouvee) return null;
    }
    return trouvee;
  },
  /* afficher, 3 bis : un libellé cité « … » qui n'est plus écrit à l'écran (bouton devenu icône, nom au survol) est
     suivi, dans la bulle, du pictogramme de ce bouton : le texte reste juste quand une commande change de forme
     (harmonisation, 29 novembre 2026 ; vérifié par le scénario assistant_tutoriels) */
  textePicto(texte) {
    /** Met un texte en minuscules sans accents ni signes, pour comparer des libellés. */
    const norm = x =>
      (x || "")
        .normalize("NFC")
        .replace(/[\u2019\u2018]/g, "'")
        .replace(/[^\p{L}\p{N}' ]+/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
    const boutons = [...document.querySelectorAll("button, [role=button], a.btn, label")].filter(
      bouton =>
        bouton.getClientRects().length &&
        !bouton.closest("#tourBulle") &&
        (bouton.querySelector("svg") || /^\S{1,2}$/u.test((bouton.innerText ?? bouton.textContent ?? "").trim()))
    );
    try {
      return this.textePictoSur(texte, boutons, norm);
    } catch (e) {
      JournalErreurs.rattrapee(e, "tutoriel : pictogrammes de la bulle");
      return esc(texte);
    }
  },
  /** Ajoute à chaque libellé cité « … » le dessin du bouton correspondant. */
  textePictoSur(texte, boutons, norm) {
    return esc(texte).replace(/«\s*([^»]+?)\s*»/g, (tout, cite) => {
      const n = norm(cite.replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"));
      if (!n) return tout;
      const nom = bouton => norm(bouton.getAttribute("aria-label") || bouton.title || "");
      const trouve =
        boutons.find(bouton => nom(bouton) === n && !norm(bouton.innerText ?? bouton.textContent).includes(n)) ||
        boutons.find(
          bouton => nom(bouton).startsWith(n) && !norm(bouton.innerText ?? bouton.textContent).includes(n)
        ) ||
        boutons.find(
          bouton => ` ${nom(bouton)} `.includes(` ${n} `) && !norm(bouton.innerText ?? bouton.textContent).includes(n)
        );
      /* le dessin du bouton, ou son signe écrit s'il n'a qu'un signe (✓, ½, ✕ du bilan de la journée) */
      const dessin =
        trouve?.querySelector("svg")?.outerHTML ||
        (trouve && /^\S{1,2}$/u.test((trouve.innerText ?? trouve.textContent ?? "").trim())
          ? esc((trouve.innerText ?? trouve.textContent ?? "").trim())
          : "");
      return dessin ? `${tout}<span class="tourPicto" aria-hidden="true">${dessin}</span>` : tout;
    });
  },
  /* afficher, 3 : le texte de la bulle (titre, texte, essai possible, boutons) */
  htmlBulle(e, essai, rectangle, trouvee, rang, total) {
    return `<div class="visiteTitreVisite">${esc(e.visite)} · ${rang} / ${total}</div><h3>${esc(e.titre)}</h3><p>${this.textePicto(essai ? e.texte.replace(/\s+(?:Le|Ce) tutoriel ne [^.]*\.\s*$/, "") : e.texte)}</p>
      ${this.detaille && !rectangle ? `<p class="tourIndisponible">${esc(e.absente || "Ce repère apparaît lorsque cette fonction est disponible. Le tutoriel continue sans modifier votre contenu.")}</p>` : ""}
      ${this.detaille && rectangle && trouvee.rang > 0 ? `<p class="tourRepli">L’élément précis n’est pas affiché pour le moment : la zone qui le contient est mise en évidence.</p>` : ""}
      ${essai ? `<p class="tourEssai" id="tourEssai"><b>À vous :</b> ${esc(essai.consigne)} <span class="tourFait" hidden>C’est fait.</span></p>` : ""}
      ${
        !this.detaille
          ? ""
          : DEMO
            ? `<p class="tourLecture">Classe de démonstration : ${essai ? "vos clics sont réels, rien n’est enregistré." : "rien n’est enregistré."}</p>`
            : `<p class="tourLecture">Démonstration visuelle : aucun clic n’est effectué à votre place.${e.essai && this.guide && !Remplacant.restreint() ? " Ce geste peut s’essayer pour de vrai dans la classe de démonstration." : ""}</p>`
      }
      <div class="visiteBoutons"><button class="btn" data-t="x">Quitter</button>${this.detaille && !DEMO && e.essai && this.guide && !Remplacant.restreint() ? `<button class="btn" data-t="d">Essayer en démonstration</button>` : ""}<span style="flex:1"></span>${essai ? `<button class="btn" data-t="f">Fais-le pour moi</button>` : ""}${rang > 1 ? `<button class="btn" data-t="p">${svg("precedent")} Précédent</button>` : ""}<button class="btn actionPrincipale" data-t="n">${rang === total ? "Terminer" : `Suivant ${svg("suivant")}`}</button></div>`;
  },
  /* afficher, 4 : les boutons de la bulle (quitter, précédent, suivant, essayer en démonstration, fais-le pour moi) */
  brancherBulle(bulle, main, essai) {
    bulle.querySelectorAll("[data-t]").forEach(
      bouton =>
        (bouton.onclick = () =>
          ({
            x: () => this.fin(),
            p: () => this.aller(-1),
            n: () => this.aller(1),
            /** Quitte la visite et ouvre la classe de démonstration sur ce tutoriel. */
            d: () => {
              const id = this.guide;
              this.fin(false);
              Demonstration.ouvrir(id);
            },
            /** Fait le geste de l'étape à la place de l'utilisateur. */
            f: async () => {
              bouton.disabled = true;
              main.classList.add("visiteClicEnCours");
              try {
                await essai.faire();
              } catch (err) {
                Crochets.signaler("tutoriel:essai", err);
              }
            },
          })[bouton.dataset.t]())
    );
  },
  /* afficher, 5 : la zone à essayer reçoit les clics (le voile est percé à cet endroit) ; l'étape guette la réussite du geste */
  guetterEssai(essai, rectangle, marge, { fond, bulle, main }, jeton) {
    fond.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${rectangle.left - marge}px ${rectangle.top - marge}px, ${rectangle.right + marge}px ${rectangle.top - marge}px, ${rectangle.right + marge}px ${rectangle.bottom + marge}px, ${rectangle.left - marge}px ${rectangle.bottom + marge}px, ${rectangle.left - marge}px ${rectangle.top - marge}px)`;
    const depart = essai.debut ? essai.debut() : null;
    bulle.dataset.essai = "attente";
    this._essai = setInterval(() => {
      if (!this.actif || jeton !== this.jeton) return clearInterval(this._essai);
      let reussi = false;
      try {
        reussi = !!essai.fait(depart);
      } catch {}
      if (!reussi) return;
      clearInterval(this._essai);
      bulle.dataset.essai = "fait";
      main.classList.remove("visiteClicEnCours");
      $(".tourFait", bulle)?.removeAttribute("hidden");
      $('[data-t="f"]', bulle)?.remove();
      $('[data-t="n"]', bulle)?.focus({ preventScroll: true });
    }, 200);
  },
  /* afficher, 6 : la bulle sous la cible, sinon au-dessus, sinon à gauche */
  placerBulle(bulle, rectangle, marge) {
    const largeur = Math.min(520, innerWidth - 40);
    bulle.style.width = largeur + "px";
    bulle.style.visibility = "hidden";
    bulle.style.display = "block";
    const hauteur = bulle.offsetHeight;
    let x, y;
    if (!rectangle) {
      x = (innerWidth - largeur) / 2;
      y = (innerHeight - hauteur) / 2;
    } else if (rectangle.bottom + marge + 18 + hauteur < innerHeight) {
      x = rectangle.left + rectangle.width / 2 - largeur / 2;
      y = rectangle.bottom + marge + 18;
    } else if (rectangle.top - marge - 18 - hauteur > 0) {
      x = rectangle.left + rectangle.width / 2 - largeur / 2;
      y = rectangle.top - marge - 18 - hauteur;
    } else {
      x = rectangle.left - largeur - 30;
      y = rectangle.top + rectangle.height / 2 - hauteur / 2;
      if (x < 10) x = rectangle.right + 30;
    }
    bulle.style.left = Math.max(12, Math.min(x, innerWidth - largeur - 12)) + "px";
    bulle.style.top = Math.max(12, Math.min(y, innerHeight - hauteur - 12)) + "px";
    bulle.style.visibility = "visible";
  },
  /* afficher, 7 : le pointeur se déplace vers la cible puis « clique » (et refait le geste de l'étape) */
  pointer(main, rectangle, e) {
    main.classList.remove("visiteClicEnCours");
    if (rectangle) {
      main.style.display = "block";
      const versX = rectangle.left + Math.min(rectangle.width / 2, 120),
        versY = rectangle.top + Math.min(rectangle.height / 2, 60);
      main.style.left = versX + "px";
      main.style.top = versY + "px";
      clearTimeout(this._c);
      if (e.clic)
        this._c = setTimeout(() => {
          main.classList.add("visiteClicEnCours");
        }, 900);
    } else main.style.display = "none";
    if (this.detaille && rectangle && e.geste && (typeof Mouv === "undefined" || !Mouv.reduit())) {
      main.animate(
        [
          { translate: "0 0" },
          { translate: `${Math.min(e.geste[0], innerWidth - rectangle.left - 60)}px ${e.geste[1]}px` },
          { translate: "0 0" },
        ],
        { duration: 1900, iterations: 2, easing: "ease-in-out" }
      );
    }
  },
  /** Passe à l'étape suivante (sens 1) ou précédente (sens -1). */
  aller(sens) {
    let j = this.i + sens;
    while (this.etapes[j] && !this.montre(this.etapes[j])) {
      if (sens > 0 && !this.etapes[j].cible) this.etapes[j].avant?.();
      j += sens;
    }
    if (j < 0) return;
    if (j >= this.etapes.length) return this.fin();
    this.i = j;
    this.afficher();
  },
  /* une étape peut ouvrir une boîte de dialogue ou un menu pour les MONTRER : ils sont refermés sans rien
     enregistrer (comme « Annuler ») au changement d'étape et à la fin ; l'étape suivante les rouvre si besoin */
  ranger() {
    if (document.querySelector(".dlgFond")) Dialogue.fermer?.(null);
    try {
      document.querySelectorAll(":popover-open").forEach(fenetre => fenetre.hidePopover());
    } catch {}
  },
  /** Termine la visite et remet l'écran comme avant. */
  fin(revenir = true) {
    this.actif = false;
    this.jeton = (this.jeton || 0) + 1;
    clearTimeout(this._c);
    clearInterval(this._essai);
    this.ranger();
    ["tourFond", "tourTrou", "tourBulle", "tourMain"].forEach(id => $("#" + id)?.remove());
    if (this.origine) {
      const origine = this.origine;
      this.origine = null;
      document.querySelectorAll(".panel[id]").forEach(panneau => {
        if (!origine.panneaux.has(panneau.id)) Panneaux.fermer(panneau.id.slice(2));
      });
      Prefs.retablir(origine.prefs);
      Preparer.retablir(origine.prep);
      Tableau.retablir(origine.tabEtat);
      Geometrie.retablir(origine.geometrie);
      Resultats.choisirVue(origine.ecrans.resultats);
      Rappels.poserOnglet(origine.ecrans.rappels);
      Rappels.editer(origine.ecrans.edition);
      try {
        if (origine.ecrans.rubrique == null) sessionStorage.removeItem(MC + "-rg-rubrique");
        else sessionStorage.setItem(MC + "-rg-rubrique", origine.ecrans.rubrique);
      } catch {}
      if ($("#p-rappels")) Rappels.rendre(true);
      /* aperçu d'un autre jour ouvert par le tutoriel : refermé (ou remis sur le jour d'avant) */
      if (!origine.ecrans.apercu && Apercu.date) Apercu.fermer();
      else if (origine.ecrans.apercu && +Apercu.date !== +origine.ecrans.apercu.date) {
        Apercu.ouvrir(origine.ecrans.apercu.date);
        Apercu.aller(origine.ecrans.apercu.i);
      }
      afficherVue(origine.vue);
      if (!origine.ecrans.accueil && Widgets.edition) Widgets.modifier(false); // « Modifier l'accueil » ouvert par le tutoriel
      if (!origine.ecrans.fluence && Fluence.actif) Fluence.basculer(); // fenêtre de fluence ouverte par le tutoriel
      if (!origine.ecrans.explorer && Applis.ouvert) Applis.fermer(); // Explorer ouvert par le tutoriel
      choisirOngletEleves(origine.eleves);
      Cantine.retablir({ onglet: origine.cantine });
      if ($("#p-tirage")) afficherOngletEleves();
      if ($("#p-cantine")) Cantine.rendre();
      if (origine.vue === "tab") Tableau.afficherDock(origine.dock);
      this.detaille = false;
      if (revenir && this.retour) this.retour();
      else if (revenir && origine.focus?.isConnected) origine.focus.focus({ preventScroll: true });
      return;
    }
    document.querySelectorAll(".panel[id]").forEach(panneau => {
      if (!this.panneaux0?.has(panneau.id) && panneau.id !== "p-visites") Panneaux.fermer(panneau.id.slice(2));
    });
    if (Tableau.dessin !== this.dessin0) {
      if ($("#tbDes")) $("#tbDes").click();
      else Tableau.retablir({ dessin: this.dessin0 });
    } // visite quittée en cours : le dessin revient comme avant
    if (this.typeTab) Tableau.regler(etat => (etat.type = this.typeTab));
    afficherVue("journee");
    if (revenir && this.retour) setTimeout(this.retour, 200);
  },
};
document.addEventListener(
  "keydown",
  evenement => {
    if (!Tour.actif) return;
    if (evenement.key === "Tab") {
      const boutons = [...document.querySelectorAll("#tourBulle button:not([disabled])")],
        i = boutons.indexOf(document.activeElement);
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      boutons[(i + (evenement.shiftKey ? -1 : 1) + boutons.length) % boutons.length]?.focus();
      return;
    }
    if (["ArrowRight", " ", "Enter", "PageDown"].includes(evenement.key)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.aller(1);
    } else if (["ArrowLeft", "PageUp"].includes(evenement.key)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.aller(-1);
    } else if (evenement.key === "Escape") {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      Tour.fin();
    } else {
      evenement.stopImmediatePropagation();
    }
  },
  true
);
window.addEventListener("resize", () => {
  if (Tour.actif) Tour.afficher();
});

/** La liste des visites guidées (Réglages › Visites guidées, mode remplaçant). */
function ouvrirVisites() {
  Panneaux.basculer("visites", { titre: "Visites guidées", icone: "etoile", largeur: 62, h: 34 }, corps =>
    menuVisites(corps, ouvrirVisites)
  );
}
/* liste des visites (onglet « Utiliser Glacis ») */
function menuVisites(conteneur, retour) {
  const nombreE = n => VISITES[n].etapes.filter(etape => Tour.montre(etape)).length,
    dispo = ORDRE_VISITE.filter(nomVisite => !VISITES[nomVisite].si || VISITES[nomVisite].si());
  conteneur.innerHTML = `<div class="tvTop"><button class="btn actionPrincipale tvAll" id="visiteCompleteBouton">${svg("lectureMedia")} Visite complète <span>${dispo.reduce((total, nomVisite) => total + nombreE(nomVisite), 0)} étapes · environ 4 min</span></button>
      <p class="small">Un pointeur animé montre chaque bouton sur le vrai écran, sans rien modifier. Avancez avec « Suivant » (ou la flèche →), quittez avec Échap.</p></div>
    <div class="visiteChoixGrille">${dispo.map(nomVisite => `<button class="visiteChoixCarte" data-v="${nomVisite}"><span class="dessinOutil">${svg(VISITES[nomVisite].icone)}</span><b>${esc(VISITES[nomVisite].titre)}</b><span class="small">${nombreE(nomVisite)} étape${nombreE(nomVisite) > 1 ? "s" : ""}</span></button>`).join("")}</div>`;
  $("#visiteCompleteBouton", conteneur).onclick = () => Tour.lancer(dispo, retour);
  conteneur
    .querySelectorAll("[data-v]")
    .forEach(bouton => (bouton.onclick = () => Tour.lancer(bouton.dataset.v, retour)));
}

/* ce que les autres modules peuvent demander au moteur des visites (coeur/visites.js) */
Visites.declarerMoteur({ enCours: () => Tour.actif, menu: (conteneur, retour) => menuVisites(conteneur, retour) });

export { Reperes, Tour, ouvrirVisites };

/* Tutoriels de l'assistant, catalogue : les tableaux, suite (lecture, géométrie, séances enregistrées…).
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel), tutoriels-accueil.js et les tableaux.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans sa partie, à la place que lui donne PARTIES_DU_CATALOGUE.
   Accroches : aucune.
   Pourquoi ainsi : suite du module voisin, à part pour garder chaque fichier sous les 400 lignes de code ; sa partie
   du catalogue suit celle du module d'origine dans la liste, sans dépendre de l'ordre de chargement. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { tutoTabDans } from "./tutoriels-tableaux.js";
import { Tour } from "./visites-guidees.js";
import { Fenetres } from "../coeur/fenetres.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { Lecture } from "../tableaux/lecture.js";
import { Manip } from "../tableaux/manipulation.js";
import { ReglagesNum } from "../tableaux/reglages-numeration.js";
import { COULEURS_TABLEAUX } from "../tableaux/tableaux-couleurs.js";
import { Tableau } from "../tableaux/tableaux.js";

const tutoTab = tutoTabDans(AjouterTutoriel.tableauxSuite);

tutoTab(
  "lignes-modele",
  "Préparer un modèle d’écriture",
  "Choisir une réglure, le niveau et un modèle lisible.",
  "lignes",
  [
    [
      "#tableauxReglure",
      "Choisir la réglure",
      "« Réglure » choisit le lignage : Seyès, lignes simples, petits carreaux ou uni. « Support » (« Cahier A5 », « Feuille A4 ») et « marge » rapprochent le tableau du cahier des élèves.",
    ],
    [
      "#tableauxNiveauEcriture",
      "Adapter l’écriture au niveau",
      "Le réglage de niveau adapte la cursive ; au CP, les majuscules restent en bâtons. Gardez une taille suffisante pour que les élèves voient les points de départ.",
    ],
    [
      "#surfaceDuTableau",
      "Écrire le modèle",
      "Un modèle d’exemple est écrit jusqu’à la fin du tutoriel. Cliquez sur une ligne pour y écrire en cursive. En" +
        " haut, « Lettres à repasser » met le modèle en gris et « Lettre par lettre »" +
        " le fait apparaître lettre après lettre.",
      null,
      () => {
        if (!Tableau.texteModele(Tableau.prefs().lignes.modele))
          Tableau.regModele(modele => {
            modele.lignes = { 0: "le chat dort" };
            modele.marge = {};
            modele.pas = null;
            modele.gris = false;
          });
      },
    ],
    [
      "#sauverLaPageDuTableau|#tbPgBarre",
      "Garder la séance",
      "L’icône d’enregistrement, en haut à droite, garde le modèle comme séance avant de réutiliser le tableau. La" +
        " corbeille rouge, à côté de ↶ et ↷, retire tout d’un coup (modèle, ajouts des outils," +
        " images), sans confirmation ; ↶ remet tout.",
    ],
  ]
);
tutoTab(
  "lignes-outils",
  "Surligner et colorier les interlignes",
  "Surligneur, règle, remplissage, gomme et annulation.",
  "lignes",
  [
    [
      "#lgSurl|#groupeOutilsDuDock",
      "Prendre le surligneur",
      "Un clic sur « Surligneur » le prend et ouvre sa palette de couleurs juste au-dessus ; un second clic le" +
        " repose. Une couleur légère garde l’écriture lisible : le surlignage sert de" +
        " repère, pas de nouvelle ligne de texte.",
    ],
    [
      "#lgRegle|#groupeOutilsDuDock",
      "Utiliser la règle",
      "« Règle » trace un trait droit et fin pour souligner ou barrer ; il se cale tout seul à l’horizontale ou à la verticale. Sa palette de couleurs s’ouvre au-dessus une fois l’outil pris.",
    ],
    [
      "#lgRemp|#groupeOutilsDuDock",
      "Remplir la bonne zone",
      "« Remplir » colore l’interligne cliqué ou tout son carreau : ce choix apparaît dans sa palette, une fois" +
        " l’outil pris. Dans la marge, seule la marge est colorée ; un second clic efface la couleur.",
    ],
    [
      "#dockDesOutils",
      "Corriger un ajout",
      "« Gomme » efface localement les surlignages, traits et remplissages sous la souris. En haut à droite, ↶ et ↷" +
        " annulent ou rétablissent le dernier geste (aussi Ctrl+Z et Ctrl+Y) ; la" +
        " corbeille rouge supprime tout, et ↶ remet tout.",
    ],
  ]
);
tutoTab(
  "numeration-manipuler",
  "Manipuler unités et dizaines",
  "Sélectionner, faire un paquet, casser, colorier et zoomer sur le matériel.",
  "maths",
  [
    [
      "#acPaquet",
      "Faire un paquet",
      "Exemple affiché jusqu’à la fin du tutoriel : une dizaine a été cassée en 10 unités. Avec « Faire un paquet »," +
        " entourez exactement 10 éléments identiques (forme libre, rectangle ou ovale, au choix dans la palette" +
        " au-dessus de l’outil pris) : ils redeviennent 1 élément du rang supérieur.",
      null,
      () => {
        if (!Tour.origine?.panneaux.has("panneau-numR")) Panneaux.fermer("numR");
        const zone = $("#surfaceDuTableau .tableauNumerationZone");
        if (!zone || Manip.etat().items.filter(i => i.rang === "u").length >= 10) return;
        let dizaine = Manip.etat()
          .items.filter(i => i.rang === "d")
          .at(-1);
        if (!dizaine) {
          Tableau.poserNombre(20);
          dizaine = Manip.etat()
            .items.filter(i => i.rang === "d")
            .at(-1);
        }
        if (dizaine) Manip.casser(dizaine, zone);
      },
    ],
    [
      "#acCasser",
      "Décomposer un paquet",
      "« Casser » fait l’échange inverse : avec l’outil, un clic sur une dizaine (ou une centaine) la change en 10" +
        " éléments du rang inférieur ; le double-clic le fait aussi. Utile pour une décomposition ou une soustraction.",
    ],
    [
      "#acColorier",
      "Colorier le matériel",
      "« Colorier » donne une couleur aux éléments : choisissez-la au-dessus de l’outil, puis cliquez sur les" +
        " éléments, glissez dessus ou tracez une zone autour. Un paquet garde ensuite les couleurs de ses éléments," +
        " dans l’ordre où ils étaient, et « Casser » les rend (réglage dans « Réglages »).",
    ],
    [
      "#surfaceDuTableau",
      "Sélectionner le matériel",
      "Sans outil : un clic sur un élément le sélectionne ; maintenir le clic dans un espace vide trace une zone qui" +
        " prend tout ce qu’elle entoure (rectangle, ovale ou forme libre, au choix dans « Réglages ») ; maintenir le" +
        " clic sur la sélection la déplace. Suppr la retire du tableau, ↶ la remet.",
      [100, 45],
    ],
    [
      "#mnpZv|#dockDesOutils",
      "Agrandir le matériel",
      "Les loupes − et + du dock rapetissent ou agrandissent le matériel, quel que soit le niveau (de 50 % à 300 %) ;" +
        " il se range alors à sa nouvelle taille. Un clic sur le pourcentage revient à 100 %.",
    ],
    [
      "@numeration.separer|#boutonAjouterNombre",
      "Poser plusieurs nombres",
      "Le bouton + Nombre de la barre d’options ajoute un deuxième, puis un troisième nombre, chacun à sa couleur." +
        " Une dizaine déposée sur la ligne d’un autre nombre, dans le tableau, en prend la couleur. « Additionner », dans" +
        " le dock, réunit deux nombres : on entoure leurs éléments, ils rejoignent ensemble le troisième nombre. Avec plus" +
        " de neuf unités, « Faire un paquet » finit l’addition. « Séparer » donne une bande à chaque nombre, pour les" +
        " comparer. Dans « Formes et couleurs », chaque nombre peut avoir son matériel.",
      null,
      () => {
        if (Tableau.plusieursNombres()) return;
        Tableau.poserNombre(47);
        Tableau.ajouterNombre(25);
      },
    ],
    [
      "@corps.numR",
      "Adapter le matériel",
      "« Réglages » ouvre cette fenêtre : « Niveau », « Bande numérique », « Représentation et couleurs », «" +
        " Sélection et outils du dock » et « Clavier ». Le tableau, la bande et le matériel" +
        " vont toujours ensemble : ce qu’on change dans l’un change dans les autres.",
      null,
      () => {
        const panneau = $("#panneau-numR");
        if (panneau) {
          if (panneau.classList.contains("reduit")) Fenetres.restaurer("numR");
          else Panneaux.devant(panneau);
        } else ReglagesNum.ouvrir();
      },
    ],
  ]
);
tutoTab(
  "operations",
  "Expliquer une opération posée",
  "Régler les colonnes, saisir les nombres et révéler les étapes.",
  "ops",
  [
    [
      "#operationPoseeType",
      "Choisir l’opération",
      "Le menu choisit addition, les méthodes de soustraction, multiplication ou division. Choisissez d’abord la procédure que vous souhaitez faire expliquer.",
    ],
    [
      "#operationPoseePremier",
      "Saisir les nombres",
      "Écrivez les deux nombres puis utilisez Poser. Au hasard peut générer un exemple selon le nombre de chiffres choisi. Le tutoriel ne pose ni ne remplace votre opération.",
    ],
    [
      "#acPoS|#groupeOutilsDuDock",
      "Avancer par étapes",
      "Étape suivante, espace ou flèche droite révèle la suite du calcul. La flèche gauche revient en arrière. Les" +
        " explications et l’illustration peuvent accompagner la procédure ; laissez la classe justifier chaque étape.",
    ],
    [
      "#acPoV|#groupeOutilsDuDock",
      "Vérifier puis réutiliser",
      "Vérifier contrôle les cases remplies. Effacer revient à l’opération posée et ses cases vides ; Tout montre toutes les étapes. Enregistrez une séance pour garder l’exemple.",
    ],
  ]
);
tutoTab(
  "lecture",
  "Afficher un texte et ses aides de lecture",
  "Choisir un support, régler les couleurs et la lisibilité.",
  "lecture",
  [
    [
      "#lectureOuvrir|#acLOuv",
      "Choisir le support",
      "« Choisir un document » ouvre un Word, PDF ou texte du dossier de la classe ou de l’ordinateur ; « Taper ou" +
        " coller un texte » convient à une courte lecture. Ensuite, « Document… » et «" +
        " Texte… », en haut, changent de support.",
      null,
      () => {
        const reglagesLecture = Lecture.reglages();
        if (
          reglagesLecture.source?.type === "texte" &&
          reglagesLecture.texte === "Léo a vu la lune.\nElle brille dans le ciel."
        ) {
          Tableau.regler(etat => {
            etat.lecture.source = null;
          });
          Tableau.rendre();
        }
      },
    ],
    [
      "#surfaceDuTableau",
      "Colorer les syllabes",
      "Si aucun support n’était ouvert, un court texte d’exemple est affiché jusqu’à la fin du tutoriel. En haut, «" +
        " Couleurs » alterne deux ou trois couleurs de syllabes ; « sans couleur » revient à une lecture ordinaire.",
      null,
      () => {
        if (!Lecture.reglages().source) {
          Tableau.regler(etat => {
            etat.lecture.source = { type: "texte" };
            etat.lecture.texte = "Léo a vu la lune.\nElle brille dans le ciel.";
          });
          Tableau.rendre();
        }
      },
    ],
    [
      "#lecturePonts|#zoneOptionsDuTableau",
      "Ponts et lettres muettes",
      "Les ponts montrent les syllabes. Les lettres muettes et le e final peuvent être grisés. Ces aides se règlent séparément pour rester lisibles.",
    ],
    [
      '#zoneOptionsDuTableau [data-lecture-affichage="document"]|#zoneOptionsDuTableau',
      "Colorer le document lui-même",
      "« Document » garde la mise en page et les images d’un PDF, d’un Word ou d’un LibreOffice. Vous coloriez toute" +
        " la fiche ou seulement le texte choisi, puis vous enregistrez une copie ; l’original ne change pas.",
    ],
    [
      "#lectureTaille|#zoneOptionsDuTableau",
      "Adapter la projection",
      "« Taille », « Police » et « Interligne » changent la présentation, pas le document d’origine ; vérifiez depuis" +
        " le fond de la salle. En bas, « Sommaire » liste les titres ; pour un document de plusieurs" +
        " pages, les flèches de pages s’y ajoutent.",
    ],
  ]
);
tutoTab(
  "geometrie-instruments",
  "Placer la règle, l’équerre et le compas",
  "Choisir une longueur ou un écartement, déplacer et orienter un instrument, même crayon en main.",
  "geometrie",
  [
    [
      "@geo.instrument",
      "Choisir la longueur",
      "« Règle » et « Équerre » ouvrent cette palette au-dessus du dock : « 10 cm », « 15 cm » ou « 20 cm » pose" +
        " l’instrument au milieu du tableau. Graduations de 0,5 en 0,5 cm, entiers écrits, à l’échelle du tableau" +
        " et non de l’écran. Ici, rien n’est posé.",
      null,
      () => {
        if (Geometrie.menu !== "regle") Geometrie.ouvrirMenu("regle");
      },
    ],
    [
      '#surfaceDuTableau [data-figure="tuto-regle"]',
      "Déplacer, même crayon en main",
      "Une règle d’exemple est posée jusqu’à la fin du tutoriel. Prenez-la n’importe où sur son dessin pour la" +
        " déplacer, quel que soit l’outil pris : le crayon peut rester en main. Un trait commencé à" +
        " côté longe son bord sans jamais l’emporter.",
      [95, 15],
      () => {
        if (!Geometrie.reglages().figures.some(figure => figure.id === "tuto-regle"))
          Tableau.regler(etat =>
            etat.geometrie.figures.push({
              id: "tuto-regle",
              type: "regle",
              x: 300,
              y: 260,
              w: 0,
              h: 0,
              longueur: 400,
              rayon: 400,
              angle: -8,
              couleur: COULEURS_TABLEAUX.figure,
            })
          );
        Geometrie.retablir({ menu: null });
        Tableau.outils();
        Geometrie.dessiner();
      },
    ],
    [
      '#surfaceDuTableau [data-figure="tuto-regle"]',
      "Tourner par un rond de côté",
      "Les ronds des deux bouts font tourner l’instrument autour de son centre, eux aussi avec n’importe quel outil." +
        " Alignez d’abord le bord utile sur le repère de construction. La croix rouge retire" +
        " l’instrument ; Annuler, en haut, le fait revenir.",
      null,
      () => {
        if (!Geometrie.reglages().figures.some(figure => figure.id === "tuto-regle"))
          Tableau.regler(etat =>
            etat.geometrie.figures.push({
              id: "tuto-regle",
              type: "regle",
              x: 300,
              y: 260,
              w: 0,
              h: 0,
              longueur: 400,
              rayon: 400,
              angle: -8,
              couleur: COULEURS_TABLEAUX.figure,
            })
          );
        Geometrie.retablir({ menu: null });
        Tableau.outils();
        Geometrie.dessiner();
      },
    ],
    [
      "@geo.instrument",
      "Régler l’écartement du compas",
      "« Compas » ouvre cette palette : l’écartement va de 1 à 10 cm, par demi-centimètre (− et +, ou une valeur" +
        " tapée). « Poser un compas » le place ; si un compas est sélectionné, la valeur change" +
        " aussi son écartement. Ici, rien n’est posé.",
      null,
      () => {
        if (Geometrie.menu !== "compas") Geometrie.ouvrirMenu("compas");
      },
    ],
    [
      "#tbAnnuler",
      "Reprendre une construction",
      "↶ et ↷, en haut à droite, retrouvent les étapes (aussi Ctrl+Z et Ctrl+Y). La corbeille rouge efface toutes les" +
        " figures et tous les traits sans confirmation ; ↶ les remet. Enregistrer une séance" +
        " conserve les instruments et les figures.",
    ],
  ]
);

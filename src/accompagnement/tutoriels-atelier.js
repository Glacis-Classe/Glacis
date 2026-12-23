/* Tutoriels de l'assistant, catalogue : l'Atelier (insérer des éléments, les mettre en forme, repartir d'une fiche,
   imprimer ou faire un PDF).
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel) et les vues.
   Données : aucune lue au chargement : le tutoriel est une liste d'étapes (repère, titre, texte, geste), ajoutée au
     catalogue dans sa partie « atelier », juste après ceux des tableaux (AjouterTutoriel.atelier).
   Accroches : aucune.
   Pourquoi ainsi : à part, il garde tutoriels-tableaux.js sous les 1 000 lignes de code. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { afficherVue, vue } from "../coeur/vues.js";

/* le tutoriel de l'Atelier */
AjouterTutoriel.atelier(
  "atelier",
  "Composer une fiche dans l’Atelier",
  "Insérer des éléments, les mettre en forme, repartir d’une fiche de la banque, imprimer ou faire un PDF.",
  "preparer",
  "fichePrep",
  ["atelier"],
  () => vue !== "atelier" && afficherVue("atelier"),
  [
    [
      "#atelierBoiteZone",
      "Insérer un élément",
      "Un clic sur un élément (texte, consigne, lignes Seyès, droite graduée, tableau…) le pose sur la feuille ; on" +
        " peut aussi le glisser à l’endroit voulu. Les petites icônes, en dessous, se calent à côté d’une consigne.",
      [50, 30],
    ],
    [
      "#atelierPageEnCours",
      "Composer sur la feuille",
      "La feuille est à taille réelle. Un clic choisit un élément : on le glisse pour le déplacer, ses poignées" +
        " l’agrandissent. Un second clic sur un texte permet de l’écrire. La grille cale tout sur" +
        " des carreaux de 8 mm et ne s’imprime pas.",
    ],
    [
      "#atelierRubanZone",
      "Mettre en forme",
      "La police (script, cursive, capitales), la taille, le gras, l’italique, le souligné et la couleur s’appliquent" +
        " au mot ou à la sélection d’un texte, et à tous les mots d’un tableau, d’étiquettes, d’un exercice Relier ou" +
        " d’une frise. Paragraphe et Objet règlent l’alignement, l’interligne, la copie ou la suppression.",
    ],
    [
      "#atelierProprietes",
      "Régler l’élément choisi",
      "À droite, les réglages propres à l’élément choisi : les nombres d’une droite graduée, les mots des étiquettes, les cases d’un tableau, et sa place et sa taille en millimètres.",
    ],
    [
      "#atelierFiches",
      "Repartir d’une fiche",
      "« Fiches » ouvre vos fiches enregistrées et la banque de fiches, de la GS au CM2, à modifier librement. «" +
        " Enregistrer » garde la fiche dans Mes fiches ; « Annuler » et « Rétablir » défont et" +
        " refont chaque changement (Ctrl+Z, Ctrl+Y).",
    ],
    [
      "#atelierImprimer",
      "Imprimer ou faire un PDF",
      "« Imprimer · PDF » propose la mise en feuille (une fiche A5 seule ou deux par feuille A4). Dans la fenêtre" +
        " d’impression, gardez l’échelle à 100 % et aucune marge ; pour un PDF, choisissez comme" +
        " imprimante l’enregistrement au format PDF.",
    ],
  ]
);

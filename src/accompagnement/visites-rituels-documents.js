/* Visites guidées des rituels, des documents, des rappels et du message pour l'enseignant :
   leurs étapes (repère, titre, texte, préparation), déclarées au registre des visites.
   Couche : haut (accompagnement/). Emploie le registre (coeur/visites.js : declarerVisite) et les écrans que montrent
     les étapes ; le moteur qui les joue est dans visites-guidees.js (Tour).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : les visites de l'accueil, de l'appel, des élèves, du tableau et de la boîte à outils (qui note un
     état du moteur) restent avec le moteur dans visites-guidees.js, qui garde ainsi moins de 1 000 lignes de code ;
     l'ordre du menu y est fixé (ordonnerVisites). */

import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerVisite } from "../coeur/visites.js";
import { afficherVue } from "../coeur/vues.js";
import { Docs } from "../documents/documents.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Rituels } from "../rituels/onglet-rituels.js";

/* les quatre visites, déclarées au registre */
Object.entries({
  rituels: {
    titre: "Les rituels",
    icone: "rituel",
    etapes: [
      {
        avant: () => Rituels.ouvrir("calcul"),
        cible: "@rituels.onglets",
        titre: "Les rituels, du GS au CM2",
        texte:
          "Six onglets : « Calcul mental » (calcul réfléchi et fluence), « Explorer un nombre » (cartes ou fleur), «" +
          " Lecture flash », « Mot et phrase du jour », « Problèmes » et, en GS-CP, Flash Maths. Réglez dessous le niveau" +
          " et l’aide ; la période suit le calendrier.",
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
          if (!$("#panneau-documents")) Docs.ouvrirPanneau();
        },
        cible: "@corps.documents",
        clic: true,
        titre: "Ouvrir un document",
        texte:
          "Cliquez sur un document de la liste : il s'ouvre dans sa propre fenêtre, où Page suivante et Page précédente" +
          " (ou la télécommande) tournent les pages. Sans dossier relié, la liste est vide ; « Ouvrir un fichier sans" +
          " l'importer » ouvre un fichier de l'ordinateur.",
      },
      {
        avant: () => Panneaux.fermer("documents"),
        cible: '#side [data-act="applis"]',
        titre: "Le calendrier",
        texte:
          "Le calendrier de l'année s'ouvre depuis « Explorer », onglet Outils (ou la touche C) ; il n'est pas ouvert" +
          " pendant cette visite. Un clic sur un jour le barre, pour le rituel de la" +
          " date ; les flèches ← → changent de mois.",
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
          "La cloche ouvre les rappels : alarmes et, pour l'enseignant, notes. Elle est sans couleur quand il n'y a rien," +
          " jaune pour une note du jour, rouge clignotante (avec un son) quand une alarme sonne ; le" +
          " bouton C'est noté de son bandeau l'arrête.",
      },
      {
        cible: "#top",
        clic: true,
        titre: "La barre de menus",
        texte:
          "Toujours en haut de l'écran. À droite : les rappels, les documents, les sites et, dans la classe, les présents" +
          " et la cantine, puis la date et l'heure. À gauche : le nom de l'écran, ou ses onglets pendant les tableaux et" +
          " les rituels. La barre de droite se range alors : sa languette Menu, au bord droit, la fait revenir.",
      },
      {
        cible: "#side",
        si: () => !Remplacant.restreint(),
        titre: "Le dock",
        texte:
          "À droite, après « Explorer », le dock montre les deux derniers outils ou fonctions ouverts, puis ce que vous y" +
          " gardez. Un clic droit sur une tuile, ici ou dans Explorer, propose de la garder dans le dock :" +
          " outils, applis, sites et documents compris.",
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
          "À tout moment, et surtout en fin de journée, cliquez sur ce bouton en haut de l'écran : son menu propose d'écrire un message à l'enseignant. Merci !",
      },
    ],
  },
}).forEach(([id, visite]) => declarerVisite(id, visite));

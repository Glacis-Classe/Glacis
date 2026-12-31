/* Tutoriels de l'assistant, catalogue : les Réglages, suite (rapports, cantine, dock, sites, assistant) et gestes à essayer en démonstration.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel), tutoriels-reglages.js et les écrans concernés.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans sa partie, à la place que lui donne PARTIES_DU_CATALOGUE.
   Accroches : aucune.
   Pourquoi ainsi : suite du module voisin, à part pour garder chaque fichier sous les 400 lignes de code ; sa partie
   du catalogue suit celle du module d'origine dans la liste, sans dépendre de l'ordre de chargement. */

import { AjouterTutoriel, essaiTutoriel } from "./assistant-tutoriels.js";
import { Assistant } from "./assistant.js";
import { tutoJournee, tutoPanneau } from "./tutoriels-accueil.js";
import { Applis } from "../applis/applis.js";
import { Actions } from "../coeur/actions.js";
import { creerSite } from "../coeur/liens-barre.js";
import { $, elementExige } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { Appel, appelDe } from "../eleves/appel.js";
import { Cantine } from "../eleves/cantine.js";
import { demiCourante, jour } from "../eleves/eleves-et-appel.js";
import { Minuteur } from "../outils/minuteur.js";

AjouterTutoriel.reglagesSuite(
  "cantine-avance",
  "Inscrire à l’avance et relire le mois",
  "Listes d’un jour à venir, listes habituelles, historique.",
  "classe",
  "repas",
  ["panneau:cantine", "classe", "classe-privee"],
  () => {
    if (!$("#panneau-cantine") || Cantine.onglet === "appel") Cantine.ouvrir("inscrire");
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
AjouterTutoriel.reglagesSuite(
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
      "#explorerContenu",
      "Ouvrir ou garder dans le dock",
      "Un clic sur une tuile ouvre l’outil, le site ou le document, et referme Explorer. Un clic droit propose de la" +
        " garder dans le dock (outils, applis, fonctions, sites et documents ; une petite épingle marque ce qui y est" +
        " gardé) ou de la masquer. Dans les onglets Applis et Outils, le rouage, sous la grille, montre tout : décochez ce que vous" +
        " ne voulez pas voir, recochez-le pour le retrouver. Dans l’onglet des sites web, la tuile Nouveau site en" +
        " enregistre un ; les documents viennent du dossier de la classe. Le tutoriel n’ouvre rien.",
    ],
  ]
);
/* le dock et les sites (14 novembre 2026) : sites et documents gardés dans le dock, « Nouveau site », ouverture dans le navigateur */
AjouterTutoriel.reglagesSuite(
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
AjouterTutoriel.reglagesSuite(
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
  if (!$("#panneau-assistant")) Assistant.ouvrir();
  else if (elementExige("#assistantSuivi").hidden) Assistant.choisirOnglet("conseils");
};
AjouterTutoriel.reglagesSuite(
  "assistant-actions",
  "Laisser l’assistant agir",
  "La pastille, le point du jour, les cartes qui font et le journal.",
  "assistant",
  "assistant",
  ["journee", "classe-privee"],
  () => {},
  [
    [
      "#assistantPoignee",
      "L’ampoule et sa pastille",
      "La languette à l’ampoule dépasse à peine du bord gauche, sur tous les écrans ; survolée, elle ouvre" +
        " l’assistant, cliquée, elle le garde ouvert. Une pastille y compte ce qui attend : appel ou cantine à valider," +
        " rappels, documents introuvables, bilan à faire. Elle se met à jour seule, sans son et sans rien ouvrir.",
    ],
    [
      "#assistantSuivi",
      "Le point du jour et les conseils",
      "L’assistant est ouvert pour l’exemple sur « Conseils ». Avec le dossier de la classe relié, le point du jour" +
        " résume d’abord la situation (activité en cours, appel, cantine, documents) et propose les gestes de" +
        " l’activité : minuteur jusqu’à sa fin, pièces jointes. Viennent ensuite les conseils, du plus urgent au" +
        " moins urgent ; « Actualiser » les recalcule.",
      null,
      tutoAssistantOuvert,
    ],
    [
      "#assistantConseils",
      "Un bouton qui fait, un bouton qui ouvre",
      "Sur une carte, le bouton plein agit d’un clic : noter faites les activités sans bilan, valider la cantine," +
        " attribuer les métiers, écrire le rapport, reporter une reprise après un aperçu. Le bouton clair ouvre l’écran" +
        " pour vérifier. « Pourquoi ce conseil ? » dit d’où il vient. Chaque action est notée sous les conseils, avec" +
        " de quoi l’annuler. Le tutoriel ne clique rien.",
      null,
      tutoAssistantOuvert,
    ],
    [
      "#assistantPiedZone",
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
const tutoClic = (/** @type {string} */ selection) => () => document.querySelector(selection)?.click();
essaiTutoriel("appel", "Indiquer une absence", {
  consigne: "cliquez sur un prénom pour le marquer absent.",
  zone: "#appelNoms",
  debut: () => JSON.stringify(appelDe(jour())),
  fait: avant => JSON.stringify(appelDe(jour())) !== avant,
  faire: tutoClic("#appelNoms .tag:not(.absent)"),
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
  zone: '#assistantConseils [data-regle-conseil^="metiers"]',
  debut: () => Actions.prefs().journal.length,
  fait: avant => Actions.prefs().journal.length > avant,
  faire: tutoClic('#assistantConseils [data-regle-conseil^="metiers"] [data-as-action]'),
});
essaiTutoriel("assistant-actions", "Garder la main", {
  consigne: "dans « Ce que j’ai fait aujourd’hui », cliquez sur « Annuler ».",
  zone: "#assistantJournalSection",
  debut: () => Actions.prefs().journal.filter(action => action.annule).length,
  fait: avant => Actions.prefs().journal.filter(action => action.annule).length > avant,
  faire: tutoClic("#assistantJournalSection [data-as-annuler]"),
});

// couvre: journee/documents-cites.js
/* Relier un document du dossier à une séance d'après son nom : un nom de plusieurs mots, ou de la sorte « S12 », se retrouve
   n'importe où dans le texte ; un nom d'un seul mot courant (« Problèmes ») doit être cité comme un document. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { nomDeDocumentCite, seRelieALaSeance } from "../../src/journee/documents-cites.js";

const PROBLEMES = { base: "problemes" };
/** Les textes de cette liste où « Problèmes » se relie, pour un champ de la séance. */
const relies = (champ, textes) => textes.filter(texte => seRelieALaSeance(PROBLEMES, { [champ]: texte }));

bloc("un mot courant dans une phrase ne relie aucun document", () => {
  const phrases = [
    "Objectif : résoudre des problèmes.\n1. Recherche (10 min)",
    "Problèmes : lire, dessiner, calculer",
    "Je dis « résoudre des problèmes » à voix haute",
    "sous-problèmes.pdf",
  ];
  egal(relies("contenu", phrases), []);
  egal(
    relies("materiel", [
      "Cahier de problèmes, ardoises",
      "Problèmes du fichier, page 24",
      "Fiche de problèmes",
      "Fiche problèmes du jour",
    ]),
    []
  );
  egal(seRelieALaSeance(PROBLEMES, {}), false);
});

bloc("le même mot, cité comme un document, se relie", () => {
  const citations = [
    "Distribuer « Problèmes ».",
    'La fiche "Problèmes"',
    "Ouvrir “Problèmes”",
    "voir problèmes.PDF, puis lire",
  ];
  egal(relies("contenu", citations), citations);
  const annonces = [
    "Fiche Problèmes",
    "Ardoises, feuilles problèmes",
    "Affiche Problèmes.pdf · colle",
    "Photos Problèmes",
  ];
  egal(relies("materiel", annonces), annonces, "annoncé par « fiche », « feuille »… dans le matériel");
  egal(relies("contenu", ["Distribuer la fiche problèmes"]), [], "dans une phrase du déroulement, non");
  const materiels = [
    "Problèmes",
    "Ardoises, problèmes, colle",
    "Ardoises · Problèmes (CM1, CM2)",
    "Ardoises\nProblèmes.docx",
  ];
  egal(relies("materiel", materiels), materiels);
});

bloc("plusieurs mots, ou un nom avec un chiffre : retrouvés dans le texte, comme avant", () => {
  const seance = { materiel: "Fichier p. 50", contenu: "S12 : comparer, puis Lire v avec la classe" };
  egal(
    ["s12", "lire v", "s12 bis", "50", "v"].map(base => seRelieALaSeance({ base }, seance)),
    [true, true, false, false, false]
  );
});

bloc("le nom cité perd sa parenthèse et son extension", () => {
  egal(["S12.pdf", "Guide QLM (capture à ajouter)", "Lect - Rév.docx"].map(nomDeDocumentCite), [
    "s12",
    "guide qlm",
    "lect rev",
  ]);
});

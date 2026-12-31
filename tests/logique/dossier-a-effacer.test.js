// couvre: demarrage/dossier-a-effacer.js
/* Réinitialiser le dossier de la classe : tout ce que Glacis a rangé s'efface, après une sauvegarde qui le contient ; les
   documents, les thèmes, les applis et les sauvegardes restent. Classe fictive. */
import { fichiersDuDossier, lireFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { effacerLeDossier, sauvegarderAvantDEffacer } from "../../src/demarrage/dossier-a-effacer.js";
// chaque module déclare le fichier qu'il range : la liste des dossiers vient de là
import "../../src/atelier/atelier-fiches.js";
import "../../src/calendrier/calendrier.js";
import "../../src/journee/edt-modele.js";
import "../../src/preparer/fiches-preparation.js";
import "../../src/resultats/resultats.js";

const DONNEES = {
  "reglages/eleves.json": { liste: ["Alice"] },
  "reglages/emploi-du-temps.xlsx": "classeur",
  "calendrier/calendrier-2026.json": { jours: {} },
  "cahier-journal/journees.json": { jours: {} },
  "cahier-journal/semaine.docx": "cahier Word",
  "suivi/2026-11-05.json": { absents: [] },
  "rapports/2026-11-05.md": "# Rapport",
  "resultats/resultats.json": { evals: {} },
  "resultats/resultats.xlsx": "classeur",
  "preparer/fiches-de-preparation.json": { fiches: [] },
  "atelier/fiches.json": { fiches: [] },
  "Applis/jeu/donnees/scores.json": { Alice: 3 },
};
const GARDES = {
  "Applis/jeu/index.html": "<p>Le jeu</p>",
  "documents/fiche.pdf": "document",
  "sauvegardes/2026-11-04_10-00-00-000_aaaaa/reglages/eleves.json": { liste: [] },
  "themes/mer.json": { nom: "La mer" },
};
const horsDesSauvegardesNeuves = chemins => chemins.filter(chemin => !chemin.includes("avant-reinitialisation_"));

bloc("tout ce que Glacis a rangé s'efface, et se retrouve dans la sauvegarde", async () => {
  relierUnDossier({ ...DONNEES, ...GARDES, "resultats/~$resultats.xlsx": "Excel est ouvert" });
  egal(await sauvegarderAvantDEffacer(), []);
  const [sauvegarde] = (await fichiersDuDossier()).filter(chemin => chemin.includes("avant-reinitialisation_")),
    copie = sauvegarde.split("/").slice(0, 2).join("/");
  for (const [chemin, contenu] of Object.entries(DONNEES).filter(([nom]) => nom.endsWith(".json")))
    egal(await lireFichier(`${copie}/${chemin}`), contenu, chemin);
  egal(await effacerLeDossier(), []);
  egal(horsDesSauvegardesNeuves(await fichiersDuDossier()), Object.keys(GARDES).sort());
  egal(await effacerLeDossier(), [], "un dossier qui n'existe plus n'est pas une panne");
});
bloc("un fichier que la sauvegarde ne sait pas garder est nommé", async () => {
  const refuses = {
    "cahier-journal/plan.pages": "autre logiciel",
    "Applis/jeu/donnees/a:b.json": "nom refusé par Windows",
    "Applis/Calcul : doubles/donnees/scores.json": { Alice: 2 },
  };
  const sansValeur = {
    "suivi/vide.txt": "",
    "suivi/.x.json.crswap": "écriture coupée",
    "Applis/jeu/donnees/.DS_Store": "Mac",
  };
  relierUnDossier({ ...DONNEES, ...refuses, ...sansValeur });
  egal((await sauvegarderAvantDEffacer()).sort(), Object.keys(refuses).sort());
});
bloc("le dossier des applis, qu'on n'a pas pu lire pendant la sauvegarde, n'est pas cru vide", async () => {
  const dossier = relierUnDossier(DONNEES),
    ouvrir = dossier.getDirectoryHandle.bind(dossier);
  let refus = 1;
  dossier.getDirectoryHandle = async (nom, options) => {
    if (nom === "Applis" && refus-- > 0) throw new DOMException("synchronisation en cours", "NotReadableError");
    return ouvrir(nom, options);
  };
  egal(await sauvegarderAvantDEffacer(), ["Applis/jeu/donnees/scores.json"]);
  refus = 1;
  egal(await effacerLeDossier(), ["Applis"], "resté, et c'est dit");
});
bloc(
  "ce qu'une appli a gardé, copié mais pas inscrit dans la sauvegarde, ne pourrait pas être restauré : il est nommé",
  async () => {
    relierUnDossier(DONNEES);
    const ecrire = Store.ecrireSur;
    Store.ecrireSur = async function (chemin, contenu) {
      if (chemin.endsWith("_sauvegarde.json")) throw new DOMException("tenu", "NoModificationAllowedError");
      return ecrire.call(this, chemin, contenu);
    };
    egal(await sauvegarderAvantDEffacer(), ["Applis/jeu/donnees/scores.json"]);
    Store.ecrireSur = ecrire;
  }
);
bloc("un dossier tenu par un autre logiciel est nommé, les autres s'effacent", async () => {
  const dossier = relierUnDossier(DONNEES),
    enlever = dossier.removeEntry.bind(dossier);
  dossier.removeEntry = async nom => {
    if (nom === "resultats") throw new DOMException("ouvert dans Excel", "NoModificationAllowedError");
    return enlever(nom);
  };
  egal(await effacerLeDossier(), ["resultats"]);
  egal(await fichiersDuDossier(), ["resultats/resultats.json", "resultats/resultats.xlsx"]);
  vrai(Store.dir === dossier);
});

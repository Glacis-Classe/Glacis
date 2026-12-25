// couvre: rituels/seances.js rituels/seances-reprise.js rituels/profils-niveaux.js rituels/rituels.js rituels/progression.js
/* Séances des rituels (rituels/seances.js) enregistrées, rouvertes et retrouvées dans un dossier de classe en mémoire,
   et profils du cours double (rituels/profils-niveaux.js) : chaque niveau garde ses réglages.
   Le contrôle du contenu d'une séance reçue est dans rituels.test.js. */
import {
  Store,
  fichiersDuDossier,
  lireFichier,
  messages,
  poserFichier,
  relierUnDossier,
} from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Profils } from "../../src/rituels/profils-niveaux.js";
import { ritPrefs, ritRegler } from "../../src/rituels/rituels.js";
import { Rituels } from "../../src/rituels/onglet-rituels.js";
import "../../src/rituels/rituel-flash.js";
import "../../src/rituels/rituel-mot.js";
import { RitSeances } from "../../src/rituels/seances.js";
import "../../src/rituels/seances-reprise.js";
import "../../src/tableaux/nombres-concurrents.js";
import "../../src/tableaux/tableau-numeration.js";
import { reglagesNumeration, Tableau } from "../../src/tableaux/tableaux.js";

/* rien n'est affiché : les écrans que ces fonctions redessinent sont muets */
Rituels.rendre = RitSeances.rendre = RitSeances.fermerMenu = RitSeances.reprendreUi = () => {};
Tableau.bandeNiveau = Tableau.poserNombre = Tableau.rendre = () => {};

/** Une classe et ses préférences, reliées à un dossier neuf. */
const classe = async (niveaux = ["CP"], fichiers = {}) => {
  await relierUnDossier(fichiers);
  Store.memoire.eleves = { liste: ["Alice", "Bruno"], niveaux, niveau: { Bruno: niveaux.at(-1) } };
  Store.memoire.prefs = {};
  RitSeances.scan = null;
};
const SEANCES = "documents/rituels/";
/** Enregistre les rituels en cours sous ce nom et rend la ligne ajoutée à la liste. */
const enregistrer = async nom => {
  RitSeances.fenetre = async propose => ({ ...propose, nom, action: "ok" });
  await RitSeances.enregistrer();
  return RitSeances.liste().at(-1);
};

bloc("séance enregistrée puis rouverte : les réglages et les tirages reviennent, le reste ne bouge pas", async () => {
  await classe();
  ritRegler(prefs => (prefs.flash = { ...prefs.flash, min: 2, max: 7 }));
  const ligne = await enregistrer("Lundi");
  egal(
    (await fichiersDuDossier()).filter(chemin => chemin.startsWith(SEANCES)),
    [SEANCES + ligne.fichier]
  );
  const gardee = await lireFichier(SEANCES + ligne.fichier);
  egal([gardee.nom, gardee.niveau, ligne.nom, ligne.niveau], ["Lundi", "CP", "Lundi", "CP"]);
  egal(
    ["bilans" in gardee.configuration, "enseignes" in gardee.configuration],
    [false, false],
    "rien du suivi de la classe"
  );
  ritRegler(prefs => (prefs.flash = { ...prefs.flash, min: 0, max: 20 }));
  await RitSeances.ouvrir(ligne.id);
  egal([ritPrefs().flash.min, ritPrefs().flash.max], [2, 7], messages.at(-1));
  const { series } = RitSeances.donnees();
  egal(series.calcul, gardee.series.calcul, "les mêmes calculs, pas un nouveau tirage");
});

bloc("séance abîmée ou absente : un message, et les réglages en cours restent", async () => {
  await classe();
  const ligne = await enregistrer("Mardi");
  ritRegler(prefs => (prefs.flash = { ...prefs.flash, max: 15 }));
  const avant = JSON.stringify(Store.get("prefs"));
  for (const abime of ["", "{", '{"format":"autre"}', '{"__proto__":{"x":1}}']) {
    poserFichier(SEANCES + ligne.fichier, abime);
    await RitSeances.ouvrir(ligne.id);
    vrai(String(messages.at(-1)).includes("Ouverture impossible"), `${abime} : ${messages.at(-1)}`);
    egal(JSON.stringify(Store.get("prefs")), avant, abime);
  }
});

bloc("séances posées dans le dossier : retrouvées une fois, un fichier illisible est passé", async () => {
  await classe();
  const ligne = await enregistrer("Jeudi");
  poserFichier(SEANCES + "copie.rituels.json", await lireFichier(SEANCES + ligne.fichier));
  poserFichier(SEANCES + "abime.rituels.json", "{");
  poserFichier(SEANCES + "autre.json", "{}");
  await RitSeances.retrouver();
  RitSeances.scan = null;
  await RitSeances.retrouver();
  egal(
    RitSeances.liste().map(seance => [seance.fichier, seance.nom]),
    [
      [ligne.fichier, "Jeudi"],
      ["copie.rituels.json", "Jeudi"],
    ]
  );
});

bloc("séance supprimée : seulement après confirmation, et elle seule", async () => {
  await classe();
  const premiere = await enregistrer("Un"),
    seconde = await enregistrer("Deux");
  Dialogue.confirmer = async () => false;
  egal([await RitSeances.supprimer(premiere.id), RitSeances.liste().length], [false, 2]);
  Dialogue.confirmer = async () => true;
  egal(await RitSeances.supprimer(premiere.id), true);
  egal(
    RitSeances.liste().map(seance => seance.id),
    [seconde.id]
  );
  egal(
    (await fichiersDuDossier()).filter(chemin => chemin.startsWith(SEANCES)),
    [SEANCES + seconde.fichier]
  );
});

bloc("séance d'un niveau absent de la classe : refusée, rien ne change", async () => {
  await classe(["CE1", "CE2"]);
  const ligne = await enregistrer("CE1");
  Store.memoire.eleves.niveaux = ["CP", "CE2"];
  const avant = JSON.stringify(Store.get("prefs"));
  await RitSeances.ouvrir(ligne.id);
  vrai(String(messages.at(-1)).includes("absent des niveaux de la classe"), messages.at(-1));
  egal(JSON.stringify(Store.get("prefs")), avant);
});

bloc("cours double : chaque niveau garde ses réglages d'une bascule à l'autre", async () => {
  await classe(["CP", "CE1"]);
  egal(Profils.actif(), "CP", "le premier niveau de la classe");
  Profils.appliquer({ ...Profils.capturer(), flash: { min: 1, max: 8 }, verifier: true });
  const reglagesDuCP = Profils.capturer();
  Profils.basculer("CE1");
  egal([Profils.actif(), ritPrefs().flash.max, ritPrefs().verifier], ["CE1", 100, false], "réglages de départ du CE1");
  egal(reglagesNumeration().rang, "c");
  ritRegler(prefs => (prefs.flash = { ...prefs.flash, max: 60 }));
  Profils.basculer("CP");
  egal(Profils.capturer(), reglagesDuCP);
  Profils.basculer("CP");
  Profils.basculer("CE1");
  egal(ritPrefs().flash.max, 60, "le CE1 a gardé le sien");
  Store.memoire.eleves.niveaux = ["CP"];
  egal(Profils.actif(), "CP", "un niveau retiré de la classe n'est plus actif");
});

// couvre: coeur/droits-acces.js coeur/dossier-filtre.js coeur/passage-remplacant.js coeur/stockage.js
/* Mode remplaçant : la table des droits (toute donnée déclarée y est rangée), ce que Store lit et enregistre selon le droit,
   le dossier vu par les modules, l'entrée dans le mode et la sortie. Le dossier est en mémoire, les élèves sont fictifs. */
import fs from "node:fs";
import path from "node:path";
import { fichiersDuDossier, lireFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { DroitsAcces } from "../../src/coeur/droits-acces.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { engagerLeMode, quitterLeMode } from "../../src/coeur/passage-remplacant.js";
import { DEFAUTS, Dossier } from "../../src/coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../../src/coeur/temps.js";
import "../../src/coeur/travail-remplacant.js"; // déclare « remplacement »
import "../../src/resultats/resultats.js"; // déclare « resultats »

/* Les tests de logique simulent une heure par l'adresse (« ?t= », page-vide.mjs) : le jour de l'adresse n'est donc pas celui
   de l'ordinateur. */
const AUJOURD_HUI = texteDeLaDate(new Date()),
  JOUR_DE_L_ADRESSE = texteDeLaDate(maintenant()),
  HIER = "2026-09-01";
const ELEVES = { liste: ["Alice", "Bastien"] },
  RESULTATS = { competences: [], evals: { lecture: { Alice: { code: "A" } } } };

/** Une classe dont le dossier contient des données de chaque droit, hors du mode remplaçant. */
function classe() {
  ModeRemplacant.noter(false);
  Store.refusDit = 0;
  return relierUnDossier({
    "reglages/eleves.json": ELEVES,
    "reglages/preferences.json": { theme: "glacis" },
    "resultats/resultats.json": RESULTATS,
    [`suivi/${HIER}.json`]: { date: HIER, absents: ["Bastien"] },
    [`suivi/${AUJOURD_HUI}.json`]: { date: AUJOURD_HUI, absents: ["Alice"] },
    "fiches/lecture.json": { titre: "Le son ou" },
    "Applis/labo/etat.json": { niveau: 1 },
  });
}
/** Le nom de l'erreur d'une promesse refusée ; « aucune » si elle aboutit. */
const erreurDe = async promesse => {
  try {
    await promesse;
    return "aucune";
  } catch (e) {
    return e.name;
  }
};
/** Les noms des entrées d'un dossier, rangés. */
const entreesDe = async dossier => {
  const noms = [];
  for await (const [nom] of dossier.entries()) noms.push(nom);
  return noms.sort();
};
/** Tous les fichiers JavaScript de src/, à lire. */
const sources = (dossier = "src") =>
  fs
    .readdirSync(dossier, { withFileTypes: true })
    .flatMap(entree =>
      entree.isDirectory() ? sources(path.join(dossier, entree.name)) : [path.join(dossier, entree.name)]
    )
    .filter(fichier => fichier.endsWith(".js"));

bloc("droits : toute donnée déclarée dans Glacis est rangée une fois dans la table", () => {
  const declarees = sources().flatMap(fichier =>
      [...fs.readFileSync(fichier, "utf-8").matchAll(/declarerDonnee\(\s*"([^"]+)"/g)].map(trouve => trouve[1])
    ),
    rangees = Object.values(DroitsAcces.DONNEES_PAR_DROIT).flat(),
    toutes = new Set([...declarees, ...Object.keys(DEFAUTS)]);
  vrai(declarees.length > 5, "les déclarations se lisent dans les sources");
  egal(
    [...toutes].filter(cle => !rangees.includes(cle)),
    [],
    "une donnée nouvelle est fermée au remplaçant : la ranger dans coeur/droits-acces.js"
  );
  egal(
    rangees.filter(cle => !toutes.has(cle)),
    [],
    "données rangées qui n'existent plus"
  );
  egal(new Set(rangees).size, rangees.length, "une donnée n'a qu'un droit");
});

bloc(
  "droits : hors du mode tout est ouvert ; dedans, le jour même seulement, et une donnée inconnue est fermée",
  () => {
    classe();
    egal(
      ["resultats", "eleves", "jour:" + HIER].map(cle => DroitsAcces.droit(cle)),
      ["ouvert", "ouvert", "ouvert"]
    );
    ModeRemplacant.noter(true);
    egal(
      ["resultats", "eleves", "prefs", "tirage", "jour:" + HIER, "jour:" + AUJOURD_HUI, "inconnue"].map(cle =>
        DroitsAcces.droit(cle)
      ),
      ["ferme", "lecture", "passager", "ouvert", "ferme", "ouvert", "ferme"]
    );
    vrai(JOUR_DE_L_ADRESSE !== AUJOURD_HUI, "l'adresse simule un autre jour");
    egal(DroitsAcces.droit("jour:" + JOUR_DE_L_ADRESSE), "ferme", "l'adresse de la page n'ouvre pas un autre jour");
    ModeRemplacant.noter(false);
  }
);

bloc("stockage : une donnée fermée rend sa valeur par défaut, une donnée à lire ne change pas", async () => {
  classe();
  await Store.charger(["eleves", "prefs", "jour:" + AUJOURD_HUI]);
  await engagerLeMode();
  egal(Store.get("resultats", { evals: {} }), { evals: {} }, "les résultats ne se lisent pas");
  Store.set("resultats", { evals: { lecture: { Alice: { code: "D" } } } });
  Store.set("eleves", { liste: [] });
  Store.set("prefs", { theme: "noel" });
  Store.set("jour:" + AUJOURD_HUI, { date: AUJOURD_HUI, absents: ["Bastien"] });
  await Store.vider();
  egal(Store.get("jour:" + HIER, { absents: [] }), { absents: [] }, "un jour passé non plus");
  ModeRemplacant.noter(false);
  Store.retablir({ dir: Store.dossierEntier() });
  egal(await lireFichier("resultats/resultats.json"), RESULTATS, "les résultats sont intacts");
  egal(await lireFichier("reglages/eleves.json"), ELEVES, "la liste des élèves est intacte");
  egal(await lireFichier("reglages/preferences.json"), { theme: "glacis" }, "un réglage essayé n'est pas enregistré");
  egal((await lireFichier(`suivi/${AUJOURD_HUI}.json`)).absents, ["Bastien"], "l'appel du jour, lui, est enregistré");
});

bloc("dossier : ce qui est fermé n'y paraît pas, rien ne s'y écrit sauf l'état des applis", async () => {
  const entier = classe();
  egal(DroitsAcces.dossier(entier) === entier, true, "hors du mode, le dossier lui-même");
  ModeRemplacant.noter(true);
  const dossier = DroitsAcces.dossier(entier);
  egal(DroitsAcces.dossier(dossier) === dossier, true, "jamais filtré deux fois");
  egal(await entreesDe(dossier), ["Applis", "fiches", "reglages"], "ni résultats ni jours passés");
  egal(await erreurDe(dossier.getDirectoryHandle("resultats")), "NotFoundError");
  const vide = await dossier.getDirectoryHandle("suivi", { create: true });
  egal(await entreesDe(vide), [], "demandé pour y écrire, un dossier fermé paraît vide");
  egal(await erreurDe(vide.getFileHandle("2026-09-02.json", { create: true })), "NoModificationAllowedError");

  const fiches = await dossier.getDirectoryHandle("fiches"),
    fiche = await fiches.getFileHandle("lecture.json");
  egal(JSON.parse(await (await fiche.getFile()).text()).titre, "Le son ou", "une fiche se lit");
  egal(await erreurDe(fiche.createWritable()), "NoModificationAllowedError");
  egal(await erreurDe(fiches.getFileHandle("nouvelle.json", { create: true })), "NoModificationAllowedError");
  egal(await erreurDe(fiches.removeEntry("lecture.json")), "NoModificationAllowedError");
  egal(await erreurDe(dossier.getFileHandle("absent.json")), "NotFoundError");

  const labo = await (await dossier.getDirectoryHandle("Applis")).getDirectoryHandle("labo"),
    etat = await labo.getFileHandle("etat.json", { create: true }),
    ecriture = await etat.createWritable();
  await ecriture.write('{"niveau":2}');
  await ecriture.close();
  ModeRemplacant.noter(false);
  Store.retablir({ dir: entier });
  egal(await lireFichier("Applis/labo/etat.json"), { niveau: 2 }, "une appli garde son état");
  egal(await lireFichier("fiches/lecture.json"), { titre: "Le son ou" });
});

bloc(
  "passage : ce qui attend est enregistré à l'entrée ; les essais du remplaçant s'oublient à la sortie",
  async () => {
    classe();
    await Store.charger(["eleves", "prefs", "remplacement"]);
    Store.set("prefs", { theme: "automne" });
    await engagerLeMode();
    vrai(ModeRemplacant.actif(), "le mode est engagé");
    egal(localStorage.getItem(ModeRemplacant.cle), "1", "et retenu sur ce poste, même si Glacis se ferme");
    Store.set("prefs", { theme: "noel" });
    egal(Store.get("prefs").theme, "noel", "le réglage essayé se voit");
    Store.set("remplacement", { jours: [AUJOURD_HUI], programmes: {}, relais: null });
    await quitterLeMode();
    egal(ModeRemplacant.actif(), false);
    egal(localStorage.getItem(ModeRemplacant.cle), null);
    egal(Store.get("prefs").theme, "automne", "le réglage de l'enseignant revient");
    egal(Store.get("resultats").evals.lecture.Alice.code, "A", "les résultats se lisent de nouveau");
    egal(Store.get("remplacement").jours, [AUJOURD_HUI], "le travail du remplaçant reste");
    vrai((await fichiersDuDossier()).includes("resultats/resultats.json"));
  }
);

bloc(
  "droits : une fenêtre qui dormait apprend le mode avant d'écrire, et le suit sans rien changer pour les autres",
  async () => {
    classe();
    const edt = Store.get("edt");
    localStorage.setItem(ModeRemplacant.cle, "1"); // une autre fenêtre vient de passer la classe à un remplaçant
    vrai(ModeRemplacant.changeAilleurs() && !ModeRemplacant.actif(), "cette fenêtre ne l'a pas encore suivie");
    Store.set("edt", { jours: {} });
    egal(Store.get("edt"), edt, "l'emploi du temps de l'enseignant ne change pas");
    Store.set("tirage", { ...Store.get("tirage"), passes: ["Alice"] });
    egal(Store.get("tirage").passes, ["Alice"], "ce que tient un remplaçant s'enregistre");
    let ecrit = false;
    await engagerLeMode({
      suite: true,
      fermerLesEcrans: () => {
        Store.set("edt", { ...edt, source: "texte en cours" }); // le champ que l'enseignant remplissait
        ecrit = Store.pasEncoreEcrite("edt");
      },
    });
    vrai(ecrit && ModeRemplacant.actif(), "ce que l'enseignant écrivait s'enregistre, puis le mode s'engage");
    egal((await lireFichier(Store.chemin("edt"))).source, "texte en cours", "le texte est dans le dossier");
    localStorage.removeItem(ModeRemplacant.cle); // l'enseignant a repris sa classe dans l'autre fenêtre…
    const fin = quitterLeMode(true);
    localStorage.setItem(ModeRemplacant.cle, "1"); // … puis l'a confiée de nouveau
    await fin;
    vrai(
      ModeRemplacant.enregistre() && ModeRemplacant.changeAilleurs(),
      "suivre l'autre fenêtre n'efface pas son nouveau choix"
    );
    ModeRemplacant.noter(false);
  }
);

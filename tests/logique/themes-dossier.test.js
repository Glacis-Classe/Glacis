// couvre: themes/themes-dossier.js themes/themes-importes.js
/* Les collections de thèmes et le dossier de la classe : tout ce qui vient d'un ancien dossier ou du navigateur est contrôlé
   comme un import ; ce qui a changé sans le dossier, ou n'a pas pu s'y écrire, y est rangé à son retour. Thèmes fictifs. */
import { baseDuNavigateur } from "./base-en-memoire.mjs";
import { TROP_LONGUE, choisirLeDossier, navigateurNeuf } from "./changer-de-classe.mjs";
import { unDossier } from "./dossier-a-pannes.mjs";
import {
  fichiersDuDossier,
  lireFichier,
  messages,
  poserFichier,
  refuserEcriture,
  relierUnDossier,
  Store,
} from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";

/* le nettoyage des dessins demande un vrai analyseur SVG (tests/themes_integres.py) : ici, tout dessin lu devient un trait */
const TRAIT = { localName: "path", attributes: [{ name: "d", value: "M0 0h9" }], childNodes: [], children: [] };
globalThis.DOMParser = class DOMParser {
  parseFromString() {
    return { querySelector: () => null, documentElement: { childNodes: [TRAIT], children: [TRAIT] } };
  }
};
globalThis.getComputedStyle = () => ({ color: "rgb(0, 0, 0)", getPropertyValue: () => "" });
const { Themes } = await import("../../src/themes/themes-importes.js");
await import("../../src/themes/themes-dossier.js");
const { Prefs } = await import("../../src/coeur/preferences.js");
const { CopieEnBase } = await import("../../src/coeur/stockage-navigateur.js");
const { Dossier } = await import("../../src/coeur/stockage.js");
const { ModeRemplacant } = await import("../../src/coeur/edition.js");

/** Ce qu'une fenêtre note dans le navigateur : les collections à ranger. */
const A_RANGER = "glacis-themes-a-ranger";
const PIEGE = "<iframe src='https://exemple.test'></iframe>";
/** Un thème, tel qu'un fichier de thèmes l'écrit. */
const THEME_RECU = '{"nom":"Neige","bg":"#ffffff","accent":"#123456","soft":"#abcdef","motif":"#000000","fond":"chat"}';
/** Une collection telle que l'écrit un fichier de thèmes. @param {string} nom @param {object} [champs] */
const collection = (nom, champs = {}) => ({
  format: "ma-classe-themes",
  nom,
  illustrations: { chat: { viewBox: "0 0 10 10", svg: "<path d='M0 0h9'/>" } },
  themes: {
    neige: JSON.parse(THEME_RECU),
  },
  ...champs,
});
/** La collection « Forêt », retouchée. */
function foretRetouchee() {
  const retouchee = collection("Forêt");
  retouchee.themes.neige.nom = "Neige du soir";
  return retouchee;
}
/** Une collection entre comme par « Importer » (Themes.importer, qui en pose aussi le décor), sous ce nom de fichier.
 *  @param {string} nom @param {object} contenu */
function importer(nom, contenu) {
  const recue = Object.assign(Themes.recevoir(contenu), { _fichier: nom });
  Themes.enregistrer({ packs: { ...Themes.importes(), [recue.id]: recue } });
}
/** Un dossier neuf, déjà passé une fois par le rangement des thèmes. @param {Record<string, unknown>} [fichiers] */
function dossierHabituel(fichiers = {}) {
  const dossier = relierUnDossier(fichiers);
  Prefs.ecrire({ themesDossier: true });
  return dossier;
}
/** Les fichiers de thèmes du dossier, et le nom de la collection de chacun. */
async function fichiersDeThemes() {
  const chemins = (await fichiersDuDossier()).filter(chemin => chemin.startsWith("themes/"));
  return Object.fromEntries(
    await Promise.all(chemins.map(async chemin => [chemin.slice(7), (await lireFichier(chemin)).nom]))
  );
}
/** Laisse finir les écritures lancées par un changement. */
const ecrituresFinies = () => new Promise(fin => setTimeout(fin, 60));

bloc("un ancien dossier : ses collections sont contrôlées avant d'être rangées et montrées", async () => {
  const illustrations = { chat: { viewBox: "0 0 10 10", svg: PIEGE } };
  relierUnDossier({
    "reglages/themes.json": {
      packs: {
        'x" onclick="': {
          ...collection("Banquise", { illustrations }),
          format: undefined,
          _fichier: "../reglages/eleves.json",
        },
        casse: { nom: "Cassée", themes: {} },
      },
    },
  });
  await Themes.relireLeDossier();
  egal(Object.keys(Themes.importes()), ["banquise"], "son nom vient de son titre, pas du fichier");
  vrai(!Themes.importes().banquise.illustrations.chat.svg.includes("iframe"));
  egal(await fichiersDeThemes(), { "Banquise.json": "Banquise" });
  vrai(!JSON.stringify(await lireFichier("themes/Banquise.json")).includes("iframe"));
  vrai(
    messages.some(message => /« Cassée ».*aucun thème/.test(message)),
    messages.join(" ; ")
  );
  vrai(
    (await fichiersDuDossier()).includes("reglages/themes.json"),
    "une collection refusée reste dans l'ancien fichier"
  );
});
bloc("les collections que garde le navigateur sont contrôlées avant de se montrer, sans attendre le dossier", () => {
  relierUnDossier();
  Store.retablir({ dir: null });
  Store.memoire.themes = {
    packs: { banquise: collection("Banquise", { illustrations: { chat: { viewBox: "0 0 10 10", svg: PIEGE } } }) },
  };
  vrai(!Themes.packs().banquise.illustrations.chat.svg.includes("iframe"));
});
bloc("une collection importée sans le dossier y est rangée à son retour, et ne se perd pas", async () => {
  const dossier = dossierHabituel({ "themes/foret.json": collection("Forêt") });
  await Themes.relireLeDossier();
  Store.retablir({ dir: null });
  importer("neige.json", collection("Banquise"));
  Themes.retirer("foret");
  Store.retablir({ dir: dossier });
  await Themes.relireLeDossier();
  egal(Object.keys(Themes.importes()), ["banquise"]);
  egal(await fichiersDeThemes(), { "neige.json": "Banquise" });
  poserFichier("themes/mer.json", collection("Mer"));
  await Themes.relireLeDossier();
  egal(
    Object.keys(await fichiersDeThemes()).sort(),
    ["mer.json", "neige.json"],
    "ce qui est rangé ne se range pas deux fois"
  );
});
bloc("le même nom de fichier, une autre collection venue d'ailleurs : les deux restent", async () => {
  const dossier = dossierHabituel();
  Store.retablir({ dir: null });
  importer("themes.json", collection("Banquise"));
  dossier.poser("themes/themes.json", JSON.stringify(collection("Mer")));
  Store.retablir({ dir: dossier });
  await Themes.relireLeDossier();
  egal(await fichiersDeThemes(), { "themes.json": "Mer", "themes-2.json": "Banquise" });
  egal(Object.keys(Themes.importes()).sort(), ["banquise", "mer"]);
});
bloc("le dossier refuse l'écriture : la collection reste à l'écran, et la relecture du dossier la range", async () => {
  dossierHabituel();
  refuserEcriture(/^themes\//);
  importer("neige.json", collection("Banquise"));
  await ecrituresFinies();
  vrai(messages.some(message => message.startsWith("Impossible d'écrire dans le dossier des thèmes")));
  await Themes.relireLeDossier();
  egal(Object.keys(Themes.importes()), ["banquise"], "relire le dossier ne l'oublie pas");
  refuserEcriture(/^$/); // la place est revenue
  await Themes.relireLeDossier();
  egal(await fichiersDeThemes(), { "neige.json": "Banquise" });
});
bloc("deux changements de suite : le dernier est celui du dossier", async () => {
  dossierHabituel();
  const deux = collection("Banquise");
  deux.themes.glace = { ...deux.themes.neige, nom: "Glace" };
  importer("neige.json", deux);
  importer("neige.json", deux);
  Themes.retirerDeLaCollection("banquise", "neige");
  await ecrituresFinies();
  egal(Object.keys((await lireFichier("themes/neige.json")).themes), ["glace"]);
});
for (const [quoi, preferences] of Object.entries({
  "déjà passé par le rangement": { themesDossier: true },
  "jamais passé": {},
}))
  bloc(`dossier en lecture seule, ${quoi} : ses thèmes se montrent, et rien de ce qui change ne se note`, async () => {
    const fichiers = { "themes/foret.json": collection("Forêt"), "reglages/themes.json": { packs: {} } },
      dossier = relierUnDossier({ ...fichiers, "reglages/preferences.json": preferences });
    Store.memoire.prefs = preferences;
    Store.passerEnLectureSeule(999);
    messages.length = 0;
    await Themes.relireLeDossier();
    egal([Object.keys(Themes.importes()), messages], [["foret"], []], "montrés, sans rien dire");
    Store.averti = 0; // le message d'ouverture date de plus de dix minutes
    importer("neige.json", collection("Banquise"));
    await ecrituresFinies();
    egal(Object.keys(Themes.importes()).sort(), ["banquise", "foret"], "à l'écran, comme les autres changements");
    vrai(messages.length === 1 && messages[0].includes("ce que vous changez ici n'est pas enregistré"));
    egal(localStorage.getItem(A_RANGER), null);
    egal(Object.keys((await CopieEnBase.lire("themes"))?.valeur.packs ?? {}).includes("banquise"), false);
    egal(await fichiersDuDossier(dossier), Object.keys({ ...fichiers, "reglages/preferences.json": 0 }).sort());
    // Glacis mis à jour et rouvert : le même dossier s'écrit de nouveau
    Store.retablir({ dir: dossier, lectureSeule: null, memoire: { prefs: preferences } });
    await Store.prechargerGros();
    await Themes.relireLeDossier();
    egal(await fichiersDeThemes(), { "foret.json": "Forêt" });
    vrai(!Themes.importes().banquise);
  });
bloc(
  "dossier en lecture seule, jamais passé : une collection que seul le navigateur garde reste, et attend",
  async () => {
    const dossier = relierUnDossier({ "themes/foret.json": collection("Forêt"), "reglages/preferences.json": {} });
    Store.memoire.prefs = {};
    const recue = Themes.recevoir(collection("Banquise"));
    await CopieEnBase.garder("themes", { packs: { [recue.id]: recue } });
    await Store.prechargerGros();
    Store.passerEnLectureSeule(999);
    await Themes.relireLeDossier();
    importer("mer.json", collection("Mer")); // celle-ci ne s'enregistre pas
    await Themes.relireLeDossier();
    egal(Object.keys(Themes.importes()).sort(), ["banquise", "foret"]);
    egal(await fichiersDeThemes(), { "foret.json": "Forêt" });
    Store.retablir({ dir: dossier, lectureSeule: null, memoire: { prefs: {} } });
    await Store.prechargerGros();
    await Themes.relireLeDossier();
    egal(Object.values(await fichiersDeThemes()).sort(), ["Banquise", "Forêt"], "rangée quand Glacis est à jour");
  }
);
bloc("choisir le dossier d'une autre classe : ce qui a changé dans la première n'y entre pas", async () => {
  const changements = {
    retirée: () => Themes.retirer("foret"),
    modifiée: () => importer("foret.json", foretRetouchee()),
  };
  for (const [nom, changer] of Object.entries(changements)) {
    navigateurNeuf();
    dossierHabituel({ "themes/foret.json": collection("Forêt") });
    Dossier.retenirLeLien();
    await Themes.relireLeDossier();
    Store.retablir({ dir: null });
    changer();
    const autre = unDossier({
        "themes/foret.json": collection("Forêt"),
        "reglages/preferences.json": { themesDossier: true },
      }),
      { questions } = await choisirLeDossier(autre, "oublier");
    vrai(questions[0].includes("des collections de thèmes"), nom + " : Glacis demande d'abord");
    egal(await lireFichier("themes/foret.json"), collection("Forêt"), nom);
    egal(Object.keys(Themes.importes()), ["foret"], nom);
    importer("foret.json", foretRetouchee());
    await ecrituresFinies();
    egal((await lireFichier("themes/foret.json")).themes.neige.nom, "Neige du soir", "ce qui y change ensuite y entre");
  }
});
/** Le dossier revient, enregistré entre-temps par une version plus récente. */
async function revenirEnLectureSeule(dir) {
  Store.retablir({ dir });
  await Store.ecrire("reglages/format.json", JSON.stringify({ formatVersion: 99 }));
  await Store.verifierFormat(true);
  await Themes.relireLeDossier();
}
bloc(
  "même classe, sans rouvrir la page : une collection changée sans le dossier entre dans celui qu'on choisit",
  async () => {
    for (const lectureSeule of [false, true]) {
      navigateurNeuf();
      Dossier.handle = dossierHabituel({ "themes/foret.json": collection("Forêt") });
      Dossier.retenirLeLien();
      await Themes.relireLeDossier();
      const { dir } = Store;
      Store.retablir({ dir: null });
      importer("foret.json", foretRetouchee());
      importer("neige.json", collection("Banquise"));
      await ecrituresFinies();
      if (lectureSeule) await revenirEnLectureSeule(dir);
      // seule cette fenêtre garde la liste des élèves : la page ne se rouvre pas
      Store.retablir({ memoire: { ...Store.memoire, eleves: { liste: TROP_LONGUE } }, sansCopie: new Set(["eleves"]) });
      const copie = unDossier({
          "themes/foret.json": collection("Forêt"),
          "reglages/preferences.json": { themesDossier: true },
        }),
        { issue } = await choisirLeDossier(copie, "verser");
      egal([issue, Object.keys(Themes.importes()).sort()], [true, ["banquise", "foret"]], String(lectureSeule));
      egal(Object.values(await fichiersDeThemes()).sort(), ["Banquise", "Forêt"]);
      egal((await lireFichier("themes/foret.json")).themes.neige.nom, "Neige du soir");
    }
  }
);
bloc("même classe, disque plein : une collection que seule cette fenêtre a entre dans le dossier choisi", async () => {
  navigateurNeuf();
  dossierHabituel({ "themes/foret.json": collection("Forêt") });
  Dossier.retenirLeLien();
  await Themes.relireLeDossier();
  baseDuNavigateur.panne = "pleine";
  const { ecrire } = Store;
  Store.ecrire = async () => Promise.reject(new DOMException("plein", "QuotaExceededError"));
  importer("foret.json", foretRetouchee());
  importer("neige.json", collection("Banquise"));
  await ecrituresFinies();
  Object.assign(Store, { ecrire });
  const autreDisque = unDossier({
      "themes/foret.json": collection("Forêt"),
      "reglages/preferences.json": { themesDossier: true },
    }),
    { issue } = await choisirLeDossier(autreDisque, "verser");
  await ecrituresFinies();
  baseDuNavigateur.panne = null;
  egal([issue, Object.values(await fichiersDeThemes()).sort()], [true, ["Banquise", "Forêt"]]);
  egal((await lireFichier("themes/foret.json")).themes.neige.nom, "Neige du soir");
});
/** Une autre fenêtre a changé ces collections. Elle n'a en commun avec celle-ci que le navigateur : sa copie des collections, et ce
 *  qu'elle a noté. @param {Record<string, object>} fichiers @param {string[]} notees */
async function changerDansUneAutreFenetre(fichiers, notees) {
  const recues = Object.entries(fichiers).map(([nom, contenu]) =>
    Object.assign(Themes.recevoir(contenu), { _fichier: nom })
  );
  await CopieEnBase.garder("themes", { packs: Object.fromEntries(recues.map(recue => [recue.id, recue])) });
  localStorage.setItem(A_RANGER, JSON.stringify(Object.fromEntries(notees.map(id => [id, "ecrire"]))));
}
bloc("deux fenêtres sans le dossier : celle qui le retrouve range aussi ce que l'autre a changé", async () => {
  dossierHabituel({ "themes/foret.json": collection("Forêt") });
  await Themes.relireLeDossier();
  await changerDansUneAutreFenetre({ "foret.json": foretRetouchee(), "neige.json": collection("Banquise") }, [
    "foret",
    "banquise",
    "mer",
  ]);
  await Themes.relireLeDossier();
  egal(await fichiersDeThemes(), { "foret.json": "Forêt", "neige.json": "Banquise" });
  egal((await lireFichier("themes/foret.json")).themes.neige.nom, "Neige du soir");
  egal(Object.keys(Themes.importes()).sort(), ["banquise", "foret"]);
  egal(JSON.parse(localStorage.getItem(A_RANGER)), { mer: "ecrire" }, "ce qu'elle n'a pas encore déposé reste noté");
  egal(await Dossier.suiteDuTravailQuiAttend(), "rien", "mais ne fait rien demander : rien n'est là à enregistrer");
});
bloc(
  "premier dossier choisi : ce qu'une autre fenêtre avait importé y est rangé, et ce rangement ne se refait plus",
  async () => {
    relierUnDossier();
    Store.memoire.themes = { packs: {} };
    await changerDansUneAutreFenetre({ "neige.json": collection("Banquise") }, ["banquise", "mer"]);
    await Themes.relireLeDossier();
    egal(await fichiersDeThemes(), { "neige.json": "Banquise" });
    egal(Object.keys(Themes.importes()), ["banquise"]);
    vrai(Prefs.lire().themesDossier, "la première fois est passée");
  }
);
bloc("une collection change pendant que Glacis relit celles d'une autre fenêtre : la dernière est gardée", async () => {
  dossierHabituel();
  await changerDansUneAutreFenetre({ "foret.json": collection("Forêt") }, ["foret"]);
  const relire = CopieEnBase.lire;
  /** La copie du navigateur se lit ; pendant ce temps, l'enseignant importe une version plus récente. */
  CopieEnBase.lire = async cle => {
    const copie = await relire.call(CopieEnBase, cle);
    importer("foret.json", foretRetouchee());
    return copie;
  };
  await Themes.relireLeDossier();
  CopieEnBase.lire = relire;
  await ecrituresFinies();
  egal((await lireFichier("themes/foret.json")).themes.neige.nom, "Neige du soir");
});
bloc("un remplaçant voit les collections du dossier ; la copie que garde le navigateur ne change pas", async () => {
  relierUnDossier({ "themes/foret.json": collection("Forêt") });
  const { actif } = ModeRemplacant,
    { cache } = Store,
    copies = [];
  ModeRemplacant.actif = () => true;
  Store.cache = cle => copies.push(cle);
  await Themes.relireLeDossier();
  Object.assign(ModeRemplacant, { actif });
  Object.assign(Store, { cache });
  egal([Object.keys(Themes.importes()), copies], [["foret"], []]);
});
bloc("un autre ordinateur a travaillé : l'ancien fichier des thèmes n'est pas repris à leur place", async () => {
  relierUnDossier({ "reglages/themes.json": { packs: { foret: collection("Forêt"), casse: { nom: "Cassée" } } } });
  await Themes.relireLeDossier();
  Themes.retirer("foret");
  await ecrituresFinies();
  egal(await Store.relireModifiees(), []);
  egal(Object.keys(Themes.importes()), []);
});

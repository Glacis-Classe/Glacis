// couvre: coeur/stockage.js coeur/stockage-ecritures.js coeur/stockage-fichiers.js coeur/code-protection.js
/* Les préférences et les sons suivent le chemin des données de la classe : ce qui se change juste avant de fermer, ou sans le
   dossier, l'attend et s'y réunit section par section ; le code de protection n'est dit enregistré que s'il l'est. */
import { baseDuNavigateur, remplirLeNavigateur } from "./base-en-memoire.mjs";
import {
  COUPURE,
  Dossier,
  Store,
  allumerGlacis,
  eteindreGlacis,
  finDesSuites,
  messages,
  photo,
  surveiller,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { evenementDeLaFenetre } from "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Code } from "../../src/coeur/code-protection.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Prefs } from "../../src/coeur/preferences.js";
import { HorsLigne } from "../../src/coeur/stockage-navigateur.js";
import { CHEMINS, declarerDonnee } from "../../src/coeur/stockage.js";

if (!CHEMINS.sons) declarerDonnee("sons", "reglages/sons.json", { liste: [] }, { gros: true });
const PREFERENCES = "reglages/preferences.json",
  SONS = "reglages/sons.json";
const son = (id, nom) => ({ id, nom, data: "data:audio/mp3;base64,AA" });

/** Un navigateur neuf, et une classe branchée dont le dossier peut cesser de répondre. */
async function classeBranchee(fichiers = {}) {
  remplirLeNavigateur();
  localStorage.clear();
  baseDuNavigateur.contenu.clear();
  baseDuNavigateur.panne = null;
  const vraiDossier = unDossier(fichiers),
    panne = { regle: null },
    { dossier } = surveiller(vraiDossier, acces => panne.regle?.(acces));
  egal(await allumerGlacis(dossier), undefined);
  return { vraiDossier, panne };
}
/** La fenêtre se ferme tout de suite : dernière copie, puis plus rien ne répond. */
async function fermerLaFenetre(panne) {
  panne.regle = () => COUPURE;
  evenementDeLaFenetre("pagehide");
  await finDesSuites();
}
/** Le dossier ne répond plus, en pleine séance. */
const dossierParti = () => Dossier.debrancher(new DOMException("parti", "NotFoundError"));
/** Glacis s'ouvre le matin sans que le dossier réponde. */
async function ouvrirSansDossier() {
  eteindreGlacis();
  await Store.prechargerGros();
}
/** Le dossier revient, sans fermer Glacis. */
async function dossierRevenu(dossier) {
  await Dossier.brancher(dossier);
}
const lire = async (dossier, chemin) => JSON.parse((await photo(dossier))[chemin]);
const copiesGardees = async dossier => Object.keys(await photo(dossier)).filter(chemin => chemin.includes(".conflit-"));

bloc("fermé dans la seconde : le réglage et le son passent dans le dossier à l'ouverture suivante", async () => {
  const { vraiDossier, panne } = await classeBranchee({ [PREFERENCES]: { liens: ["école"] } });
  Prefs.ecrire({ tableau: { fond: "vert" } });
  Store.set("sons", { liste: [son("s1", "Cloche")] });
  vrai(!Store.risqueDePerte(), "les deux sont déjà recopiés dans le navigateur");
  await fermerLaFenetre(panne);
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Prefs.lire(), { liens: ["école"], tableau: { fond: "vert" } });
  egal(await lire(vraiDossier, PREFERENCES), { liens: ["école"], tableau: { fond: "vert" } });
  egal((await lire(vraiDossier, SONS)).liste.length, 1);
  egal([HorsLigne.liste(), messages.length], [[], 0], "plus rien n'attend, et rien n'est à dire");
});

bloc("un son trop lourd pour le navigateur, pas encore écrit : Glacis demande avant de se fermer", async () => {
  await classeBranchee();
  remplirLeNavigateur(300);
  Store.set("sons", { liste: [{ ...son("s1", "Cloche"), data: "x".repeat(500) }] });
  vrai(Store.risqueDePerte());
  await Store.vider();
  vrai(!Store.risqueDePerte(), "écrit : plus rien à perdre");
  remplirLeNavigateur();
});

bloc("dossier parti en pleine séance : ce qui se change ici et là-bas se réunit à son retour", async () => {
  const { vraiDossier } = await classeBranchee({
    [PREFERENCES]: { liens: ["école"], tableau: { fond: "blanc" } },
    [SONS]: { liste: [son("s1", "Cloche")] },
  });
  dossierParti();
  Prefs.ecrire({ codeHash: "code-d-ici" });
  Store.set("sons", { liste: [...Store.get("sons").liste, son("s2", "Gong")] });
  vraiDossier.poser(PREFERENCES, JSON.stringify({ liens: ["maison"], tableau: { fond: "blanc" } }));
  vraiDossier.poser(SONS, JSON.stringify({ liste: [son("s1", "Cloche"), son("s3", "Triangle")] }));
  await dossierRevenu(vraiDossier);
  egal(await lire(vraiDossier, PREFERENCES), {
    liens: ["maison"],
    tableau: { fond: "blanc" },
    codeHash: "code-d-ici",
  });
  egal((await lire(vraiDossier, SONS)).liste.map(({ id }) => id).sort(), ["s1", "s2", "s3"]);
  egal(await copiesGardees(vraiDossier), [], "rien d'opposé : aucune copie à côté");
});

bloc("dossier absent dès l'ouverture : seul ce qu'on change ici remplace le dossier", async () => {
  const { vraiDossier } = await classeBranchee({ [PREFERENCES]: { liens: ["école"], actions: { niveau: 1 } } });
  // entre-temps, à la maison, un code et des liens nouveaux
  vraiDossier.poser(
    PREFERENCES,
    JSON.stringify({ liens: ["maison"], actions: { niveau: 1 }, codeHash: "code-maison" })
  );
  await ouvrirSansDossier();
  egal(HorsLigne.liste(), [], "ouvrir sans le dossier ne change rien");
  egal(Prefs.lire().liens, ["école"], "les réglages que ce navigateur connaît");
  Prefs.ecrire({ actions: { niveau: 2 } });
  await dossierRevenu(vraiDossier);
  egal(await lire(vraiDossier, PREFERENCES), { liens: ["maison"], actions: { niveau: 2 }, codeHash: "code-maison" });
  egal(await copiesGardees(vraiDossier), []);
});

bloc("dossier absent dès l'ouverture, Glacis fermé puis rouvert : la version de départ est gardée", async () => {
  const { vraiDossier } = await classeBranchee({
    [PREFERENCES]: { liens: ["école"] },
    [SONS]: { liste: [son("s1", "Cloche")] },
  });
  await finDesSuites(); // la base du navigateur garde les sons
  await ouvrirSansDossier();
  Prefs.ecrire({ codeHash: "code-d-ici" });
  Store.set("sons", { liste: [...Store.get("sons").liste, son("s2", "Gong")] });
  await finDesSuites();
  await ouvrirSansDossier();
  Prefs.ecrire({ tableau: { fond: "vert" } });
  vraiDossier.poser(PREFERENCES, JSON.stringify({ liens: ["maison"] }));
  vraiDossier.poser(SONS, JSON.stringify({ liste: [] }));
  egal(await allumerGlacis(vraiDossier), undefined);
  egal(Prefs.lire(), { liens: ["maison"], codeHash: "code-d-ici", tableau: { fond: "vert" } });
  egal(
    (await lire(vraiDossier, SONS)).liste.map(({ nom }) => nom),
    ["Gong"],
    "un son retiré ailleurs ne revient pas"
  );
  egal([await copiesGardees(vraiDossier), messages.length], [[], 0]);
});

bloc("la même section changée ici et là-bas : la version d'ici, et celle du dossier à côté", async () => {
  const { vraiDossier } = await classeBranchee({ [PREFERENCES]: { tableau: { fond: "blanc" } } });
  dossierParti();
  Prefs.ecrire({ tableau: { fond: "vert" } });
  vraiDossier.poser(PREFERENCES, JSON.stringify({ tableau: { fond: "bleu" } }));
  await dossierRevenu(vraiDossier);
  egal(Prefs.lire().tableau.fond, "vert");
  const [copie] = await copiesGardees(vraiDossier);
  egal((await lire(vraiDossier, copie)).tableau.fond, "bleu", "rien n'est perdu");
});

bloc("premier dossier choisi sur cet ordinateur : ses réglages valent, pas ceux d'avant lui", async () => {
  localStorage.clear();
  await ouvrirSansDossier();
  Prefs.ecrire({ codeHash: "essai", tableau: { fond: "vert" } });
  const dossier = unDossier({ [PREFERENCES]: { liens: ["école"] } });
  await dossierRevenu(dossier);
  egal(await lire(dossier, PREFERENCES), { liens: ["école"] });
  egal(Prefs.lire(), { liens: ["école"] });
});

bloc("remplacement : les réglages de l'enseignant en attente sont versés, pas les essais du remplaçant", async () => {
  const { vraiDossier } = await classeBranchee({
    [PREFERENCES]: { liens: ["école"] },
    [SONS]: { liste: [] },
    "reglages/rappels.json": { liste: [] },
  });
  dossierParti();
  Prefs.ecrire({ liens: ["école", "piscine"] });
  Store.set("sons", { liste: [son("s1", "Cloche")] });
  await finDesSuites();
  ModeRemplacant.noter(true);
  Prefs.ecrire({ liens: ["un essai"], rappelsVolume: 3 });
  Store.set("sons", { liste: [] });
  await dossierRevenu(vraiDossier);
  egal(await lire(vraiDossier, PREFERENCES), { liens: ["école", "piscine"] });
  egal(
    (await lire(vraiDossier, SONS)).liste.map(({ nom }) => nom),
    ["Cloche"]
  );
  ModeRemplacant.noter(false);
});

bloc(
  "dossier d'une version plus récente : le réglage qui attendait reste gardé pour après la mise à jour",
  async () => {
    const { vraiDossier } = await classeBranchee({ [PREFERENCES]: { liens: ["école"] } });
    dossierParti();
    Prefs.ecrire({ liens: ["école", "piscine"] });
    const format = (await photo(vraiDossier))["reglages/format.json"];
    vraiDossier.poser("reglages/format.json", '{"formatVersion": 99}');
    egal(await allumerGlacis(vraiDossier), undefined);
    egal(Prefs.lire().liens, ["école"], "lecture seule : ce que contient le dossier");
    Prefs.ecrire({ tableau: { fond: "un essai" } });
    vraiDossier.poser("reglages/format.json", format); // la mise à jour est faite
    egal(await allumerGlacis(vraiDossier), undefined);
    egal(await lire(vraiDossier, PREFERENCES), { liens: ["école", "piscine"] });
  }
);

/** L'enseignant choisit ce code, tapé deux fois. */
async function choisirUnCode(code = "1234") {
  const demander = Dialogue.code;
  Dialogue.code = async () => code;
  await Code.definir();
  Dialogue.code = demander;
}

bloc("code choisi, puis supprimé : dans le dossier sans attendre, avant de le dire", async () => {
  const { vraiDossier } = await classeBranchee();
  await choisirUnCode();
  egal((await lire(vraiDossier, PREFERENCES)).codeHash, await Code.empreinte("1234"));
  egal(messages, ["Code enregistré. Il protège les réglages, les notes et les rapports."]);
  await Code.supprimer();
  egal((await lire(vraiDossier, PREFERENCES)).codeHash, undefined);
  egal(messages.at(-1), "Code supprimé.");
});

bloc("code choisi sans que le dossier puisse le garder : Glacis ne le dit pas enregistré", async () => {
  const { vraiDossier, panne } = await classeBranchee();
  panne.regle = ({ change, chemin }) =>
    change && chemin === PREFERENCES ? new DOMException("plein", "QuotaExceededError") : undefined;
  await choisirUnCode();
  const enregistre = () => messages.filter(texte => texte.startsWith("Code enregistré"));
  egal(enregistre(), []);
  vrai(messages.at(-1).includes("pas encore dans le dossier"), messages.at(-1));
  vrai(Code.defini(), "il protège déjà ici");
  panne.regle = null;
  dossierParti();
  await choisirUnCode();
  vrai(messages.at(-1).includes("pas encore dans le dossier"), "dossier absent : " + messages.at(-1));
  await dossierRevenu(vraiDossier);
  egal((await lire(vraiDossier, PREFERENCES)).codeHash, await Code.empreinte("1234"));
  Store.lectureSeule = { numero: 99 };
  await choisirUnCode();
  egal(enregistre(), []);
  vrai(messages.at(-1).includes("ne vaut que jusqu'à la fermeture"), messages.at(-1));
});

bloc(
  "les réglages changent au même moment sur un autre ordinateur : le code dit enregistré est celui qui vaut",
  async () => {
    const depart = { tableau: { fond: "blanc" } },
      { vraiDossier } = await classeBranchee({ [PREFERENCES]: depart }),
      ailleurs = reglages => vraiDossier.poser(PREFERENCES, JSON.stringify(reglages)), // arrivés, pas encore relus
      ici = await Code.empreinte("1234"),
      codes = async () => [Prefs.lire().codeHash, (await lire(vraiDossier, PREFERENCES)).codeHash];
    Prefs.ecrire({ tableau: { fond: "vert" } });
    ailleurs({ tableau: { fond: "bleu" } });
    await choisirUnCode();
    egal(await codes(), [ici, ici], "un autre réglage opposé n'emporte pas le code");
    egal(Prefs.lire().tableau.fond, "bleu", "la version de l'autre ordinateur, comme d'habitude");
    ailleurs({ codeHash: "code-de-la-maison" });
    await choisirUnCode("5678");
    egal(await codes(), Array(2).fill(await Code.empreinte("5678")), "le dernier choisi, ici");
    vrai(messages.at(-1).startsWith("Code enregistré"), messages.at(-1));
    ailleurs({ codeHash: "code-de-la-maison" });
    const dits = [],
      poserUneCle = localStorage.setItem;
    localStorage.setItem = (cle, valeur) => (
      cle === "glacis-nouveau-code" && dits.push(valeur),
      poserUneCle(cle, valeur)
    );
    await Code.supprimer();
    localStorage.setItem = poserUneCle;
    egal(await codes(), ["code-de-la-maison", "code-de-la-maison"], "un code choisi là-bas n'est pas supprimé d'ici");
    egal(dits.at(-1), "code-de-la-maison", "les autres fenêtres de cet ordinateur suivent le code qui vaut");
    vrai(messages.at(-1).startsWith("Le code n'est pas supprimé"), messages.at(-1));
    vrai(!Code.permet(), "et il protège");
  }
);

// couvre: eleves/classe-arrivees.js eleves/meme-eleve.js eleves/classe-donnees.js eleves/classe.js
/* Un élève arrive (ajouté, ou dans une liste collée) avec un prénom que Glacis connaît : c'est le même, et il retrouve ses
   données ; ou un autre, et il commence avec un dossier vide. Et deux élèves du même prénom dans une liste collée. Prénoms
   fictifs. La fenêtre elle-même est essayée dans la vraie page (tests/eleve_temoin.py). */
import { lireFichier, messages, poserFichier, relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { maintenant, texteDeLaDate } from "../../src/coeur/temps.js";
import { ajouterUnEleve, remplacerLaListe } from "../../src/eleves/classe-arrivees.js";
import { Classe } from "../../src/eleves/classe.js";
import { prenomsDejaConnus } from "../../src/eleves/meme-eleve.js";

const ENTREE = "2026-11-10",
  AUJOURDHUI = texteDeLaDate(maintenant()),
  /** Les questions posées depuis le début du bloc. @type {string[]} */
  questions = [];

/** Relie une classe : Alice et Bruno, Emma partie le 9 novembre, et un jour où tous étaient absents, Lou comprise (prénom que
 *  la liste a perdu). @param {object} [eleves] ce qui change dans la liste */
async function relierLaClasse(eleves = {}) {
  relierUnDossier({
    "reglages/eleves.json": {
      liste: ["Alice", "Bruno"],
      horsTirage: [],
      anciens: ["Emma"],
      dates: { Emma: { entree: "2026-09-01", sortie: "2026-11-09" } },
      ...eleves,
    },
    "suivi/2026-09-15.json": { date: "2026-09-15", absents: ["Alice", "Emma", "Lou"] },
    "suivi/2026-11-05.json": { date: "2026-11-05", absents: ["Emma"] },
  });
  await Store.charger(["eleves"]);
  questions.length = 0;
}
/** L'enseignant répondra ceci à « Est-ce le même élève ? » : les prénoms qui reviennent, ou null s'il renonce. */
function repondre(memes) {
  Dialogue.ouvrir = async question => (questions.push(String(question)), memes && new Set(memes));
}
/** L'enseignant collera ces listes, l'une après l'autre ; rend ce qu'on lui montrait chaque fois. */
function coller(...listes) {
  const demandes = [];
  Dialogue.saisir = async ({ valeur, aide }) => {
    demandes.push({ valeur, aide: String(aide) });
    return listes.length ? listes.shift() : null;
  };
  return demandes;
}
/** Ajoute cet élève comme le fait la fenêtre ; rend vrai s'il est dans la classe. */
const ajouter = prenom => ajouterUnEleve(prenom, ENTREE, Classe.gestesDeLaListe());
/** Les absents d'un jour, tels qu'ils sont dans le dossier. */
async function absents(date) {
  await Store.vider();
  return (await lireFichier(`suivi/${date}.json`)).absents;
}

bloc("un prénom neuf entre sans question", async () => {
  await relierLaClasse();
  repondre([]);
  egal(await ajouter("Chloé"), true);
  egal(questions, [], "rien à demander");
  egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé"]);
  egal(Store.get("eleves").dates.Chloé, { entree: ENTREE });
});
bloc("un prénom connu : ce que Glacis en sait, et le nom à part que prendrait l'autre", async () => {
  await relierLaClasse({ oublies: ["Lou"] });
  const connus = await prenomsDejaConnus(["emma", "Lou", "Chloé"], ENTREE);
  egal(
    connus.map(({ prenom, connu, distinct }) => [prenom, connu, distinct]),
    [
      ["emma", "Emma", "Emma (jusqu'au 09/11/2026)"],
      ["Lou", "Lou", "Lou (avant le 10/11/2026)"],
    ]
  );
  vrai(connus[0].precision.includes("9 novembre 2026"), connus[0].precision);
  vrai(connus[1].precision.includes("Appel"), connus[1].precision);
});
bloc("le même élève revient : il retrouve ses données et sa date d'entrée, sous son nom déjà écrit", async () => {
  await relierLaClasse();
  repondre(["Emma"]);
  egal(await ajouter("emma"), true);
  egal(questions.length, 1);
  egal(Store.get("eleves").liste, ["Alice", "Bruno", "Emma"]);
  egal(Store.get("eleves").anciens, []);
  egal(Store.get("eleves").dates.Emma, { entree: "2026-09-01" });
  egal(await absents("2026-11-05"), ["Emma"]);
});
bloc("un nouvel élève du même prénom : rien de l'autre n'est à lui, et rien de l'autre n'est perdu", async () => {
  await relierLaClasse();
  repondre([]);
  egal(await ajouter("Emma"), true);
  const { liste, anciens, dates } = Store.get("eleves");
  egal([liste, anciens], [["Alice", "Bruno", "Emma"], ["Emma (jusqu'au 09/11/2026)"]]);
  egal(dates.Emma, { entree: ENTREE });
  egal(dates["Emma (jusqu'au 09/11/2026)"], { entree: "2026-09-01", sortie: "2026-11-09" });
  egal(await absents("2026-09-15"), ["Alice", "Emma (jusqu'au 09/11/2026)", "Lou"]);
  egal(await absents("2026-11-05"), ["Emma (jusqu'au 09/11/2026)"]);
});
bloc("des données d'une autre année, avant la rentrée : mises à part elles aussi", async () => {
  await relierLaClasse({ anciens: [], dates: {} });
  poserFichier("suivi/2025-11-04.json", { date: "2025-11-04", absents: ["Emma"] });
  repondre([]);
  egal(await ajouter("Emma"), true);
  egal(await absents("2025-11-04"), ["Emma (avant le 10/11/2026)"]);
  egal(Store.get("eleves").anciens, [], "un prénom sans élève ne devient pas un élève du registre");
});
bloc("deux nouvelles du même prénom, deux années de suite : chaque ancienne garde son nom à elle", async () => {
  await relierLaClasse({
    anciens: ["Emma", "Emma (jusqu'au 09/11/2026)"],
    dates: { Emma: { entree: "2026-09-01", sortie: "2026-11-09" } },
  });
  repondre([]);
  egal(await ajouter("Emma"), true);
  egal(Store.get("eleves").anciens, ["Emma (jusqu'au 09/11/2026) 2", "Emma (jusqu'au 09/11/2026)"]);
});
bloc("l'enseignant renonce : rien ne change", async () => {
  await relierLaClasse();
  const avant = JSON.stringify(Store.get("eleves"));
  repondre(null);
  egal(await ajouter("Emma"), false);
  egal(JSON.stringify(Store.get("eleves")), avant);
});
bloc("déjà dans la classe, à un accent près : refusé, avec un message", async () => {
  await relierLaClasse();
  egal(await ajouter("ALICE"), false);
  vrai(messages.at(-1).includes("déjà dans la liste"), messages.at(-1));
});
bloc(
  "un fichier de l'autre élève ne peut pas changer : le nouveau n'entre pas, il recevrait ce qui reste",
  async () => {
    await relierLaClasse();
    repondre([]);
    const { regarderCle } = Store;
    Store.regarderCle = async function (cle) {
      if (cle === "jour:2026-11-05") throw new Error("clé USB retirée");
      return regarderCle.call(this, cle);
    };
    egal(await ajouter("Emma"), false);
    Store.regarderCle = regarderCle;
    egal(Store.get("eleves").liste, ["Alice", "Bruno"]);
    vrai(messages.at(-1).includes("le nouvel élève n'est pas ajouté"), messages.at(-1));
  }
);
bloc("un jour abîmé n'empêche pas une nouvelle élève d'entrer : il ne se lit pas, elle n'en reçoit rien", async () => {
  await relierLaClasse();
  poserFichier("suivi/2026-11-06.json", '{"absents":["Emma"');
  repondre([]);
  egal(await ajouter("Emma"), true);
  egal(await absents("2026-11-05"), ["Emma (jusqu'au 09/11/2026)"]);
});
bloc("liste collée avec deux fois le même prénom : elle est redemandée, sans rien perdre du texte", async () => {
  await relierLaClasse();
  const demandes = coller("Alice\nInès\ninès <b>\nInes", "Alice\nInès B.\nInès T.");
  await remplacerLaListe(Classe.gestesDeLaListe());
  egal(demandes.length, 2);
  egal(demandes[1].valeur, "Alice\nInès\ninès <b>\nInes");
  vrai(demandes[1].aide.includes("Écrit deux fois : « Inès »"), demandes[1].aide);
  egal(Store.get("eleves").liste, ["Alice", "Inès B.", "Inès T."]);
});
bloc("liste collée où un ancien revient : la question est posée, et il garde sa date d'entrée", async () => {
  await relierLaClasse();
  repondre(["Emma"]);
  coller("Alice\nBruno\nEmma");
  await remplacerLaListe(Classe.gestesDeLaListe());
  egal(questions.length, 1);
  egal(Store.get("eleves").dates.Emma, { entree: "2026-09-01" });
});
bloc("liste d'une nouvelle classe : on demande aussi pour un prénom des deux listes", async () => {
  await relierLaClasse({ liste: ["Alice", "Bruno", "Chloé", "David"] });
  repondre([]);
  coller("Alice\nInès\nJules");
  await remplacerLaListe(Classe.gestesDeLaListe());
  egal(questions.length, 1);
  vrai(questions[0].includes("Alice") && !questions[0].includes("Inès"), questions[0]);
  const { liste, anciens, dates } = Store.get("eleves"),
    [annee, mois, jour] = AUJOURDHUI.split("-"),
    ancienne = `Alice (jusqu'au ${jour}/${mois}/${annee})`;
  egal(liste, ["Alice", "Inès", "Jules"]);
  egal([...anciens].sort(), [ancienne, "Bruno", "Chloé", "David", "Emma"]);
  egal(dates.Alice, { entree: AUJOURDHUI });
  egal(dates[ancienne].sortie, AUJOURDHUI);
  egal((await absents("2026-09-15"))[0], ancienne, "la nouvelle Alice n'était pas absente en septembre");
});
bloc("un ou deux élèves changent dans la liste : ce n'est pas une nouvelle classe, rien à demander", async () => {
  await relierLaClasse({ liste: ["Alice", "Bruno", "Chloé", "David"] });
  repondre([]);
  coller("Alice\nBruno\nChloé\nInès");
  await remplacerLaListe(Classe.gestesDeLaListe());
  egal(questions, []);
  egal(Store.get("eleves").liste, ["Alice", "Bruno", "Chloé", "Inès"]);
});
bloc("liste vide ou abandonnée : rien ne change", async () => {
  await relierLaClasse();
  coller(" \n");
  await remplacerLaListe(Classe.gestesDeLaListe());
  vrai(messages.at(-1).includes("La liste est vide"), messages.at(-1));
  coller();
  await remplacerLaListe(Classe.gestesDeLaListe());
  egal(Store.get("eleves").liste, ["Alice", "Bruno"]);
});

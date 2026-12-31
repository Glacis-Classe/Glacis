// couvre: eleves/copies-de-sauvegarde.js coeur/sauvegardes.js
/* Les sauvegardes et un élève effacé : lesquelles le contiennent encore, les effacer à la demande, et prévenir avant d'en
   restaurer une qui ramène des élèves. Prénoms fictifs. */
import {
  fichiersDuDossier,
  messages,
  poserFichier,
  refuserEcriture,
  relierUnDossier,
  Store,
} from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { Dossier } from "../../src/coeur/stockage.js";
import { effacerLesSauvegardes, sauvegardesQuiContiennent } from "../../src/eleves/copies-de-sauvegarde.js";
import "../../src/eleves/appel.js"; // les endroits où un prénom est rangé
import "../../src/eleves/cantine.js";
import "../../src/resultats/resultats-prenoms.js";

const AVEC_EMMA = "2026-10-30_10-00-00-000_aaaaa",
  SANS_EMMA = "2026-11-06_10-00-00-000_bbbbb",
  DANS_UN_JOUR = "avant-restauration_2026-11-03_10-00-00-000_ccccc",
  ILLISIBLE = "2026-10-23_10-00-00-000_ddddd";

/** Une classe sans Emma, et quatre copies : une où elle est, une sans elle, une où un seul jour la nomme, une incomplète. */
async function classeEtSesCopies() {
  relierUnDossier({
    "reglages/eleves.json": { liste: ["Adam"], horsTirage: [], anciens: ["Zoé"] },
    "suivi/2026-11-05.json": { date: "2026-11-05", absents: ["Adam"] },
  });
  await Store.charger(["eleves"]);
  Dossier.donneesLues = true;
  const poser = (nom, fichiers) => {
    for (const [chemin, valeur] of Object.entries(fichiers)) poserFichier(`sauvegardes/${nom}/${chemin}`, valeur);
    poserFichier(`sauvegardes/${nom}/_sauvegarde.json`, { version: 1, restaurable: true, fichiers: [] });
  };
  poser(AVEC_EMMA, { "reglages/eleves.json": { liste: ["Adam", "Emma"], anciens: ["Zoé", "Lou"] } });
  poser(SANS_EMMA, {
    "reglages/eleves.json": { liste: ["Adam"] },
    "cahier-journal/journees.json": { bilan: "Emma et Adam ont lu." },
  });
  poser(DANS_UN_JOUR, { "suivi/2026-10-01.json": { absents: ["Emma"] } });
  poserFichier(`sauvegardes/${ILLISIBLE}/reglages/eleves.json`, '{"liste":["Emma"');
}
const noms = copies => copies.map(({ nom }) => nom).sort();
/** Les dossiers du dossier « sauvegardes ». */
const presentes = async () => [
  ...new Set(
    (await fichiersDuDossier()).filter(chemin => chemin.startsWith("sauvegardes/")).map(chemin => chemin.split("/")[1])
  ),
];

bloc("les copies qui contiennent un élève : dans sa liste, dans un seul jour, ou incomplètes", async () => {
  await classeEtSesCopies();
  egal(noms(await sauvegardesQuiContiennent("Emma")), [ILLISIBLE, AVEC_EMMA, DANS_UN_JOUR].sort());
  egal(await sauvegardesQuiContiennent("Emmanuelle"), [], "un prénom plus long n'est pas le sien");
});
bloc("une copie qui ne se lit pas est comptée : mieux vaut dire « peut-être » que « non »", async () => {
  await classeEtSesCopies();
  const { lire } = Store;
  Store.lire = async function (chemin, ...suite) {
    if (chemin.includes(SANS_EMMA)) throw new Error("clé USB retirée");
    return lire.call(this, chemin, ...suite);
  };
  const trouvees = noms(await sauvegardesQuiContiennent("Emma"));
  Store.lire = lire;
  vrai(trouvees.includes(SANS_EMMA), trouvees.join());
});
bloc("effacer ces copies : une sauvegarde neuve d'abord, les autres restent", async () => {
  await classeEtSesCopies();
  egal(await effacerLesSauvegardes(await sauvegardesQuiContiennent("Emma")), []);
  const restantes = await presentes();
  egal(restantes.length, 2);
  vrai(restantes.includes(SANS_EMMA), restantes.join());
  egal(await sauvegardesQuiContiennent("Emma"), []);
});
bloc("la sauvegarde neuve ne peut pas se faire : aucune copie n'est effacée", async () => {
  await classeEtSesCopies();
  refuserEcriture(/^sauvegardes\//);
  const avant = await presentes();
  egal(await effacerLesSauvegardes(await sauvegardesQuiContiennent("Emma")), null);
  egal(await presentes(), avant);
  vrai(messages.at(-1).startsWith("Sauvegarde impossible"), messages.at(-1));
});
bloc("une copie qui ne s'efface pas est rendue ; une copie déjà partie, non", async () => {
  await classeEtSesCopies();
  const copies = await sauvegardesQuiContiennent("Emma"),
    { effacer } = Sauvegarde;
  Sauvegarde.effacer = nom =>
    nom === AVEC_EMMA ? Promise.reject(new DOMException("tenu", "NoModificationAllowedError")) : effacer(nom);
  const partie = { nom: "2026-09-04_10-00-00-000_eeeee", date: null, avant: false, depart: null };
  egal(noms(await effacerLesSauvegardes([...copies, partie])), [AVEC_EMMA]);
  Sauvegarde.effacer = effacer;
});
bloc("restaurer une copie qui ramène des élèves : on le dit avant, avec leurs prénoms", async () => {
  await classeEtSesCopies();
  const questions = [];
  Dialogue.confirmer = async question => (questions.push(String(question)), false);
  await Sauvegarde.restaurer(AVEC_EMMA);
  vrai(questions[0].includes("<b>Emma, Lou</b>"), "Zoé, ancienne élève, est toujours connue : " + questions[0]);
  await Sauvegarde.restaurer(SANS_EMMA);
  egal(questions[1].includes("ramène"), false);
  await Sauvegarde.restaurer(ILLISIBLE);
  vrai(questions[2].includes("Remplacer les données actuelles"), "une copie abîmée ne retient pas la question");
});
/** Ce que Glacis demande avant de restaurer cette copie. @param {string} nom */
async function questionPour(nom) {
  let question = "";
  Dialogue.confirmer = async texte => ((question = String(texte)), false);
  await Sauvegarde.restaurer(nom);
  return question;
}
/** Une classe et une seule copie. @param {Record<string, unknown>} classe @param {Record<string, unknown>} copie chemin → contenu */
async function classeEtUneCopie(classe, copie) {
  relierUnDossier(classe);
  await Store.charger(["eleves", "resultats"]);
  Dossier.donneesLues = true;
  for (const [chemin, valeur] of Object.entries(copie)) poserFichier(`sauvegardes/${AVEC_EMMA}/${chemin}`, valeur);
  poserFichier(`sauvegardes/${AVEC_EMMA}/_sauvegarde.json`, { version: 1, restaurable: true, fichiers: [] });
}

bloc("restaurer ramène l'ancienne Emma à la place de la nouvelle : la date d'entrée le trahit", async () => {
  await classeEtUneCopie(
    { "reglages/eleves.json": { liste: ["Adam", "Emma"], dates: { Emma: { entree: "2026-11-10" } } } },
    { "reglages/eleves.json": { liste: ["Adam"], anciens: ["Emma"], dates: { Emma: { entree: "2025-09-01" } } } }
  );
  const question = await questionPour(AVEC_EMMA);
  vrai(question.includes("<b>Emma</b> : c'est peut-être un autre élève"), question);
  egal([question.includes("ne sont plus dans Glacis"), question.includes("Adam")], [false, false]);
});
bloc("restaurer ramène un prénom qui n'est que dans des données, ou laissé de côté : on le dit aussi", async () => {
  const jour = { absents: ["Zoé"], appel: { matin: { absents: ["Zoé"] } } };
  await classeEtUneCopie(
    { "reglages/eleves.json": { liste: ["Adam"], oublies: ["Lou"] }, "suivi/2026-10-02.json": { absents: ["Max"] } },
    {
      "reglages/eleves.json": { liste: ["Adam"], oublies: ["Rose", "Lou"] },
      "suivi/2026-10-01.json": jour,
      "suivi/2026-10-02.json": { absents: ["Max"], rituel: { mot: "Emma" } },
      "resultats/resultats.json": {
        suiviDuClasseur: {
          cle: "a",
          aVerifier: [{ eleve: "Moyenne", lieu: "Lire", excel: "12", dansLaClasse: false }],
        },
      },
    }
  );
  const question = await questionPour(AVEC_EMMA);
  vrai(
    question.includes("<b>Rose, Zoé</b>"),
    "Lou et Max sont encore connus ; « Moyenne » n'est personne : " + question
  );
});
bloc("un mot ailleurs dans la copie n'est pas l'élève : un intervenant, le nom d'une donnée", async () => {
  await classeEtUneCopie(
    { "reglages/eleves.json": { liste: ["Adam"] } },
    {
      "reglages/eleves.json": { liste: ["Adam"], anciens: ["Lucie"] },
      "suivi/2026-10-01.json": { absents: [], appel: { matin: { absents: [], valide: "08:40" } } },
    }
  );
  poserFichier("reglages/emploi-du-temps.json", { jours: { lundi: [{ titre: "Anglais", intervenant: "Lucie" }] } });
  egal(await sauvegardesQuiContiennent("matin"), []);
  egal(await effacerLesSauvegardes(await sauvegardesQuiContiennent("Lucie")), []);
  egal((await Sauvegarde.copies()).length, 1, "la neuve");
  egal(await sauvegardesQuiContiennent("Lucie"), [], "et la neuve ne la contient pas");
});
bloc("accents et majuscules oubliés : la copie est trouvée, sauf si l'autre prénom est celui d'un élève", async () => {
  await classeEtUneCopie(
    { "reglages/eleves.json": { liste: ["Adam", "Léa"] } },
    { "reglages/eleves.json": { liste: ["Adam", "Léa"], anciens: ["Chloé"] } }
  );
  for (const saisie of ["Chloé", "chloe", "CHLOÉ"]) egal((await sauvegardesQuiContiennent(saisie)).length, 1, saisie);
  egal(await sauvegardesQuiContiennent("Lea"), []);
  const saisie = { eleve: "Max", lieu: "Lire", excel: "PA", dansLaClasse: false };
  poserFichier(`sauvegardes/${AVEC_EMMA}/resultats/resultats.json`, {
    suiviDuClasseur: { cle: "a", copies: [], aVerifier: [saisie] },
  });
  egal((await sauvegardesQuiContiennent("Max")).length, 1, "un prénom tapé dans Excel est peut-être le sien");
});
bloc("les journées gardées pour un autre élève ne comptent pas parmi les données de l'élève effacé", async () => {
  await classeEtUneCopie(
    { "reglages/eleves.json": { liste: ["Adam"] } },
    { "suivi/2026-09-14.json": { absents: ["Emma"] }, "suivi/2026-11-05.json": { absents: ["Adam"] } }
  );
  egal((await sauvegardesQuiContiennent("Emma")).length, 1);
  egal((await sauvegardesQuiContiennent("Emma", "2026-09-14")).length, 1);
  egal(await sauvegardesQuiContiennent("Emma", "2026-09-15"), []);
});
bloc("sans dossier relié, il n'y a pas de sauvegardes : aucune erreur", async () => {
  await classeEtSesCopies();
  Store.retablir({ dir: null });
  egal(await sauvegardesQuiContiennent("Emma"), []);
});

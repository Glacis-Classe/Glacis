// couvre: eleves/effacement.js eleves/fichiers-du-dossier.js eleves/prenoms-suivis.js resultats/resultats-prenoms.js resultats/resultats-excel.js
/* Effacer un élève : tout, ou rien. Une classe fictive de trois élèves, son dossier et son vrai classeur Excel ; Bruno est
   effacé, et le dossier doit être celui d'une classe où il n'est jamais venu. Puis les pannes : un tableur qui tient le
   classeur, un fichier qui refuse l'écriture, un jour abîmé, un autre poste qui écrit en même temps.
   Le même parcours, dans la vraie page : tests/eleve_temoin.py. */
import { fichiersDuDossier, lireFichier, poserFichier, refuserEcriture } from "./dossier-en-memoire.mjs";
import {
  dansExcel,
  feuillesDuClasseur,
  photographier,
  relierLaClasse,
  remettre,
  Resultats,
  ResultatsExcel,
  Store,
  verrouiller,
} from "./classeur-de-la-classe.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { FormatDossier } from "../../src/coeur/format-dossier.js";
import { declarerVue, vue } from "../../src/coeur/vues.js";
import { donneesDuPrenom, effacerLesDonnees } from "../../src/eleves/effacement.js";
import { PrenomsSuivis } from "../../src/eleves/prenoms-suivis.js";
import { eleveRetire } from "../../src/eleves/classe-donnees.js";
import { Classe } from "../../src/eleves/classe.js";
import "../../src/eleves/effacer-un-eleve.js"; // écoute « eleve:efface »
import "../../src/eleves/cantine.js";
import "../../src/tableaux/fluence.js";
import "../../src/preparer/plan-de-classe-prenoms.js";

const JOURS = ["2026-09-14", "2026-11-05", "2026-11-12"];

/** Un jour de classe où ces élèves sont absents, en retard, à la cantine, en groupe, remplacés. @param {string[]} noms */
const jourDeClasse = (date, noms) => ({
  date,
  absents: noms,
  appel: {
    matin: { absents: noms, valide: "08:40" },
    apm: null,
    retards: { matin: [], apm: noms },
    motifs: Object.fromEntries(noms.map(nom => [nom, { motif: "Motif donné" }])),
  },
  cantine: { liste: noms },
  groupes: { groupes: [noms], aPlacer: [] },
  remplacements: Object.fromEntries(noms.map(nom => [nom, "Chloé"])),
  rituel: { mot: "Bonjour Bruno" }, // une phrase de l'enseignant : jamais touchée
});
/** Tout ce que le dossier garde de ces élèves, résultats mis à part. @param {string[]} noms */
const donneesDesEleves = noms => ({
  "reglages/eleves.json": {
    liste: noms,
    horsTirage: noms.filter(nom => nom === "Bruno"),
    anciens: [],
    dates: Object.fromEntries(noms.map(nom => [nom, { entree: "2026-09-01" }])),
    niveau: {},
  },
  "reglages/format.json": { formatVersion: FormatDossier.ACTUEL },
  "reglages/tirage.json": { passes: noms, nombre: 1 },
  "reglages/cantine.json": {
    habitudes: { lundi: noms },
    inscriptions: Object.fromEntries(JOURS.map(date => [date, noms])),
  },
  "suivi/fluence.json": { mesures: noms.map(eleve => ({ id: eleve, eleve, mclm: 32 })) },
  "preparer/plans-de-classe.json": {
    plans: [{ id: "p1", nom: "Rangées", meubles: [], regles: [], gauchers: noms }],
    courant: "p1",
    voisins: Object.fromEntries(noms.filter(nom => nom !== "Alice").map(nom => [`Alice|${nom}`, 2])),
  },
  ...Object.fromEntries(JOURS.map(date => [`suivi/${date}.json`, jourDeClasse(date, noms)])),
});
/** Les évaluations de ces élèves. @param {string[]} noms */
const evaluations = noms => ({
  lire: Object.fromEntries(noms.map(nom => [nom, { code: "A", date: "2026-10-01" }])),
});
/** Relie une classe où ces élèves ont des données partout, classeur Excel compris. @param {string[]} noms */
async function classeDe(noms) {
  await relierLaClasse({ evals: evaluations(noms) });
  for (const [chemin, valeur] of Object.entries(donneesDesEleves(noms))) poserFichier(chemin, valeur);
  Store.retablir({ memoire: {}, connus: {} });
  await Store.charger(["eleves", "cal", ...new Set(PrenomsSuivis.sources.map(({ cle }) => cle))]);
  await ResultatsExcel.ecrire(true);
  Resultats.enregistrer(structuredClone(Resultats.donnees())); // les réglages par défaut y sont écrits, comme après une saisie
  if (noms.includes("Bruno")) {
    const donnees = structuredClone(Store.get("eleves"));
    eleveRetire(donnees, "Bruno", "2026-11-13"); // il vient de partir : le classeur le montre encore
    Classe.enregistrer(donnees);
  }
  await Store.vider();
}
/** Le dossier tel qu'il est : chaque fichier JSON lu, sans la trace du classeur (elle change à chaque écriture). */
async function dossierActuel() {
  await Store.vider();
  const lus = {};
  for (const chemin of await fichiersDuDossier()) {
    if (!chemin.endsWith(".json") && !chemin.includes(".conflit-")) continue;
    const contenu = await Store.lire(chemin);
    lus[chemin] = contenu.startsWith("{") ? JSON.parse(contenu) : contenu;
  }
  delete lus["resultats/resultats.json"].suiviDuClasseur;
  return lus;
}
/** Les fichiers qui diffèrent entre deux états du dossier, avec leurs deux contenus. */
const differences = (premier, second) =>
  [...new Set([...Object.keys(premier), ...Object.keys(second)])]
    .map(chemin => [chemin, JSON.stringify(premier[chemin]), JSON.stringify(second[chemin])])
    .filter(([, avant, apres]) => avant !== apres);
/** Efface Bruno ; rend le message de l'échec, ou « ». @param {object} [options] */
async function effacerBruno(options = {}) {
  try {
    await effacerLesDonnees("Bruno", { enregistrerLaListe: donnees => Classe.enregistrer(donnees), ...options });
    return "";
  } catch (erreur) {
    return erreur.message;
  }
}
/** Les prénoms des élèves écrits dans le classeur. */
const elevesDuClasseur = async () => JSON.stringify(await feuillesDuClasseur());

bloc("effacer : le dossier devient celui d'une classe où l'élève n'est jamais venu", async () => {
  await classeDe(["Alice", "Chloé"]);
  const sansBruno = await dossierActuel();
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const trouve = await donneesDuPrenom("Bruno");
  egal(
    trouve.journees.map(({ date }) => date),
    JOURS
  );
  vrai(
    ["Résultats", "Plan de classe", "Fluence", "Cantine", "Tirage au sort"].every(lieu => trouve.lieux.includes(lieu)),
    trouve.lieux.join()
  );
  vrai((await elevesDuClasseur()).includes("Bruno"), "le classeur le connaît");
  egal(await effacerBruno(), "");
  egal(differences(await dossierActuel(), sansBruno), []);
  egal((await elevesDuClasseur()).includes("Bruno"), false, "le classeur aussi l'a oublié");
  egal(await donneesDuPrenom("Bruno"), { lieux: [], journees: [] });
});
bloc("classeur ouvert dans Excel : rien n'est effacé, on dit quoi faire ; fermé, l'effacement réussit", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const avant = await dossierActuel();
  verrouiller(true);
  const message = await effacerBruno();
  vrai(message.includes("fermez-le") && message.includes("Rien n'a été effacé : tout est comme avant."), message);
  egal(differences(await dossierActuel(), avant), []);
  verrouiller(false);
  egal(await effacerBruno(), "");
  egal((await elevesDuClasseur()).includes("Bruno"), false);
});
for (const [quoi, motif] of [
  ["un jour", /^suivi\/2026-11-05/],
  ["les résultats", /^resultats\/resultats\.json/],
  ["le plan de classe", /^preparer\/plans/],
  ["la liste des élèves", /^reglages\/eleves/],
])
  bloc(`écriture refusée pour ${quoi} : tout est remis, dans les fichiers et à l'écran`, async () => {
    await classeDe(["Alice", "Bruno", "Chloé"]);
    const avant = await dossierActuel(),
      ecrireVraiment = Store.ecrire;
    refuserEcriture(motif);
    const message = await effacerBruno();
    vrai(message.includes("Rien n'a été effacé : tout est comme avant."), message);
    Store.ecrire = ecrireVraiment; // le disque a de nouveau de la place
    egal(differences(await dossierActuel(), avant), []);
    egal(JSON.stringify(Store.memoire.eleves), JSON.stringify(avant["reglages/eleves.json"]));
    egal(await effacerBruno(), "", "et l'effacement se relance");
  });
bloc("le dossier disparaît en route : on dit ce qui reste à y remettre, et tout y revient avec lui", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const avant = await dossierActuel(),
    ecrireVraiment = Store.ecrire;
  /** La clé USB est retirée une fois le premier jour réécrit sans Bruno. @param {string} etape */
  const suivre = etape => {
    if (etape.startsWith("Journée 2")) refuserEcriture(/./);
  };
  const message = await effacerBruno({ suivre });
  vrai(!message.includes("tout est comme avant"), message);
  vrai(message.includes("Laissez Glacis ouvert") && message.includes("resultats/resultats.json"), message);
  egal((await lireFichier("suivi/2026-09-14.json")).absents, ["Alice", "Chloé"], "ce fichier-là attend encore");
  Store.ecrire = ecrireVraiment;
  for (const cle of Store.aReprendre) Store.attente.add(cle); // la reprise que Glacis fait seul, un peu plus tard
  egal(differences(await dossierActuel(), avant), []);
});
bloc("un autre poste enregistre la liste des élèves pendant l'effacement : l'élève n'y revient pas", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  let restants = 0;
  /** L'autre poste, qui connaît encore Bruno, corrige la date d'entrée de Chloé. */
  const autrePoste = () => {
    const liste = structuredClone(listeDAvant);
    liste.dates.Chloé = { entree: `2026-09-0${++restants}` };
    poserFichier("reglages/eleves.json", liste);
  };
  const listeDAvant = structuredClone(Store.memoire.eleves);
  egal(await effacerBruno({ suivre: etape => etape.startsWith("Journée 1 ") && !restants && autrePoste() }), "");
  const liste = await lireFichier("reglages/eleves.json");
  egal([JSON.stringify(liste).includes("Bruno"), liste.dates.Chloé], [false, { entree: "2026-09-01" }]);
  // il l'enregistre sans arrêt : on s'arrête, et on le dit
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const enregistrerLaListe = donnees => (autrePoste(), Classe.enregistrer(donnees)),
    message = await effacerBruno({ enregistrerLaListe });
  vrai(message.startsWith("Un autre poste écrit en ce moment"), message);
  vrai((await Store.lire("reglages/eleves.json")).includes("Bruno"));
});
bloc("un élève encore dans la classe ne s'efface pas : il se retire d'abord", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const avant = await dossierActuel();
  try {
    await effacerLesDonnees("Alice", { enregistrerLaListe: donnees => Classe.enregistrer(donnees) });
    vrai(false, "effacée");
  } catch (erreur) {
    vrai(erreur.message.includes("encore dans la classe"), erreur.message);
  }
  egal(differences(await dossierActuel(), avant), []);
});
bloc("un jour abîmé n'empêche rien, et n'est pas remplacé", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const abime = '{"date":"2026-11-05","absents":["Bru';
  poserFichier("suivi/2026-11-05.json", abime);
  Store.retablir({ memoire: { ...Store.memoire }, connus: { ...Store.connus } });
  egal(await effacerBruno(), "");
  egal(await Store.lire("suivi/2026-11-05.json"), abime);
  egal((await lireFichier("suivi/2026-11-12.json")).absents, ["Alice", "Chloé"]);
});
bloc(
  "copies faites quand deux postes ont écrit en même temps : nettoyées, sauf celle que Glacis ne comprend pas",
  async () => {
    await classeDe(["Alice", "Bruno", "Chloé"]);
    const copie = "suivi/2026-11-05.json.conflit-2026-11-05-1012",
      coupee = "suivi/2026-11-12.json.conflit-2026-11-12-0900",
      liste = "reglages/eleves.json.conflit-2026-11-05-1013";
    poserFichier(copie, jourDeClasse("2026-11-05", ["Alice", "Bruno"]));
    poserFichier(coupee, '{"absents":["Bruno"');
    poserFichier(liste, {
      liste: ["Alice", "Bruno"],
      horsTirage: ["Bruno"],
      dates: { Bruno: { entree: "2026-09-01" } },
    });
    egal(await effacerBruno(), "");
    egal(await lireFichier(copie), jourDeClasse("2026-11-05", ["Alice"]));
    egal((await Store.lire(liste)).includes("Bruno"), false);
    egal(await Store.lire(coupee), '{"absents":["Bruno"');
  }
);
bloc("journées d'avant son entrée : elles restent si on le demande (un autre élève du même prénom)", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const copies = ["suivi/2026-09-14.json.conflit-2026-09-14-1012", "suivi/2026-11-05.json.conflit-2026-11-05-1012"];
  for (const copie of copies) poserFichier(copie, jourDeClasse("", ["Bruno"]));
  egal(await effacerBruno({ depuis: "2026-11-05" }), "", "le jour de son entrée est à lui");
  egal((await lireFichier("suivi/2026-09-14.json")).absents, ["Alice", "Bruno", "Chloé"]);
  egal((await lireFichier("suivi/2026-11-05.json")).absents, ["Alice", "Chloé"]);
  egal([(await lireFichier(copies[0])).absents, (await lireFichier(copies[1])).absents], [["Bruno"], []]);
});
bloc("un autre poste enregistre pendant l'effacement : son travail reste, l'élève n'y revient pas", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  let fait = false;
  /** Au premier jour changé, l'autre poste enregistre un jour nouveau où Bruno est absent. @param {string} etape */
  const suivre = etape => {
    if (fait || !etape.startsWith("Journée 1")) return;
    fait = true;
    poserFichier("suivi/2026-11-13.json", { ...jourDeClasse("2026-11-13", ["Bruno", "Chloé"]), note: "Sortie" });
  };
  egal(await effacerBruno({ suivre }), "");
  const jour = await lireFichier("suivi/2026-11-13.json");
  egal([jour.absents, jour.note], [["Chloé"], "Sortie"]);
});
bloc("un nom tapé dans Excel, à vérifier : celui de l'élève s'en va, les autres restent", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const donnees = structuredClone(Resultats.donnees()),
    saisie = eleve => ({ eleve, lieu: "Lire", excel: "12", glacis: "", dansLaClasse: false });
  donnees.suiviDuClasseur.aVerifier = ["Bruno", "Moyenne"].map(saisie);
  Resultats.enregistrer(donnees);
  egal(await effacerBruno(), "");
  const { suiviDuClasseur } = await lireFichier("resultats/resultats.json");
  egal(
    suiviDuClasseur.aVerifier.map(({ eleve }) => eleve),
    ["Moyenne"]
  );
});
bloc("chaque module finit ce qu'il a en cours avant que rien ne change", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const source = PrenomsSuivis.sources.find(({ avant }) => avant),
    { avant } = source,
    vus = [];
  source.avant = async () => {
    vus.push((await Store.lire("reglages/cantine.json")).includes("Bruno"));
    return avant();
  };
  egal(await effacerBruno(), "");
  source.avant = avant;
  egal(vus, [true]);
});
/** Tape ce code pour cet élève dans le classeur, que Glacis relit. @param {string} nom @param {string} code */
async function taperDansExcel(nom, code) {
  await dansExcel(feuilles => {
    for (const ligne of Object.values(feuilles).flat())
      if (ligne?.[0] === nom)
        for (const [rang, valeur] of ligne.entries()) if (/^(A|PA)$/.test(valeur)) ligne[rang] = code;
  });
  await ResultatsExcel.verifier();
  await Store.vider();
}
/** Donne ce code à cet élève dans Glacis (sans code : efface sa note), classeur compris. @param {string} nom @param {string} [code] */
async function noterDansGlacis(nom, code) {
  const donnees = structuredClone(Resultats.donnees());
  if (code) donnees.evals.lire[nom] = { code, date: "2026-10-02" };
  else delete donnees.evals.lire[nom];
  Resultats.enregistrer(donnees);
  await ResultatsExcel.ecrire(true);
  await Store.vider();
}
for (const [quoi, code] of [
  ["remise à « A »", "A"],
  ["effacée", undefined],
])
  bloc(
    `une vieille copie du classeur revient après l'effacement : la note d'une autre, ${quoi}, ne change pas`,
    async () => {
      await classeDe(["Alice", "Bruno", "Chloé"]);
      await taperDansExcel("Chloé", "PA");
      egal(Resultats.donnees().evals.lire.Chloé.code, "PA");
      const vieux = await photographier();
      await noterDansGlacis("Chloé", code); // l'enseignant corrige dans Glacis
      egal(await effacerBruno(), "");
      remettre(vieux);
      await ResultatsExcel.verifier();
      await Store.vider();
      const { evals, suiviDuClasseur } = await lireFichier("resultats/resultats.json");
      egal(evals.lire.Chloé?.code, code);
      egal(
        suiviDuClasseur.aVerifier.map(({ eleve, excel }) => [eleve, excel]),
        [["Chloé", "PA"]],
        "l'autre valeur est à vérifier"
      );
    }
  );
bloc(
  "un effacement qui échoue après le classeur : ce que Glacis savait de ses exemplaires est remis aussi",
  async () => {
    await classeDe(["Alice", "Bruno", "Chloé"]);
    await taperDansExcel("Chloé", "PA");
    const suivi = async () => (await lireFichier("resultats/resultats.json")).suiviDuClasseur,
      avant = await suivi(),
      copie = "resultats/resultats.json.conflit-2026-11-05-1012";
    vrai(Object.keys(avant.copies[0].reprises).length, "Glacis a retenu ce qu'il a repris");
    poserFichier(copie, await lireFichier("resultats/resultats.json"));
    const ecrireVraiment = Store.ecrire;
    refuserEcriture(/^suivi\/2026-11-05/);
    vrai((await effacerBruno()).endsWith("Rien n'a été effacé : tout est comme avant."));
    Store.ecrire = ecrireVraiment;
    await Store.vider();
    egal(await suivi(), avant);
    egal(await effacerBruno(), "");
    egal((await lireFichier(copie)).suiviDuClasseur.copies[0].reprises, {}, "la copie d'un autre poste oublie aussi");
  }
);
bloc("une vieille copie du classeur revient (synchronisation, clé USB) : elle ne ramène pas l'élève", async () => {
  await classeDe(["Alice", "Bruno", "Chloé"]);
  const vieux = await photographier();
  egal(await effacerBruno(), "");
  remettre(vieux);
  await ResultatsExcel.verifier();
  await ResultatsExcel.ecrire(true);
  await Store.vider();
  egal((await Store.lire("resultats/resultats.json")).includes("Bruno"), false);
  egal((await elevesDuClasseur()).includes("Bruno"), false);
});
bloc(
  "une note qu'on vient de taper dans Excel pour lui, ou pour un autre : lue avant l'effacement, celle des autres reste",
  async () => {
    await classeDe(["Alice", "Bruno", "Chloé"]);
    await dansExcel(feuilles => {
      for (const lignes of Object.values(feuilles))
        for (const ligne of lignes)
          for (const [rang, valeur] of (ligne ?? []).entries())
            if (valeur === "A" && ["Bruno", "Chloé"].includes(ligne[0])) ligne[rang] = "PA";
    });
    egal(await effacerBruno(), "");
    const { evals, suiviDuClasseur } = await lireFichier("resultats/resultats.json");
    egal(
      suiviDuClasseur.copies.map(({ reprises, refusees }) => [reprises, refusees]),
      [[{}, {}]],
      "ni son prénom, ni l'empreinte de sa note"
    );
    vrai(suiviDuClasseur.cle, "Glacis reconnaît toujours son classeur");
    egal(
      Object.entries(evals.lire).map(([nom, { code }]) => [nom, code]),
      [
        ["Alice", "A"],
        ["Chloé", "PA"],
      ]
    );
  }
);

bloc("élève effacé : la vue affichée se redessine, une fois que chaque module l'a oublié", () => {
  const ordre = [];
  declarerVue(vue, { rendre: () => ordre.push("dessin") });
  Crochets.sur("eleve:efface", prenom => ordre.push("oubli de " + prenom));
  Crochets.annoncer("eleve:efface", "Bruno");
  egal(ordre, ["oubli de Bruno", "dessin"]);
});

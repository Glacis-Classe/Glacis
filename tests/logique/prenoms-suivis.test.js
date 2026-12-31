// couvre: eleves/prenoms-suivis.js eleves/prenoms-a-rattacher.js resultats/resultats-prenoms.js preparer/plan-de-classe-prenoms.js eleves/classe.js
/* Un prénom modifié suit dans toutes les données qui le portent (résultats, plan de classe, fluence, appel, cantine,
   métiers, groupes, tirage, tous les jours), et les données restées à un prénom sans élève se retrouvent. Le même parcours,
   dans la vraie page et avec un vrai dossier : tests/prenom_modifie.py. Prénoms fictifs. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Crochets } from "../../src/coeur/crochets.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { DEFAUTS, Store } from "../../src/coeur/stockage.js";
import "../../src/coeur/stockage-fichiers.js"; // ajoute à Store lireCle et clesDesJours
import { Prefs } from "../../src/coeur/preferences.js";
import { clesRemplacees, memePrenom, prenomsRemplaces, PrenomsSuivis } from "../../src/eleves/prenoms-suivis.js";
import { Classe } from "../../src/eleves/classe.js";
import { eleveRessemblant, PrenomsARattacher } from "../../src/eleves/prenoms-a-rattacher.js";
import "../../src/eleves/cantine.js";
import "../../src/tableaux/fluence.js";
import { Resultats } from "../../src/resultats/resultats.js";
import { resultatsRemplaces } from "../../src/resultats/resultats-prenoms.js";
import { plansRemplaces } from "../../src/preparer/plan-de-classe-prenoms.js";

/* un message retire son élément après quelques secondes : ces minuteries ne doivent pas retenir le processus de test */
const minuterieAvant = globalThis.setTimeout;
globalThis.setTimeout = (rappel, delai, ...arguments_) => minuterieAvant(rappel, delai, ...arguments_).unref();
const messages = [];
Crochets.sur("message", texte => messages.push(String(texte)));
Resultats.declarerPartie({ excel: { planifier() {}, async verifier() {} } }); // pas de classeur ici

/** Remplace un prénom par un autre. @param {string} ancien @param {string} nouveau */
const remplacer = (ancien, nouveau) => prenom => (prenom === ancien ? nouveau : prenom);

/** Une classe où « Alice » est écrite partout où un prénom peut l'être. */
function classeComplete() {
  // on repart de rien
  messages.length = 0;
  for (const cle of Object.keys(Store.memoire)) delete Store.memoire[cle];
  localStorage.clear();
  // les données de la classe : la liste, les réglages, le suivi, les résultats, les plans
  Object.assign(Store.memoire, {
    eleves: {
      liste: ["Alice", "Bruno", "Chloé"],
      horsTirage: ["Alice"],
      anciens: ["Zoé"],
      niveaux: ["CP", "CE1"],
      niveau: { Alice: "CE1" },
      dates: { Alice: { entree: "2026-09-01" } },
    },
    prefs: { groupes: { taille: 2, exclus: ["Alice"], jamais: [["Alice", "Bruno"]] } },
    tirage: { passes: ["Alice"], nombre: 1 },
    cantine: { habitudes: { lundi: ["Alice", "Bruno"] }, inscriptions: { "2026-11-12": ["Alice"] } },
    metiers: {
      ...structuredClone(DEFAUTS.metiers),
      exclus: ["Alice"],
      semaines: { "2026-11-02": { date: ["Alice"] } },
    },
    fluence: { mesures: [{ id: "m1", eleve: "Alice", mclm: 32 }] },
    resultats: {
      ...structuredClone(DEFAUTS.resultats),
      evals: { lire: { Alice: { code: "A", date: "2026-10-01" }, Bruno: { code: "PA", date: "2026-10-01" } } },
      appr: { 1: { Alice: { generale: "Bon début.", disciplines: {}, positionnements: {}, rappel: null } } },
    },
    plans: {
      plans: [
        {
          id: "p1",
          nom: "Rangées",
          meubles: [{ id: "m1", type: "double", places: ["Alice", null] }],
          regles: [{ type: "separer", eleve: "Bruno", autreEleve: "Alice" }],
          gauchers: ["Alice"],
        },
      ],
      courant: "p1",
      voisins: { "Alice|Bruno": 2 },
    },
  });
  // un jour passé, aujourd'hui et un jour à venir
  for (const date of ["2026-09-14", "2026-11-05", "2026-11-12"])
    Store.memoire["jour:" + date] = {
      date,
      absents: ["Alice"],
      appel: {
        matin: { absents: ["Alice"], valide: "08:40" },
        apm: null,
        retards: { matin: [], apm: ["Alice"] },
        motifs: { Alice: { motif: "Motif donné" } },
      },
      cantine: { liste: ["Alice", "Bruno"] },
      groupes: { groupes: [["Alice", "Bruno"]], aPlacer: ["Chloé"] },
      remplacements: { Alice: "Bruno", Chloé: "Alice" },
      rituel: { mot: "Bonjour Alice" },
    };
}
/** Tout ce que Store garde, sauf les mots écrits par l'enseignant (le rituel du jour n'est pas une liste d'élèves). */
const toutLeStore = () =>
  JSON.stringify(Store.memoire, (cle, valeur) => (cle === "rituel" ? undefined : valeur)).normalize("NFC");
/** Le nombre de fois où un prénom est écrit dans les données. @param {string} prenom */
const occurrences = prenom => toutLeStore().split(`"${prenom}"`).length - 1;

bloc("remplacer un prénom : dans une liste, puis dans un objet rangé par prénom", () => {
  egal(prenomsRemplaces(["Alice", "Bruno"], remplacer("Alice", "Alicia")), ["Alicia", "Bruno"]);
  egal(prenomsRemplaces(["Alice", "Alicia"], remplacer("Alice", "Alicia")), ["Alicia"], "jamais deux fois le même");
  egal(prenomsRemplaces(null, remplacer("Alice", "Alicia")), null, "une liste absente le reste");
  egal(clesRemplacees({ Alice: 1, Bruno: 2 }, remplacer("Alice", "Alicia")), { Bruno: 2, Alicia: 1 });
  egal(clesRemplacees({ Alice: 1, Alicia: 5 }, remplacer("Alice", "Alicia")), { Alicia: 5 }, "l'actuel l'emporte");
  egal(
    clesRemplacees({ Alicia: 5, Alice: 1 }, remplacer("Alice", "Alicia"), (ancien, actuel) => ancien + actuel),
    { Alicia: 6 },
    "ou les deux sont réunis"
  );
});
bloc("élève renommé : plus aucune donnée à l'ancien prénom, rien de perdu, tous les jours compris", async () => {
  classeComplete();
  const avant = occurrences("Alice"),
    couples = toutLeStore().split("Alice|Bruno").length - 1;
  vrai(avant > 30 && couples === 1, "la classe complète porte bien le prénom partout : " + avant);
  await Classe.renommer("Alice", "Maëlle");
  egal(toutLeStore().includes("Alice"), false, "l'ancien prénom n'est plus nulle part");
  egal(occurrences("Maëlle"), avant, "le nouveau est partout où était l'ancien");
  const { memoire } = Store;
  egal(memoire.resultats.evals.lire.Maëlle, { code: "A", date: "2026-10-01" });
  egal(memoire.plans.plans[0].meubles[0].places, ["Maëlle", null]);
  egal(memoire.plans.voisins, { "Bruno|Maëlle": 2 }, "la mémoire des voisins garde ses prénoms dans l'ordre");
  egal(memoire.eleves.niveau, { Maëlle: "CE1" });
  egal(memoire["jour:2026-09-14"].remplacements, { Chloé: "Maëlle", Maëlle: "Bruno" });
  egal(memoire["jour:2026-09-14"].rituel, { mot: "Bonjour Alice" }, "un texte écrit par l'enseignant n'est pas touché");
  egal(messages.at(-1), "« Alice » s'appelle maintenant « Maëlle » partout.");
  egal(PrenomsARattacher.trouves.size, 0);
});
bloc("aller et retour : les données reviennent à l'identique", async () => {
  classeComplete();
  const avant = structuredClone(Store.memoire.resultats);
  await Classe.renommer("Bruno", "Basile");
  await Classe.renommer("Basile", "Bruno");
  egal(Store.memoire.resultats, avant);
});
bloc("effacer un prénom : « personne » à sa place, partout, et rien d'autre ne change", () => {
  const sansAlice = prenom => (prenom === "Alice" ? null : prenom);
  egal(prenomsRemplaces(["Alice", "Bruno"], sansAlice), ["Bruno"]);
  egal(clesRemplacees({ Alice: 1, Bruno: 2 }, sansAlice), { Bruno: 2 });
  classeComplete();
  for (const { changer } of PrenomsSuivis.sources) changer(sansAlice);
  const { memoire } = Store;
  egal(memoire.resultats.evals, { lire: { Bruno: { code: "PA", date: "2026-10-01" } } });
  egal(memoire.plans.plans[0].meubles[0].places, [null, null], "sa place est libre");
  egal([memoire.plans.plans[0].regles, memoire.plans.voisins], [[], {}], "une règle à deux n'a plus de sens seule");
  egal(memoire.prefs.groupes.jamais, [], "ni un couple à séparer");
  egal(memoire.metiers.semaines["2026-11-02"].date, []);
  egal(memoire.fluence.mesures, []);
});
bloc(
  "le même prénom, aux accents et aux majuscules près ; dans un autre alphabet, deux prénoms restent deux prénoms",
  () => {
    const compares = [
      ["Chloé", "chloe", true],
      ["Anne-Lise", "Anne Lise", true],
      ["N'Golo", "N’Golo", true],
      ["Emma B.", "Emma B", true],
      ["Emma", "Emma B.", false],
      ["Мила", "мила", true],
      ["Мила", "Анна", false],
      ["مريم", "سارة", false],
      ["Мила B.", "Анна B.", false],
      ["?", "!", false],
    ];
    for (const [premier, second, pareil] of compares)
      egal(memePrenom(premier, second), pareil, `${premier} et ${second}`);
  }
);
bloc("un changement se remet : ce que le changement avait touché, et seulement cela", () => {
  classeComplete();
  const { resultats } = Store.memoire,
    avant = structuredClone(resultats),
    source = PrenomsSuivis.sources.find(({ cle }) => cle === "resultats"),
    remettre = source.changer(prenom => (prenom === "Alice" ? null : prenom));
  Store.memoire.resultats.note = 3; // changé entre-temps, par l'enseignant ou par un autre poste
  egal(remettre(), true);
  egal(Store.memoire.resultats, { ...avant, note: 3 });
  const deNouveau = source.changer(prenom => (prenom === "Alice" ? null : prenom));
  Store.memoire.resultats.evals = structuredClone(avant.evals); // déjà revenue, par un autre poste
  egal(deNouveau(), true, "une partie déjà comme avant est bien remise");
  egal(Store.memoire.resultats, { ...avant, note: 3 });
  const encore = source.changer(prenom => (prenom === "Alice" ? null : prenom));
  Store.memoire.resultats.evals.lire.Bruno.code = "A"; // dans la partie même qu'il faudrait remettre
  egal(encore(), false, "une partie changée depuis ne se remet pas en écrasant ce travail : on le dit");
  egal(Store.memoire.resultats.evals.lire.Bruno.code, "A");
  egal(
    source.changer(prenom => prenom),
    null,
    "rien à changer, rien à remettre"
  );
});
bloc("deux prénoms modifiés coup sur coup : le second attend la fin du premier", async () => {
  classeComplete();
  await Promise.all([Classe.renommer("Alice", "Alicia"), Classe.renommer("Bruno", "Basile")]);
  egal(Store.memoire.eleves.liste, ["Alicia", "Basile", "Chloé"]);
  egal(Store.memoire.plans.voisins, { "Alicia|Basile": 2 });
  egal(Store.memoire["jour:2026-09-14"].cantine.liste, ["Alicia", "Basile"]);
});
bloc("prénom refusé : déjà dans la classe, ou celui d'un ancien élève (leurs données se mélangeraient)", async () => {
  classeComplete();
  const avant = toutLeStore();
  await Classe.renommer("Alice", " bruno ");
  vrai(messages.at(-1).includes("déjà dans la liste"));
  await Classe.renommer("Alice", "Zoe");
  vrai(messages.at(-1).includes("ancien élève"));
  await Classe.renommer("Alice", "  ");
  egal(toutLeStore(), avant, "rien n'a changé");
});
bloc("mode remplaçant : aucun prénom ne change, pas même dans les données ouvertes au remplaçant", async () => {
  classeComplete();
  const avant = occurrences("Alice");
  ModeRemplacant.noter(true);
  await Classe.renommer("Alice", "Alicia");
  egal((await PrenomsSuivis.sansEleve()).size, 0, "rien n'est lu dans ce qui est fermé");
  ModeRemplacant.noter(false);
  egal([occurrences("Alice"), occurrences("Alicia")], [avant, 0]);
});
bloc("un module en échec n'arrête pas les autres, et l'enseignant sait lequel", async () => {
  classeComplete();
  PrenomsSuivis.declarer({
    lieu: "Module en panne",
    cle: "panne",
    lire: () => {
      throw new Error("illisible");
    },
    remplacer: donnees => donnees,
    ecrire: () => {},
  });
  await Classe.renommer("Alice", "Alicia");
  PrenomsSuivis.sources.pop();
  egal(messages.at(-1), "« Alice » n'a pas pu être changé dans : Module en panne.");
  egal(toutLeStore().includes('"Alice"'), false, "les autres données ont suivi");
});
bloc("renommé avec la 6.1 : le prénom sans élève est trouvé, avec les endroits où il est écrit", async () => {
  classeComplete();
  Store.memoire.eleves.liste[0] = "Alicia"; // ce que laissait la 6.1 : la liste changée, les autres données non
  egal([...(await PrenomsSuivis.sansEleve()).keys()], ["Alice"], "Zoé, ancienne élève, n'est pas proposée");
  const lieux = [...(await PrenomsSuivis.sansEleve()).get("Alice")];
  vrai(
    ["Résultats", "Plan de classe", "Fluence", "Appel", "Cantine"].every(lieu => lieux.includes(lieu)),
    lieux.join()
  );
  vrai(await PrenomsARattacher.chercher(), "une première recherche change la réponse");
  egal(await PrenomsARattacher.chercher(), false, "la même recherche, la même réponse");
  const encadre = String(PrenomsARattacher.html(["Alicia", "Bruno", "Chloé"]));
  vrai(encadre.includes("<option selected>Alicia</option>"), "l'élève au prénom proche est proposé d'avance");
  await Classe.changerPrenom("Alice", "Alicia", "Rattaché.");
  egal(toutLeStore().includes('"Alice"'), false);
  egal(Store.memoire.eleves.liste, ["Alicia", "Bruno", "Chloé"]);
  egal(PrenomsARattacher.trouves.size, 0);
  egal(String(PrenomsARattacher.html(["Alicia"])), "", "plus rien à montrer");
  Store.memoire.eleves.oublies = ["Yanis"];
  Store.memoire["jour:2026-09-14"].absents.push("Yanis");
  await PrenomsARattacher.chercher();
  const replies = String(PrenomsARattacher.html(["Alicia"]));
  egal(replies.includes("reglagesAlerte"), false, "un prénom laissé de côté n'alerte plus");
  vrai(replies.includes("<details") && replies.includes("Yanis"), "mais ses données se retrouvent, repliées");
  egal(replies.includes("data-laisser-de-cote"), false, "déjà laissé de côté : il reste à rattacher ou à effacer");
  Store.memoire["jour:2026-09-14"].absents = [];
  await PrenomsARattacher.chercher();
  const sansDonnee = String(PrenomsARattacher.html(["Alicia"]));
  vrai(
    sansDonnee.includes("Yanis") && sansDonnee.includes("data-effacer"),
    "sans donnée non plus, il ne reste pas caché"
  );
});
bloc("rattacher des résultats à un élève qui en a déjà : réunis, sans rien perdre", () => {
  const appreciation = (generale, extra = {}) => ({ generale, disciplines: {}, positionnements: {}, ...extra });
  const donnees = {
    competences: [],
    evals: {
      lire: { Lea: { code: "NA", date: "2026-09-20" }, Léa: { code: "A", date: "2026-11-03" } },
      ecrire: { Lea: { code: "A", date: "2026-11-04" }, Léa: { code: "NA", date: "2026-10-01" } },
      compter: { Lea: { code: "PA", date: "2026-09-20" } },
    },
    appr: {
      1: {
        Lea: appreciation("Bon début.", {
          disciplines: { francais: "Lit.", maths: "Compte." },
          positionnements: { maths: "2" },
        }),
        Léa: appreciation("Bon début.", { disciplines: { francais: "Écrit." }, positionnements: { maths: "3" } }),
      },
    },
    lsu: { nombrePeriodes: 3 },
  };
  const suite = resultatsRemplaces(donnees, remplacer("Lea", "Léa"));
  egal(suite.evals.lire, { Léa: { code: "A", date: "2026-11-03" } }, "la plus récente des deux");
  egal(suite.evals.ecrire, { Léa: { code: "A", date: "2026-11-04" } });
  egal(suite.evals.compter, { Léa: { code: "PA", date: "2026-09-20" } });
  egal(suite.appr[1], {
    Léa: appreciation("Bon début.", {
      disciplines: { francais: "Lit.\nÉcrit.", maths: "Compte." },
      positionnements: { maths: "3" },
    }),
  });
  egal(suite.lsu, { nombrePeriodes: 3 });
});
bloc("rattacher un plan de classe : l'élève n'est jamais assis deux fois", () => {
  const plan = {
    id: "p",
    meubles: [{ places: ["Lea", "Bruno"] }, { places: ["Léa", null] }],
    gauchers: ["Lea", "Léa"],
  };
  const suite = plansRemplaces(
    { plans: [plan], courant: "p", voisins: { "Bruno|Lea": 2, "Bruno|Léa": 1, "Lea|Léa": 1 } },
    remplacer("Lea", "Léa")
  );
  egal(suite.plans[0].meubles, [{ places: [null, "Bruno"] }, { places: ["Léa", null] }]);
  egal(suite.plans[0].gauchers, ["Léa"]);
  egal(suite.voisins, { "Bruno|Léa": 3 });
});
bloc("l'élève proposé d'avance : seulement si un seul prénom ressemble vraiment", () => {
  const noms = ["Léa", "Bruno", "Alice B.", "Emma", "Emmy"];
  egal(eleveRessemblant("Lea", noms), "Léa");
  egal(eleveRessemblant("Alice", noms), "Alice B.");
  egal(eleveRessemblant("Brunno", noms), "Bruno");
  egal(eleveRessemblant("Chloé", noms), undefined);
  egal(eleveRessemblant("Emmo", noms), undefined, "deux élèves aussi proches : à l'enseignant de choisir");
  egal(eleveRessemblant("Lou", noms), undefined, "un prénom court, deux lettres d'écart : trop loin");
  egal(eleveRessemblant("Alice", []), undefined);
});
bloc("les fichiers des jours : ceux de la mémoire, dans l'ordre, sans les autres données", async () => {
  classeComplete();
  egal(await Store.clesDesJours(), ["jour:2026-09-14", "jour:2026-11-05", "jour:2026-11-12"]);
  vrai(!!Prefs.lire());
});

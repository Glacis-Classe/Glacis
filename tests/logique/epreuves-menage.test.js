// couvre: coeur/sauvegardes-menage.js coeur/sauvegardes.js coeur/sauvegardes-lecture.js
/* Quelles sauvegardes se font, lesquelles partent d'elles-mêmes et quand, et lesquelles ne partent jamais. */
import { Store, allumerGlacis, finDesSuites, messages, photo, surveiller, unDossier } from "./dossier-a-pannes.mjs";
import {
  CLASSE,
  JOUR,
  classeEtHuitSauvegardes,
  finDeLaSauvegardeDuDemarrage,
  nomDuJour,
  poser,
  sauvegarder,
} from "./sauvegardes-posees.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Dialogue } from "../../src/coeur/dialogues.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

/** Les noms des sauvegardes du dossier, entières ou non. */
const nomsPresents = async dossier =>
  new Set(Object.keys(await photo(dossier)).map(chemin => /^sauvegardes\/([^/]+)\//.exec(chemin)?.[1]));
/** Une classe qui a ces copies et rien d'autre. */
async function classeAvec(copies) {
  const dossier = unDossier(CLASSE);
  await allumerGlacis(dossier);
  await finDeLaSauvegardeDuDemarrage();
  dossier.contenu.delete("sauvegardes"); // celle que Glacis vient de faire tout seul
  for (const [nom, sorte] of copies) await poser(dossier, nom, sorte);
  return dossier;
}
/** Une sauvegarde par semaine depuis autant de semaines, la dernière à l'instant : le ménage vient après elle. */
const semaines = combien => Array.from({ length: combien }, (_, rang) => [nomDuJour(7 * rang)]);
/** Les noms qui restent après le ménage, parmi ces copies. */
async function quiReste(copies, ordinaires = semaines(8)) {
  const dossier = await classeAvec([...ordinaires, ...copies]);
  await Sauvegarde.nettoyer();
  const restes = await nomsPresents(dossier);
  return copies.map(([nom]) => nom).filter(nom => restes.has(nom));
}
/** Fait ce geste avec une horloge en avance de tant de jours. */
async function horlogeEnAvance(jours, geste) {
  const vraieHeure = Date.now;
  Date.now = () => vraieHeure() + jours * JOUR;
  try {
    return await geste();
  } finally {
    Date.now = vraieHeure;
  }
}

/** Restaure cette sauvegarde, comme si l'enseignant répondait oui. */
async function restaurerSansDemander(nom) {
  const vraieQuestion = Dialogue.confirmer;
  Dialogue.confirmer = async () => true;
  try {
    return await Sauvegarde.restaurer(nom);
  } finally {
    Dialogue.confirmer = vraieQuestion;
  }
}

/** Ouvre Glacis dans tant de jours et attend sa sauvegarde automatique ; rend les messages. */
const ouvertDansTantDeJours = (dossier, jours) =>
  horlogeEnAvance(jours, async () => {
    egal(await allumerGlacis(dossier), undefined);
    await finDeLaSauvegardeDuDemarrage();
    return messages.join(" | ");
  });

bloc("ménage : une copie « avant… » part au bout de huit semaines, la plus récente jamais", async () => {
  const restauration = jours => nomDuJour(jours, "avant-restauration_");
  egal(
    await quiReste([
      [restauration(400)],
      [restauration(90)],
      [restauration(57)],
      [restauration(55)],
      [restauration(3)],
    ]),
    [restauration(55), restauration(3)]
  );
  egal(
    await quiReste([[restauration(400)], [restauration(90)]]),
    [restauration(90)],
    "toutes anciennes : la dernière reste"
  );
  egal(
    await quiReste([[restauration(300)], [restauration(200)], [restauration(90), "securite"]]),
    [restauration(200), restauration(90)],
    "la dernière ne se restaure pas : la dernière qui se restaure reste aussi"
  );
  const sortes = [
      "avant-conversion-des-noms_2026-08-04_10-40-05",
      "avant-reinitialisation_2026-08-05_10h40",
      restauration(80),
    ],
    plusAnciennes = [
      "avant-conversion-des-noms_2026-07-04_10-40-05",
      "avant-reinitialisation_2026-07-05_10h40",
      restauration(110),
    ];
  egal(
    await quiReste([...plusAnciennes, ...sortes].map(nom => [nom])),
    sortes,
    "restaurer une sauvegarde ancienne en fait deux d'affilée : la seconde ne fait pas partir la première"
  );
});

bloc("un fichier vidé par une coupure : chaque sauvegarde le dit, et la dernière qui l'avait reste", async () => {
  const JOURNEE = "suivi/2026-11-04.json",
    dossier = await classeEtHuitSauvegardes();
  await allumerGlacis(dossier);
  const [derniereEntiere] = await Sauvegarde.liste();
  dossier.poser(JOURNEE, "\0".repeat(64));
  for (let semaine = 0; semaine < 9; semaine++) {
    messages.length = 0;
    egal(await horlogeEnAvance(7 * semaine + 1, () => Sauvegarde.faire()), true);
    vrai(messages[0]?.includes(JOURNEE), `semaine ${semaine} : ${messages}`);
  }
  vrai((await photo(dossier))[`sauvegardes/${derniereEntiere}/${JOURNEE}`], "celle d'avant la coupure est toujours là");
});

bloc("un vieux fichier abîmé ne fait pas perdre le dernier exemplaire d'un autre, abîmé plus tard", async () => {
  const VIEUX = "suivi/2026-09-15.json",
    JOURNEE = "suivi/2026-11-04.json",
    dossier = await classeAvec([]);
  dossier.poser(VIEUX, '{"date": "2026-09'); // abîmé il y a longtemps : aucune sauvegarde ne l'a intact
  for (let semaine = 0; semaine < 10; semaine++) {
    if (semaine === 1) dossier.poser(JOURNEE, "\0".repeat(64));
    egal(await horlogeEnAvance(7 * semaine + 1, () => Sauvegarde.faire()), true);
  }
  const exemplaires = Object.entries(await photo(dossier)).filter(
    ([chemin, texte]) => chemin.startsWith("sauvegardes/") && chemin.endsWith(JOURNEE) && !texte.startsWith("\0")
  );
  egal(exemplaires.length, 1, "la dernière sauvegarde qui a cette journée reste");
});

bloc(
  "sauvegarde : un fichier vide ou à moitié écrit un instant est relu ; jamais rempli, il n'inquiète personne",
  async () => {
    const NEUF = "documents/tableaux/neuf.json",
      ENFIN = "documents/tableaux/enfin.json",
      vraiDossier = await classeAvec([[nomDuJour(7)]]);
    vraiDossier.poser(NEUF, "");
    vraiDossier.poser(ENFIN, '{"pages": [');
    let lectures = 0;
    const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) => {
      if (geste === "lire" && chemin === ENFIN && ++lectures === 2) vraiDossier.poser(ENFIN, '{"pages": []}');
    });
    Store.retablir({ dir: dossier });
    messages.length = 0;
    egal(await Sauvegarde.faire("essai"), true);
    egal(messages, []);
    const { fichiers, illisibles } = JSON.parse((await photo(vraiDossier))["sauvegardes/essai/_sauvegarde.json"]);
    egal([fichiers.some(({ chemin }) => chemin === ENFIN), illisibles], [true, undefined]);
  }
);

bloc("ménage : une horloge en avance n'efface pas des copies récentes", async () => {
  const [avant, plusRecente] = [10, 3].map(jours => nomDuJour(jours, "avant-restauration_")),
    ancienne = nomDuJour(100, "avant-restauration_");
  const dossier = await classeAvec([...semaines(8), [ancienne], [avant], [plusRecente]]);
  for (const jours of [365, 365, 372, 379])
    egal(await horlogeEnAvance(jours, () => Sauvegarde.faire()), true, "une sauvegarde, l'horloge toujours fausse");
  const restent = await nomsPresents(dossier);
  egal(
    [ancienne, avant, plusRecente].map(nom => restent.has(nom)),
    [false, true, true]
  );
  egal(
    await quiReste([[ancienne], [plusRecente]], semaines(7)),
    [ancienne, plusRecente],
    "sept sauvegardes l'ont suivie"
  );
});

bloc("sauvegarde automatique : une dernière sauvegarde datée de l'an prochain ne l'arrête pas", async () => {
  localStorage.clear();
  const derniereSauvegarde = new Date(maintenant().getTime() + 10 * JOUR).toISOString(), // l'horloge avançait ce jour-là
    dossier = unDossier({ ...CLASSE, "reglages/preferences.json": { derniereSauvegarde } });
  await allumerGlacis(dossier);
  await finDeLaSauvegardeDuDemarrage();
  egal((await Sauvegarde.liste()).length, 1, "faite dès l'ouverture");
  vrai(Sauvegarde.age() >= 0 && Sauvegarde.age() < 1, "l'assistant connaît la vraie date");
  Store.set("prefs", { ...Store.get("prefs"), derniereSauvegarde });
  egal(Sauvegarde.age(), null, "une date à venir compte pour aucune");
});

bloc("ménage : un nom sans date lisible n'est jamais effacé, et ne prend pas la place d'une autre", async () => {
  const sansDate = [
    "avant-restauration_a",
    "ma copie de juin",
    "avant-restauration_2026-13-45_10-00-00",
    "2027-11-05_10h00", // une date à venir : l'horloge de l'ordinateur était fausse
    "2026-02-30_10h00",
  ];
  const ordinaires = Array.from({ length: 10 }, (_, rang) => nomDuJour(7 * rang + 1));
  const restes = await quiReste(
    [...sansDate, ...ordinaires, nomDuJour(100, "avant-restauration_")].map(nom => [nom]),
    []
  );
  egal(restes, [...sansDate, ...ordinaires.slice(0, 8), nomDuJour(100, "avant-restauration_")]);
});

bloc("ménage : huit sauvegardes faites à la main dans la semaine ne font pas partir une copie « avant… »", async () => {
  const [premiere, seconde] = [nomDuJour(9, "avant-restauration_"), nomDuJour(8, "avant-restauration_")],
    aLaMain = Array.from({ length: 9 }, (_, rang) => [nomDuJour(rang / 2)]),
    restent = await quiReste([[premiere], [seconde]], aLaMain);
  egal(
    [premiere, seconde].map(nom => restent.includes(nom)),
    [true, true]
  );
});

bloc("ménage : les sauvegardes ordinaires ne partent pas avec le temps, seulement remplacées", async () => {
  const anciennes = Array.from({ length: 8 }, (_, rang) => nomDuJour(200 + 7 * rang));
  egal(
    await quiReste(
      anciennes.map(nom => [nom]),
      []
    ),
    anciennes,
    "après l'été, les huit dernières sont toujours là"
  );
  const departs = (await Sauvegarde.copies()).filter(({ nom }) => anciennes.includes(nom)).map(({ depart }) => depart);
  egal(
    [departs.length, departs.every(depart => depart >= maintenant().getTime() - JOUR)],
    [8, true],
    "aucun départ passé"
  );
  const abimees = Array.from({ length: 9 }, (_, rang) => nomDuJour(rang + 1));
  egal(
    await quiReste([...abimees.map(nom => [nom, "abimee"]), [nomDuJour(20)], [nomDuJour(27)]], []),
    [...abimees.slice(0, 8), nomDuJour(20)],
    "la dernière qui a ce fichier intact reste, même au-delà des huit"
  );
});

bloc(
  "ménage : une copie interrompue attend huit semaines et huit sauvegardes depuis que ce poste l'a vue",
  async () => {
    localStorage.clear();
    const ancienne = nomDuJour(140);
    /** Vue interrompue aujourd'hui, reste-t-elle après tant de jours et tant de sauvegardes, une par semaine ? */
    const resteApres = async (jours, combien, sorte = "interrompue") => {
      localStorage.removeItem("glacis-copies-incompletes");
      const dossier = await classeAvec([...semaines(8), [ancienne, sorte]]);
      await Sauvegarde.nettoyer();
      vrai((await nomsPresents(dossier)).has(ancienne), "la synchronisation l'apporte peut-être, même très ancienne");
      for (let rang = 0; rang < combien; rang++) await poser(dossier, nomDuJour(7 * rang + 1 - jours));
      const { depart } = await horlogeEnAvance(jours, async () =>
        (await Sauvegarde.copies()).find(({ nom }) => nom === ancienne)
      );
      await horlogeEnAvance(jours, () => Sauvegarde.nettoyer());
      const encore = (await nomsPresents(dossier)).has(ancienne);
      vrai(!encore || depart > maintenant().getTime() + jours * JOUR - JOUR, "un départ annoncé n'est jamais passé");
      return encore;
    };
    egal(await resteApres(50, 7), true, "cinquante jours");
    egal(await resteApres(200, 3), true, "deux cents jours, mais trois sauvegardes : l'horloge est peut-être fausse");
    egal(await resteApres(58, 8), false, "personne ne l'apporte plus");
    egal(await resteApres(58, 8, "coupee"), false, "son manifeste est resté à moitié écrit");
  }
);

bloc("ménage : une sauvegarde ancienne arrivée en désordre redevient entière et reste", async () => {
  localStorage.clear();
  const deJuin = nomDuJour(140),
    manifeste = `sauvegardes/${deJuin}/_sauvegarde.json`,
    dossier = await classeAvec([...semaines(8), [deJuin]]),
    texte = (await photo(dossier))[manifeste];
  dossier.retirer(manifeste); // pas encore arrivé sur ce poste
  egal(await Sauvegarde.faire(), true, "la sauvegarde de la semaine");
  dossier.poser(manifeste, texte);
  egal((await Sauvegarde.contenu(deJuin)).length, 3, "elle se relit en entier");
  await Sauvegarde.nettoyer();
  egal(localStorage.getItem("glacis-copies-incompletes"), null, "elle n'est plus suivie");
});

bloc(
  "ménage : une copie qui ne se lit plus, ou pas encore, n'est jamais prise pour une copie interrompue",
  async () => {
    const nom = nomDuJour(140),
      /** Le même dossier, où le manifeste de cette copie ne se lit pas. */
      sansLaLire = dossier =>
        surveiller(dossier, ({ geste, chemin }) =>
          geste.startsWith("ouvrir un fichier") && chemin.startsWith(`sauvegardes/${nom}/_`)
            ? new DOMException("panne d'essai", "NotReadableError")
            : null
        ).dossier;
    /** Deux mois et huit sauvegardes plus tard, la copie est-elle toujours là ? */
    const resteApres = async (premiereFois, seconde) => {
      localStorage.clear();
      const vraiDossier = await classeAvec([...semaines(8), [nom, "interrompue"]]);
      await allumerGlacis(premiereFois(vraiDossier));
      await Sauvegarde.nettoyer();
      for (let rang = 0; rang < 8; rang++) await poser(vraiDossier, nomDuJour(7 * rang + 1 - 60));
      await allumerGlacis(seconde(vraiDossier));
      await finDeLaSauvegardeDuDemarrage();
      await horlogeEnAvance(60, () => Sauvegarde.nettoyer());
      return (await nomsPresents(vraiDossier)).has(nom);
    };
    const tel = dossier => dossier;
    egal(await resteApres(tel, tel), false, "interrompue tout ce temps");
    egal(await resteApres(tel, sansLaLire), true, "elle ne se lit plus");
    egal(await resteApres(sansLaLire, tel), true, "elle se lit pour la première fois");
  }
);

bloc(
  "ménage : ce qui se passe un jour où l'ordinateur se croit en 2020 n'efface rien une fois l'heure remise",
  async () => {
    localStorage.clear();
    const enRoute = nomDuJour(100),
      choisie = nomDuJour(7),
      dossier = await classeAvec([...semaines(8), [nomDuJour(20, "avant-restauration_")], [enRoute, "interrompue"]]),
      presentes = await nomsPresents(dossier);
    egal(await horlogeEnAvance(-2190, () => restaurerSansDemander(choisie)), true, messages.join(" | "));
    egal(await horlogeEnAvance(-2190, () => Sauvegarde.faire()), true); // la synchronisation apporte encore la copie de l'été
    const securite = [...(await nomsPresents(dossier))].find(nom => nom?.startsWith("avant") && !presentes.has(nom));
    vrai(securite, "l'état d'avant la restauration est copié");
    egal(await Sauvegarde.faire(), true, "le même jour, à la bonne heure");
    const restent = await nomsPresents(dossier);
    egal(
      [enRoute, securite].map(nom => restent.has(nom)),
      [true, true]
    );
    await restaurerSansDemander(choisie); // une autre copie de cette sorte : la première n'est plus gardée comme la dernière
    for (const semaine of [1, 2, 3, 4, 5, 6, 7]) await horlogeEnAvance(7 * semaine, () => Sauvegarde.faire());
    egal(
      (await nomsPresents(dossier)).has(securite),
      true,
      "huit semaines, comptées de la dernière sauvegarde d'alors"
    );
  }
);

bloc(
  "copie « avant restauration » : datée d'aujourd'hui, même si d'autres se sont faites un jour où l'horloge avançait",
  async () => {
    const choisie = nomDuJour(7),
      demain = nomDuJour(-300);
    for (const autres of [
      [demain, nomDuJour(-301, "avant-restauration_")],
      [demain, nomDuJour(-301), nomDuJour(1), nomDuJour(14)],
    ]) {
      localStorage.clear();
      const dossier = await classeAvec([choisie, ...autres].map(nom => [nom])),
        presentes = await nomsPresents(dossier);
      egal(await restaurerSansDemander(choisie), true, messages.join(" | "));
      const neuve = [...(await nomsPresents(dossier))].find(nom => nom && !presentes.has(nom));
      egal(neuve.slice(0, 29), nomDuJour(0, "avant-restauration_").slice(0, 29));
    }
  }
);

bloc(
  "ménage : huit sauvegardes en dix jours, puis une horloge en avance d'un an : les copies « avant… » restent",
  async () => {
    const premiere = nomDuJour(10, "avant-restauration_"),
      parJour = Array.from({ length: 8 }, (_, rang) => [nomDuJour(rang + 1)]),
      dossier = await classeAvec([[premiere], [nomDuJour(1, "avant-restauration_")], ...parJour]);
    egal(await horlogeEnAvance(365, () => Sauvegarde.faire()), true);
    vrai((await nomsPresents(dossier)).has(premiere), "elle a dix jours");
  }
);

bloc("ménage : une copie qui ne se lit pas n'est pas touchée", async () => {
  const vraiDossier = unDossier(CLASSE),
    illisible = nomDuJour(90, "avant-restauration_");
  await poser(vraiDossier, illisible);
  for (const [nom] of semaines(8)) await poser(vraiDossier, nom);
  await poser(vraiDossier, nomDuJour(1, "avant-restauration_"));
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) =>
    geste === "lire" && chemin === `sauvegardes/${illisible}/_sauvegarde.json`
      ? new DOMException("panne d'essai", "NotReadableError")
      : null
  );
  await allumerGlacis(dossier);
  await finDeLaSauvegardeDuDemarrage();
  await Sauvegarde.nettoyer();
  vrai((await photo(vraiDossier))[`sauvegardes/${illisible}/_sauvegarde.json`], "elle est toujours là");
});

bloc("copies : toutes, même impossibles à restaurer, avec le jour où chacune partira", async () => {
  localStorage.clear();
  const dossier = unDossier(CLASSE);
  await allumerGlacis(dossier);
  await finDeLaSauvegardeDuDemarrage();
  dossier.contenu.delete("sauvegardes"); // celle que Glacis vient de faire tout seul
  const [recente, ancienne, derniere, interrompue] = [
    nomDuJour(1),
    nomDuJour(8),
    nomDuJour(2, "avant-restauration_"),
    nomDuJour(4),
  ];
  const vieille = nomDuJour(30, "avant-restauration_");
  for (const nom of [recente, ancienne, derniere, vieille, "copie sans date"]) await poser(dossier, nom);
  await poser(dossier, interrompue, "interrompue");
  dossier.poser("sauvegardes/_restauration/_en-cours.json", "{}");
  const parNom = Object.fromEntries((await Sauvegarde.copies()).map(copie => [copie.nom, copie]));
  egal(Object.keys(parNom).sort(), [recente, ancienne, derniere, vieille, "copie sans date", interrompue].sort());
  const dans = nom => parNom[nom].depart && Math.round((parNom[nom].depart - maintenant().getTime()) / JOUR);
  egal([recente, ancienne].map(dans), [55, 48], "une sauvegarde par semaine : remplacée dans huit, sept semaines");
  egal([derniere, vieille, "copie sans date", interrompue].map(dans), [null, 41, null, 56]);
  egal([parNom[vieille].avant, parNom[recente].avant, parNom["copie sans date"].date], [true, false, null]);
  egal(Math.round((maintenant().getTime() - parNom[ancienne].date) / JOUR), 8);
});

bloc("effacer : jamais autre chose qu'une sauvegarde", async () => {
  const dossier = await classeEtHuitSauvegardes(),
    avant = await photo(dossier);
  await allumerGlacis(dossier);
  for (const nom of ["../reglages", "", "_restauration", ".."]) {
    const refus = await Sauvegarde.effacer(nom).catch(erreur => erreur.message);
    egal(refus, "Nom de sauvegarde invalide.", nom);
  }
  egal(Object.keys(await photo(dossier)).length >= Object.keys(avant).length, true);
});

bloc("sauvegarde automatique : le vendredi, et au plus tard sept jours après la dernière", async () => {
  localStorage.clear();
  const recente = { derniereSauvegarde: maintenant().toISOString() }, // rien à sauver au démarrage
    dossier = unDossier({ ...CLASSE, "reglages/preferences.json": recente }),
    VENDREDI = 5,
    heureVraie = Date.now,
    decalage = maintenant().getTime() - heureVraie(); // l'horloge des tests n'est pas celle de l'ordinateur
  await allumerGlacis(dossier);
  await finDesSuites();
  for (const [jour, ecoules, attendu] of [
    [VENDREDI, 2, true],
    [VENDREDI, 0, false],
    [VENDREDI - 1, 2, false],
    [VENDREDI - 1, 7, true],
  ]) {
    dossier.contenu.delete("sauvegardes");
    const instant = new Date(2026, 10, 1 + jour, 16).getTime(); // le 1er novembre 2026 est un dimanche
    Store.set("prefs", {
      ...Store.get("prefs"),
      derniereSauvegarde: new Date(instant - ecoules * JOUR).toISOString(),
    });
    Date.now = () => instant - decalage;
    try {
      await Sauvegarde.auto();
      egal((await Sauvegarde.liste()).length, attendu ? 1 : 0, `jour ${jour}, ${ecoules} jours après la dernière`);
    } finally {
      Date.now = heureVraie;
    }
  }
});

bloc("un fichier tenu attend encore d'être écrit : pas de sauvegarde sans ce travail, et c'est dit", async () => {
  const vraiDossier = await classeEtHuitSauvegardes();
  let tenu = true;
  const { dossier } = surveiller(vraiDossier, ({ change, chemin }) =>
    tenu && change && chemin === "reglages/eleves.json" ? new DOMException("tenu", "NoModificationAllowedError") : null
  );
  await allumerGlacis(dossier);
  await finDesSuites();
  Store.set("eleves", { liste: ["Alice", "Bruno", "Chloé"] });
  egal(await Store.vider(), false);
  egal(await Sauvegarde.faire(), false);
  vrai(messages.at(-1).includes("Des modifications restent à enregistrer"), messages.at(-1));
  tenu = false;
  for (const cle of Store.aReprendre) Store.attente.add(cle); // le nouvel essai, une demi-minute plus tard
  egal(await Sauvegarde.faire(), true);
  const [derniere] = await Sauvegarde.liste(),
    eleves = (await Sauvegarde.contenu(derniere)).find(({ chemin }) => chemin === "reglages/eleves.json");
  egal(JSON.parse(eleves.contenu).liste, ["Alice", "Bruno", "Chloé"]);
});

bloc("sauvegarde ratée : le ménage n'a pas commencé, aucune ancienne copie n'est partie", async () => {
  const vraiDossier = await classeEtHuitSauvegardes();
  await poser(vraiDossier, nomDuJour(70)); // une de plus que ce que le ménage garde
  const { dossier } = surveiller(vraiDossier, ({ change, chemin }) =>
    change && chemin.endsWith("_sauvegarde.json") ? new DOMException("plein", "QuotaExceededError") : undefined
  );
  egal(await sauvegarder(dossier), false);
  egal((await Sauvegarde.liste()).length, 9);
});

bloc(
  "ancienne sauvegarde sans manifeste : un fichier caché du Mac n'y change rien ; sans aucune donnée, refusée",
  async () => {
    const dossier = unDossier(CLASSE),
      [ancienne, vide] = [nomDuJour(60), nomDuJour(70)];
    await poser(dossier, ancienne, "ancienne");
    for (const nom of [ancienne, vide]) dossier.poser(`sauvegardes/${nom}/.DS_Store`, "Bud1");
    await allumerGlacis(dossier);
    egal(
      (await Sauvegarde.contenu(ancienne)).map(({ chemin }) => chemin),
      ["reglages/eleves.json", "reglages/tirage.json", "suivi/2026-11-04.json"]
    );
    dossier.poser(`sauvegardes/${ancienne}/reglages/programme.exe`, "MZ");
    const etranger = await Sauvegarde.contenu(ancienne).catch(erreur => erreur.message);
    egal(etranger, "Chemin de sauvegarde invalide.", "un fichier que Glacis n'écrit pas");
    const refus = await Sauvegarde.contenu(vide).catch(erreur => erreur.message);
    vrai(typeof refus === "string", "restaurée, elle ne changerait rien et Glacis dirait le contraire");
    vrai(!(await Sauvegarde.liste()).includes(vide), "elle n'est pas proposée");
  }
);

bloc("une journée remplie de zéros par une coupure est dite, même si aucune sauvegarde ne l'a eue", async () => {
  localStorage.clear();
  const jour = "suivi/2026-11-03.json",
    vide = "\0".repeat(64);
  for (const copies of [[[nomDuJour(7)]], [[nomDuJour(3, "avant-restauration_"), "securite"]]]) {
    const dossier = await classeAvec(copies);
    dossier.poser(jour, vide);
    messages.length = 0;
    egal(await Sauvegarde.faire(), true);
    vrai(messages.join(" | ").includes(jour), "dit : " + messages);
    const choisie = (await Sauvegarde.liste())[0],
      presentes = await nomsPresents(dossier);
    egal(await restaurerSansDemander(choisie), true);
    const securite = [...(await nomsPresents(dossier))].find(nom => nom && !presentes.has(nom));
    vrai((await Sauvegarde.liste()).includes(securite), "ce fichier n'empêche pas de revenir en arrière");
  }
});

bloc("un fichier vidé à zéro octet est dit si une sauvegarde l'a encore plein", async () => {
  localStorage.clear();
  const jour = "suivi/2026-11-04.json",
    dossier = await classeAvec([[nomDuJour(7)]]);
  dossier.poser(jour, "");
  messages.length = 0;
  egal(await Sauvegarde.faire(), true);
  vrai(messages.join(" | ").includes(jour), "dit : " + messages);
});

bloc(
  "ménage : une sauvegarde ancienne, sans manifeste, peut avoir le dernier exemplaire intact : elle reste",
  async () => {
    localStorage.clear();
    const ancienne = nomDuJour(1),
      dossier = await classeAvec([[ancienne, "ancienne"]]);
    dossier.poser("suivi/2026-11-04.json", '{"abime');
    for (let semaine = 0; semaine < 9; semaine++) await horlogeEnAvance(7 * semaine + 1, () => Sauvegarde.faire());
    vrai((await nomsPresents(dossier)).has(ancienne));
  }
);

bloc("sauvegarde : un fichier à moitié écrit, puis absent un instant, n'arrête pas les autres", async () => {
  localStorage.clear();
  const vraiDossier = await classeAvec([[nomDuJour(7)]]),
    enCours = "documents/tableaux/b.json";
  vraiDossier.poser(enCours, '{"pages": [');
  let lectures = 0;
  const { dossier } = surveiller(vraiDossier, ({ geste, chemin }) =>
    geste === "lire" && chemin === enCours && ++lectures === 2 ? new DOMException("remplacé", "NotFoundError") : null
  );
  Store.retablir({ dir: dossier });
  messages.length = 0;
  egal(await Sauvegarde.faire(), true, messages.join(" | "));
  vrai(lectures >= 2 && messages.join(" | ").includes(enCours), "relu, puis dit : " + messages);
});

bloc(
  "liste des élèves disparue, Glacis ouvert un jour par semaine : une sauvegarde l'a encore quand il le dit",
  async () => {
    const LISTE = "reglages/eleves.json",
      dossier = await classeEtHuitSauvegardes();
    await allumerGlacis(dossier);
    await finDeLaSauvegardeDuDemarrage();
    dossier.retirer(LISTE);
    let dit = "";
    for (let semaine = 1; !dit.includes("Glacis repart de zéro"); semaine++) {
      vrai(semaine < 10, "jamais dit");
      dit = await ouvertDansTantDeJours(dossier, 7 * semaine);
    }
    const intactes = Object.entries(await photo(dossier)).filter(
      ([chemin, texte]) => chemin.startsWith("sauvegardes/") && chemin.endsWith(LISTE) && texte.includes("Alice")
    );
    vrai(intactes.length >= 3, "trois semaines pour la restaurer : " + intactes.length);
  }
);

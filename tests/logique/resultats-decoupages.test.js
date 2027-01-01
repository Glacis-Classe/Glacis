// couvre: resultats/decoupages.js resultats/resultats-prenoms.js resultats/resultats-excel-contenu.js
/* Résultats, les découpages de l'année : deux semestres pour une classe neuve, jamais pour une classe commencée ; changer de
   découpage ne déplace ni ne perd aucun texte, même quand une version plus ancienne de Glacis a écrit entre-temps. Élèves
   fictifs. */
import "./page-vide.mjs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";

import { Dossier, Store } from "../../src/coeur/stockage.js";
import {
  changerDeDecoupage,
  oublierLeDecoupageSuppose,
  textesDesAutresDecoupages,
} from "../../src/resultats/decoupages.js";
import { resultatsRemplaces } from "../../src/resultats/resultats-prenoms.js";
import { Resultats } from "../../src/resultats/resultats.js";
import "../../src/resultats/appreciations.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/resultats-excel-lecture.js";

Dossier.donneesLues = true; // les résultats sont ceux du dossier
Store.connus.resultats = "{}";
Store.noterAVerser = () => {}; // aucun dossier où verser
Store.memoire.eleves = { liste: ["Alice", "Bruno"] };
const VIDE = { competences: [], evals: {}, note: 0, niveaux: null, appr: {}, lsu: {} };
const COMPETENCE = { id: "compter", disc: "maths", lib: "Compter", dom: "", per: [1] };
const texte = (generale, suite = {}) => ({ generale, disciplines: {}, positionnements: {}, ...suite });
/* des résultats tels qu'ils sont dans le dossier */
const poser = donnees => (Store.memoire.resultats = { ...structuredClone(VIDE), ...donnees });
const decoupageDe = donnees => {
  poser(donnees);
  return [Resultats.lsu().nombrePeriodes, Resultats.calque()];
};
/* la copie de travail enregistrée, telle que le poste suivant la lira */
const enregistrer = () => poser(structuredClone(Resultats.donnees()));
const generales = () =>
  Object.fromEntries(
    Object.entries(Resultats.donnees().appr).map(([periode, eleves]) => [periode, eleves.Alice?.generale])
  );
/* changer de découpage et enregistrer, comme la fenêtre des réglages */
const passerA = nombre => {
  changerDeDecoupage(Resultats.donnees(), nombre);
  enregistrer();
};
/* ce que fait une version d'avant : elle ne connaît que les numéros */
const versionDAvant = geste => {
  const donnees = structuredClone(Store.memoire.resultats);
  geste(donnees);
  Store.memoire.resultats = donnees;
};

bloc("une classe neuve commence en deux semestres, montrés partout ; ouvrir l'écran n'écrit rien", () => {
  egal(decoupageDe({}), [2, true]);
  egal(decoupageDe({ niveaux: ["CP"] }), [2, true], "des niveaux choisis ne sont pas encore un résultat");
  egal(Store.memoire.resultats.lsu, {}, "rien n'est écrit");
  egal(
    Resultats.pers().map(periode => [periode.n, periode.periodes]),
    [
      ["S1", [1, 2, 3]],
      ["S2", [4, 5]],
    ]
  );
  Resultats.donnees().competences.push(COMPETENCE);
  enregistrer();
  egal(Store.memoire.resultats.lsu, { nombrePeriodes: 2 }, "écrit avec le premier résultat");
  egal(Resultats.lsu().nombrePeriodes, 2);
});
bloc("une classe commencée garde ses cinq périodes, un choix écrit ne change jamais", () => {
  egal(decoupageDe({ competences: [COMPETENCE] }), [5, false]);
  egal(decoupageDe({ evals: { compter: { Alice: { code: "A", date: "2026-11-05" } } } }), [5, false]);
  egal(decoupageDe({ appr: { 1: { Alice: texte("Bien.") } } }), [5, false]);
  egal(decoupageDe({ lsu: { nombrePeriodes: 5 } }), [5, false], "même sans aucun résultat");
  egal(decoupageDe({ lsu: { nombrePeriodes: 3 }, reglages: { calquer: false } }), [3, false]);
});
bloc("le dossier n'est pas encore là : la classe n'est pas neuve, et rien ne passe pour un choix", () => {
  const relie = Dossier.relie;
  Object.assign(Dossier, { donneesLues: false, relie: () => true });
  try {
    egal(decoupageDe({}), [5, false]);
    Resultats.donnees().competences.push(COMPETENCE);
    const aEnregistrer = structuredClone(Resultats.donnees());
    oublierLeDecoupageSuppose(aEnregistrer, Store.memoire.resultats, true);
    egal(aEnregistrer.lsu, {}, "le dossier dira le sien");
  } finally {
    Object.assign(Dossier, { donneesLues: true, relie });
  }
  egal(decoupageDe({}), [2, true], "le dossier est lu et il est vide : une classe neuve");
});
bloc(
  "le fichier des résultats n'est pas encore connu : les semestres sont supposés, le vrai découpage l'emporte",
  () => {
    delete Store.connus.resultats;
    egal(decoupageDe({}), [2, true]);
    Resultats.donnees().competences.push(COMPETENCE);
    Resultats.appr(1, "Alice", true).generale = "S1";
    Resultats.enregistrer(structuredClone(Resultats.donnees()));
    const suppose = structuredClone(Store.memoire.resultats);
    egal([suppose.lsu, suppose.semestresSupposes], [{}, [COMPETENCE.id]], "rien ne passe pour un choix");
    egal(suppose.reglages.calquer, undefined);
    egal(decoupageDe(suppose), [2, true], "la classe reste en semestres");
    egal(decoupageDe({ ...suppose, reglages: { calquer: false } }), [2, false], "la case décochée le reste");
    Store.connus.resultats = "{}";
    egal(decoupageDe(suppose), [2, true]);
    egal(
      [Resultats.donnees().lsu, Resultats.donnees().semestresSupposes],
      [{ nombrePeriodes: 2 }, undefined],
      "confirmés"
    );
    const venue = { ...COMPETENCE, id: "venue-du-dossier" };
    egal(
      decoupageDe({ ...suppose, competences: [COMPETENCE, venue] })[0],
      5,
      "réunie à une classe commencée sans aucun texte"
    );
    Resultats.enregistrer(structuredClone(Store.memoire.resultats));
    egal(Resultats.lsu().nombrePeriodes, 5, "un enregistrement qui n'a pas lu le découpage ne la confirme pas");
    for (const nombrePeriodes of [3, 5]) {
      egal(decoupageDe({ ...suppose, lsu: { nombrePeriodes } })[0], nombrePeriodes, "le découpage du dossier");
      egal(generales(), { S1: "S1" });
    }
    versionDAvant(donnees => Object.assign(donnees, suppose, { appr: { ...suppose.appr, 2: { Alice: texte("P2") } } }));
    egal([Resultats.lsu().nombrePeriodes, Resultats.appr(2, "Alice").generale], [5, "P2"], "écrit en cinq périodes");
    egal(generales(), { 2: "P2", S1: "S1" });
  }
);
bloc("des réglages enregistrés pendant l'attente du dossier n'écrivent aucun découpage", () => {
  const relie = Dossier.relie;
  Object.assign(Dossier, { donneesLues: false, relie: () => true });
  try {
    poser({});
    Resultats.enregistrer(structuredClone(Resultats.donnees()));
    egal(Store.memoire.resultats.lsu, {});
  } finally {
    Object.assign(Dossier, { donneesLues: true, relie });
  }
  egal(Resultats.lsu().nombrePeriodes, 2, "la copie de travail se refait quand le dossier est lu");
});
bloc("passer en semestres : chaque texte reste dans sa période, et y revient", () => {
  poser({ appr: { 1: { Alice: texte("P1") }, 2: { Alice: texte("P2") }, 4: { Alice: texte("P4") } } });
  passerA(2);
  egal(generales(), { P1: "P1", P2: "P2", P4: "P4" });
  egal(Resultats.appr(2, "Alice"), null, "le texte de P2 n'est pas devenu celui du semestre 2");
  egal(
    textesDesAutresDecoupages(Resultats.donnees(), 1, "Alice", "g"),
    [
      { periode: "P1", texte: "P1" },
      { periode: "P2", texte: "P2" },
    ],
    "à relire sous le semestre 1"
  );
  Resultats.appr("P3", "Bruno", true).disciplines.eps = "Court vite.";
  egal(
    Resultats.discsLsu(1).map(discipline => discipline.k),
    ["eps"],
    "une discipline écrite avant reste à l'écran, même sans compétence"
  );
  delete Resultats.donnees().appr.P3;
  Resultats.appr(1, "Alice", true).generale = "S1";
  enregistrer();
  passerA(5);
  egal(generales(), { 1: "P1", 2: "P2", 4: "P4", S1: "S1" });
  passerA(3);
  passerA(2);
  egal(generales(), { 1: "S1", P1: "P1", P2: "P2", P4: "P4" });
});
bloc("un autre poste écrit en P2 pendant le passage : son texte reste celui de P2", () => {
  poser({ lsu: { nombrePeriodes: 5 }, competences: [COMPETENCE] });
  Resultats.appr(2, "Alice", true).generale = "P2";
  const ailleurs = structuredClone(Resultats.donnees().appr);
  poser({ lsu: { nombrePeriodes: 2 }, competences: [COMPETENCE], appr: ailleurs });
  egal([Resultats.appr(2, "Alice"), Resultats.appr("P2", "Alice").generale], [null, "P2"]);
});
bloc("une version d'avant change le découpage, écrit, efface : rien ne se perd", () => {
  poser({ appr: { 1: { Alice: texte("P1"), Bruno: texte("Bruno P1") } } });
  passerA(2);
  Resultats.appr(1, "Alice", true).generale = "S1";
  enregistrer();
  versionDAvant(donnees => {
    donnees.lsu.nombrePeriodes = 5;
    donnees.appr[2] = { Alice: texte("P2, écrit par l'ancienne") };
  });
  egal(generales(), { 1: "P1", 2: "P2, écrit par l'ancienne", S1: "S1" });
  versionDAvant(donnees => (donnees.appr[1].Bruno = texte("Encore P1")));
  egal(Resultats.appr(1, "Bruno").generale, "Bruno P1\nEncore P1", "deux textes d'une même période : les deux");
});
bloc("un ancien passage en semestres avait caché P3 à P5 : ces textes redeviennent lisibles", () => {
  poser({
    lsu: { nombrePeriodes: 2 },
    appr: { 1: { Alice: texte("un") }, 3: { Alice: texte("trois") }, 5: { Alice: texte("cinq") } },
  });
  egal(generales(), { 1: "un", P3: "trois", P5: "cinq" });
});
bloc("un élève effacé ou renommé l'est dans tous les découpages", () => {
  poser({ appr: { 1: { Alice: texte("P1"), Bruno: texte("P1 de Bruno") } } });
  passerA(2);
  Resultats.appr(1, "Alice", true).generale = "S1";
  const efface = resultatsRemplaces(Resultats.donnees(), prenom => (prenom === "Alice" ? null : prenom));
  vrai(!JSON.stringify(efface.appr).includes("Alice"), "plus aucune trace d'Alice");
  const renomme = resultatsRemplaces(Resultats.donnees(), prenom => (prenom === "Alice" ? "Alix" : prenom));
  egal([renomme.appr.P1.Alix.generale, renomme.appr[1].Alix.generale], ["P1", "S1"]);
});
bloc("au hasard : après n'importe quels changements, chaque texte écrit se retrouve dans sa période", () => {
  const PERIODES = { 5: "P", 3: "T", 2: "S" };
  auHasard(200, ({ hasard, entier, choisir }) => {
    const ecrits = {};
    poser({ lsu: { nombrePeriodes: 5 } });
    for (let geste = 0; geste < 12; geste++) {
      const nombre = Resultats.lsu().nombrePeriodes;
      if (hasard() < 0.4) passerA(choisir([5, 3, 2]));
      else {
        const numero = entier(1, nombre),
          mot = `texte ${geste}`;
        Resultats.appr(numero, "Alice", true).generale = mot;
        ecrits[PERIODES[nombre] + numero] = mot;
        enregistrer();
      }
    }
    const lettre = PERIODES[Resultats.lsu().nombrePeriodes];
    const lus = Object.fromEntries(
      Object.entries(generales()).map(([cle, mot]) => [/^\d/.test(cle) ? lettre + cle : cle, mot])
    );
    egal(Object.entries(lus).sort(), Object.entries(ecrits).sort());
  });
});

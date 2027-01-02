// couvre: resultats/observations.js resultats/evaluations.js resultats/bilan-des-observations.js resultats/resultats-excel-cases.js
/* Résultats : la maternelle s'observe (une date, une phrase), la vie affective se suit par séance, et les notes posées avant restent
   lisibles partout, sans compter dans une réussite. Élèves fictifs. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { Store } from "../../src/coeur/stockage.js";
import { eleves } from "../../src/eleves/eleves-et-appel.js";
import "../../src/resultats/appreciations.js";
import "../../src/resultats/appreciations-ecran.js";
import { bilanDeLEleve, lignesDuBilan } from "../../src/resultats/bilan-de-l-eleve.js";
import "../../src/resultats/bilan-des-observations.js";
import { avecLaNote, avecLObservation, evaluationsReunies, retirerLaNote } from "../../src/resultats/evaluations.js";
import "../../src/resultats/propositions-menu.js";
import "../../src/resultats/resultats-bilan.js";
import "../../src/resultats/resultats-competence.js";
import { contenuDeGlacis } from "../../src/resultats/resultats-excel-contenu.js";
import { feuilleDesObservations, feuillesDesDisciplines } from "../../src/resultats/resultats-excel-feuilles.js";
import { casesDuClasseur, REFUS } from "../../src/resultats/resultats-excel-cases.js";
import "../../src/resultats/resultats-excel.js";
import "../../src/resultats/resultats-notation.js";
import { resultatsRemplaces } from "../../src/resultats/resultats-prenoms.js";
import "../../src/resultats/resultats-saisie.js";
import { Resultats } from "../../src/resultats/resultats.js";

const faux = (condition, message) => vrai(!condition, message);
const note = (code, date = "2026-10-01") => ({ code, date });
const vue = (texte, date = "2027-01-04") => ({ date, texte });
/** Une compétence, et ce qu'elle a de particulier (son niveau, son lien au programme). */
const competence = (id, disc, suite = {}) => ({
  id,
  disc,
  lib: `Compétence ${id}`,
  dom: "",
  prog: "",
  per: [],
  ...suite,
});
/** Le niveau d'une compétence, comme les résultats l'écrivent. */
const auNiveau = niveau => Object.fromEntries([["niv", niveau]]);
/** Une classe de GS et de CP : une compétence de chaque sorte, des notes posées avant, une observation. */
function poserLaClasse() {
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
  Store.memoire.eleves = {
    liste: ["Alice", "Bruno", "Chloé"],
    niveaux: ["GS", "CP"],
    niveau: { Alice: "GS", Bruno: "GS" },
  };
  Store.memoire.resultats = {
    ...{ note: 0, niveaux: null, appr: {}, lsu: { nombrePeriodes: 2 } },
    competences: [
      competence("enGs", "francais", auNiveau("GS")),
      competence("auCp", "francais", auNiveau("CP")),
      competence("corps", "evar", auNiveau("CP")),
    ],
    evals: {
      enGs: { Alice: { code: "", date: "2027-01-04", observation: vue("écrit son prénom") }, Bruno: note("A") },
      auCp: { Chloé: note("PA") },
      corps: { Chloé: note("A") },
    },
  };
  return Resultats.donnees();
}
const par = id => Resultats.competence(id);

bloc("le suivi d'une compétence se déduit de son niveau, sinon de ceux de la classe", () => {
  poserLaClasse();
  egal(
    ["enGs", "auCp", "corps"].map(id => Resultats.modeDe(par(id))),
    ["observation", "note", "seance"]
  );
  egal(Resultats.modeDe(competence("x", "maths", { prog: "ma-no12" })), "note", "liée au CP sans niveau écrit");
  egal(Resultats.modeDe(competence("x", "maths")), "note", "libre, dans une classe qui a aussi un CP");
  Store.memoire.eleves = { ...Store.memoire.eleves, niveaux: ["PS", "MS"] };
  egal(Resultats.modeDe(competence("x", "maths")), "observation", "libre, dans une classe de maternelle");
  egal(Resultats.modeDe(competence("x", "maths", auNiveau("CE1"))), "note");
});

bloc("une note et une observation ne s'effacent pas l'une l'autre", () => {
  const observee = avecLObservation(note("A"), vue("compte jusqu'à 10"));
  egal(observee, { ...note("A"), observation: vue("compte jusqu'à 10") });
  egal(avecLaNote(observee, "PA", "2027-01-05").observation, vue("compte jusqu'à 10"));
  const evaluations = { Alice: observee, Bruno: note("A") };
  retirerLaNote(evaluations, "Alice");
  retirerLaNote(evaluations, "Bruno");
  egal(evaluations, { Alice: { code: "", date: "2027-01-04", observation: vue("compte jusqu'à 10") } });
});

bloc("la fenêtre d'une observation : enregistrer, effacer l'observation puis la note d'avant", () => {
  poserLaClasse();
  vrai(Resultats.changerLObservation("enGs", "Bruno", vue("range du plus petit au plus grand")));
  egal(Resultats.donnees().evals.enGs.Bruno, { ...note("A"), observation: vue("range du plus petit au plus grand") });
  Resultats.changerLObservation("enGs", "Bruno", { effacer: true, date: "", texte: "" });
  egal(Resultats.donnees().evals.enGs.Bruno, note("A"), "la note d'avant reste");
  Resultats.changerLObservation("enGs", "Bruno", { effacer: true, date: "", texte: "" });
  faux("Bruno" in Resultats.donnees().evals.enGs, "plus rien : la case est vide");
});

bloc("les bilans : pas de pourcentage en maternelle ni en vie affective, et les notes d'avant restent lisibles", () => {
  poserLaClasse();
  const discs = ["francais", "evar"].map(cle => Resultats.discInfo(cle)),
    classe = String(Resultats.htmlClasse(eleves(), discs)),
    ligne = eleve => classe.split("<tr>").find(morceau => morceau.includes(`data-vue-eleve="${eleve}"`));
  vrai(ligne("Alice").includes("1 observation") && !ligne("Alice").includes("%"), ligne("Alice"));
  faux(ligne("Bruno").includes("%"), "la note d'avant de Bruno ne compte plus");
  vrai(ligne("Chloé").includes("40 %") && !ligne("Chloé").includes("80 %"), "le CP compte, la vie affective non");
  faux(classe.includes("Vie affective"));
  const alice = String(Resultats.htmlEleve("Alice", discs, false));
  vrai(alice.includes("Observation du 4 janvier 2027 : écrit son prénom"), alice);
  faux(alice.includes("Vie affective"), "rien chez elle : la séance est celle de la classe");
  vrai(String(Resultats.htmlEleve("Chloé", discs, false)).includes("Vie affective"), "sa note d'avant se relit");
  par("corps").seance = "2027-01-05";
  const parCompetence = String(Resultats.htmlComp(discs));
  vrai(parCompetence.includes("Faite le 5 janvier 2027") && parCompetence.includes("Notes posées avant"));
  vrai(parCompetence.includes("Pas encore observés"));
});

bloc("le bilan pour la famille et le menu « Amorces » reprennent la phrase", () => {
  poserLaClasse();
  const texte = lignesDuBilan(bilanDeLEleve("Alice", 1))
    .map(ligne => ligne.texte)
    .join("\n");
  vrai(texte.includes("• Compétence enGs : observation du 4 janvier 2027 : écrit son prénom"), texte);
  const menu = String(Resultats.amorcesHtml("francais", "Alice", 1));
  vrai(menu.startsWith('<optgroup label="Vos observations"><option>écrit son prénom'), menu.slice(0, 120));
  faux(String(Resultats.amorcesHtml("francais", "Chloé", 1)).includes("Vos observations"));
});

bloc("l'écran des appréciations ne donne pas de réussite à ce qui s'observe", () => {
  poserLaClasse();
  /** Ce que dit la discipline à côté de son nom, pour cet élève. */
  const entete = (eleve, cle) => {
    const sansTexte = { generale: "", disciplines: {}, positionnements: {} },
      section = String(Resultats.sectionDisciplineHtml(eleve, Resultats.discInfo(cle), 1, sansTexte));
    return section.match(/<span class="small">([^<]*)</)[1];
  };
  egal(entete("Alice", "francais"), "1 observation");
  egal(entete("Bruno", "francais"), "notes posées avant", "sa note de GS se relit, sans pourcentage");
  egal(entete("Chloé", "francais"), "1 évaluation · réussite 40 %", "au CP, rien ne change");
  egal(entete("Chloé", "evar"), "notes posées avant");
  par("corps").seance = "2027-01-05";
  egal(entete("Chloé", "evar"), "séance faite avec la classe");
  egal(entete("Alice", "maths"), "pas encore évalué");
});

bloc("« A pour tous » n'existe que pour ce qui se note", () => {
  const { competences } = poserLaClasse(),
    ligne = String(Resultats.lignePourTousHtml(competences.slice(0, 2), 0));
  egal(
    [...ligne.matchAll(/data-pour-tous="(\w+)" data-colonne="(\d)"/g)].map(([, id, rang]) => id + rang),
    ["auCp1"]
  );
});

/** Les cases de notes lues dans ce classeur : repère → [valeur, refus]. */
function casesLues(feuilles) {
  const donnees = Resultats.donnees();
  const contexte = {
    ...{ resultats: Resultats, donnees, listeEleves: eleves(), sigles: new Map() },
    ...{ colonneConnue: () => undefined, noterLaColonne: () => {} },
  };
  return Object.fromEntries(
    casesDuClasseur(feuilles, contexte)
      .filter(({ eleve, valeur }) => eleve && valeur)
      .map(({ lieu, eleve, valeur, refus }) => [`${lieu} ${eleve}`, [valeur, refus]])
  );
}
const enLignes = feuille => feuille.lignes.map(ligne => ligne.map(({ valeur }) => valeur));

bloc("le classeur Excel : les observations à lire, jamais relues ; une note neuve en maternelle est à vérifier", () => {
  const donnees = poserLaClasse();
  par("corps").seance = "2027-01-05";
  const [observations] = feuilleDesObservations(Resultats, donnees, eleves());
  egal(enLignes(observations).slice(1), [
    ["Alice", "Français", "Compétence enGs", "4 janvier 2027", "écrit son prénom"],
    ["Toute la classe", "Vie affective", "Compétence corps", "5 janvier 2027", "Séance faite"],
  ]);
  const feuilles = Object.fromEntries(
    [observations, ...feuillesDesDisciplines(Resultats, donnees, eleves())].map(feuille => [
      feuille.nom,
      enLignes(feuille),
    ])
  );
  const inchangees = casesLues(feuilles);
  egal(
    Object.values(inchangees),
    [
      ["A", undefined],
      ["PA", undefined],
      ["A", undefined],
    ],
    "rien à vérifier"
  );
  feuilles["Français"][2][1] = "D"; // Alice, en GS
  feuilles["Vie affective"][3][1] = "A"; // Bruno
  const changees = casesLues(feuilles);
  egal(changees["Français · Compétence enGs Alice"], ["D", REFUS.observee]);
  egal(changees["Vie affective · Compétence corps Bruno"], ["A", REFUS.seance]);
  egal([...contenuDeGlacis(Resultats, donnees, eleves()).values()].length > 0, true);
});

bloc("un prénom corrigé garde l'observation ; deux élèves réunis gardent les deux phrases", () => {
  const donnees = poserLaClasse();
  const corrige = resultatsRemplaces(donnees, prenom => (prenom === "Alice" ? "Aliss" : prenom));
  egal(corrige.evals.enGs.Aliss.observation, vue("écrit son prénom"));
  const reunie = evaluationsReunies(
    { ...note("A", "2026-09-10"), observation: vue("nomme les lettres", "2026-12-01") },
    { code: "", date: "2027-01-04", observation: vue("écrit son prénom") }
  );
  egal(reunie, { ...note("A", "2026-09-10"), observation: vue("écrit son prénom ; nomme les lettres") });
  egal(evaluationsReunies(note("A", "2026-09-10"), note("PA", "2026-11-10")), note("PA", "2026-11-10"));
});

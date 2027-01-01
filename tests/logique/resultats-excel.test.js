// couvre: resultats/resultats-excel.js resultats/resultats-excel-cases.js resultats/resultats-excel-feuilles.js resultats/resultats-excel-lecture.js
// couvre: resultats/resultats-excel-phrases.js resultats/resultats-xlsx.js
/* Résultats et Excel (resultats/resultats-excel.js) : ce que Glacis écrit dans le classeur, puis ce qu'il en relit quand
   l'enseignant l'a modifié. Élèves fictifs ; les feuilles sont de simples tableaux de lignes (pas de fichier .xlsx). */
import "./page-vide.mjs";
import { changerDeDecoupage } from "../../src/resultats/decoupages.js";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { eleves } from "../../src/eleves/eleves-et-appel.js";
import { LSU_LIM, Resultats } from "../../src/resultats/resultats.js";
import "../../src/resultats/reglages-resultats.js";
import "../../src/resultats/resultats-banque.js";
import "../../src/resultats/resultats-bilan.js";
import "../../src/resultats/resultats-competence.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/resultats-organiser.js";
import "../../src/resultats/appreciations-ecran.js";
import "../../src/resultats/appreciations-redaction.js";
import "../../src/resultats/propositions-analyse.js";
import "../../src/resultats/resultats-excel-lecture.js";
import { ResultatsExcel, saisiesEncoreAVerifier, Xlsx } from "../../src/resultats/resultats-excel.js";
import { contenuDeGlacis } from "../../src/resultats/resultats-excel-contenu.js";
import { POURQUOI } from "../../src/resultats/resultats-excel-fusion.js";
import { feuillesSansLignesVides, REFUS } from "../../src/resultats/resultats-excel-cases.js";
import { changementsLus, phraseDeRelecture, phrasesDeLImport } from "../../src/resultats/resultats-excel-phrases.js";
import {
  feuilleDeLaTrace,
  jetonDuRepere,
  suiviDuClasseur,
  traceDuClasseur,
} from "../../src/resultats/resultats-excel-trace.js";
import {
  codesDuClasseur,
  feuilleDAide,
  feuilleDesAppreciations,
  feuilleDesCompetences,
  feuillesDesDisciplines,
} from "../../src/resultats/resultats-excel-feuilles.js";
import { colonneAppreciation, melangeHex } from "../../src/resultats/resultats-xlsx.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/* une case de classeur : sa valeur et son numéro de style */
const caseAvecStyle = (valeur, style) => ({ valeur, style });
const comp = (id, disc, lib, extra = {}) => ({ id, disc, lib, dom: "", prog: "", per: [1], ...extra });
/* pose en mémoire les compétences, les résultats {compétence: {élève: code}} et les réglages du livret */
const grille = (competences, evals = {}, reglages = {}) => {
  Store.memoire.resultats = { competences, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {}, reglages };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [eleve, code] of Object.entries(parEleve))
      Store.memoire.resultats.evals[cid] = {
        ...Store.memoire.resultats.evals[cid],
        [eleve]: { code, date: "2026-11-05" },
      };
  return Resultats.donnees();
};
/* une feuille écrite par Glacis (cases {valeur, style}) devient ce que lireXlsx rend : de simples valeurs */
const valeurs = feuille =>
  feuille.lignes.map(ligne =>
    ligne.map(cellule => (cellule && typeof cellule === "object" ? cellule.valeur : cellule))
  );
/* le classeur complet tel que lireXlsx le rendrait : nom de feuille → lignes */
const classeurLu = () => {
  const donnees = Resultats.donnees(),
    contenu = [...contenuDeGlacis(Resultats, donnees, eleves()).values()],
    { cle } = suiviDuClasseur(donnees),
    feuilles = [
      ...feuillesDesDisciplines(Resultats, donnees, eleves()),
      feuilleDesAppreciations(Resultats, donnees, eleves()),
      feuilleDesCompetences(Resultats, donnees),
      feuilleDAide(Resultats),
      feuilleDeLaTrace({ cle, marque: "poste-1", sigles: [], contenu }),
    ];
  return Object.fromEntries(feuilles.map(feuille => [feuille.nom, valeurs(feuille)]));
};
const sansChangement = bilan =>
  bilan.cases + bilan.comps + bilan.nouv + bilan.appr + bilan.vides.length + bilan.refusees.length === 0;
/* ce que Glacis n'a pas pris, en bref : [élève, dans Excel, pourquoi] */
const refus = bilan => bilan.refusees.map(({ eleve, excel, pourquoi }) => [eleve, excel, pourquoi]);

bloc("noms de colonnes : A, B… Z, AA, AB…", () => {
  egal(
    [0, 1, 25, 26, 27, 51, 52, 701, 702].map(i => Xlsx.colonne(i)),
    ["A", "B", "Z", "AA", "AB", "AZ", "BA", "ZZ", "AAA"]
  );
});
bloc("nom de feuille : sans caractères interdits, 31 signes au plus", () => {
  egal(Xlsx.nomFeuille("Maths [CP] : 1/2 ?*"), "Maths -CP- - 1-2 --");
  egal(Xlsx.nomFeuille("x".repeat(40)).length, 31);
});
bloc("texte protégé dans le XML : & < > et guillemets, case vide sans balise", () => {
  egal(Xlsx.x(`a & b <c> "d"`), "a &amp; b &lt;c&gt; &quot;d&quot;");
  egal(Xlsx.x(null), "");
  egal(Xlsx.caseXml("", "A1"), "");
  egal(Xlsx.caseXml(null, "A1"), "");
  egal(Xlsx.caseXml(12, "B2"), '<c r="B2"><v>12</v></c>');
  egal(Xlsx.caseXml(caseAvecStyle("", 3), "C3"), '<c r="C3" s="3"/>');
  vrai(Xlsx.caseXml(caseAvecStyle("a<b", 1), "D4").includes("a&lt;b"), "texte protégé");
});
bloc("volets figés : rien, lignes, colonnes, les deux", () => {
  egal(Xlsx.vueFigeeXml({}), "");
  vrai(Xlsx.vueFigeeXml({ figer: [1, 0] }).includes('ySplit="1" topLeftCell="A2" activePane="bottomLeft"'), "ligne");
  vrai(Xlsx.vueFigeeXml({ figer: [0, 2] }).includes('xSplit="2" topLeftCell="C1" activePane="topRight"'), "colonne");
  vrai(Xlsx.vueFigeeXml({ figer: [2, 1] }).includes('activePane="bottomRight"'), "les deux");
});
bloc("mélange de deux couleurs : part de la première", () => {
  egal(melangeHex("#ff0000", "#000000", 1), "FF0000");
  egal(melangeHex("#ff0000", "#000000", 0), "000000");
  egal(melangeHex("#ffffff", "#000000", 0.5), "808080");
});
bloc("colonne des appréciations : générale, discipline, ou inconnue", () => {
  egal(colonneAppreciation("Appréciation générale"), "g");
  egal(colonneAppreciation("appreciation GENERALE"), "g");
  egal(colonneAppreciation("Mathématiques"), "maths");
  egal(colonneAppreciation("  questionner  le monde "), "qlm");
  egal(colonneAppreciation("Danse"), null);
  egal(colonneAppreciation(undefined), null);
});
bloc("codes affichés : « dépassé » seulement s'il est réglé, couleurs réglées mélangées", () => {
  grille([], {}, { avecD: false });
  egal(
    codesDuClasseur(Resultats).map(entree => entree.code),
    ["A", "PA", "NA", "Abs"]
  );
  grille([], {}, { avecD: true, couleurs: { A: "#00ff00" } });
  const codes = codesDuClasseur(Resultats);
  egal(
    codes.map(entree => entree.code),
    ["A", "PA", "NA", "D", "Abs"]
  );
  egal(codes[0].fond, melangeHex("#00ff00", "#ffffff", 0.16));
  egal(codes[1].fond, Xlsx.codes[1].fond, "couleur d'origine gardée");
});
bloc("résumé d'une lecture : pluriels et morceaux absents", () => {
  const bilan = (cases, nouv, appr, comps) => ({ cases, nouv, appr, comps });
  egal(changementsLus(bilan(0, 0, 0, 0)), []);
  egal(changementsLus(bilan(1, 0, 1, 0)), ["1 case", "1 appréciation"]);
  egal(changementsLus(bilan(3, 2, 4, 1)), [
    "3 cases",
    "2 nouvelles compétences",
    "4 appréciations",
    "des libellés ou des périodes",
  ]);
});
bloc("ce qu'on dit d'une relecture : rien s'il ne s'est rien passé, des nombres, jamais un prénom ni une note", () => {
  const rien = { cases: 0, nouv: 0, appr: 0, comps: 0, nouvelles: 0 };
  egal(phraseDeRelecture(rien, 0), "");
  egal(phraseDeRelecture({ ...rien, cases: 2 }, 0), "Résultats relus depuis Excel : 2 cases.");
  vrai(/^1 case vidée dans Excel : Glacis garde ce qu'elle contenait/.test(phraseDeRelecture(rien, 1)));
  vrai(/^3 cases vidées .* faites-le dans Glacis\.$/.test(phraseDeRelecture(rien, 3)));
  const uneSaisie = phraseDeRelecture({ ...rien, nouvelles: 1 }, 0);
  vrai(/^1 saisie d'Excel est à vérifier.*bouton « Excel » des Résultats\.$/.test(uneSaisie), uneSaisie);
  vrai(/^2 saisies d'Excel sont à vérifier/.test(phraseDeRelecture({ ...rien, nouvelles: 2 }, 0)));
});
bloc(
  "ce qu'on dit d'un import : ce qui est pris, ce que Glacis garde, ce qui n'efface rien, ce qui n'est pas repris",
  () => {
    const bilan = { cases: 0, nouv: 0, appr: 0, comps: 0, gardees: 0, vides: [], refusees: [] };
    egal(phrasesDeLImport(bilan), ["Rien de nouveau à reprendre."]);
    const phrases = phrasesDeLImport({ ...bilan, cases: 1, gardees: 2, vides: [{}], refusees: [{}, {}] });
    egal(phrases.length, 4);
    egal(phrases[0], "Repris dans Glacis : 1 case.");
    vrai(phrases[1].startsWith("2 cases plus récentes dans Glacis"), phrases[1]);
    vrai(phrases[2].startsWith("1 case vide dans ce classeur : rien n'est effacé."), phrases[2]);
    egal(phrases[3], "2 saisies de ce classeur sont à vérifier : Glacis ne les a pas gardées telles quelles :");
  }
);
bloc("classeur écrit puis relu sans rien changer : aucune différence", () => {
  grille(
    [
      comp("competenceUne", "maths", "Compter jusqu'à 20", { dom: "Nombres", coef: 2 }),
      comp("competenceDeux", "francais", "Lire un mot"),
    ],
    { competenceUne: { Alice: "A", Bruno: "PA" }, competenceDeux: { Chloé: "NA" } }
  );
  Resultats.appr(1, "Alice", true).generale = "Très bon début d'année.";
  const bilan = ResultatsExcel.appliquer(classeurLu());
  vrai(sansChangement(bilan), JSON.stringify(bilan));
  egal(Resultats.codeDe("competenceUne", "Alice"), "A");
});
bloc("une case modifiée dans Excel : A → NA, code en minuscules ; une case vidée n'efface pas la note", () => {
  grille([comp("competenceUne", "maths", "Compter")], { competenceUne: { Alice: "A", Bruno: "PA", Chloé: "NA" } });
  const feuilles = classeurLu(),
    lignes = feuilles["Mathématiques"];
  lignes[2][1] = "NA"; // Alice
  lignes[3][1] = ""; // Bruno : case vidée
  lignes[4][1] = "abs"; // Chloé : en minuscules
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.cases, 2);
  egal(
    bilan.vides.map(({ eleve }) => eleve),
    ["Bruno"]
  );
  egal(Resultats.codeDe("competenceUne", "Alice"), "NA");
  egal(Resultats.codeDe("competenceUne", "Bruno"), "PA");
  egal(Resultats.codeDe("competenceUne", "Chloé"), "Abs");
});
bloc("sigle inconnu : à vérifier, la case ne change pas", () => {
  grille([comp("competenceUne", "maths", "Compter")], { competenceUne: { Alice: "A" } });
  const feuilles = classeurLu();
  feuilles["Mathématiques"][2][1] = "Z9";
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(refus(bilan), [["Alice", "Z9", REFUS.sigle]]);
  egal(bilan.cases, 0);
  egal(Resultats.codeDe("competenceUne", "Alice"), "A");
});
bloc("élève inconnu ou écrit sans accent ni majuscule", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  const feuilles = classeurLu(),
    lignes = feuilles["Mathématiques"];
  lignes[4][0] = "  CHLOE "; // Chloé, autrement écrite
  lignes[4][1] = "A";
  lignes.push(["Inconnu", "A"]);
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(Resultats.codeDe("competenceUne", "Chloé"), "A");
  egal(refus(bilan), [["Inconnu", "A", REFUS.eleve]]);
});
bloc(
  "deux prénoms qui ne diffèrent que par un accent : chacun garde sa ligne, une ligne ambiguë est à vérifier",
  () => {
    Store.memoire.eleves = { liste: ["Léa", "Lea"] };
    grille([comp("competenceUne", "maths", "Compter")], {});
    const feuilles = classeurLu(),
      lignes = feuilles["Mathématiques"];
    lignes[2][1] = "A";
    lignes[3][1] = "NA";
    lignes.push(["LEA", "PA"]);
    const bilan = ResultatsExcel.appliquer(feuilles);
    egal([Resultats.codeDe("competenceUne", "Léa"), Resultats.codeDe("competenceUne", "Lea")], ["A", "NA"]);
    egal(refus(bilan), [["LEA", "PA", REFUS.homonymes]]);
    Store.memoire.eleves = { liste: [...ELEVES] };
  }
);
bloc("colonne ajoutée dans Excel : une compétence créée, pas deux fois", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  const feuilles = classeurLu(),
    lignes = feuilles["Mathématiques"];
  lignes[0].push("Ranger les nombres"); // titre en ligne 1
  lignes[1].push(""); // code vide
  lignes[2].push("PA");
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.nouv, 1);
  const creee = Resultats.donnees().competences.find(competence => competence.lib === "Ranger les nombres");
  vrai(creee, "compétence créée");
  egal(creee.disc, "maths");
  egal(Resultats.codeDe(creee.id, "Alice"), "PA");
  /* relue une seconde fois (la colonne n'a toujours pas de code) : retrouvée par son libellé, pas dupliquée */
  ResultatsExcel.appliquer(feuilles);
  egal(Resultats.donnees().competences.filter(competence => competence.lib === "Ranger les nombres").length, 1);
});
bloc("feuille sans ligne de codes ou vide : ignorée", () => {
  grille([comp("competenceUne", "maths", "Compter")], { competenceUne: { Alice: "A" } });
  const bilan = ResultatsExcel.appliquer(
    feuillesSansLignesVides({
      Notes: [
        ["Élève", "x"],
        ["Alice", "NA"],
      ],
      Vide: [],
      "Lignes vides": [, , ["", "A"]],
    })
  );
  egal(bilan.cases, 0);
  egal(Resultats.codeDe("competenceUne", "Alice"), "A");
});
bloc("feuille Compétences : libellé, domaine, périodes, coefficient relus", () => {
  grille([comp("competenceUne", "maths", "Compter", { dom: "Nombres", per: [1, 2], coef: 1 })], {});
  const feuilles = classeurLu(),
    ligne = feuilles["Compétences"][1];
  ligne[3] = "Calcul";
  ligne[4] = "Compter de 2 en 2";
  ligne[5] = "3, 1, 3, 9"; // 9 n'est pas une période : ignorée ; ordre et doublons réglés
  ligne[7] = "2,5";
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.comps, 4);
  const competence = Resultats.donnees().competences[0];
  egal([competence.dom, competence.lib, competence.per, competence.coef], ["Calcul", "Compter de 2 en 2", [1, 3], 2.5]);
});
bloc("coefficient et périodes : ce qui ne va pas est à vérifier, « 1 » ne change rien par défaut", () => {
  grille([comp("competenceUne", "maths", "Compter", { coef: 3 }), comp("competenceDeux", "maths", "Ranger")], {});
  for (const [ecrit, coefficient, nombreDeRefus] of [
    ["0,05", 3, 1],
    ["101", 3, 1],
    ["abc", 3, 1],
    ["", 3, 0],
    ["0,1", 0.1, 0],
  ]) {
    const feuilles = classeurLu();
    feuilles["Compétences"][1][7] = ecrit;
    const bilan = ResultatsExcel.appliquer(feuilles);
    egal([Resultats.donnees().competences[0].coef, bilan.refusees.length], [coefficient, nombreDeRefus], ecrit);
  }
  const feuilles = classeurLu();
  feuilles["Compétences"][2][5] = 46024; // « 1-2 » tapé dans Excel, devenu une date
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(refus(bilan), [["", "46024", REFUS.periode]]);
  egal(Resultats.donnees().competences[1].per, [1]);
});
bloc("libellé, domaine ou périodes vidés dans Excel : gardés dans Glacis", () => {
  grille([comp("competenceUne", "maths", "Compter", { dom: "Nombres", per: [1, 2] })], {});
  const feuilles = classeurLu();
  Object.assign(feuilles["Compétences"][1], { 3: "", 4: "   ", 5: "" });
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.vides.length, 3);
  const [competence] = Resultats.donnees().competences;
  egal([competence.dom, competence.lib, competence.per], ["Nombres", "Compter", [1, 2]]);
});
bloc(
  "libellé changé en haut de sa colonne, ou dans une feuille « Compétences » aux colonnes déplacées : repris, l'ajout à vérifier",
  () => {
    grille([comp("competenceUne", "maths", "Compter"), comp("competenceDeux", "maths", "Ranger")], {});
    const feuilles = classeurLu();
    feuilles["Mathématiques"][0][1] = "Compter jusqu'à 30";
    for (const ligne of feuilles["Compétences"]) ligne.splice(2, 0, "ma colonne");
    feuilles["Compétences"][2][5] = "Ranger des nombres";
    const bilan = ResultatsExcel.appliquer(feuilles);
    egal([bilan.comps, bilan.refusees.map(({ excel }) => excel)], [2, ["ma colonne", "ma colonne"]]);
    egal(
      Resultats.donnees().competences.map(({ lib, dom }) => [lib, dom]),
      [
        ["Compter jusqu'à 30", ""],
        ["Ranger des nombres", ""],
      ]
    );
  }
);
bloc("feuille Appréciations : générale et par discipline, coupées à la longueur permise", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  const feuilles = classeurLu(),
    lignes = feuilles["Appréciations"],
    entete = lignes[0];
  const colonneMaths = entete.indexOf("Mathématiques");
  vrai(colonneMaths > 2, "colonne des maths présente");
  const alice = lignes.findIndex(ligne => ligne[0] === "Alice");
  lignes[alice][2] = "x".repeat(LSU_LIM.generale + 50);
  lignes[alice][colonneMaths] = "Compte bien.";
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.appr, 2);
  egal(
    bilan.refusees.map(({ excel, pourquoi }) => [excel.length, pourquoi]),
    [[LSU_LIM.generale + 50, POURQUOI.coupee]],
    "le texte entier est gardé à vérifier"
  );
  egal(Resultats.appr(1, "Alice").generale.length, LSU_LIM.generale);
  egal(Resultats.appr(1, "Alice").disciplines.maths, "Compte bien.");
  egal(ResultatsExcel.appliquer(feuilles).appr, 0, "relue à l'identique : rien à signaler");
});
bloc("un classeur écrit en cinq périodes, relu après le passage en semestres : chaque texte va dans sa période", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  Resultats.appr(1, "Alice", true).generale = "Écrit en P1.";
  const feuilles = classeurLu(),
    lignes = feuilles["Appréciations"],
    ligneDe = (eleve, periode) => lignes.find(ligne => ligne[0] === eleve && ligne[1] === periode);
  ligneDe("Alice", "P1")[2] = "Corrigé dans Excel.";
  ligneDe("Bruno", "P1")[2] = "Ajouté dans Excel.";
  changerDeDecoupage(Resultats.donnees(), 2);
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal([bilan.appr, bilan.refusees.length], [2, 0]);
  egal(
    [Resultats.appr("P1", "Alice").generale, Resultats.appr("P1", "Bruno").generale],
    ["Corrigé dans Excel.", "Ajouté dans Excel."]
  );
  egal([Resultats.appr(1, "Alice"), Resultats.appr(1, "Bruno")], [null, null], "le semestre 1 reste vide");
  const ecrites = classeurLu()
    ["Appréciations"].slice(1)
    .map(ligne => ligne[1]);
  egal([...new Set(ecrites)], ["S1"], "le nouveau classeur ne montre que les semestres");
});
bloc(
  "classeur d'une classe déjà en semestres, écrit par une version d'avant : une correction est prise sans histoire",
  () => {
    grille([comp("competenceUne", "maths", "Compter")], {});
    changerDeDecoupage(Resultats.donnees(), 2);
    Resultats.appr(1, "Alice", true).generale = "Avant.";
    Resultats.appr("P1", "Alice", true).disciplines.eps = "Court vite.";
    const feuilles = classeurLu(),
      lignes = feuilles["Appréciations"],
      { cle } = suiviDuClasseur(Resultats.donnees()),
      { valeurs } = traceDuClasseur(feuilles, cle);
    const dansLaTrace = colonne => valeurs.has(jetonDuRepere(cle, `appr|1|${colonne}|Alice`));
    egal([dansLaTrace("g"), dansLaTrace("eps")], [true, false], "le repère d'avant ; un autre découpage n'y est pas");
    egal(lignes[0].includes("EPS"), false, "ni dans les colonnes");
    lignes.find(ligne => ligne[0] === "Alice")[2] = "Corrigé.";
    const bilan = ResultatsExcel.appliquer(feuilles);
    egal([bilan.appr, bilan.refusees.length, Resultats.appr(1, "Alice").generale], [1, 0, "Corrigé."]);
  }
);
bloc("à vérifier : une appréciation refusée reste celle de sa période après un changement de découpage", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  Resultats.appr(1, "Alice", true).generale = "Dans Glacis.";
  const feuilles = classeurLu();
  feuilles["Appréciations"].find(ligne => ligne[0] === "Alice")[2] = "Dans Excel.";
  Resultats.appr(1, "Alice", true).generale = "Changé dans Glacis.";
  const { refusees } = ResultatsExcel.appliquer(feuilles),
    donnees = Resultats.donnees();
  egal([refusees.length, refusees[0].decoupage], [1, "P"]);
  delete refusees[0].decoupage; // comme une version d'avant l'a notée
  donnees.suiviDuClasseur.aVerifier = refusees;
  changerDeDecoupage(donnees, 2);
  Resultats.appr(1, "Alice", true).generale = "Dans Excel.";
  const [saisie] = saisiesEncoreAVerifier(donnees, donnees.suiviDuClasseur.aVerifier);
  egal([saisie.lieu, saisie.glacis], ["Appréciation générale · P1", "Changé dans Glacis."]);
});
bloc(
  "appréciations : période illisible ou hors du livret, élève inconnu, colonne inconnue : à vérifier, rien ne se perd",
  () => {
    grille([], {});
    const bilan = ResultatsExcel.appliquer({
      Appréciations: [
        ["Élève", "Période", "Appréciation générale", "Mes remarques"],
        ["Alice", "", "sans période"],
        ["Alice", "Période 99", "hors livret"],
        ["Inconnu", "Période 1", "bonjour"],
        [null, "Période 1", "sans nom"],
        ["Bruno", "Période 1", "", "une remarque à moi"],
      ],
    });
    egal(bilan.appr, 0);
    egal(refus(bilan), [
      ["Alice", "sans période", REFUS.periode],
      ["Alice", "hors livret", REFUS.periode],
      ["Inconnu", "bonjour", REFUS.eleve],
      ["", "sans nom", REFUS.sansNom],
      ["Bruno", "une remarque à moi", REFUS.colonne],
    ]);
  }
);
bloc("feuilles de classeur : une feuille par discipline qui a des compétences, zone des valeurs", () => {
  grille([comp("competenceUne", "maths", "Compter"), comp("competenceDeux", "maths", "Ranger")], {});
  const feuilles = feuillesDesDisciplines(Resultats, Resultats.donnees(), eleves());
  egal(feuilles.length, 1, "pas de feuille pour les disciplines sans compétence");
  egal(feuilles[0].valeurs, "B3:C5");
  grille([], {});
  egal(feuillesDesDisciplines(Resultats, Resultats.donnees(), eleves()), []);
  grille([comp("competenceUne", "maths", "Compter")], {});
  egal(feuillesDesDisciplines(Resultats, Resultats.donnees(), [])[0].valeurs, "", "classe vide : pas de zone");
});
bloc("classe vide : le classeur se lit sans erreur", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  const feuilles = classeurLu();
  const bilan = ResultatsExcel.appliquer(feuilles);
  vrai(sansChangement(bilan), "rien ne change");
});

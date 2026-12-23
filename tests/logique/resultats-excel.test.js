// couvre: resultats/resultats-excel.js resultats/resultats-excel-lecture.js resultats/resultats-xlsx.js
/* Résultats et Excel (resultats/resultats-excel.js) : ce que Glacis écrit dans le classeur, puis ce qu'il en relit quand
   l'enseignant l'a modifié. Élèves fictifs ; les feuilles sont de simples tableaux de lignes (pas de fichier .xlsx). */
import "./page-vide.mjs";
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
import "../../src/resultats/appreciations-livret.js";
import "../../src/resultats/appreciations-redaction.js";
import "../../src/resultats/propositions-analyse.js";
import "../../src/resultats/resultats-excel-lecture.js";
import { ResultatsExcel, Xlsx } from "../../src/resultats/resultats-excel.js";
import { colonneAppreciation, melangeHex } from "../../src/resultats/resultats-xlsx.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/* une case de classeur : sa valeur et son numéro de style */
const caseAvecStyle = (valeur, style) => ({ valeur, style });
const comp = (id, disc, lib, extra = {}) => ({ id, disc, lib, dom: "", prog: "", per: [1], ...extra });
/* pose en mémoire les compétences, les résultats {compétence: {élève: code}} et les réglages du livret */
const grille = (competences, evals = {}, reglages = {}) => {
  Resultats.donneesEnMemoire = { competences, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {}, reglages };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [eleve, code] of Object.entries(parEleve))
      Resultats.donneesEnMemoire.evals[cid] = {
        ...Resultats.donneesEnMemoire.evals[cid],
        [eleve]: { code, date: "2026-11-05" },
      };
  return Resultats.donneesEnMemoire;
};
/* une feuille écrite par Glacis (cases {valeur, style}) devient ce que lireXlsx rend : de simples valeurs */
const valeurs = feuille =>
  feuille.lignes.map(ligne =>
    ligne.map(cellule => (cellule && typeof cellule === "object" ? cellule.valeur : cellule))
  );
/* le classeur complet tel que lireXlsx le rendrait : nom de feuille → lignes */
const classeurLu = () => {
  const donnees = Resultats.donnees(),
    feuilles = [
      ...ResultatsExcel.feuillesDisc(Resultats, donnees, eleves()),
      ResultatsExcel.feuilleAppr(Resultats, donnees, eleves()),
      ResultatsExcel.feuilleComp(Resultats, donnees),
      ResultatsExcel.feuilleAide(Resultats),
    ];
  return Object.fromEntries(feuilles.map(feuille => [feuille.nom, valeurs(feuille)]));
};
const sansChangement = bilan =>
  bilan.cases + bilan.comps + bilan.nouv + bilan.appr === 0 && !bilan.inconnus.size && !bilan.codes.size;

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
    ResultatsExcel.codes().map(entree => entree.code),
    ["A", "PA", "NA", "Abs"]
  );
  grille([], {}, { avecD: true, couleurs: { A: "#00ff00" } });
  const codes = ResultatsExcel.codes();
  egal(
    codes.map(entree => entree.code),
    ["A", "PA", "NA", "D", "Abs"]
  );
  egal(codes[0].fond, melangeHex("#00ff00", "#ffffff", 0.16));
  egal(codes[1].fond, Xlsx.codes[1].fond, "couleur d'origine gardée");
});
bloc("résumé d'une lecture : pluriels et morceaux absents", () => {
  const bilan = (cases, nouv, appr, comps) => ({ cases, nouv, appr, comps, inconnus: new Set(), codes: new Set() });
  egal(ResultatsExcel.changementsLus(bilan(0, 0, 0, 0)), []);
  egal(ResultatsExcel.changementsLus(bilan(1, 0, 1, 0)), ["1 case", "1 appréciation"]);
  egal(ResultatsExcel.changementsLus(bilan(3, 2, 4, 1)), [
    "3 cases",
    "2 nouvelles compétences",
    "4 appréciations",
    "des libellés ou des périodes",
  ]);
});
bloc("alertes d'une lecture : élèves et codes inconnus, quatre au plus montrés", () => {
  grille([], {});
  const bilan = { inconnus: new Set(["Zoé"]), codes: new Set(["?"]) };
  const alertes = ResultatsExcel.alertesDeLecture(bilan);
  egal(alertes[0], "élève inconnu : Zoé");
  vrai(alertes[1].startsWith("codes non reconnus : ?"), alertes[1]);
  const beaucoup = { inconnus: new Set(["a", "b", "c", "d", "e", "f"]), codes: new Set() };
  egal(ResultatsExcel.alertesDeLecture(beaucoup), ["élèves inconnus : a, b, c, d"]);
  egal(ResultatsExcel.alertesDeLecture({ inconnus: new Set(), codes: new Set() }), []);
});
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
  vrai(sansChangement(bilan), JSON.stringify({ ...bilan, inconnus: [...bilan.inconnus], codes: [...bilan.codes] }));
  egal(Resultats.codeDe("competenceUne", "Alice"), "A");
});
bloc("une case modifiée dans Excel : A → NA, case vidée, code écrit en toutes lettres", () => {
  grille([comp("competenceUne", "maths", "Compter")], { competenceUne: { Alice: "A", Bruno: "PA", Chloé: "NA" } });
  const feuilles = classeurLu(),
    lignes = feuilles["Mathématiques"];
  lignes[2][1] = "NA"; // Alice
  lignes[3][1] = ""; // Bruno : case vidée
  lignes[4][1] = "abs"; // Chloé : en minuscules
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal(bilan.cases, 3);
  egal(Resultats.codeDe("competenceUne", "Alice"), "NA");
  egal(Resultats.codeDe("competenceUne", "Bruno"), "");
  egal(Resultats.codeDe("competenceUne", "Chloé"), "Abs");
});
bloc("code inconnu : noté au bilan, la case ne change pas", () => {
  grille([comp("competenceUne", "maths", "Compter")], { competenceUne: { Alice: "A" } });
  const feuilles = classeurLu();
  feuilles["Mathématiques"][2][1] = "Z9";
  const bilan = ResultatsExcel.appliquer(feuilles);
  egal([...bilan.codes], ["Z9"]);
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
  egal([...bilan.inconnus], ["Inconnu"]);
});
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
  const bilan = ResultatsExcel.appliquer({
    Notes: [
      ["Élève", "x"],
      ["Alice", "NA"],
    ],
    Vide: [],
    Rien: null,
  });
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
bloc("coefficient : seulement de 0,1 à 100, 1 par défaut", () => {
  const competence = { coef: 3 };
  egal(ResultatsExcel.relireCoefficient(competence, [0, 0, 0, 0, 0, 0, 0, "0,05"]), 0);
  egal(ResultatsExcel.relireCoefficient(competence, [0, 0, 0, 0, 0, 0, 0, "101"]), 0);
  egal(ResultatsExcel.relireCoefficient(competence, [0, 0, 0, 0, 0, 0, 0, "abc"]), 0);
  egal(ResultatsExcel.relireCoefficient(competence, [0, 0, 0, 0, 0, 0, 0, ""]), 0);
  egal(competence.coef, 3, "inchangé");
  egal(ResultatsExcel.relireCoefficient(competence, [0, 0, 0, 0, 0, 0, 0, "0,1"]), 1);
  egal(competence.coef, 0.1);
  egal(
    ResultatsExcel.relireCoefficient({}, [0, 0, 0, 0, 0, 0, 0, "1"]),
    0,
    "1 = valeur par défaut : pas un changement"
  );
});
bloc("libellé vidé dans Excel : l'ancien est gardé", () => {
  const competence = { lib: "Compter", dom: "", per: [1] };
  egal(ResultatsExcel.relireCompetence(competence, ["competenceUne", "", "", "", "   ", "1"]), 0);
  egal(competence.lib, "Compter");
});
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
  egal(Resultats.appr(1, "Alice").generale.length, LSU_LIM.generale);
  egal(Resultats.appr(1, "Alice").disciplines.maths, "Compte bien.");
  egal(ResultatsExcel.appliquer(feuilles).appr, 0, "relue à l'identique : rien à signaler");
});
bloc("appréciations : période illisible ou hors du livret ignorée, élève inconnu noté", () => {
  grille([], {});
  const bilan = ResultatsExcel.appliquer({
    Appréciations: [
      ["Élève", "Période", "Appréciation générale"],
      ["Alice", "", "sans période"],
      ["Alice", "Période 99", "hors livret"],
      ["Inconnu", "Période 1", "bonjour"],
      [null, "Période 1", "sans nom"],
    ],
  });
  egal(bilan.appr, 0);
  egal([...bilan.inconnus], ["Inconnu"]);
});
bloc("feuilles de classeur : une feuille par discipline qui a des compétences, zone des valeurs", () => {
  grille([comp("competenceUne", "maths", "Compter"), comp("competenceDeux", "maths", "Ranger")], {});
  const feuilles = ResultatsExcel.feuillesDisc(Resultats, Resultats.donnees(), eleves());
  egal(feuilles.length, 1, "pas de feuille pour les disciplines sans compétence");
  egal(feuilles[0].valeurs, "B3:C5");
  grille([], {});
  egal(ResultatsExcel.feuillesDisc(Resultats, Resultats.donnees(), eleves()), []);
  grille([comp("competenceUne", "maths", "Compter")], {});
  egal(ResultatsExcel.feuillesDisc(Resultats, Resultats.donnees(), [])[0].valeurs, "", "classe vide : pas de zone");
});
bloc("classe vide : le classeur se lit sans erreur", () => {
  grille([comp("competenceUne", "maths", "Compter")], {});
  const feuilles = classeurLu();
  const bilan = ResultatsExcel.appliquer(feuilles);
  vrai(sansChangement(bilan), "rien ne change");
});

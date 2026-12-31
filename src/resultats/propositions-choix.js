/* Résultats · propositions : choisir ce qui convient à un élève. Le positionnement et la réussite que suivent les phrases, les mots
   d'une discipline (« en français », « en langage » en maternelle, « en anglais » ou la langue réglée), les phrases d'ensemble que
   la grille ne dément pas, et le conseil d'un brouillon.
   Couche : fonctions (resultats/). Emploie coeur/ (stockage), eleves/ (le niveau d'un élève), Resultats (la grille, les réglages),
     l'index des attendus, propositions-amorces.js (les textes) et propositions-themes.js (les conseils par attendu).
   Données : lit la grille (Resultats) et les niveaux de la classe (« eleves ») ; n'écrit rien.
   Accroches : aucune ; propositions-menu.js (les amorces) et propositions-analyse.js (le brouillon) appellent ses fonctions.
   Pourquoi ainsi : le niveau vient d'abord des compétences évaluées, car un élève de CE2 peut travailler un attendu du CE1 ;
     chaque phrase et chaque conseil suit un attendu, jamais seulement une discipline ou un niveau. */
import { Store } from "../coeur/stockage.js";
import { niveauDe } from "../eleves/eleves-et-appel.js";
import { PROG_PAR_ID } from "./programme-cp.js";
import { CONSEILS_NEUTRES, DISC_EN, DISC_EN_MATERNELLE, LANGUES } from "./propositions-amorces.js";
import { aUnBrouillon } from "./propositions-nommer.js";
import { attendusFragiles } from "./propositions-points.js";
import { codeReussi, conseilsDesThemes } from "./propositions-themes.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./propositions-points.js").PointDuBilan} PointDuBilan */
/** @typedef {import("./propositions-points.js").Evaluee} Evaluee */

/** Le niveau le plus fréquent d'une liste de compétences, écrit avec elles ou donné par l'attendu auquel elles sont liées
 *  (à égalité, le premier rencontré) ; vide si aucune n'en a.
 *  @param {Competence[]} competences @returns {string} */
function niveauDominant(competences) {
  /** @type {Map<string, number>} */
  const comptes = new Map();
  for (const competence of competences) {
    const niveau = competence.niv || PROG_PAR_ID[competence.prog || ""]?.n;
    if (niveau) comptes.set(niveau, (comptes.get(niveau) || 0) + 1);
  }
  return [...comptes].sort((premier, second) => second[1] - premier[1])[0]?.[0] || "";
}

/** Vrai si les phrases d'un élève sont celles de la maternelle, dont les disciplines ont un autre nom : d'après les compétences
 *  évaluées, sinon d'après son niveau quand la classe a des niveaux choisis.
 *  @param {string} eleve @param {Competence[]} evaluees @returns {boolean} */
function enMaternelle(eleve, evaluees) {
  const deLaClasse = Store.get("eleves").niveaux?.length ? niveauDe(eleve) : "";
  return ["PS", "MS", "GS"].includes(niveauDominant(evaluees) || deLaClasse);
}

/** Les compétences d'une liste où l'élève a reçu un code (ni vide ni absent), avec ce code. Un « dépassé » reçu avant que
 *  l'enseignant ne retire ce code de la notation vaut « atteint ».
 *  @param {Competence[]} competences @param {string} eleve @returns {Evaluee[]} */
function competencesEvaluees(competences, eleve) {
  const { avecD } = Resultats.reg();
  return competences
    .map(competence => ({ competence, code: Resultats.codeDe(competence.id, eleve) }))
    .filter(({ code }) => code && code !== "Abs")
    .map(({ competence, code }) => ({ competence, code: code === "D" && !avecD ? "A" : code }));
}

/** Le positionnement que suivent les phrases d'une discipline : celui du livret (choisi ou calculé) ; « non évalué » ne dit
 *  rien de la réussite, le positionnement calculé le remplace.
 *  @param {string} eleve @param {string} discipline @param {number} i la période du livret @returns {string} */
function positionDesPhrases(eleve, discipline, i) {
  const retenu = Resultats.positionnementRetenu(eleve, discipline, i);
  return retenu === "NE" ? Resultats.positionnementCalcule(eleve, discipline, i) : retenu;
}

/** La réussite que suivent les phrases d'une discipline : la réussite calculée, sauf si l'enseignant a choisi un autre
 *  positionnement ; c'est alors la valeur de ce positionnement (« non atteint » : 0).
 *  @param {string} eleve @param {string} discipline @param {number} i @param {BilanDeResultats} bilan @returns {number} */
function reussiteSuivie(eleve, discipline, i, bilan) {
  const position = positionDesPhrases(eleve, discipline, i);
  return position === bilan.positionnement ? bilan.pourcentage : Resultats.reg().valeurs[position] / 100;
}

/** Les disciplines dont parle l'appréciation générale : celles du livret pour la période, sauf celles dont Glacis n'écrit pas le
 *  brouillon. Elles n'y comptent pas non plus : le texte jugerait l'élève sans dire à cause de quoi.
 *  @param {number} i la période du livret @returns {import("./resultats.js").DisciplineDeResultats[]} */
const disciplinesDeLaGenerale = i => Resultats.discsLsu(i).filter(discipline => aUnBrouillon(discipline.k));

/** Le bilan que suit l'appréciation générale : celui des évaluations de ses disciplines (disciplinesDeLaGenerale), sauf si l'enseignant a
 *  choisi des positionnements ; chaque discipline compte alors pour ce qu'il a choisi, selon son nombre d'évaluations.
 *  Sans cela, la générale féliciterait un élève que le livret dit en difficulté.
 *  @param {string} eleve @param {number} i la période du livret @returns {BilanDeResultats | null} */
function bilanSuivi(eleve, i) {
  const disciplines = disciplinesDeLaGenerale(i).map(discipline => ({
      cle: discipline.k,
      competences: Resultats.compsLsu(discipline.k, i),
    })),
    calcule = Resultats.bilanDe(
      eleve,
      disciplines.flatMap(({ competences }) => competences)
    );
  let somme = 0,
    choisi = false;
  for (const { cle, competences } of disciplines) {
    const bilan = Resultats.bilanDe(eleve, competences);
    if (!bilan) continue;
    const reussite = reussiteSuivie(eleve, cle, i, bilan);
    choisi ||= reussite !== bilan.pourcentage;
    somme += reussite * bilan.n;
  }
  if (!calcule || !choisi) return calcule;
  const pourcentage = somme / calcule.n;
  return { ...calcule, pourcentage, positionnement: Resultats.niveau(pourcentage) };
}

/** La langue vivante de la classe, dans une phrase : « en anglais » (Réglages des résultats). @returns {string} */
function enLangueDeLaClasse() {
  return (LANGUES[Resultats.reg().langue || ""] || LANGUES.plusieurs).dansUnePhrase;
}

/** « en français », « en langage » en maternelle, « en anglais » ou la langue réglée pour la langue vivante.
 *  @param {string} discipline @param {boolean} maternelle @returns {string} */
function enDiscipline(discipline, maternelle) {
  if (discipline === "anglais") return enLangueDeLaClasse();
  return (maternelle && DISC_EN_MATERNELLE[discipline]) || DISC_EN[discipline] || "";
}

/** Ce qu'une phrase d'ensemble affirme parfois, et ce que la grille doit montrer pour que ce soit vrai (`codes` : ceux de
 *  l'élève ; `choisi` : l'enseignant a choisi un autre positionnement que le calcul, les nombres de la grille ne disent alors
 *  plus la même chose que lui). @type {Array<{motif: RegExp, vrai: (codes: string[], choisi: boolean) => boolean}>} */
const AFFIRMATIONS = [
  {
    /* un nombre de notions : une ou deux évaluations n'en montrent pas « plusieurs » */
    motif: /(beaucoup de|plusieurs|certaines|quelques|la plupart des|une partie des) (notions|points)/i,
    vrai: (codes, choisi) => codes.length > 2 && !choisi,
  },
  {
    /* des notions acquises : il en faut */
    motif: /notions évaluées( \{en\})? (est|sont) acquises?/i,
    vrai: codes => codes.filter(codeReussi).length >= 2,
  },
  {
    /* tout est réussi : rien ne doit rester à consolider */
    motif:
      /objectifs évalués( \{en\})? sont (atteints|dépassés)(?! dans l'ensemble)|ce qui a été évalué( \{en\})? est (acquis|bien maitrisé)|avec aisance (ce qui a été|le travail) évalué/i,
    vrai: codes => codes.every(codeReussi),
  },
];
/** Les phrases d'ensemble que la grille ne dément pas. La liste peut être vide dans le menu ; jamais dans un brouillon, car chaque
 *  tranche a une ouverture qu'aucune grille ne dément (un essai le vérifie).
 *  @param {string[]} phrases des phrases modèles @param {string[]} codes les codes de l'élève @param {boolean} choisi
 *  @returns {string[]} */
function phrasesSansDementi(phrases, codes, choisi) {
  return phrases.filter(phrase => AFFIRMATIONS.every(({ motif, vrai }) => !motif.test(phrase) || vrai(codes, choisi)));
}

/** Les conseils d'un brouillon : ceux du premier point fragile cité, sinon du deuxième… ; si aucun point fragile n'est cité,
 *  ceux des attendus fragiles qui le sont ; sinon, des conseils neutres. Aucun ne parle d'une notion non évaluée.
 *  @param {PointDuBilan[]} cites les points cités, le premier fragile d'abord @returns {string[]} des phrases modèles */
function conseilsPourLesPoints(cites) {
  for (const point of cites) {
    const conseils = conseilsDesThemes(attendusFragiles(point));
    if (conseils.length) return conseils;
  }
  return CONSEILS_NEUTRES;
}

export {
  enMaternelle,
  competencesEvaluees,
  positionDesPhrases,
  reussiteSuivie,
  disciplinesDeLaGenerale,
  bilanSuivi,
  enDiscipline,
  phrasesSansDementi,
  conseilsPourLesPoints,
};

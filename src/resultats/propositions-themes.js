/* Résultats · propositions : choisir les phrases et les conseils d'un élève dans les thèmes. Un thème (« Lire à voix haute »)
   a ses phrases à chaque position (NA, PA, A, D) et ses conseils ; chaque phrase dit de quelles notions elle parle, et chaque
   notion donne les attendus du programme qui l'évaluent.
   Couche : fonctions (resultats/). Emploie les textes de propositions-themes-*.js, rien d'autre.
   Données : aucune : reçoit les codes d'un élève, attendu par attendu, et rend des phrases modèles ({N}, {en}).
   Accroches : aucune ; propositions-menu.js (le menu « Amorces ») et propositions-choix.js (le conseil d'un brouillon)
     appellent ses fonctions.
   Pourquoi ainsi : une phrase n'est proposée que si TOUT ce dont elle parle a été évalué, à la position qu'elle affirme. Quand
     une notion a reçu des codes qui se contredisent (pas encore acquis ici, atteint là), aucune phrase n'en parle : elle serait
     fausse pour l'un des deux. Une compétence dont l'enseignant a réécrit le libellé garde les phrases et les conseils de l'attendu
     auquel elle reste liée, comme elle garde sa place dans les bilans par attendu ; seul son nom, cité, est celui de l'enseignant. */
import { THEMES_DES_AUTRES_DISCIPLINES } from "./propositions-themes-autres.js";
import { THEMES_CE } from "./propositions-themes-ce.js";
import { THEMES_CM } from "./propositions-themes-cm.js";
import { THEMES_CP_FRANCAIS } from "./propositions-themes-cp-francais.js";
import { THEMES_CP_MATHS } from "./propositions-themes-cp-maths.js";
import { THEMES_DE_LA_MATERNELLE } from "./propositions-themes-maternelle.js";

/** Ce qui doit être vrai pour qu'une phrase convienne : `sur`, les notions à la position de la phrase ; `reste`, les notions
 *  pas encore acquises (la phrase dit alors que `sur` est réussi) ; `auPlus` et `auMoins`, des notions voisines qui, si elles
 *  sont évaluées, ne doivent pas dépasser une position, ou rester en dessous : elles démentiraient la phrase.
 *  @typedef {{sur: string[], reste?: string[], auPlus?: Record<string, string>, auMoins?: Record<string, string>}} ConditionDePhrase */
/** Une phrase d'un thème, avec sa condition (`ou` : une autre condition qui suffit). @typedef {ConditionDePhrase & {phrase: string,
 *  ou?: ConditionDePhrase}} PhraseDeTheme */
/** Un conseil aux familles, les notions qu'il aide à travailler et `aussi`, des attendus dont aucune phrase du thème ne parle.
 *  @typedef {{phrase: string, sur: string[], aussi?: string[]}} ConseilDeTheme */
/** Un thème : ses notions (chacune avec les attendus qui l'évaluent), ses phrases par position et ses conseils.
 *  @typedef {{theme: string, notions: Record<string, string[]>, NA?: PhraseDeTheme[], PA?: PhraseDeTheme[], A?: PhraseDeTheme[],
 *  D?: PhraseDeTheme[], conseils: ConseilDeTheme[]}} Theme */
/** Les codes d'un élève (NA, PA, A, D), attendu par attendu : deux compétences peuvent évaluer le même.
 *  @typedef {Map<string, string[]>} CodesParAttendu */
/** Les codes d'un élève, notion par notion (vide : pas évaluée). @typedef {Record<string, string[]>} CodesParNotion */
/** Les phrases d'un thème qui conviennent à un élève, à une position. @typedef {{theme: string, position: string, phrases: string[]}} GroupeDePhrases */

/** Tous les thèmes, de la petite section au CM2. @type {Theme[]} */
const THEMES_DES_PHRASES = [
  ...THEMES_DE_LA_MATERNELLE,
  ...THEMES_CP_FRANCAIS,
  ...THEMES_CP_MATHS,
  ...THEMES_CE,
  ...THEMES_CM,
  ...THEMES_DES_AUTRES_DISCIPLINES,
];
/** Les positions, de la moins à la plus avancée. */
const POSITIONS = /** @type {const} */ (["NA", "PA", "A", "D"]);
/** Vrai pour un code qui dit la notion acquise. @param {string} code */
const codeReussi = code => code === "A" || code === "D";
/** Vrai pour un code qui dit la notion pas encore acquise. @param {string} code */
const codeFragile = code => code === "NA" || code === "PA";

/** La position d'une notion d'après les codes reçus : la moins avancée. Vide si rien ne l'évalue, « partagée » si les codes se
 *  contredisent (NA d'un côté, A ou D de l'autre).
 *  @param {string[]} codes @returns {string} */
function positionDeLaNotion(codes) {
  if (codes.includes("NA") && codes.some(codeReussi)) return "partagée";
  return POSITIONS.find(position => codes.includes(position)) || "";
}

/** Les codes reçus par chaque notion d'un thème. @param {Theme} theme @param {CodesParAttendu} codes @returns {CodesParNotion} */
function codesDesNotions(theme, codes) {
  return Object.fromEntries(
    Object.entries(theme.notions).map(([notion, attendus]) => [
      notion,
      attendus.flatMap(attendu => codes.get(attendu) || []),
    ])
  );
}

/** Vrai si aucun code reçu par ces notions ne sort des bornes. Une notion qui n'est pas évaluée ne dément rien.
 *  @param {Record<string, string>} bornes la position limite de chaque notion @param {CodesParNotion} notions
 *  @param {(rang: number, limite: number) => boolean} permis compare le rang d'un code à celui de la limite @returns {boolean} */
function dansLesBornes(bornes, notions, permis) {
  const rang = (/** @type {string} */ code) => POSITIONS.findIndex(position => position === code);
  return Object.entries(bornes).every(([notion, limite]) =>
    notions[notion].every(code => permis(rang(code), rang(limite)))
  );
}

/** Vrai si ce que dit une phrase est vrai pour l'élève. Une phrase NA ou PA veut ses notions exactement à cette position ; une
 *  phrase A les veut acquises (A ou D) ; une phrase D, toutes dépassées.
 *  @param {ConditionDePhrase} condition @param {string} position @param {CodesParNotion} notions @returns {boolean} */
function conditionVraie({ sur, reste = [], auPlus = {}, auMoins = {} }, position, notions) {
  const surLaBonnePosition = (/** @type {string} */ notion) => {
    const obtenue = positionDeLaNotion(notions[notion]);
    return reste.length || position === "A" ? codeReussi(obtenue) : obtenue === position;
  };
  return (
    sur.every(surLaBonnePosition) &&
    reste.every(notion => codeFragile(positionDeLaNotion(notions[notion]))) &&
    dansLesBornes(auPlus, notions, (rang, limite) => rang <= limite) &&
    dansLesBornes(auMoins, notions, (rang, limite) => rang >= limite)
  );
}

/** Les phrases d'un thème qui conviennent, à une position. @param {Theme} theme
 *  @param {typeof POSITIONS[number]} position @param {CodesParNotion} notions @returns {PhraseDeTheme[]} */
function phrasesVraies(theme, position, notions) {
  return (theme[position] || []).filter(phrase =>
    [phrase, phrase.ou].some(condition => condition && conditionVraie(condition, position, notions))
  );
}

/** Les phrases d'un thème pour un élève, position par position. Une notion dépassée a la phrase « dépassé » ; s'il n'y en a pas
 *  (en maternelle, par exemple), la phrase « atteint » en tient lieu, rangée avec les « dépassés ».
 *  @param {Theme} theme @param {CodesParAttendu} codes @returns {GroupeDePhrases[]} */
function groupesDuTheme(theme, codes) {
  const notions = codesDesNotions(theme, codes),
    depassees = phrasesVraies(theme, "D", notions),
    atteintes = phrasesVraies(theme, "A", notions),
    toutDepasse = (/** @type {PhraseDeTheme} */ { sur }) =>
      sur.every(notion => positionDeLaNotion(notions[notion]) === "D"),
    dejaDite = (/** @type {PhraseDeTheme} */ { sur }) =>
      depassees.some(phrase => phrase.sur.some(notion => sur.includes(notion)));
  /** @type {Record<string, PhraseDeTheme[]>} */
  const parPosition = {
    NA: phrasesVraies(theme, "NA", notions),
    PA: phrasesVraies(theme, "PA", notions),
    A: atteintes.filter(phrase => !toutDepasse(phrase)),
    D: [...depassees, ...atteintes.filter(phrase => toutDepasse(phrase) && !dejaDite(phrase))],
  };
  return POSITIONS.filter(position => parPosition[position].length).map(position => ({
    theme: theme.theme,
    position,
    phrases: parPosition[position].map(({ phrase }) => phrase),
  }));
}

/** Les phrases de tous les thèmes évalués chez un élève, thème par thème puis position par position (NA d'abord).
 *  @param {CodesParAttendu} codes @returns {GroupeDePhrases[]} */
function phrasesDesThemes(codes) {
  const estEvalue = (/** @type {Theme} */ { notions }) =>
    Object.values(notions).some(attendus => attendus.some(attendu => codes.has(attendu)));
  return THEMES_DES_PHRASES.filter(estEvalue).flatMap(theme => groupesDuTheme(theme, codes));
}

/** Tous les conseils aux familles, avec les attendus que chacun aide à travailler. @type {{phrase: string, attendus: string[]}[]} */
const CONSEILS_DES_THEMES = THEMES_DES_PHRASES.flatMap(({ notions, conseils }) =>
  conseils.map(({ phrase, sur, aussi = [] }) => ({
    phrase,
    attendus: [...sur.flatMap(notion => notions[notion]), ...aussi],
  }))
);
/** Les conseils aux familles qui aident à travailler au moins un de ces attendus.
 *  @param {Iterable<string>} attendus des identifiants @returns {string[]} des phrases modèles */
function conseilsDesThemes(attendus) {
  const cherches = new Set(attendus);
  return CONSEILS_DES_THEMES.filter(conseil => conseil.attendus.some(attendu => cherches.has(attendu))).map(
    ({ phrase }) => phrase
  );
}

export { POSITIONS, codeReussi, codeFragile, phrasesDesThemes, conseilsDesThemes };

/* Résultats · propositions : les points d'un brouillon. À partir des compétences évaluées d'un élève dans une discipline : les
   points à citer (un domaine quand plusieurs compétences l'évaluent, sinon une compétence), ceux qui ressortent, et les
   attendus encore fragiles derrière chacun, dont se sert le conseil.
   Couche : fonctions (resultats/). Emploie Resultats (la valeur de chaque code, les seuils), l'index des attendus, propositions-nommer.js et
     propositions-noms.js (les noms, et les disciplines dont le domaine ne se nomme pas).
   Données : aucune : reçoit les compétences évaluées et leurs codes ; n'écrit rien.
   Accroches : aucune ; propositions-analyse.js appelle ses fonctions.
   Pourquoi ainsi : sortie de propositions-analyse.js (plus de 400 lignes de code). Une compétence qui ne se cite jamais est écartée
     AVANT de former les points (propositions-analyse.js) : elle compte dans la réussite, mais ne pèse sur aucun nom cité. */
import { PROG_PAR_ID } from "./programme-cp.js";
import { nomDeLaCompetence, nomSimpleDuDomaine } from "./propositions-nommer.js";
import { DISCIPLINES_SANS_NOM_DE_DOMAINE } from "./propositions-noms.js";
import { codeFragile } from "./propositions-themes.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").Competence} Competence */
/** Une compétence évaluée et le code reçu. @typedef {{competence: Competence, code: string}} Evaluee */
/** Un point du bilan d'une discipline : un domaine ou une compétence, sa moyenne (0 à 1), son niveau et ce qui le compose.
 *  @typedef {{nom: string, moyenne: number, niveau: string, evaluees: Evaluee[]}} PointDuBilan */

/** Un point : son nom, et la moyenne des codes reçus. @param {string} nom @param {Evaluee[]} evaluees @returns {PointDuBilan} */
function pointDe(nom, evaluees) {
  const { valeurs } = Resultats.reg(),
    moyenne = evaluees.reduce((cumul, { code }) => cumul + (valeurs[code] ?? 0), 0) / evaluees.length / 100;
  return { nom, moyenne, niveau: Resultats.niveau(moyenne), evaluees };
}

/** Range des compétences évaluées par clé, dans l'ordre de leur arrivée.
 *  @param {Evaluee[]} evaluees @param {(evaluee: Evaluee) => string} cle @returns {Map<string, Evaluee[]>} */
function rangerPar(evaluees, cle) {
  /** @type {Map<string, Evaluee[]>} */
  const groupes = new Map();
  for (const evaluee of evaluees) groupes.set(cle(evaluee), [...(groupes.get(cle(evaluee)) || []), evaluee]);
  return groupes;
}
/** Le domaine d'une compétence évaluée ; vide si elle n'en a pas, ou s'il ne se nomme pas : dans sa discipline, ou dans celle de
 *  son attendu quand l'enseignant l'a rangée ailleurs. @param {Evaluee} evaluee @returns {string} */
function domaineDe({ competence: { disc: discipline, dom: domaine = "", prog = "" } }) {
  const deLAttendu = PROG_PAR_ID[prog]?.discipline || "",
    seNomme = [discipline, deLAttendu].every(cle => !DISCIPLINES_SANS_NOM_DE_DOMAINE.has(cle));
  return seNomme ? domaine.trim() : "";
}

/** Les points à citer. Avec deux domaines ou plus, un domaine évalué au moins deux fois se nomme d'un seul mot ; sinon, chaque
 *  compétence se nomme elle-même, comme toujours en enseignement moral et civique. Deux points du même nom n'en font qu'un : le livret ne dirait pas « la géométrie » deux fois.
 *  @param {Evaluee[]} citables @returns {PointDuBilan[]} */
function pointsEvalues(citables) {
  const parDomaine = rangerPar(citables, domaineDe),
    plusieursDomaines = [...parDomaine.keys()].filter(Boolean).length >= 2;
  const nomDe = (/** @type {Evaluee} */ evaluee) => {
    const domaine = domaineDe(evaluee);
    return plusieursDomaines && domaine && /** @type {Evaluee[]} */ (parDomaine.get(domaine)).length >= 2
      ? nomSimpleDuDomaine(domaine)
      : nomDeLaCompetence(evaluee.competence);
  };
  return [...rangerPar(citables, nomDe)].map(([nom, evaluees]) => pointDe(nom, evaluees));
}

/** Les points forts et les points à consolider, relatifs à la réussite d'ensemble de l'élève. Une compétence non atteinte au
 *  sein d'un domaine réussi est ajoutée à la suite : elle mérite d'être citée.
 *  @param {PointDuBilan[]} points @param {number} ensemble la réussite dans la discipline (0 à 1)
 *  @returns {{forts: PointDuBilan[], faibles: PointDuBilan[]}} */
function pointsMarquants(points, ensemble) {
  const forts = points
    .filter(({ niveau, moyenne }) => niveau === "D" || (niveau === "A" && moyenne >= ensemble + 0.08))
    .sort((premier, second) => second.moyenne - premier.moyenne || second.evaluees.length - premier.evaluees.length);
  const faibles = points
    .filter(({ niveau, moyenne }) => niveau === "NA" || (niveau === "PA" && moyenne <= ensemble - 0.08))
    .sort((premier, second) => premier.moyenne - second.moyenne || second.evaluees.length - premier.evaluees.length);
  const nommes = new Set(points.map(({ nom }) => nom)),
    isolees = points
      .filter(point => point.evaluees.length >= 2 && !faibles.includes(point))
      .flatMap(({ evaluees }) => [...rangerPar(evaluees, ({ competence }) => nomDeLaCompetence(competence))])
      .filter(([nom, evaluees]) => !nommes.has(nom) && evaluees.every(({ code }) => code === "NA"))
      .map(([nom, evaluees]) => ({ ...pointDe(nom, evaluees), niveau: "NA" }));
  return { forts, faibles: [...faibles, ...isolees] };
}

/** Les attendus encore fragiles (NA ou PA) derrière un point. @param {PointDuBilan} point @returns {string[]} des identifiants */
function attendusFragiles({ evaluees }) {
  return evaluees.filter(({ code }) => codeFragile(code)).flatMap(({ competence }) => competence.prog || []);
}

export { pointsEvalues, pointsMarquants, attendusFragiles };

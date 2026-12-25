/* Résultats, les prénoms : les évaluations, les appréciations et les informations du livret suivent un élève dont le prénom
   change.
   Couche : fonctions (resultats/). Emploie resultats.js (les données) et eleves/prenoms-suivis.js, où il s'inscrit.
   Données : lit et écrit les résultats (resultats/resultats.json) par Resultats.enregistrer.
   Accroches : PrenomsSuivis.declarer.
   Pourquoi ainsi : avant un changement, le classeur Excel lié est relu : ce qu'on y a saisi est encore à l'ancien prénom. Il
     est réécrit ensuite ; sinon, relu plus tard avec l'ancien prénom, il viderait les cases du nouveau. */
import { clesRemplacees, PrenomsSuivis } from "../eleves/prenoms-suivis.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").DonneesDesResultats} DonneesDesResultats */
/** @typedef {import("./resultats.js").Evaluation} Evaluation */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./resultats.js").InfosLsuDeLEleve} InfosLsuDeLEleve */

/** De deux évaluations d'une même compétence, la plus récente (la date se compare comme un texte : AAAA-MM-JJ).
 *  @param {Evaluation} ancienne @param {Evaluation} actuelle */
const evaluationLaPlusRecente = (ancienne, actuelle) =>
  (ancienne.date || "") > (actuelle.date || "") ? ancienne : actuelle;
/** Deux textes d'une même appréciation : l'un sous l'autre, sauf s'il en manque un ou s'ils disent la même chose.
 *  @param {string|undefined} ancien @param {string|undefined} actuel */
const textesReunis = (ancien, actuel) => [...new Set([ancien, actuel])].filter(Boolean).join("\n");
/** Deux appréciations d'une même période : aucun texte n'est perdu ; pour le reste, celle du prénom d'aujourd'hui l'emporte.
 *  @param {Appreciation} ancienne @param {Appreciation} actuelle @returns {Appreciation} */
function appreciationsReunies(ancienne, actuelle) {
  const disciplines = { ...ancienne.disciplines, ...actuelle.disciplines };
  for (const discipline of Object.keys(disciplines))
    disciplines[discipline] = textesReunis(ancienne.disciplines?.[discipline], actuelle.disciplines?.[discipline]);
  return {
    ...ancienne,
    ...actuelle,
    generale: textesReunis(ancienne.generale, actuelle.generale),
    disciplines,
    positionnements: { ...ancienne.positionnements, ...actuelle.positionnements },
  };
}
/** Les informations du livret d'un élève : son INE, et tous ses accompagnements.
 *  @param {InfosLsuDeLEleve} anciennes @param {InfosLsuDeLEleve} actuelles @returns {InfosLsuDeLEleve} */
const infosReunies = (anciennes, actuelles) => ({
  ...anciennes,
  ...actuelles,
  ine: actuelles.ine || anciennes.ine,
  acc: [...new Set([...(anciennes.acc || []), ...(actuelles.acc || [])])],
});

/** Les résultats où chaque prénom est passé par « remplacer » ; les données d'un élève déjà connu sous son nouveau prénom
 *  sont réunies. @param {DonneesDesResultats} donnees @param {import("../eleves/prenoms-suivis.js").RemplacerPrenom} remplacer
 *  @returns {DonneesDesResultats} */
function resultatsRemplaces(donnees, remplacer) {
  const suite = { ...donnees };
  if (donnees.evals)
    suite.evals = Object.fromEntries(
      Object.entries(donnees.evals).map(([competence, evaluations]) => [
        competence,
        clesRemplacees(evaluations, remplacer, evaluationLaPlusRecente),
      ])
    );
  if (donnees.appr)
    suite.appr = Object.fromEntries(
      Object.entries(donnees.appr).map(([periode, appreciations]) => [
        periode,
        clesRemplacees(appreciations, remplacer, appreciationsReunies),
      ])
    );
  if (donnees.lsu?.eleves)
    suite.lsu = { ...donnees.lsu, eleves: clesRemplacees(donnees.lsu.eleves, remplacer, infosReunies) };
  return suite;
}

PrenomsSuivis.declarer({
  lieu: "Résultats",
  avant: () => Resultats.excel.verifier(),
  lire: () => Resultats.donnees(),
  remplacer: resultatsRemplaces,
  ecrire: donnees => {
    Resultats.enregistrer(donnees);
    Resultats.excel.planifier();
  },
});

export { resultatsRemplaces };

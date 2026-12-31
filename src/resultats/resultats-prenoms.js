/* Résultats, les prénoms : les évaluations et les appréciations suivent un élève dont le prénom change.
   Couche : fonctions (resultats/). Emploie resultats.js (les données) et eleves/prenoms-suivis.js, où il s'inscrit.
   Données : lit et écrit les résultats (resultats/resultats.json) par Resultats.enregistrer.
   Accroches : PrenomsSuivis.declarer.
   Pourquoi ainsi : avant un changement, le classeur Excel lié est relu : ce qu'on y a saisi est encore à l'ancien prénom. Il
     est réécrit ensuite : un peu plus tard pour un prénom changé, tout de suite pour un élève effacé, qui n'est effacé que
     si le classeur l'a oublié lui aussi. */
import { clesRemplacees, PrenomsSuivis } from "../eleves/prenoms-suivis.js";
import { exemplaireOublie, suiviDuClasseur } from "./resultats-excel-trace.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").DonneesDesResultats} DonneesDesResultats */
/** @typedef {import("./resultats.js").Evaluation} Evaluation */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */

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
  /* un nom écrit dans Excel qui n'a jamais été celui d'un élève (« Moyenne ») n'est pas un prénom à suivre : « incertain » */
  if (donnees.suiviDuClasseur)
    suite.suiviDuClasseur = {
      ...suiviDuClasseur(donnees),
      aVerifier: suiviDuClasseur(donnees).aVerifier.flatMap(saisie => {
        const eleve = remplacer(saisie.eleve, !saisie.dansLaClasse);
        return eleve === null ? [] : { ...saisie, eleve };
      }),
    };
  return suite;
}
/** Un élève est effacé : Glacis oublie aussi ce qu'il a repris des exemplaires passés du classeur, où rien ne dit de quel élève il
 *  s'agit. Un de ces exemplaires qui revient ne change plus aucune note : ce qu'on y a tapé depuis son écriture va dans « À vérifier ».
 *  @param {DonneesDesResultats} donnees @returns {DonneesDesResultats} */
function sansLesExemplairesPasses(donnees) {
  if (!donnees.suiviDuClasseur) return donnees;
  const suivi = suiviDuClasseur(donnees);
  return { ...donnees, suiviDuClasseur: { ...suivi, copies: suivi.copies.map(exemplaireOublie) } };
}

PrenomsSuivis.declarer({
  lieu: "Résultats",
  cle: "resultats",
  avant: () => Resultats.excel.verifier(),
  oublier: sansLesExemplairesPasses,
  apresEffacement: () => Resultats.excel.ecrireSIlExiste(),
  lire: () => Resultats.donnees(),
  remplacer: resultatsRemplaces,
  ecrire: donnees => {
    Resultats.enregistrer(donnees);
    Resultats.excel.planifier();
  },
});

export { resultatsRemplaces };

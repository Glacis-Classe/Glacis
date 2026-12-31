/* PRÉPARER › PLAN DE CLASSE, les prénoms : la place d'un élève, ses règles et ses voisins le suivent quand son prénom change,
   et s'en vont quand il est effacé.
   Couche : fonctions (preparer/). Emploie plan-de-classe.js (les données) et eleves/prenoms-suivis.js, où il s'inscrit.
   Données : lit et écrit les plans (preparer/plans-de-classe.json) par Plan.sauver.
   Accroches : PrenomsSuivis.declarer. */
import { prenomsRemplaces, PrenomsSuivis } from "../eleves/prenoms-suivis.js";
import { Plan } from "./plan-de-classe.js";

/** @typedef {import("./plan-de-classe.js").DonneesDesPlans} DonneesDesPlans */
/** @typedef {import("./plan-de-classe-donnees.js").PlanDeClasse} PlanDeClasse */
/** @typedef {import("../eleves/prenoms-suivis.js").RemplacerPrenom} RemplacerPrenom */

/** Un plan où chaque prénom est passé par « remplacer ». Un élève déjà assis sous son nouveau prénom y reste : la place de
 *  l'ancien se libère. @param {PlanDeClasse} plan @param {RemplacerPrenom} remplacer @returns {PlanDeClasse} */
function planRemplace(plan, remplacer) {
  const assis = new Set(plan.meubles.flatMap(meuble => meuble.places));
  const placeRemplacee = (/** @type {?string} */ prenom) => {
    if (!prenom) return prenom;
    const nouveau = remplacer(prenom);
    return nouveau !== null && nouveau !== prenom && assis.has(nouveau) ? null : nouveau;
  };
  return {
    ...plan,
    meubles: plan.meubles.map(meuble => ({ ...meuble, places: meuble.places.map(placeRemplacee) })),
    regles: plan.regles?.flatMap(regle => {
      const eleve = remplacer(regle.eleve),
        autreEleve = regle.autreEleve && remplacer(regle.autreEleve);
      if (eleve === null || autreEleve === null) return []; // une règle sur un élève effacé ne dit plus rien
      return { ...regle, eleve, ...(autreEleve ? { autreEleve } : {}) };
    }),
    gauchers: prenomsRemplaces(plan.gauchers, remplacer),
  };
}
/** La mémoire des voisins (« Alice|Bruno » → nombre de fois côte à côte, les deux prénoms dans l'ordre), chaque prénom passé
 *  par « remplacer ». @param {Object<string, number>} voisins @param {RemplacerPrenom} remplacer */
function voisinsRemplaces(voisins, remplacer) {
  /** @type {Object<string, number>} */
  const suite = {};
  for (const [couple, nombre] of Object.entries(voisins)) {
    const prenoms = couple.split("|").map(prenom => remplacer(prenom));
    if (prenoms.includes(null)) continue;
    const [premier, second] = prenoms.sort();
    if (premier !== second) suite[`${premier}|${second}`] = (suite[`${premier}|${second}`] || 0) + nombre;
  }
  return suite;
}
/** Les plans de classe où chaque prénom est passé par « remplacer ».
 *  @param {DonneesDesPlans} donnees @param {RemplacerPrenom} remplacer @returns {DonneesDesPlans} */
const plansRemplaces = (donnees, remplacer) => ({
  ...donnees,
  plans: donnees.plans.map(plan => planRemplace(plan, remplacer)),
  ...(donnees.voisins ? { voisins: voisinsRemplaces(donnees.voisins, remplacer) } : {}),
});

PrenomsSuivis.declarer({
  lieu: "Plan de classe",
  cle: "plans",
  lire: () => Plan.data(),
  remplacer: plansRemplaces,
  ecrire: donnees => Plan.sauver(donnees),
});

export { plansRemplaces };

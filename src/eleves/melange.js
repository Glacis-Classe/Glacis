/* =====================================================================
   RÉPARTITION d'une liste d'élèves en groupes tirés au hasard ; la liste reçue n'est pas modifiée.
   =====================================================================
   Couche : élèves (eleves/), logique pure. Emploie coeur/hasard.js (melanger) ; employé par eleves/panneau-eleves.js.
   Données : aucune (le hasard seul).
   Accroches : aucune.
   ===================================================================== */

import { melanger } from "../coeur/hasard.js";

/** Répartit des élèves au hasard en groupes de même taille (à un élève près).
 *  @param {string[]} liste @param {number} nombre le nombre de groupes @returns {string[][]} */
function repartirAuHasard(liste, nombre) {
  const groupes = Array.from({ length: nombre }, () => /** @type {string[]} */ ([]));
  melanger(liste).forEach((eleve, rang) => groupes[rang % nombre].push(eleve));
  return groupes;
}

export { repartirAuHasard };

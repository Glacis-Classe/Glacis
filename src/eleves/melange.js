/* =====================================================================
   MÉLANGE d'une liste d'élèves et répartition en groupes, pour le tirage des groupes.
   · Fisher-Yates : chaque ordre est aussi probable qu'un autre, et le même hasard donne le même résultat dans tous les
     navigateurs (un tri à comparateur aléatoire dépend du moteur du navigateur) ;
   · la liste reçue n'est pas modifiée : on rend une copie.
   =====================================================================
   Couche : élèves (eleves/), logique pure. Employé par eleves/panneau-eleves.js.
   Données : aucune (le hasard seul).
   Accroches : aucune.
   ===================================================================== */

/** Une copie de la liste dans un ordre tiré au hasard. @param {string[]} liste @returns {string[]} */
function melanger(liste) {
  const copie = [...liste];
  for (let rang = copie.length - 1; rang > 0; rang--) {
    const autre = Math.floor(Math.random() * (rang + 1));
    [copie[rang], copie[autre]] = [copie[autre], copie[rang]];
  }
  return copie;
}

/** Répartit des élèves au hasard en groupes de même taille (à un élève près).
 *  @param {string[]} liste @param {number} nombre le nombre de groupes @returns {string[][]} */
function repartirAuHasard(liste, nombre) {
  const groupes = Array.from({ length: nombre }, () => /** @type {string[]} */ ([]));
  melanger(liste).forEach((eleve, rang) => groupes[rang % nombre].push(eleve));
  return groupes;
}

export { repartirAuHasard };

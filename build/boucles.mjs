/* Boucles de modules : les groupes de modules qui s'emploient les uns les autres en rond (A emploie B qui emploie A,
   directement ou par d'autres). Employé par build/dependances.mjs (mesure et plafond des boucles, emplois au chargement
   dans une boucle). */

/** Les boucles d'un graphe : ses composantes fortement connexes de plus d'un nœud (algorithme de Tarjan, sans récursion).
 *  @param {string[]} noeuds les modules (ceux de build/modules.txt)
 *  @param {Map<string, Iterable<string>>} liens pour chaque module, ceux qu'il emploie
 *  @returns {string[][]} les boucles, de la plus grande à la plus petite */
export function boucles(noeuds, liens) {
  const dans = new Set(noeuds),
    arrivees = new Map(),
    bas = new Map(),
    pile = [],
    surPile = new Set(),
    trouvees = [];
  let n = 0;
  for (const depart of noeuds) {
    if (arrivees.has(depart)) continue;
    // une pile de travail remplace la récursion : chaque entrée est un module et le rang du prochain voisin à voir
    const travail = [[depart, 0]];
    while (travail.length) {
      const [module, rang] = travail[travail.length - 1];
      // première visite : le module reçoit son numéro d'arrivée (idx) et « bas », le plus petit numéro qu'il peut rejoindre
      if (rang === 0) {
        arrivees.set(module, n);
        bas.set(module, n);
        n++;
        pile.push(module);
        surPile.add(module);
      }
      const voisins = [...(liens.get(module) || [])].filter(voisin => dans.has(voisin));
      // un voisin neuf est exploré ; un voisin déjà sur la pile ferme une boucle et fait baisser « bas »
      if (rang < voisins.length) {
        travail[travail.length - 1][1]++;
        const w = voisins[rang];
        if (!arrivees.has(w)) travail.push([w, 0]);
        else if (surPile.has(w)) bas.set(module, Math.min(bas.get(module), arrivees.get(w)));
      } else {
        // plus de voisin : le module est terminé et son parent hérite du plus petit « bas » trouvé
        travail.pop();
        if (travail.length) {
          const appelant = travail[travail.length - 1][0];
          bas.set(appelant, Math.min(bas.get(appelant), bas.get(module)));
        }
        // v ne peut remonter plus haut que lui-même : il est la tête d'un groupe, dont on dépile tous les membres
        if (bas.get(module) === arrivees.get(module)) {
          const boucle = [];
          let w;
          do {
            w = pile.pop();
            surPile.delete(w);
            boucle.push(w);
          } while (w !== module);
          trouvees.push(boucle);
        }
      }
    }
  }
  return trouvees.filter(boucle => boucle.length > 1).sort((premiere, seconde) => seconde.length - premiere.length);
}

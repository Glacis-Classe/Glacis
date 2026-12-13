/* Boucles de modules : les groupes de modules qui s'emploient les uns les autres en rond (A emploie B qui emploie A,
   directement ou par d'autres). Employé par build/dependances.mjs (mesure et plafond des boucles), build/imports.mjs
   (rangement des import d'une même boucle) et build/fabriquer.mjs (entrée d'esbuild dans chaque boucle). */

/** Les boucles d'un graphe : ses composantes fortement connexes de plus d'un nœud (algorithme de Tarjan, sans récursion).
 *  @param {string[]} noeuds les modules, dans l'ordre de build/modules.txt
 *  @param {Map<string, Iterable<string>>} liens pour chaque module, ceux qu'il emploie
 *  @returns {string[][]} les boucles, de la plus grande à la plus petite */
export function boucles(noeuds, liens) {
  const dans = new Set(noeuds),
    idx = new Map(),
    bas = new Map(),
    pile = [],
    surPile = new Set(),
    res = [];
  let n = 0;
  for (const depart of noeuds) {
    if (idx.has(depart)) continue;
    // une pile de travail remplace la récursion : chaque entrée est un module et le rang du prochain voisin à voir
    const travail = [[depart, 0]];
    while (travail.length) {
      const [v, i] = travail[travail.length - 1];
      // première visite : le module reçoit son numéro d'arrivée (idx) et « bas », le plus petit numéro qu'il peut rejoindre
      if (i === 0) {
        idx.set(v, n);
        bas.set(v, n);
        n++;
        pile.push(v);
        surPile.add(v);
      }
      const voisins = [...(liens.get(v) || [])].filter(w => dans.has(w));
      // un voisin neuf est exploré ; un voisin déjà sur la pile ferme une boucle et fait baisser « bas »
      if (i < voisins.length) {
        travail[travail.length - 1][1]++;
        const w = voisins[i];
        if (!idx.has(w)) travail.push([w, 0]);
        else if (surPile.has(w)) bas.set(v, Math.min(bas.get(v), idx.get(w)));
      } else {
        // plus de voisin : le module est terminé et son parent hérite du plus petit « bas » trouvé
        travail.pop();
        if (travail.length) {
          const u = travail[travail.length - 1][0];
          bas.set(u, Math.min(bas.get(u), bas.get(v)));
        }
        // v ne peut remonter plus haut que lui-même : il est la tête d'un groupe, dont on dépile tous les membres
        if (bas.get(v) === idx.get(v)) {
          const c = [];
          let w;
          do {
            w = pile.pop();
            surPile.delete(w);
            c.push(w);
          } while (w !== v);
          res.push(c);
        }
      }
    }
  }
  return res.filter(c => c.length > 1).sort((a, b) => b.length - a.length);
}

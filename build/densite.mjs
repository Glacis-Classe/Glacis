/* La densité du code : ce qui rend une ligne ou une fonction difficile à lire alors que ses noms sont clairs.
   Lu par build/noms.mjs, qui tient les plafonds (build/noms-autorises.txt) ; ce fichier ne fait que trouver.

   Trois mesures :
   - ligne-longue : une ligne de plus de 200 caractères. Prettier coupe le code à 120 caractères, mais pas une chaîne de
     texte ni un gabarit HTML : une ligne si longue est presque toujours un morceau de page écrit d'un seul tenant, qu'il
     faut faire défiler pour le lire. Les modules de données (ligne « Couche : …, données » de l'en-tête) ne comptent
     pas : une banque d'exercices ou une image ne se lit pas ligne à ligne.
   - condition-imbriquee : une condition en une ligne (« a ? b : c ») qui en contient une autre, dans sa question ou
     dans l'une de ses deux réponses (« a ? b : c ? d : e »). Au-delà de deux cas, un « if » ou une table de
     correspondance (« { rectangle: ["Longueur", "Largeur"], … } ») se lit d'un coup d'œil.
   - fonction-ramifiee : une fonction qui a 15 embranchements ou plus. On compte 1 pour la fonction, plus 1 pour chaque
     « if », condition en une ligne, boucle, « catch », « case » et chaque « && », « || » ou « ?? ». Les fonctions
     rangées à l'intérieur (un rappel « liste.map(eleve => …) ») ont leur propre compte. Une fonction si ramifiée se
     coupe en petites fonctions nommées : chacune répond à une seule question. */

const LONGUEUR_MAX = 200;
const EMBRANCHEMENTS_MAX = 15;
// les instructions qui ouvrent un chemin de plus dans une fonction
const EMBRANCHEMENTS = new Set([
  "IfStatement",
  "ConditionalExpression",
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
  "CatchClause",
  "LogicalExpression",
]);

/** Vrai si le premier commentaire du fichier est l'en-tête d'un module de données (« Couche : …, données »).
 *  @param {{type: string, value: string}[]} commentaires les commentaires du fichier, dans l'ordre */
function estModuleDeDonnees(commentaires) {
  const entete = commentaires[0];
  return !!entete && entete.type === "Block" && /^\s*Couche : .*données/m.test(entete.value);
}

/** Note les lignes de plus de LONGUEUR_MAX caractères d'un texte (mesure « ligne-longue »).
 *  @param {string} texte le code lu
 *  @param {object} resultat les mesures du fichier
 *  @param {number} decalage le nombre de lignes avant ce texte dans le fichier (le script d'une page HTML) */
function noterLignesLongues(texte, resultat, decalage = 0) {
  texte.split("\n").forEach((ligne, rang) => {
    if (ligne.length > LONGUEUR_MAX)
      resultat["ligne-longue"].push({ nom: `${ligne.length} caractères`, ligne: rang + 1 + decalage });
  });
}

/** Vrai si un nœud est une fonction (déclarée, écrite dans une expression ou fléchée). */
function estFonction(noeud) {
  return /Function/.test(noeud.type);
}

/** Vrai si une condition en une ligne se cache dans ce morceau d'arbre, sans entrer dans une fonction rangée dedans
 *  (elle a sa propre lecture).
 *  @param {object} noeud un nœud de l'arbre */
function contientCondition(noeud) {
  if (!noeud || typeof noeud.type !== "string") return false;
  if (noeud.type === "ConditionalExpression") return true;
  if (estFonction(noeud)) return false;
  for (const [cle, valeur] of Object.entries(noeud)) {
    if (cle === "loc") continue;
    const enfants = Array.isArray(valeur) ? valeur : [valeur];
    if (enfants.some(enfant => enfant && typeof enfant === "object" && contientCondition(enfant))) return true;
  }
  return false;
}

/** Vrai pour un nœud qui ajoute un embranchement à la fonction qui le contient. Un « case » compte s'il a une valeur
 *  (« default » est le chemin restant). */
function estEmbranchement(noeud) {
  return EMBRANCHEMENTS.has(noeud.type) || (noeud.type === "SwitchCase" && noeud.test !== null);
}

/** Le suivi de la densité d'un fichier, à appeler pendant le parcours de son arbre : « entrer » à l'arrivée sur chaque
 *  nœud, « sortir » en le quittant. Il note les conditions imbriquées et les fonctions trop ramifiées.
 *  @param {object} resultat les mesures du fichier
 *  @returns {{entrer: function(object, function(): {nom: string, ligne: number}): void, sortir: function(object): void}}
 *    « entrer » reçoit le nœud et, pour une fonction, de quoi la nommer (son nom et la ligne de son commentaire) */
function suiviDeDensite(resultat) {
  // pile des fonctions ouvertes : la dernière est celle qui contient le nœud lu
  const fonctions = [];
  return {
    // arrivée sur un nœud : une fonction s'ouvre, ou un embranchement s'ajoute à la fonction ouverte ; une condition
    // en une ligne est regardée de près
    entrer(noeud, nommer) {
      if (estFonction(noeud)) fonctions.push({ ...nommer(), embranchements: 1 });
      else if (estEmbranchement(noeud) && fonctions.length) fonctions[fonctions.length - 1].embranchements++;
      if (noeud.type !== "ConditionalExpression") return;
      const parties = [noeud.test, noeud.consequent, noeud.alternate];
      if (parties.some(contientCondition))
        resultat["condition-imbriquee"].push({ nom: "« ? : » dans un « ? : »", ligne: noeud.loc.start.line });
    },
    // départ d'un nœud : une fonction qui se ferme est comptée
    sortir(noeud) {
      if (!estFonction(noeud)) return;
      const fonction = fonctions.pop();
      if (fonction.embranchements >= EMBRANCHEMENTS_MAX)
        resultat["fonction-ramifiee"].push({
          nom: `${fonction.nom} (${fonction.embranchements} embranchements)`,
          ligne: fonction.ligne,
        });
    },
  };
}

export { estModuleDeDonnees, noterLignesLongues, suiviDeDensite };

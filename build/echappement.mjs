/* Les textes posés dans le HTML sans passer par esc() : mesure « texte-non-echappe », lue par build/noms.mjs (plafonds
   dans build/noms-autorises.txt) ; ce fichier ne fait que les trouver.

   Pourquoi : Glacis écrit ses écrans en gabarits HTML (« zone.innerHTML = `<b>${…}</b>` »). Un texte venu des données
   ou de l'enseignant (un titre d'activité, un prénom, un motif d'absence) doit y passer par esc() (coeur/temps.js) :
   sinon un « < » ou un « & » tapé dans un titre casse l'écran, ou y glisse du code. Aucun autre contrôle ne le voit.

   Ce qui compte : dans un gabarit qui contient une balise (« <b> », « </div> »), un « ${…} » qui lit tel quel un champ
   de texte, c'est-à-dire un nom de CHAMPS_DE_TEXTE (« ${creneau.titre} », « ${nom} »), seul ou comme réponse d'une
   condition (« ${a ? item.titre : ""} »), d'un « || » ou d'un « + ». Ne comptent pas : « ${esc(item.titre)} », tout
   autre appel de fonction (on ne sait pas ce qu'il rend), un nombre, un gabarit rangé à l'intérieur (il est lu à part).

   Ce qu'on ne voit pas : un champ de texte au nom absent de la liste, ou recopié d'abord dans une variable au nom
   neutre. La liste peut grandir ; un nom qui contient déjà du HTML se termine par « Html » (« corpsHtml ») et n'est pas
   lu comme un texte. */

// les noms de champ qui contiennent, dans Glacis, un texte écrit par quelqu'un (et non du HTML)
const CHAMPS_DE_TEXTE = new Set([
  "titre",
  "nom",
  "prenom",
  "texte",
  "libelle",
  "label",
  "note",
  "notes",
  "motif",
  "lieu",
  "intervenant",
  "contenu",
  "description",
  "consigne",
  "message",
  "phrase",
  "mot",
  "etiquette",
  "variante",
  "commentaire",
  "legende",
  "appreciation",
  "intitule",
]);

/** Le nom lu par une expression (« titre » pour « titre » ou « creneau.titre »), ou null pour une autre expression. */
function nomLu(expression) {
  if (expression.type === "Identifier") return expression.name;
  if (expression.type === "MemberExpression" && !expression.computed) return expression.property.name;
  return null;
}

/** Ajoute à « trouves » les lectures de champs de texte d'une expression : elle-même, ou les réponses d'une condition,
 *  les deux côtés d'un « || », « && », « ?? » ou d'un « + ». La question d'une condition n'est pas posée dans la page.
 *  @param {object} expression une expression placée dans « ${…} »
 *  @param {object[]} trouves la liste à compléter */
function lecturesDeTexte(expression, trouves) {
  if (expression.type === "ChainExpression") return lecturesDeTexte(expression.expression, trouves);
  if (expression.type === "ConditionalExpression") {
    lecturesDeTexte(expression.consequent, trouves);
    lecturesDeTexte(expression.alternate, trouves);
    return;
  }
  const additionDeTextes = expression.type === "BinaryExpression" && expression.operator === "+";
  if (expression.type === "LogicalExpression" || additionDeTextes) {
    lecturesDeTexte(expression.left, trouves);
    lecturesDeTexte(expression.right, trouves);
    return;
  }
  if (CHAMPS_DE_TEXTE.has(nomLu(expression))) trouves.push(expression);
}

/** Vrai si un gabarit écrit du HTML : un de ses morceaux de texte contient une balise (« <b », « </div »). */
function estGabaritHtml(gabarit) {
  return gabarit.quasis.some(morceau => /<\/?[a-zA-Z]/.test(morceau.value.raw));
}

/** Note les champs de texte posés sans esc() dans un gabarit HTML (mesure « texte-non-echappe »).
 *  @param {object} noeud un nœud de l'arbre (seuls les gabarits sont lus)
 *  @param {object} resultat les mesures du fichier */
function noterTextesNonEchappes(noeud, resultat) {
  if (noeud.type !== "TemplateLiteral" || !estGabaritHtml(noeud)) return;
  const trouves = [];
  for (const expression of noeud.expressions) lecturesDeTexte(expression, trouves);
  for (const lecture of trouves)
    resultat["texte-non-echappe"].push({ nom: `${nomLu(lecture)} sans esc()`, ligne: lecture.loc.start.line });
}

export { noterTextesNonEchappes };

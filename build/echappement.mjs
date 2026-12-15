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
   lu comme un texte.

   Le gabarit html`…` (coeur/page.js) échappe seul chaque valeur : il est sûr et n'est pas lu. Seul html.brut(…), qui
   pose un HTML tel quel, est regardé : il n'accepte qu'un HTML écrit dans le code (un texte entre guillemets, un gabarit
   sans « ${…} », une constante en CAPITALES ou une de ses entrées, un nom ou un appel qui finit par « Html », un
   pictogramme svg(…)) ; tout autre argument compte comme un texte non échappé. */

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

// les gabarits marqués html`…` déjà rencontrés : leur étiquette est lue avant eux (le parent avant l'enfant)
const gabaritsSurs = new WeakSet();

/** Vrai si une expression est l'étiquette html, ou html.brut quand « brut » est vrai. */
function estEtiquetteHtml(expression, brut = false) {
  if (!brut) return expression.type === "Identifier" && expression.name === "html";
  return (
    expression.type === "MemberExpression" &&
    !expression.computed &&
    estEtiquetteHtml(expression.object) &&
    expression.property.name === "brut"
  );
}

/** Vrai si l'argument de html.brut(…) est un HTML écrit dans le code : un texte entre guillemets, un gabarit sans
 *  « ${…} », une constante en CAPITALES ou une de ses entrées (ICONES[nom]), un nom ou un appel de fonction qui finit
 *  par « Html », un pictogramme svg(…). */
function estHtmlDuCode(argument) {
  if (!argument) return true;
  if (argument.type === "Literal") return typeof argument.value === "string";
  if (argument.type === "TemplateLiteral") return argument.expressions.length === 0;
  if (argument.type === "CallExpression") {
    const appele = nomLu(argument.callee);
    return appele === "svg" || /Html$/.test(appele || "");
  }
  // une entrée d'une table du code : ICONES[nomIcone]
  if (argument.type === "MemberExpression" && argument.computed) return estHtmlDuCode(argument.object);
  const nom = nomLu(argument);
  return nom !== null && (/Html$/.test(nom) || /^[A-Z][A-Z0-9_]*$/.test(nom));
}

/** Note un html.brut(…) qui ne reçoit pas un HTML écrit dans le code, et retient les gabarits html`…` (sûrs).
 *  @param {object} noeud un nœud de l'arbre @param {object} resultat les mesures du fichier */
function noterGabaritHtml(noeud, resultat) {
  if (noeud.type === "TaggedTemplateExpression" && estEtiquetteHtml(noeud.tag)) gabaritsSurs.add(noeud.quasi);
  if (noeud.type !== "CallExpression" || !estEtiquetteHtml(noeud.callee, true)) return;
  if (!estHtmlDuCode(noeud.arguments[0]))
    resultat["texte-non-echappe"].push({
      nom: "html.brut d'un texte qui ne vient pas du code",
      ligne: noeud.loc.start.line,
    });
}

/** Vrai si un gabarit écrit du HTML : un de ses morceaux de texte contient une balise (« <b », « </div »). */
function estGabaritHtml(gabarit) {
  return gabarit.quasis.some(morceau => /<\/?[a-zA-Z]/.test(morceau.value.raw));
}

/** Note les champs de texte posés sans esc() dans un gabarit HTML (mesure « texte-non-echappe »), sauf dans un
 *  gabarit html`…`, et les html.brut(…) d'un texte qui ne vient pas du code.
 *  @param {object} noeud un nœud de l'arbre (seuls les gabarits sont lus)
 *  @param {object} resultat les mesures du fichier */
function noterTextesNonEchappes(noeud, resultat) {
  noterGabaritHtml(noeud, resultat);
  if (noeud.type !== "TemplateLiteral" || gabaritsSurs.has(noeud) || !estGabaritHtml(noeud)) return;
  const trouves = [];
  for (const expression of noeud.expressions) lecturesDeTexte(expression, trouves);
  for (const lecture of trouves)
    resultat["texte-non-echappe"].push({ nom: `${nomLu(lecture)} sans esc()`, ligne: lecture.loc.start.line });
}

export { noterTextesNonEchappes };

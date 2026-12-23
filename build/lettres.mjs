/* Les lettres détournées : une lettre libre prise pour autre chose que son sens (mesure « lettre-detournee » de
   build/noms.mjs ; règle dans docs/REGLES_DU_CODE.md § 3).

   Les lettres libres gardent leur sens : x, y, dx, dy, x1… des coordonnées, w et h une largeur et une hauteur, i, j et k des
   compteurs, n un nombre, e une erreur ou un évènement. Un renommage mécanique (« colonne » → « x ») ou une habitude
   les détourne : « const x = new XMLSerializer() », « const h = "<div>" » (h pour du HTML), « const n = document.createElement("p") »
   (n pour un nœud), « const [x, y, bleu] = canaux » (x et y pour le rouge et le vert), « for (const x of eleves) ». Le programme
   marche, mais le lecteur cherche une coordonnée là où il y a un élève : la preuve « même programme » ne voit pas ce
   faux-ami, d'où cette mesure.

   Ce qui est repéré (une trouvaille par lettre détournée) :
   - une lettre déclarée ou affectée avec ce qui ne peut pas être son sens : une chaîne ou un gabarit (du texte), un « new »
     (sauf une erreur ou un évènement pour « e »), un objet, une fonction, un gabarit ``html`…` ``, le résultat d'un appel qui
     rend un nœud, du texte ou un rectangle de la page (« createElement », « querySelector », « getBoundingClientRect »…) ou
     une propriété de la page (« firstChild », « innerHTML »…) ;
   - une lettre de coordonnée dans une paire ou un triplet déstructuré dont un autre membre n'est pas une coordonnée
     (« [x, y, bleu] », « [h, basse] ») ; une paire de coordonnées (« [x, y] », « [x, y, w, h] ») garde son sens ;
   - une lettre de coordonnée, « e » ou « n » prise pour l'élément d'une boucle « for (const x of liste) ».

   Ce qu'on ne voit pas : une lettre qui reçoit le résultat d'une de nos fonctions (« const n = creerNoeud() »), le sens d'une
   lettre qui reçoit un paramètre de fonction, ou une valeur lue plus loin. Le contrôle est une preuve par la forme : il ne
   remplace pas la relecture du sens d'un renommage. */

// les lettres libres de build/noms.mjs, sauf « id » et « _ »
const LETTRES_LIBRES = new Set(["i", "j", "k", "x", "y", "dx", "dy", "x1", "y1", "x2", "y2", "w", "h", "e", "n"]);
// celles qui désignent une coordonnée ou une dimension
const COORDONNEES = new Set(["x", "y", "dx", "dy", "x1", "y1", "x2", "y2", "w", "h"]);
// les noms qui, à côté d'une coordonnée dans une paire déstructurée, la laissent coordonnée (« [x, y, largeur] »)
const MEMBRES_DE_COORDONNEES = new Set([
  ...COORDONNEES,
  "z",
  "cx",
  "cy",
  "r",
  "rayon",
  "largeur",
  "hauteur",
  "abscisse",
  "ordonnee",
  "profondeur",
  "_",
]);
// les appels qui rendent un nœud de la page, du texte ou un rectangle, jamais un nombre ni une coordonnée
const APPELS_DE_LA_PAGE = new Set([
  "createElement",
  "createElementNS",
  "createTextNode",
  "createDocumentFragment",
  "createRange",
  "querySelector",
  "getElementById",
  "closest",
  "cloneNode",
  "importNode",
  "appendChild",
  "insertBefore",
  "replaceChild",
  "parseFromString",
  "serializeToString",
  "getBoundingClientRect",
  "getComputedStyle",
  "getContext",
  "toDataURL",
  "createObjectURL",
  "el",
  "html",
  "svg",
  "esc",
]);
// les propriétés de la page qui sont un nœud ou du texte
const PROPRIETES_DE_LA_PAGE = new Set([
  "innerHTML",
  "outerHTML",
  "textContent",
  "innerText",
  "firstChild",
  "lastChild",
  "nextSibling",
  "previousSibling",
  "parentNode",
  "parentElement",
  "firstElementChild",
  "lastElementChild",
  "nextElementSibling",
  "previousElementSibling",
  "target",
  "currentTarget",
  "classList",
  "dataset",
  "style",
]);

/** Le nom de la méthode ou de la fonction appelée (« document.createElement(…) » → « createElement », « el(…) » → « el »). */
function nomDeLAppel(appel) {
  const fonction = appel.callee;
  if (fonction.type === "Identifier") return fonction.name;
  if (fonction.type === "MemberExpression" && !fonction.computed) return fonction.property.name;
  return null;
}

/** Le nom du constructeur d'un « new » (« new Error() » → « Error », « new window.Image() » → « Image »). */
function nomDuConstructeur(noeud) {
  const construit = noeud.callee;
  return construit.type === "MemberExpression" ? construit.property.name : (construit.name ?? "");
}

/** Vrai pour une erreur ou un évènement fabriqué : c'est le sens de « e ». */
function estErreurOuEvenement(noeud) {
  return noeud.type === "NewExpression" && /(?:Error|Event)$/.test(nomDuConstructeur(noeud));
}

// ce que reçoit une lettre, d'après la forme de la valeur : « texte », « objet »… ; une forme absente n'exclut rien
const CE_QUE_DIT_LA_FORME = {
  TemplateLiteral: "texte",
  TaggedTemplateExpression: "texte",
  NewExpression: "objet créé",
  ObjectExpression: "objet",
  ArrowFunctionExpression: "fonction",
  FunctionExpression: "fonction",
};

/** Ce que reçoit la lettre quand cela ne peut pas être son sens, sous forme d'un mot court pour le message (« texte »,
    « objet », « élément de la page »…), ou null si rien ne l'exclut. Une lettre qui reçoit un nombre, une expression ou
    un appel inconnu n'est pas touchée. */
function ceQueRecoit(valeur) {
  if (!valeur) return null;
  if (valeur.type === "Literal") return typeof valeur.value === "string" ? "texte" : null;
  if (valeur.type === "AwaitExpression") return ceQueRecoit(valeur.argument);
  if (valeur.type === "CallExpression") return APPELS_DE_LA_PAGE.has(nomDeLAppel(valeur)) ? "élément de la page" : null;
  if (valeur.type === "MemberExpression")
    return !valeur.computed && PROPRIETES_DE_LA_PAGE.has(valeur.property.name) ? "élément de la page" : null;
  return CE_QUE_DIT_LA_FORME[valeur.type] ?? null;
}

/** Une trouvaille « nom (reçoit …) » à la position du nom. */
function trouvaille(identifiant, recoit) {
  return { nom: `${identifiant.name} (${recoit})`, ligne: identifiant.loc.start.line };
}

/** Une lettre libre qui reçoit autre chose que son sens : « const x = new XMLSerializer() », « h = "<b>" ». */
function lettreAvecUneValeur(identifiant, valeur, resultat) {
  if (!LETTRES_LIBRES.has(identifiant.name)) return;
  if (identifiant.name === "e" && valeur && estErreurOuEvenement(valeur)) return;
  const recoit = ceQueRecoit(valeur);
  if (recoit) resultat["lettre-detournee"].push(trouvaille(identifiant, recoit));
}

/** Une paire ou un triplet déstructuré (« const [x, y, bleu] = … ») : les lettres de coordonnée y sont détournées
    quand un autre membre n'est pas une coordonnée. Une paire de coordonnées garde son sens. */
function lettresDansUneListe(motif, resultat) {
  const membres = motif.elements.filter(membre => membre?.type === "Identifier");
  const coordonnees = membres.filter(membre => COORDONNEES.has(membre.name));
  const etrangers = membres.filter(membre => !MEMBRES_DE_COORDONNEES.has(membre.name));
  if (!coordonnees.length || !etrangers.length) return;
  for (const coordonnee of coordonnees)
    resultat["lettre-detournee"].push(trouvaille(coordonnee, `avec ${etrangers[0].name}`));
}

/** « for (const x of liste) » : une lettre de coordonnée, « e » ou « n » prise pour un élément quelconque de la liste. */
function lettreDeBoucle(noeud, resultat) {
  const declaration = noeud.left.type === "VariableDeclaration" ? noeud.left.declarations[0] : null;
  const identifiant = declaration?.id;
  if (identifiant?.type !== "Identifier") return;
  if (COORDONNEES.has(identifiant.name) || identifiant.name === "e" || identifiant.name === "n")
    resultat["lettre-detournee"].push(trouvaille(identifiant, "élément d'une liste"));
}

/** Les lettres détournées d'un nœud de l'arbre, ajoutées à la mesure « lettre-detournee » du résultat. */
function noterLettresDetournees(noeud, resultat) {
  if (noeud.type === "VariableDeclarator") {
    if (noeud.id.type === "Identifier") lettreAvecUneValeur(noeud.id, noeud.init, resultat);
    else if (noeud.id.type === "ArrayPattern") lettresDansUneListe(noeud.id, resultat);
  } else if (noeud.type === "AssignmentExpression" && noeud.operator === "=") {
    if (noeud.left.type === "Identifier") lettreAvecUneValeur(noeud.left, noeud.right, resultat);
    else if (noeud.left.type === "ArrayPattern") lettresDansUneListe(noeud.left, resultat);
  } else if (noeud.type === "ForOfStatement") lettreDeBoucle(noeud, resultat);
  else if (/Function/.test(noeud.type))
    for (const parametre of noeud.params)
      if (parametre.type === "ArrayPattern") lettresDansUneListe(parametre, resultat);
}

export { noterLettresDetournees };

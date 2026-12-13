/* Les noms courts posés dans le HTML et dans les styles : classes CSS, identifiants (« id ») et attributs « data- ».
   Lus par build/noms.mjs (mesure « nom-html-court ») ; ce fichier ne fait que les trouver.

   Où l'on cherche (seulement dans src/ : le HTML d'une page se fabrique dans le JavaScript) :
   - une feuille de style (.css) : les sélecteurs (« .mtG », « #mtRe », « [data-c] ») ; ni les déclarations, ni les
     commentaires, ni les chaînes ne comptent ;
   - le JavaScript : le HTML des chaînes et des gabarits (« class="mt mtG" », « id="mtRe" », « data-c="3" »), les
     méthodes « classList.add / remove / toggle / contains / replace », « className = … », « getElementById(…) »,
     les sélecteurs de « querySelector », « querySelectorAll », « closest » et « matches », « dataset.c » ;
   - une appli intégrée (index.html) : son HTML, ses <style> et ses <script>.

   Un nom est court quand il a MAX_CLASSE caractères ou moins (une classe), MAX_ID (un identifiant) ou MAX_DATA (la
   partie après « data- »). Les noms de build/noms-html-admis.txt (« classe on », « id … », « data … ») sont des mots que
   tout le monde lit : ils ne comptent pas. Un nom compte une fois par fichier, à la ligne où il apparaît d'abord ;
   le nombre de ses emplois dans le fichier est gardé (pour trouver les plus employés).

   Ce qu'on ne voit pas : une classe construite par morceaux (« "mt" + genre »), passée à une fonction qui fabrique un
   élément, ou lue dans une variable ; « element.id = "x" » (on ne sait pas s'il s'agit d'un élément ou d'une donnée). */
import fs from "node:fs";
import path from "node:path";

const MAX_CLASSE = 4;
const MAX_ID = 5;
const MAX_DATA = 2;
// remplace chaque « ${ … } » d'un gabarit : un nom qui le touche est incomplet, il n'est pas mesuré
const TROU = "\u0001";
const METHODES_DE_CLASSE = new Set(["add", "remove", "toggle", "contains", "replace"]);
const METHODES_DE_SELECTEUR = new Set(["querySelector", "querySelectorAll", "closest", "matches"]);

/** Les noms admis : Map « genre » → Set de noms. Une ligne « classe on » ou « data c » ; « # » commence un commentaire. */
function lireNomsAdmis(racine) {
  const admis = { classe: new Set(), id: new Set(), data: new Set() };
  const fichier = path.join(racine, "build", "noms-html-admis.txt");
  if (!fs.existsSync(fichier)) return admis;
  for (const ligne of fs.readFileSync(fichier, "utf8").split("\n")) {
    if (!ligne.trim() || ligne.startsWith("#")) continue;
    const [genre, nom] = ligne.trim().split(/\s+/);
    admis[genre]?.add(nom);
  }
  return admis;
}

/** Vrai pour un nom trop court de ce genre (« classe », « id » ou « data »), qui n'est pas dans la liste des admis. */
function estCourt(genre, nom, admis) {
  const maximum = { classe: MAX_CLASSE, id: MAX_ID, data: MAX_DATA }[genre];
  return nom.length <= maximum && !admis[genre].has(nom) && !nom.includes(TROU);
}

/** Note un nom court dans la mesure « nom-html-court » du résultat : une fois par fichier (ensuite, on compte ses emplois). */
function noterNom(resultat, admis, genre, nom, ligne) {
  if (!estCourt(genre, nom, admis)) return;
  const etiquette = genre === "data" ? `data-${nom}` : `${genre} ${nom}`;
  const mesure = resultat["nom-html-court"];
  const deja = mesure.find(trouve => trouve.nom === etiquette);
  if (deja) deja.emplois++;
  else mesure.push({ nom: etiquette, ligne, emplois: 1 });
}

/** Les mots d'une valeur d'attribut « class » (séparés par des espaces), sans ceux qui touchent un « ${ … } ». */
function motsDeClasse(valeur) {
  return valeur.split(/\s+/).filter(mot => mot && !mot.includes(TROU));
}

/** Le numéro de ligne (à partir de 1) d'une position dans un texte, décalé de « premiere » (ligne du texte). */
function ligneDe(texte, position, premiere) {
  let lignes = 0;
  for (let i = 0; i < position; i++) if (texte.charCodeAt(i) === 10) lignes++;
  return premiere + lignes;
}

/** Vrai si un nom trouvé (« trouve », résultat d'une expression régulière) est suivi d'un « ${ … } » : il est incomplet. */
function estIncomplet(texte, trouve) {
  return texte[trouve.index + trouve[0].length] === TROU;
}

/** Le HTML d'un texte (une chaîne, un gabarit, un fichier) : « class="…" », « id="…" » et « data-x » (avec ou sans valeur). */
function nomsDuHtml(texte, premiere, resultat, admis) {
  for (const trouve of texte.matchAll(/(?<![\w-])class\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
    for (const mot of motsDeClasse(trouve[1] ?? trouve[2]))
      noterNom(resultat, admis, "classe", mot, ligneDe(texte, trouve.index, premiere));
  for (const trouve of texte.matchAll(/(?<![\w-])id\s*=\s*(?:"([^"\s]*)"|'([^'\s]*)')/g))
    noterNom(resultat, admis, "id", trouve[1] ?? trouve[2], ligneDe(texte, trouve.index, premiere));
  for (const trouve of texte.matchAll(/(?<![\w-])data-([a-z][a-z0-9-]*)/g))
    if (!estIncomplet(texte, trouve))
      noterNom(resultat, admis, "data", trouve[1], ligneDe(texte, trouve.index, premiere));
}

/** Un sélecteur CSS (une feuille, ou l'argument de « querySelector ») : « .classe », « #id », « [data-x… ». */
function nomsDuSelecteur(selecteur, premiere, resultat, admis) {
  for (const trouve of selecteur.matchAll(/(?<![\w\d])\.([A-Za-z_][\w-]*)/g))
    noterNom(resultat, admis, "classe", trouve[1], ligneDe(selecteur, trouve.index, premiere));
  for (const trouve of selecteur.matchAll(/#([A-Za-z_][\w-]*)/g))
    noterNom(resultat, admis, "id", trouve[1], ligneDe(selecteur, trouve.index, premiere));
  for (const trouve of selecteur.matchAll(/\[\s*data-([\w-]+)/g))
    noterNom(resultat, admis, "data", trouve[1], ligneDe(selecteur, trouve.index, premiere));
}

/** Le texte avec les parties qui correspondent à l'expression remplacées par des espaces (les retours à la ligne restent :
    les numéros de ligne ne bougent pas). */
function effacer(texte, expression) {
  return texte.replace(expression, partie => partie.replace(/[^\n]/g, " "));
}

/** Les noms d'une feuille de style : ceux des sélecteurs seulement (le texte avant chaque « { » qui n'est pas une règle
    en « @ »). Les commentaires et les chaînes sont effacés d'abord : un « . » ou un « # » qui s'y trouve n'est pas un nom. */
function nomsDeLaFeuille(texte, premiere, resultat, admis) {
  const propre = effacer(effacer(texte, /\/\*[\s\S]*?\*\//g), /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g);
  let debut = 0;
  for (let i = 0; i < propre.length; i++) {
    const signe = propre[i];
    if (signe !== "{" && signe !== "}" && signe !== ";") continue;
    const entete = propre.slice(debut, i);
    if (signe === "{" && !entete.trim().startsWith("@"))
      nomsDuSelecteur(entete, ligneDe(propre, debut, premiere), resultat, admis);
    debut = i + 1;
  }
}

/** Le texte d'une chaîne ou d'un gabarit du JavaScript, avec un TROU à la place de chaque « ${ … } » ; null pour un autre
    nœud. « lignes » : pour chaque morceau, la position où il commence dans le texte et sa ligne dans le fichier. */
function texteDeChaine(noeud) {
  if (noeud.type === "Literal" && typeof noeud.value === "string")
    return { texte: noeud.value, ligne: noeud.loc.start.line };
  if (noeud.type !== "TemplateLiteral") return null;
  const morceaux = noeud.quasis.map(quasi => quasi.value.cooked ?? quasi.value.raw);
  return { texte: morceaux.join(TROU), ligne: noeud.loc.start.line };
}

/** Le nom d'une méthode appelée (« classList.add(…) » → « add »), sans le nom de l'objet ; « classList » si l'objet de
    l'appel est « x.classList ». */
function appelDe(noeud) {
  if (noeud.type !== "CallExpression" || noeud.callee.type !== "MemberExpression" || noeud.callee.computed) return null;
  const objet = noeud.callee.object;
  const surListeDeClasses = objet.type === "MemberExpression" && objet.property?.name === "classList";
  return { methode: noeud.callee.property.name, surListeDeClasses };
}

/** Ce qu'un appel de méthode apprend : les classes de « classList.add(…) », les sélecteurs de « querySelector(…) »,
    l'identifiant de « getElementById(…) », l'attribut posé par « setAttribute("id" | "class" | "data-x", …) ». */
function nomsDeLAppel(noeud, resultat, admis) {
  const appel = appelDe(noeud);
  if (!appel) return;
  const premier = noeud.arguments[0] && texteDeChaine(noeud.arguments[0]);
  if (appel.surListeDeClasses && METHODES_DE_CLASSE.has(appel.methode)) {
    for (const argument of noeud.arguments) {
      const chaine = texteDeChaine(argument);
      if (chaine) for (const mot of motsDeClasse(chaine.texte)) noterNom(resultat, admis, "classe", mot, chaine.ligne);
    }
  } else if (METHODES_DE_SELECTEUR.has(appel.methode) && premier)
    nomsDuSelecteur(premier.texte, premier.ligne, resultat, admis);
  else if (appel.methode === "getElementById" && premier) noterNom(resultat, admis, "id", premier.texte, premier.ligne);
  else if (appel.methode === "setAttribute" && premier && noeud.arguments[1]) {
    const valeur = texteDeChaine(noeud.arguments[1]);
    if (premier.texte === "id" && valeur) noterNom(resultat, admis, "id", valeur.texte, valeur.ligne);
    if (premier.texte === "class" && valeur)
      for (const mot of motsDeClasse(valeur.texte)) noterNom(resultat, admis, "classe", mot, valeur.ligne);
  }
}

/** « element.className = "a b" » et « { className: "a b" } » : les classes posées par une chaîne. */
function nomsDeClassName(noeud, resultat, admis) {
  let cle = null;
  let valeur = null;
  if (noeud.type === "AssignmentExpression" && !noeud.left.computed) {
    cle = noeud.left.property?.name;
    valeur = noeud.right;
  } else if (noeud.type === "Property" && !noeud.computed) {
    cle = noeud.key.name ?? noeud.key.value;
    valeur = noeud.value;
  }
  if (cle !== "className" && cle !== "class") return;
  const chaine = valeur && texteDeChaine(valeur);
  if (chaine) for (const mot of motsDeClasse(chaine.texte)) noterNom(resultat, admis, "classe", mot, chaine.ligne);
}

/** « element.dataset.c » et « const { c } = element.dataset » : l'attribut « data-c ». */
function nomsDeDataset(noeud, resultat, admis) {
  if (
    noeud.type === "MemberExpression" &&
    noeud.object.type === "MemberExpression" &&
    noeud.object.property?.name === "dataset"
  ) {
    const nom = noeud.computed ? noeud.property.value : noeud.property.name;
    if (typeof nom === "string") noterNom(resultat, admis, "data", nom, noeud.loc.start.line);
  }
  if (
    noeud.type === "VariableDeclarator" &&
    noeud.id.type === "ObjectPattern" &&
    noeud.init?.property?.name === "dataset"
  )
    for (const propriete of noeud.id.properties)
      if (propriete.key?.name) noterNom(resultat, admis, "data", propriete.key.name, propriete.loc.start.line);
}

/** Les noms HTML d'un nœud du JavaScript : le HTML d'une chaîne, puis les gestes qui posent ou lisent un nom. */
function nomsDuNoeud(noeud, resultat, admis) {
  const chaine = texteDeChaine(noeud);
  if (chaine) nomsDuHtml(chaine.texte, chaine.ligne, resultat, admis);
  nomsDeLAppel(noeud, resultat, admis);
  nomsDeClassName(noeud, resultat, admis);
  nomsDeDataset(noeud, resultat, admis);
}

/** Le HTML d'une page (index.html d'une appli intégrée) sans ses <style> ni ses <script> : « class="…" », « id="…" »,
    « data-x ». Les deux autres parties sont lues à part, par la feuille de style et par le JavaScript. */
function nomsDeLaPage(texte, resultat, admis) {
  const marque = effacer(effacer(texte, /<script\b[\s\S]*?<\/script>/g), /<style\b[\s\S]*?<\/style>/g);
  nomsDuHtml(marque, 1, resultat, admis);
}

/** Les blocs <style> d'une page : { texte, ligne } pour chacun (la ligne où commence le texte). */
function blocsDeStyle(texte) {
  return [...texte.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(trouve => {
    const debut = trouve.index + trouve[0].indexOf(">") + 1;
    return { texte: trouve[1], ligne: ligneDe(texte, debut, 1) };
  });
}

export { lireNomsAdmis, nomsDuNoeud, nomsDeLaFeuille, nomsDeLaPage, blocsDeStyle, MAX_CLASSE, MAX_ID, MAX_DATA };

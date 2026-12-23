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
   le nombre de ses emplois dans le fichier est gardé (pour trouver les plus employés), et s'il y est « posé » : écrit
   dans du HTML (« class="…" », « id="…" », « data-x="…" »), par « classList.add / toggle / replace », « className »,
   « setAttribute » ou « dataset.x = … ». Un sélecteur (une feuille, « querySelector »), « getElementById »,
   « classList.contains / remove » ou la lecture de « dataset.x » ne font que le lire : build/noms.mjs compte un nom
   seulement dans les fichiers qui le posent (et, s'il n'est posé nulle part, dans chaque fichier qui le lit).

   Un nom compte dans UNE seule des trois mesures, la première qui le retient :
   - nom-html-court : la longueur ci-dessus (« mtG », « mtRe », « data-c ») ;
   - nom-html-colle : une classe ou un identifiant « collé » (« lnApe », « ppOut », « btnIc », « t-plus ») : plusieurs
     morceaux dont l'un a 3 lettres ou moins sans être un mot du lexique. Les minuscules et la majuscule du morceau
     suivant disent qu'un préfixe d'abréviation a été collé à un mot, quelle que soit la longueur du nom ;
   - nom-html-moyen : une classe ou un identifiant d'un seul morceau de 5 ou 6 caractères (« phead », « pbody ») qui
     n'est pas un mot admis : une abréviation tient souvent en 5 ou 6 lettres (« prim », « phead »).
   Le lexique d'un morceau court : MORCEAUX_PERMIS ci-dessous, les formats de papier (« a4 »), les nombres et les noms
   admis de build/noms-html-admis.txt.

   Ce qu'on ne voit pas : une classe construite par morceaux (« "mt" + genre »), passée à une fonction qui fabrique un
   élément, ou lue dans une variable ; « element.id = "x" » (on ne sait pas s'il s'agit d'un élément ou d'une donnée). */
import fs from "node:fs";
import path from "node:path";

const MAX_CLASSE = 4;
const MAX_ID = 5;
const MAX_DATA = 2;
// au-delà du « court », une classe ou un identifiant de 5 ou 6 caractères reste compté tant que ce n'est pas un mot admis
const MAX_MOYEN = 6;
// les petits mots que tout le monde lit, quand ils sont un morceau d'un nom en plusieurs morceaux (« mot-cle », « pdfZone »)
const MORCEAUX_PERMIS = new Set([
  "ok",
  "on",
  "off",
  "de",
  "du",
  "en",
  "et",
  "ou",
  "au",
  "un",
  "le",
  "la",
  "les",
  "des",
  "sur",
  "par",
  "pas",
  "aux",
  "bas",
  "mot",
  "jeu",
  "vue",
  "nom",
  "fin",
  "gap",
  "pdf",
  "css",
  "html",
  "svg",
  "url",
  "png",
  "jpg",
  "ia",

  "tab",
  "bar",
  "row",
  "tag",
  "nav",
  "top",
  "box",
  "new",
  "old",
]);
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

/** Vrai pour un morceau de nom qui se lit sans aide : un mot du lexique, un format de papier ou un nombre, un mot admis,
    ou un mot de 4 lettres ou plus (un morceau long n'est pas une abréviation collée). */
function estMorceauLisible(morceau, admis) {
  const minuscule = morceau.toLowerCase();
  return (
    morceau.length > 3 ||
    /^\d+$/.test(morceau) ||
    /^a[345]$/.test(minuscule) ||
    MORCEAUX_PERMIS.has(minuscule) ||
    admis.classe.has(minuscule) ||
    admis.id.has(minuscule)
  );
}

/** Vrai pour une classe ou un identifiant « collé » : en plusieurs morceaux (une majuscule, « - » ou « _ » les sépare)
    dont un a trois lettres ou moins sans être lisible (« lnApe » : « ln » ; « btnIc » : « Ic » ; « t-plus » : « t »). */
function estColle(nom, admis) {
  return decouper(nom).some(morceau => !estMorceauLisible(morceau, admis));
}

/** Les morceaux d'un nom : séparés par « - », « _ » ou par une majuscule qui suit une minuscule (« lnApe » : « ln », « Ape »). */
function decouper(nom) {
  return nom.split(/[-_]|(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean);
}

/** La mesure qui retient un nom (« nom-html-court », « nom-html-colle » ou « nom-html-moyen »), ou null s'il se lit :
    c'est un mot admis, il est incomplet (il touche un « ${ … } »), ou il est assez long et d'un seul morceau. */
function mesureDuNom(genre, nom, admis) {
  if (nom.includes(TROU) || admis[genre].has(nom)) return null;
  const court = { classe: MAX_CLASSE, id: MAX_ID, data: MAX_DATA }[genre];
  if (nom.length <= court) return "nom-html-court";
  if (genre === "data") return null;
  if (decouper(nom).length > 1) return estColle(nom, admis) ? "nom-html-colle" : null;
  return nom.length <= MAX_MOYEN ? "nom-html-moyen" : null;
}

/** Note un nom dans la mesure qui le retient : une fois par fichier (ensuite, on compte ses emplois) ; « pose » : le
    fichier le pose (vrai dès qu'un de ses emplois le pose), sinon il ne fait que le lire. */
function noterNom(resultat, admis, genre, nom, ligne, pose = true) {
  const mesure = mesureDuNom(genre, nom, admis);
  if (!mesure) return;
  const etiquette = genre === "data" ? `data-${nom}` : `${genre} ${nom}`;
  const deja = resultat[mesure].find(trouve => trouve.nom === etiquette);
  if (deja) {
    deja.emplois++;
    deja.pose ||= pose;
  } else resultat[mesure].push({ nom: etiquette, ligne, emplois: 1, pose });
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
    if (!estIncomplet(texte, trouve)) {
      const dansUnSelecteur = /\[\s*$/.test(texte.slice(Math.max(0, trouve.index - 3), trouve.index));
      noterNom(resultat, admis, "data", trouve[1], ligneDe(texte, trouve.index, premiere), !dansUnSelecteur);
    }
}

/** Un sélecteur CSS (une feuille, ou l'argument de « querySelector ») : « .classe », « #id », « [data-x… », lus. */
function nomsDuSelecteur(selecteur, premiere, resultat, admis) {
  for (const trouve of selecteur.matchAll(/(?<![\w\d])\.([A-Za-z_][\w-]*)/g))
    noterNom(resultat, admis, "classe", trouve[1], ligneDe(selecteur, trouve.index, premiere), false);
  for (const trouve of selecteur.matchAll(/#([A-Za-z_][\w-]*)/g))
    noterNom(resultat, admis, "id", trouve[1], ligneDe(selecteur, trouve.index, premiere), false);
  for (const trouve of selecteur.matchAll(/\[\s*data-([\w-]+)/g))
    noterNom(resultat, admis, "data", trouve[1], ligneDe(selecteur, trouve.index, premiere), false);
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

/** Ce qu'un appel de méthode apprend : les classes de « classList.add(…) » (posées, sauf par « contains » et « remove »),
    les sélecteurs de « querySelector(…) » et l'identifiant de « getElementById(…) » (lus), l'attribut posé par
    « setAttribute("id" | "class" | "data-x", …) ». */
function nomsDeLAppel(noeud, resultat, admis) {
  const appel = appelDe(noeud);
  if (!appel) return;
  const premier = noeud.arguments[0] && texteDeChaine(noeud.arguments[0]);
  if (appel.surListeDeClasses && METHODES_DE_CLASSE.has(appel.methode)) {
    const pose = appel.methode !== "contains" && appel.methode !== "remove";
    for (const argument of noeud.arguments) {
      const chaine = texteDeChaine(argument);
      if (chaine)
        for (const mot of motsDeClasse(chaine.texte)) noterNom(resultat, admis, "classe", mot, chaine.ligne, pose);
    }
  } else if (METHODES_DE_SELECTEUR.has(appel.methode) && premier)
    nomsDuSelecteur(premier.texte, premier.ligne, resultat, admis);
  else if (appel.methode === "getElementById" && premier)
    noterNom(resultat, admis, "id", premier.texte, premier.ligne, false);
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

/** Le nom lu ou posé par « element.dataset.c » (« c »), ou null pour un autre nœud. */
function nomDuDataset(noeud) {
  if (noeud?.type !== "MemberExpression" || noeud.object.type !== "MemberExpression") return null;
  if (noeud.object.property?.name !== "dataset") return null;
  const nom = noeud.computed ? noeud.property.value : noeud.property.name;
  return typeof nom === "string" ? nom : null;
}

/** « element.dataset.c » (lu) ou « element.dataset.c = … » (posé), et « const { c } = element.dataset » (lu) :
    l'attribut « data-c ». */
function nomsDeDataset(noeud, resultat, admis) {
  const nomLu = nomDuDataset(noeud);
  if (nomLu) noterNom(resultat, admis, "data", nomLu, noeud.loc.start.line, false);
  const pose = noeud.type === "AssignmentExpression" && nomDuDataset(noeud.left);
  if (pose) noterNom(resultat, admis, "data", pose, noeud.loc.start.line);
  if (
    noeud.type === "VariableDeclarator" &&
    noeud.id.type === "ObjectPattern" &&
    noeud.init?.property?.name === "dataset"
  )
    for (const propriete of noeud.id.properties)
      if (propriete.key?.name) noterNom(resultat, admis, "data", propriete.key.name, propriete.loc.start.line, false);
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

export {
  lireNomsAdmis,
  nomsDuNoeud,
  nomsDeLaFeuille,
  nomsDeLaPage,
  blocsDeStyle,
  mesureDuNom,
  MAX_CLASSE,
  MAX_ID,
  MAX_DATA,
  MAX_MOYEN,
};

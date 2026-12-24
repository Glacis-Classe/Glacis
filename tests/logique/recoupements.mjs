/* Contrôles croisés : deux noms qui doivent se répondre d'un fichier à l'autre, et qu'un renommage oublié sépare sans
   qu'aucune erreur ne le dise (un bouton « Fermer » sans effet, un tableau qui perd ses couleurs). Lus par
   tests/logique/recoupements.test.js (docs/TESTS.md § 1 quater).

   Deux mondes, qui ne se voient pas : la page de Glacis (src/) et les applis intégrées (atelier-applis/, avec leur
   canevas commun). Dans chacun :
   - attributs « data- » : ceux que le code écrit (HTML, dataset, setAttribute) et ceux qu'il lit (sélecteur
     « [data-… » du JavaScript ou du CSS, dataset, getAttribute, hasAttribute) ;
   - classes : celles que le code pose (class="…", classList, className, { class: … }), celles qu'une feuille de style
     connaît, et celles que le code cherche (sélecteur « .nom », classList.contains).

   Le JavaScript est lu par un analyseur (acorn) et ses variables suivies (eslint-scope) : « const donnees =
   bouton.dataset; donnees.x » est une lecture de « data-x », et une classe rangée dans une variable avant d'être posée
   est retrouvée.

   Ce qui ne se voit pas : un nom fabriqué entièrement par le programme (« data-${attribut} », une classe rendue par
   une fonction). Un début de nom fixe suffit à une classe (« numeroClasse » + rang). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import * as eslintScope from "eslint-scope";
import estraverse from "estraverse";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/* les dossiers de chaque monde */
const MONDES = {
  glacis: ["src"],
  // les sources seules : les dossiers voisins contiennent les applis déjà fabriquées à partir d'elles
  applis: ["atelier-applis/_sources", "atelier-applis/_canevas", "atelier-applis/_modele"],
};
/* au-delà, les combinaisons d'un gabarit ne sont plus formées une à une : ses morceaux sont lus séparément */
const COMBINAISONS_AU_PLUS = 64;
/* « Glacis.html » n'est pas un sélecteur qui cherche la classe « html » */
const EXTENSIONS = /^(html?|m?js|json|css|png|jpe?g|svg|webp|ico|pdf|docx|xlsx|odt|md|txt|zip|mp3|deb|exe)$/;
/* tient la place d'une partie que seul le programme en marche connaît */
const INCONNU = "*";

/** Les fichiers .js, .css et .html d'un dossier et de ses sous-dossiers, sans les scénarios des applis ni les paquets.
 *  @param {string} dossier chemin depuis la racine @returns {{ chemin: string, texte: string }[]} */
function fichiersSources(dossier) {
  const trouves = [];
  for (const entree of fs.readdirSync(path.join(RACINE, dossier), { withFileTypes: true })) {
    const chemin = `${dossier}/${entree.name}`;
    if (entree.isDirectory()) {
      if (!["tests", "node_modules"].includes(entree.name)) trouves.push(...fichiersSources(chemin));
    } else if (/\.(m?js|css|html)$/.test(entree.name))
      trouves.push({ chemin, texte: fs.readFileSync(path.join(RACINE, chemin), "utf8") });
  }
  return trouves;
}

/** Ce qu'on a relevé dans un monde : chaque collection va d'un nom au premier endroit où il a été vu. */
function releveVide() {
  return {
    attributsEcrits: new Map(),
    attributsLus: new Map(),
    classesPosees: new Map(),
    classesStylees: new Map(),
    classesCherchees: new Map(),
  };
}

/** Note un nom et l'endroit, s'il n'est pas déjà noté. */
function noter(collection, nom, endroit) {
  if (nom && !collection.has(nom)) collection.set(nom, endroit);
}

/** Le nom d'attribut d'une propriété de dataset (« ongletFiches » → « onglet-fiches »). */
const nomDAttribut = propriete => propriete.replace(/[A-Z]/g, lettre => "-" + lettre.toLowerCase());

/** Les attributs d'un texte : « [data-… » et « attr(data-… » sont des lectures, le reste (du HTML) des écritures. */
function lireLesAttributs(texte, releve, endroit) {
  for (const trouve of texte.matchAll(/(\[\s*|attr\(\s*)?(?<![\w-])data-([a-z0-9-]+)/g)) {
    const [, lecture, nom] = trouve;
    // « data-col-${rang} » : un nom que seul le programme finit
    if (nom.endsWith("-")) continue;
    noter(lecture ? releve.attributsLus : releve.attributsEcrits, nom, endroit);
  }
}

/** Les classes qu'une feuille de style connaît : les « .nom » de ses sélecteurs, sans les déclarations. */
function lireLaFeuille(texte, releve, endroit) {
  const selecteurs = texte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{[^{}]*\}/g, "{}");
  for (const [, nom] of selecteurs.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) noter(releve.classesStylees, nom, endroit);
  lireLesAttributs(texte, releve, endroit);
}

/** Toutes les façons de réunir un morceau de chaque liste (le texte d'un gabarit, d'une addition). Trop nombreuses :
 *  chaque morceau est rendu à part. @param {string[][]} listes @returns {string[]} */
function combiner(listes) {
  let textes = [""];
  for (const liste of listes) {
    textes = textes.flatMap(debut => liste.map(suite => debut + suite));
    if (textes.length > COMBINAISONS_AU_PLUS) return [listes.flat().join(" ")];
  }
  return textes;
}

/** Les expressions écrites dans la variable qu'un nom désigne (déclaration et affectations). */
function ecrituresDe(identifiant, portees) {
  const variable = portees.get(identifiant);
  if (!variable) return [];
  return variable.references.filter(reference => reference.writeExpr).map(reference => reference.writeExpr);
}

/* comment lire la valeur de chaque sorte d'expression ; « lire » suit une de ses parties */
const VALEURS_PAR_SORTE = {
  Literal: noeud => [typeof noeud.value === "string" ? noeud.value : INCONNU],
  // le texte d'un gabarit : ses morceaux fixes et, entre eux, ce que chaque « ${…} » peut valoir
  TemplateLiteral: (noeud, lire) =>
    combiner(
      noeud.quasis.flatMap((morceau, rang) =>
        rang < noeud.expressions.length
          ? [[morceau.value.cooked ?? ""], lire(noeud.expressions[rang])]
          : [[morceau.value.cooked ?? ""]]
      )
    ),
  TaggedTemplateExpression: (noeud, lire) => lire(noeud.quasi),
  ConditionalExpression: (noeud, lire) => [...lire(noeud.consequent), ...lire(noeud.alternate)],
  LogicalExpression: (noeud, lire) => [...(noeud.operator === "&&" ? [""] : lire(noeud.left)), ...lire(noeud.right)],
  BinaryExpression: (noeud, lire) =>
    noeud.operator === "+" ? combiner([lire(noeud.left), lire(noeud.right)]) : [INCONNU],
  Identifier: (noeud, lire, portees) => {
    const ecrites = ecrituresDe(noeud, portees);
    return ecrites.length ? ecrites.flatMap(lire) : [INCONNU];
  },
  ArrayExpression: (noeud, lire) => [noeud.elements.flatMap(element => (element ? lire(element) : [])).join(" ")],
  CallExpression: (noeud, lire) => valeursDUnAppel(noeud, lire),
};

/** Les textes qu'une expression peut valoir ; INCONNU pour ce que seul le programme sait.
 *  @returns {string[]} */
function valeursPossibles(noeud, portees, dejaVus = new Set()) {
  if (!noeud || dejaVus.has(noeud) || !VALEURS_PAR_SORTE[noeud.type]) return [INCONNU];
  const lire = suivant => valeursPossibles(suivant, portees, new Set([...dejaVus, noeud]));
  return VALEURS_PAR_SORTE[noeud.type](noeud, lire, portees);
}

/** Les textes rendus par les appels qu'on sait suivre (« [..].filter(Boolean).join(" ") », « texte.trim() »). */
function valeursDUnAppel(appel, lire) {
  const methode = appel.callee.type === "MemberExpression" ? appel.callee.property.name : "";
  if (["join", "filter", "trim"].includes(methode)) return lire(appel.callee.object);
  return [INCONNU];
}

/** Note les classes d'une valeur de l'attribut class (des noms séparés par des blancs), fichier par fichier. */
function poserLesClasses(valeur, releve, endroit) {
  const fichier = endroit.split(":")[0];
  for (const nom of valeur.split(/\s+/))
    if (/^[\w*-]+$/.test(nom) && /[A-Za-z_]/.test(nom)) noter(releve.classesPosees, `${fichier} ${nom}`, endroit);
}

/** Ce qu'un texte écrit dans le code contient : des attributs, des classes posées (class="…"), des feuilles de style
 *  (<style>) et des classes cherchées (un sélecteur « .nom »). */
function lireLeHtml(texte, releve, endroit) {
  if (estUneFeuille(texte)) return lireLaFeuille(texte, releve, endroit);
  lireLesAttributs(texte, releve, endroit);
  for (const [, , valeur] of texte.matchAll(/(?<![\w.-])class=(["'])([\s\S]*?)\1/g))
    poserLesClasses(valeur, releve, endroit);
  for (const [, feuille] of texte.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) lireLaFeuille(feuille, releve, endroit);
}

/** Vrai pour un texte qui est une feuille de style écrite dans le programme (les pages à imprimer). */
const estUneFeuille = texte => !texte.includes("<") && /[.#\w\]-]\s*\{\s*-{0,2}[a-z-]+\s*:/.test(texte);

/** Les classes cherchées par un texte qui ressemble à un sélecteur (« .nom », « #liste .nom:hover ») : ni du HTML, ni
 *  plusieurs lignes, ni la fin d'un nom de fichier. */
function lireLeSelecteur(texte, releve, endroit) {
  if (/<[\w/!]|\n/.test(texte)) return;
  for (const [, nom] of texte.matchAll(/(?<=^|[\s,>+~(\]*)\w-])\.(-?[A-Za-z_][\w-]*)/g))
    if (!EXTENSIONS.test(nom)) noter(releve.classesCherchees, nom, endroit);
}

/** Vrai pour « x.dataset », pour une variable qui l'a reçu (« const donnees = bouton.dataset ») et pour un paramètre
 *  à qui un appel le passe (« actionFiche(donnees) »). */
function estUnDataset(noeud, programme, dejaVus = new Set()) {
  const expression = noeud?.type === "ChainExpression" ? noeud.expression : noeud;
  if (expression?.type === "MemberExpression") return expression.property.name === "dataset";
  if (expression?.type !== "Identifier") return false;
  const variable = programme.portees.get(expression);
  if (!variable || dejaVus.has(variable)) return false;
  dejaVus.add(variable);
  const [definition] = variable.defs;
  if (definition?.type === "Parameter") {
    const fonction = programme.nomsDesFonctions.get(definition.node);
    if (programme.parametresDataset.has(`${fonction} ${definition.index}`)) return true;
  }
  return ecrituresDe(expression, programme.portees).some(ecrite => estUnDataset(ecrite, programme, dejaVus));
}

/** Le nom sous lequel une fonction est appelée (déclaration, méthode, variable), ou null. */
function nomDeLaFonction(noeud, parent) {
  if (noeud.id) return noeud.id.name;
  if (["Property", "MethodDefinition"].includes(parent.type)) return parent.key.name ?? null;
  return parent.type === "VariableDeclarator" ? (parent.id.name ?? null) : null;
}

/** Premier passage sur un monde : les noms des fonctions, et les paramètres à qui un « dataset » est passé. */
function reperer(programmes) {
  const nomsDesFonctions = new Map();
  const parametresDataset = new Set();
  const appels = [];
  for (const programme of programmes)
    estraverse.traverse(programme.arbre, {
      enter(noeud, parent) {
        if (/Function/.test(noeud.type)) nomsDesFonctions.set(noeud, nomDeLaFonction(noeud, parent ?? noeud));
        if (noeud.type === "CallExpression") appels.push({ appel: noeud, programme });
      },
      fallback: "iteration",
    });
  for (const programme of programmes) Object.assign(programme, { nomsDesFonctions, parametresDataset });
  for (const { appel, programme } of appels) {
    const appele = appel.callee.property?.name ?? appel.callee.name;
    appel.arguments.forEach((argument, rang) => {
      if (estUnDataset(argument, programme)) parametresDataset.add(`${appele} ${rang}`);
    });
  }
}

/** « donnees.x » : une écriture à gauche d'un « = », sinon une lecture. */
function lireUneProprieteDeDataset(noeud, parent, releve, endroit) {
  const propriete = noeud.computed ? noeud.property.value : noeud.property.name;
  if (typeof propriete !== "string") return;
  const nom = nomDAttribut(propriete);
  if (parent.type === "UnaryExpression" && parent.operator === "delete") return;
  const affectee = parent.type === "AssignmentExpression" && parent.left === noeud;
  if (affectee || parent.type === "UpdateExpression") noter(releve.attributsEcrits, nom, endroit);
  if (!affectee || parent.operator !== "=") noter(releve.attributsLus, nom, endroit);
}

/** « const { ongletNom } = element.dataset » : chaque nom est lu. */
function lireUneDecomposition(motif, releve, endroit) {
  for (const propriete of motif.properties)
    if (propriete.type === "Property") noter(releve.attributsLus, nomDAttribut(propriete.key.name), endroit);
}

/** Les appels qui nomment un attribut ou des classes : classList, getAttribute, setAttribute… */
function lireUnAppel(appel, portees, releve, endroit) {
  if (appel.callee.type !== "MemberExpression") return;
  const methode = appel.callee.property.name;
  const cible = appel.callee.object;
  const textes = rang => valeursPossibles(appel.arguments[rang], portees);
  if (cible.type === "MemberExpression" && cible.property.name === "classList") {
    // toggle : le second argument dit s'il faut poser, ce n'est pas un nom
    const rangs = methode === "toggle" ? [0] : appel.arguments.map((_, rang) => rang);
    for (const rang of rangs)
      for (const valeur of textes(rang))
        if (methode === "contains") noter(releve.classesCherchees, valeur, endroit);
        else poserLesClasses(valeur, releve, endroit);
    return;
  }
  if (methode === "setAttribute" && appel.arguments[0]?.value === "class")
    for (const valeur of textes(1)) poserLesClasses(valeur, releve, endroit);
  const attribut = /^data-([a-z0-9-]+)$/.exec(appel.arguments[0]?.value ?? "")?.[1];
  if (attribut && ["getAttribute", "hasAttribute"].includes(methode)) noter(releve.attributsLus, attribut, endroit);
}

/** « zone.className = … » et « el("div", { class: … }) » posent des classes. */
function lireUneClasseAffectee(noeud, portees, releve, endroit) {
  let valeur = null;
  if (noeud.type === "AssignmentExpression" && noeud.left.property?.name === "className") valeur = noeud.right;
  if (noeud.type === "Property" && ["class", "className"].includes(noeud.key.name ?? noeud.key.value))
    valeur = noeud.value;
  if (!valeur) return;
  for (const texte of valeursPossibles(valeur, portees)) poserLesClasses(texte, releve, endroit);
}

/** Un texte entre guillemets : du HTML, un sélecteur, ou le nom d'un attribut que le code fabrique. */
function lireUneChaine(noeud, parent, releve, endroit) {
  const methode = parent.type === "CallExpression" ? (parent.callee.property?.name ?? "") : "";
  // l'argument de getAttribute("data-x") est lu par lireUnAppel : ce n'est pas une écriture
  if (!methode.endsWith("Attribute") || methode === "setAttribute") lireLeHtml(noeud.value, releve, endroit);
  lireLeSelecteur(noeud.value, releve, endroit);
  // « data-${attribut} » : un nom composé, écrit tel quel dans le code, compte comme un attribut écrit
  if (/^[a-z]+(-[a-z0-9]+)+$/.test(noeud.value)) noter(releve.attributsEcrits, noeud.value, endroit);
}

/** Un nœud du programme : ce qu'il lit, écrit, pose ou cherche. */
function lireUnNoeud(noeud, parent, programme, releve) {
  const { portees } = programme;
  const endroit = `${programme.chemin}:${noeud.loc.start.line}`;
  if (noeud.type === "Literal" && typeof noeud.value === "string") lireUneChaine(noeud, parent, releve, endroit);
  if (noeud.type === "TemplateLiteral") {
    for (const texte of valeursPossibles(noeud, portees)) lireLeHtml(texte, releve, endroit);
    for (const morceau of noeud.quasis) lireLeSelecteur(morceau.value.cooked ?? "", releve, endroit);
  }
  if (noeud.type === "MemberExpression" && estUnDataset(noeud.object, programme))
    lireUneProprieteDeDataset(noeud, parent, releve, endroit);
  if (noeud.type === "VariableDeclarator" && noeud.id.type === "ObjectPattern" && estUnDataset(noeud.init, programme))
    lireUneDecomposition(noeud.id, releve, endroit);
  if (noeud.type === "CallExpression") lireUnAppel(noeud, portees, releve, endroit);
  lireUneClasseAffectee(noeud, portees, releve, endroit);
}

/** L'arbre d'un programme et, pour chaque nom lu ou écrit, la variable qu'il désigne. */
function analyser(texte, chemin) {
  const reglages = { ecmaVersion: "latest", locations: true, ranges: true };
  let arbre;
  try {
    arbre = acorn.parse(texte, { ...reglages, sourceType: "module" });
  } catch {
    arbre = acorn.parse(texte, { ...reglages, sourceType: "script" });
  }
  const portees = new Map();
  const gestionnaire = eslintScope.analyze(arbre, { ecmaVersion: 2026, sourceType: arbre.sourceType });
  for (const portee of gestionnaire.scopes)
    for (const reference of portee.references)
      if (reference.resolved) portees.set(reference.identifier, reference.resolved);
  return { arbre, portees, chemin };
}

/** Une page HTML : son balisage, puis ses scripts (un « @@NOM@@ », rempli à la construction, vaut zéro). */
function lireLaPage(texte, releve, chemin, programmes) {
  const scripts = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  lireLeHtml(texte.replace(scripts, ""), releve, chemin);
  for (const [, attributs, programme] of texte.matchAll(scripts)) {
    lireLesAttributs(attributs, releve, chemin);
    if (!attributs.includes("type=")) programmes.push(analyser(programme.replace(/@@\w+@@/g, "0"), chemin));
  }
}

/** Le relevé d'un ensemble de fichiers (@param fichiers : { chemin, texte }). */
function relever(fichiers) {
  const releve = releveVide();
  const programmes = [];
  for (const { chemin, texte } of fichiers)
    if (chemin.endsWith(".css")) lireLaFeuille(texte, releve, chemin);
    else if (chemin.endsWith(".html")) lireLaPage(texte, releve, chemin, programmes);
    else programmes.push(analyser(texte, chemin));
  reperer(programmes);
  for (const programme of programmes)
    estraverse.traverse(programme.arbre, {
      enter(noeud, parent) {
        lireUnNoeud(noeud, parent ?? noeud, programme, releve);
      },
      fallback: "iteration",
    });
  return releve;
}

/** Le relevé de chaque monde du dépôt : { glacis, applis }. */
function releverLeDepot() {
  return Object.fromEntries(
    Object.entries(MONDES).map(([monde, dossiers]) => [monde, relever(dossiers.flatMap(fichiersSources))])
  );
}

/** Les attributs que le code attend et que rien n'écrit : « nom (endroit) ». */
function attributsAttendusJamaisEcrits(releve) {
  return [...releve.attributsLus]
    .filter(([nom]) => !releve.attributsEcrits.has(nom))
    .map(([nom, endroit]) => `data-${nom} (lu dans ${endroit})`);
}

/** Vrai si une feuille de style ou un sélecteur connaît cette classe (« numeroClasse* » : un début de nom suffit). */
function classeConnue(nom, releve) {
  if (!nom.includes(INCONNU)) return releve.classesStylees.has(nom) || releve.classesCherchees.has(nom);
  const motif = new RegExp(`^${nom.split(INCONNU).join("[\\w-]*")}$`);
  return [...releve.classesStylees.keys(), ...releve.classesCherchees.keys()].some(connue => motif.test(connue));
}

/** Les classes posées qu'aucune feuille ne met en forme et qu'aucun sélecteur ne cherche : « fichier classe ». */
function classesSansStyle(releve) {
  return [...releve.classesPosees.keys()].filter(cle => {
    const nom = cle.split(" ")[1];
    return nom.replaceAll(INCONNU, "") && !classeConnue(nom, releve);
  });
}

/** La liste des écarts admis (tests/logique/classes-sans-style.txt) : une ligne « fichier classe », « # » pour un commentaire. */
function ecartsAdmis() {
  return fs
    .readFileSync(path.join(RACINE, "tests", "logique", "classes-sans-style.txt"), "utf8")
    .split("\n")
    .map(ligne => ligne.trim())
    .filter(ligne => ligne && !ligne.startsWith("#"));
}

export { relever, releverLeDepot, attributsAttendusJamaisEcrits, classesSansStyle, ecartsAdmis };

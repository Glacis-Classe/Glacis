/* Forme du code des dossiers remis aux règles (cliquet par dossier).

       node build/forme-code.mjs               affiche le résumé
       node build/forme-code.mjs --verifier    échoue (code 1) à la moindre entorse

   Les dossiers concernés sont dans build/dossiers-faits.txt. Pour chaque module .js de ces dossiers (lecture par un
   véritable analyseur, comme build/dependances.mjs) :
   - aucune fonction de plus de 80 lignes (une fois mise en forme) ;
   - au plus 1 000 lignes de code (sans les lignes vides ni les commentaires) ; les modules de données, dont la ligne
     « Couche » de l'en-tête le dit (« …, données »), en sont exemptés ;
   - un en-tête sur le modèle de docs/REGLES_DU_CODE.md § 4 : commentaire de tête avec les lignes « Couche : »,
     « Données : » et « Accroches : » (« Pourquoi ainsi : » quand un choix ne se lit pas dans le code : cela ne se
     contrôle pas par machine) ;
   - une description JSDoc (commentaire « slash étoile étoile » juste avant) pour chaque nom offert par « export { … } »
     et déclaré dans le module.
   Les scripts .js et .mjs de build/ et de tests/ passent par la seule limite de longueur des fonctions. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import estraverse from "estraverse";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAX_FONCTION = 80;
const MAX_MODULE = 1000;

function dossiersFaits() {
  return fs
    .readFileSync(path.join(RACINE, "build", "dossiers-faits.txt"), "utf8")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l && !l.startsWith("#"))
    .map(l => l.split(/\s+/)[0]);
}

/** Les entorses d'un module : liste de phrases (vide : le module est conforme). */
function controler(chemin) {
  const src = fs.readFileSync(path.join(RACINE, "src", chemin), "utf8");
  const commentaires = [];
  const ast = acorn.parse(src, {
    ecmaVersion: "latest",
    sourceType: "module",
    locations: true,
    onComment: commentaires,
  });
  const fautes = [];

  const entete = commentaires[0];
  const modele =
    entete && entete.type === "Block" && entete.loc.start.line === 1 && /^\s*Couche : /m.test(entete.value);
  if (!modele) fautes.push("en-tête absent : commentaire de tête avec « Couche : », « Données : », « Accroches : »");
  else
    for (const e of ["Données", "Accroches"])
      if (!new RegExp(`^\\s*${e} : `, "m").test(entete.value)) fautes.push(`en-tête : ligne « ${e} : » manquante`);
  const donnees = !!entete && /^\s*Couche : .*données/m.test(entete.value);

  const lignes = src.split("\n");
  const dansCommentaire = new Set();
  for (const c of commentaires) for (let l = c.loc.start.line; l <= c.loc.end.line; l++) dansCommentaire.add(l);
  const code = lignes.filter(
    (t, i) => t.trim() && !(dansCommentaire.has(i + 1) && !codeApres(commentaires, i + 1, t))
  ).length;
  if (!donnees && code > MAX_MODULE) fautes.push(`${code} lignes de code, plafond ${MAX_MODULE}`);

  fautes.push(...fonctionsTropLongues(ast));

  const exportes = [];
  for (const n of ast.body)
    if (n.type === "ExportNamedDeclaration" && !n.declaration)
      for (const s of n.specifiers) exportes.push(s.local.name);
  const jsdoc = new Set(
    commentaires.filter(c => c.type === "Block" && c.value.startsWith("*")).map(c => c.loc.end.line)
  );
  for (const nom of exportes) {
    let decl = null;
    for (const n of ast.body) {
      const d = n.type === "ExportNamedDeclaration" ? n.declaration : n;
      if (!d) continue;
      if ((d.type === "FunctionDeclaration" || d.type === "ClassDeclaration") && d.id?.name === nom) decl = n;
      if (d.type === "VariableDeclaration" && d.declarations.some(x => x.id.name === nom)) decl = n;
    }
    if (!decl) continue; // nom venu d'un autre module (ré-export) ou déclaré autrement : rien à décrire ici
    if (!jsdoc.has(decl.loc.start.line - 1))
      fautes.push(`export ${nom} (ligne ${decl.loc.start.line}) : pas de description JSDoc juste avant`);
  }
  return fautes;
}

/** Les phrases d'entorse pour chaque fonction de plus de MAX_FONCTION lignes de l'arbre. L'enveloppe d'un script posé
    dans une page (« (() => { … })(); » seule dans le fichier) n'est pas comptée : elle ne sert qu'à ne rien laisser
    dans l'espace global de la page ; chaque fonction qu'elle contient l'est. */
function fonctionsTropLongues(ast) {
  const fautes = [];
  const enveloppe = enveloppeDeScript(ast);
  estraverse.traverse(ast, {
    fallback: "iteration",
    // chaque fonction du script, sauf l'enveloppe
    enter(node, parent) {
      if (!/Function/.test(node.type) || node === enveloppe) return;
      const lignes = node.loc.end.line - node.loc.start.line + 1;
      if (lignes > MAX_FONCTION) {
        const nom = node.id?.name || parent?.key?.name || parent?.id?.name || "(anonyme)";
        fautes.push(`fonction ${nom} (ligne ${node.loc.start.line}) : ${lignes} lignes, plafond ${MAX_FONCTION}`);
      }
    },
  });
  return fautes;
}

/** La fonction qui enveloppe tout un script (seule instruction du fichier, appelée sur place), ou null. */
function enveloppeDeScript(ast) {
  if (ast.body.length !== 1) return null;
  const instruction = ast.body[0];
  const appel = instruction.type === "ExpressionStatement" ? instruction.expression : null;
  if (appel?.type !== "CallExpression" || !/Function/.test(appel.callee.type)) return null;
  return appel.callee;
}

/** Les scripts .js et .mjs de build/ et de tests/ (hors « sorties »), chemins relatifs à la racine, triés. */
function scriptsMesures() {
  const trouves = [];
  // descend dans chaque dossier et garde les scripts
  const parcourir = dossier => {
    if (!fs.existsSync(dossier)) return;
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory() && entree.name !== "sorties" && entree.name !== "node_modules") parcourir(chemin);
      else if (/\.m?js$/.test(entree.name)) trouves.push(path.relative(RACINE, chemin).split(path.sep).join("/"));
    }
  };
  parcourir(path.join(RACINE, "build"));
  parcourir(path.join(RACINE, "tests"));
  return trouves.sort();
}

/** Les entorses d'un script de build/ ou de tests/ : seulement la longueur des fonctions (ces fichiers n'ont ni
    en-tête de module ni exports). */
function controlerScript(chemin) {
  const texte = fs.readFileSync(path.join(RACINE, chemin), "utf8");
  const options = { ecmaVersion: "latest", locations: true, allowHashBang: true };
  let ast;
  try {
    ast = acorn.parse(texte, { ...options, sourceType: "module" });
  } catch {
    ast = acorn.parse(texte, { ...options, sourceType: "script" }); // un script posé dans une page n'a pas d'import
  }
  return fonctionsTropLongues(ast);
}

/** Vrai si la ligne porte du code après la fin du commentaire qui s'y termine. */
function codeApres(commentaires, ligne, texte) {
  const c = commentaires.find(x => x.loc.end.line === ligne);
  return !!c && texte.slice(c.loc.end.column).trim() !== "";
}

const verifier = process.argv.includes("--verifier");
const fautes = [];
let modules = 0;
for (const d of dossiersFaits()) {
  const dossier = path.join(RACINE, "src", d);
  for (const f of fs
    .readdirSync(dossier)
    .filter(x => x.endsWith(".js"))
    .sort()) {
    modules++;
    for (const m of controler(`${d}/${f}`)) fautes.push(`${d}/${f} : ${m}`);
  }
}
const scripts = scriptsMesures();
for (const chemin of scripts) for (const entorse of controlerScript(chemin)) fautes.push(`${chemin} : ${entorse}`);
if (fautes.length) {
  console.error(`Forme du code : ${fautes.length} entorse(s) dans ${modules} modules et ${scripts.length} scripts :`);
  for (const f of fautes) console.error("  - " + f);
  if (verifier) process.exit(1);
} else
  console.log(
    `Forme du code : ${modules} modules des dossiers remis aux règles (${dossiersFaits().join(", ")}) : fonctions ≤ ${MAX_FONCTION} lignes, modules ≤ ${MAX_MODULE} lignes de code, en-tête sur le modèle, export décrits ; ${scripts.length} scripts de build/ et de tests/ : fonctions ≤ ${MAX_FONCTION} lignes.`
  );

/* Ce que Glacis écrit dans le dossier de la classe, lu dans le programme sans le lancer (docs/TESTS.md § 1 undecies).
   L'élève témoin voit ce que ses gestes font écrire ; ce relevé montre aussi ce qu'aucun geste ne fait écrire.

   Une écriture est un appel à Store.set, Prefs.ecrire ou ecrireJour (relevé de build/donnees.mjs), ou l'écriture directe
   d'un fichier. Quand la fonction qui écrit reçoit ce qu'elle range (« Classe.modifier(changement) »), celles qui
   l'appellent décident du contenu : elles comptent aussi, de proche en proche.

   Sortie (JSON) :
   - fichiers, ecritures : le relevé de build/donnees.mjs --json, tel quel ;
   - champs : { donnée: { nom: "module › fonction" } }, les noms de propriétés posés par ces fonctions ;
   - possibles : ["donnée › champ › module › fonction"], pour les champs qui disent souvent un élève (nom, liste, eleve…) ;
   - directes : ["module › fonction"], celles qui écrivent un fichier sans passer par une donnée. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import { modulesListes, RACINE } from "../build/fichiers-du-depot.mjs";
import { nommer } from "./fonctions.mjs";

const FONCTION = /Function/;
/* au-delà, on est loin de l'écriture : des boutons et des dessins, plus ce qui est rangé */
const DETOURS_AU_PLUS = 2;
/* ce qu'on pose sur un élément de la page, jamais dans une donnée */
const DE_LA_PAGE = /^(on[a-z]+|innerHTML|textContent|className|disabled|hidden|checked|scrollTop|scrollLeft)$/;
const ECRIT_UN_FICHIER = new Set(["ecrireFichier", "createWritable"]);

/** Appelle voir(noeud, parents) pour chaque nœud de l'arbre, du dehors vers le dedans. */
function parcourir(noeud, voir, parents = []) {
  voir(noeud, parents);
  const suite = [...parents, noeud];
  for (const valeur of Object.values(noeud))
    for (const enfant of Array.isArray(valeur) ? valeur : [valeur])
      if (enfant && typeof enfant.type === "string") parcourir(enfant, voir, suite);
}

/** Le nom d'un appel : { objet, methode } pour « Classe.modifier(…) », { objet: "", methode } pour « ecrireJour(…) ». */
function nomDeLAppel(noeud) {
  const { callee } = noeud;
  if (callee.type === "Identifier") return { objet: "", methode: callee.name };
  if (callee.type !== "MemberExpression" || callee.computed) return null;
  const objet = callee.object.type === "ThisExpression" ? "this" : (callee.object.name ?? "?");
  return { objet, methode: callee.property.name };
}

/** Lit un module : le nom de ses fonctions, ses appels, et ce qui permet de retrouver qui appelle quoi. */
function lire(module) {
  const texte = fs.readFileSync(path.join(RACINE, "src", module), "utf8");
  const arbre = acorn.parse(texte, { ecmaVersion: "latest", sourceType: "module" });
  const appels = [];
  const libres = new Map(); // les fonctions du premier niveau : « function f() » ou « const f = () => … »
  for (const noeud of arbre.body) {
    const declaration = noeud.type === "ExportNamedDeclaration" ? noeud.declaration : noeud;
    if (declaration?.type === "FunctionDeclaration") libres.set(declaration.id.name, declaration);
    for (const { id, init } of declaration?.declarations ?? [])
      if (init && FONCTION.test(init.type)) libres.set(id.name, init);
  }
  parcourir(arbre, (noeud, parents) => {
    if (noeud.type === "CallExpression" && nomDeLAppel(noeud))
      appels.push({ module, noeud, parents, ...nomDeLAppel(noeud) });
  });
  const importes = arbre.body
    .filter(noeud => noeud.type === "ImportDeclaration")
    .flatMap(noeud => noeud.specifiers.map(({ local }) => local.name));
  return { arbre, appels, libres, importes: new Set(importes), fonctions: nommer(texte) };
}

/** La fonction qu'on peut appeler par son nom autour de ces nœuds, ou null : { objet, methode, recoit, portee }. « portee » :
 *  la fonction qui contient une fonction locale, hors de laquelle personne ne l'appelle ; null au premier niveau. */
function fonctionNommee(parents) {
  for (let rang = parents.length - 1; rang > 0; rang--) {
    const [noeud, dehors] = [parents[rang], parents[rang - 1]];
    if (!FONCTION.test(noeud.type)) continue;
    const recoit = noeud.params.length > 0;
    const portee = parents.slice(0, rang).findLast(parent => FONCTION.test(parent.type)) ?? null;
    if (noeud.type === "FunctionDeclaration") return { objet: "", methode: noeud.id.name, recoit, portee };
    if (dehors.type === "VariableDeclarator") return { objet: "", methode: dehors.id.name, recoit, portee };
    // une méthode d'un objet nommé : « const Classe = { modifier(…) … } », « Atelier.declarerPartie({ … }) »
    const porteur = parents[rang - 3];
    if (dehors.type !== "Property" || dehors.computed || !porteur) continue;
    const objet = porteur.type === "VariableDeclarator" ? porteur.id.name : porteur.callee?.object?.name;
    if (objet) return { objet, methode: dehors.key.name ?? dehors.key.value, recoit, portee: null };
  }
  return null;
}

/** « x.nom », « x["nom"] », « x[`nom`] », « { nom: … } » : le nom du champ ; "" s'il est calculé. */
function nomDuChamp(cle, calcule) {
  if (calcule && cle?.type === "TemplateLiteral" && !cle.expressions.length) return cle.quasis[0].value.cooked;
  if (!cle || (calcule && cle.type !== "Literal")) return "";
  return String(cle.name ?? cle.value).replaceAll(" ", "_"); // les noms se rangent séparés par des espaces
}

/** Les noms de propriétés qu'une fonction pose : clés d'un objet écrit en clair, « x.champ = … ». */
function champsPoses(fonction) {
  const champs = new Set();
  parcourir(fonction, noeud => {
    if (noeud.type === "ObjectExpression")
      for (const propriete of noeud.properties) champs.add(nomDuChamp(propriete.key, propriete.computed));
    if (noeud.type === "AssignmentExpression" && noeud.left.type === "MemberExpression")
      champs.add(nomDuChamp(noeud.left.property, noeud.left.computed));
  });
  return [...champs].filter(nom => nom && !DE_LA_PAGE.test(nom));
}

const modules = new Map(modulesListes().map(module => [module, lire(module)]));
const tousLesAppels = [...modules.values()].flatMap(({ appels }) => appels);
const fonctionsLibres = new Map([...modules.values()].flatMap(({ libres }) => [...libres]));
const parMethode = Map.groupBy(tousLesAppels, ({ methode }) => methode);
/* des champs qui disent souvent un élève : chaque fonction qui les pose compte, même si le nom est déjà connu */
const SOUVENT_UN_PRENOM = new Set(["eleve", "eleves", "liste", "nom", "noms", "prenom", "prenoms"]);
const possibles = new Set(); // « donnée › champ › module › fonction », pour ces champs-là
const champs = {}; // donnée → { nom du champ: « module › fonction » }
const vues = new Map(); // « donnée module fonction » → le plus petit nombre de détours

/** Cet appel vise-t-il cette fonction du module « module » ? */
function appelle(autre, { objet, methode, portee }, module) {
  if (objet) return autre.objet === objet || (autre.objet === "this" && autre.module === module);
  if (autre.objet) return false;
  if (portee) return autre.parents.includes(portee);
  return autre.module === module || modules.get(autre.module).importes.has(methode);
}

/** « module › fonction » : la plus petite fonction qui contient cet appel. */
function nomDeLaFonction({ module, noeud }) {
  const autour = modules.get(module).fonctions.filter(([, debut, fin]) => debut <= noeud.start && noeud.end <= fin);
  autour.sort((une, autre) => une[2] - une[1] - (autre[2] - autre[1]));
  return `${module} › ${autour[0]?.[0] ?? "au chargement"}`;
}

/** Les appels écrits dans cette fonction : [{ objet, methode }]. */
function appelsDans(fonction) {
  const trouves = [];
  parcourir(fonction, noeud => {
    if (noeud.type === "CallExpression") trouves.push(nomDeLAppel(noeud));
  });
  return trouves.filter(Boolean);
}

/** Note les champs que pose la fonction qui contient cet appel, et celles qu'elle emploie, puis remonte à celles qui l'appellent si elle reçoit ce qu'elle écrit. */
function noter(appel, donnee, detours) {
  const { module, parents } = appel;
  const nom = nomDeLaFonction(appel);
  const cle = [donnee, nom].join(" ");
  if (vues.get(cle) <= detours) return;
  vues.set(cle, detours);
  const autour = parents.findLast(parent => FONCTION.test(parent.type)) ?? modules.get(module).arbre;
  champs[donnee] ??= {};
  // celles qu'elle appelle préparent souvent ce qu'elle range : « this.modifier(e => dateEcrite(e, nom, jour)) »
  const { libres, importes } = modules.get(module);
  const aides = appelsDans(autour)
    .filter(({ objet, methode }) => !objet && (libres.has(methode) || importes.has(methode)))
    .map(({ methode }) => libres.get(methode) ?? fonctionsLibres.get(methode));
  for (const fonction of [autour, ...aides.filter(Boolean)])
    for (const champ of champsPoses(fonction)) {
      champs[donnee][champ] ??= nom;
      if (SOUVENT_UN_PRENOM.has(champ)) possibles.add(`${donnee} › ${champ} › ${nom}`);
    }
  const nommee = fonctionNommee(parents);
  if (!nommee?.recoit || detours >= DETOURS_AU_PLUS) return;
  for (const autre of parMethode.get(nommee.methode) ?? [])
    if (appelle(autre, nommee, module)) noter(autre, donnee, detours + 1);
}

/* le fichier entier, que seul son propriétaire range : ses sections sont relevées une à une */
const PAR_SECTIONS = new Set(["prefs", "jour:"]);
const connues = JSON.parse(
  execFileSync("node", ["build/donnees.mjs", "--json"], { cwd: RACINE, encoding: "utf8", maxBuffer: 1e8 })
);
for (const { donnee, module, place } of connues.ecritures) {
  if (PAR_SECTIONS.has(donnee)) continue;
  // la place est celle de l'appel : Store.set(…), Prefs.ecrire(…), ecrireJour(…)
  const appel = modules.get(module).appels.find(({ noeud }) => noeud.start === place);
  if (!appel) throw new Error(`${module} : écriture de « ${donnee} » introuvable à la place ${place}`);
  noter(appel, donnee, 0);
}
const directes = tousLesAppels.filter(
  ({ objet, methode }) => ECRIT_UN_FICHIER.has(methode) || (objet === "Store" && methode === "ecrire")
);
const reponse = {
  ...connues,
  champs,
  possibles: [...possibles].sort(),
  directes: [...new Set(directes.map(nomDeLaFonction))].sort(),
};
process.stdout.write(JSON.stringify(reponse));

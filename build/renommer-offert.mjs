/* Renommer un nom OFFERT par un module (export) partout où d'autres modules l'emploient, en prouvant que la page reste
   le même programme.

       node build/renommer-offert.mjs PLAN          applique le plan, puis prouve
       node build/renommer-offert.mjs --voir PLAN   dit ce qui changerait, sans rien écrire

   Le plan : une consigne par ligne, « ancien nouveau » (« # » commence un commentaire). Exemple : « maj majuscule ».

   Ce qui est renommé, dans chaque module de src/ : la déclaration offerte (« export const maj = … »), les « import » qui
   la font venir, et tous les emplois qui désignent CETTE variable (d'après les portées du langage : une variable locale
   qui porte le même nom n'est pas touchée). Un objet écrit en abrégé « { maj } » devient « { maj: majuscule } » : le
   nom de la propriété ne change pas (il peut être enregistré, ou lu par la vitrine des scénarios). Jamais une
   propriété (« Rappels.maj() »), jamais un mot dans un texte.

   Deux preuves, sinon rien n'est écrit (ou tout est remis comme avant) :
   1. dans chaque module touché, chaque emploi d'un nom désigne la même déclaration qu'avant (aucun nom capturé ni
      masqué par le nouveau nom) ;
   2. la page entière, fabriquée avant et après puis réduite par esbuild (« minifiée » : noms de variables raccourcis),
      est le même programme à une permutation des noms près : mêmes propriétés, mêmes textes, même structure.
   Ensuite build/imports.mjs réécrit les lignes « import » (rangées par nom) et Prettier remet les modules en forme.

   Ce que la preuve ne voit pas : le nom propre d'une fonction (« maj.name ») change avec elle ; les scénarios et la
   documentation qui citent l'ancien nom sont à reprendre à part (docs/RENOMMER_UN_NOM_OFFERT.md, § 5). */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import * as esbuild from "esbuild";
import * as prettier from "prettier";
import { modules, SRC, RACINE } from "./noms.mjs";
import { analyser, partagee, liaisons, ecartMinifie } from "./preuve-programme.mjs";

/** Lit le plan : Map ancien → nouveau. Refuse une ligne mal écrite ou un nom qui n'est pas un identifiant. */
function lirePlan(texte) {
  const plan = new Map();
  for (const [numero, brute] of texte.split("\n").entries()) {
    const ligne = brute.split("#")[0].trim();
    if (!ligne) continue;
    const [ancien, nouveau, ...reste] = ligne.split(/\s+/);
    const identifiant = /^[A-Za-z_$][\w$]*$/;
    if (reste.length || !identifiant.test(ancien ?? "") || !identifiant.test(nouveau ?? ""))
      throw new Error(`plan, ligne ${numero + 1} : « ${brute} » ne se lit pas (« ancien nouveau »)`);
    plan.set(ancien, nouveau);
  }
  return plan;
}

/** Les changements à faire dans un module : liste de { debut, fin, texte }, triée de la fin vers le début. Seules les
    variables du premier niveau qui sont offertes ou importées comptent ; une variable locale homonyme est ignorée. */
function changementsDuModule(src, plan) {
  const { ast, portees, abreges } = analyser(src);
  const premierNiveau = portees.scopes.find(portee => portee.type === "module");
  const changements = new Map();
  const poser = (debut, fin, texte) => changements.set(debut, { debut, fin, texte });
  for (const variable of premierNiveau.variables) {
    const nouveau = plan.get(variable.name);
    if (!nouveau || !partagee(variable, ast)) continue;
    const emplois = [...variable.identifiers, ...variable.references.map(reference => reference.identifier)];
    for (const identifiant of emplois) {
      const [debut, fin] = identifiant.range;
      poser(debut, fin, abreges.has(debut) ? `${variable.name}: ${nouveau}` : nouveau);
    }
  }
  // « import { maj as m } » : la variable locale s'appelle m, mais le nom importé change quand même
  for (const noeud of ast.body)
    if (noeud.type === "ImportDeclaration")
      for (const specificateur of noeud.specifiers)
        if (specificateur.type === "ImportSpecifier" && plan.has(specificateur.imported.name)) {
          const [debut, fin] = specificateur.imported.range;
          if (specificateur.local.range[0] !== debut) poser(debut, fin, plan.get(specificateur.imported.name));
        }
  return [...changements.values()].sort((premier, second) => second.debut - premier.debut);
}

/** Applique les changements au texte d'un module (de la fin vers le début : les positions restent justes). */
function appliquer(src, changements) {
  let texte = src;
  for (const { debut, fin, texte: nouveau } of changements) texte = texte.slice(0, debut) + nouveau + texte.slice(fin);
  return texte;
}

/** Preuve 1 : chaque emploi d'un nom désigne la même déclaration qu'avant (le nouveau nom ne capture ni ne masque rien). */
function prouverLiaisons(module, avant, apres) {
  const [signatureAvant, signatureApres] = [avant, apres].map(texte => liaisons(analyser(texte).portees));
  if (JSON.stringify(signatureAvant) !== JSON.stringify(signatureApres))
    throw new Error(`${module} : un emploi ne désigne plus la même déclaration (nom capturé ou masqué)`);
}

/** Le programme principal de la page construite (le grand script « use strict »), réduit par esbuild. */
async function programmeReduit() {
  execFileSync("python3", ["build/construire.py"], { cwd: RACINE, stdio: "ignore" });
  const page = fs.readFileSync(path.join(RACINE, "dist", "Glacis.html"), "utf8");
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(trouve => trouve[1]);
  const programme = scripts.reduce((plusGrand, script) => (script.length > plusGrand.length ? script : plusGrand), "");
  const reduit = await esbuild.transform(programme, { loader: "js", minify: true, charset: "utf8", target: "esnext" });
  return reduit.code;
}

/** Remet les modules modifiés en forme (Prettier), puis réécrit leurs lignes « import » (build/imports.mjs). */
async function mettreEnForme(chemins) {
  for (const chemin of chemins) {
    const options = await prettier.resolveConfig(chemin);
    fs.writeFileSync(chemin, await prettier.format(fs.readFileSync(chemin, "utf8"), { ...options, filepath: chemin }));
  }
  execFileSync("node", ["build/imports.mjs", "--ecrire"], { cwd: RACINE, stdio: "ignore" });
}

/** Lit le plan, prépare chaque module, prouve, écrit ; remet tout comme avant si la preuve de la page échoue. */
async function principal() {
  const voir = process.argv.includes("--voir");
  const fichierPlan = process.argv.slice(2).find(argument => !argument.startsWith("--"));
  if (!fichierPlan) throw new Error("usage : node build/renommer-offert.mjs [--voir] PLAN");
  const plan = lirePlan(fs.readFileSync(fichierPlan, "utf8"));
  const touches = new Map();
  for (const module of modules().filter(nom => nom.endsWith(".js"))) {
    const chemin = path.join(SRC, module);
    const avant = fs.readFileSync(chemin, "utf8");
    const changements = changementsDuModule(avant, plan);
    if (!changements.length) continue;
    const apres = appliquer(avant, changements);
    prouverLiaisons(module, avant, apres);
    touches.set(chemin, { module, avant, apres, nombre: changements.length });
  }
  for (const [ancien, nouveau] of plan) console.log(`${ancien} → ${nouveau}`);
  for (const { module, nombre } of touches.values()) console.log(`  ${module} : ${nombre} endroit(s)`);
  if (voir) return console.log(`${touches.size} module(s) ; liaisons identiques (--voir : rien n'est écrit).`);
  const reduitAvant = await programmeReduit();
  const fichiersAvantImports = new Map(
    modules().map(nom => [path.join(SRC, nom), fs.readFileSync(path.join(SRC, nom), "utf8")])
  );
  for (const [chemin, { apres }] of touches) fs.writeFileSync(chemin, apres);
  await mettreEnForme([...touches.keys()]);
  const ecart = ecartMinifie(reduitAvant, await programmeReduit());
  if (ecart) {
    for (const [chemin, texte] of fichiersAvantImports) fs.writeFileSync(chemin, texte);
    throw new Error(`la page ne serait plus le même programme : ${ecart} ; tout est remis comme avant`);
  }
  console.log(
    `${touches.size} module(s) écrit(s) ; liaisons identiques ; page entière : même programme une fois réduite.`
  );
}

try {
  await principal();
} catch (erreur) {
  console.error(`Refusé : ${erreur.message}`);
  process.exit(1);
}

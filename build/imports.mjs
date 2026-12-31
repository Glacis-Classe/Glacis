/* Les import / export de chaque module de src/, écrits d'après l'emploi réel des noms (restructuration).

       node build/imports.mjs --verifier   chaque module importe exactement ce qu'il emploie d'un autre module, et
                                           exporte exactement ce que d'autres emploient (npm run verifier:code)
       node build/imports.mjs --ecrire     réécrit les blocs import / export qui ne sont pas exacts (après un
                                           déplacement de fonction, un nouveau module, un nom renommé…)
       node build/imports.mjs --noms       les noms du premier niveau de chaque module, en JSON (build/vitrine.py)

   Pourquoi un outil plutôt qu'à la main : un import oublié ne se voit qu'à l'exécution (esbuild fabrique
   le programme en suivant les import : un nom qui n'est pas importé n'existe pas dans le module) ; un import en trop
   rendrait la lecture fausse. Cet outil garantit que les blocs sont justes et toujours écrits de la même façon.

   Méthode : chaque module est lu sans ses import / export (build/modules-standard.mjs) par un analyseur JavaScript
   (acorn, eslint-scope, comme build/dependances.mjs). Un nom employé mais déclaré au premier niveau d'un autre module
   est importé de ce module ; un nom déclaré ici et employé par un autre module est exporté.

   Forme écrite (la seule que « --verifier » accepte, voir build/modules-standard.mjs) :
   - les import juste après le premier commentaire du fichier (l'en-tête), un par module d'origine, rangés par ordre
     alphabétique du chemin du module (depuis src/), les noms aussi par ordre alphabétique ; une ligne vide après le
     bloc ;
   - un seul « export { … }; » à la fin, les noms dans l'ordre où le module les déclare ;
   - puis la mise en forme de Prettier (.prettierrc.json).

   --verifier contrôle aussi les TROIS COUCHES (docs/REGLES_DU_CODE.md § 2) : le socle (coeur/)
   n'importe rien hors de coeur/ ; personne n'importe l'accompagnement (accompagnement/) ni le démarrage (demarrage/),
   sauf eux-mêmes. Un module du socle qui a besoin d'un écran le fait s'inscrire auprès de lui (declarerVue,
   Lanceur.declarerSource, Application.declarer…). */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";
import * as prettier from "prettier";
import { sansImportExport } from "./modules-standard.mjs";
import { RACINE, modulesListes } from "./fichiers-du-depot.mjs";

const MODULES = modulesListes();

const ecrits = Object.fromEntries(
  MODULES.map(module => [module, fs.readFileSync(path.join(RACINE, "src", module), "utf8")])
);
/* Un module neuf doit d'abord être inscrit dans build/modules.txt : tant qu'il n'y est pas, ses noms sont inconnus ici, et
   « --ecrire » effacerait les import qui le citent, pourtant justes. */
const oublies = new Set();
for (const module of MODULES)
  for (const [, cible] of ecrits[module].matchAll(/^import [^;]*? from "(\.[^"]+)";/gm)) {
    const vise = path.posix.join(path.posix.dirname(module), cible);
    if (!MODULES.includes(vise) && fs.existsSync(path.join(RACINE, "src", vise)))
      oublies.add(`src/${vise} (importé par src/${module})`);
  }
if (oublies.size) {
  console.log(`Module absent de build/modules.txt : ${[...oublies].join(", ")}`);
  console.log("L'y inscrire à sa place dans l'ordre alphabétique, puis relancer. Aucun import n'a été touché.");
  process.exit(1);
}
const nus = Object.fromEntries(MODULES.map(module => [module, sansImportExport(ecrits[module], module)]));

/* noms déclarés au premier niveau (avec leur position) et noms employés sans être déclarés ici */
function analyser(module) {
  const ast = acorn.parse(nus[module], { ecmaVersion: "latest", sourceType: "script", ranges: true });
  const portee = analyze(ast, { ecmaVersion: 2022, sourceType: "script", optimistic: true }).globalScope;
  const decl = new Map(),
    reaffectes = new Set();
  for (const variable of portee.variables)
    if (variable.defs[0]) {
      decl.set(variable.name, variable.defs[0].name.range[0]);
      if (variable.references.some(reference => reference.isWrite() && !reference.init)) reaffectes.add(variable.name);
    }
  const emplois = new Set(portee.through.map(reference => reference.identifier.name).filter(nom => !decl.has(nom)));
  return { decl, emplois, reaffectes };
}
const analyses = Object.fromEntries(MODULES.map(module => [module, analyser(module)]));
const proprio = {};
for (const module of MODULES) for (const nom of analyses[module].decl.keys()) proprio[nom] = module;

const exporte = Object.fromEntries(MODULES.map(module => [module, new Set()]));
const importe = {};
for (const module of MODULES) {
  const parOrigine = new Map();
  for (const nom of analyses[module].emplois) {
    const origine = proprio[nom];
    if (!origine || origine === module) continue; // nom du navigateur, ou du module lui-même
    exporte[origine].add(nom);
    if (!parOrigine.has(origine)) parOrigine.set(origine, []);
    parOrigine.get(origine).push(nom);
  }
  importe[module] = [...parOrigine];
}
/* Les tests de logique (tests/logique/*.test.js) importent les vrais modules : un nom qu'un test importe est aussi
   offert par son module, même si aucun autre module de src/ ne l'emploie (une fonction pure vérifiée seule). */
const DOSSIER_DES_TESTS = path.join(RACINE, "tests", "logique");
const fichiersDeTest = fs.existsSync(DOSSIER_DES_TESTS)
  ? fs.readdirSync(DOSSIER_DES_TESTS).filter(nom => nom.endsWith(".test.js"))
  : [];
for (const nom of fichiersDeTest) {
  const texte = fs.readFileSync(path.join(DOSSIER_DES_TESTS, nom), "utf8");
  for (const [, noms, origine] of texte.matchAll(/^import\s*\{([^}]*)\}\s*from\s*"\.\.\/\.\.\/src\/([^"]+)";/gm)) {
    if (!exporte[origine]) continue;
    for (const importeParLeTest of noms.split(",").map(mot => mot.trim()))
      if (analyses[origine].decl.has(importeParLeTest)) exporte[origine].add(importeParLeTest);
  }
}
/* Rangement des import : par ordre alphabétique du module d'origine. L'ordre où esbuild exécute les modules en découle
   (build/fabriquer.mjs), sans qu'aucun module ne doive en dépendre. */
for (const module of MODULES)
  importe[module].sort(([premier], [second]) => Number(premier > second) - Number(premier < second));

const chemin = (depuis, vers) => {
  const relatif = path.posix.relative(path.posix.dirname(depuis), vers);
  return relatif.startsWith(".") ? relatif : "./" + relatif;
};
const alpha = liste =>
  [...liste].sort(
    (premier, second) => premier.localeCompare(second, "en", { sensitivity: "variant" }) || (premier < second ? -1 : 1)
  );

/* le texte du module avec ses import / export exacts */
function attendu(module) {
  let texte = nus[module];
  const imp = importe[module]
    .map(([origine, noms]) => `import { ${alpha(noms).join(", ")} } from "${chemin(module, origine)}";\n`)
    .join("");
  if (imp) {
    if (!texte.startsWith("/*")) throw new Error(`src/${module} : le fichier doit commencer par son en-tête (/* … */)`);
    const finLigne = texte.indexOf("\n", texte.indexOf("*/") + 2);
    if (texte.slice(texte.indexOf("*/") + 2, finLigne).trim())
      throw new Error(`src/${module} : du code sur la ligne de fin de l'en-tête`);
    const position = texte[finLigne + 1] === "\n" ? finLigne + 2 : finLigne + 1; // en-tête suivi d'une ligne vide : les import après elle
    texte = texte.slice(0, position) + imp + "\n" + texte.slice(position);
  }
  const exp = [...exporte[module]].sort(
    (premier, second) => analyses[module].decl.get(premier) - analyses[module].decl.get(second)
  );
  if (exp.length) texte += `\nexport { ${exp.join(", ")} };\n`;
  return texte;
}

/* --noms : les noms du premier niveau de chaque module, en JSON ({ nom: [module, réaffecté] }) : build/vitrine.py s'en
   sert pour écrire la vitrine (un nom réaffecté après sa déclaration, comme « let vue », y est lu par un accesseur). */
if (process.argv.includes("--noms")) {
  const noms = {};
  for (const module of MODULES)
    for (const nom of analyses[module].decl.keys()) noms[nom] = [module, analyses[module].reaffectes.has(nom)];
  // attendre que tout soit écrit : dans un tuyau (build/vitrine.py), process.exit() couperait la sortie à 64 Ko
  await new Promise(fini => process.stdout.write(JSON.stringify(noms) + "\n", fini));
  process.exit(0);
}

// les réglages d'un module JavaScript (ceux de .prettierrc.json pour *.js : le HTML des gabarits html`…` reste tel quel)
const reglages = await prettier.resolveConfig(path.join(RACINE, "src", "coeur", "page.js"));
const ecrire = process.argv.includes("--ecrire");
const faux = [];
for (const module of MODULES) {
  const fichier = path.join(RACINE, "src", module);
  const juste = await prettier.format(attendu(module), { ...reglages, filepath: fichier });
  if (juste === ecrits[module]) continue;
  faux.push(module);
  if (ecrire) fs.writeFileSync(fichier, juste);
}
/* les trois couches */
const HAUT = new Set(["accompagnement", "demarrage"]),
  dossierDe = module => module.split("/")[0],
  couches = [];
for (const module of MODULES)
  for (const [origine, noms] of importe[module]) {
    if (dossierDe(module) === "coeur" && dossierDe(origine) !== "coeur")
      couches.push(`${module} (le socle) importe ${noms.join(", ")} de ${origine}`);
    if (HAUT.has(dossierDe(origine)) && !HAUT.has(dossierDe(module)))
      couches.push(
        `${module} importe ${noms.join(", ")} de ${origine} (accompagnement et démarrage : personne ne les emploie)`
      );
  }

const offerts = Object.values(exporte).reduce((total, offertsDuModule) => total + offertsDuModule.size, 0);
if (ecrire) {
  console.log(`${faux.length} module(s) réécrit(s)${faux.length ? " : " + faux.join(", ") : ""}.`);
} else if (faux.length) {
  console.log(`Import / export inexacts dans ${faux.length} module(s) : ${faux.join(", ")}`);
  console.log("Lancer « node build/imports.mjs --ecrire », puis relire le changement (git diff).");
  process.exit(1);
} else if (couches.length) {
  console.log(`Couches non respectées (${couches.length}) :\n  ` + couches.join("\n  "));
  console.log("Faire s'inscrire l'écran auprès du socle (voir docs/REGLES_DU_CODE.md § 2 et docs/ARCHITECTURE.md).");
  process.exit(1);
} else {
  console.log(
    `Import / export exacts : ${MODULES.length} modules, ${offerts} noms offerts ; trois couches respectées.`
  );
}

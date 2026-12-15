/* Les import / export de chaque module de src/, écrits d'après l'emploi réel des noms (restructuration, lot 2).

       node build/imports.mjs --verifier   chaque module importe exactement ce qu'il emploie d'un autre module, et
                                           exporte exactement ce que d'autres emploient (npm run verifier:code)
       node build/imports.mjs --ecrire     réécrit les blocs import / export qui ne sont pas exacts (après un
                                           déplacement de fonction, un nouveau module, un nom renommé…)
       node build/imports.mjs --noms       les noms du premier niveau de chaque module, en JSON (build/vitrine.py)

   Pourquoi un outil plutôt qu'à la main : un import oublié ne se voit qu'à l'exécution (depuis le lot 13, esbuild fabrique
   le programme en suivant les import : un nom qui n'est pas importé n'existe pas dans le module) ; un import en trop
   rendrait la lecture fausse, et l'ordre des import décide de l'ordre d'exécution dans une boucle (plus bas). Cet outil
   garantit que les blocs sont justes et toujours écrits de la même façon.

   Méthode : chaque module est lu sans ses import / export (build/modules-standard.mjs) par un analyseur JavaScript
   (acorn, eslint-scope, comme build/dependances.mjs). Un nom employé mais déclaré au premier niveau d'un autre module
   est importé de ce module ; un nom déclaré ici et employé par un autre module est exporté.

   Forme écrite (la seule que la construction accepte, voir build/modules_standard.py) :
   - les import juste après le premier commentaire du fichier (l'en-tête), un par module d'origine, rangés dans l'ordre
     de build/modules.txt (ceux d'une même boucle entre eux par ordre alphabétique, voir plus bas), les noms par ordre
     alphabétique ; une ligne vide après le bloc ;
   - un seul « export { … }; » à la fin, les noms dans l'ordre où le module les déclare ;
   - puis la mise en forme de Prettier (.prettierrc.json).

   --verifier contrôle aussi les TROIS COUCHES (docs/REGLES_DU_CODE.md § 2, depuis le lot 3) : le socle (coeur/)
   n'importe rien hors de coeur/ ; personne n'importe l'accompagnement (accompagnement/) ni le démarrage (demarrage/),
   sauf eux-mêmes. Un module du socle qui a besoin d'un écran le fait s'inscrire auprès de lui (declarerVue,
   Lanceur.declarerSource, Application.declarer…). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { analyze } from "eslint-scope";
import * as prettier from "prettier";
import { sansImportExport } from "./modules-standard.mjs";
import { boucles } from "./boucles.mjs";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODULES = fs
  .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
  .split("\n")
  .map(l => l.trim())
  .filter(l => l.endsWith(".js") && !l.startsWith("#"));

const ecrits = Object.fromEntries(MODULES.map(m => [m, fs.readFileSync(path.join(RACINE, "src", m), "utf8")]));
const nus = Object.fromEntries(MODULES.map(m => [m, sansImportExport(ecrits[m], m)]));

/* noms déclarés au premier niveau (avec leur position) et noms employés sans être déclarés ici */
function analyser(m) {
  const ast = acorn.parse(nus[m], { ecmaVersion: "latest", sourceType: "script", ranges: true });
  const portee = analyze(ast, { ecmaVersion: 2022, sourceType: "script", optimistic: true }).globalScope;
  const decl = new Map(),
    reaffectes = new Set();
  for (const v of portee.variables)
    if (v.defs[0]) {
      decl.set(v.name, v.defs[0].name.range[0]);
      if (v.references.some(r => r.isWrite() && !r.init)) reaffectes.add(v.name);
    }
  const emplois = new Set(portee.through.map(r => r.identifier.name).filter(n => !decl.has(n)));
  return { decl, emplois, reaffectes };
}
const A = Object.fromEntries(MODULES.map(m => [m, analyser(m)]));
const proprio = {};
for (const m of MODULES) for (const n of A[m].decl.keys()) proprio[n] = m;
const rang = Object.fromEntries(MODULES.map((m, i) => [m, i]));

const exporte = Object.fromEntries(MODULES.map(m => [m, new Set()]));
const importe = {};
for (const m of MODULES) {
  const parOrigine = new Map();
  for (const n of A[m].emplois) {
    const o = proprio[n];
    if (!o || o === m) continue; // nom du navigateur, ou du module lui-même
    exporte[o].add(n);
    if (!parOrigine.has(o)) parOrigine.set(o, []);
    parOrigine.get(o).push(n);
  }
  importe[m] = [...parOrigine];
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
      if (A[origine].decl.has(importeParLeTest)) exporte[origine].add(importeParLeTest);
  }
}
/* Rangement des import : dans l'ordre de build/modules.txt ; les modules d'une même boucle, entre eux, par ordre
   alphabétique. Pourquoi : esbuild (lot 13) exécute les modules d'une boucle en suivant leurs import dans l'ordre où
   ils sont écrits ; si cet ordre dépendait de la liste, l'ordre d'exécution et la liste se changeraient l'un l'autre
   sans fin. Ainsi, un module d'une boucle a pour rang celui du premier module de sa boucle dans la liste. */
const boucleDe = new Map();
for (const b of boucles(MODULES, new Map(MODULES.map(m => [m, importe[m].map(([o]) => o)]))))
  for (const x of b) boucleDe.set(x, b);
const rangTri = o => (boucleDe.has(o) ? Math.min(...boucleDe.get(o).map(x => rang[x])) : rang[o]);
for (const m of MODULES)
  importe[m].sort((a, b) => rangTri(a[0]) - rangTri(b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

const chemin = (de, vers) => {
  const r = path.posix.relative(path.posix.dirname(de), vers);
  return r.startsWith(".") ? r : "./" + r;
};
const alpha = l => [...l].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "variant" }) || (a < b ? -1 : 1));

/* le texte du module avec ses import / export exacts */
function attendu(m) {
  let t = nus[m];
  const imp = importe[m].map(([o, noms]) => `import { ${alpha(noms).join(", ")} } from "${chemin(m, o)}";\n`).join("");
  if (imp) {
    if (!t.startsWith("/*")) throw new Error(`src/${m} : le fichier doit commencer par son en-tête (/* … */)`);
    const finLigne = t.indexOf("\n", t.indexOf("*/") + 2);
    if (t.slice(t.indexOf("*/") + 2, finLigne).trim())
      throw new Error(`src/${m} : du code sur la ligne de fin de l'en-tête`);
    const ou = t[finLigne + 1] === "\n" ? finLigne + 2 : finLigne + 1; // en-tête suivi d'une ligne vide : les import après elle
    t = t.slice(0, ou) + imp + "\n" + t.slice(ou);
  }
  const exp = [...exporte[m]].sort((a, b) => A[m].decl.get(a) - A[m].decl.get(b));
  if (exp.length) t += `\nexport { ${exp.join(", ")} };\n`;
  return t;
}

/* --noms : les noms du premier niveau de chaque module, en JSON ({ nom: [module, réaffecté] }) : build/vitrine.py s'en
   sert pour écrire la vitrine (un nom réaffecté après sa déclaration, comme « let vue », y est lu par un accesseur). */
if (process.argv.includes("--noms")) {
  const noms = {};
  for (const m of MODULES) for (const n of A[m].decl.keys()) noms[n] = [m, A[m].reaffectes.has(n)];
  // attendre que tout soit écrit : dans un tuyau (build/vitrine.py), process.exit() couperait la sortie à 64 Ko
  await new Promise(fini => process.stdout.write(JSON.stringify(noms) + "\n", fini));
  process.exit(0);
}

// les réglages d'un module JavaScript (ceux de .prettierrc.json pour *.js : le HTML des gabarits html`…` reste tel quel)
const reglages = await prettier.resolveConfig(path.join(RACINE, "src", "coeur", "page.js"));
const ecrire = process.argv.includes("--ecrire");
const faux = [];
for (const m of MODULES) {
  const fichier = path.join(RACINE, "src", m);
  const juste = await prettier.format(attendu(m), { ...reglages, filepath: fichier });
  if (juste === ecrits[m]) continue;
  faux.push(m);
  if (ecrire) fs.writeFileSync(fichier, juste);
}
/* les trois couches */
const HAUT = new Set(["accompagnement", "demarrage"]),
  dossierDe = m => m.split("/")[0],
  couches = [];
for (const m of MODULES)
  for (const [o, noms] of importe[m]) {
    if (dossierDe(m) === "coeur" && dossierDe(o) !== "coeur")
      couches.push(`${m} (le socle) importe ${noms.join(", ")} de ${o}`);
    if (HAUT.has(dossierDe(o)) && !HAUT.has(dossierDe(m)))
      couches.push(`${m} importe ${noms.join(", ")} de ${o} (accompagnement et démarrage : personne ne les emploie)`);
  }

const offerts = Object.values(exporte).reduce((t, s) => t + s.size, 0);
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

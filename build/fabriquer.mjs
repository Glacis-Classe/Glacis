/* Fabrication du programme de la page par esbuild (restructuration, lot 13, 26 novembre 2026).

       node build/fabriquer.mjs DEMANDE.json   appelé par build/construire.py (pas fait pour être lancé seul)
       node build/fabriquer.mjs --verifier     fabrique sans rien écrire et vérifie l'ordre (npm run verifier:code)
       node build/fabriquer.mjs --ordre        recopie dans build/modules.txt l'ordre réel d'esbuild et range de nouveau
                                               les import (build/imports.mjs), jusqu'à ce que rien ne bouge (à relire)

   DEMANDE.json : { "modules": [...], "construction": "fichier", "sortie": "fichier", "carte": "fichier" }
     - modules : les modules JavaScript de build/modules.txt, dans son ordre ;
     - construction : le texte de coeur/construction.js avec ses vraies valeurs (build/construire.py,
       fabriquer_construction), qui remplace le modèle vide de src/ ;
     - sortie : où écrire le programme fabriqué (une fonction qui s'exécute tout de suite, « iife ») ;
     - carte : où écrire la carte des sources (source map) : pour chaque position du programme, le module de src/ et la
       ligne d'où elle vient (tests/carte.py s'en sert pour savoir quelles fonctions chaque scénario fait travailler).

   Ce que fait esbuild : il part d'une entrée qui importe chaque module de la liste, dans l'ordre, et suit les import de
   chacun. Chaque module garde sa propre portée : ce qu'il n'exporte pas reste à lui (deux modules peuvent avoir chacun
   leur fonction « aide » sans se gêner). Le tout est enveloppé dans une seule fonction : aucun nom ne sort dans la page,
   sauf ce que la vitrine (demarrage/vitrine.js) pose dans window.Glacis.

   Pourquoi l'ordre est vérifié : esbuild exécute un module après ceux qu'il importe (s'ils ne l'ont pas déjà été). Cet
   ordre réel compte, car beaucoup de modules s'inscrivent en se chargeant (une vue, un outil, un tutoriel) et l'ordre
   des inscriptions se voit à l'écran. On exige qu'il soit exactement celui de build/modules.txt : la liste reste ainsi
   la seule description de l'ordre de chargement, et aucun import ajouté ne le change sans qu'on le voie. Si l'ordre
   diffère, la fabrication s'arrête et donne l'ordre réel (« node build/fabriquer.mjs --ordre » le recopie dans la
   liste, à relire avant de l'envoyer).

   Options d'esbuild : aucun changement de syntaxe (le code est écrit pour les navigateurs d'aujourd'hui), textes
   gardés en UTF-8 (les accents restent lisibles), pas de réduction (les numéros de ligne du journal des erreurs
   restent parlants), rien de retiré (pas d'élagage : même le code jamais appelé reste, comme avant) ; les commentaires
   disparaissent. Un avertissement d'esbuild arrête la fabrication. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import * as esbuild from "esbuild";

/* --racine DOSSIER : un autre dépôt (tests/logique.py : dépôts minuscules qui vérifient le contrôle de l'ordre) */
const iRacine = process.argv.indexOf("--racine");
const RACINE =
  iRacine > 0
    ? path.resolve(process.argv[iRacine + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(RACINE, "src");
const MODULE_FABRIQUE = path.join(SRC, "coeur", "construction.js");

/** Les modules JavaScript de build/modules.txt, dans son ordre. */
function modulesListes() {
  return fs
    .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l.endsWith(".js") && !l.startsWith("#"));
}

/** Les modules que chaque module importe (son bloc d'import, de forme fixée par build/modules_standard.py). */
function importsDe(m) {
  const texte = fs.readFileSync(path.join(SRC, m), "utf8");
  const bloc = texte.match(/^(?:import\s*\{[^}]*\}\s*from\s*"[^"\n]+";\n)+/m)?.[0] ?? "";
  return [...bloc.matchAll(/from\s*"([^"]+)"/g)].map(x =>
    path.relative(SRC, path.resolve(path.dirname(path.join(SRC, m)), x[1]))
  );
}

/** Les boucles de modules (composantes fortement connexes de plus d'un module, algorithme de Tarjan) : module → sa boucle. */
function boucles(modules) {
  const liens = new Map(modules.map(m => [m, importsDe(m).filter(x => x !== m)]));
  const index = new Map(),
    bas = new Map(),
    pile = [],
    dansPile = new Set(),
    boucleDe = new Map();
  let n = 0;
  const visiter = m => {
    index.set(m, n);
    bas.set(m, n++);
    pile.push(m);
    dansPile.add(m);
    for (const x of liens.get(m) ?? []) {
      if (!index.has(x)) {
        visiter(x);
        bas.set(m, Math.min(bas.get(m), bas.get(x)));
      } else if (dansPile.has(x)) bas.set(m, Math.min(bas.get(m), index.get(x)));
    }
    if (bas.get(m) === index.get(m)) {
      const b = [];
      let x;
      do {
        x = pile.pop();
        dansPile.delete(x);
        b.push(x);
      } while (x !== m);
      if (b.length > 1) for (const y of b) boucleDe.set(y, b);
    }
  };
  for (const m of modules) if (!index.has(m)) visiter(m);
  return boucleDe;
}

/** L'entrée donnée à esbuild : chaque module de la liste, dans l'ordre, sauf, dans une boucle, ceux qu'un module de la
 *  même boucle placé plus loin dans la liste fait déjà charger. Dans une boucle, esbuild entre par un module, exécute
 *  d'abord les autres (en suivant les import) et ce module en dernier : c'est donc le dernier de la boucle dans la liste
 *  qui sert d'entrée. Ainsi, l'ordre réel d'esbuild est exactement celui de la liste. */
function entreePour(modules) {
  const boucleDe = boucles(modules);
  const rang = new Map(modules.map((m, i) => [m, i]));
  const garde = m => !boucleDe.has(m) || boucleDe.get(m).every(x => rang.get(x) <= rang.get(m));
  return (
    modules
      .filter(garde)
      .map(m => `import "./${m}";`)
      .join("\n") + "\n"
  );
}

/** Fabrique le programme : rend { code, ordre } (ordre = les modules dans l'ordre où esbuild les exécute). */
async function fabriquer(modules, construction) {
  const entree = entreePour(modules);
  const r = await esbuild.build({
    outfile: path.join(RACINE, "dist", "programme.js"), // nom seulement : rien n'est écrit par esbuild (write: false)
    nodePaths: [path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "node_modules")],
    absWorkingDir: RACINE, // chemins des repères de module (« // src/… ») et de la carte des sources pris depuis la racine
    sourcemap: "external",
    sourcesContent: false,
    stdin: { contents: entree, resolveDir: SRC, sourcefile: "entree-glacis.js", loader: "js" },
    bundle: true,
    format: "iife",
    charset: "utf8",
    target: "esnext",
    legalComments: "none",
    treeShaking: false, // rien n'est retiré : chaque module s'exécute en entier, comme il est écrit
    write: false,
    logLevel: "silent",
    plugins: [
      {
        name: "construction",
        setup(b) {
          // le modèle vide de src/coeur/construction.js est remplacé par le module fabriqué (vraies valeurs)
          b.onLoad({ filter: /[\\/]coeur[\\/]construction\.js$/ }, a =>
            a.path === MODULE_FABRIQUE && construction !== null ? { contents: construction, loader: "js" } : undefined
          );
        },
      },
    ],
  });
  if (r.warnings.length) {
    const t = await esbuild.formatMessages(r.warnings, { kind: "warning" });
    throw new Error("esbuild signale :\n" + t.join("\n"));
  }
  const code = r.outputFiles.find(f => f.path.endsWith(".js")).text;
  const carte = r.outputFiles.find(f => f.path.endsWith(".map")).text;
  const ordre = [...code.matchAll(/^ {2}\/\/ src\/(\S+\.js)$/gm)].map(x => x[1]);
  return { code, carte, ordre };
}

/** Compare l'ordre réel à la liste ; rend la liste des écarts (vide si identique). */
function ecartsOrdre(modules, ordre) {
  const e = [];
  const n = Math.max(modules.length, ordre.length);
  for (let i = 0; i < n; i++)
    if (modules[i] !== ordre[i]) e.push(`${i + 1}. liste : ${modules[i] ?? "—"} ; esbuild : ${ordre[i] ?? "—"}`);
  return e;
}

/** Recopie l'ordre réel d'esbuild dans build/modules.txt (les lignes de feuilles de style restent à leur place). */
function recopierOrdre(ordre) {
  const f = path.join(RACINE, "build", "modules.txt");
  const lignes = fs.readFileSync(f, "utf8").split("\n");
  let i = 0;
  const sortie = lignes.map(l => (l.trim().endsWith(".js") && !l.trim().startsWith("#") ? ordre[i++] : l));
  fs.writeFileSync(f, sortie.join("\n"));
}

/** Arrête la fabrication si l'ordre réel n'est pas celui de la liste. */
function exigerOrdre(modules, ordre) {
  const ecarts = ecartsOrdre(modules, ordre);
  if (ecarts.length)
    throw new Error(
      "l'ordre où esbuild exécute les modules n'est pas celui de build/modules.txt (" +
        ecarts.length +
        " écart(s)) :\n  " +
        ecarts.slice(0, 8).join("\n  ") +
        "\nUn import a changé l'ordre. « node build/fabriquer.mjs --ordre » recopie l'ordre réel dans la liste ; relire le " +
        "changement, puis « npm run verifier:code » (aucun module ne doit en employer un autre en se chargeant avant lui)."
    );
}

const args = process.argv.slice(2).filter((a, i, l) => a !== "--racine" && l[i - 1] !== "--racine");
try {
  if (args[0] === "--ordre") {
    /* les import sont rangés dans l'ordre de la liste (build/imports.mjs) : on recopie l'ordre réel, on range de nouveau
       les import, et ainsi de suite jusqu'à ce que rien ne bouge (deux ou trois tours ; ceux d'une même boucle sont
       rangés par ordre alphabétique pour que cela finisse toujours) */
    for (let tour = 1; ; tour++) {
      const avant = fs.readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8");
      const { ordre } = await fabriquer(modulesListes(), null);
      recopierOrdre(ordre);
      execFileSync("node", [path.join(RACINE, "build", "imports.mjs"), "--ecrire"], { cwd: RACINE, stdio: "ignore" });
      if (fs.readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8") === avant) break;
      if (tour === 8)
        throw new Error("l'ordre ne se stabilise pas en huit tours : voir les boucles (npm run dependances)");
    }
    console.log("build/modules.txt : ordre réel d'esbuild recopié, import rangés ; relire le changement (git diff).");
  } else if (args[0] === "--verifier") {
    const modules = modulesListes();
    const { code, ordre } = await fabriquer(modules, null);
    exigerOrdre(modules, ordre);
    console.log(
      `Fabrication par esbuild : ${modules.length} modules, exécutés dans l'ordre de build/modules.txt ; ${Math.round(code.length / 1024)} Ko (modèle vide des données de construction).`
    );
  } else {
    const demande = JSON.parse(fs.readFileSync(args[0], "utf8"));
    const construction = fs.readFileSync(demande.construction, "utf8");
    const { code, carte, ordre } = await fabriquer(demande.modules, construction);
    exigerOrdre(demande.modules, ordre);
    fs.writeFileSync(demande.sortie, code);
    if (demande.carte) fs.writeFileSync(demande.carte, carte);
  }
} catch (e) {
  console.error("Fabrication refusée : " + (e.message || e));
  process.exit(1);
}

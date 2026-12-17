/* Fabrication du programme de la page par esbuild (restructuration, lot 13, 26 novembre 2026 ; ordre libre depuis le
   17 décembre 2026).

       node build/fabriquer.mjs DEMANDE.json   appelé par build/construire.py (pas fait pour être lancé seul)
       node build/fabriquer.mjs --verifier     fabrique sans rien écrire et vérifie que la liste des modules JavaScript de
                                               build/modules.txt est rangée par ordre alphabétique (npm run verifier:code)

   DEMANDE.json : { "modules": [...], "construction": "fichier", "sortie": "fichier", "carte": "fichier" }
     - modules : les modules JavaScript de build/modules.txt ;
     - construction : le texte de coeur/construction.js avec ses vraies valeurs (build/construire.py,
       fabriquer_construction), qui remplace le modèle vide de src/ ;
     - sortie : où écrire le programme fabriqué (une fonction qui s'exécute tout de suite, « iife ») ;
     - carte : où écrire la carte des sources (source map) : pour chaque position du programme, le module de src/ et la
       ligne d'où elle vient (tests/carte.py s'en sert pour savoir quelles fonctions chaque scénario fait travailler,
       build/trouver-module.py pour situer une erreur) ;
     - lisible (facultatif) : true pour un programme non réduit.

   Ce que fait esbuild : il part d'une entrée qui importe chaque module de la liste et suit les import de chacun. Chaque
   module garde sa propre portée : ce qu'il n'exporte pas reste à lui (deux modules peuvent avoir chacun leur fonction
   « aide » sans se gêner). Le tout est enveloppé dans une seule fonction : aucun nom ne sort dans la page, sauf ce que
   la vitrine (demarrage/vitrine.js) pose dans window.Glacis.

   L'ordre d'exécution : esbuild exécute un module après ceux qu'il importe (s'ils ne l'ont pas déjà été), en suivant
   l'entrée et les blocs d'import, tous rangés par ordre alphabétique (build/imports.mjs) : l'ordre est donc toujours le
   même d'une fabrication à l'autre, mais il n'est décrit nulle part et peut changer dès qu'un import est ajouté. Rien ne
   doit en dépendre : un module qui emploie un nom au chargement l'importe (son module passe donc avant lui), une liste
   qui se voit à l'écran est rangée par un rang, un abonné d'accroche qui dépend d'un autre donne un ordre
   (docs/CONSTRUCTION_ET_EDITIONS.md § 3 bis). La liste des modules JavaScript, elle, est un simple inventaire : rangée
   par ordre alphabétique pour ne laisser croire à aucun ordre (les feuilles de style, elles, gardent l'ordre de la
   cascade).

   Options d'esbuild : aucun changement de syntaxe (le code est écrit pour les navigateurs d'aujourd'hui), textes
   gardés en UTF-8, rien de retiré (pas d'élagage : même le code jamais appelé reste, comme avant) ; les commentaires
   disparaissent. Le programme est RÉDUIT (« minify » : espaces, écritures plus courtes, noms locaux raccourcis ;
   lot F du plan 6.1, 17 décembre 2026) : la page passe de 8,7 à 6,6 Mo et l'Accueil s'affiche environ 20 % plus vite
   sur un processeur ralenti quatre fois (tests/performance.py). Les noms ne servent à rien d'autre qu'à lire : aucun
   module ne lit le nom d'une fonction ; la vitrine (window.Glacis) garde ses noms, qui sont des clés d'objet. La carte
   des sources rend lisible ce qui ne l'est plus : build/trouver-module.py dit de quel module et de quelle ligne vient
   une position du journal des erreurs. « lisible »: true dans la demande (python3 build/construire.py --lisible)
   fabrique un programme non réduit, pour chercher un défaut à l'œil dans la page. Un avertissement d'esbuild arrête
   la fabrication. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

/* --racine DOSSIER : un autre dépôt (tests/logique.py : dépôts minuscules qui vérifient le rangement de la liste) */
const iRacine = process.argv.indexOf("--racine");
const RACINE =
  iRacine > 0
    ? path.resolve(process.argv[iRacine + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(RACINE, "src");
const MODULE_FABRIQUE = path.join(SRC, "coeur", "construction.js");

/** Les modules JavaScript de build/modules.txt. */
function modulesListes() {
  return fs
    .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l.endsWith(".js") && !l.startsWith("#"));
}

/** L'entrée donnée à esbuild : un import par module de la liste. */
function entreePour(modules) {
  return modules.map(module => `import "./${module}";`).join("\n") + "\n";
}

/** Fabrique le programme : rend { code, carte } (le programme et sa carte des sources), réduit sauf si lisible. */
async function fabriquer(modules, construction, lisible = false) {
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
    minify: !lisible,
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
  return { code, carte };
}

/** Les modules de la liste qui ne sont pas à leur place dans l'ordre alphabétique (vide si la liste est bien rangée). */
function horsDeLOrdreAlphabetique(modules) {
  const dansLOrdre = [...modules].sort();
  return modules.filter((module, i) => module !== dansLOrdre[i]);
}

const args = process.argv.slice(2).filter((a, i, l) => a !== "--racine" && l[i - 1] !== "--racine");
try {
  if (args[0] === "--verifier") {
    const modules = modulesListes();
    const deplaces = horsDeLOrdreAlphabetique(modules);
    if (deplaces.length)
      throw new Error(
        "les modules JavaScript de build/modules.txt ne sont pas rangés par ordre alphabétique (" +
          deplaces.length +
          " module(s) déplacé(s), dont " +
          deplaces.slice(0, 3).join(", ") +
          ") : la liste n'est qu'un inventaire, l'ordre d'exécution vient des import"
      );
    const { code } = await fabriquer(modules, null);
    console.log(
      `Fabrication par esbuild : ${modules.length} modules, liste rangée par ordre alphabétique ; ${Math.round(code.length / 1024)} Ko (modèle vide des données de construction).`
    );
  } else {
    const demande = JSON.parse(fs.readFileSync(args[0], "utf8"));
    const construction = fs.readFileSync(demande.construction, "utf8");
    const { code, carte } = await fabriquer(demande.modules, construction, demande.lisible === true);
    fs.writeFileSync(demande.sortie, code);
    if (demande.carte) fs.writeFileSync(demande.carte, carte);
  }
} catch (e) {
  console.error("Fabrication refusée : " + (e.message || e));
  process.exit(1);
}

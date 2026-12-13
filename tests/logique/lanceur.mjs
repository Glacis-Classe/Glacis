/* Tests rapides de la logique, sans navigateur (22 novembre 2026).
   Lancement : python3 tests/logique.py (ou node tests/logique/lanceur.mjs [fichier…]).

   Chaque fichier tests/logique/*.test.js commence par une ligne
       // modules: coeur/page.js coeur/temps.js calendrier/calendrier.js
   Le lanceur met bout à bout ces modules de src/, dans l'ordre de build/modules.txt (une seule portée, comme la page
   jusqu'au lot 12 ; la page est fabriquée par esbuild depuis le lot 13, dans le même ordre), puis le fichier de test, et exécute le tout dans un bac à sable Node (vm) : les constantes et objets
   des modules (iso, Cal, MiseAJour…) y sont visibles tels quels. Le bac à sable n'a pas de vraie page : document
   répond « rien » (querySelector → null ; un objet neutre pendant le chargement des modules), localStorage est en mémoire, les registres CHEMINS, DEFAUTS, Cadence, Crochets, VISITES, ORDRE_VISITE et IC sont vides, l'heure est figée au jeudi 5 novembre 2026,
   10 h 20 (comme les scénarios : location.search = "?t=…"). Store est une mémoire simple (get, set, cleJour ; une clé absente prend sa valeur de DEFAUTS, comme dans Glacis).
   Ce que les modules demandent à d'autres modules en se chargeant (Actions, Widgets…) est neutralisé (voir lancer()).
   Dans un test :
       bloc("nom", () => { egal(obtenu, attendu, "message"); vrai(condition, "message"); });   // ou async () => { await … }
   Sortie : une ligne par bloc, « ✓ » ou « ✗ » avec le détail ; code de sortie 1 au moindre échec. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, inspect } from "node:util";
import { sansImportExport } from "../../build/modules-standard.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, "..", "..");
const ORDRE = fs
  .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
  .split("\n")
  .map(l => l.trim())
  .filter(l => l.endsWith(".js") && !l.startsWith("#"));

/** Un localStorage en mémoire, comme celui du navigateur (sessionStorage reçoit le même). */
function fabriquerStockageLocal() {
  const memoire = new Map();
  return {
    getItem: k => (memoire.has(k) ? memoire.get(k) : null),
    setItem: (k, v) => memoire.set(k, String(v)),
    removeItem: k => memoire.delete(k),
    clear: () => memoire.clear(),
    key: i => [...memoire.keys()][i] ?? null,
    get length() {
      return memoire.size;
    },
  };
}

/** Un « document » de page vide. Pendant le chargement des modules (« enChargement() » vrai), un élément cherché pour y
    brancher un geste est un objet neutre ; ensuite, comme une page vide, il n'existe pas. */
function fabriquerDocument(enChargement) {
  const rien = () => (enChargement() ? absorbant() : null),
    vide = () => [];
  return {
    querySelector: rien,
    querySelectorAll: vide,
    getElementById: rien,
    addEventListener() {},
    removeEventListener() {},
    createElement: () => ({
      style: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {},
      append() {},
      appendChild() {},
      addEventListener() {},
    }),
    documentElement: {
      style: { setProperty() {} },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    },
    body: null,
    fonts: { ready: Promise.resolve() },
  };
}

/** Comme le vrai Store.get : une clé absente prend la valeur par défaut donnée, sinon celle que le module a déclarée
    (dans « DEFAUTS »). */
function fabriquerStore(DEFAUTS) {
  return {
    mem: {},
    get(k, d) {
      return k in this.mem ? this.mem[k] : (this.mem[k] = structuredClone(d ?? DEFAUTS[k] ?? {}));
    },
    set(k, v) {
      this.mem[k] = v;
    },
    /* clé de la journée, comme Store.cleJour (le jour simulé par défaut : jeudi 5 novembre 2026) */
    cleJour(d = new Date(2026, 10, 5, 10, 20)) {
      return "jour:" + [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, "0")).join("-");
    },
  };
}

/** Les registres communs auxquels les modules s'inscrivent en se chargeant (fichiers du dossier, valeurs par défaut,
    tâches de l'horloge commune, accroches, visites guidées, icônes) : vides ici, ce qui y est inscrit reste
    consultable par les tests. */
function fabriquerRegistres() {
  const CHEMINS = {},
    DEFAUTS = {};
  return {
    CHEMINS,
    DEFAUTS,
    Cadence: {
      taches: [],
      chaque(s, f) {
        this.taches.push({ s, f });
      },
      id: null,
    },
    Crochets: {
      liste: {},
      sur(n, f) {
        (this.liste[n] ||= []).push(f);
      },
      emettre() {},
      annoncer() {},
    },
    VISITES: {},
    ORDRE_VISITE: [], // visites guidées (accompagnement/visites-guidees.js), auxquelles chaque vue ajoute la sienne
    IC: {}, // dessins des icônes (coeur/icones.js), complétés par certains modules
    /* les inscriptions au stockage (coeur/stockage.js : les modules déclarent leurs fichiers) */
    declarerDonnee: (cle, chemin, defaut) => {
      CHEMINS[cle] = chemin;
      DEFAUTS[cle] = defaut;
    },
    changerDefaut: (cle, defaut) => {
      DEFAUTS[cle] = defaut;
    },
  };
}

/** Le bac à sable des modules : un contexte vm qui ressemble à une page vide (étapes : stockage, document, registres,
    puis l'objet global qui les rassemble). */
function bac() {
  const localStorage = fabriquerStockageLocal();
  const document = fabriquerDocument(() => s.__chargement);
  const registres = fabriquerRegistres();
  const Store = fabriquerStore(registres.DEFAUTS);
  const s = {
    console,
    structuredClone,
    URLSearchParams,
    URL,
    TextEncoder,
    TextDecoder,
    Intl,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    queueMicrotask,
    Promise,
    crypto: globalThis.crypto,
    performance,
    location: { search: "?t=2026-11-05T10:20", href: "file:///Glacis.html", protocol: "file:" },
    navigator: { userAgent: "Node", onLine: true, language: "fr-FR" },
    localStorage,
    sessionStorage: localStorage,
    document,
    Store,
    ...registres,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: f => setTimeout(f, 16),
  };
  s.window = s;
  s.self = s;
  s.globalThis = s;
  s.__chargement = true;
  return vm.createContext(s);
}

const ASSERTIONS = `
const __res = [];
function egal(a, b, m){ if (!__egal(a, b)) throw new Error((m ? m + " : " : "") + "obtenu " + __voir(a) + ", attendu " + __voir(b)); }
function vrai(x, m){ if (!x) throw new Error(m || "faux"); }
/* un bloc peut être asynchrone (async () => { await … }) : le lanceur attend sa fin */
const __attente = [];
function bloc(nom, f){ const ligne = [nom, null]; __res.push(ligne);
  try { const r = f(); if (r && typeof r.then === "function"){ ligne[1] = "pas fini en 10 s"; __attente.push(r.then(() => { ligne[1] = null; }, e => { ligne[1] = e && e.message || String(e); })); } }
  catch (e) { ligne[1] = e && e.message || String(e); } }
`;

async function lancer(fichier) {
  const texte = fs.readFileSync(fichier, "utf8");
  const m = texte.match(/^\/\/\s*modules:\s*(.*)$/m);
  const voulus = m ? m[1].trim().split(/\s+/) : [];
  const inconnus = voulus.filter(x => !ORDRE.includes(x));
  if (inconnus.length) return [[path.basename(fichier), "modules inconnus : " + inconnus.join(", ")]];
  /* chaque module sans ses import / export, comme dans la page construite (build/modules-standard.mjs, lot 2) */
  const sources = ORDRE.filter(x => voulus.includes(x)).map(
    x => `/* ===== ${x} ===== */\n` + sansImportExport(fs.readFileSync(path.join(RACINE, "src", x), "utf8"), x)
  );
  const tete = `"use strict";\n${ASSERTIONS}\n${sources.join("\n")}\n`,
    finModules = tete.split("\n").length;
  const code = `${tete}globalThis.__chargement = false;\n/* ===== ${path.basename(fichier)} ===== */\n${texte}\n;__res`;
  /* Un module de vue s'inscrit en se chargeant auprès d'objets d'autres modules (Actions.declarer, Widgets…, IC.x ||= …).
     Pendant le chargement des modules seulement, un nom manquant est remplacé par un objet neutre (« absorbant ») et
     le tout est relancé ; un nom manquant dans le fichier de test, ou à l'appel d'une fonction, reste une erreur. */
  const absorbes = new Set();
  for (;;) {
    const ctx = bac();
    /* copies faites par structuredClone (fourni par Node, hors du bac à sable) : on compare des copies, pour que deux
     tableaux égaux venus des deux côtés le soient aussi pour la comparaison stricte */
    ctx.__egal = (a, b) => {
      try {
        return isDeepStrictEqual(structuredClone(a), structuredClone(b));
      } catch {
        return isDeepStrictEqual(a, b);
      }
    };
    ctx.__voir = v => inspect(v, { depth: 4, breakLength: 160 });
    for (const n of absorbes) ctx[n] = absorbant();
    try {
      const r = vm.runInContext(code, ctx, { filename: path.basename(fichier), timeout: 10000 });
      await Promise.race([Promise.all(vm.runInContext("__attente", ctx)), new Promise(ok => setTimeout(ok, 10000))]);
      /* valeurs à comparer avec les outils Python (tests/logique.py) : globalThis.EXPORT = {…} dans un test */
      if (ctx.EXPORT && process.env.LOGIQUE_EXPORT)
        fs.appendFileSync(process.env.LOGIQUE_EXPORT, JSON.stringify(ctx.EXPORT) + "\n");
      if (process.env.LOGIQUE_DETAIL && absorbes.size)
        console.log(`  (${path.basename(fichier)} : neutralisés au chargement : ${[...absorbes].join(", ")})`);
      return r;
    } catch (e) {
      const nom = e?.name === "ReferenceError" ? String(e.message).match(/^(\S+) is not defined$/)?.[1] : null;
      const ligne = +(
        String(e?.stack).match(new RegExp(path.basename(fichier).replace(/\./g, "\\.") + ":(\\d+)"))?.[1] || 0
      );
      if (nom && !absorbes.has(nom) && ligne && ligne <= finModules && absorbes.size < 60) {
        absorbes.add(nom);
        continue;
      }
      return [
        [
          path.basename(fichier),
          "chargement : " + ((e && e.stack) || e).toString().split("\n").slice(0, 3).join(" | "),
        ],
      ];
    }
  }
}

/* objet neutre : toute lecture, écriture ou appel réussit et ne fait rien */
function absorbant() {
  const f = function () {};
  const p = new Proxy(f, {
    get: (t, k) =>
      k === Symbol.toPrimitive
        ? () => ""
        : k === "then"
          ? undefined
          : k === Symbol.iterator
            ? [][Symbol.iterator].bind([])
            : p,
    set: () => true,
    has: () => true,
    apply: () => p,
    construct: () => p,
    deleteProperty: () => true,
  });
  return p;
}

const fichiers = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs
      .readdirSync(ICI)
      .filter(f => f.endsWith(".test.js"))
      .sort()
      .map(f => path.join(ICI, f));
let echecs = 0,
  total = 0;
for (const f of fichiers) {
  for (const [nom, err] of await lancer(f)) {
    total++;
    if (err) echecs++;
    console.log((err ? "✗ " : "✓ ") + path.basename(f, ".test.js") + " › " + nom + (err ? "\n    " + err : ""));
  }
}
console.log(`\n${total} bloc(s), ${echecs} échec(s)`);
process.exit(echecs ? 1 : 0);

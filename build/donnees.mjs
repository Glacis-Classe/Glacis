/* Un propriétaire par donnée (restructuration, lot 4 b ; docs/REGLES_DU_CODE.md § 2).

       node build/donnees.mjs              qui écrit quoi : fichiers du dossier, sections des préférences et du jour
       node build/donnees.mjs --verifier   cliquet (lancé par npm run verifier:code, donc par tests/logique.py)

   Chaque fichier du dossier de la classe (docs/reference/DONNEES.md) a UN module propriétaire : celui qui le déclare
   (declarerDonnee), ou, pour les fichiers déclarés par le socle (coeur/stockage.js), celui que donne SOCLE ci-dessous.

   Refusé, chez tout autre module que le propriétaire :
   1. Store.set("clé", …) : il appelle une fonction du propriétaire ;
   2. modifier ce que rend Store.get / Store.lireCle (ou Prefs.lire(), jour()) : directement (Store.get("x").a = …) ou
      par une variable qui le désigne (const p = Store.get("x"); p.a = …, p.a.push(…), delete p.a, Object.assign(p, …)).
      Une copie (structuredClone, { ...x }) se modifie librement ;
   3. une clé que l'analyse ne sait pas lire (Store.set(k, …) où k n'est ni écrit en clair ni tiré de Store.cleJour).

   Deux fichiers sont partagés par SECTIONS, chaque section ayant elle aussi un seul module qui l'écrit :
   - reglages/preferences.json : Prefs.ecrire({ section: valeur, … }) (coeur/preferences.js) ;
   - suivi/AAAA-MM-JJ.json (le jour) : ecrireJour({ section: valeur, … }, …) (eleves/eleves-et-appel.js).
   Les sections s'écrivent en clair dans un objet littéral : 4. une section calculée ou un objet passé tout fait est refusé ;
   5. une section écrite par deux modules aussi. Seule exception : Prefs.retablir (remettre après une visite guidée les
   sections qu'elle a changées), permis aux seuls modules de RETABLIR. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import estraverse from "estraverse";
import { sansImportExport } from "./modules-standard.mjs";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODULES = fs
  .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
  .split("\n")
  .map(l => l.trim())
  .filter(l => l.endsWith(".js") && !l.startsWith("#"));

/* fichiers déclarés par le socle (coeur/stockage.js : CHEMINS, DEFAUTS) et leur propriétaire */
const SOCLE = {
  prefs: "coeur/preferences.js",
  eleves: "eleves/classe.js",
  edt: "journee/edt-modele.js",
  tirage: "eleves/tirage.js",
  cantine: "eleves/cantine.js",
  "jour:": "eleves/eleves-et-appel.js",
};
const STORE = "coeur/stockage.js"; // Store lui-même : lit et écrit toutes les clés (chargement, versement, sauvegardes)
const RETABLIR = new Set(["accompagnement/visites-guidees.js"]);
const MODIFIE = /^(push|splice|add|set|delete|unshift|pop|shift|sort|clear|reverse|fill)$/;

const appel = (n, obj, meth) =>
  n?.type === "CallExpression" &&
  n.callee.type === "MemberExpression" &&
  !n.callee.computed &&
  (obj === null ? true : n.callee.object.type === "Identifier" && n.callee.object.name === obj) &&
  meth.includes(n.callee.property.name);

const proprio = { ...SOCLE };
const ecritures = []; // {m, cle, ligne}
const fautes = [];
const sections = { prefs: {}, jour: {} }; // section → Set(modules)
const retablissements = [];

for (const m of MODULES) {
  const code = sansImportExport(fs.readFileSync(path.join(RACINE, "src", m), "utf8"), m);
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "script", ranges: true, locations: true });
  const parent = new Map();
  estraverse.traverse(ast, {
    enter(n, p) {
      parent.set(n, p);
    },
    fallback: "iteration",
  });
  const ligne = n => `${m}:${n.loc.start.line}`;
  const texte = n =>
    code
      .slice(...n.range)
      .replace(/\s+/g, " ")
      .slice(0, 70);
  const fonction = n => {
    for (let x = parent.get(n); x; x = parent.get(x)) if (/Function/.test(x.type)) return x;
    return ast;
  };
  /* la déclaration d'une variable vue depuis n : la plus proche, en remontant les fonctions (suffit ici : pas d'ombre) */
  const declaration = (nom, depuis) => {
    for (let f = fonction(depuis); ; f = fonction(f)) {
      let trouve = null;
      estraverse.traverse(f, {
        enter(x) {
          if (x !== f && /Function/.test(x.type)) return estraverse.VisitorOption.Skip;
          if (x.type === "VariableDeclarator" && x.id.type === "Identifier" && x.id.name === nom) trouve = x;
        },
        fallback: "iteration",
      });
      if (trouve || f === ast) return trouve;
    }
  };
  /* la clé de Store désignée par une expression : texte, "jour:" + …, Store.cleJour(…), ou une variable qui en vient */
  const cle = (a, prof = 0) => {
    if (!a || prof > 4) return null;
    if (a.type === "Literal" && typeof a.value === "string") return a.value.startsWith("jour:") ? "jour:" : a.value;
    if (a.type === "TemplateLiteral") return a.quasis[0].value.cooked.startsWith("jour:") ? "jour:" : null;
    if (a.type === "BinaryExpression" && a.operator === "+") return cle(a.left, prof + 1) === "jour:" ? "jour:" : null;
    if (appel(a, "Store", ["cleJour"])) return "jour:";
    if (a.type === "Identifier") {
      const d = declaration(a.name, a);
      return d?.init ? cle(d.init, prof + 1) : null;
    }
    return null;
  };
  /* la donnée lue par une expression, si elle la désigne elle-même (pas une copie) : Store.get("x"), Store.get("x").a,
     Prefs.lire(), jour(), x || {}, c ? x : y… */
  const lu = (e, prof = 0) => {
    if (!e || prof > 6) return null;
    if (e.type === "AwaitExpression") return lu(e.argument, prof + 1);
    if (appel(e, "Store", ["get", "lireCle"])) return cle(e.arguments[0]) || "?";
    if (appel(e, "Prefs", ["lire"])) return "prefs";
    if (
      e.type === "CallExpression" &&
      e.callee.type === "Identifier" &&
      e.callee.name === "jour" &&
      m !== SOCLE["jour:"]
    )
      return "jour:";
    if (e.type === "MemberExpression") return lu(e.object, prof + 1);
    if (e.type === "LogicalExpression") return lu(e.left, prof + 1) || lu(e.right, prof + 1);
    if (e.type === "ConditionalExpression") return lu(e.consequent, prof + 1) || lu(e.alternate, prof + 1);
    if (e.type === "Identifier") {
      const d = declaration(e.name, e);
      return d?.init && d.init !== e ? lu(d.init, prof + 1) : null;
    }
    return null;
  };
  /* n est-il modifié ? (n = la tête d'une chaîne de membres) */
  const modifie = n => {
    let top = n,
      p = parent.get(n);
    while (p?.type === "MemberExpression" && p.object === top) {
      top = p;
      p = parent.get(p);
    }
    if (top === n) return false;
    if (
      (p?.type === "AssignmentExpression" && p.left === top) ||
      (p?.type === "UpdateExpression" && p.argument === top) ||
      (p?.type === "UnaryExpression" && p.operator === "delete")
    )
      return true;
    return (
      p?.type === "CallExpression" &&
      p.callee === top &&
      top.type === "MemberExpression" &&
      !top.computed &&
      MODIFIE.test(top.property.name) &&
      top.object !== n
    );
  };
  const sectionsDe = (obj, ou) => {
    if (obj?.type !== "ObjectExpression") {
      fautes.push(`${ligne(ou)} : sections à écrire en clair dans un objet littéral (${texte(ou)})`);
      return [];
    }
    const l = [];
    for (const p of obj.properties) {
      if (p.type !== "Property" || p.computed)
        fautes.push(`${ligne(p)} : section calculée ou ajoutée en bloc (${texte(p)})`);
      else l.push(p.key.name ?? p.key.value);
    }
    return l;
  };
  estraverse.traverse(ast, {
    enter(n) {
      if (
        appel(n, null, ["declarerDonnee"]) ||
        (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "declarerDonnee")
      ) {
        if (m !== STORE) {
          const k = cle(n.arguments[0]);
          if (k) proprio[k] = m;
        }
      }
      if (m === STORE) return;
      if (appel(n, "Store", ["set"])) {
        const k = cle(n.arguments[0]);
        if (!k) fautes.push(`${ligne(n)} : clé illisible pour l'analyse (${texte(n.arguments[0])})`);
        else ecritures.push({ m, cle: k, ligne: ligne(n) });
      }
      if (appel(n, "Prefs", ["ecrire"]))
        for (const s of sectionsDe(n.arguments[0], n)) (sections.prefs[s] ||= new Set()).add(m);
      if (appel(n, "Prefs", ["retablir"])) {
        retablissements.push(ligne(n));
        if (!RETABLIR.has(m)) fautes.push(`${ligne(n)} : Prefs.retablir réservé à ${[...RETABLIR].join(", ")}`);
      }
      if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "ecrireJour")
        for (const s of sectionsDe(n.arguments[0], n)) (sections.jour[s] ||= new Set()).add(m);
      /* modifications de ce qui a été lu */
      if (n.type === "Identifier" || n.type === "CallExpression") {
        const p = parent.get(n);
        if (p?.type === "MemberExpression" && p.object === n && modifie(n)) {
          const k = lu(n);
          if (k && k !== "?" && (proprio[k] ?? SOCLE[k]) !== m)
            fautes.push(
              `${ligne(n)} : modifie « ${k} » lu chez le propriétaire (${texte(parent.get(p)?.type === "MemberExpression" ? parent.get(p) : p)})`
            );
        }
        if (p?.type === "CallExpression" && p.arguments[0] === n && appel(p, "Object", ["assign"])) {
          const k = lu(n);
          if (k && k !== "?" && (proprio[k] ?? SOCLE[k]) !== m)
            fautes.push(`${ligne(n)} : complète « ${k} » lu chez le propriétaire (Object.assign)`);
        }
      }
    },
    fallback: "iteration",
  });
}
/* les propriétaires sont connus une fois tous les modules lus (declarerDonnee) : on contrôle les écritures ensuite */
for (const e of ecritures)
  if (proprio[e.cle] !== e.m)
    fautes.push(`${e.ligne} : écrit « ${e.cle} », dont le propriétaire est ${proprio[e.cle] || "inconnu"}`);
for (const [f, t] of Object.entries(sections))
  for (const [s, mods] of Object.entries(t))
    if (mods.size > 1)
      fautes.push(
        `section « ${s} » ${f === "prefs" ? "des préférences" : "du jour"} écrite par ${mods.size} modules : ${[...mods].join(", ")}`
      );
/* la documentation des sections (docs/reference/DONNEES.md, § 2.1 bis) suit le code : même section, même module */
{
  const doc = fs.readFileSync(path.join(RACINE, "docs", "reference", "DONNEES.md"), "utf8");
  const bis = doc.split("### 2.1 bis")[1]?.split("\n### ")[0] || "";
  const tableau = titre => {
    const t = bis.split(titre)[1]?.split("\n\n**")[0] || "";
    return Object.fromEntries([...t.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|$/gm)].map(x => [x[1], x[2]]));
  };
  const docs = { prefs: tableau("**Préférences**"), jour: tableau("**Fichier du jour**") };
  for (const f of ["prefs", "jour"]) {
    const nom = f === "prefs" ? "préférences" : "fichier du jour";
    for (const [s, mods] of Object.entries(sections[f]))
      if (docs[f][s] !== [...mods][0])
        fautes.push(
          `docs/reference/DONNEES.md § 2.1 bis (${nom}) : section « ${s} » écrite par ${[...mods][0]}, documentée ${docs[f][s] ? "par " + docs[f][s] : "nulle part"}`
        );
    for (const s of Object.keys(docs[f]))
      if (!sections[f][s])
        fautes.push(
          `docs/reference/DONNEES.md § 2.1 bis (${nom}) : section « ${s} » documentée mais écrite par aucun module`
        );
  }
}
/* une modification faite par le propriétaire d'un fichier hors de ses fonctions ne compte pas : seul l'ordre de lecture
   des déclarations change (une écriture analysée avant la déclaration de son propriétaire) */
const refus = [...new Set(fautes)].filter(f => {
  const x = /modifie « (.+?) »|complète « (.+?) »/.exec(f);
  return !x || proprio[x[1] || x[2]] !== f.split(":")[0];
});

const parCle = {};
for (const e of ecritures) (parCle[e.cle] ||= new Set()).add(e.m);
if (process.argv.includes("--verifier")) {
  if (refus.length) {
    console.log(
      "Données : propriétaires non respectés (docs/REGLES_DU_CODE.md, « Un seul propriétaire par donnée ») :\n  " +
        refus.join("\n  ")
    );
    process.exit(1);
  }
  console.log(
    `Données : ${Object.keys(parCle).length} fichiers écrits chacun par leur seul propriétaire ; ${Object.keys(sections.prefs).length} sections des préférences et ${Object.keys(sections.jour).length} du jour, une seule écriture chacune ; ${retablissements.length} rétablissement(s) après visite.`
  );
  process.exit(0);
}
console.log("== Fichiers : propriétaire, modules qui écrivent");
for (const [k, mods] of Object.entries(parCle).sort())
  console.log(`  ${k.padEnd(10)} ${String(proprio[k]).padEnd(34)} ${[...mods].join(", ")}`);
for (const [f, t] of Object.entries(sections)) {
  console.log(`== Sections ${f === "prefs" ? "des préférences (Prefs.ecrire)" : "du jour (ecrireJour)"}`);
  for (const [s, mods] of Object.entries(t).sort()) console.log(`  ${s.padEnd(32)} ${[...mods].join(", ")}`);
}
console.log(`== Refus (${refus.length})`);
for (const f of refus) console.log("  " + f);

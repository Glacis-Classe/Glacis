/* Un propriétaire par donnée (restructuration ; docs/REGLES_DU_CODE.md § 2).

       node build/donnees.mjs              qui écrit quoi : fichiers du dossier, sections des préférences et du jour
       node build/donnees.mjs --verifier   cliquet (lancé par npm run verifier:code, donc par tests/logique.py)
       node build/donnees.mjs --json       chaque écriture et sa place dans son module (lu par tests/eleve_temoin.py)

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
import estraverse from "estraverse";
import { lireModule, placeDansLeFichier } from "./modules-standard.mjs";
import { RACINE, modulesListes } from "./fichiers-du-depot.mjs";

const MODULES = modulesListes();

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

/** Vrai si le nœud appelle « objet.méthode(…) », la méthode étant dans « methodes » (objet null : peu importe). */
const appel = (noeud, objet, methodes) =>
  noeud?.type === "CallExpression" &&
  noeud.callee.type === "MemberExpression" &&
  !noeud.callee.computed &&
  (objet === null ? true : noeud.callee.object.type === "Identifier" && noeud.callee.object.name === objet) &&
  methodes.includes(noeud.callee.property.name);

const proprio = { ...SOCLE };
const ecritures = []; // {module, cle, ligne}
const fautes = [];
const sections = { prefs: {}, jour: {} }; // section → Set(modules)
const retablissements = [];
const places = []; // chaque écriture : {donnee (« cantine », « prefs.groupes », « jour.appel »), module, place}

for (const module of MODULES) {
  const { code, ast, parent } = lireModule(module);
  const ligne = n => `${module}:${n.loc.start.line}`;
  // le code d'un nœud, raccourci, pour le citer dans un refus
  const texte = noeud =>
    code
      .slice(...noeud.range)
      .replace(/\s+/g, " ")
      .slice(0, 70);
  const fonction = n => {
    for (let x = parent.get(n); x; x = parent.get(x)) if (/Function/.test(x.type)) return x;
    return ast;
  };
  /* la déclaration d'une variable vue depuis n : la plus proche, en remontant les fonctions (suffit ici : pas d'ombre) */
  const declaration = (nom, depuis) => {
    for (let fonctionCourante = fonction(depuis); ; fonctionCourante = fonction(fonctionCourante)) {
      let trouve = null;
      estraverse.traverse(fonctionCourante, {
        enter(x) {
          if (x !== fonctionCourante && /Function/.test(x.type)) return estraverse.VisitorOption.Skip;
          if (x.type === "VariableDeclarator" && x.id.type === "Identifier" && x.id.name === nom) trouve = x;
        },
        fallback: "iteration",
      });
      if (trouve || fonctionCourante === ast) return trouve;
    }
  };
  /* la clé de Store désignée par une expression : texte, "jour:" + …, Store.cleJour(…), ou une variable qui en vient */
  const cle = (argument, prof = 0) => {
    if (!argument || prof > 4) return null;
    if (argument.type === "Literal" && typeof argument.value === "string")
      return argument.value.startsWith("jour:") ? "jour:" : argument.value;
    if (argument.type === "TemplateLiteral")
      return argument.quasis[0].value.cooked.startsWith("jour:") ? "jour:" : null;
    if (argument.type === "BinaryExpression" && argument.operator === "+")
      return cle(argument.left, prof + 1) === "jour:" ? "jour:" : null;
    if (appel(argument, "Store", ["cleJour"])) return "jour:";
    if (argument.type === "Identifier") {
      const declarateur = declaration(argument.name, argument);
      return declarateur?.init ? cle(declarateur.init, prof + 1) : null;
    }
    return null;
  };
  /* la donnée lue par une expression, si elle la désigne elle-même (pas une copie) : Store.get("x"), Store.get("x").a,
     Prefs.lire(), jour(), x || {}, c ? x : y… */
  const donneeLue = (expression, prof = 0) => {
    if (!expression || prof > 6) return null;
    if (expression.type === "AwaitExpression") return donneeLue(expression.argument, prof + 1);
    if (appel(expression, "Store", ["get", "lireCle"])) return cle(expression.arguments[0]) || "?";
    if (appel(expression, "Prefs", ["lire"])) return "prefs";
    if (
      expression.type === "CallExpression" &&
      expression.callee.type === "Identifier" &&
      expression.callee.name === "jour" &&
      module !== SOCLE["jour:"]
    )
      return "jour:";
    if (expression.type === "MemberExpression") return donneeLue(expression.object, prof + 1);
    if (expression.type === "LogicalExpression")
      return donneeLue(expression.left, prof + 1) || donneeLue(expression.right, prof + 1);
    if (expression.type === "ConditionalExpression")
      return donneeLue(expression.consequent, prof + 1) || donneeLue(expression.alternate, prof + 1);
    if (expression.type === "Identifier") {
      const declarateur = declaration(expression.name, expression);
      return declarateur?.init && declarateur.init !== expression ? donneeLue(declarateur.init, prof + 1) : null;
    }
    return null;
  };
  /* n est-il modifié ? (n = la tête d'une chaîne de membres) */
  const modifie = n => {
    let top = n,
      pere = parent.get(n);
    while (pere?.type === "MemberExpression" && pere.object === top) {
      top = pere;
      pere = parent.get(pere);
    }
    if (top === n) return false;
    if (
      (pere?.type === "AssignmentExpression" && pere.left === top) ||
      (pere?.type === "UpdateExpression" && pere.argument === top) ||
      (pere?.type === "UnaryExpression" && pere.operator === "delete")
    )
      return true;
    return (
      pere?.type === "CallExpression" &&
      pere.callee === top &&
      top.type === "MemberExpression" &&
      !top.computed &&
      MODIFIE.test(top.property.name) &&
      top.object !== n
    );
  };
  // les sections nommées par l'objet donné à Prefs.ecrire ou à ecrireJour
  const sectionsDe = (objet, lieu) => {
    if (objet?.type !== "ObjectExpression") {
      fautes.push(`${ligne(lieu)} : sections à écrire en clair dans un objet littéral (${texte(lieu)})`);
      return [];
    }
    const noms = [];
    for (const propriete of objet.properties) {
      if (propriete.type !== "Property" || propriete.computed)
        fautes.push(`${ligne(propriete)} : section calculée ou ajoutée en bloc (${texte(propriete)})`);
      else noms.push(propriete.key.name ?? propriete.key.value);
    }
    return noms;
  };
  /* retient les sections d'un fichier partagé (prefs, jour) qu'une écriture nomme, et sa place */
  const noterLesSections = (fichier, lieu) => {
    for (const section of sectionsDe(lieu.arguments[0], lieu)) {
      (sections[fichier][section] ||= new Set()).add(module);
      places.push({ donnee: `${fichier}.${section}`, module, place: lieu.range[0] });
    }
  };
  estraverse.traverse(ast, {
    // chaque nœud : déclaration d'une donnée, écritures, puis modifications de ce qui a été lu
    enter(n) {
      if (
        appel(n, null, ["declarerDonnee"]) ||
        (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "declarerDonnee")
      ) {
        if (module !== STORE) {
          const k = cle(n.arguments[0]);
          if (k) proprio[k] = module;
        }
      }
      if (module === STORE) return;
      if (appel(n, "Store", ["set"])) {
        const k = cle(n.arguments[0]);
        if (!k) fautes.push(`${ligne(n)} : clé illisible pour l'analyse (${texte(n.arguments[0])})`);
        else {
          ecritures.push({ module, cle: k, ligne: ligne(n) });
          places.push({ donnee: k, module, place: n.range[0] });
        }
      }
      if (appel(n, "Prefs", ["ecrire"])) noterLesSections("prefs", n);
      if (appel(n, "Prefs", ["retablir"])) {
        retablissements.push(ligne(n));
        if (!RETABLIR.has(module)) fautes.push(`${ligne(n)} : Prefs.retablir réservé à ${[...RETABLIR].join(", ")}`);
      }
      if (n.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "ecrireJour")
        noterLesSections("jour", n);
      /* modifications de ce qui a été lu */
      if (n.type === "Identifier" || n.type === "CallExpression") {
        const pere = parent.get(n);
        if (pere?.type === "MemberExpression" && pere.object === n && modifie(n)) {
          const k = donneeLue(n);
          if (k && k !== "?" && (proprio[k] ?? SOCLE[k]) !== module)
            fautes.push(
              `${ligne(n)} : modifie « ${k} » lu chez le propriétaire (${texte(parent.get(pere)?.type === "MemberExpression" ? parent.get(pere) : pere)})`
            );
        }
        if (pere?.type === "CallExpression" && pere.arguments[0] === n && appel(pere, "Object", ["assign"])) {
          const k = donneeLue(n);
          if (k && k !== "?" && (proprio[k] ?? SOCLE[k]) !== module)
            fautes.push(`${ligne(n)} : complète « ${k} » lu chez le propriétaire (Object.assign)`);
        }
      }
    },
    fallback: "iteration",
  });
}
/* les propriétaires sont connus une fois tous les modules lus (declarerDonnee) : on contrôle les écritures ensuite */
for (const ecriture of ecritures)
  if (proprio[ecriture.cle] !== ecriture.module)
    fautes.push(
      `${ecriture.ligne} : écrit « ${ecriture.cle} », dont le propriétaire est ${proprio[ecriture.cle] || "inconnu"}`
    );
for (const [fichier, parSection] of Object.entries(sections))
  for (const [section, mods] of Object.entries(parSection))
    if (mods.size > 1)
      fautes.push(
        `section « ${section} » ${fichier === "prefs" ? "des préférences" : "du jour"} écrite par ${mods.size} modules : ${[...mods].join(", ")}`
      );
/* la documentation des sections (docs/reference/DONNEES.md, § 2.1 bis) suit le code : même section, même module */
{
  const doc = fs.readFileSync(path.join(RACINE, "docs", "reference", "DONNEES.md"), "utf8");
  const bis = doc.split("### 2.1 bis")[1]?.split("\n### ")[0] || "";
  // un tableau du document, lu en { section: module }
  const tableau = titre => {
    const lignes = bis.split(titre)[1]?.split("\n\n**")[0] || "";
    return Object.fromEntries(
      [...lignes.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|$/gm)].map(trouve => [trouve[1], trouve[2]])
    );
  };
  const docs = { prefs: tableau("**Préférences**"), jour: tableau("**Fichier du jour**") };
  for (const fichier of ["prefs", "jour"]) {
    const nom = fichier === "prefs" ? "préférences" : "fichier du jour";
    for (const [section, mods] of Object.entries(sections[fichier]))
      if (docs[fichier][section] !== [...mods][0])
        fautes.push(
          `docs/reference/DONNEES.md § 2.1 bis (${nom}) : section « ${section} » écrite par ${[...mods][0]}, documentée ${docs[fichier][section] ? "par " + docs[fichier][section] : "nulle part"}`
        );
    for (const section of Object.keys(docs[fichier]))
      if (!sections[fichier][section])
        fautes.push(
          `docs/reference/DONNEES.md § 2.1 bis (${nom}) : section « ${section} » documentée mais écrite par aucun module`
        );
  }
}
/* une modification faite par le propriétaire d'un fichier hors de ses fonctions ne compte pas : seul l'ordre de lecture
   des déclarations change (une écriture analysée avant la déclaration de son propriétaire) */
const refus = [...new Set(fautes)].filter(faute => {
  const x = /modifie « (.+?) »|complète « (.+?) »/.exec(faute);
  return !x || proprio[x[1] || x[2]] !== faute.split(":")[0];
});

if (process.argv.includes("--json")) {
  const ecritures = places.map(({ donnee, module, place }) => ({
    donnee,
    module,
    place: placeDansLeFichier(fs.readFileSync(path.join(RACINE, "src", module), "utf8"), place),
  }));
  console.log(JSON.stringify({ fichiers: Object.keys(proprio).sort(), ecritures }));
  process.exit(0);
}

const parCle = {};
for (const ecriture of ecritures) (parCle[ecriture.cle] ||= new Set()).add(ecriture.module);
if (process.argv.includes("--verifier")) {
  if (refus.length) {
    console.log(
      "Données : propriétaires non respectés (docs/REGLES_DU_CODE.md, « Un seul propriétaire par donnée ») :\n  " +
        refus.join("\n  ")
    );
    process.exit(1);
  }
  console.log(
    `Données : ${Object.keys(parCle).length} fichiers écrits chacun par leur seul propriétaire ; ${Object.keys(sections.prefs).length} sections des préférences ` +
      `et ${Object.keys(sections.jour).length} du jour, une seule écriture chacune ; ${retablissements.length} rétablissement(s) après visite.`
  );
  process.exit(0);
}
console.log("== Fichiers : propriétaire, modules qui écrivent");
for (const [k, mods] of Object.entries(parCle).sort())
  console.log(`  ${k.padEnd(10)} ${String(proprio[k]).padEnd(34)} ${[...mods].join(", ")}`);
for (const [fichier, parSection] of Object.entries(sections)) {
  console.log(`== Sections ${fichier === "prefs" ? "des préférences (Prefs.ecrire)" : "du jour (ecrireJour)"}`);
  for (const [section, mods] of Object.entries(parSection).sort())
    console.log(`  ${section.padEnd(32)} ${[...mods].join(", ")}`);
}
console.log(`== Refus (${refus.length})`);
for (const refusee of refus) console.log("  " + refusee);

/* Preuves communes aux outils de renommage du JavaScript (build/renommer.mjs, build/renommer-offert.mjs) : analyser
   un module (arbre, portées), relever à quelle déclaration chaque emploi d'un nom renvoie, et comparer deux programmes
   réduits par esbuild (« minifiés ») à une permutation des noms de variables près. */

import * as acorn from "acorn";
import estraverse from "estraverse";
import * as eslintScope from "eslint-scope";
import * as esbuild from "esbuild";

/** L'arbre d'un module, ses portées et les parents de chaque nœud. */
export function analyser(src) {
  const commentaires = [];
  const ast = acorn.parse(src, {
    ecmaVersion: "latest",
    sourceType: "module",
    locations: true,
    ranges: true,
    onComment: commentaires,
  });
  const abreges = new Set(); // début des identifiants écrits en abrégé dans un objet : « { t } », « { t = 1 } »
  const cles = new Map(); // début d'une valeur écrite « cle: valeur » → sa clé (pour l'abréger si les deux noms deviennent égaux)
  estraverse.traverse(ast, {
    fallback: "iteration",
    /** Note les objets écrits en abrégé (« { t } ») et les paires « cle: valeur » dont la valeur est un nom. */
    enter(noeud) {
      if (noeud.type !== "Property" || noeud.computed || noeud.method || noeud.kind !== "init") return;
      const valeur = noeud.value.type === "AssignmentPattern" ? noeud.value.left : noeud.value;
      if (noeud.shorthand) abreges.add(valeur.range[0]);
      else if (noeud.key.type === "Identifier" && valeur.type === "Identifier")
        cles.set(valeur.range[0], { debut: noeud.key.range[0], nom: noeud.key.name });
    },
  });
  const portees = eslintScope.analyze(ast, { ecmaVersion: 2024, sourceType: "module", range: true });
  return { ast, portees, abreges, cles, commentaires };
}

/** Toutes les variables déclarées du module (une par déclaration réelle), triées par position. */
export function variables(portees) {
  const vues = new Set();
  const liste = [];
  for (const portee of portees.scopes)
    for (const variable of portee.variables) {
      if (vues.has(variable) || !variable.identifiers.length) continue;
      vues.add(variable);
      liste.push(variable);
    }
  return liste.sort((premiere, seconde) => premiere.identifiers[0].range[0] - seconde.identifiers[0].range[0]);
}

/** Vrai si la variable est importée, ou offerte par « export » : son nom ne se change pas dans un seul module. */
export function partagee(variable, ast) {
  if (variable.defs.some(definition => definition.type === "ImportBinding")) return true;
  for (const n of ast.body) {
    if (n.type !== "ExportNamedDeclaration" && n.type !== "ExportDefaultDeclaration") continue;
    if (n.specifiers?.some(specificateur => specificateur.local.name === variable.name))
      return variable.scope.type === "module";
    if (n.declaration && variable.identifiers.some(i => i.range[0] >= n.range[0] && i.range[1] <= n.range[1]))
      return variable.scope.type === "module";
  }
  return false;
}

/** La signature des liaisons : pour chaque emploi d'un nom, dans l'ordre du texte, le rang de la déclaration qu'il
    désigne (ou le nom lui-même s'il n'est pas déclaré dans le module : un nom du navigateur). */
export function liaisons(portees) {
  const rang = new Map(variables(portees).map((variable, i) => [variable, i]));
  const emplois = [];
  for (const portee of portees.scopes)
    for (const reference of portee.references)
      emplois.push([
        reference.identifier.range[0],
        reference.resolved
          ? (rang.get(reference.resolved) ?? "implicite:" + reference.resolved.name)
          : "hors:" + reference.identifier.name,
      ]);
  return emplois.sort((premier, second) => premier[0] - second[0]).map(emploi => emploi[1]);
}

/** Le module minifié (noms locaux raccourcis, commentaires et mise en page retirés). */
export async function minifie(src) {
  const resultat = await esbuild.transform(src, {
    loader: "js",
    format: "esm",
    minify: true,
    legalComments: "none",
    charset: "utf8",
    target: "esnext",
  });
  return resultat.code;
}

const POSITIONS = new Set(["start", "end", "loc", "range", "shorthand"]);

/** Compare deux programmes minifiés : rend null s'ils ne diffèrent que par une permutation des noms de variables, sinon
    une phrase qui dit l'écart. Les noms de propriétés, les textes, les nombres et la structure doivent être identiques ;
    les noms que le module ne déclare pas (ceux du navigateur : Math, document…) aussi. */
export function ecartMinifie(codeAvant, codeApres) {
  const lire = code => acorn.parse(code, { ecmaVersion: "latest", sourceType: "module", ranges: true });
  const [arbreAvant, arbreApres] = [lire(codeAvant), lire(codeApres)];
  const versApres = { noms: new Map(), etiquettes: new Map() };
  const versAvant = { noms: new Map(), etiquettes: new Map() };
  let ecart = null;
  /** Associe un nom d'avant à un nom d'après ; un nom qui aurait deux correspondants est un écart. */
  const lier = (x, y, sorte) => {
    const [aller, retour] = [versApres[sorte], versAvant[sorte]];
    if ((aller.has(x) && aller.get(x) !== y) || (retour.has(y) && retour.get(y) !== x))
      ecart ??= `le nom « ${x} » ne correspond plus à un seul nom (« ${aller.get(x) ?? retour.get(y)} » et « ${y} »)`;
    aller.set(x, y);
    retour.set(y, x);
  };
  // les champs dont l'identifiant est un nom fixe (propriété, nom importé ou offert) et non une variable
  const fixes = n => {
    if (n.type === "MemberExpression") return n.computed ? [] : ["property"];
    if (["Property", "MethodDefinition", "PropertyDefinition"].includes(n.type)) return n.computed ? [] : ["key"];
    if (n.type === "ImportSpecifier") return ["imported"];
    if (n.type === "ExportSpecifier" || n.type === "ExportAllDeclaration") return ["exported"];
    if (n.type === "MetaProperty") return ["meta", "property"];
    return [];
  };
  const etiquettes = n =>
    ["LabeledStatement", "BreakStatement", "ContinueStatement"].includes(n.type) ? ["label"] : [];
  /** Compare deux nœuds de l'arbre, champ par champ, en tenant la correspondance des noms. */
  const comparer = (x, y, sorte) => {
    if (ecart) return;
    if (Array.isArray(x) || Array.isArray(y)) {
      if (!Array.isArray(x) || !Array.isArray(y) || x.length !== y.length)
        return void (ecart = "structure différente (liste)");
      x.forEach((element, i) => comparer(element, y[i], sorte));
    } else if (x && typeof x === "object" && !(x instanceof RegExp)) {
      if (!y || typeof y !== "object" || x.type !== y.type)
        return void (ecart = `structure différente (${x.type} / ${y?.type})`);
      if (x.type === "Identifier" && sorte !== "fixe") return lier(x.name, y.name, sorte);
      const [champsFixes, champsEtiquettes] = [fixes(x), etiquettes(x)];
      for (const cle of new Set([...Object.keys(x), ...Object.keys(y)])) {
        if (POSITIONS.has(cle) || cle === "regex" || cle === "bigint") continue;
        comparer(
          x[cle],
          y[cle],
          champsFixes.includes(cle) ? "fixe" : champsEtiquettes.includes(cle) ? "etiquettes" : "noms"
        );
      }
    } else if (!(x instanceof RegExp) && x !== y)
      ecart = `valeur différente (${String(x).slice(0, 40)} / ${String(y).slice(0, 40)})`;
  };
  comparer(arbreAvant, arbreApres, "noms");
  if (ecart) return ecart;
  // un nom que le programme ne déclare pas (Math, document, setTimeout…) doit être resté exactement le même
  const portees = eslintScope.analyze(arbreAvant, { ecmaVersion: 2024, sourceType: "module", range: true });
  for (const reference of portees.globalScope.through)
    if ((versApres.noms.get(reference.identifier.name) ?? reference.identifier.name) !== reference.identifier.name)
      return `le nom du navigateur « ${reference.identifier.name} » aurait changé`;
  return null;
}

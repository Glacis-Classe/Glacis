/* Les fonctions d'un module et leur nom (docs/TESTS.md § 1 bis). La carte des scénarios retient « Journee.ouvrir », pas
   « de la lettre 4 520 à la lettre 5 118 » : une ligne ajoutée plus haut ne la périme pas.

   Entrée (en JSON) : { "un nom": "le texte du module", … } ; sortie : { "un nom": [[nom, début, fin], …], … }, positions en
   unités UTF-16 comme celles du navigateur. Un texte que la grammaire refuse rend null. Avec --commentaires, la sortie
   donne la place des commentaires : { "un nom": [[début, fin], …], … }.

   Le nom suit le chemin dans le fichier : l'objet et la méthode (« Journee.ouvrir »), puis, pour une fonction écrite dans
   une autre, ce à quoi elle sert (« Journee.ouvrir/bouton.onclick », « Journee.ouvrir/forEach() »). Plusieurs fonctions du
   même nom au même endroit sont numérotées : « forEach()#1 », « forEach()#2 ». */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";

const EST_UNE_FONCTION = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/** Le texte d'une clé ou d'un nom, sans espace (les noms sont rangés séparés par des espaces dans la carte). */
const enUnMot = texte => texte.replace(/\s+/g, "_").slice(0, 60);

/** « forEach() », « declarer("bilan") » : ce qui est appelé, et son premier argument si c'est un texte ou un nombre. */
function morceauDAppel(noeud, extrait) {
  const appele = noeud.callee.type === "MemberExpression" ? noeud.callee.property : noeud.callee;
  const premier = noeud.arguments[0];
  const nomAppele = EST_UNE_FONCTION.has(appele.type) ? "" : extrait(appele);
  return `${nomAppele}(${premier?.type === "Literal" ? extrait(premier) : ""})`;
}

/** Ce qu'un nœud ajoute au nom des fonctions qu'il contient : variable, clé d'objet, affectation, appel… */
function morceauDeNom(noeud, texte) {
  const extrait = partie => enUnMot(texte.slice(partie.start, partie.end));
  switch (noeud.type) {
    case "VariableDeclarator":
    case "ClassDeclaration":
      return noeud.id ? extrait(noeud.id) : "";
    case "Property":
    case "MethodDefinition":
    case "PropertyDefinition":
      return (noeud.kind === "get" || noeud.kind === "set" ? `${noeud.kind}_` : "") + extrait(noeud.key);
    case "AssignmentExpression":
      return extrait(noeud.left);
    case "CallExpression":
    case "NewExpression":
      return morceauDAppel(noeud, extrait);
    default:
      return "";
  }
}

/** Les fonctions de l'arbre, dans l'ordre du fichier : { parent, morceaux, debut, fin }. */
function releverLesFonctions(arbre, texte) {
  const trouvees = [];
  /* Suit l'arbre en gardant la fonction où l'on est et les morceaux de nom rencontrés depuis son début. */
  const descendre = (noeud, parent, morceaux, debutDuNom) => {
    let suite = morceaux;
    let interieur = parent;
    if (EST_UNE_FONCTION.has(noeud.type)) {
      const propre = noeud.id ? [...morceaux.filter(mot => mot !== noeud.id.name), noeud.id.name] : morceaux;
      interieur = { parent, morceaux: propre, debut: Math.min(noeud.start, debutDuNom ?? noeud.start), fin: noeud.end };
      trouvees.push(interieur);
      suite = [];
    } else {
      const morceau = morceauDeNom(noeud, texte);
      if (morceau) suite = [...morceaux, morceau];
    }
    // une méthode commence à son nom : la ligne « ouvrir(jour) { » lui appartient
    const porteLeNom = noeud.type === "MethodDefinition" || (noeud.type === "Property" && noeud.method);
    for (const [cle, valeur] of Object.entries(noeud)) {
      const debut = porteLeNom && cle === "value" ? noeud.start : undefined;
      for (const enfant of Array.isArray(valeur) ? valeur : [valeur])
        if (enfant && typeof enfant.type === "string") descendre(enfant, interieur, suite, debut);
    }
  };
  descendre(arbre, null, [], undefined);
  return trouvees;
}

/** Donne à chaque fonction son nom complet, numéroté si un autre le porte déjà au même endroit. */
export function nommer(texte) {
  const arbre = acorn.parse(texte, { ecmaVersion: "latest", sourceType: "module" });
  const trouvees = releverLesFonctions(arbre, texte);
  const memes = new Map();
  for (const fonction of trouvees) {
    const local = fonction.morceaux.join(".") || "=>";
    // un parent est toujours relevé avant ce qu'il contient : son nom est déjà fixé, sauf son numéro
    fonction.base = (fonction.parent ? `${fonction.parent.nom}/` : "") + local;
    const rang = (memes.get(fonction.base)?.length ?? 0) + 1;
    fonction.nom = fonction.base + (rang > 1 ? `#${rang}` : "");
    memes.set(fonction.base, [...(memes.get(fonction.base) ?? []), fonction]);
  }
  return trouvees.map(({ nom, debut, fin }) => [nom, debut, fin]);
}

/** La place de chaque commentaire : ce que la page ne garde pas. */
function commentaires(texte) {
  const trouves = [];
  const onComment = (_enBloc, _contenu, debut, fin) => trouves.push([debut, fin]);
  acorn.parse(texte, { ecmaVersion: "latest", sourceType: "module", onComment });
  return trouves;
}

/** Lit les textes donnés en entrée, écrit la réponse. */
function principal() {
  const relever = process.argv.includes("--commentaires") ? commentaires : nommer;
  const reponse = {};
  for (const [module, texte] of Object.entries(JSON.parse(fs.readFileSync(0, "utf8")))) {
    try {
      reponse[module] = relever(texte);
    } catch (erreur) {
      if (!(erreur instanceof SyntaxError)) throw erreur;
      reponse[module] = null;
    }
  }
  process.stdout.write(JSON.stringify(reponse));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) principal();

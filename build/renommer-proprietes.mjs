/* Renommer des propriétés sans rien casser : donne un nom entier aux propriétés courtes (« x.c », « { c: 3 } »,
   « x["c"] ») d'après un plan, et prouve que rien d'autre n'a changé (procédure : docs/RENOMMER_LES_PROPRIETES.md).
   build/renommer.mjs fait la même chose pour les variables ; une propriété demande un plan précis, position par
   position, parce que le même nom court (« c ») désigne souvent plusieurs choses dans un même module.

       node build/renommer-proprietes.mjs --lister NOM [FICHIER…]   chaque emploi de la propriété NOM (src/ et tests/)
       node build/renommer-proprietes.mjs --brouillon FORME         un plan à trier pour une forme de la table
                                                                    (src/coeur/noms-des-formats.js)
       node build/renommer-proprietes.mjs --voir PLAN               dit ce qui serait fait, sans rien écrire
       node build/renommer-proprietes.mjs PLAN                      applique le plan après les preuves
       node build/renommer-proprietes.mjs --restes PLAN             les emplois des anciens noms qui restent

   Le plan, une consigne par ligne (positions de --lister, dans les fichiers AVANT le plan ; « # » : commentaire) :
       src/coeur/encre.js 283:61 c couleur      cet emploi de « c » (accès, clé, raccourci, méthode, chaîne) devient « couleur »
       src/coeur/encre.js =c couleur            tous les emplois de « c » dans ce fichier (seulement si aucun n'a un autre sens)

   Ce qui change : « x.c » → « x.couleur », « x?.c », « x["c"] » → « x["couleur"] », « { c: 1 } », la méthode « c() »,
   le raccourci « { c } » → « { couleur: c } » (la variable garde son nom), la déstructuration « const { c } = x » →
   « const { couleur: c } = x », et une chaîne « "c" » (« "c" in x ») si le plan la nomme.

   Trois preuves, sinon rien n'est écrit :
   1. même arbre : le fichier renommé, lu par un analyseur de JavaScript (acorn), a exactement le même arbre que
      l'original, sauf aux positions du plan, où un nom de propriété (ou une chaîne) est passé de l'ancien au nouveau ;
   2. correspondance inverse : remettre l'ancien nom aux seules positions renommées redonne le texte d'origine, octet
      pour octet ;
   3. même programme : après la mise en forme par Prettier, l'original et le renommé, minifiés par esbuild, ne
      diffèrent que par des noms de propriétés du plan (ancien → nouveau), à une permutation des variables près.
   Ce que les preuves garantissent : rien d'autre que les noms prévus n'a changé (aucune variable, aucune valeur, aucune
   instruction). Ce qu'elles ne garantissent pas : qu'aucun emploi n'a été OUBLIÉ (un « x.c » laissé alors que l'objet
   s'appelle maintenant « couleur » se lit sans erreur et vaut undefined) ; ni le JavaScript écrit dans les scénarios
   Python. Pour les oublis : « --restes PLAN » et les scénarios qui touchent le format. */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as acorn from "acorn";
import estraverse from "estraverse";
import * as esbuild from "esbuild";
import * as prettier from "prettier";
import { modules, RACINE } from "./noms.mjs";

const IDENTIFIANT = /^[A-Za-z_$][\w$]*$/;
const POSITIONS = new Set(["start", "end", "loc", "range", "raw", "shorthand"]);
// des noms que le langage ou le navigateur lisent d'eux-mêmes : en donner un à une propriété changerait le programme
const NOMS_SPECIAUX = new Set(["__proto__", "constructor", "prototype", "then", "toJSON", "toString", "valueOf"]);

/** Lit un fichier JavaScript : module si possible, sinon script (tests rapides). */
function lireArbre(texte) {
  const options = { ecmaVersion: "latest", locations: true, ranges: true, allowHashBang: true };
  try {
    return acorn.parse(texte, { ...options, sourceType: "module" });
  } catch {
    return acorn.parse(texte, { ...options, sourceType: "script" });
  }
}

/** Le chemin d'un fichier, relatif à la racine du dépôt (« src/coeur/encre.js »). */
function relatif(chemin) {
  return path.relative(RACINE, path.resolve(RACINE, chemin)).split(path.sep).join("/");
}

/** Les fichiers JavaScript où chercher par défaut : modules de src/ et scripts JavaScript de tests/. */
function fichiersParDefaut() {
  if (!fs.existsSync(path.join(RACINE, "tests"))) return modules().map(module => "src/" + module);
  const tests = fs
    .readdirSync(path.join(RACINE, "tests"), { recursive: true })
    .map(nom => "tests/" + String(nom).split(path.sep).join("/"))
    .filter(nom => /\.m?js$/.test(nom) && !nom.includes("/sorties/"));
  return [...modules().map(module => "src/" + module), ...tests.sort()];
}

/** Le nom porté par un nœud qui nomme une propriété (identifiant ou chaîne), sinon null. */
function nomDe(noeud) {
  if (noeud?.type === "Identifier") return noeud.name;
  if (noeud?.type === "Literal" && typeof noeud.value === "string") return noeud.value;
  return null;
}

/** Les emplois d'une propriété dans un arbre : [{ noeud, sorte, raccourci }], dans l'ordre du texte. Une chaîne égale
 *  au nom compte aussi (sorte « chaîne ») : elle peut désigner la propriété (« "c" in x ») ou tout autre chose. */
function emplois(arbre, nom) {
  const trouves = new Map();
  /** Note un emploi (une seule fois par position). */
  const noter = (noeud, sorte, raccourci = false) => {
    if (nomDe(noeud) === nom && !trouves.has(noeud.start)) trouves.set(noeud.start, { noeud, sorte, raccourci });
  };
  estraverse.traverse(arbre, {
    fallback: "iteration",
    /** Note chaque nœud qui nomme une propriété, ou chaque chaîne. */
    enter(noeud, parent) {
      if (noeud.type === "MemberExpression") noter(noeud.property, noeud.computed ? "accès entre crochets" : "accès");
      else if (noeud.type === "Property" && !noeud.computed) {
        const motif = parent?.type === "ObjectPattern";
        noter(noeud.key, motif ? "déstructuration" : noeud.method ? "méthode" : "clé", noeud.shorthand);
      } else if ((noeud.type === "MethodDefinition" || noeud.type === "PropertyDefinition") && !noeud.computed)
        noter(noeud.key, "méthode ou champ de classe");
      else if (noeud.type === "Literal") noter(noeud, "chaîne");
    },
  });
  return [...trouves.values()].sort((premier, second) => premier.noeud.start - second.noeud.start);
}

/** Une ligne de --lister ou de --brouillon : position, sorte et extrait du texte. */
function ligneEmploi(fichier, lignes, { noeud, sorte, raccourci }) {
  const { line, column } = noeud.loc.start;
  return `${fichier} ${line}:${column}|${sorte}${raccourci ? " (raccourci)" : ""}|${lignes[line - 1].trim().slice(0, 90)}`;
}

/** Les emplois de NOM dans des fichiers JavaScript, et les lignes des scénarios Python qui semblent l'employer. */
function lister(nom, fichiers) {
  const sortie = [];
  for (const fichier of fichiers) {
    const texte = fs.readFileSync(path.join(RACINE, fichier), "utf8");
    const lignes = texte.split("\n");
    for (const emploi of emplois(lireArbre(texte), nom)) sortie.push(ligneEmploi(fichier, lignes, emploi));
  }
  return sortie;
}

/** Les lignes des scénarios Python où le nom paraît employé comme propriété (JavaScript dans une chaîne, ou
 *  dictionnaire lu depuis la page) : « .c », « ["c"] », « 'c' », « c: ». À relire et changer à la main. */
function listerPython(nom) {
  const motif = new RegExp(`\\.${nom}\\b(?!\\()|\\[["']${nom}["']\\]|["']${nom}["']\\s*[:,\\]]|[{,]\\s*${nom}\\s*:`);
  const sortie = [];
  if (!fs.existsSync(path.join(RACINE, "tests"))) return sortie;
  for (const nomFichier of fs
    .readdirSync(path.join(RACINE, "tests"))
    .filter(nom => nom.endsWith(".py"))
    .sort()) {
    const lignes = fs.readFileSync(path.join(RACINE, "tests", nomFichier), "utf8").split("\n");
    lignes.forEach((ligne, i) => {
      if (motif.test(ligne)) sortie.push(`tests/${nomFichier}:${i + 1}|${ligne.trim().slice(0, 100)}`);
    });
  }
  return sortie;
}

/** Lit le plan : Map fichier → { positions: Map « ligne:colonne » → [ancien, nouveau], parNom: Map ancien → nouveau }. */
function lirePlan(texte) {
  const plan = new Map();
  for (const brute of texte.split("\n")) {
    const ligne = brute.replace(/(^|\s)#.*$/, "").trim();
    if (!ligne) continue;
    const morceaux = ligne.split(/\s+/);
    const [fichier, position, ancien, nouveau] = morceaux[1]?.startsWith("=")
      ? [morceaux[0], null, morceaux[1].slice(1), morceaux[2]]
      : morceaux;
    if (!fichier || !ancien || !nouveau || (position && !/^\d+:\d+$/.test(position)))
      throw new Error(`consigne incomprise : « ${brute.trim()} »`);
    if (!IDENTIFIANT.test(nouveau) || NOMS_SPECIAUX.has(nouveau))
      throw new Error(`« ${nouveau} » n'est pas un nom permis pour une propriété`);
    const cle = relatif(fichier);
    if (!plan.has(cle)) plan.set(cle, { positions: new Map(), parNom: new Map() });
    if (position) plan.get(cle).positions.set(position, [ancien, nouveau]);
    else plan.get(cle).parNom.set(ancien, nouveau);
  }
  return plan;
}

/** Les remplacements d'un fichier : [{ debut, fin, texte, ancien, nouveau }], triés ; refuse une position qui ne porte
 *  pas l'ancien nom. */
function remplacements(texte, consignes, fichier) {
  const arbre = lireArbre(texte);
  const liste = [];
  const vues = new Set();
  const noms = new Set([...[...consignes.positions.values()].map(([ancien]) => ancien), ...consignes.parNom.keys()]);
  for (const ancien of noms)
    for (const emploi of emplois(arbre, ancien)) {
      const position = `${emploi.noeud.loc.start.line}:${emploi.noeud.loc.start.column}`;
      const parPosition = consignes.positions.get(position);
      if (parPosition && parPosition[0] === ancien) vues.add(position);
      const nouveau =
        parPosition?.[0] === ancien ? parPosition[1] : emploi.sorte === "chaîne" ? null : consignes.parNom.get(ancien);
      if (nouveau) liste.push(remplacement(emploi, ancien, nouveau));
    }
  for (const [position, [ancien]] of consignes.positions)
    if (!vues.has(position)) throw new Error(`${fichier} ${position} : aucun emploi de la propriété « ${ancien} » ici`);
  return liste.sort((premier, second) => premier.debut - second.debut);
}

/** Le remplacement d'un emploi : le nom seul, une chaîne entre ses guillemets, ou un raccourci développé. */
function remplacement({ noeud, raccourci }, ancien, nouveau) {
  const texte =
    noeud.type === "Literal" ? noeud.raw[0] + nouveau + noeud.raw[0] : raccourci ? `${nouveau}: ${ancien}` : nouveau;
  return { debut: noeud.start, fin: noeud.end, texte, ancien, nouveau };
}

/** Applique les remplacements : rend le nouveau texte et, pour chacun, sa place dans ce nouveau texte. */
function appliquer(texte, liste) {
  let sortie = "",
    curseur = 0;
  const places = [];
  for (const unRemplacement of liste) {
    sortie += texte.slice(curseur, unRemplacement.debut);
    places.push({
      ...unRemplacement,
      debutNouveau: sortie.length,
      finNouveau: sortie.length + unRemplacement.texte.length,
    });
    sortie += unRemplacement.texte;
    curseur = unRemplacement.fin;
  }
  return { texte: sortie + texte.slice(curseur), places };
}

/** Preuve 2 : remettre l'ancien texte aux seules places renommées redonne l'original, octet pour octet. */
function prouverInverse(original, renomme, places) {
  let sortie = "",
    curseur = 0;
  for (const place of places) {
    sortie += renomme.slice(curseur, place.debutNouveau) + original.slice(place.debut, place.fin);
    curseur = place.finNouveau;
  }
  if (sortie + renomme.slice(curseur) !== original)
    throw new Error("la correspondance inverse ne redonne pas le texte d'origine");
}

/** Compare deux arbres nœud à nœud. « permis(ancien, nouveau, noeud) » dit si un écart de nom est prévu ; « variables » : une
 *  Map qui relie les noms de variables (pour les programmes minifiés) ou null (les noms doivent être égaux). Rend le
 *  nombre d'écarts prévus, ou lève une erreur au premier écart imprévu. */
function comparerArbres(arbreAvant, arbreApres, permis, variables) {
  let prevus = 0;
  /** Compare deux valeurs de l'arbre ; « place » dit si la valeur est un nom de propriété ou un nom de variable. */
  const comparer = (avant, apres, place) => {
    if (Array.isArray(avant) || Array.isArray(apres)) {
      if (!Array.isArray(avant) || !Array.isArray(apres) || avant.length !== apres.length)
        throw new Error("structure différente (liste)");
      return avant.forEach((element, i) => comparer(element, apres[i], place));
    }
    if (!avant || typeof avant !== "object" || avant instanceof RegExp) {
      if (!(avant instanceof RegExp) && avant !== apres)
        throw new Error(`valeur différente (${String(avant).slice(0, 40)} / ${String(apres).slice(0, 40)})`);
      return;
    }
    if (!apres || typeof apres !== "object" || avant.type !== apres.type)
      throw new Error(`structure différente (${avant.type} / ${apres?.type})`);
    const nomAvant = place === "propriete" || avant.type === "Literal" ? nomDe(avant) : null;
    if (nomAvant !== null && nomAvant !== nomDe(apres)) {
      if (!permis(nomAvant, nomDe(apres), avant))
        throw new Error(
          `« ${nomAvant} » devenu « ${nomDe(apres)} » ligne ${avant.loc?.start.line ?? "?"} : écart non prévu`
        );
      prevus++;
      return;
    }
    if (avant.type === "Identifier" && place === "variable") return relierVariable(variables, avant.name, apres.name);
    for (const cle of new Set([...Object.keys(avant), ...Object.keys(apres)]))
      if (!POSITIONS.has(cle) && !(cle === "value" && avant.type === "Literal" && nomAvant !== null))
        comparer(avant[cle], apres[cle], placeDe(avant, cle));
  };
  comparer(arbreAvant, arbreApres, "variable");
  return prevus;
}

/** La sorte de nom que porte un champ d'un nœud : nom de propriété, nom fixe (import, étiquette) ou variable. */
function placeDe(noeud, cle) {
  /* Le nom local d'un import ou d'un export (« import { esc as l } ») est une variable du module : esbuild le raccourcit
     autrement dès que d'autres noms changent de fréquence ; le nom importé ou exporté, lui, reste fixe. La preuve 1
     (sans minifier) exige toujours ce nom local identique ; la preuve 3 exige une correspondance un pour un. */
  if (["ImportSpecifier", "ExportSpecifier"].includes(noeud.type) && cle === "local") return "variable";
  if (noeud.type === "MemberExpression" && cle === "property" && !noeud.computed) return "propriete";
  if (["Property", "MethodDefinition", "PropertyDefinition"].includes(noeud.type) && cle === "key" && !noeud.computed)
    return "propriete";
  if (
    [
      "ImportSpecifier",
      "ExportSpecifier",
      "LabeledStatement",
      "BreakStatement",
      "ContinueStatement",
      "MetaProperty",
    ].includes(noeud.type)
  )
    return "fixe";
  return "variable";
}

/** Relie deux noms de variables : égaux (variables = null) ou en correspondance un pour un (programmes minifiés). */
function relierVariable(variables, nomA, nomB) {
  if (!variables) {
    if (nomA !== nomB) throw new Error(`la variable « ${nomA} » est devenue « ${nomB} »`);
    return;
  }
  const [aller, retour] = variables;
  if ((aller.has(nomA) && aller.get(nomA) !== nomB) || (retour.has(nomB) && retour.get(nomB) !== nomA))
    throw new Error(`la variable « ${nomA} » ne correspond plus à un seul nom`);
  aller.set(nomA, nomB);
  retour.set(nomB, nomA);
}

/** Le texte minifié par esbuild (variables raccourcies, mise en page et commentaires retirés). */
async function minifier(texte) {
  const resultat = await esbuild.transform(texte, {
    loader: "js",
    minify: true,
    legalComments: "none",
    charset: "utf8",
    target: "esnext",
  });
  return resultat.code;
}

/** Les propriétés écrites deux fois dans un même objet ou une même classe (« { c: 1, couleur: 2 } » dont « c » deviendrait
 *  « couleur » : la seconde écraserait la première sans que l'arbre change de forme). @returns {string[]} */
function doublons(arbre) {
  const trouves = [];
  estraverse.traverse(arbre, {
    fallback: "iteration",
    /** Cherche les noms répétés dans les membres d'un objet ou d'une classe. */
    enter(noeud) {
      const membres =
        noeud.type === "ObjectExpression" ? noeud.properties : noeud.type === "ClassBody" ? noeud.body : [];
      const vus = new Set();
      for (const membre of membres) {
        const nom = membre.computed || membre.kind === "get" || membre.kind === "set" ? null : nomDe(membre.key);
        if (nom !== null && vus.has(nom)) trouves.push(`« ${nom} » ligne ${membre.key.loc.start.line}`);
        if (nom !== null) vus.add(nom);
      }
    },
  });
  return trouves;
}

/** Les trois preuves pour un fichier ; rend le texte mis en forme par Prettier. */
async function prouver(fichier, original, renomme, places) {
  const prevues = new Map(places.map(place => [place.debut, place]));
  /** Preuve 1 : seul un nom à une place du plan peut changer, et seulement de l'ancien vers le nouveau. */
  const permisALaPlace = (ancien, nouveau, noeud) =>
    prevues.get(noeud.start)?.ancien === ancien && prevues.get(noeud.start)?.nouveau === nouveau;
  const ecarts = comparerArbres(lireArbre(original), lireArbre(renomme), permisALaPlace, null);
  if (ecarts !== places.length)
    throw new Error(`${fichier} : ${ecarts} nom(s) changé(s) pour ${places.length} prévu(s)`);
  prouverInverse(original, renomme, places);
  const [doublonsAvant, doublonsApres] = [doublons(lireArbre(original)), doublons(lireArbre(renomme))];
  if (doublonsApres.length > doublonsAvant.length)
    throw new Error(`${fichier} : une propriété écrite deux fois dans le même objet : ${doublonsApres.join(", ")}`);
  const options = await prettier.resolveConfig(path.join(RACINE, fichier));
  const forme = await prettier.format(renomme, { ...options, filepath: path.join(RACINE, fichier) });
  const paires = new Set(places.map(place => place.ancien + " " + place.nouveau));
  const [minifieA, minifieB] = [await minifier(original), await minifier(forme)];
  comparerArbres(lireArbre(minifieA), lireArbre(minifieB), (ancien, nouveau) => paires.has(ancien + " " + nouveau), [
    new Map(),
    new Map(),
  ]);
  return forme;
}

/** Applique un plan (ou dit seulement ce qu'il ferait) : tous les fichiers sont prouvés avant qu'un seul soit écrit. */
async function appliquerPlan(cheminPlan, voir) {
  const plan = lirePlan(fs.readFileSync(cheminPlan === "-" ? 0 : cheminPlan, "utf8"));
  const resultats = [];
  for (const [fichier, consignes] of plan) {
    const original = fs.readFileSync(path.join(RACINE, fichier), "utf8");
    const liste = remplacements(original, consignes, fichier);
    const { texte, places } = appliquer(original, liste);
    resultats.push({ fichier, forme: await prouver(fichier, original, texte, places), nombre: places.length });
  }
  for (const { fichier, forme, nombre } of resultats) {
    if (!voir) fs.writeFileSync(path.join(RACINE, fichier), forme);
    console.log(
      `${fichier} : ${nombre} emploi(s) renommé(s) ; même arbre hors du plan, inverse exact, même programme minifié`
    );
  }
  console.log(
    voir
      ? "(rien n'est écrit)"
      : "Écrit. Ensuite : --restes PLAN, les scénarios du format, node build/noms.mjs --abaisser."
  );
}

/** Les emplois des anciens noms du plan qui restent dans ses fichiers (à justifier un par un : autre sens, ou oubli),
 *  et les lignes Python qui les emploient peut-être. */
function restes(cheminPlan) {
  const plan = lirePlan(fs.readFileSync(cheminPlan, "utf8"));
  const anciens = new Set();
  for (const consignes of plan.values())
    for (const ancien of [...[...consignes.positions.values()].map(([nom]) => nom), ...consignes.parNom.keys()])
      anciens.add(ancien);
  for (const ancien of anciens) {
    console.log(`# « ${ancien} » : emplois restants dans les fichiers du plan`);
    for (const ligne of lister(ancien, [...plan.keys()])) console.log(ligne);
    console.log(`# « ${ancien} » : scénarios Python (texte)`);
    for (const ligne of listerPython(ancien)) console.log(ligne);
  }
}

/** Un plan à trier pour une forme de la table : chaque emploi de chacun de ses anciens noms dans ses modules, en
 *  consignes prêtes ; l'agent retire celles qui ont un autre sens. Les scénarios Python sont donnés en commentaire. */
async function brouillon(nomForme, partout) {
  const { NOMS_DES_FORMATS } = await import("../src/coeur/noms-des-formats.js");
  const forme = NOMS_DES_FORMATS[nomForme];
  if (!forme) throw new Error(`forme inconnue : « ${nomForme} » (voir src/coeur/noms-des-formats.js)`);
  const fichiers = partout ? fichiersParDefaut() : forme.modules.map(module => "src/" + module);
  console.log(`# Forme « ${nomForme} » : ${forme.description}`);
  console.log(`# Retirer chaque ligne dont l'emploi n'est pas cette forme. Sources : ${JSON.stringify(forme.sources)}`);
  for (const [nouveau, ancien] of Object.entries(forme.autrefois)) {
    console.log(`# ---- ${ancien} → ${nouveau}`);
    for (const ligne of lister(ancien, fichiers)) {
      const [position, sorte, extrait] = ligne.split("|");
      console.log(`${position} ${ancien} ${nouveau}   # ${sorte} | ${extrait}`);
    }
    for (const ligne of listerPython(ancien)) console.log(`# py ${ligne}`);
  }
}

// « --racine DOSSIER » (lu par build/noms.mjs) : un autre dépôt, pour l'essai de l'outil par les tests rapides
/** Lit la commande et la lance ; un refus s'écrit en une ligne et rend le code 1. */
async function principal() {
  const args = process.argv
    .slice(2)
    .filter((argument, i, liste) => argument !== "--racine" && liste[i - 1] !== "--racine");
  try {
    if (args[0] === "--lister") {
      const fichiers = args.length > 2 ? args.slice(2).map(relatif) : fichiersParDefaut();
      for (const ligne of lister(args[1], fichiers)) console.log(ligne.replaceAll("|", "   "));
      for (const ligne of listerPython(args[1])) console.log("py " + ligne.replace("|", "   "));
    } else if (args[0] === "--brouillon") await brouillon(args[1], args.includes("--partout"));
    else if (args[0] === "--restes") restes(args[1]);
    else if (args[0] === "--voir") await appliquerPlan(args[1], true);
    else if (args[0] && !args[0].startsWith("--")) await appliquerPlan(args[0], false);
    else
      throw new Error(
        "usage : node build/renommer-proprietes.mjs --lister NOM | --brouillon FORME | [--voir] PLAN | --restes PLAN"
      );
  } catch (e) {
    console.error(`Refusé : ${e.message}`);
    process.exit(1);
  }
}

/* Lancé en commande, l'outil travaille ; importé (tests/logique.py), il prête seulement sa comparaison des arbres. */
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await principal();

export { comparerArbres, lireArbre };

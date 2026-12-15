/* Renommer sans rien casser : donne un vrai nom aux variables d'une ou deux lettres d'un module et écrit le commentaire
   de ses fonctions, en prouvant que le programme reste le même (lots D3 et D4 de docs/LISIBILITE_DEBUTANT.md).

       node build/renommer.mjs --lister outils/chronometre.js      ce qu'il reste à nommer et à commenter
                                  … --tous                         avec les noms libres (i, x, e, n…) et ceux de trois lettres
       node build/renommer.mjs outils/chronometre.js PLAN          applique un plan (fichier, ou « - » : lu au clavier)
       node build/renommer.mjs --voir outils/chronometre.js PLAN   dit ce qui serait fait, sans rien écrire
       node build/renommer.mjs --prouver [REF]                     refait les preuves pour tout module différent de REF

   Le plan, une consigne par ligne (ligne et colonne : celles de --lister, dans le module AVANT le plan) :
       45:12 fenetre          la variable déclarée ligne 45, colonne 12, s'appelle désormais « fenetre »
       =ev evenement          toutes les variables « ev » du module (sauf celles qui ont leur propre consigne)
       34 # Le temps écrit…   ce commentaire au-dessus de la ligne 34 (celle que --lister donne pour une fonction)

   Ce qui est renommé : une variable, un paramètre, une fonction, avec TOUS ses emplois, d'après les portées du langage
   (bibliothèque eslint-scope) et non d'après le texte : deux « t » de deux fonctions restent deux variables. Jamais une
   propriété (« this.t0 », « { titre: … } »), jamais un nom importé ni offert par export (d'autres modules l'emploient).
   « { t } » devient « { t: temps } » : le nom de la propriété reste.

   Trois preuves avant d'écrire, sinon rien n'est écrit :
   1. chaque emploi d'un nom désigne la même déclaration qu'avant (aucun nom capturé ni masqué) ;
   2. le module, une fois ses noms raccourcis et ses commentaires retirés par esbuild (« minifié »), est le même
      programme : même arbre, mêmes textes, mêmes propriétés, et des noms de variables qui se correspondent un pour un.
      (esbuild choisit ses lettres d'après la fréquence des caractères du fichier : « a » peut devenir « b » partout,
      ce qui ne change rien ; d'où la comparaison « à une permutation des noms près », et non octet pour octet.)
      Cette preuve s'appuie sur l'analyse des portées d'esbuild, la première sur celle d'eslint-scope : deux
      analyseurs indépendants doivent être d'accord ;
   3. le nouveau nom n'est ni un mot du langage, ni un nom offert par un autre module, ni un nom du navigateur employé
      dans le module (cela se voit à la preuve 1).
   Ensuite Prettier remet le module en forme, et la preuve 2 est refaite. */
import fs from "node:fs";
import path from "node:path";
import * as prettier from "prettier";
import { mesurer, modules, LIBRES, SRC, RACINE } from "./noms.mjs";
import { analyser, variables, partagee, liaisons, minifie, ecartMinifie } from "./preuve-programme.mjs";

const RESERVES = new Set(
  "await break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield arguments eval undefined NaN Infinity".split(
    " "
  )
);
const LARGEUR = 116;

/** Les noms offerts par tous les modules (à ne pas donner à une variable locale : on croirait à l'objet partagé). */
function nomsOfferts() {
  const noms = new Set();
  for (const m of modules()) {
    const t = fs.readFileSync(path.join(SRC, m), "utf8");
    for (const bloc of t.matchAll(/^export\s*\{([^}]*)\}/gm))
      for (const n of bloc[1].split(","))
        if (n.trim())
          noms.add(
            n
              .trim()
              .split(/\s+as\s+/)
              .pop()
          );
  }
  return noms;
}

/** Lit le plan : { parPosition: Map « ligne:colonne » → nom, parNom: Map ancien → nouveau, commentaires: Map ligne → texte }. */
function lirePlan(texte) {
  const plan = { parPosition: new Map(), parNom: new Map(), commentaires: new Map() };
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    if (!l) continue;
    let m;
    if ((m = l.match(/^(\d+):(\d+)\s+(\S+)$/))) plan.parPosition.set(`${m[1]}:${m[2]}`, m[3]);
    else if ((m = l.match(/^=(\S+)\s+(\S+)$/))) plan.parNom.set(m[1], m[2]);
    else if ((m = l.match(/^(\d+)\s+#\s+(.+)$/))) plan.commentaires.set(Number(m[1]), m[2]);
    else throw new Error(`consigne incomprise : « ${l} »`);
  }
  return plan;
}

/** Le commentaire mis en lignes, au retrait donné : une ligne, ou un bloc dont les lignes suivantes commencent par « * ». */
function ecrireCommentaire(texte, retrait) {
  if (retrait.length + texte.length + 7 <= LARGEUR) return `${retrait}/** ${texte} */\n`;
  const lignes = [];
  let courante = "";
  for (const mot of texte.split(/\s+/)) {
    if (courante && retrait.length + courante.length + mot.length + 5 > LARGEUR) {
      lignes.push(courante);
      courante = mot;
    } else courante = courante ? courante + " " + mot : mot;
  }
  lignes.push(courante);
  return lignes.map((l, i) => `${retrait}${i ? " *  " : "/** "}${l}${i === lignes.length - 1 ? " */" : ""}\n`).join("");
}

/** Applique le plan au texte du module : rend { texte, renommees, commentees } ou lève une erreur qui dit pourquoi. */
function appliquer(src, plan, offerts) {
  const { ast, portees, abreges, cles } = analyser(src);
  const remplacements = []; // [début, fin, texte]
  let renommees = 0;
  const positionsVues = new Set();
  for (const v of variables(portees)) {
    const cle = v.identifiers.map(i => `${i.loc.start.line}:${i.loc.start.column}`).find(c => plan.parPosition.has(c));
    const nouveau = cle ? plan.parPosition.get(cle) : plan.parNom.get(v.name);
    if (cle) positionsVues.add(cle);
    if (!nouveau || nouveau === v.name) continue;
    const ou = `« ${v.name} » ligne ${v.identifiers[0].loc.start.line}`;
    if (!/^[A-Za-z_$][\w$]*$/.test(nouveau) || RESERVES.has(nouveau))
      throw new Error(`${ou} : « ${nouveau} » n'est pas un nom permis`);
    if (partagee(v, ast)) {
      if (cle) throw new Error(`${ou} : nom importé ou offert par export, il ne se renomme pas ici`);
      continue; // une consigne « =nom » ne touche pas aux noms partagés
    }
    if (offerts.has(nouveau)) throw new Error(`${ou} : « ${nouveau} » est déjà le nom d'un objet offert par un module`);
    const lieux = new Map();
    for (const i of v.identifiers) lieux.set(i.range[0], i);
    for (const r of v.references) lieux.set(r.identifier.range[0], r.identifier);
    for (const [debut, ident] of lieux) {
      // « { debut: a } » dont la variable devient « debut » s'écrit « { debut } » : c'est la même chose pour le langage
      if (cles.get(debut)?.nom === nouveau) remplacements.push([cles.get(debut).debut, ident.range[1], nouveau]);
      else remplacements.push([debut, ident.range[1], abreges.has(debut) ? `${v.name}: ${nouveau}` : nouveau]);
    }
    renommees++;
  }
  for (const cle of plan.parPosition.keys())
    if (!positionsVues.has(cle)) throw new Error(`aucune variable n'est déclarée en ${cle}`);
  const lignes = src.split("\n");
  const debutLigne = [0];
  for (const l of lignes) debutLigne.push(debutLigne[debutLigne.length - 1] + l.length + 1);
  for (const [ligne, texte] of plan.commentaires) {
    if (ligne < 1 || ligne > lignes.length) throw new Error(`commentaire : la ligne ${ligne} n'existe pas`);
    const retrait = lignes[ligne - 1].match(/^\s*/)[0];
    if (/^\s*(\*|\/\/|\/\*)/.test(lignes[ligne - 1]))
      throw new Error(`commentaire : la ligne ${ligne} est déjà un commentaire`);
    remplacements.push([debutLigne[ligne - 1], debutLigne[ligne - 1], ecrireCommentaire(texte, retrait)]);
  }
  remplacements.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  let texte = src;
  for (const [debut, fin, par] of remplacements) texte = texte.slice(0, debut) + par + texte.slice(fin);
  return { texte, renommees, commentees: plan.commentaires.size };
}

/** Les preuves : mêmes liaisons, même module minifié. Lève une erreur sinon. */
async function prouver(avant, apres) {
  const a = liaisons(analyser(avant).portees);
  const b = liaisons(analyser(apres).portees);
  if (a.length !== b.length) throw new Error(`liaisons : ${a.length} emplois de noms avant, ${b.length} après`);
  const i = a.findIndex((x, k) => x !== b[k]);
  if (i >= 0) {
    const emplois = [];
    for (const p of analyser(apres).portees.scopes) for (const r of p.references) emplois.push(r.identifier);
    emplois.sort((x, y) => x.range[0] - y.range[0]);
    const e = emplois[i];
    throw new Error(
      `liaisons : après le plan, « ${e.name} » ligne ${e.loc.start.line} ne désigne plus la même déclaration (un nouveau nom en masque un autre : en choisir un différent)`
    );
  }
  const ecart = ecartMinifie(await minifie(avant), await minifie(apres));
  if (ecart) throw new Error(`le module minifié n'est plus le même programme (${ecart}) : rien n'est écrit`);
}

/** Ce qu'il reste à faire dans un module : variables à nommer (ligne:colonne) et fonctions à commenter (ligne). */
function lister(module, tous) {
  const src = fs.readFileSync(path.join(SRC, module), "utf8");
  const lignes = src.split("\n");
  const { ast, portees } = analyser(src);
  const extrait = n => lignes[n - 1].trim().slice(0, 96);
  console.log(`# ${module} : variables d'une ou deux lettres`);
  for (const v of variables(portees)) {
    if (tous ? v.name.length > 3 : v.name.length > 2 || LIBRES.has(v.name)) continue;
    const i = v.identifiers[0];
    const marque = partagee(v, ast) ? "  (partagé : ne se renomme pas ici)" : "";
    console.log(`${i.loc.start.line}:${i.loc.start.column} ${v.name}${marque}   | ${extrait(i.loc.start.line)}`);
  }
  console.log(`# fonctions de 5 lignes ou plus sans commentaire`);
  for (const f of mesurer(module)["fonction-muette"]) console.log(`${f.ligne} # ${f.nom}   | ${extrait(f.ligne)}`);
}

/** Refait les deux preuves pour chaque module qui diffère d'une référence Git (par défaut origin/essai) : utile après
    une retouche à la main (un commentaire ajouté), et avant d'envoyer un lot. */
async function prouverTout(reference) {
  const { execFileSync } = await import("node:child_process");
  const git = (...a) => execFileSync("git", a, { cwd: RACINE, encoding: "utf8", maxBuffer: 1 << 28 });
  const changes = git("diff", "--name-only", reference, "--", "src")
    .split("\n")
    .filter(f => f.endsWith(".js") && !f.startsWith("src/applis/integrees"));
  let refus = 0;
  for (const f of changes) {
    try {
      await prouver(git("show", `${reference}:${f}`), fs.readFileSync(path.join(RACINE, f), "utf8"));
    } catch (e) {
      refus++;
      console.error(`✗ ${f} : ${e.message}`);
    }
  }
  console.log(
    `${changes.length} module(s) différent(s) de ${reference} : ${changes.length - refus} prouvé(s) équivalent(s), ${refus} refusé(s).`
  );
  if (refus) process.exit(1);
}

/** Lit tout ce qui arrive au clavier (ou d'un « <<EOF »). */
function lireEntree() {
  return fs.readFileSync(0, "utf8");
}

// « --racine DOSSIER » (lu par build/noms.mjs) : un autre dépôt, pour l'essai du contrôle par les tests rapides
const args = process.argv.slice(2).filter((a, i, l) => a !== "--racine" && l[i - 1] !== "--racine");
try {
  if (args[0] === "--lister") lister(args[1], args.includes("--tous"));
  else if (args[0] === "--prouver") await prouverTout(args[1] || "origin/essai");
  else {
    const voir = args[0] === "--voir";
    const [module, fichier] = voir ? args.slice(1) : args;
    if (!module || !fichier)
      throw new Error("usage : node build/renommer.mjs [--voir] MODULE PLAN   (ou --lister MODULE)");
    const chemin = path.join(SRC, module);
    const avant = fs.readFileSync(chemin, "utf8");
    const plan = lirePlan(fichier === "-" ? lireEntree() : fs.readFileSync(fichier, "utf8"));
    const { texte, renommees, commentees } = appliquer(avant, plan, nomsOfferts());
    // RENOMMER_BROUILLON=fichier : garde le texte d'un plan refusé, pour comprendre le refus
    if (process.env.RENOMMER_BROUILLON) fs.writeFileSync(process.env.RENOMMER_BROUILLON, texte);
    await prouver(avant, texte);
    const options = await prettier.resolveConfig(chemin);
    const forme = await prettier.format(texte, { ...options, filepath: chemin });
    await prouver(avant, forme);
    if (!voir) fs.writeFileSync(chemin, forme);
    const reste = voir ? null : mesurer(module);
    console.log(
      `${module} : ${renommees} variable(s) renommée(s), ${commentees} commentaire(s) ; liaisons identiques, même programme une fois minifié${
        voir
          ? " (rien n'est écrit)"
          : ` ; reste ${reste["nom-court"].length} nom(s) court(s), ${reste["fonction-muette"].length} fonction(s) sans commentaire`
      }.`
    );
  }
} catch (e) {
  console.error(`Refusé (${path.relative(RACINE, process.cwd()) || "."}) : ${e.message}`);
  process.exit(1);
}

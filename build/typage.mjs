/* Vérification des types du cœur par TypeScript (docs/REGLES_DU_CODE.md § 7, tableau des garde-fous).

       node build/typage.mjs --verifier   échoue (code 1) au moindre écart (npm run verifier:code, build/verifier.py)
       node build/typage.mjs --ecrire     ajoute à build/typage-strict.txt les modules devenus propres en mode strict, et
                                          les retire de build/typage-anciens.txt (la crée la première fois)
       node build/typage.mjs --mesurer    le nombre d'erreurs du mode strict, module par module
       node build/typage.mjs --vagues     les types vagues par dossier (« --vagues src/outils » : ligne par ligne)
       node build/typage.mjs --abaisser-vagues   abaisse leurs plafonds au niveau d'aujourd'hui ; avec « --semer » : donne
                                          aussi un premier plafond aux fichiers qui n'en ont pas (accord)

   Ce que TypeScript vérifie ici : il lit le JavaScript de src/coeur/ et ses commentaires JSDoc (@param, @returns,
   @typedef…) sans rien fabriquer (« noEmit » : la page ne change pas). Six contrôles :
   1. jsconfig.json (mode souple) : aucune erreur dans les modules qu'il déclare (tout coeur/, les dossiers déjà typés et
      deux modules des élèves ; un module seulement importé, pas encore déclaré, attend son tour). Un appel avec un argument de trop, une propriété qui
      n'existe pas, un @param qui ne nomme plus le bon paramètre arrêtent la vérification.
   2. jsconfig.strict.json (mode strict : « null » possible, type de chaque paramètre…) : les modules listés dans
      build/typage-strict.txt n'y ont aucune erreur. C'est un cliquet : un module de la liste ne peut plus en sortir ;
      « --ecrire » ajoute ceux qui deviennent propres, il n'en retire jamais. Les autres modules attendent leur tour.
   3. Typage d'office (garde-fou G2) : tout module de src/ est lu par TypeScript (un dossier ou un module absent de
      jsconfig.json est refusé) et un module NOUVEAU naît en mode strict : il est dans build/typage-strict.txt, ou dans
      build/typage-anciens.txt, la liste figée des modules d'avant le garde-fou, qui ne peut que se vider. Un module absent
      des deux listes est refusé avec ses erreurs du mode strict.
   4. Aucun @ts-ignore, @ts-expect-error ni @ts-nocheck dans src/ (plafond 0) : un défaut trouvé se corrige, ou se
      note dans la documentation, il ne se cache pas.
   5. HTML tamponné : ce qui est posé comme HTML (« zone.innerHTML = … », outerHTML, insertAdjacentHTML(position, …),
      el(balise, attributs, …)) doit être un MorceauHtml (coeur/morceau-html.d.ts : html`…` ou html.brut) ; tout texte,
      même écrit tel quel (« innerHTML = "" » : replaceChildren() vide sans HTML), et tout « any » comptent, comme les
      refuserait Trusted Types (le contrôle du navigateur sur le HTML posé). Aucun n'est permis.
   6. type-vague : un type qui veut dire « n'importe quoi » (*, any, Function, Object). Plafond par fichier
      (build/typage-vague.txt), qui ne fait que baisser ; la mesure est dans build/types-vagues.mjs.
   Pourquoi par l'outil de TypeScript plutôt que par la commande tsc : un seul passage pour les deux modes, et un bilan
   en français, module par module. « npm run types » lance tsc lui-même, pour lire ses messages complets. */
import fs from "node:fs";
import path from "node:path";
import typescript from "typescript";
import { cliquetDesTypesVagues } from "./types-vagues.mjs";
import { RACINE } from "./fichiers-du-depot.mjs";

const ARGUMENTS = process.argv.slice(2);
const LISTE_STRICTE = path.join(RACINE, "build", "typage-strict.txt");
const LISTE_DES_ANCIENS = path.join(RACINE, "build", "typage-anciens.txt");
const SILENCES = /@ts-(ignore|expect-error|nocheck)\b/;

/** Les erreurs de TypeScript pour un réglage (jsconfig…), rangées par fichier : « src/coeur/x.js » -> [messages]. */
function erreursPar(reglage) {
  const lecture = typescript.readConfigFile(path.join(RACINE, reglage), typescript.sys.readFile);
  const options = typescript.parseJsonConfigFileContent(lecture.config, typescript.sys, RACINE);
  const programme = typescript.createProgram(options.fileNames, options.options);
  const modules = options.fileNames.map(nom => path.relative(RACINE, nom).split(path.sep).join("/"));
  const dansLeReglage = new Set(modules);
  const parFichier = {};
  for (const diagnostic of typescript.getPreEmitDiagnostics(programme)) {
    const fichier = diagnostic.file
      ? path.relative(RACINE, diagnostic.file.fileName).split(path.sep).join("/")
      : reglage;
    // un module atteint par un import mais pas encore dans « include » attend son tour : ses écarts ne comptent pas
    if (diagnostic.file && !dansLeReglage.has(fichier)) continue;
    const position = diagnostic.file?.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    const texte = typescript.flattenDiagnosticMessageText(diagnostic.messageText, " ");
    (parFichier[fichier] ??= []).push(`${fichier}:${(position?.line ?? 0) + 1} ${texte}`);
  }
  return { parFichier, modules, programme };
}

/** Les modules d'une liste (lignes non vides, sans les commentaires « # »).
 *  @param {string} fichier le chemin de la liste
 *  @returns {string[]} vide si le fichier n'existe pas */
function lireUneListe(fichier) {
  if (!fs.existsSync(fichier)) return [];
  return fs
    .readFileSync(fichier, "utf8")
    .split("\n")
    .map(ligne => ligne.replace(/#.*/, "").trim())
    .filter(Boolean);
}

/** Les modules de la liste stricte. */
function lireListe() {
  return lireUneListe(LISTE_STRICTE);
}

/** Les modules .js de src/ que jsconfig.json ne déclare pas : TypeScript ne les lit pas (typage d'office, G2).
 *  @param {string[]} modulesSouples les fichiers que lit jsconfig.json
 *  @returns {string[]} */
function modulesNonLus(modulesSouples) {
  const lus = new Set(modulesSouples);
  return fs
    .readdirSync(path.join(RACINE, "src"), { recursive: true })
    .map(nom => "src/" + String(nom).split(path.sep).join("/"))
    .filter(nom => nom.endsWith(".js") && !lus.has(nom));
}

/** Les modules déclarés qui ne sont dans aucune des deux listes (stricte et des anciens) : des modules nouveaux.
 *  @param {string[]} modules les modules déclarés dans jsconfig.strict.json
 *  @param {string[]} liste la liste stricte
 *  @returns {string[]} */
function modulesSansListe(modules, liste) {
  if (!fs.existsSync(LISTE_DES_ANCIENS)) return []; // pas encore écrite : « --ecrire » la crée
  const anciens = lireUneListe(LISTE_DES_ANCIENS);
  return modules.filter(nom => nom.endsWith(".js") && !liste.includes(nom) && !anciens.includes(nom));
}

/** Les écarts du typage d'office (G2) qui ne se réparent pas seuls : un module de src/ que TypeScript ne lit pas, et un
 *  module nouveau qui a des erreurs du mode strict (un module nouveau déjà propre n'est pas ici : « --ecrire » l'ajoute).
 *  @param {string[]} modules les modules déclarés dans jsconfig.strict.json
 *  @param {Record<string, string[]>} strict leurs erreurs du mode strict
 *  @param {string[]} liste la liste stricte
 *  @returns {string[]} */
function ecartsDuTypageDOffice(modules, strict, liste) {
  const ecarts = modulesNonLus(modules).map(
    module =>
      `${module} : jsconfig.json ne le déclare pas, TypeScript ne le lit pas (ajouter son dossier à « include »)`
  );
  for (const module of modulesSansListe(modules, liste))
    if (strict[module]?.length)
      ecarts.push(...strict[module].map(message => `${message} (mode strict : un module nouveau naît strict)`));
  return ecarts;
}

/** Les fichiers de src/ (JavaScript et descriptions .d.ts) qui font taire TypeScript. */
function silences() {
  const trouves = [];
  for (const nom of fs.readdirSync(path.join(RACINE, "src"), { recursive: true })) {
    const chemin = path.join(RACINE, "src", nom);
    if (!/\.(js|mjs|ts)$/.test(nom) || !fs.statSync(chemin).isFile()) continue;
    fs.readFileSync(chemin, "utf8")
      .split("\n")
      .forEach((ligne, rang) => {
        if (SILENCES.test(ligne)) trouves.push(`src/${nom.split(path.sep).join("/")}:${rang + 1}`);
      });
  }
  return trouves;
}

/* ---- HTML tamponné (contrôle 5) : le HTML posé sans être un MorceauHtml ---- */
const TAMPON = "html tamponné par coeur/page.js"; // la propriété de TamponHtml (src/coeur/morceau-html.d.ts)
const { SyntaxKind: SORTE, SymbolFlags } = typescript,
  RIEN = typescript.TypeFlags.Undefined | typescript.TypeFlags.Null;

/** Vrai si chaque type possible d'une valeur est un MorceauHtml (undefined et null, qu'el ignore, sont admis) ; un
 *  texte, même écrit tel quel, et un « any » ne le sont pas. @param {typescript.TypeChecker} verificateur */
function estTamponne(verificateur, valeur) {
  const type = verificateur.getTypeAtLocation(valeur);
  return (type.isUnion() ? type.types : [type]).every(
    sorte => sorte.flags & RIEN || !!verificateur.getPropertyOfType(sorte, TAMPON)
  );
}

/** Le nom du membre lu par « zone.innerHTML » ou « zone["innerHTML"] », "" pour tout autre chose. */
function nomDuMembre(cible) {
  if (typescript.isPropertyAccessExpression(cible)) return cible.name.text;
  const cle = typescript.isElementAccessExpression(cible) && cible.argumentExpression;
  return cle && typescript.isStringLiteral(cle) ? cle.text : "";
}

/** La valeur qu'un nœud pose comme HTML, ou undefined : « x.innerHTML = v » (« += », outerHTML aussi),
 *  « x.insertAdjacentHTML(position, v) », « el(balise, attributs, v) » (l'el de coeur/page.js, même renommé). */
function htmlPose(verificateur, noeud) {
  const affectation = typescript.isBinaryExpression(noeud) && noeud.operatorToken.kind;
  if (affectation === SORTE.EqualsToken || affectation === SORTE.PlusEqualsToken)
    return ["innerHTML", "outerHTML"].includes(nomDuMembre(noeud.left)) ? noeud.right : undefined;
  if (!typescript.isCallExpression(noeud)) return undefined;
  if (nomDuMembre(noeud.expression) === "insertAdjacentHTML") return noeud.arguments[1];
  let symbole = verificateur.getSymbolAtLocation(noeud.expression);
  if (symbole && symbole.flags & SymbolFlags.Alias) symbole = verificateur.getAliasedSymbol(symbole);
  const declaration = symbole?.declarations?.[0]?.getSourceFile().fileName ?? "";
  return symbole?.name === "el" && declaration.endsWith("src/coeur/page.js") ? noeud.arguments[2] : undefined;
}

/** Les HTML posés sans tampon dans les modules de src/, en phrases.
 *  @param {typescript.Program} programme le programme du mode strict */
function htmlNonTamponnes(programme) {
  const verificateur = programme.getTypeChecker();
  const ecarts = [];
  for (const source of programme.getSourceFiles()) {
    const fichier = path.relative(RACINE, source.fileName).split(path.sep).join("/");
    if (!/^src\/.*\.js$/.test(fichier)) continue;
    // chaque nœud du module, et ceux qu'il contient
    const visiter = noeud => {
      const valeur = htmlPose(verificateur, noeud);
      if (valeur && !estTamponne(verificateur, valeur)) {
        const ligne = source.getLineAndCharacterOfPosition(noeud.getStart()).line + 1;
        ecarts.push(
          `${fichier}:${ligne} ${noeud.getText().split("\n")[0].slice(0, 90)} : HTML posé sans tampon : ` +
            "un gabarit html`…`, ou « @returns {MorceauHtml} » à la fonction qui le rend"
        );
      }
      typescript.forEachChild(noeud, visiter);
    };
    visiter(source);
  }
  return ecarts;
}

/** Les écarts des six contrôles (liste de phrases) et les modules propres en strict qui ne sont pas encore listés. */
function controler() {
  const ecarts = [];
  const { parFichier: souple, modules: modulesSouples } = erreursPar("jsconfig.json");
  // Seuls les modules déclarés dans jsconfig.json comptent : un module importé mais pas encore déclaré attend son tour.
  for (const module of modulesSouples) ecarts.push(...(souple[module] || []));
  ecarts.push(...(souple["jsconfig.json"] || []));
  const { parFichier: strict, modules, programme } = erreursPar("jsconfig.strict.json");
  ecarts.push(...htmlNonTamponnes(programme), ...cliquetDesTypesVagues().ecarts());
  const liste = lireListe();
  ecarts.push(...ecartsDuTypageDOffice(modules, strict, liste));
  for (const module of liste) {
    if (!modules.includes(module)) ecarts.push(`${module} : listé dans build/typage-strict.txt mais introuvable`);
    for (const message of strict[module] || []) ecarts.push(`${message} (mode strict, module listé)`);
  }
  for (const endroit of silences())
    ecarts.push(`${endroit} : @ts-ignore, @ts-expect-error et @ts-nocheck sont refusés`);
  const nouveaux = modules.filter(module => module.endsWith(".js") && !strict[module] && !liste.includes(module));
  const sansListe = modulesSansListe(modules, liste).filter(module => nouveaux.includes(module));
  return { ecarts, nouveaux, sansListe, strict, modules };
}

/** Ajoute les modules devenus propres à la liste stricte (jamais de retrait), en gardant l'en-tête du fichier. */
function ecrire(nouveaux) {
  if (!nouveaux.length) return console.log("build/typage-strict.txt : rien à ajouter.");
  const texte = fs.readFileSync(LISTE_STRICTE, "utf8").trimEnd() + "\n" + nouveaux.join("\n") + "\n";
  fs.writeFileSync(LISTE_STRICTE, texte);
  console.log(`build/typage-strict.txt : ${nouveaux.length} module(s) ajouté(s) : ${nouveaux.join(", ")}.`);
}

/** Écrit la liste des anciens : à la première fois, tous les modules déclarés qui ne sont pas listés en strict ; ensuite, la
 *  même liste moins ceux devenus stricts ou disparus (elle ne grandit jamais).
 *  @param {string[]} modules les modules déclarés dans jsconfig.strict.json */
function ecrireLesAnciens(modules) {
  const liste = lireListe();
  const existait = fs.existsSync(LISTE_DES_ANCIENS);
  const presents = existait ? lireUneListe(LISTE_DES_ANCIENS) : modules.filter(nom => nom.endsWith(".js"));
  const gardes = presents.filter(nom => modules.includes(nom) && !liste.includes(nom));
  if (existait && gardes.length === presents.length) return console.log("build/typage-anciens.txt : rien à retirer.");
  const entete =
    "# Modules de src/ d'avant le typage d'office (garde-fou G2) : ils ne sont pas encore en mode strict. Un module absent\n" +
    "# d'ici et de typage-strict.txt est refusé : tout module NOUVEAU naît en mode strict. Cette liste ne peut que se vider :\n" +
    "# « node build/typage.mjs --ecrire » en retire les modules devenus stricts ; y ajouter une ligne se\n" +
    "# décide avec le responsable du projet (docs/REGLES_DU_CODE.md § 7).\n";
  fs.writeFileSync(LISTE_DES_ANCIENS, entete + [...gardes].sort().join("\n") + "\n");
  console.log(
    `build/typage-anciens.txt : ${gardes.length} module(s) ancien(s)${existait ? ` (${presents.length - gardes.length} retiré(s))` : " (première écriture)"}.`
  );
}

/** « --vagues [dossier] » (les types vagues) ou « --abaisser-vagues » : vrai si l'une est demandée. */
function commandeDesTypesVagues() {
  const rang = ARGUMENTS.indexOf("--vagues");
  if (rang < 0 && !ARGUMENTS.includes("--abaisser-vagues")) return false;
  const cliquet = cliquetDesTypesVagues();
  if (rang < 0) cliquet.abaisser(ARGUMENTS.includes("--semer"));
  else cliquet.afficher(ARGUMENTS[rang + 1]?.startsWith("--") ? "" : ARGUMENTS[rang + 1]);
  return true;
}

/** Lance le contrôle demandé ; code de sortie 1 au moindre écart. */
function principal() {
  if (commandeDesTypesVagues()) return;
  const { ecarts, nouveaux, sansListe, strict, modules } = controler();
  if (ARGUMENTS.includes("--mesurer")) {
    for (const module of modules.filter(nom => nom.endsWith(".js")))
      console.log(`${String((strict[module] || []).length).padStart(4)}  ${module}`);
    return;
  }
  if (ARGUMENTS.includes("--ecrire") && !ecarts.length) {
    ecrire(nouveaux);
    ecrireLesAnciens(modules);
    nouveaux.length = 0;
    sansListe.length = 0;
  }
  if (!fs.existsSync(LISTE_DES_ANCIENS))
    ecarts.push("build/typage-anciens.txt est absent : « node build/typage.mjs --ecrire » le crée (typage d'office)");
  for (const module of sansListe)
    ecarts.push(
      `${module} : module nouveau et propre en mode strict, mais absent de build/typage-strict.txt : « node build/typage.mjs --ecrire » l'y ajoute`
    );
  if (ecarts.length) {
    console.error(ecarts.slice(0, 30).join("\n"));
    if (ecarts.length > 30) console.error(`… et ${ecarts.length - 30} autre(s).`);
    console.error(
      `types du cœur : ${ecarts.length} écart(s). Écrire le bon type en JSDoc ou corriger le code ` +
        "(docs/REGLES_DU_CODE.md § 7 ; npm run types pour le détail)."
    );
    process.exit(1);
  }
  const liste = lireListe().length;
  const conseil = nouveaux.length
    ? ` ; propre(s) à ajouter : ${nouveaux.join(", ")} (node build/typage.mjs --ecrire)`
    : "";
  console.log(`types du cœur : aucune erreur ; ${liste} module(s) vérifiés en mode strict${conseil}.`);
}

principal();

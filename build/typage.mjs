/* Vérification des types du cœur par TypeScript (docs/REGLES_DU_CODE.md § 7, tableau des garde-fous).

       node build/typage.mjs --verifier   échoue (code 1) au moindre écart (npm run verifier:code, build/verifier.py)
       node build/typage.mjs --ecrire     ajoute à build/typage-strict.txt les modules devenus propres en mode strict
       node build/typage.mjs --mesurer    le nombre d'erreurs du mode strict, module par module

   Ce que TypeScript vérifie ici : il lit le JavaScript de src/coeur/ et ses commentaires JSDoc (@param, @returns,
   @typedef…) sans rien fabriquer (« noEmit » : la page ne change pas). Trois contrôles :
   1. jsconfig.json (mode souple) : aucune erreur dans les modules qu'il déclare (tout coeur/, les dossiers déjà typés et
      deux modules des élèves ; un module seulement importé, pas encore déclaré, attend son tour). Un appel avec un argument de trop, une propriété qui
      n'existe pas, un @param qui ne nomme plus le bon paramètre arrêtent la vérification.
   2. jsconfig.strict.json (mode strict : « null » possible, type de chaque paramètre…) : les modules listés dans
      build/typage-strict.txt n'y ont aucune erreur. C'est un cliquet : un module de la liste ne peut plus en sortir ;
      « --ecrire » ajoute ceux qui deviennent propres, il n'en retire jamais. Les autres modules attendent leur tour.
   3. Aucun @ts-ignore, @ts-expect-error ni @ts-nocheck dans src/ (plafond 0) : un défaut trouvé se corrige, ou se
      note dans la documentation, il ne se cache pas.
   Pourquoi par l'outil de TypeScript plutôt que par la commande tsc : un seul passage pour les deux modes, et un bilan
   en français, module par module. « npm run types » lance tsc lui-même, pour lire ses messages complets. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import typescript from "typescript";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LISTE_STRICTE = path.join(RACINE, "build", "typage-strict.txt");
const SILENCES = /@ts-(ignore|expect-error|nocheck)\b/;

/** Les erreurs de TypeScript pour un réglage (jsconfig…), rangées par fichier : « src/coeur/x.js » -> [messages]. */
function erreursPar(reglage) {
  const lecture = typescript.readConfigFile(path.join(RACINE, reglage), typescript.sys.readFile);
  const options = typescript.parseJsonConfigFileContent(lecture.config, typescript.sys, RACINE);
  const programme = typescript.createProgram(options.fileNames, options.options);
  const dansLeReglage = new Set(options.fileNames.map(nom => path.relative(RACINE, nom).split(path.sep).join("/")));
  const parFichier = {};
  const surveilles = new Set(options.fileNames.map(nom => path.resolve(nom)));
  for (const diagnostic of typescript.getPreEmitDiagnostics(programme)) {
    // Un module hors de la liste « include » n'est lu que parce qu'un module surveillé l'importe : ses défauts
    // attendent le lot qui l'ajoute à jsconfig.json.
    if (diagnostic.file && !surveilles.has(path.resolve(diagnostic.file.fileName))) continue;
    const fichier = diagnostic.file
      ? path.relative(RACINE, diagnostic.file.fileName).split(path.sep).join("/")
      : reglage;
    // un module atteint par un import mais pas encore dans « include » attend son tour : ses écarts ne comptent pas
    if (diagnostic.file && !dansLeReglage.has(fichier)) continue;
    const position = diagnostic.file?.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    const texte = typescript.flattenDiagnosticMessageText(diagnostic.messageText, " ");
    (parFichier[fichier] ??= []).push(`${fichier}:${(position?.line ?? 0) + 1} ${texte}`);
  }
  return { parFichier, modules: options.fileNames.map(nom => path.relative(RACINE, nom).split(path.sep).join("/")) };
}

/** Les modules de la liste stricte (lignes non vides, sans les commentaires « # »). */
function lireListe() {
  return fs
    .readFileSync(LISTE_STRICTE, "utf8")
    .split("\n")
    .map(ligne => ligne.replace(/#.*/, "").trim())
    .filter(Boolean);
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

/** Les écarts des trois contrôles (liste de phrases) et les modules propres en strict qui ne sont pas encore listés. */
function controler() {
  const ecarts = [];
  const { parFichier: souple, modules: modulesSouples } = erreursPar("jsconfig.json");
  // Seuls les modules déclarés dans jsconfig.json comptent : un module importé mais pas encore déclaré attend son tour.
  for (const module of modulesSouples) ecarts.push(...(souple[module] || []));
  ecarts.push(...(souple["jsconfig.json"] || []));
  const { parFichier: strict, modules } = erreursPar("jsconfig.strict.json");
  const liste = lireListe();
  for (const module of liste) {
    if (!modules.includes(module)) ecarts.push(`${module} : listé dans build/typage-strict.txt mais introuvable`);
    for (const message of strict[module] || []) ecarts.push(`${message} (mode strict, module listé)`);
  }
  for (const endroit of silences())
    ecarts.push(`${endroit} : @ts-ignore, @ts-expect-error et @ts-nocheck sont refusés`);
  const nouveaux = modules.filter(module => module.endsWith(".js") && !strict[module] && !liste.includes(module));
  return { ecarts, nouveaux, strict, modules };
}

/** Ajoute les modules devenus propres à la liste stricte (jamais de retrait), en gardant l'en-tête du fichier. */
function ecrire(nouveaux) {
  if (!nouveaux.length) return console.log("build/typage-strict.txt : rien à ajouter.");
  const texte = fs.readFileSync(LISTE_STRICTE, "utf8").trimEnd() + "\n" + nouveaux.join("\n") + "\n";
  fs.writeFileSync(LISTE_STRICTE, texte);
  console.log(`build/typage-strict.txt : ${nouveaux.length} module(s) ajouté(s) : ${nouveaux.join(", ")}.`);
}

/** Lance le contrôle demandé ; code de sortie 1 au moindre écart. */
function principal() {
  const { ecarts, nouveaux, strict, modules } = controler();
  if (process.argv.includes("--mesurer")) {
    for (const module of modules.filter(nom => nom.endsWith(".js")))
      console.log(`${String((strict[module] || []).length).padStart(4)}  ${module}`);
    return;
  }
  if (process.argv.includes("--ecrire") && !ecarts.length) {
    ecrire(nouveaux);
    nouveaux.length = 0;
  }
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

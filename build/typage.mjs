/* Vérification des types par TypeScript (docs/REGLES_DU_CODE.md § 7, tableau des garde-fous).

       node build/typage.mjs --verifier   échoue (code 1) au moindre écart (npm run verifier:code, build/verifier.py)
       node build/typage.mjs --vagues     les types vagues par dossier (« --vagues src/outils » : ligne par ligne)
       node build/typage.mjs --abaisser-vagues   abaisse leurs plafonds au niveau d'aujourd'hui ; avec « --semer » : donne
                                          aussi un premier plafond aux fichiers qui n'en ont pas (accord)

   Ce que TypeScript vérifie ici : il lit le JavaScript de src/ et ses commentaires JSDoc (@param, @returns, @typedef…)
   sans rien fabriquer (« noEmit » : la page ne change pas). Cinq contrôles :
   1. Mode strict (jsconfig.json, le même réglage que « npm run types ») : aucune erreur dans aucun module. Un appel avec
      un argument de trop, une propriété qui n'existe pas, un paramètre sans type, un « null » oublié arrêtent la
      vérification.
   2. Typage d'office (garde-fou G2) : tout module de src/ est lu par TypeScript ; un module que jsconfig.json laisserait
      de côté est refusé.
   3. Aucun @ts-ignore, @ts-expect-error ni @ts-nocheck dans src/ (plafond 0) : un défaut trouvé se corrige, ou se
      note dans la documentation, il ne se cache pas.
   4. HTML tamponné : ce qui est posé comme HTML (« zone.innerHTML = … », outerHTML, insertAdjacentHTML(position, …),
      el(balise, attributs, …)) doit être un MorceauHtml (coeur/morceau-html.d.ts : html`…` ou html.brut) ; tout texte,
      même écrit tel quel (« innerHTML = "" » : replaceChildren() vide sans HTML), et tout « any » comptent, comme les
      refuserait Trusted Types (le contrôle du navigateur sur le HTML posé). Aucun n'est permis.
   5. type-vague : un type qui veut dire « n'importe quoi » (*, any, Function, Object). Plafond par fichier
      (build/typage-vague.txt), qui ne fait que baisser ; la mesure est dans build/types-vagues.mjs.
   Pourquoi par l'outil de TypeScript plutôt que par la commande tsc : les contrôles 4 et 5 ont besoin de l'arbre du code,
   et le bilan est en français. « npm run types » lance tsc lui-même, pour lire ses messages complets. */
import fs from "node:fs";
import path from "node:path";
import typescript from "typescript";
import { cliquetDesTypesVagues } from "./types-vagues.mjs";
import { RACINE } from "./fichiers-du-depot.mjs";

const ARGUMENTS = process.argv.slice(2);
const REGLAGE = "jsconfig.json";
const SILENCES = /@ts-(ignore|expect-error|nocheck)\b/;

/** Ce que TypeScript trouve avec jsconfig.json : ses erreurs en phrases, les fichiers qu'il lit et son programme.
 *  @returns {{erreurs: string[], fichiers: string[], programme: typescript.Program}} */
function lireLesTypes() {
  const lecture = typescript.readConfigFile(path.join(RACINE, REGLAGE), typescript.sys.readFile);
  const options = typescript.parseJsonConfigFileContent(lecture.config, typescript.sys, RACINE);
  const programme = typescript.createProgram(options.fileNames, options.options);
  const relatif = nom => path.relative(RACINE, nom).split(path.sep).join("/");
  const erreurs = typescript.getPreEmitDiagnostics(programme).map(diagnostic => {
    const texte = typescript.flattenDiagnosticMessageText(diagnostic.messageText, " ");
    if (!diagnostic.file) return `${REGLAGE} ${texte}`;
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    return `${relatif(diagnostic.file.fileName)}:${line + 1} ${texte}`;
  });
  return { erreurs, fichiers: options.fileNames.map(relatif), programme };
}

/** Les modules .js de src/ que jsconfig.json laisse de côté : TypeScript ne les lit pas (typage d'office, G2).
 *  @param {string[]} fichiers les fichiers que lit jsconfig.json
 *  @returns {string[]} en phrases */
function modulesNonLus(fichiers) {
  const lus = new Set(fichiers);
  return fs
    .readdirSync(path.join(RACINE, "src"), { recursive: true })
    .map(nom => "src/" + String(nom).split(path.sep).join("/"))
    .filter(nom => nom.endsWith(".js") && !lus.has(nom))
    .map(nom => `${nom} : ${REGLAGE} ne le déclare pas, TypeScript ne le lit pas (voir « include »)`);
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

/* ---- HTML tamponné (contrôle 4) : le HTML posé sans être un MorceauHtml ---- */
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
 *  @param {typescript.Program} programme */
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

/** Les écarts des cinq contrôles, en phrases, et le nombre de modules lus. */
function controler() {
  const { erreurs, fichiers, programme } = lireLesTypes();
  const muets = silences().map(endroit => `${endroit} : @ts-ignore, @ts-expect-error et @ts-nocheck sont refusés`);
  return {
    ecarts: [
      ...erreurs,
      ...modulesNonLus(fichiers),
      ...muets,
      ...htmlNonTamponnes(programme),
      ...cliquetDesTypesVagues().ecarts(),
    ],
    nombre: fichiers.filter(nom => nom.endsWith(".js")).length,
  };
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
  const { ecarts, nombre } = controler();
  if (ecarts.length) {
    console.error(ecarts.slice(0, 30).join("\n"));
    if (ecarts.length > 30) console.error(`… et ${ecarts.length - 30} autre(s).`);
    console.error(
      `types : ${ecarts.length} écart(s). Écrire le bon type en JSDoc ou corriger le code ` +
        "(docs/REGLES_DU_CODE.md § 7 ; npm run types pour le détail)."
    );
    process.exit(1);
  }
  console.log(`types : aucune erreur ; ${nombre} modules vérifiés en mode strict.`);
}

principal();

/* Contrôle du code de l'atelier des applis (atelier-applis/_sources/ et _canevas/) : les règles de Glacis (src/), avec
   les noms du navigateur, mais sans module : chaque script est posé tel quel dans une page.
   Lancement, depuis la racine du dépôt :
       npx eslint -c atelier-applis/eslint.config.js --max-warnings 0 atelier-applis
   Les fichiers d'une même appli forment UN seul script dans la page (construire.py les pose bout à bout) : un nom défini
   au premier niveau de l'un est donc connu des autres. Cette liste de noms se lit dans les fichiers eux-mêmes
   (nomsDeLAppli plus bas) : rien à tenir à la main.
   Taille et ramification : dès que build/plafonds.json dit « "atelier": true » (garde-fou G6, build/plafonds.mjs
   --ecrire --atelier), les règles de src/ valent aussi ici : max-lines 400, complexité 15, profondeur 4, sans « ? : »
   emboîté ni bloc vide ; un fichier ancien au-dessus d'un seuil est gelé à son nombre du jour dans build/plafonds.json
   (il ne peut que baisser, comme ceux de src/). */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import globals from "globals";
import * as acorn from "acorn";
import { reglesSansVoix } from "../build/eslint-commun.mjs";
import { reglesStrictes, blocsDesFichiersAnciens, PREFIXE_ATELIER } from "../build/plafonds-regles.mjs";

/** Les noms que déclare un motif de déclaration (« a », « { a, b: c } », « [a, , b] », « a = 1 »). */
function nomsDuMotif(motif, noms) {
  if (!motif) return;
  if (motif.type === "Identifier") noms.push(motif.name);
  else if (motif.type === "ObjectPattern")
    motif.properties.forEach(propriete => nomsDuMotif(propriete.value ?? propriete.argument, noms));
  else if (motif.type === "ArrayPattern") motif.elements.forEach(element => nomsDuMotif(element, noms));
  else if (motif.type === "AssignmentPattern") nomsDuMotif(motif.left, noms);
  else if (motif.type === "RestElement") nomsDuMotif(motif.argument, noms);
}

/** Les noms déclarés au premier niveau d'un script : fonctions, classes, const, let, var. */
function nomsDuPremierNiveau(fichier) {
  const noms = [];
  const arbre = acorn.parse(fs.readFileSync(fichier, "utf8"), { ecmaVersion: "latest", sourceType: "script" });
  for (const instruction of arbre.body) {
    if (instruction.type === "FunctionDeclaration" || instruction.type === "ClassDeclaration")
      noms.push(instruction.id.name);
    else if (instruction.type === "VariableDeclaration")
      instruction.declarations.forEach(declaration => nomsDuMotif(declaration.id, noms));
  }
  return noms;
}

/** Pour chaque fichier .js de chaque appli (_sources/<appli>/), les noms déclarés dans les AUTRES fichiers de la même appli :
 *  ce sont les « globales » de ce fichier. */
function reglesDesFichiersDeLAppli() {
  const dossierDesApplis = fileURLToPath(new URL("./_sources/", import.meta.url));
  const regles = [];
  for (const appli of fs.readdirSync(dossierDesApplis, { withFileTypes: true })) {
    if (!appli.isDirectory()) continue;
    const dossier = `${dossierDesApplis}${appli.name}/`;
    const fichiers = fs.readdirSync(dossier).filter(nom => nom.endsWith(".js"));
    const noms = Object.fromEntries(fichiers.map(nom => [nom, nomsDuPremierNiveau(dossier + nom)]));
    for (const nom of fichiers) {
      const autres = fichiers.filter(autre => autre !== nom).flatMap(autre => noms[autre]);
      if (!autres.length) continue;
      regles.push({
        files: [`atelier-applis/_sources/${appli.name}/${nom}`],
        languageOptions: { globals: Object.fromEntries(autres.map(nomAutre => [nomAutre, "readonly"])) },
      });
    }
  }
  return regles;
}

// plafonds de l'atelier : lus seulement quand l'atelier est mesuré (sinon aucune règle de taille ici)
const fichierPlafonds = fileURLToPath(new URL("../build/plafonds.json", import.meta.url));
const enregistres = fs.existsSync(fichierPlafonds) ? JSON.parse(fs.readFileSync(fichierPlafonds, "utf8")) : {};
const reglesDeTaille = enregistres.atelier
  ? [
      { files: [`${PREFIXE_ATELIER}**/*.js`], rules: reglesStrictes },
      ...blocsDesFichiersAnciens(enregistres.plafonds).filter(bloc => bloc.files[0].startsWith(PREFIXE_ATELIER)),
    ]
  : [];

const reglesDeFond = {
  ...reglesSansVoix,
  "no-undef": "error",
  "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none", varsIgnorePattern: "^_" }],
  "no-redeclare": "error",
  "no-dupe-keys": "error",
  "no-empty": ["error", { allowEmptyCatch: false }],
  "no-nested-ternary": "error",
  complexity: ["error", 15],
  "max-depth": ["error", 4],
};

export default [
  { ignores: ["**/node_modules/**", "**/polices/**", "**/images/**", "atelier-applis/eslint.config.js"] },
  {
    files: ["atelier-applis/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: { ...globals.browser, MaClasse: "readonly" },
    },
    rules: reglesDeFond,
  },
  // noms que la page de chaque appli reçoit d'un autre fichier posé avant le sien
  { files: ["atelier-applis/_sources/**/*.js"], languageOptions: { globals: { Canevas: "readonly" } } },
  // les noms des autres fichiers d'une même appli
  ...reglesDesFichiersDeLAppli(),
  {
    files: ["atelier-applis/_sources/les-sons/sons.js"],
    languageOptions: { globals: { DONNEES_SONS: "readonly", IMAGES_SONS: "readonly" } },
  },
  ...reglesDeTaille,
];

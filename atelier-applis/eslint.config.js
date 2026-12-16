/* Contrôle du code de l'atelier des applis (atelier-applis/_sources/ et _canevas/) : les règles de Glacis (src/), avec
   les noms du navigateur, mais sans module : chaque script est posé tel quel dans une page.
   Lancement, depuis la racine du dépôt :
       npx eslint -c atelier-applis/eslint.config.js --max-warnings 0 atelier-applis
   Les fichiers d'une même appli forment UN seul script dans la page (regles.js, robot.js puis echecs.js) : un nom défini
   dans l'un est donc connu des autres (« global » plus bas). */
import globals from "globals";

const reglesDeFond = {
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
  {
    files: ["atelier-applis/_sources/echecs/echecs.js"],
    languageOptions: { globals: { Moteur: "readonly", fabriqueMoteur: "readonly", chercherCoup: "readonly", NIVEAUX_BOT: "readonly" } },
  },
  { files: ["atelier-applis/_sources/les-sons/sons.js"], languageOptions: { globals: { DONNEES_SONS: "readonly", IMAGES_SONS: "readonly" } } },
];

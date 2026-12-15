/* Réglages d'ESLint partagés par eslint.config.js et build/plafonds.mjs : les fichiers laissés de côté et les noms que
   le navigateur ou les bibliothèques fournissent à la page. */
import globals from "globals";

/** Fichiers qu'ESLint ne lit pas. */
const fichiersIgnores = [
  "dist/**",
  "vendor/**",
  "node_modules/**",
  "tauri/**",
  "src/applis/integrees/**",
  "src/applis/pont-applis.js",
];

/** Langage des modules de src/ : JavaScript récent, modules, noms du navigateur et deux bibliothèques chargées à part. */
const optionsDeLangage = {
  ecmaVersion: "latest",
  sourceType: "module",
  globals: {
    ...globals.browser,
    Geo: "readonly", // cartes du monde (vendor/geo/geo.min.js), chargé par un <script> à part de src/index.html
    pdfjsLib: "readonly", // pdf.js (vendor/pdfjs), exécuté à la première ouverture d'un PDF (documents/documents.js)
  },
};

export { fichiersIgnores, optionsDeLangage };

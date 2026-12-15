/* Contrôle du code (docs/REGLES_DU_CODE.md § 2), actif depuis le lot 2 de la restructuration (25 novembre 2026), quand
   chaque module a déclaré ses import / export. Lancement : npm run verifier:code (aussi lancé par tests/logique.py).

   - no-undef : un nom employé sans être déclaré ni importé, et qui n'est pas un nom du navigateur, est refusé
     (faute de frappe, import oublié) ;
   - no-import-assign : un module ne modifie jamais une variable qu'il importe ; il appelle une fonction du module
     propriétaire (exemple : oublierDessinJournee() dans journee/rendu.js) ;
   - no-unused-vars : une variable déclarée mais jamais lue. En AVERTISSEMENT, avec un plafond : les 24 d'aujourd'hui
     (du code mort ancien) seront retirées dossier par dossier aux lots 5 à 12 ; « --max-warnings » dans package.json
     refuse qu'il y en ait une de plus. Ce plafond ne fait que DESCENDRE.
   Taille et ramification (max-lines, complexity, max-depth, no-nested-ternary, no-empty) : règles standard en erreur,
     fichiers anciens gelés à leur valeur dans build/plafonds.json (build/plafonds-regles.mjs, npm run plafonds).
   Que chaque import soit exact (ni oublié, ni en trop, ni pris au mauvais module) est vérifié par build/imports.mjs. */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { fichiersIgnores, optionsDeLangage } from "./build/eslint-commun.mjs";
import { reglesStrictes, blocsDesFichiersAnciens } from "./build/plafonds-regles.mjs";

// plafonds des fichiers anciens (absent à la toute première mesure : seuils standard pour tous)
const fichierPlafonds = fileURLToPath(new URL("./build/plafonds.json", import.meta.url));
const plafonds = fs.existsSync(fichierPlafonds) ? JSON.parse(fs.readFileSync(fichierPlafonds, "utf8")).plafonds : {};

export default [
  { ignores: fichiersIgnores },
  {
    files: ["src/**/*.js"],
    languageOptions: optionsDeLangage,
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", varsIgnorePattern: "^_" }],
      "no-redeclare": "error",
      "no-dupe-keys": "error",
      "no-import-assign": "error",
      ...reglesStrictes,
    },
  },
  ...blocsDesFichiersAnciens(plafonds),
];

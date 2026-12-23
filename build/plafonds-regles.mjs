/* Règles de taille et de ramification du code de src/ : la définition unique, lue par eslint.config.js (contrôle au fil
   de l'eau) et par build/plafonds.mjs (mesure et plafonds par fichier). Voir docs/REGLES_DU_CODE.md § 2.

   Règles standard d'ESLint, en erreur pour tout fichier de src/ :
   - max-lines : 400 lignes de code par fichier (sans les lignes vides ni les commentaires) ;
   - complexity : 15 embranchements au plus par fonction ;
   - max-depth : 4 blocs imbriqués au plus ;
   - no-nested-ternary : pas de « ? : » dans un « ? : » ;
   - no-empty : pas de bloc vide, « catch » compris (un commentaire qui explique pourquoi suffit à le rendre permis).

   Les fichiers anciens au-dessus d'un seuil sont gelés à leur valeur mesurée (build/plafonds.json) : elle ne peut que
   baisser. Les règles « comptées » (no-nested-ternary, no-empty) n'ont pas de valeur à régler dans ESLint : pour un
   fichier ancien elles sont coupées dans eslint.config.js et c'est build/plafonds.mjs qui refuse un cas de plus. */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import globals from "globals";
import { fichiersDe } from "./fichiers-du-depot.mjs";

/** Les seuils standard. */
const SEUILS = { "max-lines": 400, complexity: 15, "max-depth": 4 };

/** Les règles comptées : un nombre de cas, plafonné par fichier ancien. */
const REGLES_COMPTEES = ["no-nested-ternary", "no-empty"];

/** Un fichier de données se reconnaît à son en-tête : « Couche : socle (coeur/), données » (la virgule avant « données »
 *  évite les fichiers de logique qui parlent de données, comme « employé par … les données par défaut »). */
const ENTETE_DONNEES = /^\s*Couche : [^\n]*, données\b/m;

/** Les fichiers de src/ dont l'en-tête (le premier commentaire) dit « …, données » : exemptés de « max-lines » sans liste à tenir. */
function fichiersDeDonnees() {
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  // garde chaque fichier .js dont l'en-tête dit « …, données »
  const deDonnees = chemin => {
    const entete = /^\s*\/\*[\s\S]*?\*\//.exec(fs.readFileSync(path.join(racine, chemin), "utf8").slice(0, 3000));
    return entete && ENTETE_DONNEES.test(entete[0]);
  };
  const fichiers = fichiersDe(racine, "src", nom => nom.endsWith(".js")).filter(deDonnees);
  return Object.fromEntries(fichiers.map(chemin => [chemin, "fichier de données (en-tête « Couche : …, données »)"]));
}

/** Fichiers de données : exemptés de « max-lines » pour de bon (des données, pas de la logique). Les trois banques
 *  nommées ici le sont quoi que dise leur en-tête ; les autres sont trouvés par leur en-tête (fichiersDeDonnees). */
const EXEMPTES_MAX_LINES = {
  ...fichiersDeDonnees(),
  "src/atelier/banque-maths.js": "banque de données : exercices de mathématiques",
  "src/resultats/programmes-niveaux.js": "banque de données : programmes officiels par niveau",
  "src/atelier/banque-francais.js": "banque de données : exercices de français",
};

/** Le dossier de l'atelier des applis intégrées : il suit les mêmes règles de taille que src/ (garde-fou G6). */
const PREFIXE_ATELIER = "atelier-applis/";

/** Langage des fichiers de l'atelier : des scripts (pas des modules), posés tels quels dans la page d'une appli, avec les
 *  noms du navigateur. Les autres noms qu'ils reçoivent (Canevas, MaClasse…) ne comptent pas ici : seules les règles de
 *  taille sont lues, pas « no-undef » (atelier-applis/eslint.config.js les connaît pour son propre contrôle). */
const optionsDeLangageAtelier = { ecmaVersion: "latest", sourceType: "script", globals: { ...globals.browser } };

/** Fichiers de l'atelier qu'ESLint ne lit pas : bibliothèques, polices, images, et sa propre configuration (un module). */
const fichiersIgnoresAtelier = [
  "**/node_modules/**",
  "**/polices/**",
  "**/images/**",
  "atelier-applis/eslint.config.js",
];

/** Les règles strictes, communes à tous les fichiers de src/ (seuils standard, en erreur). */
const reglesStrictes = {
  "max-lines": ["error", { max: SEUILS["max-lines"], skipBlankLines: true, skipComments: true }],
  complexity: ["error", SEUILS.complexity],
  "max-depth": ["error", SEUILS["max-depth"]],
  "no-nested-ternary": "error",
  "no-empty": ["error", { allowEmptyCatch: false }],
};

/** Les blocs de configuration des fichiers anciens et des banques de données, d'après build/plafonds.json.
 *  @param {Record<string, Record<string, number>>} plafonds « fichier » -> « règle » -> valeur gelée
 *  @returns {object[]} blocs à ajouter après le bloc des règles strictes */
function blocsDesFichiersAnciens(plafonds) {
  const blocs = [];
  for (const fichier of Object.keys(EXEMPTES_MAX_LINES))
    blocs.push({ files: [fichier], rules: { "max-lines": "off" } });
  for (const [fichier, valeurs] of Object.entries(plafonds)) {
    const regles = {};
    if (valeurs["max-lines"])
      regles["max-lines"] = ["error", { max: valeurs["max-lines"], skipBlankLines: true, skipComments: true }];
    if (valeurs.complexity) regles.complexity = ["error", valeurs.complexity];
    if (valeurs["max-depth"]) regles["max-depth"] = ["error", valeurs["max-depth"]];
    for (const regle of REGLES_COMPTEES) if (valeurs[regle]) regles[regle] = "off";
    if (Object.keys(regles).length) blocs.push({ files: [fichier], rules: regles });
  }
  return blocs;
}

export {
  SEUILS,
  REGLES_COMPTEES,
  EXEMPTES_MAX_LINES,
  PREFIXE_ATELIER,
  optionsDeLangageAtelier,
  fichiersIgnoresAtelier,
  reglesStrictes,
  blocsDesFichiersAnciens,
};

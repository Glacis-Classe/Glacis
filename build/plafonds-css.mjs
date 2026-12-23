/* Propreté des feuilles de style : les règles de Stylelint et leur mesure feuille par feuille
   (docs/REGLES_DU_CODE.md § 2 et docs/CHARTE_GRAPHIQUE.md « Garde de construction »).

   Quatre mesures, comptées par déclaration dans chaque feuille de src/ :
   - couleur-en-dur : une couleur écrite en dur (#rgb, rgb(), rgba(), hsl(), hsla()) au lieu d'une variable de charte
     (--rf-* de src/styles/charte.css, --vr-* de src/styles/verre.css) ;
   - rayon-en-dur : un border-radius (ou border-top-left-radius…) sans variable ; restent libres 0, 50 %, inherit,
     initial, unset ;
   - important : une déclaration « !important » ;
   - plan-en-nombre : un z-index écrit en nombre à partir de 10 (les six plans communs sont les --rf-z-* de charte.css ;
     un petit z-index local, de 0 à 9, reste libre).

   Ces règles sont celles de Stylelint : stylelint.config.mjs les montre aux éditeurs, build/plafonds.mjs compte les
   écarts de chaque feuille et les compare à build/plafonds.json (un nombre ne peut que baisser ; une feuille absente
   de la liste n'a droit à aucun écart). */
import path from "node:path";
import stylelint from "stylelint";

// un rayon est permis sans variable s'il vaut 0, 50 % ou un mot-clé qui n'invente rien
const RAYON_EN_DUR = "/^(?!.*var\\()(?!(0|50%|inherit|initial|unset)(\\s*!important)?$).+$/";
// un z-index en nombre à partir de 10 : un plan commun s'écrit avec une variable
const PLAN_EN_NOMBRE = "/^[1-9][0-9]+$/";

/** Les règles de Stylelint. Chaque message commence par le nom de la mesure entre crochets : c'est ce que lit
 *  mesurerFeuilles pour ranger les écarts. */
const reglesDesFeuilles = {
  "color-no-hex": [true, { message: couleur => `[couleur-en-dur] ${couleur}` }],
  "function-disallowed-list": [
    ["rgb", "rgba", "hsl", "hsla"],
    { message: fonction => `[couleur-en-dur] ${fonction}()` },
  ],
  "declaration-no-important": [true, { message: "[important] !important" }],
  "declaration-property-value-disallowed-list": [
    { "/^z-index$/": [PLAN_EN_NOMBRE], "/^border(-[a-z]+){0,2}-radius$/": [RAYON_EN_DUR] },
    {
      message: (propriete, valeur) =>
        propriete === "z-index" ? `[plan-en-nombre] z-index: ${valeur}` : `[rayon-en-dur] ${propriete}: ${valeur}`,
    },
  ],
};

/** Ce qu'il faut écrire à la place, pour chaque mesure (message d'un plafond dépassé). */
const conseilsDesFeuilles = {
  "couleur-en-dur": "une variable de src/styles/charte.css (--rf-*) ou de src/styles/verre.css (--vr-*)",
  "rayon-en-dur": "une variable --rf-r-* de src/styles/charte.css",
  important: "une règle plus précise ou placée plus loin, sans !important (docs/RETIRER_UN_IMPORTANT.md)",
  "plan-en-nombre": "un des plans communs --rf-z-* de src/styles/charte.css",
};

/** Les écarts de chaque feuille de src/ (et de l'atelier des applis, s'il est mesuré) : { « src/dossier/feuille.css »:
 *  { mesure: nombre } }, sans les feuilles à zéro.
 *  @param {string} racine le dossier du dépôt
 *  @param {boolean} avecAtelier vrai quand atelier-applis/ est au même régime que src/ */
async function mesurerFeuilles(racine, avecAtelier) {
  const rapport = await stylelint.lint({
    cwd: racine,
    files: avecAtelier ? ["src/**/*.css", "atelier-applis/**/*.css"] : "src/**/*.css",
    ignorePattern: ["**/node_modules/**", "**/polices/**", "**/images/**"],
    allowEmptyInput: true,
    config: { rules: reglesDesFeuilles },
    ignoreDisables: true,
  });
  const mesures = {};
  for (const resultat of rapport.results) {
    const feuille = path.relative(racine, resultat.source).split(path.sep).join("/");
    for (const alerte of resultat.warnings) {
      const mesure = /^\[([a-z-]+)\]/.exec(alerte.text)?.[1];
      if (!mesure) throw new Error(`${feuille}:${alerte.line} alerte de Stylelint sans mesure : ${alerte.text}`);
      const valeurs = (mesures[feuille] ??= {});
      valeurs[mesure] = (valeurs[mesure] || 0) + 1;
    }
  }
  return mesures;
}

export { reglesDesFeuilles, conseilsDesFeuilles, mesurerFeuilles };

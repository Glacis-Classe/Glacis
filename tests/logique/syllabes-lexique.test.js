// couvre: lecture/syllabes.js lecture/syllabes-unites.js lecture/syllabes-lexique.js lecture/syllabes-donnees.js
/* Le découpage en syllabes, sur tout le lexique livré avec Glacis (vendor/lexique/mots.txt) : retirer les coupures redonne le mot
   tapé, lettre pour lettre, seul ou après « qu' », « l' », « d' », « jusqu' », « lorsqu' ». Les écritures (apostrophe courbe,
   majuscules, syllabes orales, corrections de l'enseignant) sont tirées au hasard. */
import "./page-vide.mjs";
import fs from "node:fs";
import { auHasard } from "./au-hasard.mjs";
import { bloc, egal } from "./verifications.mjs";
import "../../src/lecture/syllabes-unites.js"; // une partie de Syllabes : elle se déclare en se chargeant
import { SYL_LEXIQUE } from "../../src/lecture/syllabes-lexique.js";
import { Syllabes } from "../../src/lecture/syllabes.js";

const LISTE = new URL("../../vendor/lexique/mots.txt", import.meta.url),
  MOTS = [
    ...new Set([
      ...Object.keys(Syllabes.DICO),
      ...SYL_LEXIQUE.keys(),
      ...fs.readFileSync(LISTE, "utf8").split("\n").filter(Boolean),
    ]),
  ],
  A_ELIDER = MOTS.filter(mot => /^[aeiouyhàâéèêëîïôœæ]/.test(mot)),
  ELISIONS = ["qu'", "l'", "d'", "jusqu'", "lorsqu'"];
/** Les lettres des syllabes, à la suite. */
const relu = (mot, ...options) =>
  Syllabes.mot(mot, ...options)
    .flat()
    .map(({ texte }) => texte)
    .join("");

bloc("tout le lexique, seul ou après une élision : aucune lettre perdue, ajoutée ou déplacée", () => {
  const abimes = [...MOTS, ...ELISIONS.flatMap(elision => A_ELIDER.map(mot => elision + mot))].filter(
    mot => relu(mot) !== mot
  );
  egal(abimes.slice(0, 20), [], `${abimes.length} mots abîmés`);
});
bloc("au hasard : majuscules, apostrophe courbe, syllabes orales ou mot corrigé, les lettres tapées restent", () => {
  auHasard(20000, ({ hasard, entier, choisir }) => {
    const mot = choisir(A_ELIDER),
      coupure = entier(0, mot.length),
      corrections = hasard() < 0.3 ? { [mot]: `${mot.slice(0, coupure)}-${mot.slice(coupure)}` } : {},
      elision = choisir(["", ...ELISIONS]).replace("'", choisir(["'", "’"]));
    let tape = elision + mot;
    if (hasard() < 0.3) tape = tape[0].toUpperCase() + tape.slice(1);
    if (hasard() < 0.1) tape = tape.toUpperCase();
    egal(relu(tape, [], hasard() < 0.5, corrections), tape);
  });
});
bloc("un mot qui porte le nom d'une propriété de JavaScript se découpe comme un autre", () => {
  egal(
    ["constructor", "valueOf", "toString"].map(mot => relu(mot)),
    ["constructor", "valueOf", "toString"]
  );
});
bloc("après « qu' » : le mot se découpe comme s'il était seul", () => {
  egal(
    [
      "qu'août",
      "qu'automne",
      "jusqu'août",
      "qu'œuf",
      "Qu’ennemi",
      "qu'elle",
      "d'aujourd'hui",
      "Puisqu'aujourd'hui",
    ].map(mot => Syllabes.versNotation(Syllabes.mot(mot))),
    [
      "qu'(a)oû(t)",
      "qu'au-to(m)-ne",
      "jus-qu'(a)oû(t)",
      "qu'œuf",
      "Qu’en-ne-mi",
      "qu'el-le",
      "d'au-jour-d'(h)ui",
      "Puis-qu'au-jour-d'(h)ui",
    ]
  );
});

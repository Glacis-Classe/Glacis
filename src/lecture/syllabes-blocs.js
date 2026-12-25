/* Syllabes, les « blocs Lecture Piano » : une fin de mot gardée d'un seul tenant (feuille, lu-nette, po-li-tesse).
   Couche : fonctions (lecture/). Emploie syllabes.js.
   Données : aucune.
   Accroches : aucune ; employé par couleurs-du-texte.js, le tableau Lecture (tableaux/lecture.js) et la liste des mots à
     relire (tableaux/lecture-document-mots.js).
   Pourquoi ainsi : la coupe scolaire passe entre deux consonnes doubles (feuil-le, lu-net-te) ; la méthode Lecture Piano
     lit « ille », « elle », « ette », « enne », « erre » et « esse » comme des blocs. Rien d'autre ne change : « pom-me »
     garde sa coupe. */
import { Syllabes } from "./syllabes.js";

/** @typedef {import("./syllabes.js").Syllabe} Syllabe */

/** La fin de l'avant-dernière syllabe, puis la consonne double et le « e » de la dernière. */
const BLOC_FINAL = /(?:il-l|el-l|et-t|en-n|er-r|es-s)e$/;

/** Les lettres d'une syllabe que l'on entend. @param {Syllabe} syllabe */
const lettresSonores = syllabe =>
  syllabe
    .filter(unite => unite.k !== "M")
    .map(({ texte }) => texte.toLowerCase())
    .join("");

/** Réunit les deux dernières syllabes d'un mot quand elles forment un bloc. @param {Syllabe[]} syllabes
 *  @returns {Syllabe[]} */
function enBlocs(syllabes) {
  const [avantDerniere, derniere] = syllabes.slice(-2);
  if (!derniere || !BLOC_FINAL.test(`${lettresSonores(avantDerniere)}-${lettresSonores(derniere)}`)) return syllabes;
  return [...syllabes.slice(0, -2), [...avantDerniere, ...derniere]];
}

/** Découpe un texte (Syllabes.texte), avec les blocs si on les demande ; un mot corrigé par l'enseignant garde sa correction.
 *  @param {string} texte @param {{oral?: boolean, blocs?: boolean, corrections?: import("./syllabes.js").Corrections}} reglages */
function syllabesDuTexte(texte, { oral = false, blocs = false, corrections = {} }) {
  const jetons = Syllabes.texte(texte, { oral, corrections });
  if (!blocs || oral) return jetons;
  return jetons.map(jeton => {
    if ("sep" in jeton) return jeton;
    const mot = Syllabes.normal(jeton.mot),
      corrige = corrections[mot] ?? corrections[mot.slice(mot.lastIndexOf("'") + 1)];
    return corrige ? jeton : { ...jeton, syl: enBlocs(jeton.syl) };
  });
}

export { syllabesDuTexte };

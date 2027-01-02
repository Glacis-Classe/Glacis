/* Résultats › banque des attendus du programme de CP.
   Objectifs d'apprentissage du niveau CP, reformulés au plus près du texte en vigueur à la rentrée 2026 :
   - français, mathématiques : B.O. n° 41 du 31 octobre 2024 ;
   - sciences et technologie : B.O. n° 24 du 11 juin 2026 ;
   - histoire-géographie (se situer dans le temps et l'espace), EPS : B.O. n° 22 du 28 mai 2026 ;
   - langues vivantes : B.O. n° 12 du 19 mars 2026 ;
   - EMC : B.O. n° 24 du 13 juin 2024.
   Les attendus de vie affective et relationnelle (B.O. n° 6 du 6 février 2025) et d'arts (B.O. n° 31 du 30 juillet 2020)
     du CP sont dans programmes-niveaux.js.
   Chaque attendu a un identifiant stable : une compétence de la classe s'y relie (« lien au programme ») et garde son
     propre libellé, choisi par l'enseignant.
   Couche : données (resultats/). Emploie resultats-couleurs.js (la couleur de chaque discipline) ; employé par
     programmes-niveaux.js, resultats.js, resultats-saisie.js, appreciations.js et resultats-excel.js.
   Données : les disciplines (RES_DISC), les attendus du CP (PROG_CP) et leur index par identifiant (PROG_PAR_ID) ;
     rien ne s'écrit.
   Accroches : declarerProgrammes ajoute les attendus des autres niveaux à l'index, insererDisciplines et renommerDiscipline
     complètent la liste des disciplines (appelées par programmes-niveaux.js).
   Pourquoi ainsi : les attendus sont rangés par discipline dans programme-cp-francais.js, programme-cp-maths.js et
     programme-cp-autres.js (des textes à relire) ; ce module les réunit et tient l'index. */
import { ATTENDUS_CP_AUTRES, ATTENDUS_CP_RETIRES } from "./programme-cp-autres.js";
import { ATTENDUS_CP_FRANCAIS } from "./programme-cp-francais.js";
import { ATTENDUS_CP_MATHS } from "./programme-cp-maths.js";
import { COULEURS_DISCIPLINES } from "./resultats-couleurs.js";

/** Les disciplines des compétences : clé, nom et couleur ; classeur : son nom dans le classeur Excel quand celui de l'écran a changé
 *  (un classeur déjà lié, ou lu par une version d'avant, garde ainsi ses feuilles).
 *  @type {Array<{k: string, n: string, couleur: string, classeur?: string}>} */
const RES_DISC = [
  { k: "francais", n: "Français", couleur: COULEURS_DISCIPLINES.francais },
  { k: "maths", n: "Mathématiques", couleur: COULEURS_DISCIPLINES.maths },
  { k: "qlm", n: "Questionner le monde", couleur: COULEURS_DISCIPLINES.qlm },
  { k: "emc", n: "EMC", couleur: COULEURS_DISCIPLINES.emc },
  { k: "eps", n: "EPS", couleur: COULEURS_DISCIPLINES.eps },
  { k: "anglais", n: "Anglais", couleur: COULEURS_DISCIPLINES.anglais },
  { k: "arts", n: "Arts", couleur: COULEURS_DISCIPLINES.arts },
  { k: "autre", n: "Autre", couleur: COULEURS_DISCIPLINES.autre },
];
/** Les attendus de départ : [discipline, domaine, [[id, texte], …]]. @type {Array<[string, string, Array<[string, string]>]>} */
const PROG_CP_SRC = [...ATTENDUS_CP_FRANCAIS, ...ATTENDUS_CP_MATHS, ...ATTENDUS_CP_AUTRES];
/** Un attendu du programme : son identifiant stable, sa discipline, son domaine, son texte et, une fois rangé par
 *  niveau, le niveau (`n`). @typedef {{id: string, discipline: string, dom: string, titre: string, n?: string}} Attendu */
/** Des attendus rangés par domaine, mis à plat. @param {typeof PROG_CP_SRC} rangement @returns {Attendu[]} */
const aPlat = rangement =>
  rangement.flatMap(([discipline, dom, items]) => items.map(([id, titre]) => ({ id, discipline, dom, titre })));
/** Les attendus du programme de CP : `{ id, discipline, dom (domaine), titre (texte) }`. */
const PROG_CP = aPlat(PROG_CP_SRC);
/** L'index des attendus par identifiant stable, même de ceux qui ne se proposent plus ; les autres niveaux s'y ajoutent
 *  (`declarerProgrammes`). @type {Record<string, Attendu>} */
const PROG_PAR_ID = Object.fromEntries(
  [...PROG_CP, ...aPlat(ATTENDUS_CP_RETIRES).map(attendu => ({ ...attendu, n: "CP" }))].map(attendu => [
    attendu.id,
    attendu,
  ])
);

/** Les programmes des autres niveaux s'ajoutent à l'index (resultats/programmes-niveaux.js, qui les déclare
 *  ici). @param {Attendu[]} liste */
function declarerProgrammes(liste) {
  liste.forEach(objectif => (PROG_PAR_ID[objectif.id] = objectif));
}

/** Ajoute des disciplines à la liste, juste avant ou juste après une discipline repère (resultats/programmes-niveaux.js :
 *  sciences, histoire et géographie, vie affective).
 *  @param {typeof RES_DISC} nouvelles
 *  @param {{apres?: string, avant?: string}} repere la clé de la discipline repère : `apres` ou `avant` */
function insererDisciplines(nouvelles, { apres, avant }) {
  const rang = RES_DISC.findIndex(discipline => discipline.k === (apres ?? avant));
  RES_DISC.splice(apres === undefined ? rang : rang + 1, 0, ...nouvelles);
}

/** Change le nom affiché d'une discipline (« Anglais » devient « Langues vivantes » quand la banque couvre tous les niveaux).
 *  @param {string} cle la clé de la discipline @param {string} nom le nouveau nom */
function renommerDiscipline(cle, nom) {
  const discipline = RES_DISC.find(candidate => candidate.k === cle);
  if (discipline) discipline.n = nom;
}

/** Le nom d'une discipline dans le classeur Excel. @param {{n: string, classeur?: string}} discipline */
const nomDansLeClasseur = ({ n: nom, classeur }) => classeur ?? nom;

export {
  RES_DISC,
  PROG_CP,
  PROG_PAR_ID,
  declarerProgrammes,
  insererDisciplines,
  renommerDiscipline,
  nomDansLeClasseur,
};

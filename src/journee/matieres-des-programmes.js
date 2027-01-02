/* Les deux matières qui remplacent « Questionner le monde » dans les programmes de 2026 : « Sciences et technologie » et
     « Histoire et géographie ». Ce module dit pour quels niveaux, à partir de quelle rentrée, et où va une activité devinée.
   Couche : fonctions (journee/). Emploie le calendrier (l'année scolaire), l'emploi du temps (Store), les niveaux de la classe
     et la reconnaissance des matières ; employé par edt-modele.js, l'Excel de l'emploi du temps et Préparer.
   Données : lit « edt », « cj » et « eleves » ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : ce sont des matières comme celles que l'enseignant crée (« types » de l'emploi du temps), avec le code que
     « Nouvelle matière » leur aurait donné. Une version d'avant les lit donc dans le même dossier. Une classe qui emploie
     déjà « Questionner le monde » n'est pas convertie : tant qu'il en reste une activité, les intitulés y vont comme avant. */
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Store } from "../coeur/stockage.js";
import { anneeDeRentree, maintenant, texteDeLaDate } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { ARBRE_DES_MATIERES } from "./arbre-des-matieres.js";

/** @typedef {import("./edt-modele.js").EmploiDuTemps} EmploiDuTemps */
/** @typedef {import("./edt-modele.js").CreneauDuPlan} CreneauDuPlan */

/** La clé du type « Sciences et technologie ». */
const SCIENCES = "x-sciences-et-technologie";
/** La clé du type « Histoire et géographie ». */
const HISTOIRE_GEOGRAPHIE = "x-histoire-et-geographie";
/** La clé du type « Questionner le monde ». */
const QUESTIONNER_LE_MONDE = "qlm";

/** Les deux matières : clé du type → nom, pictogramme et nom de la couleur. @type {Record<string, {nom: string, icone: string, teinte: string}>} */
const DEUX_MATIERES = {
  [SCIENCES]: { nom: "Sciences et technologie", icone: "matiere-sciences", teinte: "violet" },
  [HISTOIRE_GEOGRAPHIE]: { nom: "Histoire et géographie", icone: "matiere-histoire", teinte: "marron" },
};

/** Les couleurs par leur nom, celles du classeur Excel. @type {Readonly<Record<string, string>>} */
let palette = {};
/** edt-excel.js donne ici ses couleurs (il emploie ce module, qui ne peut donc pas l'importer). @param {typeof palette} couleurs */
function declarerLesCouleurs(couleurs) {
  palette = couleurs;
}
/** Les deux matières comme l'emploi du temps les range : nom, pictogramme, couleur.
 *  @returns {Record<string, {nom: string, icone: string, couleur?: string}>} */
const matieresDesProgrammes = () =>
  Object.fromEntries(
    Object.entries(DEUX_MATIERES).map(([cle, { nom, icone, teinte }]) => [
      cle,
      { nom, icone, ...(palette[teinte] ? { couleur: palette[teinte] } : {}) },
    ])
  );

/** La rentrée à partir de laquelle un niveau a ces deux matières (arrêtés de 2026) ; absent : « Questionner le monde » en
 *  maternelle (explorer le monde), les deux matières depuis toujours au cours moyen. @type {Record<string, number>} */
const RENTREE_DES_DEUX_MATIERES = { CP: 2026, CE1: 2027, CE2: 2027, CM1: 0, CM2: 0 };

/** L'année de la rentrée de cette année scolaire (2026 pour 2026-2027). @returns {number} */
const anneeDeLaRentree = () => anneeDeRentree(dateDuTexte(Calendrier.data().debut || texteDeLaDate(maintenant())));

/** Ce niveau a « Questionner le monde » cette année-là. @param {string} niveau @param {number} [annee] celle de la rentrée */
const aQuestionnerLeMonde = (niveau, annee = anneeDeLaRentree()) =>
  annee < (RENTREE_DES_DEUX_MATIERES[niveau] ?? Infinity);

/** Toutes les activités de la semaine type et des périodes particulières. @param {EmploiDuTemps} edt @returns {CreneauDuPlan[]} */
const activitesDeLEmploiDuTemps = edt => [
  ...Object.values(edt.jours || {}).flat(),
  ...(edt.variantes || []).flatMap(periode => periode?.creneaux || []),
];

/** Les matières qu'un emploi du temps emploie : celles des activités, de leur semaine B et des rituels rattachés.
 *  @param {EmploiDuTemps} edt @returns {Set<string>} */
const matieresEmployees = edt =>
  new Set(
    activitesDeLEmploiDuTemps(edt)
      .flatMap(activite => [activite?.type, activite?.enSemaineB?.type, activite?.compte])
      .filter(matiere => matiere !== undefined)
  );

/** Ce que la classe emploie déjà, relu quand l'emploi du temps ou les jours préparés changent (Store.set les remplace).
 *  @type {{semaine?: object, prepares?: object, matieres: Set<string>}} */
let employees = { matieres: new Set() };
/** Les matières que la classe emploie déjà, dans l'emploi du temps ou dans un jour préparé. @returns {Set<string>} */
function matieresDeLaClasse() {
  const semaine = Store.get("edt"),
    prepares = Store.get("cj");
  if (employees.semaine !== semaine || employees.prepares !== prepares) {
    const plans = Object.fromEntries(
      Object.entries(prepares?.jours || {}).map(([jour, prepare]) => [jour, prepare?.plan || []])
    );
    employees = {
      ...{ semaine, prepares },
      matieres: new Set([...matieresEmployees(semaine), ...matieresEmployees({ jours: plans })]),
    };
  }
  return employees.matieres;
}

/** « Questionner le monde » sert encore dans cette classe : un niveau l'a au programme, ou il y a déjà des activités. */
const questionnerLeMondeSert = () =>
  niveauxClasse().some(niveau => aQuestionnerLeMonde(niveau)) || matieresDeLaClasse().has(QUESTIONNER_LE_MONDE);

/** Les deux matières servent dans cette classe : un niveau les a au programme, ou l'une des deux a déjà des activités. */
const lesDeuxMatieresServent = () =>
  niveauxClasse().some(niveau => !aQuestionnerLeMonde(niveau)) ||
  Object.keys(DEUX_MATIERES).some(cle => matieresDeLaClasse().has(cle));

/** Les matières à proposer dans une liste : sans « Questionner le monde », ou sans les deux autres, là où la classe ne les a pas.
 *  Celle déjà choisie reste toujours dans la liste.
 *  @template Matiere @param {Record<string, Matiere>} types toutes les matières @param {string} [choisie] celle de l'activité
 *  @returns {Array<[string, Matiere]>} */
function matieresAProposer(types, choisie = "") {
  const ecartees = new Set([
    ...(questionnerLeMondeSert() ? [] : [QUESTIONNER_LE_MONDE]),
    ...(lesDeuxMatieresServent() ? [] : Object.keys(DEUX_MATIERES)),
  ]);
  return Object.entries(types).filter(([cle]) => cle === choisie || !ecartees.has(cle));
}

/** Les dessins de l'arbre qui sont de l'histoire, de la géographie ou des sciences → la matière. @type {Map<string, string>} */
const MATIERE_DU_DESSIN = new Map(
  ARBRE_DES_MATIERES.filter(({ type, dessin }) => type === QUESTIONNER_LE_MONDE && dessin !== "monde").flatMap(
    ({ dessin: principal, domaines }) => {
      const matiere = principal === "sciences" ? SCIENCES : HISTOIRE_GEOGRAPHIE,
        dessins = domaines.flatMap(({ dessin, sousDomaines = [] }) => [
          dessin,
          ...sousDomaines.map(sous => sous.dessin),
        ]);
      return [principal, ...dessins]
        .filter(dessin => dessin !== undefined)
        .map(dessin => /** @type {const} */ ([dessin, matiere]));
    }
  )
);

/** La matière où va une activité reconnue : celle de l'arbre, ou l'une des deux là où « Questionner le monde » ne sert plus.
 *  @param {{type: string, dessin: string}} reconnue @returns {string} */
const matiereReconnue = ({ type, dessin }) =>
  type === QUESTIONNER_LE_MONDE && !questionnerLeMondeSert() ? (MATIERE_DU_DESSIN.get(dessin) ?? type) : type;

/** L'emploi du temps avec, dans ses « types », celles des deux matières qu'il emploie : c'est là qu'une version d'avant lit leur
 *  nom et leur couleur. Rien à ajouter : le même objet. @param {EmploiDuTemps} edt @returns {EmploiDuTemps} */
function avecSesMatieres(edt) {
  const matieres = matieresEmployees(edt),
    absentes = Object.entries(matieresDesProgrammes()).filter(([cle]) => matieres.has(cle) && !edt.types?.[cle]);
  return absentes.length ? { ...edt, types: { ...edt.types, ...Object.fromEntries(absentes) } } : edt;
}

export {
  SCIENCES,
  HISTOIRE_GEOGRAPHIE,
  declarerLesCouleurs,
  matieresDesProgrammes,
  anneeDeLaRentree,
  matieresAProposer,
  matiereReconnue,
  avecSesMatieres,
};

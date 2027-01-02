/* Progressions proposées, modifiables dans la classe : ni calendrier obligatoire,
   ni mesure automatique des acquis. Sources et choix : docs/RITUELS_PROGRESSIFS.md.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : des progressions et des banques d'objectifs écrites une fois pour toutes (RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES, RIT_QUESTIONS_NOMBRE).
   Accroches : aucune.
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { RIT_CALCULS_BO, ritCalc, ritComplement } from "./calculs-cp-bo.js";
import { RIT_CALCULS_TABLES } from "./calculs-tables-decimaux.js";
import { Rituels } from "./onglet-rituels.js";
import { motAccorde } from "./problemes-enonces-outils.js";
import { alea, choix } from "./rituels.js";

/** @typedef {import("./calculs-cp-bo.js").ContexteDeCalcul} ContexteDeCalcul */
/** @typedef {import("./calculs-cp-bo.js").ObjectifDeCalcul} ObjectifDeCalcul */

/** La progression d'un niveau : pour chacune des cinq périodes, le plus grand nombre, le plus grand nombre des problèmes,
 *  les objectifs de calcul et les objectifs de problèmes proposés.
 *  @typedef {{n: number[], pb: number[], calcul: string[][], problemes: string[][]}} AnneeDeProgression */
/** Les deux domaines de la progression. @typedef {"calcul"|"problemes"} DomaineDeProgression */

/** La progression proposée par niveau (GS → CM2) : plus grands nombres, calculs et problèmes de chaque période.
 *  Les plus grands nombres suivent le programme : « au plus tard » 59 en période 2 et 100 en période 3 au CP, mille en
 *  période 2 au CE1, 10 000 en période 2 au CE2 (BO du 31 octobre 2024) ; quatre chiffres au plus au CM1 et six au CM2
 *  pendant les périodes 1 et 2 (BO n° 16 du 17 avril 2025).
 *  @type {Record<string, AnneeDeProgression>} */
const RIT_ANNEE = {
  GS: {
    n: [5, 6, 8, 10, 10],
    pb: [5, 6, 8, 10, 10],
    calcul: [["petitplus"], ["complements5"], ["doubles"], ["petitmoins"], ["complements10"]],
    problemes: [["tout", "ajout"], ["partie", "retrait"], ["ajoutQ"], ["groupes", "partage"], ["debut", "compEcart"]],
  },
  CP: {
    n: [10, 59, 100, 100, 100],
    pb: [10, 10, 20, 30, 100],
    calcul: [
      ["petitplus", "petitmoins", "complements5"],
      ["complements10", "doubles"],
      ["passage10", "quasidoubles"],
      ["plus10", "moins10", "plusdizaines", "moinsdizaines", "complementdizaine"],
      ["plus9", "plusunites", "moinsunites", "plusdeuxnombres", "moities", "strategie"],
    ],
    problemes: [
      ["tout", "ajout", "retrait"],
      ["partie"],
      ["ajoutQ", "retraitQ"],
      ["debut", "groupes"],
      ["partage", "groupement", "deuxAR"],
    ],
  },
  CE1: {
    n: [199, 1000, 1000, 1000, 1000],
    pb: [20, 30, 60, 100, 100],
    calcul: [
      ["complements10", "passage10"],
      ["plusdizaines", "complementdizaine", "table2", "table5"],
      ["compensation19", "moities", "table10"],
      ["complements100", "fois10", "table3"],
      ["soustractionPassage", "tables", "fractionUnite", "strategie"],
    ],
    problemes: [
      ["partie", "debut"],
      ["compPlus", "compMoins"],
      ["compEcart", "piege"],
      ["groupes", "partage", "groupement"],
      ["deuxAR", "deuxTout", "mixte"],
    ],
  },
  CE2: {
    n: [1999, 10000, 10000, 10000, 10000],
    pb: [30, 60, 100, 100, 100],
    calcul: [
      ["complements100", "compensation19", "tables"],
      ["fois4", "fois8"],
      ["fois5", "distributivite"],
      ["ecart", "fractionUnite"],
      ["soustractionPassage", "strategie"],
    ],
    problemes: [
      ["compEcart", "debut"],
      ["compMult", "cartesien"],
      ["partage", "groupement", "mixte"],
      ["deuxTout"],
      ["troisEtapes", "recherche"],
    ],
  },
  CM1: {
    n: [9999, 9999, 999999, 999999, 999999],
    pb: [100, 200, 500, 1000, 1000],
    calcul: [
      ["fois4", "fois5", "complements1000"],
      ["fractionUnite", "decimalPlus"],
      ["decimalComplement", "decimalFois10"],
      ["distributivite", "fois25"],
      ["ecart", "strategie"],
    ],
    problemes: [
      ["compMult", "mixte"],
      ["fraction", "prixDecimal"],
      ["proportion"],
      ["troisEtapes", "cartesien"],
      ["recherche", "optimiser"],
    ],
  },
  CM2: {
    n: [999999, 999999, 99999999, 999999999, 999999999],
    pb: [100, 500, 1000, 1000, 1000],
    calcul: [
      ["tables", "ecart", "complements1000"],
      ["decimalPlus", "decimalComplement"],
      ["fractionUnite", "decimalFois10"],
      ["fois25", "distributivite"],
      ["strategie"],
    ],
    problemes: [
      ["mixte", "compMult"],
      ["prixDecimal", "fraction"],
      ["proportion"],
      ["troisEtapes", "proportionMixte"],
      ["optimiser", "recherche"],
    ],
  },
};
/** Les questions du nombre du jour, par niveau et par période.
 *  @type {Record<string, string[][]>} */
const RIT_QUESTIONS_NOMBRE = {
  GS: [["lettres"], ["avap"], ["dessin"], ["double"], []],
  CP: [["lettres", "avap"], ["decomp", "double"], ["du", "dessin"], ["pm10"], ["encD"]],
  CE1: [
    ["lettres", "cdu", "avap"],
    ["du", "decomp"],
    ["pm10", "encD"],
    ["pm100", "pair"],
    ["double", "moitie"],
  ],
  CE2: [
    ["lettres", "cdu", "avap"],
    ["decomp", "nbCent"],
    ["pm100", "encC"],
    ["pm1000", "pair"],
    ["double", "arrC"],
  ],
  CM1: [["lettres", "classes", "decomp"], ["nbCent"], ["pm1000"], ["x10", "mult"], ["moitie"]],
  CM2: [["lettres", "classes", "decomp"], ["arrM"], ["d10"], ["mult", "double"], ["arrMil"]],
};
/** La banque des objectifs de calcul mental : nom, prérequis, conseil de relance et générateur de cartes (g).
 *  @type {Record<string, ObjectifDeCalcul>} */
const RIT_CALCULS = {
  petitplus: {
    nom: "Ajouter de petites quantités",
    pre: "Composer et décomposer les petites quantités.",
    conseil: "Faire anticiper avant de vérifier avec des jetons.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: contexte => {
      const limite = Math.min(contexte.max, 10),
        nombre = alea(1, limite - 1),
        autre = alea(1, limite - nombre);
      return ritCalc(`${nombre} + ${autre}`, nombre + autre, `${nombre} puis encore ${autre}`);
    },
  },
  petitmoins: {
    nom: "Retirer une petite quantité",
    pre: "Comprendre le retrait et les quantités jusqu'à 10.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: contexte => {
      const nombre = alea(2, Math.min(contexte.max, 10)),
        autre = alea(1, nombre - 1);
      return ritCalc(`${nombre} − ${autre}`, nombre - autre, `Retirer ${autre} à ${nombre}, puis vérifier.`);
    },
  },
  complements5: {
    nom: "Compléter à 5",
    pre: "Connaître les quantités jusqu'à 5.",
    generateur: () => ritComplement(alea(0, 5), 5),
  },
  complements10: {
    nom: "Compléter à 10",
    pre: "Composer et décomposer 10.",
    generateur: () => ritComplement(alea(0, 10), 10),
  },
  doubles: {
    nom: "Utiliser les doubles",
    pre: "Construire deux collections de même taille.",
    generateur: contexte => {
      const nombre = alea(1, Math.min(10, Math.floor(contexte.max / 2)));
      return ritCalc(`${nombre} + ${nombre}`, 2 * nombre, `Le double de ${nombre}.`);
    },
  },
  quasidoubles: {
    nom: "Utiliser un double proche",
    pre: "Connaître les doubles jusqu'à 10 + 10.",
    generateur: () => {
      const nombre = alea(2, 9);
      return ritCalc(`${nombre} + ${nombre + 1}`, 2 * nombre + 1, `${nombre} + ${nombre} + 1`);
    },
  },
  passage10: {
    nom: "Passer par 10",
    pre: "Compléments à 10 et décomposition du second terme.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const nombre = alea(6, 9),
        autre = alea(11 - nombre, 9);
      return ritCalc(
        `${nombre} + ${autre}`,
        nombre + autre,
        `${nombre} + ${10 - nombre} + ${autre - 10 + nombre} = 10 + ${autre - 10 + nombre}`
      );
    },
  },
  plus10: {
    nom: "Ajouter une dizaine",
    pre: "Dix unités forment une dizaine.",
    generateur: contexte => {
      const nombre = alea(1, Math.max(1, contexte.max - 10));
      return ritCalc(`${nombre} + 10`, nombre + 10, `Ajouter une dizaine à ${nombre}.`);
    },
  },
  moins10: {
    nom: "Retirer une dizaine",
    pre: "Décomposer en dizaines et unités.",
    generateur: contexte => {
      const nombre = alea(10, Math.max(10, contexte.max));
      return ritCalc(`${nombre} − 10`, nombre - 10, `Retirer une dizaine à ${nombre}.`);
    },
  },
  plus9: {
    nom: "Ajouter 9 par compensation",
    pre: "Ajouter 10 et retirer 1.",
    generateur: contexte => {
      const nombre = alea(2, Math.max(2, Math.min(contexte.max - 9, 90)));
      return ritCalc(`${nombre} + 9`, nombre + 9, `${nombre} + 10 − 1`);
    },
  },
  plusdizaines: {
    nom: "Ajouter des dizaines",
    pre: "Échanges entre unités, dizaines et centaines.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: contexte => {
      const nombre = alea(11, Math.min(59, contexte.max - 10)),
        nombreDizaines = alea(1, Math.max(1, Math.min(4, Math.floor((contexte.max - nombre) / 10)))) * 10;
      return ritCalc(
        `${nombre} + ${nombreDizaines}`,
        nombre + nombreDizaines,
        `Ajouter ${nombreDizaines / 10} ${motAccorde(nombreDizaines / 10, "dizaines")}, garder les unités.`
      );
    },
  },
  complementdizaine: {
    nom: "Compléter à la dizaine suivante",
    pre: "Compléments à 10 et valeur des unités.",
    generateur: contexte => {
      const nombre = alea(11, Math.max(11, Math.min(89, contexte.max - 10)));
      return ritComplement(nombre, Math.floor(nombre / 10) * 10 + 10);
    },
  },
  compensation19: {
    nom: "Ajouter 19 ou 21",
    pre: "Ajouter 20, puis ajuster de 1.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: contexte => {
      const nombre = alea(20, Math.min(170, Math.max(20, contexte.max - 21))),
        autre = choix([19, 21]);
      return ritCalc(`${nombre} + ${autre}`, nombre + autre, `${nombre} + 20 ${autre === 19 ? "−" : "+"} 1`);
    },
  },
  moities: {
    nom: "Doubles et moitiés",
    pre: "Doubles usuels et décomposition dizaines/unités.",
    generateur: contexte => {
      const nombre = alea(2, Math.min(49, Math.floor(contexte.max / 2)));
      return ritCalc(`moitié de ${2 * nombre}`, nombre, `${nombre} + ${nombre} = ${2 * nombre}`);
    },
  },
  complements100: {
    nom: "Compléter à 100",
    pre: "Compléments à 10 et dizaines jusqu'à 100.",
    generateur: () => ritComplement(alea(11, 99), 100),
  },
  ...RIT_CALCULS_TABLES,
  ...RIT_CALCULS_BO,
  strategie: {
    nom: "Choisir et comparer des stratégies",
    pre: "Avoir travaillé plusieurs procédures du niveau.",
    conseil: "Laisser chercher sans annoncer de méthode. Comparer ensuite deux démarches et vérifier leur égalité.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: contexte => {
      const valides = (/** @type {string[]} */ ids) => ids.filter(cle => cle !== "strategie" && !RIT_CALCULS[cle].fait),
        enseignes = valides(Rituels.inscrits.progression.enseignements("calcul")),
        proposes = valides((RIT_ANNEE[contexte.niveau] || RIT_ANNEE.CP).calcul.slice(0, contexte.periode).flat());
      return RIT_CALCULS[choix(enseignes.length ? enseignes : proposes)].generateur(contexte);
    },
  },
};
/** La banque des objectifs de problèmes : nom et prérequis de chacun.
 *  @type {Record<string, {nom: string, pre: string}>} */
const RIT_PROBLEMES = {
  tout: { nom: "Chercher le tout", pre: "Réunir deux parties." },
  partie: { nom: "Chercher une partie", pre: "Comprendre le tout et ses parties." },
  ajout: { nom: "Chercher après un ajout", pre: "Anticiper une quantité après un ajout." },
  retrait: { nom: "Chercher après un retrait", pre: "Anticiper ce qui reste." },
  ajoutQ: { nom: "Chercher ce qui a été ajouté", pre: "Relier quantité initiale, ajout et quantité finale." },
  retraitQ: { nom: "Chercher ce qui a été retiré", pre: "Relier quantité initiale, retrait et reste." },
  debut: { nom: "Chercher la quantité au début", pre: "Reconstruire l'ordre temporel d'une transformation." },
  compPlus: { nom: "Comparer : chercher la plus grande quantité", pre: "Comprendre « de plus que »." },
  compMoins: { nom: "Comparer : chercher la plus petite quantité", pre: "Comprendre « de moins que »." },
  compEcart: { nom: "Comparer : chercher l'écart", pre: "Mettre en correspondance deux quantités." },
  piege: {
    nom: "Comparer : retrouver la quantité de référence",
    pre: "Identifier qui possède le plus, sans se fier à un mot isolé.",
  },
  groupes: { nom: "Groupes égaux : chercher le total", pre: "Compter des groupes de même taille." },
  partage: { nom: "Partager : chercher la taille des parts", pre: "Distribuer équitablement un total." },
  groupement: { nom: "Grouper : chercher le nombre de groupes", pre: "Former des groupes de taille fixée." },
  deuxAR: { nom: "Deux transformations successives", pre: "Conserver une quantité intermédiaire." },
  deuxTout: { nom: "Comparer puis réunir", pre: "Déterminer une quantité avant de calculer le tout." },
  compMult: { nom: "Comparer : plusieurs fois autant", pre: "Distinguer « de plus » et « fois autant »." },
  cartesien: { nom: "Dénombrer des combinaisons", pre: "Organiser les possibilités sans doublon." },
  mixte: { nom: "Multiplier puis retirer", pre: "Chercher un total de groupes, puis le reste." },
  troisEtapes: { nom: "Organiser trois étapes", pre: "Choisir et conserver deux résultats intermédiaires." },
  prixDecimal: {
    nom: "Calculer avec des prix décimaux",
    pre: "Euros et centimes ; addition et soustraction de décimaux.",
  },
  fraction: { nom: "Trouver une fraction d'une quantité", pre: "Partager une quantité en parts égales." },
  proportion: {
    nom: "Relier des grandeurs proportionnelles",
    pre: "Prix constant, raisonnement par multiplication des quantités.",
  },
  proportionMixte: {
    nom: "Combiner des relations de proportionnalité",
    pre: "Linéarité multiplicative puis additive.",
  },
  recherche: {
    nom: "Chercher toutes les possibilités",
    pre: "Organiser les essais et justifier qu'il n'en manque pas.",
  },
  optimiser: { nom: "Choisir une solution économique", pre: "Comparer des solutions et interpréter un reste." },
};

export { RIT_ANNEE, RIT_QUESTIONS_NOMBRE, RIT_CALCULS, RIT_PROBLEMES };

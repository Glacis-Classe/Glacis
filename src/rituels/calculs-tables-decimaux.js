/* Les objectifs de calcul mental des tables et du calcul avancé : tables de 2, 3, 5 et 10, multiplier par 10, 4, 8, 5 et 25,
   décomposer pour multiplier, soustraire en cherchant l'écart, soustraction avec passage, compléments à 1 000, fractions
   d'une unité et décimaux.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : des objectifs écrits une fois pour toutes, de la forme de ceux de RIT_CALCULS
     (progression-banque.js, qui les réunit).
   Accroches : aucune.
   Pourquoi ainsi : coupés de progression-banque.js pour que chaque fichier se lise en entier ; la banque les place dans
     RIT_CALCULS à la même place qu'avant (après « complements100 »). */
import { ritCalc, ritComplement } from "./calculs-cp-bo.js";
import { motAccorde } from "./problemes-enonces-outils.js";
import { nombreALaFrancaise } from "./rituels-multi-niveaux.js";
import { alea, choix } from "./rituels.js";

/** @typedef {import("./calculs-cp-bo.js").CarteDeCalcul} CarteDeCalcul */
/** @typedef {import("./calculs-cp-bo.js").ObjectifDeCalcul} ObjectifDeCalcul */

/** Fabrique le tirage d'une table de multiplication (celle donnée, sinon une table au hasard).
 *  @param {?number} table la table, ou null pour une table au hasard parmi celles enseignées
 *  @returns {(contexte: {tables: number[]}) => CarteDeCalcul} le générateur de cartes */
const ritTable = table => contexte => {
  const facteur = table || choix(contexte.tables),
    multiplicateur = alea(0, 10);
  return ritCalc(
    `${facteur} × ${multiplicateur}`,
    facteur * multiplicateur,
    `${multiplicateur} ${motAccorde(multiplicateur, "groupes")} de ${facteur}`
  );
};
/** Les objectifs de calcul des tables et du calcul avancé : nom, prérequis, générateur de cartes.
 *  @type {Record<string, ObjectifDeCalcul>} */
const RIT_CALCULS_TABLES = {
  table2: {
    nom: "Mémoriser la table de 2",
    pre: "Sens des groupes égaux et doubles.",
    fait: true,
    generateur: ritTable(2),
  },
  table3: {
    nom: "Mémoriser la table de 3",
    pre: "Construire la table de 3 à partir de groupes.",
    fait: true,
    generateur: ritTable(3),
  },
  table5: { nom: "Mémoriser la table de 5", pre: "Construire la table de 5.", fait: true, generateur: ritTable(5) },
  table10: { nom: "Mémoriser la table de 10", pre: "Comprendre les dizaines.", fait: true, generateur: ritTable(10) },
  tables: {
    nom: "Réviser les tables enseignées",
    pre: "Avoir construit les tables sélectionnées dans les réglages.",
    fait: true,
    generateur: ritTable(null),
  },
  fois10: {
    nom: "Multiplier par 10",
    pre: "Valeur positionnelle des chiffres.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const nombre = alea(2, Math.min(99, Math.max(2, Math.floor(contexte.max / 10))));
      return ritCalc(`${nombre} × 10`, nombre * 10, `${nombre} dizaines.`);
    },
  },
  fois4: {
    nom: "Multiplier par 4",
    pre: "Doubler deux fois.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const nombre = alea(2, Math.min(60, Math.floor(contexte.max / 4)));
      return ritCalc(`${nombre} × 4`, nombre * 4, `${nombre} → ${nombre * 2} → ${nombre * 4}`);
    },
  },
  fois8: {
    nom: "Multiplier par 8",
    pre: "Doubler trois fois.",
    generateur: () => {
      const nombre = alea(2, 30);
      return ritCalc(`${nombre} × 8`, nombre * 8, `${nombre} → ${nombre * 2} → ${nombre * 4} → ${nombre * 8}`);
    },
  },
  fois5: {
    nom: "Multiplier par 5",
    pre: "Multiplier par 10 et prendre la moitié d'un pair.",
    generateur: () => {
      const nombre = alea(2, 35) * 2;
      return ritCalc(`${nombre} × 5`, nombre * 5, `${nombre} × 10 = ${nombre * 10}, puis la moitié.`);
    },
  },
  distributivite: {
    nom: "Décomposer pour multiplier",
    pre: "Tables et décomposition en dizaines/unités.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const nombre = alea(12, 49),
        autre = alea(2, 9),
        partDizaines = Math.floor(nombre / 10) * 10,
        unites = nombre % 10;
      return ritCalc(
        `${nombre} × ${autre}`,
        nombre * autre,
        `${partDizaines} × ${autre} + ${unites} × ${autre} = ${partDizaines * autre} + ${unites * autre}`
      );
    },
  },
  ecart: {
    nom: "Soustraire en cherchant l'écart",
    pre: "Relation entre addition à trou et soustraction.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const petit = alea(21, 85),
        grand = petit + alea(2, 9);
      return ritCalc(
        `${grand} − ${petit}`,
        grand - petit,
        `De ${petit} à ${grand} : ${grand - petit}. Vérifier ${petit} + ${grand - petit} = ${grand}.`
      );
    },
  },
  soustractionPassage: {
    nom: "Soustraire en passant par une dizaine",
    pre: "Décomposer le nombre à retirer.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const partDizaines = alea(2, 9) * 10,
        unites = alea(1, 7),
        autre = alea(unites + 1, 9),
        nombre = partDizaines + unites;
      return ritCalc(
        `${nombre} − ${autre}`,
        nombre - autre,
        `${nombre} − ${unites} − ${autre - unites} = ${partDizaines} − ${autre - unites}`
      );
    },
  },
  complements1000: {
    nom: "Compléter à 1 000",
    pre: "Compléments à la centaine et à 1 000.",
    generateur: () => ritComplement(alea(11, 99) * 10, 1000),
  },
  fois25: {
    nom: "Multiplier par 25",
    pre: "Quatre fois 25 font 100 ; regrouper des facteurs.",
    generateur: () => {
      const nombre = alea(2, 12) * 4;
      return ritCalc(`${nombre} × 25`, nombre * 25, `${nombre / 4} × (4 × 25) = ${nombre / 4} × 100`);
    },
  },
  fractionUnite: {
    nom: "Compléter une fraction à l'unité",
    pre: "Parts égales d'une même unité, dénominateur commun.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const denominateur = choix([2, 4, 5, 8, 10]),
        numerateur = alea(1, denominateur - 1),
        manque = denominateur - numerateur;
      return ritCalc(
        `${numerateur}/${denominateur} + … = 1`,
        `${manque}/${denominateur}`,
        `Une unité vaut ${denominateur}/${denominateur}. Il manque ${manque} ${motAccorde(manque, "parts")} de taille 1/${denominateur}.`,
        { trou: true }
      );
    },
  },
  decimalPlus: {
    nom: "Additionner des dixièmes",
    pre: "Unités, dixièmes et égalité 10 dixièmes = 1 unité.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const nombre = alea(11, 89),
        autre = alea(1, 19);
      return ritCalc(
        `${nombreALaFrancaise(nombre / 10)} + ${nombreALaFrancaise(autre / 10)}`,
        (nombre + autre) / 10,
        `${nombre} dixièmes + ${autre} ${motAccorde(autre, "dixièmes")} = ${nombre + autre} dixièmes.`
      );
    },
  },
  decimalComplement: {
    nom: "Compléter un décimal à l'unité",
    pre: "Dixièmes et centièmes d'une même unité.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const nombre = alea(1, 99);
      return ritCalc(
        `${nombreALaFrancaise(nombre / 100)} + … = 1`,
        (100 - nombre) / 100,
        `${nombre} ${motAccorde(nombre, "centièmes")} + ${100 - nombre} ${motAccorde(100 - nombre, "centièmes")} = 100 centièmes.`,
        { trou: true }
      );
    },
  },
  decimalFois10: {
    nom: "Multiplier un décimal par 10",
    pre: "Valeur des chiffres dans les unités de numération.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. */
    generateur: () => {
      const nombre = alea(11, 999);
      return ritCalc(
        `${nombreALaFrancaise(nombre / 100)} × 10`,
        nombre / 10,
        `Chaque centième devient un dixième : ${nombre} dixièmes.`
      );
    },
  },
};

export { RIT_CALCULS_TABLES };

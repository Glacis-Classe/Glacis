/* Les quatre calculs mentaux du CP que le B.O. du 31 octobre 2024 demande et que la progression de Glacis n'avait pas :
   ajouter un petit nombre en passant la dizaine (47 + 8), retirer des dizaines entières (76 − 30), retirer un petit nombre
   à des dizaines entières (50 − 6), ajouter deux nombres inférieurs à 100 (47 + 28). Les deux autres (compléter à la
   dizaine supérieure, la moitié) et « ajouter des dizaines » existaient déjà (progression-banque.js).
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : des objectifs écrits une fois pour toutes, de la forme de ceux de RIT_CALCULS, et les deux
     fabriques de cartes (ritCalc, ritComplement) que la banque emploie aussi.
   Accroches : aucune.
   Pourquoi ainsi : sortis de progression-banque.js (déjà au plafond de taille) ; les fabriques de cartes y sont aussi, pour
     que la banque (qui réunit tout dans RIT_CALCULS) les importe sans cycle. Les textes affichés sont dans procedures-calcul-bo.js. */
import { motAccorde } from "./problemes-enonces-outils.js";
import { alea } from "./rituels.js";

/** Une carte de calcul : la question, la réponse et l'explication (plus, au besoin, `trou: true` pour un « … », et
 *  l'objectif d'où elle vient). @typedef {{question: string, reponse: number|string, explication: string, trou?: boolean,
 *  objectif?: string}} CarteDeCalcul */
/** Le contexte d'une période pour tirer des calculs : niveau, plus grand nombre, tables, aide.
 *  @typedef {{niveau: string, periode: number, max: number, pbMax: number, limite?: ?number, tables: number[],
 *  aide: boolean}} ContexteDeCalcul */
/** Un objectif de calcul de la banque : nom, prérequis, conseil de relance et générateur de cartes (`fait` : acquis par
 *  les tables, jamais proposé en « choisir une stratégie »). @typedef {{nom: string, pre: string, conseil?: string,
 *  fait?: boolean, generateur: (contexte: ContexteDeCalcul) => CarteDeCalcul}} ObjectifDeCalcul */

/** Une carte de calcul : la question, la réponse et l'explication (plus, au besoin, `trou: true` pour un « … »).
 *  @param {string} question @param {number | string} reponse @param {string} explication @param {object} [extra]
 *  @returns {CarteDeCalcul} */
const ritCalc = (question, reponse, explication, extra = {}) => ({ question, reponse, explication, ...extra });
/** Une carte « terme + … = somme » : la réponse est ce qui manque. @param {number} terme @param {number} somme
 *  @returns {CarteDeCalcul} */
const ritComplement = (terme, somme) =>
  ritCalc(`${terme} + … = ${somme}`, somme - terme, `${terme} + ${somme - terme} = ${somme}`, { trou: true });

/** Le plus grand nombre à employer : celui de la période, jamais moins de 40 pour avoir de quoi tirer.
 *  @param {{max: number}} contexte */
const limiteDe = contexte => Math.max(40, Math.min(contexte.max, 100));

/** Les objectifs ajoutés au CP : nom, prérequis, générateur de cartes. */
const RIT_CALCULS_BO = {
  plusunites: {
    nom: "Ajouter un petit nombre en passant la dizaine",
    pre: "Compléments à 10 et ajout d'une dizaine.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const dizaines = alea(1, Math.floor((limiteDe(contexte) - 18) / 10)),
        unites = alea(2, 9),
        ajout = alea(11 - unites, 9),
        nombre = dizaines * 10 + unites;
      return ritCalc(
        `${nombre} + ${ajout}`,
        nombre + ajout,
        `${nombre} + ${10 - unites} = ${(dizaines + 1) * 10}, puis + ${ajout - 10 + unites}`
      );
    },
  },
  moinsdizaines: {
    nom: "Retirer des dizaines entières",
    pre: "Dizaines et unités d'un nombre.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const nombre = alea(31, limiteDe(contexte)),
        dizaines = Math.floor(nombre / 10),
        retirees = alea(1, dizaines - 1);
      return ritCalc(
        `${nombre} − ${retirees * 10}`,
        nombre - retirees * 10,
        `${dizaines} dizaines − ${retirees} ${motAccorde(retirees, "dizaines")}, les unités restent.`
      );
    },
  },
  moinsunites: {
    nom: "Retirer un petit nombre à des dizaines entières",
    pre: "Compléments à 10 et dizaines d'un nombre.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const nombre = alea(2, Math.floor(limiteDe(contexte) / 10)) * 10,
        retire = alea(2, 9);
      return ritCalc(
        `${nombre} − ${retire}`,
        nombre - retire,
        `${nombre} = ${nombre - 10} + 10 ; 10 − ${retire} = ${10 - retire}, puis ${nombre - 10} + ${10 - retire}`
      );
    },
  },
  plusdeuxnombres: {
    nom: "Ajouter deux nombres inférieurs à 100",
    pre: "Ajouter des dizaines entières ; tables d'addition.",
    /** Tire une opération de cette procédure : la question, le résultat et l'explication. @param {{max: number}} contexte */
    generateur: contexte => {
      const limite = limiteDe(contexte),
        nombre = alea(11, limite - 21),
        ajout = alea(11, Math.min(99, limite - nombre)),
        dizaines = nombre + ajout - (nombre % 10) - (ajout % 10),
        unites = (nombre % 10) + (ajout % 10);
      return ritCalc(
        `${nombre} + ${ajout}`,
        nombre + ajout,
        `dizaines : ${dizaines} ; unités : ${nombre % 10} + ${ajout % 10} = ${unites} ; ${dizaines} + ${unites}`
      );
    },
  },
};

export { ritCalc, ritComplement, RIT_CALCULS_BO };

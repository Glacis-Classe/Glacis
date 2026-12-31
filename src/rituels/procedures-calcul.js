/* Les procédures du calcul mental, rangées par objectif du rituel (mêmes clés que RIT_CALCULS, progression-banque.js) :
   ce que je regarde dans les nombres, la phrase à dire, un exemple fixe en étapes « ardoise », l'erreur fréquente et un
   dessin (boîtes de 10, barres de dizaines). Le panneau « Comment je fais ? » (procedure-panneau.js) les affiche.
   Couche : fonctions (rituels/), données.
   Données : rien lu ni écrit : des textes d'enseignant écrits une fois pour toutes.
   Accroches : aucune.
   Pourquoi ainsi : textes relus d'après le programme du B.O. du 31 octobre 2024 (exemples 17 − 2, 37 − 10, 37 + 9 repris
     tels quels) et la formation de mathématiques de novembre 2026 (presque-doubles, boîtes de 10, erreur fréquente),
     validés le 14 décembre 2026. Dans « dire », les mots entre astérisques sont mis en valeur. Un exemple est
     fixe (et non tiré au hasard) pour que l'enseignant le prépare et que la trace soit la même d'une séance à l'autre. */

import { PROCEDURES_BO } from "./procedures-calcul-bo.js";

/** Le dessin d'une procédure : une boîte de 10 (jetons de départ, ajoutés, retirés) ou des barres de dizaines et des cubes.
 *  @typedef {{boites?: {rouges: number, bleus?: number, retires?: number}, dizaines?: {dizaines: number, unites: number,
 *    ajoutees?: number, retirees?: number, unitesAjoutees?: number, unitesRetirees?: number}}} DessinDeProcedure */
/** Une procédure du calcul mental : ce qu'on regarde, ce qu'on dit, ses étapes `[calcul, mot]` et, au besoin, une
 *  attention, une note, un dessin, une autre façon de faire et son nom.
 *  @typedef {{regarde: string, dire: string, etapes: string[][], attention?: string, note?: string, dessin?: DessinDeProcedure,
 *    autre?: {nom: string, etapes: string[]}, nom?: string}} Procedure */
/** Les procédures communes à tous les niveaux, par objectif du rituel (GS : voir PROCEDURES_GS).
 *  @type {Record<string, Procedure>} */
const PROCEDURES = {
  petitplus: {
    regarde: "J'ajoute un petit nombre : 1, 2 ou 3.",
    dire: "Je pars du *plus grand* nombre et j'*avance de 1 en 1*.",
    etapes: [
      ["5 + 3", "le calcul"],
      ["5… 6, 7, 8", "j'avance de 3"],
      ["8", ""],
    ],
    attention: "Je ne recompte pas le 5 : je dis le nombre d'après.",
    dessin: { boites: { rouges: 5, bleus: 3 } },
  },
  petitmoins: {
    regarde: "J'enlève un petit nombre : 1, 2 ou 3.",
    dire: "Je *recule de 1 en 1*.",
    etapes: [
      ["7 − 2", "le calcul"],
      ["7… 6, 5", "avant 7, il y a 6 ; avant 6, il y a 5"],
      ["5", ""],
    ],
    attention: "Je ne compte pas le 7 : je dis le nombre d'avant.",
    dessin: { boites: { rouges: 7, retires: 2 } },
  },
  complements5: {
    regarde: "Il manque un nombre pour faire 5.",
    dire: "Je cherche *combien il manque* pour aller jusqu'à 5.",
    etapes: [
      ["3 + … = 5", "le calcul"],
      ["3 + 2 = 5", "il manque 2"],
      ["2", ""],
    ],
    attention: "La réponse, c'est ce qui manque (2), pas 5.",
    dessin: { boites: { rouges: 3, bleus: 2 } },
  },
  complements10: {
    regarde: "Il manque un nombre pour faire 10.",
    dire: "Je connais les nombres qui *vont ensemble pour faire 10*.",
    etapes: [
      ["7 + … = 10", "le calcul"],
      ["7 + 3 = 10", "7 et 3 font 10"],
      ["3", ""],
    ],
    attention: "La réponse, c'est ce qui manque (3), pas 10.",
    dessin: { boites: { rouges: 7, bleus: 3 } },
  },
  doubles: {
    regarde: "Les deux nombres sont pareils.",
    dire: "Le *double*, c'est le même nombre *deux fois*.",
    etapes: [
      ["4 + 4", "le calcul"],
      ["le double de 4", "je le connais"],
      ["8", ""],
    ],
    dessin: { boites: { rouges: 4, bleus: 4 } },
  },
  quasidoubles: {
    regarde: "6 et 7 se suivent : c'est un presque-double.",
    dire: "Je prends le *double du plus petit*, puis j'*ajoute 1*.",
    etapes: [
      ["6 + 7", "le calcul"],
      ["6 + 6 + 1", "7, c'est 6 et 1"],
      ["12 + 1", "le double de 6"],
      ["13", ""],
    ],
    attention: "Je double le plus petit (6), pas le plus grand.",
    dessin: { boites: { rouges: 6, bleus: 7 } },
    autre: { nom: "Passer par 10", etapes: ["6 + 7", "6 + 4 + 3", "10 + 3", "13"] },
  },
  passage10: {
    regarde: "8 est tout près de 10 : il lui manque 2.",
    dire: "Je *complète d'abord à 10*, puis j'*ajoute ce qui reste*.",
    etapes: [
      ["8 + 5", "le calcul"],
      ["8 + 2 + 3", "5, c'est 2 et 3"],
      ["10 + 3", "j'ajoute ce qui reste"],
      ["13", ""],
    ],
    attention: "Après 10, j'ajoute 3, pas 5 (j'ai déjà ajouté 2).",
    dessin: { boites: { rouges: 8, bleus: 5 } },
    autre: { nom: "Avec un double", etapes: ["8 + 5", "3 + 5 + 5", "3 + 10", "13"] },
  },
  plus10: {
    regarde: "J'ajoute 10 : c'est une dizaine.",
    dire: "Ajouter 10, c'est ajouter *1 dizaine* : les unités ne bougent pas.",
    etapes: [
      ["34 + 10", "le calcul"],
      ["3 d 4 u + 1 d", "34, c'est 3 d et 4 u"],
      ["4 d 4 u", "une dizaine de plus"],
      ["44", ""],
    ],
    attention: "Le chiffre des unités ne change pas.",
    dessin: { dizaines: { dizaines: 3, unites: 4, ajoutees: 1 } },
  },
  moins10: {
    regarde: "J'enlève 10 : c'est une dizaine.",
    dire: "Retirer 10, c'est enlever *1 dizaine* : les unités ne bougent pas.",
    etapes: [
      ["37 − 10", "le calcul"],
      ["3 d 7 u − 1 d", "37, c'est 3 d et 7 u"],
      ["2 d 7 u", "une dizaine de moins"],
      ["27", ""],
    ],
    attention: "Le chiffre des unités ne change pas.",
    dessin: { dizaines: { dizaines: 3, unites: 7, retirees: 1 } },
  },
  plus9: {
    regarde: "9, c'est presque 10.",
    dire: "Pour ajouter 9, j'*ajoute 10*, puis j'*enlève 1*.",
    etapes: [
      ["37 + 9", "le calcul"],
      ["37 + 10 = 47", "j'ajoute 10"],
      ["47 − 1", "j'enlève 1"],
      ["46", ""],
    ],
    attention: "J'enlève 1, je n'ajoute pas 1 : 23 + 9 ne fait pas 34.",
    note: "Inutile quand le nombre finit par 0 ou 1 (programme du B.O.).",
    dessin: { dizaines: { dizaines: 3, unites: 7, ajoutees: 1, unitesRetirees: 1 } },
    autre: { nom: "Passer par la dizaine", etapes: ["37 + 9", "37 + 3 + 6", "40 + 6", "46"] },
  },
  plusdizaines: {
    regarde: "J'ajoute des dizaines entières : 20, 30, 40…",
    dire: "J'ajoute les *dizaines aux dizaines* ; les unités ne bougent pas.",
    etapes: [
      ["34 + 20", "le calcul"],
      ["3 d + 2 d = 5 d", "20, c'est 2 d"],
      ["54", ""],
    ],
    dessin: { dizaines: { dizaines: 3, unites: 4, ajoutees: 2 } },
  },
  complementdizaine: {
    regarde: "Il manque des unités pour finir la dizaine.",
    dire: "Je *complète les unités à 10*.",
    etapes: [
      ["37 + … = 40", "le calcul"],
      ["7 + 3 = 10", "il manque 3 unités"],
      ["3", ""],
    ],
    dessin: { boites: { rouges: 7, bleus: 3 } },
  },
  compensation19: {
    regarde: "19 et 21 sont tout près de 20.",
    dire: "+ 19, c'est *+ 20 − 1* ; + 21, c'est *+ 20 + 1*.",
    etapes: [
      ["35 + 19", "le calcul"],
      ["35 + 20 = 55", "j'ajoute 20"],
      ["55 − 1", "j'enlève 1"],
      ["54", ""],
    ],
  },
  moities: {
    regarde: "Le nombre est pair : je peux le partager en deux.",
    dire: "Je coupe en *dizaines et unités*, puis je *partage chaque morceau en deux*.",
    etapes: [
      ["moitié de 46", "le calcul"],
      ["40 + 6", "je coupe"],
      ["20 + 3", "la moitié de chaque morceau"],
      ["23", ""],
    ],
  },
  complements100: {
    regarde: "Il manque un nombre pour faire 100.",
    dire: "Je vais d'abord *à la dizaine*, puis *à 100*.",
    etapes: [
      ["64 + … = 100", "le calcul"],
      ["64 + 6 = 70", "jusqu'à la dizaine"],
      ["70 + 30 = 100", "jusqu'à 100"],
      ["36", "6 + 30"],
    ],
  },
  table2: {
    regarde: "Je multiplie par 2.",
    dire: "Multiplier par 2, c'est prendre *le double*.",
    etapes: [
      ["7 × 2", "le calcul"],
      ["7 + 7", "le double de 7"],
      ["14", ""],
    ],
  },
  table3: {
    regarde: "Je multiplie par 3.",
    dire: "Multiplier par 3, c'est *le double, plus une fois* le nombre.",
    etapes: [
      ["6 × 3", "le calcul"],
      ["6 × 2 + 6", "le double, plus 6"],
      ["12 + 6", ""],
      ["18", ""],
    ],
  },
  table5: {
    regarde: "Je multiplie par 5.",
    dire: "Multiplier par 5, c'est *la moitié de × 10*.",
    etapes: [
      ["6 × 5", "le calcul"],
      ["6 × 10 = 60", "× 10"],
      ["60 ÷ 2", "la moitié"],
      ["30", ""],
    ],
  },
  table10: {
    regarde: "Je multiplie par 10.",
    dire: "Multiplier par 10, c'est compter *des dizaines*.",
    etapes: [
      ["7 × 10", "le calcul"],
      ["7 d", "7 dizaines"],
      ["70", ""],
    ],
  },
  tables: {
    regarde: "Je connais peut-être un résultat tout proche.",
    dire: "Je pars d'un *résultat connu*, puis j'ajoute ou j'enlève *une fois le nombre*.",
    etapes: [
      ["6 × 5", "le calcul"],
      ["5 × 5 = 25", "je le connais"],
      ["25 + 5", "une fois de plus"],
      ["30", ""],
    ],
  },
  fois10: {
    regarde: "Je multiplie par 10.",
    dire: "Chaque chiffre prend une valeur *dix fois plus grande* : les unités deviennent des dizaines.",
    etapes: [
      ["7 × 10", "le calcul"],
      ["7 d", "7 unités deviennent 7 dizaines"],
      ["70", ""],
    ],
  },
  fois4: {
    regarde: "Je multiplie par 4.",
    dire: "× 4, c'est *le double du double*.",
    etapes: [
      ["13 × 4", "le calcul"],
      ["13 × 2 = 26", "le double"],
      ["26 × 2", "encore le double"],
      ["52", ""],
    ],
  },
  fois8: {
    regarde: "Je multiplie par 8.",
    dire: "× 8, je *double trois fois*.",
    etapes: [
      ["7 × 8", "le calcul"],
      ["7 → 14 → 28", "deux doubles"],
      ["28 × 2", "le troisième"],
      ["56", ""],
    ],
  },
  fois5: {
    regarde: "Je multiplie par 5.",
    dire: "× 5, c'est *× 10, puis la moitié*.",
    etapes: [
      ["16 × 5", "le calcul"],
      ["16 × 10 = 160", "× 10"],
      ["160 ÷ 2", "la moitié"],
      ["80", ""],
    ],
  },
  distributivite: {
    regarde: "Le nombre est grand : je peux le couper en dizaines et unités.",
    dire: "Je *coupe* le grand nombre, je multiplie *chaque morceau*, puis j'*ajoute*.",
    etapes: [
      ["23 × 4", "le calcul"],
      ["20 × 4 + 3 × 4", "23, c'est 20 et 3"],
      ["80 + 12", ""],
      ["92", ""],
    ],
  },
  ecart: {
    regarde: "Les deux nombres sont proches.",
    dire: "Je cherche *combien il faut ajouter* au petit nombre pour arriver au grand.",
    etapes: [
      ["82 − 78", "le calcul"],
      ["78 + … = 82", "de 78 à 82"],
      ["4", ""],
    ],
    attention: "Je vérifie : 78 + 4 = 82.",
  },
  soustractionPassage: {
    regarde: "J'enlève plus d'unités qu'il n'y en a.",
    dire: "J'enlève d'abord *jusqu'à la dizaine*, puis *le reste*.",
    etapes: [
      ["52 − 7", "le calcul"],
      ["52 − 2 = 50", "jusqu'à la dizaine"],
      ["50 − 5", "7, c'est 2 et 5"],
      ["45", ""],
    ],
  },
  complements1000: {
    regarde: "Il manque un nombre pour faire 1 000.",
    dire: "Je complète *à la centaine*, puis *à 1 000*.",
    etapes: [
      ["650 + … = 1 000", "le calcul"],
      ["650 + 50 = 700", "jusqu'à la centaine"],
      ["700 + 300 = 1 000", "jusqu'à 1 000"],
      ["350", "50 + 300"],
    ],
  },
  fois25: {
    regarde: "Je multiplie par 25 : 4 fois 25 font 100.",
    dire: "Je *regroupe par 4* : 4 × 25 = 100.",
    etapes: [
      ["12 × 25", "le calcul"],
      ["3 × 4 × 25", "12, c'est 3 × 4"],
      ["3 × 100", ""],
      ["300", ""],
    ],
  },
  fractionUnite: {
    regarde: "Il manque des parts pour faire une unité.",
    dire: "Une unité, c'est *toutes les parts* ; je compte *celles qui manquent*.",
    etapes: [
      ["3/8 + … = 1", "le calcul"],
      ["8/8 − 3/8", "1, c'est 8 huitièmes"],
      ["5/8", ""],
    ],
  },
  decimalPlus: {
    regarde: "J'ajoute des dixièmes.",
    dire: "Je compte *en dixièmes* ; 10 dixièmes font *1 unité*.",
    etapes: [
      ["0,7 + 0,5", "le calcul"],
      ["7 + 5 = 12 dixièmes", "en dixièmes"],
      ["1,2", ""],
    ],
  },
  decimalComplement: {
    regarde: "Il manque un nombre pour faire 1.",
    dire: "Je compte *en centièmes* : *100 centièmes* font *1 unité*.",
    etapes: [
      ["0,35 + … = 1", "le calcul"],
      ["35 + 65 = 100 centièmes", "en centièmes"],
      ["0,65", ""],
    ],
  },
  decimalFois10: {
    regarde: "Je multiplie un nombre à virgule par 10.",
    dire: "La virgule ne bouge pas : les chiffres *glissent d'un rang vers la gauche*.",
    etapes: [
      ["2,35 × 10", "le calcul"],
      ["23,5", "chaque chiffre glisse d'un rang"],
    ],
  },
  /* procédures sans objectif dans la progression proposée : gardées pour un objectif à venir */
  moins9: {
    nom: "Soustraire 9",
    regarde: "9, c'est presque 10.",
    dire: "Pour soustraire 9, j'*enlève 10*, puis j'*ajoute 1*.",
    etapes: [
      ["52 − 9", "le calcul"],
      ["52 − 10 = 42", "j'enlève 10"],
      ["42 + 1", "j'ajoute 1"],
      ["43", ""],
    ],
  },
  fois9: {
    nom: "Multiplier par 9",
    regarde: "9, c'est 10 moins 1.",
    dire: "× 9, c'est *× 10, puis on retire une fois* le nombre.",
    etapes: [
      ["14 × 9", "le calcul"],
      ["140 − 14", "× 10, moins une fois 14"],
      ["126", ""],
    ],
  },
  fois11: {
    nom: "Multiplier par 11",
    regarde: "11, c'est 10 plus 1.",
    dire: "× 11, c'est *× 10, plus une fois* le nombre.",
    etapes: [
      ["14 × 11", "le calcul"],
      ["140 + 14", "× 10, plus une fois 14"],
      ["154", ""],
    ],
  },
  fois20: {
    nom: "Multiplier par 20",
    regarde: "20, c'est 2 × 10.",
    dire: "× 20, c'est *× 2, puis × 10*.",
    etapes: [
      ["13 × 20", "le calcul"],
      ["13 × 2 = 26", "× 2"],
      ["260", "× 10"],
    ],
  },
  fois50: {
    nom: "Multiplier par 50",
    regarde: "50, c'est la moitié de 100.",
    dire: "× 50, c'est *× 100, puis la moitié*.",
    etapes: [
      ["18 × 50", "le calcul"],
      ["18 × 100 = 1 800", "× 100"],
      ["900", "la moitié"],
    ],
  },
  diviser5: {
    nom: "Diviser par 5",
    regarde: "5, c'est la moitié de 10.",
    dire: "÷ 5, c'est *× 2, puis ÷ 10*.",
    etapes: [
      ["85 ÷ 5", "le calcul"],
      ["85 × 2 = 170", "× 2"],
      ["17", "÷ 10"],
    ],
  },
  diviser10: {
    nom: "Diviser par 10 et 100",
    regarde: "Je divise par 10 ou par 100.",
    dire: "÷ 10 : chaque chiffre *glisse d'un rang vers la droite* ; on peut obtenir un nombre décimal.",
    etapes: [
      ["47 ÷ 10", "le calcul"],
      ["4,7", "chaque chiffre glisse d'un rang"],
    ],
  },
  pourcentages: {
    nom: "Prendre 10 % et 50 %",
    regarde: "10 % et 50 % sont des parts faciles.",
    dire: "10 %, c'est *diviser par 10* ; 50 %, c'est *la moitié*.",
    etapes: [
      ["10 % de 80", "le calcul"],
      ["80 ÷ 10", "diviser par 10"],
      ["8", ""],
    ],
  },
};

/** Les procédures de la grande section, dites avec les doigts : elles remplacent les communes pour ce niveau.
 *  @type {Record<string, Procedure>} */
const PROCEDURES_GS = {
  petitplus: {
    regarde: "J'ajoute un petit nombre.",
    dire: "Je montre le premier nombre avec mes doigts, puis j'*avance de 1 en 1*.",
    etapes: [
      ["3 + 2", "le calcul"],
      ["3… 4, 5", "j'avance de 2"],
      ["5", ""],
    ],
    dessin: { boites: { rouges: 3, bleus: 2 } },
  },
  petitmoins: {
    regarde: "J'enlève un petit nombre.",
    dire: "Je montre le nombre avec mes doigts, puis je *baisse des doigts*.",
    etapes: [
      ["5 − 2", "le calcul"],
      ["5… 4, 3", "je baisse 2 doigts"],
      ["3", ""],
    ],
    dessin: { boites: { rouges: 5, retires: 2 } },
  },
  complements5: {
    regarde: "Il manque des doigts pour faire une main.",
    dire: "Je montre le nombre avec mes doigts ; je *compte ceux qui manquent* pour faire 5.",
    etapes: [
      ["3 + … = 5", "le calcul"],
      ["3 + 2 = 5", "il manque 2 doigts"],
      ["2", ""],
    ],
    dessin: { boites: { rouges: 3, bleus: 2 } },
  },
  complements10: {
    regarde: "Il manque des doigts pour faire mes deux mains.",
    dire: "Je montre le nombre avec mes doigts ; je *compte ceux qui manquent* pour faire 10.",
    etapes: [
      ["7 + … = 10", "le calcul"],
      ["7 + 3 = 10", "il manque 3 doigts"],
      ["3", ""],
    ],
    dessin: { boites: { rouges: 7, bleus: 3 } },
  },
  doubles: {
    regarde: "Les deux nombres sont pareils.",
    dire: "Le double : *autant de doigts* sur chaque main.",
    etapes: [
      ["3 + 3", "le calcul"],
      ["3 doigts et 3 doigts", ""],
      ["6", ""],
    ],
    dessin: { boites: { rouges: 3, bleus: 3 } },
  },
};

/** La procédure d'un objectif du rituel pour un niveau (celle de la grande section d'abord pour la GS), ou null.
 *  @param {string} id l'objectif (clé de RIT_CALCULS, ou d'une procédure sans objectif)
 *  @param {string} niveau GS, CP, CE1, CE2, CM1 ou CM2
 *  @returns {Procedure|null} { regarde, dire, etapes: [[calcul, mot]], attention, note, dessin, autre, nom } */
const procedureDe = (id, niveau) =>
  (niveau === "GS" && PROCEDURES_GS[id]) ||
  PROCEDURES[id] ||
  /** @type {Record<string, Procedure>} */ (PROCEDURES_BO)[id] ||
  null;

export { procedureDe };

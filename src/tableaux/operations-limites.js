/* OPÉRATIONS › ce qui peut se poser : une opération que Glacis ne sait pas montrer entière et juste est refusée, avec une phrase
   qui dit quoi changer.
   Couche : fonctions (tableaux/) ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune ; employé par operations.js avant de poser.
   Pourquoi ainsi : les bornes sont celles du programme du cycle 3 (B.O. du 17 avril 2025, CM2 : nombres jusqu'à 999 999 999,
     décimaux jusqu'aux millièmes). Au-delà, les rangs n'ont plus de nom et la grille ne se lit plus au tableau. */

/** @typedef {import("./operations.js").TypeOperation} TypeOperation */
/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */

const DECIMALES_AU_PLUS = 3,
  NOMBRE_TROP_GRAND = 1e9,
  PRODUIT_TROP_GRAND = 1e12; // calculé sans les virgules : douze chiffres, dont le dernier rang est « centaines de milliards »

/** La valeur d'un nombre posé (« 12,5 » est {valeur: 125, k: 1}). @param {Nombre} nombre */
const valeurDuNombre = nombre => nombre.valeur / 10 ** nombre.k;

/** Ce qui empêche une division, ou null. @param {Nombre} dividende @param {Nombre} diviseur @returns {?string} */
function refusDeLaDivision(dividende, diviseur) {
  if (diviseur.valeur % 10 ** diviseur.k)
    return "Le diviseur doit être un nombre entier (on divise un nombre décimal par un nombre entier).";
  if (!diviseur.valeur) return "On ne peut pas diviser par 0.";
  return dividende.valeur ? null : "Écrivez un nombre à diviser, plus grand que 0.";
}
/** Ce qui empêche de poser cette opération, en une phrase pour l'enseignant ; null si elle peut se poser.
 *  @param {TypeOperation} operation @param {Nombre} premier @param {Nombre} second @returns {?string} */
function raisonDeNePasPoser(operation, premier, second) {
  if (Math.max(premier.k, second.k) > DECIMALES_AU_PLUS)
    return "Écrivez au plus trois chiffres après la virgule : Glacis pose les nombres décimaux jusqu'aux millièmes.";
  if (Math.max(valeurDuNombre(premier), valeurDuNombre(second)) >= NOMBRE_TROP_GRAND)
    return "Écrivez des nombres plus petits qu'un milliard.";
  if (operation === "mul" && premier.valeur * second.valeur >= PRODUIT_TROP_GRAND)
    return "Le résultat serait trop long à poser : choisissez des nombres plus petits.";
  if ((operation === "cas" || operation === "comp") && valeurDuNombre(premier) < valeurDuNombre(second))
    return "Pour soustraire, le premier nombre doit être le plus grand.";
  return operation === "div" ? refusDeLaDivision(premier, second) : null;
}

export { valeurDuNombre, raisonDeNePasPoser };

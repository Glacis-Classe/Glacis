/* Noms du tableau de numération : rangs, classes, décimales, blocs du matériel et colonnes proposées par niveau.
   Couche : fonctions (outils/).
   Données : aucune (constantes).
   Accroches : aucune.
   Pourquoi ainsi : ces noms servent à la fois à la fenêtre (numeration.js), aux aides (numeration-aides.js) et au
   matériel (numeration-materiel.js) ; les mettre à part évite qu'un de ces modules importe un autre en retour. */
/** Noms des rangs d'un nombre entier, des unités (rang 0) aux centaines de milliards. */
const NUM_RANGS = [
  "unités",
  "dizaines",
  "centaines",
  "milliers",
  "dizaines de milliers",
  "centaines de milliers",
  "millions",
  "dizaines de millions",
  "centaines de millions",
  "milliards",
  "dizaines de milliards",
  "centaines de milliards",
];
/** Lettres des rangs du tableau (unités, dizaines, centaines, mille). */
const NUM_LETTRE = ["U", "D", "C", "M"];
/** Noms des classes du tableau de numération. */
const NUM_CLASSES = ["unités simples", "mille", "millions", "milliards"];
/** Noms des rangs décimaux (dixièmes, centièmes, millièmes). */
const NUM_DEC = ["dixièmes", "centièmes", "millièmes"];
/**
 * Blocs du matériel, par rang (0 : unités) : NUM_BLOC en forme courte, NUM_UN_BLOC avec « un » ou « une » ; au-delà de
 * NUM_PLEIN blocs, la colonne est dite pleine.
 */
const NUM_BLOC = ["cube", "barre", "plaque", "gros cube"],
  NUM_UN_BLOC = ["un cube", "une barre", "une plaque", "un gros cube"],
  NUM_PLEIN = 39;
/** Nom d'un rang précédé de « un » ou « une » (« une dizaine »).
 * @param {string} nom le nom du rang, au pluriel
 * @returns {string} */
const rangAvecArticle = nom => (/^mill/.test(nom) ? "un " : "une ") + rangAuSingulier(nom);
/** Met au singulier le nom d'un rang (« dizaines de milliers » devient « dizaine de milliers »).
 * @param {string} nom le nom du rang, au pluriel
 * @returns {string} */
const rangAuSingulier = nom => nom.replace(/^(\S+)s(?=\s|$)/, "$1"); // « dizaines de milliers » → « dizaine de milliers »
/** Colonnes proposées par niveau de classe : `ent` chiffres de la partie entière, `dec` décimales (modifiables avec − et +).
 *  @type {Record<string, {ent: number, dec: number}>} */
const NUM_NIV = {
  GS: { ent: 2, dec: 0 },
  CP: { ent: 2, dec: 0 },
  CE1: { ent: 3, dec: 0 },
  CE2: { ent: 5, dec: 0 },
  CM1: { ent: 6, dec: 2 },
  CM2: { ent: 9, dec: 3 },
};

export {
  NUM_RANGS,
  NUM_LETTRE,
  NUM_CLASSES,
  NUM_DEC,
  NUM_BLOC,
  NUM_UN_BLOC,
  NUM_PLEIN,
  rangAvecArticle,
  rangAuSingulier,
  NUM_NIV,
};

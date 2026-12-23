/* Tableau de conversion, familles d'unités : les longueurs, les masses, les contenances et « les trois », avec le nom
   et la puissance de dix de chaque colonne.
   Couche : fonctions (outils/), données. N'emploie rien ; employé par outils/conversion.js.
   Données : ne lit ni n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorties de conversion.js (qui garde la fenêtre, le tableau et la conversion) : ce sont des données,
     qu'on relit et complète sans toucher au tableau. */

/** Une famille d'unités : son nom, ses colonnes (le nom de l'unité et sa puissance de dix ; "" : colonne sans unité)
 *  et, pour « les trois », les noms des unités sur trois lignes.
 *  @typedef {{nom: string, colonnes: [string, number][], lignes?: string[][]}} FamilleDUnites */
/** @type {Record<string, FamilleDUnites>} */
const FAMILLES_D_UNITES = {
  long: {
    nom: "Longueurs",
    colonnes: [
      ["km", 3],
      ["hm", 2],
      ["dam", 1],
      ["m", 0],
      ["dm", -1],
      ["cm", -2],
      ["mm", -3],
    ],
  },
  masse: {
    nom: "Masses",
    colonnes: [
      ["t", 6],
      ["q", 5],
      ["", 4],
      ["kg", 3],
      ["hg", 2],
      ["dag", 1],
      ["g", 0],
      ["dg", -1],
      ["cg", -2],
      ["mg", -3],
    ],
  },
  cont: {
    nom: "Contenances",
    colonnes: [
      ["kL", 3],
      ["hL", 2],
      ["daL", 1],
      ["L", 0],
      ["dL", -1],
      ["cL", -2],
      ["mL", -3],
    ],
  },
  tout: {
    nom: "Les trois",
    colonnes: [
      ["kilo", 3],
      ["hecto", 2],
      ["déca", 1],
      ["unité", 0],
      ["déci", -1],
      ["centi", -2],
      ["milli", -3],
    ],
    lignes: [
      ["km", "hm", "dam", "m", "dm", "cm", "mm"],
      ["kg", "hg", "dag", "g", "dg", "cg", "mg"],
      ["kL", "hL", "daL", "L", "dL", "cL", "mL"],
    ],
  },
};

export { FAMILLES_D_UNITES };

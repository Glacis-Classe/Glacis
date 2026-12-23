/* PRÉPARER › PLAN DE CLASSE, les dispositions : où poser tableau, porte, tables et îlots pour chaque modèle de salle.
   Couche : fonctions (preparer/). Sorti de plan-de-classe.js sans rien changer.
   Données : ne lit ni n'écrit rien : rend la liste des meubles d'un modèle.
   Accroches : aucune. */
import { PL_MEUBLES } from "./plan-de-classe-donnees.js";

/** @typedef {import("./plan-de-classe-donnees.js").MeubleDuPlan} MeubleDuPlan */

/** Les meubles d'une salle pour un modèle de disposition (tableau en haut). @param {string} type le modèle
 *  @param {{ largeur: number, profondeur: number }} salle @param {number} n le nombre d'élèves à placer
 *  @param {() => string} nouvelIdentifiant @returns {MeubleDuPlan[]} */
function dispositionDuModele(type, salle, n, nouvelIdentifiant) {
  /** @type {MeubleDuPlan[]} */
  const meubles = [];
  /** Ajoute un meuble à la liste (type, position, rotation, réglages en plus).
   *  @param {string} type @param {number} x @param {number} y @param {number} [rotation] @param {object} [extra] */
  const ajout = (type, x, y, rotation = 0, extra = {}) =>
    meubles.push({
      id: nouvelIdentifiant(),
      type,
      x: Math.round(x),
      y: Math.round(y),
      rotation: rotation,
      places: Array(PL_MEUBLES[type].places.length).fill(null),
      ...extra,
    });
  ajout("tableau", salle.largeur / 2, 12);
  ajout("bureau", salle.largeur - 130, 85);
  ajout("porte", salle.largeur - 7, salle.profondeur - 90, 90);
  ajout("fenetre", 6, salle.profondeur / 2, 90);
  /** Pose une grille de meubles du même type, et rend le nombre de rangs.
   *  @param {string} type @param {number} nombre @param {number} ecartX @param {number} ecartY @param {number} [departY] */
  const grille = (type, nombre, ecartX, ecartY, departY = 200) => {
    const gabarit = PL_MEUBLES[type],
      colonnes = Math.max(1, Math.floor((salle.largeur - 120) / (gabarit.w + ecartX))),
      rangs = Math.ceil(nombre / colonnes),
      departX = (salle.largeur - colonnes * gabarit.w - (colonnes - 1) * ecartX) / 2 + gabarit.w / 2;
    for (let k = 0; k < nombre; k++) {
      const colonne = k % colonnes,
        rangee = Math.floor(k / colonnes);
      ajout(type, departX + colonne * (gabarit.w + ecartX), departY + rangee * (gabarit.h + ecartY));
    }
    return rangs;
  };
  if (type === "doubles") grille("double", Math.ceil(n / 2), 60, 75);
  else if (type === "simples") grille("simple", n, 45, 65);
  else if (type === "ilots") grille("ilot4", Math.ceil(n / 4), 110, 100, 230);
  // évaluation : six colonnes, jusqu'à 24 élèves tiennent dans la salle de 9 m × 7 m
  else if (type === "evaluation") grille("simple", n, 60, 85, 190);
  else if (type === "u") {
    const nombre = Math.ceil(n / 2),
      cote = Math.max(1, Math.floor(nombre / 3)),
      bas = nombre - 2 * cote,
      gabarit = PL_MEUBLES.double;
    for (let k = 0; k < cote; k++) {
      ajout("double", 90, 230 + k * (gabarit.w + 10), 90);
      ajout("double", salle.largeur - 90, 230 + k * (gabarit.w + 10), 270);
    }
    const basY = 230 + cote * (gabarit.w + 10) + 40,
      departX = (salle.largeur - bas * gabarit.w - (bas - 1) * 10) / 2 + gabarit.w / 2;
    for (let k = 0; k < bas; k++)
      ajout("double", departX + k * (gabarit.w + 10), Math.min(basY, salle.profondeur - 60), 0);
  } else if (type === "ateliers") {
    const nombre = Math.ceil(n / 4),
      position = [
        [0.25, 0.38],
        [0.5, 0.38],
        [0.75, 0.38],
        [0.25, 0.68],
        [0.5, 0.68],
        [0.75, 0.68],
      ];
    for (let k = 0; k < nombre; k++) {
      const [abscisse, ordonnee] = position[k % position.length];
      ajout("ilot4", abscisse * salle.largeur, ordonnee * salle.profondeur + Math.floor(k / position.length) * 40);
    }
    ajout("coin", 150, salle.profondeur - 110, 0, { label: "Coin regroupement" });
    ajout("meuble", salle.largeur / 2, salle.profondeur - 30, 0, { label: "Bibliothèque" });
  }
  return meubles;
}

export { dispositionDuModele };

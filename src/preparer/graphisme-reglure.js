/* PRÉPARER › GRAPHISME, la réglure : le lignage d'une bande en SVG (Seyès et ses interlignes colorés, carreaux, lignes de
   maternelle).
   Couche : fonctions (preparer/). Sorti de graphisme.js pour tenir le plafond de taille de ce fichier
     (docs/REGLES_DU_CODE.md § 2).
   Données : aucune ; dessine le lignage qu'on lui donne.
   Accroches : aucune. */
import { COULEURS_SEYES_PREPARER, COULEURS_ZONES_SEYES } from "./preparer-couleurs.js";

/** @typedef {import("./graphisme.js").Lignage} Lignage */

/** Les couleurs des lignages qui ne sont pas du Seyès : carreaux et lignes de maternelle. */
const COULEURS_REGLURE = Object.freeze({
  carreaux: "#b9cbe0",
  ligneDeBaseMaternelle: "#7d93ad",
  ligneMediane: "#a9b9cc",
});

/** Le lignage d'une bande (largeur × hauteur, en mm), en morceaux de SVG.
 *  @param {Lignage} lignage @param {number} largeurBande @param {number} hauteurBande @param {boolean} [zones] @returns {string} */
function dessinDeLaReglure(lignage, largeurBande, hauteurBande, zones) {
  const unite = lignage.unite,
    /** @type {string[]} */
    dessin = [];
  if (lignage.type === "seyes") {
    if (zones)
      for (let j = 0; j * unite < hauteurBande - 0.01; j++) {
        const teinte = COULEURS_ZONES_SEYES[(j + 1) % 4];
        dessin.push(`<rect x="0" y="${j * unite}" width="${largeurBande}" height="${unite}" fill="${teinte}"/>`);
      }
    for (let x = 0; x <= largeurBande + 0.01; x += 4 * unite)
      dessin.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${hauteurBande}" stroke="${COULEURS_SEYES_PREPARER.interligne}" stroke-width=".13"/>`
      );
    for (let j = 0; j * unite <= hauteurBande + 0.01; j++)
      dessin.push(
        `<line x1="0" y1="${j * unite}" x2="${largeurBande}" y2="${j * unite}\
" stroke="${j % 4 === 0 ? COULEURS_SEYES_PREPARER.ligneForte : COULEURS_SEYES_PREPARER.interligne}" stroke-width="${j % 4 === 0 ? 0.26 : 0.13}"/>`
      );
  } else if (lignage.type === "carreaux") {
    for (let x = 0; x <= largeurBande + 0.01; x += unite)
      dessin.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${hauteurBande}" stroke="${COULEURS_REGLURE.carreaux}" stroke-width=".15"/>`
      );
    for (let y = 0; y <= hauteurBande + 0.01; y += unite)
      dessin.push(
        `<line x1="0" y1="${y}" x2="${largeurBande}" y2="${y}" stroke="${COULEURS_REGLURE.carreaux}" stroke-width=".15"/>`
      );
  } else if (lignage.type === "mat") {
    for (let y = unite * 0.5; y <= hauteurBande + 0.01; y += unite) {
      dessin.push(
        `<line x1="0" y1="${y}" x2="${largeurBande}" y2="${y}" stroke="${COULEURS_REGLURE.ligneDeBaseMaternelle}" stroke-width=".35"/>`
      );
      if (y + unite / 2 < hauteurBande)
        dessin.push(
          `<line x1="0" y1="${y + unite / 2}" x2="${largeurBande}" y2="${y + unite / 2}" stroke="${COULEURS_REGLURE.ligneMediane}" stroke-width=".25" stroke-dasharray="1.5 1.2"/>`
        );
    }
  }
  return dessin.join("");
}

export { dessinDeLaReglure };

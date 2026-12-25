/* =====================================================================
   TUILES MATES du dock des Tableaux et des boutons d'enregistrement : pictogramme blanc de la bibliothèque (ICONES)
   sur une tuile de couleur. Les icônes des outils et des fonctions sont dessinées une à une dans
   coeur/icones-illustrees.js (ICONES_ILLUSTREES, tuileIllustree) depuis le 14 novembre 2026.
   =====================================================================
   Couche : socle (coeur/). Emploie les icônes, page.js (html`…`) et coeur-couleurs.js ; employé par les outils, Explorer et le dock.
   Données : aucune.
   Accroches : aucune. */
import { COULEURS_COMMUNES } from "./coeur-couleurs.js";
import { dessinDePictogramme } from "./icones.js";
import { html } from "./page.js";

/** Les couleurs des tuiles du dock qui ne sont pas des teintes communes. */
const COULEURS_TUILES_DOCK = Object.freeze({
  rouge: "#d64545",
  violet: "#7a5bc0",
  orange: "#e07a26",
  ardoise: "#5a6470",
  rose: "#d1497b",
  jaune: "#d9a400",
  bleuNuit: "#1f4e8c",
  framboise: "#c7486c",
  grisCrayon: "#73726e",
  ocre: "#c08420",
  turquoise: "#0f8a8a",
  brun: "#8a6d3b",
});

/** Une tuile mate : deux couleurs et le dessin SVG du pictogramme. @typedef {{couleurs: string[], dessin: MorceauHtml}} TuileMate */
/** une tuile mate : couleur + pictogramme. @param {TuileMate} tuile @returns {MorceauHtml} */
function tuileOutil(tuile) {
  return html`<span class="dessinOutil tuileDOutil" style="--g1:${tuile.couleurs[0]};--g2:${tuile.couleurs[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${tuile.dessin}</svg></span>`;
}
/** icônes du dock des tableaux : mêmes tracés que la bibliothèque (ICONES), sur une tuile mate de couleur ;
   pointeur rouge, cache violet, dessin orange, enregistrement bleu ; palette de dessin au trait */
const DOCK_ICONES = (() => {
  const tuile = (/** @type {string} */ k, /** @type {string} */ couleurTuile) => ({
    couleurs: [couleurTuile, couleurTuile],
    dessin: html`<g fill="none" stroke="${COULEURS_COMMUNES.tracePictogramme}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dessinDePictogramme(k)}</g>`,
  });
  const ligneIcone = (/** @type {string} */ k) =>
    html`<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${dessinDePictogramme(k)}</g>`;
  return {
    pointeur: tuile("pointeur", COULEURS_TUILES_DOCK.rouge),
    cache: tuile("cache", COULEURS_TUILES_DOCK.violet),
    dessin: tuile("crayon", COULEURS_TUILES_DOCK.orange),
    enregistrer: tuile("enregistrer", COULEURS_COMMUNES.bleu),
    imprimer: tuile("imprimer", COULEURS_TUILES_DOCK.ardoise),
    reunir: tuile("reunir", COULEURS_TUILES_DOCK.turquoise),
    paquet: tuile("paquet", COULEURS_COMMUNES.vert),
    casser: tuile("casser", COULEURS_TUILES_DOCK.orange),
    colorier: tuile("pinceau", COULEURS_TUILES_DOCK.rose),
    selection: tuile("selection", COULEURS_COMMUNES.bleu),
    surligneur: tuile("surligner", COULEURS_TUILES_DOCK.jaune),
    regle: tuile("regle", COULEURS_TUILES_DOCK.bleuNuit),
    remplir: tuile("pinceau", COULEURS_COMMUNES.vert),
    gommeL: tuile("gomme", COULEURS_TUILES_DOCK.framboise),
    crayonPapier: tuile("crayon", COULEURS_TUILES_DOCK.grisCrayon),
    figure: tuile("figures", COULEURS_TUILES_DOCK.ocre),
    equerre: tuile("equerre", COULEURS_COMMUNES.vert),
    compas: tuile("compas", COULEURS_COMMUNES.violet),
    bulle: tuile("lignages", COULEURS_TUILES_DOCK.bleuNuit),
    banque: tuile("image", COULEURS_COMMUNES.vert),
    fleche: tuile("flecheTrace", COULEURS_TUILES_DOCK.orange),
    /* mode TBI/ENI : écrire, effacer l'encre, toucher ce qui est dessous (coeur/encre.js) */
    encreEcrire: tuile("stylo", COULEURS_TUILES_DOCK.turquoise),
    encreGomme: tuile("gomme", COULEURS_TUILES_DOCK.ardoise),
    encreMain: tuile("main", COULEURS_TUILES_DOCK.brun),
    main: ligneIcone("curseur"),
    stylo: ligneIcone("crayon"),
    gomme: ligneIcone("gomme"),
    annuler: ligneIcone("annuler"),
    effacer: ligneIcone("corbeille"),
  };
})();

export { tuileOutil, DOCK_ICONES };

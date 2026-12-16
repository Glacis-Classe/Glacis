/* =====================================================================
   TUILES MATES du dock des Tableaux et des boutons d'enregistrement : pictogramme blanc de la bibliothèque (IC)
   sur une tuile de couleur. Les icônes des outils et des fonctions sont dessinées une à une dans
   coeur/icones-illustrees.js (ICONES_ILLUSTREES, tuileIllustree) depuis le 14 novembre 2026.
   =====================================================================
   Couche : socle (coeur/). Emploie les icônes ; employé par les outils, Explorer et le dock.
   Données : aucune.
   Accroches : aucune. */
import { ICONES } from "./icones.js";

/** une tuile mate : couleur + pictogramme. @param {{c: string[], g: string}} dessin deux couleurs, tracé SVG */
function tuileOutil(dessin) {
  return `<span class="dessinOutil outTuile" style="--g1:${dessin.c[0]};--g2:${dessin.c[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${dessin.g}</svg></span>`;
}
/** icônes du dock des tableaux : mêmes tracés que la bibliothèque (IC), sur une tuile mate de couleur ;
   pointeur rouge, cache violet, dessin orange, enregistrement bleu ; palette de dessin au trait */
const DOCK_ICONES = (() => {
  const tuile = (/** @type {string} */ k, /** @type {string} */ couleurTuile) => ({
    c: [couleurTuile, couleurTuile],
    g: `<g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</g>`,
  });
  const ligneIcone = (/** @type {string} */ k) =>
    `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</g>`;
  return {
    pointeur: tuile("pointeur", "#d64545"),
    cache: tuile("cache", "#7a5bc0"),
    dessin: tuile("crayon", "#e07a26"),
    enregistrer: tuile("enregistrer", "#2f6fd6"),
    imprimer: tuile("imprimer", "#5a6470"),
    paquet: tuile("paquet", "#2a8f51"),
    casser: tuile("casser", "#e07a26"),
    colorier: tuile("pinceau", "#d1497b"),
    selection: tuile("selection", "#2f6fd6"),
    surligneur: tuile("surligner", "#d9a400"),
    regle: tuile("regle", "#1f4e8c"),
    remplir: tuile("pinceau", "#2a8f51"),
    gommeL: tuile("gomme", "#c7486c"),
    crayonPapier: tuile("crayon", "#73726e"),
    figure: tuile("figures", "#c08420"),
    equerre: tuile("equerre", "#2a8f51"),
    compas: tuile("compas", "#7048c2"),
    bulle: tuile("lignages", "#1f4e8c"),
    banque: tuile("image", "#2a8f51"),
    fleche: tuile("flecheTrace", "#e07a26"),
    /* mode TBI/ENI : écrire, effacer l'encre, toucher ce qui est dessous (coeur/encre.js) */
    encreEcrire: tuile("stylo", "#0f8a8a"),
    encreGomme: tuile("gomme", "#5a6470"),
    encreMain: tuile("main", "#8a6d3b"),
    main: ligneIcone("curseur"),
    stylo: ligneIcone("crayon"),
    gomme: ligneIcone("gomme"),
    annuler: ligneIcone("annuler"),
    effacer: ligneIcone("corbeille"),
  };
})();

export { tuileOutil, DOCK_ICONES };

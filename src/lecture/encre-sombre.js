/* Encre sombre : une écriture assez foncée pour recevoir les couleurs des syllabes, un fond trop foncé pour elles, et la
   police qui n'écrit pas de lettres.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-signes.js, document-colorie.js, word-encres.js, word-tableaux.js, word-formes.js et odt-encres.js.
   Pourquoi ainsi : la même limite dit qu'une encre se lit sur du papier blanc et qu'un fond est trop foncé ou trop vif
     pour des lettres rouges et bleues ; elle sert aux PDF comme aux documents Word et LibreOffice. Une encre qui se lit
     bien (noire, grise comme les consignes d'une fiche, rouge ou bleue comme ses titres) prend les couleurs des
     syllabes. Un titre blanc sur un bandeau, un gris pâle de bas de page ou un jaune gardent la leur. Avec une police
     de pictogrammes (Wingdings…), les « lettres » du fichier sont des dessins : un « J » y est un visage qui sourit. */

/** Une couleur : rouge, vert, bleu, de 0 à 1. @typedef {[number, number, number]} Rvb */

const LIMITE_SOMBRE = 0.55;
const POLICE_DE_PICTOGRAMMES = /wingdings|webdings|dingbats|marlett|^symbol$|opensymbol|segoe ui (?:emoji|symbol)/i;

/** La clarté vue par l'œil, de 0 à 1. @param {Rvb} couleur */
const clarte = ([rouge, vert, bleu]) => 0.299 * rouge + 0.587 * vert + 0.114 * bleu;

/** Vrai pour une écriture noire ou foncée. @param {Rvb} couleur */
const estSombre = couleur => clarte(couleur) < LIMITE_SOMBRE;

/** Une couleur écrite « rrggbb » ou « #rrggbb » ; null si ce n'en est pas une. @param {string} couleur @returns {?Rvb} */
function couleurEcrite(couleur) {
  const trouve = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(couleur);
  if (!trouve) return null;
  const [rouge, vert, bleu] = trouve.slice(1).map(part => parseInt(part, 16) / 255);
  return [rouge, vert, bleu];
}

/** Vrai pour une écriture foncée, d'après sa couleur écrite. @param {string} couleur @returns {boolean} */
function estSombreEcrite(couleur) {
  const rvb = couleurEcrite(couleur);
  return rvb !== null && estSombre(rvb);
}

/** Vrai pour un fond trop foncé, ou trop vif, pour que des lettres en couleur s'y lisent.
 *  @param {string} couleur @returns {boolean} */
function estFondSombre(couleur) {
  const rvb = couleurEcrite(couleur);
  return rvb !== null && clarte(rvb) < LIMITE_SOMBRE;
}

/** La clarté d'une couleur écrite, de 0 à 1. @param {string} couleur */
const clarteEcrite = couleur => clarte(couleurEcrite(couleur) ?? [1, 1, 1]);

/** Vrai pour une police qui dessine des pictogrammes à la place des lettres. @param {?string} police */
const estPoliceDePictogrammes = police => POLICE_DE_PICTOGRAMMES.test(police ?? "");

export { estSombre, estSombreEcrite, estFondSombre, clarteEcrite, estPoliceDePictogrammes };

/* Encre sombre : une écriture assez foncée pour recevoir les couleurs des syllabes, un fond trop foncé pour elles, et la
   police qui n'écrit pas de lettres.
   Couche : fonctions (lecture/). N'emploie rien.
   Données : aucune.
   Accroches : aucune ; employé par pdf-signes.js, word-encres.js, word-tableaux.js, word-formes.js et odt-encres.js.
   Pourquoi ainsi : un fond est jugé plus sévèrement qu'une encre : sur un orange ou un bleu moyen, le noir se lit, des
     lettres rouges et bleues non. Un titre blanc sur un bandeau ou un texte pâle garde sa couleur, dans un PDF comme dans un document
     Word ou LibreOffice : la même limite sert aux trois. Une encre foncée (noire, mais aussi bleue ou rouge vif) prend
     les couleurs des syllabes. Avec une police de pictogrammes (Wingdings…), les « lettres » du fichier sont des dessins :
     un « J » y est un visage qui sourit. */

/** Une couleur : rouge, vert, bleu, de 0 à 1. @typedef {[number, number, number]} Rvb */

const LIMITE_SOMBRE = 0.38,
  LIMITE_DU_FOND = 0.55;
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
  return rvb !== null && clarte(rvb) < LIMITE_DU_FOND;
}

/** Vrai pour une police qui dessine des pictogrammes à la place des lettres. @param {?string} police */
const estPoliceDePictogrammes = police => POLICE_DE_PICTOGRAMMES.test(police ?? "");

export { estSombre, estSombreEcrite, estFondSombre, estPoliceDePictogrammes };

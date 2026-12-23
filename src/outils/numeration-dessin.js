/* Numération, dessin du matériel : les plaques, barres et cubes (unités, dizaines, centaines, milliers) en SVG.
   Couche : fonctions (outils/). Emploie coeur/coeur-couleurs.js ; employé par numeration-materiel.js (le mode Matériel du tableau de
     numération) et par fleur-dessins.js (la fleur des nombres, les aides du tableau de numération).
   Données : aucune : un rang et un nombre de blocs en entrée, du SVG en sortie.
   Accroches : aucune.
   Pourquoi ainsi : à part de numeration-materiel.js : la fleur des nombres traçait le matériel par
     Numeration.dessin, ce qui faisait une boucle numeration.js → numeration-aides.js → fleur-dessins.js → numeration.js. */

import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";

/** Les deux couleurs (fond, trait) des blocs de chaque rang, dans l'ordre : unités, dizaines, centaines, milliers. */
const NUM_COUL = /** @type {[string, string][]} */ ([
  ["#cfe0fb", COULEURS_COMMUNES.bleu],
  ["#fbd0d0", COULEURS_COMMUNES.rouge],
  ["#c8ecd5", "#1d8a4b"],
  ["#e4d6fb", COULEURS_COMMUNES.violet],
]);
/** Le dessin de n blocs d'un rang (0 unités, 1 barres de dix, 2 plaques de cent, 3 cubes de mille), rangés par paquets.
 * @param {number} rang le rang @param {number} n le nombre de blocs
 * @returns {{largeur: number, hauteur: number, blocs: string}} sa taille (unités SVG) et le SVG des blocs (un <g data-bloc-numero> par bloc) */
function dessinBlocs(rang, n) {
  const [fond, trait] = NUM_COUL[rang];
  let dessin = "",
    largeur = 0,
    hauteur = 0;
  // chaque bloc est un groupe « data-bloc-numero » numéroté, pour qu'on puisse le retrouver
  for (let i = 0; i < n; i++) {
    let x = 0,
      y = 0;
    dessin += `<g data-bloc-numero="${i}">`;
    // unités : des carrés, cinq par rangée, avec un petit espace de plus tous les dix
    if (rang === 0) {
      const groupe = Math.floor(i / 10);
      x = (i % 5) * 18;
      y = Math.floor(i / 5) * 18 + groupe * 8;
      dessin += `<rect x="${x}" y="${y}" width="14" height="14" rx="2" fill="${fond}" stroke="${trait}" stroke-width="1.6"/>`;
      largeur = Math.max(largeur, x + 14);
      hauteur = Math.max(hauteur, y + 14);
      // dizaines : des barres graduées en dix, dix par rangée en deux groupes de cinq
    } else if (rang === 1) {
      x = (i % 10) * 14 + (i % 10 >= 5 ? 6 : 0);
      y = Math.floor(i / 10) * 100;
      dessin += `<rect x="${x}" y="${y}" width="10" height="90" fill="${fond}" stroke="${trait}" stroke-width="1.6"/>`;
      for (let graduation = 1; graduation < 10; graduation++)
        dessin += `<line x1="${x}" x2="${x + 10}" y1="${y + graduation * 9}" y2="${y + graduation * 9}" stroke="${trait}" stroke-width=".8"/>`;
      largeur = Math.max(largeur, x + 10);
      hauteur = Math.max(hauteur, y + 90);
      // centaines : des plaques de 10 par 10, empilées par dix en se décalant, deux piles par rangée
    } else if (rang === 2) {
      const pile = Math.floor(i / 10),
        place = i % 10;
      x = (pile % 2) * 160 + place * 6;
      y = Math.floor(pile / 2) * 190 + place * 9;
      dessin +=
        `<rect x="${x}" y="${y}" width="90" height="90" fill="${fond}" stroke="${trait}" stroke-width="1.8"/>` +
        `<path d="${Array.from({ length: 9 }, (_, graduation) => `M${x + (graduation + 1) * 9} ${y}v90M${x} ${y + (graduation + 1) * 9}h90`).join("")}" stroke="${trait}" stroke-width=".6"/>`;
      largeur = Math.max(largeur, x + 90);
      hauteur = Math.max(hauteur, y + 90);
    } else {
      // milliers : des cubes en perspective, deux par rangée
      x = (i % 2) * 96;
      y = Math.floor(i / 2) * 96;
      const cote = 66,
        profondeur = 16;
      dessin +=
        `<path d="M${x} ${y + profondeur}h${cote}v${cote}h-${cote}z" fill="${fond}" stroke="${trait}" stroke-width="1.8"/>` +
        `<path d="M${x} ${y + profondeur}l${profondeur} -${profondeur}h${cote}l-${profondeur} ${profondeur}z" fill="${fond}" stroke="${trait}" stroke-width="1.5" opacity=".8"/>` +
        `<path d="M${x + cote} ${y + profondeur}l${profondeur} -${profondeur}v${cote}l-${profondeur} ${profondeur}z" fill="${fond}" stroke="${trait}" stroke-width="1.5" opacity=".65"/>`;
      largeur = Math.max(largeur, x + cote + profondeur);
      hauteur = Math.max(hauteur, y + cote + profondeur);
    }
    dessin += "</g>";
  }
  return { largeur, hauteur, blocs: dessin };
}

export { NUM_COUL, dessinBlocs };

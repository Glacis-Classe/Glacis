/* WIDGETS « CULTURE ET DÉCOUVERTE », les OUTILS COMMUNS : un nombre tiré d'un texte (le même résultat le même jour),
   le niveau et le cycle de la classe, la typographie française (espaces insécables), la pastille du niveau, les
   chiffres romains.
   Couche : fonctions (journee/), widgets. Employés par les widgets Ce jour-là, Où est-ce ? et Œuvre du jour
     (widgets-culture.js, widgets-oeuvre.js) ; emploient les rituels (ritNiveau) et le socle.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : des fonctions sans état, partagées par les modules des widgets de culture ; à part, elles gardent
     widgets-culture.js sous les 400 lignes de code (décembre 2026) sans boucle entre ses modules. */

import { html } from "../coeur/page.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import { ritNiveau } from "../rituels/rituels-multi-niveaux.js";

/** Calcule un nombre à partir d'un texte (pour tirer toujours le même résultat le même jour). @param {string} texte */
const wgCultHash = texte => {
  let h = 5381;
  for (const caractere of texte) h = (h * 33 + caractere.charCodeAt(0)) >>> 0;
  return h;
};
/** Le rang du niveau de la classe : 0 GS … 5 CM2. */
const wgCultNiv = () => Math.max(0, NIVEAUX.indexOf(ritNiveau()));
/** Le cycle de la classe : 0 GS-CP, 1 CE1-CE2, 2 CM1-CM2. */
const wgCultCycle = () => {
  const i = wgCultNiv();
  if (i <= 1) return 0;
  return i <= 3 ? 1 : 2;
};
/** Typographie française : pas de retour à la ligne après « ni avant », :, ?, !. @param {unknown} texte */
const wgCultTypo = texte =>
  String(texte)
    .replace(/« /g, "«\u00a0")
    .replace(/ (»|:|\?|!|;)/g, "\u00a0$1");
/** La pastille du niveau de la classe. */
const wgCultBadge = () =>
  html`<span class="niveauDeWidget" title="Niveau de la classe (onglet Rituels)">${ritNiveau()}</span>`;
/** Écrit un nombre en chiffres romains. @param {number} n */
const wgCultRomain = n =>
  /** @type {Array<[number, string]>} */ ([
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ]).reduce((somme, [valeur, reste]) => {
    while (n >= valeur) {
      somme += reste;
      n -= valeur;
    }
    return somme;
  }, "");

export { wgCultHash, wgCultNiv, wgCultCycle, wgCultTypo, wgCultBadge, wgCultRomain };

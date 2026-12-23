/* Imagier de l'Atelier : les dessins au trait pour les fiches de lecture (sons, mots), de sciences, d'EMC, d'anglais.
   Imagier.svg(nom, {enNoirEtBlanc}) rend le dessin (sans couleurs : à colorier) ; Imagier.trouver(mot) trouve le dessin d'un mot.
   Couche : fonctions (atelier/). Emploie imagier-donnees.js (les dessins et leurs couleurs).
   Données : aucune lue ni écrite : les dessins sont des données fixes.
   Accroches : aucune. */

import { COULEURS_IMAGIER, IMAGIER_LISTE } from "./imagier-donnees.js";

/* les dessins de l'imagier et ce qu'on en fait : trouver le dessin d'un mot, le servir en SVG (en couleurs ou à colorier) */
/** L'imagier : les dessins au trait (clés, catégories), la recherche du dessin d'un mot (`trouver`) et le SVG d'un dessin
 *  (`svg`, avec ou sans couleurs). */
const Imagier = {
  DESSINS: Object.fromEntries(IMAGIER_LISTE.map(([cle, nom, cat, dessin]) => [cle, { nom, cat, dessin: dessin }])),
  CATS: [...new Set(IMAGIER_LISTE.map(entree => entree[2]))],
  liste: () => IMAGIER_LISTE.map(entree => entree[0]),
  /** Met un mot en minuscules sans accents, pour le comparer. */
  norm: (/** @type {string} */ texte) =>
    String(texte || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/œ/g, "oe")
      .replace(/^(les?|la|l'|un|une|des)\s+/, "")
      .trim(),
  /* le dessin d'un mot (« le chat », « Vélo », « œuf ») : sa clé, ou null */
  trouver(/** @type {string} */ mot) {
    const motNormal = Imagier.norm(mot);
    if (Imagier.DESSINS[motNormal]) return motNormal;
    for (const [k, image] of Object.entries(Imagier.DESSINS))
      if (
        Imagier.norm(image.nom) === motNormal ||
        Imagier.norm(image.nom) + "s" === motNormal ||
        Imagier.norm(image.nom) === motNormal + "s"
      )
        return k;
    return null;
  },
  /* sans couleurs (à colorier) : tout remplissage de couleur devient blanc, le trait reste */
  encre: (/** @type {string} */ dessin) => {
    const trait = COULEURS_IMAGIER.trait.slice(1); // sans le « # », que les deux motifs écrivent déjà
    return dessin
      .replace(
        new RegExp(`fill="#(?!${trait}|fff\\b|ffffff)[0-9a-fA-F]{3,6}"`, "g"),
        `fill="${COULEURS_IMAGIER.blanc}"`
      )
      .replace(new RegExp(`stroke="#(?!${trait})[0-9a-fA-F]{3,6}"`, "g"), `stroke="${COULEURS_IMAGIER.trait}"`);
  },
  /** Donne le dessin SVG d'une image de l'imagier. */
  svg(/** @type {string} */ nom, { enNoirEtBlanc: noirEtBlanc = false } = {}) {
    const x = Imagier.DESSINS[nom];
    if (!x) return "";
    return `<g fill="none" stroke="${COULEURS_IMAGIER.trait}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${noirEtBlanc ? Imagier.encre(x.dessin) : x.dessin}</g>`;
  },
};

export { Imagier };

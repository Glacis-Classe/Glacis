/* Imagier de l'Atelier : les dessins au trait pour les fiches de lecture (sons, mots), de sciences, d'EMC, d'anglais.
   Imagier.svg(nom, {enNoirEtBlanc}) rend le dessin (sans couleurs : à colorier) ; Imagier.trouver(mot) trouve le dessin d'un mot.
   Couche : fonctions (atelier/). Emploie imagier-donnees.js (les dessins).
   Données : aucune lue ni écrite : les dessins sont des données fixes.
   Accroches : aucune. */

import { IMAGIER_LISTE, IMAGIER_TRAIT } from "./imagier-donnees.js";

/* les dessins de l'imagier et ce qu'on en fait : trouver le dessin d'un mot, le servir en SVG (en couleurs ou à colorier) */
/** L'imagier : les dessins au trait (clés, catégories), la recherche du dessin d'un mot (`trouver`) et le SVG d'un dessin
 *  (`svg`, avec ou sans couleurs). */
const Imagier = {
  DESSINS: Object.fromEntries(IMAGIER_LISTE.map(([cle, nom, cat, dessin]) => [cle, { nom, cat, dessin: dessin }])),
  CATS: [...new Set(IMAGIER_LISTE.map(entree => entree[2]))],
  liste: () => IMAGIER_LISTE.map(entree => entree[0]),
  /** Met un mot en minuscules sans accents, pour le comparer. */
  norm: texte =>
    String(texte || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/œ/g, "oe")
      .replace(/^(les?|la|l'|un|une|des)\s+/, "")
      .trim(),
  /* le dessin d'un mot (« le chat », « Vélo », « œuf ») : sa clé, ou null */
  trouver(mot) {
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
  encre: dessin =>
    dessin
      .replace(/fill="#(?!2b2b2b|fff\b|ffffff)[0-9a-fA-F]{3,6}"/g, 'fill="#fff"')
      .replace(/stroke="#(?!2b2b2b)[0-9a-fA-F]{3,6}"/g, `stroke="${IMAGIER_TRAIT}"`),
  /** Donne le dessin SVG d'une image de l'imagier. */
  svg(nom, { enNoirEtBlanc: noirEtBlanc = false } = {}) {
    const x = Imagier.DESSINS[nom];
    if (!x) return "";
    return `<g fill="none" stroke="${IMAGIER_TRAIT}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${noirEtBlanc ? Imagier.encre(x.dessin) : x.dessin}</g>`;
  },
};

export { Imagier };

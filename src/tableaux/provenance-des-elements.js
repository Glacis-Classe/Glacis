/* Numération, plusieurs nombres : de quel nombre vient un élément posé. Une unité ou une dizaine vient d'un seul nombre ; une
   dizaine faite de sept unités de l'un et de trois de l'autre garde la provenance de chacune : elle vaut 7 pour le premier
   et 3 pour le second.
   Couche : fonctions (tableaux/).
   Données : aucune ; reçoit une provenance, rend des nombres et des listes.
   Accroches : aucune.
   Pourquoi ainsi : les nombres du tableau se lisent toujours dans les éléments posés, même quand un paquet les mêle : retirer,
     casser ou donner cette dizaine à l'un des deux reste juste. Des fonctions sans écran, pour être vérifiées par les tests
     rapides (tests/logique/nombres-concurrents.test.js). */

/** De quel nombre vient un élément : la place de ce nombre (0, 1 ou 2) ou, s'il est fait d'éléments de plusieurs nombres,
 *  la provenance de chacun des dix. @typedef {number | ListeDeProvenances} Provenance */
/** Les provenances des dix éléments d'un paquet. @typedef {Provenance[]} ListeDeProvenances */

/** La provenance d'un paquet : celle de ses dix éléments, ou une seule place s'ils viennent tous du même nombre.
 *  @param {ListeDeProvenances} parts @returns {Provenance} */
function provenanceDuPaquet(parts) {
  const [premiere] = parts;
  return !Array.isArray(premiere) && parts.every(part => part === premiere) ? premiere : parts;
}

/** Une provenance lue dans les réglages ou un fichier reçu : dix provenances par paquet, chacune une place qui existe (sinon
 *  la première). @param {unknown} lue @param {number} nombres combien de nombres sont posés @returns {Provenance} */
function provenanceValide(lue, nombres) {
  if (Array.isArray(lue))
    return provenanceDuPaquet(Array.from({ length: 10 }, (_, i) => provenanceValide(lue[i], nombres)));
  return Number.isInteger(lue) && Number(lue) > 0 && Number(lue) < nombres ? Number(lue) : 0;
}

/** Ce que vaut un élément pour un nombre : toute sa valeur s'il vient de lui, rien s'il vient d'un autre, sa part sinon.
 *  @param {Provenance} provenance @param {number} place celle du nombre @param {number} valeur celle de l'élément (1, 10,
 *  100, 1 000) @returns {number} */
function valeurPourLeNombre(provenance, place, valeur) {
  if (!Array.isArray(provenance)) return provenance === place ? valeur : 0;
  let somme = 0;
  for (const part of provenance) somme += valeurPourLeNombre(part, place, valeur / 10);
  return somme;
}

/** Le nombre dont un élément vient le plus (à égalité, le premier) : celui dont il prend la représentation.
 *  @param {Provenance} provenance @returns {number} */
function nombrePrincipal(provenance) {
  if (!Array.isArray(provenance)) return provenance;
  const parts = [0, 1, 2].map(place => valeurPourLeNombre(provenance, place, 1000));
  return parts.indexOf(Math.max(...parts));
}

/** La même provenance quand un nombre qui n'y est pas s'en va : les nombres qui le suivaient remontent d'une place.
 *  @param {Provenance} provenance @param {number} place celle du nombre retiré @returns {Provenance} */
function sansLeNombre(provenance, place) {
  if (Array.isArray(provenance)) return provenance.map(part => sansLeNombre(part, place));
  return provenance > place ? provenance - 1 : provenance;
}

export { provenanceDuPaquet, provenanceValide, valeurPourLeNombre, nombrePrincipal, sansLeNombre };

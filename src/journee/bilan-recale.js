/* Le bilan d'un jour quand son plan change : chaque entrée suit son activité, retirée, déplacée ou renommée.
   Couche : fonctions (journee/), sans écran ni accès au stockage ; employé par le cahier journal (recalerJournal).
   Données : aucune en propre ; rend les entrées recalées, que l'appelant enregistre.
   Accroches : aucune.
   Pourquoi ainsi : une entrée se rattache à son activité par son identifiant ; après un changement du plan, elle reprend le
     rang et le titre de cette activité. Une entrée écrite avant les identifiants la retrouve par son rang, son titre et son
     horaire, et en prend l'identifiant. Une activité retirée garde sa note hors du plan (rang -1), pour le rapport. */

/** @typedef {import("./edt-modele.js").CreneauDuPlan} ActiviteDuJour */
/** @typedef {import("./bilan-du-jour.js").EntreeDuJournal} EntreeDuJournal */
/** Une entrée du bilan rangée à son activité (i : son rang dans le fil du jour, -1 hors du plan).
 * @typedef {EntreeDuJournal & {i: number}} EntreeRangee */
/** Une activité du plan d'après retrouvée : son créneau et son rang (i). @typedef {{creneau: ActiviteDuJour, i: number}} ActiviteRetrouvee */
/** Cherche dans le plan d'après une activité d'avant, à partir de son rang (seulement parmi celles qui ne sont pas prises).
 * @typedef {function(ActiviteDuJour, number): (ActiviteRetrouvee|undefined)} ChercheurDActivite */

/** Après un changement du plan, l'entrée d'une activité propre à un autre niveau que le premier : elle n'a pas de rang dans
 *  le fil principal ; elle suit son activité par son identifiant, à défaut par son titre. null : ce n'en est pas une.
 *  @template {EntreeDuJournal} E
 *  @param {E} entree @param {ActiviteDuJour[]} aPart les activités de ces niveaux @returns {?E} */
function entreeAPart(entree, aPart) {
  const sienne = entree.id ? aPart.find(creneau => creneau.id === entree.id) : undefined,
    activite = sienne || (entree.i === undefined && aPart.find(creneau => creneau.titre === entree.titre));
  if (!activite) return null;
  if (sienne && entree.i === undefined && sienne.titre === entree.titre) return entree;
  const recalee = { ...entree, titre: activite.titre, ...(activite.id ? { id: activite.id } : {}) };
  delete recalee.i;
  return recalee;
}

/** Une entrée du bilan après un changement du plan : la même si rien ne bouge, sinon une copie avec le rang et le titre de
 *  son activité ; pris reçoit les rangs d'après déjà attribués.
 *  @param {EntreeRangee} entree @param {ActiviteDuJour[]} avant @param {ActiviteDuJour[]} apres
 *  @param {ChercheurDActivite} chercher @param {Set<number>} pris */
function entreeRecalee(entree, avant, apres, chercher, pris) {
  if (entree.id) {
    const i = apres.findIndex(creneau => creneau.id === entree.id);
    if (i >= 0)
      return i === entree.i && apres[i].titre === entree.titre ? entree : { ...entree, i, titre: apres[i].titre };
    // le plan d'après n'a pas cet identifiant (activité retirée, ou plan sans identifiants)
    return entreeRetrouvee(
      entree,
      avant.find(creneau => creneau.id === entree.id),
      avant,
      chercher,
      pris
    );
  }
  const ancien = avant[entree.i];
  if (!ancien || ancien.titre !== entree.titre) return entree;
  return entreeRetrouvee(entree, ancien, avant, chercher, pris);
}
/** l'entrée d'une activité d'avant (ancien), cherchée dans le plan d'après ; introuvable : hors du plan (rang -1)
 * @param {EntreeRangee} entree @param {ActiviteDuJour|undefined} ancien @param {ActiviteDuJour[]} avant
 * @param {ChercheurDActivite} chercher @param {Set<number>} pris */
function entreeRetrouvee(entree, ancien, avant, chercher, pris) {
  const trouve = ancien && chercher(ancien, entree.i);
  if (!trouve || autreActiviteDAvant(entree, trouve, avant)) return entree.i === -1 ? entree : { ...entree, i: -1 };
  pris.add(trouve.i);
  if (memeActivite(entree, trouve)) return entree;
  const { titre, id } = trouve.creneau;
  return { ...entree, i: trouve.i, titre, ...(id ? { id } : {}) };
}
/** l'activité trouvée porte l'identifiant d'une autre activité d'avant : ce n'est pas celle de l'entrée
 * @param {EntreeRangee} entree @param {ActiviteRetrouvee} trouve @param {ActiviteDuJour[]} avant */
function autreActiviteDAvant(entree, { creneau: { id } }, avant) {
  return entree.id && id && id !== entree.id && avant.some(creneau => creneau.id === id);
}
/** l'activité trouvée a déjà le rang, le titre et l'identifiant de l'entrée
 * @param {EntreeRangee} entree @param {ActiviteRetrouvee} trouve */
function memeActivite(entree, { i, creneau }) {
  return i === entree.i && creneau.titre === entree.titre && (creneau.id || null) === (entree.id || null);
}
/** Le chercheur d'activités dans le plan d'après : même titre et même début, même titre au plus près, sinon même horaire et
 *  même matière. @param {ActiviteDuJour[]} avant @param {ActiviteDuJour[]} apres @param {Set<number>} pris
 *  @returns {ChercheurDActivite} */
function chercheurDActivite(avant, apres, pris) {
  return (activite, rangDAvant) => {
    const candidats = apres.map((creneau, i) => ({ creneau, i })).filter(candidat => !pris.has(candidat.i)),
      loin = (/** @type {ActiviteRetrouvee} */ { i }) => Math.abs(i - rangDAvant),
      memeTitre = candidats.filter(({ creneau }) => creneau.titre === activite.titre);
    return (
      memeTitre.find(({ creneau }) => creneau.debut === activite.debut) ||
      memeTitre.sort((premier, second) => loin(premier) - loin(second))[0] ||
      candidats.find(
        ({ creneau }) =>
          creneau.debut === activite.debut &&
          creneau.type === activite.type &&
          !avant.some(ancien => ancien.titre === creneau.titre)
      )
    );
  };
}

/** Le bilan d'un jour après un changement de son plan ; une entrée qui ne bouge pas reste le même objet.
 *  @param {EntreeDuJournal[]} journal @param {{avant: ActiviteDuJour[], apres: ActiviteDuJour[], aPart: ActiviteDuJour[]}} plans
 *  avant, apres : le fil principal ; aPart : les activités propres aux autres niveaux, après le changement
 *  @returns {EntreeDuJournal[]} */
function bilanRecale(journal, { avant, apres, aPart }) {
  const pris = new Set(
      journal
        .filter(entree => entree.id)
        .map(entree => apres.findIndex(creneau => creneau.id === entree.id))
        .filter(i => i >= 0)
    ),
    chercher = chercheurDActivite(avant, apres, pris);
  return journal.map(
    entree =>
      entreeAPart(entree, aPart) || entreeRecalee(/** @type {EntreeRangee} */ (entree), avant, apres, chercher, pris)
  );
}

export { bilanRecale };

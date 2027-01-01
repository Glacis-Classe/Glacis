/* Tableaux, ↶ et ↷ : les réglages d'outil (forme des tracés, couleur du pinceau, zoom, retours au déplacement), que l'historique
   ne défait pas et ne remet pas : les ôter de l'état gardé, et les rendre tels quels quand un état revient.
   Couche : fonctions (tableaux/).
   Données : aucune ; reçoit les réglages d'un tableau (prefs.tableau), rend une copie.
   Accroches : aucune ; employé par historique.js.
   Pourquoi ainsi : annuler un geste d'élève ne doit pas changer l'outil que l'enseignant vient de régler. */

/* réglages d'outil, hors de l'état annulable (ils restent tels quels quand ↶ remet un état) */
/** @type {Object<string, string[]>} */
const HISTO_REGLAGES = {
  blanc: ["styleFleche"],
  lignes: ["coulOutils", "remplirPar"],
  maths: [
    "retourOutils",
    "paquetForme",
    "additionForme",
    "selForme",
    "zoom",
    "pinceau",
    "garderCouleurs",
    "nombreActif",
  ],
};

/** Copie les réglages d'un tableau sans ceux qui ne s'annulent pas (ils gardent leur valeur).
 *  @template {object} Reglages @param {Reglages | undefined} reglages @param {string} type @returns {Reglages} */
const histoSans = (reglages, type) => {
  const copie = /** @type {Record<string, unknown>} */ ({ ...(reglages || {}) });
  for (const k of HISTO_REGLAGES[type] || []) delete copie[k];
  return /** @type {Reglages} */ (/** @type {unknown} */ (copie));
};

/** Les réglages d'outil qui restent tels quels. @param {object | undefined} reglages @param {string} type */
const histoGarde = (reglages, type) =>
  Object.fromEntries(
    (HISTO_REGLAGES[type] || [])
      .filter(cle => /** @type {Record<string, unknown> | undefined} */ (reglages)?.[cle] !== undefined)
      .map(cle => [cle, /** @type {Record<string, unknown>} */ (reglages)[cle]])
  );

export { histoSans, histoGarde };

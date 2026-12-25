/* Ce qui accompagne une activité du jour, partout où on la montre : son lieu, ses documents et ses séances, si une note est
   écrite, si son horaire n'est pas celui de son créneau.
   Couche : fonctions (journee/). Emploie les documents liés (rapport.js) ; employé par le widget Journée, la carte « En ce
     moment » et Préparer.
   Données : aucune ; lit le plan du jour.
   Accroches : aucune.
   Pourquoi ainsi : ces questions se posent sur l'Accueil comme dans Préparer ; ici, aucun des deux écrans n'emploie l'autre
     pour y répondre. */
import { documentsLiesEnPieces } from "./rapport.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./pieces-jointes.js").PieceJointe} PieceJointe */
/** Ce que le bilan note d'une activité (sa note, celle du remplaçant). @typedef {?{note?: string, noteRemplacant?: string}} EntreeDuBilan */

/** Les documents et séances joints au bout d'une ligne : ceux de l'activité, ceux que cite son matériel, ceux des
 *  activités du même moment (sans doublon). @param {ActiviteDuJour} creneau @param {ActiviteDuJour[]} autres
 *  @returns {PieceJointe[]} */
function piecesDeLaLigne(creneau, autres) {
  if (creneau.type === "pause") return [];
  /** @type {PieceJointe["ressource"][]} */
  const propres = creneau.ressources || [];
  const desAutres = autres.flatMap(autre =>
    /** @type {PieceJointe["ressource"][]} */ (autre.ressources || [])
      .filter(ressource => !propres.includes(ressource))
      .map(ressource => ({ ressource: ressource, creneau: autre, de: autre }))
  );
  return [
    ...propres.map(ressource => ({ ressource: ressource, creneau: creneau })),
    ...documentsLiesEnPieces(creneau).map(ressource => ({
      ressource: /** @type {PieceJointe["ressource"]} */ (ressource),
      creneau: creneau,
    })),
    ...desAutres,
  ];
}
/** Le lieu et l'intervenant d'une activité (« Gymnase · AESH »). @param {?ActiviteDuJour|undefined} creneau @returns {string} */
const lieuTexte = creneau => [creneau?.lieu, creneau?.intervenant].filter(Boolean).join(" · ");
/** Dit si le bilan a une note pour l'activité. @param {EntreeDuBilan} [entree] */
const aUneNote = entree => entree?.note || entree?.noteRemplacant;
/** Vrai si une activité du même moment n'a pas tout à fait le même horaire.
 *  @param {ActiviteDuJour} x @param {ActiviteDuJour} creneau */
const horaireDifferent = (x, creneau) => x.debut !== creneau.debut || x.fin !== creneau.fin;

export { piecesDeLaLigne, lieuTexte, aUneNote, horaireDifferent };

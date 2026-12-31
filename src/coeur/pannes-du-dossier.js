/* Pannes du dossier de la classe, dites en français : pourquoi un fichier ou un dossier n'a pas pu se lire ou s'écrire.
   Couche : socle (coeur/). N'emploie rien ; employé par le stockage, les sauvegardes et les séances des Tableaux.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : les erreurs du navigateur ont un nom stable et un message en anglais, celles de l'application de bureau
     sont de simples textes. Le message montré à l'enseignant se fait ici ; le nom de l'erreur reste, pour le code qui le
     regarde (« NotFoundError » : absent, ce n'est pas une panne). */

/** Ce que veut dire une erreur du navigateur sur un fichier ou un dossier. @type {Record<string, string>} */
const RAISONS = {
  NotFoundError: "il est introuvable",
  NotAllowedError: "l'accès est refusé",
  NotReadableError: "il ne se lit pas",
  QuotaExceededError: "il n'y a plus de place",
};

/** La raison d'une panne, à dire à l'enseignant : celle que Glacis a déjà écrite (erreurDeLecture), sinon le sens de
 *  l'erreur du navigateur, sinon son message. @param {unknown} erreur @returns {string} */
function raisonDeLaPanne(erreur) {
  const { name = "", message = String(erreur), cause } = /** @type {Error} */ (erreur ?? {});
  return (cause ? undefined : RAISONS[name]) ?? message;
}

/** L'erreur d'un fichier qui n'a pas pu se lire : elle dit lequel et pourquoi, et garde le nom de l'erreur d'origine.
 *  @param {string} chemin @param {unknown} erreur @returns {Error} */
function erreurDeLecture(chemin, erreur) {
  const { name = "Error" } = /** @type {Error} */ (erreur ?? {});
  return Object.assign(new Error(`impossible de lire ${chemin} (${raisonDeLaPanne(erreur)})`, { cause: erreur }), {
    name,
  });
}

/** Quelques chemins en une phrase : les trois premiers, puis combien d'autres. @param {string[]} chemins */
function quelquesChemins(chemins) {
  const autres = chemins.length - 3;
  if (autres <= 0) return chemins.join(", ");
  return `${chemins.slice(0, 3).join(", ")} et ${autres} autre${autres > 1 ? "s" : ""}`;
}

export { raisonDeLaPanne, erreurDeLecture, quelquesChemins };

/* Fichiers d'une sauvegarde : quels chemins en font partie, comment les nommer, les lire et les décrire.
   Couche : socle (coeur/). Fonctions qui ne gardent aucun état ; emploie seulement le temps (maintenant) et les chemins
     du stockage ; offertes à sauvegardes.js et à sauvegardes-restauration.js.
   Données : lit des fichiers du dossier de la classe (un dossier déjà ouvert), n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : la liste des fichiers permis est la même pour faire une sauvegarde et pour la restaurer ; à part,
     la restauration (sauvegardes-restauration.js) la lit sans dépendre de la sauvegarde. */
import { CHEMINS } from "./stockage.js";

/* Les documents de l'enseignant (PDF, Word, images, classeurs…) ne sont copiés que si la case « Inclure les
   documents » est cochée (Réglages › Dossier et sauvegardes) : ils pèsent souvent bien plus lourd que les données,
   et huit sauvegardes sont gardées. Les données (.json) et les rapports (.md) le sont toujours. */
const EXTENSIONS_DOCUMENTS =
  /\.(pdf|docx?|odt|rtf|txt|csv|xlsx?|ods|pptx?|odp|png|jpe?g|gif|webp|svg|bmp|mp3|wav|ogg|m4a|mp4|webm)$/i;

/** Vrai pour un fichier de données ou un rapport, lu et écrit comme du texte (les documents le sont en octets).
 *  @param {string} chemin @returns {boolean} */
function estTexte(chemin) {
  return /\.(json|md)$/i.test(chemin);
}

/** Vrai si ce fichier entre dans une sauvegarde (avec ou sans les documents).
 *  @param {string} chemin @param {boolean} documents @returns {boolean} */
function aGarder(chemin, documents) {
  return estTexte(chemin) || (documents && EXTENSIONS_DOCUMENTS.test(chemin));
}

/** Liste les dossiers et fichiers de premier niveau à sauvegarder (avec les documents : tout « documents »).
 *  @param {boolean} [documents] @returns {string[]} */
function racines(documents = false) {
  const racinesGardees = new Set([
    ...Object.values(CHEMINS)
      .filter(chemin => typeof chemin === "string")
      .map(chemin => chemin.split("/")[0]),
    "suivi",
    "rapports",
    ...(documents ? ["documents"] : ["documents/tableaux", "documents/rituels"]),
  ]);
  return [...racinesGardees];
}

/** Écrit le nom d'une sauvegarde en mots. @param {string} nom @returns {string} */
function libelle(nom) {
  return nom
    .replace(/^avant-restauration_/, "Avant restauration · ")
    .replace(/^avant-conversion-des-noms_(.+)_(\d{2})-(\d{2})-(\d{2})$/, "Avant conversion des noms · $1 à $2:$3:$4")
    .replace(/_(\d{2})-(\d{2})-(\d{2})-(\d{3})_[a-z0-9]+$/, " à $1:$2:$3.$4")
    .replace("_", " à ")
    .replace(/(\d)h(?=\d)/, "$1 h ");
}

/** Vrai si le nom peut être celui d'un dossier de sauvegarde (ni vide, ni « . », ni « .. », sans barre).
 *  @param {unknown} nom @returns {nom is string} */
function nomValide(nom) {
  return typeof nom === "string" && !!nom && nom !== "." && nom !== ".." && !/[\\/]/.test(nom);
}

/** Dit si un chemin a le droit d'être sauvegardé ou restauré.
 *  @param {string} chemin @param {boolean} [documents] @returns {boolean} */
function cheminValide(chemin, documents = false) {
  return (
    typeof chemin === "string" &&
    chemin.split("/").every(morceau => morceau && morceau !== "." && morceau !== "..") &&
    aGarder(chemin, documents) &&
    racines(documents).some(racine => chemin.startsWith(racine + "/"))
  );
}

/** Les octets d'un contenu (texte ou octets). @param {string | Uint8Array<ArrayBuffer>} contenu @returns {Uint8Array<ArrayBuffer>} */
function octets(contenu) {
  return typeof contenu === "string" ? new TextEncoder().encode(contenu) : contenu;
}

/** Descend dans un dossier jusqu'au dossier qui contient le fichier, et rend ce dossier et le nom du fichier.
 *  @param {DossierDeLaClasse} dossier @param {string} chemin @returns {Promise<{ parent: DossierDeLaClasse, nom: string }>} */
async function parentDuFichier(dossier, chemin) {
  const morceaux = chemin.split("/"),
    nom = /** @type {string} */ (morceaux.pop());
  let parent = dossier;
  for (const morceau of morceaux) parent = await parent.getDirectoryHandle(morceau);
  return { parent, nom };
}

/** Lit un fichier texte dans un dossier d'après son chemin. @param {DossierDeLaClasse} dossier @param {string} chemin
 *  @returns {Promise<string>} */
async function lireTexteDans(dossier, chemin) {
  const { parent, nom } = await parentDuFichier(dossier, chemin);
  return await (await (await parent.getFileHandle(nom)).getFile()).text();
}

/** Le contenu d'un fichier : du texte pour les données et les rapports, des octets pour un document.
 *  @param {DossierDeLaClasse} dossier @param {string} chemin @returns {Promise<string | Uint8Array<ArrayBuffer>>} */
async function lireContenu(dossier, chemin) {
  if (estTexte(chemin)) return await lireTexteDans(dossier, chemin);
  const { parent, nom } = await parentDuFichier(dossier, chemin);
  return new Uint8Array(await (await (await parent.getFileHandle(nom)).getFile()).arrayBuffer());
}

export { estTexte, aGarder, racines, libelle, nomValide, cheminValide, octets, lireTexteDans, lireContenu };

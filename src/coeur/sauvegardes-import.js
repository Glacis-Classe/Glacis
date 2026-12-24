/* Importer une sauvegarde rangée ailleurs (clé USB, copie du dossier « Glacis », autre ordinateur), puis la restaurer.
   Couche : socle (coeur/). Emploie sauvegardes.js (vérifier, restaurer), sauvegardes-fichiers.js et les messages ; employé
     par les Réglages (Dossier et sauvegardes).
   Données : copie la sauvegarde choisie dans « sauvegardes/<son nom>/ » du dossier de la classe ; les données de la classe
     ne changent qu'ensuite, par Sauvegarde.restaurer, après confirmation.
   Accroches : aucune.
   Pourquoi ainsi : la sauvegarde est copiée là où Glacis range les siennes, puis relue par le même contrôle (taille et
     empreinte de chaque fichier). Il n'y a donc qu'une façon de restaurer, et le manifeste est écrit en dernier : une copie
     interrompue n'apparaît jamais dans la liste. */
import { toast } from "./messages.js";
import { cheminValide, estTexte, nomValide } from "./sauvegardes-fichiers.js";
import { Sauvegarde } from "./sauvegardes.js";
import { Store } from "./stockage.js";

const MANIFESTE = "_sauvegarde.json";

/** La sauvegarde trouvée dans le dossier choisi : son nom, le texte de son manifeste et ses fichiers, par chemin.
 *  @typedef {{nom: string, manifeste: string, fichiers: Map<string, File>}} SauvegardeChoisie */

/** Cherche la sauvegarde du dossier choisi (elle-même, ou le dossier qui la contient). Refuse un dossier sans sauvegarde ou
 *  avec plusieurs : l'enseignant doit savoir laquelle il restaure.
 *  @param {File[]} choisis @returns {Promise<SauvegardeChoisie>} */
async function trouverLaSauvegarde(choisis) {
  const manifestes = choisis.filter(fichier => fichier.name === MANIFESTE);
  if (!manifestes.length)
    throw new Error("ce dossier ne contient pas de sauvegarde de Glacis (son nom commence par une date).");
  if (manifestes.length > 1)
    throw new Error(`ce dossier contient ${manifestes.length} sauvegardes. Choisissez le dossier d'une seule.`);
  const racine = manifestes[0].webkitRelativePath.slice(0, -MANIFESTE.length),
    nom = racine.split("/").at(-2);
  if (!nomValide(nom) || nom.startsWith("_")) throw new Error("le nom de ce dossier n'est pas celui d'une sauvegarde.");
  const fichiers = new Map(
    choisis
      .filter(fichier => fichier.webkitRelativePath.startsWith(racine))
      .map(fichier => [fichier.webkitRelativePath.slice(racine.length), fichier])
  );
  return { nom, manifeste: await manifestes[0].text(), fichiers };
}

/** Les chemins que le manifeste annonce, tous permis et tous présents dans le dossier choisi ; sinon une erreur.
 *  @param {SauvegardeChoisie} choisie @returns {string[]} */
function cheminsAnnonces({ manifeste, fichiers }) {
  const { documents, fichiers: annonces } = JSON.parse(manifeste);
  if (!Array.isArray(annonces) || !annonces.length) throw new Error("cette sauvegarde est vide.");
  return annonces.map(({ chemin }) => {
    if (!cheminValide(chemin, documents === true)) throw new Error("elle contient un chemin qui n'est pas permis.");
    if (!fichiers.has(chemin)) throw new Error(`il manque le fichier « ${chemin} ».`);
    return chemin;
  });
}

/** Le nom à donner à la sauvegarde dans le dossier de la classe, et si elle y est déjà. Deux ordinateurs peuvent avoir fait
 *  une sauvegarde à la même minute : le nom ne suffit pas, le manifeste (l'empreinte de chaque fichier) tranche. Un dossier
 *  du même nom au contenu différent, même incomplet, n'est jamais touché : l'import prend le nom libre suivant.
 *  @param {SauvegardeChoisie} choisie @returns {Promise<{nom: string, presente: boolean}>} */
async function placeDansLeDossier({ nom, manifeste }) {
  const dossier = await Store.sousDossier(["sauvegardes"], true),
    pris = new Set();
  for await (const [present] of dossier.entries()) pris.add(present);
  let candidat = nom;
  for (let numero = 2; pris.has(candidat); numero++) {
    if ((await Store.lire(`sauvegardes/${candidat}/${MANIFESTE}`)) === manifeste)
      return { nom: candidat, presente: true };
    candidat = `${nom} (${numero})`;
  }
  return { nom: candidat, presente: false };
}

/** Copie la sauvegarde dans le dossier de la classe et la vérifie ; une copie qui échoue est effacée.
 *  @param {SauvegardeChoisie} choisie @param {string} nom un nom encore libre (voir placeDansLeDossier) */
async function copierLaSauvegarde(choisie, nom) {
  const chemins = cheminsAnnonces(choisie),
    racine = `sauvegardes/${nom}/`;
  try {
    await Store.ecrire(racine + "_en-cours.json", "{}");
    for (const chemin of chemins) {
      const fichier = /** @type {File} */ (choisie.fichiers.get(chemin)); // cheminsAnnonces l'a vérifié
      await Store.ecrire(
        racine + chemin,
        estTexte(chemin) ? await fichier.text() : new Uint8Array(await fichier.arrayBuffer())
      );
    }
    await Store.ecrire(racine + MANIFESTE, choisie.manifeste);
    await Sauvegarde.contenu(nom);
  } catch (erreur) {
    // sans manifeste valable, une copie qui ne s'efface pas reste hors de la liste : l'erreur d'origine compte plus
    await Store.sousDossier(["sauvegardes"], false)
      .then(dossier => dossier.removeEntry(nom, { recursive: true }))
      .catch(() => null);
    throw erreur;
  }
}

/** Importe la sauvegarde du dossier choisi, puis propose de la restaurer. Une sauvegarde déjà rangée dans le dossier de la
 *  classe n'est pas recopiée. @param {File[]} choisis les fichiers du dossier, avec leur chemin
 *  @returns {Promise<boolean>} vrai si la sauvegarde est dans la liste */
async function importerSauvegarde(choisis) {
  try {
    const choisie = await trouverLaSauvegarde(choisis);
    const { nom, presente } = await placeDansLeDossier(choisie);
    if (!presente) await copierLaSauvegarde(choisie, nom);
    await Sauvegarde.restaurer(nom);
    return true;
  } catch (erreur) {
    toast("Sauvegarde non importée : " + /** @type {Error} */ (erreur).message, "warn", 12000);
    return false;
  }
}

export { importerSauvegarde };

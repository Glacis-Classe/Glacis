/* Restauration d'une sauvegarde : préparer à côté, basculer avec un carnet, revenir en arrière, reprendre.
   Couche : socle (coeur/). Emploie le stockage, les messages et le journal des erreurs ; offerte à sauvegardes.js.
   Données : écrit le sous-dossier « sauvegardes/_restauration » (préparation et carnet) et les fichiers de la classe à
     restaurer ; ne touche à aucune autre donnée.
   Accroches : aucune (sauvegardes.js inscrit la reprise au branchement du dossier).
   Pourquoi ainsi : une restauration ne laisse jamais le dossier à moitié restauré. Le dossier de la classe ne peut pas être
     échangé d'un coup contre un autre (c'est celui que l'enseignant a choisi, souvent synchronisé) : la restauration se
     fait donc en deux temps, avec un carnet.
     1. Préparer : les fichiers de la sauvegarde sont copiés à côté, dans sauvegardes/_restauration/, puis relus et
        vérifiés (empreinte). Les données en place ne sont pas touchées : un échec ici ne change rien.
     2. Basculer : le carnet (_restauration/_bascule.json) est écrit, puis chaque fichier préparé remplace celui du
        dossier (chaque fichier est remplacé d'un seul coup, jamais à moitié écrit). Si un remplacement échoue, les
        fichiers déjà remplacés reprennent leur version d'avant (copie « avant-restauration »). Si Glacis est fermé ou
        l'ordinateur éteint pendant la bascule, le carnet la fait terminer au prochain branchement du dossier, avant
        toute lecture des données (reprendreBasculeInterrompue). */
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { esc } from "./page.js";
import { cheminValide, libelle, lireContenu } from "./sauvegardes-fichiers.js";
import { Store } from "./stockage.js";

const PREPARATION = "_restauration";

/** Le carnet d'une bascule : la sauvegarde remise en place, la copie de sécurité faite avant, les fichiers à remplacer.
 *  @typedef {{sauvegarde: string, avant: string, documents: boolean, fichiers: {chemin: string, sha256: string}[]}} CarnetDeBascule */
/** Une erreur de bascule, avec les fichiers déjà remplacés. @typedef {Error & {remplaces?: string[]}} ErreurDeBascule */

/** Efface la préparation d'une restauration (sauvegardes/_restauration/), si elle existe. */
async function oublierPreparation() {
  try {
    await (await Store.sousDossier(["sauvegardes"], false)).removeEntry(PREPARATION, { recursive: true });
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
}

/** Efface un fichier du dossier de la classe (absent : rien à faire). @param {string} chemin */
async function effacer(chemin) {
  const morceaux = chemin.split("/"),
    nom = /** @type {string} */ (morceaux.pop());
  try {
    await (await Store.sousDossier(morceaux, false)).removeEntry(nom);
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
}

/** 1. Copie les fichiers de la sauvegarde dans sauvegardes/_restauration/, puis relit et vérifie chaque copie.
 *  @param {{chemin: string, contenu: string | Uint8Array<ArrayBuffer>, sha256: string}[]} fichiers */
async function preparer(fichiers) {
  await oublierPreparation();
  const racine = `sauvegardes/${PREPARATION}/`;
  await Store.ecrire(racine + "_en-cours.json", "{}"); // la liste des sauvegardes l'ignore
  const dossier = await Store.sousDossier(["sauvegardes", PREPARATION], false);
  for (const fichier of fichiers) {
    await Store.ecrire(racine + fichier.chemin, fichier.contenu);
    if ((await Empreinte.sha256(await lireContenu(dossier, fichier.chemin))) !== fichier.sha256)
      throw new Error("Copie préparée altérée : " + fichier.chemin);
  }
}

/** 2. Écrit le carnet, puis remplace chaque fichier du dossier par sa copie préparée (vérifiée de nouveau) ; une
 *  erreur emporte la liste des fichiers déjà remplacés (remplaces). @param {CarnetDeBascule} carnet */
async function basculer(carnet) {
  await Store.ecrire(`sauvegardes/${PREPARATION}/_bascule.json`, JSON.stringify(carnet));
  const dossier = await Store.sousDossier(["sauvegardes", PREPARATION], false),
    remplaces = [];
  try {
    for (const fichier of carnet.fichiers) {
      if (!cheminValide(fichier.chemin, carnet.documents === true)) throw new Error("Chemin de sauvegarde invalide.");
      const contenu = await lireContenu(dossier, fichier.chemin);
      if ((await Empreinte.sha256(contenu)) !== fichier.sha256)
        throw new Error("Copie préparée altérée : " + fichier.chemin);
      remplaces.push(fichier.chemin);
      await Store.ecrire(fichier.chemin, contenu);
    }
  } catch (erreur) {
    /** @type {ErreurDeBascule} */ (erreur).remplaces = remplaces;
    throw erreur;
  }
  await oublierPreparation();
}

/** La bascule a échoué en route : les fichiers déjà remplacés reprennent leur version d'avant. Si même cela
 *  échoue, le dossier est déconnecté et le carnet reste : la restauration sera terminée au prochain branchement.
 *  @param {ErreurDeBascule} erreur @param {string} avant le nom de la copie de sécurité
 *  @param {() => Promise<{chemin: string, contenu: string | Uint8Array<ArrayBuffer>}[]>} lireLaCopie lit les fichiers de cette copie
 *  @param {() => Promise<void>} relire relit tout le dossier une fois les fichiers remis */
async function revenirAvant(erreur, avant, lireLaCopie, relire) {
  try {
    const copie = new Map((await lireLaCopie()).map(fichier => [fichier.chemin, fichier.contenu]));
    for (const chemin of erreur.remplaces || [])
      if (copie.has(chemin))
        await Store.ecrire(chemin, /** @type {string | Uint8Array<ArrayBuffer>} */ (copie.get(chemin)));
      else await effacer(chemin); // absent avant la restauration
    await oublierPreparation();
    await relire();
    toast(
      "Restauration impossible : " + esc(erreur.message) + ". Les données d'avant ont été remises en place.",
      "warn",
      12000
    );
  } catch {
    Store.retablir({ dir: null });
    toast(
      "Restauration impossible : " +
        esc(erreur.message) +
        ". Le dossier a été déconnecté ; la restauration sera terminée à sa prochaine connexion. L'état précédent est conservé dans sauvegardes/" +
        esc(avant) +
        ".",
      "warn",
      15000
    );
  }
  return false;
}

/** Au branchement du dossier, avant toute lecture : termine une bascule interrompue (carnet présent), sinon
 *  efface une préparation abandonnée. Ne lance jamais d'erreur. */
async function reprendreBasculeInterrompue() {
  /** @type {?CarnetDeBascule} */
  let carnet = null;
  try {
    carnet = JSON.parse(/** @type {string} */ (await Store.lire(`sauvegardes/${PREPARATION}/_bascule.json`, true)));
    if (!carnet) return await oublierPreparation();
    await basculer(carnet);
    toast(
      `Une restauration interrompue (Glacis fermé pendant qu'elle se faisait) a été terminée : sauvegarde du ${esc(libelle(carnet.sauvegarde))}.`,
      "warn",
      12000
    );
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "sauvegardes : reprise d'une restauration interrompue");
    if (carnet)
      toast(
        `Une restauration interrompue n'a pas pu être terminée (${esc(/** @type {Error} */ (erreur).message)}). L'état d'avant est conservé dans sauvegardes/${esc(carnet.avant)}.`,
        "warn",
        15000
      );
  }
}

export { oublierPreparation, preparer, basculer, revenirAvant, reprendreBasculeInterrompue };

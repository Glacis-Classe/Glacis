/* Réinitialiser le dossier de la classe : quels dossiers s'effacent, ce que la sauvegarde d'avant doit contenir, et ce qui
   n'a pas pu s'effacer.
   Couche : haut (demarrage/). Emploie le stockage et les sauvegardes ; employé par reinitialisation.js, qui demande le code et
     la confirmation.
   Données : écrit une sauvegarde « avant-reinitialisation… », puis efface les données de la classe et ce que les applis ont gardé.
     Restent : les documents, les thèmes, les applis elles-mêmes et les sauvegardes.
   Accroches : aucune.
   Pourquoi ainsi : la liste des dossiers est celle des sauvegardes (racines), qui vient des fichiers que chaque module a
     déclarés : un nouveau dossier de données s'efface sans que personne ait à y penser ici. Et la sauvegarde est relue avant
     d'effacer : s'il y manque un fichier, rien ne s'efface. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { fermerLesApplis } from "../coeur/sauvegardes-annexes.js";
import { racines } from "../coeur/sauvegardes-fichiers.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Store } from "../coeur/stockage.js";

const APPLIS = "Applis",
  DONNEES = "donnees";
/** Ce que laissent l'ordinateur, Excel ou Word ouverts, une écriture coupée. */
const SANS_VALEUR =
  /(^|\/)(\.DS_Store|\._[^/]*|~\$[^/]*|\.~lock\.[^/]*|thumbs\.db|desktop\.ini|\.[^/]*\.ecriture|[^/]*\.crswap)$/i;
/** Hors des applis, qui nomment leurs fichiers comme elles veulent : un fichier caché, le signe de vie de chaque poste. */
const PAS_A_GLACIS = /^(?!Applis\/).*\/\.[^/]*$|^reglages\/(poste-actif\.json$|postes\/)/;

/** Les dossiers des données de la classe ; « documents » reste. */
const dossiersDeDonnees = () => racines().filter(racine => !racine.startsWith("documents"));

/** Ce dossier, ou null s'il n'existe pas. @param {string[]} morceaux @returns {Promise<?DossierDeLaClasse>} */
async function dossierOuNull(morceaux) {
  try {
    return await Store.sousDossier(morceaux, false);
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name === "NotFoundError") return null;
    throw erreur;
  }
}

/** Les fichiers d'un dossier et de ses sous-dossiers, sans les fichiers vides ni ceux qui ne sont pas des données.
 *  @param {string[]} morceaux @param {string} [prefixe] @returns {Promise<string[]>} leurs chemins dans la classe */
async function fichiersDe(morceaux, prefixe = morceaux.join("/")) {
  const chemins = [];
  for await (const [nom, entree] of (await dossierOuNull(morceaux))?.entries() ?? []) {
    const chemin = `${prefixe}/${nom}`;
    if (entree.kind === "directory") chemins.push(...(await fichiersDe([...morceaux, nom], chemin)));
    else if (!SANS_VALEUR.test(chemin) && !PAS_A_GLACIS.test(chemin) && (await entree.getFile()).size)
      chemins.push(chemin);
  }
  return chemins;
}

/** Sauvegarde tout ce qui va s'effacer, fichiers Word et Excel compris, puis relit la sauvegarde.
 *  @returns {Promise<?string[]>} les fichiers qu'elle n'a pas (aucun : on peut effacer) ; null : elle a échoué */
async function sauvegarderAvantDEffacer() {
  fermerLesApplis(); // elles récriraient ce qu'elles ont en mémoire
  const nom = Sauvegarde.nom("avant-reinitialisation_"),
    dossiers = racines(Sauvegarde.documentsInclus()),
    faite = await Sauvegarde.copie(nom, false, { documents: true, dossiers });
  if (!faite) return null;
  // copié, mais absent de la liste de la sauvegarde : elle ne saurait pas le remettre ; un thème, lui, ne s'efface pas
  const manquants = new Set(faite.filter(chemin => chemin.startsWith(APPLIS + "/"))),
    donneesDesApplis = (await applisAvecDonnees()).map(({ name }) => [APPLIS, name, DONNEES]);
  for (const dossier of [...dossiersDeDonnees().map(racine => [racine]), ...donneesDesApplis]) {
    const copies = new Set(await fichiersDe(["sauvegardes", nom, ...dossier], dossier.join("/")));
    for (const chemin of await fichiersDe(dossier)) if (!copies.has(chemin)) manquants.add(chemin);
  }
  return [...manquants];
}

/** Les applis qui ont gardé des données dans le dossier de la classe. @returns {Promise<DossierDeLaClasse[]>} */
async function applisAvecDonnees() {
  const applis = [];
  for await (const [nom, entree] of (await dossierOuNull([APPLIS]))?.entries() ?? [])
    if (entree.kind === "directory" && (await dossierOuNull([APPLIS, nom, DONNEES]))) applis.push(entree);
  return applis;
}

/** Efface les données de la classe. @returns {Promise<string[]>} les dossiers qui n'ont pas pu s'effacer (un fichier y est ouvert
 *  dans Excel ou Word…) */
async function effacerLeDossier() {
  const racine = /** @type {DossierDeLaClasse} */ (Store.dir),
    /** @type {string[]} */
    restes = [];
  /** @param {DossierDeLaClasse} parent @param {string} nom @param {string} chemin */
  const effacer = async (parent, nom, chemin) => {
    try {
      await parent.removeEntry(nom, { recursive: true });
    } catch (erreur) {
      if (/** @type {Error} */ (erreur).name === "NotFoundError") return; // ce dossier n'a jamais servi
      JournalErreurs.rattrapee(erreur, "réinitialisation : suppression d'un dossier");
      restes.push(chemin);
    }
  };
  for (const dossier of dossiersDeDonnees()) await effacer(racine, dossier, dossier);
  const applis = await applisAvecDonnees().catch(erreur => {
    JournalErreurs.rattrapee(erreur, "réinitialisation : applis à effacer");
    restes.push(APPLIS);
    return [];
  });
  for (const appli of applis) await effacer(appli, DONNEES, `${APPLIS}/${appli.name}/${DONNEES}`);
  return restes;
}

export { sauvegarderAvantDEffacer, effacerLeDossier };

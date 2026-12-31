/* Ranger un fichier dans un dossier de la classe sans jamais en remplacer un autre : le second « scan.pdf » devient
   « scan (2).pdf » ; un fichier déjà là, au contenu identique, n'est pas recopié.
   Couche : socle (coeur/). N'emploie aucun autre module ; employé par les documents joints (preparer/ressources.js),
     l'import du panneau Documents (documents/documents.js), les cahiers journaux Word importés
     (journee/cahier-journal.js) et les séances des Tableaux (tableaux/pages-enregistrees.js).
   Données : écrit le fichier qu'on lui donne dans le dossier qu'on lui donne ; ne remplace et ne renomme rien.
   Accroches : aucune.
   Pourquoi ainsi : une activité désigne son document par son chemin. Le premier fichier garde donc son nom, et c'est le
     nouveau qui en change. Deux noms qui ne diffèrent que par les majuscules ou par la façon d'écrire les accents comptent
     pour un seul : Windows et Mac n'en feraient qu'un fichier, même si le dossier vient d'un poste Linux. */

/** Un fichier rangé : le nom demandé, le nom reçu, sa date de modification, s'il était déjà là (rien n'a été écrit), et si le
 *  nom demandé était seulement attendu par une activité, sans fichier dans le dossier.
 *  @typedef {{demande: string, nom: string, modif: number, dejaLa: boolean, attendu: boolean}} FichierRange */

/** L'extension d'un nom, celle des séances de Glacis comprise (« .tableau.json »). */
const DEBUT_ET_EXTENSION = /^(.+?)((?:\.(?:tableau|rituels))?\.[^.]+)?$/;

/** Le nom tel que Windows et Mac le comparent. @param {string} nom */
const nomCompare = nom => nom.normalize("NFC").toLowerCase();
/** Deux noms que Windows ou Mac prendraient pour le même fichier. @param {string} premier @param {string} second */
const memeNomDeFichier = (premier, second) => nomCompare(premier) === nomCompare(second);

/** Au-delà (en millisecondes), un fichier qui ne répond pas (resté en ligne, disque endormi) compte pour illisible. */
const PATIENCE_DE_LECTURE = 5000;

/** « scan.pdf » et 2 : « scan (2).pdf ». @param {string} nom @param {number} numero */
function nomNumerote(nom, numero) {
  const [, debut = nom, extension = ""] = DEBUT_ET_EXTENSION.exec(nom) || [];
  return `${debut} (${numero})${extension}`;
}

/** Attend une lecture, sans attendre toujours : les rangements suivants passent après celui-ci.
 *  @template T @param {Promise<T>} lecture @returns {Promise<T>} */
function sansAttendreToujours(lecture) {
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let minuterie;
  const tropLong = new Promise((_accepter, refuser) => {
    minuterie = setTimeout(() => refuser(new Error("le fichier ne répond pas")), PATIENCE_DE_LECTURE);
  });
  return Promise.race([lecture, /** @type {Promise<never>} */ (tropLong)]).finally(() => clearTimeout(minuterie));
}

/** Les octets d'un fichier. @param {File} fichier */
const octetsDe = async fichier => new Uint8Array(await fichier.arrayBuffer());

/** Le fichier déjà rangé, s'il a le même contenu que le nouveau ; sinon null. Un fichier qu'on n'arrive pas à lire (tenu par
 *  un autre logiciel, pas encore téléchargé par la synchronisation) compte pour différent : il n'est jamais remplacé.
 *  @param {EntreeDeLaClasse} entree @param {File} nouveau @returns {Promise<?File>} */
async function fichierIdentique(entree, nouveau) {
  if (entree.kind !== "file") return null;
  try {
    const present = await sansAttendreToujours(entree.getFile());
    if (present.size !== nouveau.size) return null;
    const [octets, autres] = await sansAttendreToujours(Promise.all([octetsDe(present), octetsDe(nouveau)]));
    return octets.every((octet, rang) => octet === autres[rang]) ? present : null;
  } catch {
    return null; // illisible : le nouveau fichier prendra un autre nom
  }
}

/** L'entrée de ce nom dans le dossier, demandée au disque lui-même ; null si le nom est libre.
 *  @param {DossierDeLaClasse} dossier @param {string} nom @returns {Promise<?FichierDeLaClasse>} */
async function entreeDuDisque(dossier, nom) {
  try {
    return await dossier.getFileHandle(nom);
  } catch (erreur) {
    if (/** @type {DOMException} */ (erreur).name === "NotFoundError") return null;
    throw erreur;
  }
}

/** Écrit un fichier sous un nom libre. Si l'écriture échoue, le fichier vide que le navigateur vient de créer est retiré.
 *  @param {DossierDeLaClasse} dossier @param {string} nom @param {File} fichier @returns {Promise<File>} le fichier écrit */
async function ecrireSousUnNomLibre(dossier, nom, fichier) {
  const poignee = await dossier.getFileHandle(nom, { create: true });
  try {
    const ecriture = await poignee.createWritable();
    await ecriture.write(fichier);
    await ecriture.close();
  } catch (erreur) {
    await poignee
      .getFile()
      .then(({ size }) => (size === 0 ? dossier.removeEntry(nom) : undefined))
      .catch(() => {}); // sans conséquence : il reste un fichier vide, que rien ne désigne
    throw erreur;
  }
  return poignee.getFile();
}

/** Le rangement en cours : chacun attend le précédent, sinon deux fichiers du même nom choisis au même instant trouveraient
 *  tous deux le nom libre, et le second remplacerait le premier. @type {Promise<unknown>} */
let rangementEnCours = Promise.resolve();

/** Range un fichier dans un dossier, sous son nom s'il est libre, sinon « nom (2) », « nom (3) »…
 *  @param {DossierDeLaClasse} dossier @param {File} fichier
 *  @param {Iterable<string>} [reserves] des noms à ne pas donner, même absents du dossier : ceux que des activités désignent
 *  @returns {Promise<FichierRange>} (rejeté si l'écriture échoue) */
function rangerSansRemplacer(dossier, fichier, reserves = []) {
  const rangement = rangementEnCours.then(() => chercherUnNomEtEcrire(dossier, fichier, reserves));
  rangementEnCours = rangement.catch(() => {}); // l'échec est rendu à qui l'a demandé ; le suivant n'en dépend pas
  return rangement;
}

/** Le rangement lui-même, quand son tour est venu. @param {DossierDeLaClasse} dossier @param {File} fichier
 *  @param {Iterable<string>} reserves @returns {Promise<FichierRange>} */
async function chercherUnNomEtEcrire(dossier, fichier, reserves) {
  const demande = fichier.name,
    /** Les noms pris ; null : réservé, mais absent du dossier. @type {Map<string, ?EntreeDeLaClasse>} */
    pris = new Map([...reserves].map(nom => [nomCompare(nom), null]));
  for await (const [nom, entree] of dossier.entries()) pris.set(nomCompare(nom), entree);
  const attendu = pris.get(nomCompare(demande)) === null;
  for (let numero = 1; ; numero++) {
    const nom = numero === 1 ? demande : nomNumerote(demande, numero),
      entree = pris.get(nomCompare(nom)) ?? (await entreeDuDisque(dossier, nom)),
      identique = entree && (await fichierIdentique(entree, fichier));
    if (entree && identique) return { demande, nom: entree.name, modif: identique.lastModified, dejaLa: true, attendu };
    if (entree || pris.has(nomCompare(nom))) continue;
    const { lastModified } = await ecrireSousUnNomLibre(dossier, nom, fichier);
    return { demande, nom, modif: lastModified, dejaLa: false, attendu };
  }
}

/** Ce qu'il faut dire des fichiers qui n'ont pas gardé leur nom ; vide s'ils l'ont tous gardé.
 *  @param {FichierRange[]} ranges @returns {string} */
const phraseDesNomsChanges = ranges =>
  ranges
    .filter(({ demande, nom }) => !memeNomDeFichier(nom, demande))
    .map(({ demande, nom, attendu }) => {
      const raison = attendu
        ? `Une activité attend déjà « ${demande} », absent du dossier`
        : `Un autre document s'appelle déjà « ${demande} »`;
      return `${raison} : celui-ci est rangé sous « ${nom} ».`;
    })
    .join(" ");

/** Un fichier de ce nom est-il dans le dossier ? @param {DossierDeLaClasse} dossier @param {string} nom */
async function estDansLeDossier(dossier, nom) {
  for await (const [present] of dossier.entries()) if (memeNomDeFichier(present, nom)) return true;
  return false;
}

export { memeNomDeFichier, rangerSansRemplacer, phraseDesNomsChanges, estDansLeDossier };

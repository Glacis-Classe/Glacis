/* Lire une sauvegarde : est-elle allée jusqu'au bout, que dit son manifeste, son contenu est-il intact ?
   Couche : socle (coeur/). Emploie le stockage et les fichiers d'une sauvegarde (sauvegardes-fichiers.js) ; offerte à
     sauvegardes.js, au ménage (sauvegardes-menage.js) et à l'import.
   Données : lit le sous-dossier « sauvegardes » du dossier de la classe, n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : une sauvegarde se fait fichier par fichier, et peut s'arrêter en route. « _en-cours.json » y est écrit en
     premier et le manifeste « _sauvegarde.json » en dernier : le premier sans le second, elle est incomplète. Les plus
     anciennes n'ont ni l'un ni l'autre. */
import { Empreinte } from "./empreinte.js";
import {
  cheminValide,
  estTexte,
  estUnDossierDeSauvegarde,
  lireOctetsDans,
  lireTexteDans,
  nomValide,
} from "./sauvegardes-fichiers.js";
import { Store } from "./stockage.js";

/** Un fichier copié, tel que le manifeste l'annonce. @typedef {{chemin: string, taille: number, sha256: string}} FichierAnnonce */
/** Le manifeste d'une sauvegarde (« _sauvegarde.json ») : la liste des fichiers copiés, avec leur taille et leur empreinte.
 *  illisibles : les fichiers abîmés, copiés tels quels, qu'une restauration ne remet pas ; annexes : les thèmes et les données
 *  des applis (sauvegardes-annexes.js), relus à part.
 *  @typedef {{version: number, date: string, restaurable: boolean, documents?: boolean, fichiers: FichierAnnonce[],
 *    illisibles?: FichierAnnonce[], annexes?: FichierAnnonce[]}} ManifesteDeSauvegarde */
/** Un fichier d'une sauvegarde, vérifié ; contenu : un texte, ou les octets d'un document.
 *  @typedef {{chemin: string, contenu: string | Uint8Array<ArrayBuffer>, octets: Uint8Array<ArrayBuffer>, sha256: string}} FichierSauvegarde */
/** L'état d'une sauvegarde. entiere : allée jusqu'au bout ; restaurable : elle peut remplacer les données ; intacts :
 *  les fichiers de la classe qu'elle a (null : une sauvegarde ancienne ne le dit pas) ; abimes : ceux qui l'étaient ce jour-là ;
 *  lue : faux si elle n'a pas pu se lire (rien à en conclure) ; date : celle qu'elle dit, 0 sans date.
 *  @typedef {{lue: boolean, entiere: boolean, restaurable: boolean, intacts: ?Set<string>, abimes: string[], date: number}} EtatDeSauvegarde */

/** Vrai si le manifeste annonce au moins un fichier, dans une forme que cette version connaît. @param {?ManifesteDeSauvegarde} manifeste */
const valable = manifeste =>
  manifeste?.version === 1 && Array.isArray(manifeste.fichiers) && manifeste.fichiers.length > 0;

/** Sans manifeste : une sauvegarde ancienne (terminée) n'a pas non plus de « _en-cours.json » ; un dossier vide, ou qui ne
 *  contient que des fichiers cachés du Mac, n'en est pas une.
 *  @param {DossierDeLaClasse} dossier @returns {Promise<boolean>} */
async function ancienneEtEntiere(dossier) {
  try {
    await dossier.getFileHandle("_en-cours.json");
    return false;
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
  }
  for await (const [nom] of dossier.entries()) if (!nom.startsWith(".")) return true;
  return false;
}

/** Les chemins d'une liste d'un manifeste ; rien si elle n'y est pas. @param {FichierAnnonce[]} [fichiers] */
const cheminsDe = fichiers => (Array.isArray(fichiers) ? fichiers.map(fichier => fichier?.chemin) : []);

/** Vrai si une restauration de cette sauvegarde remettrait ce fichier, autant qu'on le sache. @param {EtatDeSauvegarde} sauvegarde
 *  @param {string} chemin */
const contientIntact = ({ restaurable, intacts }, chemin) => restaurable && (!intacts || intacts.has(chemin));

/** L'état d'une sauvegarde, d'après son dossier. @param {DossierDeLaClasse} dossier @returns {Promise<EtatDeSauvegarde>} */
async function etatDe(dossier) {
  const incomplete = { lue: true, entiere: false, restaurable: false, intacts: null, abimes: [], date: 0 };
  try {
    const manifeste = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
    if (!valable(manifeste)) return incomplete;
    return {
      lue: true,
      entiere: true,
      restaurable: manifeste.restaurable !== false,
      intacts: new Set(cheminsDe(manifeste.fichiers)),
      abimes: cheminsDe(manifeste.illisibles),
      date: Date.parse(manifeste.date) || 0,
    };
  } catch (erreur) {
    const { name } = /** @type {Error} */ (erreur);
    if (name === "SyntaxError") return incomplete; // un manifeste à moitié écrit
    try {
      if (name === "NotFoundError" && (await ancienneEtEntiere(dossier)))
        return { ...incomplete, entiere: true, restaurable: true };
      if (name === "NotFoundError") return incomplete;
    } catch {
      // ni manifeste ni marque lisibles : rien à en conclure
    }
    return { ...incomplete, lue: false };
  }
}

/** Le manifeste d'une sauvegarde, vérifié (version, liste des fichiers ; restaurable, sauf pour une copie de sécurité) ;
 *  undefined pour une sauvegarde ancienne terminée, sans manifeste. Refuse une sauvegarde incomplète ou altérée.
 *  @param {DossierDeLaClasse} dossier @param {boolean} copieDeSecurite @returns {Promise<ManifesteDeSauvegarde|undefined>} */
async function manifesteRestaurable(dossier, copieDeSecurite) {
  let manifeste;
  try {
    manifeste = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
  } catch (e) {
    if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
    if (!(await etatDe(dossier)).entiere) throw new Error("Sauvegarde incomplète.");
    return undefined;
  }
  if (!valable(manifeste) || (manifeste.restaurable === false && !copieDeSecurite))
    throw new Error("Cette copie n'est pas une sauvegarde restaurable.");
  return manifeste;
}

/** Les fichiers qu'annonce le manifeste, relus et comparés à ce qu'il en dit.
 *  @param {DossierDeLaClasse} dossier @param {ManifesteDeSauvegarde} manifeste @returns {Promise<FichierSauvegarde[]>} */
async function fichiersAnnonces(dossier, manifeste) {
  const fichiers = [],
    vus = new Set();
  for (const { chemin, taille, sha256 } of manifeste.fichiers) {
    if (!cheminValide(chemin, manifeste.documents === true) || vus.has(chemin))
      throw new Error("Chemin de sauvegarde invalide.");
    vus.add(chemin);
    const octets = await lireOctetsDans(dossier, chemin);
    if (octets.length !== taille || (await Empreinte.sha256(octets)) !== sha256)
      throw new Error("Copie altérée : " + chemin);
    fichiers.push(fichierLu(chemin, octets, sha256));
  }
  return fichiers;
}

/** Un fichier relu dans une sauvegarde. @param {string} chemin @param {Uint8Array<ArrayBuffer>} octets @param {string} sha256
 *  @returns {FichierSauvegarde} */
const fichierLu = (chemin, octets, sha256) => ({
  chemin,
  contenu: estTexte(chemin) ? new TextDecoder().decode(octets) : octets,
  octets,
  sha256,
});

/** Tous les fichiers d'une sauvegarde ancienne, sans manifeste. Rien n'y annonce les documents : seuls les textes de ce
 *  dossier (.md, .json) sont admis ; un PDF ou une image, que rien ne promet intact, la fait refuser.
 *  @param {DossierDeLaClasse} dossier @param {string} [prefixe]
 *  @returns {Promise<FichierSauvegarde[]>} */
async function fichiersPresents(dossier, prefixe = "") {
  const fichiers = [];
  for await (const [nom, entree] of dossier.entries()) {
    if (nom.startsWith(".")) continue;
    const chemin = prefixe + nom;
    if (entree.kind === "directory") fichiers.push(...(await fichiersPresents(entree, chemin + "/")));
    else {
      if (!estTexte(chemin) || !cheminValide(chemin, true)) throw new Error("Chemin de sauvegarde invalide.");
      const octets = new Uint8Array(await (await entree.getFile()).arrayBuffer());
      fichiers.push(fichierLu(chemin, octets, await Empreinte.sha256(octets)));
    }
  }
  return fichiers;
}

/** Lit et vérifie le contenu d'une sauvegarde. copieDeSecurite : une copie « avant-restauration », qui peut garder un
 *  fichier illisible (elle sert à remettre l'état d'avant tel quel).
 *  @param {string} nom @param {{copieDeSecurite?: boolean}} [options] @returns {Promise<FichierSauvegarde[]>} */
async function lireLaSauvegarde(nom, { copieDeSecurite = false } = {}) {
  if (!nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
  const dossier = await Store.sousDossier(["sauvegardes", nom], false),
    manifeste = await manifesteRestaurable(dossier, copieDeSecurite),
    fichiers = manifeste ? await fichiersAnnonces(dossier, manifeste) : await fichiersPresents(dossier);
  if (!fichiers.length) throw new Error("Sauvegarde vide.");
  if (!copieDeSecurite)
    for (const fichier of fichiers)
      if (/\.json$/i.test(fichier.chemin))
        try {
          JSON.parse(/** @type {string} */ (fichier.contenu));
        } catch {
          throw new Error("Fichier illisible dans la sauvegarde : " + fichier.chemin);
        }
  return fichiers;
}

/** Les fichiers qui étaient abîmés ou vides le jour de la sauvegarde : une restauration ne les remet pas. Sert à le dire, la
 *  restauration faite : une erreur de lecture n'y change rien. @param {string} nom @returns {Promise<string[]>} */
async function cheminsAbimes(nom) {
  try {
    const dossier = await Store.sousDossier(["sauvegardes", nom], false),
      { illisibles } = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
    return illisibles.map((/** @type {FichierAnnonce} */ { chemin }) => String(chemin));
  } catch {
    return []; // aucun, ou une sauvegarde ancienne, sans manifeste
  }
}

/** Les dossiers de « sauvegardes », hors la préparation d'une restauration : leur nom et leur état.
 *  @returns {Promise<({nom: string} & EtatDeSauvegarde)[]>} */
async function dossiersDeSauvegarde() {
  let dossier;
  try {
    dossier = await Store.sousDossier(["sauvegardes"], false);
  } catch (erreur) {
    if (/** @type {Error} */ (erreur).name === "NotFoundError") return [];
    throw erreur;
  }
  const trouves = [];
  for await (const [nom, entree] of dossier.entries())
    if (entree.kind === "directory" && estUnDossierDeSauvegarde(nom)) trouves.push({ nom, ...(await etatDe(entree)) });
  return trouves;
}

export { contientIntact, lireLaSauvegarde, cheminsAbimes, dossiersDeSauvegarde };

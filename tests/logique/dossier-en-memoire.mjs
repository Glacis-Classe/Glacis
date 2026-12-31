/* Environnement des tests de logique qui lisent et écrivent le dossier de la classe : le vrai stockage (Store et ses
   parties), relié à un dossier en mémoire (celui de la classe de démonstration), sans navigateur ni disque.

   - relierUnDossier({ chemin: valeur }) : un dossier neuf qui contient ces fichiers, mémoire et navigateur oubliés ;
   - lireFichier, poserFichier, fichiersDuDossier : ce que contient vraiment le dossier, sans passer par Store ;
   - refuserEcriture(motif) : toute écriture dont le chemin correspond échoue (disque plein, fichier tenu) ;
   - messages : les textes montrés à l'enseignant depuis le dernier relierUnDossier.
   Les attentes entre deux essais d'écriture sont ramenées à une milliseconde. Une minuterie d'une seconde ou plus
   (message à l'écran, reprise d'une écriture, base du navigateur) ne retient pas la fin du test. */
import "./page-glacis.mjs";

const { Crochets } = await import("../../src/coeur/crochets.js");
const { Store } = await import("../../src/coeur/stockage.js");
await import("../../src/coeur/stockage-autre-classe.js");
await import("../../src/coeur/stockage-ecritures.js");
await import("../../src/coeur/stockage-fichiers.js");
await import("../../src/coeur/stockage-postes.js");
const { DossierMemoire } = await import("../../src/accompagnement/dossier-en-memoire.js");

const messages = [];
Crochets.sur("message", texte => messages.push(String(texte)));
Store.REPRISES.fill(1);
const ecrireVraiment = Store.ecrire;

/** Un texte tel quel, toute autre valeur en JSON (comme Glacis l'écrit). */
const enTexte = valeur => (typeof valeur === "string" ? valeur : JSON.stringify(valeur, null, 2));

/** Relie un dossier neuf qui contient ces fichiers, et oublie tout ce que le test précédent a laissé.
 *  @param {Record<string, unknown>} [fichiers] chemin → texte, ou valeur à écrire en JSON
 *  @returns {DossierMemoire} */
function relierUnDossier(fichiers = {}) {
  localStorage.clear();
  clearTimeout(Store.minuterie);
  clearTimeout(Store.reprise);
  for (const cles of [
    Store.attente,
    Store.enCours,
    Store.alertees,
    Store.aReprendre,
    Store.sansCopie,
    Store.illisiblesDits,
  ])
    cles.clear();
  for (const liste of [Store.conflits, Store.reunions, messages]) liste.length = 0;
  const dossier = new DossierMemoire("Glacis");
  for (const [chemin, valeur] of Object.entries(fichiers)) dossier.poser(chemin, enTexte(valeur));
  Object.assign(Store, {
    ecrire: ecrireVraiment,
    gele: false,
    enPartance: null,
    lectureSeule: null,
    reprise: null,
    departs: {},
    reglagesRepris: {},
  });
  Store.sansCopieDit = false;
  Store.retablir({ dir: dossier, memoire: {}, connus: {} });
  return dossier;
}

/** Les chemins de tous les fichiers du dossier relié, rangés. @returns {Promise<string[]>} */
async function fichiersDuDossier(dossier = Store.dir, prefixe = "") {
  const chemins = [];
  for await (const [nom, entree] of dossier.entries())
    if (entree.kind === "directory") chemins.push(...(await fichiersDuDossier(entree, prefixe + nom + "/")));
    else chemins.push(prefixe + nom);
  return chemins.sort();
}

/** Un autre logiciel (synchronisation, autre poste) écrit ce fichier dans le dossier relié. */
const poserFichier = (chemin, valeur) => Store.dir.poser(chemin, enTexte(valeur));

/** Le contenu d'un fichier JSON du dossier relié (null : absent). */
const lireFichier = async chemin => JSON.parse(await Store.lire(chemin));

/** Fait échouer toute écriture dont le chemin correspond au motif, jusqu'au prochain relierUnDossier. @param {RegExp} motif */
function refuserEcriture(motif) {
  Store.ecrire = async function (chemin, texte) {
    if (motif.test(chemin)) throw new DOMException("disque plein", "QuotaExceededError");
    return ecrireVraiment.call(this, chemin, texte);
  };
}

export { Store, messages, relierUnDossier, fichiersDuDossier, poserFichier, lireFichier, refuserEcriture };

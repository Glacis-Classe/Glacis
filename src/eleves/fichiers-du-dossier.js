/* Les fichiers du dossier de la classe, un par un : de quoi chercher un prénom dans chacun d'eux.
   Couche : socle de ce dossier (eleves/). Emploie coeur/ (stockage, lecture des archives) ; employé par effacement.js et par
     prenom-dans-les-textes.js.
   Données : lit tout le dossier de la classe, sauf les sauvegardes ; sans dossier, ce que le navigateur garde ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : Glacis écrit chaque donnée dans un fichier connu (Store.chemin), mais le dossier en contient d'autres : les
     copies faites quand deux postes ont écrit en même temps ou quand un fichier était abîmé, les rapports, les archives. */
import { CLES, Store } from "../coeur/stockage.js";
import { lireZip } from "../coeur/xlsx-lecture.js";

/** Un fichier du dossier : son chemin (« suivi/2026-11-10.json ») et de quoi le lire ; « ici » : il n'est pas dans le dossier, ce
 *  navigateur le garde (fichiers-du-navigateur.js). @typedef {{chemin: string, ici?: boolean, lire: () => Promise<Blob>}} FichierTrouve */

/** Une copie faite quand deux postes ont enregistré le même fichier (coeur/stockage-postes.js). */
const COPIE_D_UN_AUTRE_POSTE = /\.conflit-/;
/** Un fichier que Glacis n'a pas pu lire, gardé à côté, ou ce qu'une écriture coupée laisse (application, puis navigateur). */
const COPIE_ILLISIBLE = /\.illisible-|\.ecriture$|\.crswap$/;

/** Sans dossier relié, les données sont dans le navigateur : les mêmes, comme si chacune était dans son fichier.
 *  @returns {Promise<FichierTrouve[]>} */
async function donneesDuNavigateur() {
  const cles = [...new Set([...CLES(), ...(await Store.clesDesJours())])];
  return cles.map(cle => ({
    chemin: Store.chemin(cle),
    lire: async () => new Blob([JSON.stringify(await Store.regarderCle(cle))]),
  }));
}
/** Tous les fichiers du dossier de la classe, sauf ceux des sauvegardes ; sans dossier, ce que garde le navigateur. Un sous-dossier
 *  qui ne se lit pas est une erreur : une recherche incomplète ne doit pas passer pour une recherche vide.
 *  @param {string} [partie] un sous-dossier (« suivi »), pour ne descendre que dans lui @returns {Promise<FichierTrouve[]>} */
async function fichiersDuDossier(partie = "") {
  const racine = Store.dossierEntier(),
    /** @type {FichierTrouve[]} */
    trouves = [];
  /** Range les fichiers d'un dossier, puis ceux de ses sous-dossiers. @param {DossierDeLaClasse} dossier @param {string} debut */
  const parcourir = async (dossier, debut) => {
    for await (const [nom, entree] of dossier.entries()) {
      const chemin = debut + nom;
      if (entree.kind === "file") trouves.push({ chemin, lire: () => entree.getFile() });
      else if (chemin !== "sauvegardes" && (debut || !partie || nom === partie)) await parcourir(entree, chemin + "/");
    }
  };
  if (!racine) return (await donneesDuNavigateur()).filter(({ chemin }) => chemin.startsWith(partie));
  await parcourir(racine, "");
  return trouves;
}

/** Ce qui sépare deux mots dans un document Word, OpenDocument ou Excel : un paragraphe, une case, un retour à la ligne, une
 *  tabulation. Les autres balises n'en séparent pas : Word coupe un prénom en morceaux quand on le corrige. */
const SEPARATEUR = /<\/(w:p|text:p|text:h|si|is|c|row)>|<(w:br|w:cr|w:tab|text:line-break|text:tab|text:s)\b[^>]*>/g;
/** Les caractères qu'un document écrit par un nom : « N'Golo » y est parfois « N&apos;Golo ». */
const CARACTERES_NOMMES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);
/** Le caractère d'un code : « apos », « #39 » ou « #x27 ». @param {string} code */
function caractereDuCode(code) {
  const nomme = CARACTERES_NOMMES.get(code.toLowerCase());
  if (nomme) return nomme;
  return String.fromCodePoint(/^#x/i.test(code) ? parseInt(code.slice(2), 16) : +code.slice(1));
}
/** Un texte où chaque code est redevenu son caractère. @param {string} texte */
const sansCodes = texte =>
  texte.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, code) => caractereDuCode(code));
/** Le texte d'un fichier : tel quel, ou tiré d'un document Word, OpenDocument ou Excel. @param {FichierTrouve} fichier @returns {Promise<string>} */
async function texteDuFichier({ chemin, lire }) {
  const contenu = await lire();
  if (!/\.(docx|odt|xlsx|ods)$/i.test(chemin)) return contenu.text();
  const archive = await lireZip(await contenu.arrayBuffer()),
    pages = archive.noms().filter((/** @type {string} */ nom) => /\.xml$/i.test(nom)),
    textes = await Promise.all(pages.map((/** @type {string} */ nom) => archive.texte(nom)));
  return sansCodes(
    textes
      .join(" ")
      .replace(SEPARATEUR, " ")
      .replace(/<[^>]*>/g, "")
  );
}

export { COPIE_D_UN_AUTRE_POSTE, COPIE_ILLISIBLE, fichiersDuDossier, texteDuFichier };

/* PDF, la bibliothèque : ouvrir un PDF pour le modifier, lire ses objets, l'enregistrer.
   Couche : fonctions (lecture/). Emploie page.js (le paquet rangé dans la page).
   Données : aucune ; des octets en entrée, des octets en sortie.
   Accroches : aucune ; employé par les autres modules pdf-*.js du dossier.
   Pourquoi ainsi : pdf.js (documents/documents.js) sait montrer un PDF, pas le modifier. Le cœur de @cantoo/pdf-lib
     (vendor/pdf-ecriture/, 31 Ko compressé) relit tous les objets du fichier et les réécrit tels quels : Glacis ne change
     que les flux de texte. Il est rangé compressé dans la page et n'est exécuté qu'au premier PDF colorié ; son empreinte
     est dans la politique de contenu de la page (build/politique_page.py). */
import { paquetDeLaPage } from "../coeur/page.js";

/** Ce que l'enseignant lit quand un PDF est refusé : ce qui se passe, et quoi faire. */
const PHRASES_DU_REFUS = Object.freeze({
  protege: "PDF protégé par un mot de passe ou contre les modifications : ouvrez une copie sans protection",
  illisible:
    "PDF abîmé, ou qui n'en est pas un : vérifiez qu'il s'ouvre dans votre lecteur de PDF, puis enregistrez-le de nouveau",
});

/** Un PDF que Glacis ne peut pas colorier : le motif dit pourquoi (« protege » : un mot de passe ou une interdiction de
 *  modifier ; « illisible » : fichier abîmé ou qui n'est pas un PDF). */
class PdfRefuse extends Error {
  /** @param {"protege" | "illisible"} motif @param {unknown} [cause] */
  constructor(motif, cause) {
    super(PHRASES_DU_REFUS[motif], { cause });
    this.motif = motif;
  }
}

/** Charge la bibliothèque, une seule fois : son texte, décompressé, devient un script de la page. */
async function chargerBibliotheque() {
  if (window.EcriturePdf) return;
  const code = await paquetDeLaPage("bibliothequeEcriturePdf");
  if (window.EcriturePdf) return; // deux demandes à la fois : la première l'a déjà exécutée
  const balise = document.createElement("script");
  balise.textContent = code;
  document.head.append(balise);
  balise.remove();
  if (!window.EcriturePdf) throw new Error("bibliothèque des PDF absente");
}

/** L'objet rangé sous une clé d'un dictionnaire, renvois suivis.
 *  @param {DictionnairePdf | undefined} dictionnaire @param {string} cle @returns {ObjetPdf | undefined} */
const lireCle = (dictionnaire, cle) => dictionnaire?.lookup(EcriturePdf.PDFName.of(cle));

/** Le dictionnaire rangé sous une clé (celui d'un flux compris). @param {DictionnairePdf | undefined} dictionnaire @param {string} cle
 *  @returns {DictionnairePdf | undefined} */
function lireDictionnaire(dictionnaire, cle) {
  const objet = lireCle(dictionnaire, cle);
  if (objet instanceof EcriturePdf.PDFStream) return objet.dict;
  return objet instanceof EcriturePdf.PDFDict ? objet : undefined;
}

/** Le nombre d'un objet, ou undefined si ce n'en est pas un. @param {ObjetPdf | undefined} objet */
const nombreLu = objet => (objet instanceof EcriturePdf.PDFNumber ? objet.asNumber() : undefined);

/** Le nom d'un objet, sans sa barre, ou undefined si ce n'en est pas un. @param {ObjetPdf | undefined} objet */
const nomLu = objet => (objet instanceof EcriturePdf.PDFName ? objet.decodeText() : undefined);

/** Les éléments d'une liste, renvois suivis (une liste vide si l'objet n'en est pas une).
 *  @param {ObjetPdf | undefined} objet @returns {Array<ObjetPdf | undefined>} */
const elementsLus = objet =>
  objet instanceof EcriturePdf.PDFArray ? Array.from({ length: objet.size() }, (_, rang) => objet.lookup(rang)) : [];

/** Le contenu décompressé d'un flux, un caractère par octet. @param {ObjetPdf | undefined} flux @returns {string} */
function texteDuFlux(flux) {
  if (!(flux instanceof EcriturePdf.PDFStream)) return "";
  const octets =
    flux instanceof EcriturePdf.PDFRawStream ? EcriturePdf.decodePDFRawStream(flux).decode() : flux.getContents();
  let texte = "";
  // par tranches : fromCharCode ne reçoit pas des centaines de milliers d'arguments d'un coup
  for (let i = 0; i < octets.length; i += 8192) texte += String.fromCharCode(...octets.subarray(i, i + 8192));
  return texte;
}

/** Un flux neuf, compressé, d'un texte où chaque caractère vaut un octet.
 *  @param {ContextePdf} contexte @param {string} texte @returns {FluxPdf} */
const fluxDuTexte = (contexte, texte) =>
  contexte.flateStream(Uint8Array.from(texte, caractere => caractere.charCodeAt(0)));

/** Ouvre un PDF pour le modifier : tous ses objets, et ses pages dans l'ordre. Refuse (PdfRefuse) un PDF protégé ou abîmé.
 *  @param {Uint8Array} octets @returns {Promise<{contexte: ContextePdf, pages: FeuillePdf[]}>} */
async function ouvrirPdf(octets) {
  await chargerBibliotheque();
  let contexte;
  try {
    contexte = await EcriturePdf.PDFParser.forBytesWithOptions(octets, 500).parseDocument();
  } catch (e) {
    throw new PdfRefuse("illisible", e);
  }
  if (contexte.lookup(contexte.trailerInfo.Encrypt)) throw new PdfRefuse("protege");
  const catalogue = contexte.lookup(contexte.trailerInfo.Root);
  const arbre = catalogue instanceof EcriturePdf.PDFDict ? lireDictionnaire(catalogue, "Pages") : undefined;
  if (!arbre || !("traverse" in arbre)) throw new PdfRefuse("illisible");
  /** @type {FeuillePdf[]} */
  const pages = [];
  /** @type {ArbreDesPagesPdf} */ (arbre).traverse(noeud => {
    if ("Resources" in noeud) pages.push(/** @type {FeuillePdf} */ (noeud));
  });
  return { contexte, pages: [...new Set(pages)] }; // une page rangée deux fois ne se colorie qu'une
}

/** Les octets du PDF modifié. @param {ContextePdf} contexte @returns {Promise<Uint8Array>} */
function enregistrerPdf(contexte) {
  contexte.header = EcriturePdf.PDFHeader.forVersion(1, 7); // les objets sont rangés compressés : PDF 1.5 au moins
  return EcriturePdf.PDFStreamWriter.forContext(contexte, 500).serializeToBuffer();
}

export { lireCle, lireDictionnaire, nombreLu, nomLu, elementsLus, texteDuFlux, fluxDuTexte, ouvrirPdf, enregistrerPdf };

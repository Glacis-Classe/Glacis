/* Fichiers LibreOffice (.odt) : ce que les modules qui lisent un texte LibreOffice ont en commun.
   · ouvrirOdt : ouvre le fichier et en lit les deux pages XML (le contenu ; les styles, en-têtes et pieds de page) ;
   · stylesOdt : un style, suivi de ceux dont il hérite, jusqu'à celui de départ ;
   · proprieteOdt : la première valeur d'une propriété dans cette suite ;
   · tousLesParagraphesOdt : les paragraphes d'une page, dans l'ordre ;
   · attributOdt, enfantOdt : un attribut, un enfant, cherchés dans leur espace de noms.
   Couche : socle (coeur/). Emploie la lecture des zip (xlsx-lecture.js : lireZip, pageXml).
   Données : aucune ; des octets en entrée, des arbres XML en sortie.
   Accroches : aucune. Employé par le coloriage des syllabes (lecture/odt-colorier.js), l'aperçu d'un .odt
     (documents/odt-html.js) et l'extraction des textes de lecture (tableaux/lecture-extraire.js).
   Pourquoi ainsi : dans un .odt, aucune mise en forme n'est écrite à côté du texte : chaque passage nomme un style, et ce
     style part d'un autre. Un même nom peut servir à deux familles (paragraphe, texte, case) et dans les deux pages. */
import { lireZip, pageXml } from "./xlsx-lecture.js";

/** Les espaces de noms d'un document LibreOffice (norme OpenDocument). */
const ODT_NS = Object.freeze({
  bureau: "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
  texte: "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
  style: "urn:oasis:names:tc:opendocument:xmlns:style:1.0",
  forme: "urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0",
  tableau: "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
  dessin: "urn:oasis:names:tc:opendocument:xmlns:drawing:1.0",
  trace: "urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0",
  lien: "http://www.w3.org/1999/xlink",
});
/** @typedef {keyof typeof ODT_NS} EspaceOdt */
/** Un fichier .odt ouvert ; styles : sa page des styles (absente d'un fichier très simple).
 *  @typedef {{zip: import("./xlsx-lecture.js").ArchiveZip, contenu: Document, styles: ?Document}} FichierOdt */
/** Rend un style d'une famille (« paragraph », « text », « table-cell », « graphic », « list »), suivi de ceux dont il hérite.
 *  @typedef {(famille: string, nom: ?string) => Element[]} ChaineOdt */

/** Un attribut d'un nœud, ou null. @param {Element | null | undefined} noeud @param {EspaceOdt} espace @param {string} nom
 *  @returns {?string} */
const attributOdt = (noeud, espace, nom) => noeud?.getAttributeNS(ODT_NS[espace], nom) ?? null;

/** Le premier enfant d'un nom donné. @param {Element | null | undefined} noeud @param {string} nomLocal
 *  @returns {Element | undefined} */
const enfantOdt = (noeud, nomLocal) => [...(noeud?.children ?? [])].find(enfant => enfant.localName === nomLocal);

/** Ouvre un document LibreOffice. Un document protégé par un mot de passe est refusé avec un message clair.
 *  @param {ArrayBuffer} octets le fichier .odt @returns {Promise<FichierOdt>} */
async function ouvrirOdt(octets) {
  const zip = await lireZip(octets);
  if (
    zip.noms().includes("encrypted-package") ||
    /encryption-data/.test((await zip.texte("META-INF/manifest.xml")) ?? "")
  )
    throw new Error("document protégé par un mot de passe : enregistrez-le sans mot de passe, puis recommencez");
  const contenu = await pageXml(zip, "content.xml");
  if (!contenu?.getElementsByTagNameNS(ODT_NS.bureau, "text").length) throw new Error("document LibreOffice illisible");
  return { zip, contenu, styles: await pageXml(zip, "styles.xml") };
}

/** Range les styles qui servent dans une page : les siens (« automatiques ») et ceux du document.
 *  @param {Document} page @param {?Document} styles la page des styles @returns {ChaineOdt} */
function stylesOdt(page, styles) {
  /** @type {Map<string, Element>} */
  const ranges = new Map();
  const zones = [styles?.getElementsByTagNameNS(ODT_NS.bureau, "styles")[0], stylesDeLaPage(page)];
  for (const style of zones.flatMap(zone => [...(zone?.children ?? [])])) {
    const nom = style.localName === "default-style" ? "" : attributOdt(style, "style", "name");
    const famille = style.localName === "list-style" ? "list" : attributOdt(style, "style", "family");
    if (nom !== null) ranges.set(`${famille}/${nom}`, style);
  }
  return (famille, nom) => {
    /** @type {Set<Element>} */
    const suite = new Set();
    let style = ranges.get(`${famille}/${nom ?? ""}`);
    while (style && !suite.has(style)) {
      suite.add(style);
      style = ranges.get(`${famille}/${attributOdt(style, "style", "parent-style-name") ?? ""}`);
    }
    return [...suite];
  };
}

/** Les styles propres à une page (« automatiques »). @param {Document} page @returns {Element | undefined} */
const stylesDeLaPage = page => page.getElementsByTagNameNS(ODT_NS.bureau, "automatic-styles")[0];

/** Tous les paragraphes et titres d'une page, dans l'ordre, ceux des tableaux et des cadres compris : leur rang désigne un
 *  paragraphe d'un module à l'autre. @param {Document} page @returns {Element[]} */
const tousLesParagraphesOdt = page =>
  [...page.getElementsByTagNameNS(ODT_NS.texte, "*")].filter(({ localName }) => localName === "p" || localName === "h");

/** La première valeur d'une propriété, du style le plus proche au plus lointain.
 *  @param {Element[]} chaine @param {string} groupe « text-properties », « paragraph-properties »…
 *  @param {EspaceOdt} espace @param {string} nom @returns {?string} */
function proprieteOdt(chaine, groupe, espace, nom) {
  for (const style of chaine) {
    const valeur = attributOdt(enfantOdt(style, groupe), espace, nom);
    if (valeur !== null) return valeur;
  }
  return null;
}

export { ODT_NS, attributOdt, enfantOdt, ouvrirOdt, stylesOdt, stylesDeLaPage, tousLesParagraphesOdt, proprieteOdt };

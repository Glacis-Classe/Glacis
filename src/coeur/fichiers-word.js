/* Fichiers Word (.docx) : ce que tous les modules qui lisent ou écrivent un document Word ont en commun.
   · W_NS, enfantsCorps : l'espace de noms de Word et les blocs du corps d'un document ;
   · ouvrirWord : ouvre le fichier, lit word/document.xml et en rend l'arbre et le corps (w:body ; un document sans
     corps est refusé par le message de l'appelant) ;
   · liensWord : les liens du document (images…), par leur identifiant ;
   · attributWord, enfantWord : un attribut Word (w:val…) et le premier enfant d'un nom donné, sans erreur sur un
     nœud absent ;
   · couleurDuFondWord : la couleur d'un fond (w:shd), trame comprise ;
   · paquetWord : l'enveloppe d'un .docx à écrire (types, liens, styles, images).
   Couche : socle (coeur/). Emploie la lecture et l'écriture des zip (xlsx-lecture.js : lireZip ; zip.js : Zip).
   Données : aucune ; des octets en entrée, un arbre XML ou un fichier (Blob) en sortie.
   Accroches : aucune. Employé par la fenêtre des documents (documents/word-html.js), la notice du remplaçant
     (remplacant/notice.js), le cahier journal (journee/cahier-journal-word.js), la sortie Word de l'Atelier
     (atelier/atelier-word.js) et l'extraction des textes de lecture (tableaux/lecture-extraire.js).
   Pourquoi ainsi : ces cinq modules répétaient chacun l'ouverture du fichier, la lecture des attributs ou l'enveloppe ;
     chacun garde ici son message d'erreur et sa façon de lire le texte (titres, listes, tableaux, images), qui
     diffèrent selon l'usage. La lecture d'un attribut cherche l'espace de noms de Word puis le nom « w:… » écrit tel
     quel. Le DOMParser du navigateur ne va chercher aucun fichier extérieur nommé dans le document. */
import { lireZip } from "./xlsx-lecture.js";
import { Zip } from "./zip.js";

const TYPES_OFFICE = "http://schemas.openxmlformats.org/package/2006";
const LIENS_OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/** Word (.docx) : l'espace de noms de word/document.xml, et les blocs du corps d'un document (paragraphes, tableaux),
   en entrant dans les contrôles de contenu (« sdt »). Rangés ici (avant : dans
   xlsx-lecture.js) : le cahier journal, la notice du remplaçant, la visualisation et la lecture s'en servent. */
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
/** Les paragraphes et tableaux du corps d'un document Word, dans l'ordre. @param {Element} body @returns {Element[]} */
function enfantsCorps(body) {
  const out = [];
  for (const enfant of body.children) {
    if (enfant.localName === "sdt") {
      const contenu = [...enfant.children].find(enfant => enfant.localName === "sdtContent");
      if (contenu) out.push(...enfantsCorps(contenu));
    } else out.push(enfant);
  }
  return out;
}

/** Ouvre un document Word : son zip, l'arbre de word/document.xml et son corps (w:body).
 *  @param {ArrayBuffer} octets le fichier .docx
 *  @param {string} [messageIllisible] le message de l'erreur quand le fichier n'a pas de texte ou pas de corps
 *  @returns {Promise<{zip: import("./xlsx-lecture.js").ArchiveZip, arbre: Document, corps: Element}>} */
async function ouvrirWord(octets, messageIllisible = "document Word illisible") {
  const zip = await lireZip(octets),
    xml = await zip.texte("word/document.xml");
  if (!xml) throw new Error(messageIllisible);
  const arbre = new DOMParser().parseFromString(xml, "application/xml"),
    corps = arbre.getElementsByTagNameNS(W_NS, "body")[0];
  // un document sans corps (abîmé, ou qui n'est pas un texte Word) : le message de l'appelant, pas une erreur technique
  // plus loin chez chacun (la fenêtre des documents, le cahier journal, la notice du remplaçant la rencontraient)
  if (!corps) throw new Error(messageIllisible);
  return { zip, arbre, corps };
}

/** Les liens du document (word/_rels/document.xml.rels) : identifiant → chemin (une image, par exemple).
 *  @param {import("./xlsx-lecture.js").ArchiveZip} zip le fichier ouvert par ouvrirWord
 *  @returns {Promise<Object<string, string>>} */
async function liensWord(zip) {
  /** @type {Object<string, string>} sans prototype : un identifiant « constructor » ou « __proto__ » écrit dans le
   *  fichier reste un identifiant comme un autre */
  const liens = Object.create(null);
  const xml = await zip.texte("word/_rels/document.xml.rels");
  if (!xml) return liens;
  for (const relation of new DOMParser().parseFromString(xml, "application/xml").getElementsByTagName("Relationship"))
    liens[String(relation.getAttribute("Id"))] = /** @type {string} */ (relation.getAttribute("Target"));
  return liens;
}

/** Un attribut Word (« val », « type »…) d'un nœud, ou null si le nœud manque.
 *  @param {Element|null|undefined} noeud @param {string} nom le nom sans « w: » @returns {string|null} */
function attributWord(noeud, nom) {
  if (!noeud) return null;
  return noeud.getAttributeNS(W_NS, nom) ?? noeud.getAttribute("w:" + nom);
}

/** Le premier enfant direct d'un nœud Word qui porte ce nom local (« rPr », « b »…) ; null si le nœud manque.
 *  @param {Element|null|undefined} noeud @param {string} nomLocal @returns {Element|null|undefined} */
function enfantWord(noeud, nomLocal) {
  if (!noeud) return null;
  return [...noeud.children].find(enfant => enfant.localName === nomLocal);
}

/** Tous les paragraphes d'une partie de document, dans l'ordre, ceux des tableaux et des zones de texte compris : leur rang
 *  désigne un paragraphe d'un module à l'autre. @param {Element | Document} partie @returns {Element[]} */
const tousLesParagraphesWord = partie => [...partie.getElementsByTagNameNS(W_NS, "p")];

/** L'enveloppe d'un document Word à écrire : types des parties, lien vers le document et vers ses styles, images.
 *  @param {{documentXml: string, stylesXml: string, liensXml?: string, images?: ?Object<string, Uint8Array>}} parties
 *    liensXml : les liens des images (<Relationship…/>) ; images : leur chemin dans le zip → octets (au format PNG)
 *  @returns {Blob} le fichier .docx */
function paquetWord({ documentXml, stylesXml, liensXml = "", images = null }) {
  const entete = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    typeDuDocument = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
    typeDesStyles = "application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml";
  const typePng = images ? `<Default Extension="png" ContentType="image/png"/>` : "";
  return Zip.creer({
    "[Content_Types].xml":
      entete +
      `<Types xmlns="${TYPES_OFFICE}/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>${typePng}` +
      `<Override PartName="/word/document.xml" ContentType="${typeDuDocument}"/>` +
      `<Override PartName="/word/styles.xml" ContentType="${typeDesStyles}"/></Types>`,
    "_rels/.rels":
      entete +
      `<Relationships xmlns="${TYPES_OFFICE}/relationships">` +
      `<Relationship Id="rId1" Type="${LIENS_OFFICE}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels":
      entete +
      `<Relationships xmlns="${TYPES_OFFICE}/relationships">` +
      `<Relationship Id="rId1" Type="${LIENS_OFFICE}/styles" Target="styles.xml"/>${liensXml}</Relationships>`,
    "word/document.xml": documentXml,
    "word/styles.xml": stylesXml,
    ...images,
  });
}

/** La couleur d'un fond (w:shd), « rrggbb », null s'il n'y en a pas. Une trame (« pct15 ») mêle 15 parts de son encre à 85
 *  de son papier : c'est le gris que Word pose d'un bouton. @param {?Element | undefined} proprietes le nœud qui la contient
 *  @returns {?string} */
function couleurDuFondWord(proprietes) {
  const trame = enfantWord(proprietes, "shd"),
    sorte = attributWord(trame, "val") ?? "",
    papier = attributWord(trame, "fill") ?? "auto",
    encre = sorte === "solid" ? 100 : Number(/^pct(\d+)$/.exec(sorte)?.[1] ?? 0);
  if (!encre && papier === "auto") return null;
  return melangeDeCouleurs(attributWord(trame, "color") ?? "auto", papier, encre / 100);
}

/** Le mélange de deux couleurs « rrggbb » (« auto » : noir pour l'encre, blanc pour le papier).
 *  @param {string} encre @param {string} papier @param {number} part celle de l'encre, de 0 à 1 */
function melangeDeCouleurs(encre, papier, part) {
  const lire = /** @type {(couleur: string, sinon: string) => string} */ (couleur, sinon) =>
      /^[0-9a-f]{6}$/i.test(couleur) ? couleur : sinon,
    [dessus, dessous] = [lire(encre, "000000"), lire(papier, "ffffff")];
  return [0, 2, 4]
    .map(debut => [dessus, dessous].map(couleur => parseInt(couleur.slice(debut, debut + 2), 16)))
    .map(([haut, bas]) => Math.round(haut * part + bas * (1 - part)))
    .map(valeur => valeur.toString(16).padStart(2, "0"))
    .join("");
}

export {
  W_NS,
  enfantsCorps,
  ouvrirWord,
  liensWord,
  attributWord,
  enfantWord,
  tousLesParagraphesWord,
  paquetWord,
  couleurDuFondWord,
};

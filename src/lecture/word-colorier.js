/* Word, colorier : donne aux syllabes d'un document .docx leurs couleurs, sans toucher à sa mise en page.
   Couche : fonctions (lecture/). Emploie document-colorie.js, word-encres.js et le socle (fichiers-word.js, lireZip).
   Données : aucune : les octets d'un .docx en entrée, ceux du document colorié en sortie.
   Accroches : aucune.
   Pourquoi ainsi : un passage de Word (w:r) n'a qu'une couleur : il est coupé là où elle change, et chaque morceau garde
     toute sa mise en forme. Word refuse un document dont les propriétés ne sont pas dans son ordre : la couleur et le
     trait vont chacun à leur place. Le texte retiré d'un suivi de modifications et les codes de champ ne se lisent pas. */
import { enfantWord, tousLesParagraphesWord, W_NS } from "../coeur/fichiers-word.js";
import { lireZip, pageXml } from "../coeur/xlsx-lecture.js";
import { couperSelonLesCouleurs, nouveauBilan, refaireLeFichier } from "./document-colorie.js";
import { cadreDuParagraphe, ecritureDuPassage, rangerLesStyles } from "./word-encres.js";
import { parentWord } from "./word-tableaux.js";

/** @typedef {import("./document-colorie.js").BilanDuDocument} BilanDuDocument */
/** @typedef {import("./document-colorie.js").MorceauColorie} MorceauColorie */
/** @typedef {import("./document-colorie.js").ReglagesDuDocument} ReglagesDuDocument */
/** Un texte (w:t) et l'écriture de son passage.
 *  @typedef {import("./document-colorie.js").TexteDuFichier<Element> & {souligne: boolean}} TexteWord */

/** Les premiers octets d'un .doc, et d'un .docx protégé par un mot de passe : Word range les deux de la même façon. */
const MARQUE_DES_ANCIENS_FICHIERS = [0xd0, 0xcf, 0x11, 0xe0];
const PAGES_AVEC_DU_TEXTE = /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;
const SANS_TEXTE_LU = "pPr rPr rt txbxContent Fallback del moveFrom delText instrText anchor".split(" ");
/** Ce qui sépare ou remplace des lettres sans en être. @type {Map<string, string>} */
const SIGNES_WORD = new Map([
  ["tab", " "],
  ["ptab", " "],
  ["sym", " "],
  ["inline", " "],
  ["br", "\n"],
  ["cr", "\n"],
  ["noBreakHyphen", "-"],
]);
/** L'ordre imposé des propriétés d'un passage : celles qui vont avant la couleur, celles qui vont avant le soulignement. */
const AVANT_LA_COULEUR = (
    "rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish " +
    "webHidden"
  ).split(" "),
  AVANT_LE_TRAIT = [...AVANT_LA_COULEUR, ..."color spacing w kern position sz szCs highlight".split(" ")];

/** Le texte que Word affiche : sans « preserve », il ne montre pas les espaces du bord. @param {Element} noeud w:t */
const texteAffiche = noeud =>
  noeud.closest("[*|space]")?.getAttribute("xml:space") === "preserve"
    ? noeud.textContent
    : noeud.textContent.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, "");

/** Lit un paragraphe : son texte, et les nœuds d'où il vient. @param {Element} paragraphe
 *  @param {import("./word-encres.js").StylesWord} styles @returns {{texte: string, textes: TexteWord[]}} */
function lireLeParagraphe(paragraphe, styles) {
  const cadre = cadreDuParagraphe(paragraphe, styles);
  /** @type {TexteWord[]} */
  const textes = [];
  let texte = "";
  /** Lit un nœud et ce qu'il contient, dans l'ordre. @param {Element} parent */
  const parcourir = parent => {
    for (const noeud of parent.children) {
      if (SANS_TEXTE_LU.includes(noeud.localName)) continue;
      if (noeud.localName !== "t" || noeud.namespaceURI !== W_NS || parent.localName !== "r") {
        texte += SIGNES_WORD.get(noeud.localName) ?? "";
        parcourir(noeud);
        continue;
      }
      const { pictogrammes, ...ecriture } = ecritureDuPassage(parent, cadre, styles),
        ecrit = texteAffiche(noeud);
      if (!pictogrammes) textes.push({ noeud, texte: ecrit, debut: texte.length, ...ecriture });
      texte += pictogrammes ? " " : ecrit;
    }
  };
  parcourir(paragraphe);
  return { texte, textes };
}

/** Pose une propriété dans la mise en forme d'un passage, à sa place, à la place de l'ancienne.
 *  @param {Element} proprietes w:rPr @param {string} nomLocal @param {string[]} avant celles qui la précèdent
 *  @param {Array<[string, string]>} attributs */
function poserPropriete(proprietes, nomLocal, avant, attributs) {
  enfantWord(proprietes, nomLocal)?.remove();
  const propriete = proprietes.ownerDocument.createElementNS(W_NS, `w:${nomLocal}`);
  for (const [nom, valeur] of attributs) propriete.setAttributeNS(W_NS, `w:${nom}`, valeur);
  const suivante = [...proprietes.children].find(enfant => !avant.includes(enfant.localName));
  proprietes.insertBefore(propriete, suivante ?? null);
}

/** Un passage neuf, à la mise en forme d'un autre, qui n'écrit qu'un morceau de son texte.
 *  @param {Element} passage @param {string} texte @param {MorceauColorie} morceau @param {boolean} souligne */
function passageColorie(passage, texte, { teinte, trait }, souligne) {
  const arbre = passage.ownerDocument,
    neuf = /** @type {Element} */ (passage.cloneNode(false)),
    proprietes = /** @type {Element} */ (
      enfantWord(passage, "rPr")?.cloneNode(true) ?? arbre.createElementNS(W_NS, "w:rPr")
    ),
    ecrit = arbre.createElementNS(W_NS, "w:t");
  if (teinte) poserPropriete(proprietes, "color", AVANT_LA_COULEUR, [["val", enCouleurWord(teinte)]]);
  if (trait && !souligne)
    poserPropriete(proprietes, "u", AVANT_LE_TRAIT, [
      ["val", "single"],
      ["color", enCouleurWord(trait)],
    ]);
  ecrit.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
  ecrit.textContent = texte;
  neuf.append(...(proprietes.childElementCount ? [proprietes] : []), ecrit);
  return neuf;
}

/** « #ff0000 » s'écrit « FF0000 » dans un document Word. @param {string} teinte */
const enCouleurWord = teinte => teinte.replace("#", "").toUpperCase();

/** Remplace un texte par ses morceaux coloriés : ce qui le précède dans son passage passe devant, ce qui le suit y reste.
 *  @param {Element} noeud w:t @param {string} texte @param {MorceauColorie[]} morceaux @param {boolean} souligne */
function remplacerLeTexte(noeud, texte, morceaux, souligne) {
  const passage = /** @type {Element} */ (noeud.parentElement),
    proprietes = enfantWord(passage, "rPr"),
    enfants = [...passage.childNodes],
    precedents = enfants.slice(0, enfants.indexOf(noeud)).filter(enfant => enfant !== proprietes);
  if (precedents.length) {
    const devant = /** @type {Element} */ (passage.cloneNode(false));
    if (proprietes) devant.append(proprietes.cloneNode(true));
    devant.append(...precedents);
    passage.before(devant);
  }
  passage.before(
    ...morceaux.map(morceau => passageColorie(passage, texte.slice(morceau.debut, morceau.fin), morceau, souligne))
  );
  noeud.remove();
  if ([...passage.children].every(enfant => enfant === proprietes)) passage.remove();
}

/** Une zone de texte est écrite deux fois : pour Word, et une copie pour les anciens Word. Rend le paragraphe dont un autre
 *  est la copie (lui-même s'il n'en est pas une). @param {Element} paragraphe @returns {Element} */
function originalDeLaCopie(paragraphe) {
  const copie = parentWord(paragraphe, "Fallback"),
    choix = copie?.parentElement?.getElementsByTagNameNS("*", "Choice")[0];
  if (!copie || !choix) return paragraphe;
  return tousLesParagraphesWord(choix)[tousLesParagraphesWord(copie).indexOf(paragraphe)] ?? paragraphe;
}

/** Colorie une page du fichier. La copie d'une zone de texte pour les anciens Word reçoit ses couleurs sans être comptée.
 *  @param {Document} page @param {import("./word-encres.js").StylesWord} styles @param {ReglagesDuDocument} reglages
 *  @param {BilanDuDocument} bilan */
function colorierLaPageWord(page, styles, reglages, bilan) {
  // toutes les écritures sont lues avant la première coupe : le cadre d'un paragraphe dépend de ce qui l'entoure
  const epargnes = new Set(reglages.epargnes),
    tous = tousLesParagraphesWord(page),
    paragraphes = tous
      .filter(paragraphe => !epargnes.size || !epargnes.has(tous.indexOf(originalDeLaCopie(paragraphe))))
      .map(paragraphe => ({
        ...lireLeParagraphe(paragraphe, styles),
        compte: parentWord(paragraphe, "Fallback") ? nouveauBilan() : bilan,
      }));
  for (const { texte, textes, compte } of paragraphes) {
    if (!texte.trim()) continue;
    const soulignes = new Set(textes.filter(({ souligne }) => souligne).map(({ noeud }) => noeud));
    for (const { noeud, texte: ecrit, morceaux } of couperSelonLesCouleurs(texte, textes, reglages, compte))
      remplacerLeTexte(noeud, ecrit, morceaux, soulignes.has(noeud));
  }
}

/** Colorie les syllabes d'un document Word : son texte, ses tableaux, ses zones de texte, ses en-têtes et ses notes.
 *  @param {ArrayBuffer} octets le .docx
 *  @param {ReglagesDuDocument} reglages les couleurs, le découpage et ce qu'il faut épargner
 *  @returns {Promise<{octets: Uint8Array, bilan: BilanDuDocument}>} le .docx colorié, et ce qui a été fait */
async function colorierWord(octets, reglages) {
  if (MARQUE_DES_ANCIENS_FICHIERS.every((octet, rang) => new Uint8Array(octets)[rang] === octet))
    throw new Error(
      "document protégé par un mot de passe, ou d'un ancien Word (.doc) : enregistrez-le en .docx ordinaire"
    );
  const zip = await lireZip(octets),
    styles = rangerLesStyles(await pageXml(zip, "word/styles.xml")),
    bilan = nouveauBilan();
  /** @type {Map<string, Document>} */
  const pages = new Map();
  for (const nom of zip.noms().filter(chemin => PAGES_AVEC_DU_TEXTE.test(chemin))) {
    const page = await pageXml(zip, nom);
    if (page) pages.set(nom, page);
  }
  if (!pages.get("word/document.xml")?.getElementsByTagNameNS(W_NS, "body").length)
    throw new Error("document Word illisible");
  for (const [nom, page] of pages) {
    const epargnes = nom === "word/document.xml" ? reglages.epargnes : [];
    colorierLaPageWord(page, styles, { ...reglages, epargnes }, bilan);
  }
  return { octets: await refaireLeFichier(zip, pages), bilan };
}

export { colorierWord };

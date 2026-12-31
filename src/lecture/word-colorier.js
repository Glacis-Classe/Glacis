/* Word, colorier : donne aux syllabes d'un document .docx leurs couleurs, sans toucher à sa mise en page.
   Couche : fonctions (lecture/). Emploie document-colorie.js, teintes.js, word-encres.js et le socle (fichiers-word.js, lireZip).
   Données : aucune : les octets d'un .docx en entrée, ceux du document colorié en sortie.
   Accroches : aucune.
   Pourquoi ainsi : un passage de Word (w:r) n'a qu'une couleur : il est coupé là où elle change, et chaque morceau garde
     toute sa mise en forme. Word refuse un document dont les propriétés ne sont pas dans son ordre : la couleur, le
     trait et le fond vont chacun à leur place. Le texte retiré d'un suivi de modifications et les codes de champ ne se lisent pas. */
import { enfantWord, tousLesParagraphesWord, W_NS } from "../coeur/fichiers-word.js";
import { lireZip, pageXml } from "../coeur/xlsx-lecture.js";
import {
  couperSelonLesCouleurs,
  fondDeLaSyllabe,
  LANGUE_SANS_DICTIONNAIRE,
  nouveauBilan,
  PETIT_VIDE,
  refaireLeFichier,
} from "./document-colorie.js";
import { lireTeinte } from "./teintes.js";
import { cadreDuParagraphe, ecritureDuPassage, rangerLesStyles } from "./word-encres.js";
import { parentWord } from "./word-tableaux.js";
import { lireLeTheme } from "./word-theme.js";

/** @typedef {import("./document-colorie.js").BilanDuDocument} BilanDuDocument */
/** @typedef {import("./document-colorie.js").MorceauColorie} MorceauColorie */
/** @typedef {import("./document-colorie.js").ReglagesDuDocument} ReglagesDuDocument */
/** Un texte (w:t) et l'écriture de son passage.
 *  @typedef {import("./document-colorie.js").TexteDuFichier<Element> & {surligne: boolean}} TexteWord */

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
/** L'ordre imposé des propriétés d'un passage. */
const ORDRE_DES_PROPRIETES = (
  "rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish " +
  "webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang"
).split(" ");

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
 *  @param {Element} proprietes w:rPr @param {string} nomLocal @param {string} [valeur] rien : sa présence suffit
 *  @param {Record<string, string>} [precisions] ses autres attributs */
function poserPropriete(proprietes, nomLocal, valeur = "", precisions = {}) {
  enfantWord(proprietes, nomLocal)?.remove();
  const avant = ORDRE_DES_PROPRIETES.slice(0, ORDRE_DES_PROPRIETES.indexOf(nomLocal)),
    propriete = proprietes.ownerDocument.createElementNS(W_NS, `w:${nomLocal}`);
  if (valeur) propriete.setAttributeNS(W_NS, "w:val", valeur);
  for (const [nom, precision] of Object.entries(precisions)) propriete.setAttributeNS(W_NS, `w:${nom}`, precision);
  const suivante = [...proprietes.children].find(enfant => !avant.includes(enfant.localName));
  proprietes.insertBefore(propriete, suivante ?? null);
}

/** Un passage neuf, à la mise en forme d'un autre. @param {Element} passage @param {string} texte ce qu'il écrit
 *  @param {(proprietes: Element) => void} habiller change sa mise en forme @returns {Element} */
function passageNeuf(passage, texte, habiller) {
  const arbre = passage.ownerDocument,
    neuf = /** @type {Element} */ (passage.cloneNode(false)),
    proprietes = /** @type {Element} */ (
      enfantWord(passage, "rPr")?.cloneNode(true) ?? arbre.createElementNS(W_NS, "w:rPr")
    ),
    ecrit = arbre.createElementNS(W_NS, "w:t");
  habiller(proprietes);
  ecrit.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
  ecrit.textContent = texte;
  neuf.append(...(proprietes.childElementCount ? [proprietes] : []), ecrit);
  return neuf;
}

/** Donne sa teinte à un passage : la couleur, et la façon de tracer ses lettres.
 *  @param {Element} proprietes w:rPr @param {string} teinte @param {TexteWord} source */
function poserLaTeinte(proprietes, teinte, source) {
  const { couleur, trace } = lireTeinte(teinte),
    fond = fondDeLaSyllabe(trace, source);
  if (trace === "gras") poserPropriete(proprietes, "b");
  if (trace === "maigre") poserPropriete(proprietes, "b", "0");
  if (trace === "creux") poserPropriete(proprietes, "outline");
  poserPropriete(proprietes, "color", enCouleurWord(couleur));
  if (fond === "") enfantWord(proprietes, "shd")?.remove();
  if (!fond) return;
  if (source.surligne) poserPropriete(proprietes, "highlight", "none"); // le surligneur cacherait le fond
  poserPropriete(proprietes, "shd", "clear", { color: "auto", fill: enCouleurWord(fond) });
}

/** Écrit un passage dans une langue sans dictionnaire. @param {Element} proprietes w:rPr */
function epargnerAuCorrecteur(proprietes) {
  const { langue, pays } = LANGUE_SANS_DICTIONNAIRE;
  poserPropriete(proprietes, "noProof");
  poserPropriete(proprietes, "lang", `${langue}-${pays}`);
}

/** Un morceau d'un passage dans un passage à lui, précédé d'un petit vide s'il le faut.
 *  @param {Element} passage @param {TexteWord} source @param {MorceauColorie} morceau @returns {Element[]} */
function passagesColories(passage, source, { debut, fin, teinte, trait, vide, sansCorrecteur }) {
  const colorie = passageNeuf(passage, source.texte.slice(debut, fin), proprietes => {
    if (teinte) poserLaTeinte(proprietes, teinte, source);
    if (trait) poserPropriete(proprietes, "u", "single", { color: enCouleurWord(trait) });
    if (sansCorrecteur) epargnerAuCorrecteur(proprietes);
  });
  if (!vide) return [colorie];
  const petitVide = passageNeuf(passage, PETIT_VIDE.signe, proprietes => {
    poserPropriete(proprietes, "spacing", String(PETIT_VIDE.espacement * 20)); // en vingtièmes de point
    for (const taille of ["sz", "szCs"]) poserPropriete(proprietes, taille, String(PETIT_VIDE.taille * 2)); // en demi-points
    epargnerAuCorrecteur(proprietes);
  });
  return [petitVide, colorie];
}

/** « #ff0000 » s'écrit « FF0000 » dans un document Word. @param {string} teinte */
const enCouleurWord = teinte => teinte.replace("#", "").toUpperCase();

/** Remplace un texte par ses morceaux coloriés : ce qui le précède dans son passage passe devant, ce qui le suit y reste.
 *  @param {TexteWord} source @param {MorceauColorie[]} morceaux */
function remplacerLeTexte(source, morceaux) {
  const { noeud } = source,
    passage = /** @type {Element} */ (noeud.parentElement),
    proprietes = enfantWord(passage, "rPr"),
    enfants = [...passage.childNodes],
    precedents = enfants.slice(0, enfants.indexOf(noeud)).filter(enfant => enfant !== proprietes);
  if (precedents.length) {
    const devant = /** @type {Element} */ (passage.cloneNode(false));
    if (proprietes) devant.append(proprietes.cloneNode(true));
    devant.append(...precedents);
    passage.before(devant);
  }
  passage.before(...morceaux.flatMap(morceau => passagesColories(passage, source, morceau)));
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
 *  @param {BilanDuDocument} bilan @param {boolean} principale vrai pour le texte du document, faux pour un en-tête ou des notes */
function colorierLaPageWord(page, styles, reglages, bilan, principale) {
  // toutes les écritures sont lues avant la première coupe : le cadre d'un paragraphe dépend de ce qui l'entoure
  const epargnes = new Set(reglages.epargnes),
    rangs = new Map(tousLesParagraphesWord(page).map((paragraphe, rang) => [paragraphe, rang])),
    paragraphes = [...rangs.keys()]
      .map(paragraphe => ({ paragraphe, rang: rangs.get(originalDeLaCopie(paragraphe)) ?? null }))
      .filter(({ rang }) => rang === null || !epargnes.has(rang))
      .map(({ paragraphe, rang }) => ({
        ...lireLeParagraphe(paragraphe, styles),
        lieu: principale ? rang : null,
        compte: parentWord(paragraphe, "Fallback") ? nouveauBilan() : bilan,
      }));
  for (const { texte, textes, compte, lieu } of paragraphes) {
    if (!texte.trim()) continue;
    for (const { source, morceaux } of couperSelonLesCouleurs(texte, textes, reglages, compte, lieu))
      remplacerLeTexte(source, morceaux);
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
    styles = rangerLesStyles(await pageXml(zip, "word/styles.xml"), await lireLeTheme(zip)),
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
    const principale = nom === "word/document.xml";
    colorierLaPageWord(page, styles, { ...reglages, epargnes: principale ? reglages.epargnes : [] }, bilan, principale);
  }
  return { octets: await refaireLeFichier(zip, pages), bilan };
}

export { colorierWord };

/* Word, les encres : l'écriture d'un passage peut-elle recevoir les couleurs des syllabes ?
   Couche : fonctions (lecture/). Emploie coeur/fichiers-word.js, encre-sombre.js, word-formes.js et word-tableaux.js.
   Données : aucune.
   Accroches : aucune ; employé par word-colorier.js.
   Pourquoi ainsi : la couleur d'un mot est rarement écrite à côté de lui : elle vient du passage, de son style, du style du
     paragraphe, du tableau ou de la forme, dans cet ordre. Sans couleur nulle part, Word écrit en noir, ou en blanc sur un
     fond foncé : sur un fond foncé, rien n'est recolorié. */
import { attributWord, enfantWord, W_NS } from "../coeur/fichiers-word.js";
import { estFondSombre, estPoliceDePictogrammes, estSombreEcrite } from "./encre-sombre.js";
import { formeDeLaZone } from "./word-formes.js";
import { stylesDeLaCase } from "./word-tableaux.js";

/** L'écriture d'un passage. recoloriable : elle est foncée, sur un fond clair ; souligne : elle l'est déjà ; pictogrammes :
 *  ses lettres sont des dessins. @typedef {{recoloriable: boolean, souligne: boolean, pictogrammes: boolean}} EcritureWord */
/** Ce qui entoure un paragraphe et compte pour ses passages : les mises en forme de texte dont il hérite, son fond, et si
 *  la forme qui le porte écrit en clair. @typedef {{textes: Element[], fondSombre: boolean, texteClair: boolean}} CadreWord */

const SURLIGNAGES_SOMBRES =
  "black blue red magenta darkBlue darkCyan darkGreen darkMagenta darkRed darkYellow darkGray".split(" ");

/** Les nœuds sans les absents. @param {Array<?Element | undefined>} noeuds @returns {Element[]} */
const presents = noeuds => noeuds.filter(noeud => !!noeud);

/** La trame d'un fond (w:shd) : vrai si foncé, faux si clair, null s'il n'y en a pas.
 *  @param {?Element | undefined} proprietes le nœud qui la contient @returns {?boolean} */
function trameSombre(proprietes) {
  const trame = enfantWord(proprietes, "shd"),
    couleur = attributWord(trame, attributWord(trame, "val") === "solid" ? "color" : "fill");
  if (!couleur || couleur === "auto") return attributWord(trame, "val") === "solid" ? true : null;
  return estFondSombre(couleur);
}

/** La première réponse d'une liste de questions. @template T @param {Array<?T>} reponses @returns {?T} */
const premiereReponse = reponses => reponses.find(reponse => reponse !== null) ?? null;

/** Les styles d'un document Word. chaine : un style, suivi de ceux dont il part ; ordinaire : celui des paragraphes qui
 *  n'en nomment pas ; defauts : la mise en forme de départ de tout le document.
 *  @typedef {{chaine: (identifiant: ?string) => Element[], ordinaire: string, defauts: ?Element}} StylesWord */

/** Range les styles d'un document. @param {?Document} arbre word/styles.xml @returns {StylesWord} */
function rangerLesStyles(arbre) {
  /** @type {Map<string, Element>} */
  const parIdentifiant = new Map();
  let ordinaire = "";
  for (const style of arbre?.getElementsByTagNameNS(W_NS, "style") ?? []) {
    const identifiant = attributWord(style, "styleId") ?? "",
      parDefaut = ["1", "true"].includes(attributWord(style, "default") ?? "");
    parIdentifiant.set(identifiant, style);
    if (parDefaut && attributWord(style, "type") === "paragraph") ordinaire = identifiant;
  }
  /** @type {StylesWord["chaine"]} */
  const chaine = identifiant => {
    /** @type {Set<Element>} */
    const suite = new Set();
    let style = parIdentifiant.get(identifiant ?? "");
    while (style && !suite.has(style)) {
      suite.add(style); // un style qui partirait de lui-même ne fait pas tourner en rond
      style = parIdentifiant.get(attributWord(enfantWord(style, "basedOn"), "val") ?? "");
    }
    return [...suite];
  };
  return { chaine, ordinaire, defauts: arbre?.getElementsByTagNameNS(W_NS, "rPrDefault")[0] ?? null };
}

/** Le cadre d'un paragraphe : on remonte de parent en parent jusqu'au premier fond. Une forme arrête la montée : au-delà,
 *  c'est le paragraphe où elle est accrochée, qui ne dit rien de son texte.
 *  @param {Element} paragraphe @param {StylesWord} styles @returns {CadreWord} */
function cadreDuParagraphe(paragraphe, styles) {
  const proprietes = enfantWord(paragraphe, "pPr"),
    chaine = styles.chaine(attributWord(enfantWord(proprietes, "pStyle"), "val") ?? styles.ordinaire),
    sources = [...chaine];
  let fond = premiereReponse([proprietes, ...chaine.map(style => enfantWord(style, "pPr"))].map(trameSombre)),
    /** @type {?import("./word-formes.js").FormeWord} */
    forme = null;
  for (let parent = paragraphe.parentElement; parent && !forme; parent = parent.parentElement) {
    if (parent.localName === "tc") {
      const duTableau = stylesDeLaCase(parent, styles.chaine),
        fonds = duTableau.flatMap(noeud => [enfantWord(noeud, "tcPr"), enfantWord(noeud, "tblPr")]);
      sources.push(...duTableau);
      fond ??= premiereReponse([enfantWord(parent, "tcPr"), ...fonds].map(trameSombre));
    } else if (parent.localName === "tbl") fond ??= trameSombre(enfantWord(parent, "tblPr"));
    else if (parent.localName === "txbxContent") {
      forme = formeDeLaZone(parent);
      fond ??= forme.fondSombre;
    }
  }
  const textes = presents([...sources, styles.defauts].map(noeud => enfantWord(noeud, "rPr")));
  return { textes, fondSombre: fond === true, texteClair: forme?.texteClair === true };
}

/** L'écriture d'un passage (w:r). @param {Element} passage @param {CadreWord} cadre celui de son paragraphe
 *  @param {StylesWord} styles @returns {EcritureWord} */
function ecritureDuPassage(passage, cadre, styles) {
  const propres = enfantWord(passage, "rPr"),
    duStyle = styles.chaine(attributWord(enfantWord(propres, "rStyle"), "val")),
    cascade = presents([propres, ...duStyle.map(style => enfantWord(style, "rPr")), ...cadre.textes]),
    lire = /** @type {(nomLocal: string, attribut: string) => ?string} */ (nomLocal, attribut) =>
      premiereReponse(cascade.map(proprietes => attributWord(enfantWord(proprietes, nomLocal), attribut))),
    couleur = lire("color", "val"),
    surlignage = lire("highlight", "val"),
    encreSombre = couleur === null ? !cadre.texteClair : couleur === "auto" || estSombreEcrite(couleur);
  let fondSombre = premiereReponse(cascade.map(trameSombre)) ?? cadre.fondSombre;
  if (surlignage && surlignage !== "none") fondSombre = SURLIGNAGES_SOMBRES.includes(surlignage);
  return {
    recoloriable: encreSombre && !fondSombre,
    souligne: !["none", null].includes(lire("u", "val")),
    pictogrammes: estPoliceDePictogrammes(lire("rFonts", "ascii")),
  };
}

export { rangerLesStyles, cadreDuParagraphe, ecritureDuPassage };

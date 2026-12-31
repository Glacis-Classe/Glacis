/* Word, les encres : l'écriture d'un passage peut-elle recevoir les couleurs des syllabes ?
   Couche : fonctions (lecture/). Emploie coeur/fichiers-word.js, encre-sombre.js, word-formes.js et word-tableaux.js.
   Données : aucune.
   Accroches : aucune ; employé par word-colorier.js.
   Pourquoi ainsi : la couleur d'un mot est rarement écrite à côté de lui : elle vient du passage, de son style, du style du
     paragraphe, du tableau ou de la forme, dans cet ordre. Sans couleur nulle part, Word écrit en noir, ou en blanc sur un
     fond foncé : sur un fond foncé, rien n'est recolorié. */
import { attributWord, couleurDuFondWord, enfantWord, W_NS } from "../coeur/fichiers-word.js";
import { estFondSombre, estPoliceDePictogrammes, estSombreEcrite } from "./encre-sombre.js";
import { formeDeLaZone } from "./word-formes.js";
import { stylesDeLaCase } from "./word-tableaux.js";

/** L'écriture d'un passage. recoloriable : elle est foncée, sur un fond clair ; souligne : elle l'est déjà ; pictogrammes :
 *  ses lettres sont des dessins ; fond : la couleur derrière elles (« rrggbb », null : aucune) ; fondDuPassage : elle est
 *  écrite sur le passage lui-même ; surligne : c'est un coup de surligneur.
 *  @typedef {{recoloriable: boolean, souligne: boolean, pictogrammes: boolean, fond: ?string, fondDuPassage: boolean,
 *    surligne: boolean}} EcritureWord */
/** Ce qui entoure un paragraphe et compte pour ses passages : les mises en forme de texte dont il hérite, son fond, et si
 *  la forme qui le porte écrit en clair. @typedef {{textes: Element[], fond: ?string, texteClair: boolean}} CadreWord */

const FOND_NOIR = "000000",
  FOND_BLANC = "ffffff";
/** Les surligneurs clairs ; tous les autres sont trop foncés ou trop vifs. @type {Map<string, string>} */
const SURLIGNAGES_CLAIRS = new Map([
  ["yellow", "ffff00"],
  ["green", "00ff00"],
  ["cyan", "00ffff"],
  ["lightGray", "c0c0c0"],
  ["white", FOND_BLANC],
]);

/** Les nœuds sans les absents. @param {Array<?Element | undefined>} noeuds @returns {Element[]} */
const presents = noeuds => noeuds.filter(noeud => !!noeud);

/** La première réponse d'une liste de questions. @template T @param {Array<?T>} reponses @returns {?T} */
const premiereReponse = reponses => reponses.find(reponse => reponse !== null) ?? null;

/** Les styles d'un document Word. chaine : un style, suivi de ceux dont il part ; ordinaire : celui des paragraphes qui
 *  n'en nomment pas ; defauts : la mise en forme de départ de tout le document ; theme : ses couleurs.
 *  @typedef {{chaine: (identifiant: ?string) => Element[], ordinaire: string, defauts: ?Element,
 *    theme: import("./word-theme.js").ThemeWord}} StylesWord */

/** Range les styles d'un document. @param {?Document} arbre word/styles.xml @param {import("./word-theme.js").ThemeWord} theme
 *  @returns {StylesWord} */
function rangerLesStyles(arbre, theme) {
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
  return { chaine, ordinaire, defauts: arbre?.getElementsByTagNameNS(W_NS, "rPrDefault")[0] ?? null, theme };
}

/** Le cadre d'un paragraphe : on remonte de parent en parent jusqu'au premier fond. Une forme arrête la montée : au-delà,
 *  c'est le paragraphe où elle est accrochée, qui ne dit rien de son texte.
 *  @param {Element} paragraphe @param {StylesWord} styles @returns {CadreWord} */
function cadreDuParagraphe(paragraphe, styles) {
  const proprietes = enfantWord(paragraphe, "pPr"),
    chaine = styles.chaine(attributWord(enfantWord(proprietes, "pStyle"), "val") ?? styles.ordinaire),
    sources = [...chaine];
  let fond = premiereReponse([proprietes, ...chaine.map(style => enfantWord(style, "pPr"))].map(couleurDuFondWord)),
    /** @type {?import("./word-formes.js").FormeWord} */
    forme = null;
  for (let parent = paragraphe.parentElement; parent && !forme; parent = parent.parentElement) {
    if (parent.localName === "tc") {
      const duTableau = stylesDeLaCase(parent, styles.chaine),
        fonds = duTableau.flatMap(noeud => [enfantWord(noeud, "tcPr"), enfantWord(noeud, "tblPr")]);
      sources.push(...duTableau);
      fond ??= premiereReponse([enfantWord(parent, "tcPr"), ...fonds].map(couleurDuFondWord));
    } else if (parent.localName === "tbl") fond ??= couleurDuFondWord(enfantWord(parent, "tblPr"));
    else if (parent.localName === "txbxContent") {
      forme = formeDeLaZone(parent, styles.theme);
      fond ??= forme.fond;
    }
  }
  const textes = presents([...sources, styles.defauts].map(noeud => enfantWord(noeud, "rPr")));
  return { textes, fond, texteClair: forme?.texteClair === true };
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
    surligneur = lire("highlight", "val") ?? "none",
    surligne = surligneur !== "none",
    fond = surligne
      ? (SURLIGNAGES_CLAIRS.get(surligneur) ?? FOND_NOIR)
      : (premiereReponse(cascade.map(couleurDuFondWord)) ?? cadre.fond),
    encreSombre = couleur === null ? !cadre.texteClair : couleur === "auto" || estSombreEcrite(couleur);
  return {
    recoloriable: encreSombre && !(fond && estFondSombre(fond)),
    souligne: !["none", null].includes(lire("u", "val")),
    pictogrammes: estPoliceDePictogrammes(lire("rFonts", "ascii")),
    fond,
    fondDuPassage: !surligne && couleurDuFondWord(propres) !== null,
    surligne,
  };
}

export { rangerLesStyles, cadreDuParagraphe, ecritureDuPassage };

/* LibreOffice, colorier : donne aux syllabes d'un document .odt leurs couleurs, sans toucher à sa mise en page.
   Couche : fonctions (lecture/). Emploie document-colorie.js, odt-encres.js, teintes.js et le socle (fichiers-odt.js).
   Données : aucune : les octets d'un .odt en entrée, ceux du document colorié en sortie.
   Accroches : aucune.
   Pourquoi ainsi : chaque couleur devient un style « Syllabe_1 », « Syllabe_2 »… ajouté à la page, et chaque morceau de
     texte un passage (text:span) de ce style, à l'intérieur de celui qui le portait : sa police, sa taille et son gras
     continuent de venir de l'ancien. Le texte des champs (date, numéro de page), des commentaires et des modifications
     suivies ne reçoit rien : LibreOffice les réécrit lui-même. */
import {
  attributOdt,
  ODT_NS,
  ouvrirOdt,
  stylesDeLaPage,
  stylesOdt,
  tousLesParagraphesOdt,
} from "../coeur/fichiers-odt.js";
import {
  couperSelonLesCouleurs,
  fondDeLaSyllabe,
  LANGUE_SANS_DICTIONNAIRE,
  nouveauBilan,
  PETIT_VIDE,
  refaireLeFichier,
} from "./document-colorie.js";
import { ecritureAvecStyle, ecritureDuParagraphe, pictogrammesOdt, recoloriableOdt } from "./odt-encres.js";
import { lireTeinte } from "./teintes.js";

/** @typedef {import("./document-colorie.js").BilanDuDocument} BilanDuDocument */
/** @typedef {import("./document-colorie.js").ReglagesDuDocument} ReglagesDuDocument */
/** @typedef {import("./odt-encres.js").EcritureOdt} EcritureOdt */
/** @typedef {import("./document-colorie.js").TexteDuFichier<Text>} TexteOdt */
/** Ce qu'un style ajouté change (null, faux : il n'en parle pas). fond : « » pour retirer celui d'un ancien coloriage ;
 *  vide : le petit vide entre deux traits.
 *  @typedef {{teinte: ?string, trait: ?string, fond: ?string, sansCorrecteur: boolean, vide: boolean}} AllureDeSyllabe */

/** Les passages où l'on entre pour lire et colorier. */
const PASSAGES_ODT = ["span", "a", "meta", "ruby", "ruby-base"];
/** Ce qui est posé dans un paragraphe sans être de son texte. */
const HORS_DU_TEXTE = ["note", "ruby-text", "p", "h", "list"];
/** Un paragraphe de ces parties n'est pas du texte du document. */
const PARTIES_ECARTEES = ["tracked-changes", "annotation"];

/** Lit un paragraphe : son texte, et les nœuds d'où il vient. @param {Element} paragraphe
 *  @param {import("../coeur/fichiers-odt.js").ChaineOdt} chaineDe @returns {{texte: string, textes: TexteOdt[]}} */
function lireLeParagrapheOdt(paragraphe, chaineDe) {
  /** @type {TexteOdt[]} */
  const textes = [];
  let texte = "";
  /** Lit un passage et ce qu'il contient, dans l'ordre. @param {Element} passage @param {EcritureOdt} ecriture */
  const parcourir = (passage, ecriture) => {
    for (const noeud of passage.childNodes) {
      if (noeud instanceof Text) {
        const dessins = pictogrammesOdt(ecriture);
        if (!dessins)
          textes.push({
            noeud,
            texte: noeud.data,
            debut: texte.length,
            recoloriable: recoloriableOdt(ecriture),
            souligne: ecriture.souligne,
            fond: ecriture.fond,
            fondDuPassage: ecriture.fondDuPassage,
          });
        texte += dessins ? " " : noeud.data;
      } else if (noeud instanceof Element && noeud.namespaceURI === ODT_NS.texte) lireLElement(noeud, ecriture);
    }
  };
  /** Un élément du paragraphe : un passage, une espace, un retour à la ligne, un champ.
   *  @param {Element} element @param {EcritureOdt} ecriture */
  const lireLElement = (element, ecriture) => {
    const nom = element.localName;
    if (PASSAGES_ODT.includes(nom)) {
      const style = attributOdt(element, "texte", "style-name");
      parcourir(element, style ? ecritureAvecStyle(ecriture, chaineDe("text", style)) : ecriture);
    } else if (nom === "s" || nom === "tab") texte += " ";
    else if (nom === "line-break") texte += "\n";
    else if (!HORS_DU_TEXTE.includes(nom)) texte += element.textContent;
  };
  parcourir(paragraphe, ecritureDuParagraphe(paragraphe, chaineDe));
  return { texte, textes };
}

/** Tient les styles ajoutés à une page : un par allure, créé au premier emploi. Un document déjà
 *  colorié a déjà des « Syllabe_1 » : les noms pris sont sautés. @param {Document} page */
function stylesAjoutes(page) {
  const zone = stylesDeLaPage(page) ?? ajouterLaZoneDesStyles(page),
    pris = new Set(
      [...page.getElementsByTagNameNS(ODT_NS.style, "style")].map(style => attributOdt(style, "style", "name"))
    ),
    /** @type {Map<string, string>} */
    noms = new Map();
  let rang = 0;
  /** @type {(allure: AllureDeSyllabe) => string} */
  return allure => {
    const cle = JSON.stringify(allure); // un fond à retirer (« ») n'est pas un fond dont on ne dit rien (null)
    let nom = noms.get(cle);
    if (nom) return nom;
    do nom = `Syllabe_${++rang}`;
    while (pris.has(nom));
    noms.set(cle, nom);
    zone.append(styleDeSyllabe(page, nom, allure));
    return nom;
  };
}

/** Une page sans styles propres en reçoit la zone, à la place que veut la norme.
 *  @param {Document} page @returns {Element} */
function ajouterLaZoneDesStyles(page) {
  const zone = page.createElementNS(ODT_NS.bureau, "office:automatic-styles"),
    suite = [...page.documentElement.children].find(partie => ["body", "master-styles"].includes(partie.localName));
  page.documentElement.insertBefore(zone, suite ?? null);
  return zone;
}

/** Le style d'une syllabe. @param {Document} page @param {string} nom @param {AllureDeSyllabe} allure @returns {Element} */
function styleDeSyllabe(page, nom, { teinte, trait, fond, sansCorrecteur, vide }) {
  const style = page.createElementNS(ODT_NS.style, "style:style"),
    proprietes = page.createElementNS(ODT_NS.style, "style:text-properties");
  style.setAttributeNS(ODT_NS.style, "style:name", nom);
  style.setAttributeNS(ODT_NS.style, "style:family", "text");
  if (teinte) {
    const { couleur, trace } = lireTeinte(teinte);
    proprietes.setAttributeNS(ODT_NS.forme, "fo:color", couleur);
    if (trace === "gras") proprietes.setAttributeNS(ODT_NS.forme, "fo:font-weight", "bold");
    if (trace === "maigre") proprietes.setAttributeNS(ODT_NS.forme, "fo:font-weight", "normal");
    if (trace === "creux") proprietes.setAttributeNS(ODT_NS.style, "style:text-outline", "true");
    proprietes.setAttributeNS(ODT_NS.style, "style:use-window-font-color", "false");
  }
  if (trait) {
    const ligne = { style: "solid", type: "single", width: "auto", color: trait };
    for (const [propriete, valeur] of Object.entries(ligne))
      proprietes.setAttributeNS(ODT_NS.style, `style:text-underline-${propriete}`, valeur);
  }
  if (fond !== null) proprietes.setAttributeNS(ODT_NS.forme, "fo:background-color", fond ? `#${fond}` : "transparent");
  if (vide) proprietes.setAttributeNS(ODT_NS.forme, "fo:letter-spacing", `${PETIT_VIDE.espacement}pt`);
  if (vide) proprietes.setAttributeNS(ODT_NS.forme, "fo:font-size", `${PETIT_VIDE.taille}pt`);
  if (sansCorrecteur) {
    proprietes.setAttributeNS(ODT_NS.forme, "fo:language", LANGUE_SANS_DICTIONNAIRE.langue);
    proprietes.setAttributeNS(ODT_NS.forme, "fo:country", LANGUE_SANS_DICTIONNAIRE.pays);
  }
  style.append(proprietes);
  return style;
}

/** Vrai pour un paragraphe ou un titre du document lui-même. @param {Element} paragraphe */
function estDuDocument(paragraphe) {
  for (let parent = paragraphe.parentElement; parent; parent = parent.parentElement)
    if (PARTIES_ECARTEES.includes(parent.localName)) return false;
  return true;
}

/** Un morceau de texte dans un passage à lui, précédé d'un petit vide s'il le faut.
 *  @param {TexteOdt} source @param {import("./document-colorie.js").MorceauColorie} morceau
 *  @param {(texte: string, allure: AllureDeSyllabe) => Element} passageDe @returns {Array<Element | string>} */
function morceauxEcrits(source, { debut, fin, vide, teinte, trait, sansCorrecteur }, passageDe) {
  const texte = source.texte.slice(debut, fin);
  if (!teinte && !trait && !sansCorrecteur) return [texte];
  const fond = teinte ? fondDeLaSyllabe(lireTeinte(teinte).trace, source) : null,
    colorie = passageDe(texte, { teinte, trait, fond, sansCorrecteur, vide: false });
  if (!vide) return [colorie];
  return [
    passageDe(PETIT_VIDE.signe, { teinte: null, trait: null, fond: null, sansCorrecteur: true, vide: true }),
    colorie,
  ];
}

/** Colorie une page du fichier (le contenu, ou les en-têtes et pieds de page).
 *  @param {Document} page @param {?Document} styles @param {ReglagesDuDocument} reglages @param {BilanDuDocument} bilan
 *  @param {boolean} principale vrai pour le contenu, faux pour les en-têtes et les pieds de page */
function colorierLaPageOdt(page, styles, reglages, bilan, principale) {
  const chaineDe = stylesOdt(page, styles),
    nomDuStyle = stylesAjoutes(page),
    epargnes = new Set(reglages.epargnes),
    paragraphes = tousLesParagraphesOdt(page)
      .map((paragraphe, rang) => ({ paragraphe, rang }))
      .filter(({ paragraphe, rang }) => !epargnes.has(rang) && estDuDocument(paragraphe));
  /** Un passage (text:span) de cette allure. @param {string} texte @param {AllureDeSyllabe} allure */
  const passageDe = (texte, allure) => {
    const passage = page.createElementNS(ODT_NS.texte, "text:span");
    passage.setAttributeNS(ODT_NS.texte, "text:style-name", nomDuStyle(allure));
    passage.textContent = texte;
    return passage;
  };
  for (const { paragraphe, rang } of paragraphes) {
    const { texte, textes } = lireLeParagrapheOdt(paragraphe, chaineDe);
    if (!texte.trim()) continue;
    const lieu = principale ? rang : null;
    for (const { source, morceaux } of couperSelonLesCouleurs(texte, textes, reglages, bilan, lieu))
      source.noeud.replaceWith(...morceaux.flatMap(morceau => morceauxEcrits(source, morceau, passageDe)));
  }
}

/** Colorie les syllabes d'un document LibreOffice : son texte, ses tableaux, ses cadres, ses en-têtes et ses notes.
 *  @param {ArrayBuffer} octets le .odt
 *  @param {ReglagesDuDocument} reglages les couleurs, le découpage et ce qu'il faut épargner
 *  @returns {Promise<{octets: Uint8Array, bilan: BilanDuDocument}>} le .odt colorié, et ce qui a été fait */
async function colorierOdt(octets, reglages) {
  const { zip, contenu, styles } = await ouvrirOdt(octets),
    bilan = nouveauBilan(),
    pages = new Map([["content.xml", contenu]]);
  if (styles) pages.set("styles.xml", styles);
  for (const page of pages.values()) {
    const principale = page === contenu;
    colorierLaPageOdt(page, styles, { ...reglages, epargnes: principale ? reglages.epargnes : [] }, bilan, principale);
  }
  return { octets: await refaireLeFichier(zip, pages), bilan };
}

export { colorierOdt };

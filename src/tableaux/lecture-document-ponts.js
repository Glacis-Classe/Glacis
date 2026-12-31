/* Tableau « Lecture », vue « Document » : le texte d'un aperçu Word ou LibreOffice, la place de ses mots, et les ponts
   dessinés sous ses syllabes.
   Couche : fonctions (tableaux/) ; découpe par lecture/ (couleurs-du-texte.js, mots-choisis.js).
   Données : aucune.
   Accroches : aucune ; employé par lecture-document-bureau.js.
   Pourquoi ainsi : ni Word ni LibreOffice ne savent garder un pont arrondi. À l'écran, il est dessiné par-dessus la
     feuille, là où le navigateur a posé les lettres : le texte de l'aperçu n'est pas touché. Une lettre qui n'a pas la
     couleur de sa syllabe (texte clair, paragraphe laissé tel quel) n'a pas de pont. */
import { couleursDuTexte } from "../lecture/couleurs-du-texte.js";
import { estSombreEcrite } from "../lecture/encre-sombre.js";
import { accorderLesMots, couleursDesMotsChoisis } from "../lecture/mots-choisis.js";
import { lireTeinte } from "../lecture/teintes.js";
import { enHexadecimal } from "./lecture-couleurs.js";

/** @typedef {import("../lecture/mots-choisis.js").MotDuDocument} MotDuDocument */
/** @typedef {import("./lecture-document-gestes.js").MotDeLApercu} MotDeLApercu */
/** Ce que l'aperçu dessine. couleurs : les couleurs et le découpage ; epargnes : les paragraphes laissés tels quels ;
 *  choisis : les seuls mots à préparer (null : tous) ; mots : ceux que le coloriage a lus dans le fichier.
 *  @typedef {{couleurs: import("../lecture/couleurs-du-texte.js").ReglagesDesCouleurs, epargnes: number[],
 *    choisis: ?import("../lecture/mots-choisis.js").MotsChoisis, mots: MotDuDocument[]}} ReglagesDesPonts */
/** Un nœud de texte et sa place dans son paragraphe. @typedef {{noeud: Text, debut: number}} PlaceDuTexte */

const SVG_NS = "http://www.w3.org/2000/svg";
/** La forme d'un pont : départ sous le bas des lettres, creux, retrait des bords (en parts de la hauteur de la ligne). */
const PONT = Object.freeze({ depart: 0.06, creux: 0.2, retrait: 0.03 });

/** Le texte d'un paragraphe de l'aperçu, et les nœuds d'où il vient. Un paragraphe contenu dans un autre (zone de texte)
 *  a son propre texte. @param {Element} bloc @returns {{texte: string, places: PlaceDuTexte[]}} */
function texteDuBloc(bloc) {
  /** @type {PlaceDuTexte[]} */
  const places = [],
    parcours = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let texte = "";
  for (let noeud = parcours.nextNode(); noeud; noeud = parcours.nextNode()) {
    if (noeud instanceof Element) texte += noeud.localName === "br" ? "\n" : "";
    else if (noeud instanceof Text && noeud.parentElement?.closest("[data-paragraphe]") === bloc) {
      places.push({ noeud, debut: texte.length });
      texte += noeud.data;
    }
  }
  return { texte, places };
}

/** Le mot écrit à cette place d'un paragraphe de l'aperçu, ou null.
 *  @param {Element} bloc @param {Node} noeud @param {number} rang la place dans ce nœud @returns {?string} */
function motDuBloc(bloc, noeud, rang) {
  const { texte, places } = texteDuBloc(bloc),
    place = places.find(lieu => lieu.noeud === noeud);
  if (!place) return null;
  const rangDuClic = place.debut + rang;
  return (
    couleursDuTexte(texte, { syllabes: [] }).mots.find(({ debut, fin }) => rangDuClic >= debut && rangDuClic < fin)
      ?.mot ?? null
  );
}

/** Les mots du fichier, paragraphe par paragraphe. @param {MotDuDocument[]} mots */
function motsParLieu(mots) {
  /** @type {Map<number, MotDuDocument[]>} */
  const parLieu = new Map();
  for (const mot of mots) {
    const duLieu = parLieu.get(mot.lieu);
    if (duLieu) duLieu.push(mot);
    else parLieu.set(mot.lieu, [mot]);
  }
  return parLieu;
}

/** Les mots des feuilles, et leur place. Un mot de l'aperçu sans pareil dans le fichier y est noté absent.
 *  La place d'un mot se mesure à la première demande : une feuille cachée n'en a pas.
 *  @param {HTMLElement[]} feuilles @param {MotDuDocument[]} duFichier
 *  @returns {import("./lecture-document-gestes.js").MotsAffiches} */
function motsDesFeuilles(feuilles, duFichier) {
  const parLieu = motsParLieu(duFichier),
    /** @type {Map<MotDeLApercu, Range>} */
    etendues = new Map(),
    /** @type {Map<MotDeLApercu, import("./lecture-document-gestes.js").CadreDeFeuille[]>} */
    cadres = new Map();
  feuilles.forEach((feuille, rang) => {
    for (const bloc of /** @type {NodeListOf<HTMLElement>} */ (feuille.querySelectorAll("[data-paragraphe]"))) {
      const lieu = Number(bloc.dataset.paragraphe),
        { texte, places } = texteDuBloc(bloc),
        { mots } = couleursDuTexte(texte, { syllabes: [] });
      accorderLesMots(
        mots.map(({ mot }) => mot),
        parLieu.get(lieu) ?? []
      ).forEach((mot, numero) => {
        const { mot: affiche, debut, fin } = mots[numero],
          absent = { mot: affiche, lieu, rang: -1, clair: false, absent: true };
        etendues.set({ ...(mot ?? absent), feuille: rang }, etendueDuTexte(places, debut, fin));
      });
    }
  });
  return {
    feuilles,
    mots: [...etendues.keys()],
    /** Où un mot est écrit sur sa feuille ; mesuré une seule fois. */
    cadresDe: mot => {
      const connus = cadres.get(mot),
        etendue = etendues.get(mot);
      if (connus?.length || !etendue) return connus ?? [];
      const { left, top, width, height } = feuilles[mot.feuille].getBoundingClientRect(),
        mesures = lignesDe(etendue).map(ligne => ({
          x: (ligne.left - left) / width,
          y: (ligne.top - top) / height,
          x2: (ligne.right - left) / width,
          y2: (ligne.bottom - top) / height,
        }));
      cadres.set(mot, mesures);
      return mesures;
    },
  };
}

/** Une suite de caractères d'un paragraphe de l'aperçu. @param {PlaceDuTexte[]} places @param {number} debut
 *  @param {number} fin (exclue) @returns {Range} */
function etendueDuTexte(places, debut, fin) {
  const etendue = document.createRange(),
    premier = places.findLast(place => place.debut <= debut) ?? places[0],
    dernier = places.findLast(place => place.debut < fin) ?? places[0];
  etendue.setStart(premier.noeud, debut - premier.debut);
  etendue.setEnd(dernier.noeud, fin - dernier.debut);
  return etendue;
}

/** Les cadres d'un mot à l'écran, un par ligne : ses syllabes coloriées en donnent plusieurs, qui se touchent.
 *  @param {Range} etendue @returns {DOMRect[]} */
function lignesDe(etendue) {
  /** @type {DOMRect[]} */
  const lignes = [];
  for (const cadre of etendue.getClientRects()) {
    if (!cadre.width) continue;
    const derniere = lignes.at(-1);
    if (derniere && cadre.left >= derniere.left && Math.abs(cadre.bottom - derniere.bottom) < derniere.height / 2)
      lignes[lignes.length - 1] = DOMRect.fromRect({
        x: derniere.left,
        y: Math.min(derniere.top, cadre.top),
        width: Math.max(derniere.right, cadre.right) - derniere.left,
        height: Math.max(derniere.bottom, cadre.bottom) - Math.min(derniere.top, cadre.top),
      });
    else lignes.push(cadre);
  }
  return lignes;
}

/** Dessine les ponts d'une feuille, affichée à l'échelle 1. @param {HTMLElement} feuille @param {ReglagesDesPonts} reglages */
function dessinerLesPonts(feuille, { couleurs, epargnes, choisis, mots }) {
  const dessin = document.createElementNS(SVG_NS, "svg"),
    { left, top } = feuille.getBoundingClientRect(),
    duFichier = motsParLieu(mots);
  dessin.classList.add("pontsDuDocument");
  dessin.setAttribute("aria-hidden", "true");
  for (const bloc of /** @type {NodeListOf<HTMLElement>} */ (feuille.querySelectorAll("[data-paragraphe]"))) {
    const lieu = Number(bloc.dataset.paragraphe);
    if (epargnes.includes(lieu) || (choisis && !choisis[lieu])) continue;
    const { texte, places } = texteDuBloc(bloc),
      poses = choisis && { [lieu]: posesDeLApercu(texte, choisis[lieu], duFichier.get(lieu) ?? []) };
    for (const { debut, fin, teinte, coloriee } of couleursDesMotsChoisis(texte, couleurs, poses, lieu).syllabes) {
      const { couleur } = lireTeinte(teinte),
        cadre = cadreDeLaSyllabe(places, debut, fin, coloriee ? couleur : null);
      if (cadre) dessin.append(pont(cadre, left, top, couleur));
    }
  }
  feuille.append(dessin);
}

/** Les poses d'un paragraphe, au rang que leurs mots ont dans l'aperçu. @param {string} texte
 *  @param {import("../lecture/mots-choisis.js").MotsDUnLieu} choisis @param {MotDuDocument[]} duFichier */
function posesDeLApercu(texte, choisis, duFichier) {
  const affiches = couleursDuTexte(texte, { syllabes: [] }).mots.map(({ mot }) => mot);
  return Object.fromEntries(
    accorderLesMots(affiches, duFichier).flatMap((mot, rang) =>
      mot && choisis[mot.rang] ? [[rang, choisis[mot.rang]]] : []
    )
  );
}

/** Où une syllabe est affichée ; null si elle est coupée par la fin d'une ligne, ou si l'écriture n'a pas été coloriée.
 *  @param {PlaceDuTexte[]} places @param {number} debut @param {number} fin @param {?string} teinte sa couleur (null :
 *    l'écriture a gardé son encre) @returns {?DOMRect} */
function cadreDeLaSyllabe(places, debut, fin, teinte) {
  const porteur = places.findLast(place => place.debut <= debut)?.noeud.parentElement;
  if (!porteur) return null;
  const encre = enHexadecimal(getComputedStyle(porteur).color);
  if (teinte ? encre !== teinte.toLowerCase() : !estSombreEcrite(encre)) return null;
  const etendue = etendueDuTexte(places, debut, fin),
    cadres = [...etendue.getClientRects()].filter(({ width }) => width > 0),
    tout = etendue.getBoundingClientRect();
  if (!cadres.length || tout.height > cadres[0].height * 1.6) return null;
  return tout;
}

/** Un pont sous une syllabe. @param {DOMRect} cadre @param {number} gauche @param {number} haut le coin de la feuille
 *  @param {string} teinte @returns {SVGPathElement} */
function pont(cadre, gauche, haut, teinte) {
  const trace = document.createElementNS(SVG_NS, "path"),
    hauteur = cadre.height,
    debut = cadre.left - gauche + hauteur * PONT.retrait,
    fin = cadre.right - gauche - hauteur * PONT.retrait,
    depart = cadre.bottom - haut - hauteur * PONT.depart,
    creux = depart + hauteur * PONT.creux,
    bord = (fin - debut) * 0.18;
  trace.setAttribute(
    "d",
    `M${debut} ${depart}C${debut + bord} ${creux} ${fin - bord} ${creux} ${fin} ${depart}`.replace(
      /\.(\d\d)\d+/g,
      ".$1"
    )
  );
  trace.setAttribute("stroke", teinte);
  trace.setAttribute("stroke-width", String(Math.max(1, hauteur * 0.055).toFixed(2)));
  return trace;
}

export { motDuBloc, motsDesFeuilles, dessinerLesPonts };

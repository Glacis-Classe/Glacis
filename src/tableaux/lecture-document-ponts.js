/* Tableau « Lecture », vue « Document » : le texte d'un aperçu Word ou LibreOffice, et les ponts dessinés sous ses
   syllabes.
   Couche : fonctions (tableaux/) ; découpe par lecture/couleurs-du-texte.js.
   Données : aucune.
   Accroches : aucune ; employé par lecture-document-bureau.js.
   Pourquoi ainsi : ni Word ni LibreOffice ne savent garder un pont arrondi. À l'écran, il est dessiné par-dessus la
     feuille, là où le navigateur a posé les lettres : le texte de l'aperçu n'est pas touché. Une lettre qui n'a pas la
     couleur de sa syllabe (texte clair, paragraphe laissé tel quel) n'a pas de pont. */
import { couleursDuTexte } from "../lecture/couleurs-du-texte.js";
import { estSombreEcrite } from "../lecture/encre-sombre.js";

/** @typedef {import("../lecture/couleurs-du-texte.js").ReglagesDesCouleurs} ReglagesDesCouleurs */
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

/** Une couleur calculée par le navigateur (« rgb(29, 95, 208) »), écrite « #1d5fd0 ». @param {string} couleur */
const enHexadecimal = couleur =>
  "#" +
  (couleur.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map(part => Number(part).toString(16).padStart(2, "0"))
    .join("");

/** Dessine les ponts d'une feuille, affichée à l'échelle 1. @param {HTMLElement} feuille @param {ReglagesDesCouleurs} reglages
 *  @param {Set<number>} epargnes les paragraphes laissés tels quels */
function dessinerLesPonts(feuille, reglages, epargnes) {
  const dessin = document.createElementNS(SVG_NS, "svg"),
    { left, top } = feuille.getBoundingClientRect();
  dessin.classList.add("pontsDuDocument");
  dessin.setAttribute("aria-hidden", "true");
  for (const bloc of /** @type {NodeListOf<HTMLElement>} */ (feuille.querySelectorAll("[data-paragraphe]"))) {
    if (epargnes.has(Number(bloc.dataset.paragraphe))) continue;
    const { texte, places } = texteDuBloc(bloc);
    for (const { debut, fin, teinte } of couleursDuTexte(texte, reglages).syllabes) {
      const cadre = cadreDeLaSyllabe(places, debut, fin, reglages.syllabes.length ? teinte : null);
      if (cadre) dessin.append(pont(cadre, left, top, teinte));
    }
  }
  feuille.append(dessin);
}

/** Où une syllabe est affichée ; null si elle est coupée par la fin d'une ligne, ou si l'écriture n'a pas été coloriée.
 *  @param {PlaceDuTexte[]} places @param {number} debut @param {number} fin @param {?string} teinte sa couleur (null :
 *    l'écriture a gardé son encre) @returns {?DOMRect} */
function cadreDeLaSyllabe(places, debut, fin, teinte) {
  /** Le nœud qui porte un caractère. @param {number} rang */
  const lieu = rang => places.findLast(place => place.debut <= rang);
  const premier = lieu(debut),
    dernier = lieu(fin - 1);
  if (!premier?.noeud.parentElement || !dernier) return null;
  const encre = enHexadecimal(getComputedStyle(premier.noeud.parentElement).color);
  if (teinte ? encre !== teinte.toLowerCase() : !estSombreEcrite(encre)) return null;
  const etendue = document.createRange();
  etendue.setStart(premier.noeud, debut - premier.debut);
  etendue.setEnd(dernier.noeud, fin - dernier.debut);
  const cadres = [...etendue.getClientRects()].filter(({ width }) => width > 0),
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

export { motDuBloc, dessinerLesPonts };

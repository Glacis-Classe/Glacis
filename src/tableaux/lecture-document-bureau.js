/* Tableau « Lecture », vue « Document » : l'aperçu d'un document Word ou LibreOffice colorié, en feuilles.
   Couche : fonctions (tableaux/) ; emploie documents/ (word-html.js, odt-html.js, feuilles-word.js).
   Données : aucune.
   Accroches : aucune ; employé par lecture-document.js.
   Pourquoi ainsi : une feuille est préparée à sa vraie taille (96 pixels par pouce), puis agrandie d'un seul coup par la
     propriété « zoom » : le découpage en pages et les ponts, mesurés une fois, ne dépendent pas de la taille affichée. */
import { el, html } from "../coeur/page.js";
import { decouperEnFeuilles, formatDePageOdt, formatDePageWord } from "../documents/feuilles-word.js";
import { odtHtml } from "../documents/odt-html.js";
import { docxHtml } from "../documents/word-html.js";
import { dessinerLesPonts, motDuBloc, motsDesFeuilles } from "./lecture-document-ponts.js";

/** @typedef {import("./lecture-document-ponts.js").ReglagesDesPonts} ReglagesDesPonts */
/** Un aperçu affiché. feuilles : ses pages ; ajuster : leur donne une largeur, en pixels ; preparer : dessine à l'avance les
 *  pages de ces rangs ; mot : le mot écrit là où l'enseignant a cliqué ; motsAffiches : tous les mots et leur place, pour
 *  les choisir ; fermer : rend sa mémoire.
 *  @typedef {{feuilles: HTMLElement[], ajuster: (largeur: number) => void, preparer: (rangs: number[]) => Promise<void>,
 *    mot: (evenement: MouseEvent) => ?string, motsAffiches: () => import("./lecture-document-gestes.js").MotsAffiches,
 *    fermer: () => void}} ApercuDuDocument */

/** Une feuille vide, à la vraie taille de la page. @param {import("../documents/feuilles-word.js").FormatDePage} format */
function feuilleVide({ largeur, hauteur, marges }) {
  const feuille = el("section", { class: "lectureSection visualisationWord feuilleDuDocument" });
  feuille.style.width = `${largeur}px`;
  feuille.style.minHeight = `${hauteur}px`;
  feuille.style.padding = marges.map(marge => `${marge}px`).join(" ");
  return feuille;
}

/** Affiche un document Word ou LibreOffice colorié. @param {HTMLElement} page où l'afficher (déjà à l'écran)
 *  @param {string} extension « docx » ou « odt » @param {Uint8Array} octets
 *  @param {ReglagesDesPonts & {ponts: boolean}} reglages @returns {Promise<ApercuDuDocument>} */
async function montrerLeDocumentDeBureau(page, extension, octets, { ponts, ...reglages }) {
  const contenu = /** @type {ArrayBuffer} */ (octets.slice().buffer),
    estOdt = extension === "odt",
    format = await (estOdt ? formatDePageOdt(contenu) : formatDePageWord(contenu)),
    source = feuilleVide(format);
  if (estOdt) source.innerHTML = html`${await odtHtml(contenu)}`;
  else {
    const documentHtml = await docxHtml(contenu); // déjà en HTML : chaque texte du .docx y est échappé (word-html.js)
    source.innerHTML = html`${html.brut(documentHtml)}`;
  }
  page.append(source);
  // le découpage en pages et les ponts se mesurent une fois les images et les polices en place
  await Promise.allSettled([...source.querySelectorAll("img")].map(image => image.decode()));
  await document.fonts.ready;
  const { feuilles } = decouperEnFeuilles(source, () => feuilleVide(format), format.hauteur / format.largeur);
  feuilles.forEach((feuille, rang) => {
    feuille.dataset.lecturePage = String(rang + 1);
    noterLesParagraphes(feuille);
    if (ponts) dessinerLesPonts(feuille, reglages);
  });
  return {
    feuilles,
    ajuster: largeur => {
      for (const feuille of feuilles) feuille.style.zoom = String(largeur / format.largeur);
    },
    preparer: async () => {}, // une feuille n'a rien à dessiner : le navigateur affiche son texte
    mot: motClique,
    motsAffiches: () => motsDesFeuilles(feuilles, reglages.mots),
    fermer: () => {},
  };
}

/** Prépare une feuille pour le sommaire (lecture-pages.js) : ses paragraphes et ses titres. @param {HTMLElement} feuille */
function noterLesParagraphes(feuille) {
  for (const bloc of /** @type {NodeListOf<HTMLElement>} */ (feuille.querySelectorAll("[data-paragraphe]"))) {
    bloc.classList.add("lectureParagraphe");
    bloc.dataset.lectureParagraphe = bloc.dataset.paragraphe;
    if (/^h\d$/.test(bloc.localName)) bloc.dataset.lectureTitre = bloc.dataset.paragraphe;
  }
}

/** La lettre qui est à un endroit de l'écran : son texte et son rang (Safari le disait autrement avant sa version 18.4).
 *  @param {number} x @param {number} y @returns {{noeud: ?Node, rang: number}} */
function lettreSousLePoint(x, y) {
  const lettre = document.caretPositionFromPoint?.(x, y);
  if (lettre) return { noeud: lettre.offsetNode, rang: lettre.offset };
  const etendue = document.caretRangeFromPoint?.(x, y);
  return { noeud: etendue?.startContainer ?? null, rang: etendue?.startOffset ?? 0 };
}

/** Le mot où l'enseignant a cliqué. @param {MouseEvent} evenement @returns {?string} */
function motClique({ clientX, clientY }) {
  const { noeud, rang } = lettreSousLePoint(clientX, clientY),
    bloc = noeud?.parentElement?.closest("[data-paragraphe]");
  if (!noeud || !bloc) return null;
  // sur la seconde moitié de la dernière lettre, la place donnée est celle d'après le mot
  return motDuBloc(bloc, noeud, rang) ?? motDuBloc(bloc, noeud, rang - 1);
}

/** Le rang du paragraphe où l'enseignant a cliqué, ou null. @param {Event} evenement @returns {?number} */
function paragrapheClique(evenement) {
  const bloc = /** @type {HTMLElement | null} */ (
    /** @type {Element} */ (evenement.target).closest("[data-paragraphe]")
  );
  return bloc ? Number(bloc.dataset.paragraphe) : null;
}

export { montrerLeDocumentDeBureau, paragrapheClique };

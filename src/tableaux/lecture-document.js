/* Tableau « Lecture », vue « Document » : le document lui-même, avec sa mise en page et ses images, syllabes en couleur.
   Couche : fonctions (tableaux/) ; colorie par lecture/ (pdf-colorier.js, word-colorier.js, odt-colorier.js) ; reçoit
     l'objet Lecture (tableaux/lecture.js) en premier argument.
   Données : lit le document choisi (par lecture.fichierSource) et les réglages du tableau Lecture ; écrit son
     agrandissement (réglage « zoom »). Les zones laissées telles quelles ne sont gardées que tant que Glacis est ouvert.
   Accroches : aucune ; lecture.js lui passe son fond, son dock et ses touches quand l'affichage « Document » est choisi.
   Pourquoi ainsi : le fichier colorié est le même que celui que l'on enregistre : ce qui est montré est ce qui sera
     imprimé. Seuls les ponts changent : un PDF les garde ; Word et LibreOffice ne savent faire que des traits droits, et
     l'aperçu les dessine par-dessus la feuille. */
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { colorierOdt } from "../lecture/odt-colorier.js";
import { colorierPdf } from "../lecture/pdf-colorier.js";
import { colorierWord } from "../lecture/word-colorier.js";
import { teintesDeLecture } from "./lecture-couleurs.js";
import { montrerLeDocumentDeBureau, paragrapheClique } from "./lecture-document-bureau.js";
import { enregistrerLeDocument } from "./lecture-document-enregistrer.js";
import { choisirUnMotDuDocument } from "./lecture-document-mots.js";
import { brancherLesZones, montrerLePdf } from "./lecture-document-pdf.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ActionDeLecture} ActionDeLecture */
/** @typedef {import("../lecture/pdf-mots.js").ZoneDuPdf} ZoneDuPdf */
/** Ce que le coloriage d'un document a fait ; ce qui ne concerne que les PDF manque aux autres.
 *  @typedef {import("../lecture/document-colorie.js").BilanDuDocument
 *    & Partial<import("../lecture/pdf-colorier.js").BilanDuColoriage>} BilanDuDocumentLu */
/** Le document colorié à l'écran : son nom, sa sorte (« pdf », « docx » ou « odt »), son bilan.
 *  @typedef {{nom: string, extension: string, bilan: BilanDuDocumentLu}} DocumentAffiche */
/** Ce qu'il ne faut pas colorier : des rectangles d'un PDF, des paragraphes d'un autre document.
 *  @typedef {{zones: ZoneDuPdf[], paragraphes: number[]}} PartiesEpargnees */

/** L'état de la vue. affiche : le document colorié à l'écran ; zonage : vrai quand un clic ou un tracé choisit ce qui
 *  reste tel quel ; epargnes : ces choix, document par document ; apercu : l'aperçu en place.
 *  @type {{affiche: ?DocumentAffiche, zonage: boolean, epargnes: Map<string, PartiesEpargnees>,
 *    apercu: ?import("./lecture-document-bureau.js").ApercuDuDocument}} */
const vueDocument = { affiche: null, zonage: false, epargnes: new Map(), apercu: null };

const DOCUMENT_COLORIABLE = /\.(pdf|docx|odt)$/i;
/** L'agrandissement : ses bornes, son pas, et la largeur d'une page à la taille 1, en rem. */
const ZOOM = Object.freeze({ min: 0.5, max: 3, pas: 0.1, largeur: 62 });
const MARGE_AUTOUR = 32;

/** Les parties du document en cours à laisser telles quelles. @param {Lecture} lecture @returns {PartiesEpargnees} */
const partiesEpargnees = lecture =>
  vueDocument.epargnes.get(String(lecture.cle(lecture.reglages().source))) ?? { zones: [], paragraphes: [] };

/** Change ces parties et recolorie. @param {Lecture} lecture @param {Partial<PartiesEpargnees>} parties */
function changerLesEpargnes(lecture, parties) {
  const cle = String(lecture.cle(lecture.reglages().source));
  vueDocument.epargnes.set(cle, { ...partiesEpargnees(lecture), ...parties });
  lecture.rafraichir();
}

/** Les couleurs et le découpage demandés, pour le coloriage. @param {Lecture} lecture
 *  @returns {import("../lecture/couleurs-du-texte.js").ReglagesDesCouleurs} */
function couleursDemandees(lecture) {
  const reglages = lecture.reglages(),
    { premiere, deuxieme, troisieme, muettes } = teintesDeLecture(reglages);
  return {
    syllabes: [premiere, deuxieme, troisieme].slice(0, reglages.couleurs),
    encreDesPonts: COULEURS_TABLEAUX.encre,
    muette: reglages.muettes ? muettes : null,
    eFinal: reglages.eFinal,
    oral: reglages.mode === "orales",
    blocs: reglages.blocs,
    corrections: lecture.corrections(),
  };
}

/** Colorie le document choisi. enregistrer : vrai pour le fichier à garder, où les ponts d'un document Word ou LibreOffice
 *  deviennent des traits ; l'aperçu, lui, les dessine. @param {Lecture} lecture @param {boolean} enregistrer
 *  @returns {Promise<{octets: Uint8Array, affiche: DocumentAffiche}>} */
async function colorierLeDocument(lecture, enregistrer) {
  const { source, ponts } = lecture.reglages(),
    fichier = source && (await lecture.fichierSource(source));
  if (!source || !fichier) throw new Error("fichier introuvable : rouvrez-le avec « Document… »");
  const nom = source.nom ?? fichier.name,
    extension = String(DOCUMENT_COLORIABLE.exec(nom)?.[1]).toLowerCase(),
    octets = await fichier.arrayBuffer(),
    couleurs = couleursDemandees(lecture),
    { zones, paragraphes } = partiesEpargnees(lecture),
    reglages = { ...couleurs, traits: ponts && enregistrer, epargnes: paragraphes };
  let resultat;
  if (extension === "pdf")
    resultat = await colorierPdf(new Uint8Array(octets), { ...couleurs, ponts, epargnes: zones });
  else if (extension === "odt") resultat = await colorierOdt(octets, reglages);
  else resultat = await colorierWord(octets, reglages);
  return { octets: resultat.octets, affiche: { nom, extension, bilan: resultat.bilan } };
}

/** Un message au milieu du tableau, avec le bouton pour choisir un document. @param {Lecture} lecture @param {HTMLElement} page
 *  @param {string} titre @param {string} texte */
function inviter(lecture, page, titre, texte) {
  page.className = "lectureFeuille vide";
  page.innerHTML = html`<div class="lectureVide"><b>${titre}</b><p>${texte}</p><div class="lectureVueBoutons"><button
    class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button></div></div>`;
  elementExige("#lectureOuvrir", page).onclick = () => lecture.choisir();
}

/** Ce qu'il faut savoir en regardant l'aperçu : quoi faire pour choisir ce qui reste tel quel ; des signes n'ont pas pu
 *  être lus ; la mise en page est approximative.
 *  @param {DocumentAffiche} affiche @returns {string} */
function noteDeLApercu({ extension, bilan }) {
  const { illisibles = 0 } = bilan;
  if (vueDocument.zonage)
    return extension === "pdf"
      ? "Tracez un rectangle autour de ce qui doit rester tel quel. Cliquez sur un rectangle pour le retirer."
      : "Cliquez sur un paragraphe pour le laisser tel quel, ou pour le colorier de nouveau.";
  if (illisibles)
    return `${illisibles} signes de ce PDF n'ont pas pu être lus : leurs mots sont restés comme ils étaient.`;
  if (extension === "pdf") return "";
  const logiciel = extension === "odt" ? "LibreOffice" : "Word";
  return `Aperçu : la mise en page peut différer de celle de ${logiciel}. Le document enregistré garde la sienne.`;
}

/** Le fond du tableau : le document colorié, page après page. @param {Lecture} lecture @param {HTMLElement} fond */
async function rendreLeDocument(lecture, fond) {
  // jeton : comme pour un texte, un dessin commencé plus tard arrête celui-ci
  const jeton = ++lecture.jeton,
    { source } = lecture.reglages(),
    page = el("div", { class: "lectureFeuille lectureDocument" }),
    perime = () => jeton !== lecture.jeton || !page.isConnected;
  vueDocument.affiche = vueDocument.apercu = null;
  fond.classList.add("lectureFond");
  fond.append(page);
  if (!source || !DOCUMENT_COLORIABLE.test(source.nom ?? ""))
    return inviter(
      lecture,
      page,
      "Le document, syllabes en couleur",
      "Choisissez un PDF, un document Word (.docx) ou LibreOffice (.odt) : il garde sa mise en page et ses images."
    );
  page.innerHTML = html`<p class="small lectureAttente">Coloriage du document…</p>`;
  try {
    const { octets, affiche } = await colorierLeDocument(lecture, false);
    if (perime()) return;
    if (!affiche.bilan.texte.trim())
      return inviter(
        lecture,
        page,
        "Impossible de colorier ce document",
        "Il ne contient pas de texte : c'est sans doute une image, ou un document numérisé. Glacis ne sait pas colorier une image."
      );
    page.innerHTML = html`<p class="small lectureDocumentNote">${noteDeLApercu(affiche)}</p>`;
    vueDocument.affiche = affiche;
    await poserLApercu(lecture, page, fond, octets, affiche);
    if (perime()) return;
    ajusterLaTaille(lecture);
    page.classList.toggle("choixDesZones", vueDocument.zonage);
    page.addEventListener("dblclick", evenement => corrigerLeMotClique(lecture, evenement));
  } catch (erreur) {
    if (perime()) return;
    JournalErreurs.rattrapee(erreur, "lecture : document non colorié");
    inviter(lecture, page, "Impossible de colorier ce document", /** @type {Error} */ (erreur).message);
  }
}

/** Pose l'aperçu dans la page, et ce qui y choisit les parties laissées telles quelles.
 *  @param {Lecture} lecture @param {HTMLElement} page @param {HTMLElement} fond @param {Uint8Array} octets
 *  @param {DocumentAffiche} affiche */
async function poserLApercu(lecture, page, fond, octets, { extension, bilan }) {
  const epargnees = partiesEpargnees(lecture);
  if (extension === "pdf") {
    const apercu = await montrerLePdf(page, octets, bilan.mots ?? [], {
      fond,
      enPanne: erreur => JournalErreurs.rattrapee(erreur, "lecture : page PDF non affichée"),
    });
    vueDocument.apercu = apercu;
    if (vueDocument.zonage)
      brancherLesZones(apercu.pages, epargnees.zones, zones => changerLesEpargnes(lecture, { zones }));
    return;
  }
  const { ponts } = lecture.reglages();
  vueDocument.apercu = await montrerLeDocumentDeBureau(page, extension, octets, {
    couleurs: couleursDemandees(lecture),
    ponts,
    epargnes: epargnees.paragraphes,
  });
  for (const rang of epargnees.paragraphes) $(`[data-paragraphe="${rang}"]`, page)?.classList.add("paragrapheEpargne");
  page.addEventListener("click", evenement => {
    const rang = vueDocument.zonage ? paragrapheClique(evenement) : null;
    if (rang === null) return;
    const autres = epargnees.paragraphes.filter(paragraphe => paragraphe !== rang),
      retire = autres.length < epargnees.paragraphes.length;
    changerLesEpargnes(lecture, { paragraphes: retire ? autres : [...autres, rang] });
  });
}

/** Ouvre la correction du mot d'un double-clic. @param {Lecture} lecture @param {MouseEvent} evenement */
function corrigerLeMotClique(lecture, evenement) {
  if (Tableau.dessin || vueDocument.zonage) return;
  const mot = vueDocument.apercu?.mot(evenement);
  getSelection()?.removeAllRanges();
  if (mot) lecture.corriger(mot);
}

/** Donne aux pages la taille demandée. @param {Lecture} lecture */
function ajusterLaTaille(lecture) {
  const fond = $("#surfaceDuTableau");
  if (!fond) return;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
    disponible = Math.min(fond.clientWidth - MARGE_AUTOUR, ZOOM.largeur * rem);
  vueDocument.apercu?.ajuster(Math.max(200, disponible * (lecture.reglages().zoom ?? 1)));
}

/** Retient un agrandissement et l'applique. @param {Lecture} lecture @param {number} zoom */
function agrandirLeDocument(lecture, zoom) {
  const borne = Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, zoom)) * 10) / 10;
  lecture.regler(x => (x.zoom = borne));
  ajusterLaTaille(lecture);
}

/** Le champ « Taille » de la ligne d'options. @param {Lecture} lecture @returns {string} */
const optionDeZoomHtml = lecture =>
  html`<label>Taille <input type="range" id="lectureZoom" min="${ZOOM.min}" max="${ZOOM.max}" step="${ZOOM.pas}" value="${lecture.reglages().zoom ?? 1}"></label>`;

/** Les boutons du dock dans la vue « Document ». @param {Lecture} lecture @returns {ActionDeLecture[]} */
function actionsDuDocument(lecture) {
  /** Une action du dock. @param {string} id @param {string} icone @param {string} nom @param {string} title
   *  @param {() => void} faire @param {boolean} [actif] @returns {ActionDeLecture} */
  const action = (id, icone, nom, title, faire, actif) => ({
    id,
    contenu: html`${svg(icone, "iconeSvg iconeDansTexte")}${nom}`,
    title,
    faire,
    on: actif,
  });
  const ouvrir = action("acLOuv", "dossier", "Document…", "Ouvrir un document PDF, Word ou LibreOffice", () =>
    lecture.choisir()
  );
  if (!DOCUMENT_COLORIABLE.test(lecture.reglages().source?.nom ?? "")) return [ouvrir];
  return [
    ouvrir,
    action("acLEnr", "enregistrer", "Enregistrer…", "Garder une copie du document, syllabes en couleur", () =>
      enregistrerLeDocument(lecture, vueDocument.affiche, () => colorierLeDocument(lecture, true))
    ),
    action("acLMots", "liste", "Mots", "Les mots du document et leur découpage, à relire et à corriger", () =>
      choisirUnMotDuDocument(lecture, vueDocument.affiche?.bilan.texte ?? "")
    ),
    action(
      "acLZone",
      "selectionRectangle",
      "Laisser tel quel",
      "Choisir ce qui ne doit pas être colorié : un rectangle à tracer sur un PDF, un paragraphe à cliquer sinon",
      () => basculerLeZonage(lecture),
      vueDocument.zonage
    ),
    action("acLCor", "crayonEdit", "Corrections", "Mots dont vous avez corrigé le découpage", () =>
      lecture.listeCorrections()
    ),
  ];
}

/** Commence ou finit de choisir les parties laissées telles quelles. @param {Lecture} lecture */
function basculerLeZonage(lecture) {
  vueDocument.zonage = !vueDocument.zonage;
  Tableau.outils();
  lecture.rafraichir();
}

/** Les touches de la vue : Échap quitte le choix des zones, « + » et « - » changent la taille.
 *  @param {Lecture} lecture @param {KeyboardEvent} evenement @returns {boolean} */
function toucheDeLaVueDocument(lecture, { key }) {
  if (key === "Escape" && vueDocument.zonage) {
    basculerLeZonage(lecture);
    return true;
  }
  if (!["+", "=", "-"].includes(key)) return lecture.toucheDeDefilement(key);
  agrandirLeDocument(lecture, (lecture.reglages().zoom ?? 1) + (key === "-" ? -ZOOM.pas : ZOOM.pas));
  const champ = /** @type {HTMLInputElement | null} */ ($("#lectureZoom"));
  if (champ) champ.value = String(lecture.reglages().zoom);
  return true;
}

export { rendreLeDocument, agrandirLeDocument, optionDeZoomHtml, actionsDuDocument, toucheDeLaVueDocument };

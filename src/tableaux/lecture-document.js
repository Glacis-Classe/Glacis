/* Tableau « Lecture », vue « Document » : le document lui-même, avec sa mise en page et ses images, syllabes en couleur.
   Couche : fonctions (tableaux/) ; reçoit l'objet Lecture (tableaux/lecture.js) en premier argument. Le coloriage est dans
     lecture-document-coloriage.js, l'aperçu dans lecture-document-pdf.js et lecture-document-bureau.js, le choix du texte
     dans lecture-document-choix.js et lecture-document-gestes.js.
   Données : lit les réglages du tableau Lecture ; écrit son agrandissement (réglage « zoom »). Les zones laissées telles
     quelles ne sont gardées que tant que Glacis est ouvert.
   Accroches : abonné à « lecture:choisir » (lecture-document-choix.js : le zonage s'arrête) et à « lecture:choix »
     (lecture-historique.js : ↶, ↷ ou la corbeille ont changé les mots choisis), à « lecture:sommaire »
     (les pages prennent la largeur qui reste) ; lecture.js lui passe son fond, son dock et ses touches quand l'affichage « Document » est choisi.
   Pourquoi ainsi : choisir du texte recolorie toute la fiche, à chaque geste. La nouvelle fiche se prépare à côté, et ne
     prend la place de l'ancienne qu'une fois dessinée : l'écran ne clignote pas et la page ne bouge pas sous le doigt. */
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { montrerLeDocumentDeBureau, paragrapheClique } from "./lecture-document-bureau.js";
import { enChoix, gesteDuChoix, motsChoisis, poseEnCours, poserSurLesMots } from "./lecture-document-choix.js";
import { colorierLeDocument, couleursDemandees, DOCUMENT_COLORIABLE } from "./lecture-document-coloriage.js";
import { enregistrerLeDocument } from "./lecture-document-enregistrer.js";
import { brancherLesGestes } from "./lecture-document-gestes.js";
import { choisirUnMotDuDocument } from "./lecture-document-mots.js";
import { brancherLesZones, montrerLePdf } from "./lecture-document-pdf.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ActionDeLecture} ActionDeLecture */
/** @typedef {import("./lecture-document-coloriage.js").DocumentAffiche} DocumentAffiche */
/** @typedef {import("./lecture-document-coloriage.js").DocumentColorie} DocumentColorie */
/** @typedef {import("./lecture-document-coloriage.js").PartiesEpargnees} PartiesEpargnees */

/** L'état de la vue. lecture : le tableau Lecture, connu dès le premier affichage ; affiche : le document colorié à
 *  l'écran ; zonage : vrai quand un clic ou un tracé choisit ce qui reste tel quel ; epargnes : ces choix, document par
 *  document ; apercu : l'aperçu en place ; gestes : ceux qui y choisissent du texte.
 *  @type {{lecture: ?Lecture, affiche: ?DocumentAffiche, zonage: boolean, epargnes: Map<string, PartiesEpargnees>,
 *    apercu: ?import("./lecture-document-bureau.js").ApercuDuDocument, gestes: ?import("./lecture-document-gestes.js").GestesBranches}} */
const vueDocument = {
  lecture: null,
  affiche: null,
  zonage: false,
  epargnes: new Map(),
  apercu: null,
  gestes: null,
};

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

/** Un message au milieu du tableau, avec le bouton pour choisir un document. @param {Lecture} lecture @param {HTMLElement} page
 *  @param {string} titre @param {string} texte */
function inviter(lecture, page, titre, texte) {
  page.className = "lectureFeuille vide";
  page.innerHTML = html`<div class="lectureVide"><b>${titre}</b><p>${texte}</p><div class="lectureVueBoutons"><button
    class="btn actionPrincipale" id="lectureOuvrir">${svg("dossier", "iconeSvg iconeDansTexte")}Choisir un document</button></div></div>`;
  elementExige("#lectureOuvrir", page).onclick = () => lecture.choisir();
}

/** Comment choisir son texte, selon la façon de choisir. */
const CONSEILS_DU_CHOIX = Object.freeze({
  mots: "Touchez un mot, ou glissez du premier au dernier. Recommencez sur un mot déjà fait pour l'enlever ; la corbeille enlève tout.",
  rectangle:
    "Tracez un rectangle autour du texte. Recommencez au même endroit pour l'enlever ; la corbeille enlève tout.",
});

/** Pourquoi un mot touché ne se colorie pas. */
const REFUS_DU_CHOIX = Object.freeze({
  clairs: "Ce texte est écrit en clair : ses syllabes ne se verraient pas, il reste comme il est.",
  absents: "Un mot n'a pas pu être choisi : Glacis ne le retrouve pas dans le document, il reste comme il est.",
});

/** Ce qu'il faut savoir en regardant l'aperçu : quoi faire pour choisir son texte, ou ce qui reste tel quel ; des signes
 *  n'ont pas pu être lus ; la mise en page est approximative.
 *  @param {DocumentAffiche} affiche @returns {string} */
function noteDeLApercu({ extension, bilan }) {
  const { illisibles = 0 } = bilan;
  if (enChoix()) return CONSEILS_DU_CHOIX[gesteDuChoix()];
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
  vueDocument.lecture = lecture;
  vueDocument.gestes?.abandonner();
  vueDocument.apercu?.fermer();
  vueDocument.affiche = vueDocument.apercu = vueDocument.gestes = null;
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
    const colorie = await colorierLeDocument(lecture, partiesEpargnees(lecture), false),
      { affiche } = colorie;
    if (perime()) return;
    if (!affiche.bilan.texte.trim())
      return inviter(
        lecture,
        page,
        "Impossible de colorier ce document",
        "Il ne contient pas de texte : c'est sans doute une image, ou un document numérisé. Glacis ne sait pas colorier une image."
      );
    page.replaceChildren();
    vueDocument.affiche = affiche;
    const apercu = await poserLApercu(lecture, page, fond, colorie);
    if (perime()) return apercu.fermer();
    vueDocument.apercu = apercu;
    ajusterLaTaille(lecture);
    brancherLaPage(lecture, page, fond, apercu);
  } catch (erreur) {
    if (perime()) return;
    JournalErreurs.rattrapee(erreur, "lecture : document non colorié");
    inviter(lecture, page, "Impossible de colorier ce document", /** @type {Error} */ (erreur).message);
  }
}

/** Pose l'aperçu dans une page, sous ce qu'il faut savoir en le regardant. @param {Lecture} lecture
 *  @param {HTMLElement} page déjà dans le document @param {HTMLElement} fond ce qui la fera défiler
 *  @param {DocumentColorie} colorie @returns {Promise<import("./lecture-document-bureau.js").ApercuDuDocument>} */
async function poserLApercu(lecture, page, fond, { octets, affiche, motsDuPdf }) {
  const { extension, bilan } = affiche,
    epargnees = partiesEpargnees(lecture);
  page.append(el("p", { class: "small lectureDocumentNote" }, html`${noteDeLApercu(affiche)}`));
  if (extension === "pdf") {
    const apercu = await montrerLePdf(page, octets, motsDuPdf, {
      fond,
      enPanne: erreur => JournalErreurs.rattrapee(erreur, "lecture : page PDF non affichée"),
    });
    if (vueDocument.zonage)
      brancherLesZones(apercu.pages, epargnees.zones, zones => changerLesEpargnes(lecture, { zones }));
    return apercu;
  }
  const { ponts, choisis, ...couleurs } = couleursDemandees(lecture);
  return montrerLeDocumentDeBureau(page, extension, octets, {
    couleurs,
    ponts,
    choisis,
    mots: bilan.mots,
    epargnes: choisis ? [] : epargnees.paragraphes,
  });
}

/** Branche les gestes d'une page affichée : corriger un mot, laisser un paragraphe tel quel, choisir son texte.
 *  @param {Lecture} lecture @param {HTMLElement} page @param {HTMLElement} fond
 *  @param {import("./lecture-document-bureau.js").ApercuDuDocument} apercu */
function brancherLaPage(lecture, page, fond, apercu) {
  const auChoix = enChoix(),
    { paragraphes } = partiesEpargnees(lecture);
  page.classList.toggle("choixDesZones", vueDocument.zonage);
  page.classList.toggle("choixDuTexte", auChoix);
  page.addEventListener("dblclick", evenement => corrigerLeMotClique(lecture, evenement));
  if (auChoix) {
    const cle = String(lecture.cle(lecture.reglages().source));
    vueDocument.gestes = brancherLesGestes(page, fond, apercu.motsAffiches(), {
      geste: gesteDuChoix(),
      pose: () => poseEnCours(lecture.reglages()),
      choisis: () => motsChoisis(cle),
      choisir: (mots, pose) => {
        poserSurLesMots(cle, vueDocument.affiche?.empreinte ?? "", mots, pose);
        recolorierEnDouceur(lecture);
      },
      refuser: raison => toast(REFUS_DU_CHOIX[raison], "warn"),
    });
    return;
  }
  for (const rang of paragraphes) $(`[data-paragraphe="${rang}"]`, page)?.classList.add("paragrapheEpargne");
  page.addEventListener("click", evenement => {
    const rang = vueDocument.zonage ? paragrapheClique(evenement) : null;
    if (rang === null) return;
    const autres = paragraphes.filter(paragraphe => paragraphe !== rang),
      retire = autres.length < paragraphes.length;
    changerLesEpargnes(lecture, { paragraphes: retire ? autres : [...autres, rang] });
  });
}

/** Les rangs des feuilles que l'on voit. @param {HTMLElement[]} feuilles @param {HTMLElement} fond */
function feuillesVisibles(feuilles, fond) {
  const { top, bottom } = fond.getBoundingClientRect();
  return feuilles.flatMap((feuille, rang) => {
    const cadre = feuille.getBoundingClientRect();
    return cadre.height && cadre.bottom > top && cadre.top < bottom ? [rang] : [];
  });
}

/** Recolorie la fiche après un choix : la nouvelle se prépare à côté, puis prend la place de l'ancienne. Si un autre choix
 *  arrive pendant ce temps, seule la dernière s'affiche : elle les contient tous.
 *  @param {Lecture} lecture */
async function recolorierEnDouceur(lecture) {
  const fond = $("#surfaceDuTableau"),
    ancienne = /** @type {HTMLElement | null} */ ($("#surfaceDuTableau .lectureDocument")),
    precedent = vueDocument.apercu;
  if (!fond || !ancienne || !precedent) return lecture.rafraichir();
  const jeton = ++lecture.jeton,
    perime = () => jeton !== lecture.jeton || !ancienne.isConnected,
    coulisse = el("div", { class: "coulisseDuDocument", "aria-hidden": "true" }),
    page = el("div", { class: "lectureFeuille lectureDocument" });
  coulisse.append(page);
  let apercu = null;
  try {
    const colorie = await colorierLeDocument(lecture, partiesEpargnees(lecture), false);
    if (perime()) return;
    fond.after(coulisse);
    apercu = await poserLApercu(lecture, page, fond, colorie);
    apercu.ajuster(largeurDesPages(lecture));
    await apercu.preparer(feuillesVisibles(precedent.feuilles, fond));
    await vueDocument.gestes?.finis();
    if (perime()) return;
    const { scrollTop, scrollLeft } = fond;
    ancienne.replaceWith(page);
    precedent.fermer();
    Object.assign(vueDocument, { apercu, affiche: colorie.affiche });
    ajusterLaTaille(lecture);
    brancherLaPage(lecture, page, fond, apercu);
    lecture.montrerPage(lecture.pageAct, { haut: false, memo: false });
    Object.assign(fond, { scrollTop, scrollLeft });
  } catch (erreur) {
    if (perime()) return;
    JournalErreurs.rattrapee(erreur, "lecture : texte choisi non recolorié");
    lecture.rafraichir(); // le coloriage ordinaire dira ce qui ne va pas
  } finally {
    coulisse.remove();
    if (apercu && vueDocument.apercu !== apercu) apercu.fermer();
  }
}
Crochets.sur("lecture:choisir", () => {
  vueDocument.zonage = false; // l'enseignant choisit maintenant son texte, plus ce qui reste tel quel
});
Crochets.sur("lecture:choix", () => {
  if (vueDocument.lecture) recolorierEnDouceur(vueDocument.lecture);
});

/** Ouvre la correction du mot d'un double-clic. @param {Lecture} lecture @param {MouseEvent} evenement */
function corrigerLeMotClique(lecture, evenement) {
  if (Tableau.dessin || vueDocument.zonage || enChoix()) return;
  const mot = vueDocument.apercu?.mot(evenement);
  getSelection()?.removeAllRanges();
  if (mot) lecture.corriger(mot);
}

/** La largeur demandée pour les pages, en pixels : celle du tableau, moins la marge que prend le sommaire ouvert.
 *  @param {Lecture} lecture */
function largeurDesPages(lecture) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
    fond = elementExige("#surfaceDuTableau"),
    page = $(".lectureDocument", fond),
    marge = page ? parseFloat(getComputedStyle(page).marginLeft) || 0 : 0,
    disponible = Math.min(fond.clientWidth - marge - MARGE_AUTOUR, ZOOM.largeur * rem);
  return Math.max(200, disponible * (lecture.reglages().zoom ?? 1));
}

/** Donne aux pages la taille demandée. @param {Lecture} lecture */
function ajusterLaTaille(lecture) {
  if ($("#surfaceDuTableau")) vueDocument.apercu?.ajuster(largeurDesPages(lecture));
}
// le sommaire s'ouvre ou se ferme : les pages prennent la largeur qui reste
Crochets.sur("lecture:sommaire", () => {
  if (vueDocument.lecture) ajusterLaTaille(vueDocument.lecture);
});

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
  const laisserTelQuel = action(
    "acLZone",
    "selectionRectangle",
    "Laisser tel quel",
    "Choisir ce qui ne doit pas être colorié : un rectangle à tracer sur un PDF, un paragraphe à cliquer sinon",
    () => basculerLeZonage(lecture),
    vueDocument.zonage
  );
  return [
    ouvrir,
    action("acLEnr", "enregistrer", "Enregistrer…", "Garder une copie du document, syllabes en couleur", () =>
      enregistrerLeDocument(lecture, vueDocument.affiche, () =>
        colorierLeDocument(lecture, partiesEpargnees(lecture), true)
      )
    ),
    action("acLMots", "liste", "Mots", "Les mots du document et leur découpage, à relire et à corriger", () =>
      choisirUnMotDuDocument(lecture, vueDocument.affiche?.bilan.texte ?? "")
    ),
    // quand l'enseignant choisit son texte, tout le reste est déjà laissé tel quel
    ...(enChoix() ? [] : [laisserTelQuel]),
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

export {
  rendreLeDocument,
  recolorierEnDouceur,
  agrandirLeDocument,
  optionDeZoomHtml,
  actionsDuDocument,
  toucheDeLaVueDocument,
};

/* Tableau « Lecture », vue « Document » : les pages d'un PDF colorié, et les zones que l'enseignant y trace.
   Couche : fonctions (tableaux/) ; emploie le lecteur PDF (documents/documents.js : Pdf) et lecture/pdf-mots.js.
   Données : aucune.
   Accroches : aucune ; employé par lecture-document.js.
   Pourquoi ainsi : chaque page garde sa place, mais seules celles qui sont à l'écran, ou tout près, sont dessinées : un
     long document ne remplit pas la mémoire. La page est dessinée en mémoire ordinaire (voir pinceauDePage,
     documents/fenetre-document-rendu.js). Une zone est gardée dans le repère du PDF, qui ne dépend pas du zoom. */
import { el, html } from "../coeur/page.js";
import { Pdf } from "../documents/documents.js";
import { motAuPoint } from "../lecture/pdf-mots.js";

/** @typedef {import("../lecture/pdf-mots.js").MotDuPdf} MotDuPdf */
/** @typedef {import("../lecture/pdf-mots.js").ZoneDuPdf} ZoneDuPdf */
/** @typedef {import("./lecture-document-bureau.js").ApercuDuDocument} ApercuDuDocument */
/** Une page affichée. rendu : son dessin en cours. @typedef {{section: HTMLElement, toile: HTMLCanvasElement, pagePdf: PagePdf,
 *    vue: VuePdf, rendu: ?RenduPdf}} PageAffichee */

/** Une zone plus petite que cela (en pixels) est un clic qui a glissé. */
const PLUS_PETITE_ZONE = 8;
/** Combien de pixels dessinés pour un pixel de l'écran, au plus : au-delà, la mémoire enfle sans que l'œil y gagne. */
const FINESSE_AU_PLUS = 2;

/** Dessine une page à la taille où elle est affichée. @param {PageAffichee} page */
async function peindreLaPage(page) {
  const { toile, pagePdf, section } = page;
  if (toile.width) return;
  const finesse = Math.min(FINESSE_AU_PLUS, Math.max(1.25, devicePixelRatio || 1)),
    vue = pagePdf.getViewport({ scale: (section.clientWidth * finesse) / pagePdf.getViewport({ scale: 1 }).width });
  toile.width = Math.floor(vue.width);
  toile.height = Math.floor(vue.height);
  const rendu = pagePdf.render({ canvasContext: toile.getContext("2d", { willReadFrequently: true }), viewport: vue });
  page.rendu = rendu;
  // un dessin arrêté (page sortie de l'écran, autre taille) n'est pas une panne
  await rendu.promise.catch(erreur => {
    if (page.rendu === rendu) throw erreur;
  });
}

/** Rend la mémoire d'une page sortie de l'écran. @param {PageAffichee} page */
function effacerLaPage(page) {
  const { rendu, toile } = page;
  page.rendu = null;
  rendu?.cancel();
  toile.width = toile.height = 0;
}

/** Où l'on a cliqué, dans le repère du PDF. @param {PageAffichee} page @param {MouseEvent} evenement @returns {number[]} */
function pointDuPdf({ section, vue }, evenement) {
  const { left, top, width, height } = section.getBoundingClientRect();
  return vue.convertToPdfPoint(
    ((evenement.clientX - left) / width) * vue.width,
    ((evenement.clientY - top) / height) * vue.height
  );
}

/** Affiche les pages d'un PDF colorié. @param {HTMLElement} feuille où les afficher @param {Uint8Array} octets
 *  @param {MotDuPdf[]} mots la place de ses mots @param {{fond: HTMLElement, enPanne: (erreur: unknown) => void}} autour ce
 *    qui défile, et ce qu'il faut faire d'une page impossible à dessiner
 *  @returns {Promise<ApercuDuDocument & {pages: PageAffichee[]}>} */
async function montrerLePdf(feuille, octets, mots, { fond, enPanne }) {
  const pdf = await Pdf.ouvrir(/** @type {ArrayBuffer} */ (octets.slice().buffer));
  /** @type {PageAffichee[]} */
  const pages = [];
  for (let numero = 1; numero <= pdf.numPages; numero++) {
    const pagePdf = await pdf.getPage(numero),
      vue = pagePdf.getViewport({ scale: 1 }),
      toile = el("canvas"),
      section = el("section", { class: "lectureSection pageDuPdf", "data-lecture-page": String(numero) });
    toile.width = toile.height = 0;
    section.style.aspectRatio = `${vue.width}/${vue.height}`;
    section.append(toile);
    pages.push({ section, toile: /** @type {HTMLCanvasElement} */ (toile), pagePdf, vue, rendu: null });
  }
  feuille.append(...pages.map(({ section }) => section));
  const guetteur = new IntersectionObserver(
    vues => {
      for (const { target, isIntersecting } of vues) {
        const page = pages.find(({ section }) => section === target);
        if (page && isIntersecting) peindreLaPage(page).catch(enPanne);
        else if (page) effacerLaPage(page);
      }
    },
    { root: fond, rootMargin: "100% 0px" }
  );
  return {
    pages,
    /** Donne leur largeur aux pages, et redessine celles que l'on voit. */
    ajuster: largeur => {
      guetteur.disconnect();
      for (const page of pages) {
        effacerLaPage(page);
        page.section.style.width = `${Math.round(largeur)}px`;
        guetteur.observe(page.section);
      }
    },
    /** Le mot écrit là où l'on a cliqué. */
    mot: evenement => {
      const page = pages.findIndex(({ section }) => section.contains(/** @type {Node} */ (evenement.target)));
      if (page < 0) return null;
      const [x, y] = pointDuPdf(pages[page], evenement);
      return motAuPoint(mots, page + 1, x, y)?.mot ?? null;
    },
  };
}

/** Laisse l'enseignant tracer un rectangle sur une page, et montre ceux qui y sont déjà (un clic en retire un).
 *  @param {PageAffichee[]} pages @param {ZoneDuPdf[]} zones @param {(zones: ZoneDuPdf[]) => void} changer */
function brancherLesZones(pages, zones, changer) {
  pages.forEach((page, rang) => {
    for (const zone of zones.filter(({ page: numero }) => numero === rang + 1)) {
      const [x, y] = page.vue.convertToViewportPoint(zone.x, zone.y),
        [x2, y2] = page.vue.convertToViewportPoint(zone.x2, zone.y2),
        cadre = cadreDeZone([x / page.vue.width, y / page.vue.height, x2 / page.vue.width, y2 / page.vue.height]);
      cadre.title = "Colorier de nouveau cette zone";
      cadre.onclick = () => changer(zones.filter(autre => autre !== zone));
      page.section.append(cadre);
    }
    page.section.onpointerdown = depart => {
      if (depart.button !== 0 || /** @type {Element} */ (depart.target).closest(".zoneEpargnee")) return;
      tracerUneZone(page, depart, coins => changer([...zones, { page: rang + 1, ...coins }]));
    };
  });
}

/** Le cadre d'une zone, d'un coin à l'autre, en parts de la page.
 *  @param {[number, number, number, number]} coins @returns {HTMLElement} */
function cadreDeZone([x, y, x2, y2]) {
  const cadre = el("button", { type: "button", class: "zoneEpargnee" }, html`<span>tel quel</span>`),
    pourcent = /** @param {number} part */ part => `${(part * 100).toFixed(3)}%`;
  cadre.style.left = pourcent(Math.min(x, x2));
  cadre.style.top = pourcent(Math.min(y, y2));
  cadre.style.width = pourcent(Math.abs(x2 - x));
  cadre.style.height = pourcent(Math.abs(y2 - y));
  return cadre;
}

/** Suit le pointeur du premier au dernier coin d'une zone. @param {PageAffichee} page @param {PointerEvent} depart
 *  @param {(coins: Omit<ZoneDuPdf, "page">) => void} finir */
function tracerUneZone(page, depart, finir) {
  const { section } = page;
  /** Une place de la page, en parts de sa largeur et de sa hauteur. @param {PointerEvent} evenement */
  const part = ({ clientX, clientY }) => {
    const { left, top, width, height } = section.getBoundingClientRect(),
      entreZeroEtUn = /** @param {number} nombre */ nombre => Math.min(Math.max(nombre, 0), 1);
    return [entreZeroEtUn((clientX - left) / width), entreZeroEtUn((clientY - top) / height)];
  };
  const [x, y] = part(depart);
  let cadre = cadreDeZone([x, y, x, y]);
  section.append(cadre);
  section.setPointerCapture(depart.pointerId);
  depart.preventDefault();
  section.onpointermove = evenement => {
    const [x2, y2] = part(evenement),
      suivant = cadreDeZone([x, y, x2, y2]);
    cadre.replaceWith(suivant);
    cadre = suivant;
  };
  section.onpointerup = section.onpointercancel = evenement => {
    section.onpointermove = section.onpointerup = section.onpointercancel = null;
    cadre.remove();
    const assezGrande =
      Math.abs(evenement.clientX - depart.clientX) > PLUS_PETITE_ZONE &&
      Math.abs(evenement.clientY - depart.clientY) > PLUS_PETITE_ZONE;
    if (evenement.type === "pointercancel" || !assezGrande) return;
    const [debutX, debutY] = pointDuPdf(page, depart),
      [finX, finY] = pointDuPdf(page, evenement);
    finir({ x: debutX, y: debutY, x2: finX, y2: finY });
  };
}

export { montrerLePdf, brancherLesZones };

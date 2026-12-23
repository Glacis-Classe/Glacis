/* Document en fenêtre, le rendu : le PDF (pages dessinées au fil du défilement), le Word, l'image et le glisser à la main
   d'un document plus grand que sa fenêtre (partie de FenDoc).
   Couche : fonctions (documents/). Emploie fenetre-document.js (FenDoc, auquel ce fichier ajoute des membres), documents.js
     (Pdf), word-html.js (docxHtml) et le socle (journal des erreurs, messages, page).
   Données : aucune qui lui soit propre ; rien n'est écrit.
   Accroches : aucune ; FenDoc.rendre (fenetre-document.js) appelle ces membres.
   Pourquoi ainsi : FenDoc tient en deux fichiers pour rester lisible ; ses membres s'appellent par « this », jamais par une
     importation de ce module (il se charge après fenetre-document.js). Pour le piège du pinceau, voir pinceauDePage. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Pdf } from "./documents.js";
import { FenDoc } from "./fenetre-document.js";
import { docxHtml } from "./word-html.js";

/** @typedef {import("./fenetre-document.js").FenetreDocument} FenetreDocument */

/* Le pinceau d'une page de PDF : la page est dessinée en mémoire ordinaire, pas par la carte graphique.
   Piège du navigateur : une toile tenue par la carte graphique que l'on relit (contrôle des pages perdues, toutes les
   10 secondes) est recopiée une fois par Chrome (et par l'application Windows) en mémoire ordinaire, et la page clignote
   à l'écran ; la carte graphique peut aussi perdre son dessin (veille, écran branché). En mémoire ordinaire dès le
   départ, la page n'a ni l'un ni l'autre. L'option ne compte qu'au premier appel de getContext sur la toile. */
/** @param {HTMLCanvasElement} toile */
function pinceauDePage(toile) {
  return toile.getContext("2d", { willReadFrequently: true });
}

/* Vrai si le coin d'une page déjà dessinée est redevenu transparent (dessin perdu) */
/** @param {HTMLCanvasElement} toile */
function pageEffacee(toile) {
  const x = Math.min(4, toile.width - 1),
    y = Math.min(4, toile.height - 1);
  return /** @type {CanvasRenderingContext2D} */ (pinceauDePage(toile)).getImageData(x, y, 1, 1).data[3] === 0;
}
/** Dessine une page du PDF dans sa toile ; faux si le zoom a changé ou si la fenêtre s'est fermée pendant le dessin (rien n'est alors à signaler).
 *  @param {FenetreDocument} fenetre @param {unknown} jeton @param {HTMLElement} zone @param {HTMLCanvasElement} toile
 *  @param {PagePdf} pagePdf @param {VuePdf} vueRendue @returns {Promise<boolean>} */
async function dessinerLaPage(fenetre, jeton, zone, toile, pagePdf, vueRendue) {
  const rendu = (fenetre.renduPdf = pagePdf.render({
    canvasContext: pinceauDePage(toile),
    viewport: vueRendue,
  }));
  try {
    await rendu.promise;
  } catch (e) {
    if (fenetre.jeton !== jeton || !zone.isConnected) return false;
    throw e;
  } finally {
    if (fenetre.renduPdf === rendu) fenetre.renduPdf = null;
  }
  return true;
}

/** @typedef {import("./fenetre-document.js").MembresDeFenDoc} MembresDeFenDoc */
/** Une page préparée : sa toile, la page du PDF et sa vue. @typedef {{toile: HTMLCanvasElement, page: PagePdf, vue: VuePdf}} PageAPeindre */
/** La peinture des pages installée : peindre les pages visibles, et la relancer après une perte.
 *  @typedef {{peindre: () => Promise<void>, relancer: () => unknown}} PeintureDesPages */
/** Les membres que le rendu ajoute aux fenêtres de document.
 *  @typedef {{rendrePdf: (fenetre: FenetreDocument, retaille?: boolean) => Promise<void>,
 *    rendreWord: (fenetre: FenetreDocument, zone: HTMLElement, retaille?: boolean) => Promise<void>,
 *    rendreImage: (fenetre: FenetreDocument, zone: HTMLElement, nom: string) => Promise<void>,
 *    libererLesImages: (fenetre: FenetreDocument) => void, pdf: (fenetre: FenetreDocument, retaille?: boolean) => Promise<void>,
 *    preparerPages: (fenetre: FenetreDocument, zone: HTMLElement, box: HTMLElement, largeurPages: number, jeton: object,
 *      relancer: () => unknown) => Promise<?PageAPeindre[]>,
 *    installerPeinture: (fenetre: FenetreDocument, zone: HTMLElement, box: HTMLElement, pages: PageAPeindre[],
 *      jeton: object) => PeintureDesPages,
 *    panoramique: (box: ?HTMLElement) => void}} MembresDuRendu */
FenDoc.declarerPartie(
  /** @type {Partial<MembresDeFenDoc> & ThisType<MembresDeFenDoc>} */ ({
    /* un PDF : ouvert une seule fois, puis ses pages dessinées au fil du défilement */
    async rendrePdf(fenetre, retaille) {
      if (!fenetre.pdf) {
        if (!(await Pdf.charger())) throw new Error("lecteur PDF absent");
        fenetre.pdf = await Pdf.ouvrir(await (await this.lireFichier(fenetre.documentOuvert)).arrayBuffer());
        this.barre(fenetre);
      }
      return await this.pdf(fenetre, retaille);
    },
    /* un Word : découpé en pages, celles notées par Word, sinon au format A4 à la largeur de la fenêtre */
    async rendreWord(fenetre, zone, retaille) {
      if (retaille && fenetre.wordSauts) {
        zone
          .querySelectorAll(".visualisationPage")
          .forEach((/** @type {HTMLElement} */ element) =>
            element.style.setProperty("--vz", /** @type {string} */ (/** @type {unknown} */ (fenetre.zoom)))
          );
        return;
      }
      const box0 = $(".fenetreDocumentWord", zone),
        position = box0 && box0.scrollHeight ? box0.scrollTop / box0.scrollHeight : 0;
      fenetre.wordH ??= await docxHtml(await (await this.lireFichier(fenetre.documentOuvert)).arrayBuffer());
      const documentHtml = fenetre.wordH; // déjà en HTML : chaque texte du .docx y est échappé (word-html.js)
      zone.innerHTML = html`<div class="visualisationWordCadre fenetreDocumentWord"><div class="visualisationWord" style="--vz:${fenetre.zoom}">${html.brut(documentHtml)}</div></div>`;
      this.paginerWord(fenetre);
      const box = /** @type {HTMLElement} */ ($(".fenetreDocumentWord", zone));
      box.scrollTop = position * box.scrollHeight;
      box.onscroll = () => this.majPage(fenetre);
      this.panoramique(box);
      this.barre(fenetre);
      this.majPage(fenetre);
    },
    /* une image : posée une fois, puis seulement agrandie ou réduite (× zoom) */
    async rendreImage(fenetre, zone, nom) {
      let image = $(".fenetreDocumentImage img", zone);
      if (!image) {
        const adresse = URL.createObjectURL(await this.lireFichier(fenetre.documentOuvert));
        (fenetre.urls ||= []).push(adresse);
        zone.innerHTML = html`<div class="fenetreDocumentImage"><img src="${adresse}" alt="${nom}"></div>`;
        image = /** @type {?HTMLImageElement} */ ($(".fenetreDocumentImage img", zone));
      }
      if (image) image.style.width = 100 * fenetre.zoom + "%";
      this.panoramique($(".fenetreDocumentImage", zone));
    },
    /* à la fermeture : rend les adresses des images posées par rendreImage */
    /** @param {FenetreDocument} fenetre */
    libererLesImages(fenetre) {
      (fenetre.urls || []).forEach(adresse => URL.revokeObjectURL(adresse));
    },
    /* toutes les pages, l'une sous l'autre, à la largeur de la fenêtre (× zoom) ; nettes après chaque changement de taille */
    async pdf(fenetre, retaille) {
      fenetre.renduPdf?.cancel();
      const zone = /** @type {HTMLElement} */ (this.zone(fenetre)),
        anc = $(".fenetreDocumentPdf", zone),
        part = anc ? anc.scrollTop / Math.max(1, anc.scrollHeight) : 0;
      /* position horizontale : gardée au zoom (au milieu la première fois) */
      const partX =
        anc && anc.scrollWidth > anc.clientWidth ? (anc.scrollLeft + anc.clientWidth / 2) / anc.scrollWidth : 0.5;
      const box = el("div", { class: "visualisationPdf fenetreDocumentPdf" }),
        largeurPages = Math.max(160, (zone.clientWidth - 34) * fenetre.zoom),
        jeton = (fenetre.jeton = {});
      if (!anc) zone.replaceChildren();
      /** @type {?PeintureDesPages} */
      let peinture = null;
      const pages = await this.preparerPages(fenetre, zone, box, largeurPages, jeton, () => peinture?.relancer());
      if (!pages) return;
      if (anc) anc.replaceWith(box);
      else zone.append(box);
      if (part) box.scrollTop = part * box.scrollHeight;
      if (box.scrollWidth > box.clientWidth) box.scrollLeft = partX * box.scrollWidth - box.clientWidth / 2;
      this.panoramique(box);
      peinture = this.installerPeinture(fenetre, zone, box, pages, jeton);
      this.majPage(fenetre);
      await peinture?.peindre();
    },
    /* un canevas par page, à la bonne taille ; null si le zoom a changé ou la fenêtre s'est fermée pendant la préparation */
    async preparerPages(fenetre, zone, box, largeurPages, jeton, relancer) {
      const pages = [];
      for (let n = 1; n <= /** @type {DocumentPdf} */ (fenetre.pdf).numPages; n++) {
        if (fenetre.jeton !== jeton || !zone.isConnected) return null;
        const pagePdf = await /** @type {DocumentPdf} */ (fenetre.pdf).getPage(n),
          vueUnitaire = pagePdf.getViewport({ scale: 1 }),
          echelle = largeurPages / vueUnitaire.width,
          dpr = Math.min(2, Math.max(1.25, window.devicePixelRatio || 1)),
          vueRendue = pagePdf.getViewport({ scale: echelle * dpr });
        if (fenetre.jeton !== jeton || !zone.isConnected) return null;
        const toile = document.createElement("canvas");
        toile.width = toile.height = 0;
        toile.style.width = Math.round(largeurPages) + "px";
        toile.style.height = Math.round(vueUnitaire.height * echelle) + "px";
        toile.dataset.pageDocument = String(n);
        /* la carte graphique peut « perdre » les dessins (veille, écran branché, mémoire) : la page restaurée est redessinée */
        toile.addEventListener("contextrestored", () => {
          if (fenetre.jeton !== jeton) return;
          toile.width = toile.height = 0;
          relancer();
        });
        pages.push({ toile: toile, page: pagePdf, vue: vueRendue });
        box.append(toile);
      }
      return pages;
    },
    /* peint les pages proches de la partie visible, une à la fois, au défilement ; renvoie { peindre, relancer } */
    installerPeinture(fenetre, zone, box, pages, jeton) {
      // Garder les emplacements de toutes les pages, mais les pixels seulement
      // autour de la partie visible. Un seul rendu à la fois, annulable au zoom.
      let enCours = false,
        encore = false;
      /** Peint les pages proches de la partie visible, une à la fois, tant que la partie visible change. */
      const peindre = async () => {
        encore = true;
        if (enCours) return;
        enCours = true;
        try {
          do {
            encore = false;
            for (const { toile: toile, page: pagePdf, vue: vueRendue } of pages) {
              if (fenetre.jeton !== jeton || !zone.isConnected || !box.clientHeight) return;
              const haut = box.scrollTop - box.clientHeight,
                bas = box.scrollTop + box.clientHeight * 2;
              if (toile.offsetTop + toile.offsetHeight < haut || toile.offsetTop > bas) {
                toile.width = toile.height = 0;
                continue;
              }
              if (toile.width) continue;
              toile.width = Math.floor(vueRendue.width);
              toile.height = Math.floor(vueRendue.height);
              if (!(await dessinerLaPage(fenetre, jeton, zone, toile, pagePdf, vueRendue))) return;
            }
          } while (encore);
        } finally {
          enCours = false;
        }
      };
      /** Relance la peinture et signale une page PDF qui ne s'affiche pas. */
      const relancer = () =>
        peindre().catch(e => {
          if (fenetre.jeton === jeton && zone.isConnected) {
            console.warn("page PDF", e);
            JournalErreurs.rattrapee(e, "documents : page PDF non affichée");
            toast("Impossible d'afficher cette page du PDF.", "warn");
          }
        });
      box.onscroll = () => {
        this.majPage(fenetre);
        relancer();
      };
      /* garde-fou : une page déjà dessinée mais redevenue transparente (dessin perdu) est redessinée */
      fenetre.verifierPages = () => {
        if (fenetre.jeton !== jeton || enCours || !zone.isConnected || !box.clientHeight) return false;
        let perdu = false;
        for (const { toile: toile } of pages) {
          if (
            !toile.width ||
            toile.offsetTop + toile.offsetHeight < box.scrollTop ||
            toile.offsetTop > box.scrollTop + box.clientHeight
          )
            continue;
          if (pageEffacee(toile)) {
            toile.width = toile.height = 0;
            perdu = true;
          }
        }
        if (perdu) relancer();
        return perdu;
      };
      return { peindre, relancer };
    },
    /* glisser à la main (souris ou stylet ; au doigt, le défilement natif suffit) un document plus grand que sa fenêtre,
     dans les deux sens ; un simple clic reste un clic */
    panoramique(box) {
      if (!box || box.dataset.pano) return;
      box.dataset.pano = "1";
      /** Marque la zone « panoramique » quand le document dépasse (on peut alors le faire glisser à la main). */
      const maj = () =>
        box.classList.toggle(
          "panoramique",
          box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1
        );
      maj();
      if (window.ResizeObserver) new ResizeObserver(maj).observe(box);
      box.addEventListener("pointerdown", (/** @type {PointerEvent} */ e) => {
        if (
          e.pointerType === "touch" ||
          e.button !== 0 ||
          /** @type {Element} */ (e.target).closest("button,a,input,select,textarea,[contenteditable]")
        )
          return;
        if (box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1) return;
        const departX = e.clientX,
          departY = e.clientY,
          departGauche = box.scrollLeft,
          departHaut = box.scrollTop;
        let parti = false;
        /** Fait glisser le document avec le pointeur. */
        const bouge = (/** @type {PointerEvent} */ evenement) => {
          const dx = evenement.clientX - departX,
            dy = evenement.clientY - departY;
          if (!parti && Math.hypot(dx, dy) < 4) return;
          if (!parti) {
            parti = true;
            box.classList.add("glisse");
            try {
              box.setPointerCapture(e.pointerId);
            } catch {
              // pointeur déjà relâché : le glissé continue sans capture
            }
          }
          box.scrollLeft = departGauche - dx;
          box.scrollTop = departHaut - dy;
          evenement.preventDefault();
        };
        /** Termine le glissement : retire les écouteurs posés au début. */
        const fin = () => {
          box.classList.remove("glisse");
          box.removeEventListener("pointermove", bouge);
          box.removeEventListener("pointerup", fin);
          box.removeEventListener("pointercancel", fin);
        };
        box.addEventListener("pointermove", bouge);
        box.addEventListener("pointerup", fin);
        box.addEventListener("pointercancel", fin);
      });
    },
  })
);

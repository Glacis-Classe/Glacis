/* Documents, la liste : lire le dossier courant, dessiner chaque tuile et les vignettes des PDF (partie de Docs).
   Couche : fonctions (documents/). Emploie documents.js (l'objet Docs, auquel ce fichier ajoute ses membres) et le socle
     (stockage, icônes, page).
   Données : lit le dossier « documents » de la classe ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : Docs tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « Docs.nom » ou
     « this », jamais par une importation de ce module (il se charge après documents.js). */
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html, imageIntegree } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Docs, EXT_IMG, EXT_PDF, Pdf, Visionneuse } from "./documents.js";

/** Le rouge des lettres « PDF » d'une tuile de document. @type {Readonly<Record<string, string>>} */
const COULEURS_VIGNETTE_PDF = Object.freeze({ lettres: "#c0392b" });

/** La vignette d'un texte à lire en couleur : son genre, puis trois syllabes en couleur. @param {string} nomDuFichier */
function vignetteDeTexteHtml(nomDuFichier) {
  let genre = "TXT";
  if (/\.odt$/i.test(nomDuFichier)) genre = "ODT";
  if (/\.docx$/i.test(nomDuFichier)) genre = "W";
  return html`<span class="documentVignetteTexte"><b>${genre}</b><i class="syllabeRouge">syl</i><i class="syllabeBleue">la</i><i class="syllabeRouge">bes</i></span>`;
}
/** La vignette d'une tuile : un dossier, un tableau, un PDF, un texte à lire ; une image reçoit la sienne plus tard.
 *  @param {string} nomDuFichier @param {boolean} dossier @param {boolean} tableau @param {boolean} lecture @returns {string|MorceauHtml} */
function vignetteDeLaTuileHtml(nomDuFichier, dossier, tableau, lecture) {
  if (dossier) return svg("dossier");
  if (tableau) return svg("tableau");
  if (EXT_PDF.test(nomDuFichier))
    return html`<span style="font-size:1.4rem;font-weight:700;color:${COULEURS_VIGNETTE_PDF.lettres}">PDF</span>`;
  if (lecture) return vignetteDeTexteHtml(nomDuFichier);
  return "";
}

/** Un élément de la page déjà construite (il existe : l'écran vient d'être dessiné).
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {HTMLInputElement} */
const element = (selecteur, racine = document) => /** @type {HTMLInputElement} */ ($(selecteur, racine));
/** @typedef {import("./documents.js").MembresDeDocs} MembresDeDocs */
/** @typedef {import("./documents.js").EntreeDuDossier} EntreeDuDossier */
/** @typedef {import("./documents.js").LectureDesDocuments} LectureDesDocuments */
/** Les membres que les tuiles ajoutent au panneau Documents.
 *  @typedef {{lireDossier: () => Promise<EntreeDuDossier[]>,
 *    tuile: (entree: EntreeDuDossier, items: EntreeDuDossier[]) => HTMLElement,
 *    vignettesPdf: (liste: Array<{entree: EntreeDuDossier, tuile: HTMLElement}>) => Promise<void>}} MembresDesTuiles */
Docs.declarerPartie(
  /** @type {Partial<MembresDeDocs> & ThisType<MembresDeDocs>} */ ({
    /* les dossiers, images, PDF, textes à lire et tableaux du dossier courant, dossiers d'abord */
    async lireDossier() {
      const items = [];
      try {
        const dossierOuvert = await this.dossierCourant();
        for await (const [nom, poignee] of dossierOuvert.entries()) {
          if (nom.startsWith(".")) continue;
          if (
            poignee.kind === "directory" ||
            EXT_IMG.test(nom) ||
            EXT_PDF.test(nom) ||
            this.tableaux.extLecture?.test(nom) ||
            /\.tableau\.json$/i.test(nom)
          )
            items.push({ nom, h: poignee });
        }
      } catch (e) {
        console.warn(e);
        JournalErreurs.rattrapee(e, "documents : liste du dossier");
      }
      // les dossiers d'abord, puis par nom (« 2 » avant « 10 »)
      const rang = (/** @type {EntreeDuDossier} */ entree) => (entree.h.kind === "directory" ? 0 : 1);
      items.sort(
        (premier, second) =>
          rang(premier) - rang(second) || premier.nom.localeCompare(second.nom, "fr", { numeric: true })
      );
      return items;
    },
    /* la tuile d'un dossier ou d'un fichier : sa vignette, ce qu'un clic en fait (ouvrir le dossier, le tableau, le texte à lire, le document) */
    tuile(entree, items) {
      const dossier = entree.h.kind === "directory";
      const tab = /\.tableau\.json$/i.test(entree.nom),
        lect = !dossier && /\.(odt|txt|md)$/i.test(entree.nom); // le Word (.docx) et le PDF s'ouvrent en fenêtre
      const tuile = el(
        "button",
        { class: "entreeDocument" + (dossier ? " dossier" : "") },
        html`<div class="vignetteImage">${vignetteDeLaTuileHtml(entree.nom, dossier, tab, lect)}</div><div
        class="nomDuDocument">${entree.nom.replace(/\.tableau\.json$/i, "").replace(/\.[^.]+$/, "")}</div>`
      );
      tuile.title = entree.nom;
      if (dossier)
        tuile.onclick = () => {
          this.chemin.push(entree.nom);
          this.rendre();
        };
      else if (tab)
        tuile.onclick = async () => {
          try {
            const data = JSON.parse(await (await /** @type {FichierDeLaClasse} */ (entree.h).getFile()).text());
            Panneaux.fermer("documents");
            /** @type {(donnees: object) => void} */ (this.tableaux.restaurer)(data);
          } catch {
            toast("Ce tableau est illisible.", "warn");
          }
        };
      else if (lect) {
        tuile.onclick = () => {
          Panneaux.fermer("documents");
          /** @type {LectureDesDocuments} */ (this.tableaux.lecture).ouvrirDoc([...this.chemin], entree.nom);
        };
        tuile.title = entree.nom + " · s'ouvre dans Tableau › Lecture (syllabes en couleur)";
      } else
        tuile.onclick = async () => {
          Visionneuse.retablir({ dossier: [...this.chemin] });
          Visionneuse.ouvrirFichier(
            await /** @type {FichierDeLaClasse} */ (entree.h).getFile(),
            items.filter(
              item =>
                item.h.kind === "file" && !/\.tableau\.json$/i.test(item.nom) && !/\.(odt|txt|md)$/i.test(item.nom)
            ),
            entree.nom
          );
        };
      // vignette d'un tableau : seulement une image intégrée (le fichier a pu venir d'ailleurs : imageIntegree, coeur/temps.js)
      if (tab)
        /** @type {FichierDeLaClasse} */ (entree.h)
          .getFile()
          .then((/** @type {File} */ fichier) => fichier.text())
          .then((/** @type {string} */ contenu) => {
            const source = imageIntegree(JSON.parse(contenu)?.dessin);
            if (source)
              element(".vignetteImage", tuile).replaceChildren(
                Object.assign(el("img", { alt: "", style: `background:${couleurDeCharte("blanc")}` }), { src: source })
              );
          })
          .catch(() => {});
      return tuile;
    },
    /* vignettes PDF, une à la fois (la première page de chaque PDF) */
    async vignettesPdf(liste) {
      for (const { entree, tuile } of liste) {
        // vignettes PDF, une à la fois
        if (!tuile.isConnected) break;
        try {
          const pdf = await Pdf.ouvrir(
            await (await /** @type {FichierDeLaClasse} */ (entree.h).getFile()).arrayBuffer()
          );
          const page = await pdf.getPage(1);
          const vp0 = page.getViewport({ scale: 1 }),
            echelle = 260 / vp0.width,
            vueRendu = page.getViewport({ scale: echelle });
          const toile = document.createElement("canvas");
          toile.width = vueRendu.width;
          toile.height = vueRendu.height;
          await page.render({ canvasContext: toile.getContext("2d"), viewport: vueRendu }).promise;
          toile.style.cssText = "width:100%;height:100%;object-fit:contain";
          const zoneVignette = /** @type {HTMLElement} */ ($(".vignetteImage", tuile));
          zoneVignette.replaceChildren(toile);
          Pdf.fermer(pdf);
        } catch (e) {
          console.warn("vignette", entree.nom, e);
          JournalErreurs.rattrapee(e, "documents : vignette d'un PDF");
        }
      }
    },
  })
);

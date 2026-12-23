/* Même préparation que l'impression, puis A4 PDF local. Pas de délai imposé au dialogue.
   Le bouton « Enregistrer en PDF » (`.rituelPdf`) se pose à côté de « Imprimer » quand le rituel écrit ses commandes
   (RitCommandes.imprimer) ; un seul écouteur de clic sur l'écran des rituels le prend en charge. Plus d'observateur de mutations
   (retiré au harmonisation du 28 novembre 2026 ; docs/REGLES_DU_CODE.md § 2).
   Couche : fonctions (rituels/).
   Données : ne garde rien ; la fiche est préparée comme pour l'impression, puis convertie en PDF par ExportPdf (documents/export-pdf.js).
   Accroches : aucune. */
import { toast } from "../coeur/messages.js";
import { esc } from "../coeur/page.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { ExportPdf } from "../documents/export-pdf.js";
import { COULEURS_DES_FICHES } from "./rituels-couleurs.js";

/** Le bouton d'impression du rituel : son clic prépare la fiche et rend une promesse. @typedef {HTMLElement & {onclick: (evenement: Event) => void}} BoutonImprimer */
/** Un fichier choisi pour le PDF : de quoi l'écrire. @typedef {{name: string, createWritable: () => Promise<{write: (blob: Blob) => Promise<void>,
 *  close: () => Promise<void>}>}} FichierChoisi */
/** Ce que l'enregistrement en PDF garde pendant qu'il travaille : s'il est occupé et le contexte où l'impression dépose la
 *  promesse de son PDF. @typedef {{occupe?: boolean, attente?: ?{pdf?: Promise<unknown>}, retablir: (etat: object) => void,
 *  enregistrer: (bouton: BoutonImprimer) => Promise<void>, produire: (doc: Document, titre: string) => Promise<void>}} MembresDuPdf */

/** L'enregistrement en PDF des fiches de rituels : prépare la fiche comme pour l'impression, puis la convertit.
 *  @type {MembresDuPdf & ThisType<MembresDuPdf>} */
const RitPdf = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Enregistre en PDF ce que le bouton d'impression voisin allait imprimer (même préparation, même page).
   *  @param {BoutonImprimer} bouton */
  async enregistrer(bouton) {
    if (this.occupe) return;
    this.occupe = true;
    /** @type {{pdf?: Promise<unknown>}} */
    const contexte = {};
    this.attente = contexte;
    try {
      const preparation = bouton.onclick.call(bouton, new Event("click"));
      const boite = document.querySelector(".fondDeDialogue");
      if (boite) {
        const titre = boite.querySelector("h3"),
          boutonOk = boite.querySelector("[data-ok]");
        if (titre)
          titre.textContent = /** @type {string} */ (titre.textContent).replace(
            /^(🖨\s*)?Imprimer\s*:/,
            "Enregistrer en PDF :"
          );
        if (boutonOk) boutonOk.textContent = "Enregistrer en PDF";
      }
      await preparation;
      if (contexte.pdf) await contexte.pdf;
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "AbortError")
        toast("PDF impossible : " + esc(/** @type {Error} */ (e).message), "warn");
    } finally {
      if (this.attente === contexte) this.attente = null;
      this.occupe = false;
    }
  },
  /** Fabrique le PDF de la page préparée : marges intégrées, fichier choisi (ou téléchargé si le choix est refusé).
   *  @param {Document} doc @param {string} titre */
  async produire(doc, titre) {
    /** @type {?FichierChoisi} */
    let h = null;
    try {
      h = await ExportPdf.choisirFichier(ExportPdf.nomFichier(titre));
    } catch (e) {
      if (/** @type {Error} */ (e).name === "AbortError") throw e;
    }
    toast("Préparation du PDF…");
    // Les marges sont intégrées aux pages du fichier, comme à l'impression.
    for (const page of [...doc.body.querySelectorAll(":scope > .page")]) {
      const cadre = doc.createElement("div");
      cadre.className = "pageA4";
      page.before(cadre);
      cadre.append(page);
    }
    const style = doc.createElement("style");
    style.textContent = `.pageA4{font-family:"Glacis Lecture",sans-serif;color:${COULEURS_DES_FICHES.encre};width:210mm;height:297mm;padding:10mm;box-sizing:border-box;background:white;overflow:hidden}.pageA4>.page{width:190mm;height:276mm;margin:0}`;
    doc.head.append(style);
    const blob = await ExportPdf.depuisDocument(doc);
    if (h) {
      const w = await h.createWritable();
      await w.write(blob);
      await w.close();
      toast("PDF enregistré : " + esc(h.name));
    } else {
      telechargerFichier(blob, ExportPdf.nomFichier(titre));
      toast("PDF enregistré dans Téléchargements.");
    }
  },
};
// Un clic sur « Enregistrer en PDF » lance l'impression voisine, préparée comme pour le papier.
/** @type {HTMLElement} */ (document.getElementById("vueRituels")).addEventListener("click", evenement => {
  const bouton = /** @type {HTMLElement} */ (evenement.target).closest?.(".rituelPdf");
  if (bouton?.previousElementSibling) RitPdf.enregistrer(/** @type {BoutonImprimer} */ (bouton.previousElementSibling));
});

export { RitPdf };

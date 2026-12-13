/* Même préparation que l'impression, puis A4 PDF local. Pas de délai imposé au dialogue.
   Le bouton « Enregistrer en PDF » (`.ritPdf`) se pose à côté de « Imprimer » quand le rituel écrit ses commandes
   (RitCommandes.imprimer) ; un seul écouteur de clic sur l'écran des rituels le prend en charge. Plus d'observateur de mutations
   (retiré au harmonisation du 28 novembre 2026 ; docs/REGLES_DU_CODE.md § 2).
   Couche : fonctions (rituels/).
   Données : ne garde rien ; la fiche est préparée comme pour l'impression, puis convertie en PDF par ExportPdf (documents/export-pdf.js).
   Accroches : aucune. */
import { el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { ExportPdf } from "../documents/export-pdf.js";

/** L'enregistrement en PDF des fiches de rituels : prépare la fiche comme pour l'impression, puis la convertit. */
const RitPdf = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Enregistre en PDF ce que le bouton d'impression voisin allait imprimer (même préparation, même page). */
  async enregistrer(bouton) {
    if (this.occupe) return;
    this.occupe = true;
    const contexte = {};
    this.attente = contexte;
    try {
      const preparation = bouton.onclick.call(bouton, new Event("click"));
      const boite = document.querySelector(".dlgFond");
      if (boite) {
        const h = boite.querySelector("h3"),
          boutonOk = boite.querySelector("[data-ok]");
        if (h) h.textContent = h.textContent.replace(/^(🖨\s*)?Imprimer\s*:/, "Enregistrer en PDF :");
        if (boutonOk) boutonOk.textContent = "Enregistrer en PDF";
      }
      await preparation;
      if (contexte.pdf) await contexte.pdf;
    } catch (e) {
      if (e.name !== "AbortError") toast("PDF impossible : " + esc(e.message), "warn");
    } finally {
      if (this.attente === contexte) this.attente = null;
      this.occupe = false;
    }
  },
  /** Fabrique le PDF de la page préparée : marges intégrées, fichier choisi (ou téléchargé si le choix est refusé). */
  async produire(doc, titre) {
    let h = null;
    try {
      h = await ExportPdf.choisirFichier(ExportPdf.nomFichier(titre));
    } catch (e) {
      if (e.name === "AbortError") throw e;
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
    style.textContent =
      '.pageA4{font-family:"Glacis Lecture",sans-serif;color:#1d2733;width:210mm;height:297mm;padding:10mm;box-sizing:border-box;background:white;overflow:hidden}.pageA4>.page{width:190mm;height:276mm;margin:0}';
    doc.head.append(style);
    const blob = await ExportPdf.depuisDocument(doc);
    if (h) {
      const w = await h.createWritable();
      await w.write(blob);
      await w.close();
      toast("PDF enregistré : " + esc(h.name));
    } else {
      const adresse = URL.createObjectURL(blob),
        lien = el("a", { href: adresse, download: ExportPdf.nomFichier(titre) });
      document.body.append(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(adresse), 4000);
      toast("PDF enregistré dans Téléchargements.");
    }
  },
};
// Un clic sur « Enregistrer en PDF » lance l'impression voisine, préparée comme pour le papier.
document.getElementById("vueRituels").addEventListener("click", evenement => {
  const bouton = evenement.target.closest?.(".ritPdf");
  if (bouton?.previousElementSibling) RitPdf.enregistrer(bouton.previousElementSibling);
});

export { RitPdf };

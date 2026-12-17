/* BARRE DE SORTIE DES FICHES DE PRÉPARER (harmonisation, 28 novembre 2026 ; charte § 14, articles 2, 3 et 5) :
   les commandes qui sortent une fiche de l'écran — voir le corrigé, nouveau tirage, imprimer, enregistrer en PDF — avec le
   même dessin dans tous les outils de Préparer. « Imprimer » reste le seul bouton écrit (l'action principale) ; le corrigé
   (œil, imprimer, PDF) se range dans un petit groupe ; le reste est en icônes qui disent leur nom au survol.
   · chaque outil écrit sa barre avec ces pièces (le texte HTML qu'elles rendent) et garde les identifiants de ses commandes ;
   · le bouton PDF suit toujours le bouton d'impression qu'il double (attribut data-pdf-pour) ; un clic délégué, posé une fois,
     l'enregistre par ExportPdf : plus d'observateur qui ajoutait les boutons après coup.
   Couche : fonctions (documents/) ; emploie ExportPdf (documents/export-pdf.js) ; employé par les outils de Préparer
     (preparer/) et par l'impression des fiches de préparation.
   Données : aucune.
   Accroches : aucune (un clic délégué sur le document, pour les boutons .boutonSortiePdf).
   Pourquoi ainsi : l'observateur de documents/export-pdf.js repérait les boutons « data-imprimer » après chaque
     redessin ; les boutons sont désormais produits avec la barre, au même endroit que le bouton d'impression
     (observateurs de mutations). */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { ExportPdf } from "./export-pdf.js";

/** Un bouton-icône : une action du lexique, sans mot (nom au survol, aria-label).
 *  @param {string} id @param {string} nom l'icône @param {string} titre @param {string} [extra] attributs en plus */
function icone(id, nom, titre, extra = "") {
  return html`<button type="button" class="btnIc" id="${id}" title="${titre}" aria-label="${titre}"${extra}>${html.brut(svg(nom))}</button>`;
}

/** Les pièces de la barre de sortie d'une fiche. */
const BarreSortie = {
  /** « Voir le corrigé dans l'aperçu » : une vraie case à cocher, posée dans un bouton-icône (œil) allumé quand elle est cochée.
   *  @param {string} id identifiant de la case @returns {string} */
  voirCorrige(id) {
    return html`<label class="btnIc voirC" title="Voir le corrigé dans l'aperçu"><input type="checkbox" id="${id}" aria-label="Voir le corrigé dans l'aperçu">${html.brut(svg("oeil"))}</label>`;
  },
  /** « Au hasard » : un nouveau tirage, de nouvelles frises (le dé).
   *  @param {string} id @param {string} titre @returns {string} */
  de(id, titre) {
    return icone(id, "de", titre);
  },
  /** Enregistrer en PDF ce que le bouton d'impression `pour` imprime : le bouton se pose juste après lui.
   *  @param {string} pour identifiant du bouton d'impression @param {string} nom nom du fichier proposé
   *  @param {boolean} [corrige] le corrigé de la fiche @returns {string} */
  pdf(pour, nom, corrige = false) {
    const titre = `Enregistrer ${corrige ? "le corrigé" : "la fiche"} en PDF, dans le dossier de votre choix`;
    const nomDuFichier = nom + (corrige ? " - corrigé" : "");
    return html`<button type="button" class="btnIc boutonSortiePdf${corrige ? " pdfC" : ""}" data-pdf-pour="${pour}"
      data-pdf-nom="${nomDuFichier}" title="${titre}" aria-label="${titre}">${html.brut(svg("pdf"))}</button>`;
  },
  /** L'action principale : « Imprimer » (icône et mot), suivie de son PDF.
   *  @param {string} id identifiant du bouton @param {string} libelle le mot (« Imprimer », « Imprimer le plan »…)
   *  @param {string} nom nom du fichier PDF proposé @param {{ prim?: boolean, pdf?: boolean }} [o] prim : bouton plein (par défaut) ; pdf : sans PDF si faux
   *  @returns {string} */
  imprimer(id, libelle, nom, { prim = true, pdf = true } = {}) {
    const bouton = html`<button type="button" class="btn${prim ? " actionPrincipale" : ""}" id="${id}" data-imprimer>`;
    return html`${bouton}${html.brut(svg("imprimer", "iconeSvg iconeDansTexte"))}${libelle}</button>${pdf ? this.pdf(id, nom) : ""}`;
  },
  /** Le groupe du corrigé : œil (le voir), imprimer le corrigé, PDF du corrigé.
   *  @param {{ voir: string, imprimer: string }} ids @param {string} nom nom du fichier PDF @returns {string} */
  corrige({ voir, imprimer }, nom) {
    const marque = html`<span class="sortieMarque" aria-hidden="true">${html.brut(svg("correction"))}</span>`;
    const imprimerLeCorrige = icone(imprimer, "imprimer", "Imprimer le corrigé", html` data-imprimer`);
    return html`<span class="sortieCorr" role="group" aria-label="Corrigé">${marque}${this.voirCorrige(voir)}${imprimerLeCorrige}${this.pdf(imprimer, nom, true)}</span>`;
  },
};

/* un seul clic délégué pour tous les boutons PDF des fiches : le bouton d'impression qu'ils doublent donne la fiche */
document.addEventListener("click", evenement => {
  const boutonPdf =
    evenement.target instanceof Element ? evenement.target.closest(".boutonSortiePdf[data-pdf-pour]") : null;
  const fiche = boutonPdf && document.getElementById(/** @type {string} */ (boutonPdf.dataset.pdfPour));
  if (fiche) ExportPdf.enregistrer(fiche, boutonPdf.dataset.pdfNom);
});

export { BarreSortie };

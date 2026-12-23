/* Commandes communes aux six rituels (harmonisation du 28 novembre 2026 ; charte § 14, articles 2, 3 et 8).
   Une commande d'action s'écrit comme les autres commandes de Glacis : un bouton-icône (`.boutonPictogramme`, composants.css § 6) avec
   son nom en infobulle et pour les lecteurs d'écran, ou, pour l'action principale, un `.btn.actionPrincipale` (icône et mot). Les
   pictogrammes viennent tous de la bibliothèque `IC` (coeur/icones.js) : œil et œil barré pour montrer et cacher, verrou et
   verrou ouvert pour garder la série, précédent et suivant, dé pour « au hasard », imprimer et PDF.
   Chaque rituel écrit ses commandes déjà prêtes, avec leur état (œil ouvert ou barré, verrou) ; quand l'état change sans
   redessiner (une carte retournée, un mot caché), il le dit à la commande avec `regler`. Plus d'observateur de mutations :
   les deux (celui-ci et rituels/pdf.js) qui redessinaient les boutons après coup sont retirés, comme décidé le 26 novembre
   2026 (docs/REGLES_DU_CODE.md § 2).
   Couche : fonctions (rituels/), feuille : n'emploie que le socle (aucun autre rituel), pour que chacun puisse l'appeler.
   Données : aucune.
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";

/** Les commandes des rituels : leur HTML, leur état, le mot de l'action principale. */
const RitCommandes = {
  /** Le HTML d'une commande de rituel.
   *  @param {string} icone nom du pictogramme de `IC`
   *  @param {string} titre son nom (infobulle et lecteurs d'écran)
   *  @param {{id?: string, texte?: string, classe?: string, etat?: boolean, attrs?: string}} [o] `texte` fait une action écrite
   *    (`.btn`, avec `classe: "actionPrincipale"` pour l'action principale) ; sans lui, un bouton-icône ; `etat` allume la commande
   *    (`aria-pressed`) ; `attrs` : attributs en plus, un morceau html`…`.
   *  @returns {string} */
  html(icone, titre, { id = "", texte = "", classe = "", etat, attrs = "" } = {}) {
    const attributs = html`${id ? html` id="${id}"` : ""} title="${titre}" aria-label="${titre}"${etat === undefined ? "" : html` aria-pressed="${String(!!etat)}"`}${attrs ? html` ${attrs}` : ""}`;
    return texte
      ? html`<button type="button" class="btn${classe ? " " + classe : ""}"${attributs}>${svg(icone, "iconeSvg iconeDansTexte")}<span>${texte}</span></button>`
      : html`<button type="button" class="boutonPictogramme${classe ? " " + classe : ""}"${attributs}>${svg(icone)}</button>`;
  },
  /** « Imprimer » suivi de « Enregistrer en PDF » : deux boutons-icônes côte à côte (l'enregistrement en PDF lit le clic de
   *  l'impression voisine : rituels/pdf.js).
   *  @param {string} id identifiant du bouton d'impression @returns {string} */
  imprimer(id) {
    return html`${this.html("imprimer", "Imprimer", { id })}${this.html("pdf", "Enregistrer en PDF", { classe: "rituelPdf" })}`;
  },
  /** Change l'état d'une commande déjà posée : son pictogramme, son nom, et s'il est allumé.
   *  @param {HTMLElement | null} bouton @param {string} icone @param {string} titre @param {boolean} [etat] */
  regler(bouton, icone, titre, etat) {
    if (!bouton) return;
    if (bouton.dataset.icone !== icone) {
      const ancienne = bouton.querySelector("svg");
      if (ancienne)
        ancienne.replaceWith(
          /** @type {Node} */ (
            el("span", {}, svg(icone, /** @type {string} */ (ancienne.getAttribute("class")))).firstChild
          )
        );
      bouton.dataset.icone = icone;
    }
    bouton.title = titre;
    bouton.setAttribute("aria-label", titre);
    if (etat !== undefined) bouton.setAttribute("aria-pressed", String(etat));
  },
  /** Change le mot d'une action principale (« Suivant », « Nouvelle série »…). @param {HTMLElement | null} bouton @param {string} texte */
  texte(bouton, texte) {
    const etiquette = bouton?.querySelector("span");
    if (etiquette) etiquette.textContent = texte;
  },
};

export { RitCommandes };

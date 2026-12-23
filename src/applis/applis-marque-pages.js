/* Explorer, les Essentiels et les marque-pages.
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (icônes, animations).
   Données : la liste ordonnée des clés des marque-pages (« f:atelier », « o:minuteur », « a:identifiant », « s:adresse »,
     « e:dossier/fichier.pdf ») est dans la section « applis » des préférences (marquePages) ; elle s'écrit par
     Applis.regler, seul point d'écriture, comme les onglets allumés et les applis masquées.
   Accroches : aucune ; applis.js appelle grilleHtml (le dessin d'une grille), brancherMarquePages (rubans et
     rangement), elementsMarquePages (le contenu de l'onglet), ongletParDefaut et optionMarquePage (le clic droit).
   Pourquoi ainsi : les marque-pages ne touchent pas au dock (qui garde ses épinglés) : ce sont les raccourcis de qui
     cherche dans Explorer ; les quatre applis cœur restent aussi dans le dock, Explorer les montre seulement en premier
     (grandes cartes, rangée « Essentiels »). Le ruban d'une tuile n'apparaît qu'au survol (ou au clavier) tant que la
     tuile n'est pas gardée. */
import { Applis } from "./applis.js";
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { $, html } from "../coeur/page.js";

/** @typedef {import("./applis.js").ElementDExplorer} ElementDExplorer */
/** Les Essentiels, les marque-pages et le dessin des grilles : la partie de Applis écrite ici.
 *  @typedef {{
 *    marquePages(): string[], peutEtreMarque(element: {cle?: string, nouveau?: boolean}): boolean,
 *    basculerMarquePage(cle: string): void, deplacerMarquePage(cleTenue: string, cleVisee: string): void,
 *    ongletParDefaut(onglets: {id: string, type: string}[]): ?string, elementsMarquePages(): Promise<ElementDExplorer[]>,
 *    rubanHtml(element: ElementDExplorer): MorceauHtml,
 *    tuileHtml(element: ElementDExplorer, rang: number, carte?: boolean, rangeable?: boolean): MorceauHtml,
 *    grilleHtml(items: ElementDExplorer[], onglet?: ?{type: string}): MorceauHtml,
 *    lesEssentiels(items: ElementDExplorer[]): ElementDExplorer[],
 *    optionMarquePage(element: ?ElementDExplorer): ?{actif: boolean, basculer: () => unknown},
 *    garderOuRetirer(cle: string): Promise<void>, brancherMarquePages(corps: HTMLElement, onglet?: ?{type: string}): void,
 *    brancherRangement(corps: HTMLElement): void,
 *  }} MembresDesMarquePages */

/** Les clés des quatre applis cœur, dans l'ordre de la rangée « Essentiels » (Atelier, Préparer, Résultats, Élèves). */
const ESSENTIELS = ["f:atelier", "f:preparer", "f:resultats", "f:tirage"];

/** Le nom du type d'un élément, d'après le début de sa clé : l'étiquette des tuiles de l'onglet Marque-pages.
 *  @param {string} cle @returns {string} */
function nomDuType(cle) {
  const debut = cle[0];
  if (debut === "f" || debut === "a") return "Appli";
  if (debut === "o" || debut === "p") return "Outil";
  return debut === "s" ? "Site" : "Document";
}

Applis.declarerPartie(
  /** @satisfies {MembresDesMarquePages & ThisType<import("./applis.js").Explorer>} */ ({
    /** Les clés des marque-pages, dans l'ordre choisi. @returns {string[]} */
    marquePages() {
      return this.config().marquePages;
    },
    /** Vrai si cet élément peut être gardé en marque-page : une appli, un outil, un site ou un document (ni un dossier ni
     *  « Nouvel outil »). @param {{cle?: string, nouveau?: boolean}} element @returns {boolean} */
    peutEtreMarque(element) {
      return !!element.cle && !element.nouveau && /^[afopse]:/.test(element.cle);
    },
    /** Ajoute l'élément à la fin des marque-pages, ou l'en retire. @param {string} cle */
    basculerMarquePage(cle) {
      this.regler(reglages => {
        const liste = reglages.marquePages || [];
        reglages.marquePages = liste.includes(cle) ? liste.filter(autre => autre !== cle) : [...liste, cle];
      });
    },
    /** Range les marque-pages : l'élément tenu prend la place de l'élément visé. @param {string} cleTenue @param {string} cleVisee */
    deplacerMarquePage(cleTenue, cleVisee) {
      this.regler(reglages => {
        const sansLaTenue = (reglages.marquePages || []).filter(cle => cle !== cleTenue);
        const place = sansLaTenue.indexOf(cleVisee);
        sansLaTenue.splice(place < 0 ? sansLaTenue.length : place, 0, cleTenue);
        reglages.marquePages = sansLaTenue;
      });
    },
    /** L'onglet affiché à la première ouverture : Marque-pages s'il en contient, sinon le suivant.
     *  @param {{id: string, type: string}[]} onglets @returns {string|null} */
    ongletParDefaut(onglets) {
      const premier = onglets[0];
      if (premier?.type === "marques" && !this.marquePages().length) return onglets[1]?.id || premier.id;
      return premier?.id || null;
    },
    /** Le contenu de l'onglet Marque-pages : chaque clé gardée retrouvée dans les applis, les outils, les sites ou les
     *  documents, dans l'ordre choisi ; une clé qui n'existe plus (outil retiré, document supprimé) est ignorée.
     */
    async elementsMarquePages() {
      /** @type {Map<string, ElementDExplorer>} */
      const connus = new Map();
      const lister = /** @param {ElementDExplorer[]} elements */ elements =>
        elements.forEach(element => element.cle && connus.set(element.cle, element));
      lister(await this.applisSeules(true));
      lister(this.elementsFonctions());
      lister(this.elementsOutils(true));
      lister(this.elementsSites());
      const cles = this.marquePages();
      for (const cle of cles.filter(cle => cle.startsWith("e:") && !connus.has(cle)))
        lister(await this.elementsDocs(cle.slice(2).split("/").slice(0, -1)));
      return cles
        .filter(cle => connus.has(cle))
        .map(cle => ({
          .../** @type {ElementDExplorer} */ (connus.get(cle)),
          masque: false,
          etiquette: nomDuType(cle),
        }));
    },
    /** Le ruban d'une tuile : plein quand l'élément est gardé. */
    rubanHtml(element) {
      if (!this.peutEtreMarque(element) || this.choix) return html``;
      const marque = this.marquePages().includes(/** @type {string} */ (element.cle));
      const titre = marque ? "Retirer des marque-pages" : "Ajouter aux marque-pages";
      const ruban = svg("marquePage");
      return html`<span class="explorerRuban${marque ? " marque" : ""}" role="button" tabindex="0" title="${titre}" aria-label="${titre}"
      aria-pressed="${marque}" data-cle="${element.cle}">${ruban}</span>`;
    },
    /** Une tuile ordinaire ou, pour les Essentiels, une grande carte (icône, nom, ce qu'on y fait) ; « rang » est sa
     *  place dans this.items. */
    tuileHtml(element, rang, carte = false, rangeable = false) {
      const choisie = this.choix && element.cle;
      const deplacable = rangeable ? html` draggable="true"` : html``;
      const caseACocher = choisie ? html` role="checkbox" aria-checked="${!element.masque}"` : html``;
      const classes = `appliTuile${carte ? " explorerCarte" : ""}${element.masque ? " apMasque" : ""}`;
      const etiquette = element.etiquette
        ? html`<span class="appliMarquePageEtiquette">${element.etiquette}</span>`
        : html``;
      const coche = choisie ? html`<span class="appliMarquePageCoche">${svg("coche")}</span>` : html``;
      const nom = carte
        ? html`<span class="explorerCarteTexte"><b class="explorerNom">${element.nom}</b><small>${element.desc || ""}</small></span>`
        : html`<span class="explorerNom">${element.nom}</span>`;
      const icone = html`<span class="explorerEnveloppeIcone">${element.icone}</span>`;
      return html`<button type="button" class="${classes}" data-tuile-numero="${rang}" title="${element.desc || element.nom}"
      ${deplacable}${caseACocher}>${this.rubanHtml(element)}${icone}${nom}${carte ? html`` : etiquette}${coche}</button>`;
    },
    /** La grille d'un onglet. Dans l'onglet Applis (hors recherche et hors « Choisir »), les quatre applis cœur forment
     *  d'abord la rangée « Essentiels » en grandes cartes, puis viennent les autres applis ; dans Marque-pages, les tuiles
     *  se rangent en les glissant. */
    grilleHtml(items, onglet) {
      // une grille de tuiles ordinaires ; « rangeable » : les tuiles se déplacent en les glissant (onglet Marque-pages)
      const grille = /** @param {ElementDExplorer[]} elements @param {boolean} rangeable */ (elements, rangeable) => {
        const tuiles = elements.map(element => this.tuileHtml(element, items.indexOf(element), false, rangeable));
        return html`<div class="explorerGrille${this.choix ? " choix" : ""}">${tuiles}</div>`;
      };
      const essentiels = onglet?.type === "applis" && !this.requete && !this.choix ? this.lesEssentiels(items) : [];
      if (!essentiels.length) return grille(items, onglet?.type === "marques");
      const autres = items.filter(element => !essentiels.includes(element));
      const cartes = essentiels.map(element => this.tuileHtml(element, items.indexOf(element), true));
      const autresApplis = autres.length
        ? html`<h3 class="explorerSection">Applis</h3>${grille(autres, false)}`
        : html``;
      return html`<h3 class="explorerSection">Essentiels</h3><div class="explorerEssentiels">${cartes}</div>${autresApplis}`;
    },
    /** Les applis cœur présentes dans la liste, dans l'ordre des Essentiels. */
    lesEssentiels(items) {
      return /** @type {ElementDExplorer[]} */ (
        ESSENTIELS.map(cle => items.find(element => element.cle === cle)).filter(Boolean)
      );
    },
    /** L'entrée « marque-page » du clic droit sur une tuile (coeur/lanceur.js), ou null si l'élément n'en peut pas avoir. */
    optionMarquePage(element) {
      if (!element || !this.peutEtreMarque(element)) return null;
      return {
        actif: this.marquePages().includes(/** @type {string} */ (element.cle)),
        basculer: () => this.garderOuRetirer(/** @type {string} */ (element.cle)),
      };
    },
    /** Garde ou retire un marque-page, redessine, et fait apparaître le ruban qui vient d'être posé. */
    async garderOuRetirer(cle) {
      this.basculerMarquePage(cle);
      await this.rendre();
      const ruban = $("#explorerContenu")?.querySelector(`.explorerRuban.marque[data-cle="${CSS.escape(cle)}"]`);
      if (ruban && !Mouv.reduit())
        ruban.animate(
          [
            { translate: "0 -0.8rem", opacity: 0 },
            { translate: "0 0", opacity: 1 },
          ],
          { duration: 260, easing: Mouv.ressort }
        );
    },
    /** Branche les rubans (clic ou Entrée / Espace) et, dans l'onglet Marque-pages, le rangement par glisser-déposer.
     *  « corps » est le contenu d'Explorer. */
    brancherMarquePages(corps, onglet) {
      corps.querySelectorAll(".explorerRuban").forEach(
        /** @param {HTMLElement} ruban */ ruban => {
          // garde ou retire ce marque-page sans ouvrir la tuile qui porte le ruban
          const basculer = /** @param {Event} evenement */ evenement => {
            evenement.stopPropagation();
            evenement.preventDefault();
            this.garderOuRetirer(/** @type {string} */ (ruban.dataset.cle));
          };
          ruban.onclick = basculer;
          ruban.onkeydown = /** @param {KeyboardEvent} evenement */ evenement => {
            if (evenement.key === "Enter" || evenement.key === " ") basculer(evenement);
          };
        }
      );
      if (onglet?.type === "marques") this.brancherRangement(corps);
    },
    /** Ranger les marque-pages en glissant une tuile sur une autre : elle prend sa place. @param {HTMLElement} corps */
    brancherRangement(corps) {
      /** @type {?string} */
      let cleTenue = null;
      const cleDe = /** @param {DragEvent} evenement */ evenement =>
        this.items[+(evenement.target?.closest?.(".appliTuile")?.dataset.tuileNumero ?? NaN)]?.cle ?? null;
      corps.ondragstart = evenement => {
        cleTenue = cleDe(evenement);
        if (evenement.dataTransfer) evenement.dataTransfer.effectAllowed = "move";
      };
      corps.ondragover = evenement => {
        if (cleTenue) evenement.preventDefault(); // autorise le dépôt
      };
      corps.ondrop = evenement => {
        const cleVisee = cleDe(evenement);
        if (!cleTenue || !cleVisee || cleVisee === cleTenue) return;
        evenement.preventDefault();
        this.deplacerMarquePage(cleTenue, cleVisee);
        cleTenue = null;
        this.rendre();
      };
    },
  })
);

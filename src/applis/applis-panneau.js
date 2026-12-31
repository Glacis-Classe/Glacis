/* Explorer, le panneau : réglages des onglets, ouverture et fermeture du panneau, mouvements, sa construction (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (dossier de la classe, préférences, animations, bulles d'aide).
   Données : lit et écrit prefs.applis (dans le dossier de la classe) par Applis.regler ; clé du navigateur « CLE_ONGLET »
     (l'onglet retenu).
   Accroches : Panneaux (ouverture exclusive, Échap) ; aucune écoutée ici.
   Pourquoi ainsi : Applis tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « Applis.nom »
     ou « this », jamais par une importation de ce module (il se charge après applis.js). */
import { Applis } from "./applis.js";
import { AideBulles } from "../coeur/aide-bulles.js";
import { Mouv } from "../coeur/animations.js";
import { ICONES_ILLUSTREES, tuileIllustree } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";

/** @typedef {import("./applis.js").ElementDExplorer} ElementDExplorer */
/** @typedef {import("./applis.js").OngletDExplorer} OngletDExplorer */
/** Un dossier de « documents » mis en onglet : son chemin, son nom et s'il est allumé.
 *  @typedef {{chemin: string[], nom?: string, actif?: boolean}} DossierEnOnglet */
/** La section « applis » des préférences : les onglets de base éteints (base), les dossiers en onglets, les applis
 *  masquées et les marque-pages.
 *  @typedef {{base?: Record<string, boolean>, dossiers?: DossierEnOnglet[], masquees?: string[],
 *    marquePages?: string[]}} ReglagesDesApplis */
/** Les réglages des onglets, l'ouverture du panneau et ses mouvements : la partie de Applis écrite ici.
 *  @typedef {{
 *    config(): {base: (OngletDExplorer & {actif: boolean})[],
 *      dossiers: (OngletDExplorer & {chemin: string[], actif: boolean})[], masquees: string[], marquePages: string[]},
 *    regler(modification: (reglages: ReglagesDesApplis) => unknown): void, onglets(): OngletDExplorer[],
 *    ongletRetenu(): string, retenirOnglet(id: string): void, construire(): HTMLElement,
 *    bulles(): {sur: string, texte: string}[], basculer(): void, ouvrir(): Promise<void>,
 *    fermer(ensuite?: () => unknown): unknown, allumerBouton(): void, origine(panneau: HTMLElement): string,
 *    animerOuverture(fond: HTMLElement): void, animerFermeture(fond: HTMLElement): ?Animation,
 *    animerTuiles(attente?: number, sens?: number): void,
 *  }} MembresDuPanneau */

/* Explorer : le champ de recherche, en haut */
const CHAMP_DE_RECHERCHE = html`<input type="search" id="appliRecherche" autocomplete="off" spellcheck="false"
  placeholder="Rechercher" aria-label="Rechercher une appli, un outil, un site ou un document">`;

/** Un élément du panneau déjà construit (il existe : le fond vient d'être dessiné).
 *  @param {string} selecteur @param {ParentNode} racine @returns {HTMLElement} */
const element = (selecteur, racine) => /** @type {HTMLElement} */ ($(selecteur, racine));
Applis.declarerPartie(
  /** @satisfies {MembresDuPanneau & ThisType<import("./applis.js").Explorer>} */ ({
    /* ---------- réglages (prefs.applis, dans le dossier de la classe) ---------- */
    config() {
      const reglages = /** @type {ReglagesDesApplis} */ (Prefs.lire().applis || {});
      const base = this.BASE.map(ongletBase => ({
        ...ongletBase,
        actif: reglages.base?.[ongletBase.id] !== false,
      }));
      const dossiers = (reglages.dossiers || [])
        .filter(dossier => Array.isArray(dossier.chemin) && dossier.chemin.length)
        .map(dossier => ({
          id: "d:" + dossier.chemin.join("/"),
          type: "dossier",
          chemin: dossier.chemin,
          nom: dossier.nom || /** @type {string} */ (dossier.chemin.at(-1)),
          icone: "dossier",
          actif: dossier.actif !== false,
        }));
      const marquePages = Array.isArray(reglages.marquePages) ? reglages.marquePages : [];
      return { base, dossiers, masquees: reglages.masquees || [], marquePages };
    },
    /** Applique une modification aux réglages des applis et les enregistre. */
    regler(modification) {
      const reglagesApplis = /** @type {ReglagesDesApplis} */ (Prefs.lire().applis || {});
      modification(reglagesApplis);
      Prefs.ecrire({ applis: reglagesApplis });
    },
    /** Les onglets affichés d'Explorer : les onglets de base allumés, puis les dossiers choisis, puis les onglets de
     *  fin. */
    onglets() {
      const configuration = this.config();
      return [
        ...configuration.base.filter(onglet => !onglet.fin),
        ...configuration.dossiers,
        ...configuration.base.filter(onglet => onglet.fin),
      ].filter(onglet => onglet.actif);
    },
    /** L'onglet d'Explorer gardé la dernière fois (« » si rien). */
    ongletRetenu() {
      try {
        return localStorage.getItem(this.CLE_ONGLET) || "";
      } catch {
        return "";
      }
    },
    /** Garde l'onglet d'Explorer choisi pour la prochaine ouverture. */
    retenirOnglet(id) {
      try {
        localStorage.setItem(this.CLE_ONGLET, id);
      } catch {
        // stockage plein ou refusé : l'onglet n'est pas retenu
      }
    },

    /* ---------- panneau ---------- */
    construire() {
      if ($("#applis")) return /** @type {ElementDePage} */ ($("#applis"));
      const fond = el(
        "div",
        { id: "applis", class: "explorerFond hidden", role: "dialog", "aria-modal": "true", "aria-label": "Explorer" },
        html`
      <div class="explorerPanneau">
        <div class="explorerEnTete">
          <div class="explorerTitre">${tuileIllustree(ICONES_ILLUSTREES.explorer)}<span>Explorer</span></div>
          <div class="boutonsSegmentes explorerOnglets" id="appliOnglets" role="tablist" aria-label="Onglets"></div>
          <label class="explorerRecherche">${svg("loupe")}${CHAMP_DE_RECHERCHE}</label>
          <div class="explorerBoutons">
            <button type="button" class="boutonPictogramme" id="explorerBoutonReglages" title="Choisir les onglets et les applis affichés"
              aria-label="Réglages d'Explorer" aria-pressed="false">${svg("rouage")}</button>
            <button type="button" class="boutonPictogramme" id="explorerBoutonAide" title="Aide : une bulle par commande" aria-label="Aide" aria-pressed="false">${svg("aide")}</button>
            <button type="button" class="explorerFermer" id="appliFermer" title="Fermer (Échap)" aria-label="Fermer">${svg("fermer")}</button>
          </div>
        </div>
        <div class="explorerCorps" id="explorerContenu"></div>
      </div>`
      );
      document.body.append(fond);
      fond.addEventListener("pointerdown", evenement => {
        if (evenement.target === fond) this.fermer();
      });
      element("#appliFermer", fond).onclick = () => this.fermer();
      element("#explorerBoutonReglages", fond).onclick = () => this.basculerReglages();
      /* le « ? » : une bulle numérotée par commande (coeur/aide-bulles.js), à la place des phrases d'aide sous la grille */
      const pan = /** @type {HTMLElement} */ ($(".explorerPanneau", fond));
      element("#explorerBoutonAide", fond).onclick = () =>
        element("#explorerBoutonAide", fond).setAttribute(
          "aria-pressed",
          String(AideBulles.basculer(pan, this.bulles()))
        );
      pan.addEventListener("aide:retiree", () =>
        element("#explorerBoutonAide", fond).setAttribute("aria-pressed", "false")
      );
      const champ = /** @type {HTMLInputElement} */ ($("#appliRecherche", fond));
      champ.addEventListener("input", () => {
        this.requete = champ.value.trim();
        this.rendre();
      });
      champ.addEventListener("keydown", (/** @type {KeyboardEvent} */ evenement) => {
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          this.items[0]?.ouvrir($("#explorerContenu .appliTuile"));
        }
      });
      fond.addEventListener("keydown", evenement => {
        if (evenement.key === "Escape" && !document.querySelector(".fondDeDialogue")) {
          evenement.stopPropagation();
          evenement.preventDefault();
          if (this.requete) {
            champ.value = "";
            this.requete = "";
            this.rendre();
          } else this.fermer();
          return;
        }
        /* une lettre tapée hors d'un champ part dans la recherche */
        if (
          evenement.key.length === 1 &&
          !evenement.ctrlKey &&
          !evenement.metaKey &&
          !evenement.altKey &&
          !(/** @type {Element} */ (evenement.target).matches("input,textarea,select")) &&
          !this.reglage &&
          evenement.key !== " "
        ) {
          evenement.stopPropagation();
          champ.focus();
        }
      });
      return fond;
    },
    /** Les bulles d'aide du « ? » : une phrase par commande visible. @returns {{sur: string, texte: string}[]} */
    bulles() {
      return [
        { sur: "#appliOnglets", texte: "Les onglets : applis, outils, sites web, documents." },
        { sur: ".explorerRecherche", texte: "Cherche dans tous les onglets. Entrée ouvre le premier résultat." },
        { sur: "#explorerBoutonReglages", texte: "Choisir les onglets et les applis qui s'affichent." },
        {
          sur: ".appliTuile",
          texte: "Un clic ouvre. Un clic droit : la garder dans le dock, l'en retirer ou la masquer.",
        },
        {
          sur: "[data-choix]",
          texte: "Décocher ce qu'on ne veut pas voir : tout reste disponible, il suffit de le recocher.",
        },
      ];
    },
    basculer() {
      this.ouvert ? this.fermer() : this.ouvrir();
    },
    /** Ouvre Explorer : construit le panneau, choisit l'onglet et dessine son contenu avec l'animation d'ouverture. */
    async ouvrir() {
      if (!this.disponible()) return;
      const fond = this.construire();
      if (this.ouvert) return;
      this.ouvert = true;
      this.reglage = null;
      this.choix = false;
      this.requete = "";
      /** @type {HTMLInputElement} */ ($("#appliRecherche", fond)).value = "";
      const onglet = this.onglets(),
        memo = this.ongletRetenu();
      if (!onglet.some(onglet => onglet.id === this.onglet))
        this.onglet = onglet.find(onglet => onglet.id === memo)?.id || this.ongletParDefaut(onglet);
      fond.getAnimations({ subtree: true }).forEach(animation => animation.cancel()); // une fermeture encore en cours ne garde pas le panneau effacé
      fond.classList.remove("hidden");
      fond.classList.add("ouvert");
      this.allumerBouton();
      this._focusAvant = /** @type {HTMLElement} */ (document.activeElement);
      await this.rendre(true);
      this.animerOuverture(fond);
      setTimeout(() => $("#appliRecherche", fond)?.focus({ preventScroll: true }), 30);
    },
    /** Ferme Explorer (avec animation), puis exécute « ensuite » ; rend le focus à ce qui l'avait. */
    fermer(ensuite) {
      const fond = $("#applis");
      if (!fond || !this.ouvert) return ensuite?.();
      this.ouvert = false;
      fond.classList.remove("ouvert");
      this.allumerBouton();
      /** Cache le panneau une fois la fermeture terminée et libère les adresses créées. */
      const fini = () => {
        if (!this.ouvert) {
          fond.classList.add("hidden");
          fond.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
          this.liberer();
        }
      };
      const anim = this.animerFermeture(fond);
      if (anim) anim.finished.then(fini, fini);
      else fini();
      if (ensuite) ensuite();
      else this._focusAvant?.focus?.({ preventScroll: true });
    },
    allumerBouton() {
      document.querySelector('#side [data-act="applis"]')?.classList.toggle("on", this.ouvert);
    },

    /* ---------- mouvements (coupés en mode léger et avec « réduire les animations ») ---------- */
    origine(panneau) {
      const bouton = document.querySelector('#side [data-act="applis"]'),
        rectPanneau = panneau.getBoundingClientRect();
      if (!bouton || !bouton.offsetParent || !rectPanneau.width) return "50% 45%";
      const rectBouton = bouton.getBoundingClientRect();
      return `${rectBouton.left + rectBouton.width / 2 - rectPanneau.left}px ${rectBouton.top + rectBouton.height / 2 - rectPanneau.top}px`;
    },
    /** Anime l'ouverture : le fond, puis le panneau qui sort du bouton des applis, puis les tuiles. */
    animerOuverture(fond) {
      if (Mouv.reduit()) return;
      const panneau = /** @type {HTMLElement} */ ($(".explorerPanneau", fond));
      fond.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      panneau.style.transformOrigin = this.origine(panneau);
      panneau.animate(
        [
          { opacity: 0, transform: "scale(.6)", filter: "blur(8px)" },
          { opacity: 1, transform: "scale(1.018)", filter: "blur(0)", offset: 0.62 },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 480, easing: "cubic-bezier(.2,.8,.25,1)" }
      );
      this.animerTuiles(140);
    },
    /** Anime la fermeture ; rend l'animation du panneau (ou null si les animations sont coupées). */
    animerFermeture(fond) {
      if (Mouv.reduit()) return null;
      const panneau = /** @type {HTMLElement} */ ($(".explorerPanneau", fond));
      panneau.style.transformOrigin = this.origine(panneau);
      fond.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: "ease-in", fill: "forwards" });
      return panneau.animate(
        [
          { opacity: 1, transform: "scale(1)", filter: "blur(0)" },
          { opacity: 0, transform: "scale(.72)", filter: "blur(6px)" },
        ],
        { duration: 230, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }
      );
    },
    /** Fait apparaître les tuiles une à une (les 40 premières), de gauche ou de droite selon le sens. */
    animerTuiles(attente = 0, sens = 0) {
      if (Mouv.reduit()) return;
      $("#explorerContenu")
        ?.querySelectorAll(".appliTuile")
        .forEach((tuile, i) => {
          if (i > 40) return;
          tuile.animate(
            [
              { opacity: 0, transform: `translate(${sens * 1.4}rem, .7rem) scale(.88)` },
              { opacity: 1, transform: "none" },
            ],
            { duration: 320, delay: attente + Math.min(i, 24) * 16, easing: Mouv.ressort, fill: "backwards" }
          );
        });
    },
  })
);

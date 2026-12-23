/* =====================================================================
   ÉTIQUETTES DE SURVOL (audit d'ergonomie du 11 novembre 2026, lot B)
   Un bouton sans texte visible (pictogramme seul : œil, dé, cadenas, imprimante sous les rituels, accès rapides de la
   barre de menus, ↶ ↷…) montre son nom dans une petite étiquette de verre, comme les
   tuiles du dock de navigation : tout de suite lisible de loin, au lieu de l'infobulle du système (petite, après
   une seconde).
   · Souris (survol, après un court délai) et clavier (focus visible, tout de suite). Jamais au toucher.
   · Le texte est le title du bouton (sinon son aria-label). Pendant le survol, le title est mis de côté pour que
     l'infobulle du système ne double pas l'étiquette ; il est rendu à la sortie. Si le code change le title pendant
     ce temps (un bouton à bascule), l'étiquette suit et c'est le nouveau texte qui est rendu.
   · Non concernés : les boutons qui ont déjà un texte, les pastilles des fenêtres (.panneauEntete : leur style se repère
     par leur title ; les boutons-icônes de l'en-tête, modes, écrou et ?, ont leur étiquette), les tuiles du dock (elles ont leur propre nom, coeur/navigation.css) et le robot de l'assistant,
     et les boutons d'un menu ouvert en couche du dessus (popover, dialog).
   Style : coeur/etiquettes.css.
   =====================================================================
   Le title réécrit par le code pendant le survol (un bouton à bascule) : l'étiquette suit. Sans observateur de mutations :
   pendant le survol, le bouton reçoit sa propre propriété « title » et sa propre méthode setAttribute, qui
   reprennent le nouveau texte ; elles sont retirées à la sortie.
   Couche : socle (coeur/). Emploie temps.js ; personne ne l'emploie : il s'installe au chargement.
   Données : aucune.
   Accroches : aucune. */
import { el } from "./page.js";

/** Ce que les étiquettes de survol gardent et savent faire (décrit un par un plus bas). cible : le bouton survolé ;
 *  garde : son title mis de côté ; bulle : l'étiquette affichée.
 *  @typedef {{DELAI: number, _minuterie: number, cible: ?HTMLElement, garde: ?string, ariaPose: boolean,
 *    bulle: ?HTMLElement, bouton: (e: ?EventTarget) => ?HTMLElement, texte: (bouton: HTMLElement) => string,
 *    prendre: (bouton: HTMLElement) => void, suivre: (bouton: HTMLElement) => void, rendre: () => void,
 *    montrer: () => void, placer: () => void, init: () => void}} MembresDesEtiquettes */

/** @type {MembresDesEtiquettes & ThisType<MembresDesEtiquettes>} */
const Etiquettes = {
  DELAI: 350,
  _minuterie: 0,
  cible: null,
  garde: null,
  ariaPose: false,
  bulle: null,
  /** Le bouton-pictogramme sous le pointeur, ou null. @param {?EventTarget} e */
  bouton(e) {
    const bouton = /** @type {?HTMLButtonElement} */ (e?.closest?.("button,[role=button],summary,a[href]"));
    if (
      !bouton ||
      bouton.disabled ||
      (bouton.closest(".panneauEntete") && !bouton.matches(".boutonPictogramme")) ||
      bouton.matches("#side .boutonLateral, #assistantPoignee, .pastilleFenetre")
    )
      return null;
    if (bouton.closest(":popover-open, dialog[open]")) return null; // couche du dessus du navigateur : l'étiquette passerait dessous, on laisse l'infobulle
    if (!(bouton.getAttribute("title") || bouton.getAttribute("aria-label") || bouton === this.cible)) return null;
    return /\p{L}{2,}/u.test(bouton.innerText || "") ? null : bouton; // un mot visible : le bouton se nomme déjà
  },
  /** Donne le texte de l'étiquette d'un bouton. @param {HTMLElement} bouton */
  texte(bouton) {
    return (
      bouton === this.cible && this.garde != null
        ? this.garde
        : bouton.getAttribute("title") || bouton.getAttribute("aria-label") || ""
    ).trim();
  },
  /** Met le title de côté (et garde un nom pour les lecteurs d'écran). @param {HTMLElement} bouton */
  prendre(bouton) {
    this.rendre();
    this.cible = bouton;
    this.garde = null;
    this.ariaPose = false;
    const titre = bouton.getAttribute("title");
    if (titre != null) {
      this.garde = titre;
      if (!bouton.hasAttribute("aria-label") && !bouton.hasAttribute("aria-labelledby")) {
        bouton.setAttribute("aria-label", titre);
        this.ariaPose = true;
      }
      bouton.removeAttribute("title");
      this.suivre(bouton);
    }
  },
  /** Pendant le survol, un title réécrit par le code met l'étiquette à jour (et le title reste de côté). @param {HTMLElement} bouton */
  suivre(bouton) {
    const poser = Element.prototype.setAttribute,
      /** Suit un changement du titre du bouton. */
      changer = (/** @type {string} */ n) => {
        this.garde = n;
        if (this.ariaPose) poser.call(bouton, "aria-label", n);
        if (this.bulle?.isConnected) {
          this.bulle.textContent = n.trim();
          this.placer();
        }
      };
    Object.defineProperty(bouton, "title", {
      configurable: true,
      get: () => this.garde ?? "",
      set: (/** @type {unknown} */ valeur) => changer(String(valeur)),
    });
    bouton.setAttribute = (/** @type {string} */ nom, /** @type {string} */ valeur) =>
      String(nom).toLowerCase() === "title" ? changer(String(valeur)) : poser.call(bouton, nom, valeur);
  },
  /** Rend le title (sauf si le code en a posé un autre entre-temps) et retire l'étiquette. */
  rendre() {
    clearTimeout(this._minuterie);
    this.bulle?.remove();
    const bouton = this.cible;
    if (!bouton) return;
    delete (/** @type {Partial<HTMLElement>} */ (bouton).title);
    delete (/** @type {Partial<HTMLElement>} */ (bouton).setAttribute);
    if (this.garde != null && !bouton.hasAttribute("title")) bouton.setAttribute("title", this.garde);
    if (this.ariaPose) bouton.removeAttribute("aria-label");
    this.cible = null;
    this.garde = null;
    this.ariaPose = false;
  },
  /** Montre l'étiquette du bouton survolé. */
  montrer() {
    const bouton = this.cible,
      texte = bouton && this.texte(bouton);
    if (!bouton?.isConnected || !texte) return;
    const e = (this.bulle ||= el("div", { class: "bulleEtiquette", "aria-hidden": "true" }));
    e.textContent = texte;
    document.body.append(e);
    this.placer();
  },
  /** Place l'étiquette : sous le bouton dans la barre de menus, à sa gauche dans le dock, au-dessus ailleurs ; toujours dans l'écran. */
  placer() {
    const bouton = this.cible,
      e = this.bulle;
    if (!bouton || !e) return;
    const rect = bouton.getBoundingClientRect(),
      w = e.offsetWidth,
      h = e.offsetHeight,
      marge = 8;
    let x = rect.left + rect.width / 2 - w / 2,
      y = rect.top - h - marge;
    if (bouton.closest("#side")) {
      x = rect.left - w - marge;
      y = rect.top + rect.height / 2 - h / 2;
    } else if (bouton.closest("#top") || y < 4) y = rect.bottom + marge;
    e.style.left = Math.round(Math.min(Math.max(x, 6), innerWidth - w - 6)) + "px";
    e.style.top = Math.round(Math.min(Math.max(y, 4), innerHeight - h - 4)) + "px";
  },
  /** Branche les étiquettes sur la souris et le clavier. */
  init() {
    document.addEventListener("pointerover", evenement => {
      if (evenement.pointerType !== "mouse") return;
      const bouton = this.bouton(evenement.target);
      if (bouton === this.cible) return;
      this.rendre();
      if (!bouton || evenement.buttons) return;
      this.prendre(bouton);
      this._minuterie = setTimeout(() => this.montrer(), this.DELAI);
    });
    document.addEventListener("pointerout", evenement => {
      if (
        this.cible &&
        evenement.pointerType === "mouse" &&
        !this.cible.contains(/** @type {?Node} */ (evenement.relatedTarget))
      )
        this.rendre();
    });
    document.addEventListener("focusin", evenement => {
      const bouton = this.bouton(evenement.target);
      if (!bouton || bouton === this.cible || !bouton.matches(":focus-visible")) return;
      this.prendre(bouton);
      this.montrer();
    });
    document.addEventListener("focusout", evenement => {
      if (this.cible === evenement.target) this.rendre();
    });
    for (const typeGeste of ["pointerdown", "keydown", "wheel"])
      document.addEventListener(
        typeGeste,
        evenement => {
          if (typeGeste !== "keydown" || !["Shift", "Tab"].includes(/** @type {KeyboardEvent} */ (evenement).key)) {
            clearTimeout(this._minuterie);
            this.bulle?.remove();
          }
        },
        { capture: true, passive: true }
      );
    addEventListener("blur", () => this.rendre());
  },
};
Etiquettes.init();

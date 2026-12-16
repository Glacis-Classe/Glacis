/* =====================================================================
   CADRE DE LA FENÊTRE (application Windows) — 17 novembre 2026, demande.
   La coquille Tauri ouvre la fenêtre SANS la barre de titre de Windows (tauri/src-tauri/tauri.conf.json :
   decorations false ; Windows 11 garde l'ombre et les coins arrondis). La page dessine donc elle-même :
   · trois pastilles au bout de la barre de menus (#cfBoutons), comme celles des fenêtres de l'appli
     (coeur/fenetres.css) : réduire (jaune), agrandir ou restaurer (vert), fermer (rouge) ; leur signe apparaît au
     survol. Elles restent sur l'écran « Commencer » et disparaissent en plein écran (touche F) ;
   · la poignée : à la souris, la barre de menus déplace la fenêtre là où il n'y a rien à cliquer, comme une barre de
     titre ; double-clic : agrandir ou restaurer. Avant « Commencer », la bande du haut de l'écran fait de même.
     Au doigt (écran interactif), rien ne bouge : la barre ne déplace jamais la fenêtre par erreur.
   Une coquille d'avant (avec sa barre de titre), le navigateur ou la classe de démonstration : rien ne change
   (AppliBureau.actif faux, API de fenêtre absente ou isDecorated vrai).
   Permissions de la fenêtre : tauri/src-tauri/capabilities/default.json.
   =====================================================================
   Couche : socle (coeur/). Emploie appli-bureau.js ; personne ne l'emploie : il s'installe au chargement, dans
     l'application de bureau seulement.
   Données : aucune.
   Accroches : aucune. */
import { $, html } from "./page.js";
import { svg } from "./icones.js";
import { AppliBureau } from "./appli-bureau.js";

/** Ce que Glacis demande à la fenêtre de l'application (Tauri) : chaque demande rend une promesse.
 *  @typedef {Record<"minimize" | "toggleMaximize" | "close" | "isMaximized" | "isFullscreen" | "startDragging", () => Promise<*>>} FenetreTauri */
/** Le cadre de la fenêtre de l'application Windows : ses trois pastilles (réduire, agrandir, fermer) dans la barre de menus. */
const CadreFenetre = {
  actif: false,
  /** @type {FenetreTauri | null} */
  fenetre: null,
  pointeur: "mouse",
  /* ce qui se clique dans la barre : jamais une poignée */
  CLIQUABLE:
    "button,a,input,select,textarea,label,summary,[contenteditable],[role=button],[role=tab],[tabindex],[popover],.tbRang,.rsBarre,#date,#dateTags,#pastilleJour,#cfBoutons",
  /** Installe les boutons de la fenêtre de l'application. */
  async init() {
    const fenetre = AppliBureau.actif && window.__TAURI__?.window?.getCurrentWindow?.();
    if (!fenetre || typeof fenetre.isDecorated !== "function") return;
    try {
      if (await fenetre.isDecorated()) return;
    } catch (e) {
      // coquille d'avant le 17 novembre 2026 : la barre de Windows est là
      console.warn("cadre de la fenêtre", e);
      return;
    }
    this.fenetre = fenetre;
    this.actif = true;
    document.documentElement.classList.add("sansCadre");
    const boutons = document.createElement("div");
    boutons.id = "cfBoutons";
    boutons.setAttribute("role", "group");
    boutons.setAttribute("aria-label", "Fenêtre de Glacis");
    boutons.innerHTML = html`<button type="button" data-action-cadre="reduire" title="Réduire" aria-label="Réduire">${html.brut(svg("fenReduire"))}</button>\
<button type="button" data-action-cadre="agrandir" title="Agrandir" aria-label="Agrandir">${html.brut(svg("fenAgrandir"))}${html.brut(svg("fenRestaurer", "iconeSvg cfRest"))}</button>\
<button type="button" data-action-cadre="fermer" title="Fermer Glacis" aria-label="Fermer Glacis">${html.brut(svg("fenFermer"))}</button>`;
    boutons.addEventListener("click", evenement => {
      const x = /** @type {Element} */ (evenement.target).closest("[data-action-cadre]");
      if (x instanceof HTMLElement) this.agir(/** @type {string} */ (x.dataset.actionCadre));
    });
    document.body.append(boutons);
    /* mousedown porte le nombre de clics (ev.detail : 2 au double-clic) ; pointerdown dit si c'est la souris : un appui au
       doigt envoie aussi un mousedown d'imitation, qui ne doit rien déplacer */
    document.addEventListener(
      "pointerdown",
      evenement => {
        this.pointeur = evenement.pointerType;
      },
      true
    );
    document.addEventListener("mousedown", evenement => this.poignee(evenement), true);
    addEventListener("resize", () => this.etat());
    this.etat();
  },
  /** Fait l'action d'un bouton de la fenêtre (réduire, agrandir, fermer). @param {string} action */
  agir(action) {
    const fenetre = /** @type {FenetreTauri} */ (this.fenetre), // posée par init avant les boutons
      echec = (/** @type {*} */ e) => console.warn("fenêtre", e);
    if (action === "reduire") fenetre.minimize().catch(echec);
    else if (action === "agrandir") fenetre.toggleMaximize().catch(echec);
    else if (action === "fermer") fenetre.close().catch(echec);
  },
  /* fenêtre agrandie (icône Restaurer) ou en plein écran (plus de pastilles) */
  async etat() {
    if (!this.fenetre) return;
    const [max, plein] = await Promise.all([
      this.fenetre.isMaximized().catch(() => false),
      this.fenetre.isFullscreen().catch(() => false),
    ]);
    const h = document.documentElement;
    h.classList.toggle("fenMax", !!max);
    h.classList.toggle("fenPlein", !!plein);
    const bouton = $("#cfBoutons [data-action-cadre=agrandir]");
    if (!bouton) return;
    const texte = max ? "Restaurer" : "Agrandir";
    bouton.title = texte;
    bouton.setAttribute("aria-label", texte);
  },
  /** La barre de menus sert de barre de titre là où il n'y a rien à cliquer (et la bande du haut avant « Commencer »).
   *  @param {MouseEvent} evenement */
  poignee(evenement) {
    if (!this.fenetre || evenement.button !== 0 || this.pointeur !== "mouse") return;
    const cible = evenement.target;
    if (!(cible instanceof Element) || cible.closest(this.CLIQUABLE)) return;
    const start = $("#start"),
      accueil = !!start && !start.classList.contains("hidden");
    const barre = !accueil && !document.body.classList.contains("focus") && !!cible.closest("#top");
    const bande = accueil && evenement.clientY < ($("#cfBoutons")?.offsetHeight || 30);
    if (!barre && !bande) return;
    evenement.preventDefault();
    if (evenement.detail === 2) this.fenetre.toggleMaximize().catch(e => console.warn("fenêtre", e));
    else this.fenetre.startDragging().catch(e => console.warn("fenêtre", e));
  },
};
CadreFenetre.init();

export { CadreFenetre };

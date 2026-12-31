/* Surcouche d'écriture (mode TBI/ENI, 17 novembre 2026) : un mode d'écriture par-dessus
   les autres rituels ou applications, activable rapidement.
   · En mode TBI seulement (coeur/mode-tbi.js) : une capsule en bas à gauche, à portée de main au tableau, avec le feutre
     (écrire par-dessus l'écran) et la lampe torche (outils/projecteur.js). Sur les Tableaux, la capsule s'efface : « Écrire »
     et « Projecteur » sont dans le dock (l'encre y est gardée avec le tableau : tableaux/encre-tableaux.js).
   · Ailleurs, elle pose une feuille transparente sur tout l'écran (coeur/encre.js), avec sa barre en verre : Écrire
     (palette : stylo ou surligneur, couleurs, épaisseurs), Effacer (tailles de gomme), Toucher (l'encre reste, le doigt
     agit sur ce qui est dessous), ↶ ↷ (aussi Ctrl+Z, Ctrl+Y), corbeille, place de la barre, Fermer (ou Échap).
   · L'encre appartient à son écran : l'Accueil, chaque rituel, chaque appli, chaque page d'un PDF présenté a la sienne.
     Elle est gardée le temps de la session, en mémoire (rien n'est écrit dans le dossier) : refermer puis rouvrir sur le
     même écran la retrouve.
   · Pendant une présentation d'un PDF (en plein écran ou non), la feuille et la capsule passent dans la présentation.
   Couche : fonctions (tableaux/) ; présente aussi l'encre dans la présentation d'un PDF (documents/).
   Données : rien dans le dossier ; la place de la barre dans le navigateur (clé PREFIXE_DES_CLES + « -surcouche-place »).
   Accroches : écoute « tbi:change », « vue:affichee » et « rituels:rendu » (l'encre suit l'écran affiché). */
import { Crochets } from "../coeur/crochets.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { Encre } from "../coeur/encre.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { couleurDeCharte } from "../coeur/palette.js";
import { encreDeVue, vue } from "../coeur/vues.js";
import { libelleDocument } from "../documents/documents.js";
import { Presentation } from "../documents/presentation.js";

/* Ctrl+Z : −1 (annuler) ; Ctrl+Maj+Z ou Ctrl+Y : +1 (rétablir) ; une autre touche : 0 */
/** @param {KeyboardEvent} evenement @returns {number} */
function sensDuRaccourci(evenement) {
  const k = evenement.key?.toLowerCase();
  if (k === "z") return evenement.shiftKey ? 1 : -1;
  if (k === "y") return 1;
  return 0;
}
/** Un bouton de la capsule : son icône, son nom, et ce que l'infobulle dit en plus.
 *  @param {string} id @param {string} icone @param {string} nom @param {string} suite */
const boutonDeCapsule = (id, icone, nom, suite) =>
  html`<button type="button" id="${id}" class="boutonPictogramme" title="${nom}${suite}" aria-label="${nom}">${svg(icone)}</button>`;
/** Une feuille d'encre posée sur un hôte (coeur/encre.js). @typedef {ReturnType<typeof Encre.feuille>} FeuilleDEncre */
/** Un trait d'encre (points, couleur, épaisseur). @typedef {import("../coeur/encre-traits.js").TraitEncre} TraitDEncre */
/** L'historique d'un écran : l'état d'avant (annuler) et d'après (rétablir). @typedef {{avant: TraitDEncre[][], apres: TraitDEncre[][]}} PileDEncre */
/** Les membres de la surcouche d'écriture. @typedef {{ouverte: boolean, outil: string | null, cle: string | null,
 *  pages: Map<string | null, TraitDEncre[]>, piles: Map<string | null, PileDEncre>, feuille: FeuilleDEncre | null,
 *  couche: HTMLElement | null, capsule: HTMLElement | null, CLE_PLACE: string, PLACES: string[],
 *  contexte: () => string, traits: () => TraitDEncre[], pile: () => PileDEncre, ecrire: (traits: TraitDEncre[]) => void,
 *  aller: (sens: number) => void, vider: () => void, outilEncre: () => string | null, place: () => string, basculer: () => void,
 *  ouvrir: () => void, fermer: () => void, choisir: (outil: string | null) => void, majBarre: () => void,
 *  ouvrirLaPalette: (barre: HTMLElement, outil: string) => void, action: (action: string) => void,
 *  verifierContexte: () => void, placer: () => void, creerLaCapsule: () => HTMLElement, init: () => void}} MembresDeLaSurcouche */
/** La surcouche d'écriture du mode TBI : une feuille transparente sur tout l'écran, une encre par écran, gardée en mémoire.
 *  @type {MembresDeLaSurcouche & ThisType<MembresDeLaSurcouche>} */
const Surcouche = {
  ouverte: false,
  outil: "ecrire",
  cle: null,
  pages: new Map(),
  piles: new Map(),
  feuille: null,
  couche: null,
  capsule: null,
  CLE_PLACE: PREFIXE_DES_CLES + "-surcouche-place",
  PLACES: ["gauche", "centre", "droite"], // à gauche d'abord : là où était la capsule, sans cacher les boutons du milieu
  /* l'écran affiché : son encre est la sienne */
  contexte() {
    if (Presentation.actif)
      return (
        "prs|" +
        (Presentation.fenetre ? libelleDocument(Presentation.fenetre.documentOuvert) : "") +
        "|" +
        Presentation.n
      );
    return encreDeVue(vue) || vue; // un rituel, une appli : déclaré avec sa vue (coeur/vues.js)
  },
  traits() {
    return this.pages.get(this.cle) || [];
  },
  /** Rend l'historique (annuler, rétablir) de l'écran en cours, le crée si besoin. */
  pile() {
    let historique = this.piles.get(this.cle);
    if (!historique) {
      historique = { avant: [], apres: [] };
      this.piles.set(this.cle, historique);
    }
    return historique;
  },
  /** Enregistre les nouveaux traits de l'écran et garde l'état d'avant pour « Annuler ». */
  /** @param {TraitDEncre[]} traits */
  ecrire(traits) {
    const historique = this.pile();
    historique.avant.push(this.traits());
    if (historique.avant.length > 40) historique.avant.shift();
    historique.apres = [];
    this.pages.set(this.cle, traits);
    this.majBarre();
  },
  /** Annule (sens -1) ou rétablit (sens 1) le dernier geste. */
  /** @param {number} sens */
  aller(sens) {
    const historique = this.pile(),
      origine = sens < 0 ? historique.avant : historique.apres,
      vers = sens < 0 ? historique.apres : historique.avant;
    if (!origine.length) return;
    vers.push(this.traits());
    this.pages.set(this.cle, /** @type {TraitDEncre[]} */ (origine.pop()));
    this.feuille?.dessiner();
    this.majBarre();
  },
  /** Efface tous les traits de l'écran (on peut l'annuler). */
  vider() {
    if (!this.traits().length) return;
    this.ecrire([]);
    this.feuille?.dessiner();
  },
  outilEncre() {
    if (!this.ouverte || !this.outil) return null;
    return this.outil === "gomme" ? "gomme" : Encre.reglage().mine;
  },
  /** La place de la barre (gauche, centre, droite), retenue sur cet appareil. */
  place() {
    try {
      const placeLue = localStorage.getItem(this.CLE_PLACE);
      return this.PLACES.includes(/** @type {string} */ (placeLue)) ? /** @type {string} */ (placeLue) : "gauche";
    } catch {
      return "gauche";
    }
  },
  /** Le feutre de la capsule : ouvre ou ferme la feuille d'encre (sur les Tableaux, « Écrire » est dans le dock). */
  basculer() {
    if (this.ouverte) this.fermer();
    else this.ouvrir();
  },
  /** Pose la couche d'encre par-dessus l'écran et sa barre d'outils. */
  ouvrir() {
    if (!ModeTBI.actif() || this.ouverte) return;
    this.ouverte = true;
    this.outil = "ecrire";
    this.cle = this.contexte();
    const couche = (this.couche = el("div", { class: "surcoucheCouche", id: "coucheDeSurcouche" }));
    /* un geste sur la barre ou l'encre ne doit pas atteindre l'écran de dessous (page suivante d'une présentation…) */
    for (const type of ["click", "contextmenu", "wheel"])
      couche.addEventListener(type, evenement => evenement.stopPropagation());
    Presentation.hote().append(couche);
    this.feuille ||= Encre.feuille({
      lire: () => this.traits(),
      ecrire: (/** @type {TraitDEncre[]} */ traits) => this.ecrire(traits),
      outil: () => this.outilEncre(),
    });
    this.feuille.monter(couche);
    document.body.classList.add("surcoucheOuverte");
    this.majBarre();
    $("#barreDeSurcouche [data-surcouche-outil]")?.focus({ preventScroll: true });
  },
  /** Retire la couche d'encre ; les traits restent gardés pour cet écran. */
  fermer() {
    if (!this.ouverte) return;
    this.ouverte = false;
    this.feuille?.detacher();
    this.couche?.remove();
    this.couche = null;
    document.body.classList.remove("surcoucheOuverte");
    $("#capsuleEcrire")?.focus({ preventScroll: true });
  },
  /** Choisit l'outil d'encre (écrire, gomme) ou aucun pour toucher l'écran. */
  /** @param {string | null} outil */
  choisir(outil) {
    this.outil = outil;
    this.feuille?.majOutil();
    this.majBarre();
  },
  /* la barre en verre, sous la feuille : outils, palette au-dessus de l'outil pris, ↶ ↷, corbeille, place, fermer */
  majBarre() {
    const couche = this.couche;
    if (!couche) return;
    /** @type {ElementDePage | null} */
    let barre = $("#barreDeSurcouche", couche);
    if (!barre) {
      barre = el("div", {
        class: "surcoucheBarre dockDesTableaux",
        id: "barreDeSurcouche",
        role: "toolbar",
        "aria-label": "Écrire par-dessus l'écran",
      });
    }
    const focus = barre.contains(document.activeElement)
      ? /** @type {HTMLElement} */ (document.activeElement).dataset.surcoucheOutil
      : null; // le focus reste sur le même bouton
    if (couche.lastElementChild !== barre) couche.append(barre); // toujours au-dessus des toiles d'encre (déplacée, elle perdrait le focus)
    const icones = DOCK_ICONES,
      historique = this.pile(),
      outil = this.outil;
    // un outil de la barre : pictogramme, nom, et « appuyé » si c'est l'outil pris
    /** @param {string} id @param {string} nom @param {Parameters<typeof tuileOutil>[0]} dessin @param {boolean} actif @param {string} titre */
    const boutonOutil = (id, nom, dessin, actif, titre) => {
      const tuileHtml = tuileOutil(dessin);
      return html`<button type="button" class="dockOutil${actif ? " on" : ""}" data-surcouche-outil="${id}" title="${titre}"
        aria-pressed="${String(actif)}">${tuileHtml}<span class="dockLibelle">${nom}</span></button>`;
    };
    /** @param {string} id @param {string} icone @param {string} titre @param {string} [attr] */
    const boutonAction = (id, icone, titre, attr = "") =>
      html`<button type="button" class="dockBouton surcoucheBouton" data-surcouche-outil="${id}" title="${titre}" aria-label="${titre}"${attr}>${svg(icone)}</button>`;
    const inactif = (/** @type {boolean} */ vide) => (vide ? html` disabled` : "");
    barre.dataset.place = this.place();
    barre.innerHTML = html`${[
      boutonOutil(
        "ecrire",
        "Écrire",
        icones.encreEcrire,
        outil === "ecrire",
        "Écrire au stylet ou au doigt par-dessus l'écran : stylo ou surligneur, couleur et épaisseur dans la palette"
      ),
      boutonOutil(
        "gomme",
        "Effacer",
        icones.encreGomme,
        outil === "gomme",
        "Effacer l'encre sous le stylet ou le doigt"
      ),
      boutonOutil(
        "toucher",
        "Toucher",
        icones.encreMain,
        !outil,
        "Toucher ce qui est sous l'encre (boutons, cartes…) ; l'encre reste affichée"
      ),
      html`<span class="surcoucheSeparateur"></span>`,
      boutonAction("annuler", "annuler", "Annuler (Ctrl+Z)", inactif(!historique.avant.length)),
      boutonAction("retablir", "retablir", "Rétablir (Ctrl+Y)", inactif(!historique.apres.length)),
      boutonAction(
        "vider",
        "corbeille",
        "Effacer toute l'encre de cet écran (↶ la remet)",
        html`${inactif(!this.traits().length)} style="color:${couleurDeCharte("danger")}"`
      ),
      html`<span class="surcoucheSeparateur"></span>`,
      boutonAction("place", "deplacer", "Changer la place de la barre (à gauche, au centre, à droite)"),
      boutonAction("fermer", "fermer", "Fermer : retrouver l'écran (Échap) ; l'encre est gardée pour cet écran"),
    ]}`;
    barre.querySelectorAll("[data-surcouche-outil]").forEach(
      element =>
        (element.onclick = evenement => {
          evenement.stopPropagation();
          this.action(/** @type {string} */ (element.dataset.surcoucheOutil));
        })
    );
    if (focus) $(`[data-surcouche-outil="${focus}"]`, barre)?.focus({ preventScroll: true });
    if (outil) this.ouvrirLaPalette(barre, outil);
  },
  /* la palette de l'outil pris (stylo ou surligneur, couleur et épaisseur ; taille de la gomme), sous son bouton */
  /** @param {HTMLElement} barre @param {string} outil */
  ouvrirLaPalette(barre, outil) {
    const tuile = /** @type {ElementDePage} */ ($(`[data-surcouche-outil="${outil}"]`, barre)),
      paletteHtml = Encre.htmlPalette(outil, false),
      palette = el(
        "div",
        {
          class: "menuDuDock encrePalette",
          role: "group",
          "aria-label": outil === "gomme" ? "Taille de la gomme" : "Stylo ou surligneur, couleur et épaisseur",
        },
        html.brut(paletteHtml)
      );
    barre.append(palette);
    Encre.placerPalette(palette, tuile);
    Encre.brancherPalette(palette, () => this.majBarre());
  },
  /** Fait l'action d'un bouton de la barre (outil, annuler, rétablir, vider, place, fermer). */
  /** @param {string} action */
  action(action) {
    if (action === "ecrire" || action === "gomme") this.choisir(this.outil === action ? null : action);
    else if (action === "toucher") this.choisir(null);
    else if (action === "annuler") this.aller(-1);
    else if (action === "retablir") this.aller(1);
    else if (action === "vider") this.vider();
    else if (action === "place") {
      const places = this.PLACES,
        suivante = places[(places.indexOf(this.place()) + 1) % places.length];
      try {
        localStorage.setItem(this.CLE_PLACE, suivante);
      } catch (e) {
        JournalErreurs.rattrapee(e, "surcouche : place de la barre non gardée");
      }
      this.majBarre();
    } else if (action === "fermer") this.fermer();
  },
  /* l'écran a changé dessous (autre rituel, page suivante d'une présentation…) : l'encre de ce nouvel écran */
  verifierContexte() {
    if (!this.ouverte) return;
    if (!this.couche?.isConnected || this.couche.parentNode !== Presentation.hote()) this.placer();
    const k = this.contexte();
    if (k === this.cle) return;
    this.cle = k;
    this.feuille?.dessiner();
    this.majBarre();
  },
  /* plein écran (présentation d'un PDF) : la feuille et la capsule le suivent */
  placer() {
    const h = Presentation.hote();
    if (this.capsule && this.capsule.parentNode !== h) h.append(this.capsule);
    if (this.ouverte && this.couche && this.couche.parentNode !== h) {
      h.append(this.couche);
      this.feuille?.monter(this.couche);
      this.majBarre();
    }
  },
  /** La capsule du mode TBI : le feutre et la lampe torche, à portée de main au tableau. */
  creerLaCapsule() {
    const capsule = el(
      "div",
      {
        class: "capsuleDeSurcouche",
        id: "capsuleDeSurcouche",
        role: "group",
        "aria-label": "Écrire et éclairer (mode TBI)",
      },
      html`${boutonDeCapsule("capsuleEcrire", "stylo", "Écrire par-dessus l'écran", " (mode TBI)")}
        ${boutonDeCapsule("capsuleEclairer", "projecteur", "Projecteur", " : éclairer une partie de l'écran (touche P)")}`
    );
    elementExige("#capsuleEcrire", capsule).onclick = () => this.basculer();
    const eclairer = elementExige("#capsuleEclairer", capsule);
    eclairer.classList.add("boutonDuProjecteur"); // outils/projecteur.js y montre s'il est allumé
    eclairer.setAttribute("aria-pressed", "false");
    eclairer.onclick = () => Crochets.annoncer("projecteur:demande", true);
    /* un appui sur la capsule ne doit pas tourner la page d'une présentation */
    capsule.addEventListener("click", evenement => evenement.stopPropagation());
    return capsule;
  },
  /** Pose la capsule en bas à gauche et branche ses réactions. */
  init() {
    this.capsule = this.creerLaCapsule();
    /* avant les poignées de l'assistant et des outils (ordre du clavier), qu'elles soient déjà posées ou non */
    document.body.insertBefore(this.capsule, $("#assistantPoignee"));
    Crochets.sur("tbi:change", (/** @type {boolean} */ actif) => {
      if (!actif) this.fermer();
    });
    Crochets.sur("vue:affichee", (/** @type {string} */ nomVue) => {
      if (nomVue === "tab") this.fermer();
      else this.verifierContexte();
    });
    Crochets.sur("rituels:rendu", () => this.verifierContexte());
    document.addEventListener("fullscreenchange", () => {
      this.placer();
      this.verifierContexte();
    });
    for (const type of ["pointerup", "keyup"])
      document.addEventListener(
        type,
        () =>
          setTimeout(() => {
            this.placer();
            this.verifierContexte();
          }, 0),
        true
      );
    /* Échap ferme la surcouche (avant la présentation ou la fenêtre de dessous) ; Ctrl+Z, Ctrl+Y : son encre */
    document.addEventListener(
      "keydown",
      evenement => {
        if (!this.ouverte) return;
        if (evenement.key === "Escape") {
          evenement.preventDefault();
          evenement.stopPropagation();
          this.fermer();
          return;
        }
        if (
          !(evenement.ctrlKey || evenement.metaKey) ||
          evenement.altKey ||
          /** @type {Element} */ (evenement.target).closest?.(
            "input,textarea,select,[contenteditable]:not([contenteditable=false])"
          )
        )
          return;
        const sens = sensDuRaccourci(evenement);
        if (!sens) return;
        evenement.preventDefault();
        evenement.stopPropagation();
        this.aller(sens);
      },
      true
    );
  },
};
Surcouche.init();

export { Surcouche };

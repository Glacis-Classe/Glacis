/* Tableaux, écrire au tableau.
   · Sur le Tableau blanc toujours, sur les autres tableaux en mode TBI seulement (coeur/mode-tbi.js), le dock commence par « Écrire » (stylo ou surligneur,
     couleurs, épaisseurs : palette au-dessus) et « Effacer » (tailles de gomme, « Toute l'encre ») ; un 2ᵉ appui sur
     l'outil pris, Échap ou un autre outil du dock le reposent.
   · L'encre (coeur/encre.js) est gardée avec ce que garde chaque tableau, dans les réglages : prefs.tableau.blanc.encre,
     lignesEl.encre, maths.encre, ops.encre, lecture.encre, geometrie.encre. Elle suit donc les séances enregistrées,
     ↶ ↷ (tableaux/historique.js ; la Géométrie par sa propre pile) et la corbeille rouge, comme les éléments posés.
   · Elle reste visible hors du mode TBI (sur l'ordinateur de la maison, par exemple) : seuls les outils des autres tableaux en dépendent.
   · Une toile d'encre par tableau, posée dans #tableauZone, au-dessus des éléments : elle ne suit ni le zoom de la
     Numération ni celui de la Géométrie (l'encre reste où elle a été écrite sur l'écran).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'encre de chaque tableau dans prefs.tableau (par Tableau.regler).
   Accroches : écoute « tableau:rendu » (pose la toile du tableau affiché) et « tbi:change », et « lecture:choisir »
     (lecture-document-choix.js : le doigt choisit du texte, il n'écrit plus) ; Échap repose l'outil (clavier de la page). */
import { Crochets } from "../coeur/crochets.js";
import { Encre } from "../coeur/encre.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, el, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { Geometrie } from "./geometrie.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("../coeur/encre-traits.js").TraitEncre} TraitEncre */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** Ce que chaque tableau garde de l'encre : la section de ses réglages qui porte `encre` (créée au besoin).
 *  @type {Object<string, (etat: ReglagesDuTableau) => {encre?: TraitEncre[]}>} */
const ENCRE_TAB = {
  blanc: etat => (etat.blanc ||= { elements: [] }),
  lignes: etat => (etat.lignesEl ||= { elements: [] }),
  maths: etat => etat.maths,
  ops: etat => etat.ops,
  lecture: etat => (etat.lecture ||= /** @type {import("./tableaux.js").ReglagesDuTableau["lecture"]} */ ({})),
  geometrie: etat =>
    (etat.geometrie ||= /** @type {ReglagesDuTableau["geometrie"]} */ (/** @type {unknown} */ ({ figures: [] }))),
};
/** Les membres de l'écriture au tableau. @typedef {{outil: string | null,
 *  feuilles: Object<string, import("../coeur/encre.js").FeuilleDEncre>, type: () => string,
 *  traits: (type: string) => TraitEncre[], ecrire: (type: string, traits: TraitEncre[]) => void,
 *  vider: (type: string) => void, disponible: () => boolean, outilEncre: () => string | null, poser: () => void, maj: () => void,
 *  choisir: (options: string) => void, relacher: () => void, dockHtml: () => string,
 *  brancherDock: (conteneur: ElementDePage & {_encre?: boolean}) => void}} MembresDeLEncreTab */
/** L'écriture au tableau : outils « Écrire » et « Effacer » du dock, une toile d'encre par tableau, gardée avec lui.
 *  @type {MembresDeLEncreTab & ThisType<MembresDeLEncreTab>} */
const EncreTab = {
  outil: null, // "ecrire", "gomme" ou null (rien de pris)
  feuilles: {},
  type() {
    return Tableau.prefs().type;
  },
  /** Les traits à dessiner pour l'outil d'encre choisi. @param {string} type */
  traits(type) {
    const prefs = Tableau.prefs(),
      x = ENCRE_TAB[type]?.(prefs);
    return Array.isArray(x?.encre) ? x.encre : [];
  },
  /* l'encre rejoint ce que garde le tableau : ↶ ↷ et les séances la suivent */
  /** @param {string} type @param {TraitEncre[]} traits */
  ecrire(type, traits) {
    if (type === "geometrie")
      return Geometrie.changer(etatGeo => {
        etatGeo.encre = traits;
      });
    Tableau.regler(etat => {
      ENCRE_TAB[type](etat).encre = traits;
    });
  },
  /** @param {string} type */
  vider(type) {
    if (ENCRE_TAB[type] && this.traits(type).length) this.ecrire(type, []);
  },
  /* le Tableau blanc s'écrit aussi à la souris, sans écran interactif */
  disponible() {
    return ModeTBI.actif() || this.type() === "blanc";
  },
  outilEncre() {
    if (!this.disponible() || !this.outil) return null;
    return this.outil === "gomme" ? "gomme" : Encre.reglage().mine;
  },
  /* après chaque rendu du tableau : sa toile d'encre, au-dessus de ce qu'il montre */
  poser() {
    const type = this.type(),
      zone = $("#tableauZone");
    for (const [k, autre] of Object.entries(this.feuilles)) if (k !== type) autre.detacher();
    if (!zone || !ENCRE_TAB[type]) return;
    const feuille = (this.feuilles[type] ||= Encre.feuille({
      lire: () => this.traits(type),
      ecrire: trace => this.ecrire(type, trace),
      outil: () => this.outilEncre(),
    }));
    feuille.monter(zone);
  },
  maj() {
    this.feuilles[this.type()]?.majOutil();
  },
  /* prendre « Écrire » ou « Effacer » : les autres outils des tableaux se reposent (leur toile est dessous) */
  /** @param {string} options */
  choisir(options) {
    if (this.outil === options) {
      this.relacher();
      Tableau.outils();
      return;
    }
    if (Tableau.outilBlanc) Tableau.choisirFleche();
    if (typeof OutilsLignes !== "undefined" && OutilsLignes.mode) OutilsLignes.choisir(OutilsLignes.mode);
    if (typeof Manip !== "undefined" && Manip.mode) Manip.choisir(Manip.mode, true);
    if (
      typeof Geometrie !== "undefined" &&
      this.type() === "geometrie" &&
      (Geometrie.outil !== "selection" || Geometrie.menu)
    ) {
      Geometrie.retablir({ menu: null });
      if (Geometrie.outil !== "selection") Geometrie.choisir(Geometrie.outil);
    }
    this.outil = options;
    this.maj();
    Tableau.outils();
  },
  /** Relâche l'encre en cours (le trait est terminé). */
  relacher() {
    if (!this.outil) return;
    this.outil = null;
    this.maj();
  },
  /* le groupe du dock (voir disponible) : en tête, avant les outils du tableau */
  dockHtml() {
    if (!this.disponible()) return "";
    const icones = DOCK_ICONES;
    /**
     * Un bouton du dock : pictogramme, nom, appuyé si c'est l'outil pris.
     * @param {string} id @param {string} nom @param {Parameters<typeof tuileOutil>[0]} dessin
     * @param {boolean} actif @param {string} titre @param {string} option
     */
    const boutonDock = (id, nom, dessin, actif, titre, option) =>
      html`<button class="dockOutil${actif ? " on" : ""}" id="${id}" data-encre="${option}" title="${titre}" aria-pressed="${actif}">${tuileOutil(dessin)}<span
          class="dockLibelle">${nom}</span></button>`;
    return html`<span class="dockGroupeOutils enGroupe" role="group" aria-label="Écrire au tableau">${boutonDock(
      "tbEncreEcrire",
      "Écrire",
      icones.encreEcrire,
      this.outil === "ecrire",
      "Écrire à la souris, au stylet ou au doigt : stylo ou surligneur, couleur et épaisseur dans la palette" +
        " ; l'écriture est gardée avec le tableau",
      "ecrire"
    )}${boutonDock(
      "tbEncreGomme",
      "Effacer",
      icones.encreGomme,
      this.outil === "gomme",
      "Effacer l'encre sous la souris, le stylet ou le doigt (taille de la gomme dans la palette)",
      "gomme"
    )}</span><span class="separateurDuDock"></span>`;
  },
  /** Branche les boutons d'encre du dock. */
  /** @param {ElementDePage & {_encre?: boolean}} conteneur */
  brancherDock(conteneur) {
    if (!this.disponible()) return;
    conteneur
      .querySelectorAll("[data-encre]")
      .forEach(bouton => (bouton.onclick = () => this.choisir(/** @type {string} */ (bouton.dataset.encre))));
    /* un autre outil du dock repose l'encre */
    if (!conteneur._encre) {
      conteneur._encre = true;
      conteneur.addEventListener(
        "click",
        evenement => {
          const bouton = /** @type {Element} */ (evenement.target).closest(".dockOutil");
          if (bouton && !bouton.dataset.encre && this.outil) {
            this.relacher();
          }
        },
        true
      );
    }
    conteneur.querySelector(".encrePalette")?.remove();
    const tuile = this.outil && $(this.outil === "gomme" ? "#tbEncreGomme" : "#tbEncreEcrire", conteneur);
    if (!tuile) return;
    const paletteHtml = Encre.htmlPalette(/** @type {string} */ (this.outil), true); // la tuile trouvée dit qu’un outil est choisi
    const zone = el(
      "div",
      {
        class: "menuDuDock encrePalette",
        role: "group",
        "aria-label": this.outil === "gomme" ? "Taille de la gomme" : "Stylo ou surligneur, couleur et épaisseur",
      },
      html.brut(paletteHtml)
    );
    conteneur.append(zone);
    Encre.placerPalette(zone, tuile);
    Encre.brancherPalette(
      zone,
      () => Tableau.outils(),
      () => {
        this.vider(this.type());
        this.poser();
      }
    );
  },
};
Crochets.sur("tableau:rendu", () => EncreTab.poser());
Crochets.sur("tbi:change", (/** @type {boolean} */ actif) => {
  if (!actif) EncreTab.relacher();
  if (vue === "tab") Tableau.outils();
});
Crochets.sur("lecture:choisir", () => EncreTab.relacher());
/* Échap repose l'outil d'encre (hors d'une zone de saisie et d'une fenêtre) */
document.addEventListener("keydown", evenement => {
  if (evenement.key !== "Escape" || vue !== "tab" || !EncreTab.outil || document.querySelector(".fondDeDialogue"))
    return;
  if (
    /** @type {Element} */ (evenement.target).closest?.(
      "input,textarea,select,[contenteditable]:not([contenteditable=false])"
    )
  )
    return;
  evenement.preventDefault();
  EncreTab.relacher();
  Tableau.outils();
});

export { EncreTab };

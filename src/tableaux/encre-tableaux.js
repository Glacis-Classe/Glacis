/* Tableaux, écrire au tableau.
   · En mode TBI seulement (coeur/mode-tbi.js), le dock de chaque tableau commence par « Écrire » (stylo ou surligneur,
     couleurs, épaisseurs : palette au-dessus) et « Effacer » (tailles de gomme, « Toute l'encre ») ; un 2ᵉ appui sur
     l'outil pris, Échap ou un autre outil du dock le reposent.
   · L'encre (coeur/encre.js) est gardée avec ce que garde chaque tableau, dans les réglages : prefs.tableau.blanc.encre,
     lignesEl.encre, maths.encre, ops.encre, lecture.encre, geometrie.encre. Elle suit donc les séances enregistrées,
     ↶ ↷ (tableaux/historique.js ; la Géométrie par sa propre pile) et la corbeille rouge, comme les éléments posés.
   · Elle reste visible hors du mode TBI (sur l'ordinateur de la maison, par exemple) : seuls les outils en dépendent.
   · Une toile d'encre par tableau, posée dans #tbZone, au-dessus des éléments : elle ne suit ni le zoom de la
     Numération ni celui de la Géométrie (l'encre reste où elle a été écrite sur l'écran).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'encre de chaque tableau dans prefs.tableau (par Tableau.regler).
   Accroches : écoute « tableau:rendu » (pose la toile du tableau affiché) et « tbi:change » ; Échap repose l'outil (clavier de la page). */
import { Crochets } from "../coeur/crochets.js";
import { $, el, html } from "../coeur/page.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { vue } from "../coeur/vues.js";
import { Encre } from "../coeur/encre.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { Tableau } from "./tableaux.js";
import { Geometrie } from "./geometrie.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";

/* la tuile d'un outil du dock : du HTML fabriqué ici, posé tel quel */
const tuileOutilHtml = dessin => tuileOutil(dessin);

const ENCRE_TAB = {
  blanc: etat => (etat.blanc ||= { elements: [] }),
  lignes: etat => (etat.lignesEl ||= { elements: [] }),
  maths: etat => etat.maths,
  ops: etat => etat.ops,
  lecture: etat => (etat.lecture ||= {}),
  geometrie: etat => (etat.geometrie ||= { figures: [] }),
};
/** L'écriture au tableau en mode TBI : outils « Écrire » et « Effacer » du dock, une toile d'encre par tableau, gardée avec lui. */
const EncreTab = {
  outil: null, // "ecrire", "gomme" ou null (rien de pris)
  feuilles: {},
  type() {
    return Tableau.prefs().type;
  },
  /** Les traits à dessiner pour l'outil d'encre choisi. */
  traits(type) {
    const prefs = Tableau.prefs(),
      x = ENCRE_TAB[type]?.(prefs);
    return Array.isArray(x?.encre) ? x.encre : [];
  },
  /* l'encre rejoint ce que garde le tableau : ↶ ↷ et les séances la suivent */
  ecrire(type, traits) {
    if (type === "geometrie")
      return Geometrie.changer(etatGeo => {
        etatGeo.encre = traits;
      });
    Tableau.regler(etat => {
      ENCRE_TAB[type](etat).encre = traits;
    });
  },
  vider(type) {
    if (ENCRE_TAB[type] && this.traits(type).length) this.ecrire(type, []);
  },
  outilEncre() {
    if (!ModeTBI.actif() || !this.outil) return null;
    return this.outil === "gomme" ? "gomme" : Encre.reglage().mine;
  },
  /* après chaque rendu du tableau : sa toile d'encre, au-dessus de ce qu'il montre */
  poser() {
    const type = this.type(),
      zone = $("#tbZone");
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
  /* le groupe du dock (mode TBI seulement) : en tête, avant les outils du tableau */
  dockHtml() {
    if (!ModeTBI.actif()) return "";
    const icones = DOCK_ICONES,
      boutonDock = (id, nom, dessin, actif, titre, option) =>
        html`<button class="dockOutil${actif ? " on" : ""}" id="${id}" data-encre="${option}" title="${titre}" aria-pressed="${actif}">${html.brut(tuileOutilHtml(dessin))}<span
          class="dockLibelle">${nom}</span></button>`;
    return html`<span class="dockGroupeOutils enGroupe" role="group" aria-label="Écrire au tableau">${boutonDock(
      "tbEncreEcrire",
      "Écrire",
      icones.encreEcrire,
      this.outil === "ecrire",
      "Écrire au stylet ou au doigt : stylo ou surligneur, couleur et épaisseur dans la palette" +
        " ; l'écriture est gardée avec le tableau",
      "ecrire"
    )}${boutonDock(
      "tbEncreGomme",
      "Effacer",
      icones.encreGomme,
      this.outil === "gomme",
      "Effacer l'encre sous le stylet ou le doigt (taille de la gomme dans la palette)",
      "gomme"
    )}</span><span class="dkSep"></span>`;
  },
  /** Branche les boutons d'encre du dock. */
  brancherDock(conteneur) {
    if (!ModeTBI.actif()) {
      this.outil = null;
      return;
    }
    conteneur
      .querySelectorAll("[data-encre]")
      .forEach(bouton => (bouton.onclick = () => this.choisir(bouton.dataset.encre)));
    /* un autre outil du dock repose l'encre */
    if (!conteneur._encre) {
      conteneur._encre = true;
      conteneur.addEventListener(
        "click",
        evenement => {
          const bouton = evenement.target.closest(".dockOutil");
          if (bouton && !bouton.dataset.encre && this.outil) {
            this.relacher();
          }
        },
        true
      );
    }
    conteneur.querySelector(".enPal")?.remove();
    const tuile = this.outil && $(this.outil === "gomme" ? "#tbEncreGomme" : "#tbEncreEcrire", conteneur);
    if (!tuile) return;
    const zone = el(
      "div",
      {
        class: "dkMenu enPal",
        role: "group",
        "aria-label": this.outil === "gomme" ? "Taille de la gomme" : "Stylo ou surligneur, couleur et épaisseur",
      },
      Encre.htmlPalette(this.outil, true)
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
Crochets.sur("tbi:change", actif => {
  if (!actif) EncreTab.relacher();
  if (vue === "tab") Tableau.outils();
});
/* Échap repose l'outil d'encre (hors d'une zone de saisie et d'une fenêtre) */
document.addEventListener("keydown", evenement => {
  if (evenement.key !== "Escape" || vue !== "tab" || !EncreTab.outil || document.querySelector(".dlgFond")) return;
  if (evenement.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])")) return;
  evenement.preventDefault();
  EncreTab.relacher();
  Tableau.outils();
});

export { EncreTab };

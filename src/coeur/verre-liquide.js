/* =====================================================================
   VERRE LIQUIDE — toutes les fenêtres volantes (outils, élèves, appel, cantine, documents, réglages…).
   · fond très translucide, flouté et saturé, liseré et reflets de lumière (CSS) ;
   · un reflet qui suit le pointeur ;
   · ouverture « liquide » : la fenêtre s'étire légèrement avant de se poser (coeur/animations.js).
   (Une réfraction des bords par filtre SVG a été essayée : rendu instable selon les cartes graphiques, écartée.)
   =====================================================================
   Couche : socle (coeur/). Emploie mode-leger.js ; employé par les animations.
   Données : aucune.
   Accroches : aucune. */
import { ModeLeger } from "./mode-leger.js";

/** Le verre liquide (reflets et réfraction des surfaces translucides), coupé en mode léger. */
const Verre = {
  ids: new Set([
    "outils",
    "minuteur",
    "chrono",
    "calendrier",
    "horloge",
    "thermometre",
    "conversion",
    "droite",
    "fractions",
    "monnaie",
    "balance",
    "multiplication",
    "numeration",
    "editionOutilPerso",
  ]),
  /** Vrai si la fenêtre volante reçoit le verre : toutes le reçoivent. @type {(id?: string) => boolean} */
  est() {
    return true;
  }, // toutes les fenêtres volantes (la liste « ids » reste le cœur historique : Outils et ses outils)
  /** Pose le verre sur une fenêtre volante et fait suivre son reflet au pointeur. @param {?HTMLElement} panneau
   *  @param {string} [id] */
  preparer(panneau, id) {
    if (!panneau || !this.est(id) || panneau.classList.contains("verre")) return;
    panneau.classList.add("verre");
    /* le reflet n'existe que s'il est visible : ni en mode léger, ni avec « animations réduites » (aucun travail alors) ;
       au plus une mise à jour par image ; les variables ne descendent pas dans la fenêtre (@property, verre-liquide.css) */
    /** @type {?{x: number, y: number}} */
    let attente = null,
      rafId = 0;
    /** Note la place du panneau à l'écran. */
    const pose = () => {
      rafId = 0;
      if (!attente) return;
      const rect = panneau.getBoundingClientRect();
      panneau.style.setProperty("--mx", attente.x - rect.left + "px");
      panneau.style.setProperty("--my", attente.y - rect.top + "px");
      attente = null;
    };
    panneau.addEventListener("pointermove", (/** @type {PointerEvent} */ evenement) => {
      if (ModeLeger.actif() || this.reduit.matches) return;
      attente = { x: evenement.clientX, y: evenement.clientY };
      if (!rafId) rafId = requestAnimationFrame(pose);
    });
  },
  reduit: matchMedia("(prefers-reduced-motion: reduce)"),
};

export { Verre };

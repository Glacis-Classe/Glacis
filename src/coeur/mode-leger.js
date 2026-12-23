/* =====================================================================
   MODE LÉGER — pour les PC anciens ou peu puissants (réglage de CE poste)
   Sans flou ni reflets, ombres simplifiées, animations et transitions coupées.
   Les signaux utiles (rappel qui sonne, alerte du minuteur, curseur) gardent
   leur clignotement. Le choix est gardé dans ce navigateur seulement : un Mac
   récent et le vieux PC de classe peuvent avoir chacun le leur.
   =====================================================================
   Couche : socle (coeur/). Emploie edition.js ; employé par les Réglages et le verre liquide.
   Données : clé du navigateur PREFIXE_DES_CLES + « -leger » (ce poste seulement).
   Accroches : aucune. */
import { PREFIXE_DES_CLES } from "./edition.js";

/** Le mode léger de ce poste (sans flou ni reflets, ombres simplifiées, sans animations) : actif, modeste (PC peu puissant), regler. */
const ModeLeger = {
  cle: PREFIXE_DES_CLES + "-leger",
  /* PC modeste : 4 cœurs ou moins, ou 4 Go de mémoire ou moins (quand le navigateur le dit) */
  modeste() {
    return (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  },
  /** Lit le choix enregistré pour le mode léger. */
  choix() {
    try {
      const valeur = localStorage.getItem(this.cle);
      if (valeur === "1") return true;
      return valeur === "0" ? false : null;
    } catch {
      return null;
    }
  },
  actif() {
    return this.choix() === true;
  },
  /** Allume ou éteint le mode léger. @param {boolean} actif */
  regler(actif) {
    try {
      localStorage.setItem(this.cle, actif ? "1" : "0");
    } catch {
      // stockage du navigateur refusé (navigation privée) : le mode léger vaut pour cette séance seulement
    }
    this.appliquer();
  },
  appliquer() {
    document.body.classList.toggle("leger", this.actif());
  },
  /* une seule fois par poste, au démarrage, si le PC paraît modeste et qu'aucun choix n'a été fait ; sans bandeau depuis le
     10 novembre 2026 : la proposition reste visible dans Réglages › Apparence › Affichage (« conseillé ici ») */
  proposer() {
    if (this.choix() !== null || !this.modeste()) return;
    try {
      if (localStorage.getItem(this.cle + "-propose")) return;
      localStorage.setItem(this.cle + "-propose", "1");
    } catch {
      return;
    }
  },
};
/* Animations lancées par le code (fenêtres, onglets, accueil…) : en mode léger, elles vont directement à leur
   état final. La durée nulle déclenche quand même leur fin (onfinish), dont dépendent certains affichages. */
{
  /* Seule extension de prototype gardée : elle complète une fonction du NAVIGATEUR, pas d'un module.
     En mode léger, toutes les animations de la page (des dizaines de modules) s'arrêtent d'un coup ; sans elle, chaque
     appel à animate devrait demander le mode léger. eslint.config.js l'exempte, et elle seule. */
  const animer = Element.prototype.animate;
  /** Remplace les animations par un changement immédiat en mode léger. */
  Element.prototype.animate = function (
    /** @type {Keyframe[] | PropertyIndexedKeyframes | null} */ images,
    /** @type {number | KeyframeAnimationOptions} */ options
  ) {
    if (document.body?.classList.contains("leger")) {
      const reglages = typeof options === "number" ? {} : { ...(options || {}) };
      reglages.duration = 0;
      reglages.delay = 0;
      reglages.endDelay = 0;
      if (reglages.iterations === Infinity) reglages.iterations = 1;
      return animer.call(this, images, reglages);
    }
    return animer.call(this, images, options);
  };
}
ModeLeger.appliquer();

export { ModeLeger };

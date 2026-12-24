/* =====================================================================
   CADENCE : HORLOGE UNIQUE
   Une seule minuterie, chaque seconde, pour tout ce qui revient régulièrement (boucle de la
   journée, relecture des fichiers Excel et Word, verrou du code, pages PDF…), au lieu d'une
   minuterie par module. Les minuteries d'un outil ouvert (minuteur, horloge qui avance,
   sonnerie) restent les siennes : elles s'arrêtent avec lui.
     Cadence.chaque(s, f)                  f toutes les s secondes
     Cadence.chaque(s, f, {visible:true})  … seulement quand la page est affichée
     Cadence.declarerPrealable(f)          f avant toutes les tâches, à chaque tour (le changement de jour)
   Les tâches commencent au démarrage de la page (Cadence.demarrer, dans demarrage.js) ;
   une erreur est notée dans le journal des erreurs sans arrêter les autres tâches.
   =====================================================================
   Couche : socle (coeur/). Emploie les accroches ; employé par tout ce qui revient régulièrement (horloge, assistant…).
   Données : aucune.
   Accroches : signale « horloge » quand une tâche échoue. */
import { Crochets } from "./crochets.js";

/** Une seule minuterie pour toute l'appli : chaque(s, f) pour une tâche qui revient, demarrer(). */
const Cadence = {
  /** @type {{intervalle: number, fonction: () => unknown, visible: boolean, prochain: number}[]} */
  taches: [],
  /** @type {?number} la minuterie unique, une fois démarrée */
  id: null,
  /** Ce qui passe avant les tâches à chaque tour ; rend une promesse quand il faut l'attendre, sinon null.
   *  @type {() => Promise<unknown>|null} */
  prealable: () => null,
  /** Vrai tant que le préalable n'a pas fini : aucune tâche ne part. */
  attendLePrealable: false,
  /** Déclare le préalable des tâches (un seul : le changement de jour, demarrage/demarrage.js). L'ordre d'inscription
   *  des tâches dépend de celui des modules : ce qui doit passer avant toutes se dit ici.
   *  @param {() => Promise<unknown>|null} prealable */
  declarerPrealable(prealable) {
    this.prealable = prealable;
  },
  /** Lance le préalable ; vrai s'il faut l'attendre : les tâches en retard partiront au tour qui suit sa fin. */
  prealableEnCours() {
    if (this.attendLePrealable) return true;
    const attente = this.prealable();
    if (!attente) return false;
    this.attendLePrealable = true;
    attente
      .catch(erreur => Crochets.signaler("horloge", erreur))
      .finally(() => {
        this.attendLePrealable = false;
      });
    return true;
  },
  /** Inscrit une tâche qui revient toutes les « secondes ». @param {number} secondes @param {() => unknown} tache
   *  @param {{visible?: boolean}} [options] visible : seulement quand la page est affichée */
  chaque(secondes, tache, { visible = false } = {}) {
    const intervalle = Math.max(1, secondes) * 1000;
    this.taches.push({ intervalle: intervalle, fonction: tache, visible, prochain: Date.now() + intervalle });
  },
  /* d'après l'heure, pas d'après le nombre de tours : une page ralentie en arrière-plan ou un PC
     sorti de veille fait tout de suite ce qui est en retard (une seule fois) */
  tic() {
    if (this.prealableEnCours()) return;
    const depart = Date.now(),
      cachee = document.visibilityState === "hidden";
    for (const tache of this.taches) {
      if (depart < tache.prochain - 50 || (tache.visible && cachee)) continue;
      tache.prochain = depart + tache.intervalle;
      try {
        tache.fonction();
      } catch (e) {
        Crochets.signaler("horloge", e);
      }
    }
  },
  demarrer() {
    if (!this.id) this.id = setInterval(() => this.tic(), 1000);
  },
};

export { Cadence };

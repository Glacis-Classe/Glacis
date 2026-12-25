/* L'application : est-elle démarrée ? et trois gestes communs : tout redessiner, démarrer la classe, ouvrir les Réglages.
   Couche : socle (coeur/). N'emploie rien.
   Pourquoi ce module : ces trois choses étaient dans demarrage/demarrage.js, que de nombreux
   modules employaient (le stockage, le minuteur, le cahier journal…). Or le démarrage connaît toute l'application : il
   doit être au-dessus de tout, et personne ne doit l'employer. Ici, le socle garde l'état et l'entrée de chaque geste ;
   le démarrage (et la recherche, pour les Réglages) y déclare comment faire (Application.declarer, à son chargement).
   - demarre : vrai une fois la classe démarrée (« Commencer » et ce qui suit) ; lu par beaucoup de modules et par les
     scénarios de test ;
   - toutRafraichir() : redessine tous les écrans et toutes les fenêtres après un changement de données (dossier relu,
     classe modifiée) ;
   - demarrer() : démarre la classe (bouton « Commencer », mode remplaçant) ;
   - montrerReglages(rubrique) : ouvre les Réglages sur une rubrique (« dossier », « systeme »…) ;
   - rafraichirEntete() : redessine la date, l'heure et les présents de la barre de menus (geste déclaré par
     journee/rendu.js ; demandé par l'appel et le calendrier) ;
   - activiteEnCours() : l'activité en cours de la journée et le temps qui reste (journee/moment-hors-de-l-accueil.js ; demandée par le
     minuteur). Ces deux gestes : avant, l'appel, le calendrier et le minuteur importaient la journée,
     qui les importe.
   Données : aucune.
   Accroches : aucune (les gestes sont déclarés par Application.declarer). */

/** Vrai une fois la classe démarrée (« Commencer » et ce qui suit) ; lu par beaucoup de modules et par les scénarios. */
let demarre = false;
/** Note que la classe a démarré (appelé une seule fois, par le démarrage). */
function marquerDemarre() {
  demarre = true;
}

/** Les gestes communs déclarés par le haut (Application.declarer) : tout redessiner, démarrer la classe, ouvrir les Réglages. */
/** @typedef {{rafraichir?: () => void, demarrer?: () => (Promise<unknown> | undefined),
 *    reglages?: (rubrique: string) => unknown, entete?: () => void, activite?: () => ?ActiviteEnCours}} GestesCommuns */
/** L'activité en cours (s), la suivante (n ; aucune après la dernière) et les minutes qui restent ; un socle qui ne
 *  connaît pas l'emploi du temps n'en promet que le titre (la forme entière : journee/edt-modele.js, CreneauDuPlan).
 *  @typedef {{creneau: {titre?: string}, suivant?: {titre?: string}, reste: number}} ActiviteEnCours */
const Application = {
  /** @type {GestesCommuns} */
  gestes: {},
  /** Déclare un ou plusieurs gestes (le démarrage : rafraichir, demarrer ; la recherche : reglages ; la journée : entete,
   *  activite).
   *  @param {GestesCommuns} gestes */
  declarer(gestes) {
    Object.assign(this.gestes, gestes);
  },
};

/** Redessine tous les écrans et toutes les fenêtres ouvertes (geste déclaré par demarrage/demarrage.js). */
function toutRafraichir() {
  return Application.gestes.rafraichir?.();
}
/** Démarre la classe (geste déclaré par demarrage/demarrage.js).
 *  @returns {Promise<unknown>|undefined} */
function demarrer() {
  return Application.gestes.demarrer?.();
}
/** Ouvre les Réglages sur une rubrique (geste déclaré par accompagnement/recherche.js).
 *  @param {string} rubrique identifiant d'une rubrique des Réglages */
function montrerReglages(rubrique) {
  return Application.gestes.reglages?.(rubrique);
}

/** Redessine la date, l'heure et les présents de la barre de menus (geste déclaré par journee/rendu.js : rendreEntete). */
function rafraichirEntete() {
  return Application.gestes.entete?.();
}
/** L'activité en cours de la journée (geste déclaré par journee/moment-hors-de-l-accueil.js : creneauCourant).
 *  @returns {?ActiviteEnCours|undefined} l'activité, la suivante et les minutes qui restent ; null hors d'une activité */
function activiteEnCours() {
  return Application.gestes.activite?.();
}

export {
  demarre,
  marquerDemarre,
  Application,
  toutRafraichir,
  demarrer,
  montrerReglages,
  rafraichirEntete,
  activiteEnCours,
};

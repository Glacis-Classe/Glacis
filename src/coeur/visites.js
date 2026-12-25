/* Registre des visites guidées : la liste des visites, leur ordre, et deux questions au moteur des visites.
   Couche : socle (coeur/). N'emploie rien.
   Pourquoi ce module : le moteur des visites (accompagnement/visites-guidees.js) connaît toute
   l'application ; personne ne doit l'employer. Les écrans qui ont leur visite (Préparer, Résultats) la déclarent donc
   ici, au socle ; le moteur y lit la liste et y déclare ce que les autres modules peuvent lui demander.
   - VISITES : {id: {titre, icone, si?, etapes}} ; ORDRE_VISITE : l'ordre du menu des visites ;
   - declarerVisite, placerVisite, retirerVisite, ordonnerVisites : les seules façons de les modifier ;
   - Visites.enCours() : une visite est-elle affichée ? Visites.menu(zone, retour) : dessine le menu des visites ;
     Visites.lancer(id, retour) : lance une visite.
   Données : aucune.
   Accroches : aucune (les visites s'y déclarent). */

/** Une étape de visite : ce qu'elle montre (cible : un repère, plusieurs séparés par « | », ou un sélecteur ; rien : une
 *  bulle au milieu de l'écran), son titre et son texte, de quoi amener le bon écran (avant) et le préparer (prep), la
 *  condition pour la montrer (si), le geste à montrer sur la cible (clic). Une étape sans titre ne fait que son « avant ».
 *  @typedef {{cible?: string, titre?: string, texte?: string, avant?: () => unknown, prep?: () => unknown,
 *    si?: () => boolean, clic?: boolean}} EtapeDeVisite */
/** Une visite guidée : son titre, son pictogramme, la condition pour la proposer et ses étapes.
 *  @typedef {{titre: string, icone: string, si?: () => unknown, etapes: EtapeDeVisite[]}} Visite */
/** Les visites guidées déclarées (identifiant → visite). @type {Record<string, Visite>} */
const VISITES = {};
/** L'ordre des visites guidées. @type {string[]} */
const ORDRE_VISITE = [];

/** Déclare (ou remplace) une visite. @param {string} id @param {Visite} visite */
function declarerVisite(id, visite) {
  VISITES[id] = visite;
}
/* L'ordre du menu se calcule à partir de ce qui a été demandé (l'ordre de départ, les visites placées après une autre,
   les visites retirées), et non dans l'ordre où les modules l'ont demandé : esbuild exécute les modules
   dans l'ordre de leurs import, et Préparer ou Résultats peuvent se charger avant le moteur des visites, qui fixe l'ordre
   de départ. Le résultat est celui d'avant : l'ordre de départ, chaque visite placée juste après la sienne (dans l'ordre
   des déclarations), sans les visites retirées. */
const DEPART_VISITES = /** @type {string[]} */ ([]),
  VISITES_PLACEES = /** @type {[string, string][]} */ ([]),
  VISITES_RETIREES = /** @type {Set<string>} */ (new Set());
/** Recalcule l'ordre des écrans d'après le nombre de visites. */
function recalculerOrdreVisites() {
  const ordre = DEPART_VISITES.filter(id => !VISITES_RETIREES.has(id));
  let reste = VISITES_PLACEES.filter(([id]) => !VISITES_RETIREES.has(id));
  for (let tour = 0; reste.length && tour <= VISITES_PLACEES.length; tour++)
    reste = reste.filter(([id, apres]) => {
      const k = ordre.indexOf(apres);
      if (k >= 0) ordre.splice(k + 1, 0, id);
      return k < 0;
    });
  ordre.unshift(...reste.map(([id]) => id)); // après une visite inconnue : en tête, comme avant
  ORDRE_VISITE.splice(0, ORDRE_VISITE.length, ...ordre);
}
/** Fixe l'ordre de départ du menu des visites (le moteur, à son chargement). @param {string[]} ids */
function ordonnerVisites(ids) {
  DEPART_VISITES.splice(0, DEPART_VISITES.length, ...ids);
  recalculerOrdreVisites();
}
/** Place une visite juste après une autre dans le menu. @param {string} id @param {string} apres */
function placerVisite(id, apres) {
  VISITES_PLACEES.push([id, apres]);
  recalculerOrdreVisites();
}
/** Retire une visite du menu (édition remplaçant). @param {string} id */
function retirerVisite(id) {
  VISITES_RETIREES.add(id);
  recalculerOrdreVisites();
}

/** Ce que le moteur des visites répond : une visite est-elle affichée ? le menu des visites, dessiné dans une zone ; lancer
 *  une visite.
 *  @typedef {{enCours: () => boolean, menu: (zone: HTMLElement, retour?: () => unknown) => void,
 *    lancer: (id: string, retour?: () => unknown) => void}} MoteurDesVisites */
/** Le registre des visites guidées : declarer, et deux questions au tour (en cours, à proposer). */
const Visites = {
  /** @type {?MoteurDesVisites} */
  _moteur: null,
  /** Le moteur des visites déclare ce qu'on peut lui demander. @param {MoteurDesVisites} moteur */
  declarerMoteur(moteur) {
    this._moteur = moteur;
  },
  /** Vrai pendant qu'une visite guidée est affichée. */
  enCours() {
    return this._moteur?.enCours();
  },
  /** Dessine le menu des visites dans une zone ; retour : ce que fait le bouton de retour.
   *  @param {HTMLElement} zone @param {() => unknown} [retour] */
  menu(zone, retour) {
    return this._moteur?.menu(zone, retour);
  },
  /** Lance une visite déclarée ; retour : ce qui se fait à la fin. @param {string} id @param {() => unknown} [retour] */
  lancer(id, retour) {
    return this._moteur?.lancer(id, retour);
  },
};

export { VISITES, ORDRE_VISITE, declarerVisite, ordonnerVisites, placerVisite, retirerVisite, Visites };

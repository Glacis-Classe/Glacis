/* La séance d'une activité, là où elle est écrite : dans le cahier journal (contenu), ou dans une fiche de préparation liée,
   dont les phases sont alors les étapes. Son matériel et sa différenciation, de même.
   Couche : fonctions (journee/), sans écran. N'emploie que la lecture d'une séance ; employé partout où la journée compte ou
     montre des étapes (feuille de route, frise du temps, présence de l'enseignant, bilan, reports, widget Journée).
   Données : aucune en propre ; les fiches lisent et écrivent les leurs.
   Accroches : aucune. Les fiches de préparation s'inscrivent ici (FichesLiees.declarer, depuis preparer/fiches-accueil.js) :
     journee/ n'importe pas preparer/.
   Pourquoi ainsi : les coches, les relais, le bilan et les reports désignent une étape par son rang. Tous doivent donc lire
     la même liste, qu'elle vienne du cahier journal ou d'une fiche. */
import { lireSeance } from "./lecture-seance.js";

/** @typedef {import("./lecture-seance.js").SeanceLue} SeanceLue */
/** @typedef {import("./lecture-seance.js").EtapeDeSeance} EtapeDeSeance */
/** @typedef {import("./pieces-jointes.js").Ressource} Ressource */
/** Ce qu'il faut d'une activité pour trouver sa séance. @typedef {{contenu?: string, detail?: string, materiel?: string,
 *    diff?: string, ressources?: Ressource[]}} ActiviteAPreparer */
/** Une fiche de préparation, telle que la journée la lit ; version : change à chaque enregistrement ; etapes : ses phases ;
 *  differenciation : ce qui est prévu pour aider et pour aller plus loin.
 *  @typedef {{id: string, version: number, objectif: string, etapes: EtapeDeSeance[], materiel: string,
 *    differenciation: string[]}} FicheLiee */
/** Ce que les fiches de préparation savent faire pour la journée ; ecrireLaConsigne rend faux si l'on renonce.
 *  @typedef {{lire: (activite: ActiviteAPreparer) => ?FicheLiee, ouvrir: (id: string) => void,
 *    ecrireLaConsigne: (id: string, rangDeLaPhase: number) => Promise<boolean>}} FichesDePreparation */

/** Les fiches de préparation, vues de la journée. */
const FichesLiees = {
  /** @type {?FichesDePreparation} */
  fiches: null,
  /** Les fiches de préparation s'inscrivent. @param {FichesDePreparation} fiches */
  declarer(fiches) {
    this.fiches = fiches;
  },
  /** La fiche liée à une activité. @param {ActiviteAPreparer} activite @returns {?FicheLiee} */
  lire(activite) {
    return this.fiches?.lire(activite) ?? null;
  },
  /** Ouvre la fiche entière dans sa fenêtre. @param {string} id */
  ouvrir(id) {
    this.fiches?.ouvrir(id);
  },
  /** Fait réécrire la consigne d'une phase ; faux si l'on renonce. @param {string} id @param {number} rangDeLaPhase */
  async ecrireLaConsigne(id, rangDeLaPhase) {
    return !!(await this.fiches?.ecrireLaConsigne(id, rangDeLaPhase));
  },
};

/** L'activité sans sa fiche : ce qu'un autre niveau fait à la place ne suit pas la fiche de l'activité de la classe.
 *  @template {ActiviteAPreparer} T @param {T} activite @returns {T} */
const sansSaFiche = activite =>
  activite.ressources
    ? { ...activite, ressources: activite.ressources.filter(({ type }) => type !== "fiche") }
    : activite;

/** Une activité avec un autre contenu, celui de la semaine B ou d'un autre niveau. Un pictogramme choisi à la main pour un
 *  titre ne va pas à un autre titre, ni « matière choisie à la main » à une autre matière. @template {object} Activite @template {{titre?: string, type?: string}} Contenu
 *  @param {Activite} activite @param {Contenu} contenu @returns {Activite & Contenu} */
const avecCetAutreContenu = (activite, contenu) => ({
  ...activite,
  ...(contenu.titre ? { icone: undefined } : {}),
  ...(contenu.type ? { modifType: undefined } : {}),
  ...contenu,
});

/** L'activité sans séance, ni écrite ni en fiche : il n'en reste que le créneau. @template {ActiviteAPreparer} T
 *  @param {T} activite @returns {T} */
const sansSeance = activite => sansSaFiche({ ...activite, contenu: "" });

/** Une séance est-elle préparée pour cette activité, dans le cahier journal ou dans une fiche ? Sinon, elle n'a que sa
 *  description dans l'emploi du temps. @param {ActiviteAPreparer} activite */
const estPreparee = activite => !!activite.contenu || !!FichesLiees.lire(activite);

/** Ses étapes sont-elles les phases d'une fiche ? Elles se règlent alors dans la fiche, pas dans le texte du cahier journal.
 *  @param {ActiviteAPreparer} activite */
const aDesPhases = activite => !!FichesLiees.lire(activite)?.etapes.length;

/** Le texte où lire une séance : celui du cahier journal ; rien n'est préparé : la description de l'emploi du temps.
 *  @param {ActiviteAPreparer} activite @returns {string} */
const texteDeLaSeance = activite => activite.contenu || (estPreparee(activite) ? "" : activite.detail) || "";

/** La séance d'une activité. Les phases de sa fiche, s'il y en a, remplacent les étapes numérotées du cahier journal ;
 *  l'objectif n'est dit qu'une fois ; le reste du texte est gardé. @param {ActiviteAPreparer} activite @returns {SeanceLue} */
function seanceDeLActivite(activite) {
  const lue = lireSeance(activite.contenu),
    fiche = FichesLiees.lire(activite);
  if (!fiche) return lue;
  return {
    ...lue,
    objectif: fiche.objectif || lue.objectif,
    etapes: fiche.etapes.length ? fiche.etapes : lue.etapes,
  };
}

/** Ce qui était prévu, en une phrase pour les rapports : le texte du cahier journal, sinon l'objectif de la fiche liée.
 *  @param {ActiviteAPreparer} activite @returns {string} */
const contenuPrepare = activite => activite.contenu || FichesLiees.lire(activite)?.objectif || "";

/** Le matériel d'une activité : le sien, sinon celui de sa fiche. @param {ActiviteAPreparer} activite @returns {string} */
const materielDeLActivite = activite => activite.materiel || FichesLiees.lire(activite)?.materiel || "";

/** La différenciation prévue : celle du cahier journal, puis celle de la fiche. @param {ActiviteAPreparer} activite
 *  @returns {string[]} */
const differenciationDeLActivite = activite =>
  [activite.diff || "", ...(FichesLiees.lire(activite)?.differenciation ?? [])].filter(Boolean);

export {
  FichesLiees,
  sansSaFiche,
  avecCetAutreContenu,
  sansSeance,
  estPreparee,
  aDesPhases,
  texteDeLaSeance,
  seanceDeLActivite,
  contenuPrepare,
  materielDeLActivite,
  differenciationDeLActivite,
};

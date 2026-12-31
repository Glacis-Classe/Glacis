/* Tout ce que Glacis garde dans le navigateur, clé par clé : ce qui peut y citer un élève, et ce qui part avec la classe.
   Couche : socle (coeur/). N'emploie que l'édition (préfixe des clés) et stockage-navigateur.js ; employé par « Chercher un
     prénom » (eleves/fichiers-du-navigateur.js) et l'oubli d'une classe (oubli-de-la-classe.js).
   Données : lit les noms des clés du stockage local et de la base du navigateur ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : le dossier de la classe se parcourt fichier par fichier, mais ce que le navigateur garde en plus ne se voit
     nulle part. Une clé neuve se range ici, dans l'une des deux listes, et se décrit dans docs/reference/DONNEES.md § 4 : un
     contrôle rapide le demande (tests/logique/cles-du-navigateur.test.js). Une clé pas rangée est cherchée comme les autres,
     et jamais effacée : elle n'est peut-être pas à Glacis. */
import { PREFIXE_DES_CLES } from "./edition.js";
import { DossierRetenu, siLeNavigateurLePermet } from "./stockage-navigateur.js";

/** Un nom qui finit par « : » ou « - » vaut pour toutes les clés qui commencent ainsi. */
const EST_UN_DEBUT = /[:-]$/;

/** Ce que garde une clé. eleve : elle peut citer un élève ; classe : elle ne vaut que pour la classe ouverte, et s'oublie quand le
 *  dossier choisi est celui d'une autre. @typedef {{eleve: boolean, classe: boolean}} CleRangee */
/** Une donnée de la classe. @type {CleRangee} */
const DONNEE = { eleve: true, classe: true };
/** Un repère sur la classe, sans aucun prénom. @type {CleRangee} */
const REPERE = { eleve: false, classe: true };
/** Ce qui reste sur cet ordinateur d'une classe à l'autre et peut citer un élève. @type {CleRangee} */
const TRACE = { eleve: true, classe: false };
/** Un réglage de cet ordinateur. @type {CleRangee} */
const APPAREIL = { eleve: false, classe: false };

/** Le stockage local, et celui de la séance. */
const STOCKAGE_LOCAL = new Map([
  // les données de la classe : toutes, sans dossier ; sinon celles qui attendent d'y être écrites, et les réglages de l'appareil
  [PREFIXE_DES_CLES + ":", DONNEE],
  [PREFIXE_DES_CLES + "-departs", DONNEE], // ce que disaient, au départ, celles qui attendent
  [PREFIXE_DES_CLES + "-appli:", DONNEE], // sans dossier, ce qu'une appli enregistre
  // le journal des erreurs : un message peut nommer un document, ou recopier les premiers mots d'un fichier abîmé
  [PREFIXE_DES_CLES + "-erreurs", TRACE],
  [PREFIXE_DES_CLES + "-erreurs-vu", TRACE],
  ["gl-erreurs-depart", TRACE],
  // les fenêtres et les réglages de cet ordinateur
  ["gl-edition:", APPAREIL],
  ["gl-panneaux", APPAREIL],
  ["mcrAccueil", APPAREIL],
  [PREFIXE_DES_CLES + "-applis-onglet", APPAREIL],
  [PREFIXE_DES_CLES + "-audio-volume", APPAREIL],
  [PREFIXE_DES_CLES + "-encre", APPAREIL],
  [PREFIXE_DES_CLES + "-leger", APPAREIL],
  [PREFIXE_DES_CLES + "-leger-propose", APPAREIL],
  [PREFIXE_DES_CLES + "-nav-epinglee", APPAREIL],
  [PREFIXE_DES_CLES + "-rg-rubrique", APPAREIL],
  [PREFIXE_DES_CLES + "-surcouche-place", APPAREIL],
  [PREFIXE_DES_CLES + "-themes-a-ranger", REPERE], // des noms de collections de thèmes
  [PREFIXE_DES_CLES + "-tbi", APPAREIL],
  // le code et le mode remplaçant
  [PREFIXE_DES_CLES + "-code-attente", APPAREIL],
  [PREFIXE_DES_CLES + "-mode-remplacant", APPAREIL],
  [PREFIXE_DES_CLES + "-nouveau-code", APPAREIL],
  [PREFIXE_DES_CLES + "-verrou", APPAREIL],
  // le dossier de la classe : des noms de clés, de fichiers de Glacis et de copies, des dates, le nom de cet ordinateur. La liste
  // des fichiers vus est rangée par nom de dossier : seule la ligne du dossier choisi s'oublie (oubli-de-la-classe.js)
  [PREFIXE_DES_CLES + "-bascule", APPAREIL],
  [PREFIXE_DES_CLES + "-base-a-oublier", APPAREIL],
  [PREFIXE_DES_CLES + "-bureau-dossier", APPAREIL],
  [PREFIXE_DES_CLES + "-classe-a-oublier", APPAREIL], // le temps de rouvrir la page
  [PREFIXE_DES_CLES + "-copies-en-base", REPERE],
  [PREFIXE_DES_CLES + "-copies-incompletes", REPERE],
  [PREFIXE_DES_CLES + "-dossier", APPAREIL],
  [PREFIXE_DES_CLES + "-dossier-non-retenu", APPAREIL],
  [PREFIXE_DES_CLES + "-fichiers-attendus", APPAREIL],
  [PREFIXE_DES_CLES + "-fichiers-vus", APPAREIL],
  [PREFIXE_DES_CLES + "-horsligne", REPERE],
  [PREFIXE_DES_CLES + "-poste", APPAREIL],
  [PREFIXE_DES_CLES + "-poste-id", APPAREIL],
  [PREFIXE_DES_CLES + "-resxl", REPERE],
]);

/** La base du navigateur (DossierRetenu). */
const BASE_DU_NAVIGATEUR = new Map([
  ["atelier:brouillon", DONNEE], // la fiche en cours de l'Atelier, enregistrée ou non
  ["store:", DONNEE], // les grosses données de la classe, comme dans le stockage local
  ["depart:", DONNEE],
  // les images des outils personnels : choisies sans le dossier, elles ne sont que là ; chaque outil a son numéro, aucune ne se
  // montre dans une autre classe
  ["outil-", TRACE],
  ["notice-a-ranger", DONNEE], // la notice du remplaçant, en attendant le dossier
  ["notice-remp", DONNEE],
  ["dossier", APPAREIL], // de quoi rouvrir le dossier de la classe
  ["numero:", REPERE],
  ["lecteur-audio-fichiers", APPAREIL], // la musique d'un lecteur retiré le 15 novembre 2026
]);

/** Ce que garde cette clé ; undefined : elle n'est pas rangée.
 *  @param {Map<string, CleRangee>} rangees STOCKAGE_LOCAL ou BASE_DU_NAVIGATEUR @param {string} cle */
const cleRangee = (rangees, cle) =>
  rangees.get(cle) ?? [...rangees].find(([debut]) => EST_UN_DEBUT.test(debut) && cle.startsWith(debut))?.[1];
/** Cette clé est-elle rangée, et peut-elle citer un élève ? undefined : elle n'est pas rangée.
 *  @param {Map<string, CleRangee>} rangees @param {string} cle */
const peutCiterUnEleve = (rangees, cle) => cleRangee(rangees, cle)?.eleve;
/** Vrai si cette clé fait partie de celles-ci, écrites en entier ou par leur début.
 *  @param {string} cle @param {string[]} noms */
const estParmi = (cle, noms) => noms.some(nom => nom === cle || (EST_UN_DEBUT.test(nom) && cle.startsWith(nom)));

/** Les clés de Glacis dans le stockage local de ce navigateur ; d'autres pages peuvent s'en servir aussi. @returns {string[]} */
const clesLocales = () =>
  Object.keys(localStorage).filter(cle => cle.startsWith(PREFIXE_DES_CLES) || cle.startsWith("gl-"));
/** Ce que ce navigateur garde en ce moment et qui peut citer un élève. Échoue si la base ne répond pas : une recherche
 *  incomplète ne doit pas passer pour une recherche vide. */
const ClesDuNavigateur = {
  /** Celles du stockage local. @returns {string[]} */
  locales: () => clesLocales().filter(cle => peutCiterUnEleve(STOCKAGE_LOCAL, cle) !== false),
  /** Celles de la base. @returns {Promise<string[]>} */
  deLaBase: async () => (await DossierRetenu.cles()).filter(cle => peutCiterUnEleve(BASE_DU_NAVIGATEUR, cle) !== false),
};

/** Ce que ce navigateur garde en ce moment de la classe ouverte, sauf ces clés-là. */
const ClesDeLaClasse = {
  /** Celles du stockage local ; aucune s'il est refusé. @param {string[]} sauf */
  locales(sauf) {
    /** @type {string[]} */
    let cles = [];
    siLeNavigateurLePermet(() => (cles = clesLocales()));
    return cles.filter(cle => cleRangee(STOCKAGE_LOCAL, cle)?.classe && !estParmi(cle, sauf));
  },
  /** Vrai si cette clé de la base en est une. @param {string} cle @param {string[]} sauf */
  estDansLaBase: (cle, sauf) => !!cleRangee(BASE_DU_NAVIGATEUR, cle)?.classe && !estParmi(cle, sauf),
};

export { STOCKAGE_LOCAL, BASE_DU_NAVIGATEUR, peutCiterUnEleve, estParmi, ClesDuNavigateur, ClesDeLaClasse };

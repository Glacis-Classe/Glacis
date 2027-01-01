/* Résultats ↔ classeur Excel : la lecture. Quand le classeur a été modifié (Excel, OnlyOffice, LibreOffice), les cases
   changées depuis la dernière écriture de Glacis reviennent dans les résultats ; une case vidée n'efface rien ; ce que Glacis
   ne prend pas est rendu au bilan, pour être vérifié.
   Couche : fonctions (resultats/), partie de `ResultatsExcel` (resultats-excel.js, `declarerPartie`). Emploie coeur/
     (xlsx-lecture, messages), eleves/ (la liste de la classe), resultats.js (la grille), resultats-excel-cases.js (lire les
     feuilles), resultats-excel-trace.js et resultats-excel-fusion.js (décider).
   Données : lit un classeur ; met à jour compétences, évaluations, appréciations et suivi du classeur de
     resultats/resultats.json par Resultats.enregistrer ; ne touche pas au dossier de la classe (c'est resultats-excel.js qui
     lit et écrit le fichier lié).
   Accroches : ajoute `importer` (appelé par la fenêtre « Excel », le retour dans l'appli et la minuterie) et `appliquer` à
     ResultatsExcel.
   Pourquoi ainsi : un classeur illisible, une vieille copie ou une case vidée ne doivent jamais coûter une note. Un classeur
     qu'on ne comprend pas n'est donc ni repris, ni remplacé (ClasseurIllisible dit la cause et le geste). */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { lireXlsx } from "../coeur/xlsx-lecture.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { lettreDuDecoupage } from "./decoupages.js";
import {
  ligneDansLaTrace,
  repereSansPrenom,
  saisiesNonCorrigees,
  saisiesNonEffacees,
  saisiesReunies,
} from "./resultats-excel-a-verifier.js";
import {
  casesDuClasseur,
  codesDesCompetences,
  feuilleEnDefaut,
  feuillesSansLignesVides,
} from "./resultats-excel-cases.js";
import { contenuDeGlacis } from "./resultats-excel-contenu.js";
import { memoireDuClasseur, POURQUOI, sortDeLaCase } from "./resultats-excel-fusion.js";
import {
  copieDeCetteMarque,
  jetonDeLaValeur,
  jetonDuRepere,
  noterLaCase,
  retenirLaCopie,
  suiviDuClasseur,
  traceDuClasseur,
} from "./resultats-excel-trace.js";
import { ResultatsExcel, saisiesEncoreAVerifier } from "./resultats-excel.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats-excel.js").ResultatsExcelComplet} ResultatsExcelComplet */
/** @typedef {import("./resultats-excel-a-verifier.js").SaisieAVerifier} SaisieAVerifier */
/** @typedef {import("./resultats-excel-contenu.js").CaseDeGlacis} CaseDeGlacis */
/** @typedef {import("./resultats-excel-fusion.js").CaseLue} CaseLue */
/** @typedef {import("./resultats-excel-fusion.js").DecisionPourLaCase} DecisionPourLaCase */
/** @typedef {import("./resultats-excel-fusion.js").MemoireDuClasseur} MemoireDuClasseur */
/** @typedef {import("./resultats-excel-trace.js").CopieSuivie} CopieSuivie */
/** @typedef {import("./resultats-excel-trace.js").FeuillesLues} FeuillesLues */
/** @typedef {import("./resultats-excel-trace.js").TraceDuClasseur} TraceDuClasseur */
/** Ce que la lecture d'un classeur a changé (`cases`, `appr`, `comps` : des nombres ; `nouv` : les compétences créées), les
 *  cases vidées dans Excel et les cases plus récentes dans Glacis (gardées toutes les deux), ce que Glacis n'a pas pris, les cases
 *  où l'enseignant vient de taper autre chose (`corrigees` ; `refusee` : Glacis n'a pas pris cette valeur-là non plus, ou pas en entier), et combien de saisies s'ajoutent à la
 *  liste à vérifier (`nouvelles` ; classeur lié seulement). @typedef {{cases: number, comps: number, nouv: number, appr: number, vides: CaseLue[], gardees: number,
 *    refusees: SaisieAVerifier[], corrigees: {cible: string, refusee?: boolean}[], nouvelles: number, trace: TraceDuClasseur | null,
 *    memoire: MemoireDuClasseur | null}} BilanDeLecture */
/** Ce qu'a donné une case du classeur : la valeur prise dans Glacis, les saisies à vérifier, et si la sienne en est une.
 *  @typedef {{prise?: string, saisies: SaisieAVerifier[], refusee?: boolean}} SuiteDUneCase */
/** Ce qu'il faut pour comparer un classeur à Glacis : `copie`, ce que Glacis en a déjà lu, et `memoire`, qui en juge (null : pas de
 *  trace vérifiée) ; `contenu`, ce que Glacis contient. @typedef {{cle: string, copie: CopieSuivie | null,
 *    memoire: MemoireDuClasseur | null, contenu: Map<string, CaseDeGlacis>, aLaMain: boolean, quand: number}} Comparaison */
/** Ce que ces membres ajoutent à ResultatsExcel (voir resultats-excel.js). @typedef {{
 *    appliquer: (feuilles: FeuillesLues, options?: {aLaMain?: boolean, quand?: number}) => BilanDeLecture,
 *    importer: (fichier: File, auto: boolean) => Promise<BilanDeLecture | null>}} MembresDeLaLecture */

/** Un classeur que Glacis ne peut pas lire : la cause (le message) et ce que l'enseignant peut faire (`geste`). */
class ClasseurIllisible extends Error {
  /** @param {string} cause telle qu'on la lit après « Le classeur Excel des résultats ne se lit pas : » @param {string} geste */
  constructor(cause, geste) {
    super(cause);
    this.geste = geste;
  }
}
/** Le geste qui répare presque toujours, et celui qui repart de ce que Glacis contient. */
const GESTE_REENREGISTRER = "Si cela dure, ouvrez-le dans Excel et enregistrez-le à nouveau, au format .xlsx.",
  GESTE_REPARTIR = "Pour repartir d'un classeur neuf : bouton « Excel » des Résultats, « Réécrire depuis Glacis ».";
/** Les premiers octets d'un classeur chiffré par un mot de passe, ou enregistré dans l'ancien format .xls. */
const DEBUT_CHIFFRE_OU_ANCIEN = "d0cf11e0";

/** Les feuilles d'un fichier .xlsx, ou une erreur ClasseurIllisible qui dit la cause. @param {File} fichier
 *  @returns {Promise<FeuillesLues>} */
async function feuillesDuFichier(fichier) {
  let octets;
  try {
    octets = await fichier.arrayBuffer();
  } catch {
    throw new ClasseurIllisible("un autre logiciel le garde fermé", "Fermez-le dans Excel.");
  }
  if (!octets.byteLength) throw new ClasseurIllisible("il est vide", GESTE_REPARTIR);
  const debut = [...new Uint8Array(octets.slice(0, 4))].map(octet => octet.toString(16).padStart(2, "0")).join("");
  if (debut === DEBUT_CHIFFRE_OU_ANCIEN)
    throw new ClasseurIllisible(
      "il est protégé par un mot de passe, ou enregistré dans l'ancien format .xls",
      "Dans Excel, enregistrez-le sans mot de passe, au format .xlsx."
    );
  let feuilles;
  try {
    feuilles = feuillesSansLignesVides(/** @type {FeuillesLues} */ (await lireXlsx(octets)));
  } catch {
    throw new ClasseurIllisible(
      "il est incomplet ou abîmé (peut-être une copie pas encore finie)",
      GESTE_REENREGISTRER
    );
  }
  const defaut = feuilleEnDefaut(feuilles);
  if (defaut) throw new ClasseurIllisible(defaut, "Annulez ce changement dans Excel, puis enregistrez.");
  return feuilles;
}
/** Une panne que rien n'avait prévue : notée, et dite comme un classeur qui ne se lit pas, pour que l'enseignant puisse en sortir.
 *  @param {unknown} erreur */
function lectureEnPanne(erreur) {
  JournalErreurs.rattrapee(erreur, "résultats : lecture du classeur Excel");
  return new ClasseurIllisible("quelque chose y empêche Glacis de le comprendre", GESTE_REPARTIR);
}
/** Refuse un classeur lié qui n'est pas celui de cette grille : pas de trace qu'on puisse vérifier, et pas une compétence en
 *  commun (résultats remis à zéro, classeur d'une autre classe). L'écraser perdrait tout ce qu'il contient.
 *  @param {FeuillesLues} feuilles */
function refuserUnAutreClasseur(feuilles) {
  const donnees = Resultats.donnees(),
    codes = codesDesCompetences(feuilles);
  if (!codes.length || traceDuClasseur(feuilles, suiviDuClasseur(donnees).cle)?.verifiee) return;
  if (donnees.competences.some(competence => codes.includes(competence.id))) return;
  throw new ClasseurIllisible("aucune de ses compétences n'est dans Glacis", GESTE_REPARTIR);
}

/** Une case que Glacis n'a pas prise, telle qu'on la montre à l'enseignant. @param {CaseLue} caseLue
 *  @param {CaseDeGlacis | undefined} caseDeGlacis @param {string} pourquoi @returns {SaisieAVerifier} */
function saisieDeLaCase(caseLue, caseDeGlacis, pourquoi) {
  const { repere, cible, eleve, lieu, valeur, vue } = caseLue,
    decoupage = /^appr\|([PTS])/.exec(cible || "")?.[1];
  return {
    ...(decoupage && { decoupage }),
    eleve,
    lieu: caseDeGlacis?.lieu || lieu,
    excel: vue,
    glacis: caseDeGlacis?.vue || "",
    pourquoi,
    dansLaClasse: eleves().includes(eleve),
    repere: repereSansPrenom(caseLue),
    empreinte: jetonDeLaValeur(suiviDuClasseur(Resultats.donnees()).cle, repere, valeur),
  };
}

/** Prend dans Glacis la valeur d'une case ; rend aussi les saisies à vérifier que cela laisse : le texte entier s'il a fallu le couper, et
 *  la valeur remplacée quand la case revient à une plus ancienne (`pourquoi`). @param {CaseLue} caseLue @param {CaseDeGlacis} caseDeGlacis
 *  @param {string} pourquoi @returns {SuiteDUneCase} */
function prendreLaCase(caseLue, caseDeGlacis, pourquoi) {
  const { valeur, vue, coupee } = caseLue,
    remplacee = { ...caseLue, valeur: caseDeGlacis.valeur, vue: caseDeGlacis.vue },
    prise = coupee ?? valeur;
  caseDeGlacis.poser(prise);
  Object.assign(caseDeGlacis, { valeur: prise, vue: coupee ?? vue });
  const saisies = [];
  if (coupee) saisies.push(saisieDeLaCase(caseLue, caseDeGlacis, POURQUOI.coupee));
  if (pourquoi) saisies.push(saisieDeLaCase(remplacee, caseDeGlacis, pourquoi));
  return { prise, saisies, refusee: !!coupee };
}
/** Fait ce qui est décidé pour une case : la prendre dans Glacis, ou la noter au bilan.
 *  @param {BilanDeLecture} bilan @param {CaseLue} caseLue @param {CaseDeGlacis | undefined} caseDeGlacis
 *  @param {DecisionPourLaCase} decision @returns {SuiteDUneCase} */
function suivreLaDecision(bilan, caseLue, caseDeGlacis, { sort, pourquoi }) {
  if (sort === "vide") bilan.vides.push(caseLue);
  if (sort === "garder" && caseLue.valeur && !caseLue.refus) bilan.gardees++;
  if (sort === "refuser") return { saisies: [saisieDeLaCase(caseLue, caseDeGlacis, pourquoi)], refusee: true };
  if (sort !== "prendre" || !caseDeGlacis) return { saisies: [] };
  bilan[caseDeGlacis.genre]++;
  return prendreLaCase(caseLue, caseDeGlacis, pourquoi);
}

/** Compare toutes les cases du classeur à Glacis, et note dans la copie suivie ce qu'elles viennent d'apprendre. Rend vrai si la copie en a
 *  retenu quelque chose. @param {BilanDeLecture} bilan @param {CaseLue[]} cases @param {Comparaison} comparaison */
function comparerLesCases(bilan, cases, { cle, copie, memoire, contenu, aLaMain, quand }) {
  /** @type {(() => boolean)[]} */
  const aNoter = [];
  for (const caseLue of cases) {
    const caseDeGlacis = contenu.get(caseLue.cible ?? caseLue.repere),
      actuelle = caseDeGlacis?.valeur || "",
      decision = sortDeLaCase(caseLue, actuelle, memoire, aLaMain),
      { prise, saisies, refusee } = suivreLaDecision(bilan, caseLue, caseDeGlacis, decision);
    bilan.refusees.push(...saisies);
    /* un classeur choisi à la main n'apprend rien sur le classeur lié, même s'il en est une copie */
    if (!copie || !memoire || aLaMain) continue;
    if (memoire.estCorrigee(caseLue)) bilan.corrigees.push({ cible: caseLue.cible ?? caseLue.repere, refusee });
    /* les deux côtés disent la même chose sans s'être rien pris : c'est de là que partira le prochain changement */
    const dAccord = decision.sort === "pareil" && quand >= copie.quand && !memoire.montrait(caseLue, actuelle);
    aNoter.push(() => noterLaCase(cle, copie, caseLue, { prise: dAccord ? actuelle : prise, refusee }));
  }
  /* noté à la fin : chaque case est comparée à ce que ce classeur disait avant cette lecture */
  return aNoter.map(noter => noter()).some(Boolean);
}

/** Met à jour la liste des saisies à vérifier après la lecture du classeur lié : sans les lignes que l'enseignant y a effacées ni celles
 *  qu'il a corrigées dans leur case, avec ce que Glacis vient de refuser. @param {File} fichier
 *  @param {FeuillesLues} feuilles @param {BilanDeLecture} bilan */
function rangerLesRefus(fichier, feuilles, bilan) {
  const donnees = Resultats.donnees(),
    suivi = suiviDuClasseur(donnees),
    trace = bilan.trace?.verifiee ? bilan.trace : null,
    vieilleCopie = !!trace && ResultatsExcel.estUneVieilleCopie(fichier, trace.marque);
  /* dans une vieille copie, une autre valeur refusée n'est pas une correction : les deux sont à vérifier */
  const corrigees = bilan.corrigees.filter(({ refusee }) => !refusee || !vieilleCopie).map(({ cible }) => cible);
  /** De quoi reconnaître la ligne de cette saisie dans ce classeur ; null s'il a été écrit sans elle. @param {SaisieAVerifier} saisie */
  const chercheurDeSaLigne = saisie => {
    const { repere } = ligneDansLaTrace(saisie),
      recue = trace?.valeurs.get(jetonDuRepere(suivi.cle, repere));
    return recue ? (/** @type {string} */ ligne) => jetonDeLaValeur(suivi.cle, repere, ligne) === recue : null;
  };
  /* une saisie que ce classeur a contenue : dans sa feuille « À vérifier », ou dans une de ses cases */
  const contenue = (/** @type {SaisieAVerifier} */ saisie) =>
    !!chercheurDeSaLigne(saisie) || !!bilan.memoire?.connait(saisie.empreinte || "");
  const connues = saisiesNonEffacees(
      saisiesNonCorrigees(suivi.aVerifier, new Set(corrigees), contenue, lettreDuDecoupage(donnees)),
      feuilles,
      chercheurDeSaLigne
    ),
    reunies = saisiesReunies(connues, bilan.refusees);
  suivi.aVerifier = saisiesEncoreAVerifier(donnees, reunies);
  bilan.nouvelles = reunies.length - connues.length;
}

/** @type {MembresDeLaLecture & ThisType<ResultatsExcelComplet>} */
const membresDeLaLecture = {
  /** Fusionne les feuilles d'un classeur dans les résultats (la copie de travail, sans l'enregistrer) ; rend le bilan.
   *  `aLaMain` : l'enseignant a choisi ce fichier lui-même ; `quand` : la date du fichier. */
  appliquer(feuilles, { aLaMain = false, quand = Date.now() } = {}) {
    const donnees = Resultats.donnees(),
      listeEleves = eleves(),
      suivi = suiviDuClasseur(donnees),
      { cle } = suivi,
      trace = traceDuClasseur(feuilles, cle),
      copie = trace?.verifiee ? copieDeCetteMarque(suivi, trace.marque) : null,
      memoire = trace && copie && memoireDuClasseur(cle, trace, copie, quand),
      nombreDeCompetences = donnees.competences.length;
    const cases = casesDuClasseur(feuilles, {
      resultats: Resultats,
      donnees,
      listeEleves,
      sigles: trace?.sigles || new Map(),
      colonneConnue: colonne => copie?.colonnes[jetonDuRepere(cle, colonne)],
      noterLaColonne: (colonne, id) => copie && (copie.colonnes[jetonDuRepere(cle, colonne)] = id),
    });
    const contenu = contenuDeGlacis(Resultats, donnees, listeEleves),
      nouv = donnees.competences.length - nombreDeCompetences;
    /** @type {BilanDeLecture} */
    const bilan = {
      ...{ cases: 0, comps: 0, nouv, appr: 0, vides: [], gardees: 0, refusees: [] },
      ...{ corrigees: [], nouvelles: 0, trace, memoire },
    };
    const retenu = comparerLesCases(bilan, cases, { cle, copie, memoire, contenu, aLaMain, quand });
    if (copie && (retenu || nouv)) {
      if (!aLaMain) copie.quand = Math.max(copie.quand, quand);
      retenirLaCopie(suivi, copie);
    }
    return bilan;
  },
  /** Lit un fichier .xlsx et fusionne son contenu dans les résultats ; rend le bilan, ou null si le fichier ne se lit pas
   *  (rien n'est alors changé). `auto` : c'est le classeur lié, relu tout seul. */
  async importer(fichier, auto) {
    const suiviAvant = JSON.stringify(Resultats.donnees().suiviDuClasseur);
    let feuilles, bilan;
    try {
      feuilles = await feuillesDuFichier(fichier);
      if (auto) refuserUnAutreClasseur(feuilles);
      bilan = this.appliquer(feuilles, { aLaMain: !auto, quand: fichier.lastModified });
    } catch (erreur) {
      const { message, geste } = erreur instanceof ClasseurIllisible ? erreur : lectureEnPanne(erreur);
      if (auto) this.signalerIllisible(message, geste);
      else toast(`Classeur non lu : ${message}. ${geste}`, "warn", 9000);
      return null;
    }
    if (auto) rangerLesRefus(fichier, feuilles, bilan);
    const repris = !!(bilan.cases + bilan.comps + bilan.nouv + bilan.appr),
      suiviChange = JSON.stringify(Resultats.donnees().suiviDuClasseur) !== suiviAvant;
    if (repris || suiviChange) Resultats.enregistrer(structuredClone(Resultats.donnees()));
    if (repris) Resultats.rendre(); // l'onglet, avec les résultats relus
    if (auto) this.apresLecture(fichier, bilan);
    return bilan;
  },
};

ResultatsExcel.declarerPartie(membresDeLaLecture);

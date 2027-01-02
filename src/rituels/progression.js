/* Rituels : période proposée, objectif enseigné et aides sont indépendants.
   Couche : fonctions (rituels/).
   Données : lit et écrit prefs.rituels.progression (par niveau : période, objectifs enseignés, bilans, tables, par ritPrefs et ritRegler) ; lit le calendrier de la classe (Store « cal ») pour la période conseillée.
   Accroches : écoute « profils:quitte » (sauvegarde la progression du profil qu'on quitte).
   Pourquoi ainsi : Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */
import { Crochets } from "../coeur/crochets.js";
import { esc } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { Rituels } from "./onglet-rituels.js";
import { RIT_ANNEE, RIT_CALCULS, RIT_PROBLEMES } from "./progression-banque.js";
import {
  egTrou,
  nombreALaFrancaise,
  representationsConseillees,
  ritNiveau,
  ritPalier,
} from "./rituels-multi-niveaux.js";
import { alea, choix, ritPrefs, ritRegler } from "./rituels.js";

/** @typedef {import("./calculs-cp-bo.js").CarteDeCalcul} CarteDeCalcul */
/** @typedef {import("./calculs-cp-bo.js").ContexteDeCalcul} ContexteDeCalcul */
/** @typedef {import("./calculs-cp-bo.js").ObjectifDeCalcul} ObjectifDeCalcul */
/** @typedef {import("./progression-banque.js").AnneeDeProgression} AnneeDeProgression */
/** @typedef {import("./progression-banque.js").DomaineDeProgression} DomaineDeProgression */
/** @typedef {import("./rituel-fluence.js").SerieDeFluence} SerieDeFluence */
/** Le bilan collectif d'un objectif : son état (« reprendre », « consolider »…), sa date et sa période.
 *  @typedef {{etat: string, date: string, periode: number}} BilanDeLObjectif */
/** La configuration de progression d'un niveau : mode, objectifs enseignés, bilans, tables, période (fixée ou non), limite
 *  des nombres, choix de l'objectif par domaine, format du calcul et tâche de fluence.
 *  @typedef {{mode: string, objectifs: Record<string, string>, enseignes: Record<string, boolean>,
 *    bilans: Record<string, BilanDeLObjectif>, tables: number[], periode: number, periodeFixe?: boolean,
 *    limite?: number|string, choix?: Record<string, string>, objectifsParPeriode?: Record<string, Record<string, string>>,
 *    calcFormat?: string, fluTache?: string, explorerVue?: string, procedure?: string, fluDuree?: number}} ConfigDeProgression */
/** Ce que la progression offre : ses propres membres ; ceux que la fiche et les contrôles (progression-fiche.js :
 *  selectObjectif, brancherObjectif, controles, fiche, brancherFiche, anciennesSeries, vide) ajoutent par declarerPartie
 *  y sont déclarés aussi.
 *  @typedef {{declarerPartie: (partie: object) => void, retablir: (etat: EtatDe<MembresDeProgression>) => void,
 *    actif: ?string, initialise: boolean, limiteActive?: ?number, periodeCalendrier: () => number,
 *    config: (niveau?: string) => ConfigDeProgression,
 *    modifier: (modification: (config: ConfigDeProgression) => void) => void, limite: () => ?number,
 *    nombresDe: (texte: string|number|null|undefined) => number[],
 *    respecte: (...textes: Array<string|number|null|undefined>) => boolean, annee: () => AnneeDeProgression,
 *    periode: () => number, ids: (domaine: string) => string[],
 *    catalogue: (domaine: string) => Record<string, {nom: string, pre: string, conseil?: string}>,
 *    objectif: (domaine: string) => string, contexte: () => ContexteDeCalcul,
 *    sousLimite: <T>(generation: () => T) => T, choixDeLaPortee: (id: string, config: ConfigDeProgression) => string,
 *    scope: (id: string) => string, enseignements: (domaine: string) => string[],
 *    candidats: (domaine: string) => string[], sauvegarder: () => void, appliquer: () => void,
 *    periodeChanger: (periode: number|string) => void}
 *    & import("./progression-fiche.js").MembresDeLaFiche} MembresDeProgression */

/** Les rituels de mathématiques (ceux qui ont une progression et une limite des nombres). */
const RIT_MATHS = ["calcul", "pb", "fluence", "flash", "nombre", "fleur"];
/** L'ordre de reprise des objectifs selon leur bilan collectif : « à reprendre » d'abord, puis « à consolider », puis le reste. */
const RANG_DES_ETATS = /** @type {Record<string, number>} */ ({ reprendre: 0, consolider: 1 });
/** La progression des rituels : période, objectifs enseignés, bilans collectifs, tables et aides, indépendants les uns des autres. */
const RitProgression = /** @type {MembresDeProgression & ThisType<MembresDeProgression>} */ ({
  /** La fiche et les contrôles (progression-fiche.js) ajoutent leurs membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`RitProgression.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeProgression>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  actif: null,
  initialise: false,
  /* La période n'est plus choisie à l'écran : elle suit le calendrier (période scolaire en cours) et sert de conseil
     (objectifs conseillés, nombres proposés). Elle reste réglable par programme (séances enregistrées, tests) : periodeFixe. */
  /** La période scolaire en cours d'après le calendrier de la classe (de 1 à 5). */
  periodeCalendrier() {
    try {
      const vacances = /** @type {Array<{nom: string, debut: string}>} */ (Store.get("cal").vacances || [])
          .filter(vacances => !/pont|été/i.test(vacances.nom))
          .sort((premiere, seconde) => (premiere.debut < seconde.debut ? -1 : 1)),
        j = texteDeLaDate(maintenant());
      return Math.max(1, Math.min(5, 1 + vacances.filter(vacance => vacance.debut <= j).length));
    } catch {
      return 1;
    }
  },
  /** La configuration de progression d'un niveau : mode, objectifs, tables, période (celle du calendrier si elle
   *  n'est pas fixée). @param {string} [n] le niveau, par défaut celui des rituels */
  config(n = ritNiveau()) {
    const reglages = ritPrefs().progression?.[n] || /** @type {Partial<ConfigDeProgression>} */ ({});
    return {
      mode: "entrainer",
      objectifs: {},
      enseignes: {},
      bilans: {},
      tables: [2, 5, 10],
      ...reglages,
      periode: reglages.periodeFixe
        ? Math.max(1, Math.min(5, +(/** @type {number} */ (reglages.periode)) || 1))
        : this.periodeCalendrier(),
    };
  },
  /** Modifie la configuration de progression du niveau (la fonction reçoit la configuration) et l'enregistre.
   *  @param {(config: ConfigDeProgression) => void} modification */
  modifier(modification) {
    const n = ritNiveau();
    ritRegler(prefs => {
      prefs.progression = { ...(prefs.progression || {}) };
      const config = structuredClone(this.config(n)),
        periodeAvant = config.periode;
      modification(config);
      if (config.periode !== periodeAvant) config.periodeFixe = true;
      if (!config.periodeFixe) delete (/** @type {Partial<ConfigDeProgression>} */ (config).periode);
      prefs.progression[n] = config;
    });
  },
  /* limite des nombres (calcul mental, fluence, problèmes, nombre proposé) : vide = conseil de la période */
  limite() {
    const limite = +(/** @type {number|string} */ (this.config().limite));
    return Number.isFinite(limite) && limite >= 5 ? Math.floor(limite) : null;
  },
  /** Les nombres écrits dans un texte (pour vérifier qu'ils respectent la limite). @param {string|number|null|undefined} x */
  nombresDe(x) {
    return (
      String(x ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/(\d)\s(?=\d{3}\b)/g, "$1")
        .match(/\d+(?:[.,]\d+)?/g)
        ?.map(texte => +texte.replace(",", ".")) || []
    );
  },
  /** Dit si les nombres de ces textes respectent la limite choisie (toujours vrai sans limite). @param {...(string|number|null|undefined)} textes */
  respecte(...textes) {
    const limite = this.limiteActive;
    return !limite || textes.every(texte => this.nombresDe(texte).every(nombre => nombre <= limite));
  },
  /** La progression proposée au niveau des rituels (celle du CP si le niveau n'en a pas). */
  annee() {
    return RIT_ANNEE[ritNiveau()] || RIT_ANNEE.CP;
  },
  /** La période de la progression (celle du calendrier si elle n'est pas fixée). */
  periode() {
    return this.config().periode;
  },
  /** Tous les objectifs proposés dans l'année pour un domaine. @param {string} domaine « calcul » ou « problemes » */
  ids(domaine) {
    return [...new Set(this.annee()[/** @type {DomaineDeProgression} */ (domaine)].flat())];
  },
  /** La banque d'objectifs d'un domaine. @param {string} domaine « calcul » ou « problemes » */
  catalogue(domaine) {
    return domaine === "calcul" ? RIT_CALCULS : RIT_PROBLEMES;
  },
  /* un seul objectif choisi par domaine (plus d'objectif différent selon la période) ; ancien choix par période en repli */
  /** L'objectif choisi pour un domaine (celui de la période par défaut). @param {string} domaine « calcul » ou « problemes » */
  objectif(domaine) {
    const config = this.config(),
      ids = this.ids(domaine),
      id = /** @type {string} */ (config.choix?.[domaine] ?? config.objectifsParPeriode?.[config.periode]?.[domaine]);
    return ids.includes(id) ? id : this.annee()[/** @type {DomaineDeProgression} */ (domaine)][config.periode - 1][0];
  },
  /** Le contexte de la période : niveau, nombres maximum, tables, aide. @returns {ContexteDeCalcul} */
  contexte() {
    const config = this.config(),
      annee = this.annee(),
      limite = this.limiteActive,
      max = limite || annee.n[config.periode - 1];
    return {
      niveau: ritNiveau(),
      periode: config.periode,
      max,
      pbMax: limite || annee.pb[config.periode - 1],
      limite,
      tables: config.tables?.length ? config.tables : [2],
      aide: ritPalier() === "etaye",
    };
  },
  /* génère sous la limite choisie : plusieurs essais, puis le dernier tirage */
  /** Lance une génération sous la limite choisie, puis rend l'ancienne limite. @template T @param {() => T} generation @returns {T} */
  sousLimite(generation) {
    const avant = this.limiteActive;
    this.limiteActive = this.limite();
    try {
      return generation();
    } finally {
      this.limiteActive = avant;
    }
  },
  /** La part de la clé de scope() qui vient du choix de l'enseignant : l'objectif du calcul ou des problèmes, ou la tâche de
   *  fluence (avec l'objectif du calcul pour les procédures) ; rien pour les autres rituels.
   *  @param {string} id @param {ConfigDeProgression} config */
  choixDeLaPortee(id, config) {
    if (id === "calcul") return this.objectif("calcul");
    if (id === "pb") return this.objectif("problemes");
    if (id !== "fluence") return "";
    return (config.fluTache || "addition") + (config.fluTache === "procedure" ? "|" + this.objectif("calcul") : "");
  },
  /** La clé qui change quand la progression d'un rituel change (pour renouveler la série gardée). @param {string} id */
  scope(id) {
    const config = this.config(),
      pratique = ["calcul", "pb"].includes(id),
      choix = this.choixDeLaPortee(id, config);
    return RIT_MATHS.includes(id)
      ? [
          config.periode + (["calcul", "pb", "fluence"].includes(id) && this.limite() ? "≤" + this.limite() : ""),
          pratique ? config.mode : "",
          choix,
          ["calcul", "fluence"].includes(id) ? config.tables.join(",") : "",
          pratique && config.mode === "revoir"
            ? Object.keys(config.enseignes)
                .filter(cle => config.enseignes[cle])
                .sort()
                .join(",")
            : "",
        ].join("|")
      : "";
  },
  /** Les objectifs que la classe a enseignés dans un domaine. @param {string} domaine « calcul » ou « problemes » */
  enseignements(domaine) {
    const config = this.config();
    return this.ids(domaine).filter(id => config.enseignes[domaine + ":" + id]);
  },
  /** Les objectifs candidats pour un domaine : celui de la période, ou ceux à revoir (les plus fragiles d'abord). @param {string} domaine */
  candidats(domaine) {
    const config = this.config();
    if (config.mode !== "revoir") return [this.objectif(domaine)];
    return this.enseignements(domaine)
      .sort((idA, idB) => {
        const x = config.bilans[domaine + ":" + idA],
          y = config.bilans[domaine + ":" + idB],
          rang = (/** @type {BilanDeLObjectif|undefined} */ bilan) =>
            RANG_DES_ETATS[/** @type {string} */ (bilan?.etat)] ?? 2;
        return rang(x) - rang(y) || String(x?.date || "").localeCompare(y?.date || "");
      })
      .slice(0, 3);
  },
  /** Garde les réglages du rituel pour cette période de ce niveau. */
  sauvegarder() {
    if (!this.actif) return;
    ritRegler(prefs => {
      prefs.progressionReglages = {
        ...(prefs.progressionReglages || {}),
        [/** @type {string} */ (this.actif)]: {
          flash: structuredClone(prefs.flash),
          sourceDuNombre: prefs.sourceDuNombre,
          nombreChoisi: prefs.nombreChoisi,
          sourceDeLaFleur: prefs.sourceDeLaFleur,
          nombreChoisiPourLaFleur: prefs.nombreChoisiPourLaFleur,
          verifier: prefs.verifier,
        },
      };
    });
  },
  /** Applique les réglages gardés pour la période et le niveau actuels (en gardant ceux d'avant). */
  appliquer() {
    // les réglages sont gardés par couple « niveau | période »
    const cle = ritNiveau() + "|" + this.periode();
    if (this.actif === cle) return;
    // au premier passage, si une progression est déjà en place, on la garde telle quelle sans toucher aux réglages
    if (!this.initialise) {
      this.initialise = true;
      const prefs = ritPrefs();
      if (prefs.progressionActive === cle || prefs.progression?.[ritNiveau()]) {
        this.actif = cle;
        ritRegler(x => (x.progressionActive = cle));
        return;
      }
    }
    // garder les réglages de la période quittée avant d'appliquer ceux de la nouvelle
    this.sauvegarder();
    this.actif = cle;
    const contexte = this.contexte(),
      memorise = ritPrefs().progressionReglages?.[cle];
    ritRegler(prefs => {
      prefs.progressionActive = cle;
      // les réglages d'avant la progression ne sont gardés qu'une seule fois
      if (!prefs.progressionAvant)
        prefs.progressionAvant = {
          niveau: ritNiveau(),
          flash: structuredClone(prefs.flash),
          sourceDuNombre: prefs.sourceDuNombre,
          nombreChoisi: prefs.nombreChoisi,
          sourceDeLaFleur: prefs.sourceDeLaFleur,
          nombreChoisiPourLaFleur: prefs.nombreChoisiPourLaFleur,
        };
      // des réglages déjà gardés pour cette période sont remis ; sinon on part de nombres jusqu'au maximum conseillé, avec des représentations adaptées à leur taille
      if (memorise) {
        Object.assign(prefs, memorise);
        prefs.flash = { ...prefs.flash, ...memorise.flash };
      } else {
        prefs.flash = {
          ...prefs.flash,
          min: 0,
          max: contexte.max,
          representations: representationsConseillees(contexte.max),
        };
        prefs.sourceDuNombre = "auto";
        prefs.sourceDeLaFleur = "auto";
        prefs.nombreChoisi = "";
        prefs.nombreChoisiPourLaFleur = "";
        prefs.verifier = ["GS", "CP"].includes(contexte.niveau);
      }
    });
    // les tirages en cours sont oubliés : ils seront refaits avec les nouveaux réglages
    Rituels.oublierTirage("nombre");
    Rituels.oublierTirage("probleme");
    Rituels.oublierTirage("phaseDuProbleme");
  },
  /** Change la période de la progression et la fixe. @param {number|string} periode */
  periodeChanger(periode) {
    this.sauvegarder();
    this.modifier(config => (config.periode = +periode));
    this.actif = null;
    this.appliquer();
    Rituels.rendre();
  },
});

/** La carte de calcul prête à afficher : question (avec des jetons d'appui jusqu'à 20), réponse en gras, valeur.
 * @param {CarteDeCalcul} carte
 * @param {boolean} [appui=false] ajoute des jetons groupés par cinq
 * @returns {{question: string, reponse: string, explication: string}} */
function ritCarteCalcul(carte, appui = false) {
  const reponse = nombreALaFrancaise(carte.reponse),
    phraseReponse = carte.trou
      ? carte.question.replace("…", `<b>${reponse}</b>`)
      : `${carte.question} = <b>${reponse}</b>`;
  const trouve = carte.question.match(/^(\d+)\s*[+−]/),
    n = trouve ? +trouve[1] : null;
  const support =
    appui && n != null && n <= 20
      ? `<span class="progressionJetons" aria-label="${n} jetons groupés par cinq">${Array.from({ length: n }, (_, i) => `<i${i % 5 === 0 && i ? ' class="groupe"' : ""}></i>`).join("") || "0"}</span>`
      : "";
  return {
    question: (carte.trou ? carte.question : `${carte.question} = …`) + support,
    reponse: phraseReponse,
    explication: esc(carte.explication),
  };
}

/* Fluence : séries homogènes et repères rattachés à la tâche exacte. */
/** Le plus grand nombre des additions à trou : le maximum de la progression en GS et en CP jusqu'à la période 2, 20 sinon.
 *  @param {{niveau: string, periode: number, max: number}} contexte @returns {number} */
const limiteDesAdditions = contexte => {
  if (contexte.niveau === "GS") return contexte.max;
  return contexte.niveau === "CP" && contexte.periode <= 2 ? contexte.max : 20;
};
/** Une série de fluence : des égalités à trou d'une même tâche, sans doublon.
 * @param {string} tache "addition", "multiplication" ou "procedure"
 * @param {ContexteDeCalcul} contexte contexte de la progression
 * @param {number} [n] nombre d'égalités
 * @returns {SerieDeFluence}
 */
function ritSerieFluence(tache, contexte, n) {
  const nombreCartes = n || (ritPalier() === "etaye" ? 12 : 24),
    out = /** @type {SerieDeFluence} */ ([]),
    vus = new Set();
  let essais = 0;
  while (out.length < nombreCartes && essais++ < 400) {
    let x;
    if (tache === "addition") {
      const limite = limiteDesAdditions(contexte),
        nombre = alea(0, Math.min(10, limite)),
        autre = alea(0, Math.min(10, limite - nombre));
      x = egTrou(nombre, "+", autre, nombre + autre, alea(0, 2));
    } else if (tache === "multiplication") {
      const table = choix(contexte.tables),
        multiplicateur = alea(0, 10),
        position = multiplicateur === 0 ? 2 : alea(0, 2);
      x = egTrou(table, "×", multiplicateur, table * multiplicateur, position);
    } else break;
    if (vus.has(x.question)) continue;
    vus.add(x.question);
    out.push(x);
  }
  /* procédure travaillée : la même série complète que le calcul réfléchi (ritSerieCalculs) */
  if (tache === "procedure")
    return ritSerieCalculs([RitProgression.objectif("calcul")], contexte, nombreCartes).cartes.map(carte =>
      ritCarteCalcul(carte)
    );
  return ritCompleter(out, nombreCartes);
}

/* Nombre et fleur : même rituel, nombres et questions évoluant dans l'année. */

/* limite des nombres : générateurs de calcul, fluence et problèmes sous la limite choisie */
for (const defaut of Object.values(RIT_CALCULS)) {
  const generateur = defaut.generateur;
  /** Tire un exemple de cette procédure avec la limite du contexte.
   *  @this {ObjectifDeCalcul} @param {ContexteDeCalcul} contexte @returns {CarteDeCalcul} */
  defaut.generateur = function (contexte) {
    /** @type {CarteDeCalcul|undefined} */
    let x;
    for (let k = 0; k < 40; k++) {
      x = generateur.call(this, contexte);
      if (RitProgression.respecte(x.question, x.reponse)) return x;
    }
    return /** @type {CarteDeCalcul} */ (x);
  };
}

/* ---------- Série toujours complète. Trois règles, pour tous les niveaux :
   1. on tire d'abord des calculs différents avec les nombres demandés (« Nombres jusqu'à », sinon le conseil de la période) ;
   2. s'il y en a moins de 6 (ou moins que le nombre demandé), les nombres s'élargissent par seuils, sans dépasser la fin
      d'année du niveau, jusqu'à en avoir assez ; un objectif dont les nombres ne dépendent pas de la limite (compléter à
      100, multiplier par 25…) garde les siens ;
   3. quand l'objectif n'a pas assez de calculs différents (compléter à 5 : six calculs possibles), la série est complétée
      par des reprises, jamais deux fois de suite le même calcul.
   La série dit jusqu'où vont ses nombres (jusqua) et la limite demandée (limite) : l'écran prévient quand elle est dépassée. */
const RIT_SEUILS = [10, 20, 30, 50, 70, 100, 200, 300, 500, 700, 1000, 2000, 5000, 10000, 100000, 1000000];
/** Mélange une liste (copie mélangée au hasard). @template T @param {T[]} liste @returns {T[]} */
const ritMelanger = liste => {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = alea(0, i);
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
};
/** Complète une série trop courte par des reprises de ses propres éléments (jamais deux fois de suite le même).
 *  @template {{question: string}} Carte @param {Carte[]} serie @param {number} nombreCartes @returns {Carte[]} */
function ritCompleter(serie, nombreCartes) {
  const base = [...serie],
    out = base.slice(0, nombreCartes);
  while (out.length < nombreCartes && base.length) {
    const tour = ritMelanger(base);
    if (tour.length > 1 && tour[0].question === out.at(-1)?.question) [tour[0], tour[1]] = [tour[1], tour[0]];
    for (const carte of tour) {
      if (out.length >= nombreCartes) break;
      out.push({ ...carte });
    }
  }
  return out;
}
/** Une série de calculs pour des objectifs, dans les nombres de la période.
 * @param {string[]} ids objectifs de calcul
 * @param {ContexteDeCalcul} contexte contexte de la progression
 * @param {number} nombreCartes nombre de cartes
 * @returns {{cartes: CarteDeCalcul[], exemple: CarteDeCalcul, jusqua: number, limite: ?number|undefined}} la série, son exemple et la limite des nombres
 */
function ritSerieCalculs(ids, contexte, nombreCartes) {
  const progression = RitProgression,
    lim = progression.limiteActive,
    fin = Math.max(contexte.max, (RIT_ANNEE[contexte.niveau] || RIT_ANNEE.CP).n[4]),
    besoin = Math.min(nombreCartes, 6);
  /* les calculs différents obtenus avec des nombres jusqu'à m ; strict : seulement ceux qui respectent m */
  const tirer = (/** @type {number} */ limite, /** @type {boolean} */ strict) => {
    const contexteTirage = { ...contexte, max: limite, limite: lim ? limite : contexte.limite },
      pool = new Map();
    progression.limiteActive = lim ? limite : null;
    for (let k = 0; k < 30 * nombreCartes && pool.size < nombreCartes; k++) {
      const id = choix(ids),
        x = RIT_CALCULS[id].generateur(contexteTirage);
      if (pool.has(x.question) || (strict && lim && !progression.respecte(x.question, x.reponse))) continue;
      pool.set(x.question, { ...x, objectif: id });
    }
    return { contexte: contexteTirage, pool: [...pool.values()] };
  };
  try {
    let tirage = /** @type {ReturnType<typeof tirer>} */ (/** @type {unknown} */ (null));
    for (const seuil of [contexte.max, ...RIT_SEUILS.filter(valeur => valeur > contexte.max && valeur <= fin)]) {
      const essai = tirer(seuil, true);
      if (!tirage || essai.pool.length > tirage.pool.length) tirage = essai;
      if (tirage.pool.length >= besoin) break;
    }
    if (!tirage.pool.length) tirage = tirer(contexte.max, false);
    progression.limiteActive = lim ? tirage.contexte.max : null;
    const cartes = ritCompleter(ritMelanger(tirage.pool), nombreCartes),
      exemple = RIT_CALCULS[
        ids.includes(progression.objectif("calcul")) ? progression.objectif("calcul") : ids[0]
      ].generateur(tirage.contexte);
    const jusqua = Math.max(
      0,
      ...cartes.flatMap(carte => [
        ...progression.nombresDe(carte.question),
        ...progression.nombresDe(String(carte.reponse)),
      ])
    );
    return { cartes, exemple: exemple, jusqua, limite: lim || null };
  } finally {
    progression.limiteActive = lim;
  }
}

/* le cours double change de niveau (journee/cours-double.js) : la progression du niveau quitté est enregistrée */
Crochets.sur("profils:quitte", () => {
  RitProgression.sauvegarder();
  RitProgression.retablir({ actif: null });
});

export { RIT_MATHS, RitProgression, ritCarteCalcul, ritSerieFluence, ritSerieCalculs };

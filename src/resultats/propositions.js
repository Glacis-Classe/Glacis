/* Résultats · propositions : les phrases d'ensemble d'un brouillon et les outils pour les écrire.
   - Tranches de réussite : chaque tranche a ses phrases d'ouverture (une discipline, la générale) et de fin (la générale).
   - Outils : choisir toujours la même phrase pour le même élève, écrire une liste, remplacer les repères {N}, {en}, {L}, {X}.
   Un brouillon s'écrit d'après la grille de l'élève pour la période du livret, dit sur quoi il s'appuie, et n'est jamais écrit dans
   le livret sans un clic. Son analyse est dans propositions-analyse.js ; le menu « Amorces », dans propositions-menu.js.
   Couche : fonctions (resultats/). Aucune dépendance.
   Données : aucune ; les phrases des tranches sont des textes acceptés par Franck VARAULT, à lui faire relire avant d'en changer un.
   Accroches : `Propositions` offre les outils de phrases (graine, pick, liste, tpl, remplir…) et reçoit l'analyse par
     `Propositions.declarerPartie` (propositions-analyse.js : `proposer`, `analyse`…).
   Pourquoi ainsi : la conclusion est réservée à l'appréciation générale : la même formule (« Bravo ! ») se répétait dans chaque
     discipline. Coupé en modules (plus de 700 lignes de code) : les textes, le choix, les points, l'analyse, le menu. */

/** Une tranche de réussite : ses phrases d'ouverture (discipline, générale) et de conclusion (générale). @typedef {(typeof TRANCHES)[number]} Tranche */
/** Ce que les phrases modèles remplacent : {N} le prénom, {en} « en français », {L} la liste, {X} le point cité, et
 *  `dit` (le prénom a déjà été dit). @typedef {{N?: string, en?: string, L?: string, X?: string, dit?: boolean}} ContexteDePhrase */

/* ---------- phrases des propositions ({N} : prénom, {en} : « en français ») ---------- */
/** tranches de réussite (en %) : chaque tranche a ses phrases d'ouverture et de conclusion */
const TRANCHES = [
  {
    min: 0,
    nom: "moins de 20 %",
    ouvD: [
      "La plupart des notions évaluées {en} sont encore à apprendre.",
      "{N} rencontre encore beaucoup de difficultés {en}.",
      "Les notions évaluées {en} sont à reprendre pas à pas.",
    ],
    ouvG: [
      "Une période difficile : la plupart des notions évaluées sont encore à apprendre.",
      "{N} rencontre encore beaucoup de difficultés dans le travail évalué.",
      "Les notions évaluées cette période sont à reprendre pas à pas.",
    ],
    finG: ["Un entrainement court et régulier aide à progresser.", "Chaque notion est à reprendre étape par étape."],
  },
  {
    min: 0.2,
    nom: "20 à 35 %",
    ouvD: [
      "Les apprentissages évalués {en} restent fragiles.",
      "{N} rencontre encore des difficultés {en}.",
      "Plusieurs notions évaluées {en} ne sont pas encore acquises.",
    ],
    ouvG: [
      "Une période difficile : les apprentissages évalués restent fragiles.",
      "{N} rencontre encore des difficultés dans une bonne partie du travail évalué.",
      "Plusieurs notions évaluées cette période ne sont pas encore acquises.",
    ],
    finG: [
      "S'entrainer un peu chaque jour aide à progresser.",
      "Reprendre une seule notion à la fois aide à progresser.",
    ],
  },
  {
    min: 0.35,
    nom: "35 à 50 %",
    ouvD: [
      "Les apprentissages {en} sont en cours ; ils restent fragiles.",
      "{N} réussit une partie du travail {en} ; beaucoup de notions restent à consolider.",
      "De premières réussites {en}, encore fragiles.",
    ],
    ouvG: [
      "Une partie des notions évaluées est acquise ; les autres sont à revoir.",
      "{N} réussit une partie du travail ; plusieurs notions restent à consolider.",
      "De premières réussites, à consolider.",
    ],
    finG: ["S'entrainer un peu, souvent, aide à retenir.", "Revoir une notion à la fois aide à la retenir."],
  },
  {
    min: 0.5,
    nom: "50 à 65 %",
    ouvD: [
      "Les apprentissages {en} sont en bonne voie.",
      "{N} réussit une bonne partie du travail {en} ; certaines notions restent à consolider.",
      "Des réussites {en}, et quelques points à revoir.",
    ],
    ouvG: [
      "Une période encourageante : les apprentissages sont en bonne voie.",
      "{N} réussit une bonne partie du travail ; quelques notions restent à consolider.",
      "Des réussites, avec quelques points à consolider.",
    ],
    finG: ["Il faut poursuivre dans cette voie.", "Il reste à s'entrainer régulièrement."],
  },
  {
    min: 0.65,
    nom: "65 à 80 %",
    ouvD: [
      "Les objectifs évalués {en} sont atteints dans l'ensemble.",
      "Bon travail {en} : ce qui a été évalué est réussi dans l'ensemble.",
      "{N} réussit bien {en}.",
    ],
    ouvG: [
      "Une bonne période : les objectifs évalués sont atteints dans l'ensemble.",
      "{N} a fait une bonne période.",
      "De bons résultats sur l'ensemble de la période.",
    ],
    finG: ["Il faut continuer ainsi.", "Il faut poursuivre sur cette lancée."],
  },
  {
    min: 0.8,
    nom: "80 à 90 %",
    ouvD: [
      "Très bon travail {en} : ce qui a été évalué est bien maitrisé.",
      "{N} réussit très bien {en}.",
      "Des acquis solides {en}.",
    ],
    ouvG: [
      "Une très bonne période : les acquis sont solides.",
      "{N} a fait une très bonne période.",
      "De très bons résultats sur l'ensemble de la période.",
    ],
    finG: [
      "Très bien, à poursuivre.",
      "Bravo !",
      "Bravo, il faut continuer ainsi.",
      "Félicitations pour ces résultats.",
    ],
  },
  {
    min: 0.9,
    nom: "90 % et plus",
    ouvD: [
      "Excellent travail {en} : les objectifs évalués sont dépassés.",
      "{N} réussit avec beaucoup d'aisance {en}.",
      "Très bons résultats {en}, au-delà de ce qui était demandé.",
    ],
    ouvG: [
      "Une excellente période : {N} réussit avec aisance ce qui a été évalué.",
      "Une très belle période, avec des résultats remarquables.",
      "De très beaux résultats sur l'ensemble de la période.",
    ],
    finG: ["Bravo, il faut continuer ainsi !", "Félicitations pour ces très beaux résultats."],
  },
];
/** La tranche de réussite d'un pourcentage (ses phrases d'ouverture et de conclusion). @param {number} pourcentage en % @returns {number} le rang de la tranche dans TRANCHES */
const tranche = pourcentage => {
  let k = 0;
  TRANCHES.forEach((palier, i) => {
    if (pourcentage + 1e-9 >= palier.min) k = i;
  });
  return k;
};

/** Les tranches (rangs de TRANCHES, de … à …) dont les phrases conviennent à chaque positionnement.
 *  @type {Record<string, [number, number]>} */
const TRANCHES_DU_POSITIONNEMENT = { NA: [0, 1], PA: [1, 3], A: [4, 5], D: [6, 6] };
/** La tranche dont viennent les phrases : celle de la réussite, ramenée à ce que dit le positionnement. « Dépassé » ne se
 *  dit donc que pour un D, « atteint » pour un A ou un D, quels que soient le modèle de notation et le choix de l'enseignant.
 *  @param {number} pourcentage la réussite, de 0 à 1 @param {string} position NA, PA, A ou D
 *  @returns {number} le rang de la tranche dans TRANCHES */
const trancheDesPhrases = (pourcentage, position) => {
  const [premiere, derniere] = TRANCHES_DU_POSITIONNEMENT[position];
  return Math.min(derniere, Math.max(premiere, tranche(pourcentage)));
};

/* ---------- PROPOSITIONS : les outils de phrases ; l'analyse s'y ajoute (propositions-analyse.js) ---------- */
/** Les propositions d'appréciations : un brouillon d'après la grille de l'élève, avec ce sur quoi il s'appuie. `Propositions.proposer(e, k, i)` le fabrique (propositions-analyse.js). */
const outilsDePropositions = {
  /** Une partie de Propositions écrite dans un autre module (resultats/propositions-analyse.js) y ajoute ses membres ;
   *  elle ne peut pas en remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Propositions.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Fabrique un nombre à partir d'un texte (même texte, même nombre) pour choisir toujours la même phrase.
   *  @param {string} texte
   *  @returns {number}
   */
  graine(texte) {
    let x = 7;
    for (const lettre of texte) x = (x * 31 + lettre.charCodeAt(0)) >>> 0;
    return x;
  },
  /** @template T @param {T[]} options @param {number} n @returns {T} */
  pick(options, n) {
    return options[((n % options.length) + options.length) % options.length];
  },
  /** @param {string[]} elements @returns {string} */
  liste(elements) {
    return elements.length < 2 ? elements.join("") : elements.slice(0, -1).join(", ") + " et " + elements.at(-1);
  },
  /** une phrase au hasard (stable), sans répéter le prénom
   *  @param {string[]} modeles
   *  @param {number} n
   *  @param {ContexteDePhrase} contexte
   *  @param {ContexteDePhrase} [extra]
   *  @returns {string}
   */
  tpl(modeles, n, contexte, extra = {}) {
    let candidats = contexte.dit ? modeles.filter(modele => !modele.includes("{N}")) : modeles;
    if (!candidats.length) candidats = modeles;
    const modele = this.pick(candidats, n);
    if (modele.includes("{N}")) contexte.dit = true;
    return this.remplir(modele, { ...contexte, ...extra });
  },
  /** L'évolution de la réussite en points (« +12 points »), ou « stable » sous 3 points.
   *  @param {number} x
   *  @returns {string}
   */
  evolTxt(x) {
    const points = Math.round(x * 100);
    if (Math.abs(points) < 3) return "stable";
    return `${points > 0 ? "+" : ""}${points} points`;
  },
  /** Remplace dans une phrase modèle les repères {N}, {en}, {L} et {X} par leurs valeurs, en une seule fois : ce qui est
   *  cité n'est jamais relu comme un repère.
   *  @param {string} modele
   *  @param {ContexteDePhrase} contexte
   *  @returns {string}
   */
  remplir(modele, contexte) {
    return modele.replace(
      /\{(N|en|L|X)\}/g,
      (_, repere) => contexte[/** @type {"N" | "en" | "L" | "X"} */ (repere)] || ""
    );
  },
  /** @param {number} x */
  virgule: x => (Math.round(x * 10) / 10).toString().replace(".", ","),
};

/** Propositions tout entier : ses outils (ce module) et l'analyse que propositions-analyse.js y ajoute.
 *  @typedef {typeof outilsDePropositions & import("./propositions-analyse.js").MembresDeLAnalyse} PropositionsComplet */
const Propositions = /** @type {PropositionsComplet} */ (outilsDePropositions);

export { TRANCHES, tranche, trancheDesPhrases, Propositions };

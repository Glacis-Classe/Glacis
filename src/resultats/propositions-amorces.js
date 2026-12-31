/* Résultats · propositions : les phrases d'ensemble. Pour l'appréciation générale : bilan selon la position (NA, PA, A, D),
   attitude, progrès, moments de l'année, suite. Pour une discipline : les phrases passe-partout, quand aucun thème ne convient.
   S'y ajoutent les phrases modèles du brouillon (PROPOS, avec leurs repères {N}, {en}, {L} et {X}), les mots de chaque discipline
   et de chaque langue vivante, et les écarts de réussite qui font parler d'une évolution. Les phrases qui parlent d'une notion
   sont dans propositions-themes-*.js.
   Couche : données pures (resultats/) : aucune dépendance. Lues par propositions-choix.js (les mots d'une discipline),
     propositions-menu.js (les amorces proposées dans le champ de chaque appréciation), propositions-analyse.js (le brouillon) et
     reglages-resultats.js (la liste des langues).
   Données : aucune ; des textes acceptés par Franck VARAULT, à lui faire relire avant d'en changer un.
   Accroches : aucune (des constantes exportées).
   Pourquoi ainsi : les textes d'un côté, la logique de l'autre. Formulations sans accord au masculin ni au féminin ; aucune ne juge
     l'effort, ne promet un progrès ni n'annonce une aide : la grille n'en dit rien. */

/** Une discipline dans une phrase ; la langue vivante a le nom de la langue réglée (LANGUES). @type {Record<string, string>} */
const DISC_EN = {
  francais: "en français",
  maths: "en mathématiques",
  qlm: "dans « Questionner le monde »",
  sciences: "en sciences",
  hg: "en histoire-géographie",
  emc: "en enseignement moral et civique",
  eps: "en EPS",
  arts: "en arts",
  evar: "en éducation à la vie affective",
  autre: "dans ce domaine",
};
/** Les disciplines qui se disent autrement en maternelle (« en langage »). @type {Record<string, string>} */
const DISC_EN_MATERNELLE = {
  francais: "en langage",
  qlm: "dans l'exploration du monde",
  eps: "dans les activités physiques",
  arts: "dans les activités artistiques",
};
/** Les langues vivantes de l'école primaire, au choix dans « Réglages des résultats » : leur nom, et la langue dans une phrase
 *  (« plusieurs » : la classe en apprend plusieurs, ou une langue qui n'est pas dans la liste).
 *  @type {Record<string, {nom: string, dansUnePhrase: string}>} */
const LANGUES = {
  anglais: { nom: "Anglais", dansUnePhrase: "en anglais" },
  allemand: { nom: "Allemand", dansUnePhrase: "en allemand" },
  arabe: { nom: "Arabe", dansUnePhrase: "en arabe" },
  chinois: { nom: "Chinois", dansUnePhrase: "en chinois" },
  espagnol: { nom: "Espagnol", dansUnePhrase: "en espagnol" },
  italien: { nom: "Italien", dansUnePhrase: "en italien" },
  portugais: { nom: "Portugais", dansUnePhrase: "en portugais" },
  russe: { nom: "Russe", dansUnePhrase: "en russe" },
  plusieurs: { nom: "Une autre langue, ou plusieurs", dansUnePhrase: "en langue vivante" },
};
/** Ce que dit chaque position. @type {Record<string, string>} */
const POS_NOM = { NA: "objectifs non atteints", PA: "partiellement atteints", A: "atteints", D: "dépassés" };

/** Les amorces de l'appréciation générale. L'attitude, les progrès et les moments de l'année ne viennent jamais du brouillon :
 *  la grille n'en dit rien, c'est à l'enseignant de les choisir.
 *  @type {{bilan: Record<string, string[]>, attitudePlus: string[], attitudeMoins: string[], progres: string[],
 *  moments: Array<{quand: string, phrases: string[]}>, suite: string[]}} */
const AMORCES_G = {
  bilan: {
    NA: [
      "Une période difficile : la plupart des notions évaluées sont encore à apprendre.",
      "Les apprentissages évalués restent fragiles ; ils sont à reprendre pas à pas.",
      "{N} rencontre encore des difficultés dans une grande partie du travail évalué.",
    ],
    PA: [
      "Une période d'apprentissages en cours : une partie des objectifs est atteinte.",
      "Des réussites, et des points encore à consolider.",
      "{N} réussit une partie du travail évalué ; le reste est à consolider.",
    ],
    A: [
      "Une bonne période : les objectifs évalués sont atteints.",
      "De bons résultats dans l'ensemble des matières évaluées.",
      "{N} réussit l'essentiel du travail évalué.",
    ],
    D: [
      "Une excellente période : les objectifs évalués sont dépassés.",
      "De très beaux résultats dans l'ensemble des matières évaluées.",
      "{N} réussit avec aisance le travail évalué et va plus loin.",
    ],
  },
  attitudePlus: [
    "{N} écoute les consignes et se met vite au travail.",
    "{N} travaille avec attention, même sur un temps long.",
    "{N} participe aux échanges et partage ses idées.",
    "{N} s'organise et travaille sans aide.",
    "Les cahiers et le matériel sont bien tenus.",
    "Le travail demandé est terminé dans le temps prévu.",
    "{N} aide les autres et travaille bien en groupe.",
    "Les règles de la classe sont connues et respectées.",
    "{N} reprend son travail après une erreur.",
    "{N} ose se lancer dans un travail nouveau.",
    "{N} pose des questions et cherche à comprendre.",
  ],
  attitudeMoins: [
    "Écouter une consigne jusqu'au bout est encore à apprendre.",
    "Rester sur un travail jusqu'au bout est encore difficile ; avancer par petites étapes est un bon début.",
    "Prendre la parole devant la classe est encore difficile ; le faire en petit groupe est un bon début.",
    "Commencer un travail sans l'aide de l'adulte est encore à apprendre.",
    "Prendre soin de ses cahiers et de son matériel est le prochain objectif.",
    "Terminer un travail dans le temps prévu est encore difficile.",
    "Tenir compte des idées des autres, dans un groupe, est encore à apprendre.",
    "Suivre les règles de la classe demande encore des rappels.",
    "Reprendre un travail après une erreur est encore à apprendre.",
    "{N} hésite encore à se lancer dans un travail nouveau.",
  ],
  progres: [
    "Les résultats ont nettement progressé depuis la période précédente.",
    "{N} réussit maintenant ce qui était encore difficile à la période précédente.",
    "Les progrès sont réguliers depuis le début de l'année.",
    "Les progrès sont réels, même modestes.",
    "Les acquis de la période précédente sont conservés.",
    "Les résultats sont plus fragiles qu'à la période précédente : parlons-en ensemble.",
  ],
  moments: [
    {
      quand: "Entrée au CP",
      phrases: [
        "L'entrée au CP est réussie : les habitudes de la classe sont prises.",
        "Les habitudes du CP se mettent en place peu à peu.",
      ],
    },
    {
      quand: "Arrivée en cours d'année",
      phrases: ["Après une arrivée en cours d'année, les habitudes de la classe se prennent peu à peu."],
    },
    {
      quand: "Découverte du français",
      phrases: ["{N} découvre le français et comprend les consignes les plus courantes de la classe."],
    },
    {
      quand: "Absences",
      phrases: ["Plusieurs absences rendent ce bilan partiel."],
    },
    {
      quand: "Rencontre",
      phrases: ["Je vous propose un rendez-vous pour faire le point ensemble."],
    },
    {
      quand: "Aide déjà en place, et dont la famille est prévenue",
      phrases: ["L'aide mise en place dans la classe continue."],
    },
    {
      quand: "Fin d'année",
      phrases: [
        "L'année se termine avec des acquis solides.",
        "L'année se termine avec de vrais acquis ; certains points seront à reprendre à la rentrée.",
        "Belles vacances !",
      ],
    },
  ],
  suite: [
    "Il faut continuer ainsi.",
    "Lire ensemble quelques minutes chaque jour aide à progresser en lecture.",
    "Raconter chaque jour une chose apprise à l'école aide à la retenir.",
    "Montrer à la maison ce que l'on sait faire est une bonne façon de réviser.",
  ],
};

/** Les phrases passe-partout d'une discipline : pour les compétences écrites par l'enseignant, ou quand aucun thème ne convient.
 *  @type {Record<string, string[]>} */
const PHRASES_COMMUNES = {
  NA: ["Les apprentissages évalués {en} restent fragiles.", "Les notions évaluées {en} sont à reprendre pas à pas."],
  PA: [
    "Une partie du travail évalué {en} est réussie ; le reste est à consolider.",
    "Plusieurs notions évaluées {en} sont acquises ; d'autres sont à revoir.",
  ],
  A: ["Ce qui a été évalué {en} est acquis.", "Bon travail {en} : les objectifs évalués sont atteints."],
  D: [
    "Très bon travail {en}, au-delà de ce qui était demandé.",
    "Excellent travail {en} : les objectifs évalués sont dépassés.",
  ],
};
/** Les conseils bons partout, quand aucun ne porte sur ce qui a été évalué. @type {string[]} */
const CONSEILS_NEUTRES = [
  "Un entrainement court et régulier aide à progresser.",
  "Raconter chaque jour une chose apprise à l'école aide à la retenir.",
];

/** Les écarts de réussite qui font parler d'une évolution dans l'appréciation d'une discipline : un recul n'est signalé
 *  que s'il est net, ou si les acquis sont fragiles. */
const SEUILS_EVOLUTION_DISCIPLINE = { monte: 0.15, reculFragile: -0.15, recul: -0.25 };
/** Les phrases modèles du brouillon ({L} : les points cités, séparés par « ; » ; {X} : un seul point).
 *  @type {Record<string, string[]>} */
const PROPOS = {
  fortUnique: ["Point fort : {L}.", "Belle réussite : {L}.", "Bien acquis : {L}.", "Parmi les réussites : {L}."],
  forts: ["Points forts : {L}.", "Belles réussites : {L}.", "Bien acquis : {L}.", "Parmi les réussites : {L}."],
  faibleUnique: ["À consolider : {L}.", "Encore à travailler : {L}.", "Prochain objectif : {L}."],
  faibles: ["À consolider : {L}.", "Encore à travailler : {L}.", "Prochains objectifs : {L}."],
  monte: [
    "Les résultats progressent nettement depuis la période précédente.",
    "Belle progression par rapport à la période précédente.",
  ],
  baisse: [
    "Les résultats sont plus fragiles qu'à la période précédente.",
    "Le travail évalué a été moins bien réussi qu'à la période précédente.",
  ],
  fortsG: ["Les réussites sont nettes {L}.", "Les résultats sont particulièrement bons {L}.", "{N} est à l'aise {L}."],
  pointeG: ["Une belle réussite : {X}.", "Point fort : {X}."],
  faiblesG: [
    "Des points restent à consolider {L}.",
    "Les acquis sont à consolider {L}.",
    "Les difficultés se situent surtout {L}.",
  ],
  prioriteG: ["À revoir : {X}.", "Prochain objectif : {X}."],
  absG: ["Plusieurs absences lors des évaluations rendent ce bilan partiel."],
  absenceUnique: ["Une absence lors des évaluations rend ce bilan partiel."],
  evalueUnique: ["Évalué cette période : {L}."],
  evalues: ["Les évaluations de la période ont porté sur : {L}.", "Évalué cette période : {L}."],
  evaluesEntreAutres: [
    "Les évaluations de la période ont porté, entre autres, sur : {L}.",
    "Évalué cette période, entre autres : {L}.",
  ],
};

export {
  DISC_EN,
  DISC_EN_MATERNELLE,
  LANGUES,
  POS_NOM,
  AMORCES_G,
  PHRASES_COMMUNES,
  CONSEILS_NEUTRES,
  SEUILS_EVOLUTION_DISCIPLINE,
  PROPOS,
};

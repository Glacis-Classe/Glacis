/* Résultats · propositions : les amorces. Des phrases toutes prêtes pour l'appréciation générale et pour chaque
   discipline, rangées selon les résultats de l'élève (positionnement NA, PA, A, D) ; puis attitude, progrès, conseils.
   Formulations neutres (aucun accord masculin / féminin). S'y ajoutent les phrases modèles des propositions (PROPOS : points
   forts, à consolider, évolution, absences, accompagnement, avec leurs repères {N}, {en}, {L} et {X}) et les écarts de
   réussite qui font parler d'une évolution.
   Couche : données pures (resultats/) : aucune dépendance. Lues par propositions.js (les amorces proposées dans le
     champ de chaque appréciation) et propositions-analyse.js (les conseils et les phrases des propositions).
   Données : aucune ; des textes rédigés par Franck VARAULT, à relire avant d'en changer un.
   Accroches : aucune (des constantes exportées).
   Pourquoi ainsi : sorties de propositions.js (plus de 400 lignes de code) : les textes d'un côté, la logique de l'autre. */

/** @type {Record<string, string>} */
const DISC_EN = {
  francais: "en français",
  maths: "en mathématiques",
  qlm: "en Questionner le monde",
  sciences: "en sciences",
  hg: "en histoire-géographie",
  emc: "en enseignement moral et civique",
  eps: "en EPS",
  anglais: "en langue vivante",
  arts: "en arts",
  evar: "en éducation à la vie affective",
  autre: "dans ce domaine",
};
/** @type {Record<string, string>} */
const POS_NOM = { NA: "objectifs non atteints", PA: "partiellement atteints", A: "atteints", D: "dépassés" };

/* ---------- amorces de l'appréciation générale ---------- */
/** @type {{bilan: Record<string, string[]>, attitudePlus: string[], attitudeMoins: string[], progres: string[], conseils: string[]}} */
const AMORCES_G = {
  bilan: {
    NA: [
      "Une période difficile : les apprentissages restent fragiles et demandent un accompagnement.",
      "Les bases ne sont pas encore installées ; l'aide apportée en classe se poursuit.",
      "Une période où les apprentissages ont été difficiles, mais les efforts sont là.",
    ],
    PA: [
      "Une période d'apprentissages en cours : les bases se construisent.",
      "Des progrès réels, avec encore des fragilités à consolider.",
      "Une période encourageante : il faut poursuivre les efforts.",
    ],
    A: [
      "Une bonne période : les attendus sont atteints dans l'ensemble.",
      "Une période de travail sérieux et régulier.",
      "De bons résultats, obtenus grâce à un travail régulier.",
    ],
    D: [
      "Une excellente période : les acquisitions sont solides dans tous les domaines.",
      "Une très belle période, avec des résultats remarquables.",
      "Un travail de grande qualité tout au long de la période.",
    ],
  },
  attitudePlus: [
    "Le comportement en classe est agréable et la participation active.",
    "Une grande curiosité et un réel plaisir d'apprendre.",
    "L'écoute et l'attention en classe sont de qualité.",
    "Le travail est soigné et les consignes sont bien suivies.",
    "Une belle autonomie dans le travail.",
    "Une attitude bienveillante envers les camarades.",
  ],
  attitudeMoins: [
    "L'attention en classe doit encore progresser.",
    "Il faut prendre davantage confiance en soi et oser participer.",
    "Le soin apporté au travail doit encore progresser.",
    "Les règles de vie de la classe doivent être mieux respectées.",
    "Le travail doit être fait avec plus de calme et de concentration.",
    "L'autonomie dans le travail reste à construire.",
  ],
  progres: [
    "Les progrès depuis le début de l'année sont nets.",
    "De beaux progrès ; il faut garder cette motivation.",
    "Les efforts fournis commencent à porter leurs fruits.",
    "Une belle évolution depuis la période précédente.",
  ],
  conseils: [
    "Il faut continuer ainsi.",
    "Il faut garder cette belle motivation pour la suite.",
    "Un travail régulier à la maison, en particulier la lecture quotidienne, aidera à progresser.",
    "Il faut poursuivre les efforts avec confiance.",
    "Un accompagnement personnalisé est mis en place pour consolider les apprentissages.",
  ],
};
/* ---------- amorces par discipline : selon le positionnement, et conseils ---------- */
/** @type {Record<string, Record<string, string[]>>} */
const AMORCES_D = {
  commun: {
    NA: [
      "Les apprentissages {en} restent fragiles pour le moment.",
      "Des difficultés persistent {en} : un accompagnement est mis en place.",
    ],
    PA: [
      "Les acquisitions {en} sont en cours ; certaines notions restent à consolider.",
      "Des progrès sont visibles {en} ; il faut poursuivre les efforts.",
    ],
    A: [
      "Les compétences travaillées {en} sont acquises.",
      "Bon travail {en} : les attendus de la période sont atteints.",
    ],
    D: [
      "Très bonnes acquisitions {en}, au-delà des attendus.",
      "Excellent travail {en} : les compétences sont maîtrisées avec aisance.",
    ],
    conseils: ["Un entraînement régulier aidera à progresser.", "Il faut continuer ainsi."],
  },
  francais: {
    NA: [
      "Le code alphabétique n'est pas encore installé : la combinatoire reste difficile.",
      "La lecture de syllabes et de mots simples demande encore beaucoup d'aide.",
      "L'écriture des sons étudiés reste fragile.",
    ],
    PA: [
      "Le déchiffrage progresse, mais reste lent sur les mots nouveaux.",
      "Les sons étudiés sont reconnus ; la fusion des syllabes est à consolider.",
      "La copie et l'encodage demandent encore de l'attention.",
    ],
    A: [
      "Les sons étudiés sont connus et le déchiffrage se met en place.",
      "La lecture de mots et de petites phrases est assurée.",
      "La compréhension des textes lus à voix haute est bonne.",
    ],
    D: [
      "La lecture est déjà fluide et la compréhension fine.",
      "Les sons sont maîtrisés : les mots nouveaux sont déchiffrés avec aisance.",
      "Les productions écrites sont riches et soignées.",
    ],
    conseils: [
      "Relire chaque soir les sons et les mots de la semaine aidera beaucoup.",
      "Lire à voix haute quelques minutes chaque jour renforcera la fluidité.",
      "Écrire de petits mots sous la dictée, à la maison, consolidera l'encodage.",
      "Partager des lectures d'histoires développera le vocabulaire et la compréhension.",
    ],
  },
  maths: {
    NA: [
      "La construction du nombre reste fragile : le dénombrement demande encore de l'aide.",
      "La suite des nombres n'est pas encore stable.",
      "Les problèmes restent difficiles à se représenter.",
    ],
    PA: [
      "Le dénombrement progresse ; la décomposition des nombres est à consolider.",
      "Les calculs simples sont en cours d'acquisition.",
      "La résolution de problèmes demande encore un accompagnement.",
    ],
    A: [
      "Les nombres étudiés sont bien connus et les calculs simples réussis.",
      "La résolution de problèmes simples est en bonne voie.",
      "Le travail en géométrie est soigné et précis.",
    ],
    D: [
      "Une très bonne aisance avec les nombres et le calcul mental.",
      "Les problèmes sont résolus avec méthode et rapidité.",
      "Les nombres sont maîtrisés bien au-delà de ce qui est étudié en classe.",
    ],
    conseils: [
      "Compter, ranger et comparer des objets au quotidien aidera beaucoup.",
      "Jouer à des jeux de société avec des dés renforcera le calcul.",
      "Réciter la suite des nombres, en avant et en arrière, sera utile.",
      "S'entraîner au calcul mental quelques minutes par jour consolidera les acquis.",
    ],
  },
  qlm: {
    NA: [
      "Les notions abordées restent difficiles à mobiliser.",
      "Le vocabulaire pour décrire le monde qui l'entoure est encore à construire.",
    ],
    PA: [
      "Les connaissances se construisent ; le vocabulaire spécifique est à consolider.",
      "Les observations sont intéressantes mais encore peu précises.",
    ],
    A: [
      "Les observations sont pertinentes et les notions étudiées sont acquises.",
      "Une bonne participation aux expériences et aux découvertes.",
    ],
    D: [
      "Une grande curiosité et des connaissances solides.",
      "Des observations précises et des questions pertinentes.",
    ],
    conseils: [
      "Observer la nature, le temps qui passe et les objets du quotidien nourrira la curiosité.",
      "Nommer et classer ce que l'on observe enrichira le vocabulaire.",
    ],
  },
  sciences: {
    NA: ["La démarche scientifique reste difficile à suivre."],
    PA: ["Les connaissances se construisent ; les observations sont à préciser."],
    A: ["Les notions scientifiques étudiées sont acquises et la démarche est bien suivie."],
    D: ["Une démarche d'investigation rigoureuse et une grande curiosité."],
    conseils: ["Observer, manipuler et poser des questions au quotidien nourrira la curiosité scientifique."],
  },
  hg: {
    NA: ["Les repères de temps et d'espace restent fragiles."],
    PA: ["Les repères se construisent ; ils sont à consolider."],
    A: ["Les repères de temps et d'espace étudiés sont acquis."],
    D: ["Des repères solides et un réel intérêt pour l'histoire et la géographie."],
    conseils: ["Lire des cartes, des plans et des frises ensemble aidera à mieux se repérer."],
  },
  emc: {
    NA: ["Le respect des règles de vie de la classe reste à construire."],
    PA: ["Les règles communes sont connues ; leur respect demande encore des rappels."],
    A: ["Les règles de vie sont respectées et la participation aux échanges est positive."],
    D: ["Une attitude exemplaire et une écoute remarquable des autres."],
    conseils: ["Il faut continuer à écouter les autres et à prendre la parole à son tour."],
  },
  eps: {
    NA: ["Les activités physiques demandent encore un accompagnement : la confiance en soi est à construire."],
    PA: ["Les progrès sont réels ; la coordination et le respect des règles des jeux sont à consolider."],
    A: ["Une bonne participation et des progrès dans les activités proposées."],
    D: ["Une très grande aisance motrice et un bel esprit d'équipe."],
    conseils: ["Bouger chaque jour (vélo, jeux de ballon, course) aidera à progresser."],
  },
  anglais: {
    NA: ["La compréhension des consignes simples dans la langue étudiée reste difficile."],
    PA: ["Quelques mots et expressions sont mémorisés ; la prise de parole est à encourager."],
    A: ["Les comptines et le vocabulaire étudiés sont bien mémorisés."],
    D: ["Une très bonne prononciation et une participation enthousiaste."],
    conseils: ["Écouter des comptines et de petites histoires dans la langue étudiée aidera beaucoup."],
  },
  arts: {
    NA: ["Les productions sont encore peu investies."],
    PA: ["Les productions progressent ; il faut oser davantage."],
    A: ["Des productions soignées et une bonne participation en chant."],
    D: ["Une grande créativité et un vrai sens artistique."],
    conseils: ["Dessiner, chanter et découvrir des œuvres en famille nourrira l'imagination."],
  },
  evar: {
    NA: ["Exprimer ses émotions et respecter celles des autres reste difficile."],
    PA: ["Les émotions sont de mieux en mieux nommées."],
    A: ["Les émotions sont reconnues et les autres respectés."],
    D: ["Une grande attention aux autres et une belle capacité à dire ce qui est ressenti."],
    conseils: ["Mettre des mots sur les émotions du quotidien aidera à les comprendre."],
  },
};

/** Les écarts de réussite qui font parler d'une évolution dans l'appréciation d'une discipline : un recul n'est signalé
 *  que s'il est net, ou si les acquis sont fragiles. */
const SEUILS_EVOLUTION_DISCIPLINE = { monte: 0.15, reculFragile: -0.15, recul: -0.25 };
/** @type {Record<string, string[]>} */
const PROPOS = {
  fortsEn: ["{N} est particulièrement à l'aise {L}.", "Les réussites sont nettes {L}.", "Belles réussites {L}."],
  fortsComp: ["Points forts : {L}.", "Belles réussites : {L}.", "{N} réussit bien : {L}."],
  faiblesEn: [
    "Des efforts restent à fournir {L}.",
    "Le travail doit se poursuivre {L}.",
    "Les acquis restent à consolider {L}.",
  ],
  faiblesComp: ["À consolider : {L}.", "Points à retravailler : {L}.", "Il faut encore consolider : {L}."],
  monte: [
    "Les progrès depuis la période précédente sont nets.",
    "Belle progression par rapport à la période précédente.",
  ],
  baisse: [
    "Les résultats sont un peu en retrait par rapport à la période précédente : restons attentifs.",
    "Un léger recul par rapport à la période précédente, à surveiller.",
  ],
  fortsG: ["Les réussites sont nettes {L}.", "Les résultats sont particulièrement bons {L}.", "{N} est à l'aise {L}."],
  pointeG: ["Belle réussite, notamment {X}.", "Mention particulière {X}."],
  faiblesG: [
    "Les efforts sont à poursuivre {L}.",
    "Il faudra consolider les acquis {L}.",
    "Le travail doit se poursuivre {L}.",
  ],
  prioriteG: ["En priorité, il faudra consolider : {X}.", "Point à travailler en priorité : {X}."],
  absG: ["Plusieurs absences lors des évaluations rendent ce bilan partiel."],
  accG: ["L'accompagnement mis en place ({L}) l'aide à progresser.", "L'accompagnement proposé ({L}) se poursuit."],
};

export { DISC_EN, POS_NOM, AMORCES_G, AMORCES_D, SEUILS_EVOLUTION_DISCIPLINE, PROPOS };

/* Résultats · propositions : les phrases du CP en français, thème par thème.
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes acceptés par Franck VARAULT, à lui faire relire avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes du français au CP. @type {Theme[]} */
const THEMES_CP_FRANCAIS = [
  {
    theme: "Lire des syllabes et des mots",
    notions: {
      sons: ["fr-id1", "fr-id3"],
      sonsDuMilieuDAnnee: ["fr-id3"],
      mots: ["fr-id2"],
      sonsEtMots: ["fr-id1", "fr-id2", "fr-id3"],
      motsFrequents: ["fr-id5"],
      vitesse: ["fr-id6", "fr-id7"],
      vitesseMilieuDAnnee: ["fr-id6"],
      vitesseFinDAnnee: ["fr-id7"],
      motsEtPhrases: ["fr-id2", "fr-lv2", "fr-lv3"],
      phrases: ["fr-lv2", "fr-lv3", "fr-lv4"],
      ton: ["fr-lv6"],
      dictee: ["fr-en1", "fr-en3"],
      textes: ["fr-pe2"],
    },
    NA: [
      {
        phrase:
          "{N} hésite encore sur le son de certaines lettres étudiées. Prochaine étape : assembler deux sons connus pour lire une syllabe.",
        sur: ["sons"],
        auPlus: { mots: "PA", vitesse: "PA", phrases: "PA", dictee: "PA", textes: "PA" },
        ou: {
          sur: ["sonsDuMilieuDAnnee"],
          auPlus: { mots: "PA", vitesse: "PA", phrases: "PA", dictee: "PA", textes: "PA" },
        },
      },
      {
        phrase: "Lire un mot simple est encore difficile. À travailler d'abord : les syllabes étudiées.",
        sur: ["mots"],
        auPlus: { motsFrequents: "PA", vitesse: "PA", phrases: "PA", dictee: "PA", textes: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} lit les syllabes étudiées ; lire un mot entier demande encore du temps.",
        sur: ["mots", "sonsEtMots"],
        auPlus: {
          motsFrequents: "PA",
          vitesseMilieuDAnnee: "A",
          vitesseFinDAnnee: "PA",
          phrases: "PA",
          dictee: "A",
          textes: "A",
        },
      },
      {
        phrase: "Les mots déjà vus sont lus ; les mots nouveaux demandent encore de l'entrainement.",
        sur: ["motsFrequents"],
        reste: ["mots"],
        auPlus: { vitesseMilieuDAnnee: "A", vitesseFinDAnnee: "PA", phrases: "A", ton: "A" },
      },
    ],
    A: [
      { phrase: "{N} lit les syllabes et les mots formés avec les sons étudiés.", sur: ["mots"] },
      { phrase: "Les mots nouveaux sont lus sans aide, quand leurs sons ont été étudiés.", sur: ["mots"] },
    ],
    D: [
      { phrase: "{N} lit du premier coup des mots longs ou nouveaux.", sur: ["mots", "motsEtPhrases"] },
      { phrase: "Les mots sont lus vite et sans hésiter, y compris les plus longs.", sur: ["vitesse", "mots"] },
    ],
    conseils: [
      {
        phrase: "Relire quelques minutes par jour les syllabes et les mots étudiés aide à les reconnaitre plus vite.",
        sur: ["sons", "mots", "motsFrequents", "vitesse"],
        aussi: ["fr-lv1"],
      },
      {
        phrase:
          "Chercher des mots connus sur les affiches, les menus ou les emballages montre que lire sert tous les jours.",
        sur: ["mots", "motsFrequents"],
      },
    ],
  },
  {
    theme: "Lire à voix haute",
    notions: {
      phrases: ["fr-lv2", "fr-lv3"],
      phrase: ["fr-lv2"],
      texte: ["fr-lv3", "fr-lv4"],
      ponctuation: ["fr-lv5"],
      ton: ["fr-lv6"],
      vitesseMilieuDAnnee: ["fr-id6"],
      vitesseFinDAnnee: ["fr-id7"],
    },
    NA: [
      {
        phrase:
          "{N} lit encore les phrases syllabe par syllabe. Prochaine étape : relire une phrase courte jusqu'à la lire sans s'arrêter.",
        sur: ["phrases"],
        auPlus: { texte: "PA", ponctuation: "PA", vitesseMilieuDAnnee: "A", vitesseFinDAnnee: "PA" },
      },
      {
        phrase:
          "Lire une phrase à voix haute demande encore beaucoup de temps. À travailler d'abord : lire deux mots à la suite, sans pause.",
        sur: ["phrases"],
        auPlus: { texte: "PA", ponctuation: "PA", vitesseMilieuDAnnee: "A", vitesseFinDAnnee: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} lit une phrase préparée ; certains mots arrêtent encore la lecture.",
        sur: ["phrase", "phrases"],
        auPlus: { texte: "PA", ponctuation: "PA", vitesseMilieuDAnnee: "A", vitesseFinDAnnee: "PA" },
      },
      {
        phrase: "Un court texte préparé est lu ; s'arrêter aux points et aux virgules est encore à travailler.",
        sur: ["texte"],
        reste: ["ponctuation"],
        auPlus: { ton: "PA" },
      },
    ],
    A: [
      { phrase: "{N} lit à voix haute un texte préparé, en s'arrêtant aux points.", sur: ["ponctuation", "texte"] },
      { phrase: "Un court texte est lu à voix haute sans buter sur les mots.", sur: ["texte"] },
    ],
    D: [
      { phrase: "{N} lit à voix haute avec le ton, même un texte nouveau.", sur: ["texte", "ton"] },
      { phrase: "La lecture à voix haute est fluide et expressive, même sans préparation.", sur: ["texte", "ton"] },
    ],
    conseils: [
      {
        phrase: "Relire le même petit texte plusieurs jours de suite rend la lecture plus fluide.",
        sur: ["phrases", "texte", "ponctuation"],
      },
      {
        phrase: "Lire une phrase chacun son tour, avec un adulte, aide à trouver le ton.",
        sur: ["ton", "ponctuation", "phrases", "texte"],
      },
    ],
  },
  {
    theme: "Comprendre un texte",
    notions: {
      sens: ["fr-co1", "fr-co6"],
      implicite: ["fr-co4"],
      preuves: ["fr-co5"],
      ecouter: ["fr-or1"],
      livres: ["fr-dl1", "fr-dl2", "fr-dl4"],
      lecture: ["fr-id1", "fr-id2", "fr-id3", "fr-lv2", "fr-lv3"],
    },
    NA: [
      {
        phrase:
          "{N} ne retrouve pas encore ce que dit un court texte. Prochaine étape : relire la phrase qui contient la réponse.",
        sur: ["sens"],
        auPlus: { implicite: "PA", preuves: "PA" },
      },
      {
        phrase:
          "Dire de quoi parle une histoire n'est pas encore acquis. À travailler d'abord : retrouver les personnages et ce qu'ils font.",
        sur: ["sens"],
        auPlus: { implicite: "PA", preuves: "PA", ecouter: "PA", livres: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} comprend l'essentiel d'une histoire ; ce que le texte laisse deviner est encore à travailler.",
        sur: ["sens"],
        reste: ["implicite"],
      },
      {
        phrase:
          "Les questions simples sur un texte sont réussies ; montrer dans le texte ce qui permet de répondre demande encore de l'entrainement.",
        sur: ["sens"],
        reste: ["preuves"],
        auPlus: { implicite: "PA" },
      },
    ],
    A: [
      {
        phrase: "{N} comprend les textes étudiés et montre dans le texte ce qui justifie sa réponse.",
        sur: ["sens", "preuves"],
      },
      {
        phrase: "Les histoires étudiées sont bien comprises, y compris ce que le texte laisse deviner.",
        sur: ["sens", "implicite"],
      },
    ],
    D: [
      { phrase: "{N} explique quel détail du texte permet de deviner ce qui n'est pas écrit.", sur: ["implicite"] },
      {
        phrase: "Un texte nouveau et plus long est compris dès la première lecture.",
        sur: ["sens"],
        auMoins: { lecture: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Après une histoire, demander « Qui ? Où ? Que se passe-t-il ? » aide à mieux la comprendre.",
        sur: ["sens", "implicite", "preuves"],
        aussi: ["fr-co3"],
      },
      {
        phrase:
          "Écouter une histoire, puis la redire avec ses mots, en français ou dans une autre langue, aide à comprendre les textes.",
        sur: ["sens", "implicite"],
      },
    ],
  },
  {
    theme: "Les livres étudiés",
    notions: {
      livres: ["fr-dl1"],
      personnages: ["fr-dl2"],
      livresEtPersonnages: ["fr-dl1", "fr-dl2"],
      liens: ["fr-dl4"],
      raconter: ["fr-or2"],
    },
    NA: [
      {
        phrase:
          "{N} ne raconte pas encore les livres lus en classe. Prochaine étape : dire qui est le personnage principal.",
        sur: ["livres"],
        auPlus: { personnages: "PA", liens: "PA" },
      },
      {
        phrase:
          "Raconter ce qui se passe dans un livre étudié est encore à apprendre. À travailler d'abord : le début de l'histoire.",
        sur: ["livres"],
        auPlus: { liens: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait les personnages des livres étudiés ; dire ce qui les distingue est encore à travailler.",
        sur: ["personnages", "livresEtPersonnages"],
        auPlus: { liens: "PA" },
      },
      {
        phrase: "Les livres étudiés sont connus ; dire en quoi ils se ressemblent est la prochaine étape.",
        sur: ["livres"],
        reste: ["liens"],
      },
    ],
    A: [
      {
        phrase:
          "{N} connait les livres étudiés et reconnait les personnages habituels des contes, comme le loup ou l'ogre.",
        sur: ["livres", "personnages"],
      },
      {
        phrase: "Les livres étudiés sont racontés, et reliés à d'autres histoires ou à des souvenirs.",
        sur: ["livres", "liens"],
        auMoins: { raconter: "PA" },
      },
    ],
    D: [
      { phrase: "{N} compare les livres étudiés et explique ses préférences.", sur: ["liens"] },
      { phrase: "Les ressemblances entre plusieurs livres sont trouvées et expliquées sans aide.", sur: ["liens"] },
    ],
    conseils: [
      {
        phrase:
          "Regarder ensemble un livre, même seulement les images, et en parler fait découvrir de nouvelles histoires.",
        sur: ["livres", "personnages", "liens"],
        aussi: ["fr-dl3"],
      },
      {
        phrase: "Écouter une histoire, lue ou racontée, reste utile même quand on apprend à lire.",
        sur: ["livres", "personnages", "liens"],
      },
    ],
  },
  {
    theme: "Écrire en cursive",
    notions: { lettres: ["fr-cu1"], liaisons: ["fr-cu2"], ecrits: ["fr-pe1", "fr-pe2"] },
    NA: [
      {
        phrase:
          "{N} hésite encore pour tracer certaines lettres. Prochaine étape : former les lettres étudiées une par une, dans le bon sens.",
        sur: ["lettres"],
        auPlus: { liaisons: "PA" },
      },
      {
        phrase:
          "Former les lettres attachées est encore difficile. À travailler d'abord : les lettres les plus simples, avec un modèle.",
        sur: ["lettres"],
        auPlus: { liaisons: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} trace la plupart des lettres étudiées ; les attacher entre elles est la prochaine étape.",
        sur: ["lettres"],
        reste: ["liaisons"],
      },
      {
        phrase: "Les lettres sont reconnaissables ; leur taille et leur place sur les lignes sont encore irrégulières.",
        sur: ["lettres"],
        auPlus: { liaisons: "A" },
      },
    ],
    A: [
      {
        phrase: "{N} trace bien les lettres étudiées et les attache dans les mots et les phrases.",
        sur: ["lettres", "liaisons"],
      },
      { phrase: "L'écriture est lisible et les lettres sont bien posées sur la ligne.", sur: ["lettres"] },
    ],
    D: [
      {
        phrase: "{N} garde une écriture régulière, même dans ses propres textes.",
        sur: ["liaisons"],
        auMoins: { ecrits: "PA" },
      },
      { phrase: "L'écriture est régulière et rapide, même sur plusieurs lignes.", sur: ["liaisons"] },
    ],
    conseils: [
      {
        phrase: "Dessiner, découper, modeler ou enfiler des perles rend la main plus précise.",
        sur: ["lettres", "liaisons"],
      },
      {
        phrase: "Montrer à un adulte, avec le doigt, comment on trace une lettre étudiée aide à en retenir le geste.",
        sur: ["lettres"],
      },
    ],
  },
  {
    theme: "Copier",
    notions: {
      mots: ["fr-cp1"],
      phrases: ["fr-cp2", "fr-cp5"],
      motsEtPhrases: ["fr-cp1", "fr-cp2", "fr-cp5"],
      methode: ["fr-cp3"],
      liaisons: ["fr-cu2"],
      lettres: ["fr-cu1"],
      dictee: ["fr-en3"],
    },
    NA: [
      {
        phrase: "{N} copie encore lettre par lettre. Prochaine étape : retenir une syllabe entière avant de l'écrire.",
        sur: ["methode"],
        auPlus: { liaisons: "A" },
      },
      {
        phrase:
          "Copier un mot sans erreur n'est pas encore acquis. À travailler d'abord : dire la syllabe, puis l'écrire.",
        sur: ["mots"],
        auPlus: { phrases: "PA", dictee: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} copie des mots sans erreur ; copier une phrase entière demande encore de l'entrainement.",
        sur: ["mots"],
        reste: ["phrases"],
      },
      {
        phrase: "Une phrase est copiée ; il reste des oublis à corriger en se relisant.",
        sur: ["phrases", "motsEtPhrases"],
      },
    ],
    A: [
      {
        phrase: "{N} copie les phrases demandées sans erreur et de façon lisible.",
        sur: ["phrases"],
        auMoins: { lettres: "PA" },
      },
      { phrase: "La copie est juste : majuscule, point et lettres muettes sont à leur place.", sur: ["phrases"] },
    ],
    D: [
      {
        phrase: "{N} copie un court texte sans erreur, en retenant plusieurs mots à la fois.",
        sur: ["phrases", "methode"],
      },
      { phrase: "La copie est juste et rapide, même quand le texte est plus long.", sur: ["phrases", "methode"] },
    ],
    conseils: [
      {
        phrase: "Regarder un mot court, le cacher, puis dire ses lettres dans l'ordre aide à mieux copier en classe.",
        sur: ["mots", "phrases", "methode"],
      },
    ],
  },
  {
    theme: "Écrire sous la dictée",
    notions: {
      sons: ["fr-en1"],
      lettresMuettes: ["fr-en2"],
      dictee: ["fr-en3"],
      motsAppris: ["fr-en2", "fr-vo9"],
      motsEtudies: ["fr-vo9"],
      textes: ["fr-pe2"],
      orthographe: ["fr-vo9", "fr-vo10", "fr-gr8", "fr-gr11"],
    },
    NA: [
      {
        phrase:
          "{N} ne trouve pas encore les lettres qui correspondent aux sons d'un mot. Prochaine étape : écrire des syllabes simples.",
        sur: ["sons"],
        auPlus: { lettresMuettes: "PA", dictee: "PA", motsEtudies: "PA", textes: "PA" },
      },
      {
        phrase:
          "Écrire un mot dicté est encore à apprendre. À travailler d'abord : le dire lentement, syllabe par syllabe.",
        sur: ["dictee"],
        auPlus: { sons: "PA", lettresMuettes: "PA", motsEtudies: "PA", textes: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} écrit les syllabes dictées ; dans les mots, des lettres manquent encore.",
        sur: ["sons"],
        auPlus: { lettresMuettes: "PA", dictee: "PA", motsEtudies: "PA" },
      },
      {
        phrase:
          "Les mots sont écrits comme on les entend ; les lettres muettes, comme le « t » de « petit », sont encore à retenir.",
        sur: ["sons"],
        reste: ["lettresMuettes"],
        auPlus: { motsEtudies: "PA" },
      },
    ],
    A: [
      { phrase: "{N} écrit sous la dictée des mots et de courtes phrases avec les sons étudiés.", sur: ["dictee"] },
      {
        phrase: "Les mots appris sont bien écrits en dictée, avec leurs lettres muettes.",
        sur: ["lettresMuettes", "motsAppris"],
      },
    ],
    D: [
      {
        phrase: "{N} écrit sans erreur des phrases dictées, même avec des lettres muettes.",
        sur: ["dictee", "lettresMuettes"],
        auMoins: { orthographe: "A" },
      },
      { phrase: "Des mots longs, jamais vus, sont écrits avec tous leurs sons.", sur: ["sons"] },
    ],
    conseils: [
      {
        phrase:
          "Dire un mot en tapant ses syllabes dans les mains, puis dire ses sons un par un, aide à l'écrire en classe.",
        sur: ["sons", "dictee"],
      },
      { phrase: "Épeler à l'oral les mots appris aide à les retenir.", sur: ["lettresMuettes", "dictee"] },
    ],
  },
  {
    theme: "Écrire des phrases et des textes",
    notions: { phrase: ["fr-pe1"], texte: ["fr-pe2"], relecture: ["fr-pe4", "fr-pe5"], dictee: ["fr-en3"] },
    NA: [
      {
        phrase: "{N} écrit quelques mots, pas encore une phrase. Prochaine étape : les réunir pour en former une.",
        sur: ["phrase"],
        auPlus: { texte: "PA", dictee: "PA" },
      },
      {
        phrase:
          "Écrire une phrase inventée est encore difficile. À travailler d'abord : la dire à voix haute avant de l'écrire.",
        sur: ["texte"],
        auPlus: { phrase: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "{N} écrit une phrase avec les mots affichés en classe ; en écrire une autre à la suite est encore à travailler.",
        sur: ["phrase"],
        auPlus: { texte: "PA" },
      },
      {
        phrase: "Une phrase est écrite et se comprend ; il reste à la relire pour l'améliorer.",
        sur: ["texte"],
        reste: ["relecture"],
      },
    ],
    A: [
      { phrase: "{N} écrit quelques phrases qui ont du sens et qui se suivent.", sur: ["texte"] },
      { phrase: "Un court texte est écrit, puis amélioré après relecture.", sur: ["texte", "relecture"] },
    ],
    D: [
      { phrase: "{N} écrit de petits textes, avec des phrases variées et bien reliées.", sur: ["texte"] },
      { phrase: "Les textes sont organisés : on y suit une idée du début à la fin.", sur: ["texte"] },
    ],
    conseils: [
      {
        phrase: "Inventer une histoire à partir d'une photo donne des idées à écrire en classe.",
        sur: ["phrase", "texte"],
        aussi: ["fr-pe3"],
      },
      {
        phrase: "Raconter un souvenir, une phrase à la fois, prépare à écrire en classe.",
        sur: ["phrase", "texte"],
        aussi: ["fr-pe4"],
      },
    ],
  },
  {
    theme: "Parler",
    notions: { raconter: ["fr-or2"], echanger: ["fr-or5"], motsPrecis: ["fr-vo1", "fr-vo7"] },
    NA: [
      {
        phrase:
          "{N} raconte encore avec des phrases incomplètes. Prochaine étape : dire qui fait quoi dans une phrase.",
        sur: ["raconter"],
      },
      {
        phrase:
          "Prendre la parole pour raconter n'est pas encore acquis. À travailler d'abord : raconter à deux ou en petit groupe.",
        sur: ["raconter"],
      },
    ],
    PA: [
      {
        phrase: "{N} raconte avec des phrases courtes ; dire les choses dans l'ordre est la prochaine étape.",
        sur: ["raconter"],
      },
      {
        phrase: "Les idées sont là ; les dire avec des phrases complètes demande encore de l'entrainement.",
        sur: ["raconter"],
      },
    ],
    A: [
      { phrase: "{N} raconte et explique avec des phrases claires.", sur: ["raconter"] },
      { phrase: "Un souvenir est raconté dans l'ordre, avec des phrases complètes.", sur: ["raconter"] },
    ],
    D: [
      {
        phrase: "{N} s'exprime avec des mots précis et répond aux idées des autres.",
        sur: ["raconter", "echanger"],
        auMoins: { motsPrecis: "A" },
      },
      { phrase: "Les récits et les explications sont organisés du début à la fin.", sur: ["raconter"] },
    ],
    conseils: [
      {
        phrase: "Raconter chaque jour un moment de la journée aide à s'exprimer avec des phrases complètes.",
        sur: ["raconter"],
        aussi: ["fr-or3"],
      },
      {
        phrase: "Raconter ou chanter, en français ou dans une autre langue, aide à mieux s'exprimer.",
        sur: ["raconter"],
        aussi: ["fr-or4"],
      },
    ],
  },
  {
    theme: "Écouter et retenir",
    notions: {
      ecouter: ["fr-or1"],
      ecouterEtLire: ["fr-or1", "fr-co1", "fr-co6"],
      comprendre: ["fr-co1"],
      livres: ["fr-dl1", "fr-dl2", "fr-dl4"],
    },
    NA: [
      {
        phrase:
          "{N} ne retient pas encore ce que dit un court texte écouté en classe. Prochaine étape : retenir une seule information.",
        sur: ["ecouter"],
        auPlus: { comprendre: "PA" },
      },
      {
        phrase:
          "Comprendre un texte écouté en classe est encore à apprendre. À travailler d'abord : redire de quoi il parle.",
        sur: ["ecouter"],
        auPlus: { comprendre: "PA", livres: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} comprend de quoi parle un texte écouté en classe ; en retenir les détails est la prochaine étape.",
        sur: ["ecouter", "ecouterEtLire"],
      },
      {
        phrase:
          "Une information d'un texte écouté est retenue ; en retenir plusieurs demande encore de l'entrainement.",
        sur: ["ecouter"],
      },
    ],
    A: [
      { phrase: "{N} comprend un texte écouté en classe et retient les informations importantes.", sur: ["ecouter"] },
      { phrase: "L'essentiel d'un texte écouté pendant quelques minutes est compris et retenu.", sur: ["ecouter"] },
    ],
    D: [
      { phrase: "{N} redit avec ses propres mots l'essentiel d'un texte écouté.", sur: ["ecouter"] },
      { phrase: "Même un long texte écouté est compris, avec ses détails.", sur: ["ecouter"] },
    ],
    conseils: [
      {
        phrase: "Écouter une histoire, puis dire ce que l'on en a retenu, aide à mieux comprendre ce que l'on entend.",
        sur: ["ecouter"],
      },
    ],
  },
  {
    theme: "Vocabulaire",
    notions: { sens: ["fr-vo1"], emploi: ["fr-vo7"], contraires: ["fr-vo6"], classement: ["fr-vo4", "fr-vo5"] },
    NA: [
      {
        phrase:
          "{N} ne connait pas encore bien le sens des mots étudiés. Prochaine étape : en réutiliser quelques-uns dans une phrase.",
        sur: ["sens"],
        auPlus: { emploi: "PA", contraires: "PA", classement: "PA" },
      },
      {
        phrase:
          "Expliquer les mots étudiés est encore difficile. À travailler d'abord : les relier à une image ou à un exemple.",
        sur: ["sens"],
        auPlus: { emploi: "PA", contraires: "PA", classement: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} comprend les mots étudiés ; les utiliser en parlant est encore à travailler.",
        sur: ["sens"],
        reste: ["emploi"],
      },
      {
        phrase:
          "Les mots étudiés sont connus ; trouver leur contraire ou un mot de sens proche est encore à travailler.",
        sur: ["sens"],
        reste: ["contraires"],
      },
    ],
    A: [
      { phrase: "{N} connait les mots étudiés et les réutilise.", sur: ["emploi", "sens"] },
      {
        phrase: "Les mots étudiés sont connus et bien classés, par thème ou par famille.",
        sur: ["classement", "sens"],
      },
    ],
    D: [
      { phrase: "{N} emploie des mots précis et sait les expliquer.", sur: ["emploi", "sens"] },
      { phrase: "Les mots étudiés sont employés au bon moment, même dans une autre matière.", sur: ["emploi"] },
    ],
    conseils: [
      {
        phrase:
          "Nommer ce que l'on voit et ce que l'on fait, en cuisinant ou en se promenant, enrichit le vocabulaire.",
        sur: ["sens", "emploi", "classement"],
      },
      {
        phrase: "Jouer aux devinettes ou aux contraires fait réutiliser les mots appris.",
        sur: ["emploi", "contraires"],
        aussi: ["fr-vo2"],
      },
    ],
  },
  {
    theme: "L'orthographe des mots",
    notions: {
      mots: ["fr-vo9"],
      accents: ["fr-vo10"],
      lettresMuettes: ["fr-vo12"],
      motsEtAccents: ["fr-vo9", "fr-vo10"],
      lettresMuettesEcrites: ["fr-vo12", "fr-en2"],
      ecrits: ["fr-pe1", "fr-pe2"],
      lettresMuettesDictees: ["fr-en2"],
      dictee: ["fr-en1", "fr-en3"],
    },
    NA: [
      {
        phrase:
          "{N} hésite encore sur l'orthographe des mots courants. Prochaine étape : en retenir deux ou trois à la fois.",
        sur: ["mots"],
      },
      {
        phrase:
          "Retenir l'orthographe d'un mot n'est pas encore acquis. À travailler d'abord : repérer les lettres que l'on n'entend pas.",
        sur: ["mots"],
        auPlus: { lettresMuettes: "PA" },
      },
    ],
    PA: [
      { phrase: "{N} écrit bien une partie des mots étudiés ; les autres sont encore à retenir.", sur: ["mots"] },
      {
        phrase: "Les mots courants sont presque justes ; penser aux accents demande encore de l'entrainement.",
        sur: ["mots"],
        reste: ["accents"],
      },
    ],
    A: [
      { phrase: "{N} écrit bien les mots étudiés, avec leurs accents.", sur: ["mots", "accents"] },
      {
        phrase: "Les mots étudiés sont bien écrits, avec leurs lettres muettes.",
        sur: ["mots", "lettresMuettes", "lettresMuettesEcrites"],
      },
    ],
    D: [
      {
        phrase: "{N} trouve la lettre muette d'un mot nouveau grâce à un mot de la même famille.",
        sur: ["lettresMuettes"],
        auMoins: { lettresMuettesDictees: "A", dictee: "PA" },
      },
      {
        phrase: "Les mots étudiés sont bien écrits, même dans un texte personnel.",
        sur: ["mots", "motsEtAccents"],
        auMoins: { ecrits: "PA" },
      },
    ],
    conseils: [
      {
        phrase: "Chercher des mots de la même famille (« grand, grande, grandir ») aide à trouver une lettre muette.",
        sur: ["lettresMuettes", "mots"],
        aussi: ["fr-id4"],
      },
    ],
  },
  {
    theme: "Grammaire et orthographe",
    notions: {
      phrase: ["fr-gr1"],
      nomsEtVerbes: ["fr-gr5"],
      genre: ["fr-gr6"],
      nombre: ["fr-gr7"],
      accords: ["fr-gr8"],
      ponctuation: ["fr-lv5"],
      ecrits: ["fr-pe1", "fr-pe2"],
      textes: ["fr-pe2"],
    },
    NA: [
      {
        phrase:
          "{N} ne voit pas encore où commence et où finit une phrase. Prochaine étape : repérer la majuscule et le point.",
        sur: ["phrase"],
        auPlus: { ponctuation: "PA", textes: "A" },
      },
      {
        phrase:
          "Reconnaitre les noms et les verbes est encore à apprendre. À travailler d'abord : trouver le mot qui dit ce que l'on fait.",
        sur: ["nomsEtVerbes"],
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait une phrase ; y trouver le nom et le verbe est la prochaine étape.",
        sur: ["phrase"],
        reste: ["nomsEtVerbes"],
      },
      {
        phrase:
          "Le singulier et le pluriel sont reconnus ; penser au « s » du pluriel en écrivant demande encore de l'entrainement.",
        sur: ["nombre"],
        reste: ["accords"],
      },
    ],
    A: [
      { phrase: "{N} reconnait le nom et le verbe dans une phrase simple.", sur: ["nomsEtVerbes"] },
      { phrase: "Le masculin et le féminin, le singulier et le pluriel sont reconnus.", sur: ["genre", "nombre"] },
    ],
    D: [
      {
        phrase: "{N} pense aux marques du pluriel et du féminin dans ses propres phrases.",
        sur: ["accords"],
        auMoins: { ecrits: "PA" },
      },
      { phrase: "Les accords étudiés sont faits sans aide.", sur: ["accords"] },
    ],
    conseils: [
      {
        phrase: "Changer une phrase à l'oral (« un chat dort », « des chats dorment ») aide à entendre ce qui change.",
        sur: ["nombre", "accords"],
        aussi: ["fr-gr2", "fr-gr9", "fr-gr10"],
      },
      {
        phrase: "Montrer du doigt la majuscule et le point dans un livre aide à reconnaitre une phrase.",
        sur: ["phrase"],
      },
    ],
  },
  {
    theme: "Être et avoir",
    notions: { etreEtAvoir: ["fr-gr11"], ecrits: ["fr-pe1", "fr-pe2"] },
    NA: [
      {
        phrase:
          "{N} confond encore les formes de « être » et de « avoir ». Prochaine étape : retenir « je suis » et « j'ai ».",
        sur: ["etreEtAvoir"],
      },
      {
        phrase:
          "Conjuguer « être » et « avoir » est encore difficile. À travailler d'abord : les dire dans de petites phrases.",
        sur: ["etreEtAvoir"],
      },
    ],
    PA: [
      {
        phrase: "{N} connait « être » et « avoir » à l'oral ; les écrire est encore à travailler.",
        sur: ["etreEtAvoir"],
      },
      {
        phrase: "Les formes avec « je » et « tu » sont connues ; les autres sont encore à retenir.",
        sur: ["etreEtAvoir"],
      },
    ],
    A: [
      { phrase: "{N} conjugue « être » et « avoir » au présent.", sur: ["etreEtAvoir"] },
      { phrase: "Les formes de « être » et de « avoir » au présent sont connues.", sur: ["etreEtAvoir"] },
    ],
    D: [
      {
        phrase: "{N} emploie sans erreur « être » et « avoir » dans ses propres phrases.",
        sur: ["etreEtAvoir"],
        auMoins: { ecrits: "PA" },
      },
      {
        phrase: "« Être » et « avoir » sont bien écrits, même dans un texte personnel.",
        sur: ["etreEtAvoir"],
        auMoins: { ecrits: "PA" },
      },
    ],
    conseils: [
      {
        phrase:
          "Dire à tour de rôle « je suis, tu es… » ou « j'ai, tu as… », comme un jeu, aide à retenir « être » et « avoir ».",
        sur: ["etreEtAvoir"],
      },
    ],
  },
];

export { THEMES_CP_FRANCAIS };

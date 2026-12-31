/* Résultats · propositions : les phrases du CE1 et du CE2, en français et en mathématiques,
   thème par thème.
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes à faire relire par Franck VARAULT avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes du français, puis des mathématiques, au CE1 et au CE2. @type {Theme[]} */
const THEMES_CE = [
  {
    theme: "Lire les mots",
    notions: {
      mots: ["ce1-fr4", "ce2-fr2"],
      motsNouveaux: ["ce1-fr4", "ce2-fr3"],
      tousLesMots: ["ce1-fr4", "ce2-fr2", "ce2-fr3"],
      sons: ["ce1-fr1", "ce1-fr2", "ce1-fr3", "ce2-fr1"],
      lectureDUnTexte: ["ce1-fr5", "ce1-fr7", "ce2-fr4", "ce2-fr6"],
      ton: ["ce1-fr7", "ce2-fr6"],
    },
    NA: [
      {
        phrase:
          "Des mots courants arrêtent encore la lecture. Prochaine étape : revoir les groupes de lettres difficiles, comme « ill » ou « gn ».",
        sur: ["mots"],
        auPlus: { sons: "PA", motsNouveaux: "PA", lectureDUnTexte: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mots courants sont reconnus ; les mots longs ou nouveaux sont encore à travailler.",
        sur: ["mots"],
        auPlus: { motsNouveaux: "PA", ton: "A" },
      },
    ],
    A: [
      {
        phrase: "Les mots courants sont reconnus tout de suite, et les mots nouveaux sont bien déchiffrés.",
        sur: ["mots", "tousLesMots"],
      },
    ],
    D: [{ phrase: "Les mots longs ou rares des textes sont lus sans hésiter.", sur: ["motsNouveaux"] }],
    conseils: [
      {
        phrase: "Relire à voix haute les mots difficiles d'un texte aide à les reconnaitre plus vite.",
        sur: ["mots", "motsNouveaux", "sons"],
      },
    ],
  },
  {
    theme: "Lire à voix haute",
    notions: { fluidite: ["ce1-fr5", "ce2-fr4"], ponctuation: ["ce1-fr6", "ce2-fr5"], ton: ["ce1-fr7", "ce2-fr6"] },
    NA: [
      {
        phrase:
          "La lecture à voix haute est encore lente. À travailler d'abord : relire plusieurs fois un même passage court.",
        sur: ["fluidite"],
        auPlus: { ton: "PA" },
      },
    ],
    PA: [
      {
        phrase: "La lecture d'un texte préparé est régulière ; respecter la ponctuation est encore à travailler.",
        sur: ["fluidite"],
        reste: ["ponctuation"],
        auPlus: { ton: "PA" },
      },
    ],
    A: [
      {
        phrase: "{N} lit à voix haute un texte préparé sans buter, avec la ponctuation et le ton.",
        sur: ["ponctuation", "ton", "fluidite"],
      },
    ],
    D: [{ phrase: "Un texte découvert pour la première fois est lu avec le ton juste.", sur: ["ton"] }],
    conseils: [
      {
        phrase:
          "Lire à voix haute quelques minutes chaque jour, à un adulte ou à un enfant plus jeune, rend la lecture plus fluide.",
        sur: ["fluidite", "ponctuation", "ton"],
      },
    ],
  },
  {
    theme: "Comprendre un texte",
    notions: {
      sens: ["ce1-fr8", "ce1-fr13", "ce2-fr7", "ce2-fr13"],
      implicite: ["ce1-fr11", "ce2-fr11"],
      information: ["ce1-fr12", "ce1-fr13", "ce2-fr12", "ce2-fr13"],
    },
    NA: [
      {
        phrase:
          "Retrouver une information dans un texte est encore difficile. Prochaine étape : relire le passage qui contient la réponse.",
        sur: ["information"],
        auPlus: { implicite: "PA" },
      },
    ],
    PA: [
      {
        phrase: "L'essentiel d'un texte est compris ; ce qu'il laisse deviner est encore à travailler.",
        sur: ["sens"],
        reste: ["implicite"],
      },
    ],
    A: [
      { phrase: "Les textes étudiés sont compris, même dans ce qu'ils laissent deviner.", sur: ["sens", "implicite"] },
    ],
    D: [
      { phrase: "{N} relie plusieurs passages d'un texte pour expliquer ce qui n'est pas écrit.", sur: ["implicite"] },
    ],
    conseils: [
      {
        phrase: "Lire quelques pages, puis en parler ensemble, aide à mieux comprendre les textes.",
        sur: ["sens", "implicite", "information"],
        aussi: ["ce1-fr10", "ce2-fr9"],
      },
    ],
  },
  {
    theme: "Les livres étudiés",
    notions: { livres: ["ce1-fr14", "ce2-fr14"], liens: ["ce1-fr17", "ce2-fr15"], raconter: ["ce1-fr34", "ce2-fr25"] },
    NA: [
      {
        phrase:
          "Suivre l'histoire d'un livre entier n'est pas encore acquis. À travailler d'abord : raconter un seul chapitre.",
        sur: ["livres"],
        auPlus: { liens: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les livres étudiés sont connus ; dire ce qu'ils ont en commun demande encore de l'entrainement.",
        sur: ["livres"],
        reste: ["liens"],
      },
    ],
    A: [
      {
        phrase: "{N} raconte les livres étudiés et les compare à d'autres.",
        sur: ["livres", "liens"],
        auMoins: { raconter: "PA" },
      },
    ],
    D: [
      {
        phrase: "Un avis personnel est donné sur les livres étudiés, avec de bonnes raisons.",
        sur: ["livres", "liens"],
      },
    ],
    conseils: [
      { phrase: "Parler ensemble d'un livre lu en classe aide à mieux s'en souvenir.", sur: ["livres", "liens"] },
    ],
  },
  {
    theme: "Écrire en cursive",
    notions: {
      lettres: ["ce1-fr18", "ce1-fr20", "ce2-fr17"],
      minuscules: ["ce1-fr18"],
      majuscules: ["ce1-fr20"],
      toutesLesLettres: ["ce2-fr17"],
    },
    NA: [
      {
        phrase: "Certaines lettres sont encore difficiles à tracer. Prochaine étape : les reprendre une par une.",
        sur: ["lettres"],
      },
    ],
    PA: [
      {
        phrase: "Les minuscules sont bien tracées ; les majuscules en cursive sont encore à travailler.",
        sur: ["minuscules"],
        reste: ["majuscules"],
        ou: { sur: ["toutesLesLettres"] },
      },
    ],
    A: [{ phrase: "Les lettres étudiées sont bien tracées et l'écriture est lisible.", sur: ["lettres"] }],
    D: [{ phrase: "L'écriture est régulière et rapide, même dans un long texte.", sur: ["lettres"] }],
    conseils: [
      { phrase: "Dessiner, découper ou bricoler rend la main plus précise.", sur: ["lettres"], aussi: ["ce1-fr23"] },
    ],
  },
  {
    theme: "Écrire sous la dictée",
    notions: {
      mots: ["ce1-fr21", "ce2-fr18", "ce2-fr37"],
      accords: ["ce1-fr22", "ce2-fr18"],
      motsEtAccords: ["ce2-fr18"],
    },
    NA: [
      {
        phrase:
          "Les mots appris sont encore difficiles à écrire en dictée. À travailler d'abord : en retenir quelques-uns à la fois.",
        sur: ["mots"],
      },
    ],
    PA: [
      {
        phrase: "Les mots appris sont bien écrits ; les accords sont encore à travailler.",
        sur: ["mots"],
        reste: ["accords"],
        ou: { sur: ["motsEtAccords", "mots"] },
      },
    ],
    A: [{ phrase: "Les mots appris et les accords étudiés sont bien écrits en dictée.", sur: ["mots", "accords"] }],
    D: [
      {
        phrase: "Les mots et les accords étudiés sont justes, même dans une dictée non préparée.",
        sur: ["mots", "accords"],
      },
    ],
    conseils: [{ phrase: "Épeler à l'oral les mots appris aide à les retenir.", sur: ["mots"], aussi: ["ce1-fr45"] }],
  },
  {
    theme: "Copier",
    notions: { lignes: ["ce1-fr25", "ce1-fr26", "ce2-fr19"], methode: ["ce1-fr24"] },
    NA: [
      {
        phrase:
          "Copier quelques lignes sans oubli est encore à apprendre. Prochaine étape : retenir un groupe de mots à la fois.",
        sur: ["lignes"],
        auPlus: { methode: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Quelques lignes sont copiées ; les relire pour corriger les oublis est encore à travailler.",
        sur: ["lignes"],
      },
    ],
    A: [{ phrase: "Les lignes demandées sont copiées sans erreur, avec la bonne mise en page.", sur: ["lignes"] }],
    D: [
      { phrase: "{N} copie un long texte sans erreur, en retenant des phrases entières.", sur: ["lignes", "methode"] },
    ],
    conseils: [
      {
        phrase: "Lire un groupe de mots, fermer les yeux, puis le redire aide à mieux copier en classe.",
        sur: ["lignes", "methode"],
      },
    ],
  },
  {
    theme: "Écrire un texte",
    notions: {
      phrases: ["ce1-fr28"],
      liens: ["ce1-fr29"],
      texte: ["ce1-fr28", "ce1-fr32", "ce2-fr21", "ce2-fr22"],
      texteSuivi: ["ce1-fr32", "ce2-fr22"],
      relecture: ["ce1-fr30", "ce1-fr31", "ce2-fr23"],
      motsPrecis: ["ce1-fr38", "ce1-fr44", "ce2-fr29", "ce2-fr36"],
    },
    NA: [
      {
        phrase:
          "Écrire plusieurs phrases qui se suivent est encore difficile. À travailler d'abord : dire son histoire avant de l'écrire.",
        sur: ["texte"],
      },
    ],
    PA: [
      {
        phrase: "Quelques phrases sont écrites ; les relier entre elles est la prochaine étape.",
        sur: ["phrases"],
        reste: ["liens"],
        auPlus: { texteSuivi: "PA" },
        ou: { sur: ["texteSuivi", "texte"] },
      },
    ],
    A: [
      {
        phrase: "{N} écrit un texte de plusieurs phrases qui s'enchainent, puis l'améliore.",
        sur: ["texteSuivi", "relecture"],
      },
    ],
    D: [
      {
        phrase: "Les textes sont organisés, avec des mots précis et des phrases variées.",
        sur: ["texteSuivi"],
        auMoins: { motsPrecis: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Raconter à l'oral une histoire ou un souvenir, dans l'ordre, aide à préparer un texte.",
        sur: ["texte", "liens"],
        aussi: ["ce1-fr31", "ce2-fr20"],
      },
    ],
  },
  {
    theme: "Parler",
    notions: {
      raconter: ["ce1-fr34", "ce2-fr25"],
      echanger: ["ce1-fr36", "ce2-fr27"],
      motsPrecis: ["ce1-fr38", "ce1-fr44", "ce2-fr29", "ce2-fr36"],
    },
    NA: [
      {
        phrase:
          "Raconter ou expliquer avec des phrases complètes n'est pas encore acquis. Prochaine étape : préparer deux ou trois idées.",
        sur: ["raconter"],
      },
    ],
    PA: [
      {
        phrase: "{N} raconte et explique ; présenter ses idées dans l'ordre demande encore de l'entrainement.",
        sur: ["raconter"],
      },
    ],
    A: [{ phrase: "Les récits et les explications sont clairs et bien ordonnés.", sur: ["raconter"] }],
    D: [
      {
        phrase: "{N} s'exprime avec précision et s'appuie sur ce que les autres ont dit.",
        sur: ["raconter", "echanger"],
        auMoins: { motsPrecis: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Raconter un livre, un film ou une sortie aide à prendre la parole.",
        sur: ["raconter"],
        aussi: ["ce2-fr26"],
      },
    ],
  },
  {
    theme: "Écouter et retenir",
    notions: { ecouter: ["ce1-fr33", "ce2-fr24"] },
    NA: [
      {
        phrase:
          "Retenir une information entendue est encore à apprendre. À travailler d'abord : savoir ce que l'on cherche avant d'écouter.",
        sur: ["ecouter"],
      },
    ],
    PA: [
      {
        phrase: "L'idée principale d'un texte écouté est comprise ; retenir les détails est encore à travailler.",
        sur: ["ecouter"],
      },
    ],
    A: [{ phrase: "Les informations importantes d'un texte écouté sont comprises et retenues.", sur: ["ecouter"] }],
    D: [{ phrase: "{N} redit avec ses propres mots l'essentiel d'un long texte écouté.", sur: ["ecouter"] }],
    conseils: [
      {
        phrase:
          "Écouter ensemble une histoire ou une courte émission, puis en redire l'essentiel, aide à retenir ce que l'on entend.",
        sur: ["ecouter"],
      },
    ],
  },
  {
    theme: "Vocabulaire",
    notions: { sens: ["ce1-fr38", "ce2-fr29"], emploi: ["ce1-fr44", "ce2-fr36"] },
    NA: [
      {
        phrase: "Les mots étudiés sont encore à retenir. Prochaine étape : en réutiliser quelques-uns à l'oral.",
        sur: ["sens"],
        auPlus: { emploi: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mots étudiés sont compris ; les réutiliser à l'écrit est la prochaine étape.",
        sur: ["sens"],
        reste: ["emploi"],
      },
    ],
    A: [{ phrase: "Les mots étudiés sont compris et réutilisés, à l'oral comme à l'écrit.", sur: ["emploi", "sens"] }],
    D: [{ phrase: "{N} choisit le mot juste et explique la différence avec un mot proche.", sur: ["emploi"] }],
    conseils: [
      {
        phrase: "Chercher ensemble le sens d'un mot nouveau, puis le replacer dans une phrase, aide à le retenir.",
        sur: ["sens", "emploi"],
        aussi: ["ce1-fr9", "ce2-fr8", "ce1-fr39", "ce2-fr31", "ce1-fr40", "ce2-fr32", "ce1-fr42", "ce2-fr30"],
      },
    ],
  },
  {
    theme: "Reconnaitre les sortes de mots",
    notions: { sortesDeMots: ["ce1-fr51", "ce2-fr41"], sujetEtVerbe: ["ce1-fr53", "ce2-fr44"] },
    NA: [
      {
        phrase:
          "Distinguer un nom, un verbe et un adjectif est encore difficile. À travailler d'abord : trouver le verbe de la phrase.",
        sur: ["sortesDeMots"],
        auPlus: { sujetEtVerbe: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "Les noms et les verbes sont reconnus ; reconnaitre les autres mots, comme les adjectifs, demande encore de l'entrainement.",
        sur: ["sortesDeMots"],
      },
    ],
    A: [
      {
        phrase: "Les noms, les verbes, les adjectifs et les autres mots étudiés sont reconnus.",
        sur: ["sortesDeMots"],
      },
    ],
    D: [
      {
        phrase: "{N} explique comment reconnaitre un nom, un verbe ou un adjectif dans une phrase nouvelle.",
        sur: ["sortesDeMots"],
      },
    ],
    conseils: [
      {
        phrase:
          "Chercher à tour de rôle un nom, un verbe et un adjectif dans une phrase, comme un jeu, aide à les reconnaitre.",
        sur: ["sortesDeMots"],
      },
    ],
  },
  {
    theme: "Accorder",
    notions: {
      sujetEtVerbe: ["ce1-fr53", "ce2-fr44"],
      accords: ["ce1-fr22", "ce1-fr52", "ce2-fr43"],
      tousLesAccords: ["ce1-fr22", "ce1-fr52", "ce1-fr53", "ce2-fr18", "ce2-fr43", "ce2-fr44"],
      sortesDeMots: ["ce1-fr51", "ce2-fr41"],
      ecrits: ["ce1-fr28", "ce1-fr32", "ce2-fr21", "ce2-fr22"],
    },
    NA: [
      {
        phrase:
          "Retrouver le verbe et son sujet n'est pas encore acquis. Prochaine étape : dire la phrase au passé pour entendre le mot qui change.",
        sur: ["sujetEtVerbe"],
        auPlus: { sortesDeMots: "A" },
      },
    ],
    PA: [
      {
        phrase: "Le verbe est retrouvé dans une phrase simple ; trouver son sujet est encore à travailler.",
        sur: ["sujetEtVerbe"],
      },
    ],
    A: [{ phrase: "{N} retrouve le verbe et son sujet dans une phrase.", sur: ["sujetEtVerbe"] }],
    D: [
      {
        phrase: "Les accords étudiés sont faits sans aide, même dans ses propres textes.",
        sur: ["accords", "tousLesAccords"],
        auMoins: { ecrits: "PA" },
      },
    ],
    conseils: [
      {
        phrase: "Changer une phrase à l'oral (« il joue », « ils jouent ») aide à retrouver le sujet et son verbe.",
        sur: ["sujetEtVerbe", "accords"],
        aussi: ["ce1-fr48", "ce2-fr39"],
      },
    ],
  },
  {
    theme: "Conjugaison",
    notions: { verbes: ["ce1-fr55", "ce2-fr45"], ecrits: ["ce1-fr28", "ce1-fr32", "ce2-fr21", "ce2-fr22"] },
    NA: [
      {
        phrase: "Les verbes étudiés sont encore à retenir. À travailler d'abord : « être » et « avoir » au présent.",
        sur: ["verbes"],
      },
    ],
    PA: [{ phrase: "Le présent est connu ; les autres temps étudiés sont encore à travailler.", sur: ["verbes"] }],
    A: [{ phrase: "Les verbes étudiés sont bien conjugués.", sur: ["verbes"] }],
    D: [
      {
        phrase: "Les temps étudiés sont bien employés, même dans ses propres textes.",
        sur: ["verbes"],
        auMoins: { ecrits: "PA" },
      },
    ],
    conseils: [
      {
        phrase: "Redire une phrase avec « hier », « aujourd'hui » et « demain » aide à retenir les conjugaisons.",
        sur: ["verbes"],
        aussi: ["ce1-fr54", "ce2-fr46"],
      },
    ],
  },
  {
    theme: "Les nombres",
    notions: {
      groupes: ["ce1-ma2", "ce2-ma2"],
      lecture: ["ce1-ma3", "ce2-ma3"],
      valeurDesChiffres: ["ce1-ma5", "ce2-ma4"],
      comparaison: ["ce1-ma6", "ce2-ma5"],
      decompositions: ["ce1-ma4", "ce2-ma4"],
      operations: ["ce1-ma14", "ce2-ma11", "ce2-ma14"],
    },
    NA: [
      {
        phrase:
          "Passer des unités aux dizaines et aux centaines est encore à apprendre. Prochaine étape : former des groupes de dix, puis de cent.",
        sur: ["groupes"],
        auPlus: { valeurDesChiffres: "PA", decompositions: "PA", operations: "A" },
      },
    ],
    PA: [
      {
        phrase: "Les nombres étudiés sont lus et écrits ; dire ce que vaut chaque chiffre est la prochaine étape.",
        sur: ["lecture"],
        reste: ["valeurDesChiffres"],
        auPlus: { decompositions: "PA" },
      },
    ],
    A: [{ phrase: "Les nombres étudiés sont lus, écrits et comparés sans erreur.", sur: ["lecture", "comparaison"] }],
    D: [
      { phrase: "{N} décompose les nombres de plusieurs façons et s'en sert pour calculer.", sur: ["decompositions"] },
    ],
    conseils: [
      {
        phrase: "Lire et comparer les nombres du quotidien (prix, pages, distances) aide à les connaitre.",
        sur: ["lecture", "comparaison", "valeurDesChiffres"],
      },
    ],
  },
  {
    theme: "Les fractions",
    notions: {
      sens: ["ce1-ma9", "ce1-ma10", "ce2-ma7"],
      comparaison: ["ce1-ma12", "ce2-ma8"],
      calcul: ["ce1-ma13", "ce2-ma9"],
    },
    NA: [
      {
        phrase:
          "Comprendre ce que veut dire « un quart » ou « un tiers » est encore difficile. À travailler d'abord : partager en parts égales.",
        sur: ["sens"],
        auPlus: { comparaison: "PA", calcul: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les fractions simples sont reconnues ; les comparer demande encore de l'entrainement.",
        sur: ["sens"],
        reste: ["comparaison"],
      },
    ],
    A: [{ phrase: "{N} comprend les fractions étudiées et s'en sert pour calculer.", sur: ["sens", "calcul"] }],
    D: [{ phrase: "Les problèmes avec des fractions sont résolus, et la méthode est expliquée.", sur: ["calcul"] }],
    conseils: [
      {
        phrase: "Plier une feuille ou partager un gâteau en parts égales donne du sens aux fractions.",
        sur: ["sens", "comparaison", "calcul"],
        aussi: ["ce1-ma11", "ce2-ma6"],
      },
    ],
  },
  {
    theme: "Les opérations posées",
    notions: { operations: ["ce1-ma14", "ce2-ma11", "ce2-ma14"], additionsEtSoustractions: ["ce1-ma14", "ce2-ma11"] },
    NA: [
      {
        phrase:
          "Poser une opération n'est pas encore acquis. Prochaine étape : bien aligner les chiffres et commencer par les unités.",
        sur: ["operations"],
      },
    ],
    PA: [
      {
        phrase: "Les additions posées sont justes ; les soustractions demandent encore de l'entrainement.",
        sur: ["additionsEtSoustractions", "operations"],
      },
    ],
    A: [{ phrase: "Les opérations posées étudiées sont justes.", sur: ["operations"] }],
    D: [
      {
        phrase: "Les opérations posées sont justes, et le résultat est vérifié d'une autre façon.",
        sur: ["operations"],
      },
    ],
    conseils: [
      {
        phrase: "Estimer ensemble le total des courses avant de payer aide à vérifier un calcul.",
        sur: ["additionsEtSoustractions"],
      },
    ],
  },
  {
    theme: "Multiplier et partager",
    notions: {
      multiplication: ["ce1-ma15"],
      partage: ["ce1-ma30", "ce2-ma13"],
      choix: ["ce1-ma30", "ce2-ma26"],
      choixEtPartage: ["ce1-ma30", "ce2-ma13", "ce2-ma26"],
    },
    NA: [
      {
        phrase:
          "Comprendre ce que veut dire « 4 fois 3 » est encore à apprendre. À travailler d'abord : le montrer avec des paquets d'objets.",
        sur: ["multiplication"],
        auPlus: { partage: "PA", choix: "PA" },
      },
    ],
    PA: [
      {
        phrase: "La multiplication est comprise ; partager en parts égales est la prochaine étape.",
        sur: ["multiplication"],
        reste: ["partage"],
      },
    ],
    A: [{ phrase: "{N} sait quand il faut multiplier et quand il faut partager.", sur: ["choix", "choixEtPartage"] }],
    D: [{ phrase: "Le lien entre une multiplication et un partage est bien expliqué.", sur: ["partage"] }],
    conseils: [
      {
        phrase:
          "Partager des billes ou des gâteaux en parts égales, puis compter le tout, aide à comprendre la multiplication et la division.",
        sur: ["multiplication", "partage"],
      },
    ],
  },
  {
    theme: "Les tables et le calcul de tête",
    notions: {
      tables: ["ce1-ma17", "ce1-ma18", "ce2-ma15", "ce2-ma16"],
      multiplications: ["ce1-ma18", "ce2-ma16"],
      calculs: [
        "ce1-ma20",
        "ce1-ma21",
        "ce1-ma22",
        "ce1-ma23",
        "ce1-ma25",
        "ce2-ma18",
        "ce2-ma19",
        "ce2-ma20",
        "ce2-ma21",
        "ce2-ma22",
      ],
    },
    NA: [
      {
        phrase: "Les tables étudiées sont encore à retenir. Prochaine étape : les tables de 2, de 5 et de 10.",
        sur: ["multiplications"],
      },
    ],
    PA: [{ phrase: "Une partie des tables étudiées est connue ; les autres sont encore à retenir.", sur: ["tables"] }],
    A: [{ phrase: "Les tables étudiées sont connues et utilisées pour calculer de tête.", sur: ["tables", "calculs"] }],
    D: [
      {
        phrase: "{N} calcule de tête vite et juste, avec des méthodes variées.",
        sur: ["calculs"],
        auMoins: { tables: "PA" },
      },
    ],
    conseils: [
      {
        phrase: "Réviser à l'oral les tables déjà étudiées, quelques minutes par jour, aide à les retenir.",
        sur: ["tables"],
        aussi: [
          "ce1-ma19",
          "ce1-ma25",
          "ce1-ma26",
          "ce2-ma14",
          "ce2-ma17",
          "ce2-ma20",
          "ce2-ma21",
          "ce2-ma22",
          "ce2-ma23",
        ],
      },
    ],
  },
  {
    theme: "Les problèmes",
    notions: {
      problemes: [
        "ce1-ma27",
        "ce1-ma28",
        "ce1-ma29",
        "ce1-ma30",
        "ce1-ma31",
        "ce2-ma24",
        "ce2-ma25",
        "ce2-ma26",
        "ce2-ma27",
        "ce2-ma28",
      ],
      uneEtape: ["ce1-ma27", "ce1-ma28", "ce1-ma30", "ce2-ma24", "ce2-ma26"],
      deuxEtapes: ["ce1-ma29", "ce1-ma31", "ce2-ma25", "ce2-ma27"],
    },
    NA: [
      {
        phrase:
          "Choisir la bonne opération est encore difficile. À travailler d'abord : dessiner ce que raconte le problème.",
        sur: ["problemes"],
      },
    ],
    PA: [
      {
        phrase: "Les problèmes à une étape sont réussis ; ceux à deux étapes sont encore difficiles.",
        sur: ["uneEtape"],
        reste: ["deuxEtapes"],
      },
    ],
    A: [{ phrase: "{N} résout les problèmes étudiés et trouve les bons calculs.", sur: ["problemes"] }],
    D: [
      { phrase: "Des problèmes d'un type nouveau sont résolus, et la méthode est bien expliquée.", sur: ["problemes"] },
    ],
    conseils: [
      {
        phrase: "Chercher ensemble des problèmes de la vie courante (achats, partages) aide à choisir le bon calcul.",
        sur: ["problemes"],
      },
    ],
  },
  {
    theme: "Les longueurs, les masses et, au CE2, les contenances",
    notions: {
      unites: ["ce1-ma32", "ce1-ma35", "ce2-ma30", "ce2-ma33", "ce2-ma34"],
      mesures: ["ce1-ma33", "ce2-ma34"],
      estimations: ["ce1-ma33", "ce2-ma31", "ce2-ma34"],
    },
    NA: [
      {
        phrase:
          "Choisir la bonne unité de mesure n'est pas encore acquis. Prochaine étape : comparer avec un objet que l'on connait bien.",
        sur: ["unites"],
        auPlus: { estimations: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mesures sont justes ; passer d'une unité à l'autre est la prochaine étape.",
        sur: ["mesures"],
        reste: ["unites"],
      },
    ],
    A: [
      {
        phrase: "Les mesures sont justes, et le passage d'une unité à l'autre est réussi.",
        sur: ["mesures", "unites"],
      },
    ],
    D: [{ phrase: "{N} repère une mesure impossible et explique pourquoi.", sur: ["estimations"] }],
    conseils: [
      {
        phrase: "Peser et mesurer en cuisinant ou en bricolant donne du sens aux unités.",
        sur: ["unites", "mesures", "estimations"],
        aussi: ["ce1-ma34", "ce1-qm1", "ce2-qm1"],
      },
    ],
  },
  {
    theme: "La monnaie",
    notions: { sommes: ["ce1-ma36", "ce1-ma37", "ce2-ma35"], achats: ["ce1-ma37", "ce2-ma35"] },
    NA: [
      {
        phrase:
          "Compter une somme en euros et en centimes est encore à apprendre. À travailler d'abord : compter les euros, puis les centimes.",
        sur: ["sommes"],
      },
    ],
    PA: [
      {
        phrase: "Les sommes sont comptées sans erreur ; rendre la monnaie demande encore de l'entrainement.",
        sur: ["achats", "sommes"],
      },
    ],
    A: [{ phrase: "{N} compte une somme en euros et en centimes et rend la monnaie.", sur: ["achats", "sommes"] }],
    D: [{ phrase: "Les problèmes d'achats sont résolus sans aide, avec des euros et des centimes.", sur: ["achats"] }],
    conseils: [
      {
        phrase: "Préparer ensemble la somme exacte pour payer un achat aide à compter la monnaie.",
        sur: ["sommes", "achats"],
      },
    ],
  },
  {
    theme: "L'heure et les durées",
    notions: { lecture: ["ce1-ma38", "ce2-ma36"], durees: ["ce1-ma40", "ce2-ma37"] },
    NA: [
      {
        phrase: "Lire l'heure est encore difficile. Prochaine étape : les heures justes et les demi-heures.",
        sur: ["lecture"],
        auPlus: { durees: "PA" },
      },
    ],
    PA: [
      { phrase: "L'heure est lue ; calculer une durée est encore à travailler.", sur: ["lecture"], reste: ["durees"] },
    ],
    A: [{ phrase: "L'heure est bien lue, et les durées sont calculées sans erreur.", sur: ["lecture", "durees"] }],
    D: [{ phrase: "{N} calcule de tête des durées qui changent d'heure, comme de 9 h 45 à 10 h 15.", sur: ["durees"] }],
    conseils: [
      {
        phrase:
          "Chercher ensemble combien de temps il reste avant une sortie ou un repas aide à comprendre les durées.",
        sur: ["durees", "lecture"],
        aussi: ["ce1-ma39"],
      },
    ],
  },
  {
    theme: "Les figures",
    notions: { figures: ["ce1-ma44", "ce2-ma40"], traces: ["ce1-ma46", "ce2-ma42"] },
    NA: [
      {
        phrase:
          "Reconnaitre les figures étudiées n'est pas encore acquis. À travailler d'abord : compter leurs côtés et leurs sommets.",
        sur: ["figures"],
        auPlus: { traces: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les figures sont reconnues ; les décrire avec les mots exacts est la prochaine étape.",
        sur: ["figures"],
      },
    ],
    A: [{ phrase: "Les figures étudiées sont reconnues et bien décrites.", sur: ["figures"] }],
    D: [
      { phrase: "{N} décrit une figure assez précisément pour qu'on puisse la tracer sans la voir.", sur: ["figures"] },
    ],
    conseils: [
      {
        phrase: "Plier une feuille pour y trouver un carré, un rectangle ou un triangle aide à mieux voir les figures.",
        sur: ["figures"],
        aussi: ["ce1-ma45", "ce2-ma41"],
      },
    ],
  },
  {
    theme: "Les solides",
    notions: { noms: ["ce1-ma41", "ce2-ma38"], description: ["ce1-ma42", "ce2-ma38"], nomsEtDescription: ["ce2-ma38"] },
    NA: [
      {
        phrase:
          "Nommer les solides étudiés est encore à apprendre. Prochaine étape : les trier en les prenant en main.",
        sur: ["noms"],
        auPlus: { description: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les solides sont nommés ; compter leurs faces et leurs sommets demande encore de l'entrainement.",
        sur: ["noms"],
        reste: ["description"],
        ou: { sur: ["nomsEtDescription"] },
      },
    ],
    A: [{ phrase: "{N} nomme et décrit les solides étudiés.", sur: ["noms", "description"] }],
    D: [
      { phrase: "Les solides sont décrits assez précisément pour être devinés sans être vus.", sur: ["description"] },
    ],
    conseils: [
      {
        phrase:
          "Chercher dans la cuisine des objets en forme de cube, de pavé ou de cylindre aide à reconnaitre les solides.",
        sur: ["noms", "description"],
      },
    ],
  },
  {
    theme: "Tracer avec les instruments",
    notions: { traces: ["ce1-ma46", "ce2-ma42"] },
    NA: [
      {
        phrase:
          "Utiliser la règle et l'équerre est encore difficile. À travailler d'abord : poser l'équerre sur un angle pour vérifier qu'il est droit.",
        sur: ["traces"],
      },
    ],
    PA: [
      {
        phrase: "Les tracés à la règle sont réussis ; ceux à l'équerre ou au compas sont encore à travailler.",
        sur: ["traces"],
      },
    ],
    A: [{ phrase: "Les figures étudiées sont tracées avec les bons instruments.", sur: ["traces"] }],
    D: [{ phrase: "{N} reproduit des figures complexes avec des tracés précis.", sur: ["traces"] }],
    conseils: [
      { phrase: "Dessiner des frises à la règle, pour s'amuser, rend les gestes plus précis.", sur: ["traces"] },
    ],
  },
  {
    theme: "Se repérer et se déplacer",
    notions: { trajet: ["ce1-ma49"] },
    NA: [
      {
        phrase:
          "Suivre un trajet écrit avec des flèches n'est pas encore acquis. Prochaine étape : le faire en marchant dans la classe.",
        sur: ["trajet"],
      },
    ],
    PA: [{ phrase: "Un trajet est suivi ; l'écrire avec des flèches est encore à travailler.", sur: ["trajet"] }],
    A: [{ phrase: "{N} suit un trajet et l'écrit avec des flèches.", sur: ["trajet"] }],
    D: [{ phrase: "Un long trajet est écrit avec des flèches, sans erreur.", sur: ["trajet"] }],
    conseils: [
      {
        phrase: "Suivre un trajet sur un plan pendant une promenade aide à se repérer.",
        sur: ["trajet"],
        aussi: ["ce1-ma47"],
      },
    ],
  },
  {
    theme: "La symétrie",
    notions: { symetrie: ["ce2-ma43"] },
    NA: [
      {
        phrase:
          "Voir si une figure est symétrique est encore à apprendre. À travailler d'abord : la plier pour vérifier.",
        sur: ["symetrie"],
      },
    ],
    PA: [
      { phrase: "Les axes de symétrie sont trouvés ; compléter une figure est la prochaine étape.", sur: ["symetrie"] },
    ],
    A: [{ phrase: "Les axes de symétrie sont trouvés, et les figures sont bien complétées.", sur: ["symetrie"] }],
    D: [{ phrase: "{N} complète des figures symétriques complexes sans aide.", sur: ["symetrie"] }],
    conseils: [
      {
        phrase: "Plier et découper du papier pour faire des formes symétriques aide à comprendre la symétrie.",
        sur: ["symetrie"],
      },
    ],
  },
  {
    theme: "Les tableaux et les graphiques",
    notions: { lecture: ["ce1-ma51", "ce2-ma45"] },
    NA: [
      {
        phrase:
          "Trouver une réponse dans un tableau est encore difficile. Prochaine étape : lire le titre, puis les lignes et les colonnes.",
        sur: ["lecture"],
      },
    ],
    PA: [
      {
        phrase: "Les tableaux sont lus ; répondre à partir d'un graphique demande encore de l'entrainement.",
        sur: ["lecture"],
      },
    ],
    A: [{ phrase: "{N} lit les tableaux et les graphiques étudiés.", sur: ["lecture"] }],
    D: [{ phrase: "Un graphique nouveau est lu et bien expliqué.", sur: ["lecture"] }],
    conseils: [
      {
        phrase: "Lire ensemble un tableau d'horaires ou un graphique de la météo aide à s'y repérer.",
        sur: ["lecture"],
        aussi: ["ce2-ma46"],
      },
    ],
  },
];

export { THEMES_CE };

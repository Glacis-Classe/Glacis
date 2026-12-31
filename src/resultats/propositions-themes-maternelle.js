/* Résultats · propositions : les phrases de la petite, de la moyenne et de la grande section,
   thème par thème. Trois degrés, comme la synthèse nationale de fin de grande section : pas encore (NA), en voie de
   réussite (PA), réussit souvent (A) ; « dépassé » se dit donc avec les phrases d'« atteint ».
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes à faire relire par Franck VARAULT avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes de la maternelle : langage, nombres et formes, puis les autres domaines. @type {Theme[]} */
const THEMES_DE_LA_MATERNELLE = [
  {
    theme: "Les mots",
    notions: { mots: ["ps-fr1", "ps-fr2", "ms-fr1", "ms-fr2", "ms-fr3", "gs-fr1", "gs-fr2", "gs-fr3"] },
    NA: [
      {
        phrase: "Redire les mots appris en classe est encore difficile. Prochaine étape : les montrer sur une image.",
        sur: ["mots"],
      },
    ],
    PA: [{ phrase: "{N} comprend les mots appris ; les utiliser en parlant est encore à travailler.", sur: ["mots"] }],
    A: [{ phrase: "{N} utilise les mots appris en classe.", sur: ["mots"] }],
    conseils: [
      {
        phrase: "Nommer ce que l'on voit et ce que l'on fait, à table ou en promenade, enrichit le langage.",
        sur: ["mots"],
        aussi: ["ps-fr3", "ps-fr4", "ms-fr4", "gs-fr4"],
      },
    ],
  },
  {
    theme: "Les phrases",
    notions: { phrases: ["ps-fr7", "ms-fr7", "gs-fr7"] },
    NA: [
      {
        phrase:
          "Faire des phrases plus longues est encore difficile. À travailler d'abord : allonger une petite phrase avec un adulte.",
        sur: ["phrases"],
      },
    ],
    PA: [
      { phrase: "{N} fait des phrases courtes ; en faire de plus longues est la prochaine étape.", sur: ["phrases"] },
    ],
    A: [{ phrase: "Les phrases sont complètes et bien construites.", sur: ["phrases"] }],
    conseils: [
      {
        phrase:
          "Redire la phrase de l'enfant en l'allongeant un peu, en français ou dans une autre langue, l'aide à construire ses phrases.",
        sur: ["phrases"],
        aussi: ["ps-fr5", "ps-fr6", "ms-fr5", "ms-fr6", "gs-fr5", "gs-fr6"],
      },
    ],
  },
  {
    theme: "Parler avec les autres",
    notions: { echanger: ["ps-fr10", "ms-fr12", "gs-fr12"], raconter: ["ps-fr11", "ms-fr10", "gs-fr10", "gs-fr11"] },
    NA: [
      {
        phrase:
          "Participer à une conversation est encore difficile. Prochaine étape : répondre à un adulte, puis à un autre enfant.",
        sur: ["echanger"],
      },
    ],
    PA: [
      {
        phrase: "{N} parle avec un adulte ; prendre la parole dans un groupe demande encore du temps.",
        sur: ["echanger"],
      },
    ],
    A: [{ phrase: "{N} raconte ce qui s'est passé et répond aux autres.", sur: ["raconter", "echanger"] }],
    conseils: [
      {
        phrase:
          "Parler de la journée et raconter des histoires, en français ou dans une autre langue, aide à mieux parler.",
        sur: ["echanger", "raconter"],
      },
    ],
  },
  {
    theme: "Bien prononcer",
    notions: { prononciation: ["ps-fr8", "ms-fr8", "ms-fr9", "gs-fr8", "gs-fr9"] },
    NA: [
      {
        phrase:
          "Certains sons sont encore difficiles à prononcer. À travailler d'abord : les écouter et les redire dans des comptines.",
        sur: ["prononciation"],
      },
    ],
    PA: [{ phrase: "{N} se fait comprendre ; quelques sons sont encore à travailler.", sur: ["prononciation"] }],
    A: [{ phrase: "Les sons étudiés sont prononcés clairement.", sur: ["prononciation"] }],
    conseils: [
      {
        phrase: "Dire ensemble des comptines aide à bien prononcer.",
        sur: ["prononciation"],
        aussi: ["ps-fr9", "ps-fr12", "ps-fr18", "ms-fr11", "ms-fr15"],
      },
    ],
  },
  {
    theme: "Les syllabes",
    notions: { syllabes: ["ps-fr17", "ms-fr16", "ms-fr18"], rythme: ["ps-fr17", "ms-fr16"], comptage: ["ms-fr18"] },
    NA: [
      {
        phrase:
          "Repérer les syllabes d'un mot est encore à apprendre. Prochaine étape : taper dans ses mains pour chaque syllabe.",
        sur: ["syllabes"],
      },
    ],
    PA: [
      {
        phrase: "{N} tape dans ses mains les syllabes d'un mot ; les compter est encore à travailler.",
        sur: ["rythme"],
        reste: ["comptage"],
        ou: { sur: ["comptage", "syllabes"] },
      },
    ],
    A: [{ phrase: "Les syllabes d'un mot sont repérées et comptées.", sur: ["comptage", "syllabes"] }],
    conseils: [
      {
        phrase: "Taper dans ses mains les syllabes des prénoms de la famille aide à les repérer.",
        sur: ["syllabes"],
        aussi: ["ms-fr17", "gs-fr17", "gs-fr36"],
      },
    ],
  },
  {
    theme: "Les sons",
    notions: { sons: ["ms-fr13", "ms-fr14", "gs-fr15", "gs-fr19"], motsEcrits: ["gs-fr38", "gs-fr41"] },
    NA: [
      {
        phrase: "Repérer un son dans un mot est encore difficile. À travailler d'abord : l'écouter dans une comptine.",
        sur: ["sons"],
        auPlus: { motsEcrits: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} repère un son au début d'un mot ; le repérer ailleurs dans le mot est la prochaine étape.",
        sur: ["sons"],
      },
    ],
    A: [{ phrase: "{N} repère un son étudié dans un mot.", sur: ["sons"] }],
    conseils: [
      {
        phrase: "Chercher des mots qui commencent comme son prénom, à l'oral, aide à repérer les sons.",
        sur: ["sons"],
      },
    ],
  },
  {
    theme: "Les rimes",
    notions: { rimes: ["gs-fr18"] },
    NA: [
      {
        phrase:
          "Reconnaitre deux mots qui riment n'est pas encore acquis. Prochaine étape : écouter la fin des mots dans les comptines.",
        sur: ["rimes"],
      },
    ],
    PA: [
      { phrase: "{N} reconnait deux mots qui riment ; en trouver un autre demande encore du temps.", sur: ["rimes"] },
    ],
    A: [{ phrase: "{N} trouve des mots qui riment.", sur: ["rimes"] }],
    conseils: [{ phrase: "Chercher des mots qui riment, comme un jeu, aide à repérer les sons.", sur: ["rimes"] }],
  },
  {
    theme: "Les lettres",
    notions: { lettres: ["ps-fr19", "ms-fr19", "gs-fr20", "gs-fr22"], motsEcrits: ["gs-fr38", "gs-fr41"] },
    NA: [
      {
        phrase: "Nommer les lettres est encore à apprendre. À travailler d'abord : celles de son prénom.",
        sur: ["lettres"],
        auPlus: { motsEcrits: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait une partie des lettres étudiées ; les autres sont encore à apprendre.",
        sur: ["lettres"],
      },
    ],
    A: [{ phrase: "Les lettres étudiées sont reconnues et nommées.", sur: ["lettres"] }],
    conseils: [
      {
        phrase: "Retrouver les lettres de son prénom sur les affiches ou les emballages aide à les reconnaitre.",
        sur: ["lettres"],
        aussi: ["ps-fr20", "ms-fr20", "ms-fr21", "gs-fr21"],
      },
    ],
  },
  {
    theme: "Les histoires",
    notions: {
      histoires: ["ps-fr26", "ms-fr30", "ms-fr31", "gs-fr31"],
      personnages: ["ps-fr25", "ms-fr29", "gs-fr28"],
      comprehension: ["ps-fr26", "ms-fr30"],
      recit: ["ms-fr31", "gs-fr31"],
    },
    NA: [
      {
        phrase:
          "Comprendre une histoire lue est encore difficile. Prochaine étape : retrouver sur les images ce qui se passe.",
        sur: ["comprehension"],
      },
      {
        phrase:
          "Raconter une histoire en entier est encore difficile. Prochaine étape : la raconter à plusieurs, avec les images du livre.",
        sur: ["recit"],
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait les personnages ; dire ce qu'ils font est encore à travailler.",
        sur: ["personnages"],
        reste: ["histoires"],
      },
    ],
    A: [
      { phrase: "{N} raconte avec ses mots une histoire connue.", sur: ["recit", "histoires"] },
      { phrase: "{N} comprend les histoires lues.", sur: ["comprehension"] },
    ],
    conseils: [
      {
        phrase: "Écouter une histoire chaque jour, puis parler des images, aide à comprendre les récits.",
        sur: ["histoires", "personnages"],
        aussi: ["gs-fr29", "gs-fr30"],
      },
    ],
  },
  {
    theme: "Le geste d'écriture",
    notions: {
      traces: ["ps-fr27", "ps-fr28", "ms-fr33", "ms-fr34", "gs-fr33", "gs-fr34", "gs-fr35"],
      premiersTraces: ["ps-fr27", "ps-fr28"],
      lettres: ["ms-fr33", "ms-fr34", "gs-fr33", "gs-fr34", "gs-fr35"],
    },
    NA: [
      {
        phrase:
          "Guider son geste pour tracer n'est pas encore acquis. À travailler d'abord : des traits simples, avec un gros crayon ou un pinceau.",
        sur: ["premiersTraces"],
      },
      {
        phrase:
          "Tracer les lettres étudiées est encore difficile. À travailler d'abord : les traits, les ronds et les boucles.",
        sur: ["lettres"],
      },
    ],
    PA: [
      {
        phrase: "{N} trace les formes étudiées avec un modèle ; gagner en précision est la prochaine étape.",
        sur: ["traces"],
      },
    ],
    A: [{ phrase: "Les formes ou les lettres étudiées sont tracées avec précision.", sur: ["traces"] }],
    conseils: [
      {
        phrase: "Dessiner, découper et modeler rend le geste plus précis.",
        sur: ["traces"],
        aussi: ["ms-fr32", "gs-fr32"],
      },
    ],
  },
  {
    theme: "Les écrits de la classe",
    notions: { usages: ["ps-fr24", "ms-fr26", "gs-fr25"], ecritsConnus: ["ps-fr23"], ecritsEtUsages: ["ms-fr26"] },
    NA: [
      {
        phrase:
          "Dire à quoi sert un livre, une affiche ou une recette est encore à apprendre. Prochaine étape : reconnaitre les écrits de la classe.",
        sur: ["usages"],
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait quelques écrits de la classe ; dire à quoi ils servent demande encore du temps.",
        sur: ["ecritsConnus"],
        reste: ["usages"],
        ou: { sur: ["ecritsEtUsages"] },
      },
    ],
    A: [
      {
        phrase: "{N} sait à quoi servent les écrits de la classe, comme un livre, une affiche ou une recette.",
        sur: ["usages"],
      },
    ],
    conseils: [
      {
        phrase: "Montrer une recette, un plan ou un message et dire à quoi il sert aide à comprendre l'écrit.",
        sur: ["usages", "ecritsConnus"],
        aussi: ["ms-fr27", "ms-fr28", "gs-fr26", "gs-fr27"],
      },
    ],
  },
  {
    theme: "Les autres langues",
    notions: { langues: ["ps-fr22", "ms-fr23", "ms-fr25"] },
    NA: [
      {
        phrase:
          "Redire des mots d'une autre langue est encore difficile. À travailler d'abord : les chanter avec les autres.",
        sur: ["langues"],
      },
    ],
    PA: [
      {
        phrase:
          "{N} redit quelques mots d'une autre langue avec les autres ; les dire sans aide est encore à travailler.",
        sur: ["langues"],
      },
    ],
    A: [{ phrase: "Quelques mots d'une autre langue sont dits ou chantés.", sur: ["langues"] }],
    conseils: [
      {
        phrase: "Écouter des chansons ou des comptines dans d'autres langues aide à entendre de nouveaux sons.",
        sur: ["langues"],
        aussi: ["ps-fr21", "ms-fr24"],
      },
    ],
  },
  {
    theme: "Dessiner et écrire",
    notions: { dessinOuEcriture: ["ps-fr29"], essais: ["ps-fr30", "ms-fr37"] },
    NA: [
      {
        phrase:
          "Distinguer un dessin et un mot écrit n'est pas encore acquis. Prochaine étape : voir un adulte écrire ce que l'on dit.",
        sur: ["dessinOuEcriture"],
        auPlus: { essais: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} distingue un dessin et un mot écrit ; essayer d'écrire est la prochaine étape.",
        sur: ["dessinOuEcriture"],
        reste: ["essais"],
      },
    ],
    A: [{ phrase: "{N} trace des signes ou des lettres et dit ce que cela raconte.", sur: ["essais"] }],
    conseils: [
      {
        phrase: "Raconter son dessin, puis montrer son prénom écrit dessus, aide à distinguer un dessin et un mot.",
        sur: ["dessinOuEcriture", "essais"],
      },
    ],
  },
  {
    theme: "Les premiers essais d'écriture",
    notions: { essais: ["gs-fr38", "gs-fr41"] },
    NA: [
      {
        phrase:
          "Choisir des lettres pour écrire un mot est encore à apprendre. À travailler d'abord : dire le mot lentement pour entendre un son.",
        sur: ["essais"],
      },
    ],
    PA: [
      {
        phrase:
          "{N} essaie d'écrire avec les lettres connues ; choisir celle qui correspond au son entendu demande encore du temps.",
        sur: ["essais"],
      },
    ],
    A: [{ phrase: "{N} écrit un mot simple en écoutant ses sons.", sur: ["essais"] }],
    conseils: [
      {
        phrase: "Chercher à l'oral le premier son d'un mot, comme « sss » dans « soupe », prépare à écrire en classe.",
        sur: ["essais"],
        aussi: ["gs-fr23"],
      },
    ],
  },
  {
    theme: "Les quantités",
    notions: {
      quantites: ["ps-ma3", "ms-ma2", "gs-ma1"],
      decompositions: ["ps-ma5", "ms-ma4", "gs-ma3"],
      problemes: ["ps-ma8", "ms-ma9", "ms-ma10", "gs-ma10", "gs-ma11", "gs-ma14"],
    },
    NA: [
      {
        phrase:
          "Donner le nombre d'objets demandé est encore difficile. Prochaine étape : les poser un par un en les comptant.",
        sur: ["quantites"],
        auPlus: { decompositions: "PA", problemes: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} compte de petites quantités ; donner juste le nombre demandé est encore à travailler.",
        sur: ["quantites"],
      },
    ],
    A: [{ phrase: "{N} compte des objets et donne le nombre demandé.", sur: ["quantites"] }],
    conseils: [
      {
        phrase: "Compter les couverts en mettant la table aide à comprendre les quantités.",
        sur: ["quantites"],
        aussi: ["ps-ma1", "ps-ma4", "ms-ma1", "ms-ma3", "gs-ma2"],
      },
    ],
  },
  {
    theme: "Décomposer un nombre",
    notions: { decompositions: ["ps-ma5", "ms-ma4", "gs-ma3"] },
    NA: [
      {
        phrase:
          "Faire un même nombre de plusieurs façons n'est pas encore acquis. À travailler d'abord : 3, c'est 2 et encore 1.",
        sur: ["decompositions"],
      },
    ],
    PA: [
      {
        phrase:
          "{N} sait faire 3 de plusieurs façons ; le faire avec les autres nombres étudiés est la prochaine étape.",
        sur: ["decompositions"],
      },
    ],
    A: [{ phrase: "{N} montre un même nombre de plusieurs façons : 3, c'est 2 et encore 1.", sur: ["decompositions"] }],
    conseils: [
      {
        phrase: "Montrer un nombre avec les doigts des deux mains, de plusieurs façons, aide à le comprendre.",
        sur: ["decompositions"],
        aussi: ["ps-ma9"],
      },
    ],
  },
  {
    theme: "La suite des nombres",
    notions: { suite: ["ps-ma7", "ms-ma6", "gs-ma6"] },
    NA: [
      {
        phrase:
          "La suite des nombres étudiés est encore à apprendre. Prochaine étape : la dire avec les autres, dans une comptine.",
        sur: ["suite"],
      },
    ],
    PA: [{ phrase: "{N} dit les premiers nombres dans l'ordre ; la suite est encore à travailler.", sur: ["suite"] }],
    A: [{ phrase: "La suite des nombres étudiés est dite sans erreur.", sur: ["suite"] }],
    conseils: [
      {
        phrase: "Compter les marches en montant l'escalier aide à retenir la suite des nombres.",
        sur: ["suite"],
        aussi: ["ps-ma2", "gs-ma4"],
      },
    ],
  },
  {
    theme: "Les places et les rangs",
    notions: { rangs: ["ms-ma7", "gs-ma7"] },
    NA: [
      {
        phrase:
          "Dire à quelle place on est dans une file est encore à apprendre. À travailler d'abord : montrer le premier et le dernier.",
        sur: ["rangs"],
      },
    ],
    PA: [
      {
        phrase: "{N} avance du bon nombre de cases ; dire à quelle place on arrive est encore à travailler.",
        sur: ["rangs"],
      },
    ],
    A: [{ phrase: "{N} dit à quelle place on est dans une file ou sur une piste.", sur: ["rangs"] }],
    conseils: [
      {
        phrase: "Jouer au jeu de l'oie ou aux petits chevaux aide à se repérer dans la suite des nombres.",
        sur: ["rangs"],
        aussi: ["ms-ma8", "gs-ma8", "gs-ma9", "gs-ma12"],
      },
    ],
  },
  {
    theme: "Les petits problèmes",
    notions: {
      total: ["ps-ma8", "ms-ma9", "gs-ma10"],
      problemes: ["ps-ma8", "ms-ma9", "ms-ma10", "gs-ma10", "gs-ma11", "gs-ma14"],
    },
    NA: [
      {
        phrase: "Chercher combien il y en a en tout est encore difficile. Prochaine étape : le faire avec des objets.",
        sur: ["total"],
      },
    ],
    PA: [
      {
        phrase: "{N} cherche avec des objets ; trouver la réponse sans aide est la prochaine étape.",
        sur: ["problemes"],
      },
    ],
    A: [{ phrase: "De petits problèmes sont résolus avec des objets.", sur: ["problemes"] }],
    conseils: [
      { phrase: "Partager des fruits ou des cartes à jouer aide à résoudre de petits problèmes.", sur: ["problemes"] },
    ],
  },
  {
    theme: "Les formes",
    notions: { formes: ["ps-ma10", "ms-ma11"] },
    NA: [
      {
        phrase:
          "Reconnaitre une forme n'est pas encore acquis. À travailler d'abord : trouver toutes celles qui sont pareilles.",
        sur: ["formes"],
      },
    ],
    PA: [{ phrase: "{N} reconnait certaines formes ; les trier toutes demande encore du temps.", sur: ["formes"] }],
    A: [{ phrase: "{N} reconnait et trie les formes étudiées.", sur: ["formes"] }],
    conseils: [
      {
        phrase: "Encastrer, empiler et ranger des objets par forme aide à reconnaitre les formes.",
        sur: ["formes"],
        aussi: ["ps-ma11", "ms-ma12", "gs-ma18"],
      },
    ],
  },
  {
    theme: "Nommer les formes",
    notions: { formes: ["gs-ma17"] },
    NA: [
      {
        phrase: "Les formes étudiées sont encore confondues. Prochaine étape : les trier en les prenant en main.",
        sur: ["formes"],
      },
    ],
    PA: [{ phrase: "{N} trie les formes ; les nommer est encore à travailler.", sur: ["formes"] }],
    A: [{ phrase: "Les formes étudiées sont reconnues et nommées.", sur: ["formes"] }],
    conseils: [
      { phrase: "Chercher des ronds et des carrés dans la maison aide à reconnaitre les formes.", sur: ["formes"] },
    ],
  },
  {
    theme: "Les longueurs",
    notions: {
      longueurs: ["ps-ma12", "ms-ma13", "gs-ma20"],
      comparaison: ["ps-ma12"],
      rangement: ["ms-ma13", "gs-ma20"],
    },
    NA: [
      {
        phrase:
          "Dire quel objet est le plus long est encore à apprendre. À travailler d'abord : les placer côte à côte.",
        sur: ["comparaison"],
      },
      {
        phrase:
          "Ranger des objets du plus court au plus long est encore à apprendre. À travailler d'abord : en comparer deux.",
        sur: ["rangement"],
      },
    ],
    PA: [
      {
        phrase: "{N} compare deux objets côte à côte ; dire « plus long » ou « plus court » est la prochaine étape.",
        sur: ["comparaison"],
      },
      {
        phrase: "{N} compare deux objets ; en ranger plusieurs du plus court au plus long est encore à travailler.",
        sur: ["rangement"],
      },
    ],
    A: [{ phrase: "Les objets sont comparés selon leur longueur.", sur: ["longueurs"] }],
    conseils: [
      {
        phrase: "Chercher ce qui est plus long ou plus court, dans la maison, aide à comparer les longueurs.",
        sur: ["longueurs"],
        aussi: ["gs-ma21"],
      },
    ],
  },
  {
    theme: "Les masses",
    notions: { masses: ["ms-ma14", "gs-ma22"], comparaison: ["ms-ma14"], rangement: ["gs-ma22"] },
    NA: [
      {
        phrase:
          "Dire quel objet est le plus lourd est encore difficile. Prochaine étape : en prendre un dans chaque main.",
        sur: ["comparaison"],
      },
      {
        phrase:
          "Ranger trois objets du plus léger au plus lourd est encore difficile. Prochaine étape : en comparer deux, un dans chaque main.",
        sur: ["rangement"],
      },
    ],
    PA: [
      {
        phrase:
          "{N} trouve l'objet le plus lourd en le prenant en main ; dire « plus lourd » ou « plus léger » demande encore du temps.",
        sur: ["comparaison"],
      },
      {
        phrase: "{N} trouve le plus lourd de deux objets ; en ranger trois demande encore du temps.",
        sur: ["rangement"],
      },
    ],
    A: [{ phrase: "Les objets sont comparés avec les mots « plus lourd » et « plus léger ».", sur: ["masses"] }],
    conseils: [
      { phrase: "Porter deux objets et dire lequel est le plus lourd aide à comparer les masses.", sur: ["masses"] },
    ],
  },
  {
    theme: "Refaire une suite",
    notions: { motifs: ["ps-ma13"] },
    NA: [
      {
        phrase:
          "Refaire une suite (rouge, bleu, rouge, bleu…) n'est pas encore acquis. À travailler d'abord : la dire à voix haute.",
        sur: ["motifs"],
      },
    ],
    PA: [{ phrase: "{N} refait le début d'une suite ; aller jusqu'au bout est encore à travailler.", sur: ["motifs"] }],
    A: [{ phrase: "Une suite est refaite sans erreur.", sur: ["motifs"] }],
    conseils: [
      { phrase: "Enfiler des perles ou des pâtes dans un ordre choisi aide à comprendre les suites.", sur: ["motifs"] },
    ],
  },
  {
    theme: "Continuer une suite",
    notions: { motifs: ["ms-ma16"] },
    NA: [
      {
        phrase:
          "Continuer une suite (rouge, bleu, rouge, bleu…) est encore à apprendre. Prochaine étape : la dire à voix haute.",
        sur: ["motifs"],
      },
    ],
    PA: [
      {
        phrase: "{N} refait une suite avec un modèle ; la continuer sans modèle est la prochaine étape.",
        sur: ["motifs"],
      },
    ],
    A: [{ phrase: "{N} continue une suite et explique comment elle marche.", sur: ["motifs"] }],
    conseils: [
      {
        phrase: "Continuer un collier de perles ou une rangée de briques de couleur aide à comprendre les suites.",
        sur: ["motifs"],
        aussi: ["ms-ma15", "gs-ma23", "gs-ma24"],
      },
    ],
  },
  {
    theme: "Le temps",
    notions: { ordre: ["ps-qm1", "ps-qm2", "ms-qm1", "gs-qm1", "gs-qm2"], journee: ["ps-qm1", "ps-qm2"] },
    NA: [
      {
        phrase:
          "Remettre des moments dans l'ordre est encore difficile. À travailler d'abord : dire ce qui vient avant et ce qui vient après.",
        sur: ["ordre"],
      },
    ],
    PA: [
      {
        phrase: "{N} connait les moments de la journée ; les remettre dans l'ordre demande encore du temps.",
        sur: ["journee"],
      },
    ],
    A: [{ phrase: "Les moments d'une journée sont remis dans l'ordre.", sur: ["journee"] }],
    conseils: [
      {
        phrase: "Parler de ce que l'on a fait hier et de ce que l'on fera demain aide à se repérer dans le temps.",
        sur: ["ordre"],
        aussi: ["ps-qm3", "ms-qm2", "gs-qm3"],
      },
    ],
  },
  {
    theme: "L'espace",
    notions: {
      position: ["ps-qm10", "ms-qm6", "ms-qm8", "gs-qm8"],
      placeDesObjets: ["ps-qm10", "ms-qm6", "ms-qm8"],
      gaucheEtDroite: ["gs-qm8"],
      ecole: ["ps-qm9", "ps-qm12", "gs-qm9"],
    },
    NA: [
      {
        phrase:
          "Dire où se trouve un objet n'est pas encore acquis. Prochaine étape : comprendre des mots comme « dans », « sur » ou « devant ».",
        sur: ["placeDesObjets"],
      },
      {
        phrase:
          "Dire si un objet est à gauche ou à droite n'est pas encore acquis. Prochaine étape : montrer sa main droite, puis sa main gauche.",
        sur: ["gaucheEtDroite"],
      },
    ],
    PA: [
      {
        phrase: "{N} comprend les mots « devant », « derrière » et « à côté » ; les utiliser est encore à travailler.",
        sur: ["placeDesObjets"],
      },
      {
        phrase: "{N} dit où se trouvent les objets ; distinguer sa gauche et sa droite est encore à travailler.",
        sur: ["gaucheEtDroite"],
      },
    ],
    A: [{ phrase: "{N} se repère dans l'école et dit où se trouvent les objets.", sur: ["ecole", "position"] }],
    conseils: [{ phrase: "Jouer à cacher un objet et à dire où il est aide à se repérer.", sur: ["position"] }],
  },
  {
    theme: "Les animaux, les plantes, le corps",
    notions: { vivant: ["ps-qm13", "ps-qm14", "ps-qm16", "ms-qm14", "ms-qm16", "gs-qm17", "gs-qm18"] },
    NA: [
      {
        phrase:
          "Nommer ce que l'on observe est encore à apprendre. À travailler d'abord : apprendre quelques mots à partir d'images.",
        sur: ["vivant"],
      },
    ],
    PA: [{ phrase: "{N} nomme ce qui a été étudié ; le décrire est la prochaine étape.", sur: ["vivant"] }],
    A: [{ phrase: "Ce qui a été étudié est nommé et décrit.", sur: ["vivant"] }],
    conseils: [
      {
        phrase:
          "Observer une plante ou un petit animal pendant une promenade aide à trouver les mots pour les décrire.",
        sur: ["vivant"],
        aussi: ["ms-qm12", "ms-qm13"],
      },
    ],
  },
  {
    theme: "Les objets et la matière",
    notions: {
      outils: ["ps-qm21", "ms-qm20"],
      choixDesOutils: ["ms-qm20"],
      fabrication: ["ps-qm22", "ms-qm21", "gs-qm24"],
    },
    NA: [
      {
        phrase:
          "Utiliser les outils de la classe est encore difficile. Prochaine étape : choisir le bon outil avec un adulte.",
        sur: ["outils"],
        auPlus: { fabrication: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} choisit le bon outil ; s'en servir avec précision est encore à travailler.",
        sur: ["choixDesOutils"],
      },
    ],
    A: [{ phrase: "{N} fabrique un objet en suivant les étapes.", sur: ["fabrication"] }],
    conseils: [
      {
        phrase: "Cuisiner ou bricoler ensemble aide à suivre des étapes dans l'ordre.",
        sur: ["fabrication", "outils"],
        aussi: ["gs-qm22"],
      },
    ],
  },
  {
    theme: "Courir, sauter, lancer",
    notions: {
      gestes: ["ps-ep1", "ps-ep2", "ps-ep3", "ms-ep1", "ms-ep2", "ms-ep3", "gs-ep1", "gs-ep2", "gs-ep3", "gs-ep4"],
    },
    NA: [
      {
        phrase:
          "Courir, sauter ou lancer selon la consigne n'est pas encore acquis. À travailler d'abord : un seul geste à la fois.",
        sur: ["gestes"],
      },
    ],
    PA: [{ phrase: "{N} réussit le geste demandé ; en enchainer plusieurs est encore à travailler.", sur: ["gestes"] }],
    A: [{ phrase: "Les gestes demandés s'enchainent bien.", sur: ["gestes"] }],
    conseils: [
      { phrase: "Courir, sauter et jouer au ballon chaque jour rend les gestes plus précis.", sur: ["gestes"] },
    ],
  },
  {
    theme: "Garder l'équilibre",
    notions: { equilibre: ["ps-ep5", "ps-ep6", "ms-ep5", "gs-ep6"] },
    NA: [
      {
        phrase: "Garder l'équilibre est encore à apprendre. Prochaine étape : marcher sur une ligne tracée au sol.",
        sur: ["equilibre"],
      },
    ],
    PA: [
      {
        phrase: "{N} garde l'équilibre sur un parcours simple ; aller plus haut ou plus loin est la prochaine étape.",
        sur: ["equilibre"],
      },
    ],
    A: [{ phrase: "L'équilibre est gardé sur les parcours de la classe.", sur: ["equilibre"] }],
    conseils: [
      { phrase: "Marcher sur une ligne au sol, comme un jeu, aide à trouver l'équilibre.", sur: ["equilibre"] },
    ],
  },
  {
    theme: "Danser",
    notions: { danse: ["ps-ep8", "ps-ep9", "ps-ep10", "ms-ep7", "gs-ep11"] },
    NA: [
      {
        phrase: "Danser avec les autres est encore difficile. À travailler d'abord : refaire un geste.",
        sur: ["danse"],
      },
    ],
    PA: [{ phrase: "{N} refait les gestes montrés ; en inventer demande encore du temps.", sur: ["danse"] }],
    A: [{ phrase: "{N} danse avec les autres et invente des gestes.", sur: ["danse"] }],
    conseils: [
      {
        phrase: "Danser et bouger sur des musiques variées aide à s'exprimer avec son corps.",
        sur: ["danse"],
        aussi: ["ps-ep7", "ps-ep11", "ms-ep8", "gs-ep9", "gs-ep10"],
      },
    ],
  },
  {
    theme: "Jouer ensemble",
    notions: { regles: ["ps-ep14", "ms-ep12", "gs-ep15"], roles: ["ps-ep12", "ms-ep11", "gs-ep14"] },
    NA: [{ phrase: "Les règles du jeu sont encore à apprendre. Prochaine étape : jouer à deux.", sur: ["regles"] }],
    PA: [
      {
        phrase: "{N} connait les règles du jeu ; tenir son rôle jusqu'au bout est encore à travailler.",
        sur: ["regles"],
        reste: ["roles"],
      },
    ],
    A: [{ phrase: "{N} joue en suivant les règles et en tenant son rôle.", sur: ["regles", "roles"] }],
    conseils: [
      {
        phrase: "Jouer à des jeux de société simples aide à attendre son tour et à suivre une règle.",
        sur: ["regles", "roles"],
        aussi: ["ps-ep13", "ms-ep10", "gs-ep13"],
      },
    ],
  },
  {
    theme: "Dessiner et créer",
    notions: {
      dessin: ["ps-ar1", "ms-ar2", "gs-ar1"],
      creation: ["ps-ar1", "ps-ar4", "ms-ar2", "ms-ar5", "gs-ar1", "gs-ar4"],
    },
    NA: [
      {
        phrase:
          "Représenter quelque chose en dessin est encore difficile. À travailler d'abord : dire ce que l'on veut montrer.",
        sur: ["dessin"],
      },
    ],
    PA: [
      {
        phrase: "{N} dessine ou modèle ce que la consigne demande ; en parler est la prochaine étape.",
        sur: ["creation"],
      },
    ],
    A: [{ phrase: "{N} réalise une création et dit ce qu'elle représente.", sur: ["creation"] }],
    conseils: [
      {
        phrase: "Dessiner librement et raconter son dessin aide à s'exprimer.",
        sur: ["creation"],
        aussi: ["ps-ar3", "ms-ar1", "gs-ar2"],
      },
    ],
  },
  {
    theme: "Chanter et écouter",
    notions: { chansons: ["ps-ar7", "ms-ar8", "gs-ar8"] },
    NA: [
      {
        phrase: "Retenir une chanson est encore à apprendre. Prochaine étape : en chanter une partie avec les autres.",
        sur: ["chansons"],
      },
    ],
    PA: [
      {
        phrase: "{N} chante une partie des chansons apprises ; les retenir en entier demande encore du temps.",
        sur: ["chansons"],
      },
    ],
    A: [{ phrase: "Les chansons apprises sont chantées de mémoire.", sur: ["chansons"] }],
    conseils: [
      {
        phrase: "Chanter ensemble les chansons apprises aide à les retenir.",
        sur: ["chansons"],
        aussi: ["ps-ar6", "ms-ar7", "gs-ar7"],
      },
    ],
  },
  {
    theme: "Le spectacle",
    notions: { roles: ["ps-ar10", "ms-ar11", "gs-ar11"] },
    NA: [
      {
        phrase:
          "Jouer un petit rôle devant les autres est encore difficile. À travailler d'abord : le jouer à plusieurs.",
        sur: ["roles"],
      },
    ],
    PA: [
      {
        phrase: "{N} joue un petit rôle avec les autres ; aller jusqu'au bout est encore à travailler.",
        sur: ["roles"],
      },
    ],
    A: [{ phrase: "{N} joue un petit rôle devant les autres.", sur: ["roles"] }],
    conseils: [
      { phrase: "Raconter une histoire avec des marionnettes ou des figurines aide à jouer un rôle.", sur: ["roles"] },
    ],
  },
];

export { THEMES_DE_LA_MATERNELLE };

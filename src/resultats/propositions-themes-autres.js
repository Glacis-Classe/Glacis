/* Résultats · propositions : les phrases des autres disciplines, du CP au CM2, thème par
   thème : questionner le monde, histoire et géographie, sciences, enseignement moral et civique, EPS, langue vivante
   ({en} devient « en anglais », « en allemand »…), arts.
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes à faire relire par Franck VARAULT avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes des disciplines autres que le français et les mathématiques, du CP au CM2. @type {Theme[]} */
const THEMES_DES_AUTRES_DISCIPLINES = [
  {
    theme: "Se situer dans le temps",
    notions: { mois: ["hi-3"], joursEtMois: ["hi-3", "hi-4"], calendrier: ["hi-5", "hi-8"], evenements: ["hi-8"] },
    NA: [
      {
        phrase:
          "Retrouver l'ordre des jours ou des mois est encore difficile. Prochaine étape : se servir du calendrier de la classe.",
        sur: ["joursEtMois"],
        auPlus: { calendrier: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les jours et les mois sont connus ; situer un évènement sur un calendrier est encore à travailler.",
        sur: ["mois", "joursEtMois"],
        reste: ["evenements"],
      },
    ],
    A: [
      {
        phrase: "Le calendrier est bien utilisé pour se repérer dans la semaine et dans l'année.",
        sur: ["calendrier"],
      },
    ],
    D: [{ phrase: "{N} se sert du calendrier pour compter les jours entre deux évènements.", sur: ["calendrier"] }],
    conseils: [
      {
        phrase: "Compter les jours avant un évènement, sur un calendrier, aide à se repérer dans le temps.",
        sur: ["calendrier", "joursEtMois"],
        aussi: ["hi-7", "hi-10", "hi-11"],
      },
    ],
  },
  {
    theme: "Se situer dans l'espace",
    notions: { plan: ["ge-3"], lieux: ["ge-6"], trajet: ["ge-5"] },
    NA: [
      {
        phrase:
          "Se repérer sur un plan n'est pas encore acquis. À travailler d'abord : dire où sont les objets de la classe.",
        sur: ["plan"],
      },
    ],
    PA: [{ phrase: "{N} se repère dans l'école ; lire un plan est la prochaine étape.", sur: ["plan"] }],
    A: [{ phrase: "{N} se repère sur un plan et reconnait les lieux étudiés.", sur: ["plan", "lieux"] }],
    D: [{ phrase: "Le plan est assez bien compris pour guider les autres vers un lieu.", sur: ["plan"] }],
    conseils: [
      {
        phrase: "Décrire ensemble le chemin de l'école aide à se repérer.",
        sur: ["trajet", "plan", "lieux"],
        aussi: ["sc-v3", "ge-2"],
      },
    ],
  },
  {
    theme: "Les continents et les océans",
    notions: { globe: ["ge-7"], carte: ["ge-9"] },
    NA: [
      {
        phrase:
          "Distinguer un continent et un océan est encore à apprendre. Prochaine étape : les montrer sur un globe.",
        sur: ["globe"],
        auPlus: { carte: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "Les continents et les océans sont reconnus ; les nommer sur une carte du monde demande encore de l'entrainement.",
        sur: ["globe"],
        reste: ["carte"],
      },
    ],
    A: [{ phrase: "La France, les continents et les océans sont montrés sur une carte du monde.", sur: ["carte"] }],
    D: [{ phrase: "{N} se repère aussi bien sur un globe que sur une carte du monde.", sur: ["globe", "carte"] }],
    conseils: [
      {
        phrase: "Chercher sur une carte du monde un pays dont on vient de parler aide à se repérer sur la Terre.",
        sur: ["globe", "carte"],
        aussi: ["ge-8"],
      },
    ],
  },
  {
    theme: "L'histoire",
    notions: {
      evenementsSitues: ["ce1-qm24", "ce2-qm27", "cm1-hg5", "cm2-hg7"],
      periodesEtEvenements: [
        "ce1-qm24",
        "ce1-qm25",
        "ce1-qm26",
        "ce2-qm21",
        "ce2-qm23",
        "ce2-qm25",
        "ce2-qm26",
        "ce2-qm27",
        "cm1-hg1",
        "cm1-hg2",
        "cm1-hg3",
        "cm1-hg4",
        "cm1-hg5",
        "cm2-hg1",
        "cm2-hg2",
        "cm2-hg3",
        "cm2-hg4",
        "cm2-hg5",
        "cm2-hg6",
        "cm2-hg7",
      ],
      periodes: ["ce1-qm24", "ce1-qm25", "ce2-qm27", "cm1-hg5", "cm2-hg7"],
      evenements: [
        "ce1-qm26",
        "ce2-qm21",
        "ce2-qm23",
        "ce2-qm25",
        "ce2-qm26",
        "cm1-hg1",
        "cm1-hg2",
        "cm1-hg3",
        "cm1-hg4",
        "cm2-hg1",
        "cm2-hg2",
        "cm2-hg3",
        "cm2-hg4",
        "cm2-hg5",
        "cm2-hg6",
      ],
      traces: ["ce1-qm27", "ce2-qm22"],
    },
    NA: [
      {
        phrase:
          "Les périodes étudiées sont encore confondues. À travailler d'abord : les ranger dans l'ordre sur une frise.",
        sur: ["periodes"],
      },
    ],
    PA: [
      {
        phrase: "Les grandes périodes sont connues ; les évènements et les personnages étudiés sont encore à retenir.",
        sur: ["periodes"],
        reste: ["evenements"],
      },
    ],
    A: [
      {
        phrase: "Les périodes étudiées sont situées dans le temps, avec leurs évènements importants.",
        sur: ["evenementsSitues", "periodesEtEvenements"],
        ou: { sur: ["periodes", "evenements"] },
      },
    ],
    D: [{ phrase: "{N} explique ce qui a changé d'une période à l'autre.", sur: ["periodes"] }],
    conseils: [
      {
        phrase:
          "Regarder ensemble un bâtiment ancien ou une vieille photo du quartier aide à se repérer dans le passé.",
        sur: ["periodes", "evenements", "traces"],
        aussi: ["ce1-qm23"],
      },
    ],
  },
  {
    theme: "La géographie",
    notions: {
      cartes: ["ce1-qm29", "ce1-qm31", "ce1-qm33", "ce2-qm28", "ce2-qm29", "cm1-hg8", "cm2-hg10"],
      paysages: ["ce1-qm30", "ce1-qm32", "ce1-qm34", "ce2-qm30", "ce2-qm31", "cm2-hg8"],
      habitants: ["ce1-qm30", "ce2-qm30", "ce2-qm31", "cm1-hg7", "cm2-hg8"],
    },
    NA: [
      {
        phrase: "Lire une carte est encore difficile. Prochaine étape : y repérer les lieux étudiés.",
        sur: ["cartes"],
      },
    ],
    PA: [
      {
        phrase: "Les lieux étudiés sont reconnus ; les situer sur une carte est encore à travailler.",
        sur: ["cartes"],
      },
    ],
    A: [
      {
        phrase: "Les lieux étudiés sont situés sur une carte et décrits avec les bons mots.",
        sur: ["cartes", "paysages"],
      },
    ],
    D: [{ phrase: "Les lieux étudiés sont comparés, et la vie de leurs habitants est expliquée.", sur: ["habitants"] }],
    conseils: [{ phrase: "Suivre un trajet sur une carte ou un plan aide à mieux se repérer.", sur: ["cartes"] }],
  },
  {
    theme: "Le vivant et l'environnement",
    notions: {
      etresVivants: ["sc-v2", "ce2-qm4", "cm1-sc8"],
      observation: ["sc-v2", "ce1-qm7", "ce1-qm10", "ce1-qm11", "ce2-qm4", "cm1-sc8", "cm1-sc10"],
      description: ["sc-v2", "ce1-qm7", "ce2-qm4", "ce2-qm7", "ce2-qm8"],
      milieu: ["sc-v2", "ce1-qm10", "ce1-qm11", "ce2-qm8", "cm1-sc10"],
    },
    NA: [
      {
        phrase:
          "Reconnaitre et nommer les êtres vivants étudiés n'est pas encore acquis. À travailler d'abord : les observer et les comparer.",
        sur: ["etresVivants"],
        auPlus: { description: "PA", milieu: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les êtres vivants étudiés sont reconnus ; les décrire avec les bons mots est la prochaine étape.",
        sur: ["description"],
      },
    ],
    A: [{ phrase: "Les êtres vivants étudiés sont décrits avec les bons mots.", sur: ["description"] }],
    D: [
      { phrase: "{N} explique les liens entre les êtres vivants étudiés et le lieu où ils vivent.", sur: ["milieu"] },
    ],
    conseils: [
      {
        phrase: "Observer un arbre ou un jardin au fil des saisons aide à comprendre le vivant.",
        sur: ["observation"],
        aussi: ["ce2-qm5", "ce2-qm6", "cm1-sc12"],
      },
    ],
  },
  {
    theme: "Le corps et la santé",
    notions: {
      partiesDuCorps: ["sc-c2", "cm1-sc14", "cm2-sc8"],
      corpsEnMouvement: ["sc-c2", "sc-c3", "ce2-qm12", "ce2-qm13", "ce2-qm15", "cm1-sc14", "cm2-sc9"],
      corpsHumain: [
        "sc-c2",
        "sc-c3",
        "ce1-qm15",
        "ce1-qm16",
        "ce2-qm12",
        "ce2-qm13",
        "ce2-qm15",
        "cm1-sc14",
        "cm1-sc16",
        "cm2-sc8",
        "cm2-sc9",
        "cm2-sc11",
      ],
    },
    NA: [
      {
        phrase:
          "Les mots étudiés pour parler du corps sont encore à retenir. Prochaine étape : les placer sur un schéma.",
        sur: ["partiesDuCorps"],
      },
    ],
    PA: [
      {
        phrase:
          "Les parties du corps étudiées sont connues ; expliquer à quoi elles servent demande encore de l'entrainement.",
        sur: ["partiesDuCorps"],
      },
    ],
    A: [{ phrase: "Les notions étudiées sur le corps humain sont connues.", sur: ["corpsHumain"] }],
    D: [{ phrase: "Ce qui a été étudié sur le corps humain est expliqué avec des mots précis.", sur: ["corpsHumain"] }],
    conseils: [
      {
        phrase: "Parler ensemble de ce que fait le corps quand on court ou que l'on dort aide à le comprendre.",
        sur: ["corpsEnMouvement"],
        aussi: ["sc-c4", "sc-c5", "ce1-qm17", "ce2-qm14"],
      },
    ],
  },
  {
    theme: "La matière et les expériences",
    notions: {
      experiences: ["ce1-qm2", "ce1-qm3", "ce1-qm4", "ce1-qm6", "cm1-sc2", "cm1-sc3", "cm2-sc2", "cm2-sc3", "cm2-sc4"],
      etatsDeLEau: ["sc-m4", "ce1-qm2", "ce2-qm3", "cm2-sc4"],
    },
    NA: [
      {
        phrase:
          "Décrire ce que l'on observe pendant une expérience est encore à apprendre. À travailler d'abord : dire ce qui a changé.",
        sur: ["experiences"],
      },
    ],
    PA: [
      {
        phrase: "Une expérience est bien observée ; expliquer ce qu'elle montre est encore à travailler.",
        sur: ["experiences"],
      },
    ],
    A: [{ phrase: "{N} observe, compare et dit ce que montre une expérience.", sur: ["experiences"] }],
    D: [{ phrase: "Le résultat d'une expérience est prévu, vérifié et expliqué.", sur: ["experiences"] }],
    conseils: [
      {
        phrase: "Regarder un glaçon fondre et dire ce qui change aide à comprendre comment l'eau se transforme.",
        sur: ["etatsDeLEau"],
        aussi: ["ce1-qm3"],
      },
    ],
  },
  {
    theme: "Les objets fabriqués",
    notions: { objets: ["sc-t1"], besoins: ["sc-t2"] },
    NA: [
      {
        phrase: "Dire à quoi sert un objet est encore difficile. Prochaine étape : partir d'un objet de la classe.",
        sur: ["besoins"],
      },
    ],
    PA: [
      {
        phrase: "Les objets fabriqués sont reconnus ; dire à quel besoin ils répondent est la prochaine étape.",
        sur: ["objets"],
        reste: ["besoins"],
      },
    ],
    A: [{ phrase: "Les objets fabriqués sont reconnus et reliés à un besoin.", sur: ["besoins", "objets"] }],
    D: [{ phrase: "{N} compare plusieurs objets qui répondent au même besoin.", sur: ["besoins"] }],
    conseils: [
      {
        phrase: "Chercher à quoi servent les objets de la cuisine aide à comprendre pourquoi on les a fabriqués.",
        sur: ["objets", "besoins"],
      },
    ],
  },
  {
    theme: "Les objets techniques",
    notions: {
      parties: ["ce1-qm19", "ce2-qm18", "cm2-sc13"],
      fonctions: ["ce1-qm19", "cm2-sc13"],
      fabrication: ["ce1-qm21", "cm2-sc14"],
    },
    NA: [
      {
        phrase:
          "Dire à quoi sert chaque partie d'un objet n'est pas encore acquis. À travailler d'abord : l'observer et nommer ses parties.",
        sur: ["parties"],
      },
    ],
    PA: [
      {
        phrase:
          "L'usage des objets étudiés est connu ; expliquer comment ils marchent demande encore de l'entrainement.",
        sur: ["fonctions"],
      },
    ],
    A: [{ phrase: "{N} dit à quoi servent les objets étudiés et comment ils marchent.", sur: ["fonctions"] }],
    D: [{ phrase: "Une solution est imaginée, construite et expliquée.", sur: ["fabrication"] }],
    conseils: [
      {
        phrase: "Regarder de près comment marche une pince à linge ou un parapluie aide à comprendre les objets.",
        sur: ["parties", "fonctions"],
      },
    ],
  },
  {
    theme: "Les règles et la vie ensemble",
    notions: { regles: ["em-4", "ce1-em6", "cm1-em3"], reglesCommunes: ["em-4", "ce1-em6", "ce2-em4", "cm1-em3"] },
    NA: [
      {
        phrase:
          "Dire à quoi servent les règles étudiées est encore à apprendre. Prochaine étape : partir d'une règle de la classe.",
        sur: ["regles"],
      },
    ],
    PA: [
      {
        phrase: "Les règles étudiées sont connues ; expliquer à quoi elles servent est encore à travailler.",
        sur: ["regles"],
      },
    ],
    A: [{ phrase: "Les règles de la vie en commun sont connues et expliquées.", sur: ["regles"] }],
    D: [{ phrase: "Une règle utile à tous est proposée et expliquée.", sur: ["reglesCommunes"] }],
    conseils: [
      {
        phrase: "Expliquer pourquoi une règle existe, à la maison ou dans la rue, aide à la comprendre.",
        sur: ["reglesCommunes"],
        aussi: ["em-8", "cm1-em1", "cm1-em2"],
      },
    ],
  },
  {
    theme: "Les émotions et le respect des autres",
    notions: { emotions: ["em-1", "ce1-em1"] },
    NA: [
      {
        phrase:
          "Reconnaitre une émotion dans une histoire ou sur une image est encore difficile. À travailler d'abord : apprendre le nom des plus courantes.",
        sur: ["emotions"],
      },
    ],
    PA: [
      {
        phrase: "Les émotions étudiées sont reconnues ; dire d'où elles viennent est la prochaine étape.",
        sur: ["emotions"],
      },
    ],
    A: [{ phrase: "Les émotions étudiées sont nommées et expliquées.", sur: ["emotions"] }],
    D: [{ phrase: "{N} explique avec des mots précis ce que ressent un personnage.", sur: ["emotions"] }],
    conseils: [
      {
        phrase: "Parler de ce que ressent le personnage d'une histoire aide à mettre des mots sur les émotions.",
        sur: ["emotions"],
      },
    ],
  },
  {
    theme: "Les symboles de la République",
    notions: { symboles: ["em-13", "em-14", "ce1-em9"], drapeau: ["em-13", "ce1-em9"] },
    NA: [
      {
        phrase: "Les symboles étudiés sont encore confondus. Prochaine étape : reconnaitre le drapeau français.",
        sur: ["drapeau"],
      },
    ],
    PA: [
      {
        phrase: "Les symboles étudiés sont reconnus ; dire ce qu'ils représentent demande encore de l'entrainement.",
        sur: ["symboles"],
      },
    ],
    A: [{ phrase: "Les symboles de la République étudiés sont connus.", sur: ["symboles"] }],
    D: [{ phrase: "Ce que représentent les symboles étudiés est expliqué avec des exemples.", sur: ["symboles"] }],
    conseils: [
      {
        phrase: "Chercher ensemble les symboles de la République sur la mairie ou l'école aide à les reconnaitre.",
        sur: ["drapeau"],
        aussi: ["ce1-em10", "ce2-em7"],
      },
    ],
  },
  {
    theme: "Les élus et le vote",
    notions: {
      dirigeants: ["ce2-em5", "ce2-em6"],
      president: ["ce2-em5"],
      maire: ["ce2-em6"],
      electionsEtElus: ["ce2-em5", "ce2-em6", "cm1-em4", "cm2-em2"],
      election: ["ce2-em5", "cm1-em4", "cm2-em2"],
    },
    NA: [
      {
        phrase:
          "Dire qui dirige la commune ou le pays n'est pas encore acquis. À travailler d'abord : connaitre le rôle du maire.",
        sur: ["dirigeants"],
      },
    ],
    PA: [
      {
        phrase: "Le maire et le président de la République sont connus ; expliquer leur rôle est encore à travailler.",
        sur: ["president", "maire"],
      },
    ],
    A: [{ phrase: "Ce qui a été étudié sur les élus et le vote est connu.", sur: ["electionsEtElus"] }],
    D: [{ phrase: "{N} explique avec un exemple comment on choisit un élu.", sur: ["election"] }],
    conseils: [
      {
        phrase:
          "Chercher ensemble ce que fait la mairie dans le quartier (école, parc, propreté) aide à comprendre le rôle du maire.",
        sur: ["dirigeants"],
        aussi: ["ce2-em2"],
      },
    ],
  },
  {
    theme: "Débattre",
    notions: { debat: ["cm1-em8"] },
    NA: [
      {
        phrase:
          "Donner son avis dans un débat est encore à apprendre. Prochaine étape : préparer une idée et un exemple.",
        sur: ["debat"],
      },
    ],
    PA: [{ phrase: "Un avis est donné ; l'expliquer par une raison est la prochaine étape.", sur: ["debat"] }],
    A: [{ phrase: "{N} donne son avis, l'explique et écoute celui des autres.", sur: ["debat"] }],
    D: [{ phrase: "Les réponses aux idées des autres s'appuient sur des arguments.", sur: ["debat"] }],
    conseils: [
      { phrase: "Discuter d'un choix simple, chacun donnant une raison, aide à préparer un débat.", sur: ["debat"] },
    ],
  },
  {
    theme: "Les droits et les devoirs",
    notions: {
      droitsOuDevoirs: ["em-4", "em-9", "cm1-em5", "cm2-em1", "cm2-em2", "cm2-em4"],
      droits: ["em-4", "em-9", "cm1-em5", "cm2-em1", "cm2-em4"],
      devoirs: ["em-4", "cm1-em1", "cm2-em2"],
    },
    NA: [
      {
        phrase:
          "Donner un exemple de droit ou de devoir est encore difficile. À travailler d'abord : partir du règlement de l'école.",
        sur: ["droitsOuDevoirs"],
      },
    ],
    PA: [
      {
        phrase:
          "Les droits et les devoirs étudiés sont connus ; les expliquer par un exemple demande encore de l'entrainement.",
        sur: ["droits", "devoirs"],
      },
    ],
    A: [
      {
        phrase: "Les droits et les devoirs étudiés sont connus et illustrés par des exemples.",
        sur: ["droits", "devoirs"],
      },
    ],
    D: [
      {
        phrase: "{N} explique, avec ses propres exemples, pourquoi un droit va avec un devoir.",
        sur: ["droits", "devoirs"],
      },
    ],
    conseils: [
      {
        phrase:
          "Chercher ensemble ce que l'on a le droit de faire dans la rue, et ce que l'on doit y faire, aide à comprendre les règles.",
        sur: ["droitsOuDevoirs"],
        aussi: ["em-7"],
      },
    ],
  },
  {
    theme: "Courir, sauter, lancer",
    notions: {
      gestesPrecis: [
        "ep-1",
        "ep-2",
        "ep-4",
        "ep-5",
        "ce1-ep1",
        "ce1-ep2",
        "ce1-ep4",
        "ce1-ep5",
        "ce2-ep1",
        "ce2-ep2",
        "ce2-ep4",
        "ce2-ep5",
        "cm1-ep1",
        "cm1-ep2",
        "cm1-ep3",
        "cm2-ep1",
        "cm2-ep2",
        "cm2-ep3",
      ],
      gestes: [
        "ep-1",
        "ep-2",
        "ep-3",
        "ep-4",
        "ep-5",
        "ce1-ep1",
        "ce1-ep2",
        "ce1-ep3",
        "ce1-ep4",
        "ce1-ep5",
        "ce2-ep1",
        "ce2-ep2",
        "ce2-ep3",
        "ce2-ep4",
        "ce2-ep5",
        "cm1-ep1",
        "cm1-ep2",
        "cm1-ep3",
        "cm2-ep1",
        "cm2-ep2",
        "cm2-ep3",
      ],
    },
    NA: [
      {
        phrase:
          "Courir, sauter ou lancer comme demandé n'est pas encore acquis. Prochaine étape : réussir une seule action à la fois.",
        sur: ["gestes"],
      },
    ],
    PA: [
      {
        phrase: "Le geste demandé est compris ; le refaire plusieurs fois de suite est encore à travailler.",
        sur: ["gestesPrecis", "gestes"],
      },
    ],
    A: [{ phrase: "Les gestes demandés sont réussis, en course, en saut ou en lancer.", sur: ["gestes"] }],
    D: [
      {
        phrase: "Les gestes sont précis et s'enchainent, même quand la vitesse augmente.",
        sur: ["gestesPrecis", "gestes"],
      },
    ],
    conseils: [
      { phrase: "Courir, sauter ou jouer au ballon chaque jour rend les gestes plus précis.", sur: ["gestes"] },
    ],
  },
  {
    theme: "S'orienter",
    notions: { orientation: ["ep-6", "ce1-ep6", "ce2-ep6", "cm1-ep4", "cm2-ep4"] },
    NA: [
      {
        phrase:
          "Se repérer dans un lieu connu est encore à apprendre. À travailler d'abord : trouver un repère que l'on voit de loin.",
        sur: ["orientation"],
      },
    ],
    PA: [
      {
        phrase: "Les repères du lieu sont reconnus ; s'en servir pour trouver son chemin est encore à travailler.",
        sur: ["orientation"],
      },
    ],
    A: [{ phrase: "{N} se sert de repères pour s'orienter dans un lieu connu.", sur: ["orientation"] }],
    D: [{ phrase: "Le chemin est trouvé même dans un lieu nouveau.", sur: ["orientation"] }],
    conseils: [
      {
        phrase:
          "Chercher ensemble des repères pendant une promenade (une tour, un pont, un grand arbre) aide à s'orienter.",
        sur: ["orientation"],
      },
    ],
  },
  {
    theme: "Se déplacer dans l'eau",
    notions: { decouverte: ["ep-13", "ce2-ep12", "cm1-ep9", "cm2-ep9"], natation: ["ce2-ep12", "cm1-ep9", "cm2-ep9"] },
    NA: [
      {
        phrase: "Se déplacer dans l'eau est encore difficile. Prochaine étape : avancer en se tenant au bord.",
        sur: ["decouverte"],
      },
    ],
    PA: [
      { phrase: "{N} avance dans l'eau près du bord ; s'en éloigner est encore à travailler.", sur: ["decouverte"] },
    ],
    A: [{ phrase: "Le déplacement dans l'eau est réussi sans se tenir au bord.", sur: ["natation"] }],
    D: [{ phrase: "{N} flotte et avance dans l'eau sur une plus longue distance.", sur: ["natation"] }],
    conseils: [],
  },
  {
    theme: "Trouver son équilibre",
    notions: {
      enSeDeplacant: ["ep-10", "ce1-ep9"],
      equilibre: [
        "ep-8",
        "ep-9",
        "ep-10",
        "ep-11",
        "ce1-ep8",
        "ce1-ep9",
        "ce1-ep10",
        "ce2-ep8",
        "ce2-ep9",
        "ce2-ep10",
        "cm1-ep6",
        "cm1-ep7",
        "cm2-ep6",
        "cm2-ep7",
      ],
      glisse: ["ep-12", "ce1-ep11", "ce2-ep11", "cm1-ep8", "cm2-ep8"],
    },
    NA: [
      {
        phrase:
          "Garder l'équilibre dans une situation nouvelle n'est pas encore acquis. À travailler d'abord : bien poser les pieds et les mains.",
        sur: ["equilibre"],
      },
    ],
    PA: [
      {
        phrase: "L'équilibre est tenu sur place ; le garder en se déplaçant est encore à travailler.",
        sur: ["enSeDeplacant", "equilibre"],
      },
    ],
    A: [{ phrase: "L'équilibre est gardé dans les situations travaillées.", sur: ["equilibre"] }],
    D: [{ phrase: "{N} enchaine plusieurs équilibres en contrôlant ses gestes.", sur: ["equilibre"] }],
    conseils: [
      {
        phrase: "Grimper, rouler ou glisser, avec un adulte à côté, aide à trouver son équilibre.",
        sur: ["equilibre", "glisse"],
      },
    ],
  },
  {
    theme: "S'exprimer avec son corps",
    notions: {
      expression: ["ep-15", "ce1-ep14", "ce2-ep14", "cm1-ep11", "cm2-ep11"],
      enchainement: ["ep-17", "ce1-ep16", "ce2-ep16", "cm1-ep12", "cm2-ep12"],
      gestes: [
        "ep-15",
        "ep-17",
        "ce1-ep14",
        "ce1-ep16",
        "ce2-ep14",
        "ce2-ep16",
        "cm1-ep11",
        "cm1-ep12",
        "cm2-ep11",
        "cm2-ep12",
      ],
    },
    NA: [
      {
        phrase: "Montrer une idée avec son corps est encore à apprendre. Prochaine étape : refaire un geste court.",
        sur: ["expression"],
        auPlus: { enchainement: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les gestes appris sont refaits ; les enchainer est la prochaine étape.",
        sur: ["enchainement", "gestes"],
      },
    ],
    A: [{ phrase: "{N} présente un enchainement appris.", sur: ["enchainement"] }],
    D: [{ phrase: "Des gestes inventés s'enchainent, avec expression.", sur: ["enchainement"] }],
    conseils: [
      {
        phrase: "Danser sur des musiques variées aide à s'exprimer avec son corps.",
        sur: ["expression", "enchainement"],
        aussi: ["ep-16", "ep-18", "ce1-ep15", "ce2-ep15", "ce1-ep17", "ce2-ep17"],
      },
    ],
  },
  {
    theme: "Les jeux collectifs et les jeux d'opposition",
    notions: {
      regles: ["ep-23", "ce1-ep22", "ce2-ep22", "cm1-ep16", "cm2-ep16"],
      placement: ["ep-21", "ep-22", "ce1-ep20", "ce1-ep21", "ce2-ep20", "ce2-ep21", "cm1-ep14", "cm2-ep14"],
      roles: ["ep-22", "ce1-ep21", "ce2-ep21", "cm1-ep15", "cm2-ep15"],
    },
    NA: [
      {
        phrase: "Les règles du jeu sont encore à apprendre. À travailler d'abord : connaitre un seul rôle à la fois.",
        sur: ["regles"],
        auPlus: { roles: "PA", placement: "A" },
      },
    ],
    PA: [
      {
        phrase: "Les règles du jeu sont connues ; bien se placer est encore à travailler.",
        sur: ["regles"],
        reste: ["placement"],
      },
    ],
    A: [{ phrase: "{N} joue en suivant les règles et en tenant son rôle.", sur: ["regles", "roles"] }],
    D: [{ phrase: "La bonne action est choisie au bon moment, et le choix est expliqué.", sur: ["placement"] }],
    conseils: [
      {
        phrase: "Jouer dehors à plusieurs aide à suivre une règle et à tenir un rôle.",
        sur: ["regles", "roles", "placement"],
        aussi: ["ep-24", "ce1-ep23", "ce2-ep23"],
      },
    ],
  },
  {
    theme: "Comprendre à l'oral",
    notions: {
      consignes: ["an-co2", "an-co5", "ce1-lv1", "ce1-lv4", "ce2-lv1", "ce2-lv4", "cm1-lv1"],
      ecoute: [
        "an-co1",
        "an-co2",
        "an-co3",
        "ce1-lv1",
        "ce1-lv2",
        "ce1-lv3",
        "ce2-lv1",
        "ce2-lv3",
        "cm1-lv1",
        "cm1-lv2",
        "cm2-lv1",
        "cm2-lv2",
      ],
      histoires: ["an-co3", "ce1-lv3", "ce2-lv3", "cm2-lv2"],
    },
    NA: [
      {
        phrase:
          "Comprendre les consignes {en} est encore difficile. Prochaine étape : reconnaitre quelques mots très courants.",
        sur: ["consignes"],
        auPlus: { histoires: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Des mots entendus {en} sont reconnus ; comprendre la phrase entière est encore à travailler.",
        sur: ["ecoute"],
        auPlus: { consignes: "PA", histoires: "PA" },
      },
    ],
    A: [{ phrase: "Les consignes et les phrases apprises {en} sont comprises.", sur: ["consignes"] }],
    D: [{ phrase: "{N} comprend l'essentiel d'une histoire {en}, même avec des mots nouveaux.", sur: ["histoires"] }],
    conseils: [
      {
        phrase: "Écouter {en} des chansons ou une histoire connue aide à reconnaitre les mots.",
        sur: ["ecoute"],
        aussi: ["an-co4", "an-co5", "ce1-lv4", "ce2-lv4", "cm1-lv3"],
      },
    ],
  },
  {
    theme: "Parler",
    notions: {
      mots: ["an-eo1", "an-eo2", "ce1-lv5", "ce1-lv6", "ce2-lv5", "cm1-lv4"],
      phrases: [
        "an-eo3",
        "an-eo4",
        "an-eo5",
        "an-ei1",
        "an-ei2",
        "an-ei3",
        "ce1-lv7",
        "ce1-lv8",
        "ce1-lv9",
        "ce1-lv10",
        "ce1-lv11",
        "ce2-lv7",
        "ce2-lv8",
        "ce2-lv9",
        "ce2-lv10",
        "ce2-lv11",
        "cm1-lv5",
        "cm1-lv6",
        "cm2-lv4",
        "cm2-lv5",
        "cm2-lv6",
      ],
      reponses: [
        "an-ei1",
        "an-ei2",
        "an-ei3",
        "an-ei5",
        "ce1-lv9",
        "ce1-lv10",
        "ce1-lv11",
        "ce1-lv13",
        "ce2-lv9",
        "ce2-lv10",
        "ce2-lv11",
        "ce2-lv13",
        "cm1-lv6",
        "cm2-lv6",
      ],
    },
    NA: [
      {
        phrase:
          "Redire des mots {en} n'est pas encore acquis. À travailler d'abord : les répéter en chantant ou en jouant.",
        sur: ["mots"],
        auPlus: { phrases: "PA", reponses: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mots appris {en} sont redits ; les employer dans une phrase est la prochaine étape.",
        sur: ["mots"],
        reste: ["phrases"],
        auPlus: { reponses: "PA" },
      },
    ],
    A: [{ phrase: "{N} répond {en} avec les mots et les phrases appris.", sur: ["reponses"] }],
    D: [{ phrase: "Ce qui a été appris {en} est réutilisé dans des situations nouvelles.", sur: ["phrases"] }],
    conseils: [
      {
        phrase: "Compter, saluer ou nommer les couleurs {en}, comme un jeu, fait retenir les mots.",
        sur: ["mots", "reponses"],
        aussi: ["an-eo3", "an-eo5", "ce1-lv8", "ce2-lv8", "cm1-lv5", "cm2-lv5"],
      },
    ],
  },
  {
    theme: "Lire",
    notions: {
      mots: ["ce2-lv14", "cm1-lv8", "cm2-lv8"],
      phrases: ["cm1-lv8", "cm1-lv9", "cm2-lv8"],
      lecture: ["ce2-lv14", "ce2-lv15", "cm1-lv8", "cm1-lv9", "cm2-lv8"],
      phrasesEcrites: ["ce2-lv18", "cm1-lv10", "cm1-lv11", "cm2-lv9", "cm2-lv10"],
    },
    NA: [
      {
        phrase: "Reconnaitre des mots écrits {en} est encore à apprendre. Prochaine étape : les relier à une image.",
        sur: ["mots"],
        auPlus: { phrasesEcrites: "A" },
      },
    ],
    PA: [
      {
        phrase: "Des mots écrits {en} sont reconnus ; lire toute une phrase demande encore de l'entrainement.",
        sur: ["lecture"],
      },
    ],
    A: [{ phrase: "{N} lit et comprend les phrases apprises {en}.", sur: ["phrases"] }],
    D: [{ phrase: "Un court texte nouveau est compris {en}.", sur: ["phrases"] }],
    conseils: [
      {
        phrase: "Chercher des mots {en} sur les emballages, les jeux ou les vêtements aide à les reconnaitre.",
        sur: ["mots", "lecture"],
      },
    ],
  },
  {
    theme: "Écrire",
    notions: {
      copie: ["ce2-lv17", "cm1-lv10"],
      copieSeule: ["ce2-lv17"],
      phrases: ["ce2-lv18", "cm1-lv10", "cm1-lv11", "cm2-lv9", "cm2-lv10"],
    },
    NA: [
      {
        phrase: "Copier sans erreur des mots {en} est encore difficile. À travailler d'abord : les épeler.",
        sur: ["copie"],
        auPlus: { phrases: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mots sont bien copiés {en} ; écrire une phrase est encore à travailler.",
        sur: ["copieSeule"],
        reste: ["phrases"],
      },
    ],
    A: [{ phrase: "Des phrases simples sont écrites {en}, à partir d'un modèle.", sur: ["phrases"] }],
    D: [{ phrase: "{N} écrit {en} quelques phrases sans modèle.", sur: ["phrases"] }],
    conseils: [
      {
        phrase: "Épeler {en} son prénom et quelques mots, comme un jeu, prépare à les écrire en classe.",
        sur: ["copie", "phrases"],
        aussi: ["ce2-lv2", "ce2-lv16", "cm1-lv7"],
      },
    ],
  },
  {
    theme: "Arts plastiques",
    notions: {
      creation: ["cp-ar1", "ce1-ar1", "ce2-ar1", "cm1-ar2", "cm2-ar2"],
      projet: [
        "cp-ar1",
        "cp-ar2",
        "ce1-ar1",
        "ce1-ar2",
        "ce2-ar1",
        "ce2-ar2",
        "cm1-ar2",
        "cm1-ar3",
        "cm2-ar2",
        "cm2-ar3",
      ],
      paroles: ["cp-ar4", "ce1-ar4", "ce2-ar4", "cm1-ar4", "cm1-ar5", "cm2-ar4", "cm2-ar5"],
      inventions: ["cp-ar2", "ce1-ar2", "ce2-ar2", "cm1-ar2", "cm2-ar2"],
    },
    NA: [
      {
        phrase: "Commencer une création est encore difficile. Prochaine étape : partir d'un essai simple.",
        sur: ["creation"],
        auPlus: { inventions: "A" },
      },
    ],
    PA: [
      {
        phrase: "Une idée est trouvée ; la mener jusqu'au bout est la prochaine étape.",
        sur: ["projet"],
        auPlus: { inventions: "A" },
      },
    ],
    A: [
      {
        phrase: "{N} réalise une création qui répond à la consigne et en parle.",
        sur: ["creation", "paroles"],
        auMoins: { projet: "A" },
      },
    ],
    D: [{ phrase: "Les créations sont originales, et les choix sont expliqués.", sur: ["inventions", "paroles"] }],
    conseils: [
      {
        phrase: "Regarder ensemble une image ou une œuvre et dire ce que l'on y voit donne des idées pour créer.",
        sur: ["creation", "projet", "paroles", "inventions"],
        aussi: ["cp-ar3", "ce1-ar3", "ce2-ar3"],
      },
    ],
  },
  {
    theme: "Chanter",
    notions: { chant: ["cp-ar5", "ce1-ar5", "ce2-ar5", "cm1-ar7", "cm2-ar7"] },
    NA: [
      {
        phrase:
          "Suivre une mélodie est encore à apprendre. À travailler d'abord : chanter une phrase courte après l'avoir écoutée.",
        sur: ["chant"],
      },
    ],
    PA: [
      {
        phrase: "Les paroles des chants appris sont connues ; chanter juste demande encore de l'entrainement.",
        sur: ["chant"],
      },
    ],
    A: [{ phrase: "Les chants appris sont chantés juste.", sur: ["chant"] }],
    D: [{ phrase: "{N} chante avec expression et en écoutant les autres.", sur: ["chant"] }],
    conseils: [{ phrase: "Chanter ensemble les chansons apprises aide à les retenir.", sur: ["chant"] }],
  },
  {
    theme: "Écouter de la musique",
    notions: { ecoute: ["cp-ar6", "ce1-ar6", "ce2-ar6", "cm1-ar8", "cm2-ar8"] },
    NA: [
      {
        phrase:
          "Décrire une musique est encore difficile. Prochaine étape : dire si elle est rapide ou lente, forte ou douce.",
        sur: ["ecoute"],
      },
    ],
    PA: [
      {
        phrase:
          "Des voix et des instruments sont reconnus ; dire ce qui change dans une musique est encore à travailler.",
        sur: ["ecoute"],
      },
    ],
    A: [{ phrase: "{N} décrit et compare les musiques écoutées.", sur: ["ecoute"] }],
    D: [{ phrase: "Les musiques sont comparées avec des mots précis.", sur: ["ecoute"] }],
    conseils: [
      {
        phrase: "Écouter des musiques variées et dire ce qu'elles font ressentir aide à mieux les décrire.",
        sur: ["ecoute"],
        aussi: [
          "cp-ar7",
          "cp-ar8",
          "ce1-ar7",
          "ce1-ar8",
          "ce2-ar7",
          "ce2-ar8",
          "cm1-ar9",
          "cm2-ar9",
          "cm1-ar11",
          "cm2-ar11",
        ],
      },
    ],
  },
];

export { THEMES_DES_AUTRES_DISCIPLINES };

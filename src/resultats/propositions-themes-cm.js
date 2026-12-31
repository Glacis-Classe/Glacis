/* Résultats · propositions : les phrases du CM1 et du CM2, en français et en mathématiques,
   thème par thème.
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes à faire relire par Franck VARAULT avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes du français, puis des mathématiques, au CM1 et au CM2. @type {Theme[]} */
const THEMES_CM = [
  {
    theme: "Lire avec fluidité",
    notions: {
      page: ["cm1-fr1", "cm1-fr4", "cm2-fr2"],
      textePrepare: ["cm1-fr2", "cm1-fr5", "cm1-fr6", "cm2-fr1", "cm2-fr3"],
      expression: ["cm1-fr5", "cm2-fr3"],
    },
    NA: [
      {
        phrase:
          "Lire une page entière demande encore beaucoup de temps. Prochaine étape : relire plusieurs fois à voix haute un passage court.",
        sur: ["page"],
      },
    ],
    PA: [
      {
        phrase: "Un texte préparé est lu de façon régulière ; lire un texte nouveau est encore à travailler.",
        sur: ["textePrepare"],
        reste: ["page"],
      },
    ],
    A: [{ phrase: "{N} lit une page sans buter sur les mots.", sur: ["page"] }],
    D: [
      {
        phrase: "La lecture à voix haute est fluide et expressive, même pour un texte difficile.",
        sur: ["expression", "page"],
      },
    ],
    conseils: [
      {
        phrase: "Lire chaque jour quelques pages, parfois à voix haute, rend la lecture plus fluide.",
        sur: ["page", "textePrepare", "expression"],
        aussi: ["cm1-fr3", "cm1-fr14", "cm2-fr4"],
      },
    ],
  },
  {
    theme: "Comprendre les textes et les documents",
    notions: {
      informations: ["cm1-fr9", "cm1-fr12", "cm2-fr7", "cm2-fr8"],
      explicitesEtImplicites: ["cm1-fr9", "cm2-fr5", "cm2-fr8"],
      rapprochements: ["cm2-fr7", "cm2-fr8"],
      textesEtDocuments: ["cm1-fr9", "cm1-fr12", "cm2-fr5", "cm2-fr7", "cm2-fr8"],
    },
    NA: [
      {
        phrase:
          "Retrouver une information dans un texte ou un document est encore difficile. À travailler d'abord : relire la question, puis le passage utile.",
        sur: ["informations"],
        auPlus: { explicitesEtImplicites: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les informations écrites sont repérées ; ce que le texte laisse deviner est encore à travailler.",
        sur: ["explicitesEtImplicites", "textesEtDocuments"],
      },
    ],
    A: [
      {
        phrase: "Les textes étudiés sont compris, y compris ce qu'ils laissent deviner.",
        sur: ["explicitesEtImplicites"],
      },
    ],
    D: [
      {
        phrase: "{N} explique en quoi deux textes ou documents se complètent ou se contredisent.",
        sur: ["rapprochements", "explicitesEtImplicites"],
      },
    ],
    conseils: [
      {
        phrase: "Parler ensemble d'un article, d'une recette ou d'une affiche aide à mieux comprendre les documents.",
        sur: ["informations", "explicitesEtImplicites"],
        aussi: ["cm1-fr8", "cm1-fr11"],
      },
    ],
  },
  {
    theme: "Les livres étudiés",
    notions: { perseverance: ["cm1-fr15", "cm2-fr10"], livres: ["cm1-fr13", "cm2-fr9"] },
    NA: [
      {
        phrase:
          "Suivre un livre jusqu'au bout est encore difficile. Prochaine étape : résumer chaque chapitre en une phrase.",
        sur: ["perseverance"],
      },
    ],
    PA: [
      {
        phrase: "Les livres étudiés sont connus ; les relier à d'autres histoires est encore à travailler.",
        sur: ["livres"],
      },
    ],
    A: [{ phrase: "{N} relie les livres étudiés à d'autres histoires ou à ses expériences.", sur: ["livres"] }],
    D: [{ phrase: "Un livre est comparé à d'autres, avec des exemples tirés du texte.", sur: ["livres"] }],
    conseils: [
      {
        phrase: "Parler de ses lectures, même d'une bande dessinée, aide à mieux s'en souvenir.",
        sur: ["livres", "perseverance"],
      },
    ],
  },
  {
    theme: "Écrire un texte",
    notions: {
      idees: ["cm1-fr20", "cm2-fr14"],
      organisation: ["cm1-fr21", "cm2-fr15", "cm2-fr16"],
      vocabulaire: ["cm1-fr29", "cm1-fr32", "cm2-fr22", "cm2-fr25"],
    },
    NA: [
      {
        phrase:
          "Organiser un texte est encore à apprendre. À travailler d'abord : noter ses idées au brouillon avant de rédiger.",
        sur: ["organisation"],
      },
    ],
    PA: [
      {
        phrase: "Les textes ont de bonnes idées ; les enchainer est encore à travailler.",
        sur: ["idees"],
        reste: ["organisation"],
      },
    ],
    A: [{ phrase: "Les textes écrits sont clairs et organisés.", sur: ["organisation"] }],
    D: [
      {
        phrase: "{N} écrit des textes longs et bien construits, avec un vocabulaire précis.",
        sur: ["organisation"],
        auMoins: { vocabulaire: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Raconter à l'oral ses idées, dans l'ordre, aide à construire un texte en classe.",
        sur: ["idees", "organisation"],
      },
    ],
  },
  {
    theme: "S'exprimer à l'oral",
    notions: { discours: ["cm1-fr25", "cm2-fr18"] },
    NA: [
      {
        phrase:
          "Présenter ses idées devant la classe est encore difficile. Prochaine étape : préparer deux ou trois idées à dire.",
        sur: ["discours"],
      },
    ],
    PA: [
      {
        phrase: "À l'oral, les idées sont claires ; les présenter dans l'ordre est la prochaine étape.",
        sur: ["discours"],
      },
    ],
    A: [{ phrase: "{N} présente ses idées clairement et dans l'ordre.", sur: ["discours"] }],
    D: [{ phrase: "À l'oral, les idées sont défendues avec des arguments et des exemples.", sur: ["discours"] }],
    conseils: [
      {
        phrase: "Présenter à voix haute un livre, un film ou une passion aide à prendre la parole.",
        sur: ["discours"],
        aussi: ["cm1-fr7", "cm1-fr27", "cm2-fr20"],
      },
    ],
  },
  {
    theme: "Écouter et retenir",
    notions: { ecouter: ["cm1-fr23", "cm2-fr17"] },
    NA: [
      {
        phrase:
          "Retenir l'essentiel d'un texte écouté n'est pas encore acquis. À travailler d'abord : repérer deux ou trois mots importants.",
        sur: ["ecouter"],
      },
    ],
    PA: [
      {
        phrase:
          "L'idée principale d'un texte écouté est comprise ; retenir les informations importantes demande encore de l'entrainement.",
        sur: ["ecouter"],
      },
    ],
    A: [{ phrase: "L'essentiel d'un texte écouté est compris et retenu.", sur: ["ecouter"] }],
    D: [{ phrase: "{N} résume avec ses propres mots un long texte écouté.", sur: ["ecouter"] }],
    conseils: [
      {
        phrase: "Redire en trois phrases une émission ou une vidéo regardée ensemble aide à retenir l'essentiel.",
        sur: ["ecouter"],
        aussi: ["cm1-fr18", "cm1-fr24", "cm2-fr13"],
      },
    ],
  },
  {
    theme: "Vocabulaire",
    notions: { sens: ["cm1-fr29", "cm2-fr22"], emploi: ["cm1-fr32", "cm2-fr25"] },
    NA: [
      {
        phrase: "Les mots étudiés sont encore à retenir. Prochaine étape : en expliquer le sens à l'oral.",
        sur: ["sens"],
        auPlus: { emploi: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les mots étudiés sont compris ; les employer au bon moment est encore à travailler.",
        sur: ["sens"],
        reste: ["emploi"],
      },
    ],
    A: [{ phrase: "{N} comprend et emploie les mots étudiés.", sur: ["emploi", "sens"] }],
    D: [{ phrase: "Les mots choisis sont précis, à l'oral comme à l'écrit.", sur: ["emploi"] }],
    conseils: [
      {
        phrase: "Chercher ensemble le sens d'un mot nouveau, puis le replacer dans une phrase, aide à le retenir.",
        sur: ["sens", "emploi"],
        aussi: ["cm1-fr30", "cm1-fr31", "cm2-fr23", "cm2-fr24"],
      },
    ],
  },
  {
    theme: "Analyser la phrase",
    notions: {
      sujetEtVerbe: ["cm1-fr35", "cm2-fr28"],
      complements: ["cm1-fr36", "cm2-fr28", "cm2-fr29"],
      groupes: ["cm2-fr28"],
      complementsPrecis: ["cm2-fr29"],
      accordDuVerbe: ["cm1-fr41", "cm2-fr34"],
    },
    NA: [
      {
        phrase:
          "Retrouver le sujet et le verbe d'une phrase est encore à apprendre. À travailler d'abord : se demander « Qui est-ce qui… ? ».",
        sur: ["sujetEtVerbe"],
        auPlus: { accordDuVerbe: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Le sujet et le verbe sont retrouvés ; reconnaitre les compléments est la prochaine étape.",
        sur: ["sujetEtVerbe"],
        reste: ["complements"],
        ou: { sur: ["groupes"], auPlus: { complementsPrecis: "PA" } },
      },
    ],
    A: [
      {
        phrase: "Le sujet, le verbe et les compléments étudiés sont retrouvés dans une phrase.",
        sur: ["sujetEtVerbe", "complements"],
      },
    ],
    D: [
      {
        phrase: "{N} analyse une phrase longue et explique comment reconnaitre chaque groupe de mots.",
        sur: ["sujetEtVerbe", "complements"],
      },
    ],
    conseils: [
      {
        phrase:
          "Allonger une phrase à tour de rôle (où ? quand ? comment ?), comme un jeu, aide à reconnaitre les compléments.",
        sur: ["complements", "sujetEtVerbe"],
        aussi: ["cm1-fr37"],
      },
    ],
  },
  {
    theme: "Accorder",
    notions: { sujetEtVerbe: ["cm1-fr41", "cm2-fr34"], accords: ["cm1-fr40", "cm1-fr41", "cm2-fr34", "cm2-fr35"] },
    NA: [
      {
        phrase:
          "Accorder le verbe avec son sujet est encore difficile. Prochaine étape : chercher d'abord de qui ou de quoi on parle.",
        sur: ["sujetEtVerbe"],
      },
    ],
    PA: [
      {
        phrase: "Les règles d'accord sont connues ; y penser en écrivant demande encore de l'entrainement.",
        sur: ["accords"],
      },
    ],
    A: [{ phrase: "Les accords étudiés sont connus et justes.", sur: ["accords"] }],
    D: [{ phrase: "Les accords sont faits sans aide, même dans ses propres textes.", sur: ["accords"] }],
    conseils: [
      {
        phrase: "Expliquer à voix haute un accord (« ils jouent », avec « -nt ») aide à le retenir.",
        sur: ["sujetEtVerbe", "accords"],
      },
    ],
  },
  {
    theme: "Conjugaison",
    notions: { tempsUsuels: ["cm1-fr44"], verbes: ["cm1-fr44", "cm2-fr36"] },
    NA: [
      {
        phrase: "Les verbes étudiés sont encore à retenir. À travailler d'abord : le présent et l'imparfait.",
        sur: ["tempsUsuels"],
      },
    ],
    PA: [
      {
        phrase: "Les temps simples sont connus ; les temps composés, comme le passé composé, sont encore à travailler.",
        sur: ["tempsUsuels"],
      },
    ],
    A: [{ phrase: "Les verbes étudiés sont bien conjugués.", sur: ["verbes"] }],
    D: [{ phrase: "Les temps étudiés sont bien choisis, même dans ses propres textes.", sur: ["verbes"] }],
    conseils: [
      {
        phrase: "Réciter à l'oral un verbe aux temps étudiés, quelques minutes par jour, aide à le retenir.",
        sur: ["verbes"],
        aussi: ["cm1-fr42", "cm1-fr43"],
      },
    ],
  },
  {
    theme: "Les grands nombres",
    notions: {
      lecture: ["cm1-ma2", "cm2-ma1"],
      comparaison: ["cm1-ma4", "cm2-ma2"],
      decompositions: ["cm1-ma3", "cm2-ma1"],
    },
    NA: [
      {
        phrase:
          "Lire et écrire les grands nombres n'est pas encore acquis. Prochaine étape : les découper par groupes de trois chiffres.",
        sur: ["lecture"],
        auPlus: { comparaison: "PA", decompositions: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les grands nombres sont lus et écrits ; les comparer est encore à travailler.",
        sur: ["lecture"],
        reste: ["comparaison"],
      },
    ],
    A: [{ phrase: "Les grands nombres sont lus, comparés et rangés sans erreur.", sur: ["lecture", "comparaison"] }],
    D: [{ phrase: "{N} décompose les grands nombres et s'en sert pour calculer.", sur: ["decompositions"] }],
    conseils: [
      {
        phrase: "Lire et comparer de grands nombres (distances, populations) aide à les connaitre.",
        sur: ["lecture", "comparaison"],
      },
    ],
  },
  {
    theme: "Les fractions",
    notions: {
      sens: ["cm1-ma6", "cm2-ma4"],
      comparaison: ["cm1-ma9", "cm2-ma4"],
      calcul: ["cm1-ma9", "cm2-ma5"],
      lectureEtComparaison: ["cm2-ma4"],
      fractionsDecimales: ["cm1-ma13", "cm2-ma8"],
    },
    NA: [
      {
        phrase:
          "Comprendre ce que représente une fraction est encore à apprendre. À travailler d'abord : la dessiner ou la placer sur une droite.",
        sur: ["sens"],
        auPlus: { comparaison: "PA", calcul: "PA", fractionsDecimales: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les fractions sont lues et représentées ; les comparer est la prochaine étape.",
        sur: ["sens"],
        reste: ["comparaison"],
        ou: { sur: ["lectureEtComparaison"] },
      },
    ],
    A: [{ phrase: "{N} compare et additionne les fractions étudiées.", sur: ["comparaison", "calcul"] }],
    D: [{ phrase: "Les calculs avec des fractions sont justes, et la méthode est bien expliquée.", sur: ["calcul"] }],
    conseils: [
      {
        phrase: "Diviser ou doubler les quantités d'une recette donne du sens aux fractions.",
        sur: ["sens", "comparaison", "calcul"],
        aussi: ["cm1-ma10", "cm2-ma6"],
      },
    ],
  },
  {
    theme: "Les nombres à virgule",
    notions: {
      sens: ["cm1-ma14", "cm2-ma7"],
      dixiemes: ["cm1-ma11"],
      lecture: ["cm1-ma14", "cm2-ma9"],
      comparaison: ["cm1-ma15", "cm2-ma9"],
      lectureEtComparaison: ["cm2-ma9"],
      fractions: ["cm1-ma13", "cm2-ma8"],
    },
    NA: [
      {
        phrase:
          "Comprendre les chiffres après la virgule est encore difficile. Prochaine étape : les relier aux dixièmes et aux centièmes.",
        sur: ["sens"],
        auPlus: { dixiemes: "PA", lecture: "PA", fractions: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les nombres à virgule sont lus ; les comparer demande encore de l'entrainement.",
        sur: ["lecture"],
        reste: ["comparaison"],
        ou: { sur: ["lectureEtComparaison"] },
      },
    ],
    A: [{ phrase: "Les nombres à virgule sont lus, écrits et comparés sans erreur.", sur: ["lecture", "comparaison"] }],
    D: [{ phrase: "{N} explique pourquoi un nombre à virgule et une fraction sont égaux.", sur: ["fractions"] }],
    conseils: [
      {
        phrase: "Comparer des prix ou des tailles aide à comprendre les nombres à virgule.",
        sur: ["sens", "lecture", "comparaison"],
        aussi: ["cm1-ma11", "cm1-ma12", "cm1-ma13", "cm1-ma17", "cm2-ma8", "cm2-ma11"],
      },
    ],
  },
  {
    theme: "Le calcul de tête",
    notions: {
      tables: ["cm1-ma16", "cm2-ma10"],
      calculs: ["cm1-ma18", "cm1-ma19", "cm1-ma20", "cm2-ma11", "cm2-ma12", "cm2-ma13"],
    },
    NA: [
      {
        phrase:
          "Les résultats à connaitre par cœur sont encore à retenir. À travailler d'abord : en apprendre quelques-uns à la fois.",
        sur: ["tables"],
      },
    ],
    PA: [
      {
        phrase:
          "Les résultats à connaitre par cœur sont retenus ; les autres calculs de tête étudiés sont encore à travailler.",
        sur: ["tables"],
        reste: ["calculs"],
      },
    ],
    A: [{ phrase: "{N} calcule de tête avec les méthodes étudiées.", sur: ["calculs"] }],
    D: [
      {
        phrase: "Les calculs de tête sont rapides, et la méthode la plus simple est choisie.",
        sur: ["calculs"],
        auMoins: { tables: "PA" },
      },
    ],
    conseils: [
      {
        phrase: "Réviser à l'oral les tables de multiplication, quelques minutes par jour, aide à les retenir.",
        sur: ["tables"],
        aussi: ["cm1-ma5", "cm1-ma20", "cm2-ma3"],
      },
    ],
  },
  {
    theme: "Les opérations posées",
    notions: {
      operations: ["cm1-ma22", "cm1-ma23", "cm1-ma24", "cm2-ma15", "cm2-ma16"],
      additionsEtSoustractions: ["cm1-ma22"],
      multiplications: ["cm1-ma23", "cm2-ma15"],
      divisions: ["cm1-ma24", "cm2-ma16"],
    },
    NA: [
      {
        phrase:
          "Poser une opération n'est pas encore acquis. Prochaine étape : bien aligner les chiffres et noter les retenues.",
        sur: ["operations"],
      },
    ],
    PA: [
      {
        phrase:
          "Les additions et les soustractions posées sont justes ; la multiplication et la division sont encore à travailler.",
        sur: ["additionsEtSoustractions"],
        reste: ["multiplications", "divisions"],
      },
    ],
    A: [{ phrase: "Les opérations posées étudiées sont justes.", sur: ["operations"] }],
    D: [
      {
        phrase: "Les opérations sont justes, et la façon la plus simple est choisie : de tête ou en posant.",
        sur: ["operations"],
      },
    ],
    conseils: [
      {
        phrase: "Estimer ensemble un total ou un partage, puis le vérifier, aide à repérer une erreur de calcul.",
        sur: ["operations"],
        aussi: ["cm1-ma21", "cm2-ma14"],
      },
    ],
  },
  {
    theme: "Les problèmes",
    notions: {
      problemes: ["cm1-ma25", "cm1-ma26", "cm1-ma27", "cm2-ma17", "cm2-ma18", "cm2-ma19"],
      etapes: ["cm1-ma25", "cm2-ma17"],
    },
    NA: [
      {
        phrase:
          "Trouver les étapes d'un problème est encore à apprendre. À travailler d'abord : dire ce que l'on sait et ce que l'on cherche.",
        sur: ["etapes"],
      },
    ],
    PA: [
      {
        phrase: "Les problèmes à une étape sont réussis ; ceux à plusieurs étapes sont encore à travailler.",
        sur: ["etapes"],
      },
    ],
    A: [{ phrase: "Les problèmes étudiés sont résolus, étape par étape.", sur: ["problemes"] }],
    D: [{ phrase: "{N} résout des problèmes complexes et explique chaque étape.", sur: ["problemes"] }],
    conseils: [{ phrase: "Expliquer à voix haute les étapes d'un problème aide à le résoudre.", sur: ["problemes"] }],
  },
  {
    theme: "Trouver un nombre inconnu",
    notions: { nombreInconnu: ["cm1-ma28", "cm2-ma20"] },
    NA: [
      {
        phrase:
          "Trouver le nombre qui manque dans un calcul est encore difficile. À travailler d'abord : essayer un nombre, puis vérifier.",
        sur: ["nombreInconnu"],
      },
    ],
    PA: [
      {
        phrase:
          "Le nombre qui manque est trouvé dans un calcul simple ; le trouver dans un problème est encore à travailler.",
        sur: ["nombreInconnu"],
      },
    ],
    A: [{ phrase: "{N} trouve le nombre inconnu dans les calculs et les problèmes étudiés.", sur: ["nombreInconnu"] }],
    D: [{ phrase: "Un nombre inconnu est trouvé de plusieurs façons.", sur: ["nombreInconnu"] }],
    conseils: [
      {
        phrase: "Jouer à « je pense à un nombre, je lui ajoute 5, j'obtiens 12 » aide à chercher un nombre inconnu.",
        sur: ["nombreInconnu"],
      },
    ],
  },
  {
    theme: "Continuer une suite",
    notions: { suite: ["cm1-ma29", "cm2-ma21"] },
    NA: [
      {
        phrase:
          "Continuer une suite de nombres ou de formes n'est pas encore acquis. Prochaine étape : chercher ce qui change à chaque fois.",
        sur: ["suite"],
      },
    ],
    PA: [{ phrase: "La suite est continuée ; expliquer sa règle est la prochaine étape.", sur: ["suite"] }],
    A: [{ phrase: "{N} continue une suite et explique sa règle.", sur: ["suite"] }],
    D: [{ phrase: "Un élément éloigné de la suite est trouvé sans tout écrire.", sur: ["suite"] }],
    conseils: [
      {
        phrase: "Continuer une suite de nombres à tour de rôle, comme un jeu, aide à en trouver la règle.",
        sur: ["suite"],
      },
    ],
  },
  {
    theme: "Les longueurs, les masses, les contenances",
    notions: { unites: ["cm1-ma30", "cm1-ma32", "cm1-ma33"], estimations: ["cm1-ma30", "cm1-ma32"] },
    NA: [
      {
        phrase:
          "Choisir la bonne unité de mesure est encore difficile. Prochaine étape : comparer avec un objet que l'on connait bien.",
        sur: ["unites"],
      },
    ],
    PA: [
      {
        phrase: "Les unités sont connues ; passer de l'une à l'autre demande encore de l'entrainement.",
        sur: ["unites"],
      },
    ],
    A: [{ phrase: "Les unités sont connues, et le passage de l'une à l'autre est réussi.", sur: ["unites"] }],
    D: [{ phrase: "{N} estime une mesure, choisit l'unité qui convient et vérifie.", sur: ["estimations"] }],
    conseils: [
      {
        phrase: "Estimer une longueur ou un poids, puis le vérifier, donne du sens aux mesures.",
        sur: ["unites"],
        aussi: ["cm1-sc1", "cm2-sc1"],
      },
    ],
  },
  {
    theme: "Les périmètres et les aires",
    notions: { perimetre: ["cm1-ma31"], aire: ["cm1-ma34", "cm2-ma22"], mesures: ["cm1-ma31", "cm1-ma34", "cm2-ma22"] },
    NA: [
      {
        phrase:
          "Le périmètre et l'aire sont encore confondus. À travailler d'abord : suivre avec le doigt le bord de la figure, puis colorier l'intérieur.",
        sur: ["perimetre", "aire"],
      },
    ],
    PA: [{ phrase: "Le périmètre est calculé ; l'aire est encore à travailler.", sur: ["perimetre"], reste: ["aire"] }],
    A: [
      { phrase: "Le périmètre et l'aire des figures étudiées sont calculés sans erreur.", sur: ["perimetre", "aire"] },
    ],
    D: [{ phrase: "{N} résout sans aide des problèmes de périmètre ou d'aire.", sur: ["mesures"] }],
    conseils: [
      {
        phrase:
          "Passer la main sur le bord d'une table, puis sur tout le dessus, aide à ne pas confondre le périmètre et l'aire.",
        sur: ["perimetre", "aire"],
      },
    ],
  },
  {
    theme: "L'heure et les durées",
    notions: { durees: ["cm1-ma36", "cm2-ma24"], dureesEtProblemes: ["cm1-ma25", "cm1-ma36", "cm2-ma17", "cm2-ma24"] },
    NA: [
      {
        phrase: "Calculer une durée n'est pas encore acquis. Prochaine étape : avancer d'heure en heure.",
        sur: ["durees"],
      },
    ],
    PA: [{ phrase: "L'heure est lue sans erreur ; calculer une durée est la prochaine étape.", sur: ["durees"] }],
    A: [{ phrase: "{N} lit l'heure et calcule des durées.", sur: ["durees"] }],
    D: [{ phrase: "Les problèmes de durées à plusieurs étapes sont résolus.", sur: ["durees", "dureesEtProblemes"] }],
    conseils: [
      { phrase: "Calculer ensemble la durée d'un trajet ou d'un film aide à comprendre les durées.", sur: ["durees"] },
    ],
  },
  {
    theme: "Les angles",
    notions: {
      angles: ["cm1-ma35", "cm2-ma23"],
      anglesEtTraces: ["cm1-ma35", "cm1-ma40", "cm2-ma23", "cm2-ma28"],
      instruments: ["cm1-ma37", "cm2-ma25"],
    },
    NA: [
      {
        phrase:
          "Comparer des angles est encore à apprendre. À travailler d'abord : les comparer à un angle droit, avec l'équerre.",
        sur: ["angles"],
      },
    ],
    PA: [
      {
        phrase: "L'angle droit est reconnu ; comparer deux autres angles demande encore de l'entrainement.",
        sur: ["angles"],
      },
    ],
    A: [{ phrase: "Les angles sont comparés : plus petits, plus grands ou égaux à un angle droit.", sur: ["angles"] }],
    D: [
      {
        phrase: "{N} se sert des angles pour construire une figure et explique ses étapes.",
        sur: ["angles", "anglesEtTraces"],
        auMoins: { instruments: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Chercher des angles droits dans la maison, avec le coin d'une feuille, aide à les reconnaitre.",
        sur: ["angles"],
      },
    ],
  },
  {
    theme: "Les figures",
    notions: { figures: ["cm1-ma39", "cm2-ma27"], traces: ["cm1-ma40", "cm2-ma28"] },
    NA: [
      {
        phrase:
          "Reconnaitre les figures étudiées est encore difficile. Prochaine étape : comparer leurs côtés et chercher leurs angles droits.",
        sur: ["figures"],
        auPlus: { traces: "PA" },
      },
    ],
    PA: [
      {
        phrase: "Les figures sont reconnues ; leurs propriétés (côtés, angles) sont encore à retenir.",
        sur: ["figures"],
      },
    ],
    A: [{ phrase: "{N} reconnait les figures étudiées et cite leurs propriétés.", sur: ["figures"] }],
    D: [
      { phrase: "Une figure complexe est décrite assez précisément pour être tracée sans être vue.", sur: ["figures"] },
    ],
    conseils: [{ phrase: "Décrire une figure pour la faire deviner aide à retenir ses propriétés.", sur: ["figures"] }],
  },
  {
    theme: "Tracer avec les instruments",
    notions: { traces: ["cm1-ma37", "cm1-ma40", "cm2-ma25", "cm2-ma28"], construction: ["cm1-ma40", "cm2-ma28"] },
    NA: [
      {
        phrase:
          "Tracer une figure avec les instruments n'est pas encore acquis. À travailler d'abord : tracer un angle droit à l'équerre.",
        sur: ["traces"],
      },
    ],
    PA: [
      {
        phrase: "Les tracés à la règle et à l'équerre sont justes ; ceux au compas sont encore à travailler.",
        sur: ["traces"],
        auPlus: { construction: "PA" },
      },
    ],
    A: [
      {
        phrase: "Les figures étudiées sont tracées avec précision, à la règle, à l'équerre et au compas.",
        sur: ["traces"],
      },
    ],
    D: [{ phrase: "{N} construit des figures complexes à partir de consignes écrites.", sur: ["construction"] }],
    conseils: [
      {
        phrase: "Dessiner une maison ou une frise à la règle, pour s'amuser, rend le trait plus précis.",
        sur: ["traces"],
      },
    ],
  },
  {
    theme: "La symétrie",
    notions: {
      symetrie: ["cm1-ma41", "cm2-ma29"],
      axes: ["cm1-ma41"],
      symetrieEtTraces: ["cm1-ma40", "cm1-ma41", "cm2-ma28", "cm2-ma29"],
      instruments: ["cm1-ma37", "cm2-ma25"],
    },
    NA: [
      {
        phrase:
          "Compléter une figure symétrique est encore à apprendre. Prochaine étape : imaginer que l'on plie la feuille.",
        sur: ["symetrie"],
      },
    ],
    PA: [
      { phrase: "Les axes de symétrie sont trouvés ; compléter une figure est encore à travailler.", sur: ["axes"] },
    ],
    A: [{ phrase: "{N} complète une figure par symétrie sur un quadrillage.", sur: ["symetrie"] }],
    D: [
      {
        phrase: "Des figures symétriques complexes sont tracées avec précision.",
        sur: ["symetrie", "symetrieEtTraces"],
        auMoins: { instruments: "A" },
      },
    ],
    conseils: [
      {
        phrase: "Chercher la symétrie dans un logo, une façade ou une feuille d'arbre aide à la reconnaitre.",
        sur: ["symetrie"],
      },
    ],
  },
  {
    theme: "Suivre et décrire un déplacement",
    notions: { deplacement: ["cm1-ma43", "cm2-ma31"] },
    NA: [
      {
        phrase:
          "Suivre les instructions d'un déplacement est encore difficile. À travailler d'abord : avancer une instruction à la fois.",
        sur: ["deplacement"],
      },
    ],
    PA: [
      { phrase: "Un déplacement est suivi ; l'écrire pour les autres est la prochaine étape.", sur: ["deplacement"] },
    ],
    A: [
      { phrase: "Les instructions d'un déplacement sont suivies, puis écrites pour les autres.", sur: ["deplacement"] },
    ],
    D: [{ phrase: "{N} trouve la suite d'instructions la plus courte et explique son choix.", sur: ["deplacement"] }],
    conseils: [
      {
        phrase:
          "Guider quelqu'un avec des mots précis (« avance de trois pas, tourne à droite ») aide à décrire un déplacement.",
        sur: ["deplacement"],
      },
    ],
  },
  {
    theme: "Les solides",
    notions: { solides: ["cm1-ma42", "cm2-ma30"] },
    NA: [
      {
        phrase:
          "Se représenter un solide n'est pas encore acquis. Prochaine étape : en prendre un en main et compter ses faces.",
        sur: ["solides"],
      },
    ],
    PA: [
      {
        phrase:
          "Les solides sont nommés ; reconnaitre le patron d'un cube (le cube « mis à plat ») demande encore de l'entrainement.",
        sur: ["solides"],
      },
    ],
    A: [{ phrase: "{N} décrit les solides étudiés et reconnait le patron d'un cube.", sur: ["solides"] }],
    D: [{ phrase: "Plusieurs façons de mettre un cube « à plat » sont trouvées.", sur: ["solides"] }],
    conseils: [{ phrase: "Déplier une boite en carton aide à comprendre le patron d'un solide.", sur: ["solides"] }],
  },
  {
    theme: "Les tableaux et les graphiques",
    notions: { presentation: ["cm1-ma44"] },
    A: [{ phrase: "Les informations sont bien présentées, dans un tableau ou un graphique.", sur: ["presentation"] }],
    D: [
      {
        phrase: "{N} choisit la meilleure façon de présenter des informations et explique ce qu'elles montrent.",
        sur: ["presentation"],
      },
    ],
    conseils: [
      {
        phrase: "Lire ensemble des horaires de bus ou un graphique de la météo aide à s'y repérer.",
        sur: ["presentation"],
      },
    ],
  },
];

export { THEMES_CM };

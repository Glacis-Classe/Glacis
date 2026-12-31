/* Résultats · propositions : les phrases du CP en mathématiques, thème par thème.
   Couche : fonctions (resultats/), données. Lues par propositions-themes.js, qui dit la forme d'un thème et choisit les
     phrases d'un élève.
   Données : aucune ; des textes acceptés par Franck VARAULT, à lui faire relire avant d'en changer un.
   Accroches : aucune (une constante exportée).
   Pourquoi ainsi : chaque phrase dit de quelles notions elle parle, et chaque notion donne les attendus du programme qui
     l'évaluent : une phrase n'est proposée que si ces attendus ont été évalués. */

/** @typedef {import("./propositions-themes.js").Theme} Theme */

/** Les thèmes des mathématiques au CP. @type {Theme[]} */
const THEMES_CP_MATHS = [
  {
    theme: "Les nombres jusqu'à 100",
    notions: {
      quantites: ["ma-no1"],
      suite: ["ma-no3"],
      representations: ["ma-no4"],
      dizaines: ["ma-no5"],
      comparaison: ["ma-no7"],
      rangement: ["ma-no8"],
      droite: ["ma-no9"],
      calculs: ["ma-cm7", "ma-cm8", "ma-cm9"],
      paquets: ["ma-op4"],
      additionPosee: ["ma-op3"],
    },
    NA: [
      {
        phrase:
          "{N} compte pour l'instant de petites quantités. Prochaine étape : faire des groupes de dix pour en compter de plus grandes.",
        sur: ["quantites"],
        auPlus: { dizaines: "PA", calculs: "PA", paquets: "A", additionPosee: "PA" },
      },
      {
        phrase:
          "Lire et écrire les nombres étudiés n'est pas encore acquis. À travailler d'abord : relier chaque nombre à une quantité d'objets.",
        sur: ["suite"],
        auPlus: {
          dizaines: "PA",
          representations: "PA",
          comparaison: "PA",
          rangement: "PA",
          droite: "PA",
          calculs: "PA",
          additionPosee: "PA",
        },
      },
    ],
    PA: [
      {
        phrase: "{N} lit et écrit les nombres étudiés ; comprendre les dizaines et les unités est la prochaine étape.",
        sur: ["suite"],
        reste: ["dizaines"],
        auPlus: { representations: "A", additionPosee: "A" },
      },
      {
        phrase: "La suite des nombres est connue ; comparer et ranger des nombres est encore à travailler.",
        sur: ["suite"],
        reste: ["comparaison", "rangement"],
        auPlus: { droite: "PA" },
      },
    ],
    A: [
      { phrase: "{N} lit, écrit et compare les nombres étudiés.", sur: ["suite", "comparaison"] },
      { phrase: "Les dizaines et les unités sont comprises : 23, c'est 2 dizaines et 3 unités.", sur: ["dizaines"] },
    ],
    D: [
      { phrase: "{N} montre un même nombre de plusieurs façons et sait l'expliquer.", sur: ["representations"] },
      {
        phrase: "Les nombres étudiés sont bien placés, même sur une ligne graduée où il manque des repères.",
        sur: ["droite"],
      },
    ],
    conseils: [
      {
        phrase: "Compter de vrais objets en faisant des paquets de dix aide à comprendre les dizaines.",
        sur: ["quantites", "dizaines", "representations"],
        aussi: ["ma-no2"],
      },
      {
        phrase: "Lire les nombres vus dans la rue, sur les portes, les bus ou les étiquettes, aide à les connaitre.",
        sur: ["suite", "representations"],
      },
      {
        phrase: "Réciter la suite des nombres, en avant et en arrière, aide à la retenir.",
        sur: ["suite"],
        aussi: ["ma-no8", "ma-no9"],
      },
    ],
  },
  {
    theme: "L'addition et la soustraction",
    notions: {
      sens: ["ma-op1"],
      signes: ["ma-op2"],
      additionPosee: ["ma-op3"],
      calculsDeTete: ["ma-cm1", "ma-cm2", "ma-cm3", "ma-cm4", "ma-cm7", "ma-cm8", "ma-cm9"],
      problemes: ["ma-pb1", "ma-pb2", "ma-pb3"],
    },
    NA: [
      {
        phrase:
          "{N} a encore besoin d'objets pour ajouter ou enlever. Prochaine étape : écrire le calcul avec les signes + et −.",
        sur: ["sens"],
        auPlus: { signes: "PA", additionPosee: "NA", calculsDeTete: "PA", problemes: "PA" },
      },
      {
        phrase:
          "Poser une addition est encore à apprendre. À travailler d'abord : placer les unités sous les unités et les dizaines sous les dizaines.",
        sur: ["additionPosee"],
      },
    ],
    PA: [
      { phrase: "{N} comprend l'addition ; la soustraction est encore à travailler.", sur: ["sens"] },
      {
        phrase: "Les additions posées sont justes sans retenue ; celles avec une retenue sont encore à travailler.",
        sur: ["additionPosee"],
      },
    ],
    A: [
      {
        phrase: "{N} comprend l'addition et la soustraction et utilise bien les signes +, − et =.",
        sur: ["sens", "signes"],
      },
      { phrase: "Les additions posées en colonnes sont justes, même avec une retenue.", sur: ["additionPosee"] },
    ],
    D: [
      { phrase: "{N} calcule juste et explique chaque étape de son calcul.", sur: ["additionPosee"] },
      {
        phrase: "Les additions posées sont justes, et le résultat est vérifié d'une autre façon.",
        sur: ["additionPosee"],
      },
    ],
    conseils: [
      {
        phrase:
          "Ajouter puis enlever des cuillères ou des jouets, et dire combien il y en a, donne du sens aux calculs.",
        sur: ["sens", "signes"],
        aussi: ["ma-cm3"],
      },
    ],
  },
  {
    theme: "Multiplier",
    notions: { multiplier: ["ma-op4"], problemes: ["ma-pb3"] },
    NA: [
      {
        phrase: "{N} ne forme pas encore des paquets de même taille. Prochaine étape : le faire avec des objets.",
        sur: ["multiplier"],
        auPlus: { problemes: "PA" },
      },
      {
        phrase: "Compter des paquets de même taille est encore difficile. À travailler d'abord : 2 paquets, puis 3.",
        sur: ["multiplier"],
        auPlus: { problemes: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "{N} forme des paquets de même taille ; trouver le total sans compter un par un est encore à travailler.",
        sur: ["multiplier"],
        auPlus: { problemes: "PA" },
      },
      {
        phrase: "Le total est trouvé avec des objets ; écrire l'addition qui correspond est la prochaine étape.",
        sur: ["multiplier"],
      },
    ],
    A: [
      { phrase: "{N} comprend que 3 paquets de 5, c'est 5 + 5 + 5.", sur: ["multiplier"] },
      { phrase: "Le total de plusieurs paquets de même taille est trouvé sans erreur.", sur: ["multiplier"] },
    ],
    D: [
      { phrase: "{N} trouve de tête le total de plusieurs paquets de même taille.", sur: ["multiplier"] },
      { phrase: "Un même total est trouvé de deux façons : 3 paquets de 5, ou 5 paquets de 3.", sur: ["multiplier"] },
    ],
    conseils: [
      {
        phrase: "Compter deux par deux des chaussettes ou des couverts aide à comprendre la multiplication.",
        sur: ["multiplier"],
      },
    ],
  },
  {
    theme: "Calculer de tête",
    notions: {
      additions: ["ma-cm1"],
      doubles: ["ma-cm2"],
      unOuDeux: ["ma-cm3"],
      dix: ["ma-cm4"],
      grandsCalculs: ["ma-cm1", "ma-cm7"],
      calculs: ["ma-cm7", "ma-cm8", "ma-cm9"],
      paquets: ["ma-op4"],
    },
    NA: [
      {
        phrase:
          "{N} compte encore un par un pour trouver un petit résultat. Prochaine étape : retenir les additions dont le résultat ne dépasse pas 10.",
        sur: ["additions"],
        auPlus: { doubles: "PA", calculs: "PA", paquets: "A" },
      },
      {
        phrase:
          "Les petits calculs demandent encore beaucoup de temps. À travailler d'abord : les doubles, comme 3 + 3 ou 4 + 4.",
        sur: ["additions"],
        auPlus: { doubles: "PA", calculs: "PA", paquets: "A" },
      },
    ],
    PA: [
      {
        phrase: "{N} connait une partie des additions à retenir ; les autres sont encore à apprendre.",
        sur: ["additions"],
        auPlus: { calculs: "A" },
      },
      {
        phrase: "Ajouter 1, 2 ou 10 est réussi ; les calculs comme 8 + 5 demandent encore de l'entrainement.",
        sur: ["unOuDeux", "dix"],
        reste: ["grandsCalculs"],
        auPlus: { additions: "PA", calculs: "PA" },
      },
    ],
    A: [
      {
        phrase: "{N} connait les additions étudiées et s'en sert pour calculer de tête.",
        sur: ["additions", "calculs"],
      },
      { phrase: "Les doubles et les additions étudiées sont connus par cœur.", sur: ["additions", "doubles"] },
    ],
    D: [
      { phrase: "{N} calcule vite et juste, même avec des nombres plus grands.", sur: ["calculs"] },
      { phrase: "Plusieurs façons de calculer de tête sont connues, et la plus simple est choisie.", sur: ["calculs"] },
    ],
    conseils: [
      { phrase: "Lancer deux dés et dire le total aide à retenir les additions.", sur: ["additions"] },
      {
        phrase: "Revoir à l'oral quelques additions par jour, comme un jeu, aide à les retenir.",
        sur: ["additions", "calculs"],
        aussi: ["ma-cm2", "ma-cm3", "ma-cm4", "ma-cm5", "ma-cm6"],
      },
    ],
  },
  {
    theme: "Résoudre des problèmes",
    notions: {
      problemes: ["ma-pb1", "ma-pb2", "ma-pb3"],
      total: ["ma-pb1"],
      uneEtape: ["ma-pb1", "ma-pb3"],
      deuxEtapes: ["ma-pb2"],
    },
    NA: [
      {
        phrase:
          "{N} ne sait pas encore quel calcul faire dans un problème. Prochaine étape : raconter l'histoire du problème, puis la dessiner.",
        sur: ["problemes"],
      },
      {
        phrase:
          "Comprendre ce que l'on cherche dans un problème n'est pas encore acquis. À travailler d'abord : montrer l'histoire avec des objets.",
        sur: ["problemes"],
      },
    ],
    PA: [
      {
        phrase: "{N} résout un problème avec des objets ou un dessin ; trouver le calcul est la prochaine étape.",
        sur: ["problemes"],
        auPlus: { uneEtape: "PA" },
      },
      {
        phrase:
          "Les problèmes où l'on cherche le total sont réussis ; ceux où l'on cherche ce qui manque sont encore difficiles.",
        sur: ["total", "problemes"],
      },
      {
        phrase: "Les problèmes à une étape sont réussis ; ceux à deux étapes sont encore difficiles.",
        sur: ["uneEtape"],
        reste: ["deuxEtapes"],
      },
    ],
    A: [
      { phrase: "{N} résout les problèmes étudiés et écrit le bon calcul.", sur: ["problemes"] },
      { phrase: "Les problèmes étudiés sont compris et résolus.", sur: ["problemes"] },
    ],
    D: [
      {
        phrase: "{N} résout des problèmes différents de ceux de la classe et explique sa méthode.",
        sur: ["problemes"],
      },
      {
        phrase: "Les problèmes sont résolus de plusieurs façons, et la réponse est bien expliquée.",
        sur: ["problemes"],
      },
    ],
    conseils: [
      {
        phrase:
          "Chercher « combien en faut-il ? » en mettant la table ou en partageant un gouter aide à résoudre des problèmes.",
        sur: ["problemes"],
      },
      {
        phrase: "Inventer de petits problèmes avec des jouets ou des fruits aide à choisir le bon calcul.",
        sur: ["problemes"],
      },
    ],
  },
  {
    theme: "Les longueurs",
    notions: {
      mots: ["ma-gm1"],
      comparaison: ["ma-gm2"],
      mesure: ["ma-gm3"],
      unites: ["ma-gm4"],
      reperes: ["ma-gm5"],
      mesureEtUnites: ["ma-gm3", "ma-gm4"],
    },
    NA: [
      {
        phrase:
          "{N} confond encore certains mots pour comparer, comme « plus long » et « plus court ». Prochaine étape : placer deux objets côte à côte.",
        sur: ["mots"],
        auPlus: { comparaison: "PA" },
      },
      {
        phrase:
          "Mesurer avec une règle est encore à apprendre. À travailler d'abord : placer le zéro au début du trait.",
        sur: ["mesure"],
      },
    ],
    PA: [
      {
        phrase: "{N} compare deux longueurs ; mesurer avec la règle demande encore de l'entrainement.",
        sur: ["comparaison"],
        reste: ["mesure"],
      },
      {
        phrase: "Les traits sont mesurés à la règle ; choisir entre le mètre et le centimètre est encore difficile.",
        sur: ["mesure"],
        reste: ["unites"],
      },
    ],
    A: [
      { phrase: "{N} mesure un trait avec la règle, en centimètres.", sur: ["mesure", "unites"] },
      {
        phrase: "Les longueurs sont mesurées et dites avec la bonne unité : mètre ou centimètre.",
        sur: ["mesure", "unites"],
      },
    ],
    D: [
      { phrase: "{N} mesure avec précision et repère un résultat impossible.", sur: ["mesure", "mesureEtUnites"] },
      { phrase: "Les longueurs sont estimées, puis vérifiées avec la règle.", sur: ["reperes", "mesure"] },
    ],
    conseils: [
      {
        phrase: "Deviner la longueur d'un objet, puis la vérifier en le mesurant, aide à comprendre les longueurs.",
        sur: ["mesure", "unites", "reperes", "comparaison"],
        aussi: ["ma-gm1"],
      },
    ],
  },
  {
    theme: "Les masses",
    notions: {
      mots: ["ma-gm6", "sc-m2"],
      comparaison: ["ma-gm6", "sc-m1"],
      motsEtComparaison: ["ma-gm6"],
      masses: ["ma-gm6", "sc-m1", "sc-m2"],
    },
    NA: [
      {
        phrase:
          "{N} confond encore les mots « plus lourd » et « plus léger ». Prochaine étape : prendre un objet dans chaque main.",
        sur: ["mots"],
        auPlus: { comparaison: "PA" },
      },
      {
        phrase:
          "Dire quel objet est le plus lourd est encore difficile. À travailler d'abord : comparer deux objets très différents.",
        sur: ["comparaison"],
      },
    ],
    PA: [
      {
        phrase: "{N} compare deux objets en les prenant en main ; en ranger trois est encore à travailler.",
        sur: ["comparaison"],
      },
      {
        phrase:
          "Les mots « plus lourd » et « plus léger » sont connus ; vérifier avec une balance est la prochaine étape.",
        sur: ["motsEtComparaison", "masses"],
      },
    ],
    A: [
      { phrase: "{N} range des objets du plus léger au plus lourd.", sur: ["comparaison"] },
      {
        phrase: "Les objets sont comparés avec les bons mots : plus lourd, plus léger, aussi lourd.",
        sur: ["comparaison", "mots"],
      },
    ],
    D: [
      { phrase: "{N} prévoit quel objet est le plus lourd, puis le vérifie avec une balance.", sur: ["comparaison"] },
      {
        phrase: "Les objets sont bien comparés, même quand le plus gros n'est pas le plus lourd.",
        sur: ["comparaison"],
      },
    ],
    conseils: [
      {
        phrase: "Prendre un fruit dans chaque main et dire lequel est le plus lourd aide à comparer les masses.",
        sur: ["comparaison", "mots"],
      },
    ],
  },
  {
    theme: "La monnaie",
    notions: { sommes: ["ma-gm7"], achats: ["ma-gm8"], sommesEtAchats: ["ma-gm7", "ma-gm8"] },
    NA: [
      {
        phrase:
          "{N} confond encore le nombre de pièces et leur valeur. Prochaine étape : dire ce que vaut chaque pièce.",
        sur: ["sommes"],
        auPlus: { achats: "PA" },
      },
      {
        phrase:
          "Faire une petite somme n'est pas encore acquis. À travailler d'abord : payer avec des pièces de 1 et de 2 euros.",
        sur: ["sommes"],
        auPlus: { achats: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} reconnait les pièces et les billets ; faire une somme donnée est la prochaine étape.",
        sur: ["sommes"],
        auPlus: { achats: "NA" },
      },
      {
        phrase: "Un petit achat est payé avec la bonne somme ; rendre la monnaie demande encore de l'entrainement.",
        sur: ["achats", "sommesEtAchats"],
      },
    ],
    A: [
      { phrase: "{N} compte une somme en euros, paie un achat et rend la monnaie.", sur: ["achats", "sommes"] },
      { phrase: "Les sommes étudiées sont comptées et comparées sans erreur.", sur: ["sommes"] },
    ],
    D: [
      { phrase: "{N} cherche toutes les façons de faire une même somme.", sur: ["sommes"] },
      {
        phrase: "Un achat de plusieurs objets est payé avec la bonne somme, et la monnaie est rendue sans erreur.",
        sur: ["achats"],
      },
    ],
    conseils: [{ phrase: "Jouer au magasin avec des pièces aide à connaitre leur valeur.", sur: ["sommes", "achats"] }],
  },
  {
    theme: "L'heure",
    notions: { lecture: ["ma-gm9"], moments: ["ma-gm10"] },
    NA: [
      {
        phrase:
          "{N} confond encore les deux aiguilles de l'horloge. Prochaine étape : regarder d'abord la petite, qui montre les heures.",
        sur: ["lecture"],
      },
      {
        phrase:
          "Lire l'heure est encore à apprendre. À travailler d'abord : relier les moments de la journée à une heure.",
        sur: ["lecture"],
        auPlus: { moments: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "{N} lit certaines heures justes, comme trois heures ; placer les aiguilles demande encore de l'entrainement.",
        sur: ["lecture"],
      },
      {
        phrase:
          "Les moments de la journée sont reliés à une heure ; lire cette heure sur l'horloge est encore à travailler.",
        sur: ["moments"],
        reste: ["lecture"],
      },
    ],
    A: [
      { phrase: "{N} lit les heures justes et les montre sur une horloge à aiguilles.", sur: ["lecture"] },
      { phrase: "Les heures étudiées sont lues et reliées au bon moment de la journée.", sur: ["lecture", "moments"] },
    ],
    D: [
      { phrase: "{N} lit aussi les demi-heures, qui s'apprennent au CE1.", sur: ["lecture"] },
      {
        phrase: "Les heures de l'après-midi sont connues : 3 heures sur l'horloge, c'est aussi 15 heures.",
        sur: ["moments", "lecture"],
      },
    ],
    conseils: [
      {
        phrase: "Dire l'heure ensemble au lever, au repas et au coucher aide à relier les heures et la journée.",
        sur: ["lecture", "moments"],
        aussi: ["hi-6"],
      },
    ],
  },
  {
    theme: "Les figures et les solides",
    notions: {
      figures: ["ma-ge4"],
      cotesEtSommets: ["ma-ge5"],
      solides: ["ma-ge1"],
      faces: ["ma-ge2"],
      construction: ["ma-ge7"],
    },
    NA: [
      {
        phrase:
          "{N} confond encore certaines formes. Prochaine étape : reconnaitre le carré, le rectangle et le triangle.",
        sur: ["figures"],
        auPlus: { cotesEtSommets: "PA", construction: "PA" },
      },
      {
        phrase:
          "Nommer les solides (cube, boule, cylindre) est encore difficile. À travailler d'abord : les trier en les prenant en main.",
        sur: ["solides"],
        auPlus: { faces: "PA" },
      },
    ],
    PA: [
      {
        phrase:
          "{N} reconnait les formes étudiées ; les décrire avec les mots « côté » et « sommet » est encore à travailler.",
        sur: ["figures"],
        reste: ["cotesEtSommets"],
      },
      {
        phrase: "Certains solides sont bien nommés ; d'autres sont encore confondus.",
        sur: ["solides"],
        auPlus: { faces: "A" },
      },
    ],
    A: [
      {
        phrase: "{N} nomme les formes étudiées et compte leurs côtés et leurs sommets.",
        sur: ["cotesEtSommets", "figures"],
      },
      { phrase: "Les solides étudiés (cube, pavé, boule, cylindre, cône) sont reconnus et nommés.", sur: ["solides"] },
    ],
    D: [
      { phrase: "{N} décrit une forme assez précisément pour qu'on la devine sans la voir.", sur: ["cotesEtSommets"] },
      { phrase: "Les solides sont décrits avec précision : nombre de faces, forme de chaque face.", sur: ["faces"] },
    ],
    conseils: [
      {
        phrase: "Chercher des carrés, des ronds et des cubes dans la maison aide à reconnaitre les formes.",
        sur: ["figures", "solides", "cotesEtSommets", "faces"],
      },
      {
        phrase: "Découper une feuille en quelques formes, puis la reconstituer, aide à mieux voir les formes.",
        sur: ["figures"],
      },
    ],
  },
  {
    theme: "Tracer à la règle",
    notions: { regle: ["ma-ge6"], construction: ["ma-ge7"], mesure: ["ma-gm3"] },
    NA: [
      {
        phrase: "{N} apprend encore à tenir la règle. Prochaine étape : relier deux points par un trait droit.",
        sur: ["regle"],
        auPlus: { construction: "PA", mesure: "PA" },
      },
      {
        phrase:
          "Tracer un trait droit n'est pas encore acquis. À travailler d'abord : bien placer la règle sur les deux points.",
        sur: ["regle"],
        auPlus: { construction: "PA", mesure: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} trace des traits à la règle ; construire une figure entière est la prochaine étape.",
        sur: ["regle"],
        reste: ["construction"],
      },
      {
        phrase: "Les figures sont reconnaissables ; leurs côtés demandent encore plus de précision.",
        sur: ["construction"],
        auPlus: { regle: "PA" },
      },
    ],
    A: [
      { phrase: "{N} trace un carré, un rectangle ou un triangle sur un quadrillage.", sur: ["construction"] },
      { phrase: "Les tracés à la règle sont précis.", sur: ["regle"] },
    ],
    D: [
      { phrase: "{N} trace un carré ou un rectangle sur une feuille sans quadrillage.", sur: ["construction"] },
      { phrase: "Les figures sont construites sans modèle, avec des tracés précis.", sur: ["construction"] },
    ],
    conseils: [
      {
        phrase: "Relier des points ou dessiner à la règle, pour s'amuser, rend le trait plus précis.",
        sur: ["regle", "construction"],
      },
    ],
  },
  {
    theme: "Se repérer et se déplacer",
    notions: { mots: ["ma-ge8"], plan: ["ma-ge9"], trajet: ["ma-ge11"] },
    NA: [
      {
        phrase:
          "{N} confond encore certains mots, comme « à gauche » et « à droite ». Prochaine étape : les utiliser en se déplaçant.",
        sur: ["mots"],
        auPlus: { trajet: "PA" },
      },
      {
        phrase:
          "Se repérer sur un plan est encore à apprendre. À travailler d'abord : retrouver sa place sur le plan de la classe.",
        sur: ["plan"],
      },
    ],
    PA: [
      {
        phrase:
          "{N} emploie les mots « devant », « derrière » et « entre » ; se repérer sur un plan demande encore de l'entrainement.",
        sur: ["mots"],
        reste: ["plan"],
      },
      { phrase: "Un trajet simple est suivi ; l'expliquer aux autres est la prochaine étape.", sur: ["trajet"] },
    ],
    A: [
      { phrase: "{N} se repère sur le plan de la classe et y retrouve un objet.", sur: ["plan"] },
      { phrase: "Un trajet est suivi, puis écrit avec des flèches que les autres comprennent.", sur: ["trajet"] },
    ],
    D: [
      { phrase: "{N} trouve l'erreur dans un trajet écrit avec des flèches et la corrige.", sur: ["trajet"] },
      { phrase: "Les longs trajets sont écrits avec des flèches, sans erreur.", sur: ["trajet"] },
    ],
    conseils: [
      {
        phrase: "Donner des indications en marchant (« tourne à gauche, puis tout droit ») aide à se repérer.",
        sur: ["mots", "trajet", "plan"],
      },
    ],
  },
  {
    theme: "Les tableaux et les graphiques",
    notions: { enquete: ["ma-do1"], tableau: ["ma-do2"], donnees: ["ma-do1", "ma-do2"] },
    NA: [
      {
        phrase:
          "{N} ne trouve pas encore la bonne case dans un tableau. Prochaine étape : suivre une ligne et une colonne du doigt.",
        sur: ["tableau"],
        auPlus: { enquete: "PA" },
      },
      {
        phrase:
          "Ranger des informations dans un tableau est encore difficile. À travailler d'abord : trier, puis compter.",
        sur: ["enquete"],
        auPlus: { tableau: "PA" },
      },
    ],
    PA: [
      {
        phrase: "{N} lit un tableau simple ; le compléter est encore à travailler.",
        sur: ["tableau"],
        auPlus: { enquete: "PA" },
      },
      {
        phrase: "Les informations sont bien triées ; les présenter dans un tableau demande encore de l'entrainement.",
        sur: ["enquete"],
        auPlus: { tableau: "PA" },
      },
    ],
    A: [
      { phrase: "{N} complète un tableau à partir d'informations données.", sur: ["tableau"] },
      {
        phrase: "Les réponses d'une petite enquête sont présentées dans un tableau ou un graphique.",
        sur: ["enquete"],
      },
    ],
    D: [
      { phrase: "{N} construit un tableau et explique ce qu'il montre.", sur: ["tableau"] },
      { phrase: "Un tableau ou un graphique nouveau est lu et bien expliqué.", sur: ["donnees"] },
    ],
    conseils: [
      {
        phrase: "Demander à chacun son fruit préféré, puis compter les réponses, aide à comprendre un tableau.",
        sur: ["enquete", "tableau"],
      },
    ],
  },
];

export { THEMES_CP_MATHS };

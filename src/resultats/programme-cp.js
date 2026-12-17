/* Résultats › banque des attendus du programme de CP.
   Objectifs d'apprentissage du niveau CP, reformulés au plus près du texte :
   - français, mathématiques, EPS, langues vivantes, EMC : B.O. du 31 octobre 2024 (et programmes publiés à sa suite)
     ;
   - sciences et technologie : B.O. n° 24 du 11 juin 2026 ;
   - histoire-géographie (se situer dans le temps et l'espace) : programme du CP.
   Chaque attendu a un identifiant stable : une compétence de la classe s'y relie (« lien au programme ») et garde son
     propre libellé, choisi par l'enseignant.
   Couche : données (resultats/). N'emploie aucun module ; employé par programmes-niveaux.js, resultats.js,
     resultats-saisie.js, appreciations.js et resultats-excel.js.
   Données : les disciplines (RES_DISC), les attendus du CP (PROG_CP) et leur index par identifiant (PROG_PAR_ID) ;
     rien ne s'écrit.
   Accroches : declarerProgrammes ajoute les attendus des autres niveaux à l'index (appelée par
     programmes-niveaux.js). */
/** Les disciplines des compétences (clé, nom, couleur). */
const RES_DISC = [
  { k: "francais", n: "Français", couleur: "#2f6fd6" },
  { k: "maths", n: "Mathématiques", couleur: "#e0791a" },
  { k: "qlm", n: "Questionner le monde", couleur: "#2a8f51" },
  { k: "emc", n: "EMC", couleur: "#8e44ad" },
  { k: "eps", n: "EPS", couleur: "#c0392b" },
  { k: "anglais", n: "Anglais", couleur: "#138d75" },
  { k: "arts", n: "Arts", couleur: "#b9770e" },
  { k: "autre", n: "Autre", couleur: "#6c7a89" },
];
/** Les attendus de départ : [discipline, domaine, [[id, texte], …]]. @type {Array<[string, string, Array<[string, string]>]>} */
const PROG_CP_SRC = [
  [
    "francais",
    "Lecture — Identifier les mots",
    [
      [
        "fr-id1",
        "Décoder et encoder 12 à 15 correspondances graphophonémiques (CGP) régulières et fréquentes (fin de période 1).",
      ],
      ["fr-id2", "Déchiffrer des syllabes, des mots puis des phrases en fonction de la progression des CGP."],
      ["fr-id3", "Décoder et encoder de 25 à 30 CGP (milieu d'année)."],
      [
        "fr-id4",
        "Prendre conscience des lettres finales muettes et s'appuyer sur le sens des mots pour les déchiffrer.",
      ],
      ["fr-id5", "Mémoriser les mots fréquents et réguliers."],
      ["fr-id6", "Déchiffrer entre 15 et 30 mots par minute (milieu d'année)."],
      ["fr-id7", "Décoder 30 mots par minute au minimum sans préparation, 50 après préparation (fin d'année)."],
    ],
  ],
  [
    "francais",
    "Lecture — Lire à voix haute",
    [
      ["fr-lv1", "Oraliser les syllabes déchiffrées et encodées, puis les mots."],
      ["fr-lv2", "Oraliser régulièrement les mots et phrases déchiffrés et encodés."],
      ["fr-lv3", "S'entrainer à lire des textes déchiffrables de manière à automatiser sa lecture."],
      [
        "fr-lv4",
        "Lire après préparation un texte adapté à son niveau (30 mots par minute sans préparation, 50 après).",
      ],
      ["fr-lv5", "Identifier les marques de ponctuation et les prendre en compte sur un texte préparé."],
      ["fr-lv6", "Amorcer une lecture expressive."],
    ],
  ],
  [
    "francais",
    "Lecture — Comprendre un texte",
    [
      ["fr-co1", "Dégager le sens global d'un texte entendu ou lu de façon autonome."],
      ["fr-co2", "Identifier les mots inconnus dans un texte et chercher à leur donner un sens."],
      ["fr-co3", "Se repérer dans la chaine anaphorique (un nom et ses reprises)."],
      ["fr-co4", "Comprendre ce qui est implicite (inférences simples)."],
      ["fr-co5", "Justifier ses réponses par un retour au texte."],
      [
        "fr-co6",
        "Lire et comprendre en autonomie un texte narratif, informatif ou prescriptif d'une dizaine de lignes.",
      ],
    ],
  ],
  [
    "francais",
    "Lecture — Devenir lecteur",
    [
      ["fr-dl1", "Lire 5 à 10 œuvres complètes et variées issues du patrimoine et de la littérature de jeunesse."],
      ["fr-dl2", "Repérer et reconnaitre des types de personnages."],
      ["fr-dl3", "Aller vers les livres et être capable d'en choisir à titre personnel."],
      ["fr-dl4", "Relier ses lectures à son expérience personnelle et établir des liens entre ses lectures."],
      ["fr-dl5", "Fréquenter régulièrement des lieux de lecture et rencontrer des acteurs du livre."],
    ],
  ],
  [
    "francais",
    "Écriture — Écriture cursive",
    [
      ["fr-cu1", "Écrire en écriture cursive tous les graphèmes étudiés selon la progression en décodage."],
      ["fr-cu2", "Enchainer les lettres avec fluidité dans des syllabes, des mots, des phrases."],
    ],
  ],
  [
    "francais",
    "Écriture — Encoder, écrire sous dictée",
    [
      ["fr-en1", "Encoder des syllabes simples puis des mots selon la progression des CGP."],
      ["fr-en2", "Écrire des mots dictés avec des lettres muettes apprises (dès la fin de la période 2)."],
      ["fr-en3", "Écrire sous la dictée des mots et des phrases (fin d'année)."],
    ],
  ],
  [
    "francais",
    "Écriture — Copier",
    [
      ["fr-cp1", "Copier des syllabes simples puis des mots avec lettres muettes."],
      ["fr-cp2", "Copier une phrase en lien avec les 12 à 15 CGP étudiées."],
      ["fr-cp3", "Utiliser des stratégies de copie pour dépasser la copie lettre à lettre."],
      ["fr-cp4", "Commencer à savoir se relire après copie."],
      ["fr-cp5", "Copier trois ou quatre phrases sans erreur et de façon lisible (fin d'année)."],
    ],
  ],
  [
    "francais",
    "Écriture — Produire des écrits",
    [
      ["fr-pe1", "Écrire des graphèmes, des syllabes, des mots puis quelques phrases avec l'aide du professeur."],
      ["fr-pe2", "Produire des écrits courts porteurs de sens, d'une à cinq lignes."],
      ["fr-pe3", "S'appuyer sur les textes de lecture pour les transformer sur quelques points."],
      ["fr-pe4", "Commencer à acquérir une méthodologie : planification, mise en mots, relectures et révisions."],
      [
        "fr-pe5",
        "Repérer les dysfonctionnements de son texte grâce à la relecture du professeur ou à des outils d'aide.",
      ],
    ],
  ],
  [
    "francais",
    "Oral",
    [
      ["fr-or1", "Comprendre un message entendu de quelques minutes et mémoriser quelques informations importantes."],
      ["fr-or2", "Mener une brève production orale pour rapporter, raconter, décrire ou expliquer."],
      ["fr-or3", "S'écouter pour progresser et proposer des reformulations."],
      ["fr-or4", "Oraliser un texte mémorisé ou préparé en tenant compte de son auditoire."],
      ["fr-or5", "Participer aux échanges en respectant les règles, en écoutant les autres et en donnant son avis."],
      ["fr-or6", "Prendre conscience des écarts de niveau de langue selon les situations de communication."],
    ],
  ],
  [
    "francais",
    "Vocabulaire",
    [
      ["fr-vo1", "Enrichir en contexte le vocabulaire appris au cycle 1."],
      ["fr-vo2", "Être sensible à la polysémie et à la différence entre sens propre et sens figuré."],
      ["fr-vo3", "Commencer à mobiliser l'ordre alphabétique pour utiliser un dictionnaire adapté."],
      ["fr-vo4", "Constituer des répertoires de mots par thème, classe grammaticale, famille, analogies."],
      ["fr-vo5", "Proposer et justifier une catégorisation du corpus de mots étudié."],
      ["fr-vo6", "Trouver des synonymes et des antonymes."],
      ["fr-vo7", "Réemployer et mémoriser les mots et expressions appris à l'oral et à l'écrit."],
      ["fr-vo8", "Percevoir la différence entre deux niveaux de langue et choisir le plus adapté."],
      ["fr-vo9", "Mémoriser l'orthographe des mots réguliers fréquents, en lien avec les CGP étudiées."],
      ["fr-vo10", "Identifier et nommer les accents."],
      ["fr-vo11", "Connaitre la valeur sonore de s, c, g et la composition de an/am, en/em, on/om, in/im."],
      ["fr-vo12", "Comprendre une lettre muette finale à l'aide d'un mot de la même famille."],
    ],
  ],
  [
    "francais",
    "Grammaire et orthographe",
    [
      ["fr-gr1", "S'approprier la notion de phrase : majuscule initiale, ponctuation finale forte et sens."],
      ["fr-gr2", "Comprendre que sujet et verbe, déterminant, nom et adjectif fonctionnent ensemble."],
      ["fr-gr3", "S'appuyer sur la ponctuation pour reconnaitre les trois types de phrases."],
      ["fr-gr4", "Reconnaitre les formes négative et exclamative."],
      [
        "fr-gr5",
        "Constituer des corpus par classe de mots : noms, verbes, déterminants, adjectifs, pronoms personnels.",
      ],
      ["fr-gr6", "Comprendre les notions de masculin et de féminin."],
      ["fr-gr7", "Comprendre les notions de singulier et de pluriel."],
      ["fr-gr8", "Se familiariser avec la chaine d'accords (déterminant, nom, adjectif)."],
      ["fr-gr9", "S'initier à l'identification de la relation sujet-verbe."],
      ["fr-gr10", "Observer les différentes formes verbales fréquentes et régulières."],
      ["fr-gr11", "Conjuguer être et avoir au présent de l'indicatif et commencer à les mobiliser à l'écrit."],
    ],
  ],
  [
    "maths",
    "Nombres entiers (jusqu'à 100)",
    [
      ["ma-no1", "Comparer et dénombrer des collections en les organisant."],
      ["ma-no2", "Construire des collections de cardinal donné."],
      ["ma-no3", "Connaitre la suite écrite et la suite orale des nombres jusqu'à cent."],
      ["ma-no4", "Connaitre et utiliser diverses représentations d'un nombre et passer de l'une à l'autre."],
      ["ma-no5", "Connaitre la valeur des chiffres en fonction de leur position (unités, dizaines)."],
      ["ma-no6", "Écrire en lettres les nombres jusqu'à cinquante."],
      ["ma-no7", "Comparer, encadrer, intercaler des nombres entiers en utilisant les symboles =, < et >."],
      ["ma-no8", "Ordonner des nombres dans l'ordre croissant ou décroissant."],
      ["ma-no9", "Placer des nombres sur une demi-droite graduée de un en un."],
      ["ma-no10", "Connaitre, comprendre et utiliser les nombres ordinaux jusqu'à « vingtième »."],
      ["ma-no11", "Repérer un rang ou une position dans une file ou une liste."],
    ],
  ],
  [
    "maths",
    "Les quatre opérations",
    [
      ["ma-op1", "Comprendre le sens de l'addition et de la soustraction."],
      ["ma-op2", "Comprendre et utiliser les symboles +, − et =."],
      ["ma-op3", "Poser et effectuer des additions en colonnes."],
      ["ma-op4", "Comprendre le sens de la multiplication."],
    ],
  ],
  [
    "maths",
    "Calcul mental",
    [
      ["ma-cm1", "Connaitre dans les deux sens les tables d'addition."],
      ["ma-cm2", "Connaitre les doubles et les moitiés de nombres usuels."],
      ["ma-cm3", "Ajouter ou soustraire 1 ou 2 à un nombre."],
      ["ma-cm4", "Ajouter ou soustraire 10 à un nombre."],
      ["ma-cm5", "Ajouter ou soustraire 20, 30, 40… 90 à un nombre."],
      ["ma-cm6", "Trouver le complément d'un nombre à la dizaine supérieure."],
      ["ma-cm7", "Ajouter un nombre inférieur à 9 à un nombre."],
      ["ma-cm8", "Ajouter 9 à un nombre."],
      ["ma-cm9", "Ajouter deux nombres inférieurs à 100."],
      ["ma-cm10", "Déterminer la moitié d'un nombre pair."],
      ["ma-cm11", "Soustraire un nombre inférieur à 10 à un nombre entier de dizaines."],
    ],
  ],
  [
    "maths",
    "Résolution de problèmes",
    [
      ["ma-pb1", "Résoudre des problèmes additifs en une étape du type parties-tout."],
      ["ma-pb2", "Résoudre des problèmes additifs en deux étapes (nombres jusqu'à 30)."],
      ["ma-pb3", "Résoudre des problèmes multiplicatifs en une étape (nombres jusqu'à 30)."],
    ],
  ],
  [
    "maths",
    "Grandeurs et mesures",
    [
      ["ma-gm1", "Utiliser le lexique spécifique associé aux longueurs."],
      ["ma-gm2", "Comparer des objets et des segments selon leur longueur."],
      ["ma-gm3", "Mesurer la longueur d'un segment en utilisant une règle graduée."],
      ["ma-gm4", "Connaitre et utiliser le mètre et le centimètre ; savoir qu'un mètre est égal à cent centimètres."],
      ["ma-gm5", "Connaitre quelques longueurs de référence."],
      ["ma-gm6", "Utiliser le lexique associé aux masses et comparer des objets selon leur masse."],
      [
        "ma-gm7",
        "Utiliser le lexique de la monnaie ; comparer, déterminer et constituer des sommes avec pièces et billets.",
      ],
      ["ma-gm8", "Simuler des achats avec des pièces et des billets fictifs ; rendre la monnaie."],
      ["ma-gm9", "Lire l'heure entière sur une horloge à aiguilles et positionner les aiguilles."],
      ["ma-gm10", "Associer une heure à un moment de la journée."],
    ],
  ],
  [
    "maths",
    "Espace et géométrie",
    [
      ["ma-ge1", "Reconnaitre les solides usuels : cube, boule, cône, cylindre, pavé."],
      ["ma-ge2", "Nommer et décrire un cube et un pavé en utilisant le terme « face »."],
      ["ma-ge3", "Construire des cubes et des pavés."],
      ["ma-ge4", "Reconnaitre et nommer le disque, le carré, le rectangle et le triangle."],
      ["ma-ge5", "Décrire le carré, le rectangle, le triangle avec les termes « sommet » et « côté »."],
      ["ma-ge6", "Repérer des alignements ; utiliser la règle pour les vérifier et comme instrument de tracé."],
      ["ma-ge7", "Construire un carré, un rectangle, un triangle sur papier quadrillé ou pointé."],
      ["ma-ge8", "Connaitre et utiliser le vocabulaire lié aux positions relatives."],
      ["ma-ge9", "Construire et utiliser des représentations de la classe pour localiser un emplacement."],
      ["ma-ge10", "Construire et reproduire des assemblages de solides."],
      ["ma-ge11", "Utiliser et produire une suite d'instructions qui codent un déplacement."],
    ],
  ],
  [
    "maths",
    "Organisation et gestion de données",
    [
      ["ma-do1", "Collecter des données et les présenter sous forme d'un tableau ou d'un diagramme en barres."],
      ["ma-do2", "Construire et compléter un tableau à double entrée."],
    ],
  ],
  [
    "qlm",
    "Sciences — Matière, masses, températures",
    [
      ["sc-m1", "Comparer les masses de différents objets."],
      ["sc-m2", "Utiliser le lexique associé aux masses."],
      ["sc-m3", "Lire la valeur de la température avec un thermomètre à liquide."],
      ["sc-m4", "Reconnaitre et identifier les états solides et liquides de l'eau."],
    ],
  ],
  [
    "qlm",
    "Sciences — Le vivant et l'environnement",
    [
      [
        "sc-v1",
        "Caractériser et justifier à l'aide de critères simples ce qui est vivant, non vivant ou élaboré par des êtres vivants.",
      ],
      [
        "sc-v2",
        "Observer son environnement proche : décrire les êtres vivants et les caractéristiques du milieu de vie.",
      ],
      ["sc-v3", "Se repérer dans son environnement proche."],
      ["sc-v4", "Identifier le régime alimentaire d'animaux."],
      ["sc-v5", "Renforcer la confiance en sa capacité à agir pour protéger l'environnement."],
    ],
  ],
  [
    "qlm",
    "Sciences — Corps humain et santé",
    [
      ["sc-c1", "Découvrir et nommer les catégories d'aliments et leur origine."],
      ["sc-c2", "Décrire le schéma corporel et nommer les principaux os et articulations."],
      ["sc-c3", "Repérer sur soi et sur une maquette les éléments permettant la réalisation d'un mouvement."],
      ["sc-c4", "Observer son rythme d'activité quotidien."],
      ["sc-c5", "Identifier quelques règles d'hygiène de vie et les relier à sa santé."],
    ],
  ],
  [
    "qlm",
    "Sciences — Objets techniques",
    [
      ["sc-t1", "Identifier qu'un objet technique est obtenu par intervention des êtres humains."],
      [
        "sc-t2",
        "Identifier des activités de la vie quotidienne faisant appel à des objets techniques répondant à un besoin.",
      ],
    ],
  ],
  [
    "qlm",
    "Se situer dans le temps",
    [
      ["hi-1", "Expliquer l'alternance du jour et de la nuit en manipulant un globe terrestre."],
      ["hi-2", "Nommer les saisons et donner leurs caractéristiques."],
      [
        "hi-3",
        "Savoir que l'année est divisée en mois, le mois en semaines, la semaine en jours, la journée en heures.",
      ],
      ["hi-4", "Repérer, ordonner et nommer les jours de la semaine."],
      ["hi-5", "Utiliser divers types de calendriers : emploi du temps, éphéméride, calendrier, roue des jours."],
      ["hi-6", "Observer et utiliser des outils de mesure du temps : sablier, pendule, montre, réveil."],
      ["hi-7", "Découvrir différentes représentations du temps : linéaire et cyclique."],
      ["hi-8", "Situer et planifier sur un calendrier des évènements particuliers ou récurrents."],
      ["hi-9", "Se repérer au travers des différentes générations à partir d'arbres généalogiques."],
      ["hi-10", "Compléter une frise chronologique de la journée, de la vie de l'élève, voire générationnelle."],
      [
        "hi-11",
        "Connaitre les notions d'antériorité, de simultanéité, de postériorité ; comprendre l'irréversibilité du temps.",
      ],
    ],
  ],
  [
    "qlm",
    "Se situer dans l'espace",
    [
      ["ge-1", "Nommer les éléments d'organisation de la classe et les situer les uns par rapport aux autres."],
      ["ge-2", "Faire le plan de la classe et le comparer à celui d'une autre classe."],
      ["ge-3", "Se déplacer dans l'école en s'orientant et en utilisant un plan."],
      ["ge-4", "Décrire l'usage des différents lieux de l'école."],
      ["ge-5", "Décrire et/ou représenter un trajet entre un lieu de l'espace proche et l'école."],
      ["ge-6", "Reconnaitre des lieux familiers représentés sous différents angles de vue."],
      ["ge-7", "Identifier la différence entre continents et océans en manipulant un globe."],
      ["ge-8", "Reconnaitre un planisphère."],
      ["ge-9", "Reconnaitre et localiser les continents et les océans sur un planisphère ; situer la France."],
    ],
  ],
  [
    "emc",
    "Connaissance et maitrise de soi",
    [
      ["em-1", "Comprendre ses émotions et ses sentiments : leur origine et leurs manifestations."],
      ["em-2", "Trouver les réponses appropriées aux besoins exprimés."],
      ["em-3", "Consolider sa confiance en soi et acquérir une estime de soi."],
    ],
  ],
  [
    "emc",
    "Les règles collectives et l'autonomie",
    [
      ["em-4", "S'approprier les règles de l'école (droits et devoirs)."],
      ["em-5", "Respecter les différents adultes de l'école en identifiant leur rôle."],
      ["em-6", "Développer son autonomie ; prendre des initiatives et faire des choix sans craindre de se tromper."],
      [
        "em-7",
        "Identifier les risques et les dangers de son environnement immédiat et adopter un comportement adapté.",
      ],
      ["em-8", "Respecter les équipements de la collectivité."],
      ["em-9", "Savoir que les enfants ont des droits (Convention internationale des droits de l'enfant)."],
    ],
  ],
  [
    "emc",
    "Règles d'hygiène et exigence d'intimité",
    [
      ["em-10", "Avoir conscience de son intégrité."],
      ["em-11", "Connaitre et appliquer les règles élémentaires d'hygiène personnelle."],
      ["em-12", "Connaitre et respecter les règles élémentaires de l'intimité personnelle."],
    ],
  ],
  [
    "emc",
    "Être élève à l'école de la République",
    [
      ["em-13", "Identifier le drapeau français."],
      ["em-14", "Reconnaitre La Marseillaise."],
    ],
  ],
  [
    "eps",
    "Se déplacer pour agir dans l'espace et sur une durée",
    [
      ["ep-1", "Découvrir une diversité de signaux de départ ; courir vite de façon équilibrée."],
      ["ep-2", "Courir et franchir sans ralentir des obstacles horizontaux."],
      ["ep-3", "Courir longtemps en limitant les arrêts."],
      ["ep-4", "Varier les impulsions pour sauter loin ou haut."],
      ["ep-5", "Lancer loin et de manière variée différents objets."],
      ["ep-6", "Repérer des éléments visibles pour se situer dans un espace connu."],
      ["ep-7", "Explorer et utiliser des outils de mesure concrets."],
    ],
  ],
  [
    "eps",
    "Construire des équilibres (environnements inhabituels)",
    [
      ["ep-8", "Explorer un nouvel équilibre avec le corps qui roule vers l'avant."],
      ["ep-9", "Explorer un nouvel équilibre de suspension en l'air avec le corps droit."],
      ["ep-10", "Explorer un nouvel équilibre avec le corps qui se renverse ou en mouvement sur une surface réduite."],
      ["ep-11", "Explorer un nouvel équilibre vertical en se déplaçant sur un support vertical."],
      ["ep-12", "Rouler et glisser, avec un moyen de locomotion, en ligne droite."],
      ["ep-13", "Explorer le milieu aquatique et découvrir une nouvelle locomotion."],
      ["ep-14", "Respecter les règles pour ne pas se mettre en danger."],
    ],
  ],
  [
    "eps",
    "S'exprimer avec son corps",
    [
      ["ep-15", "Explorer des actions à visée artistique."],
      ["ep-16", "Explorer l'espace scénique."],
      ["ep-17", "Reproduire un enchainement artistique."],
      ["ep-18", "Explorer la posture d'artiste."],
      ["ep-19", "Apprécier et décrire une prestation à l'aide d'un vocabulaire approprié."],
    ],
  ],
  [
    "eps",
    "Coopérer et s'opposer",
    [
      ["ep-20", "Maitriser des actions d'opposition simples."],
      ["ep-21", "Explorer la zone de jeu dans toutes ses dimensions."],
      ["ep-22", "Se situer pour agir seul ou à plusieurs."],
      ["ep-23", "Explorer les règles du jeu."],
      ["ep-24", "Explorer les interactions dans le jeu."],
    ],
  ],
  [
    "anglais",
    "Compréhension de l'oral",
    [
      ["an-co1", "Repérer quelques mots des salutations et de la prise de contact."],
      ["an-co2", "Reconnaitre des consignes, des jours, des nombres connus prononcés lentement et clairement."],
      ["an-co3", "Suivre le fil d'une histoire courte et étayée (comptines, chansons, albums)."],
      ["an-co4", "Associer un document oral à un document visuel parmi deux propositions contrastées."],
      ["an-co5", "Montrer sa compréhension par une action ou une gestuelle adaptée."],
    ],
  ],
  [
    "anglais",
    "Expression orale en continu",
    [
      ["an-eo1", "Prononcer de manière compréhensible un répertoire de mots et d'expressions mémorisés."],
      ["an-eo2", "Reproduire un modèle oral court."],
      ["an-eo3", "Décrire très brièvement des personnes, des objets ou des animaux familiers."],
      ["an-eo4", "Produire une phrase courte pour raconter une partie d'une histoire travaillée en classe."],
      ["an-eo5", "Se présenter de manière succincte et exprimer ses gouts."],
    ],
  ],
  [
    "anglais",
    "Expression orale en interaction",
    [
      ["an-ei1", "Saluer un interlocuteur et se présenter."],
      ["an-ei2", "Poser des questions très simples et utiliser des réponses courtes."],
      ["an-ei3", "Exprimer des émotions et formuler des souhaits élémentaires."],
      ["an-ei4", "Signifier son incompréhension, notamment par des gestes."],
      ["an-ei5", "Utiliser des formules de salutation et de politesse."],
    ],
  ],
  [
    "anglais",
    "Médiation",
    [
      ["an-me1", "Identifier une similitude ou une différence culturelle."],
      ["an-me2", "Coopérer : demander une contribution, dire que l'on a compris ou que l'on est d'accord."],
    ],
  ],
];
/** Un attendu du programme : son identifiant stable, sa discipline, son domaine, son texte et, une fois rangé par
 *  niveau, le niveau (`n`). @typedef {{id: string, discipline: string, dom: string, titre: string, n?: string}} Attendu */
/** Les attendus du programme de CP : `{ id, discipline, dom (domaine), titre (texte) }`. @type {Attendu[]} */
const PROG_CP = PROG_CP_SRC.flatMap(([discipline, dom, items]) =>
  items.map(([id, titre]) => ({ id, discipline, dom, titre: titre }))
);
/** L'index des attendus par identifiant stable ; les autres niveaux s'y ajoutent (`declarerProgrammes`). */
const PROG_PAR_ID = Object.fromEntries(PROG_CP.map(x => [x.id, x]));

/** Les programmes des autres niveaux s'ajoutent à l'index (resultats/programmes-niveaux.js, qui les déclare
 *  ici). @param {Attendu[]} liste */
function declarerProgrammes(liste) {
  liste.forEach(objectif => (PROG_PAR_ID[objectif.id] = objectif));
}

export { RES_DISC, PROG_CP, PROG_PAR_ID, declarerProgrammes };

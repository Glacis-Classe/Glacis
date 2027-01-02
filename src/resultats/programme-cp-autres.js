/* Résultats › banque des attendus du programme de CP · les autres disciplines.
   Objectifs d'apprentissage du niveau CP, reformulés au plus près du texte : sciences (B.O. n° 24 du 11 juin
   2026), histoire-géographie et EPS (B.O. n° 22 du 28 mai 2026), langues vivantes (B.O. n° 12 du 19 mars 2026), EMC
   (B.O. n° 24 du 13 juin 2024) ; chaque attendu a un identifiant stable, auquel une compétence de la classe se relie.
   Couche : données (resultats/). N'emploie aucun module ; employé par programme-cp.js, qui les réunit.
   Données : des attendus [discipline, domaine, [[id, texte], …]] ; rien ne s'écrit.
   Accroches : aucune.
   Pourquoi ainsi : sortis de programme-cp.js (près de 500 lignes) : ce sont des textes à relire, pas du code, rangés par discipline. */
/** Des attendus que Glacis proposait au CP, et qui sont d'un autre niveau : ils ne se proposent plus, mais une compétence de la
 *  classe déjà reliée garde son lien. « Régime alimentaire » est au programme du CE1 (B.O. n° 24 du 11 juin 2026).
 *  @type {Array<[string, string, Array<[string, string]>]>} */
const ATTENDUS_CP_RETIRES = [
  ["sciences", "Le vivant et l'environnement", [["sc-v4", "Identifier le régime alimentaire d'animaux."]]],
];

/** Les attendus du CP en sciences et technologie, histoire et géographie, EMC, EPS et anglais. @type {Array<[string, string, Array<[string, string]>]>} */
const ATTENDUS_CP_AUTRES = [
  [
    "sciences",
    "Matière, masses, températures",
    [
      ["sc-m1", "Comparer les masses de différents objets."],
      ["sc-m2", "Utiliser le lexique associé aux masses."],
      ["sc-m3", "Lire la valeur de la température avec un thermomètre à liquide."],
      ["sc-m4", "Reconnaitre et identifier les états solides et liquides de l'eau."],
    ],
  ],
  [
    "sciences",
    "Le vivant et l'environnement",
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
      ["sc-v5", "Renforcer la confiance en sa capacité à agir pour protéger l'environnement."],
    ],
  ],
  [
    "sciences",
    "Corps humain et santé",
    [
      ["sc-c1", "Découvrir et nommer les catégories d'aliments et leur origine."],
      ["sc-c2", "Décrire le schéma corporel et nommer les principaux os et articulations."],
      ["sc-c3", "Repérer sur soi et sur une maquette les éléments permettant la réalisation d'un mouvement."],
      ["sc-c4", "Observer son rythme d'activité quotidien."],
      ["sc-c5", "Identifier quelques règles d'hygiène de vie et les relier à sa santé."],
    ],
  ],
  [
    "sciences",
    "Objets techniques",
    [
      ["sc-t1", "Identifier qu'un objet technique est obtenu par intervention des êtres humains."],
      [
        "sc-t2",
        "Identifier des activités de la vie quotidienne faisant appel à des objets techniques répondant à un besoin.",
      ],
    ],
  ],
  [
    "hg",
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
    "hg",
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

export { ATTENDUS_CP_RETIRES, ATTENDUS_CP_AUTRES };

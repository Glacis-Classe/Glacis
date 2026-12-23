/* Résultats › banque des attendus du programme de CP · le français.
   Objectifs d'apprentissage du niveau CP, reformulés au plus près du texte (B.O. du 31 octobre 2024 et programmes publiés
   à sa suite) ; chaque attendu a un identifiant stable, auquel une compétence de la classe se relie.
   Couche : données (resultats/). N'emploie aucun module ; employé par programme-cp.js, qui les réunit.
   Données : des attendus [discipline, domaine, [[id, texte], …]] ; rien ne s'écrit.
   Accroches : aucune.
   Pourquoi ainsi : sortis de programme-cp.js (près de 500 lignes) : ce sont des textes à relire, pas du code, rangés par discipline. */
/** Les attendus de français du CP : lecture, écriture, grammaire et orthographe, vocabulaire, oral. @type {Array<[string, string, Array<[string, string]>]>} */
const ATTENDUS_CP_FRANCAIS = [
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
];

export { ATTENDUS_CP_FRANCAIS };

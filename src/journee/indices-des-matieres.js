/* L'ancienne règle des icônes : les mots qui donnaient à une activité sa matière et son icône (« Dictée » : du français, une
     ardoise). Les titres se reconnaissent aujourd'hui avec reconnaitre-la-matiere.js.
   Couche : fonctions (journee/), données : employé par pictogramme-du-creneau.js (iconeDAvant) seulement.
   Données : aucune du dossier de la classe ; des listes de mots écrites ici.
   Accroches : aucune.
   Pourquoi ainsi : les emplois du temps, les journées et les classeurs Excel écrits avec cette règle gardent l'icône
     qu'elle devinait. La refaire dit si une icône enregistrée venait d'elle ou d'un choix de l'enseignant. Ne plus rien y
     ajouter ni corriger : un mot changé ferait passer d'anciennes icônes devinées pour des icônes choisies. Le texte reçu
     est en minuscules, sans accents ni ponctuation. */

/** Une ligne de la liste : les mots, la matière, son icône (ou de quoi la choisir d'après le texte).
 *  @typedef {[RegExp, string, string | ((normal: string) => string)]} IndiceDeMatiere */

/** Une icône si le texte contient un de ces mots, une autre sinon. @param {RegExp} mots @param {string} oui @param {string} non */
const iconeSelon = (mots, oui, non) => (/** @type {string} */ normal) => (mots.test(normal) ? oui : non);

/** Les mots des matières, dans l'ordre où on les essaie. @type {IndiceDeMatiere[]} */
const INDICES_DES_MATIERES = [
  /* les intitulés précis, dont un mot désigne ailleurs une autre matière */
  [/\btables? (d appel|des matieres)\b/, "rituel", "etoile"],
  [/\bcode de la route|securite routiere|permis pieton|\baper\b/, "emc", "coeur"],
  [
    /anglais|english|allemand|deutsch|espagnol|italien|portugais|\blv[e12]?\b|\blver\b|langues? (vivante|etrangere|regionale)/,
    "anglais",
    "bulle",
  ],
  [/piscine|natation/, "eps", "vague"],
  [
    /\bgenre et (le )?nombre|\baccords?\b|(etude|maitrise|faits?) de (la )?langue|langue (francaise|orale|ecrite)/,
    "francais",
    "crayon",
  ],
  [/histoires? des arts/, "arts", "palette"],
  [
    /recre|\bpause|(?<!apres )\bmidi\b|\brepas\b|cantine|meridien/,
    "pause",
    iconeSelon(/midi|repas|meridien|cantine/, "repas", "soleil"),
  ],
  /* les matières, une ligne par sujet */
  [
    /calcul|\bmath|\bnombres?\b|numeration|(activites?|comptines?|suites?|droites?|bandes?|files?|frises?) numeriques?|\bdenombr|\bcompt(er|age)\b|probleme|\bfractions?\b|\bdecimaux\b|proportionnalite/,
    "maths",
    "nombres",
  ],
  [
    /\boperations?\b|operatoire|\badditions?\b|soustraction|multiplication|\bdivisions?\b(?! de (la )?classe)|(?<!\b(de|la|des) )\btables?\b(?! ronde)|\btables? de \d|revision des tables/,
    "maths",
    "nombres",
  ],
  [
    /geometr|symetrie|\bfigures? planes?|\bsolides?\b(?!.*(liquide|gaz))|\bangles?\b|perimetre|\baires\b(?! de (jeu|repos))|\bmesur(er?|es)\b|\bgrandeurs?\b/,
    "maths",
    "nombres",
  ],
  [/\blongueurs?\b|\bmasses?\b|\bcontenances?\b|monnaie|\bl heure\b|\bdurees?\b/, "maths", "nombres"],
  [
    /ecriture|\becri(re|ts?|tes?)\b|dictee|encodage|\b(re)?copi(e|er)\b|production|redaction|rediger|graphisme/,
    "francais",
    iconeSelon(/dictee|encodage/, "ardoise", "crayon"),
  ],
  [
    /orthographe|grammaire|conjug|\bimparfait\b|\ble futur\b|^futur\b|passe (simple|compose)|\bpluriel\b|homophone|\bphrases?\b|\bverbes?\b|\barticles?\b|\bdeterminants?\b|\badjectifs?\b/,
    "francais",
    "crayon",
  ],
  [
    /lecture|\blire\b|\bcode\b|decodage|fluence|comprehension|\balbums?\b|\bhistoires\b|\b(d |raconter |ecouter )une histoire\b|\bcontes?\b(?! music)|\bbcd\b|bibliotheque/,
    "francais",
    "livre",
  ],
  [/^(?!.*\bmusi).*\bsons\b|\b(le|du|un) son\b|^son\b|phono|syllab|grapheme/, "francais", "livre"],
  [
    /vocabulaire|lexique|\bmots?\b|litterature|poesie|\brecits?\b|\brecit(er|ations?)\b|langage|\boral(e|es)?\b/,
    "francais",
    "livre",
  ],
  [
    /\be ?p ?s\b|(education|activites?) physiques?|sport(?<!transport)|jeux? (collectif|de ballon|d opposition)|\bcourse (longue|de|d endurance)|endurance|motricite|\bgym|\bdanse|athle/,
    "eps",
    "ballon",
  ],
  [/musique|musical|\bchant(s|er|ons)?\b|chorale|rythme|(?<!tables? )\brondes?\b/, "musique", "note"],
  [/\barts?\b|artistique|dessin|peinture|plastiques?\b/, "arts", "palette"],
  [/\bevars?\b|\bvie affective|vie relationnelle/, "emc", "coeur"],
  [/science|technolog|\bvivants?\b|\bmatieres?\b|objets? techniques?|numerique|informatique|robotique/, "qlm", "loupe"],
  [
    /\bespace\b|\ble temps\b(?! (calme|libre|d))|temps qui passe|\bmonde\b|\b(pre)?histoire\b|geograph|\bgeo\b|\bqlm\b/,
    "qlm",
    "globe",
  ],
  [
    /\bemc\b|\bconseil|\bmorale?\b|civique|vie de classe|\bbilan\b|\bdebat|philo|empathie|harcelement|vivre ensemble/,
    "emc",
    "coeur",
  ],
  [/accueil|rituel|\bappel\b|\bdate\b/, "rituel", "calendrier"],
  /* « langue » seule : après le français, car « langue : grammaire » en est */
  [/\blangues?\b/, "anglais", "bulle"],
  [/francais/, "francais", "livre"],
];

export { INDICES_DES_MATIERES };

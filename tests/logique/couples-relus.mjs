/* Les phrases du livret d'un même thème qui peuvent paraitre ensemble chez un élève, l'une au moins disant ce qui
   reste à apprendre. Chaque couple a été lu comme le lirait une famille : l'une ne dément pas l'autre.
   Un couple neuf (phrase changée, garde retirée, attendu ajouté) fait échouer resultats-phrases-couples.test.js : le lire,
   puis l'ajouter ici s'il se tient, ou resserrer la condition d'une des deux phrases (`auPlus`, `auMoins`). */
export const COUPLES_RELUS = [
  [
    "Les histoires",
    {
      "Comprendre une histoire lue est encore difficile. Prochaine étape : retrouver sur les images ce qui se passe.": [
        "Raconter une histoire en entier est encore difficile. Prochaine étape : la raconter à plusieurs, avec les images du livre.",
        "{N} reconnait les personnages ; dire ce qu'ils font est encore à travailler.",
      ],
      "Raconter une histoire en entier est encore difficile. Prochaine étape : la raconter à plusieurs, avec les images du livre.":
        [
          "{N} reconnait les personnages ; dire ce qu'ils font est encore à travailler.",
          "{N} comprend les histoires lues.",
        ],
      "{N} reconnait les personnages ; dire ce qu'ils font est encore à travailler.": [
        "{N} comprend les histoires lues.",
      ],
    },
  ],
  [
    "Les écrits de la classe",
    {
      "Dire à quoi sert un livre, une affiche ou une recette est encore à apprendre. Prochaine étape : reconnaitre les écrits de la classe.":
        ["{N} reconnait quelques écrits de la classe ; dire à quoi ils servent demande encore du temps."],
    },
  ],
  [
    "Les objets et la matière",
    {
      "{N} choisit le bon outil ; s'en servir avec précision est encore à travailler.": [
        "{N} fabrique un objet en suivant les étapes.",
      ],
    },
  ],
  [
    "Lire des syllabes et des mots",
    {
      "{N} hésite encore sur le son de certaines lettres étudiées. Prochaine étape : assembler deux sons connus pour lire une syllabe.":
        [
          "Lire un mot simple est encore difficile. À travailler d'abord : les syllabes étudiées.",
          "Les mots déjà vus sont lus ; les mots nouveaux demandent encore de l'entrainement.",
        ],
    },
  ],
  [
    "Lire à voix haute",
    {
      "{N} lit encore les phrases syllabe par syllabe. Prochaine étape : relire une phrase courte jusqu'à la lire sans s'arrêter.":
        [
          "Lire une phrase à voix haute demande encore beaucoup de temps. À travailler d'abord : lire deux mots à la suite, sans pause.",
        ],
      "Un court texte préparé est lu ; s'arrêter aux points et aux virgules est encore à travailler.": [
        "Un court texte est lu à voix haute sans buter sur les mots.",
      ],
    },
  ],
  [
    "Comprendre un texte",
    {
      "{N} ne retrouve pas encore ce que dit un court texte. Prochaine étape : relire la phrase qui contient la réponse.":
        [
          "Dire de quoi parle une histoire n'est pas encore acquis. À travailler d'abord : retrouver les personnages et ce qu'ils font.",
        ],
      "{N} comprend l'essentiel d'une histoire ; ce que le texte laisse deviner est encore à travailler.": [
        "Les questions simples sur un texte sont réussies ; montrer dans le texte ce qui permet de répondre demande encore de l'entrainement.",
        "{N} comprend les textes étudiés et montre dans le texte ce qui justifie sa réponse.",
        "Un texte nouveau et plus long est compris dès la première lecture.",
      ],
      "Les questions simples sur un texte sont réussies ; montrer dans le texte ce qui permet de répondre demande encore de l'entrainement.":
        ["Un texte nouveau et plus long est compris dès la première lecture."],
    },
  ],
  [
    "Les livres étudiés",
    {
      "{N} ne raconte pas encore les livres lus en classe. Prochaine étape : dire qui est le personnage principal.": [
        "Raconter ce qui se passe dans un livre étudié est encore à apprendre. À travailler d'abord : le début de l'histoire.",
      ],
      "{N} reconnait les personnages des livres étudiés ; dire ce qui les distingue est encore à travailler.": [
        "Les livres étudiés sont connus ; dire en quoi ils se ressemblent est la prochaine étape.",
      ],
      "Les livres étudiés sont connus ; dire en quoi ils se ressemblent est la prochaine étape.": [
        "{N} connait les livres étudiés et reconnait les personnages habituels des contes, comme le loup ou l'ogre.",
      ],
    },
  ],
  [
    "Écrire en cursive",
    {
      "{N} hésite encore pour tracer certaines lettres. Prochaine étape : former les lettres étudiées une par une, dans le bon sens.":
        [
          "Former les lettres attachées est encore difficile. À travailler d'abord : les lettres les plus simples, avec un modèle.",
        ],
      "{N} trace la plupart des lettres étudiées ; les attacher entre elles est la prochaine étape.": [
        "L'écriture est lisible et les lettres sont bien posées sur la ligne.",
      ],
    },
  ],
  [
    "Copier",
    {
      "{N} copie encore lettre par lettre. Prochaine étape : retenir une syllabe entière avant de l'écrire.": [
        "Copier un mot sans erreur n'est pas encore acquis. À travailler d'abord : dire la syllabe, puis l'écrire.",
        "{N} copie des mots sans erreur ; copier une phrase entière demande encore de l'entrainement.",
        "Une phrase est copiée ; il reste des oublis à corriger en se relisant.",
        "{N} copie les phrases demandées sans erreur et de façon lisible.",
        "La copie est juste : majuscule, point et lettres muettes sont à leur place.",
      ],
      "{N} copie des mots sans erreur ; copier une phrase entière demande encore de l'entrainement.": [
        "Une phrase est copiée ; il reste des oublis à corriger en se relisant.",
      ],
    },
  ],
  [
    "Écrire sous la dictée",
    {
      "{N} ne trouve pas encore les lettres qui correspondent aux sons d'un mot. Prochaine étape : écrire des syllabes simples.":
        ["Écrire un mot dicté est encore à apprendre. À travailler d'abord : le dire lentement, syllabe par syllabe."],
      "Écrire un mot dicté est encore à apprendre. À travailler d'abord : le dire lentement, syllabe par syllabe.": [
        "{N} écrit les syllabes dictées ; dans les mots, des lettres manquent encore.",
      ],
      "Les mots sont écrits comme on les entend ; les lettres muettes, comme le « t » de « petit », sont encore à retenir.":
        [
          "{N} écrit sous la dictée des mots et de courtes phrases avec les sons étudiés.",
          "Des mots longs, jamais vus, sont écrits avec tous leurs sons.",
        ],
    },
  ],
  [
    "Écrire des phrases et des textes",
    {
      "{N} écrit quelques mots, pas encore une phrase. Prochaine étape : les réunir pour en former une.": [
        "Écrire une phrase inventée est encore difficile. À travailler d'abord : la dire à voix haute avant de l'écrire.",
      ],
      "Écrire une phrase inventée est encore difficile. À travailler d'abord : la dire à voix haute avant de l'écrire.":
        [
          "{N} écrit une phrase avec les mots affichés en classe ; en écrire une autre à la suite est encore à travailler.",
        ],
      "Une phrase est écrite et se comprend ; il reste à la relire pour l'améliorer.": [
        "{N} écrit quelques phrases qui ont du sens et qui se suivent.",
        "{N} écrit de petits textes, avec des phrases variées et bien reliées.",
        "Les textes sont organisés : on y suit une idée du début à la fin.",
      ],
    },
  ],
  [
    "Parler",
    {
      "{N} raconte encore avec des phrases incomplètes. Prochaine étape : dire qui fait quoi dans une phrase.": [
        "Prendre la parole pour raconter n'est pas encore acquis. À travailler d'abord : raconter à deux ou en petit groupe.",
      ],
      "{N} raconte avec des phrases courtes ; dire les choses dans l'ordre est la prochaine étape.": [
        "Les idées sont là ; les dire avec des phrases complètes demande encore de l'entrainement.",
      ],
    },
  ],
  [
    "Écouter et retenir",
    {
      "{N} ne retient pas encore ce que dit un court texte écouté en classe. Prochaine étape : retenir une seule information.":
        [
          "Comprendre un texte écouté en classe est encore à apprendre. À travailler d'abord : redire de quoi il parle.",
        ],
      "{N} comprend de quoi parle un texte écouté en classe ; en retenir les détails est la prochaine étape.": [
        "Une information d'un texte écouté est retenue ; en retenir plusieurs demande encore de l'entrainement.",
      ],
    },
  ],
  [
    "Vocabulaire",
    {
      "{N} ne connait pas encore bien le sens des mots étudiés. Prochaine étape : en réutiliser quelques-uns dans une phrase.":
        [
          "Expliquer les mots étudiés est encore difficile. À travailler d'abord : les relier à une image ou à un exemple.",
        ],
      "{N} comprend les mots étudiés ; les utiliser en parlant est encore à travailler.": [
        "Les mots étudiés sont connus ; trouver leur contraire ou un mot de sens proche est encore à travailler.",
        "Les mots étudiés sont connus et bien classés, par thème ou par famille.",
      ],
      "Les mots étudiés sont connus ; trouver leur contraire ou un mot de sens proche est encore à travailler.": [
        "{N} connait les mots étudiés et les réutilise.",
        "Les mots étudiés sont connus et bien classés, par thème ou par famille.",
        "{N} emploie des mots précis et sait les expliquer.",
        "Les mots étudiés sont employés au bon moment, même dans une autre matière.",
      ],
    },
  ],
  [
    "L'orthographe des mots",
    {
      "{N} hésite encore sur l'orthographe des mots courants. Prochaine étape : en retenir deux ou trois à la fois.": [
        "Retenir l'orthographe d'un mot n'est pas encore acquis. À travailler d'abord : repérer les lettres que l'on n'entend pas.",
        "{N} trouve la lettre muette d'un mot nouveau grâce à un mot de la même famille.",
      ],
      "{N} écrit bien une partie des mots étudiés ; les autres sont encore à retenir.": [
        "{N} trouve la lettre muette d'un mot nouveau grâce à un mot de la même famille.",
      ],
      "Les mots courants sont presque justes ; penser aux accents demande encore de l'entrainement.": [
        "Les mots étudiés sont bien écrits, avec leurs lettres muettes.",
        "{N} trouve la lettre muette d'un mot nouveau grâce à un mot de la même famille.",
      ],
    },
  ],
  [
    "Grammaire et orthographe",
    {
      "{N} ne voit pas encore où commence et où finit une phrase. Prochaine étape : repérer la majuscule et le point.":
        [
          "Reconnaitre les noms et les verbes est encore à apprendre. À travailler d'abord : trouver le mot qui dit ce que l'on fait.",
          "Le singulier et le pluriel sont reconnus ; penser au « s » du pluriel en écrivant demande encore de l'entrainement.",
          "{N} reconnait le nom et le verbe dans une phrase simple.",
          "Le masculin et le féminin, le singulier et le pluriel sont reconnus.",
          "{N} pense aux marques du pluriel et du féminin dans ses propres phrases.",
          "Les accords étudiés sont faits sans aide.",
        ],
      "Reconnaitre les noms et les verbes est encore à apprendre. À travailler d'abord : trouver le mot qui dit ce que l'on fait.":
        [
          "{N} reconnait une phrase ; y trouver le nom et le verbe est la prochaine étape.",
          "Le singulier et le pluriel sont reconnus ; penser au « s » du pluriel en écrivant demande encore de l'entrainement.",
          "Le masculin et le féminin, le singulier et le pluriel sont reconnus.",
          "{N} pense aux marques du pluriel et du féminin dans ses propres phrases.",
          "Les accords étudiés sont faits sans aide.",
        ],
      "{N} reconnait une phrase ; y trouver le nom et le verbe est la prochaine étape.": [
        "Le singulier et le pluriel sont reconnus ; penser au « s » du pluriel en écrivant demande encore de l'entrainement.",
        "Le masculin et le féminin, le singulier et le pluriel sont reconnus.",
        "{N} pense aux marques du pluriel et du féminin dans ses propres phrases.",
        "Les accords étudiés sont faits sans aide.",
      ],
      "Le singulier et le pluriel sont reconnus ; penser au « s » du pluriel en écrivant demande encore de l'entrainement.":
        [
          "{N} reconnait le nom et le verbe dans une phrase simple.",
          "Le masculin et le féminin, le singulier et le pluriel sont reconnus.",
        ],
    },
  ],
  [
    "Être et avoir",
    {
      "{N} confond encore les formes de « être » et de « avoir ». Prochaine étape : retenir « je suis » et « j'ai ».": [
        "Conjuguer « être » et « avoir » est encore difficile. À travailler d'abord : les dire dans de petites phrases.",
      ],
      "{N} connait « être » et « avoir » à l'oral ; les écrire est encore à travailler.": [
        "Les formes avec « je » et « tu » sont connues ; les autres sont encore à retenir.",
      ],
    },
  ],
  [
    "Les nombres jusqu'à 100",
    {
      "{N} compte pour l'instant de petites quantités. Prochaine étape : faire des groupes de dix pour en compter de plus grandes.":
        [
          "Lire et écrire les nombres étudiés n'est pas encore acquis. À travailler d'abord : relier chaque nombre à une quantité d'objets.",
          "{N} lit et écrit les nombres étudiés ; comprendre les dizaines et les unités est la prochaine étape.",
          "La suite des nombres est connue ; comparer et ranger des nombres est encore à travailler.",
          "{N} lit, écrit et compare les nombres étudiés.",
          "{N} montre un même nombre de plusieurs façons et sait l'expliquer.",
          "Les nombres étudiés sont bien placés, même sur une ligne graduée où il manque des repères.",
        ],
      "{N} lit et écrit les nombres étudiés ; comprendre les dizaines et les unités est la prochaine étape.": [
        "La suite des nombres est connue ; comparer et ranger des nombres est encore à travailler.",
        "{N} lit, écrit et compare les nombres étudiés.",
        "Les nombres étudiés sont bien placés, même sur une ligne graduée où il manque des repères.",
      ],
      "La suite des nombres est connue ; comparer et ranger des nombres est encore à travailler.": [
        "Les dizaines et les unités sont comprises : 23, c'est 2 dizaines et 3 unités.",
        "{N} montre un même nombre de plusieurs façons et sait l'expliquer.",
      ],
    },
  ],
  [
    "L'addition et la soustraction",
    {
      "{N} a encore besoin d'objets pour ajouter ou enlever. Prochaine étape : écrire le calcul avec les signes + et −.":
        [
          "Poser une addition est encore à apprendre. À travailler d'abord : placer les unités sous les unités et les dizaines sous les dizaines.",
        ],
      "Poser une addition est encore à apprendre. À travailler d'abord : placer les unités sous les unités et les dizaines sous les dizaines.":
        [
          "{N} comprend l'addition ; la soustraction est encore à travailler.",
          "{N} comprend l'addition et la soustraction et utilise bien les signes +, − et =.",
        ],
      "{N} comprend l'addition ; la soustraction est encore à travailler.": [
        "Les additions posées sont justes sans retenue ; celles avec une retenue sont encore à travailler.",
        "Les additions posées en colonnes sont justes, même avec une retenue.",
        "{N} calcule juste et explique chaque étape de son calcul.",
        "Les additions posées sont justes, et le résultat est vérifié d'une autre façon.",
      ],
      "Les additions posées sont justes sans retenue ; celles avec une retenue sont encore à travailler.": [
        "{N} comprend l'addition et la soustraction et utilise bien les signes +, − et =.",
      ],
    },
  ],
  [
    "Multiplier",
    {
      "{N} ne forme pas encore des paquets de même taille. Prochaine étape : le faire avec des objets.": [
        "Compter des paquets de même taille est encore difficile. À travailler d'abord : 2 paquets, puis 3.",
      ],
      "{N} forme des paquets de même taille ; trouver le total sans compter un par un est encore à travailler.": [
        "Le total est trouvé avec des objets ; écrire l'addition qui correspond est la prochaine étape.",
      ],
    },
  ],
  [
    "Calculer de tête",
    {
      "{N} compte encore un par un pour trouver un petit résultat. Prochaine étape : retenir les additions dont le résultat ne dépasse pas 10.":
        [
          "Les petits calculs demandent encore beaucoup de temps. À travailler d'abord : les doubles, comme 3 + 3 ou 4 + 4.",
          "Ajouter 1, 2 ou 10 est réussi ; les calculs comme 8 + 5 demandent encore de l'entrainement.",
        ],
      "Les petits calculs demandent encore beaucoup de temps. À travailler d'abord : les doubles, comme 3 + 3 ou 4 + 4.":
        ["Ajouter 1, 2 ou 10 est réussi ; les calculs comme 8 + 5 demandent encore de l'entrainement."],
      "{N} connait une partie des additions à retenir ; les autres sont encore à apprendre.": [
        "Ajouter 1, 2 ou 10 est réussi ; les calculs comme 8 + 5 demandent encore de l'entrainement.",
      ],
    },
  ],
  [
    "Résoudre des problèmes",
    {
      "{N} ne sait pas encore quel calcul faire dans un problème. Prochaine étape : raconter l'histoire du problème, puis la dessiner.":
        [
          "Comprendre ce que l'on cherche dans un problème n'est pas encore acquis. À travailler d'abord : montrer l'histoire avec des objets.",
        ],
      "{N} résout un problème avec des objets ou un dessin ; trouver le calcul est la prochaine étape.": [
        "Les problèmes où l'on cherche le total sont réussis ; ceux où l'on cherche ce qui manque sont encore difficiles.",
      ],
    },
  ],
  [
    "Les longueurs",
    {
      "{N} confond encore certains mots pour comparer, comme « plus long » et « plus court ». Prochaine étape : placer deux objets côte à côte.":
        [
          "Mesurer avec une règle est encore à apprendre. À travailler d'abord : placer le zéro au début du trait.",
          "Les traits sont mesurés à la règle ; choisir entre le mètre et le centimètre est encore difficile.",
          "{N} mesure un trait avec la règle, en centimètres.",
          "Les longueurs sont mesurées et dites avec la bonne unité : mètre ou centimètre.",
          "{N} mesure avec précision et repère un résultat impossible.",
          "Les longueurs sont estimées, puis vérifiées avec la règle.",
        ],
      "Mesurer avec une règle est encore à apprendre. À travailler d'abord : placer le zéro au début du trait.": [
        "{N} compare deux longueurs ; mesurer avec la règle demande encore de l'entrainement.",
      ],
      "Les traits sont mesurés à la règle ; choisir entre le mètre et le centimètre est encore difficile.": [
        "Les longueurs sont estimées, puis vérifiées avec la règle.",
      ],
    },
  ],
  [
    "Les masses",
    {
      "{N} confond encore les mots « plus lourd » et « plus léger ». Prochaine étape : prendre un objet dans chaque main.":
        [
          "Dire quel objet est le plus lourd est encore difficile. À travailler d'abord : comparer deux objets très différents.",
          "{N} compare deux objets en les prenant en main ; en ranger trois est encore à travailler.",
        ],
      "{N} compare deux objets en les prenant en main ; en ranger trois est encore à travailler.": [
        "Les mots « plus lourd » et « plus léger » sont connus ; vérifier avec une balance est la prochaine étape.",
      ],
    },
  ],
  [
    "La monnaie",
    {
      "{N} confond encore le nombre de pièces et leur valeur. Prochaine étape : dire ce que vaut chaque pièce.": [
        "Faire une petite somme n'est pas encore acquis. À travailler d'abord : payer avec des pièces de 1 et de 2 euros.",
      ],
      "Un petit achat est payé avec la bonne somme ; rendre la monnaie demande encore de l'entrainement.": [
        "Les sommes étudiées sont comptées et comparées sans erreur.",
        "{N} cherche toutes les façons de faire une même somme.",
      ],
    },
  ],
  [
    "L'heure",
    {
      "{N} confond encore les deux aiguilles de l'horloge. Prochaine étape : regarder d'abord la petite, qui montre les heures.":
        [
          "Lire l'heure est encore à apprendre. À travailler d'abord : relier les moments de la journée à une heure.",
          "Les moments de la journée sont reliés à une heure ; lire cette heure sur l'horloge est encore à travailler.",
        ],
      "{N} lit certaines heures justes, comme trois heures ; placer les aiguilles demande encore de l'entrainement.": [
        "Les moments de la journée sont reliés à une heure ; lire cette heure sur l'horloge est encore à travailler.",
      ],
    },
  ],
  [
    "Les figures et les solides",
    {
      "{N} confond encore certaines formes. Prochaine étape : reconnaitre le carré, le rectangle et le triangle.": [
        "Nommer les solides (cube, boule, cylindre) est encore difficile. À travailler d'abord : les trier en les prenant en main.",
        "Certains solides sont bien nommés ; d'autres sont encore confondus.",
        "Les solides étudiés (cube, pavé, boule, cylindre, cône) sont reconnus et nommés.",
        "Les solides sont décrits avec précision : nombre de faces, forme de chaque face.",
      ],
      "Nommer les solides (cube, boule, cylindre) est encore difficile. À travailler d'abord : les trier en les prenant en main.":
        [
          "{N} reconnait les formes étudiées ; les décrire avec les mots « côté » et « sommet » est encore à travailler.",
          "{N} nomme les formes étudiées et compte leurs côtés et leurs sommets.",
          "{N} décrit une forme assez précisément pour qu'on la devine sans la voir.",
        ],
      "{N} reconnait les formes étudiées ; les décrire avec les mots « côté » et « sommet » est encore à travailler.": [
        "Certains solides sont bien nommés ; d'autres sont encore confondus.",
        "Les solides étudiés (cube, pavé, boule, cylindre, cône) sont reconnus et nommés.",
        "Les solides sont décrits avec précision : nombre de faces, forme de chaque face.",
      ],
      "Certains solides sont bien nommés ; d'autres sont encore confondus.": [
        "{N} nomme les formes étudiées et compte leurs côtés et leurs sommets.",
        "{N} décrit une forme assez précisément pour qu'on la devine sans la voir.",
      ],
    },
  ],
  [
    "Tracer à la règle",
    {
      "{N} apprend encore à tenir la règle. Prochaine étape : relier deux points par un trait droit.": [
        "Tracer un trait droit n'est pas encore acquis. À travailler d'abord : bien placer la règle sur les deux points.",
        "Les figures sont reconnaissables ; leurs côtés demandent encore plus de précision.",
      ],
      "Tracer un trait droit n'est pas encore acquis. À travailler d'abord : bien placer la règle sur les deux points.":
        ["Les figures sont reconnaissables ; leurs côtés demandent encore plus de précision."],
      "{N} trace des traits à la règle ; construire une figure entière est la prochaine étape.": [
        "Les tracés à la règle sont précis.",
      ],
    },
  ],
  [
    "Se repérer et se déplacer",
    {
      "{N} confond encore certains mots, comme « à gauche » et « à droite ». Prochaine étape : les utiliser en se déplaçant.":
        [
          "Se repérer sur un plan est encore à apprendre. À travailler d'abord : retrouver sa place sur le plan de la classe.",
          "Un trajet simple est suivi ; l'expliquer aux autres est la prochaine étape.",
          "{N} se repère sur le plan de la classe et y retrouve un objet.",
        ],
      "Se repérer sur un plan est encore à apprendre. À travailler d'abord : retrouver sa place sur le plan de la classe.":
        [
          "{N} emploie les mots « devant », « derrière » et « entre » ; se repérer sur un plan demande encore de l'entrainement.",
          "Un trajet simple est suivi ; l'expliquer aux autres est la prochaine étape.",
          "Un trajet est suivi, puis écrit avec des flèches que les autres comprennent.",
          "{N} trouve l'erreur dans un trajet écrit avec des flèches et la corrige.",
          "Les longs trajets sont écrits avec des flèches, sans erreur.",
        ],
      "{N} emploie les mots « devant », « derrière » et « entre » ; se repérer sur un plan demande encore de l'entrainement.":
        [
          "Un trajet simple est suivi ; l'expliquer aux autres est la prochaine étape.",
          "Un trajet est suivi, puis écrit avec des flèches que les autres comprennent.",
          "{N} trouve l'erreur dans un trajet écrit avec des flèches et la corrige.",
          "Les longs trajets sont écrits avec des flèches, sans erreur.",
        ],
      "Un trajet simple est suivi ; l'expliquer aux autres est la prochaine étape.": [
        "{N} se repère sur le plan de la classe et y retrouve un objet.",
      ],
    },
  ],
  [
    "Les tableaux et les graphiques",
    {
      "{N} ne trouve pas encore la bonne case dans un tableau. Prochaine étape : suivre une ligne et une colonne du doigt.":
        [
          "Ranger des informations dans un tableau est encore difficile. À travailler d'abord : trier, puis compter.",
          "Les informations sont bien triées ; les présenter dans un tableau demande encore de l'entrainement.",
        ],
      "Ranger des informations dans un tableau est encore difficile. À travailler d'abord : trier, puis compter.": [
        "{N} lit un tableau simple ; le compléter est encore à travailler.",
      ],
      "{N} lit un tableau simple ; le compléter est encore à travailler.": [
        "Les informations sont bien triées ; les présenter dans un tableau demande encore de l'entrainement.",
      ],
    },
  ],
  [
    "Comprendre un texte",
    {
      "Retrouver une information dans un texte est encore difficile. Prochaine étape : relire le passage qui contient la réponse.":
        ["L'essentiel d'un texte est compris ; ce qu'il laisse deviner est encore à travailler."],
    },
  ],
  [
    "Les nombres",
    {
      "Passer des unités aux dizaines et aux centaines est encore à apprendre. Prochaine étape : former des groupes de dix, puis de cent.":
        [
          "Les nombres étudiés sont lus et écrits ; dire ce que vaut chaque chiffre est la prochaine étape.",
          "Les nombres étudiés sont lus, écrits et comparés sans erreur.",
        ],
      "Les nombres étudiés sont lus et écrits ; dire ce que vaut chaque chiffre est la prochaine étape.": [
        "Les nombres étudiés sont lus, écrits et comparés sans erreur.",
      ],
    },
  ],
  [
    "Les fractions",
    {
      "Les fractions simples sont reconnues ; les comparer demande encore de l'entrainement.": [
        "{N} comprend les fractions étudiées et s'en sert pour calculer.",
        "Les problèmes avec des fractions sont résolus, et la méthode est expliquée.",
      ],
    },
  ],
  [
    "Les tables et le calcul de tête",
    {
      "Une partie des tables étudiées est connue ; les autres sont encore à retenir.": [
        "{N} calcule de tête vite et juste, avec des méthodes variées.",
      ],
    },
  ],
  [
    "Les longueurs, les masses et, au CE2, les contenances",
    {
      "Les mesures sont justes ; passer d'une unité à l'autre est la prochaine étape.": [
        "{N} repère une mesure impossible et explique pourquoi.",
      ],
    },
  ],
  [
    "Lire avec fluidité",
    {
      "Lire une page entière demande encore beaucoup de temps. Prochaine étape : relire plusieurs fois à voix haute un passage court.":
        ["Un texte préparé est lu de façon régulière ; lire un texte nouveau est encore à travailler."],
    },
  ],
  [
    "Les livres étudiés",
    {
      "Suivre un livre jusqu'au bout est encore difficile. Prochaine étape : résumer chaque chapitre en une phrase.": [
        "Les livres étudiés sont connus ; les relier à d'autres histoires est encore à travailler.",
        "{N} relie les livres étudiés à d'autres histoires ou à ses expériences.",
        "Un livre est comparé à d'autres, avec des exemples tirés du texte.",
      ],
    },
  ],
  [
    "Écrire un texte",
    {
      "Organiser un texte est encore à apprendre. À travailler d'abord : noter ses idées au brouillon avant de rédiger.":
        ["Les textes ont de bonnes idées ; les enchainer est encore à travailler."],
    },
  ],
  [
    "Les grands nombres",
    {
      "Les grands nombres sont lus et écrits ; les comparer est encore à travailler.": [
        "{N} décompose les grands nombres et s'en sert pour calculer.",
      ],
    },
  ],
  [
    "Les fractions",
    {
      "Les fractions sont lues et représentées ; les comparer est la prochaine étape.": [
        "Les calculs avec des fractions sont justes, et la méthode est bien expliquée.",
      ],
    },
  ],
  [
    "Les nombres à virgule",
    {
      "Comprendre les chiffres après la virgule est encore difficile. Prochaine étape : les relier aux dixièmes et aux centièmes.":
        ["Les nombres à virgule sont lus ; les comparer demande encore de l'entrainement."],
      "Les nombres à virgule sont lus ; les comparer demande encore de l'entrainement.": [
        "{N} explique pourquoi un nombre à virgule et une fraction sont égaux.",
      ],
    },
  ],
  [
    "Le calcul de tête",
    {
      "Les résultats à connaitre par cœur sont encore à retenir. À travailler d'abord : en apprendre quelques-uns à la fois.":
        ["{N} calcule de tête avec les méthodes étudiées."],
    },
  ],
  [
    "Les longueurs, les masses, les contenances",
    {
      "Les unités sont connues ; passer de l'une à l'autre demande encore de l'entrainement.": [
        "{N} estime une mesure, choisit l'unité qui convient et vérifie.",
      ],
    },
  ],
  [
    "L'histoire",
    {
      "Les grandes périodes sont connues ; les évènements et les personnages étudiés sont encore à retenir.": [
        "{N} explique ce qui a changé d'une période à l'autre.",
      ],
    },
  ],
  [
    "La géographie",
    {
      "Lire une carte est encore difficile. Prochaine étape : y repérer les lieux étudiés.": [
        "Les lieux étudiés sont comparés, et la vie de leurs habitants est expliquée.",
      ],
      "Les lieux étudiés sont reconnus ; les situer sur une carte est encore à travailler.": [
        "Les lieux étudiés sont comparés, et la vie de leurs habitants est expliquée.",
      ],
    },
  ],
  [
    "Le vivant et l'environnement",
    {
      "Les êtres vivants étudiés sont reconnus ; les décrire avec les bons mots est la prochaine étape.": [
        "{N} explique les liens entre les êtres vivants étudiés et le lieu où ils vivent.",
      ],
    },
  ],
  [
    "Les objets fabriqués",
    {
      "Dire à quoi sert un objet est encore difficile. Prochaine étape : partir d'un objet de la classe.": [
        "Les objets fabriqués sont reconnus ; dire à quel besoin ils répondent est la prochaine étape.",
      ],
    },
  ],
  [
    "Les objets techniques",
    {
      "Dire à quoi sert chaque partie d'un objet n'est pas encore acquis. À travailler d'abord : l'observer et nommer ses parties.":
        ["Une solution est imaginée, construite et expliquée."],
      "L'usage des objets étudiés est connu ; expliquer comment ils marchent demande encore de l'entrainement.": [
        "Une solution est imaginée, construite et expliquée.",
      ],
    },
  ],
  [
    "Les jeux collectifs et les jeux d'opposition",
    {
      "Les règles du jeu sont connues ; bien se placer est encore à travailler.": [
        "{N} joue en suivant les règles et en tenant son rôle.",
      ],
    },
  ],
  [
    "Comprendre à l'oral",
    {
      "Comprendre les consignes {en} est encore difficile. Prochaine étape : reconnaitre quelques mots très courants.":
        ["Des mots entendus {en} sont reconnus ; comprendre la phrase entière est encore à travailler."],
    },
  ],
];

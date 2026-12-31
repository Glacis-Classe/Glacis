/* L'arbre des matières : chaque matière, ses domaines et leurs sous-domaines, d'après les programmes ; avec, pour chacun, son
   pictogramme et les mots d'un intitulé qui y mènent (« Dictée de mots » : Français › Écriture › Dictée).
   Couche : fonctions (journee/), données : employé par reconnaitre-la-matiere.js et par la palette des pictogrammes.
   Données : aucune du dossier de la classe.
   Accroches : aucune.
   Pourquoi ainsi : la règle est dans reconnaitre-la-matiere.js. Les mots se cherchent dans un texte en minuscules, sans
     accents ni ponctuation (texteDeRecherche) ; un mot court est entouré de \b (mot entier) : sans cela, « art »
     reconnaîtrait « départ ». Un domaine sans dessin n'est qu'un intertitre de la palette. */

/** Un sous-domaine : son pictogramme, son nom, les mots qui y mènent, et ceux qui n'y mènent que si aucun autre n'est connu
 *  (« Bilan » seul est de l'EMC, « Bilan de lecture » du français).
 *  @typedef {{dessin: string, titre: string, mots?: RegExp, motsQuiCedent?: RegExp}} SousDomaine */
/** Un domaine : son pictogramme et ses mots (absents : un simple intertitre), son nom, ses sous-domaines.
 *  @typedef {{dessin?: string, titre: string, mots?: RegExp, motsQuiCedent?: RegExp, sousDomaines?: SousDomaine[]}} Domaine */
/** Une matière : la clé de son type (edt-modele.js : TYPES_BASE), son pictogramme par défaut, son nom, ses mots, ses domaines.
 *  Plusieurs peuvent avoir le même type (histoire, géographie et sciences).
 *  @typedef {{type: string, dessin: string, titre: string, mots?: RegExp, motsQuiCedent?: RegExp, domaines: Domaine[]}} MatiereDesProgrammes */

/** Les matières, dans l'ordre de la palette. @type {MatiereDesProgrammes[]} */
const ARBRE_DES_MATIERES = [
  {
    type: "francais",
    dessin: "francais",
    titre: "Français",
    mots: /francais|maitrise de la langue|\blangue (francaise|ecrite)/,
    domaines: [
      {
        dessin: "livre",
        titre: "Lecture",
        mots: /\blecture|\blire\b|decodage|supports? de l ecrit|(selection|presentation|choix) (de|des|d un) livres?/,
        sousDomaines: [
          {
            dessin: "syllabe",
            titre: "Sons et syllabes",
            mots: /phono|syllab|combinatoire|dechiffr(er|age)|\bsons\b(?! et music)|(\b(le|du|un|au|nouveau) |^)son\b|grapheme|phonem|alphab|\b(le|du) code\b(?! de la route)|^code$|identifier (les|des) mots|(compter|denombrer|frapper|scander) (les )?syllabes|\blettres?\b(?! (a|au|aux|pour|de|du) )/,
          },
          { dessin: "fluence", titre: "Lecture à voix haute", mots: /voix haute|haute voix|fluence|fluidite/ },
          {
            dessin: "comprehension",
            titre: "Compréhension",
            mots: /\brecits?\b|images? sequentielles?|comprehension(?! (de l )?(orale?|ecrite?))|comprendre (seul )?(un|des|differentes) (textes?|formes)/,
          },
          {
            dessin: "plaisir",
            titre: "Lecture offerte, littérature",
            mots: /lecture (offerte|plaisir|du maitre)|litterature|litteraire|devenir lecteur|\balbums?\b(?! photos?)|(l heure du )?\bcontes?\b(?! music)|lire une (oeuvre|histoire)|lecture d une histoire|raconte(r|z)?( moi)? une histoire|(petites? )?histoires? (du (soir|jour)|offertes?|a ecouter|lues?)|petites? histoires?|^(les )?histoires$|boites? a histoires?|silence on lit|quart d heure (de )?lecture|(sieste|repos)( et)? lecture/,
          },
          { dessin: "bibliotheque", titre: "Bibliothèque", mots: /\bbcd\b|(biblio|media)theque/ },
        ],
      },
      {
        dessin: "crayon",
        titre: "Écriture",
        mots: /\becriture|\becri(re|ts?|tes?)\b/,
        sousDomaines: [
          {
            dessin: "cursive",
            titre: "Geste d’écriture",
            mots: /cursive|geste d ecriture|graphisme(?! art)|(activites?|ateliers?|entrainements?|exercices?|gestes?) graphiques?|calligraphi|ecrire a la main/,
          },
          { dessin: "copie", titre: "Copie", mots: /\b(re)?copi(e|er|es)\b/ },
          { dessin: "dictee", titre: "Dictée", mots: /dictee|encod(age|er)/ },
          {
            dessin: "redaction",
            titre: "Production d’écrits",
            mots: /\bproduction(?!s? (plastique|sonore|artistique|musicale))|produire (des|de)( premiers)? ecrits|premiers ecrits|redaction|rediger|expression ecrite|ecrire (pour|une lettre)/,
          },
        ],
      },
      {
        dessin: "oral",
        titre: "Oral",
        mots: /\boral(e|es)?\b|langage|syntaxe/,
        sousDomaines: [
          {
            dessin: "ecouter",
            titre: "Écouter pour comprendre",
            mots: /ecout(e|er)\b(?!.*(music|musique|chant|sonore|compar|son\b|oeuvre(?! litteraire)))/,
          },
          {
            dessin: "dire",
            titre: "Dire, exposer",
            mots: /\bexposes?\b(?! (d |de |en )?(histoire|geographie|sciences))|\bdire\b|quoi de neuf|prendre la parole|articuler|discours|descriptions? d (une )?images?|decrire une image/,
          },
          {
            dessin: "echanges",
            titre: "Échanger",
            mots: /\bechang(es?|er)\b(?! (de (service|classe)|\d|dix))|conversation|cercles? de parole/,
          },
          { dessin: "poesie", titre: "Poésie", mots: /poesie|poeme|\brecit(er|ations?)\b|comptine(?!s? numer)/ },
        ],
      },
      {
        dessin: "vocabulaire",
        titre: "Vocabulaire",
        mots: /vocabulaire|lexique|lexical|\bmots?\b|dictionnaire/,
        sousDomaines: [
          {
            dessin: "familles",
            titre: "Familles de mots",
            mots: /familles? de mots|synonyme|contraire|relations entre les mots|prefixe|suffixe/,
          },
        ],
      },
      {
        dessin: "etudeLangue",
        titre: "Étude de la langue",
        mots: /(etude|faits?|observation) de (la )?langue|langue (?!des signes)/,
        sousDomaines: [
          {
            dessin: "grammaire",
            titre: "Grammaire",
            mots: /grammaire|\bphrases?\b|\bdeterminants?\b|\badjectifs?\b|\barticles?\b|\bsujet\b|genre et (le )?nombre|\bpluriel\b|singulier/,
          },
          { dessin: "orthographe", titre: "Orthographe", mots: /orthograph|homophone|\baccords?\b/ },
          {
            dessin: "conjugaison",
            titre: "Conjugaison",
            mots: /conjug|\bverbes?\b|imparfait|\ble futur\b|^futur\b|passe (simple|compose)|present de/,
          },
        ],
      },
    ],
  },
  {
    type: "maths",
    dessin: "maths",
    titre: "Mathématiques",
    mots: /\bmath(?!i|eo|eu|y|urin)|pixel art maths?|\bmhm\b|\bheuristique/,
    domaines: [
      {
        dessin: "calcul",
        titre: "Nombres et calcul",
        mots: /\bcalcul|nombres et calcul/,
        sousDomaines: [
          {
            dessin: "nombres",
            titre: "Nombres",
            mots: /\bnombres?\b(?! et calcul)|(fleurs?|rondes?) des nombres|\bchiffres?\b|\bechanges? (\d+|dix) (contre|pour)|numeration|\bdenombr|\bcompt(er|age)\b|dizaine|centaine|une quantite|suites? numeriques?|bandes? numeriques?|droites? (numeriques?|graduees?)|comptines? numeriques?|activites? numeriques?|files? numeriques?|frises? numeriques?/,
          },
          { dessin: "fractions", titre: "Fractions", mots: /\bfractions?\b/ },
          { dessin: "decimaux", titre: "Nombres décimaux", mots: /\bdecima(l|ux)\b|nombres? decima(l|ux)/ },
          {
            dessin: "calculMental",
            titre: "Calcul mental",
            mots: /calcul (mental|rapide|en ligne|reflechi)|faits? numeriques?|(?<!\b(de|la|des) )\btables?\b(?! (ronde|d appel|des))|\btables? de (\d|multi)|(revision|apprendre) (des|les) tables|calculer mentalement/,
          },
          {
            dessin: "operations",
            titre: "Opérations",
            mots: /\boperations?\b|operatoire|\badditions?\b|soustraction|multiplication|\bdivisions?\b(?! de (la )?classe)|calcul pose/,
          },
          { dessin: "problemes", titre: "Problèmes", mots: /\bproblemes?\b/ },
          { dessin: "algebre", titre: "Algèbre", mots: /algebr/ },
        ],
      },
      {
        dessin: "grandeurs",
        titre: "Grandeurs et mesures",
        mots: /\bgrandeurs?\b|\bmesur(er?|es)\b/,
        sousDomaines: [
          { dessin: "longueurs", titre: "Longueurs", mots: /\blongueurs?\b|perimetre/ },
          { dessin: "masses", titre: "Masses", mots: /\bmasses?\b/ },
          { dessin: "contenances", titre: "Contenances", mots: /\bcontenances?\b|\bvolumes\b/ },
          { dessin: "monnaie", titre: "Monnaie", mots: /\bmonnaie\b|\beuros?\b/ },
          {
            dessin: "heure",
            titre: "Heure et durées",
            mots: /(lire )?\bl heure\b(?! du conte)|\bheures\b|\bdurees?\b|horloge|reperage dans le temps/,
          },
          { dessin: "aires", titre: "Aires", mots: /\baires\b(?! de (jeu|repos))/ },
          { dessin: "angles", titre: "Angles", mots: /\bangles?\b/ },
        ],
      },
      {
        dessin: "compas",
        titre: "Espace et géométrie",
        mots: /espace et geometrie|geometr/,
        sousDomaines: [
          {
            dessin: "geometrie",
            titre: "Figures planes",
            mots: /geometrie plane|\bfigures?\b|formes? planes?|\btriangles?\b|\bpolygones?\b|\bcercles?\b(?! de)|dessins? geometriques?/,
          },
          { dessin: "solides", titre: "Solides", mots: /\bsolides?\b(?!.*(liquide|gaz))|\bcubes?\b/ },
          { dessin: "symetrie", titre: "Symétrie", mots: /symetri/ },
          {
            dessin: "reperage",
            titre: "Repérage, déplacements",
            mots: /reperage dans l espace|deplacements?(?! (a|au|en|vers|piscine|gymnase|stade)\b)|quadrillage/,
          },
        ],
      },
      { dessin: "proportion", titre: "Proportionnalité", mots: /proportionnalite/ },
      {
        titre: "Données et probabilités",
        sousDomaines: [
          {
            dessin: "donnees",
            titre: "Données",
            mots: /\bdonnees\b|(?<!(activites?|ateliers?|entrainements?|exercices?|gestes?) )\bgraphiques?\b|diagramme|tableaux? a double/,
          },
          { dessin: "probabilites", titre: "Probabilités", mots: /probabilit|\bhasard\b/ },
        ],
      },
      {
        titre: "Motifs et pensée informatique",
        sousDomaines: [
          {
            dessin: "motifs",
            titre: "Motifs, logique",
            mots: /\bmotifs?\b|\blogique|\balgorithmes?\b(?!.*(code|robot))/,
          },
          { dessin: "programmation", titre: "Pensée informatique", mots: /pensee informatique/ },
        ],
      },
    ],
  },
  {
    type: "qlm",
    dessin: "histoire",
    titre: "Histoire",
    mots: /(?<!une )(?<!d une )\b(pre)?histoire\b(?! (de|du|d) (?!france))|moyen age|gaul|antiquite|paleolithique|neolithique|^(les |le )?rois?( et|$)|\brois? (de france|louis|henri|francois|charles)|royaume|monarchie|revolution|guerres? mondiale|\bempire\b|conquetes|age industriel/,
    domaines: [
      {
        dessin: "temps",
        titre: "Le temps",
        mots: /\ble temps\b(?! (calme|libre|d|meridien|cantine|periscolaire|scolaire))|\bespace (et )?temps\b|^temps( et (l )?espace| qui passe|$)|\bsaisons?\b|jours de la semaine|jour et (de )?(la )?nuit|chronologie/,
      },
      {
        dessin: "frise",
        titre: "Grandes périodes",
        mots: /\bfrise\b(?! (numer|decorative|geometrique))|grandes? periodes?|periodes? (historiques?|de l histoire)|traces du passe|passe (proche|lointain)|evenements?/,
      },
    ],
  },
  {
    type: "qlm",
    dessin: "geographie",
    titre: "Géographie",
    mots: /geograph|\bgeo\b|continents?|\boceans?\b|planisphere|representations du monde|\b(tour|enfants|maisons|cuisines?|jeux|pays) du monde|se nourrir|inegalites dans le monde/,
    domaines: [
      {
        dessin: "espace",
        titre: "L’espace",
        mots: /(^|\bl )espace\b(?! ((de )?(jeux?|vie|lecture|calme|livres?|regroupement|travail)|bibliotheque|peinture))|\bplans? (de (la (classe|ville)|l ecole)|du (quartier|village))|\bcartes? ((de (l |la )?|d )(europe|region|ville|ecole)|du (monde|departement|quartier|village)|geographiques?)|(lire|etude|lecture) (de |d une |une )?cartes?|sur une carte|(plans?|globes?) et (les )?cartes?|^(la |les )?cartes?( et|$)|\btrajets? ((de|entre) la |du )?(maison|domicile)|\bquartier|autour de l ecole/,
      },
      {
        dessin: "habiter",
        titre: "Habiter",
        mots: /habiter|\bvilles?\b|\bvillages?\b|vivent les etres humains|se loger|\bpaysages?\b(?! sonores?)|peuple/,
      },
      {
        dessin: "france",
        titre: "La France",
        mots: /^(la )?france\b|(vivre|loger|travailler|carte|geographie|population|regions?|relief).{0,8} france|\bregions?\b|union europeenne|territoire francais/,
      },
    ],
  },
  {
    type: "qlm",
    dessin: "sciences",
    titre: "Sciences et technologie",
    mots: /\bscien(ces?|tifiques?)\b|\bexperiences?\b(?! de l espace)/,
    domaines: [
      {
        titre: "Matière, mesures, mouvements, signaux",
        sousDomaines: [
          {
            dessin: "matiere",
            titre: "La matière",
            mots: /(?<!table des )\bmatieres?\b|etats? (physiques?|de l eau)|solides?.*liquides?|\bmelanges?\b/,
          },
          { dessin: "masses", titre: "Masses, volumes", mots: /\bmasses?( et)? volumes?/ },
          { dessin: "temperature", titre: "Températures", mots: /temperature|thermometre/ },
          { dessin: "electricite", titre: "Électricité", mots: /electri/ },
          { dessin: "mouvements", titre: "Mouvements", mots: /types de mouvement|\bmouvements\b/ },
          { dessin: "astronomie", titre: "Système solaire", mots: /systeme solaire|astronom|\bplanetes\b|\blune\b/ },
          { dessin: "signaux", titre: "Signaux, lumière, son", mots: /\bsigna(l|ux)\b|\blumiere|\bombres?\b/ },
        ],
      },
      {
        dessin: "vie",
        titre: "Le vivant et son environnement",
        mots: /\bvivants?\b|monde vivant/,
        sousDomaines: [
          {
            dessin: "vivant",
            titre: "Les plantes",
            mots: /\bplant(e|es|ations?)\b|vegeta|\bgraines?\b|jardin|\bfleurs?\b/,
          },
          { dessin: "animaux", titre: "Les animaux", mots: /\banima(l|ux)\b|insectes?|elevage/ },
          {
            dessin: "papillon",
            titre: "Cycle de vie",
            mots: /cycle de vie|reproduction(?! (humaine|sur|de|d)\b)|developpement(?! durable)/,
          },
          {
            dessin: "arbre",
            titre: "Environnement",
            mots: /(?<!dans leur )environnement|ecolog|ecosysteme|biodiversite|developpement durable|\btri (selectif|des dechets)|\brecycl|dechets|\bforets?\b/,
          },
          { dessin: "volcan", titre: "La Terre", mots: /planete active|volcan|seisme|\bla terre\b(?! est)/ },
        ],
      },
      {
        dessin: "corps",
        titre: "Le corps humain",
        mots: /corps humain|le corps\b|puberte|cerveau|cinq sens/,
        sousDomaines: [
          {
            dessin: "squelette",
            titre: "Squelette, muscles",
            mots: /squelette|\bos\b|articulations?|muscles?|croissance et mouvement/,
          },
          {
            dessin: "alimentation",
            titre: "Alimentation",
            mots: /(equilibre )?aliment(s|ation|aires?)\b|\bnutrition(?! des etres)/,
          },
          {
            dessin: "hygiene",
            titre: "Santé, hygiène",
            mots: /(?<!corps humain et la |parcours )\bsante\b|hygiene|\bdents\b|sommeil/,
          },
        ],
      },
      {
        dessin: "objets",
        titre: "Objets techniques",
        mots: /\bobjets? (et materiaux|techniques?|du quotidien|de la vie|electriques?|roulants?|simples?)|^(les )?objets?$|technolog|\b(fabrication|fabriquer|etude|fonctionnement) (d un |d |des |un )?objets?|monde des objets|materiaux/,
        sousDomaines: [
          { dessin: "programmation", titre: "Programmation", mots: /programm(ation|er)|robot|scratch|\bcod(age|er)\b/ },
          {
            dessin: "ordinateur",
            titre: "Numérique",
            mots: /numerique\b|informatique|ordinateur|tablettes?|\bmedias?\b|internet/,
          },
        ],
      },
    ],
  },
  {
    type: "qlm",
    dessin: "monde",
    titre: "Questionner le monde",
    mots: /questionner le monde|\bqlm\b|(decouverte|decouvrir|explorer) (du|le) monde|^le monde$/,
    domaines: [],
  },
  {
    type: "emc",
    dessin: "emc",
    titre: "Enseignement moral et civique",
    mots: /\bemc\b|civique|\bmorale?\b/,
    domaines: [
      {
        titre: "Soi, les autres, le groupe",
        sousDomaines: [
          {
            dessin: "emotions",
            titre: "Émotions, estime de soi",
            mots: /emotions?\b|(maitrise|estime|connaissance|confiance).{0,20}\bsoi\b|competences psychosociales/,
          },
          {
            dessin: "ensemble",
            titre: "Vivre ensemble",
            mots: /vivre ensemble|vie de classe|empathie|harcelement|solidarite|respect(er|s)?\b|alterite|sociabilite|faire societe|entraide/,
          },
          {
            dessin: "regles",
            titre: "Règles de vie",
            mots: /\bregles? (collectives?|de vie)|\betre eleve\b|devenir eleve|responsab/,
          },
          {
            dessin: "debat",
            titre: "Conseil, débat, bilan",
            mots: /philo|\bdebats? sur\b/,
            motsQuiCedent: /\bconseil|\bdebat|\bbilan\b/,
          },
        ],
      },
      {
        titre: "République et citoyenneté",
        sousDomaines: [
          {
            dessin: "republique",
            titre: "La République",
            mots: /republique|\bdevise (republicaine|nationale|de la)|^(la )?devise$|marseillaise|\bsymboles? (de la|de l etat|republicains?|nationaux)|^(les )?symboles?$|lai[cq]|egalite/,
          },
          {
            dessin: "urne",
            titre: "Citoyenneté",
            mots: /citoyen|civisme|\bvote|\belections?|delegues?|\bdroits\b|\bengagement/,
          },
        ],
      },
    ],
  },
  {
    type: "emc",
    dessin: "evar",
    titre: "Vie affective et relationnelle (EVAR)",
    mots: /\bevars?\b|vie (affective|relationnelle)|(se connaitre|rencontrer les autres|trouver sa place)/,
    domaines: [],
  },
  {
    type: "emc",
    dessin: "route",
    titre: "Sécurité routière",
    mots: /code de la route|securite routiere|permis pieton|\baper\b|pietons?/,
    domaines: [],
  },
  {
    type: "eps",
    dessin: "ballon",
    titre: "Éducation physique et sportive",
    mots: /\be ?p ?s\b|(education|activites?) physiques?|\bsport(s|ifs?|ives?)?\b|motricite|parcours sante/,
    domaines: [
      {
        titre: "Se déplacer",
        sousDomaines: [
          {
            dessin: "course",
            titre: "Athlétisme",
            mots: /athle|\bcourse (longue|de|d endurance)|^course\b(?! (aux|d orientation))|\bcross\b|\bcourir|endurance|\bsaut(er|s)?\b|\blancers?\b|se deplacer (le|pour|$)|^se deplacer$/,
          },
          { dessin: "orientation", titre: "Orientation", mots: /(course d )?\borient(ation|er)\b/ },
        ],
      },
      {
        titre: "Construire des équilibres",
        sousDomaines: [
          { dessin: "equilibre", titre: "Gymnastique", mots: /\bgym|equilibres?(?! alimentaire)|acrosport|acrobat/ },
          { dessin: "natation", titre: "Natation", mots: /natation|piscine|\bnager|aquatique/ },
          {
            dessin: "velo",
            titre: "Vélo, roule et glisse",
            mots: /\bvelo\b|\brouler?\b|trottinette|roller|moyen de locomotion|\bglisse/,
          },
          { dessin: "escalade", titre: "Escalade, randonnée", mots: /escalade|randonnee/ },
        ],
      },
      {
        titre: "S’exprimer avec son corps",
        sousDomaines: [
          {
            dessin: "danse",
            titre: "Danse",
            mots: /\bdans(e|es|er)\b|expression corporelle|s exprimer avec son corps|motricite a visee|\brondes? et (jeux )?dans(es?|ees?)\b/,
          },
          { dessin: "cirque", titre: "Cirque", mots: /\bcirque|jongl/ },
        ],
      },
      {
        titre: "Coopérer et s’opposer",
        sousDomaines: [
          {
            dessin: "equipe",
            titre: "Jeux collectifs",
            mots: /jeux? (collectif|de ballon|traditionnel|pre sportif)|hand ?ball|basket|\bfoot|rugby|volley|cooperer et s opposer/,
          },
          { dessin: "raquette", titre: "Jeux de raquettes", mots: /raquette|badminton|tennis/ },
          { dessin: "combat", titre: "Jeux de combat", mots: /\bcombat|\blutte\b|\bjudo|jeux? d opposition/ },
        ],
      },
    ],
  },
  {
    type: "anglais",
    dessin: "langues",
    titre: "Langues vivantes",
    mots: /langues? (vivante|etrangere|regionale|et cultures? regionale|des signes)|\blv[e12]?\b|\blver\b|\blangues?\b$|espagnol|italien|portugais|diversite linguistique|eveil aux langues/,
    domaines: [
      { dessin: "anglais", titre: "Anglais", mots: /^.*\b(anglais|english)/ },
      { dessin: "allemand", titre: "Allemand", mots: /^.*\b(allemand|deutsch)/ },
    ],
  },
  {
    type: "arts",
    dessin: "palette",
    titre: "Arts plastiques, histoire des arts, théâtre",
    mots: /\barts?\b|artistique|plastiques?\b|graphisme artistique/,
    domaines: [
      { dessin: "dessin", titre: "Dessin", mots: /dessin|frises? decoratives?/ },
      { dessin: "peinture", titre: "Peinture, couleur", mots: /peinture|peindre|\bcouleurs?\b/ },
      { dessin: "volume", titre: "Modelage, volume", mots: /model(age|er)|sculpt|argile|\ben volume\b|fabrications/ },
      {
        dessin: "photo",
        titre: "Images, photo",
        mots: /photo(?!s? (de (la )?classe|scolaires?|individuelles?)\b)|\bimages?\b(?!s? (et des doc|sequentielle))|cinema|\bfilms?\b/,
      },
      { dessin: "oeuvre", titre: "Histoire des arts", mots: /histoires? (des arts|de l art)|\boeuvres? d art|\bmusee/ },
      { dessin: "theatre", titre: "Théâtre, spectacle", mots: /theatre|spectacle|marionnette|\bmime/ },
    ],
  },
  {
    type: "musique",
    dessin: "note",
    titre: "Éducation musicale",
    mots: /(sons et )?musique|musical|univers sonore|productions? sonores?/,
    domaines: [
      {
        dessin: "chant",
        titre: "Chant, chorale",
        mots: /\bchant(s|er|ons)?\b|chorale|\bvoix et repertoire|\brondes?\b(?<!tables? ronde)/,
      },
      {
        dessin: "ecoute",
        titre: "Écoute musicale",
        mots: /ecoute(r)? music|ecouter comparer|son ecoute|ecoute.*(musique|sonore|oeuvre(?! litteraire))|paysages? sonores?/,
      },
      {
        dessin: "instruments",
        titre: "Instruments, rythme",
        mots: /instrument|rythme|percussion|explorer et imaginer|explorer imaginer/,
      },
    ],
  },
  {
    type: "rituel",
    dessin: "rituels",
    titre: "Rituels",
    motsQuiCedent: /rituel|accueil|\bappel\b|regroupement/,
    domaines: [{ dessin: "date", titre: "La date", motsQuiCedent: /\b(la )?date\b|\bcalendriers?\b/ }],
  },
  {
    type: "pause",
    dessin: "toboggan",
    titre: "Récréation et pauses",
    mots: /recre|\bpause\b/,
    domaines: [
      { dessin: "repas", titre: "Repas", mots: /\bmidi\b(?<!apres midi)|\brepas\b|cantine|meridien/ },
      { dessin: "lune", titre: "Repos, sieste", mots: /sieste|\brepos\b/ },
    ],
  },
];

export { ARBRE_DES_MATIERES };

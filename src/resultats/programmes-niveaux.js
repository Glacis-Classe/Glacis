/* Résultats › banque des attendus, de la petite section au CM2.
   Complète la banque du CP (programme-cp.js) avec les autres niveaux. Objectifs d'apprentissage reformulés au plus
     près des textes officiels :
   - maternelle (PS = « avant 4 ans », MS = « à partir de 4 ans », GS = « à partir de 5 ans ») : langage et
     mathématiques, B.O. n° 41 du 31 octobre 2024 ; autres domaines, B.O. n° 19 du 7 mai 2026 ; vie affective et
     relationnelle, B.O. n° 6 du 6 février 2025 ;
   - CE1, CE2 : français et mathématiques (2024), sciences (B.O. n° 24 du 11 juin 2026), histoire-géographie et EPS
     (B.O. n° 22 du 28 mai 2026), langues vivantes (B.O. n° 12 du 19 mars 2026), EMC (2024), EVAR (2025), arts
     plastiques et éducation musicale (2020) ;
   - CM1, CM2 : français et mathématiques (B.O. n° 16 du 17 avril 2025), sciences (2026), histoire-géographie et EPS
     (2026), langues vivantes (2026), EMC (2024), EVAR (2025), arts (2020).
   Les textes de 2026 entrent en vigueur progressivement (CE1, CE2, CM2 : rentrée 2027). Chaque attendu a un
     identifiant stable (ex. « ce1-fr3 ») : ne pas réordonner une liste existante, ajouter à la fin.
   Couche : données (resultats/). Emploie programme-cp.js (les attendus du CP et l'index) et resultats-couleurs.js ;
     employé par resultats.js et resultats-saisie.js.
   Données : les attendus de la petite section au CM2 (RES_NIV, RES_NIV_NOM, PROG_TOUT), d'après
     build/banque-attendus/*.txt ; rien ne s'écrit.
   Accroches : declarerProgrammes(PROG_TOUT) ajoute les attendus à l'index PROG_PAR_ID au chargement ; chaque attendu
     du CP reçoit le niveau « CP ». */
import { declarerProgrammes, insererDisciplines, PROG_CP, renommerDiscipline, RES_DISC } from "./programme-cp.js";
import { COULEURS_DISCIPLINES } from "./resultats-couleurs.js";

/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** Les niveaux de la banque, de la petite section au CM2. */
const RES_NIV = ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2"];
/** Le nom complet de chaque niveau. @type {Record<string, string>} */
const RES_NIV_NOM = {
  PS: "Petite section",
  MS: "Moyenne section",
  GS: "Grande section",
  CP: "Cours préparatoire",
  CE1: "CE1",
  CE2: "CE2",
  CM1: "CM1",
  CM2: "CM2",
};
/* les deux matières des programmes de 2026 (au cours moyen, depuis toujours) et l'éducation à la vie affective */
insererDisciplines(
  [
    { k: "sciences", n: "Sciences et technologie", couleur: COULEURS_DISCIPLINES.sciences, classeur: "Sciences" },
    {
      k: "hg",
      n: "Histoire et géographie",
      couleur: COULEURS_DISCIPLINES.histoireGeographie,
      classeur: "Histoire-géographie",
    },
  ],
  { apres: "qlm" }
);
insererDisciplines([{ k: "evar", n: "Vie affective", couleur: COULEURS_DISCIPLINES.evar }], { avant: "autre" });
renommerDiscipline("anglais", "Langues vivantes");
/** Les attendus des autres niveaux : [niveau, [[discipline, domaine, [[id, texte], …]], …]].
 *  @type {Array<[string, Array<[string, string, Array<[string, string]>]>]>} */
const PROG_NIV_SRC = [
  [
    "PS",
    [
      [
        "francais",
        "Langage oral — Enrichir son vocabulaire",
        [
          ["ps-fr1", "Comprendre, mémoriser et réemployer les mots des corpus enseignés (2 par période)."],
          [
            "ps-fr2",
            "Comprendre et utiliser les mots de la vie familiale, de la classe, des relations avec les autres et des albums lus.",
          ],
          ["ps-fr3", "Reconnaitre et nommer un objet présenté sous différentes formes."],
          ["ps-fr4", "Organiser les mots en catégorie et en réseau."],
        ],
      ],
      [
        "francais",
        "Langage oral — Développer sa syntaxe",
        [
          ["ps-fr5", "Diversifier les pronoms employés."],
          ["ps-fr6", "Construire à l'oral un système de temps de plus en plus efficace."],
          ["ps-fr7", "Formuler des énoncés de plus en plus complexes."],
        ],
      ],
      [
        "francais",
        "Langage oral — Articuler distinctement",
        [
          ["ps-fr8", "Articuler distinctement les consonnes proches t/k, f/s, m/n."],
          ["ps-fr9", "Commencer à percevoir les distinctions entre des mots proches phonologiquement."],
        ],
      ],
      [
        "francais",
        "Langage oral — Produire des discours variés",
        [
          ["ps-fr10", "Entrer en communication verbale avec un adulte ou un autre élève."],
          ["ps-fr11", "Dire ce qu'on fait, ce qu'on a fait et, peu à peu, ce qu'on va faire."],
          ["ps-fr12", "Prendre part à l'oralisation d'un court texte mémorisé."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Sons de la langue",
        [
          ["ps-fr13", "Identifier les sons de la langue lors de situations d'écoute proposées par le professeur."],
          ["ps-fr14", "Identifier un mot donné à l'oral dans une phrase, dans un texte."],
          ["ps-fr15", "Discriminer et identifier des sons familiers, localiser leur source."],
          ["ps-fr16", "Comparer, apparier et reproduire les sons."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Syllabes et phonèmes",
        [
          ["ps-fr17", "Scander et frapper les syllabes d'un mot."],
          ["ps-fr18", "Dire des comptines courtes comprenant des phonèmes proches."],
        ],
      ],
      [
        "francais",
        "Principe alphabétique — Nom et son des lettres",
        [
          ["ps-fr19", "Reconnaitre et nommer certaines lettres de son prénom écrit en capitales."],
          ["ps-fr20", "Retrouver l'étiquette de son prénom parmi d'autres en prenant des indices sur les lettres."],
        ],
      ],
      [
        "francais",
        "Langage — Éveil à la diversité linguistique",
        [
          ["ps-fr21", "Écouter des chants, des comptines et des histoires en français et en langue étrangère."],
          ["ps-fr22", "Manifester son intérêt pour d'autres langues et prendre plaisir à répéter des sons, des mots."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Découvrir les supports de l'écrit",
        [
          ["ps-fr23", "Repérer les outils fonctionnels et reconnaitre quelques écrits utilisés en classe."],
          ["ps-fr24", "Associer un écrit connu à son utilisation."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Comprendre des textes lus",
        [
          ["ps-fr25", "Reconnaitre un personnage, le nommer et le situer dans les illustrations."],
          ["ps-fr26", "Comprendre des histoires dont les actions se rattachent à la vie quotidienne."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Geste d'écriture",
        [
          ["ps-fr27", "Guider son geste par le regard et prendre des repères sur le support pour tracer."],
          ["ps-fr28", "Tracer quelques formes de base : traits verticaux et horizontaux, points, boucles, cercles."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Premiers écrits",
        [
          ["ps-fr29", "Percevoir que l'écrit encode l'oral et que le dessin se distingue de l'écriture."],
          ["ps-fr30", "Tracer volontairement des signes en indiquant qu'on a écrit."],
        ],
      ],
      [
        "maths",
        "Découvrir les nombres — Quantités",
        [
          ["ps-ma1", "Comprendre qu'une quantité ne dépend ni de la nature ni de l'organisation des objets."],
          ["ps-ma2", "Comprendre que l'ajout d'un objet donne le nombre suivant dans la suite orale."],
          ["ps-ma3", "Dénombrer une collection et constituer une collection d'un cardinal donné (jusqu'à 3, voire 4)."],
          ["ps-ma4", "Comparer des quantités."],
          ["ps-ma5", "Composer et décomposer les nombres 2, 3, voire 4, et verbaliser ces décompositions."],
          ["ps-ma6", "Associer une quantité, le nom d'un nombre et une écriture chiffrée."],
          ["ps-ma7", "Connaitre la comptine numérique de un à six."],
        ],
      ],
      [
        "maths",
        "Résoudre des problèmes",
        [
          ["ps-ma8", "Rechercher le tout ou une partie dans un problème de parties-tout, avec du matériel."],
          ["ps-ma9", "Utiliser ses doigts pour compter, surcompter ou décompter."],
        ],
      ],
      [
        "maths",
        "Solides et formes planes",
        [
          ["ps-ma10", "Reconnaitre, trier et classer des objets selon leur forme."],
          ["ps-ma11", "Reproduire des assemblages de solides ou de formes planes."],
        ],
      ],
      [
        "maths",
        "Grandeurs — longueur, masse",
        [
          [
            "ps-ma12",
            "Reconnaitre un objet de même longueur qu'un objet donné ; comparer des objets selon leur longueur.",
          ],
        ],
      ],
      [
        "maths",
        "Motifs organisés",
        [["ps-ma13", "Mémoriser et reproduire à l'identique un motif répétitif très simple."]],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Chronologie",
        [
          ["ps-qm1", "Situer des moments de la journée les uns par rapport aux autres."],
          ["ps-qm2", "Ordonner entre eux des moments rituels vécus."],
          ["ps-qm3", "Comprendre et restituer le déroulement d'évènements quotidiens dans une histoire simple."],
          ["ps-qm4", "Commencer à planifier deux activités."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Durée",
        [
          ["ps-qm5", "Attendre avant d'obtenir ce que l'on souhaite ; repérer le début et la fin d'une activité."],
          ["ps-qm6", "Connaitre quelques mots qui font référence à la durée."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Expérience de l'espace",
        [
          ["ps-qm7", "Réaliser des constructions simples et orienter un objet ou une forme."],
          ["ps-qm8", "Orienter un livre ou un support d'écrit et feuilleter un album en l'orientant face à soi."],
          ["ps-qm9", "Réaliser un trajet, un parcours simple dans l'école."],
          ["ps-qm10", "Acquérir les premiers marqueurs spatiaux pour se repérer dans l'espace."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Représenter l'espace",
        [["ps-qm11", "Reproduire un parcours simple et restituer un déplacement par des représentations diverses."]],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Environnement proche",
        [["ps-qm12", "Explorer les lieux de l'école et leur associer des éléments caractéristiques."]],
      ],
      [
        "qlm",
        "Le vivant — Animaux et végétaux",
        [
          ["ps-qm13", "Décrire les caractéristiques générales des plantes et des animaux observés en classe."],
          ["ps-qm14", "Reconnaitre et nommer le mâle, la femelle, le jeune et l'adulte chez plusieurs espèces."],
          ["ps-qm15", "Prendre soin des élevages et des cultures."],
        ],
      ],
      [
        "qlm",
        "Le vivant — Corps humain et santé",
        [
          ["ps-qm16", "Nommer et représenter certaines parties du corps humain."],
          ["ps-qm17", "Découvrir les sens lors d'expériences sensorielles variées."],
          ["ps-qm18", "Appliquer quelques règles d'hygiène de vie avec l'aide de l'adulte."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — Objets et matériaux",
        [
          ["ps-qm19", "Reconnaitre et comparer des matériaux courants par les sens."],
          ["ps-qm20", "Repérer les transformations de matériaux par des actions à la main ou avec des outils."],
          ["ps-qm21", "Utiliser des objets en connaissant leur nom et leur fonction."],
          ["ps-qm22", "Réaliser une construction ou fabriquer un objet, librement ou pas à pas."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — États de la matière",
        [
          ["ps-qm23", "Explorer certaines caractéristiques des solides et des liquides."],
          ["ps-qm24", "Constater les effets d'un déplacement d'air."],
          ["ps-qm25", "Réaliser et observer des mélanges ; observer la fusion et la solidification de l'eau."],
        ],
      ],
      [
        "eps",
        "Se déplacer",
        [
          ["ps-ep1", "Manipuler et lancer des objets avec des intentions motrices différentes."],
          ["ps-ep2", "Courir de manière variée et coordonnée."],
          ["ps-ep3", "Sauter sans élan un obstacle."],
          [
            "ps-ep4",
            "Se situer dans un espace proche et connu en utilisant des indices présents dans l'environnement.",
          ],
        ],
      ],
      [
        "eps",
        "Construire des équilibres",
        [
          ["ps-ep5", "Développer de nouveaux équilibres par des modes de déplacement variés."],
          [
            "ps-ep6",
            "Développer de nouveaux équilibres dans des environnements de pratiques inhabituels et sécurisés.",
          ],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["ps-ep7", "Découvrir et explorer le mouvement comme vecteur d'expression."],
          ["ps-ep8", "Oser s'exprimer avec son corps seul et avec les autres en répondant à une consigne simple."],
          [
            "ps-ep9",
            "Observer pour produire et reproduire un ou plusieurs mouvements avec une intention d'expression.",
          ],
          [
            "ps-ep10",
            "Coordonner ses gestes et ses déplacements avec ceux des autres, lors de rondes et jeux chantés.",
          ],
          [
            "ps-ep11",
            "Évoluer dans l'espace sur de la musique ou sans musique au sein d'un petit groupe en variant les modes de déplacement.",
          ],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["ps-ep12", "Comprendre et s'approprier un rôle dans les formes de jeu les plus simples."],
          ["ps-ep13", "Explorer différents jeux moteurs vécus en interindividuel ou en collectif."],
          ["ps-ep14", "Éprouver le plaisir de jouer dans le respect des autres et des règles communes."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Dessiner",
        [["ps-ar1", "S'exercer au dessin, progressivement avec une intention de représentation."]],
      ],
      [
        "arts",
        "Arts visuels — Graphisme artistique",
        [["ps-ar2", "Explorer des gestes et les associer à des tracés ; repérer des motifs graphiques autour de soi."]],
      ],
      [
        "arts",
        "Arts visuels — Compositions planes ou en volume",
        [
          ["ps-ar3", "Explorer l'usage des outils et de différents médiums et observer leurs effets."],
          ["ps-ar4", "Réaliser individuellement ou collectivement une production plastique en volume."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Observer et transformer des images",
        [["ps-ar5", "Regarder avec attention et identifier des éléments visuels d'une illustration."]],
      ],
      [
        "arts",
        "Univers sonores — Voix et répertoire",
        [
          ["ps-ar6", "Dépasser les usages courants de la voix et chanter en se faisant comprendre."],
          ["ps-ar7", "Dire ou chanter au moins cinq comptines."],
        ],
      ],
      [
        "arts",
        "Univers sonores — Instruments et corps",
        [["ps-ar8", "Explorer les possibilités sonores et expressives de son corps, d'objets et d'instruments."]],
      ],
      [
        "arts",
        "Univers sonores — Affiner son écoute",
        [["ps-ar9", "Développer une posture d'écoute et traduire la musique entendue en mouvements."]],
      ],
      [
        "arts",
        "Spectacle vivant",
        [
          ["ps-ar10", "Découvrir l'expression des émotions par le corps, des rôles simples et le jeu collectif."],
          ["ps-ar11", "Découvrir des œuvres adaptées et l'espace scénique."],
        ],
      ],
      ["evar", "Se connaitre, vivre et grandir avec son corps", [["ps-va1", "Connaitre son corps."]]],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [["ps-va2", "Comprendre ce qu'est l'intimité ; exprimer son accord ou son refus et respecter un refus."]],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [["ps-va3", "Comprendre l'égalité entre les filles et les garçons et la liberté d'être soi-même."]],
      ],
    ],
  ],
  [
    "MS",
    [
      [
        "francais",
        "Langage oral — Enrichir son vocabulaire",
        [
          ["ms-fr1", "Comprendre, mémoriser et réemployer les mots des corpus enseignés (2 par période)."],
          ["ms-fr2", "Comprendre et utiliser les mots pour décrire son environnement immédiat."],
          [
            "ms-fr3",
            "Comprendre et utiliser les mots des projets, des domaines travaillés et des histoires entendues.",
          ],
          ["ms-fr4", "Organiser les mots en catégorie et en réseau."],
        ],
      ],
      [
        "francais",
        "Langage oral — Développer sa syntaxe",
        [
          ["ms-fr5", "Diversifier les pronoms employés."],
          ["ms-fr6", "Construire à l'oral un système de temps de plus en plus efficace."],
          ["ms-fr7", "Formuler des énoncés de plus en plus complexes."],
        ],
      ],
      [
        "francais",
        "Langage oral — Articuler distinctement",
        [
          ["ms-fr8", "Distinguer et produire correctement les nasales é/in, a/an, o/on."],
          ["ms-fr9", "Articuler distinctement les consonnes proches f/v, s/z, p/b, t/d, k/g."],
        ],
      ],
      [
        "francais",
        "Langage oral — Produire des discours variés",
        [
          ["ms-fr10", "Dire ce qu'on va faire, comment on a fait ou comment on va faire."],
          ["ms-fr11", "Oraliser un court texte mémorisé."],
          ["ms-fr12", "Participer à des échanges en restant dans le propos."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Sons de la langue",
        [
          ["ms-fr13", "Entendre et discriminer des phonèmes."],
          ["ms-fr14", "Discriminer et identifier les sons de la langue et les localiser dans une suite."],
          ["ms-fr15", "Reproduire des sons (onomatopées) et des intonations."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Syllabes et phonèmes",
        [
          ["ms-fr16", "Scander les syllabes d'un mot."],
          ["ms-fr17", "Manipuler les syllabes d'un mot (ajout, suppression, permutation, fusion, substitution)."],
          ["ms-fr18", "Dénombrer les syllabes de mots familiers et classer les mots selon leur nombre de syllabes."],
        ],
      ],
      [
        "francais",
        "Principe alphabétique — Nom et son des lettres",
        [
          ["ms-fr19", "Nommer les lettres de son prénom et quelques lettres de mots connus."],
          ["ms-fr20", "Connaitre la correspondance entre capitales, scriptes minuscules et cursives minuscules."],
          ["ms-fr21", "Épeler son prénom ou un mot connu ; composer un mot connu en respectant l'ordre des lettres."],
          ["ms-fr22", "Donner la valeur sonore de quelques lettres (les voyelles) de mots simples connus."],
        ],
      ],
      [
        "francais",
        "Langage — Éveil à la diversité linguistique",
        [
          ["ms-fr23", "Participer à des jeux et mémoriser des chants et comptines dans une autre langue."],
          ["ms-fr24", "Distinguer des sons nouveaux en les comparant avec des sons du français."],
          ["ms-fr25", "Mémoriser quelques mots, consignes et tournures pour saluer et se présenter."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Découvrir les supports de l'écrit",
        [
          ["ms-fr26", "Reconnaitre, nommer et identifier la fonction de différents écrits de la vie courante."],
          ["ms-fr27", "Prendre conscience de la notion de destinataire d'un écrit."],
          ["ms-fr28", "Utiliser quotidiennement des outils fonctionnels pour se repérer, s'organiser, ranger."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Comprendre des textes lus",
        [
          ["ms-fr29", "Identifier et décrire le personnage principal et les personnages secondaires."],
          ["ms-fr30", "Comprendre des histoires à structure répétitive et commencer à comprendre l'implicite."],
          ["ms-fr31", "Raconter, à l'aide d'un support, une histoire entendue plusieurs fois."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Geste d'écriture",
        [
          ["ms-fr32", "Adopter une posture et une préhension correctes du crayon."],
          ["ms-fr33", "Tracer des lettres capitales et copier son prénom en capitales."],
          ["ms-fr34", "S'initier aux tracés de l'écriture cursive ; aller de gauche à droite sur le support."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Premiers écrits",
        [
          ["ms-fr35", "Comprendre que l'écrit code des sons et qu'il se lit de gauche à droite et de haut en bas."],
          ["ms-fr36", "Proposer le contenu d'un court message lors d'une dictée à l'adulte."],
          ["ms-fr37", "S'engager dans des essais d'écriture en cherchant des modèles parmi les outils de la classe."],
          ["ms-fr38", "Écrire un mot transparent avec l'appui d'un modèle."],
        ],
      ],
      [
        "maths",
        "Découvrir les nombres — Quantités",
        [
          ["ms-ma1", "Parcourir une collection en passant une et une seule fois par chaque élément."],
          ["ms-ma2", "Dénombrer une collection et constituer une collection d'un cardinal donné (jusqu'à 6)."],
          ["ms-ma3", "Comparer des quantités."],
          ["ms-ma4", "Composer et décomposer les nombres jusqu'à six et verbaliser ces décompositions."],
          ["ms-ma5", "Associer une quantité, le nom d'un nombre et son écriture ; écrire en chiffres de un à six."],
          ["ms-ma6", "Connaitre la comptine numérique de un à douze."],
        ],
      ],
      [
        "maths",
        "Découvrir les nombres — Rang et position",
        [
          ["ms-ma7", "Comprendre la notion de rang et déterminer l'effet d'un déplacement sur une position."],
          ["ms-ma8", "Se familiariser avec le début de la bande numérique."],
        ],
      ],
      [
        "maths",
        "Résoudre des problèmes",
        [
          ["ms-ma9", "Rechercher le tout ou une partie dans un problème de parties-tout."],
          ["ms-ma10", "Aborder des problèmes de groupement, de partage équitable et de déplacement."],
        ],
      ],
      [
        "maths",
        "Solides et formes planes",
        [
          [
            "ms-ma11",
            "Reconnaitre et classer des solides (cube, boule, pyramide, cylindre) et des formes (triangle, carré, disque).",
          ],
          ["ms-ma12", "Reproduire des assemblages de solides ou de formes planes (cinq éléments au plus)."],
        ],
      ],
      [
        "maths",
        "Grandeurs — longueur, masse",
        [
          ["ms-ma13", "Comparer directement, classer et ordonner des objets rectilignes selon leur longueur."],
          ["ms-ma14", "Comparer les masses de deux objets."],
        ],
      ],
      [
        "maths",
        "Motifs organisés",
        [
          ["ms-ma15", "Reconnaitre un motif répétitif à ses régularités et le décrire oralement."],
          ["ms-ma16", "Prolonger l'amorce d'un motif répétitif et verbaliser la règle utilisée."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Chronologie",
        [
          ["ms-qm1", "Restituer la chronologie des actions majeures d'une histoire simple."],
          ["ms-qm2", "Relater une action ou une procédure avec de premiers connecteurs temporels."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Durée",
        [
          ["ms-qm3", "Percevoir que certaines durées sont stables."],
          ["ms-qm4", "Enrichir le répertoire de mots qui font référence à la durée."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Expérience de l'espace",
        [
          ["ms-qm5", "Réaliser des constructions à partir d'une contrainte."],
          ["ms-qm6", "Situer des objets entre eux, par rapport à soi ; se situer par rapport aux autres."],
          ["ms-qm7", "Orienter et utiliser correctement une feuille de papier."],
          ["ms-qm8", "Employer les marqueurs spatiaux acquis et en acquérir de nouveaux."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Représenter l'espace",
        [
          ["ms-qm9", "Représenter un espace connu et un déplacement."],
          ["ms-qm10", "Restituer oralement un déplacement à partir d'une représentation."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Environnement proche",
        [
          [
            "ms-qm11",
            "Caractériser l'environnement extérieur proche de l'école ; découvrir des espaces moins familiers.",
          ],
        ],
      ],
      [
        "qlm",
        "Le vivant — Animaux et végétaux",
        [
          ["ms-qm12", "Repérer une ou plusieurs étapes du cycle de vie d'animaux et de plantes."],
          ["ms-qm13", "Identifier les besoins essentiels de quelques animaux et végétaux."],
          ["ms-qm14", "Observer et nommer le mode de déplacement d'animaux selon leur milieu de vie."],
          ["ms-qm15", "Respecter le vivant sous toutes ses formes."],
        ],
      ],
      [
        "qlm",
        "Le vivant — Corps humain et santé",
        [
          ["ms-qm16", "Identifier et nommer les parties du corps et les organes des sens."],
          ["ms-qm17", "Observer les changements liés à la croissance."],
          ["ms-qm18", "Connaitre quelques règles d'hygiène corporelle et de propreté."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — Objets et matériaux",
        [
          ["ms-qm19", "Différencier les matériaux selon leurs propriétés, et un objet du matériau qui le constitue."],
          ["ms-qm20", "Choisir et utiliser des outils adaptés à une action technique."],
          ["ms-qm21", "Réaliser une construction ou fabriquer un objet à partir d'un modèle."],
          ["ms-qm22", "Reproduire des gestes respectueux de l'environnement."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — États de la matière",
        [
          ["ms-qm23", "Identifier une condition favorable à la fusion de la glace."],
          ["ms-qm24", "Mettre en évidence la présence d'air en le mettant en mouvement."],
          ["ms-qm25", "Distinguer les solides qui se dissolvent dans l'eau de ceux qui ne s'y dissolvent pas."],
        ],
      ],
      [
        "eps",
        "Se déplacer",
        [
          ["ms-ep1", "Lancer loin de manière coordonnée."],
          ["ms-ep2", "Courir vite en ligne droite sur une distance ou une durée courte."],
          ["ms-ep3", "Sauter sans élan plusieurs obstacles."],
          ["ms-ep4", "Se situer dans un espace élargi et connu grâce à des indices prélevés dans l'environnement."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres",
        [
          [
            "ms-ep5",
            "Développer de nouveaux équilibres par des déplacements impliquant une perte de repères habituels.",
          ],
          ["ms-ep6", "Comprendre l'intérêt des règles de sécurité dans des activités et environnements inhabituels."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["ms-ep7", "Découvrir et explorer le geste dansé."],
          ["ms-ep8", "Découvrir l'espace scénique."],
          ["ms-ep9", "Développer une posture de spectateur et de spectatrice actifs."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["ms-ep10", "Jouer en coopérant."],
          ["ms-ep11", "Jouer en exerçant des rôles différents : attaquant, attaquante et défenseur, défenseuse."],
          ["ms-ep12", "Coopérer dans le respect des autres et des règles communes."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Dessiner",
        [
          ["ms-ar1", "Expérimenter la diversité des outils, supports et matériaux et faire des choix."],
          ["ms-ar2", "S'exercer au dessin avec une intention de représentation."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Graphisme artistique",
        [["ms-ar3", "Exercer sa motricité fine ; reproduire et créer des motifs de plus en plus élaborés."]],
      ],
      [
        "arts",
        "Arts visuels — Compositions planes ou en volume",
        [
          ["ms-ar4", "S'approprier les constituants plastiques (couleurs, formes, matières, rythmes)."],
          ["ms-ar5", "Réaliser une composition en deux ou trois dimensions selon un projet."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Observer et transformer des images",
        [["ms-ar6", "Différencier image fixe et image animée ; fabriquer des images à partir d'images existantes."]],
      ],
      [
        "arts",
        "Univers sonores — Voix et répertoire",
        [
          ["ms-ar7", "Explorer la richesse de sa voix et chanter en exprimant une émotion."],
          ["ms-ar8", "Dire ou chanter au moins huit comptines ou chants."],
        ],
      ],
      [
        "arts",
        "Univers sonores — Instruments et corps",
        [["ms-ar9", "Produire des sons en adaptant son geste à une consigne ; reproduire un rythme simple."]],
      ],
      [
        "arts",
        "Univers sonores — Affiner son écoute",
        [["ms-ar10", "Exprimer ses émotions après une écoute ; découvrir au moins deux œuvres patrimoniales."]],
      ],
      [
        "arts",
        "Spectacle vivant",
        [
          [
            "ms-ar11",
            "Se familiariser avec l'expression des émotions par le corps et la voix et avec des rôles simples.",
          ],
          ["ms-ar12", "Se familiariser avec l'espace scénique et rencontrer des artistes."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [["ms-va1", "Connaitre son corps et identifier des émotions."]],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [["ms-va2", "Identifier une personne de confiance (adulte, enfant) et apprendre à faire appel à elle."]],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [["ms-va3", "Vivre l'égalité filles-garçons ; découvrir et respecter les différentes structures familiales."]],
      ],
    ],
  ],
  [
    "GS",
    [
      [
        "francais",
        "Langage oral — Enrichir son vocabulaire",
        [
          ["gs-fr1", "Comprendre, mémoriser et réemployer les mots des corpus enseignés (3 par période)."],
          [
            "gs-fr2",
            "Comprendre et utiliser les mots des émotions, des sentiments et des états mentaux des personnages.",
          ],
          ["gs-fr3", "Comprendre et utiliser les mots proches phonétiquement et ceux utiles aux apprentissages du CP."],
          ["gs-fr4", "Organiser les mots en catégorie et en réseau."],
        ],
      ],
      [
        "francais",
        "Langage oral — Développer sa syntaxe",
        [
          ["gs-fr5", "Diversifier les pronoms employés."],
          ["gs-fr6", "Construire à l'oral un système de temps de plus en plus efficace."],
          ["gs-fr7", "Formuler des énoncés de plus en plus complexes."],
        ],
      ],
      [
        "francais",
        "Langage oral — Articuler distinctement",
        [
          ["gs-fr8", "Prononcer correctement les consonnes proches ch/s, ch/j, ch/z."],
          ["gs-fr9", "Prononcer correctement les groupes de consonnes br, cr, bl, pl, sl."],
        ],
      ],
      [
        "francais",
        "Langage oral — Produire des discours variés",
        [
          ["gs-fr10", "Décrire une action ou une activité menée par un autre élève."],
          ["gs-fr11", "Se faire comprendre d'un adulte qui ne connait rien à la situation évoquée."],
          ["gs-fr12", "Participer à une conversation et reformuler son propos s'il n'a pas été compris."],
          ["gs-fr13", "Émettre une hypothèse."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Sons de la langue",
        [
          ["gs-fr14", "Augmenter sa mémoire auditive et sa capacité de concentration."],
          ["gs-fr15", "Discriminer, identifier, localiser dans une suite et mémoriser les sons de la langue."],
          ["gs-fr16", "Différencier les sons proches on/en/un."],
        ],
      ],
      [
        "francais",
        "Conscience phonologique — Syllabes et phonèmes",
        [
          ["gs-fr17", "Supprimer, ajouter, remplacer, inverser, fusionner les syllabes d'un mot."],
          ["gs-fr18", "Repérer et produire des rimes et des assonances."],
          ["gs-fr19", "Entendre, discriminer et manipuler des phonèmes."],
        ],
      ],
      [
        "francais",
        "Principe alphabétique — Nom et son des lettres",
        [
          ["gs-fr20", "Connaitre le nom des lettres de l'alphabet et leurs différentes graphies."],
          ["gs-fr21", "Distinguer des lettres visuellement proches (b/d, c/e/o, p/q)."],
          [
            "gs-fr22",
            "Reconnaitre et nommer toutes les lettres d'un mot écrit dans les trois graphies ; épeler un mot connu.",
          ],
          ["gs-fr23", "Connaitre la valeur sonore des lettres de l'alphabet, hormis les occlusives."],
          ["gs-fr24", "Discriminer des mots auditivement proches."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Découvrir les supports de l'écrit",
        [
          [
            "gs-fr25",
            "Différencier les types d'écrits et associer un écrit à un projet d'écriture ou de communication.",
          ],
          ["gs-fr26", "Repérer la structure et l'organisation des écrits fréquemment utilisés en classe."],
          ["gs-fr27", "Utiliser le vocabulaire approprié pour parler des écrits."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Comprendre des textes lus",
        [
          ["gs-fr28", "Construire les caractéristiques des personnages archétypaux."],
          ["gs-fr29", "Comprendre les émotions, intentions et motivations des personnages."],
          ["gs-fr30", "Établir un lien entre la lecture effectuée et sa propre expérience."],
          ["gs-fr31", "Raconter une histoire connue, dans son intégralité et sans support."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Geste d'écriture",
        [
          ["gs-fr32", "Tenir correctement son stylo et coordonner les articulations qui le guident."],
          ["gs-fr33", "Tracer des lettres en écriture cursive et travailler leur ligature."],
          ["gs-fr34", "Écrire son prénom en cursive sans modèle."],
          ["gs-fr35", "Écrire en cursive un mot orthographiquement transparent, avec ou sans modèle."],
        ],
      ],
      [
        "francais",
        "Langage écrit — Premiers écrits",
        [
          ["gs-fr36", "Segmenter l'oral en mots, les mots en syllabes, quelques syllabes en phonèmes."],
          ["gs-fr37", "Reformuler son propos pour dicter à l'adulte un message syntaxiquement correct."],
          ["gs-fr38", "Réinvestir ses connaissances du principe alphabétique pour produire un écrit."],
          ["gs-fr39", "Mémoriser l'écriture de mots transparents ou de syllabes pour les réutiliser."],
          ["gs-fr40", "Comprendre qu'il existe une norme pour écrire (ponctuation, majuscules, mise en page)."],
          ["gs-fr41", "Proposer l'écriture d'un mot transparent et expliciter la stratégie utilisée."],
        ],
      ],
      [
        "maths",
        "Découvrir les nombres — Quantités",
        [
          [
            "gs-ma1",
            "Dénombrer une collection et constituer une collection d'un cardinal donné (jusqu'à 10, voire au-delà).",
          ],
          ["gs-ma2", "Comparer des quantités."],
          ["gs-ma3", "Composer et décomposer les nombres jusqu'à dix et verbaliser ces décompositions."],
          ["gs-ma4", "Surcompter : compter de un en un à partir d'un nombre donné."],
          ["gs-ma5", "Associer une quantité, le nom d'un nombre et son écriture ; écrire en chiffres de un à dix."],
          ["gs-ma6", "Connaitre et utiliser la comptine numérique jusqu'à trente."],
        ],
      ],
      [
        "maths",
        "Découvrir les nombres — Rang et position",
        [
          ["gs-ma7", "Comprendre la notion de rang d'un objet et l'effet d'un déplacement sur une position."],
          ["gs-ma8", "Relier un ajout à un avancement et un retrait à un recul."],
          ["gs-ma9", "Construire la bande numérique jusqu'à dix."],
        ],
      ],
      [
        "maths",
        "Résoudre des problèmes",
        [
          ["gs-ma10", "Déterminer le tout ou une partie dans un problème de parties-tout (deux puis trois parties)."],
          ["gs-ma11", "Déterminer la quantité ajoutée ou retirée à partir des quantités initiale et finale."],
          ["gs-ma12", "Déterminer une position finale ou initiale sur une piste ou la bande numérique."],
          ["gs-ma13", "Déterminer un cardinal à partir d'une autre collection et de l'écart entre les deux."],
          ["gs-ma14", "Résoudre des problèmes de groupement et de partage équitable (éventuellement avec reste)."],
          ["gs-ma15", "Utiliser une représentation sur papier du problème à résoudre."],
        ],
      ],
      [
        "maths",
        "Solides et formes planes",
        [
          ["gs-ma16", "Décrire quelques solides simples (cube, pavé, boule, pyramide, cylindre, cône)."],
          [
            "gs-ma17",
            "Reconnaitre, trier, classer, décrire et nommer des formes planes (carré, rectangle, triangle, disque).",
          ],
          ["gs-ma18", "Reproduire des assemblages de solides et de formes planes."],
          ["gs-ma19", "S'approprier la règle comme outil de tracé."],
        ],
      ],
      [
        "maths",
        "Grandeurs — longueur, masse",
        [
          ["gs-ma20", "Comparer indirectement des longueurs et ordonner jusqu'à cinq objets rectilignes."],
          ["gs-ma21", "Produire un objet rectiligne de même longueur qu'un objet donné."],
          ["gs-ma22", "Ordonner les masses de trois objets ; reconnaitre l'égalité de deux masses."],
        ],
      ],
      [
        "maths",
        "Motifs organisés",
        [
          ["gs-ma23", "Repérer et décrire la structure d'un motif répétitif ou évolutif."],
          ["gs-ma24", "Créer des motifs de différentes natures."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Chronologie",
        [
          ["gs-qm1", "Repérer et ordonner les étapes d'un processus ou d'un évènement vécu."],
          ["gs-qm2", "Ordonner des évènements passés de l'année scolaire les uns par rapport aux autres."],
          ["gs-qm3", "Relater des évènements en indiquant succession, antériorité, postériorité et simultanéité."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans le temps — Durée",
        [
          ["gs-qm4", "Utiliser les repères donnés pour organiser son activité dans un temps imparti."],
          ["gs-qm5", "Comparer des durées."],
          ["gs-qm6", "Comprendre qu'il existe un temps long, un passé antérieur à notre propre vie."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Expérience de l'espace",
        [
          ["gs-qm7", "Réaliser des assemblages complexes ; reproduire puzzles, pavages, tangrams."],
          ["gs-qm8", "Situer des objets dans un ensemble ordonné et par rapport à soi ; distinguer gauche et droite."],
          ["gs-qm9", "Réaliser un trajet dans un environnement connu, à partir de sa représentation."],
          ["gs-qm10", "Utiliser une page en respectant les normes d'écriture."],
          ["gs-qm11", "Reconnaitre quelques espaces géographiques sur un planisphère ; distinguer la mer et la terre."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Représenter l'espace",
        [
          ["gs-qm12", "Reproduire un parcours sur une représentation plane ; représenter un déplacement."],
          ["gs-qm13", "Représenter l'environnement proche et divers éléments sur un plan."],
          ["gs-qm14", "Coder un déplacement à l'aide de flèches sur un tableau à cases."],
        ],
      ],
      [
        "qlm",
        "Se repérer dans l'espace — Environnement proche",
        [
          ["gs-qm15", "Reconnaitre les espaces proches de l'école et leurs usages ; observer l'habitat."],
          ["gs-qm16", "Reconnaitre des espaces moins familiers (ville, campagne, mer, montagne)."],
        ],
      ],
      [
        "qlm",
        "Le vivant — Animaux et végétaux",
        [
          ["gs-qm17", "Identifier des caractéristiques morphologiques propres à un groupe végétal ou animal."],
          ["gs-qm18", "Reconnaitre les étapes de la vie d'un animal ou d'une plante et décrire leurs besoins."],
          ["gs-qm19", "Participer à une action collective de préservation de la biodiversité près de l'école."],
        ],
      ],
      [
        "qlm",
        "Le vivant — Corps humain et santé",
        [
          [
            "gs-qm20",
            "Identifier quelques articulations et la segmentation des membres ; représenter un corps en mouvement.",
          ],
          ["gs-qm21", "Connaitre quelques étapes de la vie d'un enfant jusqu'à six ans."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — Objets et matériaux",
        [
          ["gs-qm22", "Associer une solution technique à une fonction et fabriquer un objet répondant à un besoin."],
          ["gs-qm23", "Explorer la flottabilité d'objets pleins faits d'une même matière."],
          ["gs-qm24", "Construire en suivant une fiche technique ; élaborer une suite d'instructions simple."],
          ["gs-qm25", "Identifier et prévenir les risques liés à certains objets."],
        ],
      ],
      [
        "qlm",
        "Matière et objets — États de la matière",
        [
          ["gs-qm26", "Identifier et nommer l'état de l'eau dans différentes situations."],
          ["gs-qm27", "Identifier la présence de l'air lorsqu'elle est perceptible par les sens."],
          ["gs-qm28", "Commencer à agir de manière autonome pour respecter l'environnement."],
        ],
      ],
      [
        "eps",
        "Se déplacer",
        [
          ["gs-ep1", "Lancer loin et avec précision différents objets."],
          ["gs-ep2", "Courir de plus en plus longtemps sans s'arrêter."],
          ["gs-ep3", "Courir vite et franchir un obstacle sur une distance courte."],
          ["gs-ep4", "Coordonner ses actions et ses déplacements pour lancer et pour sauter haut ou loin."],
          ["gs-ep5", "Se situer dans un milieu moins connu grâce à des indices prélevés dans l'environnement."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres",
        [
          ["gs-ep6", "Construire de nouveaux équilibres par des déplacements impliquant une combinaison d'actions."],
          ["gs-ep7", "Explorer le milieu aquatique et développer une nouvelle locomotion dans l'eau."],
          ["gs-ep8", "Respecter les règles de sécurité pour soi et pour les autres."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          [
            "gs-ep9",
            "Enrichir le geste dansé par de nouvelles coordinations motrices, issues également des arts du cirque.",
          ],
          [
            "gs-ep10",
            "Explorer l'ensemble de l'espace scénique en variant les inducteurs (objets, mondes sonores, modes de déplacements, etc.) pour créer des effets.",
          ],
          [
            "gs-ep11",
            "Danser, seul ou à plusieurs, en créant et en reproduisant un ou plusieurs gestes et déplacements.",
          ],
          ["gs-ep12", "Adopter une posture de spectateur et de spectatrice actifs."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["gs-ep13", "Élaborer seul ou à plusieurs des stratégies pour gagner un jeu."],
          [
            "gs-ep14",
            "Jouer en exerçant des rôles différents : attaquant, attaquante, défenseur, défenseuse et arbitre.",
          ],
          [
            "gs-ep15",
            "Éprouver le plaisir de coopérer et de s'opposer dans le respect des autres et des règles communes.",
          ],
        ],
      ],
      [
        "arts",
        "Arts visuels — Dessiner",
        [
          ["gs-ar1", "Dessiner pour représenter sur la base d'un modèle, un personnage ou un évènement fictif."],
          ["gs-ar2", "Participer à une œuvre collective et utiliser le vocabulaire du dessin."],
        ],
      ],
      [
        "arts",
        "Arts visuels — Graphisme artistique",
        [["gs-ar3", "Transformer des motifs, créer de nouveaux motifs et composer avec plusieurs contraintes."]],
      ],
      [
        "arts",
        "Arts visuels — Compositions planes ou en volume",
        [["gs-ar4", "Réaliser des compositions en choisissant et combinant matériaux, techniques et procédés."]],
      ],
      [
        "arts",
        "Arts visuels — Observer et transformer des images",
        [
          ["gs-ar5", "Différencier des types d'images (portrait, paysage, nature morte)."],
          ["gs-ar6", "Décrire la composition d'une œuvre et nommer les éléments esthétiques d'une illustration."],
        ],
      ],
      [
        "arts",
        "Univers sonores — Voix et répertoire",
        [
          ["gs-ar7", "Développer son inventivité vocale et trouver sa place dans un collectif chantant."],
          ["gs-ar8", "Dire ou chanter au moins dix comptines ou chants, dont certains de mémoire devant les autres."],
        ],
      ],
      [
        "arts",
        "Univers sonores — Instruments et corps",
        [
          [
            "gs-ar9",
            "Explorer le lien entre le son et le geste ; créer un paysage sonore ou une production collective.",
          ],
        ],
      ],
      [
        "arts",
        "Univers sonores — Affiner son écoute",
        [["gs-ar10", "Repérer des éléments musicaux significatifs ; connaitre au moins trois œuvres patrimoniales."]],
      ],
      [
        "arts",
        "Spectacle vivant",
        [
          [
            "gs-ar11",
            "Explorer des enchainements d'émotions par le corps et la voix et le jeu dans une mise en scène.",
          ],
          ["gs-ar12", "Explorer l'espace scénique et des œuvres adaptées ; rencontrer des artistes."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [["gs-va1", "Connaitre son corps, ses sensations et ses émotions."]],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [["gs-va2", "Identifier différents types de sentiments dans sa relation à l'autre."]],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          [
            "gs-va3",
            "Découvrir ressemblances et différences, respecter les autres dans leur différence et être respecté.",
          ],
        ],
      ],
    ],
  ],
  [
    "CP",
    [
      [
        "arts",
        "Arts plastiques",
        [
          ["cp-ar1", "Réaliser et donner à voir, seul ou à plusieurs, des productions plastiques de natures diverses."],
          ["cp-ar2", "Proposer des réponses inventives dans un projet individuel ou collectif."],
          ["cp-ar3", "Coopérer dans un projet artistique."],
          ["cp-ar4", "S'exprimer sur sa production, celle de ses pairs et sur l'art ; comparer quelques œuvres d'art."],
        ],
      ],
      [
        "arts",
        "Éducation musicale",
        [
          ["cp-ar5", "Chanter une mélodie simple avec une intonation juste ; interpréter un chant avec expressivité."],
          ["cp-ar6", "Décrire et comparer des éléments sonores ; comparer des musiques (ressemblances, différences)."],
          [
            "cp-ar7",
            "Imaginer des représentations graphiques ou corporelles de la musique ; inventer une organisation sonore simple.",
          ],
          ["cp-ar8", "Exprimer ses émotions et ses préférences ; écouter et respecter l'avis des autres."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [
          ["cp-va1", "Nommer les parties du corps, dont les parties intimes, avec un vocabulaire scientifique précis."],
          [
            "cp-va2",
            "Définir ce qu'est son intimité et celle des autres ; comprendre que chacun a droit au respect de son intimité.",
          ],
          ["cp-va3", "Savoir comment réagir si quelqu'un ne respecte pas son intimité."],
        ],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [
          ["cp-va4", "Comprendre, identifier et nommer ses sentiments et ses émotions, et savoir les gérer."],
          ["cp-va5", "Exprimer ses sentiments et ses émotions de façon appropriée."],
          ["cp-va6", "Résoudre des conflits de façon constructive."],
        ],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          ["cp-va7", "Identifier différents liens familiaux et la diversité des structures familiales."],
          ["cp-va8", "Respecter la diversité des structures familiales."],
        ],
      ],
    ],
  ],
  [
    "CE1",
    [
      [
        "francais",
        "Lecture — Identifier les mots",
        [
          ["ce1-fr1", "Automatiser le décodage des correspondances graphophonémiques (CGP) apprises au CP."],
          ["ce1-fr2", "Décoder toutes les CGP, y compris les plus complexes (fin d'année)."],
          [
            "ce1-fr3",
            "Avoir mémorisé l'ensemble des CGP dans tous les types d'écriture, en particulier celles des sons proches.",
          ],
          [
            "ce1-fr4",
            "Identifier directement l'ensemble des mots courants et déchiffrer avec exactitude les mots nouveaux.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Lire à voix haute",
        [
          [
            "ce1-fr5",
            "Lire un texte adapté à son niveau de lecture avec une vitesse de 70 mots par minute (fin d'année).",
          ],
          [
            "ce1-fr6",
            "Lire des textes narratifs, documentaires et prescriptifs en respectant la ponctuation et les groupes de souffle.",
          ],
          ["ce1-fr7", "Lire de manière expressive."],
        ],
      ],
      [
        "francais",
        "Lecture — Comprendre un texte",
        [
          [
            "ce1-fr8",
            "Dégager le sens global d'un texte lu de façon autonome, à la suite d'une séance dédiée à la compréhension.",
          ],
          ["ce1-fr9", "Développer des stratégies pour élucider le sens des mots et des expressions inconnus."],
          [
            "ce1-fr10",
            "Se repérer dans la chaine anaphorique et s'appuyer sur le sens du texte pour résoudre des ambigüités.",
          ],
          ["ce1-fr11", "Comprendre ce qui est implicite dans le texte (inférences) dans des cas simples."],
          ["ce1-fr12", "Justifier ses réponses par un retour au texte."],
          [
            "ce1-fr13",
            "Lire et comprendre en autonomie un texte narratif, informatif ou prescriptif d'une quinzaine de lignes.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Devenir lecteur",
        [
          [
            "ce1-fr14",
            "Lire 5 à 10 œuvres complètes et variées issues du patrimoine et de la littérature de jeunesse.",
          ],
          ["ce1-fr15", "Se familiariser aux différents genres et types de textes."],
          [
            "ce1-fr16",
            "Faire preuve d'initiative dans ses lectures personnelles en empruntant des livres selon ses gouts.",
          ],
          [
            "ce1-fr17",
            "Relier ses lectures à son expérience personnelle et établir des liens entre ses lectures (mise en réseau).",
          ],
        ],
      ],
      [
        "francais",
        "Écriture — Écriture cursive",
        [
          [
            "ce1-fr18",
            "Mémoriser le tracé normé de toutes les lettres minuscules et les transcrire de la scripte à la cursive.",
          ],
          [
            "ce1-fr19",
            "Reconnaitre les lettres dans les quatre écritures (minuscules et majuscules, scripte et cursive).",
          ],
          ["ce1-fr20", "Apprendre le tracé normé des lettres majuscules cursives par familles de gestes."],
        ],
      ],
      [
        "francais",
        "Écriture — Encoder, écrire sous dictée",
        [
          ["ce1-fr21", "Orthographier correctement les mots fréquents, réguliers puis irréguliers."],
          [
            "ce1-fr22",
            "Réaliser les accords en genre et en nombre dans le groupe nominal et la marque du pluriel des verbes (-nt).",
          ],
        ],
      ],
      [
        "francais",
        "Écriture — Copier",
        [
          ["ce1-fr23", "Automatiser le geste d'écriture cursive par la copie de textes en temps limité."],
          ["ce1-fr24", "Acquérir des stratégies de copie et en mesurer l'efficacité."],
          [
            "ce1-fr25",
            "Copier quatre à cinq phrases courtes (fin de période 1), puis cinq ou six lignes sans erreur (période 3).",
          ],
          [
            "ce1-fr26",
            "Recopier sans effort une dizaine de lignes en respectant la ponctuation et la mise en page (fin d'année).",
          ],
        ],
      ],
      [
        "francais",
        "Écriture — Produire des écrits",
        [
          [
            "ce1-fr27",
            "Rédiger une phrase simple à partir d'une phrase prototypique, en changeant un puis plusieurs mots.",
          ],
          ["ce1-fr28", "Écrire un texte court de une à trois phrases (dès la période 1)."],
          ["ce1-fr29", "Insérer des connecteurs pour rendre cohérent l'enchainement de plusieurs phrases."],
          ["ce1-fr30", "Retravailler un texte en fonction d'une ou deux contraintes d'écriture."],
          [
            "ce1-fr31",
            "Continuer à acquérir une méthodologie de production écrite : planification, mise en mots, révision.",
          ],
          [
            "ce1-fr32",
            "Écrire un texte de six ou sept phrases en assurant sa cohérence syntaxique et logique (fin d'année).",
          ],
        ],
      ],
      [
        "francais",
        "Oral",
        [
          [
            "ce1-fr33",
            "Maintenir une attention active pour repérer, mémoriser, classer ou ordonner les informations entendues.",
          ],
          [
            "ce1-fr34",
            "Utiliser à l'oral l'ensemble des temps verbaux pour raconter, décrire, expliquer, comparer ou exposer.",
          ],
          ["ce1-fr35", "Utiliser des critères définis pour évaluer sa prestation ou celle des autres."],
          ["ce1-fr36", "Respecter le propos au cours des échanges au sein d'un groupe."],
          ["ce1-fr37", "Adapter le registre de langue (familier, courant, soutenu) à la situation de communication."],
        ],
      ],
      [
        "francais",
        "Vocabulaire",
        [
          ["ce1-fr38", "Enrichir les répertoires constitués au CP, notamment avec des expressions ou locutions."],
          ["ce1-fr39", "S'appuyer sur la morphologie des mots pour en trouver le sens."],
          ["ce1-fr40", "Prendre l'habitude de consulter des articles de dictionnaire adapté."],
          ["ce1-fr41", "Hiérarchiser les termes génériques, de base et spécifiques."],
          ["ce1-fr42", "Percevoir les niveaux de langue et comprendre la différence entre sens propre et sens figuré."],
          ["ce1-fr43", "Trier et apparier les mots et leurs dérivés en fonction des préfixes et suffixes identifiés."],
          ["ce1-fr44", "Mobiliser les mots rencontrés pour mieux parler, mieux comprendre et mieux écrire."],
          [
            "ce1-fr45",
            "Mémoriser l'orthographe des mots réguliers et irréguliers fréquents, en tenant compte des accents.",
          ],
          ["ce1-fr46", "Classer et mémoriser les mots dont les lettres s, c, g changent de valeur sonore."],
          ["ce1-fr47", "Anticiper une lettre muette finale à l'aide d'un mot de la même famille."],
        ],
      ],
      [
        "francais",
        "Grammaire et orthographe",
        [
          ["ce1-fr48", "Identifier la phrase simple et nommer ses constituants : groupe sujet, verbe et compléments."],
          ["ce1-fr49", "Reconnaitre et utiliser les trois types de phrases (déclarative, interrogative, impérative)."],
          ["ce1-fr50", "Reconnaitre les formes négative et exclamative et effectuer des transformations."],
          [
            "ce1-fr51",
            "Nommer les classes de mots : déterminant, nom commun, nom propre, adjectif, verbe, pronom personnel sujet.",
          ],
          ["ce1-fr52", "Reconnaitre le groupe nominal et comprendre la chaine d'accords (déterminant, nom, adjectif)."],
          ["ce1-fr53", "Identifier la relation sujet-verbe par des transformations de temps et de personne."],
          ["ce1-fr54", "Identifier le radical et la terminaison d'un verbe du 1er groupe et trouver son infinitif."],
          [
            "ce1-fr55",
            "Conjuguer être, avoir et les verbes du 1er groupe au présent, à l'imparfait, au futur et au passé composé.",
          ],
        ],
      ],
      [
        "maths",
        "Nombres entiers (jusqu'à 1 000)",
        [
          ["ce1-ma1", "Dénombrer des collections en les organisant et construire des collections de cardinal donné."],
          ["ce1-ma2", "Connaitre et utiliser les relations entre unités, dizaines et centaines."],
          ["ce1-ma3", "Connaitre la suite écrite et la suite orale des nombres jusqu'à mille."],
          ["ce1-ma4", "Connaitre et utiliser diverses représentations d'un nombre et passer de l'une à l'autre."],
          ["ce1-ma5", "Connaitre la valeur des chiffres en fonction de leur position dans un nombre."],
          [
            "ce1-ma6",
            "Comparer, encadrer, intercaler, ordonner des nombres (=, <, >, supérieur à, inférieur à, compris entre).",
          ],
          ["ce1-ma7", "Placer des nombres sur une demi-droite graduée."],
          ["ce1-ma8", "Connaitre et utiliser les nombres ordinaux jusqu'à cent (rang, position, suites)."],
        ],
      ],
      [
        "maths",
        "Fractions",
        [
          [
            "ce1-ma9",
            "Interpréter, représenter, écrire et lire les fractions unitaires (1/2, 1/3, 1/4, 1/5, 1/6, 1/8, 1/10).",
          ],
          ["ce1-ma10", "Interpréter, représenter, écrire et lire des fractions inférieures ou égales à 1."],
          ["ce1-ma11", "Connaitre et utiliser les mots « numérateur » et « dénominateur »."],
          ["ce1-ma12", "Comparer des fractions de même dénominateur, ou dont le numérateur est 1."],
          ["ce1-ma13", "Additionner et soustraire des fractions de même dénominateur."],
        ],
      ],
      [
        "maths",
        "Les quatre opérations",
        [
          ["ce1-ma14", "Poser et effectuer des additions et des soustractions en colonnes."],
          ["ce1-ma15", "Comprendre et utiliser le symbole « × » ; savoir que la multiplication est commutative."],
          ["ce1-ma16", "Connaitre la notion de parité d'un nombre."],
        ],
      ],
      [
        "maths",
        "Calcul mental",
        [
          [
            "ce1-ma17",
            "Connaitre dans les deux sens les tables d'addition (douze égalités en une minute en fin d'année).",
          ],
          [
            "ce1-ma18",
            "Connaitre dans les deux sens les tables de multiplication (huit égalités en une minute en fin d'année).",
          ],
          ["ce1-ma19", "Connaitre des faits multiplicatifs usuels : doubles, moitiés, multiples de 25."],
          ["ce1-ma20", "Ajouter ou soustraire un nombre entier de dizaines ou de centaines à un nombre."],
          ["ce1-ma21", "Multiplier par 10 un nombre inférieur à 100."],
          ["ce1-ma22", "Ajouter 9, 19 ou 29 ; soustraire 9 à un nombre."],
          ["ce1-ma23", "Soustraire un nombre inférieur à 9 à un nombre (passage par la dizaine inférieure)."],
          ["ce1-ma24", "Déterminer la moitié d'un nombre pair."],
          ["ce1-ma25", "Calculer le produit d'un nombre de 11 à 19 par un nombre inférieur à 10 (distributivité)."],
          ["ce1-ma26", "Restituer douze résultats en trois minutes (fluence de fin de CE1)."],
        ],
      ],
      [
        "maths",
        "Résolution de problèmes",
        [
          [
            "ce1-ma27",
            "Résoudre des problèmes additifs en une étape de type parties-tout, en s'appuyant si besoin sur un schéma en barre.",
          ],
          ["ce1-ma28", "Résoudre des problèmes additifs de comparaison en une étape."],
          ["ce1-ma29", "Résoudre des problèmes additifs en deux étapes."],
          [
            "ce1-ma30",
            "Résoudre des problèmes multiplicatifs en une étape (valeur du tout, nombre de parts, valeur d'une part).",
          ],
          [
            "ce1-ma31",
            "Résoudre des problèmes mixtes en deux étapes (une étape additive et une étape multiplicative).",
          ],
        ],
      ],
      [
        "maths",
        "Grandeurs et mesures",
        [
          ["ce1-ma32", "Connaitre et utiliser les unités m, cm, km et leurs relations ; choisir l'unité adaptée."],
          ["ce1-ma33", "Mesurer un segment avec une règle graduée, comparer et estimer des longueurs."],
          ["ce1-ma34", "Identifier l'objet le plus léger ou le plus lourd en soupesant ou avec une balance."],
          [
            "ce1-ma35",
            "Connaitre et utiliser le gramme et le kilogramme (1 kg = 1 000 g) ; comparer et estimer des masses.",
          ],
          [
            "ce1-ma36",
            "Connaitre le lien entre euros et centimes et le sens de l'écriture à virgule d'une somme d'argent.",
          ],
          ["ce1-ma37", "Comparer, déterminer et constituer des sommes en euros et centimes ; rendre la monnaie."],
          ["ce1-ma38", "Lire l'heure et placer les aiguilles (heures entières, demi-heures, quarts d'heure)."],
          ["ce1-ma39", "Distinguer les heures du matin et de l'après-midi ; connaitre les unités h et min."],
          ["ce1-ma40", "Comparer et mesurer des durées entre deux instants d'une même journée."],
        ],
      ],
      [
        "maths",
        "Espace et géométrie",
        [
          ["ce1-ma41", "Reconnaitre et nommer cube, boule, cône, pyramide, cylindre, pavé."],
          ["ce1-ma42", "Décrire un cube, un pavé ou une pyramide avec les mots face, sommet, arête."],
          ["ce1-ma43", "Construire un cube, un pavé droit ou une pyramide."],
          ["ce1-ma44", "Reconnaitre, nommer et décrire cercle, carré, rectangle, triangle, triangle rectangle."],
          ["ce1-ma45", "Connaitre les propriétés des angles et des longueurs du carré et du rectangle."],
          ["ce1-ma46", "Utiliser la règle, l'équerre et le compas pour vérifier et tracer ; coder un angle droit."],
          [
            "ce1-ma47",
            "Situer des personnes ou des objets dans un espace familier et le représenter (plan, maquette).",
          ],
          ["ce1-ma48", "Construire des assemblages de cubes et de pavés."],
          ["ce1-ma49", "Comprendre, utiliser et produire une suite d'instructions qui codent un déplacement."],
        ],
      ],
      [
        "maths",
        "Organisation et gestion de données",
        [
          ["ce1-ma50", "Produire un tableau ou un diagramme en barres pour présenter des données recueillies."],
          ["ce1-ma51", "Lire et interpréter les données d'un diagramme en barres ou d'un tableau à double entrée."],
        ],
      ],
      [
        "maths",
        "Nombres entiers (jusqu'à 1 000)",
        [
          [
            "ce1-ma52",
            "Faire le lien entre le rang d'un objet dans une liste et le nombre d'éléments qui le précèdent.",
          ],
          ["ce1-ma53", "Utiliser les nombres ordinaux dans l'étude de suites de symboles, de lettres ou de nombres."],
        ],
      ],
      [
        "qlm",
        "Sciences — Matière, mesures, électricité",
        [
          ["ce1-qm1", "Mesurer les masses des objets avec une balance, les comparer et les classer."],
          ["ce1-qm2", "Observer le changement d'état de l'eau (solidification, fusion) et sa réversibilité."],
          [
            "ce1-qm3",
            "Constater la conservation de la masse et la non-conservation du volume lors de la solidification de l'eau.",
          ],
          ["ce1-qm4", "Réaliser des expériences mettant en évidence la matérialité de l'air."],
          ["ce1-qm5", "Réaliser un circuit électrique à une boucle (pile, interrupteur, ampoule)."],
          ["ce1-qm6", "Tester des matériaux pour déterminer leur caractère isolant ou conducteur."],
        ],
      ],
      [
        "qlm",
        "Sciences — Le vivant et l'environnement",
        [
          [
            "ce1-qm7",
            "Déterminer par l'expérience les besoins d'une plante (eau, lumière) et nommer ses organes (racine, tige, feuille).",
          ],
          ["ce1-qm8", "Identifier le régime alimentaire d'animaux (herbivore, carnivore, omnivore)."],
          ["ce1-qm9", "Associer des organes sensoriels et la perception du milieu chez les animaux."],
          ["ce1-qm10", "Observer le changement de peuplement de l'environnement proche au cours des saisons."],
          ["ce1-qm11", "Relier la présence d'espèces aux caractéristiques de l'environnement."],
          ["ce1-qm12", "Catégoriser différentes relations entre les êtres vivants."],
          ["ce1-qm13", "S'impliquer dans une action de préservation de l'environnement proche de l'école."],
        ],
      ],
      [
        "qlm",
        "Sciences — Corps humain et santé",
        [
          ["ce1-qm14", "Identifier les apports spécifiques des aliments et établir la notion d'équilibre alimentaire."],
          [
            "ce1-qm15",
            "Suivre la croissance du corps et comparer celle de différentes personnes en respectant les différences.",
          ],
          ["ce1-qm16", "Observer les modifications de la dentition au cours de la croissance."],
          ["ce1-qm17", "Relier quelques règles d'hygiène de vie (dont l'hygiène buccodentaire) à sa santé."],
          ["ce1-qm18", "Prendre conscience du rôle de l'attention dans les apprentissages."],
        ],
      ],
      [
        "qlm",
        "Sciences — Objets techniques",
        [
          ["ce1-qm19", "Identifier les parties d'un objet technique par leur forme, leur matériau et leur fonction."],
          ["ce1-qm20", "Différencier les objets selon qu'ils utilisent ou non une source d'énergie électrique."],
          ["ce1-qm21", "Réaliser une maquette simple avec un circuit électrique et identifier ses composants."],
          ["ce1-qm22", "Commander un robot en programmant un déplacement avec des consignes simples."],
        ],
      ],
      [
        "qlm",
        "Histoire — Se repérer dans le temps",
        [
          [
            "ce1-qm23",
            "Comprendre la différence entre le passé proche et le passé lointain (années, décennies, siècles, millénaires).",
          ],
          ["ce1-qm24", "Positionner sur une frise chronologique des évènements récents et plus anciens."],
          ["ce1-qm25", "Distinguer les grandes périodes de l'histoire et les mémoriser sur une frise."],
          ["ce1-qm26", "Connaitre et situer des figures (femmes et hommes) de chaque période historique."],
          ["ce1-qm27", "Comprendre que le passé laisse des traces et les utiliser pour le comprendre."],
          ["ce1-qm28", "Connaitre les métiers d'archéologue, d'historien et d'historienne."],
        ],
      ],
      [
        "qlm",
        "Géographie — Où vivent les êtres humains ?",
        [
          [
            "ce1-qm29",
            "Localiser les grands foyers de peuplement et les principales villes du monde sur un planisphère.",
          ],
          ["ce1-qm30", "Expliquer la différence entre ville et village, ville et campagne."],
          ["ce1-qm31", "Caractériser et localiser les trois grandes zones climatiques."],
          ["ce1-qm32", "Connaitre les principaux types de végétation (forêt, prairie, désert) et de relief."],
          [
            "ce1-qm33",
            "Connaitre la différence entre un fleuve et une rivière ; localiser de grands fleuves et chaines de montagnes.",
          ],
          ["ce1-qm34", "Décrire un paysage à partir d'une photographie ou d'une observation directe."],
        ],
      ],
      [
        "emc",
        "Altérité et sociabilité",
        [
          [
            "ce1-em1",
            "Reconnaitre et prendre en compte les émotions et les sentiments d'autrui ; développer son empathie.",
          ],
          ["ce1-em2", "S'entraider et partager avec les autres."],
          [
            "ce1-em3",
            "Reconnaitre la diversité comme une richesse et ne pas faire des différences un motif de violence.",
          ],
          ["ce1-em4", "Reconnaitre les situations de violence et de harcèlement (auteur, cible, témoin)."],
          ["ce1-em5", "Aborder la notion de stéréotype et de préjugé (première approche critique des médias)."],
        ],
      ],
      [
        "emc",
        "Règles collectives et prise d'initiative",
        [
          [
            "ce1-em6",
            "Connaitre et appliquer les règles de vie, de communication et d'échange en collectivité (civilité).",
          ],
          ["ce1-em7", "Identifier les dangers dans les situations où l'on se trouve et savoir donner l'alerte."],
          ["ce1-em8", "Prendre des initiatives : faire des choix et les justifier."],
        ],
      ],
      [
        "emc",
        "Principes et symboles de la République",
        [
          [
            "ce1-em9",
            "Identifier les symboles républicains ; chanter le 1er couplet et le refrain de La Marseillaise.",
          ],
          ["ce1-em10", "Comprendre la devise « Liberté, Égalité, Fraternité »."],
          ["ce1-em11", "Aborder la laïcité comme liberté de conscience."],
          ["ce1-em12", "Savoir que le français est la langue de la République."],
        ],
      ],
      [
        "eps",
        "Se déplacer pour agir dans l'espace et sur une durée",
        [
          ["ce1-ep1", "Se préparer au signal de départ et courir vite de façon coordonnée."],
          ["ce1-ep2", "Courir et franchir sans ralentir des obstacles verticaux."],
          ["ce1-ep3", "Courir longtemps sans s'arrêter."],
          ["ce1-ep4", "Construire une impulsion avec un pied d'appel pour sauter loin ou haut."],
          ["ce1-ep5", "Lancer loin et dans l'axe différents objets."],
          ["ce1-ep6", "Repérer des éléments visibles pour s'orienter dans un espace connu (orienter son plan)."],
          ["ce1-ep7", "Identifier la mesure d'un résultat pour progresser."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres (environnements inhabituels)",
        [
          ["ce1-ep8", "Construire un nouvel équilibre : rouler vers l'avant, sauter corps droit, se renverser."],
          ["ce1-ep9", "Se déplacer sans tomber sur une surface réduite (poutre)."],
          ["ce1-ep10", "Grimper vers le haut puis en traversée sans retour au sol."],
          ["ce1-ep11", "Rouler et glisser avec un moyen de locomotion dans des situations variées."],
          [
            "ce1-ep12",
            "Accepter l'action de l'eau sur son corps et construire un nouvel équilibre horizontal (flottaison).",
          ],
          ["ce1-ep13", "Identifier les dangers propres à l'activité et adapter son comportement."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["ce1-ep14", "Reproduire des actions à visée artistique (procédés chorégraphiques simples, figures)."],
          ["ce1-ep15", "Varier ses actions dans l'espace scénique."],
          ["ce1-ep16", "S'approprier et mémoriser un enchainement artistique."],
          ["ce1-ep17", "Construire une posture d'artiste devant un public."],
          ["ce1-ep18", "Apprécier une prestation selon deux ou trois critères."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["ce1-ep19", "Maitriser et contrôler des actions d'opposition simples."],
          ["ce1-ep20", "S'adapter à la zone de jeu."],
          [
            "ce1-ep21",
            "Prendre des repères au service d'un projet d'action individuel ou collectif (attaquant, défenseur).",
          ],
          ["ce1-ep22", "Comprendre et respecter les règles du jeu et le rôle de l'arbitre."],
          ["ce1-ep23", "Accepter l'opposition tout en respectant l'autre."],
        ],
      ],
      [
        "anglais",
        "Compréhension de l'oral",
        [
          [
            "ce1-lv1",
            "Reconnaitre consignes, jours, dates, nombres et prix prononcés clairement dans un contexte familier.",
          ],
          ["ce1-lv2", "Comprendre des mots familiers et expressions courtes dans une conversation simple et lente."],
          ["ce1-lv3", "Suivre le fil d'une histoire adaptée et étayée ; isoler des informations simples."],
          ["ce1-lv4", "Montrer sa compréhension par une action ; suivre des instructions courtes et simples."],
        ],
      ],
      [
        "anglais",
        "Expression orale en continu",
        [
          ["ce1-lv5", "Prononcer de manière compréhensible un répertoire de mots et d'expressions mémorisés."],
          ["ce1-lv6", "Reproduire un modèle oral court (répéter, réciter) et chanter une courte comptine."],
          ["ce1-lv7", "Raconter une histoire très brève en juxtaposant des phrases simples et en s'aidant d'images."],
          ["ce1-lv8", "Se présenter, se décrire et exprimer ses gouts de façon simple."],
        ],
      ],
      [
        "anglais",
        "Expression orale en interaction",
        [
          ["ce1-lv9", "Saluer, se présenter et demander à l'autre de faire de même."],
          ["ce1-lv10", "Poser des questions simples et y répondre sur des sujets familiers."],
          ["ce1-lv11", "Exprimer simplement ses sentiments et émotions et réagir à ceux des autres."],
          [
            "ce1-lv12",
            "Clarifier ou faire clarifier : dire qu'on ne comprend pas, faire répéter, épeler des mots familiers.",
          ],
          ["ce1-lv13", "Utiliser les formules de politesse pour commencer et terminer une conversation brève."],
        ],
      ],
      [
        "anglais",
        "Médiation",
        [
          ["ce1-lv14", "Identifier une similitude ou une différence culturelle."],
          ["ce1-lv15", "Indiquer avec des mots et des gestes simples les besoins d'une tierce personne."],
          ["ce1-lv16", "Coopérer : dire ou demander si l'on a compris, si l'on est d'accord."],
        ],
      ],
      [
        "arts",
        "Arts plastiques",
        [
          [
            "ce1-ar1",
            "Réaliser et donner à voir, seul ou à plusieurs, des productions plastiques de natures diverses.",
          ],
          ["ce1-ar2", "Proposer des réponses inventives dans un projet individuel ou collectif."],
          ["ce1-ar3", "Coopérer dans un projet artistique."],
          [
            "ce1-ar4",
            "S'exprimer sur sa production, celle de ses pairs et sur l'art ; comparer quelques œuvres d'art.",
          ],
        ],
      ],
      [
        "arts",
        "Éducation musicale",
        [
          ["ce1-ar5", "Chanter une mélodie simple avec une intonation juste ; interpréter un chant avec expressivité."],
          ["ce1-ar6", "Décrire et comparer des éléments sonores ; comparer des musiques (ressemblances, différences)."],
          [
            "ce1-ar7",
            "Imaginer des représentations graphiques ou corporelles de la musique ; inventer une organisation sonore simple.",
          ],
          ["ce1-ar8", "Exprimer ses émotions et ses préférences ; écouter et respecter l'avis des autres."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [
          [
            "ce1-va1",
            "Comprendre que la croissance entraine des changements physiques et que chaque corps est unique.",
          ],
          ["ce1-va2", "Respecter son corps, celui des autres, leurs différences ; savoir protéger son intimité."],
        ],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [
          [
            "ce1-va3",
            "Identifier et différencier plusieurs types de sentiments et de relations (amicales, amoureuses).",
          ],
          ["ce1-va4", "Décrire les composantes d'une relation positive (confiance, respect, entraide, empathie)."],
          ["ce1-va5", "Identifier ses droits et ses devoirs au travers d'exemples simples."],
        ],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          [
            "ce1-va6",
            "Définir et repérer des stéréotypes, notamment de genre, et les discriminations qu'ils entrainent.",
          ],
          [
            "ce1-va7",
            "Développer des relations sociales constructives (coopération, entraide) et penser de façon critique.",
          ],
        ],
      ],
    ],
  ],
  [
    "CE2",
    [
      [
        "francais",
        "Lecture — Identifier les mots",
        [
          ["ce2-fr1", "Avoir automatisé toutes les correspondances graphophonémiques (CGP)."],
          ["ce2-fr2", "Lire un texte nouveau en s'appuyant sur un décodage rapide et automatiser la lecture des mots."],
          ["ce2-fr3", "Repérer les lettres muettes et décoder les mots inconnus en conservant sa vitesse de lecture."],
        ],
      ],
      [
        "francais",
        "Lecture — Lire à voix haute",
        [
          ["ce2-fr4", "Lire un texte adapté à son niveau de lecture avec une vitesse de 90 mots par minute."],
          ["ce2-fr5", "Lire un texte en respectant l'ensemble des marques de ponctuation et les liaisons."],
          [
            "ce2-fr6",
            "Manifester sa compréhension par une lecture expressive qui respecte la structure du texte et le sens.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Comprendre un texte",
        [
          [
            "ce2-fr7",
            "Dégager le sens d'un texte narratif, poétique, documentaire ou théâtral, lu seul ou par un adulte.",
          ],
          ["ce2-fr8", "Adopter une posture active par rapport au vocabulaire inconnu."],
          [
            "ce2-fr9",
            "Se repérer dans la chaine anaphorique et s'appuyer sur le sens du texte pour résoudre des ambigüités.",
          ],
          ["ce2-fr10", "Différencier le type narratif du type informatif et prescriptif."],
          ["ce2-fr11", "Comprendre l'implicite en s'appuyant sur des indices explicites et sur ses connaissances."],
          ["ce2-fr12", "Revenir au texte pour identifier et comprendre les éléments complexes."],
          [
            "ce2-fr13",
            "Lire et comprendre en autonomie un texte narratif, informatif ou prescriptif d'une vingtaine de lignes.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Devenir lecteur",
        [
          [
            "ce2-fr14",
            "Lire de manière autonome 5 à 10 œuvres complètes et variées du patrimoine et de la littérature de jeunesse.",
          ],
          [
            "ce2-fr15",
            "Relier ses lectures à son expérience personnelle et établir des liens entre ses lectures (mise en réseau).",
          ],
          ["ce2-fr16", "Fréquenter régulièrement des lieux de lecture et rencontrer des acteurs du livre."],
        ],
      ],
      [
        "francais",
        "Écriture — Écriture cursive",
        [["ce2-fr17", "Automatiser l'écriture de toutes les lettres minuscules et majuscules en cursive."]],
      ],
      [
        "francais",
        "Écriture — Encoder, écrire sous dictée",
        [
          [
            "ce2-fr18",
            "Orthographier les mots fréquents, réguliers et irréguliers, et des phrases selon les accords étudiés, en dictée.",
          ],
        ],
      ],
      [
        "francais",
        "Écriture — Copier",
        [
          [
            "ce2-fr19",
            "Copier une dizaine de lignes sans erreur en conjuguant vitesse et exactitude et en respectant la mise en page.",
          ],
        ],
      ],
      [
        "francais",
        "Écriture — Produire des écrits",
        [
          ["ce2-fr20", "Écrire pour transmettre un message, une émotion, une information à un destinataire."],
          [
            "ce2-fr21",
            "Rédiger quelques phrases qui entrainent les automatismes appris en grammaire et en orthographe.",
          ],
          [
            "ce2-fr22",
            "Écrire un texte d'une dizaine de lignes de différents types en respectant syntaxe, orthographe et contraintes.",
          ],
          ["ce2-fr23", "Relire son texte méthodiquement et l'améliorer."],
        ],
      ],
      [
        "francais",
        "Oral",
        [
          [
            "ce2-fr24",
            "Repérer, mémoriser et relier plusieurs informations d'un message entendu de plus en plus long (5 minutes).",
          ],
          [
            "ce2-fr25",
            "Mener une production orale longue et structurée pour raconter, expliquer, argumenter, justifier.",
          ],
          ["ce2-fr26", "Maintenir l'intérêt de son auditoire lors des prestations orales."],
          ["ce2-fr27", "Tenir compte de ce qui a déjà été dit lors des interventions au sein d'un groupe."],
          ["ce2-fr28", "Utiliser un registre de langue et des postures adaptés aux situations (jeux de rôles)."],
        ],
      ],
      [
        "francais",
        "Vocabulaire",
        [
          ["ce2-fr29", "Enrichir les répertoires constitués au CP et au CE1 avec des expressions et des locutions."],
          ["ce2-fr30", "Comprendre le lien entre sens propre et sens figuré dans les cas les plus fréquents."],
          ["ce2-fr31", "S'appuyer sur la morphologie des mots pour en trouver le sens."],
          ["ce2-fr32", "Consulter avec aisance des articles de dictionnaire adapté."],
          ["ce2-fr33", "Hiérarchiser les termes génériques, de base et spécifiques ; percevoir de grandes catégories."],
          [
            "ce2-fr34",
            "Utiliser les niveaux de langue (familier, courant, soutenu) selon les situations et les interlocuteurs.",
          ],
          ["ce2-fr35", "Trier et apparier des mots et leurs dérivés en fonction des préfixes et suffixes."],
          [
            "ce2-fr36",
            "Employer à bon escient les mots étudiés et automatiser la restitution d'un corpus (fluence verbale).",
          ],
          [
            "ce2-fr37",
            "Écrire correctement sous la dictée les mots réguliers et irréguliers fréquents, en tenant compte des accents.",
          ],
          [
            "ce2-fr38",
            "S'appuyer sur la morphologie (radical, préfixe, suffixe) et l'analogie pour orthographier les mots.",
          ],
        ],
      ],
      [
        "francais",
        "Grammaire et orthographe",
        [
          [
            "ce2-fr39",
            "Identifier la phrase simple et reconnaitre ses constituants : groupe sujet, verbe et compléments.",
          ],
          ["ce2-fr40", "Reconnaitre et produire les trois types de phrases et les formes négative et exclamative."],
          [
            "ce2-fr41",
            "Nommer les classes de mots : déterminant, nom commun, nom propre, adjectif, verbe, pronom personnel sujet, adverbe.",
          ],
          ["ce2-fr42", "Utiliser la ponctuation de fin de phrase et reconnaitre les marques du discours rapporté."],
          ["ce2-fr43", "Repérer, comprendre et mettre en œuvre les marques d'accord dans le groupe nominal."],
          ["ce2-fr44", "Identifier, dans des situations simples, la relation sujet-verbe."],
          [
            "ce2-fr45",
            "Conjuguer être, avoir, les verbes du 1er groupe et faire, aller, dire, venir, pouvoir, voir, vouloir, prendre (présent, imparfait, futur, passé composé).",
          ],
          ["ce2-fr46", "Identifier le radical et la terminaison d'un verbe conjugué et trouver son infinitif."],
        ],
      ],
      [
        "maths",
        "Nombres entiers (jusqu'à 10 000)",
        [
          ["ce2-ma1", "Dénombrer des collections et construire des collections de cardinal donné."],
          ["ce2-ma2", "Connaitre et utiliser les relations entre les unités de numération."],
          ["ce2-ma3", "Connaitre la suite écrite et orale des nombres jusqu'à dix-mille."],
          [
            "ce2-ma4",
            "Connaitre et utiliser diverses représentations d'un nombre et la valeur des chiffres selon leur position.",
          ],
          ["ce2-ma5", "Comparer, encadrer, intercaler, ordonner des nombres ; les placer sur une demi-droite graduée."],
        ],
      ],
      [
        "maths",
        "Fractions",
        [
          ["ce2-ma6", "Établir des égalités de fractions inférieures ou égales à 1."],
          ["ce2-ma7", "Partager une unité de longueur en fractions d'unité et mesurer des longueurs non entières."],
          ["ce2-ma8", "Comparer des fractions inférieures à 1."],
          ["ce2-ma9", "Additionner et soustraire des fractions (même dénominateur ou dénominateur multiple)."],
        ],
      ],
      [
        "maths",
        "Les quatre opérations",
        [
          ["ce2-ma10", "Comprendre et utiliser les mots « terme », « somme » et « différence »."],
          [
            "ce2-ma11",
            "Poser et effectuer des additions et des soustractions en colonnes (entiers et montants en euros).",
          ],
          ["ce2-ma12", "Comprendre et utiliser les mots « facteur », « produit » et « multiple »."],
          ["ce2-ma13", "Comprendre le sens de la division et utiliser le symbole « ÷ »."],
          [
            "ce2-ma14",
            "Poser et effectuer des multiplications d'un nombre à deux ou trois chiffres par un nombre à un ou deux chiffres.",
          ],
        ],
      ],
      [
        "maths",
        "Calcul mental",
        [
          ["ce2-ma15", "Connaitre dans les deux sens les tables d'addition (quinze égalités en une minute)."],
          ["ce2-ma16", "Connaitre dans les deux sens les tables de multiplication (douze égalités en une minute)."],
          ["ce2-ma17", "Connaitre des faits multiplicatifs usuels (doubles, moitiés, décompositions de 60)."],
          ["ce2-ma18", "Multiplier un nombre entier par 10 ou par 100."],
          ["ce2-ma19", "Ajouter 8, 9, 18, 19, 28, 29, 38 ou 39 ; soustraire 9, 19, 29 ou 39 à un nombre."],
          ["ce2-ma20", "Multiplier un nombre entier par 4 ou par 8."],
          ["ce2-ma21", "Multiplier un nombre inférieur à 10 par un nombre entier de dizaines."],
          ["ce2-ma22", "Calculer le produit d'un nombre de 11 à 99 par un nombre inférieur à 10 (distributivité)."],
          ["ce2-ma23", "Restituer quinze résultats en trois minutes (fluence de fin de CE2)."],
        ],
      ],
      [
        "maths",
        "Résolution de problèmes",
        [
          ["ce2-ma24", "Résoudre des problèmes additifs en une étape (parties-tout et comparaison)."],
          ["ce2-ma25", "Résoudre des problèmes additifs en deux étapes."],
          ["ce2-ma26", "Résoudre des problèmes multiplicatifs en une étape."],
          ["ce2-ma27", "Résoudre des problèmes mixtes en deux ou trois étapes."],
          ["ce2-ma28", "Résoudre des problèmes de comparaison multiplicative (« fois plus », « fois moins »)."],
          ["ce2-ma29", "Résoudre des problèmes mettant en jeu des produits cartésiens (tableau, arbre)."],
        ],
      ],
      [
        "maths",
        "Grandeurs et mesures",
        [
          [
            "ce2-ma30",
            "Connaitre et utiliser m, dm, cm, mm, km et leurs relations ; tracer un segment de longueur donnée.",
          ],
          ["ce2-ma31", "Estimer une longueur ou une distance à partir de longueurs de référence."],
          ["ce2-ma32", "Savoir ce qu'est le périmètre et le déterminer (compas, règle graduée)."],
          ["ce2-ma33", "Connaitre et utiliser g, kg et t et leurs relations ; comparer et estimer des masses."],
          ["ce2-ma34", "Comparer et mesurer des contenances ; connaitre L, dL, cL (1 L = 10 dL = 100 cL)."],
          [
            "ce2-ma35",
            "Simuler des achats, rendre la monnaie ; poser additions et soustractions de montants en euros.",
          ],
          [
            "ce2-ma36",
            "Lire l'heure (aiguilles ou affichage digital) et positionner les aiguilles en heures et minutes.",
          ],
          [
            "ce2-ma37",
            "Comparer et mesurer des durées ; résoudre des problèmes à une ou deux étapes impliquant des durées.",
          ],
        ],
      ],
      [
        "maths",
        "Espace et géométrie",
        [
          ["ce2-ma38", "Nommer et décrire cube, boule, pavé, cône, pyramide, cylindre (faces, sommets, arêtes)."],
          ["ce2-ma39", "Construire un cube, un pavé ou une pyramide ; construire un cube à partir d'un patron."],
          ["ce2-ma40", "Reconnaitre, nommer et décrire carré, rectangle, triangle, triangle rectangle et losange."],
          ["ce2-ma41", "Connaitre les propriétés des angles et des longueurs du carré, du rectangle et du losange."],
          [
            "ce2-ma42",
            "Reproduire ou construire des figures sur tout support avec règle, équerre et compas ; utiliser les codages.",
          ],
          ["ce2-ma43", "Reconnaitre les axes de symétrie d'une figure et compléter une figure par symétrie."],
        ],
      ],
      [
        "maths",
        "Organisation et gestion de données",
        [
          ["ce2-ma44", "Produire un tableau ou un diagramme en barres pour présenter des données recueillies."],
          ["ce2-ma45", "Lire et interpréter les données d'un tableau à double entrée ou d'un diagramme en barres."],
          ["ce2-ma46", "Résoudre des problèmes en utilisant les données d'un tableau ou d'un diagramme."],
        ],
      ],
      [
        "qlm",
        "Sciences — Matière, mesures",
        [
          ["ce2-qm1", "Convertir des unités de masse ; comparer des contenances et mesurer des volumes de liquide."],
          ["ce2-qm2", "Comparer, estimer, mesurer des durées (construction d'un sablier)."],
          ["ce2-qm3", "Différencier les états physiques solide et liquide (forme, volume, surface horizontale)."],
        ],
      ],
      [
        "qlm",
        "Sciences — Le vivant et l'environnement",
        [
          ["ce2-qm4", "Décrire les caractéristiques des êtres vivants (biologie, écologie, classification)."],
          ["ce2-qm5", "Ordonner les étapes de la vie d'une plante à fleurs, de la graine au fruit."],
          ["ce2-qm6", "Mesurer la croissance d'un être vivant au cours du temps."],
          [
            "ce2-qm7",
            "Distinguer chez les animaux les formes juvénile, larvaire et adulte ; croissance continue ou avec mues.",
          ],
          ["ce2-qm8", "Décrire les organes locomoteurs et les relier au mode de déplacement et au milieu de vie."],
          ["ce2-qm9", "Élaborer une courte chaine alimentaire ; envisager le sol comme un milieu vivant."],
          [
            "ce2-qm10",
            "Identifier les conséquences positives et négatives de certaines activités humaines sur un environnement.",
          ],
          ["ce2-qm11", "S'impliquer dans un projet collectif de préservation de l'environnement."],
        ],
      ],
      [
        "qlm",
        "Sciences — Corps humain et santé",
        [
          [
            "ce2-qm12",
            "Modéliser un mouvement de flexion/extension pour identifier le rôle des muscles et des articulations.",
          ],
          [
            "ce2-qm13",
            "Relier l'activité physique à la variation des rythmes respiratoire et cardiaque (mesure du pouls).",
          ],
          ["ce2-qm14", "Constater le lien entre pratique physique régulière et bien-être."],
          ["ce2-qm15", "Se familiariser avec quelques notions sur le fonctionnement du cerveau pour mieux apprendre."],
        ],
      ],
      [
        "qlm",
        "Sciences — Objets techniques et numérique",
        [
          ["ce2-qm16", "Identifier les dispositifs de saisie, de traitement et de restitution d'informations."],
          [
            "ce2-qm17",
            "Utiliser un ordinateur ou une tablette pour saisir un texte ; utiliser un moteur de recherche.",
          ],
          [
            "ce2-qm18",
            "Comprendre qu'un objet technique est un assemblage de pièces et réaliser des assemblages simples.",
          ],
          ["ce2-qm19", "Comprendre que, pour un besoin identifié, il existe une diversité d'objets y répondant."],
          ["ce2-qm20", "S'initier à la programmation d'objets techniques par des algorithmes simples."],
        ],
      ],
      [
        "qlm",
        "Histoire — Les grandes étapes",
        [
          [
            "ce2-qm21",
            "Connaitre le mode de vie nomade au Paléolithique et sédentaire au Néolithique (agriculture, métaux).",
          ],
          ["ce2-qm22", "Décrire une peinture pariétale ou une gravure rupestre."],
          [
            "ce2-qm23",
            "Connaitre la vie quotidienne à Rome et en Gaule romaine ; comprendre que la société antique est hiérarchisée.",
          ],
          ["ce2-qm24", "Repérer l'étendue de l'empire romain à son apogée et localiser la Gaule."],
          ["ce2-qm25", "Connaitre les grandes étapes de la construction du royaume de France (Xe–XVe siècles)."],
          ["ce2-qm26", "Citer les moyens d'affirmation de l'autorité du roi ; décrire la cérémonie du sacre."],
          ["ce2-qm27", "Situer sur une frise les dynasties royales et quelques figures (rois, reines)."],
        ],
      ],
      [
        "qlm",
        "Géographie — Vivre en France",
        [
          ["ce2-qm28", "Localiser les espaces de fortes et de faibles densités de population en France."],
          [
            "ce2-qm29",
            "Localiser et nommer les cinq principales agglomérations, les massifs et les grands fleuves français.",
          ],
          [
            "ce2-qm30",
            "Reconnaitre et décrire les paysages résidentiels (centre-ville, lotissement, grand ensemble, village).",
          ],
          [
            "ce2-qm31",
            "Reconnaitre et décrire des paysages d'activités (industriel, agricole, commercial, d'affaires, touristique).",
          ],
        ],
      ],
      [
        "emc",
        "L'engagement pour le bien commun",
        [
          [
            "ce2-em1",
            "Comprendre la notion de bien commun et que les actions individuelles tiennent compte de l'intérêt collectif.",
          ],
          ["ce2-em2", "Savoir qu'il existe des institutions et des associations au service du bien commun."],
          ["ce2-em3", "Aborder des enjeux d'intérêt collectif : éducation, environnement, sécurité, information."],
          [
            "ce2-em4",
            "Participer à l'élaboration collective de règles de vie et à des décisions prises à la majorité.",
          ],
        ],
      ],
      [
        "emc",
        "La République et son fonctionnement",
        [
          ["ce2-em5", "Savoir que le chef de l'État est le président de la République et qu'il est élu."],
          ["ce2-em6", "Savoir que le maire est un élu local et connaitre son rôle (état civil, école, environnement)."],
          ["ce2-em7", "Approfondir la compréhension de la devise « Liberté, Égalité, Fraternité »."],
        ],
      ],
      [
        "eps",
        "Se déplacer pour agir dans l'espace et sur une durée",
        [
          ["ce2-ep1", "Réagir vite au signal de départ et courir vite en adaptant sa foulée."],
          ["ce2-ep2", "Courir et franchir sans ralentir plusieurs obstacles verticaux."],
          ["ce2-ep3", "Courir longtemps sans s'arrêter sur une durée de plus en plus longue."],
          ["ce2-ep4", "Identifier son pied d'appel et mobiliser ses bras pour sauter loin ou haut."],
          ["ce2-ep5", "Lancer loin et dans l'axe différents objets (lancer à deux mains, lancer « bras cassé »)."],
          ["ce2-ep6", "S'orienter dans un espace connu à l'aide d'un plan pour trouver des balises."],
          ["ce2-ep7", "Identifier la mesure d'un résultat pour progresser."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres (environnements inhabituels)",
        [
          [
            "ce2-ep8",
            "Varier positions de départ et d'arrivée d'une roulade avant ; sauter corps droit après un tremplin.",
          ],
          [
            "ce2-ep9",
            "Construire un équilibre renversé (position « à l'équerre ») et réaliser des figures sur une jambe.",
          ],
          ["ce2-ep10", "Grimper en traversée avec des prises plus petites et plus espacées."],
          ["ce2-ep11", "Rouler et glisser en contournant des obstacles, en virage, en levant un pied."],
          ["ce2-ep12", "Flotter sur le ventre et sur le dos et se déplacer sur quelques mètres."],
          ["ce2-ep13", "Savoir renoncer face à un danger et s'engager dans un parcours adapté à ses capacités."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["ce2-ep14", "Reproduire des actions artistiques en adaptant ses mouvements au rythme et au monde sonore."],
          ["ce2-ep15", "Varier ses actions dans l'espace scénique en prenant en compte le public."],
          ["ce2-ep16", "S'approprier un enchainement structuré (début, milieu, fin)."],
          ["ce2-ep17", "Construire une posture d'artiste (jouer un personnage, oser se produire)."],
          ["ce2-ep18", "Apprécier une prestation en justifiant et en proposant une amélioration."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["ce2-ep19", "Maitriser et contrôler des actions d'opposition simples (jeux de raquettes, de combat)."],
          ["ce2-ep20", "S'adapter à la zone de jeu (se démarquer, rester dans la zone)."],
          [
            "ce2-ep21",
            "Prendre des repères au service d'un projet d'action individuel ou collectif (montée de balle, démarquage).",
          ],
          ["ce2-ep22", "Arbitrer, compter les points et respecter les règles en toutes circonstances."],
          ["ce2-ep23", "Accepter l'opposition tout en respectant l'autre (encourager, féliciter, autoarbitrage)."],
        ],
      ],
      [
        "anglais",
        "Compréhension de l'oral",
        [
          [
            "ce2-lv1",
            "Comprendre les consignes de classe et des expressions courtes dans une conversation simple et lente.",
          ],
          ["ce2-lv2", "Reconnaitre toutes les lettres de l'alphabet et les nombres jusqu'à 100 environ."],
          ["ce2-lv3", "Suivre le fil d'une histoire adaptée ; isoler des informations simples dans un message clair."],
          ["ce2-lv4", "Suivre des instructions courtes et simples."],
        ],
      ],
      [
        "anglais",
        "Expression orale en continu",
        [
          ["ce2-lv5", "Prononcer de manière compréhensible un répertoire de mots et d'expressions mémorisés."],
          ["ce2-lv6", "Lire à voix haute une expression ou une phrase courte déjà connue à l'oral."],
          ["ce2-lv7", "Raconter une histoire très brève en juxtaposant des phrases simples et en s'aidant d'images."],
          ["ce2-lv8", "Se présenter, se décrire et décrire son environnement proche avec des expressions simples."],
        ],
      ],
      [
        "anglais",
        "Expression orale en interaction",
        [
          ["ce2-lv9", "Saluer, se présenter et demander à l'autre de faire de même."],
          ["ce2-lv10", "Répondre à des questions très simples et en poser sur des sujets familiers."],
          ["ce2-lv11", "Exprimer simplement des sentiments et des émotions."],
          ["ce2-lv12", "Clarifier ou faire clarifier un point (faire répéter, demander le sens d'un mot, épeler)."],
          ["ce2-lv13", "Commencer, poursuivre et terminer une conversation brève."],
        ],
      ],
      [
        "anglais",
        "Compréhension de l'écrit",
        [
          ["ce2-lv14", "Reconnaitre des mots ou des messages écrits familiers (cartes, affiches, albums)."],
          ["ce2-lv15", "Trouver des informations dans des écrits très simples (dates, horaires, prix)."],
        ],
      ],
      [
        "anglais",
        "Expression écrite",
        [
          ["ce2-lv16", "Réciter l'alphabet et épeler quelques mots familiers."],
          ["ce2-lv17", "Copier des mots, des expressions et de courtes phrases connus."],
          ["ce2-lv18", "Écrire quelques phrases simples pour se présenter ou exprimer ses gouts."],
        ],
      ],
      [
        "anglais",
        "Médiation",
        [
          ["ce2-lv19", "Identifier une similitude ou une différence culturelle."],
          ["ce2-lv20", "Expliciter les besoins d'une tierce personne avec des mots et des gestes simples."],
          ["ce2-lv21", "Animer un travail collectif : demander l'adhésion, dire ou demander si l'on a compris."],
        ],
      ],
      [
        "arts",
        "Arts plastiques",
        [
          [
            "ce2-ar1",
            "Réaliser et donner à voir, seul ou à plusieurs, des productions plastiques de natures diverses.",
          ],
          ["ce2-ar2", "Proposer des réponses inventives dans un projet individuel ou collectif."],
          ["ce2-ar3", "Coopérer dans un projet artistique."],
          [
            "ce2-ar4",
            "S'exprimer sur sa production, celle de ses pairs et sur l'art ; comparer quelques œuvres d'art.",
          ],
        ],
      ],
      [
        "arts",
        "Éducation musicale",
        [
          ["ce2-ar5", "Chanter une mélodie simple avec une intonation juste ; interpréter un chant avec expressivité."],
          ["ce2-ar6", "Décrire et comparer des éléments sonores ; comparer des musiques (ressemblances, différences)."],
          [
            "ce2-ar7",
            "Imaginer des représentations graphiques ou corporelles de la musique ; inventer une organisation sonore simple.",
          ],
          ["ce2-ar8", "Exprimer ses émotions et ses préférences ; écouter et respecter l'avis des autres."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [
          ["ce2-va1", "Prendre soin de son corps et repérer les comportements favorables à sa santé."],
          [
            "ce2-va2",
            "Savoir demander de l'aide et identifier les personnes ressources (numéros d'urgence 15 et 119).",
          ],
        ],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [
          ["ce2-va3", "Comprendre ce qu'est le consentement, savoir l'exprimer, le solliciter et respecter un refus."],
          ["ce2-va4", "Savoir que chacun a droit au respect de son corps et repérer les mots et gestes déplacés."],
          ["ce2-va5", "Identifier un adulte de confiance et savoir où chercher de l'aide."],
        ],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          ["ce2-va6", "Connaitre ses droits et la Convention internationale des droits de l'enfant."],
          ["ce2-va7", "Prendre conscience du rôle de chacun dans le respect de la diversité et de la différence."],
        ],
      ],
    ],
  ],
  [
    "CM1",
    [
      [
        "francais",
        "Lecture — Lire avec fluidité",
        [
          ["cm1-fr1", "Lire aisément une page, en silence ou à voix haute, sans effort."],
          [
            "cm1-fr2",
            "Lire à voix haute un court texte préparé en décodant les graphèmes complexes et en respectant la ponctuation.",
          ],
          ["cm1-fr3", "Mémoriser un nombre croissant de mots fréquents et irréguliers."],
          ["cm1-fr4", "Lire correctement à une vitesse moyenne visée de 110 mots par minute."],
        ],
      ],
      [
        "francais",
        "Lecture — Lire à voix haute avec expressivité",
        [
          ["cm1-fr5", "Lire à voix haute, avec aisance et expression, un court texte travaillé à l'avance."],
          ["cm1-fr6", "Adopter un rythme fluide qui respecte la ponctuation et les groupes de sens."],
          ["cm1-fr7", "Maitriser le volume et le débit de sa voix."],
        ],
      ],
      [
        "francais",
        "Lecture — Comprendre des textes, des documents et des images",
        [
          ["cm1-fr8", "Développer des stratégies de compréhension."],
          ["cm1-fr9", "Repérer les informations explicites d'un texte et relever les informations implicites."],
          [
            "cm1-fr10",
            "Distinguer théâtre, poème et texte narratif grâce à la mise en page et aux caractéristiques d'écriture.",
          ],
          ["cm1-fr11", "Indiquer la nature et la source d'un document."],
          [
            "cm1-fr12",
            "Trouver dans des documents simples les réponses à des questions ; repérer des informations dans un document composite.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Lire une œuvre et se l'approprier",
        [
          ["cm1-fr13", "Relier le texte lu à d'autres œuvres, à ses expériences et à ses connaissances."],
          [
            "cm1-fr14",
            "Varier les expériences de lecture (genres, formats, thèmes) pour développer le plaisir de lire.",
          ],
          ["cm1-fr15", "S'engager et persévérer dans sa lecture."],
        ],
      ],
      [
        "francais",
        "Écriture",
        [
          ["cm1-fr16", "Copier et produire des textes à la main de manière fluide ; acquérir des stratégies de copie."],
          ["cm1-fr17", "Écrire pour repérer et trier les informations pertinentes."],
          [
            "cm1-fr18",
            "Reformuler l'essentiel d'une leçon ou d'une activité, avec l'aide du professeur et de ses pairs.",
          ],
          ["cm1-fr19", "Produire de courts écrits pour appliquer une règle ou employer le lexique étudié."],
          [
            "cm1-fr20",
            "Raconter et expliquer à l'écrit ; écrire au quotidien des textes personnels (avis, suite, hypothèses).",
          ],
          ["cm1-fr21", "Utiliser le brouillon et veiller au respect des codes de l'écrit et à la cohérence du texte."],
          ["cm1-fr22", "Améliorer tout ou partie de son texte à partir des pistes de l'enseignant ou de ses pairs."],
        ],
      ],
      [
        "francais",
        "Oral",
        [
          ["cm1-fr23", "Adopter une posture d'auditeur active et comprendre un message oral d'un tiers ou d'un média."],
          ["cm1-fr24", "Montrer sa compréhension des textes entendus et identifier les genres de discours."],
          ["cm1-fr25", "Produire un discours oral clair et organisé pour raconter, expliquer, argumenter, justifier."],
          ["cm1-fr26", "Faire vivre un texte par une lecture expressive devant un public."],
          [
            "cm1-fr27",
            "Prendre la parole en respectant les codes de la communication et adapter son discours à la situation.",
          ],
          ["cm1-fr28", "Construire une analyse collective et porter un regard critique sur l'oral produit."],
        ],
      ],
      [
        "francais",
        "Vocabulaire",
        [
          [
            "cm1-fr29",
            "Approfondir en contexte le vocabulaire du cycle 2 et mémoriser des mots de toutes les disciplines.",
          ],
          ["cm1-fr30", "Chercher le sens des mots inconnus grâce à la morphologie et au contexte."],
          ["cm1-fr31", "Établir des relations morphologiques et sémantiques ; utiliser synonymie et antonymie."],
          [
            "cm1-fr32",
            "Employer à bon escient les mots appris, y compris les mots polysémiques selon les disciplines.",
          ],
          [
            "cm1-fr33",
            "Écrire correctement les mots fréquents en s'appuyant sur les régularités et la formation des mots.",
          ],
        ],
      ],
      [
        "francais",
        "Grammaire et orthographe",
        [
          ["cm1-fr34", "Identifier types et formes de phrases, en comprendre les effets et transformer les phrases."],
          [
            "cm1-fr35",
            "Consolider l'identification du verbe conjugué et du groupe sujet (pronom, GN, plusieurs noms).",
          ],
          ["cm1-fr36", "Distinguer complément d'objet (direct, indirect) et complément circonstanciel."],
          [
            "cm1-fr37",
            "Utiliser les manipulations syntaxiques ; se familiariser avec les notions de nature et de fonction.",
          ],
          [
            "cm1-fr38",
            "Identifier déterminants, conjonctions de coordination, adverbes fréquents et pronoms personnels.",
          ],
          ["cm1-fr39", "Repérer le nom noyau du groupe nominal et aborder la notion d'épithète."],
          ["cm1-fr40", "Systématiser la chaine d'accords dans le groupe nominal."],
          ["cm1-fr41", "Accorder le verbe avec son sujet et le participe passé employé avec être."],
          ["cm1-fr42", "Connaitre la composition du passé composé et retrouver l'infinitif d'un verbe."],
          ["cm1-fr43", "Identifier marque de temps et marque de personne (présent, imparfait, futur)."],
          [
            "cm1-fr44",
            "Conjuguer être, avoir, les 1er et 2e groupes et les verbes irréguliers fréquents (présent, imparfait, futur, passé composé).",
          ],
        ],
      ],
      [
        "maths",
        "Nombres entiers (jusqu'à 999 999)",
        [
          [
            "cm1-ma1",
            "Comparer, dénombrer et construire des collections ; utiliser les relations entre unités de numération.",
          ],
          [
            "cm1-ma2",
            "Connaitre la suite écrite et orale des nombres jusqu'à 999 999 et la valeur des chiffres selon leur position.",
          ],
          ["cm1-ma3", "Connaitre et utiliser diverses représentations d'un nombre."],
          [
            "cm1-ma4",
            "Comparer, encadrer, intercaler, ordonner des nombres entiers ; les placer sur une demi-droite graduée.",
          ],
          [
            "cm1-ma5",
            "Reconnaitre les multiples de 2, 5 et 10 ; savoir si un entier est multiple d'un entier inférieur ou égal à 10.",
          ],
        ],
      ],
      [
        "maths",
        "Fractions",
        [
          ["cm1-ma6", "Interpréter, représenter, écrire et lire des fractions."],
          [
            "cm1-ma7",
            "Écrire une fraction supérieure à 1 comme somme d'un entier et d'une fraction inférieure à 1, et inversement.",
          ],
          [
            "cm1-ma8",
            "Encadrer une fraction par deux entiers ; placer et repérer des fractions sur une demi-droite graduée.",
          ],
          ["cm1-ma9", "Comparer, additionner et soustraire des fractions."],
          ["cm1-ma10", "Déterminer une fraction d'une quantité ou d'une grandeur."],
        ],
      ],
      [
        "maths",
        "Nombres décimaux",
        [
          ["cm1-ma11", "Interpréter, représenter, écrire et lire des fractions décimales (dixièmes, centièmes)."],
          ["cm1-ma12", "Comparer, encadrer, intercaler, ordonner des fractions décimales."],
          ["cm1-ma13", "Passer de l'écriture fractionnaire décimale à l'écriture à virgule, et réciproquement."],
          ["cm1-ma14", "Lire, écrire et placer sur une demi-droite graduée des nombres décimaux à virgule."],
          [
            "cm1-ma15",
            "Donner la partie entière et l'arrondi à l'entier d'un nombre décimal ; comparer et ordonner des décimaux.",
          ],
        ],
      ],
      [
        "maths",
        "Calcul mental",
        [
          ["cm1-ma16", "Connaitre des faits numériques usuels et quelques relations entre fractions usuelles."],
          ["cm1-ma17", "Connaitre l'écriture décimale de fractions usuelles."],
          ["cm1-ma18", "Multiplier un entier par 10, 100 ou 1 000 ; multiplier et diviser un décimal par 10."],
          ["cm1-ma19", "Ajouter ou soustraire 8, 9, 18, 19, 28, 29, 38 ou 39 à un nombre."],
          ["cm1-ma20", "Multiplier un entier par 4, 5 ou 8 ; utiliser la distributivité dans des cas simples."],
        ],
      ],
      [
        "maths",
        "Les quatre opérations",
        [
          ["cm1-ma21", "Estimer le résultat d'une opération ; effectuer un calcul contenant des parenthèses."],
          ["cm1-ma22", "Poser et effectuer additions et soustractions de nombres décimaux."],
          [
            "cm1-ma23",
            "Poser et effectuer des multiplications de deux entiers, et d'un décimal par un entier inférieur à 10.",
          ],
          ["cm1-ma24", "Poser et effectuer des divisions euclidiennes avec un diviseur à un chiffre."],
        ],
      ],
      [
        "maths",
        "Résolution de problèmes et algèbre",
        [
          ["cm1-ma25", "Résoudre des problèmes additifs, multiplicatifs et mixtes en une ou plusieurs étapes."],
          ["cm1-ma26", "Résoudre des problèmes de comparaison multiplicative."],
          ["cm1-ma27", "Résoudre des problèmes de dénombrement et d'optimisation."],
          [
            "cm1-ma28",
            "Trouver un nombre manquant ou inconnu (symbole, lettre) et résoudre des problèmes algébriques.",
          ],
          ["cm1-ma29", "Exécuter un programme de calcul ; poursuivre une suite de nombres ou de motifs."],
        ],
      ],
      [
        "maths",
        "Grandeurs et mesures",
        [
          ["cm1-ma30", "Connaitre les unités de longueur du mm au km et leurs relations ; estimer des longueurs."],
          ["cm1-ma31", "Savoir ce qu'est le périmètre et déterminer celui d'un polygone."],
          ["cm1-ma32", "Connaitre les unités de masse du mg à la tonne et leurs relations ; estimer des masses."],
          [
            "cm1-ma33",
            "Connaitre les unités de contenance du mL à l'hL et leurs relations ; comparer des contenances.",
          ],
          ["cm1-ma34", "Comparer et déterminer des aires ; utiliser le centimètre carré."],
          ["cm1-ma35", "Utiliser le lexique et les notations des angles ; comparer des angles."],
          ["cm1-ma36", "Lire l'heure, mesurer des durées et résoudre des problèmes impliquant des durées."],
        ],
      ],
      [
        "maths",
        "Espace et géométrie",
        [
          [
            "cm1-ma37",
            "Utiliser le vocabulaire, les instruments (règle, équerre, compas) et les codes de la géométrie.",
          ],
          ["cm1-ma38", "Reconnaitre et utiliser la perpendicularité et le parallélisme."],
          [
            "cm1-ma39",
            "Reconnaitre et nommer triangles et quadrilatères selon leur définition ; connaitre leurs propriétés.",
          ],
          ["cm1-ma40", "Reproduire ou construire des figures et des assemblages sur différents supports."],
          ["cm1-ma41", "Reconnaitre les axes de symétrie et construire un symétrique sur quadrillage."],
          [
            "cm1-ma42",
            "Nommer et décrire les solides (dont le prisme droit) ; construire et reconnaitre un patron de cube.",
          ],
          ["cm1-ma43", "Comprendre et produire une suite d'instructions décrivant un déplacement."],
        ],
      ],
      [
        "maths",
        "Organisation et gestion de données",
        [["cm1-ma44", "Recueillir des données et les présenter dans un tableau ou un diagramme."]],
      ],
      [
        "maths",
        "Organisation et gestion de données",
        [
          [
            "cm1-ma45",
            "Lire et interpréter les données d'un tableau à simple ou double entrée, d'un diagramme en barres ou d'une courbe.",
          ],
          [
            "cm1-ma46",
            "Résoudre des problèmes en utilisant les données d'un tableau, d'un diagramme en barres ou d'une courbe.",
          ],
        ],
      ],
      [
        "maths",
        "Probabilités",
        [
          [
            "cm1-ma47",
            "Identifier des expériences aléatoires et, dans des cas simples, toutes leurs issues possibles.",
          ],
          [
            "cm1-ma48",
            "Comprendre et utiliser les mots « impossible », « possible », « certain », « probable », « peu probable », « une chance sur deux ».",
          ],
          [
            "cm1-ma49",
            "Comparer des issues ou des évènements selon leur probabilité de réalisation ; reconnaitre des situations d'équiprobabilité.",
          ],
          [
            "cm1-ma50",
            "Comprendre que, s'il y a deux issues possibles, chacune n'a pas forcément une chance sur deux de se réaliser.",
          ],
        ],
      ],
      [
        "maths",
        "Proportionnalité",
        [
          ["cm1-ma51", "Identifier une situation de proportionnalité."],
          ["cm1-ma52", "Résoudre un problème de proportionnalité."],
        ],
      ],
      ["maths", "Espace et géométrie", [["cm1-ma53", "Résoudre des problèmes portant sur des assemblages de cubes."]]],
      [
        "sciences",
        "Matière, mouvements et signaux",
        [
          ["cm1-sc1", "Comparer et mesurer des masses avec une balance (tare, différence de masses)."],
          [
            "cm1-sc2",
            "Distinguer mélanges homogènes et hétérogènes ; séparer les constituants d'un mélange (tamisage, décantation, filtration).",
          ],
          ["cm1-sc3", "Constater la dissolution de certains solides et la saturation d'une solution."],
          ["cm1-sc4", "Mesurer la distance parcourue par un objet en mouvement et une durée."],
          [
            "cm1-sc5",
            "Classer des matériaux en transparents, translucides ou opaques ; produire et étudier des ombres.",
          ],
          ["cm1-sc6", "Observer, schématiser et nommer les phases de la Lune."],
        ],
      ],
      [
        "sciences",
        "Le vivant et l'environnement",
        [
          [
            "cm1-sc7",
            "Définir une espèce ; classer des espèces en groupes emboités et en déduire des liens de parenté.",
          ],
          ["cm1-sc8", "Identifier des espèces à l'aide d'une clé de détermination."],
          ["cm1-sc9", "Décrire le développement des animaux de la fécondation à la naissance (ovipare, vivipare)."],
          ["cm1-sc10", "Définir un écosystème et décrire ses caractéristiques et sa biodiversité."],
          [
            "cm1-sc11",
            "Caractériser des relations entre espèces (coopération, prédation) et représenter un réseau alimentaire.",
          ],
          [
            "cm1-sc12",
            "Identifier les besoins des végétaux et leur production de matière ; envisager l'effet d'une action humaine.",
          ],
          ["cm1-sc13", "Réaliser des mesures météorologiques et caractériser les variations du temps qu'il fait."],
        ],
      ],
      [
        "sciences",
        "Corps humain et santé",
        [
          [
            "cm1-sc14",
            "Localiser le cerveau et l'identifier comme organe de la perception, du mouvement, du langage, de la mémoire.",
          ],
          ["cm1-sc15", "Déterminer des stratégies pour focaliser son attention et mémoriser."],
          ["cm1-sc16", "Décrire les changements du corps à la puberté et comprendre qu'ils sont normaux et variables."],
        ],
      ],
      [
        "hg",
        "Histoire",
        [
          ["cm1-hg1", "Connaitre la vie quotidienne au Moyen Âge : seigneurie, paroisse, villes, rôle de l'Église."],
          ["cm1-hg2", "Connaitre François Ier, Henri IV et Louis XIV et la société d'ordres (XVIe–XVIIe siècles)."],
          [
            "cm1-hg3",
            "Connaitre les explorations, les premiers empires coloniaux et la traite négrière (XVe–XVIIe siècles).",
          ],
          ["cm1-hg4", "Comprendre 1789 : fin de la monarchie absolue et nouveaux principes (Lumières, DDHC)."],
          ["cm1-hg5", "Situer les périodes et les évènements étudiés sur une frise chronologique."],
        ],
      ],
      [
        "hg",
        "Géographie",
        [
          ["cm1-hg6", "Connaitre la diversité des pratiques alimentaires et la provenance des aliments consommés."],
          ["cm1-hg7", "Connaitre les inégalités d'accès à l'eau, à la santé ou à l'éducation dans le monde."],
          ["cm1-hg8", "Localiser et nommer les grandes aires régionales sur un planisphère."],
          ["cm1-hg9", "Connaitre les modes de déplacement, les modes de transport et leurs infrastructures."],
          ["cm1-hg10", "Connaitre les usages et le fonctionnement d'Internet et l'inégalité de son accès."],
        ],
      ],
      [
        "emc",
        "Civisme et citoyenneté",
        [
          [
            "cm1-em1",
            "Définir le civisme comme l'action d'un individu au service du bien public, dans le respect des règles.",
          ],
          [
            "cm1-em2",
            "Adopter des comportements civiques en classe, à l'école, en ligne et en faveur de l'environnement.",
          ],
          [
            "cm1-em3",
            "Connaitre les règles de civilité et comprendre pourquoi les incivilités nuisent à la vie commune.",
          ],
          ["cm1-em4", "Connaitre la signification du terme « démocratie » et le fonctionnement du suffrage direct."],
        ],
      ],
      [
        "emc",
        "L'égalité dans la dignité",
        [
          ["cm1-em5", "Comprendre la notion d'égalité en droit et le principe de dignité de la personne humaine."],
          ["cm1-em6", "Identifier des situations de discrimination et de cyberviolence."],
        ],
      ],
      [
        "emc",
        "Comment faire société",
        [
          ["cm1-em7", "Comprendre la fraternité, valeur et principe de la République, et ce que permet l'empathie."],
          ["cm1-em8", "Exprimer ses opinions dans un débat réglé en tenant compte de la sensibilité des autres."],
        ],
      ],
      [
        "eps",
        "Se déplacer pour agir dans l'espace et sur une durée",
        [
          ["cm1-ep1", "Partir vite à différents signaux et courir à pleine vitesse ; se transmettre un relais."],
          ["cm1-ep2", "Franchir des obstacles sans ralentir ; courir longtemps en régulant son allure."],
          ["cm1-ep3", "Construire une course d'élan et une impulsion pour sauter et lancer loin."],
          ["cm1-ep4", "Se repérer dans un espace partiellement connu à l'aide de repères simples et variés."],
          ["cm1-ep5", "Mesurer précisément une action motrice, sans jugement de valeur."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres (environnements inhabituels)",
        [
          ["cm1-ep6", "Rouler vers l'arrière, se déplacer corps renversé, se suspendre."],
          ["cm1-ep7", "Se déplacer de façon coordonnée sur une paroi verticale."],
          ["cm1-ep8", "Circuler et glisser avec un moyen de locomotion, seul et en groupe."],
          ["cm1-ep9", "Se déplacer dans l'eau grâce à un nouvel équilibre horizontal."],
          ["cm1-ep10", "Agir en sécurité pour soi et pour les autres."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["cm1-ep11", "Enrichir ses actions à visée artistique et les coordonner dans l'espace scénique."],
          ["cm1-ep12", "Enrichir un enchainement artistique fluide et mémorisé ; se présenter en tant qu'artiste."],
          ["cm1-ep13", "Apprécier une prestation avec précision et donner des conseils."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["cm1-ep14", "Coordonner plusieurs actions d'opposition et orienter ses déplacements vers la cible."],
          ["cm1-ep15", "Mener un projet d'action individuel ou collectif."],
          ["cm1-ep16", "Faire respecter les règles du jeu et coopérer dans l'organisation du jeu."],
        ],
      ],
      [
        "anglais",
        "Compréhension de l'oral",
        [
          ["cm1-lv1", "Comprendre l'ensemble des consignes utilisées en classe."],
          ["cm1-lv2", "Isoler des informations simples dans un message explicite et repérer des indices sonores."],
          ["cm1-lv3", "Associer un document oral à un visuel."],
        ],
      ],
      [
        "anglais",
        "Expression orale",
        [
          [
            "cm1-lv4",
            "Prononcer de façon compréhensible un répertoire d'expressions mémorisées ; lire à voix haute un texte préparé.",
          ],
          ["cm1-lv5", "Raconter des faits brefs et décrire des personnes, objets ou animaux familiers."],
          ["cm1-lv6", "Poser des questions simples et y répondre sur des sujets familiers ; exprimer des émotions."],
          ["cm1-lv7", "Clarifier un point : épeler, faire répéter, demander le sens d'un mot."],
        ],
      ],
      [
        "anglais",
        "Écrit",
        [
          ["cm1-lv8", "Repérer des mots et comprendre des messages simples et de courts récits illustrés."],
          ["cm1-lv9", "Comprendre des consignes courtes dans une recette ou un mode d'emploi."],
          ["cm1-lv10", "Épeler, copier ou écrire sous dictée des éléments connus ; écrire quelques phrases sur soi."],
          ["cm1-lv11", "Rédiger un courrier bref et simple à partir d'un modèle."],
        ],
      ],
      [
        "anglais",
        "Médiation",
        [
          ["cm1-lv12", "Transmettre des informations simples et reformuler une consigne pour le groupe."],
          ["cm1-lv13", "Identifier une similitude ou une différence culturelle."],
        ],
      ],
      [
        "arts",
        "Arts plastiques",
        [
          ["cm1-ar1", "Choisir et mobiliser gestes, outils et matériaux en fonction des effets qu'ils produisent."],
          [
            "cm1-ar2",
            "Représenter le monde environnant ou donner forme à son imaginaire ; s'éloigner des stéréotypes.",
          ],
          ["cm1-ar3", "Mettre en œuvre un projet artistique et y assumer sa part dans un processus coopératif."],
          [
            "cm1-ar4",
            "Décrire et interroger avec un vocabulaire spécifique ses productions, celles des pairs et des œuvres.",
          ],
          ["cm1-ar5", "Justifier ses choix, de l'intention à la réalisation."],
          [
            "cm1-ar6",
            "Identifier quelques caractéristiques qui situent une œuvre dans une aire culturelle et une époque.",
          ],
        ],
      ],
      [
        "arts",
        "Éducation musicale",
        [
          ["cm1-ar7", "Reproduire et interpréter un modèle mélodique et rythmique ; interpréter un répertoire varié."],
          [
            "cm1-ar8",
            "Décrire et comparer des éléments sonores ; identifier ressemblances et différences entre deux extraits.",
          ],
          ["cm1-ar9", "Situer une œuvre musicale dans une aire géographique ou culturelle et dans le temps."],
          [
            "cm1-ar10",
            "Imaginer l'organisation d'éléments sonores et faire des propositions personnelles de création.",
          ],
          ["cm1-ar11", "Argumenter un jugement sur une musique en respectant le point de vue des autres."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [
          ["cm1-va1", "Connaitre les principaux changements à la puberté et comprendre qu'ils sont normaux."],
          [
            "cm1-va2",
            "Comprendre pourquoi se moquer de quelqu'un est néfaste ; parler des autres de manière positive.",
          ],
        ],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [
          [
            "cm1-va3",
            "Développer des relations constructives et résoudre des conflits ; exprimer consentement ou refus.",
          ],
          [
            "cm1-va4",
            "Définir et reconnaitre le harcèlement, savoir que la victime n'est jamais responsable et demander de l'aide (3018).",
          ],
        ],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          ["cm1-va5", "Définir stéréotypes et préjugés et comprendre leur lien avec les discriminations."],
          ["cm1-va6", "Comprendre qu'on peut choisir librement une activité ou un métier, fille ou garçon."],
        ],
      ],
    ],
  ],
  [
    "CM2",
    [
      [
        "francais",
        "Lecture — Lire avec fluidité",
        [
          [
            "cm2-fr1",
            "Lire à voix haute, après préparation, un texte long en respectant ponctuation, liaisons et unités syntaxiques.",
          ],
          ["cm2-fr2", "Lire correctement à une vitesse moyenne visée de 120 mots par minute."],
          ["cm2-fr3", "Lire avec aisance et expression un texte travaillé, en travaillant sa mise en voix."],
        ],
      ],
      [
        "francais",
        "Lecture — Comprendre des textes, des documents et des images",
        [
          ["cm2-fr4", "Lire en autonomie des textes de plus en plus longs et complexes."],
          ["cm2-fr5", "Restituer l'essentiel d'un texte contenant des informations explicites et implicites."],
          ["cm2-fr6", "Reconnaitre et nommer les principaux genres littéraires à l'aide de critères travaillés."],
          [
            "cm2-fr7",
            "Reconnaitre les éléments d'un document composite et rapprocher deux documents de genres différents.",
          ],
          [
            "cm2-fr8",
            "Prélever et combiner des informations (avec inférences) pour donner un sens global aux documents.",
          ],
        ],
      ],
      [
        "francais",
        "Lecture — Lire une œuvre et se l'approprier",
        [
          ["cm2-fr9", "Relier le texte lu à d'autres œuvres, à des références culturelles et à ses expériences."],
          ["cm2-fr10", "Développer le plaisir de lire, s'engager et persévérer dans sa lecture."],
        ],
      ],
      [
        "francais",
        "Écriture",
        [
          ["cm2-fr11", "Copier et produire des textes à la main de manière fluide ; acquérir des stratégies de copie."],
          [
            "cm2-fr12",
            "Écrire pour comparer deux documents et expliquer un point de vue intégrant plusieurs documents.",
          ],
          ["cm2-fr13", "Reformuler l'essentiel d'une leçon, y compris sous forme schématique."],
          ["cm2-fr14", "Décrire et dialoguer à l'écrit ; écrire au quotidien des textes personnels."],
          [
            "cm2-fr15",
            "Respecter en autonomie les codes de l'écrit et appliquer les principes de la cohérence textuelle.",
          ],
          ["cm2-fr16", "Utiliser le brouillon et améliorer son texte (pistes, pairs, autoévaluation)."],
        ],
      ],
      [
        "francais",
        "Oral",
        [
          ["cm2-fr17", "Adopter une posture d'auditeur active et comprendre un message oral d'un tiers ou d'un média."],
          ["cm2-fr18", "Produire un discours oral clair et organisé pour raconter, expliquer, argumenter, justifier."],
          ["cm2-fr19", "Faire vivre un texte par une lecture expressive devant un public."],
          ["cm2-fr20", "Prendre la parole en respectant les codes et adapter son discours à la situation."],
          ["cm2-fr21", "Construire une analyse collective et porter un regard critique sur l'oral produit."],
        ],
      ],
      [
        "francais",
        "Vocabulaire",
        [
          ["cm2-fr22", "Acquérir un vocabulaire précis dans différents univers de référence."],
          ["cm2-fr23", "Utiliser le contexte, la morphologie et les dictionnaires pour comprendre les mots inconnus."],
          ["cm2-fr24", "Approfondir la polysémie et les relations morphologiques et sémantiques entre les mots."],
          ["cm2-fr25", "Employer précisément le vocabulaire étudié et se l'approprier durablement."],
          [
            "cm2-fr26",
            "Écrire correctement les mots fréquents en s'appuyant sur les régularités et la formation des mots.",
          ],
        ],
      ],
      [
        "francais",
        "Grammaire et orthographe",
        [
          ["cm2-fr27", "Identifier les différents types de sujets, dont le sujet inversé dans des cas simples."],
          ["cm2-fr28", "Identifier groupe sujet, groupe verbal et groupe circonstanciel."],
          [
            "cm2-fr29",
            "Différencier attribut du sujet, COD et COI ; différencier compléments de temps, de lieu et de cause.",
          ],
          ["cm2-fr30", "Distinguer nature et fonction ; identifier prépositions et conjonctions de subordination."],
          ["cm2-fr31", "Identifier les pronoms personnels compléments et leurs variations."],
          ["cm2-fr32", "Aborder l'expansion du nom (complément du nom) et différencier épithète et attribut."],
          ["cm2-fr33", "Distinguer phrase simple et phrase complexe."],
          ["cm2-fr34", "Appliquer les chaines d'accords dans le groupe nominal, sujet/verbe et sujet/attribut."],
          ["cm2-fr35", "Accorder le participe passé avec être, et avec le COD pour les verbes étudiés avec avoir."],
          [
            "cm2-fr36",
            "Conjuguer le passé simple et le plus-que-parfait des verbes étudiés ; connaitre les temps composés.",
          ],
        ],
      ],
      [
        "maths",
        "Nombres entiers (jusqu'à 999 999 999)",
        [
          ["cm2-ma1", "Connaitre la suite écrite et orale des nombres jusqu'à 999 999 999 et la valeur des chiffres."],
          ["cm2-ma2", "Comparer, encadrer, intercaler, ordonner des nombres ; les placer sur une demi-droite graduée."],
          ["cm2-ma3", "Déterminer des multiples et des diviseurs, des diviseurs communs et des multiples communs."],
        ],
      ],
      [
        "maths",
        "Fractions",
        [
          [
            "cm2-ma4",
            "Interpréter, représenter, écrire et lire des fractions ; les encadrer, les placer, les comparer.",
          ],
          ["cm2-ma5", "Additionner et soustraire des fractions ; calculer le produit d'un entier et d'une fraction."],
          ["cm2-ma6", "Déterminer une fraction d'une quantité ou d'une grandeur."],
        ],
      ],
      [
        "maths",
        "Nombres décimaux",
        [
          ["cm2-ma7", "Utiliser les relations entre unités, dixièmes, centièmes et millièmes."],
          ["cm2-ma8", "Passer de l'écriture fractionnaire décimale à l'écriture à virgule, et réciproquement."],
          [
            "cm2-ma9",
            "Lire, écrire, placer, comparer, encadrer et ordonner des nombres décimaux ; donner l'arrondi à l'entier.",
          ],
        ],
      ],
      [
        "maths",
        "Calcul mental",
        [
          [
            "cm2-ma10",
            "Connaitre des faits numériques usuels, des relations entre fractions et leurs écritures décimales.",
          ],
          ["cm2-ma11", "Ajouter ou soustraire un entier à un décimal ; ajouter deux décimaux simples."],
          ["cm2-ma12", "Multiplier et diviser un décimal par 10, 100 ou 1 000."],
          ["cm2-ma13", "Calculer le double et la moitié d'un décimal ; diviser par 4 ou 8 ; multiplier par 5 ou 50."],
        ],
      ],
      [
        "maths",
        "Les quatre opérations",
        [
          ["cm2-ma14", "Estimer un résultat ; effectuer un calcul contenant une ou deux paires de parenthèses."],
          ["cm2-ma15", "Poser et effectuer la multiplication d'un décimal par un entier."],
          ["cm2-ma16", "Poser et effectuer des divisions décimales avec un diviseur à un chiffre."],
        ],
      ],
      [
        "maths",
        "Résolution de problèmes et algèbre",
        [
          ["cm2-ma17", "Résoudre des problèmes additifs, multiplicatifs et mixtes en une ou plusieurs étapes."],
          ["cm2-ma18", "Résoudre des problèmes de comparaison multiplicative, de dénombrement et d'optimisation."],
          ["cm2-ma19", "Résoudre des problèmes préparant à l'utilisation d'algorithmes."],
          ["cm2-ma20", "Trouver un nombre manquant et résoudre des problèmes algébriques."],
          ["cm2-ma21", "Exécuter ou produire un programme de calcul ; poursuivre une suite de nombres ou de motifs."],
        ],
      ],
      [
        "maths",
        "Grandeurs et mesures",
        [
          [
            "cm2-ma22",
            "Comparer et déterminer des aires ; utiliser cm², dm², m² et convertir ; aire du carré et du rectangle.",
          ],
          ["cm2-ma23", "Construire et comparer des angles ; savoir qu'un angle droit mesure 90°."],
          [
            "cm2-ma24",
            "Lire l'heure et mesurer des durées (heure, minute, seconde) ; résoudre des problèmes de durées.",
          ],
        ],
      ],
      [
        "maths",
        "Espace et géométrie",
        [
          ["cm2-ma25", "Utiliser le vocabulaire, les instruments, les notations et les codes de la géométrie."],
          ["cm2-ma26", "Reconnaitre et utiliser la perpendicularité et le parallélisme."],
          [
            "cm2-ma27",
            "Reconnaitre et nommer triangles, quadrilatères, trapèze, pentagone, hexagone selon leur définition.",
          ],
          ["cm2-ma28", "Construire des figures et élaborer un programme de construction."],
          ["cm2-ma29", "Construire sur quadrillage le symétrique d'une figure (axe vertical, horizontal ou diagonal)."],
          [
            "cm2-ma30",
            "Nommer et décrire les solides ; reconnaitre un patron de cube ou de pavé et construire un patron de cube.",
          ],
          ["cm2-ma31", "Comprendre et produire une suite d'instructions décrivant un déplacement."],
        ],
      ],
      [
        "maths",
        "Organisation et gestion de données",
        [
          [
            "cm2-ma32",
            "Recueillir des données et les présenter dans un tableau, un diagramme en barres ou un ensemble de points dans un repère.",
          ],
          [
            "cm2-ma33",
            "Lire et interpréter les données d'un tableau, d'un diagramme en barres, d'un diagramme circulaire ou d'une courbe.",
          ],
          [
            "cm2-ma34",
            "Résoudre des problèmes en une ou deux étapes en utilisant les données d'un tableau, d'un diagramme ou d'une courbe.",
          ],
        ],
      ],
      [
        "maths",
        "Probabilités",
        [
          [
            "cm2-ma35",
            "Identifier toutes les issues possibles d'une expérience aléatoire simple, et celles qui réalisent un évènement.",
          ],
          [
            "cm2-ma36",
            "Exprimer la probabilité d'un évènement sous la forme « a chances sur b » dans une situation d'équiprobabilité.",
          ],
          ["cm2-ma37", "Comparer des probabilités dans des cas simples."],
          ["cm2-ma38", "Comprendre la notion d'indépendance lors de la répétition de la même expérience aléatoire."],
          [
            "cm2-ma39",
            "Recenser dans un tableau ou un arbre toutes les issues possibles d'une expérience aléatoire en deux étapes.",
          ],
        ],
      ],
      [
        "maths",
        "Proportionnalité",
        [
          ["cm2-ma40", "Identifier une situation de proportionnalité."],
          ["cm2-ma41", "Résoudre un problème de proportionnalité."],
        ],
      ],
      ["maths", "Espace et géométrie", [["cm2-ma42", "Résoudre des problèmes portant sur des assemblages de cubes."]]],
      [
        "maths",
        "Calcul mental",
        [["cm2-ma43", "Ajouter ou soustraire 8, 9, 18, 19, 28, 29, …, 98 ou 99 à un nombre."]],
      ],
      [
        "sciences",
        "Matière, mouvements et signaux",
        [
          [
            "cm2-sc1",
            "Convertir des unités de masse ; mesurer le volume d'un liquide et d'un solide par déplacement de liquide.",
          ],
          ["cm2-sc2", "Mettre en évidence la conservation de la masse lors d'un mélange."],
          ["cm2-sc3", "Récupérer un solide dissous par évaporation et identifier les facteurs qui la favorisent."],
          ["cm2-sc4", "Différencier les états solide, liquide et gazeux ; observer et nommer les changements d'état."],
          ["cm2-sc5", "Décrire un mouvement (rectiligne, circulaire) et le mouvement de la Terre autour du Soleil."],
          [
            "cm2-sc6",
            "Réaliser un circuit électrique, identifier conducteurs et isolants et respecter les règles de sécurité.",
          ],
        ],
      ],
      [
        "sciences",
        "Corps humain et santé",
        [
          ["cm2-sc7", "Expliquer les besoins alimentaires selon l'âge, la croissance et l'activité physique."],
          ["cm2-sc8", "Nommer et localiser les organes de la digestion et décrire la transformation des aliments."],
          ["cm2-sc9", "Identifier le rôle de la circulation sanguine dans l'approvisionnement des organes."],
          [
            "cm2-sc10",
            "Catégoriser les aliments (bâtisseurs, énergétiques, fonctionnels) et lire les étiquettes alimentaires.",
          ],
          [
            "cm2-sc11",
            "Nommer les organes reproducteurs et leur fonction ; définir scientifiquement les menstruations.",
          ],
        ],
      ],
      [
        "sciences",
        "Objets techniques",
        [
          [
            "cm2-sc12",
            "Repérer les évolutions d'un objet technique selon les contextes et comparer des réponses à un besoin.",
          ],
          [
            "cm2-sc13",
            "Identifier les fonctions des composants d'un objet et associer solutions techniques et fonctions.",
          ],
          ["cm2-sc14", "Concevoir et fabriquer une maquette ; choisir un matériau selon une contrainte."],
          ["cm2-sc15", "Comprendre, modifier, tester et valider un programme agissant sur un objet technique."],
        ],
      ],
      [
        "hg",
        "Histoire",
        [
          ["cm2-hg1", "Connaitre le passage de la République à l'Empire (1792–1815) et les réformes napoléoniennes."],
          [
            "cm2-hg2",
            "Connaitre les lois, lieux, symboles et rites de la République (1848–1914) et l'empire colonial.",
          ],
          ["cm2-hg3", "Connaitre l'âge industriel et ses conséquences sur les modes de vie au XIXe siècle."],
          ["cm2-hg4", "Connaitre la Première Guerre mondiale : front, mobilisation, bilan humain."],
          [
            "cm2-hg5",
            "Connaitre la Seconde Guerre mondiale : Occupation, Résistance, persécution des Juifs et des Tsiganes.",
          ],
          [
            "cm2-hg6",
            "Connaitre la France depuis 1945 : Ve République, transformations de la société, construction européenne.",
          ],
          ["cm2-hg7", "Situer les périodes et les évènements étudiés sur une frise chronologique."],
        ],
      ],
      [
        "hg",
        "Géographie",
        [
          [
            "cm2-hg8",
            "Connaitre l'organisation du territoire français : villes, axes de transport, découpage administratif, régions.",
          ],
          [
            "cm2-hg9",
            "Comprendre que l'eau douce est une ressource limitée et connaitre ses usages et leurs concurrences.",
          ],
          ["cm2-hg10", "Distinguer l'Europe, continent, de l'Union européenne ; localiser dix pays membres."],
        ],
      ],
      [
        "emc",
        "Citoyenneté et nationalité",
        [
          ["cm2-em1", "Connaitre le lien entre citoyenneté et nationalité, les droits civils et politiques."],
          [
            "cm2-em2",
            "Connaitre le rôle politique des citoyens et les devoirs du citoyen (respecter les lois, contribuer).",
          ],
          [
            "cm2-em3",
            "Connaitre et respecter les symboles républicains ; savoir que la France est membre de l'Union européenne.",
          ],
        ],
      ],
      [
        "emc",
        "Libertés et droits fondamentaux",
        [
          ["cm2-em4", "Connaitre les droits et libertés fondamentaux (DDHC, DUDH, Charte de l'UE) et leurs limites."],
          ["cm2-em5", "Comprendre que la liberté d'expression s'exerce dans le cadre de la loi, y compris en ligne."],
        ],
      ],
      [
        "emc",
        "Respecter les droits de tous",
        [
          [
            "cm2-em6",
            "Déconstruire préjugés et stéréotypes et reconnaitre les atteintes aux personnes punies par la loi.",
          ],
          ["cm2-em7", "Comprendre le rôle du témoin et l'importance de signaler discriminations et harcèlement."],
        ],
      ],
      [
        "emc",
        "À l'école laïque",
        [
          [
            "cm2-em8",
            "Expliquer pourquoi l'école est laïque et discerner les comportements qui remettent en cause la laïcité.",
          ],
        ],
      ],
      [
        "eps",
        "Se déplacer pour agir dans l'espace et sur une durée",
        [
          ["cm2-ep1", "Partir vite à différents signaux et courir à pleine vitesse ; se transmettre un relais."],
          ["cm2-ep2", "Franchir des obstacles sans ralentir ; courir longtemps en régulant son allure."],
          ["cm2-ep3", "Construire une course d'élan et une impulsion pour sauter et lancer loin."],
          ["cm2-ep4", "Se repérer dans un espace partiellement connu à l'aide de repères simples et variés."],
          ["cm2-ep5", "Mesurer précisément une action motrice, sans jugement de valeur."],
        ],
      ],
      [
        "eps",
        "Construire des équilibres (environnements inhabituels)",
        [
          ["cm2-ep6", "Rouler vers l'arrière, se déplacer corps renversé, se suspendre."],
          ["cm2-ep7", "Se déplacer de façon coordonnée sur une paroi verticale."],
          ["cm2-ep8", "Circuler et glisser avec un moyen de locomotion, seul et en groupe."],
          ["cm2-ep9", "Se déplacer dans l'eau grâce à un nouvel équilibre horizontal."],
          ["cm2-ep10", "Agir en sécurité pour soi et pour les autres."],
        ],
      ],
      [
        "eps",
        "S'exprimer avec son corps",
        [
          ["cm2-ep11", "Enrichir ses actions à visée artistique et les coordonner dans l'espace scénique."],
          ["cm2-ep12", "Enrichir un enchainement artistique fluide et mémorisé ; se présenter en tant qu'artiste."],
          ["cm2-ep13", "Apprécier une prestation avec précision et donner des conseils."],
        ],
      ],
      [
        "eps",
        "Coopérer et s'opposer",
        [
          ["cm2-ep14", "Coordonner plusieurs actions d'opposition et orienter ses déplacements vers la cible."],
          ["cm2-ep15", "Mener un projet d'action individuel ou collectif."],
          ["cm2-ep16", "Faire respecter les règles du jeu et coopérer dans l'organisation du jeu."],
        ],
      ],
      [
        "anglais",
        "Compréhension de l'oral",
        [
          ["cm2-lv1", "Repérer des indices sonores simples et isoler des informations dans un message explicite."],
          ["cm2-lv2", "Suivre l'idée générale de textes oraux variés sur un sujet familier."],
        ],
      ],
      [
        "anglais",
        "Expression orale",
        [
          ["cm2-lv3", "Lire à voix haute avec expressivité un court texte préparé."],
          ["cm2-lv4", "Raconter brièvement un évènement ou une histoire à partir de mots-clés."],
          ["cm2-lv5", "Décrire son environnement proche et ses activités avec des mots simples."],
          ["cm2-lv6", "Poser des questions simples et y répondre ; marquer son accord ou son désaccord."],
          ["cm2-lv7", "Demander des précisions et reformuler pour assurer la compréhension mutuelle."],
        ],
      ],
      [
        "anglais",
        "Écrit",
        [
          [
            "cm2-lv8",
            "Identifier la nature d'un support écrit et en repérer le thème ; comprendre des consignes courtes.",
          ],
          [
            "cm2-lv9",
            "Écrire sur soi et sur des personnages ; décrire des objets ou des lieux familiers avec des connecteurs simples.",
          ],
          ["cm2-lv10", "Rédiger un courrier bref ou un message en ligne très simple à partir d'un modèle."],
        ],
      ],
      [
        "anglais",
        "Médiation",
        [
          ["cm2-lv11", "Transmettre et relier des informations simples ; reformuler une consigne pour le groupe."],
          [
            "cm2-lv12",
            "Identifier une similitude ou une différence culturelle et signaler une incompréhension culturelle.",
          ],
        ],
      ],
      [
        "arts",
        "Arts plastiques",
        [
          ["cm2-ar1", "Choisir et mobiliser gestes, outils et matériaux en fonction des effets qu'ils produisent."],
          [
            "cm2-ar2",
            "Représenter le monde environnant ou donner forme à son imaginaire ; s'éloigner des stéréotypes.",
          ],
          ["cm2-ar3", "Mettre en œuvre un projet artistique et y assumer sa part dans un processus coopératif."],
          [
            "cm2-ar4",
            "Décrire et interroger avec un vocabulaire spécifique ses productions, celles des pairs et des œuvres.",
          ],
          ["cm2-ar5", "Justifier ses choix, de l'intention à la réalisation."],
          [
            "cm2-ar6",
            "Identifier quelques caractéristiques qui situent une œuvre dans une aire culturelle et une époque.",
          ],
        ],
      ],
      [
        "arts",
        "Éducation musicale",
        [
          ["cm2-ar7", "Reproduire et interpréter un modèle mélodique et rythmique ; interpréter un répertoire varié."],
          [
            "cm2-ar8",
            "Décrire et comparer des éléments sonores ; identifier ressemblances et différences entre deux extraits.",
          ],
          ["cm2-ar9", "Situer une œuvre musicale dans une aire géographique ou culturelle et dans le temps."],
          [
            "cm2-ar10",
            "Imaginer l'organisation d'éléments sonores et faire des propositions personnelles de création.",
          ],
          ["cm2-ar11", "Argumenter un jugement sur une musique en respectant le point de vue des autres."],
        ],
      ],
      [
        "evar",
        "Se connaitre, vivre et grandir avec son corps",
        [
          [
            "cm2-va1",
            "Connaitre les changements du corps à la puberté et savoir qu'ils ne surviennent pas au même moment.",
          ],
          ["cm2-va2", "Nommer les organes reproducteurs ; savoir ce que sont les règles, sans tabou ni moquerie."],
        ],
      ],
      [
        "evar",
        "Rencontrer les autres et construire des relations",
        [
          ["cm2-va3", "Nommer les sentiments éprouvés dans les relations et exprimer ses émotions."],
          ["cm2-va4", "Demander et respecter le consentement ; exprimer son accord ou son refus."],
          [
            "cm2-va5",
            "Reconnaitre les violences (verbales, physiques, sexistes, sexuelles) et savoir chercher de l'aide (119, 3018).",
          ],
        ],
      ],
      [
        "evar",
        "Trouver sa place dans la société",
        [
          ["cm2-va6", "Comprendre la majorité numérique et devenir acteur de sa protection sur Internet."],
          ["cm2-va7", "Identifier un adulte de confiance si quelque chose vu en ligne perturbe ou fait peur."],
        ],
      ],
    ],
  ],
];
PROG_CP.forEach(objectif => (objectif.n = "CP"));
/** Tous les attendus, de la petite section au CM2, rangés par niveau : `{ id, d, dom, t, n (niveau) }`. */
const PROG_TOUT = [
  ...PROG_CP,
  ...PROG_NIV_SRC.flatMap(([niveau, liste]) =>
    liste.flatMap(([discipline, dom, items]) =>
      items.map(([id, titre]) => ({ id, discipline, dom, titre: titre, n: niveau }))
    )
  ),
].sort(
  (premier, second) =>
    RES_NIV.indexOf(/** @type {string} */ (premier.n)) - RES_NIV.indexOf(/** @type {string} */ (second.n))
);
declarerProgrammes(PROG_TOUT);

/** Les disciplines à proposer pour une compétence : « Questionner le monde » seulement si un de ces niveaux l'a au programme, ou si
 *  la classe l'emploie déjà. @param {string[]} niveaux @param {Array<{disc: string}>} competences celles de la classe */
const disciplinesAProposer = (niveaux, competences) =>
  RES_DISC.filter(
    ({ k: cle }) =>
      cle !== "qlm" ||
      competences.some(({ disc }) => disc === cle) ||
      PROG_TOUT.some(attendu => attendu.discipline === cle && niveaux.includes(/** @type {string} */ (attendu.n)))
  );

/** La rentrée où les programmes de 2026 (sciences, histoire et géographie, EPS, langues) s'appliquent à ces niveaux ; au CP et au
 *  CM1, c'est celle de 2026 (article 3 de chaque arrêté : B.O. n° 12, 22 et 24 de 2026). */
const RENTREE_DES_AUTRES_NIVEAUX = 2027;
const NIVEAUX_DE_2027 = ["CE1", "CE2", "CM2"];
const DISCIPLINES_DE_2026 = ["qlm", "sciences", "hg", "eps", "anglais"];
/** Ce qu'il faut savoir d'une liste d'attendus dont une partie ne s'applique pas encore ; « » s'il n'y a rien à dire.
 *  @param {Attendu[]} attendus @param {number} annee celle de la rentrée en cours @returns {string} */
function rentreeDesAttendus(attendus, annee) {
  const concernes = NIVEAUX_DE_2027.filter(niveau =>
    attendus.some(attendu => attendu.n === niveau && DISCIPLINES_DE_2026.includes(attendu.discipline))
  );
  if (annee >= RENTREE_DES_AUTRES_NIVEAUX || !concernes.length) return "";
  const niveaux = concernes.length > 1 ? `${concernes.slice(0, -1).join(", ")} et ${concernes.at(-1)}` : concernes[0];
  return `${niveaux} : programme de 2026, appliqué à la rentrée ${RENTREE_DES_AUTRES_NIVEAUX}.`;
}

export { RES_NIV, RES_NIV_NOM, PROG_TOUT, disciplinesAProposer, rentreeDesAttendus };

/* Banque de l'Atelier, sciences et technologie : les fiches du CP au CM2 (lot E, 21 novembre 2026).
   Couche : fonctions (atelier/), données. Emploie banque.js (AtelierBanque.O : les outils d'écriture).
   Données : des thèmes de fiches, ajoutés au domaine « sci » par AtelierBanque.ajouter ; parties du programme de cycle 2 de
     juin 2026 (le vivant, la matière, le corps humain et la santé, les objets techniques), reprises au cycle 3. Dessins de
     l'imagier (faits en code) ; au CP, les consignes se lisent avec l'enseignant et l'élève répond par le dessin, la
     couleur ou une case. Corrigés dans la note (pour l'enseignant, jamais imprimée).
   Accroches : AtelierBanque.ajouter("sci", …). */
import { AtelierBanque } from "./banque.js";

{
  const {
    texte: blocTexte,
    fig,
    ico,
    tab,
    reponse: blocReponse,
    image: blocImage,
    rel,
    etq,
    frise,
    graph,
    sons,
    dessins,
  } = AtelierBanque.O;
  /* une case à cocher sous chaque dessin */
  const caseSous = (
    /** @type {string} */ k,
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ pas
  ) => [sons(x + (pas - 9) / 2, y, 1)];
  AtelierBanque.ajouter("sci", [
    {
      id: "sci-cp-vivant",
      niveau: "CP",
      sous: "vivant",
      titre: "Vivant ou non vivant ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const lignes = estA4
          ? [
              "chat",
              "caillou",
              "arbre",
              "ballon",
              "poisson",
              "voiture",
              "fleur",
              "robot",
              "champignon",
              "chaise",
              "oiseau",
              "lune",
            ]
          : ["chat", "caillou", "arbre", "ballon", "poisson", "voiture", "fleur", "robot"];
        return [
          {
            i: "coche",
            consigne: "Coche la case sous chaque être vivant.",
            objets: dessins(lignes, largeurPage, 4, estA4 ? 28 : 22, {}, caseSous, 10),
          },
          {
            i: "colorie",
            consigne: "Dessine un être vivant que tu vois dans la cour.",
            objets: [fig(0, 0, largeurPage, estA4 ? 70 : 40)],
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : vivants chat, arbre, poisson, fleur" +
        (estA4
          ? ", champignon, oiseau ; non vivants caillou, ballon, voiture, robot, chaise, lune."
          : " ; non vivants caillou, ballon, voiture, robot.") +
        " Critères simples : il naît, se nourrit, grandit, se reproduit, meurt. Le robot bouge mais n'est pas vivant.",
    },
    {
      id: "sci-cp-eau",
      niveau: "CP",
      sous: "matiere",
      titre: "L'eau : solide ou liquide ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "coche",
          consigne: "Coche la case sous l'eau solide (on peut la prendre dans la main).",
          objets: dessins(["glacon", "verre", "flocon", "pluie"], largeurPage, 4, estA4 ? 30 : 22, {}, caseSous, 10),
        },
        {
          i: "colorie",
          consigne: "Le glaçon est resté au soleil. Dessine ce qu'il est devenu.",
          objets: estA4
            ? [blocImage(0, 0, 30, "glacon"), ico(40, 11, "fleche", 8), fig(58, 0, 80, 36)]
            : [blocImage(0, 0, 22, "glacon"), ico(30, 8, "fleche", 8), fig(46, 0, 50, 28)],
        },
        ...(estA4
          ? [
              {
                i: "colorie",
                consigne: "Colorie ce qui coule (ce qui est liquide).",
                objets: dessins(["lait", "pain", "verre", "caillou", "fromage", "pluie"], largeurPage, 6, 28),
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : eau solide : glaçon, flocon (neige) ; eau liquide : verre d'eau, pluie. Le glaçon fond : il devient de l'eau liquide" +
        (estA4 ? ". Liquides : lait, verre d'eau, pluie ; solides : pain, caillou, fromage." : ".") +
        " Manipuler avant (glaçons dans une barquette, au chaud).",
    },
    {
      id: "sci-cp-aliments",
      niveau: "CP",
      sous: "corps",
      titre: "D'où viennent les aliments ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const lignes = estA4
          ? [
              "lait",
              "pomme",
              "oeuf",
              "pain",
              "carotte",
              "fromage",
              "poisson",
              "banane",
              "cerise",
              "tomate",
              "gateau",
              "verre",
            ]
          : ["lait", "pomme", "oeuf", "pain", "carotte", "fromage", "poisson", "banane"];
        return [
          {
            i: "colorie",
            consigne: "Colorie la case en vert si l'aliment vient d'une plante, en rouge s'il vient d'un animal.",
            objets: dessins(lignes, largeurPage, 4, estA4 ? 26 : 22, {}, caseSous, 10),
          },
          {
            i: "relie",
            consigne: "Relie l'aliment à l'animal ou à la plante qui le donne.",
            objets: [
              rel(0, 0, estA4 ? 110 : largeurPage, "lait ; oeuf ; pomme", "arbre ; vache ; poule", {
                dessinsAGauche: true,
                dessinsADroite: true,
                pas: estA4 ? 22 : 17,
              }),
            ],
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : plante (vert) : pomme, pain (blé), carotte, banane" +
        (estA4 ? ", cerise, tomate" : "") +
        " ; animal (rouge) : lait, œuf, fromage, poisson" +
        (estA4 ? ". Gâteau : les deux (farine, œufs, lait) ; eau : ni l'un ni l'autre (à discuter)." : ".") +
        " Lait : vache ; œuf : poule ; pomme : arbre (pommier). Approche positive : aucun relevé de ce que mangent les familles.",
    },
    {
      id: "sci-ce1-sens",
      niveau: "CE1",
      sous: "corps",
      titre: "Les cinq sens",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque partie du corps au sens qu'elle permet.",
          objets: [
            rel(
              0,
              0,
              estA4 ? 140 : largeurPage,
              "oeil ; oreille ; nez ; bouche ; main",
              "le goût ; le toucher ; la vue ; l'odorat ; l'ouïe",
              { dessinsAGauche: true, taille: 16, pas: estA4 ? 20 : 17 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Quel sens utilises-tu ?",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Pour…", "j'utilise…"],
                ["écouter une chanson", ""],
                ["sentir une fleur", ""],
                ["regarder un livre", ""],
                ...(estA4
                  ? [
                      ["goûter une soupe", ""],
                      ["caresser un chat", ""],
                    ]
                  : []),
              ],
              { largeurPremiereColonne: 1.6, hauteurLigne: estA4 ? 11 : 9, aligne: "gauche" }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : œil, la vue ; oreille, l'ouïe ; nez, l'odorat ; bouche, le goût ; main, le toucher (la peau). L'ouïe, l'odorat, la vue" +
        (estA4 ? ", le goût, le toucher." : "."),
    },
    {
      id: "sci-ce1-regime",
      niveau: "CE1",
      sous: "vivant",
      titre: "Que mangent les animaux ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque animal à ce qu'il mange.",
          objets: [
            rel(
              0,
              0,
              estA4 ? 110 : largeurPage,
              "lapin ; abeille ; hibou ; escargot",
              "souris ; feuille ; carotte ; fleur",
              {
                dessinsAGauche: true,
                dessinsADroite: true,
                pas: estA4 ? 26 : 22,
              }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "decoupe",
                consigne: "Découpe les étiquettes. Colle chaque animal dans la bonne colonne.",
                objets: [
                  etq(
                    0,
                    0,
                    largeurPage,
                    "le lapin ; le lion ; la vache ; le hibou ; le mouton ; le chat ; l'escargot ; le loup",
                    { taille: 14 }
                  ),
                ],
              },
              {
                i: "colle",
                objets: [
                  tab(
                    0,
                    0,
                    largeurPage,
                    [
                      ["Il mange des plantes.", "Il mange d'autres animaux."],
                      ["", ""],
                      ["", ""],
                      ["", ""],
                      ["", ""],
                    ],
                    { hauteurLigne: 12 }
                  ),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : lapin, carotte ; abeille, fleur (nectar) ; hibou, souris ; escargot, feuille" +
        (estA4 ? ". Plantes : lapin, vache, mouton, escargot ; autres animaux : lion, hibou, chat, loup." : ".") +
        " Le chat de la maison mange des croquettes, mais dans la nature il chasse.",
    },
    {
      id: "sci-ce1-objets",
      niveau: "CE1",
      sous: "objets",
      titre: "À quoi servent les objets ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque objet à ce qu'il permet de faire.",
          objets: [
            rel(
              0,
              0,
              largeurPage,
              estA4
                ? "ciseaux ; parapluie ; lunettes ; horloge ; ampoule ; velo"
                : "ciseaux ; parapluie ; lunettes ; horloge ; ampoule",
              estA4
                ? "éclairer ; se déplacer ; couper ; lire l'heure ; mieux voir ; se protéger de la pluie"
                : "lire l'heure ; couper ; éclairer ; se protéger de la pluie ; mieux voir",
              { dessinsAGauche: true, taille: estA4 ? 16 : 14, pas: estA4 ? 22 : 16 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "coche",
                consigne: "Naturel ou fabriqué par l'être humain ? Écris N ou F.",
                objets: [
                  blocTexte(
                    0,
                    0,
                    largeurPage,
                    "un caillou ....     une chaise ....     une feuille ....\nun crayon ....     une pomme ....     un vélo ....",
                    { taille: 14, interligne: 2 }
                  ),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : ciseaux, couper ; parapluie, se protéger de la pluie ; lunettes, mieux voir ; horloge, lire l'heure ; ampoule, éclairer" +
        (estA4 ? " ; vélo, se déplacer. N : caillou, feuille, pomme ; F : chaise, crayon, vélo." : ".") +
        " Un objet technique répond à un besoin.",
    },
    {
      id: "sci-ce2-temperatures",
      niveau: "CE2",
      sous: "matiere",
      titre: "Lire des températures sur un graphique",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "La classe a relevé la température à midi, chaque jour.",
          objets: [
            graph(
              0,
              0,
              estA4 ? 160 : largeurPage,
              estA4 ? 72 : 60,
              "lundi : 8 ; mardi : 11 ; mercredi : 9 ; jeudi : 14 ; vendredi : 12",
              { titre: "Température à midi (en °C)", max: 16, pas: 2 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Réponds.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              [
                "Quel jour a-t-il fait le plus chaud ? ............",
                "Quelle température mardi ? ........ °C",
                "De combien de degrés la température a-t-elle monté entre lundi et jeudi ? ........",
                ...(estA4
                  ? [
                      "Quel jour a-t-il fait le plus frais ? ............",
                      "Range les jours du plus frais au plus chaud : ...............................................",
                    ]
                  : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : jeudi ; 11 °C ; 14 − 8 = 6 degrés" +
        (estA4 ? " ; lundi ; lundi, mercredi, mardi, vendredi, jeudi." : ".") +
        " Relevé fait avec un thermomètre à l'ombre, à la même heure chaque jour.",
    },
    {
      id: "sci-cm1-chaines",
      niveau: "CM1",
      sous: "vivant",
      titre: "Les chaînes alimentaires",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la chaîne alimentaire : la flèche veut dire « est mangé par ».",
          objets: [
            blocImage(0, 0, 22, "feuille"),
            ico(28, 8, "fleche", 8),
            blocImage(42, 0, 22, "escargot"),
            ico(70, 8, "fleche", 8),
            blocImage(84, 0, 22, "oiseau"),
          ],
        },
        {
          i: "ecris",
          consigne: "Complète la chaîne : écris ou dessine le dernier maillon.",
          objets: [
            blocImage(0, 0, 22, "carotte"),
            ico(28, 8, "fleche", 8),
            blocImage(42, 0, 22, "lapin"),
            ico(70, 8, "fleche", 8),
            fig(84, 0, 30, 22),
          ],
        },
        {
          i: "relie",
          consigne: "Relie chaque mot à sa définition.",
          objets: [
            rel(
              0,
              0,
              largeurPage,
              estA4
                ? "un herbivore ; un carnivore ; un omnivore ; un végétal"
                : "un herbivore ; un carnivore ; un omnivore",
              estA4
                ? "il fabrique sa propre matière ; il mange de tout ; il mange des plantes ; il mange d'autres animaux"
                : "il mange de tout ; il mange des plantes ; il mange d'autres animaux",
              { taille: 14, pas: 11 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "ecris",
                consigne: "Invente une chaîne alimentaire de trois êtres vivants.",
                objets: [blocReponse(0, 0, largeurPage, "", { n: 2 })],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : le lapin est mangé par le renard (ou la buse) ; herbivore : il mange des plantes ; carnivore : d'autres animaux ; omnivore : de tout" +
        (estA4
          ? " ; végétal : il fabrique sa propre matière (producteur). Exemple : herbe, sauterelle, grenouille."
          : ".") +
        " Une chaîne commence toujours par un producteur, le plus souvent un végétal (dans l'eau, des algues).",
    },
    {
      id: "sci-cm2-etats-eau",
      niveau: "CM2",
      sous: "matiere",
      titre: "Les changements d'état de l'eau",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne:
            "Lis la frise. Attention : l'eau s'évapore aussi sans bouillir, lentement. C'est ainsi qu'une flaque sèche.",
          objets: [
            frise(0, 0, largeurPage, {
              cases: "glace (solide) ; eau (liquide) ; vapeur d'eau (gaz)",
              bornes: "0 °C ; 100 °C",
              taille: estA4 ? 14 : 12,
            }),
          ],
        },
        {
          i: "ecris",
          consigne: "Nomme chaque changement d'état.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              "De la glace à l'eau liquide : ....................\nDe l'eau liquide à la glace : ....................\nDe" +
                " l'eau liquide à la vapeur : ....................\nDe la vapeur à l'eau liquide : ....................",
              { taille: estA4 ? 16 : 14, interligne: 2 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "relie",
                consigne: "Relie chaque changement d'état à un exemple.",
                objets: [
                  rel(
                    0,
                    0,
                    largeurPage,
                    "la fusion ; la solidification ; l'ébullition ; l'évaporation ; la condensation",
                    "de la buée sur la vitre ; l'eau bout dans la casserole ; un glaçon fond dans le verre ; le linge sèche sur le fil ; l'eau gèle au congélateur",
                    { taille: 15, pas: 15 }
                  ),
                ],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : la fusion ; la solidification ; la vaporisation (ébullition à 100 °C, ou évaporation, lente, à toute température) ; la condensation" +
        (estA4
          ? ". Fusion : le glaçon fond ; solidification : l'eau gèle ; ébullition : l'eau bout ; évaporation : le linge sèche ; condensation : la buée."
          : ".") +
        " Températures pour l'eau pure, au niveau de la mer.",
    },
    {
      id: "sci-modele-animal",
      niveaux: ["CP", "CE1", "CE2"],
      sous: "vivant",
      titre: "Modèle : la carte d'identité d'un animal",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        { i: "colorie", consigne: "Je dessine l'animal.", objets: [fig(0, 0, largeurPage, estA4 ? 90 : 60)] },
        {
          i: "ecris",
          consigne: "Sa carte d'identité",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Son nom", ""],
                ["Où il vit", ""],
                ["Ce qu'il mange", ""],
                ["Comment il se déplace", ""],
                ["Son petit", ""],
              ],
              {
                entete: false,
                titres1: true,
                largeurPremiereColonne: 1.4,
                hauteurLigne: estA4 ? 16 : 11,
                aligne: "gauche",
              }
            ),
          ],
        },
      ],
      note: "Modèle à photocopier pour chaque animal étudié (élevage de la classe, sortie, album documentaire). Au CP : réponses dictées à l'adulte ou dessinées.",
    },
    {
      id: "sci-modele-experience",
      niveaux: ["CE1", "CE2", "CM1", "CM2"],
      sous: "matiere",
      titre: "Modèle : je fais une expérience",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "cherche",
          consigne: "Ma question",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 2 : 1, esp: 9 })],
        },
        {
          i: "ecris",
          consigne: "Je pense que…",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 2 : 1, esp: 9 })],
        },
        { i: "colorie", consigne: "Mon expérience (je dessine)", objets: [fig(0, 0, largeurPage, estA4 ? 64 : 40)] },
        { i: "lis", consigne: "J'observe", objets: [blocReponse(0, 0, largeurPage, "", { n: 2, esp: 9 })] },
        {
          i: "etoile",
          consigne: "Je retiens",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 3 : 1, esp: 9 })],
        },
      ],
      note: "Modèle de la démarche d'investigation : question, hypothèse, expérience, observation, conclusion.",
    },
  ]);
}

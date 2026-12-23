/* Banque de l'Atelier, langues vivantes (anglais) : les fiches du CP au CM2 (lot E, 21 novembre 2026).
   Couche : données (atelier/). Emploie banque.js (AtelierBanque.O : les outils d'écriture).
   Données : des thèmes de fiches, ajoutés au domaine « lv » par AtelierBanque.ajouter. Au CP, tout passe par l'oral :
     l'élève écoute et colorie, entoure ; les énoncés à dire sont dans la note (jamais sur la page élève). Ensuite, des mots
     écrits à relier aux dessins de l'imagier. Corrigés dans la note.
   Accroches : AtelierBanque.ajouter("lv", …). */
import { AtelierBanque } from "./banque.js";

{
  const { texte: blocTexte, tab, reponse: blocReponse, image: blocImage, rel, graph, sons, dessins } = AtelierBanque.O;
  AtelierBanque.ajouter("lv", [
    {
      id: "lv-cp-colours",
      niveau: "CP",
      sous: "lexique",
      titre: "Anglais : les couleurs (Listen and colour)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "ecoute",
          consigne: "Écoute et colorie. (Listen and colour.)",
          objets: dessins(
            estA4
              ? ["pomme", "banane", "ballon", "fleur", "voiture", "etoile"]
              : ["pomme", "banane", "fleur", "voiture"],
            largeurPage,
            estA4 ? 3 : 2,
            estA4 ? 40 : 34,
            { enNoirEtBlanc: true }
          ),
        },
        {
          i: "ecoute",
          consigne: "Écoute et colorie les ronds. (Colour the circles.)",
          objets: [sons(0, 0, 6, { forme: "ronds", h: 12 })],
        },
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "À dire : « The apple is red. The banana is yellow. " +
        (estA4
          ? "The ball is blue. The flower is pink. The car is green. The star is orange. »"
          : "The flower is pink. The car is green. »") +
        " Ronds : « red, blue, yellow, green, pink, orange » (dans l'ordre que vous voulez, en le notant).",
    },
    {
      id: "lv-cp-numbers",
      niveau: "CP",
      sous: "lexique",
      titre: "Anglais : les nombres de 1 à 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const lignes = estA4
          ? ["3   7   1   9   5", "8   2   6   10   4", "5   1   10   3   7", "9   4   2   8   6", "6   10   7   1   3"]
          : ["3   7   1   9   5", "8   2   6   10   4", "5   1   10   3   7"];
        return [
          {
            i: "ecoute",
            consigne: "Écoute et entoure le nombre. (Listen and circle.)",
            objets: [
              blocTexte(0, 0, largeurPage, lignes.join("\n"), { taille: 22, interligne: 1.6, alignement: "centre" }),
            ],
          },
          {
            i: "ecoute",
            consigne: "Écoute et colorie autant de ronds. (Count and colour.)",
            objets: (estA4 ? [0, 1, 2] : [0, 1]).flatMap(rangee => [
              sons(0, rangee * 14, 5, { forme: "ronds", h: 10 }),
              sons(64, rangee * 14, 5, { forme: "ronds", h: 10 }),
            ]),
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "À dire, une ligne après l'autre : « seven », « two », « ten »" +
        (estA4 ? ", « four », « six »" : "") +
        ". Ronds : « three », « eight »" +
        (estA4 ? ", « five »" : "") +
        " (dix ronds par ligne).",
    },
    {
      id: "lv-ce1-animals",
      niveau: "CE1",
      sous: "lexique",
      titre: "Anglais : les animaux (animals)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie le dessin au mot. (Match.)",
          objets: [
            rel(
              0,
              0,
              estA4 ? 140 : largeurPage,
              estA4
                ? "chat ; chien ; lapin ; poisson ; oiseau ; souris ; vache"
                : "chat ; chien ; lapin ; poisson ; oiseau",
              estA4
                ? "a bird ; a cat ; a cow ; a fish ; a dog ; a mouse ; a rabbit"
                : "a fish ; a dog ; a bird ; a cat ; a rabbit",
              { dessinsAGauche: true, taille: 16, pas: estA4 ? 20 : 19 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "ecris",
                consigne: "Écris le nom de l'animal en anglais.",
                objets: [
                  blocImage(0, 0, 22, "lion"),
                  blocReponse(28, 8, 60, ""),
                  blocImage(100, 0, 22, "canard"),
                  blocReponse(128, 8, 60, ""),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : chat, a cat ; chien, a dog ; lapin, a rabbit ; poisson, a fish ; oiseau, a bird" +
        (estA4 ? " ; souris, a mouse ; vache, a cow ; lion, a lion ; canard, a duck." : ".") +
        " Dire les mots avant de les lire.",
    },
    {
      id: "lv-ce2-food",
      niveau: "CE2",
      sous: "communiquer",
      titre: "Anglais : la nourriture (I like…)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie le dessin au mot. (Match.)",
          objets: [
            rel(
              0,
              0,
              estA4 ? 140 : largeurPage,
              estA4
                ? "pomme ; banane ; carotte ; fromage ; lait ; pain ; oeuf ; gateau"
                : "pomme ; banane ; carotte ; fromage ; lait",
              estA4
                ? "bread ; an apple ; cheese ; a cake ; a carrot ; milk ; an egg ; a banana"
                : "milk ; an apple ; a carrot ; a banana ; cheese",
              { dessinsAGauche: true, taille: estA4 ? 17 : 15, pas: estA4 ? 20 : 18 }
            ),
          ],
        },
        {
          i: "coche",
          consigne: "Coche : I like… ou I don't like…",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["", "I like", "I don't like"],
                ["apples", "", ""],
                ["carrots", "", ""],
                ["cheese", "", ""],
                ...(estA4
                  ? [
                      ["cake", "", ""],
                      ["milk", "", ""],
                    ]
                  : []),
              ],
              { titres1: true, largeurPremiereColonne: 1.4, hauteurLigne: 9 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : pomme, an apple ; banane, a banana ; carotte, a carrot ; fromage, cheese ; lait, milk" +
        (estA4 ? " ; pain, bread ; œuf, an egg ; gâteau, a cake." : ".") +
        " À l'oral : « I like apples. I don't like milk. »",
    },
    {
      id: "lv-cm1-weather",
      niveau: "CM1",
      sous: "communiquer",
      titre: "Anglais : la météo (the weather)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie le dessin à la phrase. (Match.)",
          objets: [
            rel(
              0,
              0,
              estA4 ? 140 : largeurPage,
              "soleil ; pluie ; nuage ; flocon",
              "It's snowing. ; It's sunny. ; It's raining. ; It's cloudy.",
              { dessinsAGauche: true, taille: 15, pas: estA4 ? 18 : 15 }
            ),
          ],
        },
        {
          i: "lis",
          consigne: "Lis le graphique. (Read the chart.)",
          objets: [
            graph(0, 0, estA4 ? 140 : largeurPage, estA4 ? 60 : 44, "sunny : 3 ; rainy : 1 ; cloudy : 2 ; snowy : 0", {
              titre: "The weather this week",
            }),
          ],
        },
        {
          i: "ecris",
          consigne: "Réponds en anglais. (Answer.)",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              [
                "How many sunny days? ........",
                "How many rainy days? ........",
                ...(estA4 ? ["What's the weather like today? It's ............"] : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : soleil, It's sunny ; pluie, It's raining ; nuage, It's cloudy ; flocon, It's snowing ; three ; one" +
        (estA4 ? " ; réponse du jour." : "."),
    },
    {
      id: "lv-cm2-body",
      niveau: "CM2",
      sous: "lexique",
      titre: "Anglais : le corps (the body)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie le dessin au mot. (Match.)",
          objets: [
            rel(
              0,
              0,
              estA4 ? 140 : largeurPage,
              estA4 ? "main ; pied ; bouche ; oreille ; oeil ; nez" : "main ; pied ; bouche ; oreille ; oeil",
              estA4
                ? "an eye ; a foot ; a nose ; a hand ; an ear ; a mouth"
                : "an ear ; a hand ; an eye ; a mouth ; a foot",
              { dessinsAGauche: true, taille: 15, pas: estA4 ? 19 : 18 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Complète. (Complete.)",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              [
                "I see with my ........",
                "I hear with my ........",
                ...(estA4 ? ["I walk with my ........", "I write with my ........"] : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : main, a hand ; pied, a foot ; bouche, a mouth ; oreille, an ear ; œil, an eye" +
        (estA4 ? " ; nez, a nose ; eyes ; ears ; feet ; hand." : " ; eyes ; ears.") +
        " Jeu oral : « Simon says: touch your nose! »",
    },
  ]);
}

/* Banque de l'Atelier, mathématiques : les fiches de la GS au CM2.
   Couche : données (atelier/). Emploie banque.js (AtelierBanque.O : les outils d'écriture).
   Données : des thèmes de fiches (une fiche courte A5, une fiche longue A4), ajoutés au domaine « ma » par
     AtelierBanque.ajouter. Objets de la palette seulement (droite graduée, tableaux, balance, figures, quadrillage, lignes
     Seyès, textes, icônes) : tout se refait à la main dans l'Atelier. Corrigés dans la note (pour l'enseignant, jamais
     imprimée). Le premier thème CP (« Les nombres jusqu'à 20 ») est la fiche de départ de l'Atelier.
   Accroches : AtelierBanque.ajouter("ma", …). */
import { AtelierBanque } from "./banque.js";

{
  const {
    texte: blocTexte,
    sey,
    droiteGraduee,
    tableauNombres,
    tableauDeNumeration: blocNumero,
    bal,
    fig,
    quad,
    ico,
    colonnes,
    calc,
    M: lignePleine,
    flux,
    probleme,
    tab,
    operationPosee,
    reponse: blocReponse,
    cases,
    bar,
    operations,
    mat,
    mon,
    frac,
    horloges,
    graph,
  } = AtelierBanque.O;
  /* une série de calculs en colonnes et son corrigé */
  const serie = (
    /** @type {[number, string, number][]} */ calculs,
    /** @type {number} */ nombreColonnes,
    /** @type {number} */ largeurPage,
    reglages = {}
  ) => {
    const resultats = calculs.map(([nombreA, operateur, nombreB]) => calc(nombreA, operateur, nombreB));
    return {
      objets: colonnes(
        0,
        0,
        largeurPage,
        resultats.map(paire => paire[0]),
        nombreColonnes,
        reglages
      ),
      corrige: resultats.map(paire => paire[1]).join(" ; "),
    };
  };
  /* des lignes à compléter (texte libre) en colonnes, et leur corrigé */
  const lignes = (
    /** @type {string[][]} */ textes,
    /** @type {number} */ nombreColonnes,
    /** @type {number} */ largeurPage,
    reglages = {}
  ) => ({
    objets: colonnes(
      0,
      0,
      largeurPage,
      textes.map(paire => paire[0]),
      nombreColonnes,
      reglages
    ),
    corrige: textes.map(paire => paire[1]).join(" ; "),
  });
  /* collections d'étoiles à compter, une rangée chacune, et une case pour la réponse */
  const etoiles = (/** @type {number[]} */ nombres, /** @type {number} */ largeurPage, i = "etoile") =>
    nombres.flatMap((nombre, rangee) => [
      ...Array.from({ length: nombre }, (_, j) => ico(j * 12, rangee * 16 + 2, i, 8)),
      ico(largeurPage - 16, rangee * 16, "coche", 12),
    ]);
  /* de l'argent à compter : une rangée par bloc (sa hauteur suit les pièces et billets), la réponse à droite */
  const lignesMonnaie = (
    /** @type {Array<Array<string | number>>} */ sommes,
    /** @type {number} */ largeurPage,
    /** @type {string} */ consigne
  ) =>
    sommes.map(([valeurs], i) => ({
      ...(i ? {} : { consigne: consigne, i: "compte" }),
      objets: [
        mon(0, 0, largeurPage - 40, /** @type {string} */ (valeurs), { billets: 0.3 }),
        blocTexte(largeurPage - 36, 6, 36, "........ €", { taille: 15 }),
      ],
      gap: i === sommes.length - 1 ? 8 : 4,
    }));
  /* segments à mesurer : une lettre, le segment, la réponse à droite */
  const segments = (/** @type {[string, number][]} */ segmentsListe, /** @type {number} */ largeurPage, unite = "cm") =>
    segmentsListe.flatMap(([nom, longueur], i) => [
      blocTexte(0, i * 12, 8, nom, { taille: 14, gras: true }),
      fig(12, i * 12 + 2, longueur, 4, { forme: "segment" }),
      blocTexte(largeurPage - 32, i * 12, 32, "........ " + unite, { taille: 13 }),
    ]);

  AtelierBanque.ajouter("ma", [
    /* ======================= CP ======================= */
    {
      id: "ma-cp-nombres-20",
      niveau: "CP",
      sous: "nombres",
      titre: "Les nombres jusqu'à 20",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, largeurPage, { de: 0, jusqua: 20, vides: "3 8 11 14 19" })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau des nombres. Écris 12, 17 et 20 dans le petit tableau.",
                objets: [
                  tableauNombres(0, 0, 100, { de: 0, lignes: 3, vides: "4 9 13 16 18 21 25 28" }),
                  blocNumero(112, 0, 48, 32, { lignes: 3 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "10 + 7", "..."), bal(64, 0, "10 + ...", "15"), bal(128, 0, "... + 9", "19")],
              },
              {
                consigne: "Écris le nombre qui vient juste après.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  ["9   ........", "12   ........", "15   ........", "19   ........"],
                  4,
                  {
                    taille: 16,
                  }
                ),
              },
              {
                consigne: "Repasse, puis écris tout seul.",
                objets: [sey(0, 0, largeurPage, 4, ["13  14  15  16  17", "", "18  19  20  18  19", ""])],
              },
            ]
          : [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 128, { de: 0, jusqua: 20, vides: "4 9 13 17" })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau.",
                objets: [
                  tableauNombres(0, 0, 80, { de: 0, lignes: 3, vides: "6 11 15 18 23 27" }),
                  blocNumero(88, 0, 40, 24, { lignes: 2 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "10 + 7", "..."), bal(68, 0, "10 + ...", "15")],
              },
              {
                consigne: "Repasse, puis écris tout seul.",
                objets: [sey(0, 0, 128, 4, ["17  17  17  17", "", "20  20  20  20", ""])],
              },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : droite 3, 8, 11, 14, 19 ; balances 17, 5, 10 ; après 9, 12, 15, 19 : 10, 13, 16, 20."
          : "Corrigé : droite 4, 9, 13, 17 ; balances 17 et 5.",
    },
    {
      id: "ma-cp-nombres-10",
      niveau: "CP",
      sous: "nombres",
      titre: "Les nombres jusqu'à 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "compte",
          consigne: "Compte les étoiles. Écris le nombre dans la case.",
          objets: etoiles(estA4 ? [6, 9, 7, 10, 8] : [6, 9, 7], largeurPage),
        },
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [droiteGraduee(0, 0, largeurPage, { de: 0, jusqua: 10, vides: estA4 ? "2 5 7 9" : "3 6 8" })],
        },
        {
          i: "cherche",
          consigne: "Écris le nombre qui manque.",
          objets: estA4
            ? [bal(0, 0, "4 + ...", "6"), bal(64, 0, "... + 3", "8"), bal(128, 0, "5 + 5", "...")]
            : [bal(0, 0, "4 + ...", "6"), bal(68, 0, "... + 3", "8")],
        },
        ...(estA4
          ? [
              {
                consigne: "Repasse, puis écris tout seul.",
                objets: [sey(0, 0, largeurPage, 4, ["6   7   8   9   10", "", "6   7   8   9   10", ""])],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : étoiles " +
        (estA4
          ? "6, 9, 7, 10, 8 ; droite 2, 5, 7, 9 ; balances 2, 5, 10."
          : "6, 9, 7 ; droite 3, 6, 8 ; balances 2 et 5."),
    },
    {
      id: "ma-cp-dizaines",
      niveau: "CP",
      sous: "nombres",
      titre: "Dizaines et unités",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "compte",
                consigne: "Complète le tableau des nombres.",
                objets: [tableauNombres(0, 0, 120, { de: 20, lignes: 4, vides: "23 28 31 34 37 42 46 50 53 58" })],
              },
              {
                consigne: "Écris 24, 35, 40 et 51 dans le tableau.",
                objets: [blocNumero(0, 0, 64, 40, { lignes: 4 })],
              },
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, largeurPage, { de: 20, jusqua: 50, vides: "23 29 34 41 47" })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "20 + 5", "..."), bal(64, 0, "30 + ...", "36"), bal(128, 0, "... + 4", "54")],
              },
              {
                consigne: "Combien de dizaines ? Combien d'unités ?",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  [
                    "47 = ...... d et ...... u",
                    "35 = ...... d et ...... u",
                    "50 = ...... d et ...... u",
                    "29 = ...... d et ...... u",
                  ],
                  2,
                  { taille: 15 }
                ),
              },
            ]
          : [
              {
                i: "compte",
                consigne: "Complète le tableau des nombres.",
                objets: [tableauNombres(0, 0, 80, { de: 30, lignes: 3, vides: "33 38 41 45 52 56" })],
              },
              { consigne: "Écris 24, 35 et 40 dans le tableau.", objets: [blocNumero(0, 0, 48, 32, { lignes: 3 })] },
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 128, { de: 20, jusqua: 40, vides: "23 27 31 36" })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "20 + 5", "..."), bal(68, 0, "30 + ...", "36")],
              },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : balances 25, 6, 50 ; 47 = 4 d et 7 u, 35 = 3 d et 5 u, 50 = 5 d et 0 u, 29 = 2 d et 9 u."
          : "Corrigé : balances 25 et 6.",
    },
    {
      id: "ma-cp-point-59",
      niveau: "CP",
      sous: "nombres",
      titre: "Je fais le point : les nombres jusqu'à 59",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 192, { de: 0, jusqua: 30, vides: "6 12 19 25 28" })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau des nombres. Écris 24, 35 et 40 dans le petit tableau.",
                objets: [
                  tableauNombres(0, 0, 80, { de: 0, lignes: 6, vides: "7 13 18 24 26 31 35 42 49 50 57" }),
                  blocNumero(104, 0, 64, 32, { lignes: 3 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "10 + 7", "..."), bal(64, 0, "30 + ...", "36"), bal(128, 0, "... + 5", "45")],
              },
              {
                i: "regle",
                consigne: "Trace un carré et un rectangle en suivant les lignes.",
                objets: [quad(0, 0, 190, 40, 10)],
              },
              {
                consigne: "Repasse, puis écris tout seul.",
                objets: [sey(0, 0, 192, 4, ["30  30  30  30  30", "", "59  59  59  59  59", ""])],
              },
            ]
          : [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, largeurPage, { de: 30, jusqua: 50, vides: "33 38 44 49" })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau des nombres.",
                objets: [
                  tableauNombres(0, 0, 80, { de: 30, lignes: 3, vides: "34 39 42 47 51 55 58" }),
                  blocNumero(88, 0, 40, 24, { lignes: 2 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "40 + 9", "..."), bal(68, 0, "... + 3", "53")],
              },
              {
                consigne: "Repasse, puis écris tout seul.",
                objets: [sey(0, 0, largeurPage, 4, ["48  49  50  51", "", "56  57  58  59", ""])],
              },
            ],
      note: ({ a4: estA4 }) => (estA4 ? "Corrigé : balances 17, 6, 40." : "Corrigé : balances 49 et 50."),
    },
    {
      id: "ma-cp-nombres-100",
      niveau: "CP",
      sous: "nombres",
      titre: "Les nombres de 60 à 100",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "compte",
          consigne: "Complète le tableau des nombres.",
          objets: [
            tableauNombres(0, 0, estA4 ? 120 : 100, {
              de: 60,
              lignes: 4,
              vides: estA4 ? "62 67 71 74 79 83 85 88 90 94 97 99" : "63 68 72 77 81 86 90 95",
            }),
          ],
        },
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [droiteGraduee(0, 0, largeurPage, { de: 80, jusqua: 100, vides: "84 89 93 97" })],
        },
        {
          consigne: "Écris le nombre qui vient juste après.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            estA4
              ? ["69   ........", "79   ........", "89   ........", "99   ........", "75   ........", "86   ........"]
              : ["69   ........", "79   ........", "89   ........", "99   ........"],
            estA4 ? 3 : 2,
            { taille: 16 }
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Écris 64, 78, 91 et 100 dans le tableau.",
                objets: [blocNumero(0, 0, 72, 40, { rangs: "cdu", lignes: 4 })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "60 + 10", "..."), bal(64, 0, "80 + ...", "87"), bal(128, 0, "90 + 10", "...")],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : après 69, 79, 89, 99 : 70, 80, 90, 100" +
        (estA4 ? " ; 75 : 76, 86 : 87 ; balances 70, 7, 100." : "."),
    },
    {
      id: "ma-cp-additions",
      niveau: "CP",
      sous: "calcul",
      titre: "Additions jusqu'à 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // la série de calculs en colonnes et son corrigé : 6 calculs sur 2 colonnes au format A5, 12 sur 3 au format A4
        const serieCalculs = serie(
          estA4
            ? [
                [3, "+", 2],
                [4, "+", 4],
                [5, "+", 3],
                [6, "+", 1],
                [2, "+", 7],
                [5, "+", 5],
                [1, "+", 8],
                [3, "+", 6],
                [7, "+", 2],
                [4, "+", 3],
                [6, "+", 4],
                [2, "+", 2],
              ]
            : [
                [3, "+", 2],
                [4, "+", 4],
                [5, "+", 3],
                [6, "+", 1],
                [2, "+", 7],
                [5, "+", 5],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 16 }
        );
        return {
          blocs: [
            // exercice 1 : la série de calculs
            { consigne: "Calcule.", objets: serieCalculs.objets },
            // exercice 2 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "3 + 4", "..."), bal(64, 0, "... + 5", "9"), bal(128, 0, "6 + ...", "10")]
                : [bal(0, 0, "3 + 4", "..."), bal(68, 0, "... + 5", "9")],
            },
            // exercice 3 : décomposer 6 en deux nombres (plusieurs réponses justes)
            {
              consigne: "Trouve plusieurs façons de faire 6.",
              objets: colonnes(0, 0, largeurPage, Array(estA4 ? 6 : 4).fill("6 = ...... + ......"), estA4 ? 3 : 2, {
                taille: 16,
              }),
            },
            // format A4 seulement : calculer les doubles de 1 à 6
            ...(estA4
              ? [
                  {
                    consigne: "Calcule les doubles.",
                    objets: colonnes(
                      0,
                      0,
                      largeurPage,
                      [
                        "1 + 1 = ......",
                        "2 + 2 = ......",
                        "3 + 3 = ......",
                        "4 + 4 = ......",
                        "5 + 5 = ......",
                        "6 + 6 = ......",
                      ],
                      3,
                      { taille: 16 }
                    ),
                  },
                ]
              : []),
          ],
          // le corrigé reprend celui de la série, puis celui des balances et des doubles
          note:
            "Corrigé : " +
            serieCalculs.corrige +
            (estA4 ? " ; balances 7, 4, 4 ; doubles 2, 4, 6, 8, 10, 12." : " ; balances 7 et 4."),
        };
      },
    },
    {
      id: "ma-cp-complements",
      niveau: "CP",
      sous: "calcul",
      titre: "Les compléments à 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = lignes(
          (estA4 ? [3, 6, 1, 8, 5, 2, 9, 4, 7] : [3, 6, 1, 8, 5, 2]).map(nombre => [
            `${nombre} + ...... = 10`,
            `${nombre} + ${10 - nombre} = 10`,
          ]),
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 16 }
        );
        return {
          blocs: [
            { consigne: "Complète pour faire 10.", objets: liste.objets },
            {
              i: "relie",
              consigne: "Relie les nombres qui font 10 ensemble.",
              objets: [
                blocTexte(16, 0, 24, estA4 ? "4\n7\n1\n5\n8" : "4\n7\n1\n5", { taille: 20, gras: true }),
                blocTexte(largeurPage - 40, 0, 24, estA4 ? "9\n5\n2\n6\n3" : "9\n5\n6\n3", { taille: 20, gras: true }),
              ],
            },
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "... + 6", "10"), bal(64, 0, "10", "2 + ..."), bal(128, 0, "5 + ...", "10")]
                : [bal(0, 0, "... + 6", "10"), bal(68, 0, "10", "2 + ...")],
            },
          ],
          note:
            "Corrigé : " +
            liste.corrige +
            (estA4
              ? " ; relier 4-6, 7-3, 1-9, 5-5, 8-2 ; balances 4, 8, 5."
              : " ; relier 4-6, 7-3, 1-9, 5-5 ; balances 4 et 8."),
        };
      },
    },
    {
      id: "ma-cp-soustractions",
      niveau: "CP",
      sous: "calcul",
      titre: "Soustractions : enlever",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // la série de calculs en colonnes et son corrigé : 6 calculs sur 2 colonnes au format A5, 12 sur 3 au format A4
        const serieCalculs = serie(
          estA4
            ? [
                [7, "−", 2],
                [9, "−", 4],
                [6, "−", 6],
                [10, "−", 3],
                [8, "−", 5],
                [5, "−", 1],
                [12, "−", 2],
                [15, "−", 5],
                [18, "−", 8],
                [14, "−", 3],
                [17, "−", 6],
                [20, "−", 10],
              ]
            : [
                [7, "−", 2],
                [9, "−", 4],
                [6, "−", 6],
                [10, "−", 3],
                [8, "−", 5],
                [5, "−", 1],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 16 }
        );
        return {
          blocs: [
            // exercice 1 : la série de soustractions
            { consigne: "Calcule.", objets: serieCalculs.objets },
            // exercice 2 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "8 − 3", "..."), bal(64, 0, "10 − ...", "6"), bal(128, 0, "... − 4", "5")]
                : [bal(0, 0, "8 − 3", "..."), bal(68, 0, "10 − ...", "6")],
            },
            // exercice 3 : un problème avec sa réponse à compléter ; le cadre « Je cherche » est plus haut au format A4
            ...probleme(
              largeurPage,
              "Il y a 9 pommes dans le panier. Lou en mange 2. Combien reste-t-il de pommes ?",
              "Il reste ........ pommes.",
              estA4 ? 36 : 28
            ),
          ],
          // le corrigé reprend celui de la série, puis celui des balances et du problème
          note:
            "Corrigé : " +
            serieCalculs.corrige +
            (estA4 ? " ; balances 5, 4, 9" : " ; balances 5 et 4") +
            " ; problème : 9 − 2 = 7 pommes. Énoncé lu avec l'adulte si besoin.",
        };
      },
    },
    {
      id: "ma-cp-problemes",
      niveau: "CP",
      sous: "problemes",
      titre: "Problèmes : ajouter, enlever, comparer",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Léo a 5 billes. Il gagne 3 billes. Combien a-t-il de billes maintenant ?",
          "Léo a ........ billes.",
          estA4 ? 36 : 28
        ),
        ...probleme(
          largeurPage,
          "Dans le bus, il y a 12 enfants. 4 enfants descendent. Combien d'enfants reste-t-il dans le bus ?",
          "Il reste ........ enfants.",
          estA4 ? 36 : 28
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Tom a 8 images. Lou a 5 images. Combien d'images Tom a-t-il de plus que Lou ?",
              "Tom a ........ images de plus.",
              40
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 5 + 3 = 8 billes ; 12 − 4 = 8 enfants" +
        (estA4 ? " ; 8 − 5 = 3 images." : ".") +
        " Énoncés lus avec l'adulte selon l'avancée en lecture ; dessin, schéma ou calcul dans le cadre.",
    },
    {
      id: "ma-cp-longueurs",
      niveau: "CP",
      sous: "mesures",
      titre: "Comparer et mesurer des longueurs",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Entoure la lettre du segment le plus long.",
          objets: [
            blocTexte(0, 0, 8, "A", { taille: 14, gras: true }),
            fig(12, 2, 64, 4, { forme: "segment" }),
            blocTexte(0, 12, 8, "B", { taille: 14, gras: true }),
            fig(12, 14, 88, 4, { forme: "segment" }),
            blocTexte(0, 24, 8, "C", { taille: 14, gras: true }),
            fig(12, 26, 76, 4, { forme: "segment" }),
          ],
        },
        {
          i: "regle",
          consigne: "Mesure chaque segment avec ta règle.",
          objets: segments(
            estA4
              ? [
                  ["D", 50],
                  ["E", 80],
                  ["F", 30],
                  ["G", 120],
                ]
              : [
                  ["D", 50],
                  ["E", 80],
                  ["F", 30],
                ],
            largeurPage
          ),
        },
        {
          consigne: estA4
            ? "Range D, E, F et G du plus court au plus long."
            : "Range D, E et F du plus court au plus long.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              estA4 ? "........  <  ........  <  ........  <  ........" : "........  <  ........  <  ........",
              { taille: 16 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "regle",
                consigne: "Trace un segment de 6 cm à partir de la croix.",
                objets: [blocTexte(0, 0, 8, "×", { taille: 16 })],
              },
              {
                i: "regle",
                consigne: "Trace un segment de 9 cm à partir de la croix.",
                objets: [blocTexte(0, 0, 8, "×", { taille: 16 })],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : B est le plus long ; D 5 cm, E 8 cm, F 3 cm" +
        (estA4
          ? ", G 12 cm ; F < D < E < G. Imprimer à 100 % pour garder les longueurs."
          : " ; F < D < E. Imprimer à 100 % pour garder les longueurs."),
    },
    {
      id: "ma-cp-quadrillage",
      niveau: "CP",
      sous: "geometrie",
      titre: "Reproduire sur un quadrillage",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "regle",
                consigne: "Reproduis les figures sur le quadrillage de droite.",
                objets: [
                  quad(0, 0, 90, 60, 10),
                  fig(10, 10, 30, 20),
                  fig(50, 10, 30, 30),
                  fig(10, 40, 20, 10),
                  quad(102, 0, 90, 60, 10),
                ],
              },
              {
                i: "regle",
                consigne: "Reproduis les figures.",
                objets: [
                  quad(0, 0, 90, 60, 10),
                  fig(10, 10, 20, 20, { forme: "triangle" }),
                  fig(40, 20, 40, 30),
                  quad(102, 0, 90, 60, 10),
                ],
              },
              {
                i: "colorie",
                consigne: "Colorie les carrés en bleu et les rectangles en rouge.",
                objets: flux(
                  [
                    [20, 20, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 20, 20)],
                    [36, 16, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 36, 16)],
                    [12, 12, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 12, 12)],
                    [28, 20, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 28, 20)],
                    [24, 24, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 24, 24)],
                    [40, 12, (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, 40, 12)],
                  ],
                  largeurPage,
                  8
                ),
              },
            ]
          : [
              {
                i: "regle",
                consigne: "Reproduis la figure sur le quadrillage de droite.",
                objets: [
                  quad(0, 0, 60, 60, 10),
                  fig(10, 10, 30, 20),
                  fig(10, 40, 20, 20, { forme: "triangle" }),
                  quad(68, 0, 60, 60, 10),
                ],
              },
              {
                i: "regle",
                consigne: "Reproduis le carré et le rectangle.",
                objets: [quad(0, 0, 60, 40, 10), fig(10, 10, 20, 20), fig(40, 10, 10, 20), quad(68, 0, 60, 40, 10)],
              },
            ],
      note: "Figures posées sur les lignes du quadrillage (carreaux de 1 cm).",
    },
    /* ======================= GS ======================= */
    {
      id: "ma-gs-compter-5",
      niveau: "GS",
      sous: "nombres",
      titre: "Compter jusqu'à 5",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "compte",
          consigne: "Compte les étoiles. Écris le nombre dans la case.",
          objets: etoiles(estA4 ? [3, 5, 2, 4, 1] : [3, 5, 2], largeurPage),
        },
        { consigne: "Repasse les chiffres.", objets: [sey(0, 0, largeurPage, 2, ["1    2    3    4    5", ""], 3)] },
        ...(estA4
          ? [
              { consigne: "Dessine 4 ronds dans le cadre.", objets: [fig(0, 0, largeurPage, 32)] },
              { consigne: "Dessine 2 ronds dans le cadre.", objets: [fig(0, 0, largeurPage, 32)] },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) => "Corrigé : " + (estA4 ? "3, 5, 2, 4, 1." : "3, 5, 2."),
    },
    {
      id: "ma-gs-formes",
      niveau: "GS",
      sous: "geometrie",
      titre: "Les formes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // figures à colorier : leur forme et leur taille en mm, dans un ordre mêlé ; 7 au format A5, 10 au format A4
        const figures = [
          ["cercle", 16],
          ["carre", 16],
          ["triangle", 20],
          ["cercle", 12],
          ["carre", 24],
          ["triangle", 12],
          ["cercle", 24],
          ["carre", 12],
          ["triangle", 16],
          ["cercle", 20],
        ].slice(0, estA4 ? 10 : 7);
        return [
          // exercice 1 : colorier chaque forme selon sa nature ; les figures se posent à la suite et passent à la ligne quand la page est pleine
          {
            i: "colorie",
            consigne: "Colorie les ronds en rouge, les carrés en bleu et les triangles en vert.",
            objets: flux(
              /** @type {[string, number][]} */ (figures).map(([forme, taille]) => [
                taille,
                taille,
                (/** @type {number} */ x, /** @type {number} */ y) => fig(x, y, taille, taille, { forme }),
              ]),
              largeurPage,
              12
            ),
          },
          // format A4 : compter les ronds puis dessiner les trois formes ; format A5 : dessiner seulement un rond et un carré
          ...(estA4
            ? [
                // exercice 2 : compter les ronds de tailles différentes ; la case où écrire le nombre est à droite
                {
                  i: "compte",
                  consigne: "Combien de ronds ? Écris le nombre dans la case.",
                  objets: [
                    ...flux(
                      [16, 12, 20, 8].map(taille => [
                        taille,
                        taille,
                        (/** @type {number} */ x, /** @type {number} */ y) =>
                          fig(x, y + 2, taille, taille, { forme: "cercle" }),
                      ]),
                      largeurPage - 24,
                      12
                    ),
                    ico(largeurPage - 16, 0, "coche", 12),
                  ],
                },
                { consigne: "Dessine un rond, un carré et un triangle.", objets: [fig(0, 0, largeurPage, 48)] },
              ]
            : [{ consigne: "Dessine un rond et un carré.", objets: [fig(0, 0, largeurPage, 40)] }]),
        ];
      },
      note: ({ a4: estA4 }) =>
        "Sept formes en A5 (3 ronds, 2 carrés, 2 triangles)" +
        (estA4 ? " ; dix formes en A4 ; 4 ronds à compter." : "."),
    },
    {
      id: "ma-gs-file-10",
      niveau: "GS",
      sous: "nombres",
      titre: "La file des nombres jusqu'à 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [tableauNombres(0, 0, largeurPage - 8, { de: 1, lignes: 1, vides: estA4 ? "3 6 8 10" : "4 7 9" })],
        },
        { consigne: "Repasse les chiffres.", objets: [sey(0, 0, largeurPage, 2, ["6    7    8    9    10", ""], 3)] },
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [droiteGraduee(0, 0, largeurPage, { de: 0, jusqua: 10, vides: "2 5 9" })],
        },
        ...(estA4
          ? [
              {
                i: "compte",
                consigne: "Compte les étoiles. Écris le nombre dans la case.",
                objets: etoiles([6, 8], largeurPage),
              },
              { consigne: "Dessine 7 ronds dans le cadre.", objets: [fig(0, 0, largeurPage, 36)] },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        estA4 ? "Corrigé : 3, 6, 8, 10 ; 2, 5, 9 ; étoiles 6 et 8." : "Corrigé : 4, 7, 9 ; 2, 5, 9.",
    },
    /* ======================= CE1 ======================= */
    {
      id: "ma-ce1-nombres-100",
      niveau: "CE1",
      sous: "nombres",
      titre: "Les nombres jusqu'à 100",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [
                  droiteGraduee(0, 0, largeurPage, { de: 0, jusqua: 100, pas: 10, vides: "30 60 90" }),
                  droiteGraduee(0, 20, largeurPage, { de: 40, jusqua: 60, vides: "43 48 52 57" }),
                ],
              },
              {
                i: "compte",
                consigne: "Complète le tableau. Écris 76, 93, 58 et 100 dans le tableau de droite.",
                objets: [
                  tableauNombres(0, 0, 100, {
                    de: 40,
                    lignes: 6,
                    vides: "43 47 52 56 61 64 68 73 77 80 84 89 92 95 99",
                  }),
                  blocNumero(112, 0, 72, 40, { rangs: "cdu", lignes: 4 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "50 + 30", "..."), bal(64, 0, "70 + ...", "100"), bal(128, 0, "... + 9", "69")],
              },
              {
                consigne: "Recopie les nombres en lettres.",
                objets: [
                  sey(0, 0, largeurPage, 4, [lignePleine("quatre-vingts"), "", lignePleine("soixante-dix-sept"), ""]),
                ],
              },
            ]
          : [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 128, { de: 0, jusqua: 100, pas: 10, vides: "30 60 90" })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau. Écris 76 et 93 à droite.",
                objets: [
                  tableauNombres(0, 0, 80, { de: 60, lignes: 4, vides: "63 68 71 77 80 84 89 92 95" }),
                  blocNumero(88, 0, 40, 24, { lignes: 2 }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "50 + 30", "..."), bal(68, 0, "70 + ...", "100")],
              },
              {
                consigne: "Recopie les nombres en lettres.",
                objets: [sey(0, 0, 128, 4, [lignePleine("quatre-vingts"), "", lignePleine("soixante-dix"), ""])],
              },
            ],
      note: ({ a4: estA4 }) => (estA4 ? "Corrigé : balances 80, 30, 60." : "Corrigé : balances 80 et 30."),
    },
    {
      id: "ma-ce1-nombres-999",
      niveau: "CE1",
      sous: "nombres",
      titre: "Les nombres jusqu'à 999",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 192, { de: 100, jusqua: 200, pas: 10, vides: "130 160 190" })],
              },
              {
                consigne: "Écris 245, 308, 520 et 199 dans le tableau.",
                objets: [blocNumero(0, 0, 96, 40, { rangs: "cdu", lignes: 4 })],
              },
              {
                i: "compte",
                consigne: "Complète le tableau des nombres.",
                objets: [
                  tableauNombres(0, 0, 100, { de: 100, lignes: 5, vides: "103 108 112 117 121 125 130 134 139 146" }),
                ],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "100 + 50", "..."), bal(64, 0, "300 + ...", "350"), bal(128, 0, "... + 200", "700")],
              },
              {
                consigne: "Recopie les nombres en lettres.",
                objets: [sey(0, 0, 192, 4, [lignePleine("cent-vingt"), "", lignePleine("trois-cent-huit"), ""])],
              },
            ]
          : [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, largeurPage, { de: 300, jusqua: 400, pas: 10, vides: "320 350 380" })],
              },
              {
                consigne: "Écris 245, 308 et 520 dans le tableau.",
                objets: [blocNumero(0, 0, 72, 32, { rangs: "cdu", lignes: 3 })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "400 + 60", "..."), bal(68, 0, "... + 5", "805")],
              },
              {
                consigne: "Écris le nombre qui vient juste avant et juste après.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  ["........ 400 ........", "........ 599 ........", "........ 710 ........", "........ 900 ........"],
                  2,
                  { taille: 14, interligne: 1.8 }
                ),
              },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : balances 150, 50, 500."
          : "Corrigé : balances 460 et 800 ; 399 et 401, 598 et 600, 709 et 711, 899 et 901.",
    },
    {
      id: "ma-ce1-calcul-ligne",
      niveau: "CE1",
      sous: "calcul",
      titre: "Calculer en ligne",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // la série de calculs en colonnes et son corrigé : 8 calculs sur 2 colonnes au format A5, 15 sur 3 au format A4
        const serieCalculs = serie(
          estA4
            ? [
                [34, "+", 5],
                [47, "+", 20],
                [56, "+", 8],
                [63, "−", 3],
                [75, "−", 20],
                [90, "−", 30],
                [28, "+", 30],
                [49, "+", 1],
                [38, "+", 7],
                [64, "−", 8],
                [45, "+", 45],
                [100, "−", 40],
                [25, "+", 25],
                [72, "−", 12],
                [39, "+", 21],
              ]
            : [
                [34, "+", 5],
                [47, "+", 20],
                [56, "+", 8],
                [63, "−", 3],
                [75, "−", 20],
                [90, "−", 30],
                [28, "+", 30],
                [49, "+", 1],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 15 }
        );
        return {
          blocs: [
            // exercice 1 : calculer de tête
            { consigne: "Calcule dans ta tête.", objets: serieCalculs.objets },
            // exercice 2 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "50 + 25", "..."), bal(64, 0, "... + 30", "80"), bal(128, 0, "100", "60 + ...")]
                : [bal(0, 0, "50 + 25", "..."), bal(68, 0, "... + 30", "80")],
            },
            // format A4 seulement : un problème d'argent à résoudre
            ...(estA4
              ? probleme(
                  largeurPage,
                  "Lina a 45 €. Elle achète un livre à 20 €. Combien d'argent lui reste-t-il ?",
                  "Il lui reste ........ €.",
                  36
                )
              : []),
          ],
          // le corrigé reprend celui de la série, puis celui des balances et du problème
          note:
            "Corrigé : " +
            serieCalculs.corrige +
            (estA4 ? " ; balances 75, 50, 40 ; problème : 45 − 20 = 25 €." : " ; balances 75 et 50."),
        };
      },
    },
    {
      id: "ma-ce1-poser-addition",
      niveau: "CE1",
      sous: "calcul",
      titre: "Poser l'addition",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          ...(estA4
            ? []
            : [
                {
                  consigne: "Observe l'exemple.",
                  i: "lis",
                  objets: [operationPosee(0, 0, "+", 158, 26, { avecResultat: true, tailleCase: 8 })],
                },
              ]),
          ...operations(
            estA4
              ? [
                  ["+", 46, 37],
                  ["+", 58, 24],
                  ["+", 125, 63],
                  ["+", 237, 145],
                  ["+", 309, 58],
                  ["+", 476, 218],
                ]
              : [
                  ["+", 46, 37],
                  ["+", 58, 24],
                  ["+", 125, 63],
                  ["+", 237, 145],
                ],
            largeurPage,
            "Calcule. Pense aux retenues.",
            "ecris",
            { tailleCase: 8 }
          ),
          ...(estA4
            ? [
                {
                  consigne: "Pose et calcule.",
                  objets: [
                    blocTexte(0, 0, 60, "245 + 437", { taille: 14, gras: true }),
                    quad(0, 8, 60, 40),
                    blocTexte(64, 0, 60, "76 + 7 + 568", { taille: 14, gras: true }),
                    quad(64, 8, 60, 40),
                  ],
                },
                ...probleme(
                  largeurPage,
                  "Dans la bibliothèque de l'école, il y a 128 albums et 147 documentaires. Combien de livres y a-t-il en tout ?",
                  "Il y a ........ livres.",
                  36,
                  "Pose l'opération pour résoudre le problème."
                ),
              ]
            : []),
        ],
        note:
          (estA4 ? "" : "Exemple : 158 + 26 = 184. ") +
          "Corrigé : 83 ; 82 ; 188 ; 382" +
          (estA4 ? " ; 367 ; 694 ; posées : 682 et 651 ; problème : 128 + 147 = 275 livres." : "."),
      }),
    },
    {
      id: "ma-ce1-tables-2-5-10",
      niveau: "CE1",
      sous: "calcul",
      titre: "Tables de multiplication par 2, 5 et 10",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // la série de calculs en colonnes et son corrigé : 6 calculs sur 2 colonnes au format A5, 12 sur 3 au format A4
        const serieCalculs = serie(
          estA4
            ? [
                [3, "×", 2],
                [4, "×", 5],
                [7, "×", 10],
                [6, "×", 2],
                [5, "×", 5],
                [8, "×", 2],
                [9, "×", 5],
                [4, "×", 10],
                [7, "×", 2],
                [6, "×", 5],
                [9, "×", 2],
                [3, "×", 10],
              ]
            : [
                [3, "×", 2],
                [4, "×", 5],
                [7, "×", 10],
                [6, "×", 2],
                [5, "×", 5],
                [8, "×", 2],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 15 }
        );
        return {
          blocs: [
            // exercice 1 : les multiplications par 2, 5 et 10
            { consigne: "Calcule.", objets: serieCalculs.objets },
            // exercice 2 : continuer des suites de 2 en 2, de 5 en 5 (et de 10 en 10 au format A4)
            {
              consigne: "Continue la suite.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "2, 4, 6, ......, ......, ......",
                  "5, 10, 15, ......, ......, ......",
                  ...(estA4 ? ["10, 20, 30, ......, ......, ......"] : []),
                ],
                1,
                { taille: 15 }
              ),
            },
            // exercice 3 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "4 × 5", "..."), bal(64, 0, "... × 2", "14"), bal(128, 0, "10 × ...", "90")]
                : [bal(0, 0, "4 × 5", "..."), bal(68, 0, "... × 2", "14")],
            },
          ],
          // le corrigé reprend celui de la série, puis celui des suites et des balances
          note:
            "Corrigé : " +
            serieCalculs.corrige +
            " ; suites 8, 10, 12 / 20, 25, 30" +
            (estA4 ? " / 40, 50, 60 ; balances 20, 7, 9." : " ; balances 20 et 7."),
        };
      },
    },
    {
      id: "ma-ce1-mesurer-tracer",
      niveau: "CE1",
      sous: "mesures",
      titre: "Mesurer et tracer",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "regle",
                consigne: "Mesure chaque segment avec ta règle.",
                objets: segments(
                  [
                    ["A", 70],
                    ["B", 45],
                    ["C", 120],
                    ["D", 95],
                  ],
                  largeurPage
                ),
              },
              {
                i: "regle",
                consigne: "Trace un segment de 8 cm à partir de la croix.",
                objets: [blocTexte(0, 0, 8, "×", { taille: 14 })],
              },
              {
                i: "regle",
                consigne: "Trace un segment de 12 cm à partir de la croix.",
                objets: [blocTexte(0, 0, 8, "×", { taille: 14 })],
              },
              {
                i: "regle",
                consigne: "Trace un carré de 3 cm de côté et un rectangle de 5 cm sur 2 cm.",
                objets: [quad(0, 0, 190, 40, 5)],
              },
              {
                i: "regle",
                consigne: "Mesure les côtés du rectangle.",
                objets: [
                  fig(0, 0, 80, 30),
                  blocTexte(96, 4, 96, "longueur : ........ cm", { taille: 13 }),
                  blocTexte(96, 16, 96, "largeur : ........ cm", { taille: 13 }),
                ],
              },
            ]
          : [
              {
                i: "regle",
                consigne: "Mesure chaque segment avec ta règle.",
                objets: segments(
                  [
                    ["A", 70],
                    ["B", 45],
                    ["C", 80],
                  ],
                  largeurPage
                ),
              },
              {
                i: "regle",
                consigne: "Trace un segment de 8 cm à partir de la croix.",
                objets: [blocTexte(0, 4, 8, "×", { taille: 14 })],
              },
              { i: "regle", consigne: "Trace un carré de 3 cm de côté.", objets: [quad(0, 0, 125, 40, 5)] },
              {
                i: "regle",
                consigne: "Mesure les côtés du rectangle.",
                objets: [
                  fig(0, 0, 60, 20),
                  blocTexte(68, 0, 60, "longueur : ...... cm", { taille: 12 }),
                  blocTexte(68, 10, 60, "largeur : ...... cm", { taille: 12 }),
                ],
              },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : A 7 cm, B 4,5 cm (entre 4 et 5 cm), C 12 cm, D 9,5 cm ; rectangle 8 cm sur 3 cm. Imprimer à 100 %."
          : "Corrigé : A 7 cm, B entre 4 et 5 cm, C 8 cm ; rectangle 6 cm sur 2 cm. Imprimer à 100 %.",
    },
    {
      id: "ma-ce1-problemes",
      niveau: "CE1",
      sous: "problemes",
      titre: "Résoudre des problèmes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Marie a 35 images. Son frère lui en donne 24. Combien d'images a-t-elle maintenant ?",
          "Marie a ........ images.",
          estA4 ? 36 : 28
        ),
        ...probleme(
          largeurPage,
          "Le fermier avait 52 œufs. Il en a vendu 30. Combien d'œufs lui reste-t-il ?",
          "Il lui reste ........ œufs.",
          estA4 ? 36 : 28
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Hugo a 18 billes. Il en a 7 de moins que Nina. Combien de billes Nina a-t-elle ?",
              "Nina a ........ billes.",
              36
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 35 + 24 = 59 images ; 52 − 30 = 22 œufs" + (estA4 ? " ; 18 + 7 = 25 billes." : "."),
    },
    {
      id: "ma-ce1-quadrillage",
      niveau: "CE1",
      sous: "geometrie",
      titre: "Reproduire une figure sur quadrillage",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "regle",
                consigne: "Reproduis la figure sur le quadrillage de droite.",
                objets: [
                  quad(0, 0, 90, 70, 5),
                  fig(10, 10, 40, 30),
                  fig(50, 10, 30, 30, { forme: "triangle" }),
                  fig(10, 45, 70, 15),
                  quad(100, 0, 90, 70, 5),
                ],
              },
              {
                i: "regle",
                consigne: "Reproduis la figure.",
                objets: [
                  quad(0, 0, 90, 70, 5),
                  fig(20, 10, 50, 50),
                  fig(30, 20, 30, 30, { forme: "triangle" }),
                  quad(100, 0, 90, 70, 5),
                ],
              },
              {
                i: "regle",
                consigne: "Trace un carré de 4 carreaux de côté et un rectangle de 6 carreaux sur 3 carreaux.",
                objets: [quad(0, 0, 190, 40, 5)],
              },
            ]
          : [
              {
                i: "regle",
                consigne: "Reproduis la figure sur le quadrillage de droite.",
                objets: [
                  quad(0, 0, 60, 60, 5),
                  fig(10, 10, 30, 20),
                  fig(10, 35, 20, 20, { forme: "triangle" }),
                  quad(65, 0, 60, 60, 5),
                ],
              },
              { i: "regle", consigne: "Trace un carré de 4 carreaux de côté.", objets: [quad(0, 0, 125, 40, 5)] },
            ],
      note: "Quadrillage de 5 mm ; figures posées sur les lignes.",
    },
    /* ======================= CE2 ======================= */
    {
      id: "ma-ce2-nombres-9999",
      niveau: "CE2",
      sous: "nombres",
      titre: "Les nombres jusqu'à 9 999",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [
                  droiteGraduee(0, 0, largeurPage, { de: 1000, jusqua: 2000, pas: 100, vides: "1300 1600 1900" }),
                  droiteGraduee(0, 20, largeurPage, { de: 0, jusqua: 10000, pas: 1000, vides: "3000 7000" }),
                ],
              },
              {
                consigne: "Écris 2 450, 3 008, 7 196 et 9 060 dans le tableau.",
                objets: [blocNumero(0, 0, 112, 40, { rangs: "mcdu", lignes: 4 })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [
                  bal(0, 0, "1 000 + 600", "..."),
                  bal(64, 0, "... + 500", "4 500"),
                  bal(128, 0, "3 000 + 40 + 2", "..."),
                ],
              },
              {
                consigne: "Range du plus petit au plus grand : 4 090 – 4 900 – 4 009 – 4 099.",
                objets: [blocTexte(0, 0, largeurPage, "........ < ........ < ........ < ........", { taille: 15 })],
              },
              {
                consigne: "Écris ces nombres en chiffres.",
                objets: [
                  sey(0, 0, largeurPage, 4, [
                    lignePleine("deux-mille-trois-cents"),
                    "",
                    lignePleine("cinq-mille-quarante"),
                    "",
                  ]),
                ],
              },
            ]
          : [
              {
                consigne: "Écris les nombres qui manquent.",
                objets: [droiteGraduee(0, 0, 128, { de: 1000, jusqua: 2000, pas: 100, etiq: 2, vides: "1400 1800" })],
              },
              {
                consigne: "Écris 2 450, 3 008 et 7 196 dans le tableau.",
                objets: [blocNumero(0, 0, 96, 32, { rangs: "mcdu", lignes: 3 })],
              },
              {
                i: "cherche",
                consigne: "Écris le nombre qui manque.",
                objets: [bal(0, 0, "1 000 + 600", "..."), bal(68, 0, "... + 500", "4 500")],
              },
              {
                consigne: "Écris ce nombre en chiffres.",
                objets: [sey(0, 0, 128, 4, [lignePleine("deux-mille-trois-cents"), "", "", ""])],
              },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : balances 1 600, 4 000, 3 042 ; 4 009 < 4 090 < 4 099 < 4 900 ; 2 300 et 5 040."
          : "Corrigé : balances 1 600 et 4 000 ; 2 300.",
    },
    {
      id: "ma-ce2-poser-soustraction",
      niveau: "CE2",
      sous: "calcul",
      titre: "Poser la soustraction",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          ...operations(
            estA4
              ? [
                  ["−", 84, 37],
                  ["−", 152, 68],
                  ["−", 503, 247],
                  ["−", 1000, 365],
                  ["−", 726, 189],
                  ["−", 940, 455],
                ]
              : [
                  ["−", 84, 37],
                  ["−", 152, 68],
                  ["−", 503, 247],
                  ["−", 726, 189],
                ],
            largeurPage,
            "Calcule. Utilise la méthode de la classe.",
            "ecris",
            { tailleCase: 8 }
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "Un fermier a récolté 805 kg de pommes. Il en vend 368 kg. Combien de kilos lui reste-t-il ?",
                "Il lui reste ........ kg de pommes.",
                40,
                "Pose l'opération pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Corrigé : 47 ; 84 ; 256 ; " +
          (estA4 ? "635 ; 537 ; 485 ; problème : 805 − 368 = 437 kg." : "537.") +
          " La ligne du haut sert aux retenues (dégroupement ou compensation, selon la méthode de l'école).",
      }),
    },
    {
      id: "ma-ce2-tables",
      niveau: "CE2",
      sous: "calcul",
      titre: "Les tables de multiplication",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // la série de calculs en colonnes et son corrigé : 8 calculs sur 2 colonnes au format A5, 15 sur 3 au format A4
        const serieCalculs = serie(
          estA4
            ? [
                [6, "×", 7],
                [8, "×", 4],
                [9, "×", 3],
                [7, "×", 7],
                [6, "×", 8],
                [9, "×", 9],
                [4, "×", 7],
                [8, "×", 8],
                [3, "×", 9],
                [7, "×", 8],
                [6, "×", 6],
                [9, "×", 6],
                [4, "×", 8],
                [7, "×", 9],
                [8, "×", 6],
              ]
            : [
                [6, "×", 7],
                [8, "×", 4],
                [9, "×", 3],
                [7, "×", 7],
                [6, "×", 8],
                [9, "×", 9],
                [4, "×", 7],
                [8, "×", 8],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 15 }
        );
        return {
          blocs: [
            // exercice 1 : les tables de multiplication
            { consigne: "Calcule.", objets: serieCalculs.objets },
            // exercice 2 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "6 × ...", "42"), bal(64, 0, "... × 8", "56"), bal(128, 0, "9 × 4", "...")]
                : [bal(0, 0, "6 × ...", "42"), bal(68, 0, "... × 8", "56")],
            },
            // format A4 seulement : un problème de rangées de chaises
            ...(estA4
              ? probleme(
                  largeurPage,
                  "Dans la salle, il y a 8 rangées de 6 chaises. Combien y a-t-il de chaises ?",
                  "Il y a ........ chaises.",
                  36
                )
              : []),
          ],
          // le corrigé reprend celui de la série, puis celui des balances et du problème
          note:
            "Corrigé : " +
            serieCalculs.corrige +
            (estA4 ? " ; balances 7, 7, 36 ; problème : 8 × 6 = 48 chaises." : " ; balances 7 et 7."),
        };
      },
    },
    {
      id: "ma-ce2-poser-multiplication",
      niveau: "CE2",
      sous: "calcul",
      titre: "Poser la multiplication",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          {
            consigne: "Observe l'exemple.",
            i: "lis",
            objets: [operationPosee(0, 0, "×", 236, 4, { avecResultat: true, tailleCase: 8 })],
          },
          ...operations(
            estA4
              ? [
                  ["×", 124, 3],
                  ["×", 215, 4],
                  ["×", 36, 7],
                  ["×", 408, 5],
                  ["×", 57, 6],
                  ["×", 129, 8],
                ]
              : [
                  ["×", 124, 3],
                  ["×", 215, 4],
                  ["×", 36, 7],
                  ["×", 57, 6],
                ],
            largeurPage,
            "Calcule.",
            "ecris",
            { tailleCase: 8 }
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "Une boîte contient 144 craies. Combien de craies y a-t-il dans 6 boîtes ?",
                "Il y a ........ craies.",
                40,
                "Pose l'opération pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Exemple : 236 × 4 = 944. Corrigé : 372 ; 860 ; 252 ; " +
          (estA4 ? "2 040 ; 342 ; 1 032 ; problème : 144 × 6 = 864 craies." : "342."),
      }),
    },
    {
      id: "ma-ce2-geometrie",
      niveau: "CE2",
      sous: "geometrie",
      titre: "Géométrie : carré, rectangle, triangle rectangle",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "regle",
                consigne: "Mesure les côtés de chaque figure. Écris les mesures sur les côtés.",
                objets: [fig(0, 0, 40, 40), fig(56, 0, 64, 32), fig(136, 0, 48, 36, { forme: "triangle" })],
              },
              { consigne: "Écris le nom de chaque figure.", objets: [sey(0, 0, 192, 2)] },
              {
                i: "regle",
                consigne: "Trace un carré de 5 cm de côté et un rectangle de 6 cm sur 3 cm.",
                objets: [quad(0, 0, 190, 70, 5)],
              },
              {
                i: "regle",
                consigne: "Trace un triangle rectangle. Code son angle droit.",
                objets: [quad(0, 0, 190, 50, 10)],
              },
            ]
          : [
              {
                i: "regle",
                consigne: "Mesure les côtés de chaque figure. Écris les mesures sur les côtés.",
                objets: [fig(0, 0, 32, 32), fig(48, 0, 40, 24), fig(100, 0, 24, 32, { forme: "triangle" })],
              },
              { consigne: "Écris le nom de chaque figure.", objets: [sey(0, 0, largeurPage, 2)] },
              { i: "regle", consigne: "Trace un carré de 4 cm de côté.", objets: [quad(0, 0, 125, 50, 5)] },
            ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : carré de 4 cm ; rectangle de 6,4 cm sur 3,2 cm ; triangle rectangle de 4,8 cm et 3,6 cm (hypoténuse 6 cm)."
          : "Corrigé : carré de 3,2 cm ; rectangle de 4 cm sur 2,4 cm ; triangle rectangle de 2,4 cm et 3,2 cm (hypoténuse 4 cm).",
    },
    {
      id: "ma-ce2-longueurs",
      niveau: "CE2",
      sous: "mesures",
      titre: "Mesurer en cm et en mm",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les conversions à compléter, avec leur corrigé : 4 au format A5, 6 au format A4
        const liste = lignes(
          estA4
            ? [
                ["1 m = ........ cm", "100"],
                ["3 cm = ........ mm", "30"],
                ["200 cm = ........ m", "2"],
                ["1 km = ........ m", "1 000"],
                ["5 m = ........ cm", "500"],
                ["40 mm = ........ cm", "4"],
              ]
            : [
                ["1 m = ........ cm", "100"],
                ["3 cm = ........ mm", "30"],
                ["200 cm = ........ m", "2"],
                ["1 km = ........ m", "1 000"],
              ],
          2,
          largeurPage,
          { taille: 15 }
        );
        return {
          blocs: [
            // exercice 1 : des segments à mesurer à la règle ; ils sont tracés à leur vraie longueur, d'où le rappel « Imprimer à 100 % » dans la note
            {
              i: "regle",
              consigne: "Mesure chaque segment. Écris la mesure en mm.",
              objets: segments(
                estA4
                  ? [
                      ["A", 47],
                      ["B", 82],
                      ["C", 65],
                      ["D", 108],
                    ]
                  : [
                      ["A", 47],
                      ["B", 82],
                      ["C", 65],
                    ],
                largeurPage,
                "mm"
              ),
            },
            // exercice 2 : les conversions d'unités
            { consigne: "Complète.", objets: liste.objets },
            // exercice 3 : tracer un segment de 7 cm 5 mm à partir de la croix
            {
              i: "regle",
              consigne: "Trace un segment de 7 cm et 5 mm à partir de la croix.",
              objets: [blocTexte(0, 0, 8, "×", { taille: 14 })],
            },
            // format A4 seulement : un problème de ruban à couper
            ...(estA4
              ? probleme(
                  largeurPage,
                  "Un ruban mesure 1 m. Lou en coupe 35 cm. Quelle longueur de ruban reste-t-il ?",
                  "Il reste ........ cm de ruban.",
                  32
                )
              : []),
          ],
          // le corrigé reprend celui des mesures, des conversions et du problème
          note:
            "Corrigé : A 47 mm, B 82 mm, C 65 mm" +
            (estA4 ? ", D 108 mm" : "") +
            " ; " +
            liste.corrige +
            (estA4 ? " ; problème : 100 − 35 = 65 cm." : ".") +
            " Imprimer à 100 %.",
        };
      },
    },
    {
      id: "ma-ce2-problemes",
      niveau: "CE2",
      sous: "problemes",
      titre: "Problèmes à deux étapes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Au cinéma, il y a 125 places en bas et 78 places en haut. 160 places sont occupées. Combien de places sont libres ?",
          "Il y a ........ places libres.",
          estA4 ? 36 : 28
        ),
        ...probleme(
          largeurPage,
          "Léa achète 3 livres à 6 € et une revue à 4 €. Combien dépense-t-elle ?",
          "Léa dépense ........ €.",
          estA4 ? 36 : 28
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Un fleuriste a 96 roses. Il fait 8 bouquets de 9 roses. Combien de roses lui reste-t-il ?",
              "Il reste ........ roses.",
              36
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 125 + 78 = 203, 203 − 160 = 43 places ; 3 × 6 = 18, 18 + 4 = 22 €" +
        (estA4 ? " ; 8 × 9 = 72, 96 − 72 = 24 roses." : "."),
    },
    /* ======================= CM1 ======================= */
    {
      id: "ma-cm1-grands-nombres",
      niveau: "CM1",
      sous: "nombres",
      titre: "Les nombres jusqu'à 999 999",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les nombres écrits en lettres à écrire en chiffres, avec leur corrigé : 2 au format A5, 4 au format A4
        const liste = lignes(
          estA4
            ? [
                ["quarante-deux-mille-cinq-cent-six : ................", "42 506"],
                ["trois-cent-mille-vingt : ................", "300 020"],
                ["cent-huit-mille-neuf-cents : ................", "108 900"],
                ["sept-cent-mille-sept : ................", "700 007"],
              ]
            : [
                ["quarante-deux-mille-cinq-cent-six : ................", "42 506"],
                ["trois-cent-mille-vingt : ................", "300 020"],
              ],
          1,
          largeurPage,
          { taille: 14 }
        );
        // la ligne de rangement à compléter (format A4)
        const rangement = "................ < ................ < ................ < ................";
        // la seconde droite (format A4) : un agrandissement de 2 500 à 3 500
        const agrandie = { de: 2500, jusqua: 3500, pas: 100, etiq: 5, vides: "2800 3200" };
        return {
          blocs: [
            // exercice 1 : une droite de 0 à 100 000 dont deux repères manquent ; au format A4, une seconde droite agrandie de 2 500 à 3 500
            {
              consigne: "Écris les nombres qui manquent.",
              objets: [
                droiteGraduee(0, 0, largeurPage, {
                  de: 0,
                  jusqua: 100000,
                  pas: 10000,
                  etiq: estA4 ? 1 : 2,
                  vides: "30000 70000",
                }),
                ...(estA4 ? [droiteGraduee(0, 20, largeurPage, agrandie)] : []),
              ],
            },
            // exercice 2 : écrire en chiffres les nombres dits en lettres
            { consigne: "Écris ces nombres en chiffres.", objets: liste.objets },
            // exercice 3 : décomposer en milliers, centaines, dizaines et unités ; la première ligne sert d'exemple
            {
              consigne: "Décompose comme dans l'exemple.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "45 302 = 40 000 + 5 000 + 300 + 2",
                  "305 420 = ...........................................",
                  ...(estA4
                    ? [
                        "68 017 = ...........................................",
                        "900 090 = ...........................................",
                      ]
                    : []),
                ],
                1,
                { taille: 13 }
              ),
            },
            // format A4 seulement : ranger quatre nombres du plus petit au plus grand
            ...(estA4
              ? [
                  {
                    consigne: "Range du plus petit au plus grand : 98 760 – 100 200 – 98 076 – 102 000.",
                    objets: [blocTexte(0, 0, largeurPage, rangement, { taille: 14 })],
                  },
                ]
              : []),
          ],
          note:
            "Corrigé : " +
            liste.corrige +
            " ; 305 420 = 300 000 + 5 000 + 400 + 20" +
            (estA4
              ? " ; 68 017 = 60 000 + 8 000 + 10 + 7 ; 900 090 = 900 000 + 90 ; 98 076 < 98 760 < 100 200 < 102 000."
              : "."),
        };
      },
    },
    {
      id: "ma-cm1-fractions",
      niveau: "CM1",
      sous: "nombres",
      titre: "Les fractions : partager une bande",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // pour chaque bande : la fraction écrite, puis le nombre de parts ; six bandes au format A4, quatre au format A5
        /** @type {Array<[string, number]>} */
        const fractions = [
          ["1/3", 3],
          ["2/4", 4],
          ["5/6", 6],
          ["7/8", 8],
        ];
        if (estA4) fractions.push(["3/5", 5], ["3/10", 10]);
        // la même longueur pour toutes : les fractions d'un même tout se comparent ; chaque part tombe juste au millimètre
        const longueur = estA4 ? 120 : 96;
        return [
          // exercice 1 : colorier, sur chaque bande, la fraction écrite à gauche
          {
            i: "colorie",
            consigne: "Colorie la fraction de chaque bande.",
            objets: fractions.flatMap(([fraction, nombreDeParts], i) => [
              blocTexte(0, i * 16, 24, fraction, { taille: 16, gras: true }),
              frac(28, i * 16, longueur, 10, { n: nombreDeParts }),
            ]),
          },
          // exercice 2 : additions de fractions de même dénominateur et décomposition de 1 (trois lignes de plus au format A4)
          {
            consigne: "Complète.",
            objets: colonnes(
              0,
              0,
              largeurPage,
              [
                "1/2 + 1/2 = ......",
                "1/4 + 1/4 = ......",
                "1 = ....../3",
                ...(estA4 ? ["3/4 + 1/4 = ......", "2/5 + 2/5 = ......", "1 = ....../10"] : []),
              ],
              estA4 ? 3 : 2,
              { taille: 14 }
            ),
          },
          // format A4 seulement : comparer des fractions deux à deux
          ...(estA4
            ? [
                {
                  consigne: "Entoure la plus grande fraction de chaque paire.",
                  objets: colonnes(
                    0,
                    0,
                    largeurPage,
                    ["1/2  ou  1/4", "2/3  ou  1/3", "3/8  ou  5/8", "1/2  ou  3/4"],
                    4,
                    {
                      taille: 15,
                    }
                  ),
                },
              ]
            : []),
        ];
      },
      note: ({ a4: estA4 }) =>
        "Corrigé : 1/2 + 1/2 = 1 ; 1/4 + 1/4 = 2/4 (ou 1/2) ; 1 = 3/3" +
        (estA4 ? " ; 3/4 + 1/4 = 1 ; 2/5 + 2/5 = 4/5 ; 1 = 10/10 ; plus grandes : 1/2, 2/3, 5/8, 3/4." : ".") +
        ` Bandes de même longueur (${estA4 ? "12" : "9,6"} cm) : ${estA4 ? "3/10 < 1/3 < 2/4 < 3/5" : "1/3 < 2/4"} < 5/6 < 7/8.`,
    },
    {
      id: "ma-cm1-decimaux",
      niveau: "CM1",
      sous: "nombres",
      titre: "Les nombres décimaux",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // partie A : décimaux à écrire d'après unités, dixièmes et centièmes ; partie B : comparaisons à compléter (pièges : 0,5 = 0,50 et 10,1 > 9,99)
        const partieA = lignes(
          estA4
            ? [
                ["3 unités et 5 dixièmes = ........", "3,5"],
                ["12 unités et 7 centièmes = ........", "12,07"],
                ["4 dixièmes = ........", "0,4"],
                ["25 centièmes = ........", "0,25"],
                ["8 unités et 36 centièmes = ........", "8,36"],
              ]
            : [
                ["3 unités et 5 dixièmes = ........", "3,5"],
                ["12 unités et 7 centièmes = ........", "12,07"],
                ["4 dixièmes = ........", "0,4"],
              ],
          1,
          largeurPage,
          { taille: 14 }
        );
        const partieB = lignes(
          estA4
            ? [
                ["3,5 ...... 3,45", ">"],
                ["2,07 ...... 2,7", "<"],
                ["0,5 ...... 0,50", "="],
                ["10,1 ...... 9,99", ">"],
                ["4,25 ...... 4,3", "<"],
                ["7 ...... 6,99", ">"],
              ]
            : [
                ["3,5 ...... 3,45", ">"],
                ["2,07 ...... 2,7", "<"],
                ["0,5 ...... 0,50", "="],
                ["10,1 ...... 9,99", ">"],
              ],
          2,
          largeurPage,
          { taille: 15 }
        );
        return {
          blocs: [
            // exercices 1 et 2 : écrire le décimal puis comparer ; exercice 3 : ranger quatre décimaux
            { consigne: "Écris le nombre décimal.", objets: partieA.objets },
            { consigne: "Compare avec <, > ou =.", objets: partieB.objets },
            {
              consigne: "Range du plus petit au plus grand : 2,5 – 2,05 – 2,45 – 2,4.",
              objets: [blocTexte(0, 0, largeurPage, "........ < ........ < ........ < ........", { taille: 15 })],
            },
            // format A4 seulement : décomposer des décimaux en unités, dixièmes et centièmes
            ...(estA4
              ? [
                  {
                    consigne: "Décompose comme dans l'exemple.",
                    objets: colonnes(
                      0,
                      0,
                      largeurPage,
                      [
                        "3,47 = 3 + 4 dixièmes + 7 centièmes",
                        "5,62 = ......................................",
                        "10,08 = ......................................",
                        "0,9 = ......................................",
                      ],
                      1,
                      { taille: 14 }
                    ),
                  },
                ]
              : []),
          ],
          note:
            "Corrigé : " +
            partieA.corrige +
            " ; " +
            partieB.corrige +
            " ; 2,05 < 2,4 < 2,45 < 2,5" +
            (estA4 ? " ; 5 + 6 dixièmes + 2 centièmes ; 10 + 8 centièmes ; 9 dixièmes." : "."),
        };
      },
    },
    {
      id: "ma-cm1-division",
      niveau: "CM1",
      sous: "calcul",
      titre: "La division posée",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          {
            consigne: "Observe l'exemple.",
            i: "lis",
            objets: [operationPosee(0, 0, "÷", 87, 3, { avecResultat: true })],
          },
          ...operations(
            estA4
              ? [
                  ["÷", 84, 4],
                  ["÷", 96, 3],
                  ["÷", 125, 5],
                  ["÷", 438, 6],
                  ["÷", 754, 2],
                  ["÷", 912, 8],
                ]
              : [
                  ["÷", 84, 4],
                  ["÷", 96, 3],
                  ["÷", 125, 5],
                  ["÷", 438, 6],
                ],
            largeurPage,
            "Calcule. Écris le quotient sous le diviseur."
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "On range 576 œufs dans des boîtes de 6 œufs. Combien de boîtes faut-il ?",
                "Il faut ........ boîtes.",
                40,
                "Pose l'opération pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Exemple : 87 ÷ 3 = 29, reste 0. Corrigé : 21 ; 32 ; 25 ; 73" +
          (estA4 ? " ; 377 ; 114 ; problème : 576 ÷ 6 = 96 boîtes." : ".") +
          " Divisions sans reste.",
      }),
    },
    {
      id: "ma-cm1-perimetre",
      niveau: "CM1",
      sous: "mesures",
      titre: "Périmètre",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "cherche",
                consigne: "Calcule le périmètre de chaque figure.",
                objets: [
                  fig(0, 0, 64, 36, { cotes: true }),
                  fig(84, 0, 40, 40, { cotes: true }),
                  fig(140, 0, 36, 28, { forme: "triangle", cotes: true }),
                ],
              },
              { consigne: "Écris tes calculs et tes réponses.", objets: [sey(0, 0, largeurPage, 4)] },
              {
                i: "regle",
                consigne: "Trace un rectangle de 6 cm sur 4 cm, puis un carré qui a le même périmètre.",
                objets: [quad(0, 0, 190, 50, 5)],
              },
              ...probleme(
                largeurPage,
                "Un jardin rectangulaire mesure 12 m de long et 8 m de large. Combien de mètres de grillage faut-il pour l'entourer ?",
                "Il faut ........ m de grillage.",
                36
              ),
            ]
          : [
              {
                i: "cherche",
                consigne: "Calcule le périmètre de chaque figure.",
                objets: [fig(0, 0, 64, 36, { cotes: true }), fig(80, 0, 36, 36, { cotes: true })],
              },
              { consigne: "Écris tes calculs et tes réponses.", objets: [sey(0, 0, largeurPage, 4)] },
              { i: "regle", consigne: "Trace un rectangle de 6 cm sur 4 cm.", objets: [quad(0, 0, 125, 50, 5)] },
            ],
      /** Le corrigé pour l'enseignant (plus complet au format A4). */
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : rectangle (6,4 + 3,6) × 2 = 20 cm ; carré 4 × 4 = 16 cm ; " +
            "triangle 3,6 + 2,8 + 4,6 : 11 cm (côté oblique à mesurer) ; carré de 5 cm (périmètre 20 cm) ; " +
            "grillage (12 + 8) × 2 = 40 m."
          : "Corrigé : rectangle (6,4 + 3,6) × 2 = 20 cm ; carré 3,6 × 4 = 14,4 cm.",
    },
    {
      id: "ma-cm1-aires",
      niveau: "CM1",
      sous: "mesures",
      titre: "Aires : compter les carreaux",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                i: "compte",
                consigne: "Quelle est l'aire de chaque figure ? Compte les carreaux.",
                objets: [
                  quad(0, 0, 190, 60, 10),
                  .../** @type {[number, string][]} */ ([
                    [10, "A"],
                    [60, "B"],
                    [120, "C"],
                    [160, "D"],
                  ]).map(([abscisse, lettre]) => blocTexte(abscisse, 1, 8, lettre, { taille: 12, gras: true })),
                  fig(10, 10, 30, 20),
                  fig(60, 10, 40, 40),
                  fig(120, 10, 20, 40, { forme: "triangle" }),
                  fig(160, 10, 20, 30),
                ],
              },
              {
                consigne: "Écris l'aire de chaque figure.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  ["A : ........ carreaux", "B : ........ carreaux", "C : ........ carreaux", "D : ........ carreaux"],
                  2,
                  { taille: 14 }
                ),
              },
              {
                i: "regle",
                consigne: "Dessine deux figures différentes qui ont une aire de 8 carreaux.",
                objets: [quad(0, 0, 190, 50, 10)],
              },
            ]
          : [
              {
                i: "compte",
                consigne: "Quelle est l'aire de chaque figure ? Compte les carreaux.",
                objets: [
                  quad(0, 0, 120, 50, 10),
                  .../** @type {[number, string][]} */ ([
                    [10, "A"],
                    [60, "B"],
                    [100, "C"],
                  ]).map(([abscisse, lettre]) => blocTexte(abscisse, 1, 8, lettre, { taille: 12, gras: true })),
                  fig(10, 10, 30, 20),
                  fig(60, 10, 30, 30),
                  fig(100, 10, 10, 30),
                ],
              },
              {
                consigne: "Écris l'aire de chaque figure.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  ["A : ........ carreaux", "B : ........ carreaux", "C : ........ carreaux"],
                  1,
                  {
                    taille: 14,
                  }
                ),
              },
              { i: "regle", consigne: "Dessine une figure de 6 carreaux.", objets: [quad(0, 0, 120, 30, 10)] },
            ],
      note: ({ a4: estA4 }) =>
        estA4 ? "Corrigé : A 6, B 16, C 4 (la moitié de 8), D 6 carreaux." : "Corrigé : A 6, B 9, C 3 carreaux.",
    },
    {
      id: "ma-cm1-problemes",
      niveau: "CM1",
      sous: "problemes",
      titre: "Problèmes : multiplier et diviser",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Une bibliothèque range 384 livres sur des étagères de 8 livres. Combien d'étagères faut-il ?",
          "Il faut ........ étagères.",
          estA4 ? 36 : 28
        ),
        ...probleme(
          largeurPage,
          "Un avion transporte 165 passagers. Il fait 6 voyages complets. Combien de passagers a-t-il transportés ?",
          "Il a transporté ........ passagers.",
          estA4 ? 36 : 28
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Trois amis paient 100 € de frais, puis se partagent de façon égale ce qui reste de 1 240 €. Combien chacun reçoit-il ?",
              "Chacun reçoit ........ €.",
              36
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 384 ÷ 8 = 48 étagères ; 165 × 6 = 990 passagers" +
        (estA4 ? " ; 1 240 − 100 = 1 140, 1 140 ÷ 3 = 380 €." : "."),
    },
    /* ======================= CM2 ======================= */
    {
      id: "ma-cm2-grands-nombres",
      niveau: "CM2",
      sous: "nombres",
      titre: "Les grands nombres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les nombres écrits en lettres à écrire en chiffres, avec leur corrigé : 2 au format A5, 4 au format A4
        const liste = lignes(
          estA4
            ? [
                ["trois-millions-deux-cent-mille : ....................", "3 200 000"],
                ["vingt-millions-cinquante-mille : ....................", "20 050 000"],
                ["un-milliard-six-cents-millions : ....................", "1 600 000 000"],
                ["quatre-cent-mille-trente : ....................", "400 030"],
              ]
            : [
                ["trois-millions-deux-cent-mille : ....................", "3 200 000"],
                ["vingt-millions-cinquante-mille : ....................", "20 050 000"],
              ],
          1,
          largeurPage,
          { taille: 14 }
        );
        return {
          blocs: [
            // exercice 1 : une droite de 1 000 000 à 2 000 000 dont deux repères manquent
            {
              consigne: "Écris les nombres qui manquent.",
              objets: [
                droiteGraduee(0, 0, largeurPage, {
                  de: 1000000,
                  jusqua: 2000000,
                  pas: 100000,
                  etiq: 5,
                  vides: "1300000 1800000",
                }),
              ],
            },
            // exercice 2 : écrire en chiffres les nombres dits en lettres
            { consigne: "Écris ces nombres en chiffres.", objets: liste.objets },
            // exercice 3 : arrondir à la centaine de mille ; deux nombres de plus au format A4, dont 999 999
            {
              consigne: "Arrondis à la centaine de mille la plus proche.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "2 348 500 : ....................",
                  "7 951 000 : ....................",
                  ...(estA4 ? ["12 060 000 : ....................", "999 999 : ...................."] : []),
                ],
                estA4 ? 2 : 1,
                { taille: 14 }
              ),
            },
            // format A4 seulement : ranger quatre nombres du plus grand au plus petit
            ...(estA4
              ? [
                  {
                    consigne: "Range du plus grand au plus petit : 1 020 300 – 1 200 030 – 1 002 300 – 1 230 000.",
                    objets: [
                      blocTexte(
                        0,
                        0,
                        largeurPage,
                        "................ > ................ > ................ > ................",
                        {
                          taille: 14,
                        }
                      ),
                    ],
                  },
                ]
              : []),
          ],
          // le corrigé reprend celui des nombres en lettres, puis celui des arrondis et du rangement
          note:
            "Corrigé : " +
            liste.corrige +
            " ; 2 300 000 ; 8 000 000" +
            (estA4 ? " ; 12 100 000 ; 1 000 000 ; 1 230 000 > 1 200 030 > 1 020 300 > 1 002 300." : "."),
        };
      },
    },
    {
      id: "ma-cm2-x10-100-1000",
      niveau: "CM2",
      sous: "calcul",
      titre: "Multiplier et diviser par 10, 100, 1 000",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les calculs à compléter, avec leur corrigé : 6 sur 2 colonnes au format A5, 9 sur 3 au format A4
        const liste = lignes(
          estA4
            ? [
                ["3,5 × 10 = ........", "35"],
                ["0,42 × 100 = ........", "42"],
                ["7,8 × 1 000 = ........", "7 800"],
                ["45 ÷ 10 = ........", "4,5"],
                ["320 ÷ 100 = ........", "3,2"],
                ["6 ÷ 1 000 = ........", "0,006"],
                ["0,07 × 100 = ........", "7"],
                ["58,3 ÷ 10 = ........", "5,83"],
                ["1,25 × 1 000 = ........", "1 250"],
              ]
            : [
                ["3,5 × 10 = ........", "35"],
                ["0,42 × 100 = ........", "42"],
                ["7,8 × 1 000 = ........", "7 800"],
                ["45 ÷ 10 = ........", "4,5"],
                ["320 ÷ 100 = ........", "3,2"],
                ["6 ÷ 1 000 = ........", "0,006"],
              ],
          estA4 ? 3 : 2,
          largeurPage,
          { taille: 14 }
        );
        return {
          blocs: [
            // exercice 1 : multiplier et diviser par 10, 100 et 1 000
            { consigne: "Calcule.", objets: liste.objets },
            // exercice 2 : des balances en équilibre dont un nombre manque (deux en A5, trois en A4)
            {
              i: "cherche",
              consigne: "Écris le nombre qui manque.",
              objets: estA4
                ? [bal(0, 0, "2,5 × ...", "250"), bal(64, 0, "... ÷ 10", "0,8"), bal(128, 0, "0,3 × 1 000", "...")]
                : [bal(0, 0, "2,5 × ...", "250"), bal(68, 0, "... ÷ 10", "0,8")],
            },
            // format A4 seulement : un problème de masse d'une feuille, en kg puis en g
            ...(estA4
              ? probleme(
                  largeurPage,
                  "Deux ramettes de papier (1 000 feuilles en tout) pèsent 4,5 kg. Combien pèse une feuille ? Donne la réponse en kg, puis en g.",
                  "Une feuille pèse ........ kg, soit ........ g.",
                  36
                )
              : []),
          ],
          // le corrigé reprend celui des calculs, puis celui des balances et du problème
          note:
            "Corrigé : " +
            liste.corrige +
            (estA4 ? " ; balances 100, 8, 300 ; problème : 4,5 ÷ 1 000 = 0,0045 kg = 4,5 g." : " ; balances 100 et 8."),
        };
      },
    },
    {
      id: "ma-cm2-operations-decimaux",
      niveau: "CM2",
      sous: "calcul",
      titre: "Poser des opérations avec des décimaux",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          ...operations(
            estA4
              ? [
                  ["+", "12,5", "7,35"],
                  ["−", "45,2", "18,7"],
                  ["×", "3,6", 4],
                  ["+", "25,08", "4,9"],
                  ["−", 100, "37,25"],
                  ["×", "2,35", 6],
                ]
              : [
                  ["+", "12,5", "7,35"],
                  ["−", "45,2", "18,7"],
                  ["×", "3,6", 4],
                  ["+", "25,08", "4,9"],
                ],
            largeurPage,
            "Calcule. Place la virgule du résultat."
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "Léo achète un livre à 12,90 € et un stylo à 3,45 €. Il paie avec un billet de 20 €. Combien lui rend-on ?",
                "On lui rend ........ €.",
                40,
                "Pose les opérations pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Corrigé : 19,85 ; 26,5 ; 14,4 ; 29,98" +
          (estA4 ? " ; 62,75 ; 14,1 ; problème : 12,90 + 3,45 = 16,35 et 20 − 16,35 = 3,65 €." : ".") +
          " Addition et soustraction : virgules alignées ; multiplication : nombres calés à droite.",
      }),
    },
    {
      id: "ma-cm2-proportionnalite",
      niveau: "CM2",
      sous: "problemes",
      titre: "La proportionnalité",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Complète le tableau de proportionnalité.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              estA4
                ? [
                    ["Cahiers", "1", "2", "5", "10", ""],
                    ["Prix (€)", "3", "", "", "", "45"],
                  ]
                : [
                    ["Cahiers", "1", "2", "5", "10"],
                    ["Prix (€)", "3", "", "", ""],
                  ],
              { entete: false, titres1: true, largeurPremiereColonne: 2, taille: 13, hauteurLigne: 10 }
            ),
          ],
        },
        ...probleme(
          largeurPage,
          "4 croissants coûtent 6 €. Combien coûtent 10 croissants ?",
          "10 croissants coûtent ........ €.",
          28
        ),
        ...(estA4
          ? [
              ...probleme(
                largeurPage,
                "Pour 6 personnes, une recette demande 300 g de farine. Quelle quantité faut-il pour 9 personnes ?",
                "Il faut ........ g de farine.",
                28
              ),
              {
                consigne: "Ce tableau est-il un tableau de proportionnalité ? Explique.",
                objets: [
                  tab(
                    0,
                    0,
                    largeurPage,
                    [
                      ["Âge (ans)", "2", "4", "8"],
                      ["Taille (cm)", "85", "100", "125"],
                    ],
                    { entete: false, titres1: true, largeurPremiereColonne: 2, taille: 13, hauteurLigne: 10 }
                  ),
                  blocReponse(0, 24, largeurPage, "", { n: 2 }),
                ],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 6, 15, 30 €" +
        (estA4 ? " ; 45 € pour 15 cahiers" : "") +
        " ; 4 croissants 6 €, 2 croissants 3 €, 10 croissants 15 €" +
        (estA4 ? " ; 9 personnes : 450 g ; non : l'âge double mais la taille ne double pas." : "."),
    },
    {
      id: "ma-cm2-aire-perimetre",
      niveau: "CM2",
      sous: "mesures",
      titre: "Aire et périmètre du rectangle",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "cherche",
          consigne: "Calcule le périmètre et l'aire de chaque figure.",
          objets: estA4
            ? [
                fig(0, 0, 60, 40, { cotes: true }),
                fig(76, 0, 48, 48, { cotes: true }),
                fig(140, 0, 40, 32, { cotes: true }),
              ]
            : [fig(0, 0, 60, 40, { cotes: true }), fig(76, 0, 36, 36, { cotes: true })],
        },
        { consigne: "Écris tes calculs.", objets: [sey(0, 0, largeurPage, estA4 ? 6 : 4)] },
        ...(estA4
          ? [
              {
                i: "regle",
                consigne: "Trace deux rectangles différents qui ont une aire de 12 cm².",
                objets: [quad(0, 0, 190, 50, 5)],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 6 cm × 4 cm : périmètre 20 cm, aire 24 cm² ; " +
        (estA4
          ? "4,8 cm × 4,8 cm : périmètre 19,2 cm, aire 23,04 cm² ; 4 cm × 3,2 cm : périmètre 14,4 cm, aire 12,8 cm² ; rectangles possibles : 6 × 2, 4 × 3, 12 × 1."
          : "3,6 cm × 3,6 cm : périmètre 14,4 cm, aire 12,96 cm²."),
    },
    {
      id: "ma-cm2-construire",
      niveau: "CM2",
      sous: "geometrie",
      titre: "Construire des figures",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "regle",
          consigne: "Mesure le diamètre de ce cercle, puis donne son rayon.",
          objets: [
            fig(0, 0, 40, 40, { forme: "cercle" }),
            blocTexte(56, 8, largeurPage - 56, "diamètre : ........ cm\nrayon : ........ cm", { taille: 14 }),
          ],
        },
        {
          i: "regle",
          consigne: estA4
            ? "Trace un cercle de 3 cm de rayon et un carré de 5 cm de côté."
            : "Trace un cercle de 3 cm de rayon.",
          objets: [fig(0, 0, largeurPage, estA4 ? 72 : 64)],
        },
        ...(estA4
          ? [
              {
                i: "regle",
                consigne: "Trace un rectangle de 7 cm sur 4 cm. Trace ses diagonales.",
                objets: [fig(0, 0, largeurPage, 56)],
              },
            ]
          : []),
      ],
      note: "Corrigé : diamètre 4 cm, rayon 2 cm. Compas, règle et équerre ; cadres vides pour tracer.",
    },
    {
      id: "ma-cm2-problemes",
      niveau: "CM2",
      sous: "problemes",
      titre: "Problèmes à étapes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Un randonneur parcourt 4,5 km le matin et 6,75 km l'après-midi. Il lui reste 3,25 km pour atteindre le refuge. Quelle est la longueur totale du trajet ?",
          "Le trajet mesure ........ km.",
          estA4 ? 36 : 28
        ),
        ...probleme(
          largeurPage,
          "Un club achète 15 ballons à 12,50 € et 3 filets à 45 €. Combien paie-t-il ?",
          "Le club paie ........ €.",
          estA4 ? 36 : 28
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Une citerne contient 2 400 L. On remplit 150 bidons de 12 L. Combien reste-t-il de litres dans la citerne ?",
              "Il reste ........ L.",
              36
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 4,5 + 6,75 + 3,25 = 14,5 km ; 15 × 12,50 = 187,50 € et 3 × 45 = 135 €, total 322,50 €" +
        (estA4 ? " ; 150 × 12 = 1 800, 2 400 − 1 800 = 600 L." : "."),
    },
    /* ---------- opérations posées, problèmes avec schéma en barres, tableaux de données ---------- */
    {
      id: "ma-cp-poser-addition",
      niveau: "CP",
      sous: "calcul",
      titre: "Poser l'addition",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          {
            consigne: "Observe l'exemple.",
            i: "lis",
            objets: [operationPosee(0, 0, "+", 23, 15, { avecResultat: true, tailleCase: 8 })],
          },
          ...operations(
            estA4
              ? [
                  ["+", 34, 25],
                  ["+", 41, 36],
                  ["+", 27, 15],
                  ["+", 46, 38],
                  ["+", 53, 29],
                  ["+", 18, 67],
                ]
              : [
                  ["+", 34, 25],
                  ["+", 41, 36],
                  ["+", 27, 15],
                  ["+", 46, 38],
                ],
            largeurPage,
            "Calcule. Commence par les unités.",
            "ecris",
            { tailleCase: 8 }
          ),
          ...(estA4
            ? [
                {
                  consigne: "Pose et calcule.",
                  objets: [
                    blocTexte(0, 0, 60, "35 + 47", { taille: 16, gras: true }),
                    quad(0, 8, 60, 40, 10),
                    blocTexte(64, 0, 60, "26 + 58", { taille: 16, gras: true }),
                    quad(64, 8, 60, 40, 10),
                  ],
                },
              ]
            : []),
        ],
        note:
          "Exemple : 23 + 15 = 38. Corrigé : 59 ; 77 ; 42 ; 84" +
          (estA4 ? " ; 82 ; 85 ; posées : 82 et 84." : ".") +
          " Cases de 8 mm ; la ligne du haut reçoit les retenues.",
      }),
    },
    {
      id: "ma-cp-problemes-schema",
      niveau: "CP",
      sous: "problemes",
      titre: "Problèmes : je complète le schéma",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Léa a 7 billes rouges et 5 billes bleues. Combien de billes a-t-elle ?",
          "Léa a ........ billes.",
          28,
          "Lis le problème. Regarde le schéma, puis cherche.",
          { parts: "7 ; 5", total: "?" }
        ),
        ...probleme(
          largeurPage,
          "Il y a 15 enfants dans la cour. 9 sont des filles. Combien y a-t-il de garçons ?",
          "Il y a ........ garçons.",
          28,
          "Lis le problème. Regarde le schéma, puis cherche.",
          { parts: "9 ; ?", total: "15" }
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Tom a 13 cartes. Lou a 8 cartes. Combien Tom a-t-il de cartes de plus que Lou ?",
              "Tom a ........ cartes de plus.",
              36,
              "Lis le problème. Regarde le schéma, puis cherche.",
              { modele: "comparaison", haut: "13", bas: "8", ecart: "?" }
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 7 + 5 = 12 billes ; 15 − 9 = 6 garçons" +
        (estA4 ? " ; 13 − 8 = 5 cartes." : ".") +
        " Le « ? » du schéma montre ce qu'on cherche. Énoncés lus avec l'adulte selon l'avancée en lecture.",
    },
    {
      id: "ma-cp-tableau",
      niveau: "CP",
      sous: "donnees",
      titre: "Lire un tableau",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis le tableau des fruits préférés de la classe.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Fruit", "pomme", "banane", "fraise"],
                ["Élèves", "6", "4", "9"],
              ],
              { titres1: true, largeurPremiereColonne: 1.5, taille: 14, hauteurLigne: 10 }
            ),
          ],
        },
        { consigne: "Combien d'élèves préfèrent la banane ?", objets: [cases(0, 0, 1)] },
        { consigne: "Quel fruit est le plus aimé ?", objets: [blocReponse(0, 0, largeurPage, "")] },
        ...(estA4
          ? [
              {
                i: "lis",
                consigne: "Lis le tableau.",
                objets: [
                  tab(
                    0,
                    0,
                    largeurPage,
                    [
                      ["", "cantine", "maison"],
                      ["filles", "7", "4"],
                      ["garçons", "8", "3"],
                    ],
                    { titres1: true, largeurPremiereColonne: 1.5, taille: 14, hauteurLigne: 10 }
                  ),
                ],
              },
              { consigne: "Combien de filles mangent à la cantine ?", objets: [cases(0, 0, 1)] },
              { consigne: "Combien de garçons rentrent à la maison ?", objets: [cases(0, 0, 1)] },
              { consigne: "Combien d'élèves mangent à la cantine ?", objets: [cases(0, 0, 2)] },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 4 ; la fraise" +
        (estA4 ? " ; 7 ; 3 ; 7 + 8 = 15." : ".") +
        " Questions lues par l'adulte si besoin.",
    },
    {
      id: "ma-ce1-poser-soustraction",
      niveau: "CE1",
      sous: "calcul",
      titre: "Poser la soustraction",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          ...operations(
            estA4
              ? [
                  ["−", 58, 23],
                  ["−", 74, 36],
                  ["−", 92, 47],
                  ["−", 63, 28],
                  ["−", 345, 128],
                  ["−", 506, 274],
                ]
              : [
                  ["−", 58, 23],
                  ["−", 74, 36],
                  ["−", 92, 47],
                  ["−", 63, 28],
                ],
            largeurPage,
            "Calcule. Utilise la méthode de la classe.",
            "ecris",
            { tailleCase: 8 }
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "Dans un car de 58 places, 39 places sont occupées. Combien de places sont libres ?",
                "Il y a ........ places libres.",
                40,
                "Pose l'opération pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Corrigé : 35 ; 38 ; 45 ; 35" +
          (estA4 ? " ; 217 ; 232 ; problème : 58 − 39 = 19 places." : ".") +
          " Le programme demande un seul algorithme dans l'école (dégroupement ou compensation) : la ligne du haut sert aux deux.",
      }),
    },
    {
      id: "ma-ce1-problemes-schema",
      niveau: "CE1",
      sous: "problemes",
      titre: "Problèmes : un schéma pour comprendre",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Un album contient 64 images. 28 sont déjà collées. Combien d'images reste-t-il à coller ?",
          "",
          28,
          "Lis le problème. Complète le schéma, puis calcule.",
          { parts: "28 ; ?", total: "64" }
        ),
        ...probleme(
          largeurPage,
          "Maman achète 4 paquets de 6 yaourts. Combien de yaourts achète-t-elle ?",
          "",
          28,
          "Lis le problème. Complète le schéma, puis calcule.",
          { modele: "egales", nbp: 4, part: "6", total: "?" }
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Nina a 45 €. Hugo a 27 € de moins que Nina. Combien d'argent Hugo a-t-il ?",
              "",
              36,
              "Lis le problème. Complète le schéma, puis calcule.",
              { modele: "comparaison", haut: "45", bas: "?", ecart: "27" }
            )
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 64 − 28 = 36 images ; 4 × 6 = 24 yaourts" +
        (estA4 ? " ; 45 − 27 = 18 €." : ".") +
        " Schémas : parties et tout, parts égales" +
        (estA4 ? ", comparaison." : "."),
    },
    {
      id: "ma-ce2-choisir-schema",
      niveau: "CE2",
      sous: "problemes",
      titre: "Problèmes : choisir le bon schéma",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        /** Fabrique un problème avec deux schémas au choix. */
        const deux = (
          /** @type {string} */ enonce,
          /** @type {import("./banque.js").ReglagesDObjet<"barres">} */ schemaA,
          /** @type {import("./banque.js").ReglagesDObjet<"barres">} */ schemaB
        ) => [
          {
            consigne: "Entoure le bon schéma, puis résous.",
            i: "entoure",
            objets: [blocTexte(0, 0, largeurPage, enonce, { taille: 14, interligne: 1.4 })],
            gap: 4,
          },
          {
            objets: [
              blocTexte(0, 3, 8, "A", { taille: 14, gras: true }),
              bar(12, 0, largeurPage - 12, schemaA),
              blocTexte(0, (schemaA.modele === "comparaison" ? 24 : 17) + 7, 8, "B", { taille: 14, gras: true }),
              bar(12, (schemaA.modele === "comparaison" ? 24 : 17) + 4, largeurPage - 12, schemaB),
              blocReponse(
                0,
                (schemaA.modele === "comparaison" ? 24 : 17) + (schemaB.modele === "comparaison" ? 24 : 17) + 8,
                largeurPage
              ),
            ],
          },
        ];
        return [
          ...deux(
            "Sur un parking, il y a 134 voitures. 58 voitures partent. Combien de voitures reste-t-il ?",
            { parts: "58 ; ?", total: "134" },
            { parts: "134 ; 58", total: "?" }
          ),
          ...(estA4
            ? deux(
                "Lina a 85 €. Elle a 37 € de plus que son frère. Combien d'argent a son frère ?",
                { modele: "comparaison", haut: "?", bas: "85", ecart: "37" },
                { modele: "comparaison", haut: "85", bas: "?", ecart: "37" }
              )
            : []),
          ...deux(
            "Un fleuriste fait 7 bouquets de 9 roses. Combien de roses utilise-t-il ?",
            { modele: "egales", nbp: 7, part: "9", total: "?" },
            { parts: "7 ; 9", total: "?" }
          ),
        ];
      },
      note: ({ a4: estA4 }) =>
        "Corrigé : schéma A, 134 − 58 = 76 voitures" +
        (estA4 ? " ; schéma B, 85 − 37 = 48 €" : "") +
        " ; schéma A, 7 × 9 = 63 roses.",
    },
    {
      id: "ma-ce2-tableau",
      niveau: "CE2",
      sous: "donnees",
      titre: "Lire et compléter un tableau",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis le tableau des livres prêtés par la bibliothèque.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              estA4
                ? [
                    ["Mois", "sept.", "oct.", "nov.", "déc.", "Total"],
                    ["Livres", "125", "148", "96", "", "450"],
                  ]
                : [
                    ["Mois", "sept.", "oct.", "nov."],
                    ["Livres", "125", "148", "96"],
                  ],
              { titres1: true, largeurPremiereColonne: 1.5, taille: 13, hauteurLigne: 10 }
            ),
          ],
        },
        { consigne: "Combien de livres ont été prêtés en octobre ?", objets: [cases(0, 0, 3)] },
        { consigne: "Combien de livres de plus en octobre qu'en novembre ?", objets: [blocReponse(0, 0, largeurPage)] },
        { consigne: "Combien de livres en tout pendant ces trois mois ?", objets: [blocReponse(0, 0, largeurPage)] },
        ...(estA4
          ? [
              {
                consigne: "Combien de livres ont été prêtés en décembre ? Écris-le dans le tableau.",
                objets: [blocReponse(0, 0, largeurPage)],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 148 ; 148 − 96 = 52 ; 125 + 148 + 96 = 369" + (estA4 ? " ; décembre : 450 − 369 = 81." : "."),
    },
    {
      id: "ma-cm1-multiplication-2",
      niveau: "CM1",
      sous: "calcul",
      titre: "Multiplier par un nombre à deux chiffres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => ({
        blocs: [
          {
            consigne: "Observe l'exemple.",
            i: "lis",
            objets: [operationPosee(0, 0, "×", 127, 34, { avecResultat: true })],
          },
          ...operations(
            estA4
              ? [
                  ["×", 56, 23],
                  ["×", 208, 15],
                  ["×", 345, 26],
                  ["×", 413, 52],
                  ["×", 1025, 37],
                ]
              : [
                  ["×", 56, 23],
                  ["×", 208, 15],
                  ["×", 345, 26],
                ],
            largeurPage,
            "Calcule. N'oublie pas le décalage de la 2e ligne."
          ),
          ...(estA4
            ? probleme(
                largeurPage,
                "Une salle de spectacle a 28 rangées de 35 sièges. Combien de sièges y a-t-il ?",
                "Il y a ........ sièges.",
                32,
                "Pose l'opération pour résoudre le problème."
              )
            : []),
        ],
        note:
          "Exemple : 127 × 34 = 508 + 3 810 = 4 318. Corrigé : 1 288 ; 3 120 ; 8 970" +
          (estA4 ? " ; 21 476 ; 37 925 ; problème : 28 × 35 = 980 sièges." : ".") +
          " Le décalage se marque par un 0 (ou un point, selon l'habitude de la classe).",
      }),
    },
    {
      id: "ma-cm1-problemes-fractions",
      niveau: "CM1",
      sous: "problemes",
      titre: "Problèmes : fractions et parts égales",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Un livre a 120 pages. Lou en a lu les 2/5. Combien de pages a-t-elle lues ?",
          "",
          28,
          "Lis le problème. Complète le schéma, puis calcule.",
          { modele: "egales", nbp: 5, part: "?", total: "120" }
        ),
        ...probleme(
          largeurPage,
          "Dans une classe de 28 élèves, les 3/4 mangent à la cantine. Combien d'élèves mangent à la cantine ?",
          "",
          28,
          "Lis le problème. Complète le schéma, puis calcule.",
          { modele: "egales", nbp: 4, part: "?", total: "28" }
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Un ruban de 150 cm est coupé en 6 morceaux de même longueur. Quelle est la longueur d'un morceau ?",
              "",
              28,
              "Lis le problème. Complète le schéma, puis calcule.",
              { modele: "egales", nbp: 6, part: "?", total: "150 cm" }
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 120 ÷ 5 = 24, 24 × 2 = 48 pages ; 28 ÷ 4 = 7, 7 × 3 = 21 élèves" +
        (estA4 ? " ; 150 ÷ 6 = 25 cm." : ".") +
        " On colorie dans le schéma les parts qui correspondent à la fraction.",
    },
    {
      id: "ma-cm1-donnees",
      niveau: "CM1",
      sous: "donnees",
      titre: "Organiser des données dans un tableau",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis le texte.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              "Dans la classe, 12 élèves viennent à pied, 8 en voiture, 5 à vélo et 3 en bus." +
                (estA4 ? " Le mois dernier, ils étaient 9 à pied, 11 en voiture, 4 à vélo et 4 en bus." : ""),
              { taille: 14, interligne: 1.4 }
            ),
          ],
        },
        {
          consigne: "Complète le tableau.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              estA4
                ? [
                    ["Transport", "à pied", "voiture", "vélo", "bus"],
                    ["Ce mois-ci", "", "", "", ""],
                    ["Mois dernier", "", "", "", ""],
                  ]
                : [
                    ["Transport", "à pied", "voiture", "vélo", "bus"],
                    ["Élèves", "", "", "", ""],
                  ],
              { titres1: true, largeurPremiereColonne: 1.6, taille: 13, hauteurLigne: 10 }
            ),
          ],
        },
        { consigne: "Combien y a-t-il d'élèves dans la classe ?", objets: [blocReponse(0, 0, largeurPage)] },
        { consigne: "Quel est le moyen de transport le plus utilisé ?", objets: [blocReponse(0, 0, largeurPage)] },
        ...(estA4
          ? [
              {
                consigne: "Quel moyen de transport a le plus gagné d'élèves ? De combien ?",
                objets: [blocReponse(0, 0, largeurPage)],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 12, 8, 5, 3" +
        (estA4 ? " / 9, 11, 4, 4" : "") +
        " ; 28 élèves ; à pied" +
        (estA4 ? " ; la marche, 3 élèves de plus (12 − 9)." : "."),
    },
    {
      id: "ma-cm2-problemes-schema",
      niveau: "CM2",
      sous: "problemes",
      titre: "Problèmes : schématiser pour résoudre",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        ...probleme(
          largeurPage,
          "Un vélo coûte 240 €. Léo a déjà économisé les 3/8 du prix. Combien d'argent lui manque-t-il ?",
          "",
          28,
          "Lis le problème. Complète le schéma, puis calcule.",
          { modele: "egales", nbp: 8, part: "?", total: "240 €" }
        ),
        ...probleme(
          largeurPage,
          "Deux sœurs ont ensemble 84 €. L'aînée a 18 € de plus que la cadette. Combien d'argent a chacune ?",
          "",
          36,
          "Lis le problème. Complète le schéma, puis calcule.",
          { modele: "comparaison", haut: "aînée ?", bas: "cadette ?", ecart: "18 €" }
        ),
        ...(estA4
          ? probleme(
              largeurPage,
              "Un club compte 135 adhérents. Il y a deux fois plus de filles que de garçons. Combien y a-t-il de garçons ?",
              "",
              28,
              "Lis le problème. Complète le schéma, puis calcule.",
              { modele: "egales", nbp: 3, part: "?", total: "135" }
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 240 ÷ 8 = 30, 30 × 3 = 90 € économisés, il manque 150 € (5 parts) ; 84 − 18 = 66, 66 ÷ 2 = 33 € pour la cadette, 51 € pour l'aînée" +
        (estA4 ? " ; 135 ÷ 3 = 45 garçons (une part), 90 filles (deux parts)." : "."),
    },
    /* ---------- matériel, heure, monnaie, fractions, décimaux, géométrie ---------- */
    {
      id: "ma-gs-cadres",
      niveau: "GS",
      sous: "nombres",
      titre: "Compter avec les cadres de dix",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4 ? [4, 7, 9, 6, 10] : [4, 7, 9];
        return [
          {
            i: "compte",
            consigne: "Compte les jetons. Écris le nombre dans la case.",
            objets: liste.flatMap((nombreJetons, i) => [
              mat(0, i * 22, { modele: "cadres", n: nombreJetons, cote: 9 }),
              cases(62, i * 22 + 3, 1, "", { esp: 12 }),
            ]),
          },
          {
            consigne: estA4 ? "Dessine 8 jetons dans le cadre." : "Dessine 5 jetons dans le cadre.",
            objets: [mat(0, 0, { modele: "cadres", n: 0, cote: 10 })],
          },
          { consigne: "Dessine 3 jetons dans le cadre.", objets: [mat(0, 0, { modele: "cadres", n: 0, cote: 10 })] },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : " +
        (estA4 ? "4, 7, 9, 6, 10." : "4, 7, 9.") +
        " Dessins : " +
        (estA4 ? "8" : "5") +
        " puis 3 jetons. Le cadre de dix : 2 rangées de 5, on lit 5 et encore…",
    },
    {
      id: "ma-gs-jetons",
      niveau: "GS",
      sous: "nombres",
      titre: "Autant de jetons",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4 ? [3, 6, 8, 5] : [3, 6, 8];
        return [
          {
            i: "compte",
            consigne: "Compte les jetons. Écris le nombre dans la case.",
            objets: liste.flatMap((nombreJetons, i) => [
              mat(0, i * 14, { modele: "jetons", n: nombreJetons, cote: 7 }),
              cases(largeurPage - 16, i * 14, 1, "", { esp: 12 }),
            ]),
          },
          {
            consigne: "Dessine autant de ronds qu'il y a de jetons.",
            objets: [mat(0, 0, { modele: "jetons", n: estA4 ? 7 : 4, cote: 7 }), fig(0, 12, largeurPage, 28)],
          },
        ];
      },
      note: ({ a4: estA4 }) =>
        "Corrigé : " + (estA4 ? "3, 6, 8, 5 ; 7 ronds." : "3, 6, 8 ; 4 ronds.") + " Les jetons sont groupés par 5.",
    },
    {
      id: "ma-cp-materiel",
      niveau: "CP",
      sous: "nombres",
      titre: "Dizaines et unités : le matériel",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4
          ? [
              [2, 4],
              [3, 0],
              [1, 7],
              [4, 6],
              [5, 2],
            ]
          : [
              [2, 4],
              [3, 0],
              [1, 7],
            ];
        return {
          blocs: [
            {
              i: "compte",
              consigne: "Combien de cubes ? Écris le nombre.",
              objets: liste.flatMap(([nombreDizaines, nombreUnites], i) => [
                mat(0, i * 30, { dizaines: nombreDizaines, unites: nombreUnites, cote: 2.5 }),
                cases(largeurPage - 24, i * 30 + 8, 2),
              ]),
            },
            ...(estA4
              ? [{ consigne: "Dessine 35 avec des barres de dix et des cubes.", objets: [fig(0, 0, largeurPage, 40)] }]
              : []),
          ],
          note:
            "Corrigé : " +
            liste.map(([nombreDizaines, nombreUnites]) => 10 * nombreDizaines + nombreUnites).join(", ") +
            (estA4 ? " ; 35 : 3 barres et 5 cubes." : ".") +
            " Une barre = 10 cubes.",
        };
      },
    },
    {
      id: "ma-cp-monnaie",
      niveau: "CP",
      sous: "mesures",
      titre: "La monnaie : compter les euros",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4
          ? [
              ["2 € ; 2 € ; 1 €", 5],
              ["5 € ; 1 € ; 1 €", 7],
              ["10 € ; 2 € ; 1 €", 13],
              ["10 € ; 5 € ; 2 € ; 2 €", 19],
            ]
          : [
              ["2 € ; 2 € ; 1 €", 5],
              ["10 € ; 2 € ; 1 €", 13],
            ];
        return {
          blocs: [
            ...lignesMonnaie(liste, largeurPage, "Combien d'argent ?"),
            {
              i: "entoure",
              consigne: "Entoure ce qu'il faut pour payer 8 €.",
              objets: [mon(0, 0, largeurPage, "5 € ; 2 € ; 2 € ; 1 € ; 1 €", { billets: 0.25 })],
            },
          ],
          note:
            "Corrigé : " +
            liste.map(article => article[1] + " €").join(", ") +
            " ; 8 € = 5 € + 2 € + 1 € (ou 5 € + 1 € + 1 € + … selon les pièces). Pièces à la taille réelle.",
        };
      },
    },
    {
      id: "ma-ce1-materiel",
      niveau: "CE1",
      sous: "nombres",
      titre: "Centaines, dizaines, unités : le matériel",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les nombres à représenter : [centaines, dizaines, unités]
        const liste = estA4
          ? [
              [1, 3, 5],
              [2, 0, 4],
              [3, 4, 0],
              [1, 1, 8],
              [2, 5, 3],
            ]
          : [
              [1, 3, 5],
              [2, 0, 4],
              [3, 4, 0],
            ];
        return {
          blocs: [
            {
              i: "compte",
              consigne: "Écris le nombre représenté.",
              objets: liste.flatMap(([nombreCentaines, nombreDizaines, nombreUnites], i) => [
                mat(0, i * 26, { centaines: nombreCentaines, dizaines: nombreDizaines, unites: nombreUnites, cote: 2 }),
                cases(largeurPage - 36, i * 26 + 5, 3),
              ]),
            },
            // format A4 seulement : dessiner un nombre avec le matériel
            ...(estA4
              ? [
                  {
                    consigne: "Dessine 213 avec des plaques, des barres et des cubes.",
                    objets: [fig(0, 0, largeurPage, 40)],
                  },
                ]
              : []),
          ],
          note:
            "Corrigé : " +
            liste
              .map(
                ([nombreCentaines, nombreDizaines, nombreUnites]) =>
                  100 * nombreCentaines + 10 * nombreDizaines + nombreUnites
              )
              .join(", ") +
            ". Une plaque = 10 barres = 100 cubes.",
        };
      },
    },
    {
      id: "ma-ce1-heure",
      niveau: "CE1",
      sous: "mesures",
      titre: "Lire l'heure : heures et demi-heures",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Quelle heure est-il ? Écris-la sous l'horloge.",
          objets: horloges([["3:00"], ["7:30"], ["11:00"]], 36, estA4 ? 64 : 46, { numerique: "vide" }),
        },
        {
          consigne: "Dessine les aiguilles.",
          objets: horloges([["9:00"], ["4:30"], ...(estA4 ? [["12:30"]] : [])], 36, estA4 ? 64 : 46, {
            aiguilles: false,
            numerique: "heure",
          }),
        },
        ...(estA4
          ? [
              {
                consigne: "Il est 8 h. Le car part dans une demi-heure. À quelle heure part-il ?",
                objets: [blocReponse(0, 0, largeurPage)],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 3 h, 7 h 30, 11 h" +
        (estA4 ? " ; le car part à 8 h 30." : ".") +
        " La petite aiguille montre les heures, la grande les minutes.",
    },
    {
      id: "ma-ce1-monnaie",
      niveau: "CE1",
      sous: "mesures",
      titre: "La monnaie : payer avec des euros",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4
          ? [
              ["20 € ; 10 € ; 5 € ; 2 €", 37],
              ["50 € ; 20 € ; 2 € ; 1 €", 73],
              ["10 € ; 10 € ; 5 € ; 2 €", 27],
            ]
          : [
              ["20 € ; 10 € ; 5 € ; 2 €", 37],
              ["50 € ; 20 € ; 2 € ; 1 €", 73],
            ];
        return {
          blocs: [
            ...lignesMonnaie(liste, largeurPage, "Combien d'argent ?"),
            {
              i: "entoure",
              consigne: estA4 ? "Entoure de quoi payer exactement 26 €." : "Entoure de quoi payer exactement 13 €.",
              objets: [
                mon(0, 0, largeurPage, estA4 ? "20 € ; 10 € ; 5 € ; 2 € ; 1 € ; 1 €" : "10 € ; 5 € ; 2 € ; 1 €", {
                  billets: 0.25,
                }),
              ],
            },
            ...(estA4
              ? probleme(
                  largeurPage,
                  "Lina paie un livre de 14 € avec un billet de 20 €. Combien le marchand lui rend-il ?",
                  "Il lui rend ........ €.",
                  28
                )
              : []),
          ],
          note:
            "Corrigé : " +
            liste.map(article => article[1] + " €").join(", ") +
            (estA4 ? " ; 26 € = 20 € + 5 € + 1 € ; 20 − 14 = 6 €." : " ; 13 € = 10 € + 2 € + 1 €."),
        };
      },
    },
    {
      id: "ma-ce1-fractions",
      niveau: "CE1",
      sous: "nombres",
      titre: "Les fractions : moitié, tiers, quart",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les fractions à lire : modèle (bande ou disque), nombre de parts, parts coloriées ; cinq au format A4, trois au format A5
        const liste = /** @type {[string, number, number][]} */ (
          estA4
            ? [
                ["bande", 2, 1],
                ["disque", 4, 1],
                ["bande", 3, 2],
                ["disque", 3, 1],
                ["bande", 4, 3],
              ]
            : [
                ["bande", 2, 1],
                ["disque", 4, 1],
                ["bande", 3, 2],
              ]
        );
        return {
          blocs: [
            // exercice 1 : lire la fraction coloriée et l'écrire à droite ; chaque ligne mesure 24 mm de haut
            {
              i: "lis",
              consigne: "Quelle fraction est coloriée ? Écris-la.",
              objets: liste.flatMap(([modele, denominateur, numerateur], i) => [
                frac(0, i * 24, modele === "disque" ? 20 : 60, modele === "disque" ? 20 : 12, {
                  modele,
                  n: denominateur,
                  partsColoriees: numerateur,
                }),
                blocTexte(76, i * 24 + 4, 40, "........", { taille: 16 }),
              ]),
            },
            // exercice 2 : colorier la moitié et le quart d'un disque (au format A4, aussi 2/3 d'une bande)
            {
              i: "colorie",
              consigne: "Colorie la fraction demandée.",
              objets: [
                blocTexte(0, 0, 16, "1/2", { taille: 16, gras: true }),
                frac(20, 0, 24, 24, { modele: "disque", n: 2 }),
                blocTexte(56, 0, 16, "1/4", { taille: 16, gras: true }),
                frac(76, 0, 24, 24, { modele: "disque", n: 4 }),
                ...(estA4
                  ? [blocTexte(112, 0, 16, "2/3", { taille: 16, gras: true }), frac(132, 4, 48, 12, { n: 3 })]
                  : []),
              ],
            },
          ],
          // le corrigé rappelle le rôle du dénominateur et du numérateur
          note:
            "Corrigé : " +
            liste.map(([, denominateur, numerateur]) => `${numerateur}/${denominateur}`).join(", ") +
            ". Le dénominateur : le nombre de parts égales ; le numérateur : les parts coloriées.",
        };
      },
    },
    {
      id: "ma-ce2-heure",
      niveau: "CE2",
      sous: "mesures",
      titre: "Lire l'heure : les minutes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Quelle heure est-il ? Écris-la sous l'horloge.",
          objets: horloges([["8:15"], ["2:40"], ["10:25"]], 36, estA4 ? 64 : 46, { numerique: "vide", minutes: true }),
        },
        {
          consigne: "Dessine les aiguilles.",
          objets: horloges([["6:45"], ["1:10"], ...(estA4 ? [["9:55"]] : [])], 36, estA4 ? 64 : 46, {
            aiguilles: false,
            numerique: "heure",
            minutes: true,
          }),
        },
        ...(estA4
          ? [
              {
                consigne: "Il est 9 h 20. Quelle heure sera-t-il dans 25 minutes ?",
                objets: [blocReponse(0, 0, largeurPage)],
              },
              {
                consigne: "La récréation commence à 10 h 15 et finit à 10 h 30. Combien de temps dure-t-elle ?",
                objets: [blocReponse(0, 0, largeurPage)],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 8 h 15, 2 h 40 (ou 14 h 40), 10 h 25" + (estA4 ? " ; 9 h 45 ; 15 minutes." : "."),
    },
    {
      id: "ma-ce2-fractions",
      niveau: "CE2",
      sous: "nombres",
      titre: "Les fractions : écrire et comparer",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Écris la fraction coloriée.",
          objets: [
            frac(0, 0, 80, 12, { n: 5, partsColoriees: 2 }),
            blocTexte(92, 2, 36, "........", { taille: 16 }),
            frac(0, 18, 80, 12, { n: 5, partsColoriees: 3 }),
            blocTexte(92, 20, 36, "........", { taille: 16 }),
            ...(estA4
              ? [frac(0, 36, 80, 12, { n: 8, partsColoriees: 5 }), blocTexte(92, 38, 36, "........", { taille: 16 })]
              : []),
          ],
        },
        {
          consigne: "Compare avec < ou >.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "2/5 ...... 3/5",
              "1/3 ...... 1/5",
              "4/6 ...... 1/6",
              ...(estA4 ? ["1/2 ...... 1/4", "7/8 ...... 5/8", "1/10 ...... 1/3"] : []),
            ],
            estA4 ? 3 : 2,
            { taille: 15 }
          ),
        },
        {
          i: "colorie",
          consigne: "Colorie 3/4 du disque et 2/8 de la bande.",
          objets: [frac(0, 0, 28, 28, { modele: "disque", n: 4 }), frac(40, 8, 80, 12, { n: 8 })],
        },
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 2/5, 3/5" +
        (estA4 ? ", 5/8" : "") +
        " ; 2/5 < 3/5, 1/3 > 1/5, 4/6 > 1/6" +
        (estA4 ? ", 1/2 > 1/4, 7/8 > 5/8, 1/10 < 1/3." : ".") +
        " Plus le dénominateur est grand, plus la part est petite.",
    },
    {
      id: "ma-ce2-monnaie",
      niveau: "CE2",
      sous: "mesures",
      titre: "La monnaie : euros et centimes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4
          ? [
              ["50 c ; 20 c ; 20 c ; 10 c", "1 €"],
              ["2 € ; 50 c ; 5 c", "2,55 €"],
              ["1 € ; 1 € ; 20 c ; 10 c ; 2 c", "2,32 €"],
              ["5 € ; 2 € ; 50 c ; 50 c", "8 €"],
            ]
          : [
              ["50 c ; 20 c ; 20 c ; 10 c", "1 €"],
              ["2 € ; 50 c ; 5 c", "2,55 €"],
            ];
        return {
          blocs: [
            ...lignesMonnaie(liste, largeurPage, "Combien d'argent ? Écris-le en euros."),
            {
              consigne: "Complète.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "1 € = ........ c",
                  "3 € = ........ c",
                  "250 c = ........ €",
                  ...(estA4 ? ["1 € 50 c = ........ c", "75 c + 25 c = ........ €", "2 € − 50 c = ........ c"] : []),
                ],
                2,
                { taille: 14 }
              ),
            },
          ],
          note:
            "Corrigé : " +
            liste.map(paire => paire[1]).join(", ") +
            " ; 100 c, 300 c, 2,50 €" +
            (estA4 ? " ; 150 c, 1 €, 150 c." : "."),
        };
      },
    },
    {
      id: "ma-ce2-polygones",
      niveau: "CE2",
      sous: "geometrie",
      titre: "Les polygones",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // chaque figure : sa forme, sa largeur et sa hauteur en mm, les lettres de ses sommets (et le nombre de côtés du polygone régulier) ; six au format A4, quatre au format A5
        /** @type {Array<[string, number, number, string, number?]>} */
        const figures = estA4
          ? [
              ["carre", 28, 28, "ABCD"],
              ["losange", 28, 36, "EFGH"],
              ["parallelogramme", 40, 24, "IJKL"],
              ["trapeze", 40, 24, "MNOP"],
              ["isocele", 32, 28, "RST"],
              ["polygone", 32, 32, "UVWXYZ", 6],
            ]
          : [
              ["carre", 28, 28, "ABCD"],
              ["losange", 28, 36, "EFGH"],
              ["isocele", 32, 28, "RST"],
              ["polygone", 32, 32, "UVWXY", 5],
            ];
        return [
          // exercice 1 : observer les figures, posées à la suite avec 4 mm d'espace autour de chacune
          {
            i: "lis",
            consigne: "Observe les polygones.",
            objets: flux(
              figures.map(([forme, largeur, hauteur, points, nombre]) => [
                largeur + 8,
                hauteur + 8,
                (/** @type {number} */ x, /** @type {number} */ y) =>
                  fig(x + 4, y + 4, largeur, hauteur, { forme, points, n: nombre }),
              ]),
              largeurPage,
              4
            ),
          },
          // exercice 2 : un tableau dont la première colonne donne les lettres de chaque figure ; il reste à écrire son nom et son nombre de côtés
          {
            consigne: "Complète le tableau.",
            objets: [
              tab(
                0,
                0,
                largeurPage,
                [["Polygone", "Nom", "Nombre de côtés"], ...figures.map(figure => [figure[3], "", ""])],
                {
                  largeurPremiereColonne: 1,
                  hauteurLigne: 8,
                  taille: 12,
                }
              ),
            ],
          },
          // format A4 seulement : tracer un carré sur un quadrillage de carreaux de 5 mm
          ...(estA4
            ? [
                {
                  i: "regle",
                  consigne: "Trace un carré ABCD de 4 cm de côté. Code ses angles droits.",
                  objets: [quad(0, 0, 190, 50, 5)],
                },
              ]
            : []),
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : ABCD carré, 4 côtés ; EFGH losange, 4 ; " +
        (estA4
          ? "IJKL parallélogramme, 4 ; MNOP trapèze, 4 ; RST triangle isocèle, 3 ; UVWXYZ hexagone, 6."
          : "RST triangle isocèle, 3 ; UVWXY pentagone, 5."),
    },
    {
      id: "ma-ce2-symetrie",
      niveau: "CE2",
      sous: "geometrie",
      titre: "La symétrie",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "regle",
          consigne: "Complète chaque figure par symétrie (l'axe est en pointillés).",
          objets: [
            quad(0, 0, 60, 40, 5, { axe: "vertical" }),
            fig(15, 10, 15, 10),
            fig(20, 25, 10, 10, { forme: "triangle" }),
            quad(68, 0, 60, 40, 5, { axe: "vertical" }),
            fig(78, 5, 20, 30, { forme: "triangle" }),
            ...(estA4 ? [quad(136, 0, 56, 40, 5, { axe: "vertical" }), fig(146, 10, 10, 20), fig(141, 15, 5, 10)] : []),
          ],
        },
        {
          i: "regle",
          consigne: "Trace l'axe de symétrie de chaque figure, s'il y en a un.",
          objets: [
            fig(0, 0, 28, 36, { forme: "losange" }),
            fig(40, 4, 40, 28, { forme: "isocele" }),
            fig(92, 8, 36, 20, { forme: "parallelogramme" }),
            ...(estA4 ? [fig(140, 4, 44, 28)] : []),
          ],
        },
        ...(estA4
          ? [
              {
                consigne: "Dessine une figure qui a un axe de symétrie.",
                objets: [quad(0, 0, 190, 40, 5, { style: "points" })],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : figures complétées symétriquement par rapport à l'axe ; losange : 2 axes ; triangle isocèle : 1 axe ; parallélogramme : aucun axe" +
        (estA4 ? " ; rectangle : 2 axes." : "."),
    },
    {
      id: "ma-cm1-fractions-droite",
      niveau: "CM1",
      sous: "nombres",
      titre: "Fractions sur la droite graduée",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris la fraction qui correspond à chaque case.",
          objets: [
            frac(0, 0, largeurPage, 16, { modele: "droite", n: 4, unites: 3, vides: "1/4 3/4 5/4 9/4" }),
            frac(0, 22, largeurPage, 16, { modele: "droite", n: 3, unites: 2, vides: "2/3 4/3 5/3" }),
            ...(estA4
              ? [frac(0, 44, largeurPage, 16, { modele: "droite", n: 5, unites: 2, vides: "3/5 6/5 9/5" })]
              : []),
          ],
        },
        {
          consigne: "Complète.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "4/4 = ......",
              "6/3 = ......",
              "5/4 = 1 + ....../4",
              ...(estA4 ? ["10/5 = ......", "7/3 = 2 + ....../3", "3/2 = 1 + ....../2"] : []),
            ],
            3,
            { taille: 14 }
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Range du plus petit au plus grand : 5/4 – 3/4 – 7/4 – 1.",
                objets: [blocTexte(0, 0, largeurPage, "........ < ........ < ........ < ........", { taille: 15 })],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 1/4, 3/4, 5/4, 9/4 ; 2/3, 4/3, 5/3" +
        (estA4 ? " ; 3/5, 6/5, 9/5" : "") +
        " ; 4/4 = 1, 6/3 = 2, 5/4 = 1 + 1/4" +
        (estA4 ? " ; 10/5 = 2, 7/3 = 2 + 1/3, 3/2 = 1 + 1/2 ; 3/4 < 1 < 5/4 < 7/4." : "."),
    },
    {
      id: "ma-cm1-decimaux-droite",
      niveau: "CM1",
      sous: "nombres",
      titre: "Décimaux sur la droite graduée",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [
            droiteGraduee(0, 0, largeurPage, { de: 0, jusqua: 2, pas: 0.1, etiq: 5, vides: "0,3 0,8 1,2 1,7" }),
            droiteGraduee(0, 22, largeurPage, { de: 3, jusqua: 4, pas: 0.1, etiq: 1, vides: "3,2 3,6 3,9" }),
            ...(estA4
              ? [droiteGraduee(0, 44, largeurPage, { de: 12, jusqua: 13, pas: 0.1, etiq: 5, vides: "12,1 12,4 12,8" })]
              : []),
          ],
        },
        {
          consigne: "Encadre entre deux nombres entiers.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "...... < 3,7 < ......",
              "...... < 0,4 < ......",
              "...... < 12,05 < ......",
              ...(estA4 ? ["...... < 9,99 < ......", "...... < 100,1 < ......", "...... < 6,5 < ......"] : []),
            ],
            2,
            { taille: 14 }
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Place 0,5 et 1,2 sur la première droite par une flèche.",
                objets: [
                  blocTexte(0, 0, largeurPage, "Vérifie : 0,5 est la moitié de 1.", { taille: 13, italique: true }),
                ],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 0,3 ; 0,8 ; 1,2 ; 1,7 — 3,2 ; 3,6 ; 3,9" +
        (estA4 ? " — 12,1 ; 12,4 ; 12,8" : "") +
        " ; 3 < 3,7 < 4 ; 0 < 0,4 < 1 ; 12 < 12,05 < 13" +
        (estA4 ? " ; 9 < 9,99 < 10 ; 100 < 100,1 < 101 ; 6 < 6,5 < 7." : "."),
    },
    {
      id: "ma-cm1-durees",
      niveau: "CM1",
      sous: "mesures",
      titre: "Heures et durées",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis l'heure de début et de fin. Calcule la durée.",
          objets: [
            blocTexte(0, 0, 40, "Début", { taille: 13, gras: true }),
            blocTexte(46, 0, 40, "Fin", { taille: 13, gras: true }),
            ...horloges(
              [
                ["8:30", { numerique: "heure" }],
                ["9:15", { numerique: "heure" }],
              ],
              36,
              46
            ).map(objet => {
              objet[2] += 8;
              return objet;
            }),
            blocReponse(96, 26, largeurPage - 96, "Durée :"),
          ],
        },
        {
          i: "lis",
          consigne: "Même chose.",
          objets: [
            ...horloges(
              [
                ["14:40", { numerique: "heure" }],
                ["16:05", { numerique: "heure" }],
              ],
              36,
              46
            ),
            blocReponse(96, 18, largeurPage - 96, "Durée :"),
          ],
        },
        {
          consigne: "Complète.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "1 h = ........ min",
              "90 min = ...... h ...... min",
              "2 h 15 min = ........ min",
              ...(estA4 ? ["1 jour = ........ h", "3 min = ........ s", "150 min = ...... h ...... min"] : []),
            ],
            2,
            { taille: 14 }
          ),
        },
        ...(estA4
          ? probleme(
              largeurPage,
              "Le film commence à 14 h 35 et dure 1 h 50. À quelle heure finit-il ?",
              "Le film finit à ........",
              28
            )
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 45 min ; 1 h 25 min ; 60 min, 1 h 30 min, 135 min" +
        (estA4 ? " ; 24 h, 180 s, 2 h 30 min ; le film finit à 16 h 25." : "."),
    },
    {
      id: "ma-cm1-figures",
      niveau: "CM1",
      sous: "geometrie",
      titre: "Nommer et coder des figures",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Observe les figures.",
          objets: [
            fig(4, 4, 32, 32, { points: "ABCD", angles: true }),
            fig(48, 4, 32, 24, { forme: "triangle", points: "EFG", angles: true }),
            fig(92, 4, 32, 32, { forme: "cercle", points: "O", centre: true }),
            ...(estA4 ? [fig(140, 4, 44, 24, { forme: "losange", points: "KLMN" })] : []),
          ],
        },
        {
          consigne: "Écris le nom de chaque figure (ex. : le carré ABCD).",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 4 : 3, esp: 9 })],
        },
        {
          i: "regle",
          consigne: "Trace un rectangle RSTU de 6 cm sur 3 cm. Nomme ses sommets et code ses angles droits.",
          objets: [quad(0, 0, estA4 ? 190 : 125, 45, 5)],
        },
        ...(estA4
          ? [
              {
                i: "regle",
                consigne: "Trace le cercle de centre O et de rayon 2 cm.",
                objets: [
                  quad(0, 0, 190, 50, 5, { style: "points" }),
                  blocTexte(93, 22, 6, "×", { taille: 14 }),
                  blocTexte(100, 16, 6, "O", { taille: 12, gras: true }),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : le carré ABCD, le triangle rectangle EFG (angle droit en F), le cercle de centre O" +
        (estA4 ? ", le losange KLMN." : ".") +
        " Compas pour le cercle (A4).",
    },
    {
      id: "ma-cm2-decimaux-droite",
      niveau: "CM2",
      sous: "nombres",
      titre: "Placer et encadrer des décimaux",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris les nombres qui manquent.",
          objets: [
            droiteGraduee(0, 0, largeurPage, { de: 2.4, jusqua: 2.5, pas: 0.01, etiq: 5, vides: "2,43 2,47 2,49" }),
            droiteGraduee(0, 22, largeurPage, { de: 0, jusqua: 1, pas: 0.05, etiq: 2, vides: "0,15 0,35 0,85" }),
            ...(estA4
              ? [
                  droiteGraduee(0, 44, largeurPage, {
                    de: 7.9,
                    jusqua: 8.1,
                    pas: 0.01,
                    etiq: 10,
                    vides: "7,95 8,02 8,07",
                  }),
                ]
              : []),
          ],
        },
        {
          consigne: "Encadre au dixième près.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "...... < 3,47 < ......",
              "...... < 0,08 < ......",
              "...... < 12,93 < ......",
              ...(estA4 ? ["...... < 5,05 < ......", "...... < 9,99 < ......", "...... < 0,61 < ......"] : []),
            ],
            2,
            { taille: 14 }
          ),
        },
        {
          consigne: "Arrondis à l'unité.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "4,6 : ......",
              "12,38 : ......",
              "0,49 : ......",
              ...(estA4 ? ["7,5 : ......", "99,72 : ......", "3,09 : ......"] : []),
            ],
            3,
            { taille: 14 }
          ),
        },
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 2,43 ; 2,47 ; 2,49 — 0,15 ; 0,35 ; 0,85" +
        (estA4 ? " — 7,95 ; 8,02 ; 8,07" : "") +
        " ; 3,4 < 3,47 < 3,5 ; 0 < 0,08 < 0,1 ; 12,9 < 12,93 < 13" +
        (estA4 ? " ; 5 < 5,05 < 5,1 ; 9,9 < 9,99 < 10 ; 0,6 < 0,61 < 0,7" : "") +
        " ; 5, 12, 0" +
        (estA4 ? ", 8 (7,5 s'arrondit à 8), 100, 3." : "."),
    },
    {
      id: "ma-cm2-fractions-decimaux",
      niveau: "CM2",
      sous: "nombres",
      titre: "Fractions et nombres décimaux",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Écris la fraction, puis le nombre décimal.",
          objets: [
            frac(0, 0, 100, 10, { n: 10, partsColoriees: 3 }),
            blocTexte(108, 1, 20, "..../....", { taille: 13 }),
            frac(0, 16, 24, 24, { modele: "disque", n: 4, partsColoriees: 1 }),
            blocTexte(32, 22, 60, "..../.... = ........", { taille: 13 }),
            ...(estA4
              ? [
                  frac(0, 46, 100, 10, { n: 10, partsColoriees: 7 }),
                  blocTexte(108, 47, 40, "..../.... = ........", { taille: 13 }),
                ]
              : []),
          ],
        },
        {
          consigne: "Complète le tableau.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Fraction", "1/2", "3/4", "", "7/10", ...(estA4 ? ["", "5/100"] : [])],
                ["Décimal", "", "", "0,25", "", ...(estA4 ? ["1,5", ""] : [])],
              ],
              { titres1: true, largeurPremiereColonne: 1.4, hauteurLigne: 10, taille: 13, entete: false }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                consigne: "Range du plus petit au plus grand : 0,7 – 1/2 – 3/4 – 0,25 – 1/10.",
                objets: [
                  blocTexte(0, 0, largeurPage, "........ < ........ < ........ < ........ < ........", { taille: 15 }),
                ],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : 3/10 = 0,3 ; 1/4 = 0,25" +
        (estA4 ? " ; 7/10 = 0,7" : "") +
        " ; tableau : 0,5 ; 0,75 ; 1/4 ; 0,7" +
        (estA4 ? " ; 3/2 (ou 15/10) ; 0,05 ; 1/10 < 0,25 < 1/2 < 0,7 < 3/4." : "."),
    },
    {
      id: "ma-cm2-symetrie",
      niveau: "CM2",
      sous: "geometrie",
      titre: "Symétrie axiale : compléter et tracer",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "regle",
          consigne: "Complète chaque figure par symétrie.",
          objets: [
            quad(0, 0, 60, 45, 5, { style: "points", axe: "vertical" }),
            fig(10, 10, 20, 25, { forme: "triangle" }),
            fig(15, 5, 5, 5),
            quad(68, 0, 60, 45, 5, { style: "points", axe: "horizontal" }),
            fig(78, 5, 30, 15, { forme: "parallelogramme" }),
            ...(estA4
              ? [quad(136, 0, 56, 45, 5, { axe: "vertical" }), fig(146, 10, 15, 25, { forme: "trapeze" })]
              : []),
          ],
        },
        {
          i: "regle",
          consigne: "Trace tous les axes de symétrie de chaque figure.",
          objets: [
            fig(0, 0, 30, 30),
            fig(40, 4, 40, 22),
            fig(92, 0, 30, 30, { forme: "polygone", n: 6 }),
            ...(estA4 ? [fig(136, 0, 30, 30, { forme: "cercle" }), fig(172, 0, 20, 30, { forme: "isocele" })] : []),
          ],
        },
        {
          consigne: "Combien d'axes de symétrie ?",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 2 : 1, esp: 9 })],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : carré 4 axes, rectangle 2, hexagone régulier 6" +
        (estA4 ? ", cercle une infinité (tous ses diamètres), triangle isocèle 1." : "."),
    },
    /* ---------- graphiques en barres ; modèle de problème ---------- */
    {
      id: "ma-ce1-graphique",
      niveau: "CE1",
      sous: "donnees",
      titre: "Lire un graphique en barres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Les élèves ont dit leur fruit préféré. Lis le graphique.",
          objets: [
            graph(
              0,
              0,
              estA4 ? 150 : largeurPage,
              estA4 ? 70 : 58,
              "pomme : 6 ; banane : 4 ; cerises : 8 ; poire : 3" + (estA4 ? " ; fraise : 5" : ""),
              { titre: "Nos fruits préférés" }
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
                "Combien d'élèves préfèrent la pomme ? ........",
                "Quel fruit est le plus aimé ? ............",
                "Combien d'élèves de plus pour les cerises que pour la poire ? ........",
                ...(estA4 ? ["Combien d'élèves ont répondu en tout ? ........"] : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 6 ; les cerises ; 8 − 3 = 5" +
        (estA4 ? " ; 6 + 4 + 8 + 3 + 5 = 26." : ".") +
        " Lire la hauteur d'une barre sur l'axe, à gauche.",
    },
    {
      id: "ma-cm1-graphique",
      niveau: "CM1",
      sous: "donnees",
      titre: "Construire un graphique en barres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Voici les livres empruntés à la bibliothèque de l'école.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Jour", "lundi", "mardi", "jeudi", "vendredi"],
                ["Livres", "12", "18", "9", "15"],
              ],
              { titres1: true, largeurPremiereColonne: 1.4, hauteurLigne: 9 }
            ),
          ],
        },
        {
          i: "regle",
          consigne: "Trace les barres du graphique.",
          objets: [
            graph(
              0,
              0,
              estA4 ? 150 : largeurPage,
              estA4 ? 80 : 62,
              "lundi : 12 ; mardi : 18 ; jeudi : 9 ; vendredi : 15",
              {
                modele: "vide",
                max: 20,
                pas: 2,
                titre: "Livres empruntés",
              }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "ecris",
                consigne: "Réponds.",
                objets: [
                  blocTexte(
                    0,
                    0,
                    largeurPage,
                    "Quel jour a-t-on emprunté le plus de livres ? ............\nCombien de livres en tout sur la semaine ? ........\nCombien de livres de moins le jeudi que le mardi ? ........",
                    { taille: 14, interligne: 2 }
                  ),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : barres de hauteur 12, 18, 9 et 15 (graduation de 2 en 2 : 9 est entre deux traits)" +
        (estA4 ? " ; mardi ; 54 livres ; 18 − 9 = 9." : "."),
    },
    {
      id: "ma-modele-probleme",
      niveaux: ["CE1", "CE2", "CM1", "CM2"],
      sous: "problemes",
      titre: "Modèle : je résous un problème",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Le problème",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 4 : 3, esp: 9 })],
        },
        {
          i: "cherche",
          consigne: "Je cherche : je fais un schéma.",
          objets: [fig(0, 0, largeurPage, estA4 ? 60 : 36)],
        },
        { i: "ecris", consigne: "Je calcule.", objets: [quad(0, 0, largeurPage, estA4 ? 50 : 30, 5)] },
        {
          i: "ecris",
          consigne: "Je réponds par une phrase.",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 2 : 1 })],
        },
      ],
      note: "Modèle à photocopier : l'énoncé s'écrit ou se colle en haut. Les quatre temps : lire, chercher (schéma), calculer, répondre.",
    },
  ]);
}

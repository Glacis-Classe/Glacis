/* Banque de l'Atelier, français : les fiches de la GS au CM2.
   Couche : données (atelier/). Emploie banque.js (AtelierBanque.O : les outils d'écriture).
   Données : des thèmes de fiches (une fiche courte A5, une fiche longue A4), ajoutés au domaine « fr » par
     AtelierBanque.ajouter. CP, lecture : une fiche par graphème ; mots, syllabes et phrases décodables avec les graphèmes
     annoncés dans la note (« supposés connus », dans l'ordre a i o u e é, l, m, r, s, f, ch, v, n, p, t, c, d, ou, on) et
     quelques mots-outils ; les lettres muettes sont signalées dans la note (à griser si besoin). Aucun mot à dicter sur la
     page élève : ils sont dans la note. Modèles d'écriture en cursive (police Marelle) ; au CP, pas de
     majuscule dans les modèles (majuscules bâton). Corrigés dans la note (pour l'enseignant, jamais imprimée).
   Accroches : AtelierBanque.ajouter("fr", …). */
import { AtelierBanque } from "./banque.js";

/** @typedef {import("./banque.js").FormatDeBanque} FormatDeBanque */
/** Les données d'une fiche de code : graphèmes supposés connus, syllabes, mots, phrases, lettres muettes, les mots de
 *  la phrase à remettre en ordre et sa réponse, les modèles à écrire et la dictée possible.
 *  @typedef {{ connus: string, syl: string[], mots: string[], phrases: string[], muettes?: string, ordre: string,
 *    reponse: string, modeles: string[], dictee: string }} DonneesDeCode */

{
  const {
    texte: blocTexte,
    sey,
    fig,
    ico,
    colonnes,
    M: lignePleine,
    tab,
    reponse: blocReponse,
    image: blocImage,
    rel,
    etq,
    sons,
    dessins,
  } = AtelierBanque.O;
  const OUTILS = "le, la, les, un, une, des, il, elle, est, et, à, sur";
  /* phrases à juger : « oui » ou « non » à droite de chaque ligne */
  const ouiNon = (/** @type {string[]} */ phrases, /** @type {number} */ largeurPage, corps = 16) =>
    phrases.flatMap((/** @type {string} */ phrase, /** @type {number} */ i) => [
      blocTexte(0, i * 10, largeurPage - 40, phrase, { taille: corps }),
      blocTexte(largeurPage - 36, i * 10, 36, "oui     non", { taille: corps, gras: true }),
    ]);
  /* une liste à cocher : l'icône « Case » devant chaque ligne */
  const aCocher = (/** @type {string[]} */ phrases, /** @type {number} */ largeurPage) =>
    phrases.flatMap((/** @type {string} */ phrase, /** @type {number} */ i) => [
      ico(0, i * 8 + 1, "coche", 5),
      blocTexte(8, i * 8, largeurPage - 8, phrase, { taille: 13 }),
    ]);
  /* lignes de texte (une par ligne), en un seul bloc */
  const lignes = (
    /** @type {string[]} */ textes,
    /** @type {number} */ largeurPage,
    corps = 15,
    dy = 0,
    interligne = 2
  ) => [blocTexte(0, dy, largeurPage, textes.join("\n"), { taille: corps, interligne: interligne })];
  /* une fiche de code CP : syllabes, mots, phrases à lire ; mots à remettre en ordre (A4) ; modèles à écrire */
  const code = (/** @type {string} */ id, /** @type {string} */ titre, /** @type {DonneesDeCode} */ donnees) => ({
    id,
    niveau: "CP",
    sous: "code",
    titre,
    /** Les exercices de la fiche (plus nombreux au format A4). */
    fabriquer: (/** @type {FormatDeBanque} */ { a4: estA4, W: largeurPage }) => [
      {
        i: "lis",
        consigne: "Lis les syllabes.",
        objets: [
          blocTexte(0, 0, largeurPage, donnees.syl.slice(0, estA4 ? 3 : 2).join("\n"), {
            taille: 20,
            interligne: estA4 ? 1.4 : 1.6,
          }),
        ],
      },
      {
        i: "lis",
        consigne: "Lis les mots.",
        objets: colonnes(0, 0, largeurPage, donnees.mots.slice(0, estA4 ? 9 : 6), 3, {
          taille: 18,
          interligne: estA4 ? 1.4 : 1.6,
        }),
      },
      {
        i: "lis",
        consigne: "Lis les phrases.",
        objets: lignes(donnees.phrases.slice(0, estA4 ? 3 : 2), largeurPage, 17, 0, estA4 ? 1.4 : 1.6),
      },
      ...(estA4
        ? [
            {
              consigne: "Remets les mots dans l'ordre. Écris la phrase.",
              objets: [blocTexte(0, 0, largeurPage, donnees.ordre, { taille: 18 }), sey(0, 12, largeurPage, 1, [], 3)],
            },
          ]
        : []),
      {
        consigne: "Écris.",
        objets: [
          sey(
            0,
            0,
            largeurPage,
            4,
            donnees.modeles.slice(estA4 ? 1 : 0, estA4 ? 3 : 2).flatMap(modele => [lignePleine(modele), ""]),
            3
          ),
        ],
      },
    ],
    note:
      `Graphèmes supposés connus : ${donnees.connus}. Mots-outils : ${OUTILS}.` +
      `${donnees.muettes ? " Lettres muettes : " + donnees.muettes + "." : ""} ` +
      `Phrase à remettre en ordre (A4) : « ${donnees.reponse} ». Dictée possible : ${donnees.dictee}.`,
  });

  /* « Synonymes et contraires » (CE2) : le mot à compléter et la réponse attendue, pour la note de corrigé */
  const SYNONYMES_CE2 = [
    ["content : ............", "joyeux, heureux"],
    ["rapide : ............", "vif, véloce"],
    ["commencer : ............", "débuter"],
    ["une maison : ............", "une habitation, un logement"],
    ["effrayé : ............", "apeuré"],
    ["crier : ............", "hurler"],
  ];
  const CONTRAIRES_CE2 = [
    ["grand : ............", "petit"],
    ["ouvrir : ............", "fermer"],
    ["chaud : ............", "froid"],
    ["plein : ............", "vide"],
    ["monter : ............", "descendre"],
    ["lourd : ............", "léger"],
  ];
  AtelierBanque.ajouter("fr", [
    /* ======================= GS ======================= */
    {
      id: "fr-gs-graphisme",
      niveau: "GS",
      sous: "ecriture",
      titre: "Graphisme : boucles et ponts",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Repasse les boucles, puis continue.",
          objets: [sey(0, 0, largeurPage, 4, ["llllllllll", "", "eeeeeeeeeeee", ""], 3)],
        },
        { consigne: "Repasse les ponts, puis continue.", objets: [sey(0, 0, largeurPage, 2, ["nnnnnnnnnn", ""], 3)] },
        { consigne: "Repasse les coupes, puis continue.", objets: [sey(0, 0, largeurPage, 2, ["uuuuuuuuuu", ""], 3)] },
        ...(estA4
          ? [
              {
                consigne: "Repasse, puis continue.",
                objets: [sey(0, 0, largeurPage, 4, ["lelelelelele", "", "unununununun", ""], 3)],
              },
            ]
          : []),
      ],
      note: "Les motifs sont écrits en cursive (Marelle) : les lettres liées forment les boucles et les ponts. Lignage agrandi (3 mm).",
    },
    {
      id: "fr-gs-lettres",
      niveau: "GS",
      sous: "code",
      titre: "Reconnaître les lettres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "entoure",
          consigne: "Entoure toutes les lettres A.",
          objets: [blocTexte(0, 0, largeurPage, "A   M   A   R   T   A   O   A", { taille: 24 })],
        },
        {
          i: "entoure",
          consigne: "Entoure toutes les lettres M.",
          objets: [blocTexte(0, 0, largeurPage, "N   M   W   M   A   M   N   M", { taille: 24 })],
        },
        {
          i: "entoure",
          consigne: "Entoure toutes les lettres L.",
          objets: [blocTexte(0, 0, largeurPage, "L   I   T   L   E   L   F   L", { taille: 24 })],
        },
        {
          i: "entoure",
          consigne: "Entoure toutes les lettres O.",
          objets: [blocTexte(0, 0, largeurPage, "O   C   O   Q   O   D   O   G", { taille: 24 })],
        },
        ...(estA4
          ? [
              {
                i: "relie",
                consigne: "Relie les lettres pareilles.",
                objets: [
                  blocTexte(16, 0, 24, "A\nB\nO\nM\nR", { taille: 24, gras: true }),
                  blocTexte(largeurPage - 40, 0, 24, "M\nR\nA\nO\nB", { taille: 24, gras: true }),
                ],
              },
              { consigne: "Écris la première lettre de ton prénom.", objets: [fig(0, 0, 40, 32)] },
            ]
          : []),
      ],
      note: "Corrigé : 4 A, 4 M, 4 L, 4 O (pièges : N, W ; I, T, E, F ; C, Q, D, G) ; A4 : relier A-A, B-B, O-O, M-M, R-R.",
    },
    {
      id: "fr-gs-cursive",
      niveau: "GS",
      sous: "ecriture",
      titre: "Écrire en cursive : c, o, a",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Repasse la lettre c, puis écris-la.",
          objets: [sey(0, 0, largeurPage, 2, ["c   c   c   c   c", ""], 3)],
        },
        {
          consigne: "Repasse la lettre o, puis écris-la.",
          objets: [sey(0, 0, largeurPage, 2, ["o   o   o   o   o", ""], 3)],
        },
        {
          consigne: "Repasse la lettre a, puis écris-la.",
          objets: [sey(0, 0, largeurPage, 2, ["a   a   a   a   a", ""], 3)],
        },
        ...(estA4
          ? [
              {
                consigne: "Repasse les mots.",
                objets: [sey(0, 0, largeurPage, 4, ["coco   coco", "", "cacao   cacao", ""], 3)],
              },
            ]
          : []),
      ],
      note: "Lignage agrandi (3 mm), modèles en pointillés. Le c, le o et le a commencent tous par le même geste (le rond).",
    },
    /* ======================= CP ======================= */
    {
      id: "fr-cp-ecriture-rondes",
      niveau: "CP",
      sous: "ecriture",
      titre: "Écriture : les lettres rondes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Repasse, puis écris la lettre.",
          objets: [sey(0, 0, largeurPage, 4, ["c   c   c   c   c   c", "", "o   o   o   o   o   o", ""], 3)],
        },
        {
          consigne: "Repasse, puis écris la lettre.",
          objets: [sey(0, 0, largeurPage, 4, ["a   a   a   a   a   a", "", "d   d   d   d   d   d", ""], 3)],
        },
        {
          consigne: "Écris les mots.",
          objets: [
            sey(
              0,
              0,
              largeurPage,
              estA4 ? 6 : 2,
              estA4
                ? [lignePleine("coco   dodo"), "", lignePleine("du cacao"), "", lignePleine("la colle"), ""]
                : [lignePleine("coco   dodo"), ""],
              3
            ),
          ],
        },
      ],
      note: "Lettres rondes : elles commencent par le même geste. Graphèmes des mots : a, o, u, e, l, c, d.",
    },
    {
      id: "fr-cp-ecriture-pt",
      niveau: "CP",
      sous: "ecriture",
      titre: "Écriture : p et t",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) =>
        estA4
          ? [
              {
                consigne: "Repasse, puis écris les lettres.",
                objets: [sey(0, 0, 192, 4, ["p  p  p  p  p  p  p  p", "", "t  t  t  t  t  t  t  t", ""], 3)],
              },
              {
                consigne: "Écris les mots.",
                objets: [
                  sey(
                    0,
                    0,
                    192,
                    6,
                    [lignePleine("papa"), "", lignePleine("la tomate"), "", lignePleine("la moto"), ""],
                    3
                  ),
                ],
              },
              {
                consigne: "Repasse, puis écris les syllabes.",
                objets: [sey(0, 0, 192, 4, ["pa  pi  po  pu", "", "ta  ti  to  tu", ""], 3)],
              },
            ]
          : [
              {
                consigne: "Repasse, puis écris la lettre.",
                objets: [sey(0, 0, 120, 3, ["p  p  p  p  p  p", "", "t  t  t  t  t  t"], 3)],
              },
              {
                consigne: "Écris les mots.",
                objets: [sey(0, 0, 120, 4, [lignePleine("papa"), "", lignePleine("la tomate"), ""], 3)],
              },
              { consigne: "Écris encore.", objets: [sey(0, 0, 120, 2, [lignePleine("la moto"), ""], 3)] },
            ],
      note: "Graphèmes des mots : a, o, e, l, m, p, t.",
    },
    {
      id: "fr-cp-ecriture-boucles",
      niveau: "CP",
      sous: "ecriture",
      titre: "Écriture : l, e et f (les boucles)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Repasse, puis écris la lettre.",
          objets: [sey(0, 0, largeurPage, 4, ["e   e   e   e   e   e", "", "l   l   l   l   l   l", ""], 3)],
        },
        {
          consigne: "Repasse, puis écris la lettre.",
          objets: [sey(0, 0, largeurPage, 2, ["f   f   f   f   f", ""], 3)],
        },
        {
          consigne: "Écris les mots.",
          objets: [
            sey(
              0,
              0,
              largeurPage,
              estA4 ? 6 : 4,
              estA4
                ? [lignePleine("le fil"), "", lignePleine("la fée"), "", lignePleine("il file"), ""]
                : [lignePleine("le fil"), "", lignePleine("la fée"), ""],
              3
            ),
          ],
        },
      ],
      note: "Les trois lettres à boucle montent : petite boucle (e), grandes boucles (l, f). Graphèmes des mots : i, e, é, l, f.",
    },
    code("fr-cp-code-m", "Lecture : le son [m] (m)", {
      connus: "a, i, o, u, e, é, l, m",
      syl: ["ma   mi   mo   mu   mé", "me   mo   mi   ma   mu", "mal   mil   mul   mol"],
      mots: ["ami", "lime", "mule", "mamie", "lama", "malle", "Mila", "Émile", "momie"],
      phrases: ["Mamie a mal.", "Émile a une mule.", "Mila a la lime."],
      ordre: "mal     Mamie     a",
      reponse: "Mamie a mal.",
      modeles: ["ami", "la mule", "la lime"],
      dictee: "ami, lime, la mule",
    }),
    code("fr-cp-code-r", "Lecture : le son [r] (r)", {
      connus: "a, i, o, u, e, é, l, m, r",
      syl: ["ra   ri   ro   ru   ré", "ar   ir   or   ur", "mar   rul   mir   lor"],
      mots: ["rame", "rire", "mur", "lire", "rue", "mari", "Rémi", "mare", "rare"],
      phrases: ["Rémi a ri.", "Mamie rame.", "Lili a lu."],
      ordre: "rame     Rémi",
      reponse: "Rémi rame.",
      modeles: ["le mur", "la rue", "il a ri"],
      dictee: "rame, mur, la rue",
    }),
    code("fr-cp-code-ch", "Lecture : le son [ch] (ch)", {
      connus: "a, i, o, u, e, é, l, m, r, s, f, ch",
      syl: ["cha   chi   cho   chu   ché", "che   chu   chi   cha", "char   chir   chor   chul"],
      mots: ["ruche", "riche", "fiche", "moche", "chéri", "chiffre", "Sacha", "chimie", "chiche"],
      phrases: ["Sacha a une ruche.", "Mila a la fiche.", "Il est riche."],
      ordre: "une     Sacha     ruche     a",
      reponse: "Sacha a une ruche.",
      modeles: ["la ruche", "une fiche", "il est riche"],
      dictee: "ruche, riche, la fiche",
    }),
    code("fr-cp-code-p", "Lecture : le son [p] (p)", {
      connus: "a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p",
      syl: ["pa   pi   po   pu   pé", "pla   pri   pro   plu", "ap   ip   op   up"],
      mots: ["papa", "pile", "purée", "pomme", "épine", "pépé", "pie", "panne", "pipe"],
      phrases: ["Papa a une pomme.", "Pépé a une pipe.", "Le pull est à papa."],
      ordre: "pomme     Papa     une     a",
      reponse: "Papa a une pomme.",
      modeles: ["papa", "la pomme", "une épine"],
      dictee: "papa, pile, la pomme",
    }),
    code("fr-cp-code-t", "Lecture : le son [t] (t)", {
      connus: "a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t",
      syl: ["ta   ti   to   tu   té", "tra   tri   tro   tru", "at   it   ot   ut"],
      mots: ["tomate", "patate", "tortue", "tulipe", "moto", "pilote", "tarte", "télé", "natte"],
      phrases: ["Tina a une tomate.", "La tortue est petite.", "Le pilote a une moto."],
      ordre: "moto     Le     une     pilote     a",
      reponse: "Le pilote a une moto.",
      modeles: ["la moto", "une tomate", "la tortue"],
      dictee: "moto, tomate, la tarte",
    }),
    code("fr-cp-code-ou", "Lecture : le son [ou] (ou)", {
      connus: "a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou",
      syl: ["fou   mou   pou   chou   rou", "lou   tou   nou   vou", "pour   tour   four   cour"],
      mots: ["poule", "soupe", "roue", "louche", "doudou", "toupie", "route", "moule", "coucou"],
      phrases: ["La poule couve.", "Lou a un doudou.", "La roue tourne."],
      ordre: "doudou     Lou     un     a",
      reponse: "Lou a un doudou.",
      modeles: ["la poule", "la soupe", "un doudou"],
      dictee: "poule, roue, la soupe",
    }),
    code("fr-cp-code-on", "Lecture : le son [on] (on)", {
      connus: "a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou, on",
      syl: ["mon   ton   son   ron   chon", "lon   fon   pon   von", "mou   mon   tou   ton"],
      mots: ["mouton", "melon", "savon", "lion", "cochon", "montre", "ronde", "salon", "marron"],
      phrases: ["Le cochon a un melon.", "Le mouton a vu le lion.", "Simon a du savon."],
      ordre: "melon     Le     un     cochon     a",
      reponse: "Le cochon a un melon.",
      modeles: ["le mouton", "un melon", "le savon"],
      dictee: "melon, savon, le mouton",
    }),
    {
      id: "fr-cp-comprendre",
      niveau: "CP",
      sous: "comprehension",
      titre: "Lire et comprendre des phrases",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la phrase. Entoure oui ou non.",
          objets: ouiNon(
            estA4
              ? [
                  "La poule a des plumes.",
                  "Le mouton a une moto.",
                  "La lune est ronde.",
                  "La tortue court vite.",
                  "Le loup a des roues.",
                ]
              : ["La poule a des plumes.", "Le mouton a une moto.", "La lune est ronde."],
            largeurPage
          ),
        },
        {
          i: "lis",
          consigne: "Lis le texte.",
          objets: lignes(["Lou a un petit mouton.", "Le mouton se roule sur le sol.", "Lou rit."], largeurPage, 18),
        },
        {
          i: "lis",
          consigne: "Entoure oui ou non.",
          objets: ouiNon(
            estA4 ? ["Lou a un lion.", "Le mouton se roule.", "Lou rit."] : ["Lou a un lion.", "Le mouton se roule."],
            largeurPage
          ),
        },
        ...(estA4 ? [{ consigne: "Dessine le mouton de Lou.", objets: [fig(0, 0, largeurPage, 48)] }] : []),
      ],
      note:
        "Graphèmes supposés connus : a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou, on. Mots-outils : " +
        OUTILS +
        ". Lettres muettes : des, plumes, roues, petit, rit, court. Corrigé : oui, non, oui (A4 : non, non) ; texte : non, oui (A4 : oui).",
    },
    /* ======================= CE1 ======================= */
    {
      id: "fr-ce1-majuscules",
      niveau: "CE1",
      sous: "ecriture",
      titre: "Écriture : les majuscules cursives",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Repasse, puis écris la majuscule.",
          objets: [sey(0, 0, largeurPage, 4, ["A   A   A   A   A", "", "B   B   B   B   B", ""], 3)],
        },
        {
          consigne: "Repasse, puis écris la majuscule.",
          objets: [sey(0, 0, largeurPage, 4, ["C   C   C   C   C", "", "D   D   D   D   D", ""], 3)],
        },
        {
          consigne: "Écris les prénoms.",
          objets: [
            sey(
              0,
              0,
              largeurPage,
              estA4 ? 8 : 2,
              estA4
                ? [
                    lignePleine("Anna   Bruno"),
                    "",
                    lignePleine("Chloé   David"),
                    "",
                    lignePleine("Arthur   Clara"),
                    "",
                    lignePleine("Basile   Diane"),
                    "",
                  ]
                : [lignePleine("Anna   Bruno"), ""],
              3
            ),
          ],
        },
      ],
      note: "Majuscules cursives (Marelle) : elles prennent trois interlignes au-dessus de la ligne d'écriture.",
    },
    {
      id: "fr-ce1-son-e",
      niveau: "CE1",
      sous: "code",
      titre: "Le son [è] : è, ê, ai, ei, et",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis les mots. Entoure les lettres qui font le son [è].",
          objets: colonnes(
            0,
            0,
            largeurPage,
            estA4
              ? [
                  "la forêt",
                  "une chaise",
                  "la neige",
                  "un poulet",
                  "la mère",
                  "une fête",
                  "la reine",
                  "le lait",
                  "un jouet",
                ]
              : ["la forêt", "une chaise", "la neige", "un poulet", "la mère", "le lait"],
            3,
            { taille: 15 }
          ),
        },
        {
          consigne: "Complète avec è ou ê.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "la m......re",
              "la f......te",
              "une fl......che",
              "la t......te",
              ...(estA4 ? ["un z......bre", "la fen......tre"] : []),
            ],
            2,
            { taille: 15 }
          ),
        },
        {
          consigne: estA4 ? "Écris deux mots avec « ai » et deux mots avec « ei »." : "Écris un mot avec « ai ».",
          objets: [sey(0, 0, largeurPage, estA4 ? 2 : 1)],
        },
        ...(estA4
          ? [
              {
                consigne: "Range les mots du premier exercice dans le tableau.",
                objets: [
                  tab(
                    0,
                    0,
                    largeurPage,
                    [["è ou ê", "ai", "ei", "et"], ...Array.from({ length: 4 }, () => ["", "", "", ""])],
                    {
                      hauteurLigne: 9,
                    }
                  ),
                ],
              },
            ]
          : []),
      ],
      note:
        "Corrigé : mère, fête, flèche, tête" +
        " ; A4 : zèbre, fenêtre ; tableau : forêt, mère, fête / chaise, lait / neige, reine / poulet, jouet.",
    },
    {
      id: "fr-ce1-comprendre",
      niveau: "CE1",
      sous: "comprehension",
      titre: "Comprendre un petit texte",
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
              "Le petit chat de Léa s'appelle Moustache. Ce matin, il a grimpé dans le grand arbre du jardin. " +
                "Il ne peut plus descendre ! Léa appelle son papa. Papa prend l'échelle et va chercher Moustache.",
              { taille: 14, interligne: 1.4 }
            ),
          ],
        },
        { consigne: "Comment s'appelle le chat ?", objets: [sey(0, 0, largeurPage, 1)] },
        { consigne: "Où le chat est-il monté ?", objets: [sey(0, 0, largeurPage, 1)] },
        { consigne: "Qui va chercher le chat ?", objets: [sey(0, 0, largeurPage, 1)] },
        ...(estA4
          ? [
              {
                consigne: "Que prend papa pour aller chercher le chat ? Pourquoi ?",
                objets: [sey(0, 0, largeurPage, 2)],
              },
              { consigne: "Dessine la fin de l'histoire.", objets: [fig(0, 0, largeurPage, 56)] },
            ]
          : []),
      ],
      note:
        "Corrigé : Moustache ; dans le grand arbre du jardin ; papa (le papa de Léa)" +
        " ; A4 : l'échelle, parce que l'arbre est grand et que le chat ne peut plus descendre.",
    },
    {
      id: "fr-ce1-phrase",
      niveau: "CE1",
      sous: "grammaire",
      titre: "La phrase : majuscule et point",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Remets les mots dans l'ordre pour écrire une phrase.",
          objets: [
            blocTexte(0, 0, largeurPage, "dort  –  chat  –  le  –  son  –  dans  –  panier", { taille: 15 }),
            sey(0, 8, largeurPage, 1),
            ...(estA4
              ? [
                  blocTexte(0, 20, largeurPage, "joue  –  la  –  Tom  –  avec  –  balle", { taille: 15 }),
                  sey(0, 28, largeurPage, 1),
                ]
              : []),
          ],
        },
        {
          consigne: "Recopie la phrase avec une majuscule et un point.",
          objets: [
            blocTexte(0, 0, largeurPage, "le soleil brille dans le ciel", { taille: 15 }),
            sey(0, 8, largeurPage, 1),
          ],
        },
        {
          consigne: "Combien y a-t-il de phrases dans ce texte ?",
          objets: [
            blocTexte(0, 0, largeurPage, "Il pleut. Max met ses bottes. Il saute dans les flaques. Maman rit.", {
              taille: 15,
            }),
            blocTexte(0, 16, largeurPage, "Il y a ........ phrases.", { taille: 15 }),
          ],
        },
        ...(estA4
          ? [
              {
                consigne: "Entoure les majuscules et les points.",
                objets: [
                  blocTexte(0, 0, largeurPage, "Le chien aboie. Lili a peur. Elle court vers sa maison.", {
                    taille: 15,
                  }),
                ],
              },
              { consigne: "Écris une phrase sur ton animal préféré.", objets: [sey(0, 0, largeurPage, 2)] },
            ]
          : []),
      ],
      note:
        "Corrigé : Le chat dort dans son panier. — Le soleil brille dans le ciel. — 4 phrases" +
        " ; A4 : Tom joue avec la balle ; 3 phrases, 3 majuscules et 3 points (Lili est aussi un nom propre).",
    },
    {
      id: "fr-ce1-verbe",
      niveau: "CE1",
      sous: "grammaire",
      titre: "Trouver le verbe",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Souligne le verbe dans chaque phrase.",
          objets: lignes(
            estA4
              ? [
                  "Le chien court dans le jardin.",
                  "Lucie mange une pomme.",
                  "Les oiseaux chantent.",
                  "Nous jouons au ballon.",
                  "Demain, je partirai en vacances.",
                  "Tu regardes un film.",
                ]
              : [
                  "Le chien court dans le jardin.",
                  "Lucie mange une pomme.",
                  "Les oiseaux chantent.",
                  "Nous jouons au ballon.",
                ],
            largeurPage,
            16
          ),
        },
        {
          consigne: "Écris le verbe à l'infinitif.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "il chante : ............",
              "nous jouons : ............",
              "elle mange : ............",
              ...(estA4 ? ["ils dansent : ............", "tu sautes : ............", "je parle : ............"] : []),
            ],
            2,
            { taille: 14 }
          ),
        },
        ...(estA4
          ? [{ consigne: "Écris une phrase avec le verbe « nager ».", objets: [sey(0, 0, largeurPage, 2)] }]
          : []),
      ],
      note:
        "Corrigé : court, mange, chantent, jouons" +
        " (A4 : partirai, regardes) ; chanter, jouer, manger (A4 : danser, sauter, parler). Astuce : on peut dire « hier… », « demain… » devant le verbe.",
    },
    {
      id: "fr-ce1-etre-avoir",
      niveau: "CE1",
      sous: "conjugaison",
      titre: "Le présent : être et avoir",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // phrases à compléter avec « être » ; chaque paire donne la phrase à trous puis la réponse, reprise dans la note
        const e = [
          ["Je ............ content.", "suis"],
          ["Nous ............ en classe.", "sommes"],
          ["Ils ............ dans la cour.", "sont"],
          ["Tu ............ grand.", "es"],
          ["Vous ............ prêts.", "êtes"],
          ["Elle ............ malade.", "est"],
        ];
        // même chose avec « avoir »
        const phrases = [
          ["J' ............ un vélo.", "ai"],
          ["Vous ............ faim.", "avez"],
          ["Elle ............ un chat.", "a"],
          ["Nous ............ un jardin.", "avons"],
          ["Tu ............ de la chance.", "as"],
          ["Ils ............ froid.", "ont"],
        ];
        // 4 phrases par verbe au format A5, 6 au format A4
        const n = estA4 ? 6 : 4;
        return {
          blocs: [
            // exercice 1 : les phrases à trous du verbe être
            {
              consigne: "Complète avec le verbe être : suis, es, est, sommes, êtes, sont.",
              objets: lignes(
                e.slice(0, n).map(paire => paire[0]),
                largeurPage,
                15
              ),
            },
            // exercice 2 : les phrases à trous du verbe avoir
            {
              consigne: "Complète avec le verbe avoir : ai, as, a, avons, avez, ont.",
              objets: lignes(
                phrases.slice(0, n).map(phrase => phrase[0]),
                largeurPage,
                15
              ),
            },
            // format A4 seulement : écrire deux phrases sur des lignes Seyès
            ...(estA4
              ? [
                  {
                    consigne: "Écris une phrase avec « nous sommes » et une phrase avec « ils ont ».",
                    objets: [sey(0, 0, largeurPage, 2)],
                  },
                ]
              : []),
          ],
          // le corrigé est dans la note, vue de l'enseignant seulement
          note:
            "Corrigé : " +
            e
              .slice(0, n)
              .map(paire => paire[1])
              .join(", ") +
            " ; " +
            phrases
              .slice(0, n)
              .map(phrase => phrase[1])
              .join(", ") +
            ".",
        };
      },
    },
    {
      id: "fr-ce1-pluriel",
      niveau: "CE1",
      sous: "orthographe",
      titre: "Le singulier et le pluriel des noms",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // noms à mettre au pluriel, avec leur réponse : 6 au format A5, 8 au format A4
        const liste = [
          ["un chat : des ............", "chats"],
          ["une fleur : des ............", "fleurs"],
          ["un ballon : des ............", "ballons"],
          ["la maison : les ............", "maisons"],
          ["le crayon : les ............", "crayons"],
          ["une amie : des ............", "amies"],
          ["un gâteau : des ............", "gâteaux"],
          ["un nez : des ............", "nez"],
        ];
        // la phrase à récrire au pluriel (format A4)
        const recopier = {
          consigne: "Recopie la phrase au pluriel : Le chien joue avec la balle.",
          objets: [sey(0, 0, largeurPage, 2)],
        };
        return {
          blocs: [
            // exercice 1 : écrire au pluriel les noms de la liste
            {
              consigne: "Écris au pluriel.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                liste.slice(0, estA4 ? 8 : 6).map(paire => paire[0]),
                2,
                { taille: 14 }
              ),
            },
            // exercice 2 : entourer, dans une ligne de mots, ceux qui sont au pluriel
            {
              i: "entoure",
              consigne: "Entoure les noms au pluriel.",
              objets: [
                blocTexte(
                  0,
                  0,
                  largeurPage,
                  estA4
                    ? "des pommes  –  le vélo  –  les enfants  –  une table  –  des oiseaux  –  la souris  –  les souris  –  un bus"
                    : "des pommes  –  le vélo  –  les enfants  –  une table  –  des oiseaux",
                  { taille: 15 }
                ),
              ],
            },
            // exercice 3 : revenir au singulier
            {
              consigne: "Écris au singulier.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "des tables : une ............",
                  "les lapins : le ............",
                  ...(estA4 ? ["des images : une ............", "les copains : le ............"] : []),
                ],
                2,
                { taille: 14 }
              ),
            },
            // format A4 seulement : récrire une phrase au pluriel
            ...(estA4 ? [recopier] : []),
          ],
          // le corrigé, avec les pièges (gâteaux prend un x, nez ne change pas), est dans la note de l'enseignant
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 8 : 6)
              .map(paire => paire[1])
              .join(", ") +
            " ; au pluriel : des pommes, les enfants, des oiseaux" +
            (estA4
              ? ", les souris ; table, lapin, image, copain ; Les chiens jouent avec les balles. Pièges : gâteau : gâteaux (x), nez : nez."
              : " ; table, lapin."),
        };
      },
    },
    {
      id: "fr-ce1-alphabet",
      niveau: "CE1",
      sous: "vocabulaire",
      titre: "L'ordre alphabétique",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris la lettre qui vient juste après.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            ["a : ......", "m : ......", "r : ......", "g : ......", ...(estA4 ? ["k : ......", "v : ......"] : [])],
            estA4 ? 3 : 2,
            { taille: 15 }
          ),
        },
        {
          consigne: "Range ces mots dans l'ordre alphabétique.",
          objets: [
            blocTexte(0, 0, largeurPage, "lune  –  arbre  –  chat  –  maison", { taille: 15 }),
            sey(0, 8, largeurPage, 1),
            ...(estA4
              ? [
                  blocTexte(0, 20, largeurPage, "table  –  tomate  –  tigre  –  tasse", { taille: 15 }),
                  sey(0, 28, largeurPage, 1),
                ]
              : []),
          ],
        },
        {
          consigne: "Écris les lettres qui manquent.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              estA4
                ? "a  b  ...  d  e  ...  g  h  ...  j  k  ...  m  n  ...  p  q  ...  s  t  ...  v  w  ...  y  z"
                : "a  b  ...  d  e  ...  g  h  ...  j  k  ...  m",
              { taille: 16, interligne: 2 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                consigne: "Range les prénoms dans l'ordre alphabétique : Zoé, Ali, Marc, Lina, Malo.",
                objets: [sey(0, 0, largeurPage, 1)],
              },
              {
                consigne: "Écris trois mots qui commencent par la lettre p, puis range-les.",
                objets: [sey(0, 0, largeurPage, 2)],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : b, n, s, h" +
        (estA4 ? ", l, w" : "") +
        " ; arbre, chat, lune, maison" +
        (estA4
          ? " ; table, tasse, tigre, tomate (on regarde la deuxième lettre) ; lettres c, f, i, l, o, r, u, x ; Ali, Lina, Malo, Marc, Zoé."
          : " ; lettres c, f, i, l."),
    },
    /* ======================= CE2 ======================= */
    {
      id: "fr-ce2-sujet-verbe",
      niveau: "CE2",
      sous: "grammaire",
      titre: "Le sujet et le verbe",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Souligne le verbe en rouge et le sujet en bleu.",
          objets: lignes(
            estA4
              ? [
                  "Le facteur distribue le courrier.",
                  "Mes cousins arrivent ce soir.",
                  "Dans la forêt vivent des renards.",
                  "Tu chantes très bien.",
                  "Le vent souffle fort sur la plage.",
                  "Chaque matin, Inès prend le bus.",
                ]
              : [
                  "Le facteur distribue le courrier.",
                  "Mes cousins arrivent ce soir.",
                  "Tu chantes très bien.",
                  "Chaque matin, Inès prend le bus.",
                ],
            largeurPage,
            15
          ),
        },
        {
          consigne: "Complète avec un sujet qui convient.",
          objets: lignes(
            [
              "............ jouent dans la cour.",
              "............ préparez le repas.",
              ...(estA4 ? ["............ brille dans le ciel.", "............ aboie toute la nuit."] : []),
            ],
            largeurPage,
            15
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Remplace le sujet par il, elle, ils ou elles.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  ["Les filles dansent. : ............", "Paul mange. : ............"],
                  1,
                  {
                    taille: 14,
                  }
                ),
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : distribue / le facteur ; arrivent / mes cousins ; chantes / tu ; prend / Inès" +
        (estA4
          ? " ; vivent / des renards (sujet inversé) ; souffle / le vent ; ils ou elles, vous, le soleil…, le chien… ; elles dansent, il mange."
          : " ; sujets possibles : les enfants…, vous."),
    },
    {
      id: "fr-ce2-classes-mots",
      niveau: "CE2",
      sous: "grammaire",
      titre: "Nom, déterminant, adjectif, verbe",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la phrase.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              estA4
                ? "Le petit lapin blanc mange une carotte orange dans le grand jardin."
                : "Le petit lapin mange une carotte orange.",
              { taille: 16 }
            ),
          ],
        },
        {
          consigne: "Écris chaque mot de la phrase dans la bonne colonne.",
          objets: [
            tab(
              0,
              0,
              largeurPage,
              [
                ["Déterminants", "Noms", "Adjectifs", "Verbes"],
                ...Array.from({ length: estA4 ? 4 : 3 }, () => ["", "", "", ""]),
              ],
              { hauteurLigne: 10 }
            ),
          ],
        },
        {
          consigne: "Écris un déterminant devant chaque nom.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            ["............ cartable", "............ trousses", "............ arbre", "............ école"],
            2,
            { taille: 14 }
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Ajoute un adjectif à chaque nom.",
                objets: colonnes(
                  0,
                  0,
                  largeurPage,
                  [
                    "un chat ............",
                    "une ............ maison",
                    "des fleurs ............",
                    "un ............ arbre",
                  ],
                  2,
                  { taille: 14 }
                ),
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : déterminants le, une, le ; noms lapin, carotte, jardin ; adjectifs petit, blanc, orange, grand ; verbe mange (« dans » est une préposition)."
          : "Corrigé : déterminants le, une ; noms lapin, carotte ; adjectifs petit, orange ; verbe mange.",
    },
    {
      id: "fr-ce2-present-er",
      niveau: "CE2",
      sous: "conjugaison",
      titre: "Le présent des verbes en -er",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // deux verbes à conjuguer au format A5, trois au format A4 : ils font les colonnes du tableau
        const verbes = estA4 ? ["chanter", "jouer", "parler"] : ["chanter", "jouer"];
        return [
          // exercice 1 : un tableau de conjugaison à remplir, les pronoms en lignes et les verbes en colonnes
          {
            consigne: estA4
              ? "Conjugue les verbes chanter, jouer et parler au présent."
              : "Conjugue les verbes chanter et jouer au présent.",
            objets: [
              tab(
                0,
                0,
                largeurPage,
                [
                  ["", ...verbes],
                  ...["je", "tu", "il, elle, on", "nous", "vous", "ils, elles"].map(pronom => [
                    pronom,
                    ...verbes.map(() => ""),
                  ]),
                ],
                { titres1: true, largeurPremiereColonne: 1.4, taille: 13, hauteurLigne: 9 }
              ),
            ],
          },
          // exercice 2 : phrases à trous, infinitif entre parenthèses ; trois phrases de plus au format A4
          {
            consigne: "Complète avec le verbe au présent.",
            objets: lignes(
              [
                "Nous ............ (jouer) au ballon.",
                "Tu ............ (danser) bien.",
                "Les élèves ............ (écouter) la maîtresse.",
                ...(estA4
                  ? [
                      "Vous ............ (marcher) vite.",
                      "Mon frère ............ (aimer) le chocolat.",
                      "Je ............ (regarder) la pluie.",
                    ]
                  : []),
              ],
              largeurPage,
              15
            ),
          },
          // format A4 seulement : deux phrases à écrire avec le verbe aimer
          ...(estA4
            ? [{ consigne: "Écris deux phrases avec le verbe aimer au présent.", objets: [sey(0, 0, largeurPage, 3)] }]
            : []),
        ];
      },
      note:
        "Corrigé : je chante, tu chantes, il chante, nous chantons, vous chantez, " +
        "ils chantent (de même pour jouer et parler) ; jouons, danses, écoutent (A4 : marchez, aime, regarde). " +
        "Terminaisons : -e, -es, -e, -ons, -ez, -ent.",
    },
    {
      id: "fr-ce2-futur",
      niveau: "CE2",
      sous: "conjugaison",
      titre: "Le futur",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // verbes à écrire au futur, avec la réponse ; 6 au format A5 sur une colonne, 8 au format A4 sur deux
        const liste = [
          ["je chante : je ............", "chanterai"],
          ["tu finis : tu ............", "finiras"],
          ["nous jouons : nous ............", "jouerons"],
          ["elles sont : elles ............", "seront"],
          ["vous avez : vous ............", "aurez"],
          ["il va : il ............", "ira"],
          ["on fait : on ............", "fera"],
          ["je viens : je ............", "viendrai"],
        ];
        return {
          blocs: [
            // exercice 1 : écrire chaque verbe au futur
            {
              consigne: "Écris le verbe au futur.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                liste.slice(0, estA4 ? 8 : 6).map(paire => paire[0]),
                estA4 ? 2 : 1,
                { taille: 14 }
              ),
            },
            // exercice 2 : récrire un petit texte au futur en commençant par « Demain, »
            {
              consigne: "Récris la phrase au futur : commence par « Demain, ».",
              objets: [
                blocTexte(0, 0, largeurPage, "Nous partons au zoo. Nous regardons les girafes.", { taille: 15 }),
                sey(0, 8, largeurPage, 2),
              ],
            },
            // format A4 seulement : conjuguer être au futur (une ligne par pronom), puis parler des vacances
            ...(estA4
              ? [
                  {
                    consigne: "Conjugue le verbe être au futur.",
                    objets: [
                      sey(
                        0,
                        0,
                        largeurPage,
                        6,
                        ["je", "tu", "il, elle, on", "nous", "vous", "ils, elles"].map(pronom =>
                          lignePleine(pronom + " ")
                        )
                      ),
                    ],
                  },
                  {
                    consigne: "Écris ce que tu feras pendant les vacances (deux phrases).",
                    objets: [sey(0, 0, largeurPage, 3)],
                  },
                ]
              : []),
          ],
          // corrigé dans la note de l'enseignant
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 8 : 6)
              .map(paire => paire[1])
              .join(", ") +
            " ; Demain, nous partirons au zoo. Nous regarderons les girafes." +
            (estA4 ? " Être : serai, seras, sera, serons, serez, seront." : ""),
        };
      },
    },
    {
      id: "fr-ce2-accords-gn",
      niveau: "CE2",
      sous: "orthographe",
      titre: "Les accords dans le groupe nominal",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // groupes nominaux à accorder, avec la réponse ; rouge et gros ne changent pas
        const liste = [
          ["une (petit) ............ fleur", "petite"],
          ["des chats (noir) ............", "noirs"],
          ["les (grand) ............ maisons", "grandes"],
          ["un vélo (rouge) ............", "rouge"],
          ["des robes (bleu) ............", "bleues"],
          ["une (joli) ............ chanson", "jolie"],
          ["des garçons (content) ............", "contents"],
          ["les (gros) ............ nuages", "gros"],
        ];
        return {
          blocs: [
            // exercice 1 : accorder l'adjectif entre parenthèses
            {
              consigne: "Accorde l'adjectif entre parenthèses.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                liste.slice(0, estA4 ? 8 : 6).map(paire => paire[0]),
                estA4 ? 2 : 1,
                { taille: 14 }
              ),
            },
            // exercice 2 : mettre le groupe nominal au féminin
            {
              consigne: "Écris le groupe nominal au féminin.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                [
                  "un grand ami : ............",
                  "un petit chien : ............",
                  ...(estA4 ? ["un élève attentif : ............", "un voisin gentil : ............"] : []),
                ],
                1,
                { taille: 14 }
              ),
            },
            // format A4 seulement : un groupe à mettre au pluriel, puis souligner les noms et entourer les adjectifs
            ...(estA4
              ? [
                  { consigne: "Écris au pluriel : le petit oiseau bleu.", objets: [sey(0, 0, largeurPage, 1)] },
                  {
                    consigne: "Souligne les noms et entoure les adjectifs.",
                    objets: lignes(
                      ["une belle robe rouge", "des chemins étroits", "un vieux château abandonné"],
                      largeurPage,
                      15
                    ),
                  },
                ]
              : []),
          ],
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 8 : 6)
              .map(paire => paire[1])
              .join(", ") +
            " ; une grande amie, une petite chienne" +
            (estA4
              ? ", une élève attentive, une voisine gentille ; les petits oiseaux bleus ; noms : robe, chemins, château ; adjectifs : belle, rouge, étroits, vieux, abandonné."
              : "."),
        };
      },
    },
    {
      id: "fr-ce2-synonymes",
      niveau: "CE2",
      sous: "vocabulaire",
      titre: "Synonymes et contraires",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les deux listes rangées en tête du fichier : chaque paire donne le mot à compléter puis un exemple de réponse
        const synonymes = SYNONYMES_CE2,
          contraires = CONTRAIRES_CE2;
        // 4 mots par liste au format A5, 6 au format A4
        const n = estA4 ? 6 : 4;
        return {
          blocs: [
            // exercice 1 : un synonyme pour chaque mot
            {
              consigne: "Écris un synonyme (un mot de même sens).",
              objets: colonnes(
                0,
                0,
                largeurPage,
                synonymes.slice(0, n).map(paire => paire[0]),
                2,
                { taille: 14 }
              ),
            },
            // exercice 2 : le contraire de chaque mot
            {
              consigne: "Écris le contraire.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                contraires.slice(0, n).map(paire => paire[0]),
                2,
                { taille: 14 }
              ),
            },
            // exercice 3 : former un contraire avec un préfixe (in-, im-, dé-)
            {
              consigne: "Écris le contraire avec in-, im- ou dé-.",
              objets: colonnes(
                0,
                0,
                largeurPage,
                ["possible : ............", "faire : ............", "patient : ............", "coller : ............"],
                2,
                { taille: 14 }
              ),
            },
            // format A4 seulement : remplacer « faire » par un verbe plus précis
            ...(estA4
              ? [
                  {
                    consigne: "Remplace « faire » par un verbe plus précis.",
                    objets: lignes(
                      [
                        "Il fait un gâteau. Il ............ un gâteau.",
                        "Elle fait un dessin. Elle ............ un dessin.",
                        "Ils font une cabane. Ils ............ une cabane.",
                      ],
                      largeurPage,
                      14
                    ),
                  },
                ]
              : []),
          ],
          // les réponses des listes ne sont que des exemples : la note le dit
          note:
            "Corrigé (exemples) : " +
            synonymes
              .slice(0, n)
              .map(paire => paire[1])
              .join(" ; ") +
            " / " +
            contraires
              .slice(0, n)
              .map(paire => paire[1])
              .join(", ") +
            " ; impossible, défaire, impatient, décoller" +
            (estA4 ? " ; prépare, réalise ou trace, construisent." : "."),
        };
      },
    },
    {
      id: "fr-ce2-documentaire",
      niveau: "CE2",
      sous: "comprehension",
      titre: "Lire un texte documentaire : le hérisson",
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
              "Le hérisson est un petit mammifère couvert de piquants. Quand il a peur, il se roule en boule. " +
                "Il se nourrit surtout d'insectes, de vers et de limaces : c'est un ami du jardinier. " +
                "Il chasse la nuit et dort le jour. En hiver, il hiberne : il dort plusieurs mois sous un tas de feuilles." +
                (estA4
                  ? " Au printemps, la femelle donne naissance à quatre ou cinq petits, nés sans piquants visibles."
                  : ""),
              { taille: 13, interligne: 1.4 }
            ),
          ],
        },
        { consigne: "Que fait le hérisson quand il a peur ?", objets: [sey(0, 0, largeurPage, 1)] },
        { consigne: "Pourquoi dit-on qu'il est un ami du jardinier ?", objets: [sey(0, 0, largeurPage, 2)] },
        { consigne: "Que fait le hérisson en hiver ?", objets: [sey(0, 0, largeurPage, 1)] },
        ...(estA4
          ? [
              {
                consigne: "Vrai ou faux ? Écris V ou F.",
                objets: lignes(
                  [
                    "Le hérisson chasse le jour. ........",
                    "Le hérisson est un mammifère. ........",
                    "Les petits naissent avec de grands piquants. ........",
                  ],
                  largeurPage,
                  14
                ),
              },
            ]
          : []),
      ],
      note:
        "Corrigé : il se roule en boule ; il mange les insectes, les vers et les limaces qui abîment le jardin ; il hiberne (il dort plusieurs mois sous les feuilles)" +
        " ; A4 : F, V, F.",
    },
    {
      id: "fr-ce2-suite-histoire",
      niveau: "CE2",
      sous: "redaction",
      titre: "Écrire la suite d'une histoire",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis le début de l'histoire.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              "Ce matin-là, en ouvrant la porte du grenier, Noé découvre une vieille malle couverte de poussière. " +
                "Sur le couvercle, quelqu'un a écrit : « Ne pas ouvrir ». Noé hésite, puis il soulève doucement le couvercle…",
              { taille: 14, interligne: 1.4 }
            ),
          ],
        },
        {
          consigne: "Écris la suite de l'histoire (au moins " + (estA4 ? "huit" : "quatre") + " lignes).",
          objets: [sey(0, 0, largeurPage, estA4 ? 12 : 6)],
        },
        ...(estA4
          ? [
              {
                consigne: "Relis-toi : coche ce que tu as fait.",
                objets: aCocher(
                  [
                    "J'ai écrit ce que Noé trouve dans la malle.",
                    "J'ai écrit une fin à l'histoire.",
                    "Mes phrases commencent par une majuscule et finissent par un point.",
                  ],
                  largeurPage
                ),
              },
            ]
          : []),
      ],
      note: "Critères : cohérence avec le début, personnage de Noé gardé, temps du récit (présent), ponctuation.",
    },
    /* ======================= CM1 ======================= */
    {
      id: "fr-cm1-cod",
      niveau: "CM1",
      sous: "grammaire",
      titre: "Le complément d'objet",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Souligne le verbe et entoure le complément d'objet.",
          objets: lignes(
            estA4
              ? [
                  "Le boulanger prépare le pain.",
                  "Nous regardons un film.",
                  "Léna écrit une lettre à sa grand-mère.",
                  "Les élèves rangent leurs affaires.",
                  "Mon oncle répare la voiture.",
                  "Tu parles de tes vacances.",
                ]
              : [
                  "Le boulanger prépare le pain.",
                  "Nous regardons un film.",
                  "Les élèves rangent leurs affaires.",
                  "Mon oncle répare la voiture.",
                ],
            largeurPage,
            15
          ),
        },
        {
          consigne: "Complète avec un complément d'objet.",
          objets: lignes(
            [
              "Le chat attrape ............",
              "J'achète ............",
              ...(estA4 ? ["Mes parents visitent ............", "Ma sœur lit ............"] : []),
            ],
            largeurPage,
            15
          ),
        },
        ...(estA4
          ? [
              {
                consigne: "Remplace le complément d'objet par le, la, l' ou les.",
                objets: lignes(
                  ["Je mange la pomme. : Je ............", "Il range ses jouets. : Il ............"],
                  largeurPage,
                  14
                ),
              },
            ]
          : []),
      ],
      note:
        "Corrigé : prépare / le pain ; regardons / un film ; rangent / leurs affaires ; répare / la voiture" +
        " (A4 : écrit / une lettre, à sa grand-mère = COI ; parles / de tes vacances = COI) ; A4 : Je la mange. Il les range.",
    },
    {
      id: "fr-cm1-imparfait",
      niveau: "CM1",
      sous: "conjugaison",
      titre: "L'imparfait",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // phrases à trous avec le verbe à l'imparfait entre parenthèses, et la réponse ; 4 au format A5, 6 au format A4
        const liste = [
          ["Autrefois, les enfants ............ (jouer) dans la rue.", "jouaient"],
          ["Quand j'étais petit, je ............ (avoir) un chien.", "avais"],
          ["Nous ............ (finir) toujours tard.", "finissions"],
          ["Tu ............ (être) souvent en retard.", "étais"],
          ["Vous ............ (aller) à la plage.", "alliez"],
          ["Elle ............ (faire) du piano.", "faisait"],
        ];
        return {
          blocs: [
            // exercice 1 : conjuguer à l'imparfait dans les phrases
            {
              consigne: "Conjugue le verbe à l'imparfait.",
              objets: lignes(
                liste.slice(0, estA4 ? 6 : 4).map(paire => paire[0]),
                largeurPage,
                14
              ),
            },
            // exercice 2 : conjuguer dessiner sur des lignes Seyès amorcées par le pronom ; trois pronoms au format A5, six au format A4
            {
              consigne: "Conjugue le verbe dessiner à l'imparfait.",
              objets: [
                sey(
                  0,
                  0,
                  largeurPage,
                  estA4 ? 6 : 3,
                  (estA4
                    ? ["je", "tu", "il, elle, on", "nous", "vous", "ils, elles"]
                    : ["je", "nous", "ils, elles"]
                  ).map(amorce => lignePleine(amorce + " "))
                ),
              ],
            },
            // format A4 seulement : raconter un souvenir en trois phrases
            ...(estA4
              ? [
                  {
                    consigne: "Raconte un souvenir de quand tu étais petit (trois phrases à l'imparfait).",
                    objets: [sey(0, 0, largeurPage, 3)],
                  },
                ]
              : []),
          ],
          // corrigé et terminaisons dans la note de l'enseignant
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 6 : 4)
              .map(paire => paire[1])
              .join(", ") +
            " ; je dessinais, tu dessinais, il dessinait, nous dessinions, vous dessiniez, ils dessinaient. Terminaisons : -ais, -ais, -ait, -ions, -iez, -aient.",
        };
      },
    },
    {
      id: "fr-cm1-passe-compose",
      niveau: "CM1",
      sous: "conjugaison",
      titre: "Le passé composé",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // phrases à trous avec le verbe au passé composé, et la réponse ; 4 au format A5, 6 au format A4
        const liste = [
          ["Hier, j'............ (manger) une glace.", "ai mangé"],
          ["Nous ............ (partir) en voyage.", "sommes partis"],
          ["Elle ............ (finir) son livre.", "a fini"],
          ["Les enfants ............ (arriver) en retard.", "sont arrivés"],
          ["Tu ............ (prendre) le train.", "as pris"],
          ["Vous ............ (voir) ce film ?", "avez vu"],
        ];
        return {
          blocs: [
            // exercice 1 : conjuguer le verbe dans chaque phrase
            {
              consigne: "Conjugue le verbe au passé composé.",
              objets: lignes(
                liste.slice(0, estA4 ? 6 : 4).map(paire => paire[0]),
                largeurPage,
                14
              ),
            },
            // exercice 2 : repérer l'auxiliaire et le participe passé dans de courtes phrases
            {
              consigne: "Souligne l'auxiliaire et entoure le participe passé.",
              objets: lignes(
                ["Elles sont venues.", "Il a dormi.", ...(estA4 ? ["Nous avons chanté.", "Tu es tombé."] : [])],
                largeurPage,
                15
              ),
            },
            // format A4 seulement : raconter le week-end dernier en trois phrases
            ...(estA4
              ? [
                  {
                    consigne: "Écris ce que tu as fait le week-end dernier (trois phrases).",
                    objets: [sey(0, 0, largeurPage, 3)],
                  },
                ]
              : []),
          ],
          // corrigé dans la note, avec le rappel de l'accord du participe avec être
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 6 : 4)
              .map(paire => paire[1])
              .join(", ") +
            " ; sont / venues, a / dormi" +
            (estA4 ? ", avons / chanté, es / tombé." : ".") +
            " Avec être, le participe passé s'accorde avec le sujet.",
        };
      },
    },
    {
      id: "fr-cm1-homophones",
      niveau: "CM1",
      sous: "orthographe",
      titre: "Les homophones : a/à, et/est, son/sont",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = [
          ["Tom ...... un vélo rouge.", "a"],
          ["Il va ...... l'école.", "à"],
          ["Le ciel ...... bleu ...... le soleil brille.", "est, et"],
          ["Les chats ...... dans ...... panier.", "sont, son"],
          ["Lina ...... peur du noir.", "a"],
          ["Ma tante ...... mon oncle ...... arrivés.", "et, sont"],
          ["Il pense ...... ses vacances.", "à"],
          ["Elle ...... partie ...... elle reviendra.", "est, et"],
        ];
        return {
          blocs: [
            {
              consigne: "Complète avec a ou à, et ou est, son ou sont.",
              objets: lignes(
                liste.slice(0, estA4 ? 8 : 5).map(paire => paire[0]),
                largeurPage,
                15
              ),
            },
            { consigne: "Écris l'astuce pour reconnaître « a » (verbe avoir).", objets: [sey(0, 0, largeurPage, 1)] },
            ...(estA4
              ? [{ consigne: "Écris une phrase avec « son » et « sont ».", objets: [sey(0, 0, largeurPage, 2)] }]
              : []),
          ],
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 8 : 5)
              .map(paire => paire[1])
              .join(" ; ") +
            ". Astuces : a : avait ; est : était ; sont : étaient ; son : mon.",
        };
      },
    },
    {
      id: "fr-cm1-familles",
      niveau: "CM1",
      sous: "vocabulaire",
      titre: "Les familles de mots",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris deux mots de la même famille.",
          objets: colonnes(
            0,
            0,
            largeurPage,
            [
              "terre : ............ , ............",
              "dent : ............ , ............",
              "chant : ............ , ............",
              ...(estA4
                ? [
                    "lait : ............ , ............",
                    "jour : ............ , ............",
                    "fleur : ............ , ............",
                  ]
                : []),
            ],
            1,
            { taille: 14 }
          ),
        },
        {
          i: "entoure",
          consigne: "Barre l'intrus dans chaque famille.",
          objets: lignes(
            [
              "mer – marin – marée – mardi",
              "patin – patiner – patineur – pâte",
              ...(estA4 ? ["porte – portail – portier – portrait", "lent – lentement – lenteur – lentille"] : []),
            ],
            largeurPage,
            15
          ),
        },
        {
          consigne: "Forme un mot avec le préfixe re- (ou r-) et emploie-le dans une phrase.",
          objets: [
            blocTexte(0, 0, largeurPage, "faire  –  partir  –  lire", { taille: 15 }),
            sey(0, 8, largeurPage, 2),
          ],
        },
        ...(estA4
          ? [
              {
                consigne: "Souligne le radical commun.",
                objets: lignes(["jardin – jardiner – jardinier – jardinage"], largeurPage, 15),
              },
            ]
          : []),
      ],
      note:
        "Corrigé (exemples) : terrain, enterrer ; dentiste, dentifrice ; chanter, chanteur (A4 : laitier, laitage ; " +
        "journée, journal ; fleuriste, fleurir) ; intrus : mardi, pâte (A4 : portrait, lentille ; radical : jardin) ; " +
        "refaire, repartir, relire.",
    },
    {
      id: "fr-cm1-comprendre",
      niveau: "CM1",
      sous: "comprehension",
      titre: "Comprendre un récit",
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
              "Le vieux gardien du phare n'avait plus vu de bateau depuis des semaines. " +
                "Chaque soir, pourtant, il montait les cent vingt marches pour allumer la grande lampe. " +
                "Une nuit de tempête, il aperçut une petite lumière qui clignotait au loin. " +
                "Il saisit sa lampe de poche et répondit trois fois. " +
                "Le lendemain, un pêcheur trempé frappa à sa porte : « Sans votre lumière, je serais perdu. »" +
                (estA4
                  ? " Le gardien sourit. Pour la première fois depuis longtemps, il ne se sentait plus seul."
                  : ""),
              { taille: 13, interligne: 1.4 }
            ),
          ],
        },
        {
          consigne: "Pourquoi le gardien allume-t-il la lampe chaque soir, même sans bateau ?",
          objets: [sey(0, 0, largeurPage, 2)],
        },
        { consigne: "Que signifie la petite lumière qui clignote ?", objets: [sey(0, 0, largeurPage, 1)] },
        { consigne: "Qui frappe à la porte le lendemain ? Pourquoi vient-il ?", objets: [sey(0, 0, largeurPage, 2)] },
        ...(estA4
          ? [
              {
                consigne: "Que ressent le gardien à la fin ? Relève la phrase qui le montre.",
                objets: [sey(0, 0, largeurPage, 2)],
              },
            ]
          : []),
      ],
      note:
        "Réponses attendues : c'est son travail, il est fidèle (un bateau peut arriver à tout moment) ; un bateau en difficulté appelle à l'aide ; un pêcheur, pour le remercier de l'avoir guidé" +
        " ; A4 : il est heureux, il ne se sent plus seul (« il ne se sentait plus seul »).",
    },
    {
      id: "fr-cm1-portrait",
      niveau: "CM1",
      sous: "redaction",
      titre: "Décrire un personnage",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis le portrait.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              "Madame Ortie est une vieille dame aux cheveux blancs comme la neige. " +
                "Ses yeux verts pétillent derrière de petites lunettes rondes. " +
                "Elle porte toujours un tablier à fleurs et des bottes en caoutchouc. " +
                "Elle est un peu bougonne, mais très généreuse : elle donne des légumes de son potager à tous les voisins.",
              { taille: 13, interligne: 1.4 }
            ),
          ],
        },
        {
          consigne: "Relève deux mots qui décrivent son physique et deux mots qui décrivent son caractère.",
          objets: [sey(0, 0, largeurPage, 2)],
        },
        {
          consigne: "À ton tour, décris un personnage inventé : son physique, ses vêtements, son caractère.",
          objets: [sey(0, 0, largeurPage, estA4 ? 12 : 6)],
        },
      ],
      note: "Physique : cheveux blancs, yeux verts, petites lunettes rondes ; caractère : bougonne, généreuse. Critères : trois aspects décrits, adjectifs précis, une comparaison au moins (A4).",
    },
    /* ======================= CM2 ======================= */
    {
      id: "fr-cm2-complements",
      niveau: "CM2",
      sous: "grammaire",
      titre: "Les compléments circonstanciels",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Souligne le complément circonstanciel. Écris s'il indique le lieu, le temps ou la manière.",
          objets: lignes(
            estA4
              ? [
                  "Chaque été, nous partons en Bretagne. ............",
                  "Le chat dort sur le canapé. ............",
                  "Elle parle doucement. ............",
                  "Au lever du soleil, les oiseaux chantent. ............",
                  "Il a rangé sa chambre avec soin. ............",
                  "Les élèves jouent dans la cour. ............",
                ]
              : [
                  "Chaque été, nous partons en Bretagne. ............",
                  "Le chat dort sur le canapé. ............",
                  "Elle parle doucement. ............",
                  "Les élèves jouent dans la cour. ............",
                ],
            largeurPage,
            14
          ),
        },
        {
          consigne: "Enrichis la phrase avec un complément de lieu et un complément de temps.",
          objets: [blocTexte(0, 0, largeurPage, "Le train arrive.", { taille: 15 }), sey(0, 8, largeurPage, 2)],
        },
        ...(estA4
          ? [
              {
                consigne: "Déplace le complément en début de phrase.",
                objets: [
                  blocTexte(0, 0, largeurPage, "Les hirondelles reviennent au printemps.", { taille: 15 }),
                  sey(0, 8, largeurPage, 1),
                ],
              },
            ]
          : []),
      ],
      /** Le corrigé pour l'enseignant (plus complet au format A4). */
      note: ({ a4: estA4 }) =>
        estA4
          ? "Corrigé : chaque été (temps), en Bretagne (lieu) ; sur le canapé (lieu) ; doucement (manière) ; " +
            "au lever du soleil (temps) ; avec soin (manière) ; dans la cour (lieu) ; Au printemps, les hirondelles reviennent."
          : "Corrigé : chaque été (temps), en Bretagne (lieu) ; sur le canapé (lieu) ; doucement (manière) ; dans la cour (lieu).",
    },
    {
      id: "fr-cm2-passe-simple",
      niveau: "CM2",
      sous: "conjugaison",
      titre: "Le passé simple",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // phrases à trous avec le verbe au passé simple (3e personne), et la réponse ; 4 au format A5, 6 au format A4
        const liste = [
          ["Le chevalier ............ (entrer) dans le château.", "entra"],
          ["Les loups ............ (hurler) toute la nuit.", "hurlèrent"],
          ["Soudain, il ............ (finir) son repas.", "finit"],
          ["Ils ............ (être) très surpris.", "furent"],
          ["Elle ............ (avoir) peur.", "eut"],
          ["Le roi ............ (faire) un discours.", "fit"],
        ];
        return {
          blocs: [
            // exercice 1 : conjuguer le verbe dans chaque phrase
            {
              consigne: "Conjugue le verbe au passé simple (3e personne).",
              objets: lignes(
                liste.slice(0, estA4 ? 6 : 4).map(paire => paire[0]),
                largeurPage,
                14
              ),
            },
            // exercice 2 : dans un court récit, entourer les verbes au passé simple (les autres sont à l'imparfait)
            {
              i: "entoure",
              consigne: "Entoure les verbes au passé simple.",
              objets: [
                blocTexte(
                  0,
                  0,
                  largeurPage,
                  "Il marchait depuis une heure quand il aperçut une lueur. Il s'approcha : une cabane se dressait là. Il frappa, mais personne ne répondit.",
                  { taille: 14 }
                ),
              ],
            },
            // format A4 seulement : conjuguer quatre verbes aux 3e personnes, puis écrire la suite d'un récit
            ...(estA4
              ? [
                  {
                    consigne: "Conjugue au passé simple, à la 3e personne du singulier et du pluriel.",
                    objets: colonnes(
                      0,
                      0,
                      largeurPage,
                      [
                        "chanter : il ............ , ils ............",
                        "finir : il ............ , ils ............",
                        "être : il ............ , ils ............",
                        "avoir : il ............ , ils ............",
                      ],
                      1,
                      { taille: 14 }
                    ),
                  },
                  { consigne: "Écris la suite au passé simple (deux phrases).", objets: [sey(0, 0, largeurPage, 3)] },
                ]
              : []),
          ],
          // corrigé dans la note de l'enseignant, avec le repérage des verbes du récit
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 6 : 4)
              .map(paire => paire[1])
              .join(", ") +
            " ; passé simple : aperçut, s'approcha, frappa, répondit (marchait, se dressait : imparfait)" +
            (estA4 ? " ; chanta, chantèrent ; finit, finirent ; fut, furent ; eut, eurent." : "."),
        };
      },
    },
    {
      id: "fr-cm2-participe-etre",
      niveau: "CM2",
      sous: "orthographe",
      titre: "L'accord du participe passé avec être",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = [
          ["Les filles sont (parti) ............ tôt.", "parties"],
          ["Mon frère est (tombé) ............ de vélo.", "tombé"],
          ["Nous sommes (arrivé) ............ hier. (des garçons)", "arrivés"],
          ["La porte est (fermé) ............", "fermée"],
          ["Elles sont (resté) ............ à la maison.", "restées"],
          ["Le gâteau est (cuit) ............", "cuit"],
        ];
        return {
          blocs: [
            {
              consigne: "Accorde le participe passé.",
              objets: lignes(
                liste.slice(0, estA4 ? 6 : 4).map(paire => paire[0]),
                largeurPage,
                14
              ),
            },
            {
              consigne: "Récris la phrase en remplaçant « Paul » par « Léa et Inès ».",
              objets: [
                blocTexte(0, 0, largeurPage, "Paul est allé au cinéma, puis il est rentré chez lui.", { taille: 14 }),
                sey(0, 8, largeurPage, 2),
              ],
            },
            ...(estA4 ? [{ consigne: "Explique la règle avec tes mots.", objets: [sey(0, 0, largeurPage, 2)] }] : []),
          ],
          note:
            "Corrigé : " +
            liste
              .slice(0, estA4 ? 6 : 4)
              .map(paire => paire[1])
              .join(", ") +
            " ; Léa et Inès sont allées au cinéma, puis elles sont rentrées chez elles. Règle : avec être, le participe passé s'accorde en genre et en nombre avec le sujet.",
        };
      },
    },
    {
      id: "fr-cm2-sens-figure",
      niveau: "CM2",
      sous: "vocabulaire",
      titre: "Sens propre et sens figuré",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Écris P (sens propre) ou F (sens figuré).",
          objets: lignes(
            estA4
              ? [
                  "Il a un cœur de pierre. ......",
                  "Cette pierre est lourde. ......",
                  "Elle a la tête dans les nuages. ......",
                  "Les nuages cachent le soleil. ......",
                  "Il pleut des cordes. ......",
                  "Il a noué la corde. ......",
                ]
              : [
                  "Il a un cœur de pierre. ......",
                  "Cette pierre est lourde. ......",
                  "Elle a la tête dans les nuages. ......",
                  "Les nuages cachent le soleil. ......",
                ],
            largeurPage,
            15
          ),
        },
        {
          consigne: "Explique le sens de l'expression.",
          objets: [
            blocTexte(0, 0, largeurPage, "« Avoir un chat dans la gorge »", { taille: 15 }),
            sey(0, 8, largeurPage, 1),
            ...(estA4
              ? [
                  blocTexte(0, 20, largeurPage, "« Donner sa langue au chat »", { taille: 15 }),
                  sey(0, 28, largeurPage, 1),
                ]
              : []),
          ],
        },
        { consigne: "Écris une phrase où « briller » a un sens figuré.", objets: [sey(0, 0, largeurPage, 1)] },
        ...(estA4
          ? [
              {
                consigne: "Écris une phrase où « froid » a un sens propre, puis une où il a un sens figuré.",
                objets: [sey(0, 0, largeurPage, 2)],
              },
            ]
          : []),
      ],
      note:
        "Corrigé : F, P, F, P (A4 : F, P) ; avoir la voix enrouée (A4 : renoncer à trouver la réponse) ; ex. " +
        ": Elle a brillé à l'examen ; A4 : L'eau est froide. / Il est resté froid devant mes excuses.",
    },
    {
      id: "fr-cm2-comprendre",
      niveau: "CM2",
      sous: "comprehension",
      titre: "Lire entre les lignes",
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
              "Margot posa son cartable et regarda la pluie couler sur la vitre. " +
                "Le mot de la maîtresse brûlait dans sa poche. Elle entendit la clé tourner dans la serrure. " +
                "Son père entra, secoua son parapluie et sourit : " +
                "« Alors, cette journée ? » Margot baissa les yeux et sortit lentement la feuille pliée en quatre." +
                (estA4
                  ? " Son père la lut, s'assit à côté d'elle et dit doucement : « On va en parler, d'accord ? » Margot respira enfin."
                  : ""),
              { taille: 13, interligne: 1.4 }
            ),
          ],
        },
        { consigne: "Que ressent Margot au début ? Quels indices le montrent ?", objets: [sey(0, 0, largeurPage, 2)] },
        {
          consigne: "Que contient sans doute « le mot de la maîtresse » ? Justifie.",
          objets: [sey(0, 0, largeurPage, 2)],
        },
        ...(estA4
          ? [
              {
                consigne: "Comment réagit le père ? Que ressent Margot à la fin ?",
                objets: [sey(0, 0, largeurPage, 2)],
              },
              { consigne: "Que veut dire « le mot brûlait dans sa poche » ?", objets: [sey(0, 0, largeurPage, 1)] },
            ]
          : []),
      ],
      note:
        "Réponses attendues : elle est inquiète, gênée (elle regarde la pluie, baisse les yeux, " +
        "sort la feuille lentement) ; un mot sur une bêtise ou un problème à l'école (elle n'ose pas le montrer)" +
        " ; A4 : il est calme et bienveillant, elle est soulagée (« respira enfin ») ; elle pense sans cesse au mot, il la gêne (sens figuré).",
    },
    {
      id: "fr-cm2-souvenir",
      niveau: "CM2",
      sous: "redaction",
      titre: "Raconter un souvenir",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          consigne: "Note tes idées : où, quand, avec qui, ce qui s'est passé, ce que tu as ressenti.",
          objets: [sey(0, 0, largeurPage, estA4 ? 4 : 3)],
        },
        {
          consigne: "Raconte ce souvenir à la première personne, au passé (passé composé et imparfait).",
          objets: [sey(0, 0, largeurPage, estA4 ? 14 : 8)],
        },
        ...(estA4
          ? [
              {
                consigne: "Relis-toi : coche ce que tu as fait.",
                objets: aCocher(
                  [
                    "J'ai dit où et quand cela s'est passé.",
                    "J'ai raconté dans l'ordre.",
                    "J'ai écrit ce que j'ai ressenti.",
                    "J'ai vérifié les accords et la ponctuation.",
                  ],
                  largeurPage
                ),
              },
            ]
          : []),
      ],
      note: "Critères : récit organisé (début, événement, fin), emploi des temps du passé, sentiments exprimés, connecteurs (d'abord, ensuite, soudain, finalement).",
    },
    /* ---------- tableaux de tri et de conjugaison ---------- */
    {
      id: "fr-ce1-genre",
      niveau: "CE1",
      sous: "grammaire",
      titre: "Masculin ou féminin ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // noms à classer : dix au format A4, six au format A5
        const noms = estA4
          ? [
              "le lion",
              "la chaise",
              "un ballon",
              "une fleur",
              "le soleil",
              "la lune",
              "un vélo",
              "une maison",
              "le cartable",
              "la trousse",
            ]
          : ["le lion", "la chaise", "un ballon", "une fleur", "le soleil", "la lune"];
        return [
          // exercice 1 : lire les noms
          {
            i: "lis",
            consigne: "Lis les noms.",
            objets: [blocTexte(0, 0, largeurPage, noms.join("   –   "), { taille: 15, interligne: 1.6 })],
          },
          // exercice 2 : les ranger dans un tableau masculin / féminin (3 lignes en A5, 5 en A4)
          {
            consigne: "Range-les dans le tableau.",
            objets: [
              tab(
                0,
                0,
                largeurPage,
                [["masculin (le, un)", "féminin (la, une)"], ...Array.from({ length: estA4 ? 5 : 3 }, () => ["", ""])],
                { hauteurLigne: 9, taille: 13 }
              ),
            ],
          },
          // exercice 3 : mettre le nom au féminin
          {
            consigne: "Écris le nom au féminin.",
            objets: colonnes(
              0,
              0,
              largeurPage,
              [
                "un ami : une ............",
                "un chien : une ............",
                ...(estA4 ? ["un voisin : une ............", "un cousin : une ............"] : []),
              ],
              2,
              { taille: 14 }
            ),
          },
          // format A4 seulement : écrire le bon article devant des noms
          ...(estA4
            ? [
                {
                  consigne: "Écris le, la, un ou une devant chaque nom.",
                  objets: colonnes(
                    0,
                    0,
                    largeurPage,
                    ["...... arbre", "...... tomate", "...... pantalon", "...... chaussure"],
                    2,
                    {
                      taille: 14,
                    }
                  ),
                },
              ]
            : []),
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : masculin : le lion, un ballon, le soleil" +
        (estA4
          ? ", un vélo, le cartable ; féminin : la chaise, une fleur, la lune, une maison, la trousse ; " +
            "une amie, une chienne, une voisine, une cousine ; un arbre (l'arbre), une ou la tomate, un ou le pantalon, une ou la chaussure."
          : " ; féminin : la chaise, une fleur, la lune ; une amie, une chienne."),
    },
    {
      id: "fr-ce2-verbes-frequents",
      niveau: "CE2",
      sous: "conjugaison",
      titre: "Être, avoir, aller et faire au présent",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // colonnes du tableau : faire s'ajoute au format A4 ; mod donne la forme de « je », écrite d'avance
        const verbes = estA4 ? ["être", "avoir", "aller", "faire"] : ["être", "avoir", "aller"],
          mod = { être: "suis", avoir: "ai", aller: "vais", faire: "fais" };
        return [
          // exercice 1 : tableau de conjugaison dont la première ligne (je) sert d'exemple
          {
            consigne: "Complète le tableau. La première ligne est faite.",
            objets: [
              tab(
                0,
                0,
                largeurPage,
                [
                  ["", ...verbes],
                  ["je (j')", ...verbes.map(verbe => /** @type {Object<string, string>} */ (mod)[verbe])],
                  ...["tu", "il, elle, on", "nous", "vous", "ils, elles"].map(pronom => [
                    pronom,
                    ...verbes.map(() => ""),
                  ]),
                ],
                { titres1: true, largeurPremiereColonne: 1.4, taille: 13, hauteurLigne: 9 }
              ),
            ],
          },
          // exercice 2 : phrases à trous, infinitif entre parenthèses ; trois phrases de plus au format A4
          {
            consigne: "Complète avec le verbe au présent.",
            objets: lignes(
              [
                "Nous ............ (aller) à la piscine.",
                "Ils ............ (avoir) faim.",
                "Tu ............ (être) en retard.",
                ...(estA4
                  ? [
                      "Vous ............ (faire) un gâteau.",
                      "On ............ (aller) au marché.",
                      "Je ............ (faire) mes devoirs.",
                    ]
                  : []),
              ],
              largeurPage,
              15
            ),
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : être : suis, es, est, sommes, êtes, sont ; avoir : ai, as, a, avons, avez, ont ; aller : vais, vas, va, allons, allez, vont" +
        (estA4 ? " ; faire : fais, fais, fait, faisons, faites, font" : "") +
        " ; allons, ont, es" +
        (estA4 ? ", faites, va, fais." : "."),
    },
    {
      id: "fr-cm1-temps",
      niveau: "CM1",
      sous: "conjugaison",
      titre: "Présent, imparfait, futur",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const pronoms = estA4
          ? ["je", "tu", "il, elle, on", "nous", "vous", "ils, elles"]
          : ["je", "nous", "ils, elles"];
        /** Fabrique le tableau de conjugaison d'un verbe. */
        const tableauVerbe = (/** @type {string} */ verbe) =>
          tab(
            0,
            0,
            largeurPage,
            [[verbe, "présent", "imparfait", "futur"], ...pronoms.map(pronom => [pronom, "", "", ""])],
            {
              titres1: true,
              largeurPremiereColonne: 1.3,
              taille: 13,
              hauteurLigne: 9,
            }
          );
        return [
          { consigne: "Conjugue le verbe finir aux trois temps.", objets: [tableauVerbe("finir")] },
          { consigne: "Conjugue le verbe aller aux trois temps.", objets: [tableauVerbe("aller")] },
          ...(estA4
            ? [{ consigne: "Écris une phrase au futur avec le verbe aller.", objets: [sey(0, 0, largeurPage, 2)] }]
            : []),
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : finir : je finis, finissais, finirai ; " +
        (estA4 ? "tu finis, finissais, finiras ; il finit, finissait, finira ; " : "") +
        "nous finissons, finissions, finirons ; " +
        (estA4 ? "vous finissez, finissiez, finirez ; " : "") +
        "ils finissent, finissaient, finiront. Aller : je vais, allais, irai ; " +
        (estA4 ? "tu vas, allais, iras ; il va, allait, ira ; " : "") +
        "nous allons, allions, irons ; " +
        (estA4 ? "vous allez, alliez, irez ; " : "") +
        "ils vont, allaient, iront.",
    },
    {
      id: "fr-cm2-cc-tri",
      niveau: "CM2",
      sous: "grammaire",
      titre: "Classer les compléments circonstanciels",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // compléments à classer : douze au format A4, six au format A5
        const liste = estA4
          ? [
              "dans le jardin",
              "hier soir",
              "avec prudence",
              "au bord de la mer",
              "lentement",
              "en 1789",
              "sous la table",
              "chaque matin",
              "en silence",
              "à Paris",
              "pendant les vacances",
              "avec joie",
            ]
          : ["dans le jardin", "hier soir", "avec prudence", "au bord de la mer", "lentement", "chaque matin"];
        return [
          // exercice 1 : lire les compléments
          {
            i: "lis",
            consigne: "Lis les compléments.",
            objets: [blocTexte(0, 0, largeurPage, liste.join("   –   "), { taille: 14, interligne: 1.6 })],
          },
          // exercice 2 : les ranger dans un tableau lieu / temps / manière
          {
            consigne: "Range-les dans le tableau.",
            objets: [
              tab(
                0,
                0,
                largeurPage,
                [
                  ["lieu (où ?)", "temps (quand ?)", "manière (comment ?)"],
                  ...Array.from({ length: estA4 ? 4 : 2 }, () => ["", "", ""]),
                ],
                { hauteurLigne: 9, taille: 12 }
              ),
            ],
          },
          // exercice 3 : écrire une phrase avec un complément de chaque sorte
          {
            consigne: "Écris une phrase avec un complément de chaque sorte.",
            objets: [sey(0, 0, largeurPage, estA4 ? 3 : 2)],
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : lieu : dans le jardin, au bord de la mer" +
        (estA4 ? ", sous la table, à Paris" : "") +
        " ; temps : hier soir, chaque matin" +
        (estA4 ? ", en 1789, pendant les vacances" : "") +
        " ; manière : avec prudence, lentement" +
        (estA4 ? ", en silence, avec joie." : "."),
    },
    /* ---------- dessins de l'imagier, cases sons, étiquettes, relier ; modèles ---------- */
    {
      id: "fr-gs-syllabes",
      niveau: "GS",
      sous: "code",
      titre: "Compter les syllabes",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const liste = estA4
            ? [
                "chat",
                "lapin",
                "papillon",
                "pomme",
                "tortue",
                "escargot",
                "soleil",
                "banane",
                "robot",
                "poisson",
                "ballon",
                "champignon",
              ]
            : ["chat", "lapin", "papillon", "pomme", "tortue", "escargot"],
          n = estA4 ? 4 : 3;
        return [
          {
            i: "colorie",
            consigne: "Dis le nom du dessin. Colorie une case pour chaque syllabe.",
            objets: dessins(
              liste,
              largeurPage,
              n,
              estA4 ? 26 : 22,
              {},
              (
                /** @type {string} */ k,
                /** @type {number} */ x,
                /** @type {number} */ y,
                /** @type {number} */ pas
              ) => [sons(x + (pas - 31.5) / 2, y, 3)],
              10
            ),
          },
          {
            i: "colorie",
            consigne: "Dessine quelque chose dont le nom a 2 syllabes.",
            objets: [fig(0, 0, largeurPage, estA4 ? 64 : 44)],
          },
        ];
      },
      /** La note pour l'enseignant : le corrigé, et comment compter. */
      note: ({ a4: estA4 }) =>
        "Corrigé : chat 1, lapin 2, papillon 3, pomme 1, tortue 2, escargot 3" +
        (estA4 ? ", soleil 2, banane 2, robot 2, poisson 2, ballon 2, champignon 3." : ".") +
        " Les syllabes se comptent à l'oral : le « e » de la fin ne s'entend pas (« pomme » 1). Si on l'entend dans votre région, comptez-le partout (« pom-me » 2)." +
        " Nommer d'abord les dessins ensemble (un même mot pour tous), frapper les syllabes dans les mains.",
    },
    {
      id: "fr-cp-son-on",
      niveau: "CP",
      sous: "code",
      titre: "Le son [on] : où l'entends-tu ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // nombre de syllabes de chaque mot : c'est le nombre de cases de sa rangée ; le format A5 garde les six premiers mots
        const syllabes = {
            mouton: 2,
            avion: 3,
            pont: 1,
            bonbon: 2,
            lion: 2,
            savon: 2,
            cochon: 2,
            ballon: 2,
            champignon: 3,
            crayon: 2,
            lune: 1,
            poisson: 2,
          },
          liste = estA4 ? Object.keys(syllabes) : ["mouton", "avion", "pont", "bonbon", "lion", "savon"];
        // dessins (à gauche) et mots (à droite) à relier, dans deux ordres différents : aucun mot n'est en face de son dessin
        const motsGauche = estA4
            ? ["mouton", "cochon", "savon", "lion", "avion", "pont"]
            : ["savon", "lion", "pont", "mouton"],
          motsDroite = estA4
            ? ["lion", "pont", "mouton", "avion", "savon", "cochon"]
            : ["pont", "mouton", "savon", "lion"];
        return {
          blocs: [
            // exercice 1 : sous chaque dessin, une case par syllabe ; l'élève coche celle où il entend [on]
            {
              i: "coche",
              consigne: "Dis le nom du dessin. Coche la case de la syllabe où tu entends [on].",
              objets: dessins(
                liste,
                largeurPage,
                estA4 ? 4 : 3,
                estA4 ? 24 : 20,
                {},
                // la rangée de cases est centrée sous son dessin
                (
                  /** @type {string} */ k,
                  /** @type {number} */ x,
                  /** @type {number} */ y,
                  /** @type {number} */ pas
                ) => {
                  const n = /** @type {Record<string, number>} */ (syllabes)[k],
                    w = n * 9 + (n - 1) * 2.25;
                  return [sons(x + (pas - w) / 2, y, n)];
                },
                10
              ),
            },
            // exercice 2 : relier chaque dessin à son mot
            {
              i: "relie",
              consigne: "Lis le mot. Relie-le à son dessin.",
              objets: [
                rel(0, 0, estA4 ? 150 : largeurPage, motsGauche.join(" ; "), motsDroite.join(" ; "), {
                  dessinsAGauche: true,
                  taille: 18,
                  pas: estA4 ? 17 : 14,
                }),
              ],
            },
          ],
          // graphèmes supposés connus, corrigé et lettres muettes sont dans la note de l'enseignant
          note:
            "Graphèmes supposés connus : a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou, on. " +
            "Corrigé (syllabe du son [on]) : mouton 2e, avion 3e, pont 1re, bonbon 1re et 2e, lion 2e, savon 2e" +
            (estA4 ? ", cochon 2e, ballon 2e, champignon 3e, crayon 2e, lune : aucune, poisson 2e." : ".") +
            " Lettre muette : pont (t).",
        };
      },
    },
    {
      id: "fr-cp-son-ou",
      niveau: "CP",
      sous: "code",
      titre: "Le son [ou] : l'entends-tu ?",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // mots à observer : certains contiennent [ou], d'autres non ; huit au format A5, douze au format A4
        const liste = estA4
          ? ["poule", "chat", "roue", "lune", "mouche", "velo", "hibou", "pomme", "mouton", "bouche", "robot", "tortue"]
          : ["poule", "chat", "roue", "lune", "mouche", "velo", "hibou", "pomme"];
        // dessins à gauche, mots à droite (une seule chaîne séparée par « ; », dans un autre ordre)
        const motsGauche = estA4
            ? ["poule", "roue", "mouche", "tortue", "lune", "tomate"]
            : ["poule", "roue", "mouche", "tortue"],
          motsDroite = estA4 ? ["mouche ; lune ; tortue ; tomate ; poule ; roue"] : ["mouche ; tortue ; poule ; roue"];
        return {
          blocs: [
            // exercice 1 : entourer les dessins dont le nom contient [ou]
            {
              i: "entoure",
              consigne: "Dis le nom du dessin. Entoure-le si tu entends [ou].",
              objets: dessins(liste, largeurPage, estA4 ? 6 : 4, estA4 ? 26 : 20),
            },
            // exercice 2 : relier chaque dessin à son mot
            {
              i: "relie",
              consigne: "Relie le dessin à son mot.",
              objets: [
                rel(0, 0, estA4 ? 150 : largeurPage, motsGauche.join(" ; "), motsDroite[0], {
                  dessinsAGauche: true,
                  taille: 18,
                  pas: estA4 ? 15 : 14,
                }),
              ],
            },
            // format A4 seulement : découper des mots et les coller dans l'ordre, dans un cadre, pour écrire une phrase
            ...(estA4
              ? [
                  {
                    i: "decoupe",
                    consigne: "Découpe les mots. Colle-les dans l'ordre pour écrire la phrase.",
                    objets: [
                      blocImage(0, 0, 18, "poule"),
                      etq(24, 3, largeurPage - 24, "mouche ; vu ; La ; une ; poule ; a ; ."),
                    ],
                  },
                  { i: "colle", objets: [fig(0, 0, largeurPage, 16)] },
                ]
              : []),
          ],
          // graphèmes supposés connus, corrigé et lettres muettes sont dans la note de l'enseignant
          note:
            "Graphèmes supposés connus : a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou. Corrigé : [ou] dans poule, roue, mouche, hibou" +
            (estA4
              ? ", mouton, bouche ; pas dans chat, lune, vélo, pomme, robot, tortue. Phrase : « La poule a vu une mouche. »"
              : " ; pas dans chat, lune, vélo, pomme.") +
            " Lettres muettes : poule, roue, mouche, tortue (e final).",
        };
      },
    },
    {
      id: "fr-cp-phrases-etiquettes",
      niveau: "CP",
      sous: "comprehension",
      titre: "Remettre les mots d'une phrase en ordre",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const phrases = [
          ["chat", "dort ; lit ; Le ; sur ; chat ; le ; .", "Le chat dort sur le lit."],
          ["poule", "a ; une ; La ; mouche ; poule ; vu ; .", "La poule a vu une mouche."],
          ["mouton", "sur ; mouton ; Le ; pont ; est ; le ; .", "Le mouton est sur le pont."],
        ].slice(0, estA4 ? 3 : 2);
        return {
          blocs: phrases.flatMap(([dessin, motsMeles], i) => [
            {
              ...(i
                ? {}
                : {
                    i: "decoupe",
                    consigne: "Découpe les mots. Colle-les dans l'ordre : la phrase dit ce que montre le dessin.",
                  }),
              objets: [blocImage(0, 0, 18, dessin), etq(24, 2, largeurPage - 24, motsMeles)],
              gap: 3,
            },
            { i: "colle", objets: [fig(0, 0, largeurPage, 16)] },
          ]),
          note:
            "Graphèmes supposés connus : a, i, o, u, e, é, l, m, r, s, f, ch, v, n, p, t, c, d, ou, on ; mots-outils : " +
            OUTILS +
            ". Corrigé : " +
            phrases.map(phrase => "« " + phrase[2] + " »").join(", ") +
            ". La majuscule et le point aident à trouver le début et la fin. Lettres muettes : chat, dort, lit, pont (t), poule, mouche (e).",
        };
      },
    },
    {
      id: "fr-ce1-categories",
      niveau: "CE1",
      sous: "vocabulaire",
      titre: "Classer les mots : animaux, aliments, objets",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const mots = estA4
            ? "lapin ; pain ; chaise ; vache ; carotte ; ciseaux ; hibou ; fromage ; parapluie ; abeille ; cerise ; lunettes"
            : "lapin ; pain ; chaise ; vache ; carotte ; ciseaux ; hibou ; fromage ; parapluie",
          n = estA4 ? 4 : 3;
        return {
          blocs: [
            {
              i: "decoupe",
              consigne: "Découpe les étiquettes. Colle chaque mot dans la bonne colonne.",
              objets: [etq(0, 0, largeurPage, mots, { taille: 14 })],
            },
            {
              i: "colle",
              objets: [
                tab(
                  0,
                  0,
                  largeurPage,
                  [["Animaux", "Aliments", "Objets"], ...Array.from({ length: n }, () => ["", "", ""])],
                  {
                    hauteurLigne: 13,
                  }
                ),
              ],
            },
            ...(estA4
              ? [
                  {
                    i: "entoure",
                    consigne: "Entoure l'intrus de chaque liste.",
                    objets: [
                      blocTexte(
                        0,
                        0,
                        largeurPage,
                        "chat – chien – pomme – lapin\nbanane – poire – cerise – vélo\ncrayon – livre – cartable – poisson",
                        { taille: 15, interligne: 2 }
                      ),
                    ],
                  },
                ]
              : []),
          ],
          /** La note pour l'enseignant. */
          note: (/** @type {{ a4: boolean }} */ { a4: estA4 }) =>
            "Corrigé : animaux lapin, vache, hibou" +
            (estA4 ? ", abeille" : "") +
            " ; aliments pain, carotte, fromage" +
            (estA4 ? ", cerise" : "") +
            " ; objets chaise, ciseaux, parapluie" +
            (estA4 ? ", lunettes ; intrus : pomme, vélo, poisson." : "."),
        };
      },
    },
    {
      id: "fr-ce2-contraires",
      niveau: "CE2",
      sous: "vocabulaire",
      titre: "Les contraires",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const motsGauche = estA4
            ? "grand ; chaud ; rapide ; lourd ; ouvrir ; propre ; plein ; monter"
            : "grand ; chaud ; rapide ; lourd ; ouvrir ; propre",
          motsDroite = estA4
            ? "vide ; lent ; descendre ; petit ; sale ; fermer ; léger ; froid"
            : "lent ; sale ; petit ; fermer ; froid ; léger";
        return [
          {
            i: "relie",
            consigne: "Relie chaque mot à son contraire.",
            objets: [
              rel(0, 0, estA4 ? 150 : largeurPage, motsGauche, motsDroite, { taille: 16, pas: estA4 ? 12 : 11 }),
            ],
          },
          {
            i: "ecris",
            consigne: "Écris le contraire.",
            objets: colonnes(
              0,
              0,
              largeurPage,
              estA4
                ? [
                    "gentil : ........",
                    "allumer : ........",
                    "jour : ........",
                    "facile : ........",
                    "entrer : ........",
                    "devant : ........",
                  ]
                : ["gentil : ........", "allumer : ........", "jour : ........", "facile : ........"],
              2,
              { taille: 15 }
            ),
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : grand/petit, chaud/froid, rapide/lent, lourd/léger, ouvrir/fermer, propre/sale" +
        (estA4 ? ", plein/vide, monter/descendre" : "") +
        " ; méchant, éteindre, nuit, difficile" +
        (estA4 ? ", sortir, derrière." : "."),
    },
    {
      id: "fr-cm1-prefixes",
      niveau: "CM1",
      sous: "vocabulaire",
      titre: "Les préfixes : le sens des mots",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // mots à gauche et sens à droite, dans un autre ordre : l'élève relie chaque mot à son sens
        const motsGauche = estA4
            ? "refaire ; défaire ; prévoir ; illisible ; incassable ; impoli ; surélever"
            : "refaire ; défaire ; prévoir ; illisible ; incassable",
          motsDroite = estA4
            ? "qu'on ne peut pas casser ; élever plus haut ; voir avant ; faire à nouveau ; qui n'est pas poli ; le contraire de faire ; qu'on ne peut pas lire"
            : "voir avant ; qu'on ne peut pas casser ; faire à nouveau ; qu'on ne peut pas lire ; le contraire de faire";
        return [
          // exercice 1 : relier chaque mot à son sens
          {
            i: "relie",
            consigne: "Relie chaque mot à son sens.",
            objets: [rel(0, 0, largeurPage, motsGauche, motsDroite, { taille: 14, pas: 11 })],
          },
          // exercice 2 : former un mot avec le préfixe puis écrire son sens (quatre lignes en A4, trois en A5)
          {
            i: "ecris",
            consigne: "Forme un mot avec le préfixe, puis écris son sens.",
            objets: [
              blocTexte(
                0,
                0,
                largeurPage,
                (estA4
                  ? [
                      "re + venir = ............ : ......................",
                      "dé + coller = ............ : ......................",
                      "im + possible = ............ : ......................",
                      "pré + chauffer = ............ : ......................",
                    ]
                  : [
                      "re + venir = ............ : ......................",
                      "dé + coller = ............ : ......................",
                      "im + possible = ............ : ......................",
                    ]
                ).join("\n"),
                { taille: 14, interligne: 2 }
              ),
            ],
          },
        ];
      },
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : refaire, faire à nouveau ; défaire, le contraire de faire ; prévoir, voir avant ; illisible, qu'on ne peut pas lire ; incassable, qu'on ne peut pas casser" +
        (estA4 ? " ; impoli, qui n'est pas poli ; surélever, élever plus haut" : "") +
        ". revenir (venir à nouveau), décoller (le contraire de coller), impossible (qui n'est pas possible)" +
        (estA4 ? ", préchauffer (chauffer avant)." : "."),
    },
    {
      id: "fr-modele-dessin-phrase",
      niveaux: ["CP", "CE1"],
      sous: "redaction",
      titre: "Modèle : je dessine, j'écris ma phrase",
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        { i: "colorie", consigne: "Je dessine.", objets: [fig(0, 0, largeurPage, estA4 ? 120 : 76)] },
        { i: "ecris", consigne: "J'écris ma phrase.", objets: [sey(0, 0, largeurPage, estA4 ? 5 : 3, [], 3)] },
      ],
      note: "Modèle à compléter : changer la consigne (le thème du dessin, la phrase attendue). Seyès agrandi (3 mm) pour le CP et le début du CE1.",
    },
    {
      id: "fr-modele-lecture",
      niveaux: ["CE1", "CE2", "CM1", "CM2"],
      sous: "comprehension",
      titre: "Modèle : ma fiche de lecture",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Mon livre",
          objets: [
            blocReponse(0, 0, largeurPage, "Titre :"),
            blocReponse(0, 10, largeurPage, "Auteur ou autrice :"),
            ...(estA4 ? [blocReponse(0, 20, largeurPage, "Illustrateur ou illustratrice :")] : []),
          ],
        },
        {
          i: "colorie",
          consigne: "Je dessine mon passage préféré.",
          objets: [fig(0, 0, largeurPage, estA4 ? 76 : 48)],
        },
        {
          i: "ecris",
          consigne: estA4 ? "Les personnages, ce qui se passe, ce que j'en pense." : "Ce que j'en pense.",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 6 : 3, esp: 10 })],
        },
        {
          i: "etoile",
          consigne: "Ma note : je colorie les étoiles.",
          objets: [0, 1, 2, 3, 4].map(indice => ico(indice * 12, 0, "etoile", 9)),
        },
      ],
      note: "Modèle à photocopier pour chaque livre lu ; le titre et l'auteur se recopient depuis la couverture.",
    },
  ]);
}

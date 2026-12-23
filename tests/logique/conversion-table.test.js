// couvre: coeur/noms-des-formats.js
/* La table des noms (coeur/noms-des-formats.js) sur de vraies données : chaque forme ajoutée ou corrigée par
   l'inventaire des écritures du 4 décembre 2026 relit une donnée écrite avec les anciens noms courts, la rend avec les
   noms entiers, sans rien perdre (mêmes valeurs, même nombre de propriétés), et une seconde lecture ne change plus rien.
   Chaque source d'une forme doit trouver au moins un objet : un chemin qui ne mène à rien ne convertirait rien.
   Les formes sont activées dans une COPIE de la table (date « applique » posée ici) : la vraie table n'est pas touchée.
   Les données anciennes s'écrivent en texte JSON, comme dans leur fichier ; la séance de rituels et les séries gardées
   ont été fabriquées par RitSeances.donnees() et RitMemo.verrouiller() dans le bac à sable (puis réduites), les autres
   recopient ce qu'écrit le code (prep.* : A4.ecrire ; edt.alertes : journee/edt-excel.js ; plan : « Fichier du plan »). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { NOMS_DES_FORMATS } from "../../src/coeur/noms-des-formats.js";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";
import { Plan } from "../../src/preparer/plan-de-classe.js";

const PREFS = String.raw`{
 "prep": {
          "compteurs": {
                        "crans": 20,
                        "l1": "Lecture flash",
                        "l2": "Période 2",
                        "couleur": true,
                        "forme": "barre",
                        "format": "v4",
                        "nb": 4,
                        "prenom": true,
                        "chiffres": "auto",
                        "paliers": [
                                    {"l": 25, "c": "#e74c3c", "nom": ""},
                                    {"l": 50, "c": "#f39c12", "nom": ""},
                                    {"l": 100, "c": "#2a8f51", "nom": "Bravo"}
                                   ]
                       },
          "horloges": {
                       "sens": "mixte",
                       "moment": "matin",
                       "min": {"h": true, "demi": true, "quart": false, "cinq": false, "une": false},
                       "taille": "moyenne",
                       "nb": 2,
                       "cH": "#d23b3b",
                       "cM": "#2f6fd6",
                       "chiffres": true,
                       "heures": [{"h": 8, "m": 30, "s": "lire"}, {"h": 3, "m": 0, "s": "regler"}]
                      },
          "graphisme": {
                        "lignage": "seyes3",
                        "format": "fiche",
                        "zones": false,
                        "titre": "Graphisme",
                        "frises": [
                                   {
                                    "motif": "ponts",
                                    "motif2": "",
                                    "h": 2,
                                    "mode": "repasser",
                                    "depart": 2,
                                    "c": "#2f6fd6",
                                    "plein": false
                                   }
                                  ]
                       },
          "cartes": {
                     "fond": "france-regions",
                     "continent": "afrique",
                     "mode": "legendee",
                     "orient": "portrait",
                     "nomsDep": "codes",
                     "couches": {"zones": true, "villesNiv": 1},
                     "reperes": [{"n": "École", "lo": 6.176, "la": 49.119}]
                    },
          "conjug": {
                     "verbes": ["être", "chanter"],
                     "temps": ["present", "futur"],
                     "pers": [0, 2, 3],
                     "exos": {"completer": 2, "tableau": 1, "transformer": 1, "identifier": 1},
                     "sujets": "mixte",
                     "marqueurs": true,
                     "police": "script",
                     "tirage": {
                                "completer": [
                                              {
                                               "v": "chanter",
                                               "t": "present",
                                               "s": {"p": 0, "g": "?", "t": "je"}
                                              },
                                              {"v": "être", "t": "futur", "s": {"p": 2, "g": "f", "t": "Léa"}}
                                             ],
                                "tableau": [{"v": "être", "t": "present"}],
                                "transformer": [
                                                {
                                                 "v": "chanter",
                                                 "ta": "present",
                                                 "tb": "present",
                                                 "s": {"p": 3, "g": "?", "t": "nous"},
                                                 "s2": {"p": 1, "g": "?", "t": "tu"}
                                                }
                                               ],
                                "identifier": [{"v": "être", "t": "futur", "s": {"p": 5, "g": "m", "t": "ils"}}]
                               }
                    }
         },
 "modeleEcriture": {
                    "lignage": 3,
                    "n": 2,
                    "lignes": [{"t": "Le chat.", "c": "noir"}, {"t": "", "c": "gris"}],
                    "orient": "portrait",
                    "cols": 1,
                    "nb": 6,
                    "bordure": true
                   },
 "modelesEcritureSauves": [
                           {
                            "nom": "Chat",
                            "m": {"lignage": 3, "n": 1, "lignes": [{"t": "Le chat.", "c": "noir"}], "nb": 0}
                           }
                          ],
 "docZoom": {
             "documents/fiche.pdf": {"mode": "libre", "z": 1.25},
             "documents/plan.pdf": {"mode": "largeur", "z": 0.9}
            },
 "numeration": {
                "rang": "c",
                "chiffres": "d",
                "hb": "d",
                "gd": "u",
                "niveau": "CE1",
                "mode": "chiffres",
                "ent": {"CE1": 4},
                "dec": {},
                "cl": {"CE1": true}
               },
 "profils": {
             "actif": "CP",
             "CP": {
                    "numeration": {"rang": "d", "hb": "d", "gd": "u", "cl": {"CP": false}},
                    "flash": {"min": 0, "max": 20},
                    "pb": {"max": 20, "cats": ["pt"]},
                    "verifier": true
                   }
            },
 "tableau": {
             "type": "ops",
             "ops": {
                     "op": "add",
                     "a": "478",
                     "b": "356",
                     "ca": 3,
                     "cb": 2,
                     "sel": 1,
                     "liste": [
                               {"op": "add", "a": "478", "b": "356", "prec": 0, "posees": true},
                               {"op": "mul", "a": "23", "b": "4", "prec": 0, "posees": true}
                              ]
                    },
             "manipuler": {
                           "boites": {
                                      "n": 1,
                                      "forme": "ligne",
                                      "couleurs": [0],
                                      "cases": [],
                                      "libres": [{"x": 0.2, "y": 0.4, "c": 1}],
                                      "voir": false
                                     },
                           "balance": {"g": [3, 5], "d": [8], "cale": false, "voir": true},
                           "triangle": {"ops": "add", "v": [3, null, 7], "r": 1, "f": 0, "autre": ""},
                           "reglettes": {"r": [{"k": 1, "v": 5, "x": 0, "y": 0}], "gamme": 10, "nb": true}
                          }
            },
 "manipuler": {
               "boites": {
                          "n": 2,
                          "forme": "ligne",
                          "couleurs": [0, 1],
                          "cases": [],
                          "libres": [{"x": 0.5, "y": 0.5, "c": 0}],
                          "voir": false
                         },
               "balance": {"g": [2], "d": [2], "cale": true, "voir": true},
               "triangle": {"ops": "mul", "v": [2, 3, null], "r": 0, "f": 1, "autre": ""},
               "reglettes": {
                             "r": [{"k": 1, "v": 3, "x": 2, "y": 1}, {"k": 2, "v": 10, "x": 0, "y": 0}],
                             "gamme": 10,
                             "nb": false
                            }
              },
 "rituels": {
             "onglet": "flash",
             "flash": {"min": 0, "max": 10, "reps": ["de", "doigts", "boite", "collection"], "duree": 2},
             "sonsVus": ["a", "i", "y", "o"],
             "motsOutils": "et, est, un",
             "verifier": true,
             "niveau": "CP",
             "progression": {"CP": {"periodeFixe": true, "periode": 2}},
             "verrous": {
                         "[\"calcul\",\"CP\",\"attendu\",\"2|entrainer|complements10|2,5,10|\"]": {
                                                                                                   "data": {
                                                                                                            "nom": "Compléter à 10",
                                                                                                            "cartes": [
                                                                                                                       {
                                                                                                                        "q": "7 + … = 10",
                                                                                                                        "r": 3,
                                                                                                                        "e": "7 + 3 = 10",
                                                                                                                        "trou": true,
                                                                                                                        "objectif": "complements10"
                                                                                                                       },
                                                                                                                       {
                                                                                                                        "q": "9 + … = 10",
                                                                                                                        "r": 1,
                                                                                                                        "e": "9 + 1 = 10",
                                                                                                                        "trou": true,
                                                                                                                        "objectif": "complements10"
                                                                                                                       }
                                                                                                                      ],
                                                                                                            "ex": {
                                                                                                                   "q": "8 + … = 10",
                                                                                                                   "r": 2,
                                                                                                                   "e": "8 + 2 = 10",
                                                                                                                   "trou": true
                                                                                                                  },
                                                                                                            "jusqua": 10,
                                                                                                            "limite": null
                                                                                                           },
                                                                                                   "niveau": "CP",
                                                                                                   "palier": "attendu",
                                                                                                   "le": "2026-11-05"
                                                                                                  },
                         "[\"fluence\",\"CP\",\"attendu\",\"2||addition|2,5,10|\"]": {
                                                                                      "data": [
                                                                                               {
                                                                                                "q": "6 + <i class='rituelEquationTrou'>…</i> = 14",
                                                                                                "r": "6 + <b>8</b> = 14"
                                                                                               },
                                                                                               {
                                                                                                "q": "<i class='rituelEquationTrou'>…</i> + 9 = 16",
                                                                                                "r": "<b>7</b> + 9 = 16"
                                                                                               }
                                                                                              ],
                                                                                      "niveau": "CP",
                                                                                      "palier": "attendu",
                                                                                      "le": "2026-11-05"
                                                                                     },
                         "[\"nombre\",\"CP\",\"attendu\",\"2||||\"]": {
                                                                       "data": {"n": 2, "nd": 0},
                                                                       "niveau": "CP",
                                                                       "palier": "attendu",
                                                                       "le": "2026-11-05"
                                                                      },
                         "[\"fleur\",\"CP\",\"attendu\",\"2||||\"]": {
                                                                      "data": {"n": 2, "nd": 0},
                                                                      "niveau": "CP",
                                                                      "palier": "attendu",
                                                                      "le": "2026-11-05"
                                                                     },
                         "[\"pb\",\"CP\",\"attendu\",\"2|entrainer|partie||\"]": {
                                                                                  "data": {
                                                                                           "txt": "Sami a <b class=\"problemeNombreGras\">3</b> billes en tout. <b class=\"problemeNombreGras\">1</b> est dans sa boîte, les autres sont dans sa poche. Combien de billes sont dans sa poche ?",
                                                                                           "rep": "2 billes sont dans sa poche.",
                                                                                           "calc": [
                                                                                                    "1 + ? = 3",
                                                                                                    "3 − 1 = ?"
                                                                                                   ],
                                                                                           "res": 2,
                                                                                           "sch": [
                                                                                                   {
                                                                                                    "k": "pt",
                                                                                                    "tout": {
                                                                                                             "v": 3
                                                                                                            },
                                                                                                    "parties": [
                                                                                                                {
                                                                                                                 "v": 1
                                                                                                                },
                                                                                                                {
                                                                                                                 "v": 2,
                                                                                                                 "q": true
                                                                                                                }
                                                                                                               ]
                                                                                                   }
                                                                                                  ],
                                                                                           "qte": [[3, "🔵"]],
                                                                                           "reg": "La partie trouvée est-elle plus petite que 3 ? Elle doit l'être.",
                                                                                           "e": "🔵",
                                                                                           "t": "partie",
                                                                                           "cat": "pt",
                                                                                           "objectif": "partie"
                                                                                          },
                                                                                  "niveau": "CP",
                                                                                  "palier": "attendu",
                                                                                  "le": "2026-11-05"
                                                                                 },
                         "[\"lecture\",\"CP\",\"attendu\",\"\"]": {
                                                                   "data": {"l": ["un", "il y a", "est", "les"]},
                                                                   "niveau": "CP",
                                                                   "palier": "attendu",
                                                                   "le": "2026-11-05"
                                                                  },
                         "[\"pb\",\"CE1\",\"attendu\",\"3|entrainer|compEcart||\"]": {
                                                                                      "data": {
                                                                                               "txt": "Léa a <b class=\"problemeNombreGras\">4</b> billes. Noé a <b class=\"problemeNombreGras\">9</b> billes. Combien de billes Noé a de plus que Léa ?",
                                                                                               "rep": "Noé a 5 billes de plus que Léa.",
                                                                                               "calc": [
                                                                                                        "4 + ? = 9",
                                                                                                        "9 − 4 = ?"
                                                                                                       ],
                                                                                               "res": 5,
                                                                                               "sch": [
                                                                                                       {
                                                                                                        "k": "comp",
                                                                                                        "l": [
                                                                                                              {
                                                                                                               "n": "Léa",
                                                                                                               "v": 4
                                                                                                              },
                                                                                                              {
                                                                                                               "n": "Noé",
                                                                                                               "v": 9
                                                                                                              }
                                                                                                             ],
                                                                                                        "ecart": {
                                                                                                                  "v": 5,
                                                                                                                  "q": true
                                                                                                                 }
                                                                                                       }
                                                                                                      ],
                                                                                               "qte": [
                                                                                                       [4, "🔵"],
                                                                                                       [9, "🔵"]
                                                                                                      ],
                                                                                               "reg": "L'écart est-il plus petit que 9 ?",
                                                                                               "e": "🔵",
                                                                                               "t": "compEcart",
                                                                                               "cat": "comp",
                                                                                               "objectif": "compEcart"
                                                                                              },
                                                                                      "niveau": "CE1",
                                                                                      "palier": "attendu",
                                                                                      "le": "2026-11-05"
                                                                                     },
                         "[\"pb\",\"CE1\",\"attendu\",\"3|entrainer|groupement||\"]": {
                                                                                       "data": {
                                                                                                "txt": "Le maître range <b class=\"problemeNombreGras\">12</b> billes dans des boîtes.",
                                                                                                "rep": "Il remplit 3 boîtes.",
                                                                                                "calc": [
                                                                                                         "4 + 4 + … = 12",
                                                                                                         "? fois 4 = 12"
                                                                                                        ],
                                                                                                "res": 3,
                                                                                                "sch": [
                                                                                                        {
                                                                                                         "k": "mult",
                                                                                                         "n": 3,
                                                                                                         "part": {
                                                                                                                  "v": 4
                                                                                                                 },
                                                                                                         "tout": {
                                                                                                                  "v": 12
                                                                                                                 },
                                                                                                         "nq": true
                                                                                                        }
                                                                                                       ],
                                                                                                "qte": [
                                                                                                        [
                                                                                                         12,
                                                                                                         "🔵"
                                                                                                        ]
                                                                                                       ],
                                                                                                "reg": "3 boîtes de 4, est-ce bien 12 billes ?",
                                                                                                "e": "🔵",
                                                                                                "t": "groupement",
                                                                                                "cat": "mult",
                                                                                                "objectif": "groupement"
                                                                                               },
                                                                                       "niveau": "CE1",
                                                                                       "palier": "attendu",
                                                                                       "le": "2026-11-05"
                                                                                      },
                         "[\"pb\",\"CP\",\"attendu\",\"2|entrainer|ajout||\"]": {
                                                                                 "data": {
                                                                                          "txt": "Lou a <b class=\"problemeNombreGras\">5</b> images.",
                                                                                          "rep": "Lou a maintenant 8 images.",
                                                                                          "calc": ["5 + 3 = ?"],
                                                                                          "res": 8,
                                                                                          "sch": [
                                                                                                  {
                                                                                                   "k": "pt",
                                                                                                   "tout": {
                                                                                                            "v": 8,
                                                                                                            "q": true
                                                                                                           },
                                                                                                   "parties": [
                                                                                                               {
                                                                                                                "v": 5,
                                                                                                                "l": "au début"
                                                                                                               },
                                                                                                               {
                                                                                                                "v": 3,
                                                                                                                "l": "gagnées"
                                                                                                               }
                                                                                                              ]
                                                                                                  }
                                                                                                 ],
                                                                                          "qte": [
                                                                                                  [5, "🖼️"],
                                                                                                  [3, "🖼️"]
                                                                                                 ],
                                                                                          "reg": "Lou a-t-elle plus d'images qu'au début ?",
                                                                                          "e": "🖼️",
                                                                                          "t": "ajout",
                                                                                          "cat": "transfo",
                                                                                          "objectif": "ajout"
                                                                                         },
                                                                                 "niveau": "CP",
                                                                                 "palier": "attendu",
                                                                                 "le": "2026-11-05"
                                                                                }
                        },
             "pb": {
                    "cats": ["pt", "transfo"],
                    "max": 12,
                    "prenoms": true,
                    "dessins": false,
                    "etiquette": true,
                    "illustrer": false
                   }
            }
}`;
const SEANCE_RITUELS = String.raw`{
 "format": "ma-classe-rituels",
 "version": 1,
 "date": "2026-11-05T09:20:00.018Z",
 "niveau": "CP",
 "cfg": {"mode": "entrainer", "objectifs": {}, "tables": [2, 5, 10], "periodeFixe": true, "periode": 2},
 "reglages": {
              "onglet": "flash",
              "flash": {"min": 0, "max": 10, "reps": ["de", "doigts", "boite", "collection"], "duree": 2},
              "verifier": true,
              "sonsVus": ["a", "i", "y", "o"],
              "motsOutils": "et, est, un"
             },
 "visibles": ["calcul", "flash", "nombre", "lecture", "mot", "pb"],
 "series": {
            "calcul": {
                       "nom": "Compléter à 10",
                       "cartes": [
                                  {
                                   "q": "7 + … = 10",
                                   "r": 3,
                                   "e": "7 + 3 = 10",
                                   "trou": true,
                                   "objectif": "complements10"
                                  },
                                  {
                                   "q": "9 + … = 10",
                                   "r": 1,
                                   "e": "9 + 1 = 10",
                                   "trou": true,
                                   "objectif": "complements10"
                                  }
                                 ],
                       "ex": {"q": "8 + … = 10", "r": 2, "e": "8 + 2 = 10", "trou": true},
                       "jusqua": 10,
                       "limite": null
                      },
            "fluence": [
                        {"q": "6 + <i class='rituelEquationTrou'>…</i> = 14", "r": "6 + <b>8</b> = 14"},
                        {"q": "<i class='rituelEquationTrou'>…</i> + 9 = 16", "r": "<b>7</b> + 9 = 16"}
                       ],
            "nombre": {"n": 2, "nd": 0},
            "fleur": {"n": 2, "nd": 0},
            "pb": {
                   "txt": "Sami a <b class=\"problemeNombreGras\">3</b> billes en tout. <b class=\"problemeNombreGras\">1</b> est dans sa boîte, les autres sont dans sa poche. Combien de billes sont dans sa poche ?",
                   "rep": "2 billes sont dans sa poche.",
                   "calc": ["1 + ? = 3", "3 − 1 = ?"],
                   "res": 2,
                   "sch": [{"k": "pt", "tout": {"v": 3}, "parties": [{"v": 1}, {"v": 2, "q": true}]}],
                   "qte": [[3, "🔵"]],
                   "reg": "La partie trouvée est-elle plus petite que 3 ? Elle doit l'être.",
                   "e": "🔵",
                   "t": "partie",
                   "cat": "pt",
                   "objectif": "partie"
                  },
            "lecture": {"l": ["un", "il y a", "est", "les"]}
           },
 "locks": {
           "calcul": {
                      "data": {
                               "nom": "Compléter à 10",
                               "cartes": [
                                          {
                                           "q": "7 + … = 10",
                                           "r": 3,
                                           "e": "7 + 3 = 10",
                                           "trou": true,
                                           "objectif": "complements10"
                                          },
                                          {
                                           "q": "9 + … = 10",
                                           "r": 1,
                                           "e": "9 + 1 = 10",
                                           "trou": true,
                                           "objectif": "complements10"
                                          }
                                         ],
                               "ex": {"q": "8 + … = 10", "r": 2, "e": "8 + 2 = 10", "trou": true},
                               "jusqua": 10,
                               "limite": null
                              },
                      "niveau": "CP",
                      "palier": "attendu",
                      "le": "2026-11-05"
                     },
           "fluence": {
                       "data": [
                                {"q": "6 + <i class='rituelEquationTrou'>…</i> = 14", "r": "6 + <b>8</b> = 14"},
                                {"q": "<i class='rituelEquationTrou'>…</i> + 9 = 16", "r": "<b>7</b> + 9 = 16"}
                               ],
                       "niveau": "CP",
                       "palier": "attendu",
                       "le": "2026-11-05"
                      },
           "nombre": {"data": {"n": 2, "nd": 0}, "niveau": "CP", "palier": "attendu", "le": "2026-11-05"},
           "fleur": {"data": {"n": 2, "nd": 0}, "niveau": "CP", "palier": "attendu", "le": "2026-11-05"},
           "pb": {
                  "data": {
                           "txt": "Léa a <b class=\"problemeNombreGras\">4</b> billes. Noé a <b class=\"problemeNombreGras\">9</b> billes. Combien de billes Noé a de plus que Léa ?",
                           "rep": "Noé a 5 billes de plus que Léa.",
                           "calc": ["4 + ? = 9", "9 − 4 = ?"],
                           "res": 5,
                           "sch": [
                                   {
                                    "k": "comp",
                                    "l": [{"n": "Léa", "v": 4}, {"n": "Noé", "v": 9}],
                                    "ecart": {"v": 5, "q": true}
                                   }
                                  ],
                           "qte": [[4, "🔵"], [9, "🔵"]],
                           "reg": "L'écart est-il plus petit que 9 ?",
                           "e": "🔵",
                           "t": "compEcart",
                           "cat": "comp",
                           "objectif": "compEcart"
                          },
                  "niveau": "CP",
                  "palier": "attendu",
                  "le": "2026-11-05"
                 },
           "lecture": {
                       "data": {"l": ["un", "il y a", "est", "les"]},
                       "niveau": "CP",
                       "palier": "attendu",
                       "le": "2026-11-05"
                      }
          },
 "flash": {
           "n": 5,
           "rep": "de",
           "phase": "montre",
           "nb": 1,
           "serie": [{"n": 6, "rep": "de"}, {"n": 8, "rep": "boite"}, {"n": 4, "rep": "collection"}],
           "k": 0
          },
 "mot": {"mot": "", "phrase": ""},
 "ui": {
        "onglet": "flash",
        "cartes": null,
        "fleur": {"vus": [], "ordre": []},
        "pb": {"phase": 0, "aides": {}},
        "lecture": {"i": -1, "phase": "vide"}
       }
}`;
const SEANCE_TABLEAU = String.raw`{
 "version": 1,
 "type": "ops",
 "date": "2026-11-05T09:00:00.000Z",
 "prefs": {
           "type": "ops",
           "ops": {
                   "op": "sub",
                   "a": "52",
                   "b": "17",
                   "ca": 2,
                   "cb": 2,
                   "liste": [{"op": "cas", "a": "52", "b": "17", "prec": 0}]
                  },
           "manipuler": {
                         "balance": {"g": [1], "d": [1]},
                         "triangle": {"v": [1, 2, 3], "r": 0, "f": 0},
                         "reglettes": {"r": [{"k": 4, "v": 2, "x": 1, "y": 1}], "nb": true},
                         "boites": {"libres": [{"x": 0.1, "y": 0.9, "c": 2}]}
                        }
          },
 "cases": [],
 "bande": [],
 "dessin": null
}`;
const PLAN = String.raw`{
 "maClassePlan": 1,
 "plan": {
          "id": "p1",
          "nom": "Plan de rentrée",
          "salle": {"l": 1200, "p": 800},
          "meubles": [
                      {"id": "m1", "type": "double", "x": 100, "y": 120, "r": 90, "places": ["Alice", null]},
                      {"id": "m2", "type": "tableau", "x": 450, "y": 12, "r": 0, "places": []}
                     ],
          "regles": [
                     {"type": "separer", "a": "Alice", "b": "Bruno", "force": "obligatoire"},
                     {"type": "fixe", "a": "Alice", "m": "m1", "i": 1, "force": "souhaitee"}
                    ],
          "gauchers": ["Alice"],
          "police": "script",
          "maj": "2026-11-05T09:00:00.000Z"
         }
}`;
const PLANS = String.raw`{
 "plans": [
           {
            "id": "p1",
            "nom": "Plan de rentrée",
            "salle": {"l": 1200, "p": 800},
            "meubles": [
                        {"id": "m1", "type": "double", "x": 100, "y": 120, "r": 90, "places": ["Alice", null]},
                        {"id": "m2", "type": "tableau", "x": 450, "y": 12, "r": 0, "places": []}
                       ],
            "regles": [
                       {"type": "separer", "a": "Alice", "b": "Bruno", "force": "obligatoire"},
                       {"type": "fixe", "a": "Alice", "m": "m1", "i": 1, "force": "souhaitee"}
                      ],
            "gauchers": ["Alice"],
            "police": "script",
            "maj": "2026-11-05T09:00:00.000Z"
           }
          ],
 "courant": "p1",
 "voisins": {}
}`;
const EDT = String.raw`{
 "version": 2,
 "source": "xlsx",
 "jours": {
           "lundi": [
                     {
                      "id": "c1a2b3c4d",
                      "debut": "08:30",
                      "fin": "09:15",
                      "titre": "Lecture",
                      "type": "francais",
                      "icone": "livre",
                      "b": {"titre": "Écriture", "type": "francais", "icone": "crayon"}
                     }
                    ],
           "mardi": [
                     {
                      "id": "c2a2b3c4d",
                      "debut": "08:30",
                      "fin": "09:15",
                      "titre": "Maths",
                      "type": "maths",
                      "icone": "nombres"
                     }
                    ]
          },
 "variantes": [
               {
                "id": "v1",
                "nom": "Piscine",
                "du": "2026-11-02",
                "au": "2026-12-18",
                "jour": "jeudi",
                "portee": "creneaux",
                "creneaux": [
                             {
                              "id": "c3",
                              "debut": "10:00",
                              "fin": "11:00",
                              "titre": "Piscine",
                              "type": "eps",
                              "icone": "eau",
                              "b": {"titre": "Jeux", "type": "eps"}
                             }
                            ]
               }
              ],
 "alertes": [
             {"f": "Semaine type", "n": 12, "m": "icône inconnue « fusée »"},
             {"f": "Variantes", "n": 3, "m": "la date « Au » est avant la date « Du »"}
            ],
 "alternance": {"actif": true, "debut": "2026-09-01"}
}`;
const JOURNEES = String.raw`{
 "jours": {
           "2026-11-09": {
                          "plan": [
                                   {
                                    "id": "c1a2b3c4d",
                                    "debut": "08:30",
                                    "fin": "09:15",
                                    "titre": "Écriture",
                                    "type": "francais",
                                    "icone": "crayon",
                                    "ab": "B",
                                    "contenu": "Les lettres rondes"
                                   }
                                  ],
                          "source": "edt",
                          "maj": "2026-11-06T17:00:00.000Z"
                         }
          },
 "imports": {},
 "bilans": {}
}`;
const STRUCTURE = String.raw`{
 "scenarios": [
               {
                "id": "s1",
                "nom": "Rentrée",
                "seuil": 26,
                "niveaux": [{"n": "CP", "eff": 23}, {"n": "CE1", "eff": 25}],
                "classes": [
                            {"id": "k1", "nom": "CP A", "ens": "Camille", "rep": {"CP": 23}},
                            {"id": "k2", "nom": "CE1", "ens": "", "rep": {"CE1": 25}}
                           ],
                "maj": "2026-11-05T09:00:00.000Z"
               }
              ],
 "courant": "s1"
}`;
const RAPPELS = String.raw`{
 "liste": [
           {
            "id": "r1",
            "type": "note",
            "titre": "Courses",
            "items": [{"t": "Colle", "ok": false}, {"t": "Feutres", "ok": true}],
            "couleur": "jaune"
           }
          ]
}`;

/** Une copie de la table où les formes nommées sont appliquées (les autres gardent leur état ; celle de la séance des
 *  rituels, qui l'est déjà, ne l'est plus). */
function tableAvec(noms) {
  const table = { ...NOMS_DES_FORMATS, seanceRituels: { ...NOMS_DES_FORMATS.seanceRituels, applique: undefined } };
  for (const nom of noms) table[nom] = { ...NOMS_DES_FORMATS[nom], applique: "2026-12-31" };
  return table;
}
/** Les valeurs simples d'une donnée (textes, nombres, vrai, faux, rien) et le nombre de propriétés de chaque objet,
 *  rangés : deux données qui ne diffèrent que par des noms de propriétés ont les mêmes. La marque est mise de côté. */
function contenu(valeur) {
  const releve = [];
  // chaque valeur simple est notée telle quelle, chaque objet par son nombre de propriétés, puis on descend dedans
  const parcourir = morceau => {
    if (Array.isArray(morceau)) morceau.forEach(parcourir);
    else if (morceau && typeof morceau === "object") {
      const cles = Object.keys(morceau).filter(cle => cle !== ConversionNoms.MARQUE);
      releve.push("objet de " + cles.length);
      cles.forEach(cle => parcourir(morceau[cle]));
    } else releve.push(JSON.stringify(morceau));
  };
  parcourir(valeur);
  return releve.sort();
}
/** Pour chaque forme et chaque source, vrai si un chemin a trouvé un objet qui porte maintenant un nom nouveau. */
const trouvees = new Map();
/** Convertit une donnée ancienne avec les formes nommées, puis contrôle : rien de perdu, plus aucun ancien nom aux
 *  endroits visés, chaque forme trouvée, idempotente. @returns {*} la donnée convertie */
function controler(source, texte, noms) {
  const table = tableAvec(noms),
    ancienne = JSON.parse(texte),
    { valeur, change } = ConversionNoms.convertir(source, ancienne, table);
  vrai(change, source + " : quelque chose a changé");
  egal(contenu(valeur), contenu(ancienne), source + " : rien de perdu");
  for (const nom of noms) {
    const forme = table[nom];
    for (const chemin of forme.sources[source] || [])
      for (const objet of ConversionNoms.cibles(valeur, chemin)) {
        if (forme.quand && !Object.entries(forme.quand).every(([cle, attendu]) => objet[cle] === attendu)) continue;
        const restes = Object.values(forme.autrefois).filter(ancien => Object.hasOwn(objet, ancien));
        egal(restes, [], `${nom} : ancien nom resté à « ${chemin} »`);
        if (Object.keys(forme.autrefois).some(nouveau => Object.hasOwn(objet, nouveau)))
          trouvees.set(nom + " " + source, true);
      }
  }
  const encore = ConversionNoms.convertir(source, valeur, table);
  egal([encore.change, encore.valeur], [false, valeur], source + " : idempotente");
  return valeur;
}

const PREPARER = [
  "reglagesModeleEcriture",
  "reglagesCompteurs",
  "palierCompteur",
  "reglagesHorloges",
  "horlogeTiree",
  "friseGraphisme",
  "repereCarte",
  "reglagesConjugaison",
  "questionConjugaison",
  "sujetConjugaison",
  "zoomDocument",
];
const OUTILS = [
  "reglagesNumeration",
  "profilNiveau",
  "operationsTableau",
  "balanceManipuler",
  "triangleManipuler",
  "tapisReglettes",
  "reglette",
  "jetonLibre",
];
const RITUELS = [
  "reglagesRituels",
  "questionRituel",
  "serieCalcul",
  "nombreTire",
  "listeMotsRituel",
  "problemeTire",
  "schemaProbleme",
  "valeurSchema",
];
const SEANCE = ["seanceRituels", "flashSeance", "carteFlash", "affichageSeanceRituels"];

bloc("préférences : outils de Préparer (prep.*), modèle d'écriture, zoom des documents", () => {
  const prefs = controler("dossier:prefs", PREFS, [...PREPARER, ...OUTILS, ...RITUELS]);
  const { compteurs, horloges, graphisme, cartes, conjug } = prefs.prep;
  egal(
    [compteurs.premiereLegende, compteurs.secondeLegende, compteurs.nombreCompteurs],
    ["Lecture flash", "Période 2", 4]
  );
  egal(compteurs.paliers[2], JSON.parse('{"limite": 100, "couleur": "#2a8f51", "nom": "Bravo"}'));
  egal([horloges.nombreHorloges, horloges.couleurHeures, horloges.couleurMinutes], [2, "#d23b3b", "#2f6fd6"]);
  egal(horloges.heures[0], JSON.parse('{"h": 8, "minutes": 30, "sens": "lire"}'), "h, l'heure, est gardée");
  egal(Object.keys(horloges.min).length, 5, "les cases des minutes ne changent pas");
  egal(graphisme.frises[0].couleur, "#2f6fd6");
  egal(cartes.reperes[0], JSON.parse('{"n": "École", "longitude": 6.176, "latitude": 49.119}'));
  egal([conjug.personnes, conjug.exercices.completer], [[0, 2, 3], 2]);
  egal(
    conjug.tirage.transformer[0],
    JSON.parse(`{"verbe": "chanter", "tempsDepart": "present", "tempsArrivee": "present",
      "sujet": {"personne": 3, "genre": "?", "texte": "nous"}, "secondSujet": {"personne": 1, "genre": "?", "texte": "tu"}}`)
  );
  egal(conjug.tirage.tableau[0], JSON.parse('{"verbe": "être", "temps": "present"}'));
  egal([prefs.modeleEcriture.nombreParPage, prefs.modelesEcritureSauves[0].modele.nombreParPage], [6, 0]);
  egal(prefs.docZoom["documents/fiche.pdf"], JSON.parse('{"mode": "libre", "zoom": 1.25}'));
});
bloc("préférences : numération (classes), opérations (liste), Manipuler (et son ancienne place dans tableau)", () => {
  const prefs = controler("dossier:prefs", PREFS, [...PREPARER, ...OUTILS, ...RITUELS]);
  egal([prefs.numeration.classes, prefs.profils.CP.numeration.classes], [{ CE1: true }, { CP: false }]);
  egal(
    prefs.tableau.ops.liste[1],
    JSON.parse('{"operation": "mul", "premier": "23", "second": "4", "decimalesDuQuotient": 0, "posees": true}')
  );
  for (const manipuler of [prefs.manipuler, prefs.tableau.manipuler]) {
    vrai(Array.isArray(manipuler.balance.gauche) && Array.isArray(manipuler.balance.droite), "plateaux");
    vrai(Array.isArray(manipuler.triangle.valeurs) && "rotation" in manipuler.triangle, "triangle");
    vrai(
      Number.isInteger(manipuler.reglettes.reglettes[0].numero) && manipuler.reglettes.reglettes[0].longueur,
      "réglette"
    );
    vrai(Number.isInteger(manipuler.boites.libres[0].couleur), "jeton");
  }
});
bloc(
  "préférences : réglages des rituels et séries gardées (calcul, fluence, nombre, fleur, problèmes, lecture)",
  () => {
    const rituels = controler("dossier:prefs", PREFS, [...PREPARER, ...OUTILS, ...RITUELS]).rituels;
    egal(rituels.problemes.max, 12, "réglages des problèmes");
    // les séries gardées, retrouvées par leur rituel et leur objectif (la clé est ["pb","CE1","attendu","3|…|compEcart||"])
    const serie = (rituel, morceau = "") =>
      Object.entries(rituels.verrous).find(([cle]) => cle.startsWith(`["${rituel}"`) && cle.includes(morceau))[1].data;
    const series = {
      calculCP: serie("calcul"),
      fluenceCP: serie("fluence"),
      fleurCP: serie("fleur"),
      lectureCP: serie("lecture"),
    };
    series.pbCP = serie("pb", "partie");
    egal(Object.keys(series.calculCP.cartes[0]), ["question", "reponse", "explication", "trou", "objectif"]);
    egal(Object.keys(series.calculCP.exemple), ["question", "reponse", "explication", "trou"]);
    egal(Object.keys(series.fluenceCP[0]), ["question", "reponse"]);
    egal([series.fleurCP.decimales, series.lectureCP.mots.length], [0, 4]);
    egal(Object.keys(series.pbCP), [
      "texte",
      "reponse",
      "calculs",
      "resultat",
      "schemas",
      "quantites",
      "verification",
      "pictogramme",
      "typeProbleme",
      "categorie",
      "objectif",
    ]);
    const comparaison = serie("pb", "compEcart").schemas[0],
      groupement = serie("pb", "groupement").schemas[0],
      ajout = serie("pb", "ajout").schemas[0];
    egal([groupement.nombreInconnu, groupement.part.valeur, groupement.tout.valeur], [true, 4, 12]);
    egal(ajout.parties[0], { valeur: 5, etiquette: "au début" });
    vrai(
      comparaison.comparees[1].valeur === 9 && comparaison.comparees[1].n === "Noé" && comparaison.ecart.inconnue,
      "comparaison"
    );
  }
);
bloc("séance de rituels : toutes les formes, avec la racine (« locks » devient « verrous ») ou sans elle", () => {
  for (const avecRacine of [true, false]) {
    const noms = [...RITUELS, ...SEANCE].filter(nom => avecRacine || nom !== "seanceRituels");
    const seance = controler("fichier:seance-rituels", SEANCE_RITUELS, noms),
      verrous = avecRacine ? seance.verrous : seance.locks;
    egal(Object.keys(seance.series.calcul), ["nom", "cartes", "exemple", "jusqua", "limite"]);
    egal(Object.keys(seance.series.calcul.cartes[0]), ["question", "reponse", "explication", "trou", "objectif"]);
    egal(Object.keys(verrous.fluence.data[1]), ["question", "reponse"], "série gardée de la fluence");
    egal(seance.series.pb.schemas[0].parties[1], { valeur: 2, inconnue: true });
    egal(verrous.pb.data.schemas[0].comparees[0], { n: "Léa", valeur: 4 });
    egal([seance.series.fleur.decimales, verrous.lecture.data.mots.length], [0, 4]);
    egal(Object.keys(seance.flash), ["n", "representation", "phase", "cartesMontrees", "serie", "rangCarte"]);
    egal(Object.keys(seance.flash.serie[0]), ["n", "representation"]);
    egal(Object.keys(avecRacine ? seance.affichage : seance.ui), ["onglet", "cartes", "fleur", "problemes", "lecture"]);
    if (avecRacine) egal(Object.keys(seance).slice(4, 6), ["configuration", "reglages"]);
  }
});
bloc("séance de tableau : Manipuler et liste des opérations", () => {
  const seance = controler("fichier:seance-tableau", SEANCE_TABLEAU, OUTILS);
  egal(
    seance.prefs.ops.liste[0],
    JSON.parse('{"operation": "cas", "premier": "52", "second": "17", "decimalesDuQuotient": 0}')
  );
  egal(seance.prefs.manipuler.reglettes.reglettes[0], JSON.parse('{"numero": 4, "longueur": 2, "x": 1, "y": 1}'));
});
bloc("plan de classe exporté : salle, rotations et règles relues ; Plan.planDuFichier garde salle et rotations", () => {
  const fichier = controler("fichier:plan", PLAN, ["sallePlan", "meublePlan", "reglePlan"]),
    dossier = controler("dossier:plans", PLANS, ["sallePlan", "meublePlan", "reglePlan"]);
  egal(dossier.plans[0], fichier.plan, "le même plan, dans le dossier ou exporté");
  egal(fichier.plan.salle, { largeur: 1200, profondeur: 800 });
  egal(
    fichier.plan.regles[1],
    JSON.parse('{"type": "fixe", "eleve": "Alice", "meuble": "m1", "rang": 1, "force": "souhaitee"}')
  );
  // avec la vraie table : salle et meubles sont déjà appliqués, la conversion passe par Plan.planDuFichier
  const plan = Plan.planDuFichier(PLAN);
  egal(
    [plan.nom, plan.salle, plan.meubles.map(meuble => meuble.rotation)],
    ["Plan de rentrée", { largeur: 1200, profondeur: 800 }, [90, 0]]
  );
  egal(plan.meubles[0].places, ["Alice", null]);
  egal(
    plan.regles.map(regle => regle.type),
    ["separer", "fixe"],
    "règles gardées (la forme « reglePlan » n'est pas encore appliquée)"
  );
});
bloc("emploi du temps et journées préparées : semaine B, alertes de l'import", () => {
  const edt = controler("dossier:edt", EDT, ["creneau", "alerteImport"]);
  egal(edt.jours.lundi[0].enSemaineB.titre, "Écriture");
  egal(edt.variantes[0].creneaux[0].enSemaineB.titre, "Jeux");
  egal(edt.alertes[0], JSON.parse('{"feuille": "Semaine type", "n": 12, "message": "icône inconnue « fusée »"}'));
  const journees = controler("dossier:cj", JOURNEES, ["creneau"]);
  egal(journees.jours["2026-11-09"].plan[0].lettreSemaine, "B");
});
bloc("structure de l'école et notes en liste", () => {
  const structure = controler("dossier:structure", STRUCTURE, ["niveauStructure", "classeStructure"]);
  egal(structure.scenarios[0].niveaux[0], { n: "CP", effectif: 23 });
  egal(structure.scenarios[0].classes[0], { id: "k1", nom: "CP A", enseignant: "Camille", repartition: { CP: 23 } });
  const rappels = controler("dossier:rappels", RAPPELS, ["elementListeNote"]);
  egal(rappels.liste[0].items[1], { texte: "Feutres", ok: true });
});
bloc("chaque source de chaque forme contrôlée trouve au moins un objet dans ces vraies données", () => {
  const formes = [
    ...PREPARER,
    ...OUTILS,
    ...RITUELS,
    ...SEANCE,
    "sallePlan",
    "meublePlan",
    "reglePlan",
    "creneau",
    "alerteImport",
    "niveauStructure",
    "classeStructure",
    "elementListeNote",
  ];
  const manquantes = formes.flatMap(nom =>
    Object.keys(NOMS_DES_FORMATS[nom].sources)
      .filter(source => !trouvees.has(nom + " " + source))
      .map(source => nom + " " + source)
  );
  egal(manquantes, []);
});

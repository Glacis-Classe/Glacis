/* Banque de l'Atelier, histoire, géographie et EMC : les fiches du CP au CM2.
   Couche : fonctions (atelier/), données. Emploie banque.js (AtelierBanque.O : les outils d'écriture).
   Données : des thèmes de fiches, ajoutés au domaine « hge » par AtelierBanque.ajouter : frises (étapes, périodes ou années),
     plans quadrillés, dessins de l'imagier. Au CP, les mots du temps (matin, mardi, hiver…) se lisent avec l'enseignant ; les
     étiquettes à découper reprennent des mots décodables quand c'est possible. EMC : personnages animaux (aucun prénom),
     symboles de la République ; laïcité. Corrigés dans la note.
   Accroches : AtelierBanque.ajouter("hge", …). */
import { AtelierBanque } from "./banque.js";

{
  const {
    texte: blocTexte,
    fig,
    quad,
    tab,
    reponse: blocReponse,
    image: blocImage,
    rel,
    etq,
    frise,
    dessins,
  } = AtelierBanque.O;
  AtelierBanque.ajouter("hge", [
    {
      id: "hge-cp-journee",
      niveau: "CP",
      sous: "histoire",
      titre: "Les moments de la journée",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const moments = estA4 ? ["le matin", "à midi", "le soir"] : ["le matin", "le soir"],
          w = Math.floor((largeurPage - (moments.length - 1) * 6) / moments.length);
        return [
          {
            i: "lis",
            consigne: "Lis la frise de la journée avec la maîtresse ou le maître.",
            objets: [
              frise(0, 0, largeurPage, { cases: "matin ; midi ; après-midi ; soir ; nuit", taille: estA4 ? 13 : 11 }),
            ],
          },
          {
            i: "colorie",
            consigne: "Dessine ce que tu fais à chaque moment.",
            objets: moments.flatMap((moment, i) => [
              blocTexte(i * (w + 6), 0, w, moment, { taille: 14, gras: true }),
              fig(i * (w + 6), 8, w, estA4 ? 70 : 52),
            ]),
          },
        ];
      },
      note: "Frise lue collectivement (mots du temps appris à l'oral). Repères : le soleil se lève le matin, il est haut à midi, la nuit vient après le soir.",
    },
    {
      id: "hge-cp-semaine",
      niveau: "CP",
      sous: "histoire",
      titre: "Les jours de la semaine",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "decoupe",
          consigne: "Découpe les étiquettes. Colle chaque jour à sa place sur la frise.",
          objets: [etq(0, 0, largeurPage, "samedi ; mardi ; jeudi", { taille: estA4 ? 13 : 11 })],
        },
        {
          i: "colle",
          objets: [
            frise(0, 0, largeurPage, {
              cases: "lundi ; mardi ; mercredi ; jeudi ; vendredi ; samedi ; dimanche",
              vides: "2 4 6",
              taille: estA4 ? 13 : 11,
            }),
          ],
        },
        ...(estA4
          ? [
              {
                i: "ecris",
                consigne: "Complète avec le nom du jour.",
                objets: [
                  blocReponse(0, 0, largeurPage, "Aujourd'hui, c'est"),
                  blocReponse(0, 12, largeurPage, "Demain, ce sera"),
                  blocReponse(0, 24, largeurPage, "Hier, c'était"),
                ],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : mardi (2e), jeudi (4e), samedi (6e). Mardi et samedi sont décodables (graphèmes du début d'année) ; jeudi se lit avec l'aide de la frise." +
        (estA4 ? " Aujourd'hui, demain, hier : à faire le jour même, avec l'éphéméride." : ""),
    },
    {
      id: "hge-cp-saisons",
      niveau: "CP",
      sous: "histoire",
      titre: "Les saisons",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque dessin à sa saison.",
          objets: [
            rel(
              0,
              0,
              estA4 ? 130 : largeurPage,
              "fleur ; soleil ; feuille ; flocon",
              "l'hiver ; l'automne ; le printemps ; l'été",
              {
                dessinsAGauche: true,
                taille: 16,
                pas: estA4 ? 22 : 18,
              }
            ),
          ],
        },
        {
          i: "lis",
          consigne: "Les saisons de l'année scolaire",
          objets: [frise(0, 0, largeurPage, { cases: "automne ; hiver ; printemps ; été", taille: 13 })],
        },
        ...(estA4
          ? [
              {
                i: "colorie",
                consigne: "Dessine un arbre en hiver et en été.",
                objets: [fig(0, 0, 92, 60), fig(100, 0, 92, 60)],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : fleur, le printemps ; soleil, l'été ; feuille, l'automne ; flocon, l'hiver. L'année scolaire commence en automne." +
        (estA4 ? " Arbre en hiver : sans feuilles (sauf les sapins) ; en été : plein de feuilles." : ""),
    },
    {
      id: "hge-cp-se-reperer",
      niveau: "CP",
      sous: "geographie",
      titre: "Se repérer : à gauche, à droite, sur, sous",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "colorie",
          consigne: "Colorie l'arbre à gauche de la maison. Entoure la voiture à droite de la maison.",
          objets: dessins(["voiture", "arbre", "maison", "arbre", "voiture"], largeurPage, 5, 22),
        },
        {
          i: "colorie",
          consigne: "Dessine un soleil au-dessus de la maison et une fleur devant la maison.",
          objets: [
            fig(0, 0, largeurPage, 64),
            blocImage(largeurPage / 2 - 14, 30, 28, "maison", { enNoirEtBlanc: true }),
          ],
        },
        ...(estA4
          ? [
              {
                i: "colorie",
                consigne: "Dessine une pomme sur la table et un ballon sous la chaise.",
                objets: [
                  fig(0, 0, largeurPage, 56),
                  blocImage(30, 22, 32, "table", { enNoirEtBlanc: true }),
                  blocImage(120, 18, 32, "chaise", { enNoirEtBlanc: true }),
                ],
              },
            ]
          : []),
      ],
      note: "À faire après un travail dans la classe (se placer, placer des objets). La gauche et la droite se repèrent depuis l'élève qui regarde la feuille.",
    },
    {
      id: "hge-ce1-mois",
      niveau: "CE1",
      sous: "histoire",
      titre: "Les mois de l'année",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "decoupe",
          consigne: "Découpe les étiquettes. Colle chaque mois à sa place.",
          objets: [etq(0, 0, largeurPage, "avril ; octobre ; février ; juillet", { taille: estA4 ? 13 : 11 })],
        },
        {
          i: "colle",
          objets: [
            frise(0, 0, largeurPage, {
              cases: "janvier ; février ; mars ; avril ; mai ; juin",
              vides: "2 4",
              taille: estA4 ? 13 : 11,
            }),
            frise(0, 16, largeurPage, {
              cases: "juillet ; août ; septembre ; octobre ; novembre ; décembre",
              vides: "1 4",
              taille: estA4 ? 13 : 11,
            }),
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
                "Combien y a-t-il de mois dans une année ? ........",
                "Quel mois vient après mars ? ............",
                "Le mois de mon anniversaire : ............",
                ...(estA4
                  ? ["Le mois de la rentrée des classes : ............", "Le dernier mois de l'année : ............"]
                  : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : février, avril, juillet, octobre ; 12 mois ; avril" + (estA4 ? " ; septembre ; décembre." : "."),
    },
    {
      id: "hge-ce1-ma-vie",
      niveau: "CE1",
      sous: "histoire",
      titre: "La frise de la vie d'une enfant",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis les évènements de la vie d'Alice.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              "Alice entre au CP.  –  Alice est née.  –  Alice entre à l'école maternelle.  –  Alice fait ses premiers pas.",
              { taille: 14, interligne: 1.6 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Écris chaque évènement dans sa case, sur la frise.",
          objets: [
            frise(0, 0, largeurPage, {
              modele: "dates",
              de: 2018,
              jusqua: 2027,
              pas: 1,
              etiq: 1,
              evenements: "2019 : ? ; 2020 : ? ; 2022 : ? ; 2025 : ?",
              taille: estA4 ? 12 : 10,
            }),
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
                "En quelle année Alice est-elle née ? ........",
                "Quel âge avait-elle en entrant au CP ? ........",
                ...(estA4
                  ? [
                      "Qu'est-ce qui s'est passé avant : ses premiers pas ou l'école maternelle ? ............",
                      "En 2026, en quelle classe est Alice ? ........",
                    ]
                  : []),
              ].join("\n"),
              { taille: 14, interligne: 2 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "colorie",
                consigne: "Dessine un souvenir de ta vie, puis écris l'année.",
                objets: [fig(0, 0, largeurPage, 50), blocReponse(0, 54, largeurPage, "Année :")],
              },
            ]
          : []),
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 2019 Alice est née ; 2020 premiers pas ; 2022 école maternelle ; 2025 CP ; née en 2019 ; 6 ans" +
        (estA4 ? " ; ses premiers pas ; au CE1." : ".") +
        " Alice est un personnage inventé.",
    },
    {
      id: "hge-ce1-plan",
      niveau: "CE1",
      sous: "geographie",
      titre: "Se repérer sur un plan quadrillé",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        // les dessins posés sur le plan : leur nom, puis leur colonne et leur rangée (à partir de 0)
        /** @type {Array<[string, number, number]>} */
        const placements = [
            ["chat", 1, 0],
            ["arbre", 3, 1],
            ["maison", 0, 2],
            ["velo", 2, 2],
          ],
          origineX = 8,
          origineY = 7;
        return [
          // exercice 1 : le plan, avec les lettres des colonnes en haut et les chiffres des rangées à gauche
          {
            i: "lis",
            consigne: "Chaque case a un nom : une lettre et un chiffre.",
            objets: [
              ...["A", "B", "C", "D"].map((lettre, i) =>
                blocTexte(origineX + i * 20 + 7, 0, 8, lettre, { taille: 14, gras: true })
              ),
              ...["1", "2", "3"].map((chiffre, i) =>
                blocTexte(0, origineY + i * 20 + 6, 6, chiffre, { taille: 14, gras: true })
              ),
              // le quadrillage : 4 colonnes et 3 rangées de cases de 20 mm
              quad(origineX, origineY, 80, 60, 20),
              ...placements.map(([cle, colonne, rangee]) =>
                blocImage(origineX + colonne * 20 + 2, origineY + rangee * 20 + 2, 16, cle)
              ),
            ],
          },
          // exercice 2 : donner la case de trois dessins ; au format A4, placer soi-même deux dessins
          {
            i: "ecris",
            consigne: "Réponds.",
            objets: [
              blocTexte(
                0,
                0,
                largeurPage,
                [
                  "Le chat est dans la case ........",
                  "L'arbre est dans la case ........",
                  "Le vélo est dans la case ........",
                  ...(estA4 ? ["Dessine une étoile dans la case D3 et une lune dans la case A1."] : []),
                ].join("\n"),
                { taille: 14, interligne: 2 }
              ),
            ],
          },
        ];
      },
      note: ({ a4: estA4 }) =>
        "Corrigé : B1 ; D2 ; C3" +
        (estA4 ? " ; étoile en D3, lune en A1 (case libre)." : ".") +
        " On lit d'abord la lettre de la colonne, puis le chiffre de la ligne.",
    },
    {
      id: "hge-ce2-xxe",
      niveau: "CE2",
      sous: "histoire",
      titre: "Lire une frise chronologique (1900-2000)",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la frise.",
          objets: [
            frise(0, 0, largeurPage, {
              modele: "dates",
              de: 1900,
              jusqua: 2000,
              pas: 10,
              etiq: 1,
              evenements:
                "1903 : premier vol en avion ; 1914 : début de la Première Guerre mondiale ; 1945 : ? ; 1969 : premiers pas sur la Lune",
              taille: estA4 ? 11 : 10,
            }),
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
                "Écris dans la case : « 1945 : fin de la Seconde Guerre mondiale ».",
                "Combien d'années entre le premier vol et les premiers pas sur la Lune ? ........",
                "Quel évènement est le plus ancien ? ................",
                ...(estA4
                  ? [
                      "Combien d'années a duré la Première Guerre mondiale (1914-1918) ? ........",
                      "En quel siècle ont eu lieu ces évènements ? ........",
                    ]
                  : []),
              ].join("\n"),
              { taille: 13, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 1969 − 1903 = 66 ans ; le premier vol en avion (1903)" +
        (estA4 ? " ; 4 ans ; au XXe siècle." : ".") +
        " Premier vol motorisé : frères Wright, 17 décembre 1903 ; premiers pas sur la Lune : 21 juillet 1969 (heure de Paris).",
    },
    {
      id: "hge-cm1-periodes",
      niveau: "CM1",
      sous: "histoire",
      titre: "Les grandes périodes de l'histoire",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la frise des grandes périodes (les dates sont des repères).",
          objets: [
            frise(0, 0, largeurPage, {
              cases: "Préhistoire ; Antiquité ; Moyen Âge ; Temps modernes ; Époque contemporaine",
              vides: estA4 ? "2 4" : "",
              bornes: "−3000 ; 476 ; 1492 ; 1789",
              taille: estA4 ? 12 : 10,
            }),
          ],
        },
        ...(estA4
          ? [
              {
                i: "decoupe",
                consigne: "Découpe les étiquettes. Colle-les dans les cases vides de la frise.",
                objets: [etq(0, 0, largeurPage, "Temps modernes ; Antiquité", { taille: 12 })],
              },
            ]
          : []),
        {
          i: "ecris",
          consigne: "Dans quelle période… ?",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              [
                "les chevaliers vivaient dans des châteaux forts : ............",
                "les Romains ont construit des aqueducs en Gaule : ............",
                "nous vivons aujourd'hui : ............",
                ...(estA4
                  ? [
                      "l'écriture a été inventée : à la fin de la ............",
                      "la Révolution française commence : au début de ............",
                    ]
                  : []),
              ].join("\n"),
              { taille: 13, interligne: 2 }
            ),
          ],
        },
      ],
      // le corrigé, plus long sur la fiche A4
      note: ({ a4: estA4 }) =>
        "Corrigé : Moyen Âge ; Antiquité ; Époque contemporaine" +
        (estA4 ? " ; Préhistoire ; l'Époque contemporaine. Étiquettes : Antiquité (2e), Temps modernes (4e)." : ".") +
        (" Repères usuels : vers −3000 (invention de l'écriture, vers −3300 selon les manuels), 476 (fin de l'Empire" +
          " romain d'Occident), 1492 (Christophe Colomb en Amérique ; 1453 dans" +
          " certains manuels), 1789 (Révolution française)."),
    },
    {
      id: "hge-cm2-reperes",
      niveau: "CM2",
      sous: "histoire",
      titre: "Des repères de 1789 à 1914",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "lis",
          consigne: "Lis la frise.",
          objets: [
            frise(0, 0, largeurPage, {
              modele: "dates",
              de: 1780,
              jusqua: 1920,
              pas: 10,
              etiq: 2,
              evenements:
                "1789 : Révolution française ; 1848 : abolition de l'esclavage ; 1870 : ? ; 1882 : école obligatoire ; 1914 : ?",
              taille: estA4 ? 11 : 9,
            }),
          ],
        },
        {
          i: "ecris",
          consigne: "Complète les cases vides, puis réponds.",
          objets: [
            blocTexte(
              0,
              0,
              largeurPage,
              [
                "1870 : ................................   1914 : ................................",
                "Combien d'années entre la Révolution et l'abolition de l'esclavage ? ........",
                "Quelles lois rendent l'école gratuite, laïque et obligatoire ? ............",
                ...(estA4
                  ? [
                      "Combien d'années entre 1870 et 1914 ? ........",
                      "Place sur la frise : 1804, Napoléon Bonaparte devient empereur.",
                    ]
                  : []),
              ].join("\n"),
              { taille: 13, interligne: 2 }
            ),
          ],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : 1870, début de la IIIe République ; 1914, début de la Première Guerre mondiale ; 59 ans ; les lois Jules Ferry (1881-1882)" +
        (estA4 ? " ; 44 ans ; 1804 entre 1800 et 1810." : ".") +
        " Abolition de l'esclavage dans les colonies françaises : décret du 27 avril 1848.",
    },
    /* ---------- EMC ---------- */
    {
      id: "emc-cp-emotions",
      niveau: "CP",
      sous: "emc",
      titre: "Les émotions",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => {
        const evenements = [
            ["joie", "la joie"],
            ["tristesse", "la tristesse"],
            ["colere", "la colère"],
            ["peur", "la peur"],
            ["surprise", "la surprise"],
            ["degout", "le dégoût"],
          ],
          tailleImage = estA4 ? 30 : 22;
        return [
          {
            i: "lis",
            consigne: "Regarde les visages. Dis l'émotion que chacun montre.",
            objets: dessins(
              evenements.map(evenement => evenement[0]),
              largeurPage,
              3,
              tailleImage,
              {},
              (
                /** @type {string} */ k,
                /** @type {number} */ x,
                /** @type {number} */ y,
                /** @type {number} */ pas
              ) => [
                blocTexte(
                  x,
                  y - 1,
                  pas,
                  /** @type {[string, string]} */ (evenements.find(evenement => evenement[0] === k))[1],
                  {
                    taille: 13,
                    alignement: "centre",
                  }
                ),
              ],
              6
            ),
          },
          {
            i: "colorie",
            consigne: "Dessine un moment où tu as ressenti de la joie.",
            objets: [fig(0, 0, largeurPage, estA4 ? 76 : 44)],
          },
        ];
      },
      note:
        "Émotions de base du programme (joie, tristesse, peur, colère, dégoût, surprise), à travailler à partir" +
        " d'albums. Noms lus avec l'enseignant. Situations possibles à lire : « Le lapin a perdu sa carotte »" +
        " (tristesse), « Le chat reçoit un cadeau » (joie), « Un orage gronde » (peur).",
    },
    {
      id: "emc-ce1-emotions-autres",
      niveau: "CE1",
      sous: "emc",
      titre: "Reconnaître les émotions des autres",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque situation au visage qui montre ce que ressent l'animal.",
          objets: [
            rel(
              0,
              0,
              largeurPage,
              estA4
                ? "Le lapin a perdu son doudou. ; Le chat reçoit un cadeau. ; Le chien entend l'orage. ; Le mouton voit sa tour cassée. ; La souris ouvre une boîte vide."
                : "Le lapin a perdu son doudou. ; Le chat reçoit un cadeau. ; Le chien entend l'orage. ; Le mouton voit sa tour cassée.",
              estA4 ? "joie ; surprise ; colere ; tristesse ; peur" : "joie ; colere ; tristesse ; peur",
              { dessinsADroite: true, taille: 13, pas: estA4 ? 18 : 17 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Le lapin est triste. Que peux-tu faire pour l'aider ?",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 3 : 2 })],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : lapin, tristesse ; chat, joie ; chien, peur ; mouton, colère" +
        (estA4 ? " ; souris, surprise." : ".") +
        " Plusieurs réponses peuvent se défendre : en débattre. Aider : consoler, aider à chercher, prêter.",
    },
    {
      id: "emc-ce2-droits",
      niveau: "CE2",
      sous: "emc",
      titre: "Droits et devoirs de l'élève",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "decoupe",
          consigne: "Découpe les étiquettes. Colle chacune dans la bonne colonne.",
          objets: [
            etq(
              0,
              0,
              largeurPage,
              estA4
                ? "être protégé ; apprendre à l'école ; respecter les autres ; écouter quand quelqu'un parle ; jouer à la récréation ; prendre soin du matériel ; être soigné ; arriver à l'heure"
                : "être protégé ; apprendre à l'école ; respecter les autres ; écouter quand quelqu'un parle ; jouer à la récréation ; prendre soin du matériel",
              { taille: 13 }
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
              [["C'est un droit.", "C'est un devoir."], ...Array.from({ length: estA4 ? 4 : 3 }, () => ["", ""])],
              { hauteurLigne: 12 }
            ),
          ],
        },
        ...(estA4
          ? [
              {
                i: "ecris",
                consigne: "Écris une règle de la classe qui protège tout le monde.",
                objets: [blocReponse(0, 0, largeurPage, "", { n: 2 })],
              },
            ]
          : []),
      ],
      /** La note pour l'enseignant. */
      note: ({ a4: estA4 }) =>
        "Corrigé : droits : être protégé, apprendre à l'école, jouer à la récréation" +
        (estA4 ? ", être soigné" : "") +
        " ; devoirs : respecter les autres, écouter quand quelqu'un parle, prendre soin du matériel" +
        (estA4 ? ", arriver à l'heure." : ".") +
        " Apprendre est aussi une obligation (instruction obligatoire) : à discuter.",
    },
    {
      id: "emc-cp-drapeau",
      niveau: "CP",
      sous: "emc",
      titre: "Le drapeau de la France",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "colorie",
          consigne: "Colorie le drapeau de la France : bleu, blanc, rouge.",
          objets: [blocImage(estA4 ? 46 : 24, 0, estA4 ? 100 : 80, "drapeau", { enNoirEtBlanc: true })],
        },
        {
          i: "colorie",
          consigne: "Où vois-tu le drapeau ? Dessine.",
          objets: [fig(0, 0, largeurPage, estA4 ? 70 : 44)],
        },
      ],
      note:
        "Le drapeau tricolore est un symbole de la République, présent sur la façade de l'école et de la mairie ; le" +
        " bleu est près du mât. Lien possible : l'hymne national (La Marseillaise), le 14 Juillet.",
    },
    {
      id: "emc-cm1-symboles",
      niveau: "CM1",
      sous: "emc",
      titre: "Les symboles de la République",
      /** Les exercices de la fiche (plus nombreux au format A4). */
      fabriquer: ({ a4: estA4, W: largeurPage }) => [
        {
          i: "relie",
          consigne: "Relie chaque symbole à ce qu'il est.",
          objets: [
            rel(
              0,
              0,
              largeurPage,
              estA4
                ? "le drapeau tricolore ; La Marseillaise ; « Liberté, Égalité, Fraternité » ; le 14 Juillet ; Marianne"
                : "le drapeau tricolore ; La Marseillaise ; « Liberté, Égalité, Fraternité » ; le 14 Juillet",
              estA4
                ? "la devise ; la fête nationale ; la figure de la République ; l'emblème ; l'hymne national"
                : "la fête nationale ; la devise ; l'emblème ; l'hymne national",
              { taille: 13, pas: 12 }
            ),
          ],
        },
        {
          i: "ecris",
          consigne: "Où peut-on voir ou entendre ces symboles ?",
          objets: [blocReponse(0, 0, largeurPage, "", { n: estA4 ? 3 : 2 })],
        },
      ],
      note: ({ a4: estA4 }) =>
        "Corrigé : drapeau, l'emblème ; La Marseillaise, l'hymne national ; la devise ; le 14 Juillet, la fête nationale" +
        (estA4 ? " ; Marianne, la figure de la République." : ".") +
        " Lieux : façade de la mairie et de l'école, cérémonies, rencontres sportives.",
    },
  ]);
}

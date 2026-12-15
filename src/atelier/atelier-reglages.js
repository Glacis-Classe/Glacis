/* Atelier, réglages : le volet de droite, qui règle la page ou l'élément choisi.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js (esc) et imagier.js.
   Données : rien ne s'enregistre ici : un champ modifié change l'élément (ou la fiche) et redessine l'Atelier.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.CHAMPS donne, par type d'élément, les champs de
     réglage ; Atelier.dessinerProps remplit le volet. */
import { $, esc } from "../coeur/page.js";
import { Imagier } from "./imagier.js";
import { Atelier } from "./atelier.js";

/* les éléments dont la hauteur suit leur contenu (pas de champ « Hauteur ») */
const HAUTEUR_CALCULEE = [
  "operation",
  "reponse",
  "barres",
  "materiel",
  "horloge",
  "monnaie",
  "dessin",
  "relier",
  "etiquettes",
  "frise",
  "sons",
];

/* les champs d'un schéma en barres selon son modèle (comparaison, parts égales, parties et tout) */
const CHAMPS_DES_BARRES = {
  comparaison: [
    ["haut", "Grande quantité", "txt"],
    ["bas", "Petite quantité", "txt"],
    ["ecart", "Écart", "txt"],
  ],
  egales: [
    ["nbp", "Nombre de parts", "num"],
    ["part", "Une part", "txt"],
    ["total", "Le tout", "txt"],
  ],
  parties: [
    ["parts", "Parties", "txt", "ex. 12 ; ?"],
    ["total", "Le tout", "txt"],
  ],
};

/* le nom du champ des jetons : posés dans des cadres de dix, ou en vrac */
const nomDesJetons = modele => (modele === "cadres" ? "Jetons dans les cadres" : "Jetons");

Atelier.declarerPartie({
  /* ---------- réglages de l'élément choisi ---------- */
  CHAMPS: {
    seyes: [
      [
        "pas",
        "Réglure",
        "sel",
        [
          [2, "Seyès 2 mm (cahier)"],
          [2.5, "Seyès 2,5 mm"],
          [3, "Seyès agrandi 3 mm"],
        ],
      ],
      [
        "style",
        "Écriture",
        "sel",
        [
          ["pointille", "en pointillés"],
          ["clair", "très claire"],
          ["plein", "modèle (foncé)"],
        ],
      ],
      ["vert", "Lignes verticales", "chk"],
    ],
    droite: [
      ["de", "De", "num"],
      ["jusqua", "À", "num"],
      ["pas", "Pas", "num"],
      [
        "etiq",
        "Nombres écrits",
        "sel",
        [
          [1, "tous"],
          [2, "un sur deux"],
          [5, "tous les 5"],
          [10, "tous les 10"],
          [0, "aucun"],
        ],
      ],
      ["vides", "Cases à compléter", "txt", "ex. 3 7 9"],
    ],
    tabnombres: [
      ["de", "Premier nombre", "num"],
      ["lignes", "Lignes", "num"],
      ["vides", "Cases vides", "txt", "ex. 4 12 15"],
    ],
    numeration: [
      [
        "rangs",
        "Colonnes",
        "sel",
        [
          ["du", "d · u"],
          ["cdu", "c · d · u"],
          ["mcdu", "m · c · d · u"],
        ],
      ],
      ["lignes", "Lignes", "num"],
      ["couleurs", "En couleurs", "chk"],
    ],
    balance: [
      ["gauche", "Plateau gauche", "txt"],
      ["droite", "Plateau droit", "txt"],
      [
        "etat",
        "Position",
        "sel",
        [
          ["equilibre", "en équilibre"],
          ["gauche", "penche à gauche"],
          ["droite", "penche à droite"],
        ],
      ],
    ],
    /** Les champs de réglage d'une figure. */
    figure: e => [
      [
        "forme",
        "Forme",
        "sel",
        [
          ["carre", "carré, rectangle"],
          ["triangle", "triangle rectangle"],
          ["isocele", "triangle isocèle"],
          ["quelconque", "triangle quelconque"],
          ["losange", "losange"],
          ["parallelogramme", "parallélogramme"],
          ["trapeze", "trapèze"],
          ["polygone", "polygone régulier"],
          ["cercle", "cercle"],
          ["segment", "segment"],
        ],
      ],
      ...(e.forme === "polygone" ? [["n", "Nombre de côtés", "num"]] : []),
      ...(["carre", "triangle", "segment", "cercle"].includes(e.forme) ? [["cotes", "Mesures affichées", "chk"]] : []),
      [
        "points",
        e.forme === "cercle" ? "Centre (lettre)" : "Points (lettres)",
        "txt",
        e.forme === "cercle" ? "ex. O" : "ex. ABCD",
      ],
      ...(["carre", "triangle"].includes(e.forme) ? [["angles", "Angles droits codés", "chk"]] : []),
      ...(e.forme === "cercle" ? [["centre", "Centre marqué", "chk"]] : []),
      [
        "axe",
        "Axe de symétrie",
        "sel",
        [
          ["aucun", "aucun"],
          ["vertical", "vertical"],
          ["horizontal", "horizontal"],
        ],
      ],
    ],
    quadrillage: [
      [
        "pas",
        "Carreaux",
        "sel",
        [
          [5, "5 mm"],
          [10, "1 cm"],
        ],
      ],
      [
        "style",
        "Dessin",
        "sel",
        [
          ["lignes", "lignes"],
          ["points", "points (papier pointé)"],
        ],
      ],
      [
        "axe",
        "Axe de symétrie",
        "sel",
        [
          ["aucun", "aucun"],
          ["vertical", "vertical"],
          ["horizontal", "horizontal"],
        ],
      ],
    ],
    /** Les champs de réglage du matériel. */
    materiel: e => [
      [
        "modele",
        "Matériel",
        "sel",
        [
          ["base10", "plaques, barres, cubes"],
          ["cadres", "cadres de dix"],
          ["jetons", "jetons"],
        ],
      ],
      ...(e.modele === "base10"
        ? [
            ["centaines", "Plaques (centaines)", "num"],
            ["dizaines", "Barres (dizaines)", "num"],
            ["unites", "Cubes (unités)", "num"],
          ]
        : [["n", nomDesJetons(e.modele), "num"]]),
      ["cote", "Taille (mm)", "num"],
    ],
    horloge: [
      ["heure", "Heure", "txt", "ex. 8:15"],
      ["aiguilles", "Aiguilles", "chk"],
      ["chiffres", "Chiffres 1 à 12", "chk"],
      ["minutes", "Minutes 5, 10, 15…", "chk"],
      [
        "numerique",
        "Affichage numérique",
        "sel",
        [
          ["aucun", "aucun"],
          ["vide", "à compléter"],
          ["heure", "avec l'heure"],
        ],
      ],
    ],
    monnaie: [
      ["valeurs", "Pièces et billets", "txt", "ex. 2 € ; 3 × 1 € ; 50 c"],
      [
        "billets",
        "Billets",
        "sel",
        [
          [0.3, "petits"],
          [0.4, "moyens"],
          [0.5, "grands"],
          [1, "taille réelle"],
        ],
      ],
    ],
    /** Les champs de réglage d'une fraction. */
    fraction: e => [
      [
        "modele",
        "Forme",
        "sel",
        [
          ["bande", "bande"],
          ["disque", "disque"],
          ["droite", "droite graduée"],
        ],
      ],
      ["n", e.modele === "droite" ? "Parts par unité" : "Parts", "num"],
      ...(e.modele === "droite"
        ? [
            ["unites", "Unités", "num"],
            ["vides", "Cases à compléter", "txt", "ex. 1/4 3/2"],
          ]
        : [["partsColoriees", "Parts coloriées", "num"]]),
    ],
    image: [
      ["prop", "Garder les proportions", "chk"],
      ["enNoirEtBlanc", "Noir et blanc (encre)", "chk"],
    ],
    dessin: [
      ["enNoirEtBlanc", "À colorier (sans couleurs)", "chk"],
      ["mot", "Mot écrit dessous", "txt", "rien"],
      ["cadre", "Cadre", "chk"],
    ],
    relier: [
      ["gauche", "Colonne de gauche", "txt", "séparés par « ; »"],
      ["dessinsAGauche", "À gauche : les dessins", "chk"],
      ["droite", "Colonne de droite", "txt", "séparés par « ; »"],
      ["dessinsADroite", "À droite : les dessins", "chk"],
      ["pas", "Écart entre les lignes (mm)", "num"],
    ],
    etiquettes: [
      ["mots", "Étiquettes", "txt", "séparées par « ; »"],
      [
        "style",
        "Bord",
        "sel",
        [
          ["decouper", "pointillés (à découper)"],
          ["cadre", "trait plein"],
        ],
      ],
    ],
    /** Les champs de réglage d'une frise. */
    frise: e => [
      [
        "modele",
        "Frise",
        "sel",
        [
          ["segments", "étapes ou périodes"],
          ["dates", "années (graduée)"],
        ],
      ],
      ...(e.modele === "dates"
        ? [
            ["de", "De l'année", "num"],
            ["jusqua", "À l'année", "num"],
            ["pas", "Graduation (années)", "num"],
            [
              "etiq",
              "Années écrites",
              "sel",
              [
                [1, "toutes"],
                [2, "une sur deux"],
                [5, "toutes les 5"],
                [10, "toutes les 10"],
              ],
            ],
            ["evenements", "Évènements", "txt", "ex. 1969 : la Lune ; 1789 : ?"],
          ]
        : [
            ["cases", "Étapes", "txt", "séparées par « ; »"],
            ["vides", "Cases vides (rangs)", "txt", "ex. 2 4"],
            ["bornes", "Dates aux limites", "txt", "ex. 476 ; 1492 ; 1789"],
          ]),
    ],
    graphique: [
      ["donnees", "Données", "txt", "ex. lundi : 3 ; mardi : 5"],
      [
        "modele",
        "Barres",
        "sel",
        [
          ["barres", "dessinées"],
          ["vide", "à dessiner (grille seule)"],
        ],
      ],
      ["vides", "Barres à dessiner", "txt", "ex. mardi ; jeudi"],
      ["max", "Valeur la plus haute (0 : seule)", "num"],
      ["pas", "Graduation (0 : seule)", "num"],
      ["titre", "Titre", "txt", "aucun"],
    ],
    sons: [
      ["n", "Nombre de cases", "num"],
      [
        "forme",
        "Forme",
        "sel",
        [
          ["cases", "carrés"],
          ["ronds", "ronds"],
        ],
      ],
      ["caseColoriee", "Case coloriée (0 : aucune)", "num"],
    ],
    icone: [["i", "Icône", "sel", Object.entries(Atelier.ICONOM)]],
    tableau: [
      ["lignes", "Lignes", "num"],
      ["colonnes", "Colonnes", "num"],
      ["entete", "1re ligne en titre", "chk"],
      ["titres1", "1re colonne en titre", "chk"],
      [
        "largeurPremiereColonne",
        "1re colonne",
        "sel",
        [
          [1, "comme les autres"],
          [1.5, "1,5 fois plus large"],
          [2, "2 fois plus large"],
          [3, "3 fois plus large"],
        ],
      ],
      ["taille", "Taille du texte (points)", "num"],
      [
        "aligne",
        "Texte",
        "sel",
        [
          ["centre", "centré"],
          ["gauche", "à gauche"],
          ["droite", "à droite"],
        ],
      ],
    ],
    operation: [
      [
        "operation",
        "Opération",
        "sel",
        [
          ["+", "addition +"],
          ["−", "soustraction −"],
          ["×", "multiplication ×"],
          ["÷", "division ÷ (nombres entiers)"],
        ],
      ],
      ["premier", "Premier nombre", "txt", "ex. 246 ou 12,5"],
      ["second", "Deuxième nombre", "txt"],
      [
        "tailleCase",
        "Cases",
        "sel",
        [
          [5, "5 mm"],
          [6, "6 mm"],
          [8, "8 mm"],
          [10, "1 cm"],
        ],
      ],
      ["ret", "Ligne des retenues", "chk"],
      ["grille", "Cases dessinées", "chk"],
      ["avecResultat", "Résultat écrit (exemple, corrigé)", "chk"],
    ],
    /** Les champs de réglage d'une zone de réponse. */
    reponse: e => [
      [
        "forme",
        "Forme",
        "sel",
        [
          ["lignes", "lignes"],
          ["cases", "cases"],
        ],
      ],
      ["label", "Début", "txt", "ex. Réponse :"],
      ...(e.forme === "cases"
        ? [
            ["nbc", "Nombre de cases", "num"],
            [
              "esp",
              "Taille des cases",
              "sel",
              [
                [8, "8 mm"],
                [10, "1 cm"],
                [12, "12 mm"],
              ],
            ],
          ]
        : [
            ["n", "Nombre de lignes", "num"],
            [
              "esp",
              "Écart des lignes",
              "sel",
              [
                [8, "8 mm"],
                [10, "1 cm"],
                [12, "12 mm"],
              ],
            ],
            [
              "style",
              "Trait",
              "sel",
              [
                ["pointille", "pointillés"],
                ["plein", "trait fin"],
              ],
            ],
          ]),
    ],
    /** Les champs de réglage d'un diagramme en barres. */
    barres: e => [
      [
        "modele",
        "Modèle",
        "sel",
        [
          ["parties", "parties et tout"],
          ["comparaison", "comparaison"],
          ["egales", "parts égales"],
        ],
      ],
      ...(Object.hasOwn(CHAMPS_DES_BARRES, e.modele) ? CHAMPS_DES_BARRES[e.modele] : CHAMPS_DES_BARRES.parties),
    ],
  },

  /** Donne la ligne d'écriture numéro k (créée au besoin). */
  ligne: (e, k) => {
    e.lignes ||= [];
    while (e.lignes.length <= k) e.lignes.push({ texte: "", style: "" });
    return (e.lignes[k] ||= { texte: "", style: "" });
  },

  /** Dessine le volet des propriétés (page ou élément choisi). */
  dessinerProps() {
    const zone = Atelier.dansAtelier("#atProps"),
      e = Atelier.elt(Atelier.elementChoisi);
    if (!e) return Atelier.propsPage(zone, Atelier.F());
    Atelier.propsElement(zone, e);
  },
  /* rien de choisi : la page, ses réglages d'ensemble, l'image et le rangement de la fiche */
  propsPage(zone, format) {
    const formatHtml = `Format <b>${esc(format.nom)}</b> (${format.w} × ${format.h} mm)`;
    const grilleHtml = Atelier.doc.grille
      ? "ce que vous posez se cale sur des carreaux de 8 mm (les points), au demi-carreau près. " +
        "Un carreau = un carreau Seyès. Les points ne s'impriment pas."
      : "placement libre, au millimètre.";
    zone.innerHTML =
      `<h3>Page ${Atelier.cur + 1} sur ${Atelier.doc.pages.length}</h3><p class="atAide">${formatHtml}, imprimé à <b>taille réelle</b>.</p>
      <p class="atAide"><b>Grille ${Atelier.doc.grille ? "activée" : "coupée"}</b> ` +
      `: ${grilleHtml}}</p>
      <h3>Image</h3><div class="atActions">` +
      `<button type="button" class="btn" id="atImgChoisir">Choisir une image…</button>` +
      `<button type="button" class="btn" id="atImgColler">Coller une image</button></div>
      <h3>Ranger la fiche</h3><label class="atChamp">` +
      `<span>Niveau</span>${Atelier.selNiv("data-cl", Atelier.doc.niveau, "niveau")}</label><label class="atChamp">` +
      `<span>Domaine</span>${Atelier.selDom("data-cl", Atelier.doc.domaine, "domaine")}</label>
      ${Atelier.PARTIES[Atelier.doc.domaine] ? Atelier.partieDeLaFicheHtml() : ""}
      <h3>Note pour l'enseignant</h3><textarea class="atNoteE" data-cl="note" rows="4" placeholder="Corrigé, mots à dicter… Elle ne s'imprime pas.">${esc(Atelier.doc.note || "")}</textarea>`;
    $("#atImgChoisir", zone).onclick = () => Atelier.choisirImage();
    $("#atImgColler", zone).onclick = Atelier.collerImage;
    Atelier.tousLes("[data-cl]", zone).forEach(champ => {
      champ.onkeydown = evenement => evenement.stopPropagation();
      champ.onchange = () => {
        const k = champ.dataset.cl;
        if (champ.value.trim()) Atelier.doc[k] = champ.value;
        else delete Atelier.doc[k];
        if (k === "domaine" && !Atelier.PARTIES[Atelier.doc.domaine]?.[Atelier.doc.sous]) delete Atelier.doc.sous;
        Atelier.dessiner();
      };
    });
  },
  /* le choix de la partie du domaine où ranger la fiche */
  partieDeLaFicheHtml() {
    const options = Object.entries(Atelier.PARTIES[Atelier.doc.domaine]).map(
      ([cle, x]) => `<option value="${cle}"${cle === Atelier.doc.sous ? " selected" : ""}>${esc(x)}</option>`
    );
    return (
      `<label class="atChamp"><span>Partie</span><select data-cl="sous" aria-label="Partie">` +
      `<option value="">—</option>${options.join("")}</select></label>`
    );
  },
  /* un élément choisi : ses champs, sa place et sa taille */
  propsElement(zone, e) {
    const champ = definition => Atelier.champDeReglageHtml(e, definition);
    const lignes = e.type !== "seyes" ? "" : Atelier.lignesDEcritureHtml(e);
    const lie = e.type !== "icone" ? "" : Atelier.aimantHtml(e);
    const place = Atelier.propsPlace(e);
    const champs = Atelier.CHAMPS[e.type],
      aideType = Atelier.AIDES_TYPE[e.type];
    const estTableau = e.type === "tableau";
    const aideDesCases =
      `<p class="atAide">Touchez une case${estTableau ? " (on peut y écrire)" : ""}. Dans la ` +
      `barre du haut, « Cases » : la case, toute sa ligne ou toute sa colonne, puis la couleur de ` +
      `fond${estTableau ? " ou l'alignement" : ""}.</p>`;
    const cases = ["tableau", "operation"].includes(e.type) ? aideDesCases : "";
    const contenuHtml =
      e.type !== "tableau"
        ? ""
        : `<h3>Contenu</h3><textarea class="atNoteE" data-tab rows="5" placeholder="Une ligne par rangée, ` +
          `cases séparées par |">${esc((e.cases || []).map(ligne => (ligne || []).join(" | ")).join("\n"))}</textarea>` +
          `<p class="atAide">Ou touchez une case sur la page pour y écrire : ` +
          `Entrée ou Tab passe à la case suivante.</p>`;
    const images =
      e.type !== "dessin"
        ? ""
        : `<input type="search" class="atImCherche" placeholder="Chercher un dessin" aria-label="Chercher un ` +
          `dessin">${Atelier.grilleImagier().replace(`data-img="${e.nom}" class="`, `data-img="${e.nom}" class="on `)}`;
    const listeDeChamps = typeof champs === "function" ? champs(e) : champs || [];
    zone.innerHTML =
      `<h3>${esc(Atelier.TYPES[e.type]?.nom || "Élément")}</h3>${images}${listeDeChamps.map(champ).join("")}` +
      `${aideType ? `<p class="atAide">${aideType}</p>` : ""}${cases}${lie}${lignes}${contenuHtml}
      <h3>Place et taille (mm)</h3><div class="atPlace">${place
        .map(
          ([cle, nom]) =>
            `<label class="atChamp"><span>${esc(nom)}</span>` +
            `<input type="number" data-k="${cle}" step="${Atelier.doc.grille && !e.attache ? Atelier.G : 1}" value="${Math.round(e[cle] * 10) / 10}"></label>`
        )
        .join("")}</div>`;
    Atelier.brancherProps(zone, e);
  },
  /* un champ de réglage [clé, nom, sorte, choix ou exemple] : liste (sel), case à cocher (chk), nombre (num), texte */
  champDeReglageHtml(e, [k, nom, typeChamp, x]) {
    let saisie;
    if (typeChamp === "sel") {
      const options = x.map(
        ([valeur, libelle]) =>
          `<option value="${valeur}"${String(e[k]) === String(valeur) ? " selected" : ""}>${esc(libelle)}</option>`
      );
      saisie = `<select data-k="${k}">${options.join("")}</select>`;
    } else if (typeChamp === "chk") saisie = `<input type="checkbox" data-k="${k}"${e[k] ? " checked" : ""}>`;
    else {
      const nombre = typeChamp === "num";
      saisie =
        `<input type="${nombre ? "number" : "text"}"${nombre ? ' step="any"' : ""} data-k="${k}" ` +
        `value="${esc(e[k] ?? "")}" placeholder="${x || ""}">`;
    }
    return `<label class="atChamp"><span>${esc(nom)}</span>${saisie}</label>`;
  },
  /* les lignes d'écriture d'un Seyès : le texte de chaque ligne et son style */
  lignesDEcritureHtml(e) {
    const styles = [["", "par défaut"], ...Object.entries(Atelier.STYLES)];
    // une ligne : son texte et le choix de son style
    const ligneHtml = k => {
      const options = styles.map(
        ([valeur, libelle]) =>
          `<option value="${valeur}"${(e.lignes?.[k]?.style || "") === valeur ? " selected" : ""}>${esc(libelle)}</option>`
      );
      return (
        `<div class="atLigne"><span>${k + 1}</span><input type="text" class="champBrut" data-l="${k}" ` +
        `value="${esc(e.lignes?.[k]?.texte || "")}" placeholder="vide" autocapitalize="off">` +
        `<select data-liste-atelier="${k}">${options.join("")}</select></div>`
      );
    };
    return (
      `<h3>Lignes d'écriture</h3>${Array.from({ length: Atelier.nbLignes(e) }, (_, k) => ligneHtml(k)).join("")}` +
      `<p class="atAide">Ou touchez une ligne sur la page : on écrit dessus en cursive, Entrée passe à la ligne ` +
      `suivante.</p>`
    );
  },
  /* une icône : aimantée à une consigne (elle la suit), ou l'aide pour l'y aimanter */
  aimantHtml(e) {
    if (!e.attache) return `<p class="atAide">Glissez-la près d'une consigne : elle s'y aimante.</p>`;
    const numero = Atelier.elt(e.attache)?.numero ? " n° " + Atelier.elt(e.attache).numero : "";
    return (
      `<p class="atAide">Aimantée à la consigne${numero} ` +
      `: elle la suit. <button type="button" class="btn mini" data-a="detacher">Détacher</button></p>`
    );
  },
  /* les champs de place et de taille de l'élément (x, y, largeur, hauteur) */
  propsPlace(e) {
    if (e.attache) return [["w", "Taille"]];
    const hauteurCalculee =
      Atelier.estTexte(e) ||
      e.type === "icone" ||
      (e.type === "image" && e.prop) ||
      HAUTEUR_CALCULEE.includes(e.type) ||
      (e.type === "fraction" && e.modele !== "bande");
    return [["x", "Gauche"], ["y", "Haut"], ["w", "Largeur"], ...(hauteurCalculee ? [] : [["h", "Hauteur"]])];
  },
  /* l'aide en une phrase de chaque type d'élément */
  AIDES_TYPE: {
    barres: "« ? » marque ce qu'on cherche ; les longueurs suivent les nombres donnés. Séparez les parties par « ; ».",
    monnaie: "Pièces à la taille réelle ; billets réduits. Séparez par « ; », « 3 × 1 € » pour en mettre plusieurs.",
    horloge: "L'heure s'écrit 8:15 ou 8 h 15 ; sans aiguilles, l'horloge est à compléter.",
    fraction:
      "Bande ou disque partagés en parts égales ; droite graduée : chaque unité partagée, cases sous les fractions demandées.",
    dessin: "Dessins faits pour Glacis. « À colorier » les montre au trait, sans couleurs. La taille suit la largeur.",
    relier:
      "Un mot par point, séparés par « ; ». Avec les dessins, un mot de l'imagier (chat, lune, vélo…) devient son dessin.",
    etiquettes: "Mots ou syllabes à découper et à coller, séparés par « ; ».",
    frise: "Étapes ou périodes de même largeur, ou une frise graduée en années ; « ? » laisse une case à compléter.",
    graphique: "Un graphique en barres : « nom : nombre », séparés par « ; ». Les barres à dessiner restent vides.",
    sons: "Une case par syllabe (ou par son) : l'élève coche la case où il entend le son.",
    operation:
      "Les chiffres se placent tout seuls, un par case : unités sous les unités, virgules alignées (pour ×, nombres calés à droite).",
    reponse: "Une ligne pour écrire la réponse, ou des cases pour un nombre.",
  },
  /* les saisies du panneau de réglages d'un élément */
  brancherProps(zone, e) {
    // champs simples : la valeur (case cochée, nombre ou texte) est écrite dans la propriété de l'élément
    Atelier.tousLes("[data-k]", zone).forEach(i => {
      i.onkeydown = evenement => evenement.stopPropagation();
      i.onchange = () => {
        const k = i.dataset.k,
          avant = e[k];
        const nombre =
          i.type === "number" ||
          ["pas", "etiq", "interligne", "tailleCase", "largeurPremiereColonne", "esp", "billets"].includes(k);
        if (i.type === "checkbox") e[k] = i.checked;
        else e[k] = nombre ? +i.value : i.value;
        // changer le nombre de lignes garde la hauteur d'une ligne : la hauteur totale suit
        if (e.type === "tableau" && k === "lignes" && +avant > 0) e.h = (e.h / avant) * Math.max(1, +e.lignes || 1);
        // la taille des cases d'une opération change la largeur de l'élément
        if (k === "tailleCase") e.w = e.tailleCase * (e.colonnes || 1);
        Atelier.ajuster(e);
        Atelier.dessiner();
      };
    });
    // contenu du tableau en texte : une ligne par rangée, cellules séparées par « | » ; le tableau s'agrandit au besoin, sans jamais rétrécir
    Atelier.tousLes("[data-tab]", zone).forEach(i => {
      i.onkeydown = evenement => evenement.stopPropagation();
      i.onchange = () => {
        const lignes = i.value.split("\n").map(ligne => ligne.split("|").map(morceau => morceau.trim()));
        while (lignes.length > 1 && lignes[lignes.length - 1].every(cellule => !cellule)) lignes.pop();
        const avant = e.lignes;
        e.cases = lignes;
        e.colonnes = Math.max(e.colonnes, ...lignes.map(ligne => ligne.length));
        e.lignes = Math.max(e.lignes, lignes.length);
        if (e.lignes !== avant) e.h = (e.h / avant) * e.lignes;
        Atelier.ajuster(e);
        Atelier.dessiner();
      };
    });
    // lignes d'écriture : le texte modèle de chaque ligne, puis son style
    Atelier.tousLes("[data-l]", zone).forEach(
      i =>
        (i.onchange = () => {
          Atelier.ligne(e, +i.dataset.l).texte = i.value;
          Atelier.dessiner();
        })
    );
    Atelier.tousLes("[data-liste-atelier]", zone).forEach(
      i =>
        (i.onchange = () => {
          Atelier.ligne(e, +i.dataset.listeAtelier).style = i.value;
          Atelier.dessiner();
        })
    );
    // boutons d'action de l'élément (par exemple « Détacher ») et choix d'un dessin de l'imagier
    Atelier.tousLes("[data-a]", zone).forEach(bouton => (bouton.onclick = () => Atelier.objet(bouton.dataset.a)));
    Atelier.tousLes("[data-img]", zone).forEach(
      bouton =>
        (bouton.onclick = () => {
          e.nom = bouton.dataset.img;
          Atelier.dessiner();
        })
    );
    // recherche dans l'imagier : seuls les dessins dont le nom contient la recherche restent visibles, et les titres de catégorie se cachent
    const chI = $(".atImCherche", zone);
    if (chI)
      chI.oninput = () => {
        const recherche = Imagier.norm(chI.value);
        Atelier.tousLes("[data-img]", zone).forEach(
          bouton => (bouton.hidden = !!recherche && !Imagier.norm(bouton.title).includes(recherche))
        );
        Atelier.tousLes(".atImCat", zone).forEach(titre => (titre.hidden = !!recherche));
      };
  },
});

/* Banque de fiches de l'Atelier : le classement et les outils pour écrire les fiches.
   Les fiches sont organisées par domaines (les fiches enregistrées aussi).
   Couche : fonctions (atelier/). Emploie preparer/edt-horaires.js (les domaines de l'emploi du temps)
     et atelier-couleurs.js.
   Données : NIVEAUX (de la GS au CM2, CM1 et CM2 séparés), PARTIES (un découpage fixe de chaque domaine : nombres, calcul…
     écriture, code…), les thèmes ajoutés par les modules de banque*.js, rangés par domaine (ORDRE_DES_DOMAINES). Un thème est une fiche courte A5 et une fiche
     longue A4, écrites par une seule fonction ({a4, W} => blocs) : les deux formats existent toujours.
   Accroches : AtelierBanque.ajouter(domaine, thèmes) est appelé par chaque module de banque ; AtelierBanque.O offre les
     outils d'écriture (txt, sey, tab, colonnes…).
   Pourquoi ainsi : une fiche n'emploie que les objets de la palette de l'Atelier, pour que tout ce qu'elle montre se refasse
     à la main ; « note » est pour l'enseignant (corrigé, mots à dicter, graphèmes supposés connus), affichée dans la banque
     et dans les réglages de la fiche, jamais imprimée. */
import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { EdtHoraires } from "../preparer/edt-horaires.js";

/** Ce que fabrique un thème reçoit : le format (A4 ou non), son nom et la largeur utile de la page (mm).
 *  @typedef {{ a4: boolean, fmt: string, W: number }} FormatDeBanque */
/** Les réglages qu'un objet de fiche impose à son élément (les autres sont ceux de son type, Atelier.TYPES).
 *  @template {SorteDElement} Sorte @typedef {Partial<ReglagesParSorte[Sorte]>} ReglagesDObjet */
/** Un objet d'un bloc : [type d'élément, dx, dy, largeur, hauteur, réglages] (mm depuis le coin du bloc).
 *  @typedef {{ [Sorte in SorteDElement]: [Sorte, number, number, number, number, ReglagesDObjet<Sorte>] }[SorteDElement]} ObjetDeBloc */
/** @typedef {import("./atelier-fiches-banque.js").BlocDeFiche} BlocDeFiche */
/** Un thème tel qu'un module de banque l'écrit : un seul niveau (niveau) ou plusieurs (niveaux, un thème par niveau).
 *  @typedef {Omit<import("./atelier-fiches-banque.js").ThemeDeBanque, "niveau" | "domaine">
 *    & { niveau?: string, niveaux?: string[], domaine?: string }} ThemeAAjouter */

/* le résultat d'un calcul de la banque (les signes sont ceux qu'on écrit en classe) */
function resultatDuCalcul(
  /** @type {number} */ nombreA,
  /** @type {string} */ operateur,
  /** @type {number} */ nombreB
) {
  if (operateur === "+") return nombreA + nombreB;
  if (operateur === "−") return nombreA - nombreB;
  if (operateur === "×") return nombreA * nombreB;
  return nombreA / nombreB;
}

/* le classement des fiches de la banque (niveaux, parties des domaines, thèmes) et les outils pour les écrire */
/** La banque de fiches de l'Atelier : niveaux, parties des domaines, thèmes (chacun une fiche A5 et une fiche A4) et, dans
 *  `O`, les outils pour écrire une fiche (texte, lignes Seyès, tableau, opération, dessin…). */
const AtelierBanque = {
  NIVEAUX: ["GS", "CP", "CE1", "CE2", "CM1", "CM2"],
  PARTIES: /** @type {Record<string, Record<string, string>>} */ ({
    ma: {
      nombres: "Nombres",
      calcul: "Calcul",
      problemes: "Problèmes",
      mesures: "Grandeurs et mesures",
      geometrie: "Espace et géométrie",
      donnees: "Données",
    },
    fr: {
      ecriture: "Écriture",
      code: "Lecture : le code",
      comprehension: "Lecture : compréhension",
      grammaire: "Grammaire",
      conjugaison: "Conjugaison",
      orthographe: "Orthographe",
      vocabulaire: "Vocabulaire",
      redaction: "Rédaction",
    },
    qlm: { temps: "Le temps", espace: "L'espace", vivant: "Vivant, matière, objets", emc: "EMC" },
    hge: { histoire: "Histoire", geographie: "Géographie", emc: "EMC" },
    /* lot E (21 novembre 2026) : sciences et technologie (programme de cycle 2 de juin 2026), langues vivantes */
    sci: {
      vivant: "Le vivant",
      matiere: "La matière",
      corps: "Le corps humain, la santé",
      objets: "Les objets techniques",
    },
    lv: { lexique: "Lexique", communiquer: "Comprendre et parler", culture: "Culture" },
  }),
  /* les domaines de l'emploi du temps (fixes) ; lus à l'appel : ce module peut être placé n'importe où */
  domaines: () => EdtHoraires.DOMAINES,
  court: (/** @type {string} */ domaine) =>
    /** @type {Object<string, string>} */ (EdtHoraires.COURT)[domaine] ||
    /** @type {Object<string, string>} */ (EdtHoraires.DOMAINES)[domaine] ||
    "",
  /** @type {import("./atelier-fiches-banque.js").ThemeDeBanque[]} */
  themes: [],
  /* l'ordre des domaines dans la banque : les thèmes s'y rangent quel que soit l'ordre où les modules banque-*.js se
     chargent (un domaine absent de la liste va à la fin) */
  ORDRE_DES_DOMAINES: ["ma", "fr", "sci", "hge", "lv"],
  /** Un module de domaine ajoute ses thèmes : {id, niveau, sous, titre, note?, fabriquer:({a4, W}) => blocs ou [pages de blocs]} ;
   *  un modèle (gabarit) vaut pour plusieurs niveaux : {niveaux:[…]} donne un thème par niveau (id suivi du niveau).
   *  @param {string} dom @param {ThemeAAjouter[]} liste */
  ajouter(dom, liste) {
    const nouveaux = /** @type {import("./atelier-fiches-banque.js").ThemeDeBanque[]} */ ([]);
    for (const theme of liste) {
      if (!theme.niveaux) {
        nouveaux.push(/** @type {import("./atelier-fiches-banque.js").ThemeDeBanque} */ ({ domaine: dom, ...theme }));
        continue;
      }
      const { niveaux, ...x } = theme;
      for (const niveau of niveaux)
        nouveaux.push({ domaine: dom, ...x, niveau: niveau, id: x.id + "-" + niveau.toLowerCase() });
    }
    const rang = (/** @type {string} */ domaine) =>
      AtelierBanque.ORDRE_DES_DOMAINES.includes(domaine)
        ? AtelierBanque.ORDRE_DES_DOMAINES.indexOf(domaine)
        : AtelierBanque.ORDRE_DES_DOMAINES.length;
    const place = AtelierBanque.themes.findLastIndex(theme => rang(theme.domaine) <= rang(dom)) + 1;
    AtelierBanque.themes.splice(place, 0, ...nouveaux);
  },

  /* ---------- outils d'écriture des fiches ----------
     Un bloc : {consigne, i:icône, objets:[…], gap:écart dessous} ; un objet : [type, dx, dy, largeur, hauteur, réglages], en mm depuis le
     bord gauche de la zone utile et le haut du bloc (multiples de 4 : le demi-carreau de la grille). Hauteur 0 pour un
     texte : l'Atelier la mesure. Zone utile : 128 mm de large en A5, 192 mm en A4. */
  O: {
    /* texte ; t peut tenir sur plusieurs lignes (\n) */
    /** @param {number} dx @param {number} dy @param {number} w @param {string} texte @param {ReglagesDObjet<"texte">} [reglages]
     *  @returns {ObjetDeBloc} */
    texte: (dx, dy, w, texte, reglages = {}) => ["texte", dx, dy, w, 0, { texte: texte, taille: 13, ...reglages }],
    /* lignes Seyès : n lignes d'écriture, modèles (l : chaîne ou {t, s}) ; pas 2 (cahier) ou 3 (agrandi) */
    /** @param {number} dx @param {number} dy @param {number} w @param {number} n
     *  @param {Array<string | LigneDEcriture>} [liste] @param {number} [pas] @returns {ObjetDeBloc} */
    sey: (dx, dy, w, n, liste = [], pas = 2) => [
      "seyes",
      dx,
      dy,
      Math.floor(w / (4 * pas)) * 4 * pas,
      Math.max(1, n, liste.length) * 4 * pas,
      {
        pas,
        lignes: liste.map(ligne => (typeof ligne === "string" ? { texte: ligne, style: "" } : ligne)),
      },
    ],
    /** Fabrique une droite graduée (de … jusqu'à …). @param {number} dx @param {number} dy @param {number} w
     *  @param {ReglagesDObjet<"droite">} reglages @returns {ObjetDeBloc} */
    droiteGraduee: (dx, dy, w, reglages) => [
      "droite",
      dx,
      dy,
      w,
      16,
      { de: 0, jusqua: 10, pas: 1, etiq: 1, vides: "", ...reglages },
    ],
    /** Fabrique un tableau de nombres. @param {number} dx @param {number} dy @param {number} w
     *  @param {ReglagesDObjet<"tabnombres">} reglages @returns {ObjetDeBloc} */
    tableauNombres: (dx, dy, w, reglages) => [
      "tabnombres",
      dx,
      dy,
      w,
      (w / 10) * +(reglages.lignes || 1),
      { de: 0, lignes: 1, vides: "", ...reglages },
    ],
    /** Fabrique un tableau de numération. @param {number} dx @param {number} dy @param {number} w @param {number} h
     *  @param {ReglagesDObjet<"numeration">} reglages @returns {ObjetDeBloc} */
    tableauDeNumeration: (dx, dy, w, h, reglages) => [
      "numeration",
      dx,
      dy,
      w,
      h,
      { rangs: "du", lignes: 2, couleurs: true, ...reglages },
    ],
    /** Fabrique une balance. @param {number} dx @param {number} dy @param {string} gauche @param {string} droite
     *  @param {string} [etat] @param {number} [w] @param {number} [h] @returns {ObjetDeBloc} */
    bal: (dx, dy, gauche, droite, etat = "equilibre", w = 60, h = 36) => [
      "balance",
      dx,
      dy,
      w,
      h,
      { gauche: gauche, droite: droite, etat },
    ],
    /** @param {number} dx @param {number} dy @param {number} w @param {number} h @param {ReglagesDObjet<"figure">} [reglages]
     *  @returns {ObjetDeBloc} */
    fig: (dx, dy, w, h, reglages = {}) => ["figure", dx, dy, w, h, { forme: "carre", cotes: false, ...reglages }],
    /** Fabrique un quadrillage. @param {number} dx @param {number} dy @param {number} w @param {number} h
     *  @param {number} [pas] @param {ReglagesDObjet<"quadrillage">} [reglages] @returns {ObjetDeBloc} */
    quad: (dx, dy, w, h, pas = 5, reglages = {}) => [
      "quadrillage",
      dx,
      dy,
      w,
      h,
      { pas, style: "lignes", axe: "aucun", ...reglages },
    ],
    /** Fabrique un pictogramme de consigne. @param {number} dx @param {number} dy @param {string} i @param {number} [w]
     *  @returns {ObjetDeBloc} */
    ico: (dx, dy, i, w = 6) => ["icone", dx, dy, w, w, { i }],
    /* modèle d'écriture : foncé, très clair, en pointillés */
    M: (/** @type {string} */ texte) => ({ texte: texte, style: "plein" }),
    C: (/** @type {string} */ texte) => ({ texte: texte, style: "clair" }),
    P: (/** @type {string} */ texte) => ({ texte: texte, style: "pointille" }),
    /* une liste d'items en colonnes (un texte par colonne), interligne double pour écrire : renvoie les objets */
    /** @param {number} dx @param {number} dy @param {number} largeurPage @param {Array<string | number>} items
     *  @param {number} nombreColonnes @param {ReglagesDObjet<"texte">} [reglages] @returns {ObjetDeBloc[]} */
    colonnes(dx, dy, largeurPage, items, nombreColonnes, reglages = {}) {
      const liste = /** @type {ObjetDeBloc[]} */ ([]),
        largeurColonne = Math.floor(largeurPage / nombreColonnes / 4) * 4;
      for (let k = 0; k < nombreColonnes; k++) {
        const part = items.filter((_, i) => i % nombreColonnes === k);
        if (part.length)
          liste.push(
            AtelierBanque.O.texte(dx + k * largeurColonne, dy, largeurColonne - 4, part.join("\n"), {
              taille: 14,
              interligne: 2,
              ...reglages,
            })
          );
      }
      return liste;
    },
    /* calcul : « 8 + 5 = ........ » et sa réponse (pour la note) */
    /** @returns {[string, string]} la ligne à compléter et la même avec sa réponse */
    calc: (/** @type {number} */ nombreA, /** @type {string} */ operateur, /** @type {number} */ nombreB) => {
      const resultat = resultatDuCalcul(nombreA, operateur, nombreB);
      return [`${nombreA} ${operateur} ${nombreB} = ........`, `${nombreA} ${operateur} ${nombreB} = ${resultat}`];
    },
    /** @returns {string} */
    pts: (n = 12) => ".".repeat(n),
    /* des objets posés à la suite sur une largeur W, à la ligne quand ils ne tiennent plus : [[largeur, hauteur, (dx, dy) => objet]] */
    /** @param {Array<[number, number, (dx: number, dy: number) => ObjetDeBloc]>} items @param {number} largeurPage
     *  @param {number} [gap] @param {number} [dy0] @returns {ObjetDeBloc[]} */
    flux(items, largeurPage, gap = 8, dy0 = 0) {
      let x = 0,
        y = dy0,
        hauteurLigne = 0;
      const elements = /** @type {ObjetDeBloc[]} */ ([]);
      for (const [largeur, hauteur, fabrique] of items) {
        if (x && x + largeur > largeurPage) {
          x = 0;
          y += hauteurLigne + gap;
          hauteurLigne = 0;
        }
        elements.push(fabrique(x, y));
        x += largeur + gap;
        hauteurLigne = Math.max(hauteurLigne, hauteur);
      }
      return elements;
    },
    /* tableau (cases : une liste de rangées), opération posée, zone de réponse (lignes ou cases), schéma en barres ;
       largeur et hauteur des trois derniers calculées par l'Atelier */
    /** @param {number} dx @param {number} dy @param {number} w @param {(?string | number)[][]} cases
     *  @param {ReglagesDObjet<"tableau"> & { hauteurLigne?: number }} [reglages] @returns {ObjetDeBloc} */
    tab: (dx, dy, w, cases, reglages = {}) => {
      const { hauteurLigne: hauteurLigne = 8, ...reste } = reglages;
      return [
        "tableau",
        dx,
        dy,
        w,
        hauteurLigne * cases.length,
        {
          lignes: cases.length,
          colonnes: Math.max(...cases.map(ligne => ligne.length)),
          cases: /** @type {(?string[])[]} */ (cases),
          entete: true,
          titres1: false,
          largeurPremiereColonne: 1,
          taille: 12,
          aligne: "centre",
          ...reste,
        },
      ];
    },
    /** Fabrique une opération à compléter. @param {number} dx @param {number} dy @param {string} operateur
     *  @param {number | string} nombreA @param {number | string} nombreB @param {ReglagesDObjet<"operation">} [reglages]
     *  @returns {ObjetDeBloc} */
    operationPosee: (dx, dy, operateur, nombreA, nombreB, reglages = {}) => [
      "operation",
      dx,
      dy,
      0,
      0,
      {
        operation: operateur,
        premier: String(nombreA),
        second: String(nombreB),
        tailleCase: 6,
        ret: operateur !== "÷",
        grille: true,
        avecResultat: false,
        colonnes: 0,
        ...reglages,
      },
    ],
    /** Fabrique une zone de réponse. @param {number} dx @param {number} dy @param {number} w @param {string} [label]
     *  @param {ReglagesDObjet<"reponse">} [reglages] @returns {ObjetDeBloc} */
    reponse: (dx, dy, w, label = "Réponse :", reglages = {}) => [
      "reponse",
      dx,
      dy,
      w,
      0,
      { forme: "lignes", label, n: 1, esp: 10, style: "pointille", nbc: 3, ...reglages },
    ],
    /** Fabrique une rangée de cases à remplir. @param {number} dx @param {number} dy @param {number} n
     *  @param {string} [label] @param {ReglagesDObjet<"reponse">} [reglages] @returns {ObjetDeBloc} */
    cases: (dx, dy, n, label = "", reglages = {}) => [
      "reponse",
      dx,
      dy,
      0,
      0,
      { forme: "cases", label, n: 1, esp: 10, style: "pointille", nbc: n, ...reglages },
    ],
    /** Fabrique un diagramme en barres. @param {number} dx @param {number} dy @param {number} w
     *  @param {ReglagesDObjet<"barres">} [reglages] @returns {ObjetDeBloc} */
    bar: (dx, dy, w, reglages = {}) => [
      "barres",
      dx,
      dy,
      w,
      0,
      { modele: "parties", parts: "?", total: "?", haut: "", bas: "", ecart: "?", nbp: 4, part: "?", ...reglages },
    ],
    /* matériel de numération, horloge, monnaie, fraction (tailles calculées par l'Atelier, sauf largeurs données) */
    /** @param {number} dx @param {number} dy @param {ReglagesDObjet<"materiel">} [reglages] @returns {ObjetDeBloc} */
    mat: (dx, dy, reglages = {}) => [
      "materiel",
      dx,
      dy,
      0,
      0,
      { modele: "base10", centaines: 0, dizaines: 0, unites: 0, n: 0, cote: 3, ...reglages },
    ],
    /** Fabrique une horloge. @param {number} dx @param {number} dy @param {number} w @param {string} heure
     *  @param {ReglagesDObjet<"horloge">} [reglages] @returns {ObjetDeBloc} */
    horl: (dx, dy, w, heure, reglages = {}) => [
      "horloge",
      dx,
      dy,
      w,
      0,
      { heure, aiguilles: true, chiffres: true, minutes: false, numerique: "aucun", ...reglages },
    ],
    /** @param {number} dx @param {number} dy @param {number} w @param {string} valeurs @param {ReglagesDObjet<"monnaie">} [reglages]
     *  @returns {ObjetDeBloc} */
    mon: (dx, dy, w, valeurs, reglages = {}) => ["monnaie", dx, dy, w, 0, { valeurs, billets: 0.35, ...reglages }],
    /** Fabrique une fraction dessinée. @param {number} dx @param {number} dy @param {number} w @param {number} h
     *  @param {ReglagesDObjet<"fraction">} [reglages] @returns {ObjetDeBloc} */
    frac: (dx, dy, w, h, reglages = {}) => [
      "fraction",
      dx,
      dy,
      w,
      h,
      { modele: "bande", n: 4, partsColoriees: 0, unites: 2, vides: "", ...reglages },
    ],
    /* des horloges côte à côte (une rangée) : [[heure, réglages]] */
    /** @param {(string | ReglagesDObjet<"horloge">)[][]} liste [heure, réglages propres à cette horloge] @param {number} [w]
     *  @param {number} [pas]
     *  @param {ReglagesDObjet<"horloge">} [reglages] @returns {ObjetDeBloc[]} */
    horloges: (liste, w = 36, pas = 46, reglages = {}) =>
      liste.map(([h, x = {}], i) =>
        AtelierBanque.O.horl(i * pas, 0, w, /** @type {string} */ (h), {
          ...reglages,
          .../** @type {ReglagesDObjet<"horloge">} */ (x),
        })
      ),
    /* dessin de l'imagier, relier, étiquettes, frise, graphique, cases sons (hauteurs calculées par l'Atelier) */
    /** @param {number} dx @param {number} dy @param {number} w @param {string} nom @param {ReglagesDObjet<"dessin">} [reglages]
     *  @returns {ObjetDeBloc} */
    image: (dx, dy, w, nom, reglages = {}) => [
      "dessin",
      dx,
      dy,
      w,
      w,
      { nom, enNoirEtBlanc: false, mot: "", cadre: false, taille: 14, ...reglages },
    ],
    /** Fabrique un exercice « relier ». @param {number} dx @param {number} dy @param {number} w @param {string} gauche
     *  @param {string} droite @param {ReglagesDObjet<"relier">} [reglages] @returns {ObjetDeBloc} */
    rel: (dx, dy, w, gauche, droite, reglages = {}) => [
      "relier",
      dx,
      dy,
      w,
      0,
      {
        gauche: gauche,
        droite: droite,
        dessinsAGauche: false,
        dessinsADroite: false,
        taille: 15,
        pas: 14,
        ...reglages,
      },
    ],
    /** Fabrique des étiquettes. @param {number} dx @param {number} dy @param {number} w @param {string} mots
     *  @param {ReglagesDObjet<"etiquettes">} [reglages] @returns {ObjetDeBloc} */
    etq: (dx, dy, w, mots, reglages = {}) => [
      "etiquettes",
      dx,
      dy,
      w,
      0,
      { mots, style: "decouper", taille: 16, ...reglages },
    ],
    /** Fabrique une frise. @param {number} dx @param {number} dy @param {number} w
     *  @param {ReglagesDObjet<"frise">} [reglages] @returns {ObjetDeBloc} */
    frise: (dx, dy, w, reglages = {}) => [
      "frise",
      dx,
      dy,
      w,
      0,
      {
        modele: "segments",
        cases: "",
        vides: "",
        bornes: "",
        de: 2000,
        jusqua: 2026,
        pas: 1,
        etiq: 5,
        evenements: "",
        taille: 12,
        ...reglages,
      },
    ],
    /** Fabrique un graphique. @param {number} dx @param {number} dy @param {number} w @param {number} h
     *  @param {string} donnees @param {ReglagesDObjet<"graphique">} [reglages] @returns {ObjetDeBloc} */
    graph: (dx, dy, w, h, donnees, reglages = {}) => [
      "graphique",
      dx,
      dy,
      w,
      h,
      { donnees, modele: "barres", vides: "", max: 0, pas: 0, titre: "", taille: 11, ...reglages },
    ],
    /** @param {number} dx @param {number} dy @param {number} n @param {ReglagesDObjet<"sons"> & { h?: number }} [reglages]
     *  @returns {ObjetDeBloc} */
    sons: (dx, dy, n, reglages = {}) => {
      const { h = 9, ...x } = reglages;
      return ["sons", dx, dy, 0, h, { n, caseColoriee: 0, forme: "cases", ...x }];
    },
    /* des dessins en grille (n par rangée, côté s) ; plus(nom, x, y) ajoute des objets sous chacun (cases, mot…) */
    /** @param {string[]} noms @param {number} largeurPage @param {number} n @param {number} [tailleImage]
     *  @param {ReglagesDObjet<"dessin">} [reglages]
     *  @param {?(nom: string, x: number, y: number, pas: number) => ObjetDeBloc[]} [plus] @param {number} [hauteurLigne]
     *  @returns {ObjetDeBloc[]} */
    dessins(noms, largeurPage, n, tailleImage = 22, reglages = {}, plus = null, hauteurLigne = 0) {
      const pas = Math.floor(largeurPage / n),
        elements = /** @type {ObjetDeBloc[]} */ ([]);
      noms.forEach((nom, i) => {
        const x = (i % n) * pas + (pas - tailleImage) / 2,
          y = Math.floor(i / n) * (tailleImage + 6 + hauteurLigne);
        elements.push(AtelierBanque.O.image(x, y, tailleImage, nom, reglages));
        if (plus) elements.push(...plus(nom, (i % n) * pas, y + tailleImage + 2, pas));
      });
      return elements;
    },
    /* des opérations à calculer, rangées par rangées de n (une rangée = un bloc : sa hauteur suit la plus haute) */
    /** @param {[string, number | string, number | string][]} ops @param {number} largeurPage @param {string} [consigne]
     *  @param {string} [i] @param {ReglagesDObjet<"operation">} [reglages] @returns {BlocDeFiche[]} */
    operations(ops, largeurPage, consigne = "Calcule.", i = "ecris", reglages = {}) {
      const n = largeurPage > 150 ? 3 : 2,
        pas = Math.floor(largeurPage / n / 4) * 4,
        blocs = /** @type {BlocDeFiche[]} */ ([]);
      for (let k = 0; k < ops.length; k += n)
        blocs.push({
          ...(k ? {} : { consigne: consigne, i }),
          objets: ops
            .slice(k, k + n)
            .map(([operateur, nombreA, nombreB], j) =>
              AtelierBanque.O.operationPosee(j * pas, 0, operateur, nombreA, nombreB, reglages)
            ),
        });
      return blocs;
    },
    /* un problème : l'énoncé sous sa consigne, puis un cadre « Je cherche » (avec un schéma en barres s'il est donné) et la
       réponse : une phrase à compléter, ou une zone « Réponse : » si reponse est vide */
    /** @param {number} largeurPage @param {string} enonce @param {string} reponse @param {number} [h]
     *  @param {string} [consigne] @param {?ReglagesDObjet<"barres">} [schema] @returns {BlocDeFiche[]} */
    probleme: (largeurPage, enonce, reponse, h = 28, consigne = "Lis le problème, puis cherche.", schema = null) => [
      {
        consigne: consigne,
        i: "cherche",
        objets: [AtelierBanque.O.texte(0, 0, largeurPage, enonce, { taille: 14, interligne: 1.4 })],
        gap: 4,
      },
      {
        objets: [
          AtelierBanque.O.fig(0, 0, largeurPage, h),
          AtelierBanque.O.texte(4, 2, 40, "Je cherche", { taille: 10, couleur: COULEURS_ATELIER.encreBleue }),
          ...(schema ? [AtelierBanque.O.bar(4, 8, largeurPage - 8, schema)] : []),
          reponse
            ? AtelierBanque.O.texte(0, h + 4, largeurPage, reponse, { taille: 14 })
            : AtelierBanque.O.reponse(0, h + 2, largeurPage),
        ],
      },
    ],
  },
  /* contrôle d'une égalité de balance (essais) : « 8 + 5 », « 13 », « 3 × 4 » ; null si elle a une case à remplir */
  /** @returns {?number} */
  valeur(/** @type {string} */ texte) {
    const calcul = String(texte).replace(/\s/g, "").replace(/×/g, "*").replace(/[−–]/g, "-").replace(/,/g, ".");
    if (!/^[\d.+\-*]+$/.test(calcul) || !/\d/.test(calcul) || /\.\./.test(calcul)) return null;
    let total = 0;
    for (const terme of calcul.split(/(?=[+-])/)) {
      const produit = terme.replace(/^[+-]/, "");
      total += (terme[0] === "-" ? -1 : 1) * produit.split("*").reduce((cumul, facteur) => cumul * +facteur, 1);
    }
    return Math.round(total * 1000) / 1000;
  },
};

export { AtelierBanque };

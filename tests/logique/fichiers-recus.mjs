/* Aide des tests de fichiers reçus : prendre un fichier sain et y changer chaque valeur à son tour, pour vérifier que
   le contrôle les regarde TOUTES (et pas seulement celles auxquelles un test a pensé). Sert aux tableaux et aux séances
   de rituels ; ne contient aucun test. */

/** Un piège sans danger : s'il devenait une balise, il laisserait une trace. */
const PIEGE = `"><img src=x onerror="window.__piege=1"><b title="`;

/** Les chemins de toutes les valeurs simples d'un objet, avec leur valeur : [["prefs", "lignes", "taille"], 6].
 *  @param {unknown} objet @param {string[]} [chemin] @returns {Array<[string[], unknown]>} */
function valeurs(objet, chemin = []) {
  if (!objet || typeof objet !== "object") return [[chemin, objet]];
  return Object.entries(objet).flatMap(([cle, contenu]) => valeurs(contenu, [...chemin, cle]));
}

/** Une copie de l'objet où une seule valeur a changé.
 *  @template Objet @param {Objet} objet @param {string[]} chemin @param {unknown} valeur @returns {Objet} */
function avecUneAutreValeur(objet, chemin, valeur) {
  const copie = structuredClone(objet);
  let contenant = /** @type {any} */ (copie);
  for (const cle of chemin.slice(0, -1)) contenant = contenant[cle];
  contenant[/** @type {string} */ (chemin.at(-1))] = valeur;
  return copie;
}

const EFFACEMENTS = [{ trajet: [[0.1, 0.2]], rayonX: 0.01, rayonY: 0.01 }],
  ENCRE = [{ outil: "s", couleur: "#112233", epaisseur: 3, valeursParPoint: 2, points: "10,10,20,20" }],
  PIXEL =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** Un fichier de tableau qui remplit chaque sorte de réglage, comme Glacis les écrit. */
const TABLEAU_COMPLET = {
  type: "blanc",
  cases: ["1", 2],
  bande: [1, 2],
  dessin: PIXEL,
  prefs: {
    couleursNum: "classique",
    blanc: {
      elements: [
        { id: "a", kind: "bulle", police: "cursive", texte: "un", lignes: 3, largeur: 34, taille: 2.6, x: 0.4, y: 0.1 },
        { id: "b", kind: "image", src: PIXEL, w: 8, x: 0.6, y: 0.5, nom: "dessin" },
        { id: "c", kind: "fleche", forme: "courbe", couleur: "#d23b3b", trait: 2, dx: 0.1, dy: 0.1, courbure: 0.2 },
      ],
      reglure: "seyes2",
      styleFleche: { forme: "droite", couleur: "#d23b3b", trait: 2 },
      encre: ENCRE,
    },
    lignes: {
      taille: 6,
      marge: true,
      lignage: "seyes2",
      aide: true,
      modele: { lignes: { 0: "le chat" }, marge: { 0: "5" }, gris: false, pas: 2 },
      marques: [{ outil: "S", couleur: "#112233", points: [[0.1, 0.1]], effacements: EFFACEMENTS }],
      remplis: { 0: "#112233" },
      effacements: { 0: EFFACEMENTS },
    },
    maths: {
      debut: 0,
      fin: 20,
      pas: 1,
      numeration: true,
      diz: 2,
      unites: 3,
      nombresEnPlus: [25, 38],
      nombreActif: 1,
      actionDesNombres: "comparer",
      additionMontree: true,
      reponseMontree: true,
      representationsDifferentes: true,
      stylesDesNombres: [{ couleur: "#112233", repr: "barre", forme: "rond", sens: "h" }],
      manip: {
        on: true,
        items: [{ id: "a", rang: "d", x: 0.4, y: 0.4, couleurs: ["#112233", 1], sens: "h", nombre: 1 }],
      },
      zoom: "1.25",
      retourOutils: { paquet: true },
      boitesStyle: {
        repr: "boite",
        couleur: "#112233",
        cinq: true,
        teintes: ["#112233"],
        couleursDesRangs: { unites: "#112233" },
      },
      encre: ENCRE,
    },
    ops: {
      operation: "add",
      premier: "478",
      second: "356",
      chiffresPremier: 3,
      decimalesDuQuotient: 0,
      avecExplication: true,
      liste: [{ operation: "div", premier: "47", second: "3", decimalesDuQuotient: 1, posees: true }],
      operationChoisie: 0,
      signe: "+",
    },
    lecture: {
      mode: "ecrites",
      couleurs: 2,
      ponts: true,
      taille: 3,
      source: { type: "texte", nom: "doc", chemin: ["a"] },
      texte: "Le chat dort.",
      recents: [{ nom: "r.txt", chemin: ["b"] }],
      positions: { texte: 0 },
      syllabaire: { forme: "CV", mode: "classeur", couleurs: true, tempo: 3 },
    },
    geometrie: {
      figures: [
        { id: "f", type: "rectangle", x: 10, y: 10, w: 100, h: 50, angle: 0, couleur: "#112233", plein: true },
        { id: "g", type: "regle", x: 10, y: 10, longueur: 20, mesures: [{ x: 5, y: 5, texte: "5 cm" }] },
        { id: "h", type: "trait", points: [[1, 2]], effacements: EFFACEMENTS },
      ],
      quadrillage: true,
      epaisseur: 2,
      zoom: 1,
    },
  },
};

/** Les places d'un fichier de tableau où l'enseignant écrit ce qu'il veut (un rang de liste ou de ligne s'écrit « # »). */
const TEXTES_DU_TABLEAU = [
  "cases.#",
  "prefs.blanc.elements.#.texte",
  "prefs.blanc.elements.#.nom",
  "prefs.lignes.modele.lignes.#",
  "prefs.lignes.modele.marge.#",
  "prefs.lecture.source.nom",
  "prefs.lecture.source.chemin.#",
  "prefs.lecture.texte",
  "prefs.lecture.recents.#.nom",
  "prefs.lecture.recents.#.chemin.#",
  "prefs.geometrie.figures.#.mesures.#.texte",
];
/** Le nom d'une place : le chemin d'une valeur, sans les rangs. @param {string[]} chemin */
const placeDuChemin = chemin => chemin.map(cle => (/^\d+$/.test(cle) ? "#" : cle)).join(".");

export { avecUneAutreValeur, PIEGE, placeDuChemin, TABLEAU_COMPLET, TEXTES_DU_TABLEAU, valeurs };

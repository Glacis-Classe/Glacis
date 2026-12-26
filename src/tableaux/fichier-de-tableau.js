/* Tableaux, contrôle d'un fichier reçu (séance, .tableau.json d'Explorer ou des Documents) avant de l'ouvrir : chaque
   valeur doit avoir la forme que Glacis lui donne lui-même.
   Couche : fonctions (tableaux/) ; ne dépend d'aucun autre module des tableaux.
   Données : aucune ; reçoit le contenu du fichier, noms entiers, et rend la raison du refus.
   Accroches : aucune ; appelé par Tableau.refusFichier (tableaux.js). Essais : tests/logique/tableaux.test.js et
     tests/fichiers_pieges.py.
   Pourquoi ainsi : un fichier peut venir d'un collègue. La description FORMES dit, réglage par réglage, ce qui est
     attendu : un nombre, un compte (un nombre entier borné, quand Glacis dessine autant de lignes, de cases ou de
     graduations), un oui ou non, un nom de réglage, un texte écrit par l'enseignant, une image. Seuls les textes
     écrits à une place prévue pour eux gardent tous leurs caractères (ils sont protégés à l'affichage). Un réglage
     absent de la description (une version plus récente, un ancien nom) suit la règle la plus stricte. Ajouter un réglage
     de tableau demande donc de l'ajouter ici s'il contient un texte libre ou une image. */
import { imageIntegree } from "../coeur/page.js";

/** La forme attendue d'une valeur : une sorte (clé de REFUS_PAR_SORTE), une liste ([forme de chaque élément]), ou un
 *  objet ({réglage: sa forme}, « * » pour toutes les clés d'un objet dont les clés sont libres).
 *  @typedef {string | FormeDeListe | FormeDObjet} FormeAttendue */
/** Une liste, décrite par la forme de tous ses éléments. @typedef {FormeAttendue[]} FormeDeListe */
/** Un objet, réglage par réglage. @typedef {{[reglage: string]: FormeAttendue}} FormeDObjet */

/** Ce qui ferait sortir un réglage d'un attribut, ou charger une adresse par une feuille de style. */
const MAUVAIS = /[<>"`]|url\s*\(|image-set\s*\(|expression\s*\(|javascript\s*:/i;
/** Un nombre écrit en texte, comme le rend un champ de la page (« 1.25 ») : des réglages l'ont gardé ainsi (le zoom de la
 *  Numération). */
const NOMBRE_ECRIT = /^-?\d{1,15}(\.\d{1,15})?$/;
const TEXTE_AU_PLUS = 200000,
  VALEURS_AU_PLUS = 200000,
  PROFONDEUR_AU_PLUS = 16,
  CASES_AU_PLUS = 5000,
  COMPTE_AU_PLUS = 20000,
  PETIT_COMPTE_AU_PLUS = 100;

const NOMBRE = "nombre",
  COMPTE = "compte",
  PETIT_COMPTE = "petit compte",
  OUI_NON = "oui ou non",
  REGLAGE = "réglage",
  TEXTE = "texte écrit",
  IMAGE = "image",
  AUTRE = "autre";

/** Les points d'un tracé : une liste de couples de nombres. @type {FormeAttendue} */
const POINTS = [[NOMBRE]];
/** Un passage de gomme (tableaux/outils-lignes.js). @type {FormeAttendue} */
const EFFACEMENTS = [{ trajet: POINTS, rayonX: NOMBRE, rayonY: NOMBRE }];
/** Les traits d'encre d'un tableau (coeur/encre-traits.js) ; leurs points sont une suite de nombres en texte.
 *  @type {FormeAttendue} */
const ENCRE = [{ outil: REGLAGE, couleur: REGLAGE, epaisseur: NOMBRE, valeursParPoint: NOMBRE, points: REGLAGE }];
/** Les éléments posés du tableau blanc ou des lignes (tableaux/blanc-elements.js). @type {FormeAttendue} */
const ELEMENTS_POSES = {
  elements: [
    {
      id: REGLAGE,
      kind: REGLAGE,
      x: NOMBRE,
      y: NOMBRE,
      texte: TEXTE,
      nom: TEXTE,
      police: REGLAGE,
      taille: NOMBRE,
      src: IMAGE,
      w: NOMBRE,
      lignes: PETIT_COMPTE,
      largeur: NOMBRE,
      forme: REGLAGE,
      couleur: REGLAGE,
      trait: NOMBRE,
      dx: NOMBRE,
      dy: NOMBRE,
      courbure: NOMBRE,
      coude: NOMBRE,
    },
  ],
  reglure: REGLAGE,
  styleFleche: { forme: REGLAGE, couleur: REGLAGE, trait: NOMBRE },
  encre: ENCRE,
};
/** Le tableau avec lignages (ReglagesDesLignes, tableaux.js) ; les couleurs des outils ne sont pas décrites : la règle
 *  stricte leur convient. @type {FormeAttendue} */
const LIGNES = {
  taille: NOMBRE,
  marge: OUI_NON,
  feuille: REGLAGE,
  lignage: REGLAGE,
  cote: REGLAGE,
  aide: OUI_NON,
  modele: { lignes: { "*": TEXTE }, marge: { "*": TEXTE }, texte: TEXTE, gris: OUI_NON, pas: NOMBRE },
  bande: REGLAGE,
  remplirPar: REGLAGE,
  marques: [{ outil: REGLAGE, couleur: REGLAGE, points: POINTS, effacements: EFFACEMENTS }],
  remplis: { "*": REGLAGE },
  couleursL: { "*": REGLAGE },
  effacements: { "*": EFFACEMENTS },
};
/** La Numération (ReglagesDesMaths, tableaux.js) ; les couleurs gardées d'un paquet et la provenance de ses éléments
 *  sont des listes emboîtées ; la forme du tracé n'est pas décrite : la règle stricte lui convient.
 *  @type {FormeAttendue} */
const NUMERATION = {
  debut: COMPTE,
  fin: COMPTE,
  pas: COMPTE,
  centaines: OUI_NON,
  quad: OUI_NON,
  numeration: OUI_NON,
  bande: OUI_NON,
  boites: OUI_NON,
  diz: NOMBRE,
  unites: NOMBRE,
  cent: NOMBRE,
  mill: NOMBRE,
  cacheNombre: OUI_NON,
  nombresEnPlus: [NOMBRE],
  nombreActif: PETIT_COMPTE,
  actionDesNombres: REGLAGE,
  additionMontree: OUI_NON,
  reponseMontree: OUI_NON,
  representationsDifferentes: OUI_NON,
  stylesDesNombres: [{ couleur: REGLAGE, repr: REGLAGE, forme: REGLAGE, sens: REGLAGE }],
  manip: {
    on: OUI_NON,
    items: [
      {
        id: REGLAGE,
        rang: REGLAGE,
        x: NOMBRE,
        y: NOMBRE,
        numero: NOMBRE,
        couleur: REGLAGE,
        couleurs: AUTRE,
        sens: REGLAGE,
        nombre: PETIT_COMPTE,
        provenance: AUTRE,
      },
    ],
  },
  zoom: NOMBRE,
  paquetForme: REGLAGE,
  retourOutils: { "*": OUI_NON },
  garderCouleurs: OUI_NON,
  pinceau: REGLAGE,
  boitesStyle: {
    repr: REGLAGE,
    forme: REGLAGE,
    couleur: REGLAGE,
    couleur2: REGLAGE,
    cinq: OUI_NON,
    sens: REGLAGE,
    total: OUI_NON,
    fond: REGLAGE,
    teintes: [REGLAGE],
    couleursDesRangs: { "*": REGLAGE },
  },
  encre: ENCRE,
};
/** Les opérations posées et celles de l'ancien tableau (tableaux/operations.js, ReglagesDesOps).
 *  @type {FormeAttendue} */
const OPERATIONS = {
  operation: REGLAGE,
  premier: REGLAGE,
  second: REGLAGE,
  chiffresPremier: NOMBRE,
  chiffresSecond: NOMBRE,
  decimales: NOMBRE,
  decimalesDuQuotient: PETIT_COMPTE,
  avecExplication: OUI_NON,
  posees: OUI_NON,
  multiples: OUI_NON,
  avecIllustration: OUI_NON,
  taille: NOMBRE,
  liste: [
    {
      operation: REGLAGE,
      premier: REGLAGE,
      second: REGLAGE,
      decimalesDuQuotient: PETIT_COMPTE,
      posees: OUI_NON,
      multiples: OUI_NON,
      avecIllustration: OUI_NON,
    },
  ],
  operationChoisie: NOMBRE,
  colonnes: NOMBRE,
  signe: REGLAGE,
  nombre: NOMBRE,
  encre: ENCRE,
};
/** La Lecture et son syllabaire (tableaux/lecture.js, lecture-syllabaire.js). @type {FormeAttendue} */
const LECTURE = {
  mode: REGLAGE,
  blocs: OUI_NON,
  couleurs: NOMBRE,
  ponts: OUI_NON,
  muettes: OUI_NON,
  eFinal: OUI_NON,
  police: REGLAGE,
  taille: NOMBRE,
  zoom: NOMBRE,
  teintes: { premiere: REGLAGE, deuxieme: REGLAGE, troisieme: REGLAGE, muettes: REGLAGE },
  interligne: NOMBRE,
  source: { type: REGLAGE, nom: TEXTE, chemin: [TEXTE] },
  texte: TEXTE,
  vue: REGLAGE,
  affichage: REGLAGE,
  recents: [{ nom: TEXTE, chemin: [TEXTE] }],
  positions: { "*": NOMBRE },
  syllabaire: {
    forme: REGLAGE,
    mode: REGLAGE,
    police: REGLAGE,
    couleurs: OUI_NON,
    pont: OUI_NON,
    tempo: NOMBRE,
  },
  encre: ENCRE,
};
/** La Géométrie : ses figures et ses instruments posés (tableaux/geometrie.js). @type {FormeAttendue} */
const GEOMETRIE = {
  figures: [
    {
      id: REGLAGE,
      type: REGLAGE,
      x: NOMBRE,
      y: NOMBRE,
      w: NOMBRE,
      h: NOMBRE,
      angle: NOMBRE,
      longueur: COMPTE,
      rayon: NOMBRE,
      couleur: REGLAGE,
      plein: OUI_NON,
      mine: REGLAGE,
      epaisseur: NOMBRE,
      points: POINTS,
      sommets: POINTS,
      mesures: [{ x: NOMBRE, y: NOMBRE, texte: TEXTE }],
      effacements: EFFACEMENTS,
    },
  ],
  quadrillage: OUI_NON,
  aimant: OUI_NON,
  couleur: REGLAGE,
  plein: OUI_NON,
  mine: REGLAGE,
  epaisseur: NOMBRE,
  ecartement: NOMBRE,
  zoom: NOMBRE,
  encre: ENCRE,
};
/** Les réglages d'un fichier de tableau (ReglagesDuTableau, tableaux.js), un tableau par clé. @type {FormeAttendue} */
const FORMES = {
  type: REGLAGE,
  couleursNum: REGLAGE,
  blanc: ELEMENTS_POSES,
  lignesEl: ELEMENTS_POSES,
  lignes: LIGNES,
  maths: NUMERATION,
  ops: OPERATIONS,
  lecture: LECTURE,
  geometrie: GEOMETRIE,
};

/** Le refus d'une valeur qui n'a pas la forme attendue, avec l'endroit où elle est.
 *  @param {string[]} chemin les clés qui mènent à elle */
const valeurNonValide = chemin => `valeur non valide (${chemin.join(" › ")})`;
/** Un objet ordinaire (ni liste, ni null). @param {unknown} valeur @returns {valeur is Object<string, unknown>} */
const estUnObjet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur);
/** Un nombre entier qui ne dépasse pas la borne. @param {unknown} valeur @param {number} borne */
const estUnCompte = (valeur, borne) => Number.isInteger(valeur) && Math.abs(/** @type {number} */ (valeur)) <= borne;
/** Un nom de réglage qui toucherait aux objets du navigateur, ou qui sortirait d'un attribut. @param {string} cle */
const nomDeReglageInterdit = cle =>
  cle === "__proto__" || cle === "constructor" || cle === "prototype" || MAUVAIS.test(cle);

/** Le contrôle d'une valeur seule, selon sa sorte : rend la raison du refus, ou "" si elle convient.
 *  @type {Record<string, (valeur: unknown, chemin: string[]) => string>} */
const REFUS_PAR_SORTE = {
  [NOMBRE](valeur, chemin) {
    if (typeof valeur === "number") return Number.isFinite(valeur) ? "" : "nombre non valide";
    return typeof valeur === "string" && NOMBRE_ECRIT.test(valeur) ? "" : valeurNonValide(chemin);
  },
  [COMPTE]: (valeur, chemin) => (estUnCompte(valeur, COMPTE_AU_PLUS) ? "" : valeurNonValide(chemin)),
  [PETIT_COMPTE]: (valeur, chemin) => (estUnCompte(valeur, PETIT_COMPTE_AU_PLUS) ? "" : valeurNonValide(chemin)),
  [OUI_NON]: (valeur, chemin) => (typeof valeur === "boolean" ? "" : valeurNonValide(chemin)),
  [REGLAGE]: (valeur, chemin) => (typeof valeur === "string" && !MAUVAIS.test(valeur) ? "" : valeurNonValide(chemin)),
  [TEXTE](valeur, chemin) {
    if (typeof valeur !== "string") return valeurNonValide(chemin);
    return valeur.length > TEXTE_AU_PLUS ? "texte trop long" : "";
  },
  [IMAGE]: valeur => (valeur === "" || imageIntegree(valeur) ? "" : "image non valide"),
  // un réglage absent de la description : sa valeur est sans danger, quelle que soit sa sorte
  [AUTRE](valeur, chemin) {
    if (typeof valeur === "boolean") return "";
    return REFUS_PAR_SORTE[typeof valeur === "number" ? NOMBRE : REGLAGE](valeur, chemin);
  },
};

/** La forme attendue d'un élément de liste ou d'un réglage d'objet. S'il n'est pas décrit : « autre », ou une image quand
 *  son nom en annonce une.
 *  @param {FormeAttendue} forme celle de la liste ou de l'objet @param {string} cle @returns {FormeAttendue} */
function formeDuReglage(forme, cle) {
  if (Array.isArray(forme)) return forme[0];
  if (typeof forme !== "string") {
    if (Object.hasOwn(forme, cle)) return forme[cle];
    if (forme["*"]) return forme["*"];
  }
  return cle === "src" || cle === "dessin" ? IMAGE : AUTRE;
}

/** Une liste ou un objet là où sa forme l'attend. @param {object} valeur @param {FormeAttendue} forme */
function contenantAttendu(valeur, forme) {
  if (typeof forme === "string") return forme === AUTRE;
  return Array.isArray(valeur) === Array.isArray(forme);
}

/** Contrôle une valeur et tout ce qu'elle contient. Un réglage vide (null) est toujours admis : Glacis en écrit.
 *  @param {unknown} valeur @param {FormeAttendue} forme ce qui est attendu à cette place @param {string[]} chemin
 *  @param {{nombre: number}} lues le nombre de valeurs déjà lues dans le fichier
 *  @returns {string} la raison du refus, ou "" */
function refusDUneValeur(valeur, forme, chemin, lues) {
  if (++lues.nombre > VALEURS_AU_PLUS || chemin.length >= PROFONDEUR_AU_PLUS) return "fichier trop gros";
  if (valeur === null) return "";
  if (typeof valeur !== "object") {
    if (typeof forme === "string") return REFUS_PAR_SORTE[forme](valeur, chemin);
    return valeurNonValide(chemin);
  }
  if (!contenantAttendu(valeur, forme)) return valeurNonValide(chemin);
  for (const [cle, contenu] of Object.entries(valeur)) {
    if (nomDeReglageInterdit(cle)) return "nom de réglage non valide";
    const refus = refusDUneValeur(contenu, formeDuReglage(forme, cle), [...chemin, cle], lues);
    if (refus) return refus;
  }
  return "";
}

/** Les cases d'un fichier de tableau : une liste de textes ou de nombres, pas trop longue. @param {unknown} cases */
const casesValides = cases =>
  Array.isArray(cases) &&
  cases.length <= CASES_AU_PLUS &&
  cases.every(valeur => ["string", "number"].includes(typeof valeur));
/** La bande numérique d'un fichier de tableau : une liste de nombres entiers, pas trop longue. @param {unknown} bande */
const bandeValide = bande =>
  Array.isArray(bande) && bande.length <= CASES_AU_PLUS && bande.every(i => Number.isInteger(i));

/** Dit pourquoi un fichier de tableau est refusé. @param {unknown} data le contenu du fichier, noms entiers
 *  @param {(type: string) => boolean} estUnTableau vrai pour un type de tableau que Glacis connaît
 *  @returns {string} la raison du refus, ou "" si le fichier peut être ouvert */
function refusDuFichierDeTableau(data, estUnTableau) {
  if (!estUnObjet(data)) return "ce n'est pas un tableau";
  if (typeof data.type !== "string" || !estUnTableau(data.type)) return "type de tableau inconnu";
  if (data.prefs != null && !estUnObjet(data.prefs)) return "réglages illisibles";
  if (data.dessin != null && !imageIntegree(data.dessin)) return "dessin non valide";
  if (data.cases != null && !casesValides(data.cases)) return "cases non valides";
  if (data.bande != null && !bandeValide(data.bande)) return "bande non valide";
  return refusDUneValeur(data.prefs ?? {}, FORMES, [], { nombre: 0 });
}

export { refusDuFichierDeTableau };

/* OPÉRATIONS POSÉES › la base : la grille d'une opération (lignes, cases, décorations, étapes, illustration), les nombres
   posés {valeur, k} et les noms des rangs, que partagent l'addition, les soustractions, la multiplication et la division.
   Couche : fonctions (tableaux/). Sorti de operations-posees.js sans rien changer ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : operations-posees.js dépassait 400 lignes ; chaque opération a maintenant son module
     (operations-posees-addition.js, -soustraction.js, -division.js) et la multiplication reste avec l'assemblage Poser. */
/** Un nombre posé : `valeur` est entière, `k` compte les chiffres après la virgule (« 12,5 » est {valeur: 125, k: 1}).
 *  @typedef {{valeur: number, k: number}} Nombre */
/** Une case de la grille : son texte, l'étape où elle apparaît (0 : dès le début), sa classe, et ses marques (retenue au-dessus
 *  `sup`, petit nombre au-dessous `sub`, barrée, nombre à partager, chiffre abaissé, case que les élèves remplissent).
 *  @typedef {{texte: string, et: number, cls: string, saisie?: boolean, sup?: {texte: string, et: number},
 *    sub?: {texte: string, et: number}, barre?: number, part?: number, abaisse?: number}} Cellule */
/** Une ligne de la grille : « n » des chiffres, « s » une petite ligne (retenues, cassages), « bar » un trait ; ses cases par
 *  numéro de colonne. @typedef {{h: "n"|"petite"|"bar", cases: Object<number, Cellule>}} LigneDeGrille */
/** Le trait vertical de la potence de la division. @typedef {{type: "vline", colonne: number, ligneDebut: number,
 *    ligneFin: number|null}} TraitVertical */
/** Ce qui se dessine sur la grille en plus des cases : virgule, trait de l'opération, potence de la division.
 *  @typedef {{type: "virg", ligne: number, colonne: number, et: number}
 *    | {type: "bar", ligne: number, colonneDebut: number, colonneFin: number, et?: number}
 *    | TraitVertical
 *    | {type: "hline", ligne: number, colonneDebut: number, colonneFin: number}} Decoration */
/** Une colonne du matériel de l'addition (cubes, barres… d'un rang). @typedef {{premier: number, second: number, resultat: number|null,
 *    ret: number, ech: boolean, actif: boolean}} ColonneAddition */
/** Une colonne du matériel de la soustraction par dégroupement. @typedef {{n: number, nouv: number, casse: number,
 *    enleve: number, bas: number, fait: boolean, actif: boolean, ech?: boolean}} ColonneCassage */
/** Une colonne du matériel de la soustraction par compensation. @typedef {{haut: number, bas: number, plusH: number,
 *    plusB: number, fait: boolean, actif: boolean, ech?: boolean}} ColonneCompensation */
/** @typedef {{type: "add", colonnes: ColonneAddition[]}} ModeleAddition */
/** @typedef {{type: "cas", colonnes: ColonneCassage[]}} ModeleCassage */
/** @typedef {{type: "comp", colonnes: ColonneCompensation[]}} ModeleCompensation */
/** Le modèle de l'illustration (lu par operations-illustration.js).
 *  @typedef {ModeleAddition|ModeleCassage|ModeleCompensation} ModeleIllustration */
/** L'illustration de l'opération : le modèle en cours, son état de départ et son état à chaque étape.
 *  @typedef {{modeleCourant: ModeleIllustration|null, init: ModeleIllustration|null, etats: ModeleIllustration[]}} SuiteIllustration */
/** De la place d'un chiffre depuis la droite (0 : les unités) au numéro de sa colonne dans la grille.
 *  @typedef {(rangDuChiffre: number) => number} PlaceDeColonne */
/** La grille d'une opération en construction (lignes, décorations, étapes expliquées, illustration).
 *  @typedef {ReturnType<typeof grille>} Feuille */
/** Une opération posée : la grille, ses étapes, son résultat (`k` chiffres après la virgule), son titre ; la division ajoute
 *  le reste et l'égalité. @typedef {Feuille & {resultat: number, k: number, titre: string, reste?: number,
 *    egalite?: string}} PlanPose */
const RANGS_N = [
  "unités",
  "dizaines",
  "centaines",
  "unités de mille",
  "dizaines de mille",
  "centaines de mille",
  "millions",
  "dizaines de millions",
  "centaines de millions",
  "milliards",
  "dizaines de milliards",
  "centaines de milliards",
];
const RANGS_1 = [
  "unité",
  "dizaine",
  "centaine",
  "unité de mille",
  "dizaine de mille",
  "centaine de mille",
  "million",
  "dizaine de millions",
  "centaine de millions",
  "milliard",
  "dizaine de milliards",
  "centaine de milliards",
];
const DEC_N = ["dixièmes", "centièmes", "millièmes"],
  DEC_1 = ["dixième", "centième", "millième"];
/* les rangs nommés suffisent à tout ce que operations-limites.js laisse poser */
/** @param {number} j */
const rang = j => (j >= 0 ? RANGS_N[j] : DEC_N[-j - 1]);
/** @param {number} j */
const rang1 = j => (j >= 0 ? RANGS_1[j] : DEC_1[-j - 1]);
/** @param {number} n @param {number} j */
const chiffre = (n, j) => Math.floor(n / 10 ** j) % 10;
/** @param {number} n */
const nombreCh = n => String(n).length;
/** « 12,5 » → {valeur:125, k:1} ; rend null pour un texte qui n'est pas un nombre.
 *  @param {number|string|Nombre} x @returns {Nombre|null} */
function lire(x) {
  if (typeof x === "number") return { valeur: x, k: 0 };
  if (x && typeof x === "object") return x;
  const texte = String(x).trim().replace(/\s/g, "").replace(".", ",");
  if (!/^\d+(,\d*)?$/.test(texte)) return null;
  const [e, diviseur = ""] = texte.split(",");
  return { valeur: +(e + diviseur) || 0, k: diviseur.length };
}
/** Écrit un nombre avec ses décimales (des zéros sont ajoutés devant au besoin). @param {number} valeur @param {number} k */
const ecrire = (valeur, k) => {
  if (!k) return String(valeur);
  const chiffres = String(valeur).padStart(k + 1, "0");
  return chiffres.slice(0, -k) + "," + chiffres.slice(-k);
};
/** Le même nombre avec k décimales. @param {Nombre} x @param {number} k */
const ech = (x, k) => x.valeur * 10 ** (k - x.k);
/** Une grille vide de `nombreCols` colonnes, avec de quoi poser des lignes, des cases et des étapes.
 *  @param {number} nombreCols */
function grille(nombreCols) {
  const lignes = /** @type {LigneDeGrille[]} */ ([]),
    deco = /** @type {Decoration[]} */ ([]),
    etapes = /** @type {string[]} */ ([]),
    ill = /** @type {SuiteIllustration} */ ({ modeleCourant: null, init: null, etats: [] });
  /** @param {"n"|"petite"|"bar"} h */
  const ligne = h => {
    lignes.push({ h, cases: {} });
    return lignes.length - 1;
  };
  /** @param {number} ligne @param {number} colonne @param {string|number} valeur @param {number} [etape] @param {string} [cls]
   *  @param {Partial<Cellule>} [x] @returns {Cellule} */
  const pose = (ligne, colonne, valeur, etape = 0, cls = "", x = {}) => {
    lignes[ligne].cases[colonne] = { texte: String(valeur), et: etape, cls, ...x };
    return lignes[ligne].cases[colonne];
  };
  /** @param {ModeleIllustration} objet @returns {ModeleIllustration} */
  const clone = objet => JSON.parse(JSON.stringify(objet));
  /** Ajoute une étape d'explication à la grille. */
  /** @param {string} texte */
  const etape = texte => {
    etapes.push(texte);
    if (ill.modeleCourant) {
      ill.etats.push(clone(ill.modeleCourant));
      ill.modeleCourant.colonnes.forEach(colonne => {
        colonne.ech = false;
      });
    }
    return etapes.length;
  };
  /** @param {ModeleIllustration} modele */
  const illustrer = modele => {
    ill.modeleCourant = modele;
    ill.init = clone(modele);
  };
  /** @param {number} j */
  const actif = j => ill.modeleCourant?.colonnes.forEach((colonne, i) => (colonne.actif = i === j));
  return { C: nombreCols, lignes, deco, etapes, ligne, pose, etape, ill, illustrer, actif };
}
/** Les chiffres d'un nombre posé, avec les zéros ajoutés après la virgule en gris (étape eZ) ; rend le nombre à k décimales.
 *  @param {Feuille} feuille @param {number} ligne @param {Nombre} x @param {number} k @param {PlaceDeColonne} colonne
 *  @param {number} n @param {number} etapeIntro */
function poserNombre(feuille, ligne, x, k, colonne, n, etapeIntro) {
  const valeur = ech(x, k),
    ajout = k - x.k;
  for (let j = 0; j < n; j++) {
    const pad = j < ajout;
    feuille.pose(ligne, colonne(j), chiffre(valeur, j), pad ? etapeIntro : 0, pad ? "don pad" : "don");
  }
  return valeur;
}
/** @param {Feuille} feuille @param {number} k @param {PlaceDeColonne} colonne @param {number[]} lignes @param {number} [etape] */
function virgules(feuille, k, colonne, lignes, etape = 0) {
  if (k) for (const ligne of lignes) feuille.deco.push({ type: "virg", ligne, colonne: colonne(k), et: etape });
}

export { rang, rang1, chiffre, nombreCh, lire, ecrire, ech, grille, poserNombre, virgules };

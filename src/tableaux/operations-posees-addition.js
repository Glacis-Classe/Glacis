/* OPÉRATIONS POSÉES › l'addition : colonne après colonne, des unités vers la gauche, avec ses retenues, ses virgules
   alignées et le matériel de numération (entiers jusqu'à 9 999).
   Couche : fonctions (tableaux/). Sorti de operations-posees.js sans rien changer ; du calcul seul, sans état.
   Données : aucune.
   Accroches : aucune. */
import {
  chiffre,
  ech,
  ecrire,
  grille,
  lire,
  nombreCh,
  poserNombre,
  rang,
  rang1,
  virgules,
} from "./operations-posees-base.js";

/** @typedef {import("./operations-posees-base.js").Nombre} Nombre */
/** @typedef {import("./operations-posees-base.js").Feuille} Feuille */
/** @typedef {import("./operations-posees-base.js").PlaceDeColonne} PlaceDeColonne */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */
/** @typedef {import("./operations-posees-base.js").ModeleAddition} ModeleAddition */

/* ---------- addition ---------- */
/** @param {number|string|Nombre} x @param {number|string|Nombre} y @returns {PlanPose} */
function addition(x, y) {
  // k est le plus grand nombre de décimales des deux nombres ; ils sont ramenés à k décimales
  x = /** @type {Nombre} */ (lire(x));
  y = /** @type {Nombre} */ (lire(y));
  const k = Math.max(x.k, y.k),
    premier = ech(x, k),
    second = ech(y, k),
    somme = premier + second;
  // nombre de chiffres de chaque nombre et de la somme, au moins k + 1 pour garder un chiffre avant la virgule
  const chiffresA = Math.max(nombreCh(premier), k + 1),
    chiffresB = Math.max(nombreCh(second), k + 1),
    chiffresS = Math.max(nombreCh(somme), k + 1);
  // la feuille a une colonne de plus pour le signe + ; les colonnes se comptent depuis la droite (colonne(0) = unités)
  const largeur = Math.max(chiffresA, chiffresB, chiffresS),
    nombreCols = largeur + 1,
    feuille = grille(nombreCols);
  /** @param {number} j */
  const colonne = j => nombreCols - 1 - j;
  // les lignes, de haut en bas : retenues, premier nombre, second nombre, trait, somme
  const ligneRetenue = feuille.ligne("petite"),
    ligneA = feuille.ligne("n"),
    ligneB = feuille.ligne("n"),
    ligneTrait = feuille.ligne("bar"),
    ligneSomme = feuille.ligne("n");
  // mise en place : les deux nombres, les virgules, le signe + et le trait
  const etapeIntro = introAddition(feuille, x, y, k);
  poserNombre(feuille, ligneA, x, k, colonne, chiffresA, etapeIntro);
  poserNombre(feuille, ligneB, y, k, colonne, chiffresB, etapeIntro);
  virgules(feuille, k, colonne, [ligneA, ligneB]);
  virgules(feuille, k, colonne, [ligneSomme], etapeIntro);
  feuille.pose(ligneB, 0, "+", 0, "sig");
  feuille.deco.push({ type: "bar", ligne: ligneTrait, colonneDebut: 0, colonneFin: nombreCols - 1 });
  // l'illustration (cubes, barres) n'existe que pour des entiers jusqu'à 9 999
  if (!k && somme <= 9999) illustrerAddition(feuille, premier, second, somme);
  // le calcul, colonne après colonne, des unités vers la gauche
  colonnesAddition(feuille, {
    premier,
    second,
    k,
    chiffresA,
    chiffresB,
    colonne: colonne,
    ligneRetenue,
    ligneSomme,
  });
  // l'énoncé sert de titre ; dernière étape : le résultat
  const enonce = `${ecrire(x.valeur, x.k)} + ${ecrire(y.valeur, y.k)}`;
  feuille.actif(-1);
  feuille.etape(`Résultat : ${enonce} = ${ecrire(somme, k)}.`);
  return { ...feuille, resultat: somme, k, titre: enonce };
}
/** Nombres décimaux : virgules alignées, zéros ajoutés après la virgule ; rend le numéro de cette étape (0 sans virgule).
 *  @param {Feuille} feuille @param {Nombre} x @param {Nombre} y @param {number} k */
function introAddition(feuille, x, y, k) {
  if (!k) return 0;
  const comp = [x, y]
    .filter(terme => terme.k < k)
    .map(terme => `${ecrire(terme.valeur, terme.k)} devient ${ecrire(ech(terme, k), k)}`);
  return feuille.etape(
    `Les virgules sont alignées : unités sous unités, dixièmes sous dixièmes. Je place la virgule du résultat ` +
      `sous les virgules.${comp.length ? ` Je complète avec des zéros : ${comp.join(", ")}.` : ""}`
  );
}
/** Le modèle de l'illustration (cubes, barres…) : nombres entiers jusqu'à 9 999.
 *  @param {Feuille} feuille @param {number} premier @param {number} second @param {number} somme */
function illustrerAddition(feuille, premier, second, somme) {
  feuille.illustrer({
    type: "add",
    colonnes: Array.from({ length: nombreCh(somme) }, (_, j) => ({
      premier: chiffre(premier, j),
      second: chiffre(second, j),
      resultat: null,
      ret: 0,
      ech: false,
      actif: false,
    })),
  });
}
/** Une colonne après l'autre, des unités vers la gauche : la somme, la retenue et l'étape expliquée.
 *  @param {Feuille} feuille @param {{premier: number, second: number, k: number, chiffresA: number, chiffresB: number,
 *    colonne: PlaceDeColonne, ligneRetenue: number, ligneSomme: number}} colonnes */
function colonnesAddition(
  feuille,
  { premier, second, k, chiffresA, chiffresB, colonne: colonne, ligneRetenue, ligneSomme }
) {
  const n = Math.max(chiffresA, chiffresB);
  let ret = 0;
  for (let j = 0; j < n; j++) {
    const chiffreA = chiffre(premier, j),
      chiffreB = chiffre(second, j),
      somme = chiffreA + chiffreB + ret,
      dernier = j === n - 1,
      numeroRang = j - k;
    if (feuille.ill.modeleCourant) illustrerColonneAddition(feuille, j, somme, dernier);
    const termes = [ret || null, j < chiffresA ? chiffreA : null, j < chiffresB ? chiffreB : null].filter(
      terme => terme != null
    );
    let phrase = `Colonne des ${rang(numeroRang)} : ${termes.join(" + ")} = ${somme}. `;
    if (somme >= 10 && !dernier) phrase += `J'écris ${somme % 10} et je retiens 1 ${rang1(numeroRang + 1)}.`;
    else if (somme >= 10) phrase += `C'est la dernière colonne : j'écris ${somme}.`;
    else phrase += `J'écris ${somme}.`;
    const e = feuille.etape(phrase);
    feuille.pose(ligneSomme, colonne(j), somme % 10, e, "res", { saisie: true });
    if (somme >= 10) {
      if (dernier) feuille.pose(ligneSomme, colonne(j + 1), 1, e, "res", { saisie: true });
      else feuille.pose(ligneRetenue, colonne(j + 1), 1, e, "ret", { saisie: true });
    }
    ret = somme >= 10 ? 1 : 0;
  }
}
/** L'illustration de la colonne j : les deux nombres deviennent le résultat, la dizaine échangée part à gauche.
 *  @param {Feuille} feuille @param {number} j @param {number} somme @param {boolean} dernier */
function illustrerColonneAddition(feuille, j, somme, dernier) {
  const colonnes = /** @type {ModeleAddition} */ (feuille.ill.modeleCourant).colonnes;
  feuille.actif(j);
  colonnes[j].resultat = somme % 10;
  colonnes[j].ech = somme >= 10;
  colonnes[j].premier = colonnes[j].second = 0;
  colonnes[j].ret = 0;
  if (somme >= 10 && colonnes[j + 1]) {
    if (dernier) colonnes[j + 1].resultat = 1;
    else colonnes[j + 1].ret = 1;
  }
}

export { addition };

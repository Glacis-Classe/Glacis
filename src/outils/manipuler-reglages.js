/* Outils à manipuler, réglages : les couleurs de jetons et le bornage des réglages relus (boîtes, balance, triangle).
   Couche : fonctions (outils/). Emploie coeur/coeur-couleurs.js ; employé par outils/manipuler.js et outils/manipuler-boites.js.
   Données : ne lit ni n'écrit rien : il borne ce qu'on lui donne (un fichier de séance peut venir d'ailleurs).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune) pour tenir sous 400 lignes ; les réglettes ont leur propre
     bornage, inscrit par l'outil lui-même. */

import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";

/** Les six couleurs de jetons (rouge, bleu, jaune, vert, orange, violet), par numéro. */
const MP_COUL = Object.freeze([
  COULEURS_COMMUNES.rouge,
  COULEURS_COMMUNES.bleu,
  "#f0b400",
  COULEURS_COMMUNES.vert,
  COULEURS_COMMUNES.orange,
  COULEURS_COMMUNES.violet,
]);
/** Le nom de chaque couleur de jeton, dans le même ordre que MP_COUL. */
const MP_COUL_NOM = ["rouge", "bleu", "jaune", "vert", "orange", "violet"];

/** Un jeton lâché hors des boîtes : sa place en parts de la zone (de 0 à 1) et le numéro de sa couleur dans MP_COUL.
 *  @typedef {{x: number, y: number, couleur: number}} JetonLibre */
/** Les réglages des Boîtes de 10 : « n » boîtes, leur forme, les couleurs de la réserve, les dix cases de chaque boîte
 *  (numéro de couleur, ou null), les jetons hors des boîtes, et le nombre montré ou non.
 *  @typedef {{n: number, forme: "ligne" | "colonnes", couleurs: number[], cases: (number | null)[][],
 *    libres: JetonLibre[], voir: boolean}} PreferencesDeBoites */
/** Les réglages de la Balance des nombres : les poids accrochés de chaque côté (de 1 à 10), le fléau calé à
 *  l'horizontale ou non, l'égalité montrée ou non.
 *  @typedef {{gauche: number[], droite: number[], cale: boolean, voir: boolean}} PreferencesDeBalance */
/** Les réglages du Triangle des opérations : additions ou multiplications, les nombres des trois sommets (« ? » : à
 *  trouver), le triangle roulé (0 à 2) et retourné (0 ou 1), le nombre écrit sur la tuile libre.
 *  @typedef {{ops: "add" | "mul", valeurs: (number | "?" | null)[], rotation: number, estRetourne: number,
 *    autre: string}} PreferencesDeTriangle */

/** « nombre » s'il est un entier entre les deux bornes, sinon la valeur par défaut. « nombre » est lu d'un fichier : rien
 *  n'est supposé de lui avant ce contrôle.
 *  @template Defaut @param {unknown} nombre @param {number} mini @param {number} maxi @param {Defaut} defaut
 *  @returns {number | Defaut} */
const entierBorne = (nombre, mini, maxi, defaut) =>
  Number.isInteger(nombre) && /** @type {number} */ (nombre) >= mini && /** @type {number} */ (nombre) <= maxi
    ? /** @type {number} */ (nombre)
    : defaut;
/** Borne les réglages des boîtes de 10 (nombre, forme, couleurs, jetons posés et lâchés).
 *  @param {PreferencesDeBoites} reglBoites */
function bornerLesBoites(reglBoites) {
  // Boîtes de 10 : de 1 à 10 boîtes, en ligne ou en colonnes, et au moins une couleur de jeton
  reglBoites.n = entierBorne(reglBoites.n, 1, 10, 2);
  reglBoites.forme = reglBoites.forme === "colonnes" ? "colonnes" : "ligne";
  reglBoites.couleurs = [
    ...new Set(
      (Array.isArray(reglBoites.couleurs) ? reglBoites.couleurs : []).filter(
        teinte => entierBorne(teinte, 0, MP_COUL.length - 1, -1) >= 0
      )
    ),
  ];
  if (!reglBoites.couleurs.length) reglBoites.couleurs = [0];
  // les jetons posés : dix cases par boîte, vides ou d'une couleur connue
  const cases = Array.isArray(reglBoites.cases) ? reglBoites.cases : [];
  reglBoites.cases = Array.from({ length: reglBoites.n }, (_, i) =>
    Array.from({ length: 10 }, (_, k) => {
      const pastille = cases[i]?.[k];
      return entierBorne(pastille, 0, MP_COUL.length - 1, null);
    })
  );
  // les jetons lâchés hors des boîtes : leur place est une part de la zone (entre 0 et 1), 200 au plus
  reglBoites.libres = (Array.isArray(reglBoites.libres) ? reglBoites.libres : [])
    .filter(
      j => j && Number.isFinite(j.x) && Number.isFinite(j.y) && entierBorne(j.couleur, 0, MP_COUL.length - 1, -1) >= 0
    )
    .slice(0, 200)
    .map(j => ({
      x: Math.max(0, Math.min(1, j.x)),
      y: Math.max(0, Math.min(1, j.y)),
      couleur: j.couleur,
    }));
  reglBoites.voir = !!reglBoites.voir;
}
/** Borne les réglages de la balance (poids de chaque côté, calée, nombres visibles).
 *  @param {PreferencesDeBalance} reglBalance */
function bornerLaBalance(reglBalance) {
  // Balance des nombres : jusqu'à 60 poids, de 1 à 10, de chaque côté
  const cote = (/** @type {number[]} */ liste) =>
    (Array.isArray(liste) ? liste : []).filter(nombre => entierBorne(nombre, 1, 10, 0)).slice(0, 60);
  reglBalance.gauche = cote(reglBalance.gauche);
  reglBalance.droite = cote(reglBalance.droite);
  reglBalance.cale = !!reglBalance.cale;
  reglBalance.voir = reglBalance.voir !== false;
}
/** Borne les réglages du triangle (opération, rotation, nombres). @param {PreferencesDeTriangle} reglTriangle */
function bornerLeTriangle(reglTriangle) {
  // Triangle des opérations : additions ou multiplications, triangle roulé (0 à 2) et retourné (0 ou 1), nombres jusqu'à 9999 ou « ? »
  reglTriangle.ops = reglTriangle.ops === "mul" ? "mul" : "add";
  reglTriangle.rotation = entierBorne(reglTriangle.rotation, 0, 2, 0);
  reglTriangle.estRetourne = entierBorne(reglTriangle.estRetourne, 0, 1, 0);
  reglTriangle.valeurs = Array.from({ length: 3 }, (_, i) => {
    const valeur = Array.isArray(reglTriangle.valeurs) ? reglTriangle.valeurs[i] : null;
    return valeur === "?" ? "?" : entierBorne(valeur, 0, 9999, null);
  });
  reglTriangle.autre = /^\d{0,4}$/.test(String(reglTriangle.autre ?? "")) ? String(reglTriangle.autre ?? "") : "";
}

export { MP_COUL, MP_COUL_NOM, bornerLesBoites, bornerLaBalance, bornerLeTriangle };

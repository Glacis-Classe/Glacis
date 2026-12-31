/* Monnaie, prix : tirer un prix au hasard, vérifier le paiement, montrer la solution, quitter le prix.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js, coeur/son-et-ecran.js et
     monnaie-historique.js ; employé par outils/monnaie.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie le prix, le tapis et le verdict de la Monnaie qui se
     donne à lui.
   Accroches : aucune.
   Pourquoi ainsi : sorti de monnaie.js (fenêtre, réglages, réserve) ; la Monnaie se passe elle-même en paramètre. La
     solution se pose pièce après pièce, chacune tombe sur le tapis. */
import { Mouv } from "../coeur/animations.js";
import { html } from "../coeur/page.js";
import { son } from "../coeur/son-et-ecran.js";
import { retenir } from "./monnaie-historique.js";

/** @typedef {import("./monnaie.js").PieceDeMonnaie} PieceDeMonnaie */
/** @typedef {import("./monnaie.js").OutilMonnaie} OutilMonnaie */

/** Revient au tapis libre : plus de prix, le total retrouve l'affichage d'avant « Un prix » (le tapis reste).
 *  @param {OutilMonnaie} monnaie la Monnaie */
function quitterPrix(monnaie) {
  if (monnaie.prix != null) retenir(monnaie);
  if (monnaie.prix != null && monnaie.totalAvant != null)
    monnaie.regler(reglages => (reglages.total = /** @type {boolean} */ (monnaie.totalAvant)));
  monnaie.prix = null;
  monnaie.totalAvant = null;
  monnaie.verdict = "";
  monnaie.construire();
}

/** Tire un prix au hasard (en centimes) et vide le tapis. @param {OutilMonnaie} monnaie la Monnaie */
function nouveauPrix(monnaie) {
  const preferences = monnaie.prefs();
  retenir(monnaie);
  monnaie.solutionEnCours = undefined;
  if (monnaie.prix == null) monnaie.totalAvant = preferences.total; // retenu pour « Sans prix » ; un nouveau prix garde le premier
  monnaie.prix = preferences.centimes
    ? (100 + Math.floor(Math.random() * 1900)) * 1
    : (2 + Math.floor(Math.random() * 49)) * 100;
  if (preferences.centimes) monnaie.prix = Math.round(monnaie.prix / 5) * 5;
  monnaie.tapis = [];
  monnaie.verdict = "";
  monnaie.regler(reglages => (reglages.total = false));
  monnaie.construire();
}

/** Compare le tapis au prix : le compte est bon, ou ce qu'il manque ou ce qu'il y a de trop.
 *  @param {OutilMonnaie} monnaie la Monnaie */
function verifier(monnaie) {
  const somme = monnaie.total(),
    ecart = somme - /** @type {number} */ (monnaie.prix);
  if (ecart === 0) monnaie.verdict = html`<span class="ok">✓ Le compte est bon !</span>`;
  else if (ecart < 0)
    monnaie.verdict = html`<span class="verdictFaux">Il manque ${monnaie.ecrireSomme(-ecart)}.</span>`;
  else monnaie.verdict = html`<span class="verdictFaux">Il y a ${monnaie.ecrireSomme(ecart)} de trop.</span>`;
  if (ecart === 0) {
    const minimum = decomposer(monnaie, /** @type {number} */ (monnaie.prix)).length;
    if (monnaie.tapis.length > minimum)
      monnaie.verdict = html`${monnaie.verdict} <span class="small">On peut aussi payer avec seulement ${minimum} pièce${minimum > 1 ? "s ou billets" : " ou billet"}.</span>`;
    son([
      [880, 0, 0.12, 0.25],
      [1320, 0.13, 0.18, 0.25],
    ]);
  }
  monnaie.regler(reglages => (reglages.total = true));
  monnaie.construire();
}

/** La façon de payer une somme avec le moins de pièces et de billets (la liste de leurs valeurs).
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} somme en centimes @returns {number[]} */
function decomposer(monnaie, somme) {
  const valeurs = [];
  let reste = somme;
  const disponibles = [...monnaie.dispo()].sort(
    (/** @type {PieceDeMonnaie} */ premiere, /** @type {PieceDeMonnaie} */ seconde) => seconde.valeur - premiere.valeur
  );
  for (const piece of disponibles)
    while (reste >= piece.valeur) {
      valeurs.push(piece.valeur);
      reste -= piece.valeur;
    }
  return valeurs;
}

/** La solution se pose pièce après pièce, chacune tombe sur le tapis. @param {OutilMonnaie} monnaie la Monnaie */
function solution(monnaie) {
  retenir(monnaie);
  monnaie.tapis = [];
  monnaie.note = "";
  monnaie.outil = null;
  monnaie.rendreTapis();
  const liste = decomposer(monnaie, /** @type {number} */ (monnaie.prix)),
    fin = () => {
      monnaie.verdict = html`<span class="small">La façon de payer avec le moins de pièces et de billets.</span>`;
      monnaie.rendreTapis();
    },
    jeton = (monnaie.solutionEnCours = {});
  if (Mouv.reduit()) {
    liste.forEach(valeur => monnaie.ajouter(valeur));
    return fin();
  }
  /** Pose la pièce ou le billet numéro « rang » de la solution, puis passe à la suivante. */
  const suite = (/** @type {number} */ rang) => {
    if (monnaie.solutionEnCours !== jeton) return;
    if (rang >= liste.length) return fin();
    monnaie.ajouter(liste[rang], undefined, undefined, { centre: true });
    setTimeout(() => suite(rang + 1), 110);
  };
  suite(0);
}

export { quitterPrix, nouveauPrix, verifier, decomposer, solution };

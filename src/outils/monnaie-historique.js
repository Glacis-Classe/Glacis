/* Monnaie, annuler : retient le tapis avant chaque geste, et le remet comme il était (bouton ↶, Ctrl+Z).
   Couche : fonctions (outils/). Emploie coeur/page.js ; employé par outils/monnaie.js, monnaie-tapis.js,
     monnaie-echange.js et monnaie-prix.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie le tapis et le prix de la Monnaie qui se donne à lui. Les
     gestes passés sont gardés en mémoire seulement, comme le tapis.
   Accroches : écoute « pointerdown », « focusin » et « keydown » de la page (Ctrl+Z quand la Monnaie est la dernière fenêtre touchée).
   Pourquoi ainsi : « Vider le tapis » effaçait tout sans retour. Un retour vaut mieux qu'une question de plus : vider reste
     un seul geste, et tous les autres gestes se défont aussi. */
import { $ } from "../coeur/page.js";

/** @typedef {import("./monnaie.js").OutilMonnaie} OutilMonnaie */
/** Le tapis avant un geste : chaque pièce et sa place, l'échelle de ces places, le prix à payer et l'affichage du total.
 *  La pièce elle-même est gardée, sans copie : son élément, à l'écran, la connaît.
 *  @typedef {{ pieces: { piece: import("./monnaie.js").PieceDuTapis, x: number, y: number }[], echelle: number,
 *    prix: number | null, totalAvant: boolean | null, total: boolean }} EtatDuTapis */

const GESTES_RETENUS = 80;
/** @type {EtatDuTapis[]} */
const gestes = [];

/** L'état du tapis en ce moment. @param {OutilMonnaie} monnaie la Monnaie @returns {EtatDuTapis} */
function etatDuTapis(monnaie) {
  return {
    pieces: monnaie.tapis.map(piece => ({ piece, x: piece.x, y: piece.y })),
    echelle: monnaie.echelle || 1,
    prix: monnaie.prix,
    totalAvant: monnaie.totalAvant,
    total: monnaie.prefs().total,
  };
}

/** Allume ↶ quand il y a un geste à annuler. @param {OutilMonnaie} monnaie la Monnaie */
function majBoutonAnnuler(monnaie) {
  const bouton = /** @type {HTMLButtonElement | null} */ (monnaie.fenetre && $("#monnaieAnnuler", monnaie.fenetre));
  if (bouton) bouton.disabled = !gestes.length;
}

/** À appeler avant un geste qui change le tapis ou le prix : l'état d'avant est retenu.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {EtatDuTapis} [etat] l'état d'avant, s'il a déjà été relevé */
function retenir(monnaie, etat = etatDuTapis(monnaie)) {
  gestes.push(etat);
  if (gestes.length > GESTES_RETENUS) gestes.shift();
  majBoutonAnnuler(monnaie);
}

/** Remet le tapis (et le prix) comme avant le dernier geste. @param {OutilMonnaie} monnaie la Monnaie */
function annuler(monnaie) {
  const etat = gestes.pop();
  if (!etat) return;
  const memePrix = etat.prix === monnaie.prix,
    facteur = (monnaie.echelle || 1) / etat.echelle;
  monnaie.solutionEnCours = undefined; // une solution en train de se poser s'arrête
  monnaie.outil = null;
  monnaie.verdict = "";
  monnaie.note = "";
  monnaie.tapis = etat.pieces.map(({ piece, x, y }) => {
    clearTimeout(piece.minuterieDuRetrait); // un clic qui attendait son second ne retire plus la pièce remise
    return Object.assign(piece, { x: x * facteur, y: y * facteur, dernierClic: 0 });
  });
  if (memePrix) monnaie.rendreTapis();
  else {
    monnaie.prix = etat.prix;
    monnaie.totalAvant = etat.totalAvant;
    monnaie.regler(reglages => (reglages.total = etat.total));
    monnaie.construire();
  }
  majBoutonAnnuler(monnaie);
}

/** Ctrl+Z annule le dernier geste, tant qu'on n'a pas touché ailleurs que dans la fenêtre de la Monnaie : sur les
 *  Tableaux, il sert sinon à annuler ce qu'on y a posé ; dans un champ ou une fenêtre de dialogue, à défaire la saisie.
 *  @param {OutilMonnaie} monnaie la Monnaie */
function ecouterCtrlZ(monnaie) {
  let derniereTouchee = false;
  // le curseur parti ailleurs, sans clic (une fenêtre de saisie qui s'ouvre), compte comme un geste ailleurs
  addEventListener(
    "focusin",
    evenement => {
      if (!monnaie.fenetre?.contains(/** @type {Node} */ (evenement.target))) derniereTouchee = false;
    },
    true
  );
  addEventListener(
    "pointerdown",
    evenement => {
      derniereTouchee = !!monnaie.fenetre?.contains(/** @type {Node} */ (evenement.target));
    },
    true
  );
  addEventListener(
    "keydown",
    evenement => {
      if (!derniereTouchee || !monnaie.fenetre?.isConnected) return;
      if (!(evenement.ctrlKey || evenement.metaKey) || evenement.shiftKey || evenement.key.toLowerCase() !== "z")
        return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      annuler(monnaie);
    },
    true
  );
}

export { etatDuTapis, majBoutonAnnuler, retenir, annuler, ecouterCtrlZ };

/* Balance, simulation : le fléau, les plateaux et les objets qui tombent, un pas de temps à la fois.
   Couche : fonctions (outils/), données (les constantes de la simulation et les formes de la Balance). Aucune
     importation ; employé par outils/balance.js et balance-dessin.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie l'état de la Balance qui se donne à lui (fléau,
     plateaux, objets posés).
   Accroches : aucune.
   Pourquoi ainsi : sorti de balance.js (fenêtre, glisser, plateaux) ; la boucle commune de coeur/physique.js appelle
     les relais pas, repos et figer que la Balance garde. */

/** Le côté d'un plateau, et une valeur par côté. @typedef {"gauche" | "droite"} CoteDeBalance */
/** @template Valeur @typedef {Record<CoteDeBalance, Valeur>} ParCote */
/** Un jeton : un nombre, le « ? » (nombre inconnu), une masse marquée ou un objet dessiné.
 *  @typedef {"nombre" | "inconnue" | "masse" | "objet"} TypeDeJeton */
/** Un jeton de la réserve : sa valeur (null pour le « ? » tant qu'il n'est pas posé), ce qu'on y lit (pour un objet :
 *  l'émoji qui l'identifie) et son nom (les objets). @typedef {{type: TypeDeJeton, valeur: ?number, etiquette: string,
 *    nom?: string}} JetonDeBalance */
/** La chute d'un objet vers son plateau : départ (dx0, dy0), place restante, vitesse, et s'il a déjà touché.
 *  @typedef {{dx0: number, dy0: number, dy: number, vitesseY: number, pose: boolean}} ChuteDObjet */
/** Un jeton posé sur un plateau ; « deplace » : le dessin porte encore la transformation d'une chute.
 *  @typedef {{type: TypeDeJeton, valeur: number, etiquette: string, nom?: string, id: number,
 *    element?: SVGElement, chute?: ChuteDObjet, deplace?: boolean}} ObjetPose */
/** Le jeton posé qu'on reprend : son plateau, son numéro et son dessin.
 *  @typedef {{cote: CoteDeBalance, id: number, element?: SVGElement}} OrigineDuGlisser */
/** Un ressort amorti de la boucle commune. @typedef {ReturnType<typeof import("../coeur/physique.js").Physique.oscillateur>} Ressort */
/** Les éléments du dessin qu'une image déplace ou réécrit.
 *  @typedef {{fleau: SVGElement, plateaux: ParCote<SVGElement>, objets: ParCote<SVGElement>,
 *    totaux: ParCote<SVGElement>, suspensions: ParCote<SVGElement>}} ElementsDeLaBalance */
/** Les réglages gardés : des masses ou des égalités, et les totaux montrés ou non.
 *  @typedef {{mode: string, totaux: boolean}} ReglagesDeBalance */
/** La Balance (outils/balance.js) telle que la simulation et le dessin la lisent.
 *  @typedef {object} EtatDeLaBalance
 *  @property {ObjetPose[]} gauche
 *  @property {ObjetPose[]} droite
 *  @property {boolean} voir
 *  @property {?Element} svg
 *  @property {?ElementDePage} corps
 *  @property {?ElementsDeLaBalance} elementsDom
 *  @property {?Ressort} ressortFleau
 *  @property {?ParCote<{pendule: Ressort, suspension: Ressort}>} ressortsPlateaux
 *  @property {() => ReglagesDeBalance} prefs
 *  @property {(cote: CoteDeBalance, angle?: number) => number[]} bout
 *  @property {(rang: number) => number[]} place
 *  @property {(valeur: number) => string} fmt
 *  @property {(objets: ObjetPose[]) => number} total
 *  @property {() => number} cible
 *  @property {(evenement: PointerEvent, objet: ObjetPose, depuis: OrigineDuGlisser) => void} glisser
 *  @property {() => void} boucle */

/** Les réglages de la simulation : demi-longueur du fléau et place de son axe (unités du dessin), objets par plateau,
 *  gravité (unités du dessin par s²), hauteur minimale de chute, angle maximal du fléau (degrés), puis les ressorts
 *  amortis du fléau, des pendules et de l'enfoncement des plateaux. */
const SIMULATION_DE_BALANCE = {
  demiFleau: 290,
  centreX: 450,
  centreY: 120,
  objetsParPlateau: 14,
  gravite: 3000,
  chuteMinimale: 70,
  angleMaximal: 14,
  raideurFleau: 5,
  amortissementFleau: 0.4,
  raideurPendule: 6.5,
  amortissementPendule: 0.18,
  raideurPlateau: 13,
  amortissementPlateau: 0.3,
};

/** Les deux côtés, de gauche à droite. @type {readonly CoteDeBalance[]} */
const COTES_DE_BALANCE = Object.freeze(["gauche", "droite"]);

/** Un pas de simulation de durée « duree » : fléau, plateaux, objets qui tombent et rebondissent.
 *  @param {EtatDeLaBalance} balance @param {number} duree */
function pas(balance, duree) {
  const { ressortFleau, ressortsPlateaux } = balance;
  if (!ressortFleau || !ressortsPlateaux) return;
  const acceleration = ressortFleau.pas(duree);
  for (const cote of COTES_DE_BALANCE) {
    const plateau = ressortsPlateaux[cote];
    plateau.pendule.pas(duree, -acceleration * 0.5);
    plateau.suspension.pas(duree);
    for (const objet of balance[cote]) {
      const chute = objet.chute;
      if (!chute) continue;
      chute.vitesseY += SIMULATION_DE_BALANCE.gravite * duree;
      chute.dy += chute.vitesseY * duree;
      if (chute.dy >= 0) {
        // il touche le plateau : le plateau s'enfonce, le fléau reçoit un petit élan, l'objet rebondit
        const vitesse = chute.vitesseY;
        chute.dy = 0;
        chute.pose = true;
        plateau.suspension.vitesse += Math.min(170, vitesse * 0.14);
        ressortFleau.vitesse += (cote === "gauche" ? -1 : 1) * Math.min(vitesse, 900) * 1.2e-4;
        if (vitesse < 90) delete objet.chute;
        else chute.vitesseY = -vitesse * 0.42;
      }
    }
  }
}

/** Vrai quand tout est immobile : fléau, plateaux et objets.
 *  @param {EtatDeLaBalance} balance */
function repos(balance) {
  const { ressortFleau, ressortsPlateaux } = balance;
  if (!ressortFleau || !ressortsPlateaux) return true;
  return (
    ressortFleau.repos(4e-4, 3e-3) &&
    COTES_DE_BALANCE.every(
      cote =>
        ressortsPlateaux[cote].pendule.repos(2e-3, 6e-3) &&
        ressortsPlateaux[cote].suspension.repos(0.05, 1) &&
        balance[cote].every(objet => !objet.chute)
    )
  );
}

/** Fige tout à sa position d'équilibre.
 *  @param {EtatDeLaBalance} balance */
function figer(balance) {
  const { ressortFleau, ressortsPlateaux } = balance;
  if (!ressortFleau || !ressortsPlateaux) return;
  for (const cote of COTES_DE_BALANCE) {
    balance[cote].forEach(objet => delete objet.chute);
    ressortsPlateaux[cote].pendule.figer();
    ressortsPlateaux[cote].suspension.figer();
  }
  ressortFleau.cible = balance.cible();
  ressortFleau.figer();
}

export { SIMULATION_DE_BALANCE, COTES_DE_BALANCE, pas, repos, figer };

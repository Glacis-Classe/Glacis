/* Triangle des opérations, géométrie : la taille du triangle, la place de ses trois sommets, leurs couleurs et leurs noms.
   Couche : fonctions (outils/), données. N'emploie que coeur/coeur-couleurs.js ; employé par outils/triangle-operations.js,
     triangle-gestes.js et triangle-mouvement.js.
   Données : aucune lue ni écrite ; les formes du triangle (ses réglages, ce que les gestes et le mouvement en lisent)
     sont décrites ici.
   Accroches : aucune.
   Pourquoi ainsi : sortie de triangle-operations.js pour que le mouvement (rouler, retourner) la lise sans importer l'outil
     qui l'emploie (pas de boucle). */

import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";

/** Ce que porte un sommet : un nombre, « ? » (à trouver) ou rien. @typedef {number | "?" | null} ValeurDeSommet */
/** Les réglages du triangle : addition ou multiplication, les valeurs des sommets [tout, a, b], le tiers de tour (0 à
 *  2), retourné (0 ou 1) et le nombre de la tuile libre.
 *  @typedef {{ops: "add" | "mul", valeurs: ValeurDeSommet[], rotation: number, estRetourne: number, autre: string}}
 *    ReglagesDuTriangle */
/** Le triangle (outils/triangle-operations.js) tel que les gestes et le mouvement le lisent ; « cache » est le sommet
 *  dont le nombre est caché.
 *  @typedef {object} TriangleEnJeu
 *  @property {boolean} anim un mouvement est en cours
 *  @property {?number} sommetChoisi
 *  @property {?number} cache
 *  @property {?Element} svg
 *  @property {() => ReglagesDuTriangle} lireReglages
 *  @property {(modification: (reglages: ReglagesDuTriangle) => unknown) => void} regler
 *  @property {() => void} apres
 *  @property {(sommet: number) => void} choisir
 *  @property {(sommet: number) => string} affiche
 *  @property {(valeur: ValeurDeSommet, x: number, y: number, depuis?: ?number) => boolean} poser
 *  @property {(reglages?: ReglagesDuTriangle) => [number, number][]} positions
 *  @property {(positionsSommets: [number, number][]) => void} dessiner
 *  @property {(montrer?: boolean) => void} majSignes */

const centreX = 400,
  centreY = 290,
  cote = 380,
  rayon = 58,
  hauteur = (cote * Math.sqrt(3)) / 2;

/** Les places des sommets : 0 en haut, 1 en bas à droite, 2 en bas à gauche (sens des aiguilles d'une montre).
 *  @type {[number, number][]} */
const places = [
  [centreX, centreY - (hauteur * 2) / 3],
  [centreX + cote / 2, centreY + hauteur / 3],
  [centreX - cote / 2, centreY + hauteur / 3],
];

/** Les mesures du triangle dans son dessin : centre, côté, rayon des ronds, couleurs et noms des sommets, places des
 *  sommets et ligne du sol. */
const GEOMETRIE_DU_TRIANGLE = {
  centreX,
  centreY,
  cote,
  rayon,
  couleurs: [COULEURS_COMMUNES.violet, COULEURS_COMMUNES.orange, COULEURS_COMMUNES.vert],
  noms: ["le tout", "une partie", "l'autre partie"],
  places,
  sol: centreY + hauteur / 3 + rayon + 10,
};

export { GEOMETRIE_DU_TRIANGLE };

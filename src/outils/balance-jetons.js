/* Balance à plateaux, jetons : ce qu'on peut poser sur un plateau (masses marquées, objets, nombres et « ? ») et le
   bouton de chaque jeton dans la palette.
   Couche : fonctions (outils/). N'emploie que coeur/page.js, outils/balance-dessin.js (classe d'un jeton) et
     outils/balance-objets.js (dessin d'un objet) ; employé par outils/balance.js.
   Données : ne lit ni n'écrit rien : le mode en entrée, des jetons et du HTML en sortie.
   Accroches : aucune.
   Pourquoi ainsi : sortis de balance.js (qui garde la fenêtre, les plateaux et les gestes) : la réserve de jetons est
     une liste, qui change sans toucher à la balance. */
import { html } from "../coeur/page.js";
import { CLASSE_DU_JETON } from "./balance-dessin.js";
import { iconeObjetHtml } from "./balance-objets.js";

/** @typedef {import("./balance-simulation.js").JetonDeBalance} JetonDeBalance */

const MASSES_PROPOSEES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const NOMBRES_PROPOSES = [1, 2, 5, 10];
/** Les objets proposés : l'émoji qui les identifie, leur nom et leur masse en grammes.
 *  @type {[string, string, number][]} */
const OBJETS_PROPOSES = [
  ["🍎", "une pomme", 150],
  ["🍌", "une banane", 120],
  ["🥚", "un œuf", 60],
  ["🍐", "une poire", 180],
  ["📕", "un livre", 300],
  ["🧸", "une peluche", 200],
  ["✏️", "un crayon", 5],
  ["🔑", "une clé", 20],
  ["🥛", "un verre de lait", 250],
  ["🧀", "un fromage", 500],
];

/** Les jetons proposés selon le mode : nombres et « ? », ou masses marquées et objets.
 *  @param {string} mode « nombres » (Égalités) ou « masses »
 *  @returns {JetonDeBalance[]} */
function jetonsProposes(mode) {
  if (mode === "nombres")
    return [
      ...NOMBRES_PROPOSES.map(valeur => ({
        type: /** @type {const} */ ("nombre"),
        valeur,
        etiquette: String(valeur),
      })),
      { type: "inconnue", valeur: null, etiquette: "?" },
    ];
  return [
    ...MASSES_PROPOSEES.map(valeur => ({
      type: /** @type {const} */ ("masse"),
      valeur,
      etiquette: valeur >= 1000 ? `${valeur / 1000} kg` : `${valeur} g`,
    })),
    ...OBJETS_PROPOSES.map(([emoji, nom, valeur]) => ({
      type: /** @type {const} */ ("objet"),
      valeur,
      etiquette: emoji,
      nom,
    })),
  ];
}

/** un jeton de la palette : un objet dessiné, une masse ou un nombre, à glisser sur un plateau
 *  @param {JetonDeBalance} jeton
 *  @param {number} rang sa place dans la palette */
const jetonDeLaPalette = (jeton, rang) => {
  const dessin = jeton.type === "objet" ? iconeObjetHtml(jeton.etiquette) : jeton.etiquette;
  return html`<button class="balanceJeton ${CLASSE_DU_JETON[jeton.type]}" data-balance-jeton="${rang}" title="${jeton.nom || jeton.etiquette} : glisser sur un plateau">${dessin}</button>`;
};

export { jetonsProposes, jetonDeLaPalette };

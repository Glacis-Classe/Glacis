/* ---------- Identifiants des fenêtres dans la page ----------
   Chaque fenêtre flottante a une clé (« minuteur », « assistant », « o-<outil> », « doc-<document> ») : celle que l'on
   passe à Panneaux.ouvrir et que la mémoire des fenêtres retient. Son identifiant dans la page s'en déduit ici
   seulement (« panneau-minuteur ») : les feuilles de style et les tests l'écrivent en entier.
   Couche : socle (coeur/). N'emploie rien ; employé par panneaux.js, fenetres.js, lanceur.js et les écrans qui
   cherchent une fenêtre ouverte.
   Données : aucune.
   Accroches : aucune. */

/** Le début de l'identifiant de chaque fenêtre dans la page. */
const DEBUT_DES_IDENTIFIANTS = "panneau-";

/** L'identifiant dans la page de la fenêtre `cle` : « panneau-minuteur » pour la fenêtre « minuteur ».
 *  @param {string} cle @returns {string} */
function identifiantDuPanneau(cle) {
  return DEBUT_DES_IDENTIFIANTS + cle;
}

/** La clé d'une fenêtre lue sur son élément (« minuteur » pour #panneau-minuteur).
 *  @param {Element} panneau @returns {string} */
function cleDuPanneau(panneau) {
  return panneau.id.slice(DEBUT_DES_IDENTIFIANTS.length);
}

/** La fenêtre `cle` si elle est ouverte, sinon null. @param {string} cle @returns {HTMLElement | null} */
function panneauOuvert(cle) {
  return document.getElementById(identifiantDuPanneau(cle));
}

export { identifiantDuPanneau, cleDuPanneau, panneauOuvert };

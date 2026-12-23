/* Les identifiants des créneaux d'une liste : un identifiant en double est retiré, puis chaque créneau sans identifiant
   reprend celui de l'ancien créneau qui lui ressemble (même activité aux mêmes horaires, puis au même début, puis même
   activité, puis même horaire et même matière).
   Couche : fonctions (journee/), le bas du dossier. Emploie le socle (texteDeRecherche).
   Données : aucune ; travaille sur la liste qu'on lui donne.
   Accroches : aucune ; Creneaux.ids (glisser-creneaux.js) les emploie.
   Pourquoi ainsi : venu de glisser-creneaux.js (décembre 2026), pour le garder sous les 400 lignes de code ; des
     fonctions pures, sans le geste de glisser. */
import { texteDeRecherche } from "../coeur/temps.js";

/** Un créneau d'une liste : son titre, ses horaires, son niveau, sa matière, son identifiant (le reste selon la liste).
 *  @typedef {{titre: string, debut?: string, fin?: string, niveau?: string, type?: string, id?: string}}
 *  CreneauDeListe */

/** Un vrai créneau (un objet), pas un trou de la liste. @param {unknown} creneau @returns {creneau is CreneauDeListe} */
const estUnCreneau = creneau => /** @type {boolean} */ (creneau && typeof creneau === "object");
/** Même activité : même titre (sans accents ni majuscules) et même niveau.
 *  @param {CreneauDeListe} ancien @param {CreneauDeListe} creneau @returns {boolean} */
const memeActivite = (ancien, creneau) =>
  texteDeRecherche(ancien.titre) === texteDeRecherche(creneau.titre) &&
  (ancien.niveau || "") === (creneau.niveau || "");
/* règles de reprise d'un identifiant, de la plus sûre à la moins sûre (toujours même niveau) : titre et horaires,
   titre et début, titre seul, horaires et type */
/** @type {Array<function(CreneauDeListe, CreneauDeListe): boolean>} */
const REGLES_DE_REPRISE = [
  (ancien, creneau) => memeActivite(ancien, creneau) && ancien.debut === creneau.debut && ancien.fin === creneau.fin,
  (ancien, creneau) => memeActivite(ancien, creneau) && ancien.debut === creneau.debut,
  memeActivite,
  (ancien, creneau) =>
    ancien.debut === creneau.debut &&
    ancien.fin === creneau.fin &&
    ancien.type === creneau.type &&
    (ancien.niveau || "") === (creneau.niveau || ""),
];

/** Un identifiant en double est retiré : seul le premier créneau le garde ; rend les identifiants gardés.
 *  @param {Array<?CreneauDeListe>} liste @returns {Set<string>} */
function retirerLesDoublons(liste) {
  /** @type {Set<string>} */
  const pris = new Set();
  for (const creneau of liste) {
    if (!estUnCreneau(creneau)) continue;
    if (creneau.id && !pris.has(creneau.id)) pris.add(creneau.id);
    else delete creneau.id;
  }
  return pris;
}

/** Chaque règle, dans l'ordre, rend à un créneau sans identifiant celui de l'ancien qui lui ressemble.
 *  @param {Array<?CreneauDeListe>} liste @param {CreneauDeListe[]} libres les anciens créneaux dont l'identifiant est
 *  libre @param {Set<string>} pris les identifiants déjà portés */
function reprendreLesIdentifiants(liste, libres, pris) {
  for (const regle of REGLES_DE_REPRISE)
    for (const creneau of liste) {
      if (!estUnCreneau(creneau) || creneau.id) continue;
      const rang = libres.findIndex(ancien => regle(ancien, creneau));
      if (rang < 0) continue;
      creneau.id = libres[rang].id;
      pris.add(/** @type {string} */ (creneau.id));
      libres.splice(rang, 1);
    }
}

export { estUnCreneau, retirerLesDoublons, reprendreLesIdentifiants };

/* RITUELS : Flash Maths · Mot et phrase du jour
   Couche : fonctions (rituels/).
   Données : lit et écrit la section « rituels » des préférences (Prefs.lire, Prefs.ecrire) : le seul module qui l'écrit.
   Accroches : aucune.
   Pourquoi ainsi : alea et choix (tirages au hasard) sont ici : tous les rituels les emploient, et problemes.js ne doit plus être importé pour cela. */
import { Prefs } from "../coeur/preferences.js";
import { dessinDuDe, flrBatons, flrCollection, flrDoigts } from "../outils/fleur-dessins.js";

/** Les réglages des rituels avant tout choix : onglet, Flash Maths, sons étudiés, mots outils, vérification des textes. */
const RIT_DEFAUT = {
  onglet: "flash",
  flash: { min: 0, max: 10, representations: ["de", "doigts", "boite", "collection"], duree: 2 },
  sonsVus: ["a", "i", "y", "o", "u", "e", "é", "è", "l", "f", "ch", "s", "m", "r", "n", "v"],
  motsOutils: "et, est, un, une, le, la, les, il, elle, a, de, des, dans, sur, avec, il y a",
  verifier: true,
};
/** Les réglages des rituels (section « rituels » des préférences) complétés par les valeurs par défaut.
 * @returns {Record<string, any>}
 */
function ritPrefs() {
  const prefsRituels = Prefs.lire().rituels || {};
  return { ...RIT_DEFAUT, ...prefsRituels, flash: { ...RIT_DEFAUT.flash, ...(prefsRituels.flash || {}) } };
}
/** Un entier au hasard entre a et b compris (a si b ne lui est pas supérieur). @param {number} minimum @param {number} maximum */
const alea = (minimum, maximum) =>
  maximum <= minimum ? minimum : minimum + Math.floor(Math.random() * (maximum - minimum + 1));
/** Un élément au hasard d'une liste. @template T @param {T[]} liste @returns {T} */
const choix = liste => liste[Math.floor(Math.random() * liste.length)];
/* les réglages des problèmes (rituel « Problèmes ») : catégories, plus grand nombre, prénoms de la classe, dessins */
/** Les réglages des problèmes avant tout choix : catégories, plus grand nombre, prénoms de la classe, dessins, étiquette, illustration. */
const PB_DEFAUT = {
  cats: ["pt", "transfo"],
  max: 10,
  prenoms: true,
  dessins: false,
  etiquette: true,
  illustrer: false,
};
/** Les réglages des problèmes complétés par les valeurs par défaut.
 * @returns {Record<string, any>}
 */
function pbPrefs() {
  return { ...PB_DEFAUT, ...(ritPrefs().problemes || {}) };
}
/* Les sections « rituels », « rituelsMasques » et « rituelsMasquesAvantRegroupement » des préférences ne sont écrites
   qu'ici : les séances, les profils du cours double et la configuration de la classe passent
   par ritRegler, ritRemplacer et ritMasquer. */
/** Modifie les réglages des rituels : la fonction reçoit la section « rituels » et la modifie en place, puis elle est enregistrée.
 * @param {function(object): void} modification
 */
function ritRegler(modification) {
  const prefs = ritPrefs();
  modification(prefs);
  ritRemplacer(prefs);
}
/** Remplace tous les réglages des rituels (une séance reprise). @param {object} prefs */
function ritRemplacer(prefs) {
  Prefs.ecrire({ rituels: prefs });
}
/** Les rituels masqués (identifiants), et, une seule fois, la liste d'avant le regroupement de novembre 2026.
 *  @param {string[]} masques @param {string[]} [avant] */
function ritMasquer(masques, avant) {
  if (avant) Prefs.ecrire({ rituelsMasquesAvantRegroupement: avant, rituelsMasques: masques });
  else Prefs.ecrire({ rituelsMasques: masques });
}

/** Une représentation d'un nombre : son nom, le plus grand nombre montrable, son dessin (null : dessiné ailleurs) et,
 *  au besoin, le test des nombres qu'elle sait montrer. @typedef {{nom: string, max: number,
 *  html: ((n: number) => string) | null, ok?: (n: number) => boolean}} Representation */
/** Les représentations d'un nombre du Flash Maths (dé, doigts, dizaines, collection, bâtons…) : nom, plus grand nombre montrable et dessin.
 *  @type {Record<string, Representation>} */
const REPS = {
  de: { nom: "Dé", max: 12, html: n => dessinDuDe(n) },
  doigts: { nom: "Doigts", max: 10, html: n => flrDoigts(n) },
  boite: { nom: "Dizaines", max: 59, html: null },
  collection: { nom: "Collection", max: 12, html: n => flrCollection(n) },
  batons: { nom: "Bâtons", max: 20, html: n => flrBatons(n) },
  chiffre: { nom: "Chiffres", max: 1000, html: n => `<div class="rChif">${n}</div>` },
};

/** D'autres représentations d'un nombre s'ajoutent (rituels/rituels-multi-niveaux.js ; avant, écrites dans
 *  REPS). @param {Record<string, Representation>} liste identifiant → {nom, max, html} */
function declarerRepresentations(liste) {
  Object.assign(REPS, liste);
}

export {
  RIT_DEFAUT,
  ritPrefs,
  alea,
  choix,
  PB_DEFAUT,
  pbPrefs,
  ritRegler,
  ritRemplacer,
  ritMasquer,
  REPS,
  declarerRepresentations,
};

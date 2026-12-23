/* Conversion des noms : relit les données écrites avec les anciens noms courts des propriétés (« { c: … } ») et les
   rend avec les noms entiers de la table (coeur/noms-des-formats.js) ; pour le dossier de la classe, fait d'abord une
   copie de sauvegarde des fichiers à convertir, puis les réécrit.
   Couche : socle (coeur/). Emploie la table des noms et l'heure (temps.js) ; employé par chaque module qui lit lui-même
     une donnée convertie (coeur/encre.js) et, à brancher, par le stockage (docs/reference/DONNEES.md § 5 bis).
   Données : n'écrit que par la fonction d'écriture que lui passe le stockage : la copie
     « sauvegardes/avant-conversion-des-noms_… » (au format des sauvegardes, donc restaurable), puis les fichiers convertis.
   Accroches : aucune.
   Pourquoi ainsi : la conversion est refaite à chaque lecture, sans se fier à une marque : elle ne change rien à une
     donnée déjà convertie (idempotente), et un poste resté sur un ancien essai peut réécrire avec les anciens noms un
     fichier déjà converti. La marque « versionDesNoms » posée dans une donnée convertie dit seulement quelle table l'a
     convertie (trace lisible). Une propriété que la table ne connaît pas est gardée telle quelle. */
import { Empreinte } from "./empreinte.js";
import { NOMS_DES_FORMATS } from "./noms-des-formats.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Le nom de la marque posée à la racine d'une donnée convertie. */
const MARQUE = "versionDesNoms";
/** Le début du nom du dossier de la copie faite avant la conversion (« avant… » : jamais effacée par le ménage). */
const PREFIXE_SAUVEGARDE = "avant-conversion-des-noms_";

/** Une forme de la table des noms (coeur/noms-des-formats.js) : où elle se trouve (sources : source → chemins), ses
 *  anciens noms (autrefois : nouveau → ancien), une condition facultative (quand) et la date où elle a été appliquée
 *  (applique, vide : seulement proposée).
 *  @typedef {{description?: string, sources: Object<string, string[]>, autrefois: Object<string, string>,
 *    quand?: Object<string, unknown>, applique: string}} FormeDesNoms */
/** La table des noms : nom de la forme → forme. @typedef {Object<string, FormeDesNoms>} TableDesNoms */
/** Un objet lu dans un fichier, dont on renomme les propriétés : ce module ne connaît que leurs noms, jamais ce qu'elles
 *  contiennent (« * » ici et plus bas : une donnée quelconque de la classe). @typedef {Object<string, *>} ObjetLu */

/** Vrai pour un objet ordinaire (ni liste, ni null). @param {unknown} valeur @returns {valeur is ObjetLu} */
function estObjet(valeur) {
  return !!valeur && typeof valeur === "object" && !Array.isArray(valeur);
}

/** Le nombre de morceaux d'un chemin : une forme proche de la racine passe avant celles qui sont dedans.
 *  @param {string} chemin @returns {number} */
function profondeur(chemin) {
  return chemin ? chemin.split(".").length : 0;
}

/** Les formes appliquées d'une source, chacune avec un chemin, de la plus proche de la racine à la plus profonde.
 *  @param {string} source @param {TableDesNoms} [table]
 *  @returns {{nom: string, forme: FormeDesNoms, chemin: string, noms: Object<string, string>}[]} */
function formesDe(source, table = NOMS_DES_FORMATS) {
  const liste = [];
  for (const [nom, forme] of Object.entries(table))
    if (forme.applique)
      for (const chemin of forme.sources[source] || []) liste.push({ nom, forme, chemin, noms: nomsAnciens(forme) });
  return liste.sort((premiere, seconde) => profondeur(premiere.chemin) - profondeur(seconde.chemin));
}

/** La correspondance d'une forme dans le sens de la conversion : { ancien: nouveau }.
 *  @param {FormeDesNoms} forme @returns {Object<string, string>} */
function nomsAnciens(forme) {
  return Object.fromEntries(Object.entries(forme.autrefois).map(([nouveau, ancien]) => [ancien, nouveau]));
}

/** Les valeurs qu'un morceau de chemin désigne dans une valeur (« nom », « nom[] », « * », « *[] », « [] »).
 *  @param {unknown} valeur @param {string} morceau @returns {unknown[]} */
function suivre(valeur, morceau) {
  const liste = morceau.endsWith("[]"),
    nom = liste ? morceau.slice(0, -2) : morceau;
  let trouvees;
  if (nom === "") trouvees = [valeur];
  else if (!estObjet(valeur)) trouvees = [];
  else if (nom === "*") trouvees = Object.values(valeur);
  else trouvees = Object.hasOwn(valeur, nom) ? [valeur[nom]] : [];
  return liste ? trouvees.flatMap(trouvee => (Array.isArray(trouvee) ? trouvee : [])) : trouvees;
}

/** Les objets qu'un chemin désigne dans une donnée (une liste vide si le chemin ne mène à rien).
 *  @param {unknown} racine @param {string} chemin @returns {ObjetLu[]} */
function cibles(racine, chemin) {
  let valeurs = [racine];
  for (const morceau of chemin ? chemin.split(".") : []) valeurs = valeurs.flatMap(valeur => suivre(valeur, morceau));
  return valeurs.filter(estObjet);
}

/** Vrai si l'objet a les valeurs que la forme demande (« quand ») ; sans condition, toujours vrai.
 *  @param {ObjetLu} objet @param {Object<string, unknown>} [quand] @returns {boolean} */
function convient(objet, quand) {
  return !quand || Object.entries(quand).every(([cle, valeur]) => objet[cle] === valeur);
}

/** Renomme les propriétés d'un objet, sur place et dans le même ordre. Si l'ancien et le nouveau nom sont tous deux
 *  là, la valeur de l'ancien l'emporte : seul un poste resté sur un ancien essai écrit encore l'ancien nom, et il l'a
 *  écrit après le nouveau (un poste à jour l'aurait converti).
 *  @param {ObjetLu} objet @param {Object<string, string>} noms ancien → nouveau @returns {boolean} vrai si un nom a changé */
function renommerCles(objet, noms) {
  if (!Object.keys(noms).some(ancien => Object.hasOwn(objet, ancien))) return false;
  const entrees = Object.entries(objet).filter(([cle]) => !doublon(objet, noms, cle));
  for (const cle of Object.keys(objet)) delete objet[cle];
  for (const [cle, valeur] of entrees) objet[Object.hasOwn(noms, cle) ? noms[cle] : cle] = valeur;
  return true;
}

/** Vrai pour un nouveau nom dont l'ancien est aussi présent : sa valeur cède la place à celle de l'ancien.
 *  @param {ObjetLu} objet @param {Object<string, string>} noms @param {string} cle @returns {boolean} */
function doublon(objet, noms, cle) {
  return Object.entries(noms).some(([ancien, nouveau]) => nouveau === cle && Object.hasOwn(objet, ancien));
}

/** La version de la table : la date la plus récente où une forme a été appliquée (« 2026-12-04 »).
 *  @param {TableDesNoms} [table] @returns {string} */
function versionDesNoms(table = NOMS_DES_FORMATS) {
  return Object.values(table).reduce(
    (plusRecente, forme) => (forme.applique > plusRecente ? forme.applique : plusRecente),
    ""
  );
}

/** La source de la table pour une clé de Store : « jour:2026-11-09 » → « dossier:jour », « prefs » → « dossier:prefs ».
 *  @param {string} cle @returns {string} */
function sourceDeCle(cle) {
  return "dossier:" + (cle.startsWith("jour:") ? "jour" : cle);
}

/** Convertit une donnée lue (jamais modifiée : on travaille sur une copie).
 *  @param {string} source la source de la table (« dossier:prefs », « dossier:jour », « navigateur:encre »…)
 *  @param {unknown} valeur la donnée lue
 *  @param {TableDesNoms} [table] la table des noms (une autre seulement dans les tests)
 *  @returns {{valeur: *, change: boolean}} la donnée aux nouveaux noms, et vrai si un nom a changé */
function convertirNoms(source, valeur, table = NOMS_DES_FORMATS) {
  const formes = formesDe(source, table);
  if (!formes.length || !valeur || typeof valeur !== "object") return { valeur, change: false };
  const copie = structuredClone(valeur);
  let change = false;
  for (const { forme, chemin, noms } of formes)
    for (const objet of cibles(copie, chemin))
      if (convient(objet, forme.quand)) change = renommerCles(objet, noms) || change;
  if (change && estObjet(copie)) copie[MARQUE] = versionDesNoms(table);
  return { valeur: copie, change };
}

/** Le nom du dossier de la copie faite avant la conversion, d'après l'heure (« avant-conversion-des-noms_2026-12-04_10-40-05 »). */
function nomSauvegarde(date = maintenant()) {
  const heure = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(nombre => String(nombre).padStart(2, "0"))
    .join("-");
  return PREFIXE_SAUVEGARDE + texteDeLaDate(date) + "_" + heure;
}

/** Copie les fichiers d'origine avant de les réécrire, au format des sauvegardes de Glacis : « _en-cours.json » d'abord,
 *  le manifeste « _sauvegarde.json » en dernier (une copie interrompue reste incomplète), donc restaurable depuis
 *  Réglages › Sauvegardes. @param {{chemin: string, texte: string}[]} originaux
 *  @param {(chemin: string, texte: string) => Promise<unknown>} ecrire
 *  @returns {Promise<string>} le nom de la sauvegarde */
async function sauvegarderAvantConversion(originaux, ecrire) {
  const date = maintenant(),
    nom = nomSauvegarde(date),
    dossier = "sauvegardes/" + nom + "/",
    /** @type {{version: number, date: string, restaurable: boolean, fichiers: {chemin: string, taille: number, sha256: string}[]}} */
    manifeste = { version: 1, date: date.toISOString(), restaurable: true, fichiers: [] };
  await ecrire(dossier + "_en-cours.json", JSON.stringify({ version: 1, date: date.toISOString() }));
  for (const { chemin, texte } of originaux) {
    await ecrire(dossier + chemin, texte);
    manifeste.fichiers.push({
      chemin,
      taille: new TextEncoder().encode(texte).length,
      sha256: await Empreinte.sha256(texte),
    });
  }
  await ecrire(dossier + "_sauvegarde.json", JSON.stringify(manifeste));
  return nom;
}

/** Convertit les fichiers du dossier que le stockage vient de lire, avant qu'ils ne soient lus par les modules.
 *  Étapes : convertir chaque texte en mémoire ; s'il y a quelque chose à convertir, copier les originaux dans
 *  « sauvegardes/ » ; réécrire les fichiers convertis. Si la copie échoue, rien n'est réécrit, mais les textes rendus
 *  sont tout de même convertis : Glacis lit les données, et c'est l'enregistrement suivant qui les réécrira.
 *  @param {Object<string, string|null>} textes clé de Store → texte du fichier (null : absent) ; remplacés sur place
 *  @param {{chemin: (cle: string) => string, ecrire: (chemin: string, texte: string) => Promise<unknown>,
 *    table?: TableDesNoms}} acces chemin(clé) → chemin du fichier ;
 *    ecrire(chemin, texte) ; table : la table des noms (une autre seulement dans les tests)
 *  @returns {Promise<{convertis: string[], sauvegarde: string|null, erreur: Error|null}>} */
async function convertirDossier(textes, { chemin, ecrire, table = NOMS_DES_FORMATS }) {
  /** @type {Object<string, string>} */
  const convertis = {};
  for (const [cle, texte] of Object.entries(textes)) {
    let valeur;
    try {
      valeur = JSON.parse(/** @type {string} */ (texte)); // null : une erreur, rattrapée juste dessous
    } catch {
      continue; // absent ou illisible : le stockage s'en occupe
    }
    const resultat = convertirNoms(sourceDeCle(cle), valeur, table);
    if (resultat.change) convertis[cle] = JSON.stringify(resultat.valeur, null, 2);
  }
  const cles = Object.keys(convertis);
  if (!cles.length) return { convertis: [], sauvegarde: null, erreur: null };
  /** @type {string | null} */
  let sauvegarde = null,
    /** @type {Error | null} */
    erreur = null;
  try {
    sauvegarde = await sauvegarderAvantConversion(
      cles.map(cle => ({ chemin: chemin(cle), texte: /** @type {string} */ (textes[cle]) })), // converti : donc lu
      ecrire
    );
    for (const cle of cles) await ecrire(chemin(cle), convertis[cle]);
  } catch (e) {
    erreur = /** @type {Error} */ (e);
  }
  for (const cle of cles) textes[cle] = convertis[cle];
  return { convertis: cles, sauvegarde, erreur };
}

/** La conversion des noms : convertir(source, valeur), convertirDossier(textes, accès), sourceDeCle, version. */
const ConversionNoms = {
  MARQUE,
  PREFIXE_SAUVEGARDE,
  convertir: convertirNoms,
  convertirDossier,
  sourceDeCle,
  version: versionDesNoms,
  cibles,
};

export { ConversionNoms };

/* Numéro de format du dossier de la classe : le numéro écrit dans « reglages/format.json », les migrations d'un numéro
   au suivant, et le dossier en lecture seule quand une version plus récente de Glacis l'a enregistré.
   Couche : socle (coeur/). Emploie la conversion des noms (migration 1) ; employé par le stockage (coeur/stockage.js).
   Données : n'écrit rien lui-même. Le stockage écrit « reglages/format.json » (texteDuFormat) ; chaque migration écrit
     par la fonction d'écriture que le stockage lui passe, après une copie restaurable des fichiers qu'elle change.
   Accroches : aucune.
   Pourquoi ainsi : sans numéro, une ancienne version de Glacis ouvrait un dossier écrit par une version plus récente et
     le réécrivait à sa façon, sans rien dire. Le numéro dit quel format le dossier contient : une version qui trouve un
     numéro plus grand que le sien ne touche à rien (lecture seule) et demande une mise à jour ; une version qui trouve un
     numéro plus petit passe les migrations dans l'ordre, puis écrit son numéro. Un dossier sans numéro (Glacis 6.0.0 et
     6.0.1, essais d'avant) est au format 1. Description des formats : docs/reference/DONNEES.md § 5 ter. */
import { ConversionNoms } from "./conversion-noms.js";

/** Le format que cette version de Glacis lit et écrit. Il monte d'un quand une migration s'ajoute à MIGRATIONS. */
const FORMAT_ACTUEL = 2;
/** Le format d'un dossier qui n'a pas encore de numéro (écrit par Glacis 6.0.1 ou avant). */
const FORMAT_SANS_NUMERO = 1;
/** Le fichier du numéro, dans le dossier de la classe. */
const CHEMIN_DU_FORMAT = "reglages/format.json";

/** Ce que le stockage prête à une migration : chemin(clé) → chemin du fichier ; ecrire(chemin, texte).
 *  @typedef {{chemin: (cle: string) => string, ecrire: (chemin: string, texte: string) => Promise<unknown>}} AccesAuDossier */
/** Une migration d'un format au suivant (voir MIGRATIONS).
 *  @typedef {{depuis: number, vers: number, nom: string, aChaqueLecture: boolean,
 *    migrer: (textes: Object<string, string|null>, acces: AccesAuDossier) =>
 *      Promise<{convertis: string[], sauvegarde: string|null, erreur: Error|null}>}} Migration */

/* Les migrations, rangées par numéro. Chacune reçoit les textes des fichiers lus (clé de Store → texte, null : absent),
   les remplace sur place par leur nouvelle forme, copie d'abord les originaux dans « sauvegardes/ » (copie restaurable
   depuis Réglages › Sauvegardes) et rend {convertis, sauvegarde, erreur}. « aChaqueLecture » : la migration est refaite
   à chaque lecture, quel que soit le numéro, parce qu'un poste resté en 6.0.0 ou 6.0.1 ne connaît pas le numéro et peut
   encore écrire l'ancienne forme dans un dossier déjà passé au format suivant ; elle doit alors être sans effet sur une
   donnée déjà convertie (c'est le cas de la conversion des noms). */
/** @type {Migration[]} */
const MIGRATIONS = [
  {
    depuis: 1,
    vers: 2,
    nom: "conversion des noms des propriétés (coeur/conversion-noms.js)",
    aChaqueLecture: true,
    migrer: (textes, acces) => ConversionNoms.convertirDossier(textes, acces),
  },
];

/** Le numéro lu dans le texte de « reglages/format.json » : FORMAT_SANS_NUMERO si le fichier manque ou n'a pas de
 *  numéro valable (un entier, 1 ou plus) ; null si le texte n'est pas du JSON (fichier à moitié écrit par la
 *  synchronisation). @param {string|null} texte @returns {number|null} */
function numeroDuFormat(texte) {
  if (texte == null) return FORMAT_SANS_NUMERO;
  let contenu;
  try {
    contenu = JSON.parse(texte);
  } catch {
    return null;
  }
  const numero = contenu?.formatVersion;
  return Number.isInteger(numero) && numero >= 1 ? numero : FORMAT_SANS_NUMERO;
}

/** Vrai si le dossier vient d'une version de Glacis plus récente que celle-ci.
 *  @param {number|null} numero @returns {numero is number} */
function plusRecent(numero) {
  return Number.isInteger(numero) && /** @type {number} */ (numero) > FORMAT_ACTUEL; // entier : donc pas null
}

/** Le texte de « reglages/format.json » pour cette version. */
function texteDuFormat() {
  return JSON.stringify({ formatVersion: FORMAT_ACTUEL }, null, 2);
}

/** Les migrations à passer pour un dossier de ce numéro, dans l'ordre. @param {number} numero */
function migrationsAFaire(numero) {
  return MIGRATIONS.filter(migration => migration.aChaqueLecture || migration.depuis >= numero);
}

/** Passe les migrations d'un dossier lu, dans l'ordre (les textes sont remplacés sur place).
 *  @param {Object<string, string|null>} textes clé de Store → texte du fichier
 *  @param {number} numero le format du dossier
 *  @param {AccesAuDossier} acces chemin(clé) → chemin du fichier ; ecrire(chemin, texte)
 *  @returns {Promise<{nom: string, convertis: string[], sauvegarde: string|null, erreur: Error|null}[]>} */
async function migrer(textes, numero, acces) {
  const resultats = [];
  for (const migration of migrationsAFaire(numero))
    resultats.push({ nom: migration.nom, ...(await migration.migrer(textes, acces)) });
  return resultats;
}

/** L'erreur d'une écriture refusée dans un dossier en lecture seule. @param {string} nom le fichier ou le dossier */
function refus(nom) {
  return new DOMException(
    `« ${nom} » n'est pas modifié : ce dossier a été enregistré par une version plus récente de Glacis (lecture seule).`,
    "NoModificationAllowedError"
  );
}

/** Une fonction d'un objet du navigateur, appelée sur l'objet lui-même (sinon le navigateur la refuse).
 *  @param {object} cible @param {string | symbol} nom @returns {unknown} */
function surLaCible(cible, nom) {
  const valeur = Reflect.get(cible, nom);
  return typeof valeur === "function" ? valeur.bind(cible) : valeur;
}

/** Un fichier du dossier qu'on peut lire, mais plus écrire, déplacer ni effacer. @param {FichierDeLaClasse} fichier */
function fichierEnLectureSeule(fichier) {
  return new Proxy(fichier, {
    /** Rend la fonction ou la valeur demandée du fichier ; une écriture est remplacée par un refus.
     *  @param {FichierDeLaClasse} cible @param {string | symbol} nom */
    get(cible, nom) {
      if (
        /** @type {(string | symbol)[]} */ (["createWritable", "createSyncAccessHandle", "move", "remove"]).includes(
          nom
        )
      )
        return async () => {
          throw refus(cible.name);
        };
      return surLaCible(cible, nom);
    },
  });
}

/** Ouvre un fichier ou un sous-dossier existant ; s'il manque et qu'on demandait de le créer, c'est une écriture : refusée.
 *  @template Ouvert @param {() => Promise<Ouvert>} ouvrir @param {string} nom @param {{create?: boolean}} [options] */
async function sansCreer(ouvrir, nom, options) {
  try {
    return await ouvrir();
  } catch (e) {
    if (/** @type {DOMException} */ (e)?.name === "NotFoundError" && options?.create) throw refus(nom);
    throw e;
  }
}

/** Un sous-dossier qui manque et qu'un module demandait de créer (pour le lire ou y écrire ensuite) : un dossier vide,
 *  qu'on peut parcourir mais où l'on ne peut rien écrire. Lire un dossier absent, c'est ne rien y trouver.
 *  @param {string} nom @returns {DossierDeLaClasse} */
function dossierVide(nom) {
  const rien = async function* () {};
  return {
    kind: "directory",
    name: nom,
    lectureSeule: true,
    entries: rien,
    keys: rien,
    values: rien,
    [Symbol.asyncIterator]: rien,
    getDirectoryHandle: async (/** @type {string} */ sousDossier, /** @type {{create?: boolean}} */ options) => {
      if (options?.create) return dossierVide(sousDossier);
      throw new DOMException(`« ${sousDossier} » n'existe pas.`, "NotFoundError");
    },
    /** Aucun fichier dedans : le demander pour le créer, c'est une écriture (refusée). */
    getFileHandle: async (/** @type {string} */ fichier, /** @type {{create?: boolean}} */ options) =>
      sansCreer(
        async () => {
          throw new DOMException(`« ${fichier} » n'existe pas.`, "NotFoundError");
        },
        fichier,
        options
      ),
    removeEntry: async (/** @type {string} */ entree) => {
      throw refus(entree);
    },
  };
}

/** Les entrées d'un dossier, chacune en lecture seule. @param {AsyncIterable<[string, EntreeDeLaClasse]>} entrees */
async function* entreesEnLectureSeule(entrees) {
  for await (const [nom, entree] of entrees) yield [nom, enLectureSeule(entree)];
}

/** Un dossier (ou un fichier) qu'on peut lire mais plus modifier : aucun fichier écrit, créé, déplacé ou effacé, aucun
 *  sous-dossier créé. Tous les modules qui écrivent dans le dossier de la classe passent par Store.dir : le stockage
 *  y met ce dossier en lecture seule, et toute écriture est refusée au même endroit.
 *  @overload @param {DossierDeLaClasse} entree @returns {DossierDeLaClasse} */
/** @overload @param {EntreeDeLaClasse} entree @returns {EntreeDeLaClasse} */
/** @param {EntreeDeLaClasse} entree un dossier ou un fichier (du navigateur ou de l'application)
 *  @returns {EntreeDeLaClasse} */
function enLectureSeule(entree) {
  if (entree.kind !== "directory") return fichierEnLectureSeule(entree);
  return new Proxy(entree, {
    /** Rend la fonction ou la valeur demandée du dossier : ce qu'il contient, en lecture seule ; une écriture, un refus.
     *  @param {DossierDeLaClasse} cible @param {string | symbol} nom */
    get(cible, nom) {
      if (nom === "getDirectoryHandle")
        return async (/** @type {string} */ sousDossier, /** @type {{create?: boolean}} */ options) => {
          try {
            return enLectureSeule(await cible.getDirectoryHandle(sousDossier));
          } catch (e) {
            if (/** @type {DOMException} */ (e)?.name === "NotFoundError" && options?.create)
              return dossierVide(sousDossier);
            throw e;
          }
        };
      if (nom === "getFileHandle")
        return async (/** @type {string} */ fichier, /** @type {{create?: boolean}} */ options) =>
          fichierEnLectureSeule(await sansCreer(() => cible.getFileHandle(fichier), fichier, options));
      if (nom === "entries" || nom === Symbol.asyncIterator) return () => entreesEnLectureSeule(cible.entries());
      if (nom === "values")
        return async function* () {
          for await (const [, valeur] of entreesEnLectureSeule(cible.entries())) yield valeur;
        };
      if (/** @type {(string | symbol)[]} */ (["removeEntry", "move", "remove"]).includes(nom))
        return async () => {
          throw refus(cible.name);
        };
      if (nom === "lectureSeule") return true;
      if (nom === "dossierDOrigine") return cible; // pour la seule page de Glacis (coeur/mises-a-jour.js)
      return surLaCible(cible, nom);
    },
  });
}

/** Le format du dossier de la classe : ACTUEL, CHEMIN, numero(texte), plusRecent, texte(), migrer, enLectureSeule. */
const FormatDossier = {
  ACTUEL: FORMAT_ACTUEL,
  SANS_NUMERO: FORMAT_SANS_NUMERO,
  CHEMIN: CHEMIN_DU_FORMAT,
  MIGRATIONS,
  numero: numeroDuFormat,
  plusRecent,
  texte: texteDuFormat,
  migrationsAFaire,
  migrer,
  enLectureSeule,
};

export { FormatDossier };

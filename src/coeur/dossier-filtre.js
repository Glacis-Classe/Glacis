/* Le dossier de la classe vu à travers des règles : ce qu'on peut y lire, ce qu'on peut y écrire, chemin par chemin.
   Couche : socle (coeur/). N'emploie rien ; employé par le numéro de format (coeur/format-dossier.js : lecture seule)
     et par les droits du mode remplaçant (coeur/droits-acces.js).
   Données : aucune. Ce module n'ouvre rien de lui-même : il laisse passer, ou refuse, ce qu'on demande au dossier.
   Accroches : aucune.
   Pourquoi ainsi : une vingtaine de modules lisent et écrivent directement dans le dossier par Store.dir. Mettre une
     condition dans chacun, c'est en oublier un ; ici, la règle est au seul endroit par où ils passent tous. Un fichier
     fermé se comporte comme un fichier absent (« NotFoundError »), que tous ces modules savent déjà traiter. */

/** Les règles d'un dossier filtré. Les chemins partent du dossier de la classe : « suivi/2026-11-10.json ».
 *  lire : ce chemin se voit-il ? ; ecrire : peut-on le créer, le changer, l'effacer ? ; refus : l'erreur d'une écriture
 *  refusée ; entier : le dossier rendu garde-t-il, sous le nom « dossierEntier », celui qui n'est pas filtré ?
 *  @typedef {{lire: (chemin: string) => boolean, ecrire: (chemin: string) => boolean,
 *    refus: (nom: string) => DOMException, entier?: boolean}} ReglesDuDossier */

/** Une fonction d'un objet du navigateur, appelée sur l'objet lui-même (sinon le navigateur la refuse).
 *  @param {object} cible @param {string | symbol} nom @returns {unknown} */
function surLaCible(cible, nom) {
  const valeur = Reflect.get(cible, nom);
  return typeof valeur === "function" ? valeur.bind(cible) : valeur;
}

/** Les noms qui changent un fichier, puis un dossier. @type {(string | symbol)[]} */
const ECRITURES_DU_FICHIER = ["createWritable", "createSyncAccessHandle", "move", "remove"],
  /** @type {(string | symbol)[]} */
  ECRITURES_DU_DOSSIER = ["move", "remove"];

/** L'erreur d'un fichier ou d'un dossier absent, ou qu'on ne montre pas. @param {string} nom */
const absent = nom => new DOMException(`« ${nom} » n'existe pas.`, "NotFoundError");

/** Le chemin d'une entrée d'un dossier. @param {string} chemin celui du dossier (vide : le dossier de la classe)
 *  @param {string} nom */
const dedans = (chemin, nom) => (chemin ? chemin + "/" + nom : nom);

/** Un fichier du dossier : il se lit ; il ne s'écrit que si les règles le permettent.
 *  @param {FichierDeLaClasse} fichier @param {ReglesDuDossier} regles @param {string} chemin @returns {FichierDeLaClasse} */
function filtrerLeFichier(fichier, regles, chemin) {
  if (regles.ecrire(chemin)) return fichier;
  return new Proxy(fichier, {
    /** Rend la fonction ou la valeur demandée du fichier ; une écriture est remplacée par un refus.
     *  @param {FichierDeLaClasse} cible @param {string | symbol} nom */
    get(cible, nom) {
      if (ECRITURES_DU_FICHIER.includes(nom))
        return async () => {
          throw regles.refus(cible.name);
        };
      return surLaCible(cible, nom);
    },
  });
}

/** Ouvre un fichier ou un sous-dossier existant ; s'il manque et qu'on demandait de le créer, c'est une écriture : refusée.
 *  @template Ouvert @param {() => Promise<Ouvert>} ouvrir @param {string} nom @param {{create?: boolean} | undefined} options
 *  @param {ReglesDuDossier} regles */
async function sansCreer(ouvrir, nom, options, regles) {
  try {
    return await ouvrir();
  } catch (e) {
    if (/** @type {DOMException} */ (e)?.name === "NotFoundError" && options?.create) throw regles.refus(nom);
    throw e;
  }
}

/** Un sous-dossier qui manque (ou qu'on ne montre pas) et qu'un module demandait de créer, pour le lire ou y écrire
 *  ensuite : un dossier vide, qu'on peut parcourir mais où l'on ne peut rien écrire. Lire un dossier absent, c'est ne
 *  rien y trouver. @param {string} nom @param {ReglesDuDossier} regles @returns {DossierDeLaClasse} */
function dossierVide(nom, regles) {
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
      if (options?.create) return dossierVide(sousDossier, regles);
      throw absent(sousDossier);
    },
    /** Aucun fichier dedans : le demander pour le créer, c'est une écriture (refusée). */
    getFileHandle: async (/** @type {string} */ fichier, /** @type {{create?: boolean}} */ options) => {
      throw options?.create ? regles.refus(fichier) : absent(fichier);
    },
    removeEntry: async (/** @type {string} */ entree) => {
      throw regles.refus(entree);
    },
  };
}

/** Les entrées d'un dossier : celles qui se voient, chacune filtrée à son tour.
 *  @param {DossierDeLaClasse} dossier @param {ReglesDuDossier} regles @param {string} chemin */
async function* entreesFiltrees(dossier, regles, chemin) {
  for await (const [nom, entree] of dossier.entries()) {
    const cheminDeLEntree = dedans(chemin, nom);
    if (!regles.lire(cheminDeLEntree)) continue;
    yield [
      nom,
      entree.kind === "directory"
        ? filtrerLeDossier(entree, regles, cheminDeLEntree)
        : filtrerLeFichier(entree, regles, cheminDeLEntree),
    ];
  }
}

/** Ouvrir un sous-dossier : filtré à son tour ; fermé ou absent, un dossier vide si l'on demandait de le créer.
 *  @param {DossierDeLaClasse} cible @param {ReglesDuDossier} regles @param {string} chemin
 *  @returns {(nom: string, options?: {create?: boolean}) => Promise<DossierDeLaClasse>} */
const ouvrirSousDossier = (cible, regles, chemin) => async (nom, options) => {
  const cheminVise = dedans(chemin, nom);
  if (!regles.lire(cheminVise)) {
    if (options?.create) return dossierVide(nom, regles);
    throw absent(nom);
  }
  if (regles.ecrire(cheminVise))
    return filtrerLeDossier(await cible.getDirectoryHandle(nom, options), regles, cheminVise);
  try {
    return filtrerLeDossier(await cible.getDirectoryHandle(nom), regles, cheminVise);
  } catch (e) {
    if (/** @type {DOMException} */ (e)?.name === "NotFoundError" && options?.create) return dossierVide(nom, regles);
    throw e;
  }
};

/** Ouvrir un fichier : fermé, il se comporte comme un fichier absent.
 *  @param {DossierDeLaClasse} cible @param {ReglesDuDossier} regles @param {string} chemin
 *  @returns {(nom: string, options?: {create?: boolean}) => Promise<FichierDeLaClasse>} */
const ouvrirFichier = (cible, regles, chemin) => async (nom, options) => {
  const cheminVise = dedans(chemin, nom);
  if (!regles.lire(cheminVise)) throw options?.create ? regles.refus(nom) : absent(nom);
  if (regles.ecrire(cheminVise)) return cible.getFileHandle(nom, options);
  return filtrerLeFichier(await sansCreer(() => cible.getFileHandle(nom), nom, options, regles), regles, cheminVise);
};

/** Le dossier vu à travers des règles : tout ce qu'il contient l'est aussi. « lectureSeule » : vrai si rien ne s'y écrit ;
 *  « dossierDOrigine » : le dossier non filtré, pour la seule page de Glacis (coeur/mises-a-jour.js) ; « dossierEntier » :
 *  le dossier d'avant le filtre, pour les règles qui le gardent (coeur/stockage-fichiers.js).
 *  @param {DossierDeLaClasse} dossier @param {ReglesDuDossier} regles
 *  @param {string} [chemin] le chemin du dossier depuis celui de la classe (vide : le dossier de la classe)
 *  @returns {DossierDeLaClasse} */
function filtrerLeDossier(dossier, regles, chemin = "") {
  /** Les fonctions remplacées par leur version filtrée. @type {Record<string | symbol, (cible: DossierDeLaClasse) => unknown>} */
  const filtrees = {
    getDirectoryHandle: cible => ouvrirSousDossier(cible, regles, chemin),
    getFileHandle: cible => ouvrirFichier(cible, regles, chemin),
    entries: cible => () => entreesFiltrees(cible, regles, chemin),
    [Symbol.asyncIterator]: cible => () => entreesFiltrees(cible, regles, chemin),
    values: cible =>
      async function* () {
        for await (const [, valeur] of entreesFiltrees(cible, regles, chemin)) yield valeur;
      },
    keys: cible =>
      async function* () {
        for await (const [nom] of entreesFiltrees(cible, regles, chemin)) yield nom;
      },
    removeEntry: cible => async (/** @type {string} */ nom, /** @type {{recursive?: boolean}} */ options) => {
      if (!regles.ecrire(dedans(chemin, nom))) throw regles.refus(nom);
      return cible.removeEntry(nom, options);
    },
    lectureSeule: () => !regles.ecrire(chemin),
    dossierDOrigine: cible => cible.dossierDOrigine ?? cible,
    dossierEntier: cible => (regles.entier ? cible : undefined),
  };
  return new Proxy(dossier, {
    /** Rend la fonction ou la valeur demandée du dossier, filtrée ; une écriture non permise est remplacée par un refus.
     *  @param {DossierDeLaClasse} cible @param {string | symbol} nom */
    get(cible, nom) {
      if (Object.hasOwn(filtrees, nom)) return filtrees[nom](cible);
      if (ECRITURES_DU_DOSSIER.includes(nom) && !regles.ecrire(chemin))
        return async () => {
          throw regles.refus(cible.name);
        };
      return surLaCible(cible, nom);
    },
  });
}

export { filtrerLeDossier };

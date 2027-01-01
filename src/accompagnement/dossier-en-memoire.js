/* Un dossier qui n'existe qu'en mémoire, avec les mêmes méthodes qu'un dossier du navigateur (getDirectoryHandle,
   getFileHandle, entries…) : Glacis s'en sert comme du dossier de la classe, et il disparaît avec la page.
   · DossierMemoire(nom)            : un dossier vide ;
   · dossier.poser(chemin, contenu) : y écrit un fichier (texte ou octets), en créant ses sous-dossiers ;
   · dossier.lire(chemin)           : le texte d'un fichier, ou null s'il n'y est pas ;
   · dossier.retirer(chemin)        : retire un fichier, s'il y est ;
   · dossier.fichiers()             : tous ses fichiers, avec leur chemin ;
   · dossier.dedoubler()            : continue dans une copie de ses fichiers, et rend de quoi revenir à l'original.
   Couche : haut (accompagnement/). Emploie appli-bureau.js (le type d'un fichier) ; employé par la classe de démonstration
     (classe-de-demonstration.js) et la démonstration (demonstration.js).
   Données : celles qu'on y pose ; rien ne s'écrit sur l'ordinateur ni dans le navigateur.
   Accroches : aucune.
   Pourquoi ainsi : toute l'application marche dans la classe de démonstration sans le savoir, parce que son dossier répond comme
     un vrai. */
import { typeMime } from "../coeur/appli-bureau.js";

/** Ce qu'un fichier et un dossier ont en commun : un nom, un parent, l'autorisation toujours donnée. */
class EntreeMemoire {
  /** @param {string} nom @param {DossierMemoire} [parent] */
  constructor(nom, parent) {
    this.name = nom;
    /** @type {DossierMemoire | null} */
    this.parent = parent || null;
  }
  /** @param {EntreeMemoire} autre */
  async isSameEntry(autre) {
    return autre === this;
  }
  async queryPermission() {
    return "granted";
  }
  async requestPermission() {
    return "granted";
  }
}
/** Un fichier en mémoire, avec les mêmes méthodes qu'un fichier du navigateur. */
class FichierMemoire extends EntreeMemoire {
  /** Crée une entrée (fichier ou dossier) en mémoire, rattachée à son dossier parent. @param {string} nom @param {DossierMemoire} [parent] */
  constructor(nom, parent) {
    super(nom, parent);
    this.blob = new Blob([]);
    this.modif = Date.now();
  }
  /** @returns {"file"} */
  get kind() {
    return "file";
  }
  async getFile() {
    return new File([this.blob], this.name, { type: typeMime(this.name), lastModified: this.modif });
  }
  /** Ouvre l'écriture du fichier : les morceaux écrits sont gardés, puis réunis à la fermeture. */
  async createWritable() {
    const fichier = this,
      /** @type {BlobPart[]} */
      parts = [];
    return {
      /** @param {BlobPart | {type: "write", data: BlobPart}} donnees */
      async write(donnees) {
        if (donnees && typeof donnees === "object" && /** @type {{type?: string}} */ (donnees).type === "write")
          donnees = /** @type {{data: BlobPart}} */ (donnees).data;
        if (donnees != null) parts.push(/** @type {BlobPart} */ (donnees));
      },
      async close() {
        fichier.blob = new Blob(parts);
        fichier.modif = Date.now();
      },
      async abort() {
        parts.length = 0;
      },
    };
  }
}
/** Un dossier en mémoire, avec les mêmes méthodes qu'un dossier du navigateur. */
class DossierMemoire extends EntreeMemoire {
  /** @param {string} nom @param {DossierMemoire} [parent] */
  constructor(nom, parent) {
    super(nom, parent);
    /** @type {Map<string, FichierMemoire | DossierMemoire>} */
    this.contenu = new Map();
  }
  /** @returns {"directory"} */
  get kind() {
    return "directory";
  }
  /** Un sous-dossier, créé s'il manque et si « creer » est vrai ; sinon échoue comme un vrai dossier. @param {string} nom @param {boolean} [creer] */
  sousDossier(nom, creer) {
    let entree = this.contenu.get(nom);
    if (!entree) {
      if (!creer) throw new DOMException(`Dossier introuvable : ${nom}`, "NotFoundError");
      entree = new DossierMemoire(nom, this);
      this.contenu.set(nom, entree);
    } else if (entree.kind !== "directory") throw new DOMException(`${nom} n'est pas un dossier`, "TypeMismatchError");
    return entree;
  }
  /** Un fichier de ce dossier, créé s'il manque et si « creer » est vrai ; sinon échoue comme un vrai dossier. @param {string} nom @param {boolean} [creer] */
  fichierDirect(nom, creer) {
    let entree = this.contenu.get(nom);
    if (!entree) {
      if (!creer) throw new DOMException(`Fichier introuvable : ${nom}`, "NotFoundError");
      entree = new FichierMemoire(nom, this);
      this.contenu.set(nom, entree);
    } else if (entree.kind !== "file") throw new DOMException(`${nom} est un dossier`, "TypeMismatchError");
    return entree;
  }
  /** @param {string} nom @param {{create?: boolean}} [options] */
  async getDirectoryHandle(nom, options = {}) {
    return this.sousDossier(nom, options.create);
  }
  /** @param {string} nom @param {{create?: boolean}} [options] */
  async getFileHandle(nom, options = {}) {
    return this.fichierDirect(nom, options.create);
  }
  /** @param {string} nom */
  async removeEntry(nom) {
    if (!this.contenu.delete(nom)) throw new DOMException(`Introuvable : ${nom}`, "NotFoundError");
  }
  /** Rend le chemin (liste de noms) d'une entrée dans ce dossier, ou null si elle n'y est pas. @param {EntreeMemoire} h */
  async resolve(h) {
    /** @type {string[]} */
    const chemin = [];
    for (let entree = /** @type {EntreeMemoire | null} */ (h); entree; entree = entree.parent) {
      if (entree === this) return chemin;
      chemin.unshift(entree.name);
    }
    return null;
  }
  async *entries() {
    for (const entree of [...this.contenu]) yield entree;
  }
  async *values() {
    for (const entree of [...this.contenu.values()]) yield entree;
  }
  async *keys() {
    for (const nom of [...this.contenu.keys()]) yield nom;
  }
  [Symbol.asyncIterator]() {
    return this.entries();
  }
  /** Le fichier de ce chemin (« reglages/eleves.json ») ; s'il manque : créé avec ses dossiers, ou null.
   *  @param {string} chemin @param {boolean} [creer] @returns {FichierMemoire | null} */
  fichier(chemin, creer) {
    const dossiers = chemin.split("/"),
      nom = /** @type {string} */ (dossiers.pop());
    /** @type {DossierMemoire} */
    let courant = this;
    try {
      for (const dossier of dossiers) courant = courant.sousDossier(dossier, creer);
      return courant.fichierDirect(nom, creer);
    } catch (erreur) {
      if (/** @type {DOMException} */ (erreur).name === "NotFoundError") return null;
      throw erreur;
    }
  }
  /** Écrit un fichier, en créant ses sous-dossiers. @param {string} chemin @param {BlobPart} contenu un texte ou des octets */
  poser(chemin, contenu) {
    const fichier = /** @type {FichierMemoire} */ (this.fichier(chemin, true));
    fichier.blob = new Blob([contenu]);
    fichier.modif = Date.now();
  }
  /** Le texte d'un fichier, ou null s'il n'y est pas. @param {string} chemin @returns {Promise<string | null>} */
  async lire(chemin) {
    const fichier = this.fichier(chemin);
    return fichier ? fichier.blob.text() : null;
  }
  /** Retire un fichier, s'il y est. @param {string} chemin */
  retirer(chemin) {
    const fichier = this.fichier(chemin);
    fichier?.parent?.contenu.delete(fichier.name);
  }
  /** Les mêmes fichiers, copiés sous un autre parent. @param {DossierMemoire} parent @returns {DossierMemoire["contenu"]} */
  copieDuContenu(parent) {
    /** @type {DossierMemoire["contenu"]} */
    const copie = new Map();
    for (const [nom, entree] of this.contenu) {
      if (entree instanceof DossierMemoire) {
        const sousDossier = new DossierMemoire(nom, parent);
        sousDossier.contenu = entree.copieDuContenu(sousDossier);
        copie.set(nom, sousDossier);
      } else copie.set(nom, Object.assign(new FichierMemoire(nom, parent), { blob: entree.blob, modif: entree.modif }));
    }
    return copie;
  }
  /** Tous ses fichiers, avec leur chemin. @returns {[string, FichierMemoire][]} */
  fichiers() {
    return [...this.contenu].flatMap(([nom, entree]) =>
      entree instanceof DossierMemoire
        ? entree
            .fichiers()
            .map(([chemin, fichier]) => /** @type {[string, FichierMemoire]} */ ([`${nom}/${chemin}`, fichier]))
        : [/** @type {[string, FichierMemoire]} */ ([nom, entree])]
    );
  }
  /** Continue dans une copie de ses fichiers : ce qui s'y écrit ne touche pas l'original. Le dossier reste le même objet,
   *  celui que Glacis a branché. @returns {() => void} de quoi retrouver l'original */
  dedoubler() {
    const original = this.contenu;
    this.contenu = this.copieDuContenu(this);
    return () => {
      this.contenu = original;
    };
  }
}

export { DossierMemoire };

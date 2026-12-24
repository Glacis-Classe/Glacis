/* Ce que le navigateur garde pour le stockage : la base du navigateur (IndexedDB : DossierRetenu), et ce qui a été fait
   sans le dossier de la classe et reste à y verser (HorsLigne).
   Couche : socle (coeur/). N'emploie que l'édition (préfixe des clés) et le journal des erreurs ; employé par
     coeur/stockage.js, ses parties, et les modules qui gardent un fichier sur ce poste.
   Données : clés du navigateur PREFIXE_DES_CLES + « -horsligne » (liste des clés à verser) et PREFIXE_DES_CLES +
     « -departs » (leur version de départ) ; base IndexedDB PREFIXE_DES_CLES.
   Accroches : aucune.
   Pourquoi ainsi : une copie faite sans le dossier peut n'y être versée que des jours plus tard, après plusieurs
     fermetures de Glacis. Gardée avec sa version de départ, elle se réunit alors avec ce que le dossier contient
     (Store.reunirAvantDeVerser) au lieu de le remplacer. Ce module ne connaît pas Store : aucune boucle. */
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** Fait un geste sur le stockage du navigateur (localStorage). Il peut être refusé (navigation privée, stockage plein) :
 *  la copie ne vaut alors que pour cette séance, et le dossier, quand il est relié, garde de toute façon les données.
 *  @param {() => unknown} geste */
function siLeNavigateurLePermet(geste) {
  try {
    geste();
  } catch {
    // refus du navigateur : rien d'autre à faire, la séance continue sans cette copie
  }
}
const CLE_DES_DEPARTS = PREFIXE_DES_CLES + "-departs";
/** La version de départ de chaque clé à verser : son texte, par clé (null : il est dans la base du navigateur).
 *  @returns {Record<string, string|null>} */
function lireLesDeparts() {
  try {
    return JSON.parse(localStorage.getItem(CLE_DES_DEPARTS) || "{}");
  } catch {
    return {};
  }
}
/** @param {Record<string, string|null>} departs */
function garderLesDeparts(departs) {
  siLeNavigateurLePermet(() => {
    if (Object.keys(departs).length) localStorage.setItem(CLE_DES_DEPARTS, JSON.stringify(departs));
    else localStorage.removeItem(CLE_DES_DEPARTS);
  });
}
/** Ce qui a été fait sans le dossier : les clés à verser au prochain branchement, et la version de départ de chacune
 *  (le texte d'où partent les changements faits ici). */
const HorsLigne = {
  cle: PREFIXE_DES_CLES + "-horsligne",
  /** Les clés à verser (vide si rien n'a été fait sans le dossier). @returns {string[]} */
  liste() {
    try {
      return JSON.parse(localStorage.getItem(this.cle) || "[]");
    } catch {
      return [];
    }
  },
  /** Note une clé à verser au prochain branchement du dossier. @param {string} cle */
  ajouter(cle) {
    const liste = this.liste();
    if (!liste.includes(cle)) {
      liste.push(cle);
      siLeNavigateurLePermet(() => localStorage.setItem(this.cle, JSON.stringify(liste)));
    }
  },
  /** Garde la version de départ d'une clé à verser. Celle d'une grosse donnée va dans la base du navigateur, comme sa
   *  copie : elle prendrait la place des autres. @param {string} cle @param {string} texte @param {boolean} grosse */
  garderLeDepart(cle, texte, grosse) {
    if (grosse) DossierRetenu.set("depart:" + cle, texte);
    const departs = lireLesDeparts(),
      noteIci = grosse ? null : texte;
    if (departs[cle] !== noteIci) garderLesDeparts({ ...departs, [cle]: noteIci });
  },
  /** La version de départ d'une clé à verser (undefined : elle n'a pas pu être gardée).
   *  @param {string} cle @returns {Promise<string|undefined>} */
  async depart(cle) {
    const depart = lireLesDeparts()[cle];
    return depart === null ? DossierRetenu.get("depart:" + cle) : depart;
  },
  /** Retire une clé versée, avec sa version de départ ; une liste vide est effacée. @param {string} cle */
  retirer(cle) {
    const liste = this.liste();
    if (!liste.includes(cle)) return;
    const { [cle]: departVerse, ...departs } = lireLesDeparts();
    if (departVerse === null) DossierRetenu.set("depart:" + cle, undefined);
    garderLesDeparts(departs);
    const reste = liste.filter(autre => autre !== cle);
    if (!reste.length) return this.vider();
    siLeNavigateurLePermet(() => localStorage.setItem(this.cle, JSON.stringify(reste)));
  },
  /** Oublie toute la liste. */
  vider() {
    siLeNavigateurLePermet(() => localStorage.removeItem(this.cle));
  },
};

/** Le dossier retenu dans le navigateur (IndexedDB) : get, set. */
const DossierRetenu = {
  /** @type {IDBDatabase|null} */
  base: null,
  /* une base du navigateur qui ne répond pas (cela arrive sur tablette et téléphone : l'accueil resterait sans bouton
     actif) ne retient personne : passé 3 s, on fait sans elle pour toute la séance (lectures vides, écritures notées) */
  muette: false,
  /** @type {Promise<IDBDatabase>|null} */
  _ouverture: null,
  /** Ouvre une seule fois la base du navigateur ; abandonne au bout de 3 s si elle ne répond pas. */
  ouvrir() {
    if (this.base) return Promise.resolve(this.base);
    if (this.muette) return Promise.reject(new Error("la base du navigateur ne répond pas"));
    return (this._ouverture ||= new Promise((resultat, refuser) => {
      const minuterie = setTimeout(() => {
        this.muette = true;
        this._ouverture = null;
        refuser(new Error("la base du navigateur ne répond pas"));
      }, 3000);
      const demande = indexedDB.open(PREFIXE_DES_CLES + "", 1);
      demande.onupgradeneeded = () => demande.result.createObjectStore("kv");
      demande.onsuccess = () => {
        clearTimeout(minuterie);
        if (this.muette) {
          demande.result.close();
          return;
        }
        this.base = demande.result;
        resultat(this.base);
      };
      demande.onerror = () => {
        clearTimeout(minuterie);
        this._ouverture = null;
        refuser(demande.error);
      };
    }));
  },
  /** Lit une valeur de la base du navigateur (undefined si elle manque ou ne répond pas). @param {string} cle */
  async get(cle) {
    try {
      const base = await this.ouvrir();
      return await new Promise(resultat => {
        const lecture = base.transaction("kv").objectStore("kv").get(cle);
        lecture.onsuccess = () => resultat(lecture.result);
        lecture.onerror = () => resultat(undefined);
      });
    } catch {
      return undefined;
    }
  },
  /** Écrit une valeur dans la base du navigateur ; un échec est noté une fois dans le journal des erreurs.
   *  @param {string} cle @param {unknown} valeur */
  async set(cle, valeur) {
    try {
      const base = await this.ouvrir();
      await new Promise(resultat => {
        const transaction = base.transaction("kv", "readwrite");
        transaction.objectStore("kv").put(valeur, cle);
        transaction.oncomplete = resultat;
        transaction.onerror = resultat;
      });
    } catch (e) {
      if (this.muette && /** @type {{_signale?: boolean}} */ (this)._signale) return; // _signale : l'échec a déjà été noté (base muette)
      /** @type {{_signale?: boolean}} */ (this)._signale = this.muette;
      JournalErreurs.rattrapee(e, "navigateur : écriture de " + cle);
    }
  },
};

export { siLeNavigateurLePermet, HorsLigne, DossierRetenu };

/* Ce que le navigateur garde pour le stockage : la base du navigateur (IndexedDB : DossierRetenu), et ce qui a été fait
   sans le dossier de la classe et reste à y verser (HorsLigne).
   Couche : socle (coeur/). N'emploie que l'édition (préfixe des clés) et le journal des erreurs ; employé par
     coeur/stockage.js, ses parties, et les modules qui gardent un fichier sur ce poste.
   Données : clés du navigateur PREFIXE_DES_CLES + « -horsligne » (liste des clés à verser) et PREFIXE_DES_CLES +
     « -departs » (leur version de départ), PREFIXE_DES_CLES + « -copies-en-base » (CopieEnBase), PREFIXE_DES_CLES +
     « -fichiers-vus » et « -fichiers-attendus » (FichiersConnus), PREFIXE_DES_CLES + « -dossier-non-retenu » (DossierRetenu) ;
     base IndexedDB PREFIXE_DES_CLES.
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
/** Un objet rangé dans le stockage local ; vide s'il n'y est pas ou ne se lit pas. L'appelant en connaît la forme.
 *  @template [Valeur=unknown] @param {string} cle @returns {Record<string, Valeur>} */
function objetDuNavigateur(cle) {
  try {
    return JSON.parse(localStorage.getItem(cle) || "{}") ?? {};
  } catch {
    return {};
  }
}
/** Range un objet dans le stockage local ; vide, sa clé est retirée. @param {string} cle @param {Record<string, unknown>} objet */
function garderLObjet(cle, objet) {
  siLeNavigateurLePermet(() => {
    if (Object.keys(objet).length) localStorage.setItem(cle, JSON.stringify(objet));
    else localStorage.removeItem(cle);
  });
}
const CLE_DES_DEPARTS = PREFIXE_DES_CLES + "-departs",
  CLE_DES_COPIES = PREFIXE_DES_CLES + "-copies-en-base",
  CLE_DES_FICHIERS_VUS = PREFIXE_DES_CLES + "-fichiers-vus",
  CLE_DES_FICHIERS_ATTENDUS = PREFIXE_DES_CLES + "-fichiers-attendus";
/** La version de départ de chaque clé à verser : son texte, par clé (null : il est dans la base du navigateur).
 *  @returns {Record<string, string|null>} */
const lireLesDeparts = () => objetDuNavigateur(CLE_DES_DEPARTS);
/** @param {Record<string, string|null>} departs */
const garderLesDeparts = departs => garderLObjet(CLE_DES_DEPARTS, departs);

/** Les fichiers de la classe que ce poste connaît dans un dossier : ceux qu'il y a déjà vus, et les jours où il s'est ouvert
 *  sans ceux qui n'y sont plus (« 2026-11-05 », par chemin).
 *  @typedef {{vus: Set<string>, attendus: Record<string, string[]>}} FichiersDuDossier */
/** Ce que ce poste sait des fichiers de chaque dossier relié, par nom de dossier. Les deux listes ont chacune leur clé : une
 *  version de Glacis qui ne connaît pas la seconde lit toujours la première. */
const FichiersConnus = {
  /** @param {string} dossier son nom @returns {FichiersDuDossier} */
  lire(dossier) {
    /** @type {Record<string, string[]>} */
    const vus = objetDuNavigateur(CLE_DES_FICHIERS_VUS);
    /** @type {Record<string, Record<string, string[]>>} */
    const attendus = objetDuNavigateur(CLE_DES_FICHIERS_ATTENDUS);
    return { vus: new Set(vus[dossier]), attendus: attendus[dossier] ?? {} };
  },
  /** @param {string} dossier son nom @param {FichiersDuDossier} connus */
  garder(dossier, { vus, attendus }) {
    garderLObjet(CLE_DES_FICHIERS_VUS, { ...objetDuNavigateur(CLE_DES_FICHIERS_VUS), [dossier]: [...vus] });
    const { [dossier]: avant, ...ailleurs } = objetDuNavigateur(CLE_DES_FICHIERS_ATTENDUS);
    if (avant || Object.keys(attendus).length)
      garderLObjet(
        CLE_DES_FICHIERS_ATTENDUS,
        Object.keys(attendus).length ? { ...ailleurs, [dossier]: attendus } : ailleurs
      );
  },
  /** Oublie ce dossier, comme s'il ne s'était jamais ouvert ici. @param {string} dossier son nom */
  oublier(dossier) {
    for (const cle of [CLE_DES_FICHIERS_VUS, CLE_DES_FICHIERS_ATTENDUS]) {
      const { [dossier]: oublies, ...ailleurs } = objetDuNavigateur(cle);
      if (oublies) garderLObjet(cle, ailleurs);
    }
  },
};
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

/** Vrai si la base n'a pas pu retenir le dernier dossier choisi : celui qu'elle garde peut être celui d'une autre classe. */
const CLE_DU_DOSSIER_NON_RETENU = PREFIXE_DES_CLES + "-dossier-non-retenu";
/** Le dossier retenu dans le navigateur (IndexedDB) : aRouvrir, retenir ; et les grosses valeurs : get, set. */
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
  /** Les clés dont la dernière lecture a échoué. @type {Set<string>} */
  refusees: new Set(),
  /** Lit une valeur de la base du navigateur (undefined si elle manque ou ne répond pas : voir illisible). @param {string} cle */
  async get(cle) {
    try {
      const base = await this.ouvrir();
      const valeur = await new Promise((lue, refusee) => {
        const lecture = base.transaction("kv").objectStore("kv").get(cle);
        lecture.onsuccess = () => lue(lecture.result);
        lecture.onerror = () => refusee(lecture.error);
      });
      this.refusees.delete(cle);
      return valeur;
    } catch {
      this.refusees.add(cle);
      return undefined;
    }
  },
  /** Le nom de tout ce que la base garde ; échoue si elle ne répond pas. @returns {Promise<string[]>} */
  async cles() {
    const base = await this.ouvrir();
    return new Promise((lues, refusee) => {
      const lecture = base.transaction("kv").objectStore("kv").getAllKeys();
      lecture.onsuccess = () => lues(lecture.result.map(String));
      lecture.onerror = () => refusee(lecture.error);
    });
  },
  /** Vrai si la dernière lecture de cette clé a échoué : une valeur y est peut-être, on ne sait pas. @param {string} cle */
  illisible(cle) {
    return this.muette || this.refusees.has(cle);
  },
  /** Écrit une valeur dans la base du navigateur ; un échec est noté une fois dans le journal des erreurs.
   *  @param {string} cle @param {unknown} valeur @returns {Promise<boolean>} vrai si elle est vraiment gardée */
  set(cle, valeur) {
    return this.ecrire({ [cle]: valeur });
  },
  /** Écrit plusieurs valeurs d'un seul coup : toutes, ou aucune ; undefined efface la clé. Une base pleine abandonne l'écriture
   *  après l'avoir acceptée (« abort ») : seule sa fin dit que les valeurs sont gardées.
   *  @param {Record<string, unknown>} valeurs clé → valeur
   *  @returns {Promise<boolean>} vrai si elles sont vraiment gardées */
  ecrire(valeurs) {
    return this.enUneFois(
      rangement => {
        for (const [cle, valeur] of Object.entries(valeurs))
          valeur === undefined ? rangement.delete(cle) : rangement.put(valeur, cle);
      },
      "écriture de " + Object.keys(valeurs)[0]
    );
  },
  /** Change la base d'un seul coup. @param {(rangement: IDBObjectStore) => void} changer @param {string} quoi pour le journal des
   *  erreurs @returns {Promise<boolean>} vrai si tout est vraiment gardé */
  async enUneFois(changer, quoi) {
    try {
      const base = await this.ouvrir();
      await new Promise((gardees, refusees) => {
        const transaction = base.transaction("kv", "readwrite");
        changer(transaction.objectStore("kv"));
        transaction.oncomplete = gardees;
        transaction.onerror = transaction.onabort = () =>
          refusees(transaction.error ?? new Error("écriture abandonnée par le navigateur"));
      });
      return true;
    } catch (e) {
      if (this.muette && /** @type {{_signale?: boolean}} */ (this)._signale) return false; // _signale : l'échec a déjà été noté (base muette)
      /** @type {{_signale?: boolean}} */ (this)._signale = this.muette;
      JournalErreurs.rattrapee(e, "navigateur : " + quoi);
      return false;
    }
  },
  /** Le dossier à rouvrir au démarrage ; aucun si la base n'a pas pu retenir le dernier choisi : ce que le navigateur garde vient de
   *  celui-là, et n'irait pas dans le bon. @returns {Promise<DossierChoisi|undefined>} */
  async aRouvrir() {
    let nonRetenu = null;
    siLeNavigateurLePermet(() => (nonRetenu = localStorage.getItem(CLE_DU_DOSSIER_NON_RETENU)));
    return nonRetenu ? undefined : DossierRetenu.get("dossier");
  },
  /** Retient le dossier choisi. @param {DossierChoisi} dossier @returns {Promise<boolean>} */
  async retenir(dossier) {
    const retenu = await this.ecrire({ dossier });
    if (retenu) siLeNavigateurLePermet(() => localStorage.removeItem(CLE_DU_DOSSIER_NON_RETENU));
    return retenu;
  },
  /** Efface ces clés, d'un seul coup : toutes, ou aucune. @param {(cle: string) => boolean} aEffacer
   *  @param {{dossier?: ?DossierChoisi, clore?: boolean}} [options] dossier : retenu du même coup ; clore : la page va se rouvrir,
   *    ce qu'un module voudrait encore écrire est refusé. Quand la base refuse d'effacer, elle reste ouverte.
   *  @returns {Promise<boolean>} */
  async effacer(aEffacer, { dossier = null, clore = false } = {}) {
    let close = false;
    const faite = await this.enUneFois(rangement => {
      const noms = rangement.getAllKeys();
      noms.onsuccess = () => {
        for (const cle of noms.result.map(String)) if (aEffacer(cle)) rangement.delete(cle);
        if (dossier) rangement.put(dossier, "dossier");
      };
      if (clore) this.clore();
      close = clore;
    }, "oubli d'une classe");
    if (faite && dossier) siLeNavigateurLePermet(() => localStorage.removeItem(CLE_DU_DOSSIER_NON_RETENU));
    if (!faite && close) this.muette = false;
    return faite;
  },
  /** La base a refusé de retenir ce dossier : note qu'elle en garde un autre, ou aucun. @param {DossierChoisi} dossier */
  async signalerNonRetenu(dossier) {
    const dejaRetenu = await (await DossierRetenu.get("dossier"))?.isSameEntry(dossier);
    siLeNavigateurLePermet(() => {
      if (dejaRetenu) localStorage.removeItem(CLE_DU_DOSSIER_NON_RETENU);
      else localStorage.setItem(CLE_DU_DOSSIER_NON_RETENU, "1");
    });
  },
  /** La page va se rouvrir : ce qui est commencé finit, plus rien d'autre ne s'écrit dans la base. */
  clore() {
    this.base?.close();
    Object.assign(this, { base: null, _ouverture: null, muette: true });
  },
};

/** Le numéro de chaque grosse copie partie dans la base du navigateur pendant qu'une copie plus ancienne restait dans le
 *  stockage local, par clé. @returns {Record<string, string>} */
const lireLesNumeros = () => objetDuNavigateur(CLE_DES_COPIES);
/** La copie d'une grosse donnée dans la base du navigateur. La base répond plus tard, parfois après la fermeture de la
 *  page : la copie plus ancienne du stockage local n'est retirée qu'une fois la nouvelle vraiment gardée. Un numéro, écrit
 *  des deux côtés, dit au démarrage si celle de la base est arrivée, donc laquelle est la plus récente. */
const CopieEnBase = {
  /** Range la valeur dans la base, puis retire la copie du stockage local qu'elle remplace.
   *  @param {string} cle clé de Store @param {unknown} valeur @returns {Promise<boolean>} vrai si elle est vraiment gardée */
  async garder(cle, valeur) {
    const copieLocale = PREFIXE_DES_CLES + ":" + cle,
      numero = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    siLeNavigateurLePermet(() => {
      if (localStorage.getItem(copieLocale) !== null)
        localStorage.setItem(CLE_DES_COPIES, JSON.stringify({ ...lireLesNumeros(), [cle]: numero }));
    });
    const gardee = await DossierRetenu.ecrire({ ["store:" + cle]: valeur, ["numero:" + cle]: numero });
    if (gardee && lireLesNumeros()[cle] === numero) {
      siLeNavigateurLePermet(() => localStorage.removeItem(copieLocale));
      this.oublierLeNumero(cle);
    }
    return gardee;
  },
  /** La copie la plus récente d'une grosse donnée, et son texte si elle vient du stockage local ; null s'il n'y en a pas. Celle
   *  du stockage local passe devant celle de la base : ranger dans la base efface le stockage local, donc ce qui s'y trouve est
   *  plus récent (copie de secours faite à la fermeture de la page), sauf si la page s'est fermée entre les deux.
   *  L'appelant en connaît la forme. @template [Valeur=unknown] @param {string} cle
   *  @returns {Promise<{valeur: Valeur, duStockageLocal: boolean} | null>} */
  async lire(cle) {
    const texte = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle);
    if (texte && !(await this.estPlusRecente(cle))) return { valeur: JSON.parse(texte), duStockageLocal: true };
    const valeur = await DossierRetenu.get("store:" + cle);
    return valeur === undefined ? null : { valeur, duStockageLocal: false };
  },
  /** Vrai si la copie de la base est plus récente que celle du stockage local. @param {string} cle */
  async estPlusRecente(cle) {
    const numero = lireLesNumeros()[cle];
    return numero !== undefined && (await DossierRetenu.get("numero:" + cle)) === numero;
  },
  /** La copie du stockage local est la bonne (elle vient d'être faite, ou elle reste seule). @param {string} cle */
  oublierLeNumero(cle) {
    const { [cle]: numero, ...autres } = lireLesNumeros();
    if (numero === undefined) return;
    garderLObjet(CLE_DES_COPIES, autres);
  },
};

export {
  siLeNavigateurLePermet,
  objetDuNavigateur,
  garderLObjet,
  FichiersConnus,
  HorsLigne,
  DossierRetenu,
  CopieEnBase,
};

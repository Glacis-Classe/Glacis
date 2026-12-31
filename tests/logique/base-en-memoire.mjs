/* La base du navigateur (IndexedDB) et son stockage local, en mémoire, avec leurs refus : ce qu'il en faut au stockage de
   Glacis (coeur/stockage-navigateur.js), et rien d'autre. À importer avant les modules de src/.

   - baseDuNavigateur.contenu : ce qu'elle garde ; .panne : « pleine » (la transaction est abandonnée, comme quand le
     disque n'a plus de place), « fermée » (la page se ferme : la transaction ne finit jamais), « illisible » (une lecture
     échoue), null (tout va bien) ;
   - laBaseARange() : attend qu'elle ait fini ce qui lui était demandé ;
   - remplirLeNavigateur(place) : le stockage local refuse toute valeur de plus de « place » caractères ; sans nombre, il
     redevient grand. */
const baseDuNavigateur = { contenu: new Map(), panne: null };
/** Ce qu'une transaction retient d'une clé à effacer. */
const EFFACEE = Symbol("effacée");

/** Une valeur telle que la base la garde ou la rend : une copie ; un fichier ou un dossier choisi reste le même. */
const copier = valeur => (valeur instanceof File || valeur?.kind === "directory" ? valeur : structuredClone(valeur));

/** Une transaction : ses écritures valent toutes ensemble, à la fin, ou pas du tout. Elle finit quand toutes ses demandes ont eu
 *  leur réponse. */
function uneTransaction() {
  let demandes = 0;
  const aEcrire = new Map(),
    transaction = {
      error: null,
      /** Le seul rangement de la base : lire, nommer, écrire, effacer. */
      objectStore: () => ({
        get: lire,
        getAllKeys: lireLesCles,
        put: (valeur, cle) => aEcrire.set(cle, copier(valeur)),
        delete: cle => aEcrire.set(cle, EFFACEE),
      }),
    };
  /** Lit une valeur ; la réponse vient plus tard, comme dans un navigateur. */
  function lire(cle) {
    return repondre(() => copier(baseDuNavigateur.contenu.get(cle)));
  }
  /** Lit le nom de tout ce que la base garde. */
  function lireLesCles() {
    return repondre(() => [...baseDuNavigateur.contenu.keys()]);
  }
  /** Une demande, et sa réponse un peu plus tard. @param {() => unknown} reponse */
  function repondre(reponse) {
    const demande = {};
    demandes++;
    setTimeout(() => {
      demandes--;
      setTimeout(finir);
      if (baseDuNavigateur.panne === "illisible") return demande.onerror?.();
      demande.result = reponse();
      demande.onsuccess?.();
    });
    return demande;
  }
  /** Garde ce qui est à écrire, ou l'abandonne. */
  function finir() {
    if (demandes || baseDuNavigateur.panne === "fermée") return;
    if (baseDuNavigateur.panne === "illisible") return transaction.onabort?.();
    if (aEcrire.size && baseDuNavigateur.panne === "pleine") {
      transaction.error = new DOMException("plus de place", "QuotaExceededError");
      return transaction.onabort?.();
    }
    for (const [cle, valeur] of aEcrire)
      valeur === EFFACEE ? baseDuNavigateur.contenu.delete(cle) : baseDuNavigateur.contenu.set(cle, valeur);
    transaction.oncomplete?.();
  }
  setTimeout(finir);
  return transaction;
}

globalThis.indexedDB = {
  /** Ouvre la base. Refermée, elle finit ce qu'elle a commencé, et n'accepte plus rien. */
  open() {
    let fermee = false;
    const base = {
        close: () => (fermee = true),
        /** Commence une transaction. */
        transaction() {
          if (fermee) throw new DOMException("la base est fermée", "InvalidStateError");
          return uneTransaction();
        },
      },
      demande = { result: base };
    queueMicrotask(() => demande.onsuccess?.()); // avant tout délai : une machine lente ne la fait pas passer pour muette
    return demande;
  },
};

/** Attend que la base ait fini ce qui lui était demandé : elle répond dans l'ordre. Deux tours : une demande peut n'être faite
 *  qu'une fois la base ouverte. */
async function laBaseARange() {
  for (let tour = 0; tour < 2; tour++)
    await new Promise(suite => {
      const demande = uneTransaction().objectStore().getAllKeys();
      demande.onsuccess = demande.onerror = suite;
    });
}

/** Le stockage local refuse toute valeur plus longue que « place » (sans nombre : il accepte tout). @param {number} [place] */
function remplirLeNavigateur(place) {
  delete localStorage.setItem;
  if (place === undefined) return;
  const garder = localStorage.setItem;
  Object.defineProperty(localStorage, "setItem", {
    configurable: true,
    enumerable: false,
    value(cle, valeur) {
      if (String(valeur).length > place) throw new DOMException("plus de place", "QuotaExceededError");
      garder.call(localStorage, cle, valeur);
    },
  });
}

export { baseDuNavigateur, laBaseARange, remplirLeNavigateur };

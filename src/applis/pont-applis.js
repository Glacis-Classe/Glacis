/* Pont « Glacis » pour les applis HTML (application Windows) — novembre 2026.
   Couche : hors de la page de Glacis (script servi aux applis, sans import ni export) ; le côté Glacis du pont est
     applis/applis-pont.js.
   Données : aucune qui lui soit propre : il demande à Glacis de lire et écrire « Glacis/Applis/<son dossier>/donnees/ ».
   Accroches : écoute « message » (réponses de Glacis) ; offre window.MaClasse à l'appli ; build/construire.py le range
     dans la page (repère PONT_APPLIS) pour les applis intégrées, et l'application le sert sous /_ma-classe/pont.js.
   Ce fichier n'est pas assemblé dans la page de Glacis : l'application le sert aux applis à l'adresse
   /_ma-classe/pont.js (src-tauri/src/lib.rs). Une appli l'ajoute dans sa page :
       <script src="/_ma-classe/pont.js"></script>
   puis enregistre ses données dans « Glacis/Applis/<son dossier>/donnees/ » (synchronisé avec le dossier de la classe) :
       if (await MaClasse.pret) { await MaClasse.ecrireJSON("progres.json", {...}); }
       const p = await MaClasse.lireJSON("progres.json", {});            // valeur par défaut si absent
       await MaClasse.ecrire("voix/a.webm", blob);                        // sous-dossiers créés au besoin
   Hors de Glacis (page ouverte seule), le script est absent ou MaClasse.pret vaut false : l'appli garde
   alors son propre enregistrement. Toutes les fonctions rendent une promesse. Guide : docs/APPLIS.md.
   Version 2 (20 novembre 2026, canevas commun des applis) : l'appli déclare son en-tête, que Glacis pose dans sa barre
   de menus, et écoute les clics qui la concernent :
       await MaClasse.barre({modes:[{id:"jouer", nom:"Jouer", icone:"lectureMedia"}], mode:"jouer", reglages:"Règles du jeu", aide:null});
       MaClasse.sur("mode", d => …d.id…);  MaClasse.sur("reglages", d => …d.x…);  MaClasse.sur("aide", d => …);
   (le canevas de l'atelier des applis, _canevas/canevas.js, le fait pour elle).
   Erreurs : une erreur non rattrapée de l'appli (exception, promesse rejetée, écouteur de MaClasse.sur) est signalée à
   Glacis (opération « erreur », sans réponse attendue), qui la note dans son journal des erreurs ; 20 au plus par
   ouverture, et la même erreur une seule fois de suite. */
(() => {
  if (window.MaClasse) return;
  const dansCadre = window.parent !== window;
  /** Les demandes en attente de réponse, par numéro ; « valeur » est quelconque (sa forme dépend de l'opération).
   *  @typedef {{ok: (valeur: *) => void, echec: (erreur: Error) => void, minuterie: ReturnType<typeof setTimeout>}} DemandeEnAttente */
  /** @type {Map<number, DemandeEnAttente>} */
  const attente = new Map();
  /** Les écouteurs de l'appli, par nom d'évènement. @type {Map<string, Array<(donnees: DonneesDuPont) => void>>} */
  const ecoutes = new Map();
  let n = 0,
    erreursSignalees = 0,
    derniereErreur = "";
  /** Envoie un message du pont à Glacis (numéro de la demande, 0 quand aucune réponse n'est attendue). */
  const envoyer = /** @param {number} numero @param {string} operation @param {object} [donnees] */ (
    numero,
    operation,
    donnees
  ) => window.parent.postMessage({ pont: "ma-classe", n: numero, op: operation, ...donnees }, "*");
  /** Signale une erreur de l'appli à Glacis, qui la note dans son journal (rien hors de Glacis). */
  const signalerErreur = /** @param {unknown} message @param {string} [endroit] */ (message, endroit = "") => {
    const texte = String(message || "erreur inconnue").slice(0, 300),
      lieu = String(endroit).slice(0, 200);
    if (!dansCadre || erreursSignalees >= 20 || texte + lieu === derniereErreur) return;
    erreursSignalees++;
    derniereErreur = texte + lieu;
    envoyer(0, "erreur", { message: texte, endroit: lieu });
  };
  /* « ResizeObserver loop… » : simple avis du navigateur, sans effet sur l'appli : pas signalé */
  addEventListener("error", evenement => {
    if (!(evenement.message || evenement.error) || /^ResizeObserver loop/.test(evenement.message || "")) return;
    const fichier = String(evenement.filename || "")
      .split(/[\\/]/)
      .pop();
    signalerErreur(
      evenement.error?.message || evenement.message,
      evenement.lineno ? `${fichier} ligne ${evenement.lineno}:${evenement.colno}`.trim() : fichier
    );
  });
  addEventListener("unhandledrejection", evenement =>
    signalerErreur(evenement.reason?.message || String(evenement.reason), "promesse")
  );
  addEventListener("message", evenement => {
    const message = evenement.data;
    if (evenement.source !== window.parent || !message || message.pont !== "ma-classe") return;
    /* un événement de Glacis (clic dans sa barre de menus) : à ceux qui l'écoutent */
    if (typeof message.evenement === "string") {
      (ecoutes.get(message.evenement) || []).forEach(ecouteur => {
        try {
          ecouteur(message.donnees || {});
        } catch (e) {
          console.error(e);
          signalerErreur(/** @type {Error} */ (e)?.message || String(e), "écouteur « " + message.evenement + " »");
        }
      });
      return;
    }
    if (!attente.has(message.reponse)) return;
    const attendu = /** @type {DemandeEnAttente} */ (attente.get(message.reponse));
    attente.delete(message.reponse);
    clearTimeout(attendu.minuterie);
    message.ok ? attendu.ok(message.resultat) : attendu.echec(new Error(message.resultat));
  });
  /** Envoie une demande à Glacis (par le cadre parent) et attend sa réponse, au plus « delai » millisecondes. */
  const appeler =
    /** La réponse est quelconque : sa forme dépend de l'opération (voir PontDesApplis).
     *  @param {string} operation @param {object} [donnees] @param {number} [delai] @returns {Promise<*>} */ (
      operation,
      donnees = {},
      delai = 60000
    ) =>
      new Promise((resoudre, rejeter) => {
        if (!dansCadre) return rejeter(new Error("Cette appli n'est pas ouverte dans Glacis."));
        const id = ++n,
          minuterie = setTimeout(() => {
            attente.delete(id);
            rejeter(new Error("Glacis ne répond pas."));
          }, delai);
        attente.set(id, { ok: resoudre, echec: rejeter, minuterie });
        envoyer(id, operation, donnees);
      });
  /** @type {PontDesApplis} */
  const api = (window.MaClasse = {
    version: 2,
    appli: null, // {id, nom} une fois le pont établi
    /* vrai quand Glacis répond et que son dossier est connecté */
    pret: dansCadre
      ? appeler("bonjour", {}, 3000).then(
          reponse => {
            api.appli = reponse.appli;
            api["maClasse"] = reponse.maClasse; // posé après coup : absent de l'objet décrit plus haut
            return !!reponse.dossier;
          },
          () => false
        )
      : Promise.resolve(false),
    lire: /** @param {string} chemin */ chemin => appeler("lire", { chemin }), // texte, ou null si absent
    lireOctets: /** @param {string} chemin */ chemin => appeler("lireOctets", { chemin }), // ArrayBuffer, ou null
    /** @param {string} chemin @param {unknown} [defaut] */
    async lireJSON(chemin, defaut = null) {
      const texte = await appeler("lire", { chemin });
      if (texte == null) return defaut;
      try {
        return JSON.parse(texte);
      } catch {
        return defaut;
      }
    },
    ecrire: /** @param {string} chemin @param {string | Blob | ArrayBuffer | ArrayBufferView} contenu */ (
      chemin,
      contenu
    ) => appeler("ecrire", { chemin, contenu }), // texte, Blob, ArrayBuffer ou tableau d'octets
    ecrireJSON: /** @param {string} chemin @param {unknown} valeur */ (chemin, valeur) =>
      appeler("ecrire", { chemin, contenu: JSON.stringify(valeur, null, 1) }),
    lister: (chemin = "") => appeler("lister", { chemin }), // [{nom, dossier}]
    supprimer: /** @param {string} chemin */ chemin => appeler("supprimer", { chemin }), // vrai si supprimé, faux si absent
    fermer: () => appeler("fermer"), // revient au panneau des applis
    barre: /** @param {object} donneesBarre */ donneesBarre => appeler("barre", { barre: donneesBarre }), // en-tête : modes, mode, réglages, aide
    sur(nom, ecouteur) {
      if (typeof ecouteur === "function") ecoutes.set(nom, [...(ecoutes.get(nom) || []), ecouteur]);
    }, // « mode », « reglages », « aide »
  });
})();

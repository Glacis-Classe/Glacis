/* =====================================================================
   ÉDITION : CLASSE OU REMPLAÇANT, DANS UNE SEULE PAGE
   Avant, l'édition remplaçant était un fichier à part (zip pour la clé USB). Désormais la même page sert aux deux ;
   l'édition se décide au démarrage :
   · dans l'application Windows : toujours « classe » ;
   · ?remplacant ou ?classe dans l'adresse : cette édition, retenue pour cette page ;
   · sinon, le choix retenu pour cette page (clé « gl-edition:<chemin> » du navigateur), fait avec le bouton
     « Je suis remplaçant·e » de l'accueil quand la page n'a pas encore de classe (voir EditionRemp.choisir) ;
   · sinon, un fichier nommé « Glacis - Remplaçant.html » (anciennes copies et leurs mises à jour) : « remplacant » ;
   · sinon « classe ».
   Les données restent séparées : les clés du navigateur commencent par « glremp » (remplaçant), « glacis » (classe) ou
   « gldemo » (classe de démonstration, voir DEMO ci-dessous),
   comme avant ; le remplaçant range ses fichiers dans un dossier de son choix, nommé « Données » dans les textes.
   =====================================================================
   Couche : socle (coeur/). N'emploie rien ; employé par tous les modules qui nomment une clé du navigateur ou le dossier.
   Données : lit et écrit les clés communes « gl-edition: » (édition choisie) et « gl-panneaux », et « glacis-leger » ;
     PREFIXE_DES_CLES + « -mode-remplacant » (mode remplaçant en cours sur ce poste) ;
     lit la balise <meta name="glacis-publication"> (version en ligne ou non).
   Accroches : aucune. */
/** VERSION EN LIGNE : la page construite par « python3 build/construire.py
   --en-ligne », faite pour être ouverte sur le site comme version d'essai. Elle est toujours une classe de démonstration
   (voir DEMO) : aucun dossier, aucun prénom de la classe ; les fonctions de la version installée y sont grisées
   (coeur/en-ligne.js). La construction écrit « en-ligne » dans la balise <meta name="glacis-publication"> ;
   l'adresse ne peut pas l'allumer ni l'éteindre. */
const EN_LIGNE =
  /** @type {?HTMLMetaElement} */ (document.querySelector('meta[name="glacis-publication"]'))?.content === "en-ligne";
/** CLASSE DE DÉMONSTRATION (audit de l'assistant, 12 novembre 2026) : « ?classe-demo » dans l'adresse, ou la version en
   ligne. La page est alors une classe fictive (accompagnement/demonstration.js) : édition « classe », sans rien retenir
   pour cette page ; clés du navigateur sous le préfixe « gldemo », vidées à chaque ouverture ; jamais le dossier retenu
   ni l'application Windows. */
const DEMO = (() => {
  if (EN_LIGNE) return true;
  try {
    return new URLSearchParams(location.search).has("classe-demo");
  } catch {
    return false;
  }
})();
if (DEMO) {
  try {
    for (const cleStockage of Object.keys(localStorage))
      if (cleStockage.startsWith("gldemo")) localStorage.removeItem(cleStockage);
  } catch {
    // stockage du navigateur refusé (navigation privée) : rien à effacer
  }
  try {
    indexedDB.deleteDatabase("gldemo");
  } catch {
    // base de la démonstration absente ou refusée : rien à effacer
  }
  /* réglages de l'appareil repris de la vraie page : le mode léger (un PC lent le reste en démonstration), la place des
     fenêtres, le volume du lecteur. La démonstration travaille sur ces copies, jamais sur les originaux. */
  for (const [source, vers] of [
    ["glacis-leger", "gldemo-leger"],
    ["gl-panneaux", "gldemo-panneaux"],
    ["glacis-audio-volume", "gldemo-audio-volume"],
  ])
    try {
      const valeurLue = localStorage.getItem(source);
      if (valeurLue != null) localStorage.setItem(vers, valeurLue);
    } catch {
      // stockage du navigateur refusé (navigation privée) : le réglage reste celui par défaut
    }
}
/** ÉDITION REMPLAÇANT HORS 6.0 : la page est toujours l'édition « classe ». Le code de l'édition Remplaçant est
   gardé tel quel pour sa refonte (remplacant/edition-remplacant.js, branches EDITION === "remplacant") ; il suffit de
   passer REMPLACANT_DISPONIBLE à true pour le retrouver. Le mode remplaçant DE LA CLASSE (« Je suis remplaçant·e » sur
   la page de l'enseignant : notice, message) n'est pas concerné : il fait partie de l'édition « classe ». */
const REMPLACANT_DISPONIBLE = false;
/** L'édition de la page, décidée au démarrage : « classe » ou « remplacant ». */
const EDITION = (() => {
  if (DEMO || !REMPLACANT_DISPONIBLE) return "classe";
  if (window.__TAURI__?.core?.invoke) return "classe";
  const chemin = (() => {
    try {
      return decodeURIComponent(location.pathname);
    } catch {
      return location.pathname;
    }
  })();
  const cle = "gl-edition:" + chemin,
    parametres = new URLSearchParams(location.search);
  let editionChoisie = "";
  if (parametres.has("classe")) editionChoisie = "classe";
  if (parametres.has("remplacant")) editionChoisie = "remplacant";
  try {
    if (editionChoisie) localStorage.setItem(cle, editionChoisie);
    else editionChoisie = localStorage.getItem(cle) || "";
  } catch {
    // stockage du navigateur refusé (navigation privée) : l'édition se déduit de l'adresse ci-dessous
  }
  if (!editionChoisie && /rempla/i.test(chemin.split("/").pop() || "")) editionChoisie = "remplacant";
  return editionChoisie === "remplacant" ? "remplacant" : "classe";
})();
/** préfixe des clés du navigateur (données séparées) et nom du dossier dans les textes */
const PREFIXE_DES_CLES = (() => {
  if (DEMO) return "gldemo";
  return EDITION === "remplacant" ? "glremp" : "glacis";
})();
/** Le nom du dossier de la classe dans les textes : « Glacis » (« Données » pour le remplaçant). */
const DOSSIER_NOM = EDITION === "remplacant" ? "Données" : "Glacis";
/** Changer d'édition (changer) et ce qui en dépend (actif, nom). */
const Edition = {
  /** Calcule la clé du navigateur propre à cette page. */
  cle() {
    let chemin = location.pathname;
    try {
      chemin = decodeURIComponent(chemin);
    } catch {
      // adresse mal encodée : on garde le chemin tel quel
    }
    return "gl-edition:" + chemin;
  },
  /** Change l'édition retenue pour cette page, puis recharge (les données de l'autre édition ne sont pas touchées).
   *  @param {string} e « classe » ou « remplacant » */
  changer(e) {
    try {
      localStorage.setItem(this.cle(), e);
    } catch {
      // stockage du navigateur refusé (navigation privée) : l'adresse ci-dessous porte quand même l'édition
    }
    const adresse = new URL(location.href);
    adresse.searchParams.delete("remplacant");
    adresse.searchParams.delete("classe");
    location.replace(adresse.href);
  },
};

/** Le mode remplaçant de la classe : est-il en cours sur ce poste ? Il dure tant que l'enseignant ne l'a pas quitté, même
 *  si Glacis est fermé puis rouvert : il est donc gardé dans le navigateur, et lu ici, avant tout le reste. Il s'engage et
 *  se quitte par remplacant/mode-remplacant.js ; ce qu'il ouvre et ce qu'il ferme : coeur/droits-acces.js.
 *  Il vaut pour toutes les fenêtres de Glacis de ce poste. Chacune ne change de règles que par un passage entier
 *  (coeur/passage-remplacant.js) : actif() dit donc ce qu'elle suit, et changeAilleurs() ce qu'il lui reste à suivre. */
const ModeRemplacant = {
  cle: PREFIXE_DES_CLES + "-mode-remplacant",
  /** Vrai pendant le mode ; null tant que le navigateur n'a pas été lu. @type {?boolean} */
  _actif: null,
  /** Faux si le navigateur a refusé de garder le mode : il ne vaut que pour cette fenêtre, le temps de la page. */
  _partage: !DEMO, // la classe de démonstration vide ses clés à chaque ouverture : chaque fenêtre suit la sienne
  /** Vrai du début du passage jusqu'à ce que le mode soit actif : ce qui attend s'enregistre encore, mais aucun écran de
   *  l'enseignant ne s'ouvre plus. */
  sEngage: false,
  /** Ce que le navigateur en garde, pour toutes les fenêtres. */
  enregistre() {
    try {
      return localStorage.getItem(this.cle) === "1";
    } catch {
      this._partage = false; // stockage du navigateur refusé : le mode ne dure que le temps de la page
      return false;
    }
  },
  /** Vrai si le mode remplaçant est engagé sur ce poste. */
  actif() {
    this._actif ??= this.enregistre();
    return this._actif;
  },
  /** Vrai si une autre fenêtre a engagé ou quitté le mode, et que celle-ci ne l'a pas encore suivie. */
  changeAilleurs() {
    if (!this._partage || this.sEngage) return false;
    const enregistre = this.enregistre();
    return this._partage && enregistre !== this.actif();
  },
  /** Cette fenêtre suit l'autre : elle prend le mode tel que le navigateur le garde, sans rien y écrire. @param {boolean} actif */
  suivre(actif) {
    this._actif = actif;
  },
  /** Le début et la fin du passage vers le mode. @param {boolean} commence */
  noterLePassage(commence) {
    this.sEngage = commence;
  },
  /** Engage le mode (vrai) ou le quitte (faux), et s'en souvient sur ce poste. @param {boolean} actif */
  noter(actif) {
    this._actif = actif;
    try {
      if (actif) localStorage.setItem(this.cle, "1");
      else localStorage.removeItem(this.cle);
    } catch {
      this._partage = false; // stockage du navigateur refusé : le mode ne dure que le temps de la page
    }
  },
};
/** Vrai dans l'édition Remplaçant et pendant le mode remplaçant : Glacis montre moins (rien de personnel). */
function modeRestreint() {
  return EDITION === "remplacant" || ModeRemplacant.actif();
}

export {
  EN_LIGNE,
  DEMO,
  REMPLACANT_DISPONIBLE,
  EDITION,
  PREFIXE_DES_CLES,
  DOSSIER_NOM,
  Edition,
  ModeRemplacant,
  modeRestreint,
};

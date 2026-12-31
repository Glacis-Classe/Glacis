/* =====================================================================
   APPLICATION DE BUREAU (Tauri, dossier tauri/ du dépôt)
   La même page tourne dans le navigateur et dans l'application de bureau « Glacis », pour Windows (WebView2) et pour
   Linux (WebKitGTK ; paquet .deb ou AppImage). Ce qui diffère entre les deux systèmes reste côté Rust ; la page demande
   seulement lequel (systeme) pour choisir le paquet de mise à jour et nommer l'application.
   Dans l'application (window.__TAURI__ présent) :
   · le dossier « Glacis » est lu et écrit par l'application elle-même (commandes Rust : lister,
     infos, lire, ecrire, creer_dossier, supprimer) ; son chemin est retenu par l'application (fichier de
     son profil, dossier_retenu), il est donc rebranché sans question à chaque démarrage, même après un
     redémarrage du PC ou une mise à jour ;
   · DossierBureau / FichierBureau offrent les mêmes méthodes que les « handles » du navigateur
     (getDirectoryHandle, getFileHandle, entries, getFile, createWritable…) : le reste de l'appli
     (Store, Documents, Sauvegardes, Lecture, thèmes…) ne voit pas la différence ;
   · le plein écran est celui de la fenêtre (le bouton de la barre de droite disparaît, la touche F reste) ;
   · un site « dans une fenêtre » s'ouvre dans une fenêtre de l'application, ou dans le navigateur.
   Hors de l'application, AppliBureau.actif vaut false et rien ne change.
   =====================================================================
   Couche : socle (coeur/). Emploie edition.js et les messages ; employé par le stockage, les mises à jour, les
     Réglages et les modules qui ouvrent un fichier ou une fenêtre.
   Données : le dossier de la classe passe par les commandes de l'application (tauri/src-tauri/src/lib.rs) ; clé du
     navigateur PREFIXE_DES_CLES + « -bureau-dossier ».
   Accroches : aucune. */
import { DEMO, PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";

/** Le système et le format d'installation, dits par l'application. @typedef {{nom: string, architecture: string,
 *  format: ?string}} InfosDuSysteme */
/** Un paquet de mise à jour d'une fiche latest.json. @typedef {{url: string, signature: string}} PaquetDeMiseAJour */
/** Une fiche latest.json, telle qu'elle est lue sur le site : chaque valeur peut manquer.
 *  @typedef {{version?: string, platforms?: Record<string, PaquetDeMiseAJour>}} FicheDesPaquets */
/** Ce que l'application de bureau offre aux autres modules (décrit un par un plus bas) ; « appeler » rend ce que la
 *  commande Rust répond (src-tauri/src/lib.rs) : seul l'appelant, qui sait laquelle il lance, en connaît la forme.
 *  @typedef {{actif: boolean, CLE: string, infoSysteme: ?InfosDuSysteme, demandeSysteme: ?Promise<InfosDuSysteme>,
 *    appeler: (commande: string, args?: object, options?: object) => Promise<*>, init: () => void, chemin: () => string,
 *    retenir: (chemin: string) => void, choisirDossier: () => Promise<?DossierBureau>,
 *    dossierRetenu: () => Promise<?DossierBureau>, dossier: (chemin?: string) => ?DossierBureau,
 *    systeme: () => Promise<InfosDuSysteme>, nomSysteme: () => string, clesPlateforme: () => Promise<string[]>,
 *    paquetDansLaFiche: (fiche: FicheDesPaquets, cles: string[]) => ?PaquetDeMiseAJour, questionInstallation: () => Promise<string>,
 *    creditsHtml: () => string, pleinEcran: (etat?: ?boolean) => Promise<boolean>, ouvrirNavigateur: (url: string) => Promise<unknown>,
 *    ouvrirSite: (site: {url: string, nom?: string}) => Promise<unknown>, protocole: () => boolean,
 *    urlAppli: (segments: string[]) => Promise<string>}} MembresAppliBureau */

/** L'application de bureau (Tauri) : actif, le dossier par les commandes Rust, plein écran, fenêtres, mises à jour de l'application.
 *  @type {MembresAppliBureau & ThisType<MembresAppliBureau>} */
const AppliBureau = {
  actif: !DEMO && !!window.__TAURI__?.core?.invoke, // la classe de démonstration ne parle jamais à l'application (coeur/edition.js)
  CLE: PREFIXE_DES_CLES + "-bureau-dossier",
  infoSysteme: null, // réponse de la commande « systeme » (nom, architecture, format), une fois connue
  demandeSysteme: null, // la même, en attente (une seule demande à l'application)
  appeler(commande, args, options) {
    return /** @type {TauriDeGlacis} */ (window.__TAURI__).core.invoke(commande, args, options);
  },
  /* dans l'application seulement : classe « bureau » sur la page, et demande du système (nomSysteme) */
  init() {
    if (!this.actif) return;
    document.documentElement.classList.add("bureau");
    this.systeme().then(infos => (this.infoSysteme = infos));
  },
  /* ----- dossier de la classe ----- */
  chemin() {
    try {
      return localStorage.getItem(this.CLE) || "";
    } catch {
      return "";
    }
  },
  /** Retient dans le navigateur le chemin du dossier dont il garde des copies (un chemin vide l'oublie). L'application, elle, retient
   *  le dernier choisi : s'ils diffèrent, c'est une autre classe (stockage-autre-classe.js). */
  retenir(chemin) {
    try {
      chemin ? localStorage.setItem(this.CLE, chemin) : localStorage.removeItem(this.CLE);
    } catch {
      // stockage du navigateur refusé (navigation privée) : le dossier sera redemandé au prochain lancement
    }
  },
  /** Fait choisir un dossier par l'application, qui le retient aussitôt, et le rend prêt à lire. */
  async choisirDossier() {
    const chemin = await this.appeler("choisir_dossier");
    return chemin ? this.dossier(chemin) : null;
  },
  /* le dossier retenu par l'application (fichier de son profil). L'application n'agit QUE dans ce dossier
     (tauri/src-tauri/src/chemins.rs). Si l'application n'en connaît aucun, le chemin gardé par la page lui est transmis
     une fois (reprendre_dossier : sans lui, les applis intégrées, à l'adresse appli://, ne trouveraient pas le
     dossier) ; elle ne le retient que s'il ressemble à un dossier « Glacis », sinon l'accueil propose de choisir le
     dossier. Une application trop ancienne pour connaître cette commande ne limite pas les chemins : le chemin de la
     page y sert tel quel. */
  async dossierRetenu() {
    const retenuParAppli = await this.appeler("dossier_retenu").catch(() => null);
    if (retenuParAppli) return this.dossier(retenuParAppli);
    const chemin = this.chemin();
    if (!chemin) return null;
    let repris;
    try {
      repris = await this.appeler("reprendre_dossier", { chemin });
    } catch (e) {
      console.warn("dossier retenu", e);
      JournalErreurs.rattrapee(e, "application : dossier retenu");
      return this.dossier(chemin);
    }
    return repris ? this.dossier(chemin) : null;
  },
  /** Le dossier de la classe (le chemin donné, sinon le chemin retenu), avec les méthodes d'un dossier du
   *  navigateur. */
  dossier(chemin = AppliBureau.chemin()) {
    if (!chemin) return null;
    const nom =
      chemin
        .replace(/[\\/]+$/, "")
        .split(/[\\/]/)
        .pop() || chemin;
    return new DossierBureau(chemin.replace(/[\\/]+$/, ""), nom);
  },
  /* ----- système ----- */
  /* le système et le format d'installation, dits par l'application (commande « systeme ») : { nom, architecture, format }, format
     valant « nsis » (Windows), « deb » ou « appimage » (Linux), ou null (pas de mise à jour automatique). Une coquille
     plus ancienne ne connaît pas la commande : c'était forcément l'application Windows. */
  async systeme() {
    this.demandeSysteme ??= this.appeler("systeme").catch(() => ({
      nom: "windows",
      architecture: "x86_64",
      format: "nsis",
    }));
    return this.demandeSysteme;
  },
  /* « Windows » ou « Linux », pour les textes (« application Linux ») : réponse de « systeme », demandée dès le démarrage
     (init) ; avant la réponse, ou avec une coquille d'avant, « Windows » */
  nomSysteme() {
    return this.infoSysteme?.nom === "linux" ? "Linux" : "Windows";
  },
  /* Les noms de plateforme cherchés dans la fiche latest.json, du plus précis au plus général, selon le système et le
     format d'installation (systeme) : « windows-x86_64 » ; « linux-x86_64-deb » ; « linux-x86_64-appimage »
     puis « linux-x86_64 » (nom donné par Tauri à l'AppImage). Application installée sans format : aucune mise à jour
     automatique, la page de téléchargement reste proposée. */
  async clesPlateforme() {
    const systeme = await this.systeme(),
      base = `${systeme.nom}-${systeme.architecture}`;
    if (!systeme.format)
      throw new Error("cette application ne se met pas à jour toute seule (lancée hors d'une installation)");
    if (systeme.nom === "windows") return [base];
    return systeme.format === "appimage" ? [`${base}-appimage`, base] : [`${base}-${systeme.format}`];
  },
  /** Le paquet de ce système dans une fiche latest.json (clés de clesPlateforme), ou null quand la fiche n'en a pas
      pour Linux (pas encore publié sur ce canal : rien à proposer). Refuse une fiche incomplète. */
  paquetDansLaFiche(fiche, cles) {
    const paquet = cles.map(cle => fiche?.platforms?.[cle]).find(Boolean);
    if (!paquet && fiche?.version && fiche?.platforms && !cles[0].startsWith("windows")) return null;
    if (!fiche?.version || !paquet?.url || !paquet.signature)
      throw new Error("la fiche de l'application est incomplète");
    return paquet;
  },
  /** Ce que la question d'installation d'une mise à jour promet ; le paquet .deb s'installe avec les droits
      d'administrateur : Linux demandera le mot de passe, on le dit avant. */
  async questionInstallation() {
    const systeme = await this.systeme(),
      motDePasse = systeme.format === "deb" ? " L'ordinateur demandera le mot de passe d'administrateur." : "";
    return `Glacis se ferme, s'installe en quelques secondes puis se rouvre ; le dossier et les réglages sont gardés.${motDePasse}`;
  },
  /** Les composants de l'application de bureau, pour Réglages › À propos : Tauri et le moteur d'affichage du
      système (WebView2 sous Windows, WebKitGTK sous Linux). Rend "" dans un navigateur. */
  creditsHtml() {
    if (!this.actif) return "";
    const moteur =
      this.nomSysteme() === "Linux"
        ? " et le moteur d'affichage WebKitGTK avec GTK (GNU LGPL 2.1 ou ultérieure), fournis par le système ou inclus dans l'AppImage"
        : " et le chargeur WebView2 de Microsoft";
    return (
      ` Application ${this.nomSysteme()} : Tauri (Tauri Programme within The Commons Conservancy, MIT ou Apache 2.0), ` +
      `ses bibliothèques Rust${moteur}, chacun sous sa propre licence.`
    );
  },
  /* ----- fenêtre, sites ----- */
  /* plein écran de la fenêtre : etat true / false, ou rien pour basculer ; rend l'état d'avant */
  pleinEcran(etat) {
    return this.appeler("plein_ecran", { etat: etat ?? null }).catch(erreur => {
      console.warn("plein écran", erreur);
      JournalErreurs.rattrapee(erreur, "application : plein écran");
      return false;
    });
  },
  /** Ouvre une adresse dans le navigateur du poste ; prévient l'enseignant si c'est impossible. */
  ouvrirNavigateur(url) {
    return this.appeler("ouvrir_url", { url }).catch(erreur =>
      toast("Impossible d'ouvrir le navigateur : " + String(erreur), "warn")
    );
  },
  /** Ouvre un site de « Mes sites » dans une fenêtre de l'application, sinon dans le navigateur. */
  ouvrirSite(site) {
    return this.appeler("ouvrir_site", { url: site.url, titre: site.nom || "Site" }).catch(erreur => {
      console.warn("site", erreur);
      JournalErreurs.rattrapee(erreur, "application : ouverture d'un site");
      this.ouvrirNavigateur(site.url);
    });
  },
  /* ----- applis du dossier « Glacis/Applis » (module Applis) ----- */
  /* vrai si l'application sait servir les applis à une adresse appli://… (lib.rs, servir_appli) */
  protocole() {
    return this.actif && typeof window.__TAURI__?.core?.convertFileSrc === "function";
  },
  /** L'adresse d'un fichier d'une appli installée. Chaque appli a la sienne, que l'application calcule d'après son
   *  dossier (ou sa page seule) : c'est ce qui la sépare de Glacis et des autres applis (src-tauri/src/cloison.rs). */
  async urlAppli(segments) {
    const origine = await this.appeler("origine_appli", { nom: segments[0] }).catch(refus => {
      throw new Error(String(refus)); // l'application rend un texte ; la page attend une erreur
    });
    return origine + "/" + segments.map(encodeURIComponent).join("/");
  },
};

/** Une erreur comme celles du navigateur : le reste de l'appli teste e.name. @param {string} nom @param {string} message */
const erreurBureau = (nom, message) => new DOMException(message, nom);
/** Demande à l'application un travail sur le dossier de la classe. Elle dit ses refus par un simple texte : il devient une
 *  erreur, dont tous les appelants montrent le message.
 *  @type {MembresAppliBureau["appeler"]} */
const demanderAuDossier = (commande, donnees, options) =>
  AppliBureau.appeler(commande, donnees, options).catch(refus => {
    throw typeof refus === "string" ? new Error(refus) : refus;
  });
/** Le type MIME d'un fichier d'après son nom (extension). @param {string} nomFichier @returns {string} */
const typeMime = nomFichier =>
  /** @type {Record<string, string>} */ ({
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    json: "application/json",
    txt: "text/plain",
    md: "text/markdown",
    html: "text/html",
    csv: "text/csv",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })[/** @type {string} */ (nomFichier.split(".").pop()).toLowerCase()] || "";

class EntreeBureau {
  /** @param {string} chemin @param {string} nom */
  constructor(chemin, nom) {
    this.chemin = chemin;
    this.name = nom;
  }
  /** Vrai si l'autre entrée désigne le même fichier ou le même dossier. @this {EntreeBureau & {kind: string}} @param {?{kind?: string, chemin?: string}} [autre] */
  async isSameEntry(autre) {
    return !!autre && autre.kind === this.kind && autre.chemin === this.chemin;
  }
  async queryPermission() {
    return "granted";
  }
  async requestPermission() {
    return "granted";
  }
}
/** Un dossier lu par l'application de bureau, avec les mêmes méthodes qu'un dossier du navigateur (entries, getFileHandle…). */
class DossierBureau extends EntreeBureau {
  /** @returns {"directory"} */
  get kind() {
    return "directory";
  }
  /** Le chemin d'une entrée de ce dossier. @param {string} nom */
  sous(nom) {
    return this.chemin + "/" + nom;
  }
  /** Le sous-dossier nommé ; il est créé si options.create, comme dans le navigateur.
   *  @param {string} nom @param {{create?: boolean}} [options] */
  async getDirectoryHandle(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await demanderAuDossier("infos", { chemin });
    if (!infos) {
      if (!options.create) throw erreurBureau("NotFoundError", `Dossier introuvable : ${nom}`);
      await demanderAuDossier("creer_dossier", { chemin });
    } else if (!infos.dossier) throw erreurBureau("TypeMismatchError", `${nom} n'est pas un dossier`);
    return new DossierBureau(chemin, nom);
  }
  /** Le fichier nommé. Avec options.create, un fichier absent est rendu sans être créé : il ne paraît dans le dossier
   *  qu'une fois écrit en entier (EcritureBureau.close). Le navigateur, lui, le crée vide : une coupure à cet instant
   *  laisserait un fichier vide au nom d'une donnée. @param {string} nom @param {{create?: boolean}} [options] */
  async getFileHandle(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await demanderAuDossier("infos", { chemin });
    if (!infos && !options.create) throw erreurBureau("NotFoundError", `Fichier introuvable : ${nom}`);
    if (infos?.dossier) throw erreurBureau("TypeMismatchError", `${nom} est un dossier`);
    return new FichierBureau(chemin, nom);
  }
  /** Supprime un fichier ou un sous-dossier (avec tout son contenu si options.recursive).
   *  @param {string} nom @param {{recursive?: boolean}} [options] */
  async removeEntry(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await demanderAuDossier("infos", { chemin });
    if (!infos) throw erreurBureau("NotFoundError", `Introuvable : ${nom}`);
    await demanderAuDossier("supprimer", { chemin, recursif: !!options.recursive });
  }
  /** Le chemin d'une entrée à partir de ce dossier (liste de noms), ou null si elle n'y est pas. @param {?{chemin?: string}} [entree] */
  async resolve(entree) {
    if (!entree?.chemin?.startsWith(this.chemin + "/")) return entree?.chemin === this.chemin ? [] : null;
    return entree.chemin.slice(this.chemin.length + 1).split("/");
  }
  /** Chaque entrée du dossier, sous la forme [nom, dossier ou fichier], comme dans le navigateur.
   *  @returns {AsyncGenerator<[string, DossierBureau | FichierBureau]>} */
  async *entries() {
    for (const entree of await demanderAuDossier("lister", { chemin: this.chemin }))
      yield [
        entree.nom,
        entree.dossier
          ? new DossierBureau(this.sous(entree.nom), entree.nom)
          : new FichierBureau(this.sous(entree.nom), entree.nom),
      ];
  }
  async *values() {
    for await (const [, entree] of this.entries()) yield entree;
  }
  async *keys() {
    for await (const [nom] of this.entries()) yield nom;
  }
  [Symbol.asyncIterator]() {
    return this.entries();
  }
}
class FichierBureau extends EntreeBureau {
  /** @returns {"file"} */
  get kind() {
    return "file";
  }
  /** Le contenu du fichier, avec son type et sa date de modification. */
  async getFile() {
    const [octets, infos] = await Promise.all([
      demanderAuDossier("lire", { chemin: this.chemin }),
      demanderAuDossier("infos", { chemin: this.chemin }),
    ]);
    if (!infos) throw erreurBureau("NotFoundError", `Fichier introuvable : ${this.name}`);
    return new File([octets], this.name, { type: typeMime(this.name), lastModified: infos.modif || Date.now() });
  }
  async createWritable() {
    return new EcritureBureau(this.chemin);
  }
}
/* écriture : tout est gardé jusqu'à close(), puis écrit d'un coup (fichier temporaire puis remplacement, côté Rust) */
class EcritureBureau {
  /** @param {string} chemin */
  constructor(chemin) {
    this.chemin = chemin;
    /** @type {ContenuDeFichier[]} */
    this.parts = [];
  }
  /** Garde des données jusqu'à close(). @param {*} donnee un contenu,
   *  ou, comme le navigateur l'accepte aussi, {type: "write", data: contenu} */
  async write(donnee) {
    if (donnee && typeof donnee === "object" && donnee.type === "write") donnee = donnee.data;
    if (donnee != null) this.parts.push(donnee);
  }
  /** Écrit d'un coup tout ce qui a été gardé, puis vide la réserve. */
  async close() {
    const octets = new Uint8Array(await new Blob(this.parts).arrayBuffer());
    this.parts = [];
    await demanderAuDossier("ecrire", octets, { headers: { chemin: encodeURIComponent(this.chemin) } });
  }
  async abort() {
    this.parts = [];
  }
}
AppliBureau.init();

export { AppliBureau, typeMime, DossierBureau };

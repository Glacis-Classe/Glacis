/* =====================================================================
   APPLICATION DE BUREAU (Tauri, dossier tauri/ du dépôt)
   La même page tourne dans le navigateur et dans l'application Windows « Glacis ».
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
     navigateur MC + « -bureau-dossier ».
   Accroches : aucune. */
import { DEMO, MC } from "./edition.js";
import { esc } from "./page.js";
import { toast } from "./messages.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** L'application de bureau (Tauri) : actif, le dossier par les commandes Rust, plein écran, fenêtres, mises à jour de l'application. */
const AppliBureau = {
  actif: !DEMO && !!window.__TAURI__?.core?.invoke, // la classe de démonstration ne parle jamais à l'application (coeur/edition.js)
  CLE: MC + "-bureau-dossier",
  appeler(commande, args, options) {
    return window.__TAURI__.core.invoke(commande, args, options);
  },
  init() {
    if (this.actif) document.documentElement.classList.add("bureau");
  },
  /* ----- dossier de la classe ----- */
  chemin() {
    try {
      return localStorage.getItem(this.CLE) || "";
    } catch {
      return "";
    }
  },
  /** Retient le chemin du dossier de la classe dans le navigateur (un chemin vide l'oublie). */
  retenir(chemin) {
    try {
      chemin ? localStorage.setItem(this.CLE, chemin) : localStorage.removeItem(this.CLE);
    } catch {}
  },
  /** Fait choisir un dossier par l'application, le retient et le rend prêt à lire. */
  async choisirDossier() {
    const chemin = await this.appeler("choisir_dossier");
    if (!chemin) return null;
    this.retenir(chemin);
    return this.dossier(chemin);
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
  dossier(chemin = this.chemin()) {
    if (!chemin) return null;
    const nom =
      chemin
        .replace(/[\\/]+$/, "")
        .split(/[\\/]/)
        .pop() || chemin;
    return new DossierBureau(chemin.replace(/[\\/]+$/, ""), nom);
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
      toast("Impossible d'ouvrir le navigateur : " + esc(String(erreur)), "warn")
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
  /* adresse appli://… servie par l'application (lib.rs) : http://appli.localhost/ sous Windows, appli://localhost/ ailleurs */
  protocole() {
    return this.actif && typeof window.__TAURI__?.core?.convertFileSrc === "function";
  },
  /** L'adresse d'un fichier d'une appli installée (http://appli.localhost/ sous Windows, appli://localhost/
   *  ailleurs). */
  urlAppli(segments) {
    return (
      (/Windows/i.test(navigator.userAgent) ? "http://appli.localhost/" : "appli://localhost/") +
      segments.map(encodeURIComponent).join("/")
    );
  },
};

/* erreurs comme celles du navigateur : le reste de l'appli teste e.name */
const erreurBureau = (nom, message) => new DOMException(message, nom);
/** Le type MIME d'un fichier d'après son nom (extension). @param {string} n @returns {string} */
const typeMime = nomFichier =>
  ({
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
  })[nomFichier.split(".").pop().toLowerCase()] || "";

class EntreeBureau {
  constructor(chemin, nom) {
    this.chemin = chemin;
    this.name = nom;
  }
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
  get kind() {
    return "directory";
  }
  sous(nom) {
    return this.chemin + "/" + nom;
  }
  /** Le sous-dossier nommé ; il est créé si options.create, comme dans le navigateur. */
  async getDirectoryHandle(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await AppliBureau.appeler("infos", { chemin });
    if (!infos) {
      if (!options.create) throw erreurBureau("NotFoundError", `Dossier introuvable : ${nom}`);
      await AppliBureau.appeler("creer_dossier", { chemin });
    } else if (!infos.dossier) throw erreurBureau("TypeMismatchError", `${nom} n'est pas un dossier`);
    return new DossierBureau(chemin, nom);
  }
  /** Le fichier nommé ; il est créé vide si options.create, comme dans le navigateur. */
  async getFileHandle(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await AppliBureau.appeler("infos", { chemin });
    if (!infos) {
      if (!options.create) throw erreurBureau("NotFoundError", `Fichier introuvable : ${nom}`);
      await AppliBureau.appeler("ecrire", new Uint8Array(0), { headers: { chemin: encodeURIComponent(chemin) } });
    } else if (infos.dossier) throw erreurBureau("TypeMismatchError", `${nom} est un dossier`);
    return new FichierBureau(chemin, nom);
  }
  /** Supprime un fichier ou un sous-dossier (avec tout son contenu si options.recursive). */
  async removeEntry(nom, options = {}) {
    const chemin = this.sous(nom),
      infos = await AppliBureau.appeler("infos", { chemin });
    if (!infos) throw erreurBureau("NotFoundError", `Introuvable : ${nom}`);
    await AppliBureau.appeler("supprimer", { chemin, recursif: !!options.recursive });
  }
  async resolve(entree) {
    if (!entree?.chemin?.startsWith(this.chemin + "/")) return entree?.chemin === this.chemin ? [] : null;
    return entree.chemin.slice(this.chemin.length + 1).split("/");
  }
  /** Chaque entrée du dossier, sous la forme [nom, dossier ou fichier], comme dans le navigateur. */
  async *entries() {
    for (const entree of await AppliBureau.appeler("lister", { chemin: this.chemin }))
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
  get kind() {
    return "file";
  }
  /** Le contenu du fichier, avec son type et sa date de modification. */
  async getFile() {
    const [octets, infos] = await Promise.all([
      AppliBureau.appeler("lire", { chemin: this.chemin }),
      AppliBureau.appeler("infos", { chemin: this.chemin }),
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
  constructor(chemin) {
    this.chemin = chemin;
    this.parts = [];
  }
  async write(donnee) {
    if (donnee && typeof donnee === "object" && donnee.type === "write") donnee = donnee.data;
    if (donnee != null) this.parts.push(donnee);
  }
  /** Écrit d'un coup tout ce qui a été gardé, puis vide la réserve. */
  async close() {
    const octets = new Uint8Array(await new Blob(this.parts).arrayBuffer());
    this.parts = [];
    await AppliBureau.appeler("ecrire", octets, { headers: { chemin: encodeURIComponent(this.chemin) } });
  }
  async abort() {
    this.parts = [];
  }
}
AppliBureau.init();

export { AppliBureau, typeMime, DossierBureau };

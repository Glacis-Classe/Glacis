/* =====================================================================
   CLASSE DE DÉMONSTRATION (audit de l'assistant, 12 novembre 2026)
   Une classe fictive où l'on peut tout essayer : les clics sont réels, rien n'est enregistré.

   ISOLEMENT. Ce n'est pas la classe de l'enseignant mise de côté : c'est une SECONDE COPIE DE LA PAGE, ouverte dans un
   cadre par-dessus Glacis avec « ?classe-demo » dans son adresse. Cette copie :
   · garde ses clés du navigateur sous un autre préfixe (« gldemo », coeur/edition.js), vidées à chaque ouverture ;
   · ne lit jamais le dossier retenu sur ce poste et ne parle pas à l'application Windows (AppliBureau.actif = false) ;
   · reçoit pour dossier un DOSSIER EN MÉMOIRE (DossierMemoire, ci-dessous), qui disparaît avec le cadre ;
   · vit le lundi 9 novembre 2026 à 10 h 40 (coeur/temps.js), jour de classe du calendrier fourni : la démonstration
     est la même pour tout le monde, quel que soit le jour où on l'ouvre. Son ruban propose l'autre moment de cette
     journée, 16 h 45 (« ?t= »), où le bilan, les reprises et le rapport ont de quoi faire.
   La page de l'enseignant continue de tourner dessous, inchangée ; elle n'échange avec le cadre qu'un message : « quitter ».

   · Demonstration.ouvrir(tuto?) : dans la vraie page, ouvre le cadre (et y lance un tutoriel).
   · Demonstration.dossier()      : dans la page de démonstration, le dossier en mémoire et ses données fictives.
   · Demonstration.installer()    : dans la page de démonstration, le ruban « Classe de démonstration » et le tutoriel demandé.
   Les prénoms sont ceux des tests (Alice, Bruno…), jamais ceux d'une vraie classe.
   =====================================================================
   Couche : haut (accompagnement/). Emploie le socle (DEMO, PREFS_DEFAUT, EDT_DEFAUT) ; le moteur des tutoriels s'y inscrit
     (declarerTutoriels) ; employé par l'assistant, les visites guidées et le démarrage.
   Données : le dossier en mémoire de la classe fictive (DossierMemoire) ; lit le thème de la vraie page (clé
     « glacis:prefs » du navigateur) ; n'écrit rien dans le dossier de l'enseignant.
   Accroches : aucune ; un seul message entre le cadre et la page : « glacis-demo:quitter ».
   Pourquoi ainsi : rangé dans accompagnement/ (avant, dans demarrage/) : l'assistant et les visites l'ouvrent, et
     le haut ne doit pas former de boucle entre accompagnement/ et demarrage/. */
import { typeMime } from "../coeur/appli-bureau.js";
import { EDT_DEFAUT } from "../coeur/donnees-par-defaut.js";
import { DEMO, EN_LIGNE } from "../coeur/edition.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { PREFS_DEFAUT } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";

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
/** Un dossier en mémoire (classe de démonstration), avec les mêmes méthodes qu'un dossier du navigateur. */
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
  /** Rend un sous-dossier, le crée si demandé (options.create), sinon échoue comme un vrai dossier. @param {string} nom @param {{create?: boolean}} [options] */
  async getDirectoryHandle(nom, options = {}) {
    let entree = this.contenu.get(nom);
    if (!entree) {
      if (!options.create) throw new DOMException(`Dossier introuvable : ${nom}`, "NotFoundError");
      entree = new DossierMemoire(nom, this);
      this.contenu.set(nom, entree);
    } else if (entree.kind !== "directory") throw new DOMException(`${nom} n'est pas un dossier`, "TypeMismatchError");
    return entree;
  }
  /** Rend un fichier du dossier, le crée si demandé (options.create), sinon échoue comme un vrai dossier. @param {string} nom @param {{create?: boolean}} [options] */
  async getFileHandle(nom, options = {}) {
    let entree = this.contenu.get(nom);
    if (!entree) {
      if (!options.create) throw new DOMException(`Fichier introuvable : ${nom}`, "NotFoundError");
      entree = new FichierMemoire(nom, this);
      this.contenu.set(nom, entree);
    } else if (entree.kind !== "file") throw new DOMException(`${nom} est un dossier`, "TypeMismatchError");
    return entree;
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
  /* écriture directe d'un texte (préparation des données fictives) */
  /** @param {string} chemin @param {string} texte */
  poser(chemin, texte) {
    const morceaux = chemin.split("/"),
      nom = morceaux.pop();
    /** @type {DossierMemoire} */
    let courant = this;
    for (const morceau of morceaux) {
      let entree = courant.contenu.get(morceau);
      if (!entree) {
        entree = new DossierMemoire(morceau, courant);
        courant.contenu.set(morceau, entree);
      }
      courant = /** @type {DossierMemoire} */ (entree);
    }
    const fichier = new FichierMemoire(/** @type {string} */ (nom), courant);
    fichier.blob = new Blob([texte]);
    courant.contenu.set(/** @type {string} */ (nom), fichier);
  }
}

/** La classe de démonstration : ouvrir (dans la vraie page), dossier et installer (dans la page de démonstration), quitter. */
/** Les membres de la classe de démonstration. @typedef {{tutoriels: import("./assistant-tutoriels.js").MembresDeAideAssistant | null,
 *  declarerTutoriels: (moteur: import("./assistant-tutoriels.js").MembresDeAideAssistant) => void, ELEVES: string[], MESSAGE: string,
 *  soir: () => boolean, dossier: () => DossierMemoire, poserJournees: (dossier: DossierMemoire, prenoms: string[],
 *  ecrireJson: (objet: object) => string) => void, installer: () => void, quitter: () => void, ouvrir: (tuto?: string) => void,
 *  fermer: () => void, _focus?: Element | null, _ecoute?: ((evenement: MessageEvent) => void) | null}} MembresDeLaDemonstration */

/** @type {MembresDeLaDemonstration & ThisType<MembresDeLaDemonstration>} */
const Demonstration = {
  /* le moteur des tutoriels (assistant-tutoriels.js), inscrit à son chargement : « ?tuto= » lance un tutoriel */
  tutoriels: null,
  /** Le moteur des tutoriels s'inscrit (accompagnement/assistant-tutoriels.js). @param {import("./assistant-tutoriels.js").MembresDeAideAssistant} moteur AideAssistant */
  declarerTutoriels(moteur) {
    this.tutoriels = moteur;
  },
  ELEVES: ["Alice", "Bruno", "Chloé", "David", "Emma", "Farid", "Gaëlle", "Hugo"],
  MESSAGE: "glacis-demo:quitter",
  /* ---------- dans la page de démonstration : le dossier en mémoire et la classe fictive ---------- */
  soir() {
    return maintenant().getHours() >= 16;
  },
  /** Fabrique le dossier de la classe fictive : préférences, élèves, cantine puis journées suivies. */
  dossier() {
    const dossier = new DossierMemoire("Classe de démonstration"),
      prenoms = this.ELEVES,
      ecrireJson = (/** @type {object} */ objet) => JSON.stringify(objet, null, 2);
    /* le thème de la vraie page (réglage de l'appareil), pour que la démonstration lui ressemble */
    let theme = {};
    try {
      const prefs = JSON.parse(localStorage.getItem("glacis:prefs") || "{}");
      if (prefs.theme && !prefs.themeCollection) theme = { theme: prefs.theme, themeAuto: false };
    } catch {
      // préférences illisibles : le thème par défaut reste
    }
    /* derniereSauvegarde : aucune sauvegarde automatique à faire dans une classe qui ne garde rien */
    dossier.poser(
      "reglages/preferences.json",
      ecrireJson({
        ...PREFS_DEFAUT,
        ...theme,
        classe: "Classe de démonstration",
        derniereSauvegarde: "2026-11-09T08:00:00",
      })
    );
    dossier.poser("reglages/eleves.json", ecrireJson({ liste: prenoms, horsTirage: [] }));
    dossier.poser(
      "reglages/cantine.json",
      ecrireJson({
        habitudes: Object.fromEntries(
          ["lundi", "mardi", "jeudi", "vendredi"].map((j, indice) => [
            j,
            prenoms.filter((prenom, i) => (i + indice) % 3),
          ])
        ),
        inscriptions: {},
      })
    );
    this.poserJournees(dossier, prenoms, ecrireJson);
    return dossier;
  },
  /* dossier, suite : les journées suivies (le vendredi 6 au bilan complet, le lundi 9 au matin ou au soir selon l'heure de
     la démonstration) ; dossier : le dossier en mémoire, prenoms : les prénoms, ecrireJson : l'écriture d'un fichier JSON */
  /** @param {DossierMemoire} dossier @param {string[]} prenoms @param {(objet: object) => string} ecrireJson */
  poserJournees(dossier, prenoms, ecrireJson) {
    /** Les activités d'une journée avec leur statut (fait, en partie…) calculé pour chacune. */
    const journal = (
      /** @type {string} */ jour,
      /** @type {(indice: number, activite: {type: string, titre: string, debut: string, fin: string}) => string | null} */ statut
    ) =>
      (EDT_DEFAUT.jours[/** @type {keyof typeof EDT_DEFAUT.jours} */ (jour)] || [])
        .map((activite, i) => ({ x: activite, i }))
        .filter(entree => entree.x.type !== "pause")
        .map(({ x, i }, indice) => ({ i, titre: x.titre, statut: statut(indice, x) }))
        .filter(entree => entree.statut);
    /* le pointeur de la journée (journee/deroule.js) : l'activité en cours, posée par la dernière validation */
    const pointeur = (/** @type {string} */ jour, /** @type {string} */ debut) => {
      const liste = EDT_DEFAUT.jours[/** @type {keyof typeof EDT_DEFAUT.jours} */ (jour)] || [],
        i = liste.findIndex(activite => activite.type !== "pause" && activite.debut >= debut),
        [heures, minutes] = debut.split(":").map(Number);
      return i < 0
        ? {}
        : { enCours: { i, titre: liste[i].titre, depuis: new Date(2026, 10, 9, heures, minutes).toISOString() } };
    };
    /* le dernier jour de classe (vendredi 6) : bilan complet */
    dossier.poser(
      "suivi/2026-11-06.json",
      ecrireJson({ date: "2026-11-06", absents: [], deroule: { journal: journal("vendredi", () => "fait") } })
    );
    /* La journée n'avance que quand l'enseignant valide (14 novembre 2026) : la classe fictive a validé, au fil de la
       journée, chaque activité finie (✓ seulement, ce qu'on fait depuis l'Accueil ; « en partie » et « pas faite » se notent
       dans le bilan de Préparer, que la démonstration laisse à faire). */
    if (!this.soir())
      /* lundi 9 novembre 2026, 10 h 40 : la matinée validée jusqu'à la récréation, Maths en cours depuis 10 h 30 ;
         une absence déjà notée, l'appel reste à valider, les métiers à attribuer */
      dossier.poser(
        "suivi/2026-11-09.json",
        ecrireJson({
          date: "2026-11-09",
          absents: ["Hugo"],
          deroule: {
            journal: journal("lundi", (k, x) => (x.fin <= "10:30" ? "fait" : null)),
            ...pointeur("lundi", "10:30"),
          },
        })
      );
    else {
      /* le même lundi à 16 h 45 : appel et cantine validés, activités validées jusqu'à la récréation de 15 h 30 ; les trois
         dernières ne l'ont pas été (la journée est finie 15 min après sa fin prévue) : « Bilan en un geste » a de quoi faire */
      const appel = {
        matin: { absents: ["Hugo"], valide: "2026-11-09T08:40:00.000Z" },
        apm: { absents: ["Hugo"], valide: "2026-11-09T12:50:00.000Z" },
      };
      dossier.poser(
        "suivi/2026-11-09.json",
        ecrireJson({
          date: "2026-11-09",
          absents: ["Hugo"],
          appel,
          cantine: {
            liste: prenoms.filter((prenom, i) => i % 3 && prenom !== "Hugo"),
            valide: true,
            maj: "2026-11-09T08:45:00.000Z",
          },
          deroule: {
            journal: journal("lundi", (k, x) => (x.fin <= "15:30" ? "fait" : null)),
            ...pointeur("lundi", "15:40"),
          },
        })
      );
    }
  },
  /** Pose le ruban de la démonstration et lance le tutoriel demandé dans l'adresse (?tuto=). */
  installer() {
    if (!DEMO || $("#demoRuban")) return;
    document.documentElement.classList.add("classeDemo");
    const soir = this.soir();
    /* version en ligne : pas de vraie page derrière à retrouver, « Quitter » devient le lien vers la version installée */
    const sortie = EN_LIGNE
      ? html`<a class="btn" id="demoInstaller" href="https://glacis-classe.fr/" target="_blank" rel="noopener">Installer Glacis</a>`
      : html`<button class="btn" id="demoQuitter">Quitter</button>`;
    const ruban = el(
      "div",
      { id: "demoRuban", class: "demoRuban", role: "status" },
      html`<span><b>${EN_LIGNE ? "Glacis en ligne" : "Classe de démonstration"}</b> · lundi, ${soir ? "16 h 45" : "10 h 40"} · rien n’est enregistré</span>
      <button class="btn" id="demoMoment">${soir ? "Revenir au matin" : "Voir la fin de journée"}</button>${sortie}`
    );
    document.body.append(ruban);
    $("#demoQuitter", ruban)?.addEventListener("click", () => this.quitter());
    /* l'autre moment de la même journée : la page de démonstration se recharge, sa classe fictive repart de zéro */
    elementExige("#demoMoment", ruban).onclick = () => {
      const adresse = new URL(location.href);
      adresse.search = "";
      adresse.searchParams.set("classe-demo", "1");
      if (!soir) adresse.searchParams.set("t", "2026-11-09T16:45");
      location.replace(adresse.href);
    };
    const tuto = new URLSearchParams(location.search).get("tuto");
    if (tuto)
      setTimeout(() => {
        const moteur = Demonstration.tutoriels; // le moteur des tutoriels s'inscrit
        if (moteur?.guides.some(guide => guide.id === tuto)) moteur.lancer(tuto);
      }, 700);
  },
  /** Quitte la démonstration : prévient la page parente, ou retourne à la page ordinaire. */
  quitter() {
    if (window.parent !== window) {
      try {
        window.parent.postMessage(this.MESSAGE, "*");
        return;
      } catch {
        // page sans parent joignable : on passe à la suite
      }
    }
    const adresse = new URL(location.href);
    adresse.search = "";
    location.replace(adresse.href); // ouverte seule dans un onglet : retour à la page ordinaire
  },
  /* ---------- dans la vraie page : le cadre ---------- */
  /** @param {string} [tuto] */
  ouvrir(tuto) {
    if (DEMO || $("#demoFond")) return;
    const adresse = new URL(location.href);
    adresse.search = "";
    adresse.hash = "";
    adresse.searchParams.set("classe-demo", "1");
    if (tuto) adresse.searchParams.set("tuto", tuto);
    this._focus = document.activeElement;
    const fond = el(
      "div",
      {
        id: "demoFond",
        class: "demoFond",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Classe de démonstration",
      },
      html`<p class="demoAttente">Ouverture de la classe de démonstration…</p><iframe id="demoCadre" title="Classe de démonstration" src="${adresse.href}"></iframe>`
    );
    document.body.append(fond);
    const cadre = /** @type {HTMLIFrameElement} */ (/** @type {unknown} */ ($("#demoCadre", fond)));
    cadre.addEventListener("load", () => {
      try {
        /** @type {Window} */ (cadre.contentWindow).focus();
      } catch {
        // le cadre refuse le focus : sans conséquence
      }
    });
    window.addEventListener(
      "message",
      (this._ecoute = (/** @type {MessageEvent} */ evenement) => {
        if (evenement.source === cadre.contentWindow && evenement.data === this.MESSAGE) this.fermer();
      })
    );
  },
  /** Ferme le cadre de la démonstration et efface ce qu'elle a gardé sur ce poste. */
  fermer() {
    window.removeEventListener("message", /** @type {EventListener} */ (this._ecoute));
    this._ecoute = null;
    $("#demoFond")?.remove();
    /* rien ne reste de la classe fictive sur ce poste (elle est aussi vidée à chaque ouverture, coeur/edition.js) */
    try {
      Object.keys(localStorage)
        .filter(cle => cle.startsWith("gldemo"))
        .forEach(cle => localStorage.removeItem(cle));
      indexedDB.deleteDatabase("gldemo");
    } catch {
      // stockage inaccessible : rien à nettoyer
    }
    const cibleFocus =
      this._focus?.isConnected && this._focus !== document.body && this._focus.getClientRects().length
        ? this._focus
        : $("#assistantPoignee");
    this._focus = null;
    /** @type {HTMLElement | null} */ (cibleFocus)?.focus({ preventScroll: true });
  },
};

export { DossierMemoire, Demonstration };

/* Stockage : la mémoire des données de la classe (Store), le dossier « Glacis » (Dossier : choisir, brancher, lire,
   écrire, synchronisé), le navigateur (IndexedDB : IDB) et ce qui a été fait sans dossier (HorsLigne).
   Couche : socle (coeur/). Emploie appli-bureau.js, les données par défaut et les messages ; employé par presque tous les modules.
   Données : lit et écrit les fichiers du dossier de la classe (le propriétaire de chaque fichier est dans
     docs/reference/DONNEES.md) et, quand un autre poste a enregistré le même fichier, la copie « ….conflit-… » ;
     clés du navigateur MC + « -dossier », « -fichiers-vus », « -horsligne », « -poste », « -poste-id » et MC + « : »
     (copie de secours) ; base IndexedDB MC.
   Accroches : annonce le branchement du dossier (Dossier.declarerSuite) ; ce qui le précède (Dossier.declarerPrealable).
   Pourquoi ainsi : charger reste lisible en trois étapes nommées (verserHorsLigne, lireCles, garderIllisible). */
import { DEMO, MC } from "./edition.js";
import { Crochets } from "./crochets.js";
import { toutRafraichir } from "./application.js";
import { esc } from "./page.js";
import { horodatage, maintenant, texteDeLaDate } from "./temps.js";
import { toast } from "./messages.js";
import { ConversionNoms } from "./conversion-noms.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { FormatStockage } from "./stockage-format.js";
import { AppliBureau, DossierBureau } from "./appli-bureau.js";
import { EDT_DEFAUT, ELEVES_DEFAUT } from "./donnees-par-defaut.js";

/** Les préférences de départ (section « prefs » de Store). themeAuto : faux (un seul thème d'origine, Glacis) */
const PREFS_DEFAUT = { themeAuto: false, theme: "glacis", minuteur: { couleur: "#d9601f", son: true } };
const TIRAGE_DEFAUT = { passes: [], nombre: 1 };
/** Les sous-dossiers du dossier de la classe. */
const SOUS_DOSSIERS = ["reglages", "calendrier", "cahier-journal", "suivi", "rapports", "documents", "sauvegardes"];
/** Les clés des fichiers du dossier de la classe lus au départ, celle du jour comprise. @returns {string[]} */
const CLES = () => [
  "prefs",
  "eleves",
  "edt",
  "tirage",
  "cal",
  "cantine",
  "cj",
  "metiers",
  "fluence",
  "rappels",
  "sons",
  "plans",
  "structure",
  "fiches",
  "resultats",
  "atelier",
  Store.cleJour(),
];
/** Le fichier de chaque donnée du dossier (clé de Store → chemin) ; les modules en ajoutent par declarerDonnee. */
/** @type {Record<string, string>} */
const CHEMINS = {
  cantine: "reglages/cantine.json",
  prefs: "reglages/preferences.json",
  tirage: "reglages/tirage.json",
  eleves: "reglages/eleves.json",
  edt: "reglages/emploi-du-temps.json",
};
/** La valeur par défaut de chaque donnée (clé de Store → valeur) ; les modules en ajoutent par declarerDonnee. */
/** @type {Record<string, *>} */
const DEFAUTS = {
  cantine: { habitudes: {} },
  prefs: PREFS_DEFAUT,
  tirage: TIRAGE_DEFAUT,
  eleves: ELEVES_DEFAUT,
  edt: EDT_DEFAUT,
};
/** Un module déclare un fichier du dossier de la classe (chacun chez soi : aucun module n'écrit dans CHEMINS ni
 *  DEFAUTS). L'ordre des déclarations est celui des modules : c'est l'ordre de lecture du dossier.
 *  @param {string} cle la clé de Store (« metiers », « rappels »…)
 *  @param {string} chemin le fichier dans le dossier de la classe (reference/DONNEES.md)
 *  @param {*} defaut la valeur tant que le fichier n'existe pas
 *  @param {{gros?: boolean}} o gros : gardé à part dans le navigateur (Store.GROS : thèmes, sons, fiches de l'Atelier) */
function declarerDonnee(cle, chemin, defaut, { gros = false } = {}) {
  CHEMINS[cle] = chemin;
  DEFAUTS[cle] = defaut;
  if (gros) Store.GROS.add(cle);
}
/** Change la valeur par défaut d'une donnée déjà déclarée (l'édition Remplaçant : son emploi du temps).
 *  @param {string} cle @param {*} defaut */
function changerDefaut(cle, defaut) {
  DEFAUTS[cle] = defaut;
}

/** Vrai si le texte est du JSON complet (un fichier à moitié écrit par la synchronisation ne l'est pas).
 *  @param {string} texte @returns {boolean} */
function estDuJson(texte) {
  try {
    JSON.parse(texte);
    return true;
  } catch {
    return false;
  }
}
/** Vrai si deux textes JSON disent la même chose, espaces et retours à la ligne mis à part.
 *  @param {string} premier @param {string} second @returns {boolean} */
function memeContenu(premier, second) {
  if (premier === second) return true;
  try {
    return JSON.stringify(JSON.parse(premier)) === JSON.stringify(JSON.parse(second));
  } catch {
    return false;
  }
}
/** Vrai pour un objet ordinaire ({…}), ni liste ni valeur simple. @param {*} valeur @returns {boolean} */
const estObjet = valeur => valeur !== null && typeof valeur === "object" && !Array.isArray(valeur);
/** Réunit deux versions d'une même donnée modifiées chacune de son côté depuis la version de départ, section par
 *  section (premier niveau : « appel » et « cantine » d'un fichier du jour, « habitudes » et « inscriptions » de la
 *  cantine…). Une section changée d'un seul côté prend ce changement ; changée des deux côtés de deux façons, la
 *  réunion est impossible (null). @param {Record<string, *>} depart @param {Record<string, *>} ici
 *  @param {Record<string, *>} ailleurs @returns {Record<string, *>|null} */
function reunirSections(depart, ici, ailleurs) {
  if (![depart, ici, ailleurs].every(estObjet)) return null;
  /** @param {*} premier @param {*} second */
  const pareil = (premier, second) => JSON.stringify(premier) === JSON.stringify(second);
  /** @type {Record<string, *>} */
  const reunie = {};
  for (const section of new Set([...Object.keys(ailleurs), ...Object.keys(ici)])) {
    const changeeIci = !pareil(ici[section], depart[section]),
      changeeAilleurs = !pareil(ailleurs[section], depart[section]);
    if (changeeIci && changeeAilleurs && !pareil(ici[section], ailleurs[section])) return null;
    const valeur = changeeIci ? ici[section] : ailleurs[section];
    if (valeur !== undefined) reunie[section] = valeur;
  }
  return reunie;
}

/* Les DONNÉES DE LA CLASSE (élèves, appel, cantine, cahier journal, métiers, plans…) vivent dans le dossier
   « Glacis ». Le navigateur n'en garde rien quand le dossier est relié. S'il ne l'est pas (ou s'il est
   momentanément inaccessible), le navigateur garde une copie, versée dans le dossier dès qu'il revient.
   Seuls les réglages de l'appareil (préférences d'affichage, sons, thèmes) restent aussi dans le navigateur. */
/* Le nom donné d'office à cet ordinateur (Réglages › Dossier), d'après l'identité du navigateur : le premier motif
   trouvé dans l'ordre de la liste gagne ; Android contient aussi « Linux », il est donc cherché avant. */
/** @type {Record<string, string>} */
const NOMS_DE_POSTE = { Windows: "PC Windows", Mac: "Mac", Android: "Ordinateur", Linux: "PC Linux" };
const NAVIGATEUR_AUSSI = new Set(["prefs", "sons", "themes"]);
/** Vrai si la donnée est celle de la classe (pas un réglage de l'appareil). @param {string} cle */
const estClasse = cle => !NAVIGATEUR_AUSSI.has(cle);
/** Vrai si le texte lu est du JSON complet. @param {string|null|undefined} texteDuFichier */
function lisible(texteDuFichier) {
  if (texteDuFichier == null) return false;
  try {
    JSON.parse(texteDuFichier);
    return true;
  } catch {
    return false;
  }
}
/** Fait un geste sur le stockage du navigateur (localStorage). Il peut être refusé (navigation privée, stockage plein) :
 *  la copie ne vaut alors que pour cette séance, et le dossier, quand il est relié, garde de toute façon les données.
 *  @param {() => *} geste */
function siLeNavigateurLePermet(geste) {
  try {
    geste();
  } catch {
    // refus du navigateur : rien d'autre à faire, la séance continue sans cette copie
  }
}
/** Ce qui a été fait sans le dossier (clés à verser au prochain branchement) : liste, ajouter, retirer. */
const HorsLigne = {
  cle: MC + "-horsligne",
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
  /** Retire une clé versée ; une liste vide est effacée. @param {string} cle */
  retirer(cle) {
    const liste = this.liste();
    if (!liste.includes(cle)) return;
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
      const demande = indexedDB.open(MC + "", 1);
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
   *  @param {string} cle @param {*} valeur */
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
      if (this.muette && /** @type {*} */ (this)._signale) return; // _signale : l'échec a déjà été noté (base muette)
      /** @type {*} */ (this)._signale = this.muette;
      JournalErreurs.rattrapee(e, "navigateur : écriture de " + cle);
    }
  },
};

/** Les données de la classe : get(clé), set(clé, valeur), declarerDonnee ; la mémoire, le dossier, la copie de secours. */
const Store = {
  ...FormatStockage, // le numéro de format et la lecture seule (coeur/stockage-format.js)
  /** Plus aucune écriture à partir d'ici (réinitialisation : demarrage/reinitialisation.js) : les écritures en attente
   *  sont abandonnées. */
  geler() {
    clearTimeout(this.minuterie);
    this.attente.clear();
    this.gele = true;
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Le dossier de la classe : un dossier du navigateur, de l'application de bureau (DossierBureau) ou son enveloppe en lecture seule ; null : aucun. @type {*} */
  dir: null,
  /** @type {Record<string, *>} */
  mem: {},
  /** @type {Set<string>} */
  attente: new Set(),
  /** @type {*} */
  minuterie: null,
  cleJour(date = maintenant()) {
    return "jour:" + texteDeLaDate(date);
  },
  /** Le fichier d'une donnée dans le dossier. @param {string} cle @returns {string} */
  chemin(cle) {
    return cle.startsWith("jour:") ? `suivi/${cle.slice(5)}.json` : CHEMINS[cle];
  },
  /** Une donnée lue (fichier, navigateur) passe aux noms entiers des propriétés (décision du 4 décembre
   *  2026 : les anciens noms courts sont relus). @param {string} cle clé de Store @param {*} valeur @returns {*} */
  convertir(cle, valeur) {
    return ConversionNoms.convertir(ConversionNoms.sourceDeCle(cle), valeur).valeur;
  },
  /** Une donnée de la classe : en mémoire, sinon la copie du navigateur, sinon la valeur par défaut.
   *  @param {string} cle @param {*} [defaut] @returns {*} */
  get(cle, defaut) {
    if (cle in this.mem) return this.mem[cle];
    try {
      const texte = localStorage.getItem(MC + ":" + cle);
      if (texte) return (this.mem[cle] = this.convertir(cle, JSON.parse(texte)));
    } catch {
      // copie du navigateur absente ou illisible : on part de la valeur par défaut
    }
    return (this.mem[cle] = structuredClone(defaut ?? DEFAUTS[cle] ?? {}));
  },
  /* les grosses données (collections de thèmes avec photos) dépassent vite la place du stockage local (5 Mo) :
     elles sont gardées dans la base du navigateur (IndexedDB), qui n'a pas cette limite */
  GROS: new Set(["themes"]),
  /** Garde (ou efface) la copie de la donnée dans le navigateur, selon que le dossier est relié.
   *  @param {string} cle @param {*} valeur @param {string} [texte] le texte déjà écrit de la donnée */
  cache(cle, valeur, texte) {
    if (this.dir && estClasse(cle) && !HorsLigne.liste().includes(cle)) {
      siLeNavigateurLePermet(() => localStorage.removeItem(MC + ":" + cle));
      return;
    } // sauf une écriture encore en échec
    if (this.GROS.has(cle)) {
      DossierRetenu.set("store:" + cle, valeur);
      siLeNavigateurLePermet(() => localStorage.removeItem(MC + ":" + cle));
      return;
    }
    try {
      localStorage.setItem(MC + ":" + cle, texte ?? JSON.stringify(valeur));
    } catch (e) {
      console.warn("stockage local plein", cle, e);
      JournalErreurs.rattrapee(e, "navigateur : stockage local plein");
    }
  },
  /** Met en mémoire les grosses données gardées dans la base du navigateur (thèmes). */
  async prechargerGros() {
    for (const cle of this.GROS) {
      try {
        const valeur = await DossierRetenu.get("store:" + cle);
        if (valeur !== undefined) this.mem[cle] = this.convertir(cle, valeur);
        else {
          const texte = localStorage.getItem(MC + ":" + cle);
          if (texte) {
            this.mem[cle] = this.convertir(cle, JSON.parse(texte));
            this.cache(cle, this.mem[cle]);
          }
        }
      } catch (e) {
        console.warn(e);
        JournalErreurs.rattrapee(e, "navigateur : relecture du stockage local");
      }
    }
  },
  gele: false, // réinitialisation en cours : plus aucune écriture, seulement la mémoire
  /** @type {Record<string, (avant: *, valeur: *) => void>} */
  gestionnaires: {}, // clés enregistrées autrement (ex. « themes » : un fichier par collection)
  /** @param {string} cle @param {(avant: *, valeur: *) => void} gestionnaire */
  gerer(cle, gestionnaire) {
    this.gestionnaires[cle] = gestionnaire;
  },
  /** Change une donnée : en mémoire, dans le navigateur, puis dans le dossier un peu plus tard (écritures
   *  groupées). @param {string} cle @param {*} valeur */
  set(cle, valeur) {
    if (this.gele) {
      this.mem[cle] = valeur;
      return;
    }
    const gestionnaire = this.gestionnaires[cle];
    if (gestionnaire) {
      const avant = this.mem[cle];
      this.mem[cle] = valeur;
      this.cache(cle, valeur);
      gestionnaire(avant, valeur);
      return;
    }
    this.mem[cle] = valeur;
    this.cache(cle, valeur);
    if (!this.dir && estClasse(cle) && Dossier.relie()) HorsLigne.ajouter(cle); // à verser dans le dossier à son retour
    if (this.lectureSeule) this.avertirLectureSeule();
    else if (this.dir) {
      this.attente.add(cle);
      clearTimeout(this.minuterie);
      this.minuterie = setTimeout(() => this.vider(), 700);
    }
  },
  /** @type {Set<string>} */
  enCours: new Set(), // clés dont l'écriture dans le dossier n'est pas terminée
  /* Une écriture peut échouer un instant sans que rien soit perdu : dossier synchronisé (Nuage, OneDrive…)
     qui tient encore le fichier précédent, antivirus, clé USB lente. On réessaie donc avant d'alerter, on n'alerte
     qu'une fois par fichier et par panne, et on retente plus tard sans rien demander (30 s, puis de plus en plus
     espacé, 5 min au plus). La cause est notée dans le journal des erreurs. */
  REPRISES: [300, 1000, 2500], // attentes (ms) entre les essais d'une même écriture
  /** @type {Set<string>} */
  alertees: new Set(), // clés dont l'échec a déjà été signalé
  /** @type {Set<string>} */
  aReprendre: new Set(), // clés à retenter plus tard (préférences comprises, qui ne sont pas « à verser »)
  /** @type {*} */
  reprise: null,
  delaiReprise: 30000,
  /** Écrit un fichier en réessayant plusieurs fois (attentes de REPRISES) avant d'abandonner. @param {string} chemin @param {string|Uint8Array} texte */
  async ecrireSur(chemin, texte) {
    for (let i = 0; ; i++) {
      try {
        return await this.ecrire(chemin, texte);
      } catch (e) {
        if (i >= this.REPRISES.length || !this.dir) throw e;
        await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      }
    }
  },
  /** Une écriture a échoué : la noter, prévenir une fois, garder la donnée et retenter plus tard.
   *  @param {string} cle @param {*} e */
  echecEcriture(cle, e) {
    console.warn("écriture", cle, e);
    JournalErreurs.rattrapee(e, "dossier : écriture de " + this.chemin(cle) + " (" + (e?.name || "erreur") + ")");
    if (!this.alertees.has(cle)) {
      this.alertees.add(cle);
      toast(
        "Impossible d'enregistrer dans le dossier : " + this.chemin(cle) + ". Gardé dans ce navigateur en attendant.",
        "warn"
      );
    }
    this.aReprendre.add(cle);
    this.reprendrePlusTard();
  },
  /** @param {string} cle */
  ecritureReussie(cle) {
    this.aReprendre.delete(cle);
    if (this.alertees.delete(cle) && !this.alertees.size) this.delaiReprise = 30000;
  },
  /** Retente plus tard les écritures en échec, de plus en plus espacées (5 min au plus). */
  reprendrePlusTard() {
    if (this.reprise || this.gele) return;
    this.reprise = setTimeout(async () => {
      this.reprise = null;
      if (!this.dir || this.gele) return;
      const cles = [...this.aReprendre].filter(cle => cle in this.mem);
      if (!cles.length) {
        this.delaiReprise = 30000;
        return;
      }
      this.delaiReprise = Math.min(this.delaiReprise * 2, 300000);
      for (const cle of cles) this.attente.add(cle);
      await this.vider();
    }, this.delaiReprise);
  },
  /* une seule écriture à la fois : deux enregistrements rapprochés ne se croisent jamais sur le même fichier */
  file: Promise.resolve(true),
  /** Écrit tout ce qui attend, après les écritures déjà lancées ; rend vrai si tout est écrit. */
  vider() {
    const promesse = this.file.then(() => this.viderFile());
    this.file = promesse.catch(() => true);
    return promesse;
  },
  /** Écrit chaque donnée en attente dans son fichier ; en cas d'échec, garde une copie dans le navigateur.
   *  @returns {Promise<boolean>} */
  async viderFile() {
    const { cles, plusRecent } = await this.prendreCeQuiAttend();
    if (plusRecent !== null) return this.garderEnConflit(plusRecent, cles.filter(estClasse), horodatage());
    let toutEcrit = true;
    for (const cle of cles) this.enCours.add(cle);
    for (const cle of cles) {
      let texte = JSON.stringify(this.mem[cle], null, 2);
      try {
        const texteAilleurs = await this.changeAilleurs(cle);
        if (texteAilleurs != null) {
          const reunie = this.reunir(cle, texteAilleurs);
          if (!reunie) {
            await this.reprendreAilleurs(cle, texteAilleurs);
            continue;
          }
          this.mem[cle] = reunie;
          texte = JSON.stringify(reunie, null, 2);
          this.reunions.push(cle);
          setTimeout(toutRafraichir); // les sections venues de l'autre poste se voient ici
        }
        await this.ecrireSur(this.chemin(cle), texte);
        this.connus[cle] = texte;
        this.confirmerEcriture(cle, texte);
        this.ecritureReussie(cle);
      } catch (e) {
        toutEcrit = false;
        if (estClasse(cle)) {
          HorsLigne.ajouter(cle);
          try {
            localStorage.setItem(MC + ":" + cle, JSON.stringify(this.mem[cle]));
          } catch (erreurCopie) {
            JournalErreurs.rattrapee(erreurCopie, "navigateur : copie de secours de " + cle);
          }
        }
        this.echecEcriture(cle, e);
      } finally {
        this.enCours.delete(cle);
      }
    }
    return toutEcrit;
  },
  /* La page se ferme (onglet fermé, F5, PC éteint) : une écriture dans le dossier n'a pas le temps de finir.
     Les modifications en attente ou en cours d'écriture sont recopiées tout de suite dans le navigateur et
     marquées « à verser » : au prochain démarrage, elles passent dans le dossier avant toute lecture. */
  sauverAvantFermeture() {
    if (!this.dir) return;
    for (const cle of new Set([...this.attente, ...this.enCours])) {
      if (!estClasse(cle) || !(cle in this.mem)) continue;
      try {
        localStorage.setItem(MC + ":" + cle, JSON.stringify(this.mem[cle]));
        HorsLigne.ajouter(cle);
      } catch (e) {
        console.warn("fermeture", cle, e);
        JournalErreurs.rattrapee(e, "navigateur : copie de secours à la fermeture");
      }
    }
  },
  /** Lecture d'une clé qui n'est pas encore en mémoire (jours passés, pour le rapport). @param {string} cle */
  async lireCle(cle) {
    if (cle in this.mem) return this.mem[cle];
    if (this.dir) {
      const texte = await this.lire(this.chemin(cle));
      if (texte != null) {
        try {
          this.mem[cle] = this.convertir(cle, JSON.parse(texte));
          this.connus[cle] = texte;
          return this.mem[cle];
        } catch (e) {
          JournalErreurs.rattrapee(e, "fichier illisible : " + this.chemin(cle));
        }
      }
    }
    try {
      const texte = localStorage.getItem(MC + ":" + cle);
      if (texte) return (this.mem[cle] = this.convertir(cle, JSON.parse(texte)));
    } catch {
      // copie du navigateur absente ou illisible : rien à reprendre
    }
    return null;
  },
  /** Une écriture a réussi : la donnée n'est plus « à verser » et sa copie du navigateur suit.
   *  @param {string} cle @param {string} texte */
  confirmerEcriture(cle, texte) {
    // Une modification faite pendant l'écriture attend son propre enregistrement.
    if (JSON.stringify(this.mem[cle], null, 2) !== texte) return;
    HorsLigne.retirer(cle);
    this.cache(cle, this.mem[cle]);
  },
  /* Deux postes sur le même dossier (la maison et l'école, deux fenêtres) : chacun garde sa propre copie des données en
     mémoire. Pour qu'un poste n'efface jamais sans le savoir ce qu'un autre vient d'enregistrer, Glacis retient le texte
     de chaque fichier tel qu'il l'a lu ou écrit la dernière fois (connus), et relit le fichier juste avant d'écrire.
     S'il a changé entre-temps, la version de l'autre poste est reprise ici et celle de ce poste est copiée à côté
     (« ….conflit-AAAA-MM-JJ-HHMMSS ») : rien n'est écrasé, rien n'est perdu, l'enseignant est prévenu. Quand les deux
     postes ont changé des sections différentes du fichier (l'appel ici, la cantine là-bas), les deux changements sont
     simplement réunis, sans avertissement (reunirSections). Le dossier ne se
     verrouille pas : entre la relecture et l'écriture reste un instant (quelques millisecondes) où rien n'est vérifié. */
  /** @type {Record<string, string>} */
  connus: {},
  /** Retient le texte d'un fichier tel que ce poste l'a lu ou écrit (null : rien à comparer).
   *  @param {string} cle @param {string|null} texte */
  retenir(cle, texte) {
    if (texte == null) delete this.connus[cle];
    else this.connus[cle] = texte;
  },
  /** @type {{cle: string, copie: string}[]} */
  conflits: [], // les copies gardées à côté pendant cette séance : {cle, copie}
  /** @type {string[]} */
  reunions: [], // les clés dont les changements de deux postes ont été réunis pendant cette séance
  /** Le texte du fichier s'il a changé depuis que ce poste l'a lu ou écrit, sinon null. Un fichier absent ou à moitié
   *  écrit (synchronisation en cours) n'est pas un changement ; un fichier à moitié écrit est d'abord relu.
   *  @param {string} cle @returns {Promise<string|null>} */
  async changeAilleurs(cle) {
    if (!(cle in this.connus)) return null;
    let texte = await this.lire(this.chemin(cle), true);
    for (let i = 0; texte != null && !estDuJson(texte) && i < this.REPRISES.length; i++) {
      await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      texte = await this.lire(this.chemin(cle), true);
    }
    if (texte == null || !estDuJson(texte) || memeContenu(texte, this.connus[cle])) return null;
    return texte;
  },
  /** Les changements de ce poste et ceux d'un autre poste réunis, s'ils portent sur des sections différentes ; null
   *  sinon. @param {string} cle @param {string} texteAilleurs @returns {object|null} */
  reunir(cle, texteAilleurs) {
    try {
      const depart = this.convertir(cle, JSON.parse(this.connus[cle]));
      return reunirSections(depart, this.mem[cle], this.convertir(cle, JSON.parse(texteAilleurs)));
    } catch {
      return null;
    }
  },
  /** Un autre poste a enregistré ce fichier : la version de ce poste est d'abord copiée à côté (si la copie échoue,
   *  rien n'est remplacé et l'écriture est retentée plus tard), puis celle de l'autre poste est reprise ici.
   *  @param {string} cle @param {string} texteAilleurs le fichier tel que l'autre poste l'a écrit */
  async reprendreAilleurs(cle, texteAilleurs) {
    const copie = this.chemin(cle) + ".conflit-" + horodatage();
    let texteIci;
    do {
      texteIci = JSON.stringify(this.mem[cle], null, 2);
      await this.ecrire(copie, texteIci);
    } while (JSON.stringify(this.mem[cle], null, 2) !== texteIci); // modifié pendant la copie : on recopie
    this.mem[cle] = this.convertir(cle, JSON.parse(texteAilleurs));
    this.connus[cle] = texteAilleurs;
    this.attente.delete(cle);
    HorsLigne.retirer(cle);
    this.cache(cle, this.mem[cle]);
    this.ecritureReussie(cle);
    this.conflits.push({ cle, copie });
    JournalErreurs.rattrapee(
      new Error("modifié sur un autre poste"),
      "dossier : " + this.chemin(cle) + " (copie : " + copie + ")"
    );
    const poste = Dossier.autrePoste()?.poste;
    toast(
      `« ${esc(this.chemin(cle))} » a été modifié sur ${poste ? "« " + esc(poste) + " »" : "un autre poste"} pendant que vous travailliez ici. Pour ne rien écraser, Glacis reprend cette version ; vos dernières modifications sont gardées à côté, dans « ${esc(copie.split("/").pop())} ».`,
      "warn",
      15000
    );
    toutRafraichir();
  },
  /** Un autre poste est ouvert : les fichiers qu'il a enregistrés depuis sont relus ici, sauf ceux que ce poste est en
   *  train d'écrire (ceux-là passent par changeAilleurs). @returns {Promise<string[]>} les clés reprises */
  async relireModifiees() {
    /** @type {string[]} */
    const reprises = [];
    if (!this.dir || this.gele) return reprises;
    for (const cle of Object.keys(this.connus)) {
      const occupee = () => this.attente.has(cle) || this.enCours.has(cle) || this.aReprendre.has(cle);
      if (occupee()) continue;
      let texte;
      try {
        texte = await this.lire(this.chemin(cle), true);
      } catch (e) {
        JournalErreurs.rattrapee(e, "dossier : relecture de " + this.chemin(cle));
        continue;
      }
      if (texte == null || !estDuJson(texte) || memeContenu(texte, this.connus[cle]) || occupee()) continue;
      this.mem[cle] = this.convertir(cle, JSON.parse(texte));
      this.connus[cle] = texte;
      this.cache(cle, this.mem[cle]);
      reprises.push(cle);
    }
    if (reprises.length) {
      const poste = Dossier.autrePoste()?.poste;
      toast(`Modifications faites sur ${poste ? "« " + esc(poste) + " »" : "un autre poste"} reprises ici.`);
      toutRafraichir();
    }
    return reprises;
  },
  /** Le sous-dossier au bout du chemin (liste de noms), créé si demandé. @param {string[]} chemin @param {boolean} creer */
  async sousDossier(chemin, creer) {
    let dossier = this.dir;
    for (const nomSousDossier of chemin) dossier = await dossier.getDirectoryHandle(nomSousDossier, { create: creer });
    return dossier;
  },
  /** Écrit un texte dans un fichier du dossier de la classe (les sous-dossiers sont créés au besoin).
   *  @param {string} chemin @param {string|Uint8Array} texte */
  async ecrire(chemin, texte) {
    const parts = chemin.split("/"),
      nom = parts.pop();
    const dossier = await this.sousDossier(parts, true);
    const fichier = await dossier.getFileHandle(nom, { create: true });
    const ecriture = await fichier.createWritable();
    await ecriture.write(texte);
    await ecriture.close();
  },
  /** Le texte d'un fichier du dossier (null s'il manque ; strict : une autre erreur est relancée).
   *  @param {string} chemin @param {boolean} [strict] @returns {Promise<string|null>} */
  async lire(chemin, strict = false) {
    try {
      const parts = chemin.split("/"),
        nom = parts.pop();
      const dossier = await this.sousDossier(parts, false);
      const fichier = await dossier.getFileHandle(nom);
      return await (await fichier.getFile()).text();
    } catch (/** @type {*} */ e) {
      if (strict && e.name !== "NotFoundError") throw e;
      return null;
    }
  },
  /** Charger, 1 : ce qui a été fait sans le dossier (clés de HorsLigne) passe d'abord dans le dossier. @param {string[]} aVerser */
  async verserHorsLigne(aVerser) {
    for (const cle of aVerser) {
      const valeur =
        cle in this.mem
          ? this.mem[cle]
          : (() => {
              try {
                return this.convertir(cle, JSON.parse(/** @type {string} */ (localStorage.getItem(MC + ":" + cle))));
              } catch {
                return null;
              }
            })();
      if (valeur != null) {
        this.mem[cle] = valeur;
        const texte = JSON.stringify(valeur, null, 2);
        try {
          await this.ecrireSur(this.chemin(cle), texte);
          this.connus[cle] = texte;
          this.confirmerEcriture(cle, texte);
          this.ecritureReussie(cle);
        } catch (e) {
          this.echecEcriture(cle, e);
        }
      }
    }
  },
  /** Charger, 2 : le texte de chaque fichier (null : absent) ; une erreur de lecture déconnecte le dossier.
   *  @param {string[]} cles @param {string[]} aVerser @returns {Promise<Record<string, string|null>>} */
  async lireCles(cles, aVerser) {
    /** @type {Record<string, string|null>} */
    const textes = {};
    for (const cle of cles) {
      if (aVerser.includes(cle)) continue; // même en échec : ne pas remplacer la copie récente par l'ancien fichier
      try {
        textes[cle] = await this.lire(this.chemin(cle), true);
      } catch (e) {
        this.dir = null;
        toast(
          "Dossier déconnecté : impossible de lire " + this.chemin(cle) + ". Vérifiez son accès puis reconnectez-le.",
          "warn",
          9000
        );
        throw e;
      }
    }
    return textes;
  },
  /** Charger, 3 : un fichier qui reste illisible est copié à côté (« ….illisible-AAAA-MM-JJ-HHMM ») avant d'être remplacé.
   *  @param {string} cle @param {string} texte @param {*} e */
  async garderIllisible(cle, texte, e) {
    const date = new Date(),
      deuxChiffres = (/** @type {number} */ nombre) => String(nombre).padStart(2, "0"),
      copie =
        this.chemin(cle) +
        ".illisible-" +
        date.getFullYear() +
        "-" +
        deuxChiffres(date.getMonth() + 1) +
        "-" +
        deuxChiffres(date.getDate()) +
        "-" +
        deuxChiffres(date.getHours()) +
        deuxChiffres(date.getMinutes());
    JournalErreurs.rattrapee(e, "dossier : " + this.chemin(cle) + " illisible (copie : " + copie + ")");
    try {
      await this.ecrire(copie, texte);
    } catch (erreurCopie) {
      JournalErreurs.rattrapee(erreurCopie, "dossier : copie de " + this.chemin(cle) + " illisible");
    }
    toast(
      "Fichier illisible : " +
        this.chemin(cle) +
        ". Une copie a été gardée dans le dossier (" +
        copie.split("/").pop() +
        ").",
      "warn",
      9000
    );
  },
  /** Lit toutes les données du dossier, en prenant garde au dossier synchronisé (étapes ci-dessous). @param {string[]} cles */
  async charger(cles) {
    /* ce qui a été fait sans le dossier passe d'abord dans le dossier (c'est la version la plus récente) */
    const aVerser = this.aVerserDansLeDossier(HorsLigne.liste());
    await this.verserHorsLigne(aVerser);
    /* Dossier synchronisé (Nuage, Insync, OneDrive). Pendant que le client de synchronisation remplace un
       fichier, celui-ci peut être un instant absent ou à moitié écrit. Le recréer aussitôt avec les valeurs par défaut
       pourrait remplacer une vraie liste d'élèves par une liste vide. Avant de conclure, on relit donc (mêmes
       attentes que les écritures) un fichier illisible, et un fichier absent que ce poste a déjà vu dans ce dossier
       (« vus », gardé dans le navigateur : un fichier qui n'a jamais existé, dans un dossier neuf ou la classe de
       démonstration, est créé sans attendre). Un fichier qui reste illisible est d'abord copié à côté
       (« ….illisible-AAAA-MM-JJ-HHMM ») pour que rien ne soit perdu. */
    const textes = await this.lireCles(cles, aVerser);
    /* Les fichiers d'un format plus ancien sont copiés dans « sauvegardes/ » puis réécrits (coeur/format-dossier.js). */
    await this.migrer(textes);
    const cleVus = MC + "-fichiers-vus",
      nomDossier = this.dir.name || "";
    /** @type {Record<string, string[]>} */
    let tousVus = {};
    try {
      tousVus = JSON.parse(/** @type {string} */ (localStorage.getItem(cleVus))) || {};
    } catch (e) {
      JournalErreurs.rattrapee(e, "navigateur : fichiers vus du dossier");
    }
    const vus = new Set(tousVus[nomDossier] || []);
    for (const cle of cles) {
      if (aVerser.includes(cle)) continue;
      const texte = await this.relireSiIllisible(cle, textes[cle], vus);
      if (texte != null) {
        let donnee;
        try {
          donnee = JSON.parse(texte);
        } catch (e) {
          await this.garderIllisible(cle, texte, e);
          continue;
        }
        const converti = ConversionNoms.convertir(ConversionNoms.sourceDeCle(cle), donnee); // un fichier relu après une reprise
        this.mem[cle] = converti.valeur;
        this.cache(cle, converti.valeur, converti.change ? undefined : texte);
        this.retenir(cle, converti.change ? null : texte); // un fichier converti sera comparé après sa réécriture
        vus.add(this.chemin(cle));
      } else if (this.lectureSeule)
        delete this.mem[cle]; // la valeur par défaut, sans créer le fichier
      else {
        const texteCree = JSON.stringify(this.get(cle), null, 2);
        await this.ecrire(this.chemin(cle), texteCree);
        this.connus[cle] = texteCree;
        vus.add(this.chemin(cle));
      } // première fois : on crée le fichier
    }
    try {
      tousVus[nomDossier] = [...vus];
      localStorage.setItem(cleVus, JSON.stringify(tousVus));
    } catch (e) {
      JournalErreurs.rattrapee(e, "navigateur : fichiers vus du dossier");
    }
  },
  /** Relit un fichier illisible, ou absent alors que ce poste l'a déjà vu dans ce dossier (dossier synchronisé : voir
   *  charger), après chaque attente de REPRISES ; rend le dernier texte lu.
   *  @param {string} cle @param {string|null|undefined} texte le texte de la première lecture @param {Set<string>} vus */
  async relireSiIllisible(cle, texte, vus) {
    for (let i = 0; !lisible(texte) && (texte != null || vus.has(this.chemin(cle))) && i < this.REPRISES.length; i++) {
      await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      try {
        texte = await this.lire(this.chemin(cle), true);
      } catch (e) {
        JournalErreurs.rattrapee(e, "dossier : relecture de " + this.chemin(cle));
      }
    }
    return texte;
  },
  /* le navigateur oublie les données de la classe, sauf celles qui restent à verser */
  purgerNavigateur() {
    const attente = new Set(HorsLigne.liste()),
      prefixe = MC + ":";
    siLeNavigateurLePermet(() => {
      for (const cleNavigateur of Object.keys(localStorage))
        if (
          cleNavigateur.startsWith(prefixe) &&
          estClasse(cleNavigateur.slice(prefixe.length)) &&
          !attente.has(cleNavigateur.slice(prefixe.length))
        )
          localStorage.removeItem(cleNavigateur);
    });
  },
};

/** Le dossier « Glacis » : choisir, brancher, recharger, lire, écrire, poste, declarerSuite ; prudences du dossier synchronisé. */
const Dossier = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /* ce qui suit la lecture du dossier, une fois ses données chargées : relire les cahiers journaux
     (journee/cahier-journal.js), puis l'index des documents (documents/documents.js), puis la sauvegarde automatique
     (coeur/sauvegardes.js). Chacun le déclare (Dossier.declarerSuite) : le stockage ne connaît pas ces modules
     (chacun chez soi). */
  /** @type {Record<string, Function>} */
  suites: {},
  /** @param {"cahiers"|"documents"|"sauvegarde"} nom @param {Function} suite fonction asynchrone */
  declarerSuite(nom, suite) {
    this.suites[nom] = suite;
  },
  /* ce qui doit se faire avant de lire les données du dossier : terminer une restauration interrompue
     (coeur/sauvegardes.js). Déclaré par son module, comme les suites. */
  /** @type {Record<string, Function>} */
  prealables: {},
  /** @param {"restauration"} nom @param {Function} prealable fonction asynchrone, qui ne lance jamais d'erreur */
  declarerPrealable(nom, prealable) {
    this.prealables[nom] = prealable;
  },
  /** Lance une suite déclarée ; son échec est noté dans le journal des erreurs, sans arrêter les suites suivantes.
   *  @param {"cahiers"|"documents"|"sauvegarde"} nom @returns {Promise<void>} */
  async lancerSuite(nom) {
    try {
      await this.suites[nom]?.();
    } catch (erreur) {
      JournalErreurs.rattrapee(erreur, "dossier : suite « " + nom + " »");
    }
  },
  supporte: typeof window.showDirectoryPicker === "function" || AppliBureau.actif,
  /** @type {*} */
  nom: null,
  /** @type {*} */
  handle: null,
  donneesLues: false, // vrai quand les données de la classe ont été lues dans le dossier (fin de brancher)
  /** Vrai si un dossier a déjà été relié sur ce poste. */
  relie() {
    try {
      return localStorage.getItem(MC + "-dossier") === "1";
    } catch {
      return false;
    }
  },
  /** Vrai tant qu'un dossier est relié sur ce poste sans que ses données soient lues : dossier absent au démarrage
   *  (Nuage pas encore lancé, accès à redonner) ou lecture en cours. Pendant ce temps, Glacis ne voit que des
   *  valeurs par défaut : ce qui se fait tout seul attend (une écriture partirait dans le dossier à son retour et
   *  remplacerait le vrai fichier). @returns {boolean} */
  enAttente() {
    const lectureEnCours = !!Store.dir;
    return !this.donneesLues && (this.relie() || lectureEnCours);
  },
  /* identifiant caché de cet ordinateur : deux postes du même type (deux « PC Windows ») restent distincts */
  posteId() {
    try {
      let identifiant = localStorage.getItem(MC + "-poste-id");
      if (!identifiant) {
        identifiant = crypto.randomUUID?.() || String(Math.random()).slice(2);
        localStorage.setItem(MC + "-poste-id", identifiant);
      }
      return identifiant;
    } catch {
      return "";
    }
  },
  /** Le nom de ce poste (choisi dans les Réglages, sinon deviné : « PC Windows », « Mac »…). */
  poste() {
    let nomPoste = localStorage.getItem(MC + "-poste");
    if (!nomPoste) {
      const motif = Object.keys(NOMS_DE_POSTE).find(nom => navigator.userAgent.includes(nom));
      nomPoste = motif ? NOMS_DE_POSTE[motif] : "Ordinateur";
      localStorage.setItem(MC + "-poste", nomPoste);
    }
    return nomPoste;
  },
  /** Fait choisir le dossier de la classe, puis le branche. */
  async choisir() {
    if (DEMO) {
      toast("La classe de démonstration ne se relie à aucun dossier : elle ne garde rien.", "warn", 7000);
      return false;
    } // jamais le vrai dossier dans la classe fictive
    if (!this.supporte) {
      toast(
        "Ce navigateur ne permet pas d'utiliser un dossier. Utilisez Edge, ou activez « native file system API » dans brave://flags.",
        "warn",
        9000
      );
      return false;
    }
    try {
      /* application de bureau : le chemin choisi est retenu sur ce poste (pas de permission à redonner) */
      if (AppliBureau.actif) {
        const dossierAppli = await AppliBureau.choisirDossier();
        if (!dossierAppli) return false;
        this.handle = dossierAppli;
        return await this.brancher(dossierAppli);
      }
      const dossierChoisi = await /** @type {*} */ (window).showDirectoryPicker({ id: MC + "", mode: "readwrite" });
      await DossierRetenu.set("dossier", dossierChoisi);
      this.handle = dossierChoisi;
      return await this.brancher(dossierChoisi);
    } catch (/** @type {*} */ e) {
      if (e.name !== "AbortError") toast("Dossier non accessible : " + e.message, "warn");
      return false;
    }
  },
  /** Branche le dossier : sous-dossiers, autres postes, lecture des données, puis la suite (cahiers, documents…).
   *  @param {*} dossier le dossier choisi (navigateur ou application de bureau) */
  async brancher(dossier) {
    /* application : un dossier absent (synchronisation arrêtée, clé débranchée) n'est jamais recréé vide */
    if (dossier instanceof DossierBureau && !(await AppliBureau.appeler("infos", { chemin: dossier.chemin }))?.dossier)
      throw new DOMException("Dossier introuvable : " + dossier.chemin, "NotFoundError");
    Store.dir = dossier;
    this.nom = dossier.name;
    await Store.verifierFormat(true);
    if (!Store.lectureSeule)
      for (const sousDossier of SOUS_DOSSIERS) await dossier.getDirectoryHandle(sousDossier, { create: true });
    await this.verifierVerrou();
    if (!Store.lectureSeule) for (const prealable of Object.values(this.prealables)) await prealable();
    this.donneesLues = false;
    await Store.charger(CLES());
    this.donneesLues = true;
    siLeNavigateurLePermet(() => localStorage.setItem(MC + "-dossier", "1"));
    Store.purgerNavigateur();
    this.ecrireVerrou();
    clearInterval(/** @type {*} */ (this)._minuterieVerrou);
    /** @type {*} */ (this)._minuterieVerrou = setInterval(() => this.ecrireVerrou(), 60000);
    toutRafraichir();
    this.lancerSuite("cahiers")
      .then(() => this.lancerSuite("documents"))
      .then(/** @type {() => *} */ (() => Store.lectureSeule || this.lancerSuite("sauvegarde")));
    await Crochets.attendre("dossier:branche", Store.dir); // thèmes du dossier, archives du cahier journal…
    return true;
  },
  /* Deux postes ouverts en même temps : chaque poste écrit chaque minute SON fichier
     reglages/postes/<identifiant>.json (un fichier par poste : pas de conflit de synchronisation) et lit ceux des autres.
     Un autre poste vu depuis moins de 3 minutes suspend les écritures automatiques (métiers de la nouvelle semaine,
     actions « Automatique » de l'assistant) : elles restent proposées, à faire d'un clic, sur le poste où l'on travaille.
     reglages/poste-actif.json reste écrit et lu pour les postes qui n'ont pas encore leur propre fichier. L'heure lue est celle de l'autre
     poste : deux horloges très décalées faussent la mesure. */
  ACTIF_MIN: 3,
  /** @type {{poste: string, vuA: number, fichier: string}[]} */
  autres: [],
  /** Un autre poste vu depuis moins de 3 minutes (null : aucun). */
  autrePoste() {
    const instant = Date.now();
    return this.autres.find(poste => instant - poste.vuA < this.ACTIF_MIN * 60000) || null;
  },
  /** Lit les fichiers des autres postes ouverts sur ce dossier ; rend le plus récent encore actif. */
  async lirePostes() {
    /** @type {{poste: string, vuA: number, fichier: string}[]} */
    const vus = [],
      moi = this.posteId(),
      garder = (/** @type {*} */ fiche, /** @type {string} */ fichier) => {
        const instant = Date.parse(fiche?.maj);
        if (instant) vus.push({ poste: String(fiche.poste || "un autre poste"), vuA: instant, fichier });
      };
    try {
      const dossierPostes = await Store.sousDossier(["reglages", "postes"], true);
      for await (const [nom, entree] of dossierPostes.entries()) {
        if (entree.kind !== "file" || !nom.endsWith(".json") || nom.startsWith(".") || nom === moi + ".json") continue; // « ._… » : fichiers cachés du Mac
        try {
          const fiche = JSON.parse(await (await entree.getFile()).text());
          if (fiche.id !== moi) garder(fiche, nom);
        } catch (e) {
          JournalErreurs.rattrapee(e, "postes : fichier illisible reglages/postes/" + nom);
        }
      }
      const texte = await Store.lire("reglages/poste-actif.json");
      if (texte) {
        const fiche = JSON.parse(texte);
        if (fiche.id ? fiche.id !== moi : fiche.poste !== this.poste()) garder(fiche, "poste-actif.json");
      } // anciens fichiers : par le nom
    } catch (e) {
      JournalErreurs.rattrapee(e, "postes : lecture des postes ouverts");
    }
    this.autres = vus.sort((premier, second) => second.vuA - premier.vuA);
    return this.autrePoste();
  },
  /** Prévient si Glacis semble ouvert sur un autre poste avec le même dossier. */
  async verifierVerrou() {
    const autre = await this.lirePostes();
    if (autre)
      toast(
        `Glacis est peut-être ouvert sur « ${esc(autre.poste)} ». Fermez-le là-bas pour éviter les doublons dans le dossier synchronisé ; d'ici là, rien n'est fait tout seul sur ce poste (métiers, actions automatiques).`,
        "warn",
        12000
      );
  },
  /** Écrit chaque minute le fichier de ce poste (nom, identifiant, heure). */
  ecrireVerrou() {
    if (!Store.dir || Store.lectureSeule) return;
    const fiche = JSON.stringify({ poste: this.poste(), id: this.posteId(), maj: new Date().toISOString() });
    Store.ecrire("reglages/poste-actif.json", fiche).catch(erreur =>
      JournalErreurs.rattrapee(erreur, "postes : écriture de poste-actif.json")
    );
    Store.ecrire(`reglages/postes/${this.posteId()}.json`, fiche).catch(erreur =>
      JournalErreurs.rattrapee(erreur, "postes : écriture du fichier de ce poste")
    );
    this.lirePostes()
      .then(autre => autre && Store.relireModifiees())
      .catch(erreur => JournalErreurs.rattrapee(erreur, "postes : relecture des fichiers d'un autre poste"));
  },
  /** Relit tout le dossier (bouton « Recharger depuis le dossier »). */
  async recharger() {
    if (!Store.dir) return;
    await Store.vider();
    await Store.verifierFormat();
    await Store.charger(CLES());
    toutRafraichir();
    await this.lancerSuite("cahiers");
    this.lancerSuite("documents");
    toast("Données rechargées depuis le dossier.");
    await Crochets.attendre("dossier:recharge");
  },
};

/* à la fermeture : copie immédiate de ce qui n'est pas encore écrit, puis tentative d'écriture */
window.addEventListener("pagehide", () => {
  try {
    Store.sauverAvantFermeture();
    Store.vider().catch(() => {});
  } catch (e) {
    console.warn(e);
    JournalErreurs.rattrapee(e, "navigateur : copie de secours à la fermeture");
  }
});

export {
  PREFS_DEFAUT,
  SOUS_DOSSIERS,
  CLES,
  CHEMINS,
  DEFAUTS,
  declarerDonnee,
  changerDefaut,
  HorsLigne,
  DossierRetenu,
  Store,
  Dossier,
};

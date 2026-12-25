/* Stockage : la mémoire des données de la classe (Store), le dossier « Glacis » (Dossier : choisir, brancher,
   recharger).
   Couche : socle (coeur/). Emploie appli-bureau.js, les données par défaut et les messages ; employé par presque tous les modules.
   Données : les fichiers du dossier de la classe (le propriétaire de chaque fichier est dans docs/reference/DONNEES.md),
     lus et écrits par les parties de Store ; clés du navigateur PREFIXE_DES_CLES + « -dossier » et PREFIXE_DES_CLES + « : » (copie
     de secours) ; le reste de ce que garde le navigateur est dans stockage-navigateur.js.
   Accroches : annonce le branchement du dossier (Dossier.declarerSuite) ; ce qui le précède (Dossier.declarerPrealable).
   Pourquoi ainsi : Store et Dossier sont écrits en plusieurs fichiers voisins, un par sujet, qui leur ajoutent leurs
     membres (declarerPartie) : les écritures (stockage-ecritures.js), les fichiers et la lecture du dossier
     (stockage-fichiers.js), les deux postes (stockage-postes.js) ; le format du dossier (stockage-format.js) est rangé
     dans Store dès sa création. Ce module n'importe pas ses parties (ce sont elles qui l'importent) : aucune boucle, et
     les autres modules continuent de tout prendre ici. */
import { AppliBureau, DossierBureau } from "./appli-bureau.js";
import { toutRafraichir } from "./application.js";
import { COULEURS_COMMUNES } from "./coeur-couleurs.js";
import { ConversionNoms } from "./conversion-noms.js";
import { Crochets } from "./crochets.js";
import { EDT_DEFAUT, ELEVES_DEFAUT } from "./donnees-par-defaut.js";
import { DroitsAcces } from "./droits-acces.js";
import { DEMO, PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { FormatStockage } from "./stockage-format.js";
import { DossierRetenu, HorsLigne, siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Les préférences de départ (section « prefs » de Store). themeAuto : faux (un seul thème d'origine, Glacis) */
const PREFS_DEFAUT = {
  themeAuto: false,
  theme: "glacis",
  minuteur: { couleur: COULEURS_COMMUNES.minuteur, son: true },
};
const TIRAGE_DEFAUT = { passes: [], nombre: 1 };
/** Les sous-dossiers du dossier de la classe, créés au branchement ; les modules en ajoutent par ajouterSousDossier. */
const SOUS_DOSSIERS = ["reglages", "calendrier", "cahier-journal", "suivi", "rapports", "documents", "sauvegardes"];
/** Un module ajoute un sous-dossier à ceux que le branchement crée (chacun chez soi : aucun module n'écrit dans
 *  SOUS_DOSSIERS). @param {string} nom le nom du sous-dossier (« themes ») */
function ajouterSousDossier(nom) {
  SOUS_DOSSIERS.push(nom);
}
/** Les clés des fichiers du dossier de la classe lus au départ, celle du jour comprise : toutes les données déclarées
 *  (declarerDonnee), sauf celles qu'un module enregistre à sa façon (Store.gerer) et relit lui-même. La liste se déduit
 *  des déclarations : une donnée oubliée ici serait remplacée par sa valeur par défaut. En mode remplaçant, les données
 *  fermées ne sont pas lues (coeur/droits-acces.js). @returns {string[]} */
const CLES = () =>
  [...Object.keys(CHEMINS).filter(cle => !(cle in Store.gestionnaires)), Store.cleJour()].filter(cle =>
    DroitsAcces.lisible(cle)
  );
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
/** @type {Record<string, *>} quelconques ici : chaque module connaît la forme de la sienne */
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
 *  @param {unknown} defaut la valeur tant que le fichier n'existe pas
 *  @param {{gros?: boolean}} o gros : gardé à part dans le navigateur (Store.GROS : thèmes, sons, fiches de l'Atelier) */
function declarerDonnee(cle, chemin, defaut, { gros = false } = {}) {
  CHEMINS[cle] = chemin;
  DEFAUTS[cle] = defaut;
  if (gros) Store.GROS.add(cle);
}
/** Change la valeur par défaut d'une donnée déjà déclarée (l'édition Remplaçant : son emploi du temps).
 *  @param {string} cle @param {unknown} defaut */
function changerDefaut(cle, defaut) {
  DEFAUTS[cle] = defaut;
}

/* Les DONNÉES DE LA CLASSE (élèves, appel, cantine, cahier journal, métiers, plans…) vivent dans le dossier
   « Glacis ». Le navigateur n'en garde rien quand le dossier est relié. S'il ne l'est pas (ou s'il est
   momentanément inaccessible), le navigateur garde une copie, versée dans le dossier dès qu'il revient.
   Seuls les réglages de l'appareil (préférences d'affichage, sons, thèmes) restent aussi dans le navigateur. */
const NAVIGATEUR_AUSSI = new Set(["prefs", "sons", "themes"]);
/** Vrai si la donnée est celle de la classe (pas un réglage de l'appareil). @param {string} cle */
const estClasse = cle => !NAVIGATEUR_AUSSI.has(cle);

/** Ce que les parties ajoutent à Store (leurs membres sont décrits dans chaque partie).
 *  @typedef {import("./stockage-ecritures.js").MembresDesEcritures & import("./stockage-fichiers.js").MembresDesFichiers
 *    & import("./stockage-postes.js").MembresDesPostes} PartiesDuStore */
/** Les membres de Store écrits dans ce module : la mémoire, la copie du navigateur, set et get. */
const BaseDuStore = {
  ...FormatStockage, // le numéro de format et la lecture seule (coeur/stockage-format.js)
  /** Une partie de Store écrite dans un module voisin (stockage-ecritures.js, stockage-fichiers.js, stockage-postes.js)
   *  y ajoute ses membres ; elle ne peut pas en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const nom of Object.keys(partie)) {
      if (Object.hasOwn(this, nom))
        throw new Error(`Store.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[nom] = /** @type {Record<string, unknown>} */ (partie)[nom];
    }
  },
  /** Plus aucune écriture à partir d'ici (réinitialisation : demarrage/reinitialisation.js) : les écritures en attente
   *  sont abandonnées. */
  geler() {
    clearTimeout(this.minuterie);
    this.attente.clear();
    this.gele = true;
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi).
   *  @param {{dir?: DossierDeLaClasse | null, memoire?: Record<string, unknown>, connus?: Record<string, string>,
   *    fermees?: Record<string, unknown>}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Oublie les fichiers des jours gardés en mémoire : ils seront relus dans le dossier (la classe de démonstration, dont
   *  les journées avancent toutes seules). */
  oublierLesJours() {
    const sansLesJours = (/** @type {Record<string, unknown>} */ parCle) =>
      Object.fromEntries(Object.entries(parCle).filter(([cle]) => !cle.startsWith("jour:")));
    this.memoire = sansLesJours(this.memoire);
    this.connus = /** @type {Record<string, string>} */ (sansLesJours(this.connus));
  },
  /** Le dossier de la classe : un dossier du navigateur, de l'application de bureau (DossierBureau) ou son enveloppe en lecture seule ; null : aucun.
   *  @type {DossierDeLaClasse | null} */
  dir: null,
  /** les données lues ou changées, par clé : quelconques pour ce module (« * »), voir get @type {Record<string, *>} */
  memoire: {},
  /** La valeur par défaut rendue à la place d'une donnée fermée (mode remplaçant), par clé : toujours le même objet, pour
   *  les écrans qui comparent. Jamais dans la mémoire, d'où elle pourrait être enregistrée. @type {Record<string, unknown>} */
  fermees: {},
  /** Le texte de chaque fichier tel que ce poste l'a lu ou écrit la dernière fois, par clé (comparé avant d'écrire :
   *  stockage-postes.js). Une clé absente : la valeur en mémoire ne vient pas du fichier.
   *  @type {Record<string, string>} */
  connus: {},
  /** Le texte de chaque valeur par défaut mise en mémoire faute d'avoir lu le fichier, par clé : la version de départ des
   *  changements faits ici, quand il faut les réunir avec un fichier qui existait (stockage-postes.js, reunir).
   *  @type {Record<string, string>} */
  departs: {},
  /** @type {Set<string>} */
  attente: new Set(),
  /** @type {?ReturnType<typeof setTimeout>} */
  minuterie: null,
  cleJour(date = maintenant()) {
    return "jour:" + texteDeLaDate(date);
  },
  /** Le fichier d'une donnée dans le dossier. @param {string} cle @returns {string} */
  chemin(cle) {
    return cle.startsWith("jour:") ? `suivi/${cle.slice(5)}.json` : CHEMINS[cle];
  },
  /** Une donnée lue (fichier, navigateur) passe aux noms entiers des propriétés (décision du 4 décembre
   *  2026 : les anciens noms courts sont relus). @param {string} cle clé de Store @param {unknown} valeur @returns {*} */
  convertir(cle, valeur) {
    return ConversionNoms.convertir(ConversionNoms.sourceDeCle(cle), valeur).valeur;
  },
  /** Une donnée de la classe : en mémoire, sinon la copie du navigateur, sinon la valeur par défaut.
   *  Ce module ne connaît pas la forme de la donnée : l'appelant la dit, en typant la constante qui la reçoit
   *  (docs/REGLES_DU_CODE.md § 7) ; sans cela, elle reste quelconque.
   *  @template [Donnee=any]
   *  @param {string} cle @param {Donnee} [defaut] @returns {Donnee} */
  get(cle, defaut) {
    if (!DroitsAcces.lisible(cle))
      return /** @type {Donnee} */ (this.fermees[cle] ??= structuredClone(defaut ?? DEFAUTS[cle] ?? {}));
    if (cle in this.memoire) return this.memoire[cle];
    try {
      const texte = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle);
      if (texte) return (this.memoire[cle] = this.convertir(cle, JSON.parse(texte)));
    } catch {
      // copie du navigateur absente ou illisible : on part de la valeur par défaut
    }
    this.memoire[cle] = structuredClone(/** @type {Donnee} */ (defaut ?? DEFAUTS[cle] ?? {}));
    this.departs[cle] = JSON.stringify(this.memoire[cle]);
    delete this.connus[cle]; // la mémoire ne vient plus du fichier : il sera lu avant d'être écrit
    return this.memoire[cle];
  },
  /* les grosses données (collections de thèmes avec photos) dépassent vite la place du stockage local (5 Mo) :
     elles sont gardées dans la base du navigateur (IndexedDB), qui n'a pas cette limite */
  GROS: new Set(["themes"]),
  /** Garde (ou efface) la copie de la donnée dans le navigateur, selon que le dossier est relié.
   *  @param {string} cle @param {unknown} valeur @param {string} [texte] le texte déjà écrit de la donnée */
  cache(cle, valeur, texte) {
    if (this.dir && estClasse(cle) && !HorsLigne.liste().includes(cle)) {
      siLeNavigateurLePermet(() => localStorage.removeItem(PREFIXE_DES_CLES + ":" + cle));
      if (this.GROS.has(cle)) DossierRetenu.set("store:" + cle, undefined); // sinon une vieille copie reviendrait
      return;
    } // sauf une écriture encore en échec
    if (this.GROS.has(cle)) {
      DossierRetenu.set("store:" + cle, valeur);
      siLeNavigateurLePermet(() => localStorage.removeItem(PREFIXE_DES_CLES + ":" + cle));
      return;
    }
    try {
      localStorage.setItem(PREFIXE_DES_CLES + ":" + cle, texte ?? JSON.stringify(valeur));
    } catch (e) {
      console.warn("stockage local plein", cle, e);
      JournalErreurs.rattrapee(e, "navigateur : stockage local plein");
    }
  },
  /** Met en mémoire les grosses données gardées par le navigateur (thèmes, sons, fiches de l'Atelier). Une copie dans
   *  le stockage local passe devant celle de la base : ranger dans la base efface le stockage local, donc ce qui s'y
   *  trouve est plus récent (copie de secours faite à la fermeture de la page). */
  async prechargerGros() {
    for (const cle of this.GROS) {
      try {
        const texte = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle);
        if (texte) {
          this.memoire[cle] = this.convertir(cle, JSON.parse(texte));
          delete this.departs[cle]; // une copie d'une autre séance : sa version de départ n'est pas connue
          this.cache(cle, this.memoire[cle]);
          continue;
        }
        const valeur = await DossierRetenu.get("store:" + cle);
        if (valeur === undefined) continue;
        this.memoire[cle] = this.convertir(cle, valeur);
        delete this.departs[cle];
      } catch (e) {
        console.warn(e);
        JournalErreurs.rattrapee(e, "navigateur : relecture du stockage local");
      }
    }
  },
  /** Une écriture que le mode remplaçant ne permet pas : rien ne change, et l'écran le dit (au plus une fois par minute).
   *  @param {string} cle */
  refuser(cle) {
    if (Date.now() - this.refusDit < 60000) return;
    this.refusDit = Date.now();
    console.info("mode remplaçant : écriture refusée", cle);
    toast("Mode remplaçant : ce que l'enseignant a préparé n'est pas modifié.", "warn");
  },
  refusDit: 0, // l'heure du dernier refus dit à l'écran
  gele: false, // réinitialisation en cours : plus aucune écriture, seulement la mémoire
  /** @type {Record<string, (avant: any, valeur: any) => void>} */
  gestionnaires: {}, // clés enregistrées autrement (ex. « themes » : un fichier par collection)
  /** @template Donnee @param {string} cle @param {(avant: Donnee, valeur: Donnee) => void} gestionnaire */
  gerer(cle, gestionnaire) {
    this.gestionnaires[cle] = gestionnaire;
  },
  /** Change une donnée : en mémoire, dans le navigateur, puis dans le dossier un peu plus tard (écritures
   *  groupées). @param {string} cle @param {*} valeur quelconque pour ce module, comme pour get
   *  @param {{enseignant?: boolean}} [options] enseignant : en mode remplaçant, ce changement vient quand même de
   *  l'enseignant (le cahier journal qu'il a déposé dans le dossier) ; il s'enregistre donc comme d'habitude */
  set(cle, valeur, { enseignant = false } = {}) {
    const droit = enseignant ? "ouvert" : DroitsAcces.droit(cle);
    if (droit === "lecture" || droit === "ferme") return this.refuser(cle);
    if (this.gele || droit === "passager") {
      this.memoire[cle] = valeur;
      return;
    }
    const gestionnaire = this.gestionnaires[cle];
    if (gestionnaire) {
      const avant = this.memoire[cle];
      this.memoire[cle] = valeur;
      this.cache(cle, valeur);
      gestionnaire(avant, valeur);
      return;
    }
    this.memoire[cle] = valeur;
    this.cache(cle, valeur);
    if (!this.dir && estClasse(cle) && Dossier.relie()) Store.noterAVerser(cle); // à verser dans le dossier à son retour
    if (this.lectureSeule) this.avertirLectureSeule();
    else if (this.dir) {
      this.attente.add(cle);
      clearTimeout(this.minuterie);
      this.minuterie = setTimeout(() => Store.vider(), 700);
    }
  },
};
/** Les données de la classe : get(clé), set(clé, valeur), declarerDonnee ; la mémoire, le dossier, la copie de secours.
 *  C'est BaseDuStore, vu avec les membres que ses parties y ajoutent (declarerPartie). */
const Store = /** @type {typeof BaseDuStore & PartiesDuStore} */ (BaseDuStore);

/** La minuterie qui réécrit chaque minute le fichier de ce poste. @typedef {{_minuterieVerrou?: ReturnType<typeof setInterval>}} VerrouDuPoste */
/** Les membres de Dossier écrits dans ce module : choisir, brancher, recharger, declarerSuite. */
const BaseDuDossier = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {{handle?: ?DossierChoisi}} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de Dossier écrite dans un module voisin (stockage-postes.js) y ajoute ses membres ; elle ne peut pas en
   *  remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const nom of Object.keys(partie)) {
      if (Object.hasOwn(this, nom))
        throw new Error(`Dossier.${nom} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[nom] = /** @type {Record<string, unknown>} */ (partie)[nom];
    }
  },
  /* ce qui suit la lecture du dossier, une fois ses données chargées : relire les cahiers journaux
     (journee/cahier-journal.js), puis l'index des documents (documents/documents.js), puis la sauvegarde automatique
     (coeur/sauvegardes.js). Chacun le déclare (Dossier.declarerSuite) : le stockage ne connaît pas ces modules
     (chacun chez soi). */
  /** @type {Record<string, () => Promise<unknown>>} */
  suites: {},
  /** @param {"cahiers"|"documents"|"sauvegarde"} nom @param {() => Promise<unknown>} suite */
  declarerSuite(nom, suite) {
    this.suites[nom] = suite;
  },
  /* ce qui doit se faire avant de lire les données du dossier : terminer une restauration interrompue
     (coeur/sauvegardes.js). Déclaré par son module, comme les suites. */
  /** @type {Record<string, () => Promise<unknown>>} */
  prealables: {},
  /** @param {"restauration"} nom @param {() => Promise<unknown>} prealable une fonction qui ne lance jamais d'erreur */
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
  /** @type {?string} */
  nom: null,
  /** @type {?DossierChoisi} */
  handle: null,
  donneesLues: false, // vrai quand les données de la classe ont été lues dans le dossier (fin de brancher)
  /** Vrai si un dossier a déjà été relié sur ce poste. */
  relie() {
    try {
      return localStorage.getItem(PREFIXE_DES_CLES + "-dossier") === "1";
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
      const dossierChoisi = await /** @type {Required<Window>} */ (window).showDirectoryPicker({
        id: PREFIXE_DES_CLES + "",
        mode: "readwrite",
      });
      await DossierRetenu.set("dossier", dossierChoisi);
      this.handle = dossierChoisi;
      return await this.brancher(dossierChoisi);
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "AbortError")
        toast("Dossier non accessible : " + /** @type {Error} */ (e).message, "warn");
      return false;
    }
  },
  /** Branche le dossier : sous-dossiers, autres postes, lecture des données, puis la suite (cahiers, documents…).
   *  @param {DossierDeLaClasse | DossierBureau} dossier le dossier choisi (navigateur ou application de bureau) */
  async brancher(dossier) {
    /* application : un dossier absent (synchronisation arrêtée, clé débranchée) n'est jamais recréé vide */
    if (dossier instanceof DossierBureau && !(await AppliBureau.appeler("infos", { chemin: dossier.chemin }))?.dossier)
      throw new DOMException("Dossier introuvable : " + dossier.chemin, "NotFoundError");
    Store.dir = dossier;
    this.nom = dossier.name;
    await Store.verifierFormat(true);
    if (!Store.lectureSeule)
      for (const sousDossier of SOUS_DOSSIERS) await dossier.getDirectoryHandle(sousDossier, { create: true });
    await Dossier.verifierVerrou();
    if (!Store.lectureSeule) for (const prealable of Object.values(this.prealables)) await prealable();
    this.donneesLues = false;
    await Store.charger(CLES());
    Store.dir = DroitsAcces.dossier(/** @type {DossierDeLaClasse} */ (Store.dir)); // mode remplaçant : le dossier filtré
    this.donneesLues = true;
    siLeNavigateurLePermet(() => localStorage.setItem(PREFIXE_DES_CLES + "-dossier", "1"));
    Store.purgerNavigateur();
    Dossier.ecrireVerrou();
    clearInterval(/** @type {VerrouDuPoste} */ (this)._minuterieVerrou);
    /** @type {VerrouDuPoste} */ (this)._minuterieVerrou = setInterval(() => Dossier.ecrireVerrou(), 60000);
    toutRafraichir();
    this.lancerSuite("cahiers")
      .then(() => this.lancerSuite("documents"))
      .then(/** @type {() => unknown} */ (() => Store.dir?.lectureSeule || this.lancerSuite("sauvegarde")));
    await Crochets.attendre("dossier:branche", Store.dir); // thèmes du dossier, archives du cahier journal…
    return true;
  },
  /** Relit tout le dossier (bouton « Recharger depuis le dossier »). @param {{enSilence?: boolean}} [options] enSilence :
   *  sans le dire à l'écran (la classe de démonstration change de jour) */
  async recharger({ enSilence = false } = {}) {
    if (!Store.dir) return;
    await Store.vider();
    await Store.verifierFormat();
    await Store.charger(CLES());
    toutRafraichir();
    await this.lancerSuite("cahiers");
    this.lancerSuite("documents");
    if (!enSilence) toast("Données rechargées depuis le dossier.");
    await Crochets.attendre("dossier:recharge");
  },
};
/** Le dossier « Glacis » : choisir, brancher, recharger, declarerSuite ; le fichier de chaque poste ouvert
 *  (stockage-postes.js). C'est BaseDuDossier, vu avec les membres que sa partie y ajoute (declarerPartie). */
const Dossier = /** @type {typeof BaseDuDossier & import("./stockage-postes.js").PostesDuDossier} */ (BaseDuDossier);

export {
  PREFS_DEFAUT,
  ajouterSousDossier,
  CLES,
  CHEMINS,
  DEFAUTS,
  declarerDonnee,
  changerDefaut,
  estClasse,
  Store,
  Dossier,
};

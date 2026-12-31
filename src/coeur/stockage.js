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
import { finirLOubli } from "./oubli-de-la-classe.js";
import { raisonDeLaPanne } from "./pannes-du-dossier.js";
import { FormatStockage } from "./stockage-format.js";
import { CopieEnBase, DossierRetenu, HorsLigne, siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { maintenant, texteDeLaDate } from "./temps.js";

finirLOubli(); // avant toute lecture : la classe d'avant ne doit plus se lire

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

/* TOUTES LES DONNÉES (élèves, appel, cahier journal, préférences, sons…) vivent dans le dossier « Glacis ». S'il n'est pas
   relié (ou s'il est momentanément inaccessible), le navigateur garde ce qui change, et le verse dans le dossier dès qu'il
   revient (noterAVerser) ; seuls les thèmes ont leur propre chemin (gerer).
   Une fois le dossier relié, le navigateur oublie les données de la classe. Il garde une copie des réglages (préférences,
   sons, thèmes) : l'accueil a ainsi le bon thème, et le code de protection vaut, avant que le dossier ait répondu. */
const REGLAGES = new Set(["prefs", "sons", "themes"]);
/** Vrai si le navigateur garde une copie de cette donnée même quand le dossier est relié. @param {string} cle */
const resteDansLeNavigateur = cle => REGLAGES.has(cle);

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
  /** Plus aucune écriture à partir d'ici (réinitialisation, autre classe) : la page va se rouvrir ; les écritures en attente sont
   *  abandonnées. */
  geler() {
    clearTimeout(this.minuterie);
    this.attente.clear();
    this.gele = true;
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi).
   *  @param {{dir?: DossierDeLaClasse | null, memoire?: Record<string, unknown>, connus?: Record<string, string>,
   *    fermees?: Record<string, unknown>, departs?: Record<string, string>, reglagesRepris?: Record<string, string>,
   *    sansCopie?: Set<string>, enPartance?: null}} etat */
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
  /** Le texte de chaque réglage repris de la copie de ce navigateur, par clé. Tant que rien n'attend d'être versé, cette
   *  copie suit le dossier : c'est la version de départ de ce qu'on change ici sans lui (stockage-ecritures.js, noterAVerser).
   *  @type {Record<string, string>} */
  reglagesRepris: {},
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
      if (texte) {
        this.memoire[cle] = this.convertir(cle, JSON.parse(texte));
        if (resteDansLeNavigateur(cle)) this.reglagesRepris[cle] = texte;
        return this.memoire[cle];
      }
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
  /** Garde (ou efface) la copie de la donnée dans le navigateur, selon que le dossier est relié. Dossier plus récent que
   *  Glacis (lecture seule) : la copie d'un travail fait sans lui est la seule, elle attend la mise à jour sans changer.
   *  @param {string} cle @param {unknown} valeur @param {string} [texte] le texte déjà écrit de la donnée */
  cache(cle, valeur, texte) {
    const attend = HorsLigne.liste().includes(cle),
      reste = resteDansLeNavigateur(cle);
    if (this.lectureSeule && (attend || !reste)) return;
    if (this.dir && !reste && !attend) {
      siLeNavigateurLePermet(() => localStorage.removeItem(PREFIXE_DES_CLES + ":" + cle));
      if (this.GROS.has(cle)) DossierRetenu.set("store:" + cle, undefined); // sinon une vieille copie reviendrait
      return;
    } // sauf une écriture encore en échec
    if (this.GROS.has(cle)) {
      CopieEnBase.garder(cle, valeur).then(gardee =>
        gardee ? this.sansCopie.delete(cle) : this.direQueRienNEstGarde(cle)
      );
      return;
    }
    try {
      localStorage.setItem(PREFIXE_DES_CLES + ":" + cle, texte ?? JSON.stringify(valeur));
      this.sansCopie.delete(cle);
    } catch (e) {
      console.warn("stockage local plein", cle, e);
      JournalErreurs.rattrapee(e, "navigateur : stockage local plein");
      this.direQueRienNEstGarde(cle);
    }
  },
  /** @type {Set<string>} */
  sansCopie: new Set(), // clés que ni le dossier ni le navigateur n'ont pu garder : seule cette fenêtre les a
  sansCopieDit: false, // l'enseignant sait déjà que le navigateur ne garde plus rien
  /** Sans dossier, la copie du navigateur est la seule : si elle est refusée (plus de place, navigation privée), le travail
   *  disparaîtrait à la fermeture sans que l'enseignant le sache. Dit une fois par séance. @param {string} cle */
  direQueRienNEstGarde(cle) {
    if (this.dir) return; // le dossier a la donnée, ou echecEcriture dit ce qu'il en est
    this.sansCopie.add(cle);
    if (this.sansCopieDit) return;
    this.sansCopieDit = true;
    toast(
      "Ce navigateur ne peut plus rien garder (plus de place, ou navigation privée) : ce que vous faites sera perdu à la " +
        "fermeture de Glacis. Choisissez un dossier pour l'enregistrer (Réglages › Dossier).",
      "warn",
      20000
    );
  },
  /** Met en mémoire les grosses données gardées par le navigateur (thèmes, sons, fiches de l'Atelier : CopieEnBase). */
  async prechargerGros() {
    for (const cle of this.GROS) {
      try {
        const copie = await CopieEnBase.lire(cle);
        if (!copie) continue;
        this.memoire[cle] = this.convertir(cle, copie.valeur);
        delete this.departs[cle]; // une copie d'une autre séance : sa version de départ n'est pas connue
        if (copie.duStockageLocal) this.cache(cle, this.memoire[cle]);
        else if (resteDansLeNavigateur(cle)) this.reglagesRepris[cle] = JSON.stringify(copie.valeur);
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
  gele: false, // réinitialisation, ou page qui se rouvre sur une autre classe : plus aucune écriture, seulement la mémoire
  /** @type {Record<string, (avant: any, valeur: any) => void>} */
  gestionnaires: {}, // clés enregistrées autrement (ex. « themes » : un fichier par collection)
  /** @template Donnee @param {string} cle @param {(avant: Donnee, valeur: Donnee) => void} gestionnaire */
  gerer(cle, gestionnaire) {
    this.gestionnaires[cle] = gestionnaire;
  },
  /** Met en mémoire, avec sa copie dans le navigateur, une donnée confiée à un gestionnaire et qu'il vient de lire : rien n'est
   *  changé, donc rien ne lui est rendu à enregistrer, et un dossier en lecture seule se montre sans message.
   *  @template Donnee @param {string} cle @param {Donnee} valeur */
  montrer(cle, valeur) {
    this.memoire[cle] = valeur;
    if (!this.gele && DroitsAcces.droitDEcrire(cle) === "ouvert") this.cache(cle, valeur);
  },
  /** Change une donnée : en mémoire, dans le navigateur, puis dans le dossier un peu plus tard (écritures
   *  groupées). @param {string} cle @param {*} valeur quelconque pour ce module, comme pour get
   *  @param {{enseignant?: boolean}} [options] enseignant : en mode remplaçant, ce changement vient quand même de
   *  l'enseignant (le cahier journal qu'il a déposé dans le dossier) ; il s'enregistre donc comme d'habitude */
  set(cle, valeur, { enseignant = false } = {}) {
    const droit = enseignant ? "ouvert" : DroitsAcces.droitDEcrire(cle);
    if (droit === "lecture" || droit === "ferme") return this.refuser(cle);
    if (this.gele || droit === "passager") {
      this.memoire[cle] = valeur;
      return;
    }
    const gestionnaire = this.gestionnaires[cle];
    if (gestionnaire) {
      const avant = this.memoire[cle];
      this.memoire[cle] = valeur;
      if (this.lectureSeule) return this.avertirLectureSeule(); // comme plus bas : à l'écran seulement
      this.cache(cle, valeur);
      gestionnaire(avant, valeur);
      return;
    }
    this.memoire[cle] = valeur;
    if (!this.lectureSeule) this.cache(cle, valeur); // sinon rien n'est enregistré, et la copie reste celle du dossier
    if (!this.dir && Dossier.relie()) Store.noterAVerser(cle); // à verser dans le dossier à son retour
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

/** Les membres de Dossier écrits dans ce module : choisir, brancher, recharger, declarerSuite. */
const BaseDuDossier = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {{handle?: ?DossierChoisi, donneesLues?: boolean}} etat */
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
  /** @param {"restauration"} nom @param {() => Promise<unknown>} prealable une erreur empêche d'ouvrir le dossier */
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
  /** Retient qu'un dossier est relié sur ce poste ; dans l'application, lequel. */
  retenirLeLien() {
    siLeNavigateurLePermet(() => localStorage.setItem(PREFIXE_DES_CLES + "-dossier", "1"));
    if (this.handle instanceof DossierBureau) AppliBureau.retenir(this.handle.chemin);
  },
  /** Vrai tant qu'un dossier est relié sur ce poste sans que ses données soient lues : dossier absent au démarrage
   *  (Nuage pas encore lancé, accès à redonner) ou lecture en cours. Pendant ce temps, Glacis ne voit que des
   *  valeurs par défaut : ce qui se fait tout seul attend (une écriture partirait dans le dossier à son retour et
   *  remplacerait le vrai fichier). @returns {boolean} */
  enAttente() {
    const lectureEnCours = !!Store.dir;
    return !this.donneesLues && (this.relie() || lectureEnCours);
  },
  /** Le choix en cours : un second clic n'en commence pas un autre. @type {?Promise<boolean>} */
  choixEnCours: null,
  /** Fait choisir le dossier de la classe, puis le branche. Un autre dossier que celui d'avant est celui d'une autre classe : la
   *  page se rouvre alors sur elle (stockage-autre-classe.js). @returns {Promise<boolean>} vrai s'il est branché */
  choisir() {
    return (this.choixEnCours ??= this.choisirPuisBrancher().finally(() => (this.choixEnCours = null)));
  },
  /** Un choix, de la question au branchement. @returns {Promise<boolean>} */
  async choisirPuisBrancher() {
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
      const suite = await Dossier.suiteDuTravailQuiAttend();
      if (suite === "annuler") return false;
      /* application de bureau : le chemin choisi est retenu sur ce poste (pas de permission à redonner) */
      const dossierChoisi = AppliBureau.actif
        ? await AppliBureau.choisirDossier()
        : await /** @type {Required<Window>} */ (window).showDirectoryPicker({
            id: PREFIXE_DES_CLES + "",
            mode: "readwrite",
          });
      const dossier = dossierChoisi && (await Dossier.laisserLaPlace(dossierChoisi, suite));
      if (!dossier) return false;
      if (!AppliBureau.actif && !(await DossierRetenu.retenir(dossier))) await DossierRetenu.signalerNonRetenu(dossier);
      this.handle = dossier;
      return await this.brancher(dossier);
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "AbortError" && e !== this.panneDite)
        toast("Dossier non accessible : " + raisonDeLaPanne(e), "warn");
      return false;
    }
  },
  /** L'erreur du dernier branchement interrompu, déjà dite à l'écran (debrancher). @type {unknown} */
  panneDite: null,
  /** Branche le dossier : sous-dossiers, autres postes, lecture des données, puis la suite (cahiers, documents…). Une
   *  erreur avant la fin de la lecture débranche le dossier : à moitié lu, il montrerait une classe vide.
   *  @param {DossierDeLaClasse | DossierBureau} dossier le dossier choisi (navigateur ou application de bureau) */
  async brancher(dossier) {
    /* application : un dossier absent (synchronisation arrêtée, clé débranchée) n'est jamais recréé vide */
    if (dossier instanceof DossierBureau) {
      if (!(await AppliBureau.appeler("infos", { chemin: dossier.chemin }))?.dossier)
        throw new DOMException("Dossier introuvable : " + dossier.chemin, "NotFoundError");
      // fermée juste après le choix d'un dossier, l'application s'ouvre sur lui avec les copies de celui d'avant
      const aBrancher = await Dossier.laisserLaPlace(dossier, "rien");
      if (!aBrancher) return false;
      this.handle = dossier = aBrancher;
    }
    try {
      await this.lireLaClasse(dossier);
    } catch (erreur) {
      this.debrancher(erreur);
      throw erreur;
    }
    this.retenirLeLien();
    Store.purgerNavigateur();
    if (Store.aReprendre.size) Store.reprendrePlusTard(); // ce que le dossier d'avant n'a pas pu prendre
    Dossier.ecrireVerrou();
    toutRafraichir();
    this.lancerSuite("cahiers")
      .then(() => this.lancerSuite("documents"))
      .then(/** @type {() => unknown} */ (() => Store.dir?.lectureSeule || this.lancerSuite("sauvegarde")));
    await Crochets.attendre("dossier:branche", Store.dir); // thèmes du dossier, archives du cahier journal…
    return true;
  },
  /** Brancher, 1 : relie le dossier et lit toutes les données. @param {DossierDeLaClasse | DossierBureau} dossier */
  async lireLaClasse(dossier) {
    Store.dir = dossier;
    this.nom = dossier.name;
    await Store.verifierFormat(true);
    if (!Store.lectureSeule) await this.creerLesSousDossiers(dossier);
    await Dossier.verifierVerrou();
    if (!Store.lectureSeule) for (const prealable of Object.values(this.prealables)) await prealable();
    this.donneesLues = false;
    await Store.charger(CLES());
    Store.dir = DroitsAcces.dossier(/** @type {DossierDeLaClasse} */ (Store.dir)); // mode remplaçant : le dossier filtré
    this.donneesLues = true;
  },
  /** Crée les sous-dossiers qui manquent. Un disque plein ou une clé protégée refuse la création sans empêcher de lire : la
   *  classe s'ouvre quand même. Un dossier qui ne répond plus arrête tout. @param {DossierDeLaClasse | DossierBureau} dossier */
  async creerLesSousDossiers(dossier) {
    for (const sousDossier of SOUS_DOSSIERS)
      try {
        await dossier.getDirectoryHandle(sousDossier, { create: true });
      } catch (erreur) {
        await Store.exigerLeDossier();
        JournalErreurs.rattrapee(erreur, "dossier : création de « " + sousDossier + " »");
      }
  },
  /** La lecture du dossier s'est arrêtée en route : il est débranché, et l'enseignant le sait. Ce qui se fait ensuite est
   *  gardé dans le navigateur, puis versé dans le dossier à son retour. @param {unknown} erreur */
  debrancher(erreur) {
    Store.sauverAvantFermeture(); // ce qui attendait d'être écrit passe dans le navigateur
    clearTimeout(Store.minuterie);
    for (const cle of Store.attente) Store.aReprendre.add(cle); // la mémoire reste plus récente que le fichier
    Store.attente.clear();
    Store.retablir({ dir: null });
    Store.lectureSeule = null;
    // la classe a commencé à se lire : même au premier branchement, ce poste lui est relié, et ce qui s'y change attend
    if (Object.keys(Store.connus).length) this.retenirLeLien();
    Object.assign(this, { nom: null, donneesLues: false, panneDite: erreur });
    JournalErreurs.rattrapee(erreur, "dossier : débranché avant la fin de sa lecture");
    toast(
      `Dossier déconnecté : ${raisonDeLaPanne(erreur)}. Vérifiez son accès (Nuage lancé, clé USB branchée), puis ` +
        "reconnectez-le (Réglages › Dossier).",
      "warn",
      12000
    );
    toutRafraichir();
  },
  /** Relit tout le dossier (bouton « Recharger depuis le dossier »).
   *  @param {{enSilence?: boolean}} [options] enSilence : sans le dire à l'écran (la classe de démonstration change de jour) */
  async recharger({ enSilence = false } = {}) {
    if (!Store.dir) return;
    await Store.vider();
    try {
      await Store.verifierFormat();
      await Store.charger(CLES());
    } catch (erreur) {
      this.debrancher(erreur);
      throw erreur;
    }
    toutRafraichir();
    await this.lancerSuite("cahiers");
    this.lancerSuite("documents");
    if (!enSilence) toast("Données rechargées depuis le dossier.");
    await Crochets.attendre("dossier:recharge");
  },
};
/** Le dossier « Glacis » : choisir, brancher, recharger, declarerSuite ; le fichier de chaque poste ouvert
 *  (stockage-postes.js) ; le travail d'une autre classe (stockage-autre-classe.js). C'est BaseDuDossier, vu avec les
 *  membres que ses parties y ajoutent (declarerPartie). */
const Dossier =
  /** @type {typeof BaseDuDossier & import("./stockage-postes.js").PostesDuDossier & import("./stockage-autre-classe.js").MembresDeLAutreClasse} */ (
    BaseDuDossier
  );

export {
  PREFS_DEFAUT,
  ajouterSousDossier,
  CLES,
  CHEMINS,
  DEFAUTS,
  declarerDonnee,
  changerDefaut,
  resteDansLeNavigateur,
  Store,
  Dossier,
};

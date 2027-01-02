/* Résultats ↔ classeur Excel : « Glacis/resultats/resultats.xlsx », le classeur lié : quand le lire, quand l'écrire.
   - Écriture : chaque saisie dans Glacis met le classeur à jour, une fois resultats.json enregistré ; s'il est ouvert ailleurs, la
     saisie attend, même si Glacis est fermé d'ici là.
   - Lecture : quand le classeur a été modifié (Excel, OnlyOffice, LibreOffice), Glacis le relit au retour au premier plan, toutes
     les minutes, et toujours avant d'écrire dessus. Un classeur qui ne se lit pas n'est ni repris, ni remplacé.
   - Sans dossier : export d'une copie et import ponctuel d'un classeur. Le classeur contient les noms des élèves : il
     reste dans le dossier de la classe.
   Couche : fonctions (resultats/). Emploie coeur/ (stockage, cadence, messages), eleves/ (la liste de la classe), resultats.js (la
     grille) et les modules resultats-excel-*.js.
   Données : écrit et lit resultats/resultats.xlsx dans le dossier de la classe ; garde {modif, taille, marque, enAttente} dans le
     navigateur (clé PREFIXE_DES_CLES + « -resxl »).
   Accroches : s'ajoute à Resultats (declarerPartie : Resultats.excel) : Resultats.ecrire appelle planifier, le bouton
     Excel de l'onglet ouvre fenetre ; relecture au retour au premier plan (focus de la fenêtre) et toutes les minutes
     (Cadence.chaque) ; « rafraichir » (la liste des élèves a pu changer) ; la
     restauration d'une sauvegarde (sauvegardes-heritage.js) ; reçoit la lecture et la fenêtre par ResultatsExcel.declarerPartie ; Xlsx sert aussi au modèle
     d'emploi du temps (journee/configuration-classe.js).
   Pourquoi ainsi : resultats.js n'emploie plus ce module : l'écran des Résultats ne dépend pas du classeur. Chaque métier a
     son module : ce qu'on met dans les feuilles (-feuilles, -trace, -a-verifier), le fichier .xlsx (resultats-xlsx.js), la
     lecture (-lecture, -cases), la règle de fusion (-fusion), ce qu'on dit (-phrases), la fenêtre (-fenetre) ; ici, le seul
     endroit qui écrit le classeur lié, et une seule action à la fois. */
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { declarerHeritage, declarerSuite } from "../coeur/sauvegardes-heritage.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { anciens, eleves, inscription } from "../eleves/eleves-et-appel.js";
import { lettreDuDecoupage } from "./decoupages.js";
import { feuilleAVerifier, ligneDansLaTrace, saisiesQuiRestent, seMontre } from "./resultats-excel-a-verifier.js";
import { contenuDeGlacis } from "./resultats-excel-contenu.js";
import {
  codesDuClasseur,
  feuilleDAide,
  feuilleDesAppreciations,
  feuilleDesCompetences,
  feuilleDesObservations,
  feuillesDesDisciplines,
} from "./resultats-excel-feuilles.js";
import { phraseDeRelecture } from "./resultats-excel-phrases.js";
import { feuilleDeLaTrace, suiviDuClasseur } from "./resultats-excel-trace.js";
import { ClasseurXlsx } from "./resultats-xlsx.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats-excel-a-verifier.js").SaisieAVerifier} SaisieAVerifier */
/** @typedef {import("./resultats-excel-lecture.js").BilanDeLecture} BilanDeLecture */
/** @typedef {import("./resultats.js").DonneesDesResultats} DonneesDesResultats */
/** L'écriture d'un fichier, qu'on peut abandonner tant qu'elle n'est pas fermée : le fichier reste alors comme il était.
 *  @typedef {Awaited<ReturnType<FichierDeLaClasse["createWritable"]>> & {abort: () => Promise<void>}} EcritureQuiSAnnule */
/** Ce que ce poste sait du classeur lié (voir `connu`). @typedef {{modif?: number, taille?: number, marque?: string, enAttente?: boolean}} SuiviDuPoste */
/** Le fichier Excel des résultats tout entier : ses membres (ce module) et la lecture (resultats-excel-lecture.js).
 *  @typedef {typeof classeurExcel & import("./resultats-excel-lecture.js").MembresDeLaLecture &
 *    import("./resultats-excel-fenetre.js").MembresDeLaFenetre} ResultatsExcelComplet */
/** Le fichier Excel des résultats : ce que Resultats.excel offre aux autres modules. @typedef {ResultatsExcelComplet} MembresDuClasseur */

/** Le nom du classeur lié, dans le dossier « resultats » de la classe. */
const RES_XLSX = "resultats.xlsx";
const CHEMIN_DU_CLASSEUR = "resultats/" + RES_XLSX;
/** L'écriture d'un classeur .xlsx (resultats-xlsx.js), sous le nom que les autres dossiers emploient (journée, vitrine). */
const Xlsx = ClasseurXlsx;

/** Ce qu'on dit quand le classeur lié ne s'ouvre pas ; ce qui attend sera écrit plus tard. */
const PANNES = Object.freeze({
  lecture:
    "Le classeur Excel des résultats n'est pas accessible en ce moment : Glacis garde vos saisies et réessaie tout seul.",
  ecriture: "Le classeur Excel des résultats est ouvert ailleurs : il sera mis à jour quand vous l'aurez fermé.",
});
/** La clé du navigateur où ce poste garde ce qu'il sait du classeur lié. */
const CLE_DU_SUIVI = PREFIXE_DES_CLES + "-resxl";
/** Ce que ce poste sait du classeur lié, quand le navigateur ne peut pas le garder. @type {SuiviDuPoste} */
let suiviDeSecours = {};
/** Le début des marques de ce poste. */
const debutDeMarque = () => Dossier.posteId().slice(0, 8) + "-";
/** La marque d'un nouvel exemplaire du classeur : ce poste, et l'instant. */
const nouvelleMarque = () => debutDeMarque() + Date.now();
/** Ces saisies à vérifier, sans celles que Glacis dit maintenant lui aussi ni celles d'un élève effacé.
 *  @param {DonneesDesResultats} donnees @param {SaisieAVerifier[]} saisies */
function saisiesEncoreAVerifier(donnees, saisies) {
  const presents = eleves();
  if (!presents.length) return saisies; // la liste des élèves n'est pas là : on ne sait pas qui est parti
  if (!saisies.length) return saisies;
  const contenu = contenuDeGlacis(Resultats, donnees, presents),
    entreeDe = (/** @type {string} */ prenom) => inscription(prenom).entree;
  return saisiesQuiRestent(saisies, contenu, { presents, anciens: anciens(), entreeDe }, lettreDuDecoupage(donnees));
}
/** Les résultats prêts à être écrits : la clé des empreintes créée la première fois, et la liste des saisies à vérifier sans celles
 *  que Glacis dit maintenant lui aussi. Ce qui change est enregistré. */
function donneesSuivies() {
  const donnees = Resultats.donnees(),
    avant = JSON.stringify(donnees.suiviDuClasseur),
    suivi = suiviDuClasseur(donnees);
  suivi.aVerifier = saisiesEncoreAVerifier(donnees, suivi.aVerifier);
  if (JSON.stringify(suivi) !== avant && !Store.lectureSeule) Resultats.enregistrer(structuredClone(donnees));
  return Resultats.donnees();
}
/** Le fichier Excel des résultats (resultats/) : le lire, l'écrire, le comparer à ce qui est enregistré. */
const classeurExcel = {
  /** Une partie du classeur écrite dans un autre module (resultats/resultats-excel-lecture.js) y ajoute ses membres ;
   *  elle ne peut pas en remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`ResultatsExcel.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Le dossier dont on suit le classeur : un autre dossier relié, et tout ce qui suit repart de zéro. @type {unknown} */
  _dossier: null,
  /** Vrai quand le classeur lié a été lu ou écrit depuis que ce dossier est relié. @type {boolean} */
  _lu: false,
  /** La dernière panne dite, tant qu'elle dure. @type {string} */
  _panne: "",
  /** Pourquoi le classeur ne se lit pas en ce moment, tel qu'on le lit ; « » s'il se lit. @type {string} */
  illisible: "",
  /** Les cases vidées dans Excel déjà dites depuis la dernière écriture du classeur. @type {Set<string>} */
  _dejaDit: new Set(),
  /** Vrai le temps d'une restauration : rien ne se lit ni ne s'écrit dans le classeur. @type {boolean} */
  _enPause: false,
  /** Combien de saisies Glacis a reçues : pour savoir si l'une d'elles est arrivée pendant une écriture. @type {number} */
  _saisies: 0,
  /** Ce qui est en cours sur le classeur lié. @type {Promise<boolean> | null} */
  _passe: null,
  /** L'attente avant la prochaine synchronisation. @type {ReturnType<typeof setTimeout> | undefined} */
  minuterie: undefined,
  /** L'attente avant la prochaine vérification, au retour dans l'appli. @type {ReturnType<typeof setTimeout> | undefined} */
  _fx: undefined,
  /** Les saisies d'Excel que Glacis n'a pas prises, à vérifier (celles d'un ancien élève attendent son retour).
   *  @returns {SaisieAVerifier[]} */
  get aVerifier() {
    const donnees = Resultats.donnees();
    return donnees.suiviDuClasseur ? suiviDuClasseur(donnees).aVerifier.filter(seMontre) : [];
  },
  /* ---------- fabrication du classeur ---------- */
  /** Fabrique le classeur : ses feuilles, et la trace cachée de ce qu'il contient. @param {{marque?: string, lie?: boolean}} [exemplaire] sa
   *  marque ; `lie` : c'est le classeur lié, avec les saisies à vérifier (une copie exportée n'en a pas) */
  classeur({ marque = nouvelleMarque(), lie = false } = {}) {
    const donnees = donneesSuivies(),
      aVerifier = lie ? this.aVerifier : [],
      listeEleves = eleves(),
      codes = codesDuClasseur(Resultats);
    const feuilles = [
      ...feuillesDesDisciplines(Resultats, donnees, listeEleves),
      feuilleDesAppreciations(Resultats, donnees, listeEleves),
      feuilleDesCompetences(Resultats, donnees),
      ...feuilleDesObservations(Resultats, donnees, listeEleves),
      ...(aVerifier.length ? [feuilleAVerifier(aVerifier)] : []),
      feuilleDAide(Resultats),
      feuilleDeLaTrace({
        cle: suiviDuClasseur(donnees).cle,
        marque,
        sigles: codes.map(({ sigle, code }) => [sigle, /** @type {string} */ (code)]),
        contenu: [...contenuDeGlacis(Resultats, donnees, listeEleves).values(), ...aVerifier.map(ligneDansLaTrace)],
      }),
    ];
    return Xlsx.creer(feuilles, codes);
  },
  /* ---------- fichier lié dans le dossier ---------- */
  /** Ce que ce poste sait du classeur lié : sa date et sa taille à la dernière lecture ou écriture, la marque du dernier exemplaire
   *  écrit ici, et si des saisies de Glacis attendent d'y être écrites. @returns {SuiviDuPoste} */
  connu() {
    try {
      return JSON.parse(localStorage.getItem(CLE_DU_SUIVI) || "null") || suiviDeSecours;
    } catch {
      return suiviDeSecours;
    }
  },
  /** Retient ce qui a changé dans ce que ce poste sait du classeur. @param {SuiviDuPoste} changements */
  retenir(changements) {
    suiviDeSecours = { ...this.connu(), ...changements };
    try {
      localStorage.setItem(CLE_DU_SUIVI, JSON.stringify(suiviDeSecours));
    } catch {
      // stockage du navigateur indisponible : retenu jusqu'à la fermeture de la page
    }
  },
  /** Vrai si ce fichier doit être lu avant d'écrire : pas encore lu dans cette séance, ou changé depuis. @param {File} fichier */
  aRelire(fichier) {
    const { modif, taille } = this.connu();
    return !this._lu || modif !== fichier.lastModified || taille !== fichier.size;
  },
  /** Retrouve (ou crée) le fichier du classeur dans le dossier « resultats » ; null s'il n'y en a pas. Une autre panne (dossier
   *  débranché, accès refusé) est une erreur : elle ne doit pas passer pour un classeur absent. @param {boolean} [creer]
   *  @returns {Promise<FichierDeLaClasse | null>} */
  async handle(creer = false) {
    if (!Store.dir) return null;
    if (this._dossier !== Store.dir)
      Object.assign(this, {
        _dossier: Store.dir,
        _lu: false,
        _panne: "",
        illisible: "",
        _dejaDit: new Set(),
      });
    try {
      const dossier = await Store.sousDossier(["resultats"], creer);
      return await dossier.getFileHandle(RES_XLSX, { create: creer });
    } catch (erreur) {
      if (/** @type {DOMException} */ (erreur).name === "NotFoundError") return null;
      throw erreur;
    }
  },
  /** Lance une action sur le classeur lié quand la précédente est finie : jamais deux à la fois. Une panne est dite, et rend faux.
   *  @param {() => Promise<boolean>} action @returns {Promise<boolean>} */
  async aSonTour(action) {
    while (this._passe) await this._passe;
    this._passe = action()
      .then(reussie => {
        if (reussie) this._panne = "";
        return reussie;
      })
      .catch(erreur => this.signalerPanne(erreur))
      .finally(() => (this._passe = null));
    return this._passe;
  },
  /** Vrai si Glacis peut enregistrer les résultats : le dossier est relié et lu, et rien ne l'interdit. */
  peutEcrire: () =>
    !ResultatsExcel._enPause &&
    !!Store.dir &&
    !Store.lectureSeule &&
    !Dossier.enAttente() &&
    DroitsAcces.enregistrable("resultats"),
  /** Écrit le classeur dans le dossier (`creer` : même s'il n'y en a pas encore) ; dit si cela a réussi. Ce qui y a été changé
   *  dans Excel est lu d'abord : un classeur qui ne se lit pas n'est jamais remplacé. @param {boolean} [creer] */
  ecrire(creer) {
    return this.aSonTour(async () => {
      this._panne = ""; // l'enseignant l'a demandé : si cela échoue encore, le lui redire
      const h = this.peutEcrire() && (await this.handle(creer));
      if (!h) return false;
      const fichier = await h.getFile();
      this.retenir({ enAttente: true });
      if (creer && !fichier.size) this.adopter(fichier);
      if (this.aRelire(fichier) && !(await ResultatsExcel.importer(fichier, true))) return false;
      return this.remplacer(h);
    });
  },
  /** Écrit tout de suite le classeur lié, s'il y en a un ; faux s'il n'a pas pu être écrit (ouvert dans Excel, illisible…). Une
   *  écriture abandonnée parce que le fichier venait de changer est refaite une fois. */
  async ecrireSIlExiste() {
    const existe = await this.handle().then(Boolean, () => true); // un dossier qui ne répond pas n'est pas un classeur absent
    return !existe || (await this.ecrire()) || (await this.ecrire());
  },
  /** Remplace le classeur lié sans reprendre ce qu'il contient : l'enseignant l'a demandé, parce qu'il ne se lit pas. */
  repartirDeZero() {
    return this.aSonTour(async () => {
      const h = this.peutEcrire() && (await this.handle());
      if (!h) return false;
      this.adopter(await h.getFile());
      return this.remplacer(h);
    });
  },
  /** Tient ce fichier pour lu : ce qu'il contient peut être remplacé. @param {File} fichier */
  adopter(fichier) {
    this._lu = true;
    this.retenir({ modif: fichier.lastModified, taille: fichier.size });
  },
  /** Attend que les résultats soient dans leur fichier ; dit s'ils y sont. Le classeur ne passe jamais devant : une saisie reprise
   *  d'Excel, puis perdue par une coupure de courant, y serait encore, et la prochaine lecture la reprendrait. */
  async resultatsEnregistres() {
    donneesSuivies(); // la clé des empreintes aussi
    for (let essai = 0; essai < 3 && Store.pasEncoreEcrite("resultats"); essai++) await Store.vider();
    return !Store.pasEncoreEcrite("resultats");
  },
  /** Remplace le classeur par ce que Glacis contient ; dit si cela a réussi. @param {FichierDeLaClasse} h @returns {Promise<boolean>} */
  async remplacer(h) {
    if (!(await this.resultatsEnregistres())) return false;
    try {
      return await this.ecrireDans(h);
    } catch (erreur) {
      return this.signalerPanne(erreur, PANNES.ecriture);
    }
  },
  /** Seul endroit qui écrit le classeur lié : juste avant de finir, on vérifie que personne n'y a touché depuis la lecture.
   *  @param {FichierDeLaClasse} h @returns {Promise<boolean>} */
  async ecrireDans(h) {
    const saisies = this._saisies,
      marque = nouvelleMarque(),
      classeur = this.classeur({ marque, lie: true }),
      ecriture = /** @type {EcritureQuiSAnnule} */ (await h.createWritable());
    try {
      await ecriture.write(classeur);
      const present = await h.getFile();
      if (this.aRelire(present)) {
        await ecriture.abort(); // changé pendant ce temps : la prochaine passe le relira, puis écrira
        return false;
      }
      await ecriture.close();
    } catch (erreur) {
      await ecriture.abort().catch(() => {}); // déjà fermée : rien à défaire
      throw erreur;
    }
    const ecrit = await h.getFile();
    if (ecrit.size === classeur.size) this.adopter(ecrit);
    else this._lu = false; // Excel l'a déjà réenregistré : il sera relu
    this.retenir({ marque, enAttente: saisies !== this._saisies });
    Object.assign(this, { illisible: "", _dejaDit: new Set() });
    return true;
  },
  /** Le classeur ne s'ouvre pas : noté, et dit une fois tant que cela dure. @param {unknown} erreur @param {string} [message] */
  signalerPanne(erreur, message = PANNES.lecture) {
    console.warn("résultats xlsx", erreur);
    JournalErreurs.rattrapee(erreur, "résultats : fichier Excel");
    if (this._panne !== message) toast(message, "warn", 7000);
    this._panne = message;
    return false;
  },
  /** Une saisie dans Glacis : le classeur suivra un peu plus tard, même si Glacis est fermé d'ici là. */
  planifier() {
    this._saisies++;
    this.retenir({ enAttente: true });
    if (!Store.dir) return;
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.synchroniser(), 1800);
  },
  /** Après une saisie : laisse finir ce qui est en cours, puis fait une passe, qui écrira cette saisie. */
  synchroniser() {
    return this.aSonTour(() => this.passer());
  },
  /** Une passe sur le classeur lié ; si quelque chose est déjà en cours sur lui, cela suffit. */
  verifier() {
    return this._passe || this.synchroniser();
  },
  /** Relit le classeur s'il a changé, puis y écrit ce qui attend. Rien ne se fait tant que le dossier n'est pas lu, ni quand Glacis
   *  n'a pas le droit d'enregistrer les résultats. */
  async passer() {
    const h = this.peutEcrire() && (await this.handle());
    if (!h) return false;
    const fichier = await h.getFile();
    if (this.aRelire(fichier) && !(await ResultatsExcel.importer(fichier, true))) return false;
    return !this.connu().enAttente || this.remplacer(h);
  },
  /** Le classeur lié ne se lit pas : rien n'y est écrit, et on le dit une fois, avec le geste qui répare.
   *  @param {string} cause @param {string} geste */
  signalerIllisible(cause, geste) {
    if (!this.illisible)
      toast(
        `Le classeur Excel des résultats ne se lit pas : ${cause}. Glacis n'écrit rien dessus, garde vos saisies et réessaie tout seul. ${geste}`,
        "warn",
        12000
      );
    this.illisible = `${cause}. ${geste}`;
  },
  /** Après une lecture du classeur lié : retient ce fichier et dit ce qui a changé ; le classeur sera réécrit s'il a quelque chose à
   *  retrouver (une case vidée, une saisie à ranger, sa trace, ou des notes : c'est une vieille copie).
   *  @param {File} fichier @param {BilanDeLecture} bilan */
  apresLecture(fichier, bilan) {
    const vides = bilan.vides.filter(({ repere }) => this.pasEncoreDit(repere)).length,
      { nouvelles, trace } = bilan,
      aReecrire = vides || nouvelles || !trace?.verifiee || this.estUneVieilleCopie(fichier, trace.marque);
    this.adopter(fichier);
    if (aReecrire) this.retenir({ enAttente: true });
    if (this.illisible) toast("Le classeur Excel des résultats se lit de nouveau.");
    this.illisible = "";
    const phrase = phraseDeRelecture(bilan, vides);
    if (phrase) toast(phrase, vides || nouvelles ? "warn" : undefined, 10000);
  },
  /** « Tout est vérifié » : vide la liste des saisies à vérifier ; la feuille du classeur suivra. */
  viderAVerifier() {
    const suivi = suiviDuClasseur(Resultats.donnees());
    suivi.aVerifier = suivi.aVerifier.filter(saisie => !seMontre(saisie));
    Resultats.ecrire();
  },
  /** La liste des élèves a pu changer : les saisies à vérifier d'un élève parti sont mises de côté, celles d'un effacé s'en vont. */
  suivreLaClasse() {
    const donnees = Resultats.donnees(),
      avant = JSON.stringify(donnees.suiviDuClasseur?.aVerifier || []);
    if (avant === "[]" || !this.peutEcrire()) return;
    if (JSON.stringify(donneesSuivies().suiviDuClasseur?.aVerifier) !== avant) this.planifier();
  },
  /** Vrai la première fois qu'on veut dire que cette case a été vidée, depuis la dernière écriture. @param {string} repere */
  pasEncoreDit(repere) {
    return !this._dejaDit.has(repere) && !!this._dejaDit.add(repere);
  },
  /** Vrai si ce fichier est plus ancien que le dernier connu, ou si ce poste a écrit un autre exemplaire depuis celui-ci.
   *  @param {File} fichier @param {string} marque */
  estUneVieilleCopie(fichier, marque) {
    const connu = this.connu();
    return fichier.lastModified < (connu.modif ?? 0) || (marque.startsWith(debutDeMarque()) && marque !== connu.marque);
  },
  /** Avant une restauration : reprend une dernière fois ce qui a été changé dans Excel, pour que la copie de sécurité l'ait, puis
   *  laisse le classeur. S'il attend d'être refait, ce poste s'en souvient, même si Glacis se ferme au milieu. */
  async avantUneRestauration() {
    await this.synchroniser();
    clearTimeout(this.minuterie);
    this._enPause = true;
    while (this._passe) await this._passe;
    this.retenir({ enAttente: true });
  },
  /** Après : le classeur est refait d'après les résultats restaurés. Ouvert ailleurs, c'est dit, et il le sera plus tard. */
  async apresUneRestauration() {
    this._enPause = false;
    await this.ecrireSIlExiste();
  },
  /** Les résultats qu'une sauvegarde ramène gardent ce que Glacis a déjà lu du classeur d'aujourd'hui : s'il est relu avant d'être
   *  refait, ce qu'il contenait ne passe pas pour une saisie nouvelle.
   *  @param {Record<string, unknown>} restaures @param {Set<string>} chemins */
  heriterDuSuivi(restaures, chemins) {
    const suivi = Resultats.donnees().suiviDuClasseur;
    if (!suivi || chemins.has(CHEMIN_DU_CLASSEUR)) return; // la sauvegarde a son classeur, et le suivi qui va avec
    const { cle, copies } = suiviDuClasseur(Resultats.donnees());
    restaures.suiviDuClasseur = {
      ...suiviDuClasseur(/** @type {DonneesDesResultats} */ (/** @type {unknown} */ (restaures))),
      cle,
      copies,
    };
  },
  /** Télécharge une copie du classeur (.xlsx). */
  telecharger() {
    telechargerFichier(this.classeur(), `resultats-${texteDeLaDate(maintenant())}.xlsx`);
  },
};
/** Le fichier Excel des résultats, lecture comprise (resultats-excel-lecture.js l'y ajoute par `declarerPartie`). */
const ResultatsExcel = /** @type {ResultatsExcelComplet} */ (classeurExcel);
/* toute écriture des résultats prépare la mise à jour du classeur */
window.addEventListener("focus", () => {
  if (demarre) {
    clearTimeout(ResultatsExcel._fx);
    ResultatsExcel._fx = setTimeout(() => ResultatsExcel.verifier(), 900);
  }
});
Cadence.chaque(
  60,
  () => {
    if (demarre) ResultatsExcel.verifier();
  },
  { visible: true }
);

Crochets.sur("rafraichir", () => ResultatsExcel.suivreLaClasse());

/* restaurer une sauvegarde : le classeur suit les résultats */
declarerSuite({
  chemin: CHEMIN_DU_CLASSEUR,
  avant: () => ResultatsExcel.avantUneRestauration(),
  apres: () => ResultatsExcel.apresUneRestauration(),
});
declarerHeritage(Store.chemin("resultats"), (restaures, chemins) => ResultatsExcel.heriterDuSuivi(restaures, chemins));
Sauvegarde.declarerMiseEnGarde(async () =>
  (await ResultatsExcel.handle())
    ? "Le classeur Excel des résultats sera réécrit d'après cette sauvegarde : fermez-le s'il est ouvert."
    : ""
);

/* Resultats.ecrire et le bouton Excel passent par Resultats.excel : resultats.js n'emploie plus ce module */
Resultats.declarerPartie({ excel: ResultatsExcel });

export { RES_XLSX, Xlsx, saisiesEncoreAVerifier, ResultatsExcel };

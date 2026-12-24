/* =====================================================================
   SAUVEGARDES : copie des fichiers de données dans sauvegardes/AAAA-MM-JJ_HHhMM/
   =====================================================================
   Couche : socle (coeur/). Emploie le stockage, les dialogues et les préférences ; employé par les Réglages et la réinitialisation.
   Données : écrit le sous-dossier « sauvegardes » du dossier de la classe et les préférences « derniereSauvegarde » et
     « sauvegardeDocuments ».
   Accroches : déclare une action au registre (coeur/actions.js). */
import { Actions } from "./actions.js";
import { montrerReglages } from "./application.js";
import { Dialogue } from "./dialogues.js";
import { Empreinte } from "./empreinte.js";
import { toast } from "./messages.js";
import { esc } from "./page.js";
import { Prefs } from "./preferences.js";
import {
  aGarder,
  cheminValide,
  estTexte,
  libelle,
  lireContenu,
  lireTexteDans,
  nomValide,
  octets,
  racines,
} from "./sauvegardes-fichiers.js";
import {
  basculer,
  oublierPreparation,
  preparer,
  reprendreBasculeInterrompue,
  revenirAvant,
} from "./sauvegardes-restauration.js";
import { HorsLigne } from "./stockage-navigateur.js";
import { Dossier, Store } from "./stockage.js";
import { maintenant, texteDeLaDate } from "./temps.js";

/** Un fichier à copier : son chemin dans le dossier de la classe et le fichier. @typedef {{chemin: string, h: FichierDeLaClasse}} FichierASauvegarder */
/** Le manifeste d'une sauvegarde (« _sauvegarde.json ») : la liste des fichiers copiés, avec leur taille et leur empreinte.
 *  @typedef {{version: number, date: string, restaurable: boolean, documents?: boolean,
 *    fichiers: {chemin: string, taille: number, sha256: string}[]}} ManifesteDeSauvegarde */
/** Les sauvegardes du dossier de la classe : faire, liste, libelle, restaurer ; une par semaine, les 8 dernières gardées. */
const Sauvegarde = {
  GARDER: 8,
  /** Vrai si la case « Inclure les documents » est cochée. */
  documentsInclus() {
    return Prefs.lire().sauvegardeDocuments === true;
  },
  /** Coche ou décoche « Inclure les documents ». @param {boolean} oui */
  inclureDocuments(oui) {
    Prefs.ecrire({ sauvegardeDocuments: !!oui });
  },
  /** Fabrique le nom d'une sauvegarde d'après la date et l'heure. @param {string} [prefixe] */
  nom(prefixe = "") {
    const date = maintenant(),
      heure = [date.getHours(), date.getMinutes(), date.getSeconds()].map(nombre => String(nombre).padStart(2, "0")),
      h = [...heure, String(date.getMilliseconds()).padStart(3, "0")].join("-"); // « 14-05-09-042 »
    return prefixe + texteDeLaDate(date) + "_" + h + "_" + Math.random().toString(36).slice(2, 7);
  },
  /** Écrit le nom d'une sauvegarde en mots (sauvegardes-fichiers.js). */
  libelle,
  /** Liste tous les fichiers à sauvegarder (documents : avec les documents de l'enseignant). @param {boolean} [documents] */
  async fichiers(documents = false) {
    /** @type {FichierASauvegarder[]} */
    const out = [];
    /** Parcourt un dossier et ses sous-dossiers. @param {DossierDeLaClasse} dir @param {string} chemin */
    const parcourir = async (dir, chemin) => {
      for await (const [nom, entree] of dir.entries()) {
        if (nom.startsWith(".")) continue;
        if (entree.kind === "file" && aGarder(nom, documents) && nom !== "poste-actif.json")
          out.push({ chemin: chemin + nom, h: entree });
        else if (entree.kind === "directory") await parcourir(entree, chemin + nom + "/");
      }
    };
    for (const racine of racines(documents)) {
      let dir;
      try {
        dir = await Store.sousDossier(racine.split("/"), false);
      } catch (e) {
        if (/** @type {Error} */ (e).name === "NotFoundError") continue;
        throw e;
      }
      await parcourir(dir, racine + "/");
    }
    return out.sort((premier, second) => premier.chemin.localeCompare(second.chemin));
  },
  /** Fait une sauvegarde complète. @param {string} [nom] @param {boolean} [conserverIllisibles] @param {{documents?: boolean}} [options]
   *  @returns {Promise<boolean>} */
  async faire(
    nom,
    conserverIllisibles = false,
    { documents = /** @type {boolean} */ (Sauvegarde.documentsInclus()) } = {}
  ) {
    if (!Store.dir) return false;
    const date = maintenant();
    nom = nom || this.nom();
    let cree = false,
      valide = false;
    try {
      const parent = await this.dossierPourSauvegarder(nom);
      await parent.getDirectoryHandle(nom, { create: true });
      cree = true;
      await Store.ecrire(`sauvegardes/${nom}/_en-cours.json`, JSON.stringify({ version: 1, date: date.toISOString() }));
      const fichiers = await this.fichiers(documents),
        manifeste = { version: 1, date: date.toISOString(), restaurable: true, documents, fichiers: [] };
      if (!fichiers.length) throw new Error("Aucune donnée à sauvegarder.");
      for (const fichier of fichiers) await this.copier(nom, fichier, manifeste, conserverIllisibles);
      // Le manifeste est le dernier fichier : une copie interrompue reste incomplète.
      await Store.ecrire(`sauvegardes/${nom}/_sauvegarde.json`, JSON.stringify(manifeste));
      valide = true;
      Prefs.ecrire({ derniereSauvegarde: date.toISOString() });
      await Store.vider();
      await this.nettoyer();
      return true;
    } catch (e) {
      // une sauvegarde à moitié écrite est effacée ; si elle ne peut pas l'être, la liste l'ignore (pas de manifeste)
      if (cree && !valide)
        await Store.sousDossier(["sauvegardes"], false)
          .then(dossierSauv => dossierSauv.removeEntry(nom, { recursive: true }))
          .catch(() => null);
      toast("Sauvegarde impossible : " + /** @type {Error} */ (e).message, "warn");
      return false;
    }
  },
  /** Refuse une sauvegarde qui ne pourrait pas être complète (nom invalide ou déjà pris, modifications pas encore
   *  écrites) ; sinon rend le dossier « sauvegardes ». @param {string} nom */
  async dossierPourSauvegarder(nom) {
    if (!nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    if (!(await Store.vider()) || Store.attente.size || HorsLigne.liste().length)
      throw new Error(
        "Des modifications restent à enregistrer. Attendez leur enregistrement ou reconnectez le dossier avant de sauvegarder."
      );
    const parent = await Store.sousDossier(["sauvegardes"], true);
    try {
      await parent.getDirectoryHandle(nom);
      throw new Error("Ce nom de sauvegarde existe déjà.");
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
    }
    return parent;
  },
  /** Copie un fichier dans la sauvegarde et l'inscrit au manifeste (taille, empreinte) ; un fichier de données
   *  illisible arrête la sauvegarde, sauf pour une copie de sécurité (conserverIllisibles), alors non restaurable.
   *  @param {string} nom @param {FichierASauvegarder} fichier @param {ManifesteDeSauvegarde} manifeste
   *  @param {boolean} conserverIllisibles */
  async copier(nom, fichier, manifeste, conserverIllisibles) {
    const fichierLu = await fichier.h.getFile(),
      contenu = estTexte(fichier.chemin) ? await fichierLu.text() : new Uint8Array(await fichierLu.arrayBuffer());
    if (/\.json$/i.test(fichier.chemin))
      try {
        JSON.parse(/** @type {string} */ (contenu)); // un .json est lu en texte
      } catch {
        if (!conserverIllisibles) throw new Error("Fichier illisible : " + fichier.chemin);
        manifeste.restaurable = false;
      }
    await Store.ecrire(`sauvegardes/${nom}/${fichier.chemin}`, contenu);
    manifeste.fichiers.push({
      chemin: fichier.chemin,
      taille: octets(contenu).length,
      sha256: await Empreinte.sha256(contenu),
    });
  },
  /** Dit si une sauvegarde est allée jusqu'au bout. @param {DossierDeLaClasse} dossier */
  async terminee(dossier) {
    try {
      const manifeste = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
      return (
        manifeste.version === 1 &&
        manifeste.restaurable !== false &&
        Array.isArray(manifeste.fichiers) &&
        manifeste.fichiers.length > 0
      );
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") return false;
      // sans manifeste : une sauvegarde ancienne (terminée) n'a pas non plus de « _en-cours.json »
      return await dossier.getFileHandle("_en-cours.json").then(
        () => false,
        (/** @type {Error} */ erreur) => erreur.name === "NotFoundError"
      );
    }
  },
  /** Liste les sauvegardes, de la plus récente à la plus ancienne. */
  async liste() {
    if (!Store.dir) return [];
    try {
      const dossier = await Store.sousDossier(["sauvegardes"], true),
        noms = [];
      for await (const [nom, entree] of dossier.entries())
        if (entree.kind === "directory" && !nom.startsWith("_") && (await this.terminee(entree))) {
          // la date écrite dans la sauvegarde ; à défaut (fiche absente ou illisible), celle de son nom
          const trouve = nom.match(/(\d{4}-\d{2}-\d{2})_(\d{2})h(\d{2})/),
            dateDuNom = trouve ? Date.parse(`${trouve[1]}T${trouve[2]}:${trouve[3]}:00`) || 0 : 0;
          const date = await lireTexteDans(entree, "_sauvegarde.json")
            .then(texte => Date.parse(JSON.parse(texte).date) || 0)
            .catch(() => dateDuNom);
          noms.push({ nom, date });
        }
      return noms
        .sort((premier, second) => second.date - premier.date || second.nom.localeCompare(premier.nom))
        .map(sauvegarde => sauvegarde.nom);
    } catch {
      return [];
    }
  },
  /** Lit et vérifie le contenu d'une sauvegarde : [{chemin, contenu, sha256}] (contenu : texte, ou octets pour un
   *  document). copieDeSecurite : une copie
   *  « avant-restauration », qui peut garder un fichier illisible (elle sert à remettre l'état d'avant tel quel).
   *  @param {string} nom @param {{copieDeSecurite?: boolean}} [options]
   *  @returns {Promise<{chemin: string, contenu: string | Uint8Array<ArrayBuffer>, sha256: string}[]>} */
  async contenu(nom, { copieDeSecurite = false } = {}) {
    if (!nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    const dossier = await Store.sousDossier(["sauvegardes", nom], false),
      /** @type {{chemin: string, contenu: string | Uint8Array<ArrayBuffer>, sha256: string}[]} */
      fichiers = [],
      manifeste = await this.manifesteRestaurable(dossier, copieDeSecurite);
    if (manifeste) {
      const vus = new Set();
      for (const fichier of manifeste.fichiers) {
        if (!cheminValide(fichier.chemin, manifeste.documents === true) || vus.has(fichier.chemin))
          throw new Error("Chemin de sauvegarde invalide.");
        vus.add(fichier.chemin);
        const contenu = await lireContenu(dossier, fichier.chemin);
        if (octets(contenu).length !== fichier.taille || (await Empreinte.sha256(contenu)) !== fichier.sha256)
          throw new Error("Copie altérée : " + fichier.chemin);
        fichiers.push({ chemin: fichier.chemin, contenu, sha256: fichier.sha256 });
      }
    } else {
      // Compatibilité avec les sauvegardes antérieures, sans manifeste.
      /** @param {DossierDeLaClasse} dir @param {string} prefixe */
      const parcourir = async (dir, prefixe) => {
        for await (const [nomEntree, entree] of dir.entries()) {
          if (nomEntree.startsWith(".")) continue;
          if (entree.kind === "directory") await parcourir(entree, prefixe + nomEntree + "/");
          else {
            const chemin = prefixe + nomEntree;
            if (!cheminValide(chemin)) throw new Error("Chemin de sauvegarde invalide.");
            const contenu = await (await entree.getFile()).text();
            fichiers.push({ chemin, contenu, sha256: await Empreinte.sha256(contenu) });
          }
        }
      };
      await parcourir(dossier, "");
    }
    if (!fichiers.length) throw new Error("Sauvegarde vide.");
    if (copieDeSecurite) return fichiers;
    for (const fichier of fichiers)
      if (/\.json$/i.test(fichier.chemin))
        try {
          JSON.parse(/** @type {string} */ (fichier.contenu));
        } catch {
          throw new Error("Fichier illisible dans la sauvegarde : " + fichier.chemin);
        }
    return fichiers;
  },
  /** Le manifeste d'une sauvegarde, vérifié (version, liste des fichiers ; restaurable, sauf pour une copie de sécurité) ;
   *  undefined pour une sauvegarde ancienne terminée, sans manifeste. Refuse une sauvegarde incomplète ou altérée.
   *  @param {DossierDeLaClasse} dossier @param {boolean} copieDeSecurite */
  async manifesteRestaurable(dossier, copieDeSecurite) {
    let manifeste;
    try {
      manifeste = JSON.parse(await lireTexteDans(dossier, "_sauvegarde.json"));
    } catch (e) {
      if (/** @type {Error} */ (e).name !== "NotFoundError") throw e;
      if (!(await this.terminee(dossier))) throw new Error("Sauvegarde incomplète.");
    }
    if (
      manifeste &&
      (manifeste.version !== 1 ||
        (manifeste.restaurable === false && !copieDeSecurite) ||
        !Array.isArray(manifeste.fichiers) ||
        !manifeste.fichiers.length)
    )
      throw new Error("Cette copie n'est pas une sauvegarde restaurable.");
    return manifeste;
  },
  /** Supprime les sauvegardes les plus anciennes. */
  async nettoyer() {
    const noms = (await this.liste()).filter(nom => !nom.startsWith("avant"));
    const dossier = await Store.sousDossier(["sauvegardes"], true);
    // une sauvegarde ancienne impossible à effacer reste là : on réessaiera à la prochaine sauvegarde
    for (const ancienne of noms.slice(this.GARDER))
      await dossier.removeEntry(ancienne, { recursive: true }).catch(() => null);
  },
  /** Fait la sauvegarde automatique si elle est due. */
  async auto() {
    if (!Store.dir) return;
    const prefs = Prefs.lire(),
      date = maintenant();
    const derniere = prefs.derniereSauvegarde ? new Date(prefs.derniereSauvegarde) : null;
    const age = derniere ? (date.getTime() - derniere.getTime()) / 86400000 : 99;
    try {
      if (age >= 7 || (date.getDay() === 5 && (!derniere || texteDeLaDate(derniere) !== texteDeLaDate(date)))) {
        if (await this.faire()) console.info("Sauvegarde automatique faite");
      }
    } finally {
      /** @type {{autoFaite?: DossierDeLaClasse | null}} */ (this).autoFaite = Store.dir;
    } // l'assistant attend ce premier passage avant de parler d'une sauvegarde en retard
  },
  /* jours écoulés depuis la dernière sauvegarde réussie (null : aucune) */
  age() {
    const derniere = Prefs.lire().derniereSauvegarde;
    return derniere ? (maintenant().getTime() - new Date(derniere).getTime()) / 864e5 : null;
  },
  /** Le dossier vient de changer sous Glacis : la mémoire est oubliée et tout est relu. */
  async relireApresRestauration() {
    Store.retablir({ memoire: {}, connus: {} });
    await Dossier.recharger();
  },
  /** Restaure une sauvegarde : vérification, copie de sécurité de l'état actuel, préparation à côté, bascule (étapes et
   *  reprise : sauvegardes-restauration.js). @param {string} nom */
  async restaurer(nom) {
    if (!Store.dir) return false;
    if (
      !(await Dialogue.confirmer(
        `Remplacer les données actuelles par la sauvegarde du <b>${esc(libelle(nom))}</b> ?<br><span class="small">Une copie de l'état actuel est faite avant, au cas où.</span>`,
        { ok: "Restaurer", danger: true }
      ))
    )
      return;
    /** @type {string | null} */
    let avant = null,
      etape = "preparation";
    try {
      const fichiers = await this.contenu(nom),
        documents = fichiers.some(fichier => !estTexte(fichier.chemin));
      avant = this.nom("avant-restauration_");
      if (!(await this.faire(avant, true, { documents })))
        throw new Error("La copie de sécurité a échoué : restauration annulée.");
      await preparer(fichiers);
      etape = "bascule";
      await basculer({
        sauvegarde: nom,
        avant,
        documents,
        fichiers: fichiers.map(({ chemin, sha256 }) => ({ chemin, sha256 })),
      });
      await this.relireApresRestauration();
      toast("Sauvegarde restaurée.");
      return true;
    } catch (erreur) {
      if (etape === "bascule")
        return await revenirAvant(
          /** @type {Error} */ (erreur),
          /** @type {string} */ (avant), // la bascule vient après la copie : son nom est donc connu
          () => this.contenu(/** @type {string} */ (avant), { copieDeSecurite: true }),
          () => this.relireApresRestauration()
        );
      await oublierPreparation().catch(() => {});
      toast("Restauration impossible : " + /** @type {Error} */ (erreur).message, "warn", 12000);
      return false;
    }
  },
};

/* ---------- Action de l'assistant (audit de l'assistant) : une sauvegarde en retard ----------
   Glacis sauvegarde seule à l'ouverture du dossier (Sauvegarde.auto) ; resté ouvert plusieurs jours, ou après un échec,
   le dossier peut passer une semaine sans copie. Sans risque : une sauvegarde ne change aucune donnée (automatique permis). */
Actions.declarer({
  id: "sauvegarde",
  rang: 10,
  nom: "Sauvegarde en retard",
  icone: "dossier",
  priorite: 45,
  niveaux: ["proposer", "auto"],
  description:
    "Quand la dernière sauvegarde du dossier date de plus de sept jours : en fait une (dossier « sauvegardes », les huit dernières sont gardées).",
  /** Dit quand proposer une sauvegarde. */
  quand(sujet) {
    if (
      !sujet.dossier ||
      sujet.remp ||
      /** @type {{autoFaite?: DossierDeLaClasse | null}} */ (Sauvegarde).autoFaite !== Store.dir
    )
      return null;
    const anciennete = Sauvegarde.age();
    if (anciennete !== null && anciennete < 7) return null;
    const cle = "sauvegarde:" + sujet.date;
    if (Actions.entree(cle)) return null;
    return {
      cle,
      titre:
        anciennete === null
          ? "Aucune sauvegarde du dossier"
          : `Dernière sauvegarde il y a ${Math.floor(anciennete)} jours`,
      bouton: "Sauvegarder maintenant",
      raison:
        "Une sauvegarde copie les données de la classe dans le dossier « sauvegardes » ; Réglages › Dossier et sauvegardes " +
        "permet d’en restaurer une. Elle se fait d’habitude seule à l’ouverture du dossier et le vendredi.",
      gestes: [{ nom: "Voir les sauvegardes", faire: () => montrerReglages("dossier") }],
    };
  },
  /** Fait la sauvegarde proposée. */
  async faire() {
    /* une sauvegarde qui vient d'échouer n'est pas retentée à chaque minute (mode automatique) */
    if (Date.now() - (this._essai || 0) < 10 * 60e3) {
      toast("Une sauvegarde vient d’échouer : nouvel essai possible dans quelques minutes.", "warn");
      return null;
    }
    this._essai = Date.now();
    if (!(await Sauvegarde.faire())) return null;
    this._essai = 0;
    return { texte: "Sauvegarde du dossier faite (dossier « sauvegardes »)" };
  },
});

Dossier.declarerSuite("sauvegarde", () => Sauvegarde.auto()); // après chaque branchement du dossier
Dossier.declarerPrealable("restauration", () => reprendreBasculeInterrompue()); // avant de lire les données

export { Sauvegarde };

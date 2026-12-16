/* =====================================================================
   SAUVEGARDES : copie des fichiers de données dans sauvegardes/AAAA-MM-JJ_HHhMM/
   =====================================================================
   Couche : socle (coeur/). Emploie le stockage, les dialogues et les préférences ; employé par les Réglages et la réinitialisation.
   Données : écrit le sous-dossier « sauvegardes » du dossier de la classe et les préférences « derniereSauvegarde » et
     « sauvegardeDocuments ».
   Accroches : déclare une action au registre (coeur/actions.js). */
import { montrerReglages } from "./application.js";
import { esc } from "./page.js";
import { maintenant, texteDeLaDate } from "./temps.js";
import { toast } from "./messages.js";
import { Empreinte } from "./empreinte.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { CHEMINS, Dossier, HorsLigne, Store } from "./stockage.js";
import { Prefs } from "./preferences.js";
import { Actions } from "./actions.js";
import { Dialogue } from "./dialogues.js";

/** Les sauvegardes du dossier de la classe : faire, liste, libelle, restaurer ; une par semaine, les 8 dernières gardées. */
const Sauvegarde = {
  GARDER: 8,
  /* Les documents de l'enseignant (PDF, Word, images, classeurs…) ne sont copiés que si la case « Inclure les
     documents » est cochée (Réglages › Dossier et sauvegardes) : ils pèsent souvent bien plus lourd que les données,
     et huit sauvegardes sont gardées. Les données (.json) et les rapports (.md) le sont toujours. */
  EXTENSIONS_DOCUMENTS:
    /\.(pdf|docx?|odt|rtf|txt|csv|xlsx?|ods|pptx?|odp|png|jpe?g|gif|webp|svg|bmp|mp3|wav|ogg|m4a|mp4|webm)$/i,
  /** Vrai si la case « Inclure les documents » est cochée. */
  documentsInclus() {
    return Prefs.lire().sauvegardeDocuments === true;
  },
  /** Coche ou décoche « Inclure les documents ». @param {boolean} oui */
  inclureDocuments(oui) {
    Prefs.ecrire({ sauvegardeDocuments: !!oui });
  },
  /** Vrai pour un fichier de données ou un rapport, lu et écrit comme du texte (les documents le sont en octets).
   *  @param {string} chemin @returns {boolean} */
  estTexte(chemin) {
    return /\.(json|md)$/i.test(chemin);
  },
  /** Vrai si ce fichier entre dans une sauvegarde (avec ou sans les documents). @param {string} chemin @param {boolean} documents */
  aGarder(chemin, documents) {
    return this.estTexte(chemin) || (documents && this.EXTENSIONS_DOCUMENTS.test(chemin));
  },
  /** Liste les dossiers et fichiers de premier niveau à sauvegarder (avec les documents : tout « documents »). */
  racines(documents = false) {
    const racines = new Set([
      ...Object.values(CHEMINS)
        .filter(chemin => typeof chemin === "string")
        .map(chemin => chemin.split("/")[0]),
      "suivi",
      "rapports",
      ...(documents ? ["documents"] : ["documents/tableaux", "documents/rituels"]),
    ]);
    return [...racines];
  },
  /** Fabrique le nom d'une sauvegarde d'après la date et l'heure. @param {string} [prefixe] */
  nom(prefixe = "") {
    const date = maintenant(),
      heure = [date.getHours(), date.getMinutes(), date.getSeconds()].map(nombre => String(nombre).padStart(2, "0")),
      h = [...heure, String(date.getMilliseconds()).padStart(3, "0")].join("-"); // « 14-05-09-042 »
    return prefixe + texteDeLaDate(date) + "_" + h + "_" + Math.random().toString(36).slice(2, 7);
  },
  /** Écrit le nom d'une sauvegarde en mots. @param {string} n */
  libelle(n) {
    return n
      .replace(/^avant-restauration_/, "Avant restauration · ")
      .replace(/^avant-conversion-des-noms_(.+)_(\d{2})-(\d{2})-(\d{2})$/, "Avant conversion des noms · $1 à $2:$3:$4")
      .replace(/_(\d{2})-(\d{2})-(\d{2})-(\d{3})_[a-z0-9]+$/, " à $1:$2:$3.$4")
      .replace("_", " à ")
      .replace(/(\d)h(?=\d)/, "$1 h ");
  },
  /** @param {*} n */
  nomValide(n) {
    return typeof n === "string" && n && n !== "." && n !== ".." && !/[\\/]/.test(n);
  },
  /** Dit si un chemin a le droit d'être sauvegardé ou restauré. @param {string} chemin @param {boolean} [documents] */
  cheminValide(chemin, documents = false) {
    return (
      typeof chemin === "string" &&
      chemin.split("/").every(morceau => morceau && morceau !== "." && morceau !== "..") &&
      this.aGarder(chemin, documents) &&
      this.racines(documents).some(racine => chemin.startsWith(racine + "/"))
    );
  },
  /** Les octets d'un contenu (texte ou octets). @param {string|Uint8Array} contenu @returns {Uint8Array} */
  octets(contenu) {
    return typeof contenu === "string" ? new TextEncoder().encode(contenu) : contenu;
  },
  /** L'empreinte SHA-256 d'un contenu, en hexadécimal. @param {string|Uint8Array} contenu */
  empreinte(contenu) {
    return Empreinte.sha256(contenu);
  },
  /** Lit un fichier dans un dossier d'après son chemin. @param {*} dossier @param {string} chemin @returns {Promise<string>} */
  async lireDans(dossier, chemin) {
    const morceaux = chemin.split("/"),
      n = morceaux.pop();
    for (const x of morceaux) dossier = await dossier.getDirectoryHandle(x);
    return await (await (await dossier.getFileHandle(n)).getFile()).text();
  },
  /** Le contenu d'un fichier : du texte pour les données et les rapports, des octets pour un document.
   *  @param {*} dossier @param {string} chemin @returns {Promise<string|Uint8Array>} */
  async lireContenu(dossier, chemin) {
    if (this.estTexte(chemin)) return await this.lireDans(dossier, chemin);
    const morceaux = chemin.split("/"),
      nom = morceaux.pop();
    for (const morceau of morceaux) dossier = await dossier.getDirectoryHandle(morceau);
    return new Uint8Array(await (await (await dossier.getFileHandle(nom)).getFile()).arrayBuffer());
  },
  /** Liste tous les fichiers à sauvegarder (documents : avec les documents de l'enseignant). @param {boolean} [documents] */
  async fichiers(documents = false) {
    /** @type {{chemin: string, h: *}[]} */
    const out = [];
    /** Parcourt un dossier et ses sous-dossiers. @param {*} dir @param {string} chemin */
    const parcourir = async (dir, chemin) => {
      for await (const [nom, h] of dir.entries()) {
        if (nom.startsWith(".")) continue;
        if (h.kind === "file" && this.aGarder(nom, documents) && nom !== "poste-actif.json")
          out.push({ chemin: chemin + nom, h });
        else if (h.kind === "directory") await parcourir(h, chemin + nom + "/");
      }
    };
    for (const racine of this.racines(documents)) {
      let dir;
      try {
        dir = await Store.sousDossier(racine.split("/"), false);
      } catch (/** @type {*} */ e) {
        if (e.name === "NotFoundError") continue;
        throw e;
      }
      await parcourir(dir, racine + "/");
    }
    return out.sort((premier, second) => premier.chemin.localeCompare(second.chemin));
  },
  /** Fait une sauvegarde complète. @param {string} [nom] @param {boolean} [conserverIllisibles] @param {{documents?: boolean}} [options]
   *  @returns {Promise<boolean>} */
  async faire(nom, conserverIllisibles = false, { documents = /** @type {*} */ (Sauvegarde.documentsInclus()) } = {}) {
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
    } catch (/** @type {*} */ e) {
      // une sauvegarde à moitié écrite est effacée ; si elle ne peut pas l'être, la liste l'ignore (pas de manifeste)
      if (cree && !valide)
        await Store.sousDossier(["sauvegardes"], false)
          .then(dossierSauv => dossierSauv.removeEntry(nom, { recursive: true }))
          .catch(() => null);
      toast("Sauvegarde impossible : " + esc(e.message), "warn");
      return false;
    }
  },
  /** Refuse une sauvegarde qui ne pourrait pas être complète (nom invalide ou déjà pris, modifications pas encore
   *  écrites) ; sinon rend le dossier « sauvegardes ». @param {string} nom */
  async dossierPourSauvegarder(nom) {
    if (!this.nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    if (!(await Store.vider()) || Store.attente.size || HorsLigne.liste().length)
      throw new Error(
        "Des modifications restent à enregistrer. Attendez leur enregistrement ou reconnectez le dossier avant de sauvegarder."
      );
    const parent = await Store.sousDossier(["sauvegardes"], true);
    try {
      await parent.getDirectoryHandle(nom);
      throw new Error("Ce nom de sauvegarde existe déjà.");
    } catch (/** @type {*} */ e) {
      if (e.name !== "NotFoundError") throw e;
    }
    return parent;
  },
  /** Copie un fichier dans la sauvegarde et l'inscrit au manifeste (taille, empreinte) ; un fichier de données
   *  illisible arrête la sauvegarde, sauf pour une copie de sécurité (conserverIllisibles), alors non restaurable.
   *  @param {string} nom @param {{chemin: string, h: *}} fichier @param {{restaurable: boolean, fichiers: object[]}} manifeste
   *  @param {boolean} conserverIllisibles */
  async copier(nom, fichier, manifeste, conserverIllisibles) {
    const fichierLu = await fichier.h.getFile(),
      contenu = this.estTexte(fichier.chemin) ? await fichierLu.text() : new Uint8Array(await fichierLu.arrayBuffer());
    if (/\.json$/i.test(fichier.chemin))
      try {
        JSON.parse(contenu);
      } catch {
        if (!conserverIllisibles) throw new Error("Fichier illisible : " + fichier.chemin);
        manifeste.restaurable = false;
      }
    await Store.ecrire(`sauvegardes/${nom}/${fichier.chemin}`, contenu);
    manifeste.fichiers.push({
      chemin: fichier.chemin,
      taille: this.octets(contenu).length,
      sha256: await this.empreinte(contenu),
    });
  },
  /** Dit si une sauvegarde est allée jusqu'au bout. @param {*} dossier */
  async terminee(dossier) {
    try {
      const manifeste = JSON.parse(await this.lireDans(dossier, "_sauvegarde.json"));
      return (
        manifeste.version === 1 &&
        manifeste.restaurable !== false &&
        Array.isArray(manifeste.fichiers) &&
        manifeste.fichiers.length > 0
      );
    } catch (/** @type {*} */ e) {
      if (e.name !== "NotFoundError") return false;
      // sans manifeste : une sauvegarde ancienne (terminée) n'a pas non plus de « _en-cours.json »
      return await dossier.getFileHandle("_en-cours.json").then(
        () => false,
        (/** @type {*} */ erreur) => erreur.name === "NotFoundError"
      );
    }
  },
  /** Liste les sauvegardes, de la plus récente à la plus ancienne. */
  async liste() {
    if (!Store.dir) return [];
    try {
      const dossier = await Store.sousDossier(["sauvegardes"], true),
        noms = [];
      for await (const [n, h] of dossier.entries())
        if (h.kind === "directory" && !n.startsWith("_") && (await this.terminee(h))) {
          // la date écrite dans la sauvegarde ; à défaut (fiche absente ou illisible), celle de son nom
          const trouve = n.match(/(\d{4}-\d{2}-\d{2})_(\d{2})h(\d{2})/),
            dateDuNom = trouve ? Date.parse(`${trouve[1]}T${trouve[2]}:${trouve[3]}:00`) || 0 : 0;
          const date = await this.lireDans(h, "_sauvegarde.json")
            .then(texte => Date.parse(JSON.parse(texte).date) || 0)
            .catch(() => dateDuNom);
          noms.push({ n, date });
        }
      return noms
        .sort((premier, second) => second.date - premier.date || second.n.localeCompare(premier.n))
        .map(sauvegarde => sauvegarde.n);
    } catch {
      return [];
    }
  },
  /** Lit et vérifie le contenu d'une sauvegarde : [{chemin, contenu, sha256}] (contenu : texte, ou octets pour un
   *  document). copieDeSecurite : une copie
   *  « avant-restauration », qui peut garder un fichier illisible (elle sert à remettre l'état d'avant tel quel).
   *  @param {string} nom @param {{copieDeSecurite?: boolean}} [options]
   *  @returns {Promise<{chemin: string, contenu: string|Uint8Array, sha256: string}[]>} */
  async contenu(nom, { copieDeSecurite = false } = {}) {
    if (!this.nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    const dossier = await Store.sousDossier(["sauvegardes", nom], false),
      /** @type {{chemin: string, contenu: string|Uint8Array, sha256: string}[]} */
      fichiers = [],
      manifeste = await this.manifesteRestaurable(dossier, copieDeSecurite);
    if (manifeste) {
      const vus = new Set();
      for (const fichier of manifeste.fichiers) {
        if (!this.cheminValide(fichier.chemin, manifeste.documents === true) || vus.has(fichier.chemin))
          throw new Error("Chemin de sauvegarde invalide.");
        vus.add(fichier.chemin);
        const contenu = await this.lireContenu(dossier, fichier.chemin);
        if (this.octets(contenu).length !== fichier.taille || (await this.empreinte(contenu)) !== fichier.sha256)
          throw new Error("Copie altérée : " + fichier.chemin);
        fichiers.push({ chemin: fichier.chemin, contenu, sha256: fichier.sha256 });
      }
    } else {
      // Compatibilité avec les sauvegardes antérieures, sans manifeste.
      /** @param {*} dir @param {string} prefixe */
      const parcourir = async (dir, prefixe) => {
        for await (const [n, h] of dir.entries()) {
          if (n.startsWith(".")) continue;
          if (h.kind === "directory") await parcourir(h, prefixe + n + "/");
          else {
            const chemin = prefixe + n;
            if (!this.cheminValide(chemin)) throw new Error("Chemin de sauvegarde invalide.");
            const contenu = await (await h.getFile()).text();
            fichiers.push({ chemin, contenu, sha256: await this.empreinte(contenu) });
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
   *  @param {*} dossier @param {boolean} copieDeSecurite */
  async manifesteRestaurable(dossier, copieDeSecurite) {
    let manifeste;
    try {
      manifeste = JSON.parse(await this.lireDans(dossier, "_sauvegarde.json"));
    } catch (/** @type {*} */ e) {
      if (e.name !== "NotFoundError") throw e;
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
    for (const n of noms.slice(this.GARDER)) await dossier.removeEntry(n, { recursive: true }).catch(() => null);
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
      /** @type {*} */ (this).autoFaite = Store.dir;
    } // l'assistant attend ce premier passage avant de parler d'une sauvegarde en retard
  },
  /* jours écoulés depuis la dernière sauvegarde réussie (null : aucune) */
  age() {
    const derniere = Prefs.lire().derniereSauvegarde;
    return derniere ? (maintenant().getTime() - new Date(derniere).getTime()) / 864e5 : null;
  },
  /* Une restauration ne laisse jamais le dossier à moitié restauré. Le dossier de la classe ne peut pas être échangé
     d'un coup contre un autre (c'est celui que l'enseignant a choisi, souvent synchronisé) : la restauration se fait
     donc en deux temps, avec un carnet.
     1. Préparer : les fichiers de la sauvegarde sont copiés à côté, dans sauvegardes/_restauration/, puis relus et
        vérifiés (empreinte). Les données en place ne sont pas touchées : un échec ici ne change rien.
     2. Basculer : le carnet (_restauration/_bascule.json) est écrit, puis chaque fichier préparé remplace celui du
        dossier (chaque fichier est remplacé d'un seul coup, jamais à moitié écrit). Si un remplacement échoue, les
        fichiers déjà remplacés reprennent leur version d'avant (copie « avant-restauration »). Si Glacis est fermé ou
        l'ordinateur éteint pendant la bascule, le carnet la fait terminer au prochain branchement du dossier, avant
        toute lecture des données (Sauvegarde.reprendre). */
  PREPARATION: "_restauration",
  /** Restaure une sauvegarde : vérification, copie de sécurité de l'état actuel, préparation à côté, bascule. @param {string} nom */
  async restaurer(nom) {
    if (!Store.dir) return false;
    if (
      !(await Dialogue.confirmer(
        `Remplacer les données actuelles par la sauvegarde du <b>${esc(this.libelle(nom))}</b> ?<br><span class="small">Une copie de l'état actuel est faite avant, au cas où.</span>`,
        { ok: "Restaurer", danger: true }
      ))
    )
      return;
    /** @type {*} */
    let avant = null,
      etape = "preparation";
    try {
      const fichiers = await this.contenu(nom),
        documents = fichiers.some(fichier => !this.estTexte(fichier.chemin));
      avant = this.nom("avant-restauration_");
      if (!(await this.faire(avant, true, { documents })))
        throw new Error("La copie de sécurité a échoué : restauration annulée.");
      await this.preparer(fichiers);
      etape = "bascule";
      await this.basculer({
        sauvegarde: nom,
        avant,
        documents,
        fichiers: fichiers.map(({ chemin, sha256 }) => ({ chemin, sha256 })),
      });
      await this.relireApresRestauration();
      toast("Sauvegarde restaurée.");
      return true;
    } catch (/** @type {*} */ e) {
      if (etape === "bascule") return await this.revenirAvant(e, avant);
      await this.oublierPreparation().catch(() => {});
      toast("Restauration impossible : " + esc(e.message), "warn", 12000);
      return false;
    }
  },
  /** Le dossier vient de changer sous Glacis : la mémoire est oubliée et tout est relu. */
  async relireApresRestauration() {
    Store.retablir({ mem: {}, connus: {} });
    await Dossier.recharger();
  },
  /** 1. Copie les fichiers de la sauvegarde dans sauvegardes/_restauration/, puis relit et vérifie chaque copie.
   *  @param {{chemin: string, contenu: string|Uint8Array, sha256: string}[]} fichiers */
  async preparer(fichiers) {
    await this.oublierPreparation();
    const racine = `sauvegardes/${this.PREPARATION}/`;
    await Store.ecrire(racine + "_en-cours.json", "{}"); // la liste des sauvegardes l'ignore
    const dossier = await Store.sousDossier(["sauvegardes", this.PREPARATION], false);
    for (const fichier of fichiers) {
      await Store.ecrire(racine + fichier.chemin, fichier.contenu);
      if ((await this.empreinte(await this.lireContenu(dossier, fichier.chemin))) !== fichier.sha256)
        throw new Error("Copie préparée altérée : " + fichier.chemin);
    }
  },
  /** 2. Écrit le carnet, puis remplace chaque fichier du dossier par sa copie préparée (vérifiée de nouveau) ; une
   *  erreur emporte la liste des fichiers déjà remplacés (remplaces). @param {{sauvegarde: string, avant: string,
   *  documents: boolean, fichiers: {chemin: string, sha256: string}[]}} carnet */
  async basculer(carnet) {
    await Store.ecrire(`sauvegardes/${this.PREPARATION}/_bascule.json`, JSON.stringify(carnet));
    const dossier = await Store.sousDossier(["sauvegardes", this.PREPARATION], false),
      remplaces = [];
    try {
      for (const fichier of carnet.fichiers) {
        if (!this.cheminValide(fichier.chemin, carnet.documents === true))
          throw new Error("Chemin de sauvegarde invalide.");
        const contenu = await this.lireContenu(dossier, fichier.chemin);
        if ((await this.empreinte(contenu)) !== fichier.sha256)
          throw new Error("Copie préparée altérée : " + fichier.chemin);
        remplaces.push(fichier.chemin);
        await Store.ecrire(fichier.chemin, contenu);
      }
    } catch (/** @type {*} */ e) {
      e.remplaces = remplaces;
      throw e;
    }
    await this.oublierPreparation();
  },
  /** La bascule a échoué en route : les fichiers déjà remplacés reprennent leur version d'avant. Si même cela
   *  échoue, le dossier est déconnecté et le carnet reste : la restauration sera terminée au prochain branchement.
   *  @param {*} e @param {string} avant */
  async revenirAvant(e, avant) {
    try {
      const copie = new Map(
        (await this.contenu(avant, { copieDeSecurite: true })).map(fichier => [fichier.chemin, fichier.contenu])
      );
      for (const chemin of e.remplaces || [])
        if (copie.has(chemin)) await Store.ecrire(chemin, /** @type {string|Uint8Array} */ (copie.get(chemin)));
        else await this.effacer(chemin); // absent avant la restauration
      await this.oublierPreparation();
      await this.relireApresRestauration();
      toast(
        "Restauration impossible : " + esc(e.message) + ". Les données d'avant ont été remises en place.",
        "warn",
        12000
      );
    } catch {
      Store.retablir({ dir: null });
      toast(
        "Restauration impossible : " +
          esc(e.message) +
          ". Le dossier a été déconnecté ; la restauration sera terminée à sa prochaine connexion. L'état précédent est conservé dans sauvegardes/" +
          esc(avant) +
          ".",
        "warn",
        15000
      );
    }
    return false;
  },
  /** Au branchement du dossier, avant toute lecture : termine une bascule interrompue (carnet présent), sinon
   *  efface une préparation abandonnée. Ne lance jamais d'erreur. */
  async reprendre() {
    /** @type {*} */
    let carnet = null;
    try {
      carnet = JSON.parse(/** @type {*} */ (await Store.lire(`sauvegardes/${this.PREPARATION}/_bascule.json`, true)));
      if (!carnet) return await this.oublierPreparation();
      await this.basculer(carnet);
      toast(
        `Une restauration interrompue (Glacis fermé pendant qu'elle se faisait) a été terminée : sauvegarde du ${esc(this.libelle(carnet.sauvegarde))}.`,
        "warn",
        12000
      );
    } catch (/** @type {*} */ e) {
      JournalErreurs.rattrapee(e, "sauvegardes : reprise d'une restauration interrompue");
      if (carnet)
        toast(
          `Une restauration interrompue n'a pas pu être terminée (${esc(e.message)}). L'état d'avant est conservé dans sauvegardes/${esc(carnet.avant)}.`,
          "warn",
          15000
        );
    }
  },
  /** Efface la préparation d'une restauration (sauvegardes/_restauration/), si elle existe. */
  async oublierPreparation() {
    try {
      await (await Store.sousDossier(["sauvegardes"], false)).removeEntry(this.PREPARATION, { recursive: true });
    } catch (/** @type {*} */ e) {
      if (e.name !== "NotFoundError") throw e;
    }
  },
  /** Efface un fichier du dossier de la classe (absent : rien à faire). @param {string} chemin */
  async effacer(chemin) {
    const morceaux = chemin.split("/"),
      nom = morceaux.pop();
    try {
      await (await Store.sousDossier(morceaux, false)).removeEntry(nom);
    } catch (/** @type {*} */ e) {
      if (e.name !== "NotFoundError") throw e;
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
  quand(/** @type {*} */ sujet) {
    if (!sujet.dossier || sujet.remp || /** @type {*} */ (Sauvegarde).autoFaite !== Store.dir) return null;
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
        "Une sauvegarde copie les données de la classe dans le dossier « sauvegardes » ; Réglages › Dossier et sauvegardes permet d’en restaurer une. Elle se fait d’habitude seule à l’ouverture du dossier et le vendredi.",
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
Dossier.declarerPrealable("restauration", () => Sauvegarde.reprendre()); // avant de lire les données

export { Sauvegarde };

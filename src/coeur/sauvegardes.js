/* =====================================================================
   SAUVEGARDES : copie des fichiers de données dans sauvegardes/AAAA-MM-JJ_HHhMM/
   =====================================================================
   Couche : socle (coeur/). Emploie le stockage, les dialogues et les préférences ; employé par les Réglages et la réinitialisation.
   Données : écrit le sous-dossier « sauvegardes » du dossier de la classe et la préférence « derniereSauvegarde ».
   Accroches : déclare une action au registre (coeur/actions.js). */
import { montrerReglages } from "./application.js";
import { esc } from "./page.js";
import { maintenant, texteDeLaDate } from "./temps.js";
import { toast } from "./messages.js";
import { CHEMINS, Dossier, HorsLigne, Store } from "./stockage.js";
import { Prefs } from "./preferences.js";
import { Actions } from "./actions.js";
import { Dialogue } from "./dialogues.js";

/** Les sauvegardes du dossier de la classe : faire, liste, libelle, restaurer ; une par semaine, les 8 dernières gardées. */
const Sauvegarde = {
  GARDER: 8,
  /** Liste les dossiers et fichiers de premier niveau à sauvegarder. */
  racines() {
    return [
      ...new Set([
        ...Object.values(CHEMINS)
          .filter(chemin => typeof chemin === "string")
          .map(chemin => chemin.split("/")[0]),
        "suivi",
        "rapports",
        "documents/tableaux",
        "documents/rituels",
      ]),
    ];
  },
  /** Fabrique le nom d'une sauvegarde d'après la date et l'heure. */
  nom(prefixe = "") {
    const date = maintenant(),
      h =
        [date.getHours(), date.getMinutes(), date.getSeconds()]
          .map(nombre => String(nombre).padStart(2, "0"))
          .join("-") +
        "-" +
        String(date.getMilliseconds()).padStart(3, "0");
    return prefixe + texteDeLaDate(date) + "_" + h + "_" + Math.random().toString(36).slice(2, 7);
  },
  /** Écrit le nom d'une sauvegarde en mots. */
  libelle(n) {
    return n
      .replace(/^avant-restauration_/, "Avant restauration · ")
      .replace(/^avant-conversion-des-noms_(.+)_(\d{2})-(\d{2})-(\d{2})$/, "Avant conversion des noms · $1 à $2:$3:$4")
      .replace(/_(\d{2})-(\d{2})-(\d{2})-(\d{3})_[a-z0-9]+$/, " à $1:$2:$3.$4")
      .replace("_", " à ")
      .replace(/(\d)h(?=\d)/, "$1 h ");
  },
  nomValide(n) {
    return typeof n === "string" && n && n !== "." && n !== ".." && !/[\\/]/.test(n);
  },
  /** Dit si un chemin a le droit d'être sauvegardé ou restauré. */
  cheminValide(chemin) {
    return (
      typeof chemin === "string" &&
      chemin.split("/").every(morceau => morceau && morceau !== "." && morceau !== "..") &&
      /\.(json|md)$/i.test(chemin) &&
      this.racines().some(racine => chemin.startsWith(racine + "/"))
    );
  },
  async empreinte(texte) {
    const condensat = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
    return [...new Uint8Array(condensat)].map(octet => octet.toString(16).padStart(2, "0")).join("");
  },
  /** Lit un fichier dans un dossier d'après son chemin. */
  async lireDans(dossier, chemin) {
    const morceaux = chemin.split("/"),
      n = morceaux.pop();
    for (const x of morceaux) dossier = await dossier.getDirectoryHandle(x);
    return await (await (await dossier.getFileHandle(n)).getFile()).text();
  },
  /** Liste tous les fichiers à sauvegarder. */
  async fichiers() {
    const out = [];
    /** Parcourt un dossier et ses sous-dossiers. */
    const parcourir = async (dir, chemin) => {
      for await (const [nom, h] of dir.entries()) {
        if (nom.startsWith(".")) continue;
        if (h.kind === "file" && /\.(json|md)$/i.test(nom) && nom !== "poste-actif.json")
          out.push({ chemin: chemin + nom, h });
        else if (h.kind === "directory") await parcourir(h, chemin + nom + "/");
      }
    };
    for (const racine of this.racines()) {
      let dir;
      try {
        dir = await Store.sousDossier(racine.split("/"), false);
      } catch (e) {
        if (e.name === "NotFoundError") continue;
        throw e;
      }
      await parcourir(dir, racine + "/");
    }
    return out.sort((premier, second) => premier.chemin.localeCompare(second.chemin));
  },
  /** Fait une sauvegarde complète. */
  async faire(nom, conserverIllisibles = false) {
    if (!Store.dir) return false;
    const date = maintenant();
    nom = nom || this.nom();
    let cree = false,
      valide = false;
    try {
      if (!this.nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
      if (!(await Store.vider()) || Store.attente.size || HorsLigne.liste().length)
        throw new Error(
          "Des modifications restent à enregistrer. Attendez leur enregistrement ou reconnectez le dossier avant de sauvegarder."
        );
      const parent = await Store.sousDossier(["sauvegardes"], true);
      try {
        await parent.getDirectoryHandle(nom);
        throw new Error("Ce nom de sauvegarde existe déjà.");
      } catch (e) {
        if (e.name !== "NotFoundError") throw e;
      }
      await parent.getDirectoryHandle(nom, { create: true });
      cree = true;
      await Store.ecrire(`sauvegardes/${nom}/_en-cours.json`, JSON.stringify({ version: 1, date: date.toISOString() }));
      const fichiers = await this.fichiers(),
        manifeste = { version: 1, date: date.toISOString(), restaurable: true, fichiers: [] };
      if (!fichiers.length) throw new Error("Aucune donnée à sauvegarder.");
      for (const fichier of fichiers) {
        const texte = await (await fichier.h.getFile()).text();
        if (/\.json$/i.test(fichier.chemin))
          try {
            JSON.parse(texte);
          } catch {
            if (!conserverIllisibles) throw new Error("Fichier illisible : " + fichier.chemin);
            manifeste.restaurable = false;
          }
        await Store.ecrire(`sauvegardes/${nom}/${fichier.chemin}`, texte);
        manifeste.fichiers.push({
          chemin: fichier.chemin,
          taille: new TextEncoder().encode(texte).length,
          sha256: await this.empreinte(texte),
        });
      }
      // Le manifeste est le dernier fichier : une copie interrompue reste incomplète.
      await Store.ecrire(`sauvegardes/${nom}/_sauvegarde.json`, JSON.stringify(manifeste));
      valide = true;
      Prefs.ecrire({ derniereSauvegarde: date.toISOString() });
      await Store.vider();
      await this.nettoyer();
      return true;
    } catch (e) {
      if (cree && !valide)
        try {
          const dossierSauv = await Store.sousDossier(["sauvegardes"], false);
          await dossierSauv.removeEntry(nom, { recursive: true });
        } catch {}
      toast("Sauvegarde impossible : " + esc(e.message), "warn");
      return false;
    }
  },
  /** Dit si une sauvegarde est allée jusqu'au bout. */
  async terminee(dossier) {
    try {
      const manifeste = JSON.parse(await this.lireDans(dossier, "_sauvegarde.json"));
      return (
        manifeste.version === 1 &&
        manifeste.restaurable !== false &&
        Array.isArray(manifeste.fichiers) &&
        manifeste.fichiers.length > 0
      );
    } catch (e) {
      if (e.name !== "NotFoundError") return false;
      try {
        await dossier.getFileHandle("_en-cours.json");
        return false;
      } catch (e) {
        return e.name === "NotFoundError";
      }
    }
  },
  /** Liste les sauvegardes, de la plus récente à la plus ancienne. */
  async liste() {
    if (!Store.dir) return [];
    try {
      const dossier = await Store.sousDossier(["sauvegardes"], true),
        noms = [];
      for await (const [n, h] of dossier.entries())
        if (h.kind === "directory" && (await this.terminee(h))) {
          let date = 0;
          try {
            date = Date.parse(JSON.parse(await this.lireDans(h, "_sauvegarde.json")).date) || 0;
          } catch {
            const trouve = n.match(/(\d{4}-\d{2}-\d{2})_(\d{2})h(\d{2})/);
            if (trouve) date = Date.parse(`${trouve[1]}T${trouve[2]}:${trouve[3]}:00`) || 0;
          }
          noms.push({ n, date });
        }
      return noms
        .sort((premier, second) => second.date - premier.date || second.n.localeCompare(premier.n))
        .map(sauvegarde => sauvegarde.n);
    } catch {
      return [];
    }
  },
  /** Lit et vérifie le contenu d'une sauvegarde. */
  async contenu(nom) {
    if (!this.nomValide(nom)) throw new Error("Nom de sauvegarde invalide.");
    const dossier = await Store.sousDossier(["sauvegardes", nom], false),
      fichiers = [];
    let manifeste;
    try {
      manifeste = JSON.parse(await this.lireDans(dossier, "_sauvegarde.json"));
    } catch (e) {
      if (e.name !== "NotFoundError") throw e;
      if (!(await this.terminee(dossier))) throw new Error("Sauvegarde incomplète.");
    }
    if (manifeste) {
      if (
        manifeste.version !== 1 ||
        manifeste.restaurable === false ||
        !Array.isArray(manifeste.fichiers) ||
        !manifeste.fichiers.length
      )
        throw new Error("Cette copie n'est pas une sauvegarde restaurable.");
      const vus = new Set();
      for (const fichier of manifeste.fichiers) {
        if (!this.cheminValide(fichier.chemin) || vus.has(fichier.chemin))
          throw new Error("Chemin de sauvegarde invalide.");
        vus.add(fichier.chemin);
        const texte = await this.lireDans(dossier, fichier.chemin);
        if (
          new TextEncoder().encode(texte).length !== fichier.taille ||
          (await this.empreinte(texte)) !== fichier.sha256
        )
          throw new Error("Copie altérée : " + fichier.chemin);
        fichiers.push({ chemin: fichier.chemin, texte });
      }
    } else {
      // Compatibilité avec les sauvegardes antérieures, sans manifeste.
      const parcourir = async (dir, prefixe) => {
        for await (const [n, h] of dir.entries()) {
          if (n.startsWith(".")) continue;
          if (h.kind === "directory") await parcourir(h, prefixe + n + "/");
          else {
            const chemin = prefixe + n;
            if (!this.cheminValide(chemin)) throw new Error("Chemin de sauvegarde invalide.");
            fichiers.push({ chemin, texte: await (await h.getFile()).text() });
          }
        }
      };
      await parcourir(dossier, "");
    }
    if (!fichiers.length) throw new Error("Sauvegarde vide.");
    for (const fichier of fichiers)
      if (/\.json$/i.test(fichier.chemin))
        try {
          JSON.parse(fichier.texte);
        } catch {
          throw new Error("Fichier illisible dans la sauvegarde : " + fichier.chemin);
        }
    return fichiers;
  },
  /** Supprime les sauvegardes les plus anciennes. */
  async nettoyer() {
    const noms = (await this.liste()).filter(nom => !nom.startsWith("avant"));
    const dossier = await Store.sousDossier(["sauvegardes"], true);
    for (const n of noms.slice(this.GARDER)) {
      try {
        await dossier.removeEntry(n, { recursive: true });
      } catch {}
    }
  },
  /** Fait la sauvegarde automatique si elle est due. */
  async auto() {
    if (!Store.dir) return;
    const prefs = Prefs.lire(),
      date = maintenant();
    const derniere = prefs.derniereSauvegarde ? new Date(prefs.derniereSauvegarde) : null;
    const age = derniere ? (date - derniere) / 86400000 : 99;
    try {
      if (age >= 7 || (date.getDay() === 5 && (!derniere || texteDeLaDate(derniere) !== texteDeLaDate(date)))) {
        if (await this.faire()) console.info("Sauvegarde automatique faite");
      }
    } finally {
      this.autoFaite = Store.dir;
    } // l'assistant attend ce premier passage avant de parler d'une sauvegarde en retard
  },
  /* jours écoulés depuis la dernière sauvegarde réussie (null : aucune) */
  age() {
    const derniere = Prefs.lire().derniereSauvegarde;
    return derniere ? (maintenant() - new Date(derniere)) / 864e5 : null;
  },
  /** Restaure une sauvegarde. */
  async restaurer(nom) {
    if (!Store.dir) return false;
    if (
      !(await Dialogue.confirmer(
        `Remplacer les données actuelles par la sauvegarde du <b>${esc(this.libelle(nom))}</b> ?<br><span class="small">Une copie de l'état actuel est faite avant, au cas où.</span>`,
        { ok: "Restaurer", danger: true }
      ))
    )
      return;
    let avant = null,
      commence = false;
    try {
      const fichiers = await this.contenu(nom);
      avant = this.nom("avant-restauration_");
      if (!(await this.faire(avant, true))) throw new Error("La copie de sécurité a échoué : restauration annulée.");
      for (const fichier of fichiers) {
        commence = true;
        await Store.ecrire(fichier.chemin, fichier.texte);
      }
      Store.retablir({ mem: {} });
      await Dossier.recharger();
      toast("Sauvegarde restaurée.");
      return true;
    } catch (e) {
      if (commence) Store.retablir({ dir: null });
      toast(
        "Restauration impossible : " +
          esc(e.message) +
          (commence
            ? ". Le dossier a été déconnecté. L'état précédent est conservé dans sauvegardes/" + esc(avant) + "."
            : ""),
        "warn",
        12000
      );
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
    if (!sujet.dossier || sujet.remp || Sauvegarde.autoFaite !== Store.dir) return null;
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

export { Sauvegarde };

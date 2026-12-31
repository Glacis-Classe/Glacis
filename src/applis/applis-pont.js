/* Explorer, pont : ce que l'appli affichée demande à Glacis (lire et écrire ses fichiers de données), côté Glacis (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (Store, vues, version, édition). Le côté appli est pont-applis.js, servi à l'appli sous /_ma-classe/pont.js.
   Données : lit et écrit « Applis/<dossier de l'appli>/donnees/ » dans le dossier de la classe, jamais ailleurs ; sans
     dossier connecté, une appli intégrée garde ses fichiers de texte dans le navigateur (clé PREFIXE_DES_CLES + « -appli:<id>:<chemin> »,
     2 Mo au plus par fichier).
   Erreurs : l'opération « erreur » (une erreur de l'appli, signalée par son pont) est notée dans le journal des erreurs,
     avec le nom de l'appli, même sans dossier connecté.
   Accroches : Applis.init écoute l'événement « message » de la page ; chaque message passe par pontMessage, qui ne répond
     qu'à une appli ouverte et seulement pour SON dossier « donnees » (chemins contrôlés par cheminSur). S'inscrit auprès de
     stockage-autre-classe.js (declarerUnTravailGarde).
   Pourquoi ainsi : une appli tourne dans un cadre à part ; elle ne touche pas au disque, elle demande à Glacis, qui vérifie
     d'où vient le message, le nom du dossier et la taille (MAX_OCTETS). Format des messages : docs/APPLIS.md. */
import { Applis } from "./applis.js";
import { DOSSIER_NOM, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { declarerUnTravailGarde } from "../coeur/stockage-autre-classe.js";
import { Store } from "../coeur/stockage.js";
import { VERSION_APPLI } from "../coeur/version.js";
import { vue } from "../coeur/vues.js";

/** @typedef {import("./applis-lancement.js").Appli} Appli */
/** @typedef {import("./applis-lancement.js").SceneAppli} SceneAppli */
/** Ce qu'une écriture peut donner : un texte, un Blob ou des octets.
 *  @typedef {string | Blob | ArrayBuffer | ArrayBufferView} ContenuRecu */
/** Un message d'une appli (pont-applis.js) : l'opération demandée et ce qu'elle porte. Rien n'y est sûr : le chemin et
 *  le contenu sont vérifiés avant emploi.
 *  @typedef {{pont?: string, op: string, n?: number, chemin?: unknown, contenu?: ContenuRecu,
 *    barre?: import("./applis-barre.js").DeclarationDeBarre, message?: string, endroit?: string}} MessageDuPont */
/** La réponse à une opération : la valeur rendue à l'appli, puis ce qui lui est transféré (des octets). La valeur est
 *  quelconque : sa forme dépend de l'opération.
 *  @typedef {[unknown, Transferable[]?]} ReponseDuPont */
/** Ce que l'appli demande à Glacis : la partie de Applis écrite ici.
 *  @typedef {{
 *    MAX_OCTETS: number, pontMessage(evenement: MessageEvent): Promise<void>,
 *    noterErreurAppli(appli: {nom: string}, message: {message?: string, endroit?: string}): void,
 *    cheminSur(chemin: unknown): string[], donnees(appli: Appli, sous: string[], creer: boolean): Promise<DossierDeLaClasse>,
 *    estContenuEcrivable(valeur: unknown): boolean,
 *    pontAction(a: Appli, message: MessageDuPont, scene?: ?SceneAppli): Promise<ReponseDuPont>,
 *    pontLire(appli: Appli, message: MessageDuPont): Promise<ReponseDuPont>,
 *    pontEcrire(appli: Appli, message: MessageDuPont): Promise<ReponseDuPont>,
 *    pontLister(appli: Appli, message: MessageDuPont): Promise<ReponseDuPont>,
 *    pontSupprimer(appli: Appli, message: MessageDuPont): Promise<ReponseDuPont>,
 *    pontNavigateur(appli: Appli, message: MessageDuPont): ReponseDuPont,
 *  }} MembresDuPont */

/** Où le navigateur garde les fichiers des applis, sans dossier connecté. */
const FICHIERS_SANS_DOSSIER = PREFIXE_DES_CLES + "-appli:";
/* les opérations du pont sur les fichiers de l'appli, et la méthode qui fait chacune */
const OPERATIONS_DE_FICHIER = {
  lire: "pontLire",
  lireOctets: "pontLire",
  ecrire: "pontEcrire",
  lister: "pontLister",
  supprimer: "pontSupprimer",
};
/* un fichier absent n'est pas une erreur : lire rend null, lister une liste vide, supprimer false */
/** @param {unknown} e */
function fichierAbsent(e) {
  return ["NotFoundError", "TypeMismatchError"].includes(/** @type {Error} */ (e)?.name);
}
Applis.declarerPartie(
  /** @satisfies {MembresDuPont & ThisType<import("./applis.js").Explorer>} */ ({
    /* ---------- PONT : l'appli affichée lit et écrit dans « Applis/<dossier>/donnees/ » ---------- */
    MAX_OCTETS: 100 * 1024 * 1024,
    /** Reçoit un message d'une appli affichée dans Glacis, exécute l'opération demandée et lui répond. */
    async pontMessage(evenement) {
      const message = evenement.data;
      if (!message || message.pont !== "ma-classe" || typeof message.op !== "string") return;
      const scene = this.scenes.find(scene => scene.cadre.contentWindow === evenement.source);
      if (!scene) return;
      if (message.op === "erreur") return this.noterErreurAppli(scene.appli, message); // l'appli n'attend pas de réponse
      /** Répond à l'appli qui a écrit (réussite ou échec), en lui rendant les données transférées. */
      const repondre = /** @param {boolean} reussi @param {unknown} resultat @param {Transferable[]} [transfert] */ (
        reussi,
        resultat,
        transfert = []
      ) => {
        try {
          /** @type {Window} */ (evenement.source).postMessage(
            { pont: "ma-classe", reponse: message.n, ok: reussi, resultat },
            !evenement.origin || evenement.origin === "null" ? "*" : evenement.origin,
            transfert
          );
        } catch (e) {
          console.warn("pont", e);
          JournalErreurs.rattrapee(e, "applis : réponse du pont");
        }
      };
      try {
        const [valeur, transferts] = await this.pontAction(scene.appli, message, scene);
        repondre(true, valeur ?? null, transferts);
      } catch (e) {
        repondre(false, String(/** @type {Error} */ (e)?.message || e));
      }
    },
    /** Note dans le journal des erreurs une erreur signalée par une appli, précédée de son nom. */
    noterErreurAppli(appli, message) {
      const endroit = message.endroit ? `${appli.nom} · ${message.endroit}` : appli.nom;
      JournalErreurs.noter("appli", message.message ?? "", endroit);
    },
    /** Transforme un chemin demandé par l'appli en liste de dossiers sûrs (12 niveaux au plus, sans « .. »). */
    cheminSur(chemin) {
      const morceaux = String(chemin ?? "")
        .split(/[\\/]+/)
        .filter(Boolean);
      if (
        morceaux.length > 12 ||
        morceaux.some(
          morceau => morceau === "." || morceau === ".." || morceau.length > 120 || /[:*?"<>|\x00-\x1f]/.test(morceau)
        )
      )
        throw new Error("chemin refusé : " + String(chemin).slice(0, 80));
      return morceaux;
    },
    async donnees(appli, sous, creer) {
      return await Store.sousDossier(["Applis", this.idDonnees(appli), "donnees", ...sous], creer);
    },
    /** Vrai si une appli peut écrire ce contenu dans un fichier : un texte, un Blob ou des octets. */
    estContenuEcrivable(valeur) {
      return (
        typeof valeur === "string" ||
        valeur instanceof Blob ||
        valeur instanceof ArrayBuffer ||
        ArrayBuffer.isView(valeur)
      );
    },
    /** Exécute une opération du pont (bonjour, barre, fermer, lire, écrire, lister, supprimer) dans le dossier de
     *  données de l'appli. */
    async pontAction(appli, message, scene = null) {
      if (message.op === "bonjour")
        return [
          {
            version: 2,
            maClasse: VERSION_APPLI,
            appli: { id: appli.id, nom: appli.nom },
            dossier: !!Store.dir || !!appli.integree,
          },
        ];
      if (message.op === "barre") {
        if (scene) {
          scene.barre = this.barreSure(message.barre);
          if (scene === this.scene && vue === "appli") this.poserBarre();
        }
        return [true];
      }
      if (message.op === "fermer") {
        this.ouvrir();
        return [true];
      }
      if (!Store.dir && appli.integree) return this.pontNavigateur(appli, message); // sans dossier connecté, une appli intégrée garde ses fichiers dans le navigateur
      if (!Store.dir) throw new Error("Le dossier « " + DOSSIER_NOM + " » n'est pas connecté.");
      if (!Object.hasOwn(OPERATIONS_DE_FICHIER, message.op)) throw new Error("opération inconnue : " + message.op);
      return this[
        /** @type {Record<string, "pontLire" | "pontEcrire" | "pontLister" | "pontSupprimer">} */ (
          OPERATIONS_DE_FICHIER
        )[message.op]
      ](appli, message);
    },
    /* « lire » (un texte) ou « lireOctets » : null si le fichier n'existe pas */
    async pontLire(appli, message) {
      const morceaux = this.cheminSur(message.chemin),
        nom = morceaux.pop();
      if (!nom) throw new Error("nom de fichier manquant");
      let fichier;
      try {
        fichier = await (await (await this.donnees(appli, morceaux, false)).getFileHandle(nom)).getFile();
      } catch (e) {
        if (fichierAbsent(e)) return [null];
        throw e;
      }
      if (message.op === "lire") return [await fichier.text()];
      const octets = await fichier.arrayBuffer();
      return [octets, [octets]];
    },
    /* « ecrire » : un texte, un Blob ou des octets, 100 Mo au plus ; les dossiers manquants sont créés */
    async pontEcrire(appli, message) {
      const morceaux = this.cheminSur(message.chemin),
        nom = morceaux.pop();
      if (!nom) throw new Error("nom de fichier manquant");
      const valeur = message.contenu ?? "",
        taille =
          typeof valeur === "string"
            ? valeur.length * 3
            : (/** @type {{size?: number, byteLength?: number}} */ (valeur).size ??
              /** @type {{byteLength?: number}} */ (valeur).byteLength ??
              0);
      if (!this.estContenuEcrivable(valeur)) throw new Error("contenu attendu : texte, Blob ou octets");
      if (taille > this.MAX_OCTETS) throw new Error("fichier trop gros (100 Mo au plus)");
      const h = await (await this.donnees(appli, morceaux, true)).getFileHandle(nom, { create: true }),
        w = await h.createWritable();
      await w.write(/** @type {ContenuDeFichier} */ (valeur));
      await w.close();
      return [true];
    },
    /* « lister » : les fichiers et dossiers (par nom), une liste vide si le dossier n'existe pas */
    async pontLister(appli, message) {
      const morceaux = this.cheminSur(message.chemin);
      let dossierLu;
      try {
        dossierLu = await this.donnees(appli, morceaux, false);
      } catch (e) {
        if (fichierAbsent(e)) return [[]];
        throw e;
      }
      const out = [];
      for await (const [nom, entree] of dossierLu.entries())
        if (!nom.startsWith(".")) out.push({ nom, dossier: entree.kind === "directory" });
      return [out.sort((premier, second) => premier.nom.localeCompare(second.nom, "fr", { numeric: true }))];
    },
    /* « supprimer » : un fichier ou un dossier entier ; false s'il n'existait pas */
    async pontSupprimer(appli, message) {
      const morceaux = this.cheminSur(message.chemin),
        nom = morceaux.pop();
      if (!nom) throw new Error("nom manquant");
      try {
        await (await this.donnees(appli, morceaux, false)).removeEntry(nom, { recursive: true });
        return [true];
      } catch (e) {
        if (fichierAbsent(e)) return [false];
        throw e;
      }
    },

    /* sans dossier connecté (iPad, page ouverte seule) : les fichiers de texte d'une appli intégrée sont gardés dans ce
     navigateur (clé PREFIXE_DES_CLES + « -appli:<id>:<chemin> », 2 Mo au plus par fichier) */
    pontNavigateur(appli, message) {
      const base = FICHIERS_SANS_DOSSIER + appli.id + ":",
        /** Le chemin du fichier demandé, converti en clé du navigateur (appli intégrée sans dossier connecté). */
        cle = () => {
          const morceaux = this.cheminSur(message.chemin);
          if (!morceaux.length) throw new Error("nom de fichier manquant");
          return base + morceaux.join("/");
        };
      switch (message.op) {
        case "lire":
          return [localStorage.getItem(cle())];
        case "lireOctets": {
          const texte = localStorage.getItem(cle());
          if (texte == null) return [null];
          const octets = new TextEncoder().encode(texte).buffer;
          return [octets, [octets]];
        }
        case "ecrire": {
          if (typeof message.contenu !== "string")
            throw new Error("sans dossier connecté, seuls les textes sont gardés");
          if (message.contenu.length > 2 * 1024 * 1024)
            throw new Error("fichier trop gros (2 Mo au plus sans dossier connecté)");
          localStorage.setItem(cle(), message.contenu);
          return [true];
        }
        case "lister": {
          const pre =
              base +
              this.cheminSur(message.chemin)
                .map(morceau => morceau + "/")
                .join(""),
            vus = new Map();
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i) ?? "";
            if (!k.startsWith(pre)) continue;
            const morceaux = k.slice(pre.length).split("/");
            vus.set(morceaux[0], morceaux.length > 1);
          }
          return [
            [...vus]
              .map(([nom, dossier]) => ({ nom, dossier }))
              .sort((premier, second) => premier.nom.localeCompare(second.nom, "fr", { numeric: true })),
          ];
        }
        case "supprimer": {
          const k = cle(),
            existait = localStorage.getItem(k) != null;
          localStorage.removeItem(k);
          return [existait];
        }
      }
      throw new Error("opération inconnue : " + message.op);
    },
  })
);
/* choisir le dossier d'une autre classe : les applis n'y retrouvent pas ce qu'elles ont gardé dans celle-ci */
declarerUnTravailGarde({
  nom: "ce que des applis ont enregistré sans le dossier",
  cles: [FICHIERS_SANS_DOSSIER],
  attend: () => Object.keys(localStorage).some(cle => cle.startsWith(FICHIERS_SANS_DOSSIER)),
});

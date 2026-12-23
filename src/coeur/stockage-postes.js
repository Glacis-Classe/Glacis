/* Deux postes sur le même dossier (la maison et l'école, deux fenêtres) : relire un fichier avant de l'écrire, réunir
   les changements faits de chaque côté ou garder une copie à côté, reprendre ce qu'un autre poste a enregistré, et le
   fichier de chaque poste ouvert (nom, identifiant, heure), écrit chaque minute.
   Couche : socle (coeur/). Deux parties : de Store et de Dossier (coeur/stockage.js), ajoutées par leur
     declarerPartie : « this » est Store, puis Dossier.
   Données : écrit, quand un autre poste a enregistré le même fichier, la copie « ….conflit-AAAA-MM-JJ-HHMMSS » ;
     écrit et lit reglages/postes/<identifiant>.json et reglages/poste-actif.json ; clés du navigateur PREFIXE_DES_CLES + « -poste »
     (nom de ce poste) et PREFIXE_DES_CLES + « -poste-id » (son identifiant caché).
   Accroches : aucune.
   Pourquoi ainsi : tout ce qui protège un poste de l'autre se lit ici, d'un seul tenant ; Store et Dossier sont écrits
     en plusieurs fichiers (declarerPartie), et coeur/stockage.js n'importe pas celui-ci (aucune boucle). */
import { toutRafraichir } from "./application.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { esc } from "./page.js";
import { Dossier, HorsLigne, Store } from "./stockage.js";
import { horodatage } from "./temps.js";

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
/** Vrai pour un objet ordinaire ({…}), ni liste ni valeur simple. @param {unknown} valeur @returns {boolean} */
const estObjet = valeur => valeur !== null && typeof valeur === "object" && !Array.isArray(valeur);
/** Réunit deux versions d'une même donnée modifiées chacune de son côté depuis la version de départ, section par
 *  section (premier niveau : « appel » et « cantine » d'un fichier du jour, « habitudes » et « inscriptions » de la
 *  cantine…). Une section changée d'un seul côté prend ce changement ; changée des deux côtés de deux façons, la
 *  réunion est impossible (null). @param {Record<string, unknown>} depart @param {Record<string, unknown>} ici
 *  @param {Record<string, unknown>} ailleurs @returns {Record<string, unknown>|null} */
function reunirSections(depart, ici, ailleurs) {
  if (![depart, ici, ailleurs].every(estObjet)) return null;
  /** @param {unknown} premier @param {unknown} second */
  const pareil = (premier, second) => JSON.stringify(premier) === JSON.stringify(second);
  /** @type {Record<string, unknown>} */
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
/* Le nom donné d'office à cet ordinateur (Réglages › Dossier), d'après l'identité du navigateur : le premier motif
   trouvé dans l'ordre de la liste gagne ; Android contient aussi « Linux », il est donc cherché avant. */
/** @type {Record<string, string>} */
const NOMS_DE_POSTE = { Windows: "PC Windows", Mac: "Mac", Android: "Ordinateur", Linux: "PC Linux" };

/** Les membres que ce module ajoute à Store (décrits un par un plus bas).
 *  @typedef {{connus: Record<string, string>, retenir: (cle: string, texte: string|null) => void,
 *    conflits: {cle: string, copie: string}[], reunions: string[], changeAilleurs: (cle: string) => Promise<string|null>,
 *    reunir: (cle: string, texteAilleurs: string) => Record<string, unknown>|null,
 *    reprendreAilleurs: (cle: string, texteAilleurs: string) => Promise<void>,
 *    relireModifiees: () => Promise<string[]>}} MembresDesPostes */
/** Un autre poste ouvert sur le dossier : son nom, l'heure où il a écrit son fichier, ce fichier.
 *  @typedef {{poste: string, vuA: number, fichier: string}} PosteOuvert */
/** Ce qu'un poste écrit dans son fichier : son identifiant, son nom, l'heure. @typedef {{id?: string, poste?: string, maj: string}} FicheDePoste */
/** Les membres que ce module ajoute à Dossier (décrits un par un plus bas).
 *  @typedef {{posteId: () => string, poste: () => string, ACTIF_MIN: number, autres: PosteOuvert[],
 *    autrePoste: () => PosteOuvert|null, lirePostes: () => Promise<PosteOuvert|null>, verifierVerrou: () => Promise<void>,
 *    ecrireVerrou: () => void}} PostesDuDossier */

/** Les fichiers relus avant d'écrire, les changements réunis, les copies gardées à côté (membres de Store).
 *  @type {MembresDesPostes & ThisType<typeof Store>} */
const PostesDuStockage = {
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
   *  sinon. @param {string} cle @param {string} texteAilleurs @returns {Record<string, unknown>|null} */
  reunir(cle, texteAilleurs) {
    try {
      const depart = this.convertir(cle, JSON.parse(this.connus[cle]));
      return reunirSections(depart, this.memoire[cle], this.convertir(cle, JSON.parse(texteAilleurs)));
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
      texteIci = JSON.stringify(this.memoire[cle], null, 2);
      await this.ecrire(copie, texteIci);
    } while (JSON.stringify(this.memoire[cle], null, 2) !== texteIci); // modifié pendant la copie : on recopie
    this.memoire[cle] = this.convertir(cle, JSON.parse(texteAilleurs));
    this.connus[cle] = texteAilleurs;
    this.attente.delete(cle);
    HorsLigne.retirer(cle);
    this.cache(cle, this.memoire[cle]);
    this.ecritureReussie(cle);
    this.conflits.push({ cle, copie });
    JournalErreurs.rattrapee(
      new Error("modifié sur un autre poste"),
      "dossier : " + this.chemin(cle) + " (copie : " + copie + ")"
    );
    const poste = Dossier.autrePoste()?.poste;
    toast(
      `« ${esc(this.chemin(cle))} » a été modifié sur ${poste ? "« " + esc(poste) + " »" : "un autre poste"} ` +
        "pendant que vous travailliez ici. Pour ne rien écraser, Glacis reprend cette version ; vos dernières " +
        `modifications sont gardées à côté, dans « ${esc(copie.split("/").pop())} ».`,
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
      this.memoire[cle] = this.convertir(cle, JSON.parse(texte));
      this.connus[cle] = texte;
      this.cache(cle, this.memoire[cle]);
      reprises.push(cle);
    }
    if (reprises.length) {
      const poste = Dossier.autrePoste()?.poste;
      toast(`Modifications faites sur ${poste ? "« " + esc(poste) + " »" : "un autre poste"} reprises ici.`);
      toutRafraichir();
    }
    return reprises;
  },
};
Store.declarerPartie(PostesDuStockage);

/** L'identifiant de ce poste quand le navigateur ne peut pas le garder (posteId). */
let identifiantDeSecours = "";

/** Le fichier de chaque poste ouvert, et le nom de ce poste (membres de Dossier).
 *  @type {PostesDuDossier & ThisType<typeof Dossier>} */
const PostesOuverts = {
  /* identifiant caché de cet ordinateur : deux postes du même type (deux « PC Windows ») restent distincts */
  posteId() {
    try {
      const garde = localStorage.getItem(PREFIXE_DES_CLES + "-poste-id");
      if (garde) return garde;
    } catch {
      // stockage du navigateur refusé : l'identifiant de secours, plus bas
    }
    // le même pour toute la séance, même si le navigateur ne peut pas le garder (stockage refusé ou plein)
    identifiantDeSecours ||= crypto.randomUUID?.() || String(Math.random()).slice(2);
    try {
      localStorage.setItem(PREFIXE_DES_CLES + "-poste-id", identifiantDeSecours);
    } catch {
      // rien à faire : il servira jusqu'à la fermeture de la page
    }
    return identifiantDeSecours;
  },
  /** Le nom de ce poste (choisi dans les Réglages, sinon deviné : « PC Windows », « Mac »…). */
  poste() {
    try {
      const choisi = localStorage.getItem(PREFIXE_DES_CLES + "-poste");
      if (choisi) return choisi;
    } catch {
      // stockage du navigateur refusé : le nom deviné, plus bas
    }
    const motif = Object.keys(NOMS_DE_POSTE).find(nom => navigator.userAgent.includes(nom)),
      devine = motif ? NOMS_DE_POSTE[motif] : "Ordinateur";
    try {
      localStorage.setItem(PREFIXE_DES_CLES + "-poste", devine);
    } catch {
      // non gardé : il sera deviné de nouveau, à l'identique
    }
    return devine;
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
      garder = (/** @type {FicheDePoste} */ fiche, /** @type {string} */ fichier) => {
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
        `Glacis est peut-être ouvert sur « ${esc(autre.poste)} ». Fermez-le là-bas pour éviter les doublons dans le ` +
          "dossier synchronisé ; d'ici là, rien n'est fait tout seul sur ce poste (métiers, actions automatiques).",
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
};
Dossier.declarerPartie(PostesOuverts);

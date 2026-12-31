/* Deux postes sur le même dossier (la maison et l'école, deux fenêtres) : relire un fichier avant de l'écrire, réunir
   les changements faits de chaque côté ou garder une copie à côté, reprendre ce qu'un autre poste a enregistré, et le
   fichier de chaque poste ouvert (nom, identifiant, heure), écrit chaque minute.
   Couche : socle (coeur/). Deux parties : de Store et de Dossier (coeur/stockage.js), ajoutées par leur
     declarerPartie : « this » est Store, puis Dossier.
   Données : écrit, quand un autre poste a enregistré le même fichier, la copie « ….conflit-AAAA-MM-JJ-HHMMSS » ;
     écrit et lit reglages/postes/<identifiant>.json et reglages/poste-actif.json ; clés du navigateur PREFIXE_DES_CLES + « -poste »
     (nom de ce poste) et PREFIXE_DES_CLES + « -poste-id » (son identifiant caché).
   Accroches : Cadence.chaque(60) (le fichier de ce poste, ceux des autres ; dès le réveil de l'ordinateur) ; annonce
     « dossier:repris » (la clé, ce qu'elle disait avant) quand la version d'un autre poste entre ici ; avec un
     troisième renseignement, ce que les deux postes avaient en commun, si elle prend la place de celle d'ici.
   Pourquoi ainsi : tout ce qui protège un poste de l'autre se lit ici, d'un seul tenant ; Store et Dossier sont écrits
     en plusieurs fichiers (declarerPartie), et coeur/stockage.js n'importe pas celui-ci (aucune boucle). */
import { toutRafraichir } from "./application.js";
import { Cadence } from "./cadence.js";
import { Crochets } from "./crochets.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { HorsLigne } from "./stockage-navigateur.js";
import { reunirSections } from "./stockage-reunion.js";
import { Dossier, Store } from "./stockage.js";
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
/* Le nom donné d'office à cet ordinateur (Réglages › Dossier), d'après l'identité du navigateur : le premier motif
   trouvé dans l'ordre de la liste gagne ; Android contient aussi « Linux », il est donc cherché avant. */
/** @type {Record<string, string>} */
const NOMS_DE_POSTE = { Windows: "PC Windows", Mac: "Mac", Android: "Ordinateur", Linux: "PC Linux" };

/** Deux versions réunies, et ce que chacune a changé à sa façon. @typedef {import("./stockage-reunion.js").Reunion} Reunion */
/** Les membres que ce module ajoute à Store (décrits un par un plus bas).
 *  @typedef {{conflits: {cle: string, copie: string}[], reunions: string[], changeAilleurs: (cle: string) => Promise<string|null>,
 *    enCommun: (cle: string) => Record<string, unknown>|null, reunir: (cle: string, texteAilleurs: string) => Reunion|null,
 *    nomDeCopie: (chemin: string) => Promise<string>,
 *    reprendreAilleurs: (cle: string, texteAilleurs: string) => Promise<void>,
 *    reunirAvantDeVerser: (cle: string) => Promise<void>,
 *    texteARelire: (cle: string) => string|null, relireModifiees: () => Promise<string[]>}} MembresDesPostes */
/** Un autre poste ouvert sur le dossier : son nom, l'heure où il a écrit son fichier, ce fichier.
 *  @typedef {{poste: string, vuA: number, fichier: string}} PosteOuvert */
/** Ce qu'un poste écrit dans son fichier : son identifiant, son nom, l'heure. @typedef {{id?: string, poste?: string, maj: string}} FicheDePoste */
/** Les membres que ce module ajoute à Dossier (décrits un par un plus bas).
 *  @typedef {{posteId: () => string, poste: () => string, ACTIF_MIN: number, autres: PosteOuvert[],
 *    autrePoste: () => PosteOuvert|null, lirePostes: () => Promise<PosteOuvert|null>, verifierVerrou: () => Promise<void>,
 *    RELIRE_MIN: number, relireJusqua: number, heuresLues: Map<string, string>, aRelire: () => boolean,
 *    ecrireVerrou: () => void}} PostesDuDossier */

/** Les fichiers relus avant d'écrire, les changements réunis, les copies gardées à côté (membres de Store).
 *  @type {MembresDesPostes & ThisType<typeof Store>} */
const PostesDuStockage = {
  /* Deux postes sur le même dossier (la maison et l'école, deux fenêtres) : chacun garde sa propre copie des données en
     mémoire. Pour qu'un poste n'efface jamais sans le savoir ce qu'un autre vient d'enregistrer, Glacis retient le texte
     de chaque fichier tel qu'il l'a lu ou écrit la dernière fois (connus, coeur/stockage.js), et relit le fichier
     juste avant d'écrire.
     S'il a changé entre-temps, la version de l'autre poste est reprise ici et celle de ce poste est copiée à côté
     (« ….conflit-AAAA-MM-JJ-HHMMSS ») : rien n'est écrasé, rien n'est perdu, l'enseignant est prévenu. Quand les deux
     postes ont changé des sections différentes du fichier (l'appel ici, la cantine là-bas), les deux changements sont
     simplement réunis, sans avertissement (reunirSections). Le dossier ne se
     verrouille pas : entre la relecture et l'écriture reste un instant (quelques millisecondes) où rien n'est vérifié. */
  /** @type {{cle: string, copie: string}[]} */
  conflits: [], // les copies gardées à côté pendant cette séance : {cle, copie}
  /** @type {string[]} */
  reunions: [], // les clés dont les changements de deux postes ont été réunis pendant cette séance
  /** Le texte du fichier s'il dit autre chose que ce que ce poste y a lu ou écrit la dernière fois, sinon null. Un
   *  fichier que ce poste n'a jamais lu est comparé à ce qui va le remplacer. Un fichier absent ou à moitié écrit
   *  (synchronisation en cours) n'est pas un changement ; un fichier à moitié écrit est d'abord relu, et copié à côté
   *  s'il reste illisible sans avoir jamais été lu. @param {string} cle @returns {Promise<string|null>} */
  async changeAilleurs(cle) {
    const jamaisLu = !(cle in this.connus);
    let texte = await this.lireFichier(this.chemin(cle), true);
    for (let i = 0; texte != null && !estDuJson(texte) && i < this.REPRISES.length; i++) {
      await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      texte = await this.lireFichier(this.chemin(cle), true);
    }
    if (texte == null) return null;
    if (!estDuJson(texte)) {
      if (jamaisLu && !(await this.garderIllisible(cle, texte, new Error("fichier illisible"))))
        throw new Error("fichier illisible, et aucune copie possible : il n'est pas remplacé");
      return null;
    }
    const attendu = jamaisLu ? JSON.stringify(this.memoire[cle]) : this.connus[cle];
    return memeContenu(texte, attendu) ? null : texte;
  },
  /** Ce que les deux postes avaient en commun avant de changer cette donnée chacun de son côté : le fichier tel que ce
   *  poste l'a lu ou écrit la dernière fois. Un fichier jamais lu ici a pour version de départ la valeur par défaut
   *  (Store.departs). @param {string} cle @returns {Record<string, unknown>|null} null si cette version ne se lit pas */
  enCommun(cle) {
    try {
      return this.convertir(cle, JSON.parse(this.connus[cle] ?? this.departs[cle] ?? "{}"));
    } catch {
      return null;
    }
  },
  /** Les changements de ce poste et ceux d'un autre poste réunis, section par section (reunirSections) ; null si une
   *  version ne se lit pas. @param {string} cle @param {string} texteAilleurs @returns {Reunion|null} */
  reunir(cle, texteAilleurs) {
    const depart = this.enCommun(cle);
    try {
      return depart && reunirSections(cle, depart, this.memoire[cle], this.convertir(cle, JSON.parse(texteAilleurs)));
    } catch {
      return null;
    }
  },
  /** Le nom d'une copie à garder à côté d'un fichier : l'heure à la seconde, et un numéro si ce nom est déjà pris (un autre
   *  poste, ou un second désaccord dans la même seconde). @param {string} chemin @returns {Promise<string>} */
  async nomDeCopie(chemin) {
    const nom = chemin + ".conflit-" + horodatage();
    let copie = nom;
    for (let numero = 2; (await this.lireFichier(copie, true)) != null; numero++) copie = `${nom}-${numero}`;
    return copie;
  },
  /** Avant de verser dans le dossier ce qui a été fait sans lui : ce que le fichier contenait est réuni avec ce travail,
   *  à partir de la version de départ (celle qui a été gardée avec la copie, si Glacis a été fermé entre-temps). Une
   *  section changée des deux côtés garde la version d'ici, la plus récente, et le fichier du dossier est d'abord copié
   *  à côté ; de même pour toute section différente quand la version de départ manque. @param {string} cle */
  async reunirAvantDeVerser(cle) {
    if (!(cle in this.connus)) {
      const depart = await HorsLigne.depart(cle);
      if (depart !== undefined) this.departs[cle] = depart;
    }
    const texteDuDossier = await this.changeAilleurs(cle);
    if (texteDuDossier == null) return;
    const reunion = this.reunir(cle, texteDuDossier);
    if (reunion && !reunion.opposees.length) {
      this.memoire[cle] = reunion.donnee;
      this.connus[cle] = texteDuDossier;
      this.reunions.push(cle);
      return;
    }
    const copie = await this.nomDeCopie(this.chemin(cle));
    await this.ecrireFichier(copie, texteDuDossier);
    if (reunion) this.memoire[cle] = reunion.donnee; // ce que le dossier avait en plus n'est pas perdu
    this.connus[cle] = texteDuDossier;
    this.conflits.push({ cle, copie });
    JournalErreurs.rattrapee(
      new Error("modifié dans le dossier et ici, sans lui"),
      "dossier : " + this.chemin(cle) + " (copie : " + copie + ")"
    );
    toast(
      `« ${this.chemin(cle)} » contenait autre chose que ce que vous avez fait sans le dossier. Glacis garde ` +
        `votre travail ; la version du dossier est gardée à côté, dans « ${copie.split("/").pop()} ».`,
      "warn",
      15000
    );
  },
  /** Un autre poste a enregistré ce fichier : la version de ce poste est d'abord copiée à côté (si la copie échoue,
   *  rien n'est remplacé et l'écriture est retentée plus tard), puis celle de l'autre poste est reprise ici.
   *  @param {string} cle @param {string} texteAilleurs le fichier tel que l'autre poste l'a écrit */
  async reprendreAilleurs(cle, texteAilleurs) {
    const copie = await this.nomDeCopie(this.chemin(cle)),
      jamaisLu = !(cle in this.connus);
    let texteIci;
    do {
      texteIci = JSON.stringify(this.memoire[cle], null, 2);
      await this.ecrireFichier(copie, texteIci);
    } while (JSON.stringify(this.memoire[cle], null, 2) !== texteIci); // modifié pendant la copie : on recopie
    const avant = this.memoire[cle],
      enCommun = this.enCommun(cle) ?? {};
    this.memoire[cle] = this.convertir(cle, JSON.parse(texteAilleurs));
    this.connus[cle] = texteAilleurs;
    this.attente.delete(cle);
    HorsLigne.retirer(cle);
    this.cache(cle, this.memoire[cle]);
    this.ecritureReussie(cle);
    Crochets.annoncer("dossier:repris", cle, avant, enCommun);
    this.conflits.push({ cle, copie });
    JournalErreurs.rattrapee(
      new Error("modifié sur un autre poste"),
      "dossier : " + this.chemin(cle) + " (copie : " + copie + ")"
    );
    const autre = Dossier.autrePoste(),
      poste = autre ? "« " + autre.poste + " »" : "un autre poste",
      raison = jamaisLu
        ? "contenait déjà autre chose que ce que vous venez d'y mettre"
        : `a été modifié sur ${poste} pendant que vous travailliez ici`;
    toast(
      `« ${this.chemin(cle)} » ${raison}. Pour ne rien écraser, Glacis reprend cette version ; ` +
        `vos dernières modifications sont gardées à côté, dans « ${copie.split("/").pop()} ».`,
      "warn",
      15000
    );
    toutRafraichir();
  },
  /** Le texte dont part la donnée d'ici, si elle peut être relue : le fichier tel que ce poste le connaît, ou la valeur par
   *  défaut tant que rien ne l'a changée ; sinon null. @param {string} cle @returns {string|null} */
  texteARelire(cle) {
    if (this.pasEncoreEcrite(cle)) return null;
    if (cle in this.connus) return this.connus[cle];
    return JSON.stringify(this.memoire[cle]) === this.departs[cle] ? this.departs[cle] : null;
  },
  /** Un autre poste a travaillé : les fichiers qu'il a enregistrés depuis sont relus ici, sauf ceux que ce poste est en train
   *  d'écrire (ceux-là passent par changeAilleurs). Un fichier absent à l'ouverture, que ce poste attendait ou n'avait jamais
   *  vu, est repris dès qu'il arrive : la mémoire n'en a que la valeur par défaut. Une donnée qu'un module enregistre à sa façon
   *  (Store.gerer) n'est pas concernée : lui seul relit ses fichiers. @returns {Promise<string[]>} les clés reprises */
  async relireModifiees() {
    /** @type {string[]} */
    const reprises = [];
    if (!this.dir || this.gele) return reprises;
    for (const cle of new Set([...Object.keys(this.connus), ...Object.keys(this.departs)])) {
      const connu = cle in this.gestionnaires ? null : this.texteARelire(cle);
      if (connu == null) continue;
      let texte;
      try {
        texte = await this.lireFichier(this.chemin(cle), true);
      } catch (e) {
        JournalErreurs.rattrapee(e, "dossier : relecture de " + this.chemin(cle));
        continue;
      }
      if (this.texteARelire(cle) !== connu) continue; // changé ici pendant la lecture
      if (texte == null || !estDuJson(texte) || memeContenu(texte, connu)) continue;
      const avant = this.memoire[cle];
      this.memoire[cle] = this.convertir(cle, JSON.parse(texte));
      this.connus[cle] = texte;
      this.cache(cle, this.memoire[cle]);
      Crochets.annoncer("dossier:repris", cle, avant);
      reprises.push(cle);
    }
    if (reprises.length) {
      const poste = Dossier.autrePoste()?.poste;
      toast(`Modifications faites sur ${poste ? "« " + poste + " »" : "un autre poste"} reprises ici.`);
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
     poste : deux horloges très décalées faussent la mesure.
     Ce qu'un poste a enregistré avant de se fermer peut arriver bien après, par la synchronisation, et dans le désordre : son
     fichier d'abord, l'appel ensuite. La relecture ne demande donc pas s'il est ouvert. Dès que son fichier dit une autre heure
     que la dernière fois, elle se fait chaque minute pendant dix minutes, comptées à l'horloge d'ici. */
  ACTIF_MIN: 3,
  /** @type {{poste: string, vuA: number, fichier: string}[]} */
  autres: [],
  RELIRE_MIN: 10,
  relireJusqua: 0, // à l'horloge d'ici, en millisecondes
  heuresLues: new Map(), // l'heure que disait chaque fichier de poste à la dernière lecture, par nom de fichier
  /** Vrai si un autre poste a travaillé il y a peu, ouvert ou fermé depuis : ses fichiers continuent peut-être d'arriver. */
  aRelire() {
    return Date.now() < this.relireJusqua;
  },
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
        if (!instant) return;
        vus.push({ poste: String(fiche.poste || "un autre poste"), vuA: instant, fichier });
        if (this.heuresLues.get(fichier) !== fiche.maj) this.relireJusqua = Date.now() + this.RELIRE_MIN * 60000;
        this.heuresLues.set(fichier, fiche.maj);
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
        `Glacis est peut-être ouvert sur « ${autre.poste} ». Fermez-le là-bas pour éviter les doublons dans le ` +
          "dossier synchronisé ; d'ici là, rien n'est fait tout seul sur ce poste (métiers, actions automatiques).",
        "warn",
        12000
      );
  },
  /** Écrit chaque minute le fichier de ce poste (nom, identifiant, heure), puis reprend ce qu'un autre a enregistré. */
  ecrireVerrou() {
    if (!Store.dir || Store.lectureSeule || Store.gele) return;
    const fiche = JSON.stringify({ poste: this.poste(), id: this.posteId(), maj: new Date().toISOString() });
    Store.ecrireFichier("reglages/poste-actif.json", fiche).catch(erreur =>
      JournalErreurs.rattrapee(erreur, "postes : écriture de poste-actif.json")
    );
    Store.ecrireFichier(`reglages/postes/${this.posteId()}.json`, fiche).catch(erreur =>
      JournalErreurs.rattrapee(erreur, "postes : écriture du fichier de ce poste")
    );
    this.lirePostes()
      .then(() => (this.aRelire() ? Store.relireModifiees() : []))
      .catch(erreur => JournalErreurs.rattrapee(erreur, "postes : relecture des fichiers d'un autre poste"));
  },
};
Dossier.declarerPartie(PostesOuverts);
/* l'horloge de Glacis, plutôt qu'une minuterie : au réveil de l'ordinateur, la minute est passée, et elle le voit tout de suite */
Cadence.chaque(60, () => Dossier.ecrireVerrou());

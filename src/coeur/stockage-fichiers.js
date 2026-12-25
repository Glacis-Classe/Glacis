/* Fichiers du stockage : lire et écrire un fichier du dossier de la classe, lire une donnée qui n'est pas en mémoire, et
   tout lire au branchement en prenant garde au dossier synchronisé (fichier absent un instant ou à moitié écrit).
   Couche : socle (coeur/). Partie de Store (coeur/stockage.js), ajoutée par Store.declarerPartie : « this » est Store.
     Emploie aussi les écritures (stockage-ecritures.js : ecrireSur, confirmerEcriture…), les deux postes
     (stockage-postes.js : retenir, connus) et le format du dossier (stockage-format.js : migrer, aVerserDansLeDossier).
   Données : lit et écrit les fichiers du dossier de la classe (chacun pour son propriétaire, docs/reference/DONNEES.md) ;
     copie à côté un fichier illisible (« ….illisible-AAAA-MM-JJ-HHMM ») ; clés du navigateur PREFIXE_DES_CLES + « -fichiers-vus »
     (fichiers déjà vus dans ce dossier) et PREFIXE_DES_CLES + « : » + clé (copie de secours, effacée une fois le dossier lu).
   Accroches : aucune.
   Pourquoi ainsi : charger reste lisible en trois étapes nommées (verserHorsLigne, lireCles, garderIllisible) ; Store
     est écrit en plusieurs fichiers (declarerPartie), un par sujet ; coeur/stockage.js n'importe pas celui-ci. */
import { ConversionNoms } from "./conversion-noms.js";
import { DroitsAcces } from "./droits-acces.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { toast } from "./messages.js";
import { DossierRetenu, HorsLigne, siLeNavigateurLePermet } from "./stockage-navigateur.js";
import { estClasse, Store } from "./stockage.js";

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

/** Les clés de Store dont le navigateur garde une copie. @returns {string[]} */
function clesDuNavigateur() {
  const prefixe = PREFIXE_DES_CLES + ":";
  /** @type {string[]} */
  let cles = [];
  siLeNavigateurLePermet(() => {
    cles = Object.keys(localStorage)
      .filter(cleNavigateur => cleNavigateur.startsWith(prefixe))
      .map(cleNavigateur => cleNavigateur.slice(prefixe.length));
  });
  return cles;
}

/** Les membres que ce module ajoute à Store (décrits un par un plus bas).
 *  @typedef {{lireCle: (cle: string) => Promise<*>, regarderCle: (cle: string) => Promise<unknown>,
 *    sousDossier: (chemin: string[], creer: boolean, racine?: DossierDeLaClasse | null) => Promise<DossierDeLaClasse>,
 *    dossierEntier: () => DossierDeLaClasse | null, lireFichier: (chemin: string, strict?: boolean) => Promise<string|null>,
 *    ecrireFichier: (chemin: string, texte: string | Uint8Array<ArrayBuffer>) => Promise<void>,
 *    ecrire: (chemin: string, texte: string | Uint8Array<ArrayBuffer>, racine?: DossierDeLaClasse | null) => Promise<void>,
 *    lire: (chemin: string, strict?: boolean, racine?: DossierDeLaClasse | null) => Promise<string|null>,
 *    clesDesJours: () => Promise<string[]>, noterLesJours: () => Promise<void>, verserHorsLigne: (aVerser: string[]) => Promise<string[]>,
 *    lireCles: (cles: string[], aVerser: string[]) => Promise<Record<string, string|null>>,
 *    garderIllisible: (cle: string, texte: string, e: unknown) => Promise<void>, charger: (cles: string[]) => Promise<void>,
 *    prendreDuDossier: (cle: string, texte: string, connuAvant: string|undefined) => Promise<boolean>,
 *    relireSiIllisible: (cle: string, texte: string|null|undefined, vus: Set<string>) => Promise<string|null|undefined>,
 *    purgerNavigateur: () => void}} MembresDesFichiers */

/** Les fichiers du dossier de la classe : lire, écrire, tout charger (membres de Store).
 *  @type {MembresDesFichiers & ThisType<typeof Store>} */
const FichiersDuStockage = {
  /** Une donnée lue dans son fichier si elle ne l'a pas encore été (un autre jour qu'aujourd'hui, le jour qui commence).
   *  Être en mémoire ne suffit pas : Store.get y met une valeur par défaut sans savoir si le fichier existe. Un
   *  changement fait ici et pas encore écrit garde sa place ; il sera réuni avec le fichier au moment d'écrire
   *  (changeAilleurs). @param {string} cle */
  async lireCle(cle) {
    if (!DroitsAcces.lisible(cle)) return null; // mode remplaçant : ce fichier est fermé
    const dejaLue = () => cle in this.memoire && (!this.dir || cle in this.connus || this.pasEncoreEcrite(cle));
    if (dejaLue()) return this.memoire[cle];
    if (this.dir) {
      const texte = await this.lireFichier(this.chemin(cle));
      if (texte != null && !dejaLue()) {
        try {
          this.memoire[cle] = this.convertir(cle, JSON.parse(texte));
          this.connus[cle] = texte;
          return this.memoire[cle];
        } catch (e) {
          JournalErreurs.rattrapee(e, "fichier illisible : " + this.chemin(cle));
        }
      }
    }
    if (cle in this.memoire) return this.memoire[cle];
    try {
      const texte = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle);
      if (texte) return (this.memoire[cle] = this.convertir(cle, JSON.parse(texte)));
    } catch {
      // copie du navigateur absente ou illisible : rien à reprendre
    }
    return null;
  },
  /** Une donnée telle qu'elle est aujourd'hui, sans la garder en mémoire : pour parcourir tous les jours de l'année sans les
   *  y laisser. Un fichier illisible est une erreur, pas une donnée vide. @param {string} cle */
  async regarderCle(cle) {
    if (!DroitsAcces.lisible(cle)) return null; // mode remplaçant : ce fichier est fermé
    if (cle in this.memoire && (!this.dir || cle in this.connus || this.pasEncoreEcrite(cle))) return this.memoire[cle];
    let texte = this.dir ? await this.lireFichier(this.chemin(cle), true) : null;
    if (texte == null) siLeNavigateurLePermet(() => (texte = localStorage.getItem(PREFIXE_DES_CLES + ":" + cle)));
    return texte ? this.convertir(cle, JSON.parse(texte)) : null;
  },
  /** Le dossier sans les règles du mode remplaçant : pour les données que Store tient par clé, dont le droit est déjà
   *  vérifié par get et set. Les autres modules passent par Store.dir, qui ne montre pas ce qui est fermé. */
  dossierEntier() {
    return this.dir?.dossierEntier ?? this.dir;
  },
  /** Lit le fichier d'une donnée tenue par Store. @param {string} chemin @param {boolean} [strict] */
  lireFichier(chemin, strict) {
    return this.lire(chemin, strict, this.dossierEntier());
  },
  /** Écrit le fichier d'une donnée tenue par Store. @param {string} chemin @param {string | Uint8Array<ArrayBuffer>} texte */
  ecrireFichier(chemin, texte) {
    return this.ecrire(chemin, texte, this.dossierEntier());
  },
  /** Le sous-dossier au bout du chemin (liste de noms), créé si demandé. @param {string[]} chemin @param {boolean} creer
   *  @param {DossierDeLaClasse | null} [racine] le dossier de départ (celui de la classe) */
  async sousDossier(chemin, creer, racine) {
    let dossier = /** @type {DossierDeLaClasse} */ (racine || this.dir); // l'appelant a vérifié qu'un dossier est relié
    for (const nomSousDossier of chemin) dossier = await dossier.getDirectoryHandle(nomSousDossier, { create: creer });
    return dossier;
  },
  /** Écrit un texte dans un fichier du dossier de la classe (les sous-dossiers sont créés au besoin).
   *  @param {string} chemin @param {string | Uint8Array<ArrayBuffer>} texte @param {DossierDeLaClasse | null} [racine] */
  async ecrire(chemin, texte, racine) {
    const parts = chemin.split("/"),
      nom = /** @type {string} */ (parts.pop());
    const dossier = await this.sousDossier(parts, true, racine);
    const fichier = await dossier.getFileHandle(nom, { create: true });
    const ecriture = await fichier.createWritable();
    await ecriture.write(texte);
    await ecriture.close();
  },
  /** Le texte d'un fichier du dossier (null s'il manque ; strict : une autre erreur est relancée).
   *  @param {string} chemin @param {boolean} [strict] @param {DossierDeLaClasse | null} [racine]
   *  @returns {Promise<string|null>} */
  async lire(chemin, strict = false, racine) {
    try {
      const parts = chemin.split("/"),
        nom = /** @type {string} */ (parts.pop());
      const dossier = await this.sousDossier(parts, false, racine);
      const fichier = await dossier.getFileHandle(nom);
      return await (await fichier.getFile()).text();
    } catch (e) {
      if (strict && /** @type {Error} */ (e).name !== "NotFoundError") throw e;
      return null;
    }
  },
  /** Les clés de tous les fichiers du jour (« jour:AAAA-MM-JJ »), du plus ancien au plus récent : ceux du dossier, et ceux que
   *  le navigateur ou la mémoire gardent en attendant. Un dossier « suivi » illisible est une erreur, pas une liste vide ;
   *  s'il n'existe pas encore, il n'y a aucun jour. */
  async clesDesJours() {
    const cles = new Set([...Object.keys(this.memoire), ...clesDuNavigateur()]);
    try {
      if (this.dir)
        for await (const [nom, entree] of (await this.sousDossier(["suivi"], false)).entries())
          if (entree.kind === "file" && nom.endsWith(".json")) cles.add("jour:" + nom.slice(0, -".json".length));
    } catch (erreur) {
      if (/** @type {Error} */ (erreur).name !== "NotFoundError") throw erreur;
    }
    return [...cles].filter(cle => /^jour:\d{4}-\d\d-\d\d$/.test(cle)).sort();
  },
  /** Charger, avant tout : au premier dossier choisi, le navigateur garde les journées déjà faites sans dossier. Le
   *  chargement ne lit que le jour même, et les autres seraient oubliées (purgerNavigateur) : celles que ce dossier ne
   *  contient pas sont notées à verser. Un jour qu'il contient déjà est gardé tel quel, comme les autres données d'un
   *  dossier qu'on choisit. */
  async noterLesJours() {
    const aVerser = HorsLigne.liste();
    for (const cle of clesDuNavigateur().filter(cleGardee => cleGardee.startsWith("jour:"))) {
      if (aVerser.includes(cle)) continue;
      // un fichier impossible à lire n'est pas un fichier absent : la journée est gardée, elle sera réunie avec lui
      const texte = await this.lireFichier(this.chemin(cle), true).catch(() => null);
      if (texte == null) HorsLigne.ajouter(cle);
    }
  },
  /** Charger, 1 : ce qui a été fait sans le dossier (clés de HorsLigne) passe d'abord dans le dossier. Rend les clés
   *  dont le fichier ne doit pas être relu. Une clé dont aucune copie ne reste (navigateur plein) sort de la liste et
   *  son fichier est lu : sinon il ne le serait plus jamais, et la valeur par défaut finirait par le remplacer.
   *  @param {string[]} aVerser */
  async verserHorsLigne(aVerser) {
    const gardees = [];
    for (const cle of aVerser) {
      const valeur =
        cle in this.memoire
          ? this.memoire[cle]
          : (() => {
              try {
                return this.convertir(
                  cle,
                  JSON.parse(/** @type {string} */ (localStorage.getItem(PREFIXE_DES_CLES + ":" + cle)))
                );
              } catch {
                return null;
              }
            })();
      // base du navigateur muette : la copie d'une grosse donnée y est peut-être, on ne conclut pas
      if (valeur == null && !(this.GROS.has(cle) && DossierRetenu.muette)) {
        HorsLigne.retirer(cle);
        continue;
      }
      gardees.push(cle);
      if (valeur != null) {
        this.memoire[cle] = valeur;
        try {
          await this.reunirAvantDeVerser(cle);
          const texte = JSON.stringify(this.memoire[cle], null, 2);
          await this.ecrireSur(this.chemin(cle), texte);
          this.connus[cle] = texte;
          this.confirmerEcriture(cle, texte);
          this.ecritureReussie(cle);
        } catch (e) {
          this.echecEcriture(cle, e);
        }
      }
    }
    return gardees;
  },
  /** Charger, 2 : le texte de chaque fichier (null : absent) ; une erreur de lecture déconnecte le dossier.
   *  @param {string[]} cles @param {string[]} aVerser @returns {Promise<Record<string, string|null>>} */
  async lireCles(cles, aVerser) {
    /** @type {Record<string, string|null>} */
    const textes = {};
    for (const cle of cles) {
      if (aVerser.includes(cle)) continue; // même en échec : ne pas remplacer la copie récente par l'ancien fichier
      try {
        textes[cle] = await this.lireFichier(this.chemin(cle), true);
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
   *  @param {string} cle @param {string} texte @param {unknown} e */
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
      await this.ecrireFichier(copie, texte);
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
    await this.noterLesJours();
    const connusAvant = { ...this.connus };
    /* ce qui a été fait sans le dossier passe d'abord dans le dossier (c'est la version la plus récente) */
    const aVerser = await this.verserHorsLigne(this.aVerserDansLeDossier(HorsLigne.liste()));
    /* Dossier synchronisé (Nuage, Insync, OneDrive). Pendant que le client de synchronisation remplace un
       fichier, celui-ci peut être un instant absent ou à moitié écrit. Le recréer aussitôt avec les valeurs par défaut
       pourrait remplacer une vraie liste d'élèves par une liste vide. Avant de conclure, on relit donc (mêmes
       attentes que les écritures) un fichier illisible, et un fichier absent que ce poste a déjà vu dans ce dossier
       (« vus », gardé dans le navigateur : un fichier qui n'a jamais existé, dans un dossier neuf ou la classe de
       démonstration, est créé sans attendre). Un fichier qui reste illisible est d'abord copié à côté
       (« ….illisible-AAAA-MM-JJ-HHMM ») pour que rien ne soit perdu. */
    const textes = await this.lireCles(cles, aVerser);
    const cleVus = PREFIXE_DES_CLES + "-fichiers-vus",
      nomDossier = /** @type {DossierDeLaClasse} */ (this.dir).name || "";
    /** @type {Record<string, string[]>} */
    let tousVus = {};
    try {
      tousVus = JSON.parse(/** @type {string} */ (localStorage.getItem(cleVus))) || {};
    } catch (e) {
      JournalErreurs.rattrapee(e, "navigateur : fichiers vus du dossier");
    }
    const vus = new Set(tousVus[nomDossier] || []);
    const clesLues = cles.filter(cle => !aVerser.includes(cle));
    for (const cle of clesLues) textes[cle] = (await this.relireSiIllisible(cle, textes[cle], vus)) ?? null; // null : absent
    /* Les fichiers d'un format plus ancien sont copiés dans « sauvegardes/ » puis réécrits (coeur/format-dossier.js).
       Après les relectures : un fichier que la synchronisation remplaçait à la première lecture serait sinon oublié. */
    await this.migrer(textes);
    for (const cle of clesLues) {
      const texte = textes[cle];
      if (texte != null) {
        if (await this.prendreDuDossier(cle, texte, connusAvant[cle])) vus.add(this.chemin(cle));
      } else if (this.lectureSeule)
        delete this.memoire[cle]; // la valeur par défaut, sans créer le fichier
      else {
        const texteCree = JSON.stringify(this.get(cle), null, 2);
        await this.ecrireFichier(this.chemin(cle), texteCree);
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
  /** Charger, 4 : met en mémoire le texte lu dans un fichier ; faux s'il est illisible (copié à côté). Une donnée changée
   *  ici pendant la lecture (dossier lent) garde sa place : elle est plus récente que ce texte, et si elle n'est pas
   *  encore écrite, l'écriture réunira les deux (changeAilleurs).
   *  @param {string} cle @param {string} texte @param {string|undefined} connuAvant ce que Glacis connaissait du fichier
   *  avant de le lire @returns {Promise<boolean>} */
  async prendreDuDossier(cle, texte, connuAvant) {
    if (this.pasEncoreEcrite(cle) || this.connus[cle] !== connuAvant) return true;
    let donnee;
    try {
      donnee = JSON.parse(texte);
    } catch (e) {
      await this.garderIllisible(cle, texte, e);
      if (!(cle in this.connus)) this.connus[cle] = texte; // lu et copié : s'il redevient lisible, il a changé
      return false;
    }
    const converti = ConversionNoms.convertir(ConversionNoms.sourceDeCle(cle), donnee); // dossier en lecture seule : converti en mémoire seulement
    this.memoire[cle] = converti.valeur;
    this.cache(cle, converti.valeur, converti.change ? undefined : texte);
    this.connus[cle] = texte;
    return true;
  },
  /** Relit un fichier illisible, ou absent alors que ce poste l'a déjà vu dans ce dossier (dossier synchronisé : voir
   *  charger), après chaque attente de REPRISES ; rend le dernier texte lu.
   *  @param {string} cle @param {string|null|undefined} texte le texte de la première lecture @param {Set<string>} vus */
  async relireSiIllisible(cle, texte, vus) {
    for (let i = 0; !lisible(texte) && (texte != null || vus.has(this.chemin(cle))) && i < this.REPRISES.length; i++) {
      await new Promise(fin => setTimeout(fin, this.REPRISES[i]));
      try {
        texte = await this.lireFichier(this.chemin(cle), true);
      } catch (e) {
        JournalErreurs.rattrapee(e, "dossier : relecture de " + this.chemin(cle));
      }
    }
    return texte;
  },
  /* le navigateur oublie les données de la classe, sauf celles qui restent à verser */
  purgerNavigateur() {
    const attente = new Set(HorsLigne.liste()),
      prefixe = PREFIXE_DES_CLES + ":";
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
Store.declarerPartie(FichiersDuStockage);

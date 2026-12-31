/* Prénoms suivis : quand un prénom change, toutes les données qui le portent changent avec lui (résultats, plan de classe,
   appel et cantine de chaque jour…) ; quand un élève est effacé, elles l'oublient toutes ; et quand des données portent un
   prénom qui n'est plus dans la classe, on le sait.
   Couche : fonctions (eleves/). Emploie coeur/ et eleves-et-appel.js ; employé par les modules qui gardent des prénoms, qui
     s'y inscrivent, par classe.js et prenoms-a-rattacher.js, qui demandent un changement, et par effacement.js.
   Données : aucune à lui ; chaque module écrit les siennes, par la fonction « ecrire » qu'il donne en s'inscrivant.
   Accroches : PrenomsSuivis.declarer (un fichier de la classe ou un réglage), PrenomsSuivis.declarerDuJour (une section des
     fichiers du jour).
   Pourquoi ainsi : dans les fichiers, un élève n'est reconnu que par son prénom. Un module qui garde des prénoms donne une
     seule fonction, « remplacer », qui passe sur chacun d'eux : la même sert à les changer, à les effacer et à en faire la
     liste, donc un endroit ne peut pas être vu par l'une et oublié par l'autre. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { anciens, eleves, inscription, oublies, rentree } from "./eleves-et-appel.js";

/** Donne le prénom à écrire à la place d'un prénom lu : le même s'il ne change pas, null pour l'effacer (« personne »).
 *  « incertain » : ce texte n'a peut-être jamais été un prénom (un nom tapé dans Excel) ; seul un effacement y touche.
 *  @typedef {(prenom: string, incertain?: boolean) => string|null} RemplacerPrenom */
/** Ce qu'un module donne en s'inscrivant : où ses données se voient (« Résultats »), leur clé de Store (et leur section, si le
 *  fichier est partagé), comment les lire et les écrire, une copie où chaque prénom est passé par « remplacer », ce qui doit
 *  être fini avant un changement ; pour un effacement seulement, ce qu'il faut oublier en plus (« oublier » rend une copie, la même si
 *  tout l'est déjà), et ce qui doit être écrit avec lui (faux : l'écriture a échoué).
 *  @template {object} Donnees
 *  @typedef {{lieu: string, cle: string, section?: string, lire: () => Donnees|null|undefined,
 *    remplacer: (donnees: Donnees, remplacer: RemplacerPrenom) => Donnees, ecrire: (donnees: Donnees) => void,
 *    avant?: () => Promise<unknown>, oublier?: (donnees: Donnees) => Donnees,
 *    apresEffacement?: () => Promise<boolean>}} DonneesAvecPrenoms */
/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** @typedef {import("./eleves-et-appel.js").DonneesDesEleves} DonneesDesEleves */
/** La même chose pour une section des fichiers du jour ; « ecrire » reçoit aussi la date du jour changé.
 *  @template {keyof FichierDuJour} Section
 *  @typedef {{lieu: string, section: Section,
 *    remplacer: (valeur: NonNullable<FichierDuJour[Section]>, remplacer: RemplacerPrenom) => NonNullable<FichierDuJour[Section]>,
 *    ecrire: (valeur: NonNullable<FichierDuJour[Section]>, date: Date) => void}} SectionAvecPrenoms */
/** Remet des données comme elles étaient avant un changement ; faux si une partie a encore changé depuis : elle est laissée
 *  telle quelle. @typedef {() => boolean} RemettreCommeAvant */
/** Un fichier de la classe tel qu'on le lit dans une copie, sans passer par Store. @typedef {Record<string, unknown>} ContenuDUnFichier */
/** Pourquoi les prénoms changent : `effacement` est vrai quand un élève est effacé. @typedef {{effacement?: boolean}} RaisonDuChangement */
/** Des données inscrites : passer sur leurs prénoms (« lister »), les changer et les écrire (« changer », qui rend de quoi les
 *  remettre, ou null si rien n'a changé), les changer dans une copie de leur fichier (« dansUneCopie »).
 *  @typedef {{lieu: string, cle: string, avant?: () => Promise<unknown>, apresEffacement?: () => Promise<boolean>,
 *    lister: (noter: RemplacerPrenom) => void,
 *    changer: (remplacer: RemplacerPrenom, raison?: RaisonDuChangement) => RemettreCommeAvant|null,
 *    dansUneCopie: (copie: ContenuDUnFichier, remplacer: RemplacerPrenom, raison?: RaisonDuChangement) => ContenuDUnFichier}} SourceDePrenoms */
/** Une section inscrite : les mêmes gestes, dans le fichier d'un jour.
 *  @typedef {{lieu: string, lister: (jourLu: FichierDuJour, noter: RemplacerPrenom) => void,
 *    changer: (date: Date, remplacer: RemplacerPrenom) => RemettreCommeAvant|null,
 *    dansUneCopie: (copie: ContenuDUnFichier, remplacer: RemplacerPrenom) => ContenuDUnFichier}} SectionDePrenoms */

/** Une liste de prénoms, chacun passé par « remplacer » ; un élève qui y serait deux fois n'y reste qu'une, un élève effacé
 *  n'y est plus (une liste absente reste absente : dans les réglages des groupes, cela a un sens).
 *  @template {string[]|null|undefined} Liste @param {Liste} liste @param {RemplacerPrenom} remplacer @returns {Liste} */
const prenomsRemplaces = (liste, remplacer) =>
  /** @type {Liste} */ (liste && [...new Set(liste.flatMap(prenom => remplacer(prenom) ?? []))]);

/** Un objet rangé par prénom, chaque clé passée par « remplacer ». Si l'élève a déjà une valeur sous son prénom d'aujourd'hui,
 *  « reunir » choisit entre les deux (par défaut, celle du prénom d'aujourd'hui) ; celle d'un élève effacé s'en va.
 *  @template Valeur @param {Record<string, Valeur>|null|undefined} objet @param {RemplacerPrenom} remplacer
 *  @param {(ancienne: Valeur, actuelle: Valeur) => Valeur} [reunir] @returns {Record<string, Valeur>} */
function clesRemplacees(objet, remplacer, reunir = (_, actuelle) => actuelle) {
  /** @type {Map<string, Valeur>} */
  const suite = new Map();
  const entrees = Object.entries(objet || {});
  for (const [prenom, valeur] of entrees) if (remplacer(prenom) === prenom) suite.set(prenom, valeur);
  for (const [prenom, valeur] of entrees) {
    const nouveau = remplacer(prenom);
    if (nouveau === prenom || nouveau === null) continue;
    suite.set(nouveau, suite.has(nouveau) ? reunir(valeur, /** @type {Valeur} */ (suite.get(nouveau))) : valeur);
  }
  return Object.fromEntries(suite);
}

/** Un prénom sans accents, majuscules ni ponctuation, dans tous les alphabets (texteDeRecherche ne garde que le nôtre : deux
 *  prénoms écrits en arabe y seraient le même). @param {string} prenom */
const prenomSimplifie = prenom =>
  prenom
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim() || prenom.toLowerCase();
/** Vrai si deux prénoms se confondraient : accents et majuscules ne comptent pas. @param {string} premier @param {string} second */
const memePrenom = (premier, second) => prenomSimplifie(premier) === prenomSimplifie(second);

/** Vrai si deux données disent la même chose. @param {unknown} premiere @param {unknown} seconde */
const pareilles = (premiere, seconde) => JSON.stringify(premiere) === JSON.stringify(seconde);
/** Des données remises comme avant un changement, partie par partie (« evals », « appr »… des résultats) : ce que le changement
 *  n'avait pas touché reste comme aujourd'hui, et ce qui a encore changé depuis aussi (« complet » est alors faux).
 *  @template Donnees @param {Donnees} avant @param {Donnees} apres ce que le changement avait écrit
 *  @param {Donnees|null|undefined} aujourdhui @returns {{donnees: Donnees, complet: boolean}} */
function donneesRemises(avant, apres, aujourdhui) {
  if (pareilles(apres, aujourdhui)) return { donnees: avant, complet: true };
  if (!aujourdhui || Array.isArray(avant)) return { donnees: aujourdhui ?? avant, complet: !aujourdhui };
  const parties = (/** @type {Donnees} */ donnees) => /** @type {Record<string, unknown>} */ (donnees),
    suite = { ...parties(aujourdhui) };
  let complet = true;
  for (const partie of new Set([...Object.keys(parties(avant)), ...Object.keys(parties(apres))])) {
    if ([apres, aujourdhui].some(donnees => pareilles(parties(avant)[partie], parties(donnees)[partie]))) continue;
    if (pareilles(parties(apres)[partie], parties(aujourdhui)[partie])) suite[partie] = parties(avant)[partie];
    else complet = false;
  }
  return { donnees: /** @type {Donnees} */ (suite), complet };
}
/** Change les prénoms d'une copie des données et ne l'écrit que si un prénom y a changé : un fichier qui ne porte pas le
 *  prénom n'est pas réécrit. Rend de quoi remettre les données, ou null si rien n'a changé.
 *  @template Donnees @param {() => Donnees|null|undefined} lire @param {(copie: Donnees) => Donnees} remplacerDans
 *  @param {(copie: Donnees) => void} ecrire @returns {RemettreCommeAvant|null} */
function ecrireSiChange(lire, remplacerDans, ecrire) {
  const donnees = lire();
  if (!donnees) return null;
  const avant = structuredClone(donnees),
    apres = remplacerDans(structuredClone(donnees));
  if (pareilles(avant, apres)) return null;
  const ecrit = structuredClone(apres);
  ecrire(apres);
  return () => {
    const remises = donneesRemises(avant, ecrit, lire());
    ecrire(remises.donnees);
    return remises.complet;
  };
}

/** Un jour, tel que l'enseignant le lit dans un message. @param {string} cle « jour:AAAA-MM-JJ » */
const nomDuJour = cle => "journée du " + dateTexte(dateDuTexte(cle.slice("jour:".length)));

/** Les modules qui gardent des prénoms, et ce qu'on leur demande : `declarer`, `declarerDuJour`, `renommer`, `sansEleve`,
 *  `prenomConnu`, `clesDesFichiers`, `cleDuFichier`, `prenomsDuFichier`, `copieRemplacee`. */
const PrenomsSuivis = {
  /** @type {SourceDePrenoms[]} */
  sources: [],
  /** @type {SectionDePrenoms[]} */
  sections: [],
  /** Un module inscrit un fichier de la classe ou un réglage qui porte des prénoms.
   *  @template {object} Donnees @param {DonneesAvecPrenoms<Donnees>} donneesDuModule */
  declarer({ lieu, cle, section, lire, remplacer: remplacerDans, ecrire, avant, oublier, apresEffacement }) {
    /* une copie, chaque prénom remplacé ; pour un effacement, sans ce que le module oublie en plus */
    const changee = (
      /** @type {Donnees} */ copie,
      /** @type {RemplacerPrenom} */ remplacer,
      /** @type {RaisonDuChangement} */ { effacement } = {}
    ) => {
      const suite = remplacerDans(copie, remplacer);
      return effacement && oublier ? oublier(suite) : suite;
    };
    this.sources.push({
      lieu,
      cle,
      avant,
      apresEffacement,
      lister(noter) {
        const donnees = lire();
        if (donnees) remplacerDans(structuredClone(donnees), noter);
      },
      changer: (remplacer, raison) => ecrireSiChange(lire, copie => changee(copie, remplacer, raison), ecrire),
      /** Le fichier entier, ou la seule section inscrite d'un fichier partagé (absente : rien à faire). */
      dansUneCopie(copie, remplacer, raison) {
        const suite = (/** @type {unknown} */ donnees) => changee(/** @type {Donnees} */ (donnees), remplacer, raison);
        if (!section) return /** @type {ContenuDUnFichier} */ (suite(copie));
        return copie[section] ? { ...copie, [section]: suite(copie[section]) } : copie;
      },
    });
  },
  /** Un module inscrit sa section des fichiers du jour (absente certains jours : il n'y a alors rien à faire).
   *  @template {keyof FichierDuJour} Section @param {SectionAvecPrenoms<Section>} sectionDuModule */
  declarerDuJour({ lieu, section, remplacer: remplacerDans, ecrire }) {
    this.sections.push({
      lieu,
      lister(jourLu, noter) {
        const valeur = jourLu[section];
        if (valeur) remplacerDans(structuredClone(valeur), noter);
      },
      /** Change la section de ce jour, que l'appelant vient de lire (Store.lireCle). */
      changer(date, remplacer) {
        const lire = () => /** @type {FichierDuJour} */ (Store.get(Store.cleJour(date)))[section];
        return ecrireSiChange(
          lire,
          copie => remplacerDans(/** @type {NonNullable<FichierDuJour[Section]>} */ (copie), remplacer),
          copie => ecrire(/** @type {NonNullable<FichierDuJour[Section]>} */ (copie), date)
        );
      },
      dansUneCopie(copie, remplacer) {
        const valeur = /** @type {FichierDuJour[Section]} */ (copie[section]);
        return valeur ? { ...copie, [section]: remplacerDans(valeur, remplacer) } : copie;
      },
    });
  },
  /** Change un prénom partout où il est écrit. Un module qui échoue n'arrête pas les autres : ce qui porte encore l'ancien
   *  prénom est ensuite proposé par la liste des élèves (prenoms-a-rattacher.js). Rend les endroits en panne.
   *  @param {string} ancien @param {string} nouveau
   *  @param {{changerLaListe: () => void, redessiner: () => void, depuis?: string}} gestes « changerLaListe » change la liste des
   *    élèves en même temps que les fichiers de la classe ; « redessiner » montre le résultat sans attendre les fichiers des
   *    jours ; « depuis » (AAAA-MM-JJ) : le premier jour à changer, sinon l'entrée de l'élève ou la rentrée */
  async renommer(ancien, nouveau, { changerLaListe, redessiner, depuis }) {
    /** @type {Set<string>} */
    const enPanne = new Set();
    const remplacer = (/** @type {string} */ prenom, incertain = false) =>
        prenom === ancien && !incertain ? nouveau : prenom,
      premierJour = depuis ?? [inscription(ancien).entree, inscription(nouveau).entree, rentree()].sort()[0];
    for (const { lieu, avant } of this.sources) await this.essayer(lieu, () => avant?.(), enPanne);
    changerLaListe();
    for (const { lieu, changer } of this.sources) await this.essayer(lieu, () => changer(remplacer), enPanne);
    redessiner();
    for (const cle of await this.joursDepuis(premierJour, enPanne))
      await this.essayer(nomDuJour(cle), () => this.renommerLeJour(cle, ancien, remplacer, enPanne), enPanne);
    return enPanne;
  },
  /** Change le prénom dans le fichier d'un jour, section par section. Un jour qui ne le porte pas n'est pas gardé en mémoire.
   *  @param {string} cle @param {string} ancien @param {RemplacerPrenom} remplacer @param {Set<string>} enPanne */
  async renommerLeJour(cle, ancien, remplacer, enPanne) {
    if (!JSON.stringify(await Store.regarderCle(cle))?.includes(JSON.stringify(ancien))) return;
    await Store.lireCle(cle);
    const date = dateDuTexte(cle.slice("jour:".length));
    for (const { lieu, changer } of this.sections) await this.essayer(lieu, () => changer(date, remplacer), enPanne);
  },
  /** Les prénoms écrits dans les données qui ne sont ni dans la classe, ni parmi les anciens élèves, avec les endroits où ils se
   *  trouvent. @param {string} [depuis] AAAA-MM-JJ, le premier jour à lire ; la rentrée par défaut
   *  @returns {Promise<Map<string, Set<string>>>} */
  async sansEleve(depuis = rentree()) {
    const connus = new Set([...eleves(), ...anciens()]),
      /** @type {Map<string, Set<string>>} */
      trouves = new Map();
    /* note le prénom sans le changer */
    const noter =
      (/** @type {string} */ lieu) =>
      (/** @type {string} */ prenom, incertain = false) => {
        if (prenom && !incertain && !connus.has(prenom))
          trouves.set(prenom, (trouves.get(prenom) || new Set()).add(lieu));
        return prenom;
      };
    for (const { lieu, lister } of this.sources) await this.essayer(lieu, () => lister(noter(lieu)));
    for (const cle of await this.joursDepuis(depuis))
      await this.essayer(nomDuJour(cle), async () => {
        const jourLu = /** @type {?FichierDuJour} */ (await Store.regarderCle(cle));
        if (jourLu) for (const { lieu, lister } of this.sections) lister(jourLu, noter(lieu));
      });
    return trouves;
  },
  /** Un prénom tel que Glacis l'écrit, quand l'enseignant le tape sans accent ou sans majuscule ; tel quel si Glacis ne le connaît
   *  pas. @param {string} saisi @returns {Promise<string>} */
  async prenomConnu(saisi) {
    const deLaClasse = [...eleves(), ...anciens(), ...oublies()];
    if (deLaClasse.includes(saisi)) return saisi;
    const connus = [...deLaClasse, ...(await this.sansEleve("")).keys()];
    return connus.find(prenom => prenom === saisi) ?? connus.find(prenom => memePrenom(prenom, saisi)) ?? saisi;
  },
  /** Les clés de Store des fichiers de la classe où Glacis range des élèves, les fichiers des jours mis à part ; la liste des élèves
   *  d'abord. @returns {string[]} */
  clesDesFichiers() {
    return [...new Set(["eleves", ...this.sources.map(({ cle }) => cle)])];
  },
  /** La clé de Store d'un fichier où Glacis range des élèves ; rien pour un autre fichier. @param {string} chemin
   *  @returns {string|undefined} */
  cleDuFichier(chemin) {
    const jour = /^suivi\/(\d{4}-\d\d-\d\d)\.json$/.exec(chemin)?.[1];
    return jour ? "jour:" + jour : this.clesDesFichiers().find(cle => Store.chemin(cle) === chemin);
  },
  /** Les prénoms d'un de ces fichiers, lu ailleurs que dans Store (une sauvegarde) : seulement là où Glacis range un élève, pas dans
   *  une phrase. @param {string} cle @param {ContenuDUnFichier} contenu
   *  @param {boolean} avecIncertains compter aussi un nom tapé dans Excel, qui n'a peut-être jamais été celui d'un élève
   *  @returns {Set<string>} */
  prenomsDuFichier(cle, contenu, avecIncertains) {
    if (cle === "eleves") {
      const { liste, anciens: partis, oublies: laisses, dates } = /** @type {DonneesDesEleves} */ (contenu);
      return new Set([liste, partis, laisses, Object.keys(dates || {})].flatMap(prenoms => prenoms || []));
    }
    /** @type {Set<string>} */
    const prenoms = new Set();
    this.copieRemplacee(cle, contenu, (prenom, incertain = false) => {
      if (prenom && (avecIncertains || !incertain)) prenoms.add(prenom);
      return prenom;
    });
    return prenoms;
  },
  /** Une copie d'un fichier de la classe (« ….conflit-… »), chaque prénom passé par « remplacer » : par les mêmes fonctions que
   *  le fichier lui-même. @param {string} cle celle du fichier copié @param {ContenuDUnFichier} contenu @param {RemplacerPrenom} remplacer
   *  @param {RaisonDuChangement} [raison] */
  copieRemplacee(cle, contenu, remplacer, raison) {
    const inscrits = cle.startsWith("jour:") ? this.sections : this.sources.filter(source => source.cle === cle);
    return inscrits.reduce(
      (copie, { dansUneCopie }) => dansUneCopie(copie, remplacer, raison),
      structuredClone(contenu)
    );
  },
  /** Les clés des fichiers du jour à partir d'une date, du plus ancien au plus récent : avant la rentrée, le même prénom
   *  peut être celui d'un élève d'une autre année. @param {string} depuis AAAA-MM-JJ @param {Set<string>} [enPanne] */
  async joursDepuis(depuis, enPanne) {
    /** @type {string[]} */
    let cles = [];
    await this.essayer("Appel et cantine des jours passés", async () => (cles = await Store.clesDesJours()), enPanne);
    return cles.filter(cle => cle >= "jour:" + depuis);
  },
  /** Fait le travail d'un module ; son échec est noté dans le journal des erreurs, et son endroit dans « enPanne ».
   *  @param {string} lieu @param {() => unknown} travail @param {Set<string>} [enPanne] */
  async essayer(lieu, travail, enPanne) {
    try {
      await travail();
    } catch (erreur) {
      enPanne?.add(lieu);
      JournalErreurs.rattrapee(erreur, "prénoms suivis : " + lieu);
    }
  },
};

export { prenomsRemplaces, clesRemplacees, prenomSimplifie, memePrenom, ecrireSiChange, PrenomsSuivis };

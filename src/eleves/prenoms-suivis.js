/* Prénoms suivis : quand un prénom change, toutes les données qui le portent changent avec lui (résultats, plan de classe,
   appel et cantine de chaque jour…) ; et quand des données portent un prénom qui n'est plus dans la classe, on le sait.
   Couche : fonctions (eleves/). Emploie coeur/ et eleves-et-appel.js ; employé par les modules qui gardent des prénoms, qui
     s'y inscrivent, et par classe.js et prenoms-a-rattacher.js, qui demandent le changement.
   Données : aucune à lui ; chaque module écrit les siennes, par la fonction « ecrire » qu'il donne en s'inscrivant.
   Accroches : PrenomsSuivis.declarer (un fichier de la classe ou un réglage), PrenomsSuivis.declarerDuJour (une section des
     fichiers du jour).
   Pourquoi ainsi : dans les fichiers, un élève n'est reconnu que par son prénom. Un module qui garde des prénoms donne une
     seule fonction, « remplacer », qui passe sur chacun d'eux : la même sert à les changer et à en faire la liste, donc un
     endroit ne peut pas être vu par l'une et oublié par l'autre. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { anciens, eleves, inscription, oublies, rentree } from "./eleves-et-appel.js";

/** Donne le prénom à écrire à la place d'un prénom lu (le même s'il ne change pas).
 *  @typedef {(prenom: string) => string} RemplacerPrenom */
/** Ce qu'un module donne en s'inscrivant : où ses données se voient (« Résultats »), comment les lire et les écrire, une
 *  copie où chaque prénom est passé par « remplacer », et ce qui doit être fini avant un changement.
 *  @template {object} Donnees
 *  @typedef {{lieu: string, lire: () => Donnees|null|undefined, remplacer: (donnees: Donnees, remplacer: RemplacerPrenom) => Donnees,
 *    ecrire: (donnees: Donnees) => void, avant?: () => Promise<unknown>}} DonneesAvecPrenoms */
/** @typedef {import("./eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** La même chose pour une section des fichiers du jour ; « ecrire » reçoit aussi la date du jour changé.
 *  @template {keyof FichierDuJour} Section
 *  @typedef {{lieu: string, section: Section,
 *    remplacer: (valeur: NonNullable<FichierDuJour[Section]>, remplacer: RemplacerPrenom) => NonNullable<FichierDuJour[Section]>,
 *    ecrire: (valeur: NonNullable<FichierDuJour[Section]>, date: Date) => void}} SectionAvecPrenoms */
/** Des données inscrites : passer sur leurs prénoms (« lister ») ou les changer et les écrire (« changer »).
 *  @typedef {{lieu: string, avant?: () => Promise<unknown>, lister: (noter: RemplacerPrenom) => void,
 *    changer: (remplacer: RemplacerPrenom) => void}} SourceDePrenoms */
/** Une section inscrite : les mêmes gestes, dans le fichier d'un jour.
 *  @typedef {{lieu: string, lister: (jourLu: FichierDuJour, noter: RemplacerPrenom) => void,
 *    changer: (jourLu: FichierDuJour, remplacer: RemplacerPrenom, date: Date) => void}} SectionDePrenoms */

/** Une liste de prénoms, chacun passé par « remplacer » ; un élève qui y serait deux fois n'y reste qu'une
 *  (une liste absente reste absente : dans les réglages des groupes, cela a un sens).
 *  @template {string[]|null|undefined} Liste @param {Liste} liste @param {RemplacerPrenom} remplacer @returns {Liste} */
const prenomsRemplaces = (liste, remplacer) => /** @type {Liste} */ (liste && [...new Set(liste.map(remplacer))]);

/** Un objet rangé par prénom, chaque clé passée par « remplacer ». Si l'élève a déjà une valeur sous son prénom d'aujourd'hui,
 *  « reunir » choisit entre les deux (par défaut, celle du prénom d'aujourd'hui).
 *  @template Valeur @param {Record<string, Valeur>|null|undefined} objet @param {RemplacerPrenom} remplacer
 *  @param {(ancienne: Valeur, actuelle: Valeur) => Valeur} [reunir] @returns {Record<string, Valeur>} */
function clesRemplacees(objet, remplacer, reunir = (_, actuelle) => actuelle) {
  /** @type {Map<string, Valeur>} */
  const suite = new Map();
  const entrees = Object.entries(objet || {});
  for (const [prenom, valeur] of entrees) if (remplacer(prenom) === prenom) suite.set(prenom, valeur);
  for (const [prenom, valeur] of entrees) {
    const nouveau = remplacer(prenom);
    if (nouveau === prenom) continue;
    suite.set(nouveau, suite.has(nouveau) ? reunir(valeur, /** @type {Valeur} */ (suite.get(nouveau))) : valeur);
  }
  return Object.fromEntries(suite);
}

/** Change les prénoms d'une copie des données et ne l'écrit que si un prénom y a changé : un fichier qui ne porte pas le
 *  prénom n'est pas réécrit.
 *  @template Donnees @param {Donnees} donnees @param {(copie: Donnees) => Donnees} remplacerDans @param {(copie: Donnees) => void} ecrire */
function ecrireSiChange(donnees, remplacerDans, ecrire) {
  const copie = remplacerDans(structuredClone(donnees));
  if (JSON.stringify(copie) !== JSON.stringify(donnees)) ecrire(copie);
}

/** Un jour, tel que l'enseignant le lit dans un message. @param {string} cle « jour:AAAA-MM-JJ » */
const nomDuJour = cle => "journée du " + dateTexte(dateDuTexte(cle.slice("jour:".length)));

/** Les modules qui gardent des prénoms, et ce qu'on leur demande : `declarer`, `declarerDuJour`, `renommer`, `sansEleve`. */
const PrenomsSuivis = {
  /** @type {SourceDePrenoms[]} */
  sources: [],
  /** @type {SectionDePrenoms[]} */
  sections: [],
  /** Un module inscrit un fichier de la classe ou un réglage qui porte des prénoms.
   *  @template {object} Donnees @param {DonneesAvecPrenoms<Donnees>} donneesDuModule */
  declarer({ lieu, lire, remplacer: remplacerDans, ecrire, avant }) {
    this.sources.push({
      lieu,
      avant,
      lister(noter) {
        const donnees = lire();
        if (donnees) remplacerDans(structuredClone(donnees), noter);
      },
      changer(remplacer) {
        const donnees = lire();
        if (donnees) ecrireSiChange(donnees, copie => remplacerDans(copie, remplacer), ecrire);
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
      /** Change la section, et l'écrit à la date du jour lu. */
      changer(jourLu, remplacer, date) {
        const valeur = jourLu[section];
        /** Écrit la section changée. @param {NonNullable<FichierDuJour[Section]>} copie */
        const ecrireCeJour = copie => ecrire(copie, date);
        if (valeur) ecrireSiChange(valeur, copie => remplacerDans(copie, remplacer), ecrireCeJour);
      },
    });
  },
  /** Change un prénom partout où il est écrit. Un module qui échoue n'arrête pas les autres : ce qui porte encore l'ancien
   *  prénom est ensuite proposé par la liste des élèves (prenoms-a-rattacher.js). Rend les endroits en panne.
   *  @param {string} ancien @param {string} nouveau
   *  @param {{changerLaListe: () => void, redessiner: () => void}} gestes « changerLaListe » change la liste des élèves en
   *    même temps que les fichiers de la classe ; « redessiner » montre le résultat sans attendre les fichiers des jours */
  async renommer(ancien, nouveau, { changerLaListe, redessiner }) {
    /** @type {Set<string>} */
    const enPanne = new Set();
    const remplacer = (/** @type {string} */ prenom) => (prenom === ancien ? nouveau : prenom),
      depuis = [inscription(ancien).entree, inscription(nouveau).entree, rentree()].sort()[0];
    for (const { lieu, avant } of this.sources) await this.essayer(lieu, () => avant?.(), enPanne);
    changerLaListe();
    for (const { lieu, changer } of this.sources) await this.essayer(lieu, () => changer(remplacer), enPanne);
    redessiner();
    for (const cle of await this.joursDepuis(depuis, enPanne))
      await this.essayer(nomDuJour(cle), () => this.renommerLeJour(cle, ancien, remplacer, enPanne), enPanne);
    return enPanne;
  },
  /** Change le prénom dans le fichier d'un jour, section par section. Un jour qui ne le porte pas n'est pas gardé en mémoire.
   *  @param {string} cle @param {string} ancien @param {RemplacerPrenom} remplacer @param {Set<string>} enPanne */
  async renommerLeJour(cle, ancien, remplacer, enPanne) {
    if (!JSON.stringify(await Store.regarderCle(cle))?.includes(JSON.stringify(ancien))) return;
    const jourLu = await Store.lireCle(cle),
      date = dateDuTexte(cle.slice("jour:".length));
    for (const { lieu, changer } of this.sections)
      await this.essayer(lieu, () => changer(jourLu, remplacer, date), enPanne);
  },
  /** Les prénoms écrits dans les données qui ne sont ni dans la classe, ni parmi les anciens élèves, ni laissés de côté,
   *  avec les endroits où ils se trouvent. @returns {Promise<Map<string, Set<string>>>} */
  async sansEleve() {
    const connus = new Set([...eleves(), ...anciens(), ...oublies()]),
      /** @type {Map<string, Set<string>>} */
      trouves = new Map();
    /* note le prénom sans le changer */
    const noter = (/** @type {string} */ lieu) => (/** @type {string} */ prenom) => {
      if (prenom && !connus.has(prenom)) trouves.set(prenom, (trouves.get(prenom) || new Set()).add(lieu));
      return prenom;
    };
    for (const { lieu, lister } of this.sources) await this.essayer(lieu, () => lister(noter(lieu)));
    for (const cle of await this.joursDepuis(rentree()))
      await this.essayer(nomDuJour(cle), async () => {
        const jourLu = /** @type {?FichierDuJour} */ (await Store.regarderCle(cle));
        if (jourLu) for (const { lieu, lister } of this.sections) lister(jourLu, noter(lieu));
      });
    return trouves;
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

export { prenomsRemplaces, clesRemplacees, PrenomsSuivis };

/* L'ordre des prénoms, fonctionnalité par fonctionnalité : alphabétique, celui des réglages, ou « Mon ordre » ; et leur
   disposition, en lignes ou en colonnes.
   Couche : fonctions (eleves/). Emploie coeur/ (stockage, accroches) et eleves-et-appel.js ; employé par les écrans qui montrent
     les prénoms de la classe (appel, cantine, tirage, groupes, métiers, résultats, fluence, minute des syllabes).
   Données : écrit ordreDesPrenoms (reglages/ordre-des-prenoms.json), une section par fonctionnalité ; ne change jamais la liste
     de la classe.
   Accroches : annonce « ordre:change » avec la fonctionnalité, après un choix ou quand le dossier relu (« rafraichir »)
     apporte un autre ordre ; déclare ses prénoms (PrenomsSuivis).
   Pourquoi ainsi : eleves() sert aussi à des calculs et à des écritures. L'ordre se demande donc au moment d'afficher
     (OrdreDesPrenoms.eleves, OrdreDesPrenoms.ranger), jamais dans la liste elle-même. « Mon ordre » garde la place des élèves
     partis : ils ne paraissent que là où l'écran les montre, et retrouvent leur place s'ils reviennent. */
import { Crochets } from "../coeur/crochets.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { anciens, eleves } from "./eleves-et-appel.js";
import { prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";

/** Une fonctionnalité qui a son ordre à elle. @typedef {typeof FONCTIONNALITES[number]} Fonctionnalite */
/** L'ordre choisi ; absent : celui des réglages. @typedef {"reglages"|"alphabetique"|"defini"} ChoixDOrdre */
/** Le réglage d'une fonctionnalité : son ordre, sa liste « Mon ordre » (gardée quand on choisit un autre ordre), sa disposition.
 *  @typedef {{choix?: ChoixDOrdre, liste?: string[], disposition?: "lignes"|"colonnes"}} SectionDOrdre */

const FONCTIONNALITES = /** @type {const} */ ([
  "appel",
  "cantine",
  "tirage",
  "groupes",
  "metiers",
  "resultats",
  "fluence",
  "minute",
]);
const CLE = "ordreDesPrenoms";
declarerDonnee("ordreDesPrenoms", "reglages/ordre-des-prenoms.json", {});

/** « Mon ordre » tel qu'on peut s'en servir : des prénoms, chacun une fois (le fichier peut avoir été abîmé).
 *  @param {SectionDOrdre} section @returns {string[]} */
const maListe = ({ liste }) =>
  Array.isArray(liste) ? [...new Set(liste.filter(prenom => prenom && typeof prenom === "string"))] : [];

/** Les prénoms reçus, dans l'ordre choisi : une nouvelle liste, avec exactement les mêmes prénoms. Dans « Mon ordre », ceux que
 *  la liste ne connaît pas viennent à la fin, dans l'ordre où ils sont reçus : personne ne disparaît.
 *  @param {readonly string[]} prenoms @param {SectionDOrdre} section @returns {string[]} */
function rangerLesPrenoms(prenoms, section) {
  if (section.choix === "alphabetique")
    return [...prenoms].sort((premier, second) => premier.localeCompare(second, "fr"));
  if (section.choix !== "defini") return [...prenoms];
  const places = new Map(maListe(section).map((prenom, rang) => [prenom, rang])),
    place = (/** @type {string} */ prenom) => places.get(prenom) ?? places.size;
  return [...prenoms].sort((premier, second) => place(premier) - place(second));
}

/** La même section avec cet ordre ; « Mon ordre », la première fois, part de l'ordre affiché jusque-là.
 *  @param {SectionDOrdre} section @param {ChoixDOrdre} choix @param {string[]} connus les élèves de la classe, puis les partis
 *  @returns {SectionDOrdre} */
function sectionAvecChoix(section, choix, connus) {
  const premiereListe = choix === "defini" && !maListe(section).length;
  return { ...section, choix, ...(premiereListe ? { liste: rangerLesPrenoms(connus, section) } : {}) };
}

/** La même section, un prénom de « Mon ordre » placé juste avant ou juste après un voisin ; telle quelle si l'un des deux n'est
 *  plus là (la classe a changé pendant le geste). @param {SectionDOrdre} section @param {string[]} connus
 *  @param {string} prenom @param {string} voisin @param {"avant"|"apres"} cote @returns {SectionDOrdre} */
function sectionAvecDeplacement(section, connus, prenom, voisin, cote) {
  const nouveaux = connus.filter(connu => !maListe(section).includes(connu)),
    liste = [...maListe(section), ...nouveaux].filter(autre => autre !== prenom),
    rang = liste.indexOf(voisin);
  if (rang < 0 || !connus.includes(prenom)) return section;
  liste.splice(cote === "avant" ? rang : rang + 1, 0, prenom);
  return { ...section, liste };
}

/** Les élèves dont « Mon ordre » garde la place : ceux de la classe, puis les partis. @returns {string[]} */
const elevesConnus = () => [...new Set([...eleves(), ...anciens()])];

/** Tous les réglages enregistrés, ou un objet vide si le fichier est abîmé. @returns {Partial<Record<Fonctionnalite, SectionDOrdre>>} */
function reglages() {
  const donnees = Store.get(CLE);
  return donnees && typeof donnees === "object" && !Array.isArray(donnees) ? donnees : {};
}

/** L'ordre et la disposition des prénoms : lire le réglage d'une fonctionnalité, ranger une liste, changer le réglage. */
const OrdreDesPrenoms = {
  /** Le réglage d'une fonctionnalité ; vide tant que rien n'est choisi. @param {Fonctionnalite} fonctionnalite
   *  @returns {SectionDOrdre} */
  reglage(fonctionnalite) {
    const section = reglages()[fonctionnalite];
    return section && typeof section === "object" ? section : {};
  },
  /** Ces prénoms, dans l'ordre de la fonctionnalité : à demander au moment d'afficher, jamais pour écrire une donnée.
   *  @param {Fonctionnalite} fonctionnalite @param {readonly string[]} prenoms */
  ranger(fonctionnalite, prenoms) {
    return rangerLesPrenoms(prenoms, this.reglage(fonctionnalite));
  },
  /** Les élèves de la classe, dans l'ordre de la fonctionnalité. @param {Fonctionnalite} fonctionnalite */
  eleves(fonctionnalite) {
    return this.ranger(fonctionnalite, eleves());
  },
  /** Vrai si les prénoms de la fonctionnalité se lisent en colonnes. @param {Fonctionnalite} fonctionnalite */
  enColonnes(fonctionnalite) {
    return this.reglage(fonctionnalite).disposition === "colonnes";
  },
  /** Enregistre le réglage d'une fonctionnalité et prévient ses écrans. Un prénom que la classe ne connaît plus n'entre pas dans
   *  « Mon ordre » : la fenêtre pouvait être ouverte depuis avant l'effacement d'un élève.
   *  @param {Fonctionnalite} fonctionnalite @param {SectionDOrdre} section */
  enregistrer(fonctionnalite, section) {
    const connus = new Set([...elevesConnus(), ...maListe(this.reglage(fonctionnalite))]),
      liste = maListe(section).filter(prenom => connus.has(prenom));
    Store.set(CLE, { ...reglages(), [fonctionnalite]: { ...section, ...(section.liste ? { liste } : {}) } });
    Crochets.annoncer("ordre:change", fonctionnalite);
  },
  /** Choisit l'ordre d'une fonctionnalité. @param {Fonctionnalite} fonctionnalite @param {ChoixDOrdre} choix */
  choisir(fonctionnalite, choix) {
    this.enregistrer(fonctionnalite, sectionAvecChoix(this.reglage(fonctionnalite), choix, elevesConnus()));
  },
  /** Choisit la disposition d'une fonctionnalité. @param {Fonctionnalite} fonctionnalite @param {"lignes"|"colonnes"} disposition */
  disposer(fonctionnalite, disposition) {
    this.enregistrer(fonctionnalite, { ...this.reglage(fonctionnalite), disposition });
  },
};

/** Ce que chaque fonctionnalité montrait à la dernière relecture du dossier. @type {Map<Fonctionnalite, string>} */
const montres = new Map();
// le dossier est relu : l'ordre ou la classe a pu changer sur un autre poste ; ce qui n'a pas changé n'est pas redessiné
Crochets.sur("rafraichir", () => {
  for (const fonctionnalite of FONCTIONNALITES) {
    const montre = JSON.stringify([OrdreDesPrenoms.eleves(fonctionnalite), OrdreDesPrenoms.enColonnes(fonctionnalite)]);
    if (montres.get(fonctionnalite) !== montre) Crochets.annoncer("ordre:change", fonctionnalite);
    montres.set(fonctionnalite, montre);
  }
});

PrenomsSuivis.declarer({
  lieu: "Ordre des prénoms",
  cle: CLE,
  lire: reglages,
  /** « Mon ordre » de chaque fonctionnalité. */
  remplacer: (donnees, remplacer) =>
    Object.fromEntries(
      Object.entries(donnees).map(([fonctionnalite, section]) => [
        fonctionnalite,
        section?.liste ? { ...section, liste: prenomsRemplaces(maListe(section), remplacer) } : section,
      ])
    ),
  ecrire: donnees => Store.set(CLE, donnees),
});

export { rangerLesPrenoms, sectionAvecChoix, sectionAvecDeplacement, elevesConnus, OrdreDesPrenoms };

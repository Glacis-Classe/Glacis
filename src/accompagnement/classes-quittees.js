/* Les classes de la démonstration que le visiteur a quittées pour une autre : ce qu'il y a changé, l'heure qu'il y était, et ses gestes faits.
   · ClassesQuittees.garder(classe, depart)  : retient une classe quittée, et dit si le navigateur l'a bien gardée ;
   · ClassesQuittees.reprendre(classe)       : la rend, et ne la retient plus ; rien si le visiteur n'y est pas encore allé ;
   · ClassesQuittees.oublier()               : toutes ;
   · rouvrirSur(classe, tuto)                : la page se rouvre sur cette classe, avec ce tutoriel ou celui de l'adresse ;
   · changements(dossier, depart)            : les fichiers d'un dossier qui ne sont plus ceux du départ.
   Couche : haut (accompagnement/). Emploie edition.js (le préfixe des clés) ; employé par classe-de-demonstration.js,
     demonstration-ruban.js et demonstration.js.
   Données : la clé « gldemo-classes-quittees » de l'onglet (sessionStorage), qui disparait avec lui ; que des élèves inventés.
   Accroches : aucune.
   Pourquoi ainsi : changer de classe rouvre la page, comme changer de dossier dans la vraie (coeur/stockage-autre-classe.js) :
     les écrans et la mémoire des modules repartent de zéro. Seul l'onglet peut alors garder ce que le visiteur a fait. */
import { PREFIXE_DES_CLES } from "../coeur/edition.js";

/** @typedef {import("./dossier-en-memoire.js").DossierMemoire} DossierMemoire */
/** @typedef {import("./classe-de-demonstration.js").FichierDuPaquet} FichierDuPaquet */
/** Les fichiers changés, par chemin ; null : retiré. @typedef {Record<string, FichierDuPaquet | null>} Changements */
/** Ce qui est gardé d'une classe : l'instant (ISO), les fichiers changés, les gestes faits et celui qui était affiché.
 *  @typedef {{instant: string, changes: Changements, faits: string[], enCours?: string}} ClasseQuittee */

/** Le nom du tutoriel vivant dans l'adresse (?tuto=vivant), et celui de la classe ouverte (?classe=). */
const TUTO_VIVANT = "vivant",
  CLASSE_DANS_L_ADRESSE = "classe";

const CLE_DES_QUITTEES = `${PREFIXE_DES_CLES}-classes-quittees`;

/** Les classes gardées. @returns {Record<string, ClasseQuittee>} */
function lireLesQuittees() {
  try {
    return JSON.parse(sessionStorage.getItem(CLE_DES_QUITTEES) || "{}");
  } catch {
    return {}; // stockage refusé ou abîmé : les classes s'ouvrent neuves
  }
}
/** @param {Record<string, ClasseQuittee>} classes @returns {boolean} vrai si le navigateur les a gardées */
function garderLesQuittees(classes) {
  try {
    sessionStorage.setItem(CLE_DES_QUITTEES, JSON.stringify(classes));
    return true;
  } catch {
    return false; // stockage refusé ou plein : la classe quittée s'ouvrirait neuve
  }
}

/** Les classes quittées, gardées le temps de l'onglet : garder, reprendre, oublier. */
const ClassesQuittees = {
  /** @param {string} classe @param {ClasseQuittee} depart @returns {boolean} faux : elle s'ouvrira neuve */
  garder(classe, depart) {
    return garderLesQuittees({ ...lireLesQuittees(), [classe]: depart });
  },
  /** @param {string} classe @returns {ClasseQuittee | undefined} */
  reprendre(classe) {
    const { [classe]: reprise, ...autres } = lireLesQuittees();
    if (reprise) garderLesQuittees(autres);
    return reprise;
  },
  oublier() {
    garderLesQuittees({});
  },
};

/** La page se rouvre sur une classe. @param {string} classe
 *  @param {string} [tuto] le tutoriel à y lancer ; sans lui, celui de l'adresse est rejoué */
function rouvrirSur(classe, tuto) {
  const adresse = new URL(location.href);
  adresse.searchParams.set(CLASSE_DANS_L_ADRESSE, classe);
  if (tuto) adresse.searchParams.set("tuto", tuto);
  location.replace(adresse.href);
}

/** Le contenu d'un fichier, en base64 s'il n'est pas du texte. @param {Blob} blob @returns {Promise<FichierDuPaquet>} */
async function contenuDe(blob) {
  const octets = new Uint8Array(await blob.arrayBuffer());
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return { base64: btoa(Array.from(octets, octet => String.fromCharCode(octet)).join("")) };
  }
}

/** Les fichiers de ce dossier qui ne sont plus ceux du départ. @param {DossierMemoire} dossier
 *  @param {Record<string, FichierDuPaquet>} depart @returns {Promise<Changements>} */
async function changements(dossier, depart) {
  /** @type {Changements} */
  const changes = Object.fromEntries(Object.keys(depart).map(chemin => [chemin, null]));
  for (const [chemin, { blob }] of dossier.fichiers()) {
    const contenu = await contenuDe(blob);
    if (JSON.stringify(contenu) === JSON.stringify(depart[chemin])) delete changes[chemin];
    else changes[chemin] = contenu;
  }
  return changes;
}

export { TUTO_VIVANT, CLASSE_DANS_L_ADRESSE, ClassesQuittees, rouvrirSur, changements };

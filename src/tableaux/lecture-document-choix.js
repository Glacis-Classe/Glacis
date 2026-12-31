/* Tableau « Lecture », vue « Document » : le texte que l'enseignant a choisi de préparer, et comment il le choisit.
   Couche : fonctions (tableaux/) ; emploie lecture/mots-choisis.js.
   Données : aucune n'est enregistrée : les choix vivent tant que Glacis est ouvert, document par document. Ce que
     l'enseignant pose se lit dans les réglages du tableau (« couleurs » et « ponts »), que le texte tapé emploie aussi.
   Accroches : annonce « lecture:choisir » quand l'enseignant commence à choisir (l'encre du mode TBI repose son outil).
   Pourquoi ainsi : ces choix ont leur propre module, sans rien de l'écran, parce que deux autres s'en servent : la vue
     « Document », qui les colorie, et l'historique du tableau (historique.js), qui les remet. Un mot choisi n'est qu'un
     numéro dans son document : si le fichier a changé depuis, le numéro désignerait un autre mot. L'empreinte du fichier
     le dit, et les choix sont alors oubliés. */
import { Crochets } from "../coeur/crochets.js";
import { changerLesMots, POSES } from "../lecture/mots-choisis.js";

/** @typedef {import("../lecture/mots-choisis.js").MotsChoisis} MotsChoisis */
/** @typedef {import("../lecture/mots-choisis.js").MotDuDocument} MotDuDocument */
/** @typedef {import("../lecture/mots-choisis.js").NomDePose} NomDePose */
/** Les mots choisis d'un document, et l'empreinte du fichier où ils ont été choisis.
 *  @typedef {{empreinte: string, mots: MotsChoisis}} ChoixDUnDocument */
/** Ce que ↶ remet. etendue : « tout » (toute la fiche) ou « choix » (les seuls mots choisis) ; documents : les choix, par
 *  la clé du document (cleDuDocument).
 *  @typedef {{etendue: "tout" | "choix", documents: Record<string, ChoixDUnDocument>}} ChoixDeLecture */

/** @type {ChoixDeLecture & {geste: "mots" | "rectangle"}} */
const etatDuChoix = { etendue: "tout", geste: "mots", documents: {} };

/** Ce que l'enseignant pose, d'après les réglages du tableau. @param {import("./lecture.js").ReglagesDeLecture} reglages
 *  @returns {NomDePose} */
function poseEnCours({ couleurs, ponts }) {
  if (couleurs) return ponts ? "deux" : "couleurs";
  return ponts ? "ponts" : "muettes";
}

/** Règle ce que l'enseignant pose. Le nombre de couleurs est retenu, pour le retrouver après « Ponts ».
 *  @param {import("./lecture.js").ReglagesDeLecture} reglages à modifier @param {NomDePose} pose */
function reglerLaPose(reglages, pose) {
  if (reglages.couleurs) reglages.alternance = reglages.couleurs;
  reglages.couleurs = POSES[pose].couleurs ? (reglages.alternance ?? 2) : 0;
  reglages.ponts = POSES[pose].ponts;
  if (pose === "muettes") reglages.muettes = true;
}

/** Ce qui identifie un document lu, ou null. @param {?import("./lecture.js").SourceDeLecture} source @returns {?string} */
function cleDuDocument(source) {
  if (!source) return null;
  if (source.type === "doc") return "doc:" + [...(source.chemin || []), source.nom].join("/");
  if (source.type === "fichier") return "f:" + source.nom;
  return "texte";
}

/** Vrai quand seuls les mots choisis sont coloriés. */
const enChoix = () => etatDuChoix.etendue === "choix";
/** La façon de choisir : « mots » (mot à mot) ou « rectangle ». */
const gesteDuChoix = () => etatDuChoix.geste;

/** Passe de toute la fiche au texte choisi, ou l'inverse. @param {"tout" | "choix"} etendue */
function choisirLEtendue(etendue) {
  etatDuChoix.etendue = etendue;
  if (etendue === "choix") Crochets.annoncer("lecture:choisir");
}

/** @param {"mots" | "rectangle"} geste */
function choisirLeGeste(geste) {
  etatDuChoix.geste = geste;
}

/** Les mots choisis d'un document. @param {string} cle @returns {MotsChoisis} */
const motsChoisis = cle => etatDuChoix.documents[cle]?.mots ?? {};

/** Oublie les choix d'un document dont le fichier a changé. @param {string} cle @param {string} empreinte celle du fichier
 *  @returns {boolean} vrai s'il y en avait */
function oublierSiLeFichierAChange(cle, empreinte) {
  const choix = etatDuChoix.documents[cle];
  if (!choix || choix.empreinte === empreinte) return false;
  const { [cle]: _oublie, ...autres } = etatDuChoix.documents;
  etatDuChoix.documents = autres;
  return true;
}

/** Donne une pose à des mots, ou la leur enlève (null). @param {string} cle @param {string} empreinte
 *  @param {MotDuDocument[]} mots @param {?NomDePose} pose */
function poserSurLesMots(cle, empreinte, mots, pose) {
  etatDuChoix.documents = {
    ...etatDuChoix.documents,
    [cle]: { empreinte, mots: changerLesMots(motsChoisis(cle), mots, pose) },
  };
}

/** L'état que garde l'historique du tableau. @returns {ChoixDeLecture} */
const choixARetenir = () => ({ etendue: etatDuChoix.etendue, documents: etatDuChoix.documents });

/** Remet un état gardé (↶ ↷). @param {ChoixDeLecture} ancien */
function remettreLeChoix({ etendue, documents }) {
  Object.assign(etatDuChoix, { etendue, documents });
}

/** La corbeille : plus aucun mot choisi dans ce document. @param {string} cle
 *  @returns {boolean} vrai s'il y en avait */
const viderLeChoix = cle => oublierSiLeFichierAChange(cle, "");

export {
  poseEnCours,
  reglerLaPose,
  cleDuDocument,
  enChoix,
  gesteDuChoix,
  choisirLEtendue,
  choisirLeGeste,
  motsChoisis,
  oublierSiLeFichierAChange,
  poserSurLesMots,
  choixARetenir,
  remettreLeChoix,
  viderLeChoix,
};

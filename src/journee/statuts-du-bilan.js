/* Les statuts d'une activité dans le bilan : faite, en partie, à revoir, pas faite, créneau passé. Un seul tableau
   (STATUTS) dit tout d'un statut : son signe, son nom, sa couleur dans le fichier Word, s'il compte comme fait, s'il
   est à reprendre, comment il se lit dans un rapport. Avec lui, les questions qu'on lui pose (compteCommeFait,
   estAReprendre) et les phrases des rapports (compterLesStatuts, resumeDuBilan, bilanDeLaSemaine, legendeDesStatuts).
   Couche : fonctions (journee/). N'emploie que les pictogrammes du socle ; employé par le déroulé, la journée, les rapports, les archives Word,
     le bilan et les reports de Préparer, et l'assistant.
   Données : aucune ; le statut d'une activité est écrit par le déroulé (section « deroule » du fichier du jour).
   Accroches : aucune.
   Pourquoi ainsi : la liste des statuts à reprendre et les phrases des bilans étaient recopiées dans plusieurs fichiers ;
     en oublier un faussait un rapport. Ajouter un statut se fait ici, puis dans les feuilles de style. */
import { svg } from "../coeur/icones.js";

/** Un statut du bilan. icone : son signe écrit (rapports, fichier Word) ; picto : son dessin à l'écran (coeur/icones.js),
 *  null s'il garde son signe écrit ; nom : ce qu'on lit à l'écran et dans les rapports ; explication : ce que ce choix
 *  veut dire, sous son nom dans les menus ; cls : la classe de sa ligne ; couleurWord : la couleur de son bilan dans le fichier Word ; bulle : le texte de la case « faite » ;
 *  compteCommeFait : la séance est allée au bout ; aReprendre : il reste quelque chose à replacer un autre jour ;
 *  titreDeListe : le titre de sa liste dans le rapport du jour ; decompte : « 2 pas faites » ; deLaSemaine : « pas
 *  faites », devant son nombre, dans le rapport de la semaine.
 *  @typedef {{icone: string, picto: ?string, nom: string, explication: string, cls: string, couleurWord: string, bulle: string, compteCommeFait: boolean,
 *    aReprendre: boolean, titreDeListe: string, decompte: (nombre: number) => string, deLaSemaine: string}} StatutDuBilan */

/** Combien d'activités ont chaque statut (clé de STATUTS), et combien n'en ont pas (rien).
 *  @typedef {Object<string, number>} CompteDesStatuts */

/** « s » au pluriel. @param {number} nombre */
const sAuPluriel = nombre => (nombre > 1 ? "s" : "");

/** Tous les statuts, dans l'ordre où ils se proposent et se lisent. « À revoir » : la séance est allée au bout, mais la
 *  notion n'est pas acquise ; elle compte donc comme faite, et elle est aussi à reprendre.
 *  @satisfies {Record<string, StatutDuBilan>} */
const STATUTS = {
  fait: {
    icone: "✓",
    picto: "coche",
    nom: "Faite",
    explication: "La séance est allée au bout",
    cls: "st-fait",
    couleurWord: "2E9E5B",
    bulle: "Faite : cliquer pour décocher",
    compteCommeFait: true,
    aReprendre: false,
    titreDeListe: "Faites",
    decompte: nombre => `${nombre} faite${sAuPluriel(nombre)}`,
    deLaSemaine: "faites",
  },
  partiel: {
    icone: "½",
    picto: null,
    nom: "Faite en partie",
    explication: "Il reste un morceau à finir",
    cls: "st-partiel",
    couleurWord: "C27712",
    bulle: "Faite en partie : cliquer pour la marquer faite",
    compteCommeFait: false,
    aReprendre: true,
    titreDeListe: "Faites en partie : à reprendre",
    decompte: nombre => `${nombre} en partie`,
    deLaSemaine: "en partie",
  },
  revoir: {
    icone: "↻",
    picto: "revoir",
    nom: "À revoir",
    explication: "Faite, mais la notion est à reprendre",
    cls: "st-revoir",
    couleurWord: "7048C2",
    bulle: "Faite, notion à revoir : cliquer pour la marquer seulement faite",
    compteCommeFait: true,
    aReprendre: true,
    titreDeListe: "Faites, notion à revoir",
    decompte: nombre => `${nombre} à revoir`,
    deLaSemaine: "à revoir",
  },
  nonfait: {
    icone: "✕",
    picto: "fermer",
    nom: "Pas faite",
    explication: "La séance entière est à replacer",
    cls: "st-nonfait",
    couleurWord: "C0392B",
    bulle: "Pas faite : cliquer pour la marquer faite",
    compteCommeFait: false,
    aReprendre: true,
    titreDeListe: "Pas faites : à reprendre",
    decompte: nombre => `${nombre} pas faite${sAuPluriel(nombre)}`,
    deLaSemaine: "pas faites",
  },
  passe: {
    icone: "↷",
    picto: "sauter",
    nom: "Créneau passé",
    explication: "Son horaire est passé sans elle",
    cls: "st-passe",
    couleurWord: "6B7480",
    bulle: "Créneau passé : cliquer pour la marquer faite",
    compteCommeFait: false,
    aReprendre: true,
    titreDeListe: "Créneaux passés",
    decompte: nombre => `${nombre} créneau${nombre > 1 ? "x" : ""} passé${sAuPluriel(nombre)}`,
    deLaSemaine: "créneaux passés",
  },
};

/** Les statuts qu'on choisit soi-même, dans l'ordre des menus et du bilan ; « Créneau passé » s'écrit tout seul.
 *  @type {Array<keyof typeof STATUTS>} */
const STATUTS_A_CHOISIR = ["fait", "partiel", "revoir", "nonfait"];

/** Le signe d'un statut à l'écran : son dessin, ou son signe écrit (½) ; rien sans statut connu.
 *  @param {?string|undefined} cle la clé du statut @returns {MorceauHtml|string} */
function signeDuStatut(cle) {
  const statut = statutDuBilan(cle);
  if (!statut) return "";
  return statut.picto ? svg(statut.picto) : statut.icone;
}

/** Le signe d'une activité sans statut, dans les rapports. */
const SIGNE_SANS_STATUT = "?";

/** Le statut qui porte cette clé ; null sans statut, ou pour une clé inconnue (écrite par une version plus récente).
 *  @param {?string|undefined} cle @returns {?StatutDuBilan} */
function statutDuBilan(cle) {
  return cle && Object.hasOwn(STATUTS, cle) ? STATUTS[/** @type {keyof typeof STATUTS} */ (cle)] : null;
}

/** La séance est-elle allée au bout ? @param {?string|undefined} cle la clé du statut @returns {boolean} */
const compteCommeFait = cle => !!statutDuBilan(cle)?.compteCommeFait;

/** Reste-t-il quelque chose à replacer un autre jour ? @param {?string|undefined} cle la clé du statut */
const estAReprendre = cle => !!statutDuBilan(cle)?.aReprendre;

/** Le statut d'une ligne de rapport : son signe et son nom. @param {?string|undefined} cle la clé du statut
 *  @param {string} sansStatut ce qu'on écrit quand il n'y en a pas (« non cochée ») @returns {string} */
function texteDuStatut(cle, sansStatut) {
  const statut = statutDuBilan(cle);
  return statut ? `${statut.icone} ${statut.nom}` : `${SIGNE_SANS_STATUT} ${sansStatut}`;
}

/** Compte les statuts d'une suite d'activités. @param {Array<?string|undefined>} cles leurs statuts
 *  @returns {CompteDesStatuts} une entrée par statut, et « rien » pour les activités sans statut connu */
function compterLesStatuts(cles) {
  /** @type {CompteDesStatuts} */
  const compte = { rien: 0 };
  for (const cle of Object.keys(STATUTS)) compte[cle] = 0;
  for (const cle of cles) compte[cle && statutDuBilan(cle) ? cle : "rien"]++;
  return compte;
}

/** Combien d'activités sont allées au bout. @param {CompteDesStatuts} compte @returns {number} */
function nombreDeFaites(compte) {
  return Object.keys(STATUTS)
    .filter(compteCommeFait)
    .reduce((somme, cle) => somme + compte[cle], 0);
}

/** Combien d'activités en tout. @param {CompteDesStatuts} compte @returns {number} */
const nombreDActivites = compte => Object.values(compte).reduce((somme, nombre) => somme + nombre, 0);

/** Celles qui sont allées au bout mais dont la notion est à revoir : « , dont 1 à revoir » ; rien s'il n'y en a pas.
 *  @param {CompteDesStatuts} compte @returns {string} */
const dontARevoir = compte => (compte.revoir ? `, dont ${STATUTS.revoir.decompte(compte.revoir)}` : "");

/** Le détail des activités qui ne sont pas allées au bout, un morceau par statut employé, dans l'ordre de STATUTS.
 *  @param {CompteDesStatuts} compte @param {(statut: StatutDuBilan, nombre: number) => string} ecrire @returns {string[]} */
const detailDesNonFaites = (compte, ecrire) =>
  Object.entries(STATUTS)
    .filter(([cle, statut]) => !statut.compteCommeFait && compte[cle])
    .map(([cle, statut]) => ecrire(statut, compte[cle]));

/** Le bilan d'une journée en une phrase : « 5 activités faites sur 8, dont 1 à revoir · 1 en partie · 2 non cochées. »
 *  @param {CompteDesStatuts} compte @param {string} sansStatut le mot des activités sans statut, au singulier
 *  (« non cochée ») @returns {string} */
function resumeDuBilan(compte, sansStatut) {
  const faites = nombreDeFaites(compte),
    details = detailDesNonFaites(compte, (statut, nombre) => statut.decompte(nombre));
  if (compte.rien) details.push(`${compte.rien} ${sansStatut}${sAuPluriel(compte.rien)}`);
  const debut = `${faites} activité${sAuPluriel(faites)} faite${sAuPluriel(faites)} sur ${nombreDActivites(compte)}`;
  return [debut + dontARevoir(compte), ...details].join(" · ") + ".";
}

/** Le bilan d'une semaine : « Activités faites : 12 sur 20, dont 1 à revoir · en partie : 2 · non renseignées : 3. »
 *  @param {CompteDesStatuts} compte @returns {string} */
function bilanDeLaSemaine(compte) {
  const details = detailDesNonFaites(compte, (statut, nombre) => `${statut.deLaSemaine} : ${nombre}`);
  if (compte.rien) details.push(`non renseignées : ${compte.rien}`);
  const debut = `Activités faites : ${nombreDeFaites(compte)} sur ${nombreDActivites(compte)}`;
  return [debut + dontARevoir(compte), ...details].join(" · ") + ".";
}

/** La légende d'un rapport : le signe et le nom de chaque statut. @returns {string} */
function legendeDesStatuts() {
  const statuts = Object.values(STATUTS).map(statut => `${statut.icone} ${statut.nom.toLowerCase()}`);
  return `Légende : ${statuts.join(" · ")} · ${SIGNE_SANS_STATUT} non renseignée`;
}

export {
  STATUTS,
  STATUTS_A_CHOISIR,
  signeDuStatut,
  statutDuBilan,
  compteCommeFait,
  estAReprendre,
  texteDuStatut,
  compterLesStatuts,
  resumeDuBilan,
  bilanDeLaSemaine,
  legendeDesStatuts,
};

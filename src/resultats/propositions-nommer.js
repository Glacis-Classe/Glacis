/* Résultats · propositions : nommer ce qui a été évalué, avec des mots pour les familles. Un attendu a son nom simple (« copier
   une phrase ») ; une compétence écrite par l'enseignant, ou un attendu qui n'a pas encore de nom simple, est citée en entier,
   entre guillemets.
   Couche : fonctions (resultats/). Emploie l'index des attendus (programme-cp.js), Resultats (le libellé qu'il donne à un
     attendu ajouté depuis la banque) et les noms de propositions-noms.js.
   Données : aucune : reçoit une compétence ou un domaine, rend un texte.
   Accroches : aucune ; propositions-points.js appelle ses fonctions.
   Pourquoi ainsi : le nom simple ne remplace que le texte officiel, jamais les mots de l'enseignant. Un texte n'est jamais coupé :
     un attendu tronqué ne veut plus rien dire pour une famille ; s'il manque de place, le brouillon cite un point de moins. */
import { PROG_PAR_ID } from "./programme-cp.js";
import {
  ATTENDUS_JAMAIS_CITES,
  DISCIPLINES_SANS_BROUILLON,
  NOMS_DES_ATTENDUS,
  NOMS_DES_DOMAINES,
} from "./propositions-noms.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").Competence} Competence */

/** Met la première lettre en minuscule, sauf pour un sigle (« EPS » reste « EPS »). @param {string} texte @returns {string} */
function minuscule(texte) {
  const premierMot = texte.match(/^\S+/)?.[0] || "";
  return premierMot.length > 1 && premierMot === premierMot.toUpperCase()
    ? texte
    : texte.charAt(0).toLowerCase() + texte.slice(1);
}

/** Un texte cité en entier : entre guillemets, sans majuscule ni point final. Ses propres guillemets deviennent “ ”.
 *  @param {string} texte @returns {string} */
function citation(texte) {
  const court = texte.trim().replace(/\.$/, "");
  return `« ${minuscule(court).replace(/«\s*/g, "“").replace(/\s*»/g, "”")} »`;
}

/** Vrai si Glacis peut écrire le brouillon d'une discipline (DISCIPLINES_SANS_BROUILLON). @param {string} discipline sa clé */
const aUnBrouillon = discipline => !DISCIPLINES_SANS_BROUILLON.has(discipline);

/** Vrai si une compétence peut être citée dans un livret : quelques attendus jugent la personne ou touchent à l'intime, et se
 *  disent de vive voix (ATTENDUS_JAMAIS_CITES, et toute la vie affective, même rangée par l'enseignant dans une autre
 *  discipline). @param {Competence} competence @returns {boolean} */
function estCitable({ prog = "" }) {
  return !ATTENDUS_JAMAIS_CITES.has(prog) && aUnBrouillon(PROG_PAR_ID[prog]?.discipline || "");
}

/** Vrai si une compétence garde le texte officiel de son attendu : tel quel, ou sans sa parenthèse finale, comme l'écrit
 *  « + Depuis le programme » (`Resultats.court`). @param {Competence} competence @returns {boolean} */
function gardeLeTexteOfficiel({ lib, prog = "" }) {
  const titre = PROG_PAR_ID[prog]?.titre;
  return Boolean(titre) && [titre, Resultats.court(titre)].includes(lib.trim());
}

/** Le nom d'une compétence pour une famille : le nom simple de son attendu si elle en garde le texte officiel, sinon son propre
 *  libellé, en entier et entre guillemets. @param {Competence} competence @returns {string} */
function nomDeLaCompetence(competence) {
  const nomSimple = NOMS_DES_ATTENDUS[competence.prog || ""];
  return nomSimple && gardeLeTexteOfficiel(competence) ? nomSimple : citation(competence.lib);
}

/** Le nom d'un domaine pour une famille : son nom simple, sinon son intitulé (« Lecture — Identifier les mots » devient
 *  « lecture (identifier les mots) »). @param {string} domaine @returns {string} */
function nomSimpleDuDomaine(domaine) {
  const nomSimple = NOMS_DES_DOMAINES[domaine.trim()];
  if (nomSimple) return nomSimple;
  const [principal, precision] = domaine
    .trim()
    .replace(/\.$/, "")
    .split(/\s+[—–-]\s+/);
  return precision ? `${minuscule(principal)} (${minuscule(precision)})` : minuscule(principal);
}

export { aUnBrouillon, estCitable, nomDeLaCompetence, nomSimpleDuDomaine };

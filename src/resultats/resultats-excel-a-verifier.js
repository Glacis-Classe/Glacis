/* Résultats ↔ classeur Excel : ce qui reste à vérifier. Une saisie faite dans Excel que Glacis n'a pas prise (il a gardé la
   sienne, ou ne connaît pas l'élève, le sigle…) n'est jamais effacée sans rien dire : elle est rangée dans la feuille
   « À vérifier » du classeur, et montrée par la fenêtre « Résultats et Excel ».
   Couche : fonctions (resultats/). Emploie coeur/page.js et resultats-excel-contenu.js.
   Données : aucune à elle : la liste est gardée avec les résultats (`resultats.suiviDuClasseur.aVerifier`), et recopiée dans la
     feuille « À vérifier » du classeur lié.
   Accroches : aucune.
   Pourquoi ainsi : gardée dans le seul classeur, la liste disparaîtrait avec lui quand une vieille copie revient. Une ligne s'en
     va quand Glacis dit la même chose qu'elle, quand l'enseignant l'efface de la feuille ou retape autre chose dans la même case,
     ou quand l'élève est effacé. Celle d'un ancien élève attend son retour sans se montrer. Un tableur resté ouvert sur
     l'exemplaire d'avant peut les faire s'ajouter : on ne sait pas laquelle est la dernière, mieux vaut une ligne de trop. */
import { html } from "../coeur/page.js";
import { cibleDuRepere, texteNormal } from "./resultats-excel-contenu.js";

/** @typedef {import("./resultats-xlsx.js").FeuilleXlsx} FeuilleXlsx */
/** @typedef {import("./resultats-excel-contenu.js").CaseDeGlacis} CaseDeGlacis */
/** Une saisie d'Excel que Glacis n'a pas prise ; `dansLaClasse` : l'élève y était quand elle a été notée ; `repere` : celui de sa case,
 *  sans le prénom, qui peut changer ; `empreinte` : celle de sa valeur ; `ancien` : l'élève est parti, voici sa date d'entrée, pour le
 *  reconnaître s'il revient ; `decoupage` : pour une appréciation, la lettre de sa période (absente : le découpage choisi).
 *  @typedef {{eleve: string, lieu: string, excel: string, glacis: string, pourquoi: string,
 *    dansLaClasse?: boolean, repere?: string, empreinte?: string, ancien?: string, decoupage?: string}} SaisieAVerifier */
/** La classe d'aujourd'hui : ses élèves, les anciens, et la date d'entrée de chacun.
 *  @typedef {{presents: string[], anciens: string[], entreeDe: (prenom: string) => string}} ClasseDuJour */

/** Le nom de la feuille qui les garde dans le classeur lié. */
const FEUILLE_A_VERIFIER = "À vérifier";
const TITRES = ["Élève", "Où", "Dans Excel", "Dans Glacis", "Pourquoi"];

/** Le texte d'une ligne de la feuille, pour la retrouver. @param {{eleve: unknown, lieu: unknown, excel: unknown}} ligne */
const texteDeLaLigne = ({ eleve, lieu, excel }) => JSON.stringify([eleve, lieu, excel].map(texteNormal));
/** Le repère d'une case sans le prénom de l'élève, qui le termine. @param {{repere: string, eleve: string}} caseLue */
const repereSansPrenom = ({ repere, eleve }) => repere.slice(0, repere.length - eleve.length);
/** La case dont parle une saisie (`cible`). @param {SaisieAVerifier} saisie @param {string} choisi la lettre du découpage choisi */
const cibleDeSaCase = ({ repere = "", eleve, decoupage }, choisi) => cibleDuRepere(repere + eleve, decoupage || choisi);
/** Ce qui distingue deux saisies : la même valeur dans la même case ne se note qu'une fois, même si le libellé a changé entre-temps.
 *  @param {SaisieAVerifier} saisie */
const identiteDeLaSaisie = saisie =>
  JSON.stringify([saisie.repere || saisie.lieu, saisie.eleve, saisie.excel].map(texteNormal));
/** Cette saisie telle que la trace du classeur la retient : le texte de sa ligne le jour où le classeur a été écrit. Une ligne qu'elle
 *  connaît et qui n'est plus dans la feuille a été effacée. @param {SaisieAVerifier} saisie */
const ligneDansLaTrace = saisie => ({
  repere: `averifier|${identiteDeLaSaisie(saisie)}`,
  valeur: texteDeLaLigne(saisie),
});
/** Deux listes réunies, sans doublon : la première, puis ce que la seconde y ajoute.
 *  @param {SaisieAVerifier[]} premiere @param {SaisieAVerifier[]} seconde */
function saisiesReunies(premiere, seconde) {
  /** @type {Map<string, SaisieAVerifier>} */
  const reunies = new Map();
  for (const saisie of [...premiere, ...seconde]) {
    const identite = identiteDeLaSaisie(saisie);
    if (!reunies.has(identite)) reunies.set(identite, saisie);
  }
  return [...reunies.values()];
}

/** Vrai si cette saisie se montre : celle d'un ancien élève attend son retour. @param {SaisieAVerifier} saisie */
const seMontre = saisie => saisie.ancien === undefined;
/** Une saisie quand la classe a changé : celle d'un élève parti est mise de côté, et reprise s'il revient ; celle d'un élève effacé, ou
 *  dont un autre élève porte maintenant le prénom, s'en va (null). @param {SaisieAVerifier} saisie @param {ClasseDuJour} classe
 *  @returns {SaisieAVerifier | null} */
function saisieDansLaClasse(saisie, { presents, anciens, entreeDe }) {
  const { ancien, ...presente } = saisie;
  if (!saisie.dansLaClasse) return saisie;
  if (anciens.includes(saisie.eleve)) return seMontre(saisie) ? { ...saisie, ancien: entreeDe(saisie.eleve) } : saisie;
  if (!presents.includes(saisie.eleve)) return null;
  return seMontre(saisie) || ancien === entreeDe(saisie.eleve) ? presente : null;
}
/** Les saisies sans celles que l'enseignant a corrigées depuis, dans la même case du classeur : une copie qui ne les a jamais contenues ne
 *  les corrige pas. @param {SaisieAVerifier[]} saisies @param {Set<string>} corrigees les cibles des cases où il vient de taper autre
 *  chose @param {(saisie: SaisieAVerifier) => boolean} contenue vrai si ce classeur a contenu cette saisie
 *  @param {string} choisi la lettre du découpage choisi */
const saisiesNonCorrigees = (saisies, corrigees, contenue, choisi) =>
  saisies.filter(saisie => !corrigees.has(cibleDeSaCase(saisie, choisi)) || !contenue(saisie));

/** Les saisies qui restent à vérifier, avec ce que Glacis contient maintenant : sans celles qu'il dit lui aussi, ni celles d'un élève
 *  effacé. @param {SaisieAVerifier[]} saisies @param {Map<string, CaseDeGlacis>} contenu @param {ClasseDuJour} classe
 *  @param {string} choisi la lettre du découpage choisi */
const saisiesQuiRestent = (saisies, contenu, classe, choisi) =>
  saisies
    .flatMap(saisie => saisieDansLaClasse(saisie, classe) ?? [])
    .map(saisie => {
      const caseDeGlacis = contenu.get(cibleDeSaCase(saisie, choisi));
      return caseDeGlacis ? { ...saisie, lieu: caseDeGlacis.lieu, glacis: caseDeGlacis.vue } : saisie;
    })
    .filter(({ excel, glacis }) => excel !== glacis);

/** La feuille « À vérifier » du classeur. @param {SaisieAVerifier[]} saisies @returns {FeuilleXlsx} */
const feuilleAVerifier = saisies => ({
  nom: FEUILLE_A_VERIFIER,
  largeurs: [22, 44, 50, 50, 50],
  figer: [1, 0],
  lignes: [
    TITRES.map(titre => ({ valeur: titre, style: 1 })),
    ...saisies.map(({ eleve, lieu, excel, glacis, pourquoi }) =>
      [eleve, lieu, excel, glacis, pourquoi].map((valeur, colonne) => ({ valeur, style: colonne ? 5 : 4 }))
    ),
  ],
});
/** Les lignes de la feuille « À vérifier » d'un classeur, même renommée ou aux colonnes déplacées ; null si elle n'y est plus.
 *  @param {Record<string, unknown[][]>} feuilles @returns {string[] | null} */
function lignesAVerifier(feuilles) {
  const attendus = TITRES.slice(0, 3);
  for (const lignes of Object.values(feuilles)) {
    const titres = lignes.find(ligne => {
      const ecrits = Object.values(ligne);
      return attendus.every(titre => ecrits.includes(titre));
    });
    if (!titres) continue;
    const [eleve, lieu, excel] = attendus.map(titre => titres.indexOf(titre));
    return lignes.map(ligne => texteDeLaLigne({ eleve: ligne[eleve], lieu: ligne[lieu], excel: ligne[excel] }));
  }
  return null;
}
/** Les saisies sans celles que l'enseignant a effacées de la feuille « À vérifier » ; une feuille supprimée n'en efface aucune.
 *  @param {SaisieAVerifier[]} saisies @param {Record<string, unknown[][]>} feuilles celles du classeur
 *  @param {(saisie: SaisieAVerifier) => ((ligne: string) => boolean) | null} chercheurDeSaLigne de quoi reconnaître sa ligne, telle que
 *    ce classeur l'a reçue ; null s'il a été écrit sans elle */
function saisiesNonEffacees(saisies, feuilles, chercheurDeSaLigne) {
  const lignes = lignesAVerifier(feuilles);
  if (!lignes) return saisies;
  return saisies.filter(saisie => {
    const estSaLigne = chercheurDeSaLigne(saisie);
    return !estSaLigne || lignes.some(estSaLigne);
  });
}

/** Le tableau des saisies à vérifier, pour une fenêtre ; il défile s'il est long. @param {SaisieAVerifier[]} saisies */
function tableauAVerifierHtml(saisies) {
  const lignes = saisies.map(
    ({ eleve, lieu, excel, glacis, pourquoi }) =>
      html`<tr><td>${eleve}</td><td>${lieu}</td><td>${excel}</td><td>${glacis || "(vide)"}</td><td>${pourquoi}</td></tr>`
  );
  return html`<div class="resultatsExcelAVerifier"><table><thead><tr>${TITRES.map(titre => html`<th>${titre}</th>`)}</tr></thead>
    <tbody>${lignes}</tbody></table></div>`;
}

export {
  FEUILLE_A_VERIFIER,
  repereSansPrenom,
  ligneDansLaTrace,
  saisiesReunies,
  seMontre,
  saisiesNonCorrigees,
  saisiesQuiRestent,
  feuilleAVerifier,
  saisiesNonEffacees,
  tableauAVerifierHtml,
};

/* Résultats ↔ classeur Excel : les cases que Glacis sait écrire et relire. Chacune a un repère, le même dans Glacis et dans
   le classeur (« la note d'Alice pour telle compétence »), sa valeur, ce qu'on en voit dans le classeur, et la façon de la
   changer. La lecture y retrouve la case à changer, la trace y prend ce que Glacis vient d'écrire.
   Couche : fonctions (resultats/). Emploie coeur/temps.js et la banque programme-cp.js ; reçoit les résultats en argument.
   Données : lit les résultats qu'on lui donne ; `poser` change cette copie de travail, sans l'enregistrer.
   Accroches : aucune.
   Pourquoi ainsi : notes, appréciations, libellés et périodes suivent la même règle de fusion ; une seule liste évite de
     l'écrire quatre fois, et une donnée oubliée dans l'une des quatre. */
import { sansCaracteresInterdits } from "../coeur/caracteres-interdits.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { cleDeLaPeriode, LSU_DECOUPE } from "./decoupages.js";
import { avecLaNote } from "./evaluations.js";
import { RES_DISC } from "./programme-cp.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats.js").Competence} Competence */
/** Le compte du bilan où va un changement : une note, une appréciation, une compétence. @typedef {"cases" | "appr" | "comps"} GenreDeCase */
/** Une case que Glacis sait écrire et relire : `valeur` est comparée (« » : vide), `vue` est ce qu'on lit dans le classeur ;
 *  `horsDuClasseur` : Glacis ne l'y écrit pas, mais sait la relire dans un exemplaire d'avant ;
 *  `cible` : son repère avec la lettre de son découpage.
 *  @typedef {{repere: string, eleve: string, lieu: string, genre: GenreDeCase, valeur: string, vue: string,
 *    poser: (valeur: string) => void, cible?: string, horsDuClasseur?: boolean}} CaseDeGlacis */

/** Le repère d'une note. @param {string} idCompetence @param {string} eleve */
const repereDeNote = (idCompetence, eleve) => `note|${idCompetence}|${eleve}`;
/** Le repère d'une appréciation dans le classeur : son numéro de période seul, car un classeur n'a qu'un découpage.
 *  @param {number} numero @param {string} colonne « g » (générale) ou une discipline @param {string} eleve */
const repereDAppreciation = (numero, colonne, eleve) => `appr|${numero}|${colonne}|${eleve}`;
/** La case de Glacis dont parle un repère du classeur : pour une appréciation, il faut aussi la lettre du découpage de ce classeur.
 *  @param {string} repere @param {string} lettre */
const cibleDuRepere = (repere, lettre) => repere.replace(/^appr\|(?=\d)/, `appr|${lettre}`);
/** Le repère d'un champ d'une compétence. @param {string} idCompetence @param {string} champ */
const repereDeCompetence = (idCompetence, champ) => `comp|${idCompetence}|${champ}`;

/** Un texte tel qu'on le compare : sans espaces autour, un seul genre de fin de ligne (les tableurs en ont plusieurs), sans
 *  les caractères qu'un classeur ne peut pas garder. @param {unknown} valeur */
const texteNormal = valeur =>
  sansCaracteresInterdits(valeur)
    .replace(/_x000D_\n?|\r\n?/g, "\n")
    .trim();
/** Les périodes d'une compétence, telles que la feuille « Compétences » les montre (« 1, 2 »). @param {number[] | undefined} periodes */
const periodesEnTexte = periodes => [...new Set(periodes || [])].sort().join(", ");

/** Les champs d'une compétence qu'on peut changer dans la feuille « Compétences » : leur nom, comment les lire et les écrire.
 *  @type {Readonly<Record<string, {nom: string, lire: (competence: Competence) => string, ecrire: (competence: Competence, valeur: string) => void}>>} */
const CHAMPS_DE_COMPETENCE = Object.freeze({
  lib: {
    nom: "Libellé",
    lire: competence => texteNormal(competence.lib),
    ecrire: (competence, valeur) => (competence.lib = valeur),
  },
  dom: {
    nom: "Domaine",
    lire: competence => texteNormal(competence.dom),
    ecrire: (competence, valeur) => (competence.dom = valeur),
  },
  per: {
    nom: "Périodes",
    lire: competence => periodesEnTexte(competence.per),
    ecrire: (competence, valeur) => (competence.per = valeur.split(", ").map(Number)),
  },
  coef: {
    nom: "Coefficient",
    lire: competence => String(+(/** @type {number} */ (competence.coef)) || 1),
    ecrire: (competence, valeur) => (competence.coef = +valeur),
  },
});

/** Les notes : une case par compétence et par élève.
 *  @param {ResultatsComplet} resultats @param {Donnees} donnees @param {string[]} listeEleves @returns {CaseDeGlacis[]} */
function casesDesNotes(resultats, donnees, listeEleves) {
  const date = texteDeLaDate(maintenant());
  return donnees.competences.flatMap(competence =>
    listeEleves.map(eleve => {
      const code = resultats.codeDe(competence.id, eleve);
      return {
        repere: repereDeNote(competence.id, eleve),
        eleve,
        lieu: `${resultats.discInfo(competence.disc).n} · ${competence.lib}`,
        genre: "cases",
        valeur: code,
        vue: code && resultats.sig(code),
        poser: nouveauCode => {
          const evaluations = (donnees.evals[competence.id] ||= {});
          evaluations[eleve] = avecLaNote(evaluations[eleve], nouveauCode, date);
        },
      };
    })
  );
}

/** Les appréciations : une case par période du livret, par élève, pour la générale et chaque discipline. Celles des autres découpages y
 *  sont aussi : un classeur écrit avant un changement de découpage peut encore revenir.
 *  @param {ResultatsComplet} resultats @param {Donnees} donnees @param {string[]} listeEleves @returns {CaseDeGlacis[]} */
const casesDesAppreciations = (resultats, donnees, listeEleves) =>
  Object.values(LSU_DECOUPE).flatMap(({ lettre, periodes }) =>
    periodes.flatMap((_, rang) =>
      listeEleves.flatMap(eleve => casesDUnEleve(resultats, donnees, { lettre, numero: rang + 1, eleve }))
    )
  );
/** Les appréciations d'un élève pour une période. @param {ResultatsComplet} resultats @param {Donnees} donnees
 *  @param {{lettre: string, numero: number, eleve: string}} periode @returns {CaseDeGlacis[]} */
function casesDUnEleve(resultats, donnees, { lettre, numero, eleve }) {
  const cle = cleDeLaPeriode(donnees, lettre, numero),
    appreciation = resultats.appr(cle, eleve);
  return [{ k: "g", n: "générale" }, ...RES_DISC].map(({ k: colonne, n: nom }) => {
    const generale = colonne === "g",
      repere = repereDAppreciation(numero, colonne, eleve),
      texte = texteNormal(generale ? appreciation?.generale : appreciation?.disciplines?.[colonne]);
    return {
      repere,
      cible: cibleDuRepere(repere, lettre),
      eleve,
      lieu: `Appréciation ${nom} · ${lettre}${numero}`,
      genre: "appr",
      valeur: texte,
      vue: texte,
      horsDuClasseur: cle !== String(numero),
      /** Écrit l'appréciation, créée au besoin. @param {string} nouveauTexte */
      poser(nouveauTexte) {
        const modifiable = resultats.appr(cle, eleve, true);
        if (generale) modifiable.generale = nouveauTexte;
        else modifiable.disciplines[colonne] = nouveauTexte;
      },
    };
  });
}

/** Les compétences : leur libellé, leur domaine, leurs périodes et leur coefficient. @param {Donnees} donnees
 *  @returns {CaseDeGlacis[]} */
const casesDesCompetences = donnees =>
  donnees.competences.flatMap(competence =>
    Object.entries(CHAMPS_DE_COMPETENCE).map(([champ, { nom, lire, ecrire }]) => ({
      repere: repereDeCompetence(competence.id, champ),
      eleve: "",
      lieu: `Compétences · ${competence.lib} · ${nom}`,
      genre: "comps",
      valeur: lire(competence),
      vue: lire(competence),
      poser: valeur => ecrire(competence, valeur),
    }))
  );

/** Toutes les cases que Glacis sait écrire et relire, retrouvées par leur cible, ou leur repère.
 *  @param {ResultatsComplet} resultats @param {Donnees} donnees @param {string[]} listeEleves
 *  @returns {Map<string, CaseDeGlacis>} */
const contenuDeGlacis = (resultats, donnees, listeEleves) =>
  new Map(
    [
      ...casesDesNotes(resultats, donnees, listeEleves),
      ...casesDesAppreciations(resultats, donnees, listeEleves),
      ...casesDesCompetences(donnees),
    ].map(caseDeGlacis => [caseDeGlacis.cible ?? caseDeGlacis.repere, caseDeGlacis])
  );

export {
  repereDeNote,
  repereDAppreciation,
  cibleDuRepere,
  repereDeCompetence,
  texteNormal,
  periodesEnTexte,
  CHAMPS_DE_COMPETENCE,
  contenuDeGlacis,
};

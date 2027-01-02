/* Résultats · le bilan d'un élève pour une période du livret, et les appréciations de toute la classe : ce qu'on en montre, en texte à
   coller ou en tableau.
   Couche : fonctions (resultats/). Emploie eleves/ (niveau d'un élève), appreciations.js et resultats.js, en lecture seule.
   Données : lit resultats/resultats.json par Resultats ; n'écrit rien.
   Accroches : aucune ; copier-ou-imprimer.js et bilan-de-l-eleve-imprime.js s'en servent.
   Pourquoi ainsi : la copie et le papier disent la même chose, puisqu'ils partent du même bilan. Il est fait pour les familles :
     le positionnement est celui que l'enseignant a retenu, et aucun pourcentage n'y paraît. */
import { niveauDe } from "../eleves/eleves-et-appel.js";
import { LSU_POS } from "./appreciations.js";
import { observationEnToutesLettres } from "./observations.js";
import { Resultats } from "./resultats.js";

/** Une compétence évaluée : son libellé, son code (« » : aucun) et, en maternelle, son observation en toutes lettres (« » : aucune).
 *  @typedef {{libelle: string, code: string, observation: string}} CompetenceDuBilan */
/** Une discipline du bilan : son nom, son positionnement (vide : aucun), ce qui a été évalué, le texte de l'enseignant.
 *  @typedef {{nom: string, positionnement: string, competences: CompetenceDuBilan[], appreciation: string}} DisciplineDuBilan */
/** Le bilan d'un élève pour une période. @typedef {{eleve: string, sousTitre: string, disciplines: DisciplineDuBilan[],
 *  generale: string}} BilanDeLEleve */
/** Une ligne du bilan à coller ; `titre` : en gras là où la mise en forme est gardée. @typedef {{texte: string, titre?: boolean}} LigneDuBilan */

/** Le nom entier d'une période, d'après la lettre de son découpage. @type {Readonly<Record<string, string>>} */
const NOMS_DES_PERIODES = Object.freeze({ P: "Période", T: "Trimestre", S: "Semestre" });

/** Le début des prénoms dont le H ne s'entend pas (Hélène, Henri, Hugo) ; devant les autres (Hamza, Hawa), « de » reste. */
const H_MUET = /^h(adr|el|en|erm|erv|ect|il|ip|on|or|ub|ug|ya)/i;
/** « d'Alice », « de Bruno », « d'Yves », « de Yanis », « d'Hugo ». @param {string} prenom */
function deLEleve(prenom) {
  const sansAccent = prenom.normalize("NFD").replace(/\p{M}/gu, "");
  return (/^([aeiouœæ]|y[^aeiouœæ])/i.test(sansAccent) || H_MUET.test(sansAccent) ? "d'" : "de ") + prenom;
}
/** « Semestre 1 ». @param {number} numero la période du découpage choisi */
const nomDeLaPeriode = numero => `${NOMS_DES_PERIODES[Resultats.decoupe().lettre]} ${numero}`;
/** Ce que veut dire un positionnement, sans son sigle. @param {string} code */
const libelleDuPositionnement = code => (code === "NE" ? LSU_POS.NE : Resultats.lib(code));

/** Le bilan d'un élève : les disciplines où il a été évalué, positionné ou apprécié. @param {string} eleve @param {number} numero
 *  la période du découpage choisi @returns {BilanDeLEleve} */
function bilanDeLEleve(eleve, numero) {
  const appreciation = Resultats.appr(numero, eleve);
  const disciplines = Resultats.discsLsu(numero).map(discipline => ({
    nom: discipline.n,
    positionnement: Resultats.positionnementRetenu(eleve, discipline.k, numero),
    // une absence n'est pas une évaluation : rien à en dire à la famille
    competences: Resultats.compsLsu(discipline.k, numero)
      .map(({ id, lib }) => {
        const code = Resultats.codeDe(id, eleve),
          observation = Resultats.observationDe(id, eleve);
        return {
          libelle: lib,
          code: code === "Abs" ? "" : code,
          observation: observation ? observationEnToutesLettres(observation) : "",
        };
      })
      .filter(({ code, observation }) => code || observation),
    appreciation: appreciation?.disciplines?.[discipline.k]?.trim() || "",
  }));
  return {
    eleve,
    sousTitre: `${niveauDe(eleve)} · ${nomDeLaPeriode(numero)}`,
    disciplines: disciplines.filter(
      ({ positionnement, competences, appreciation: texte }) => positionnement || competences.length || texte
    ),
    generale: appreciation?.generale?.trim() || "",
  };
}
/** Vrai si rien n'a été évalué ni écrit pour cet élève. @param {BilanDeLEleve} bilan */
const bilanVide = ({ disciplines, generale }) => !disciplines.length && !generale;

/** Le bilan à coller, ligne par ligne ; une ligne vide sépare deux parties. @param {BilanDeLEleve} bilan @returns {LigneDuBilan[]} */
function lignesDuBilan({ eleve, sousTitre, disciplines, generale }) {
  const partie = (/** @type {string} */ titre, /** @type {string[]} */ textes) => [
    { texte: "" },
    { texte: titre, titre: true },
    ...textes.flatMap(texte => texte.split("\n")).map(texte => ({ texte })),
  ];
  return [
    { texte: `Bilan ${deLEleve(eleve)}`, titre: true },
    { texte: sousTitre },
    ...disciplines.flatMap(({ nom, positionnement, competences, appreciation }) =>
      partie(positionnement ? `${nom} : ${libelleDuPositionnement(positionnement).toLowerCase()}` : nom, [
        ...competences.map(
          ({ libelle, code, observation }) =>
            `• ${libelle} : ${[code && Resultats.lib(code).toLowerCase(), observation].filter(Boolean).join(" ; ")}`
        ),
        ...(appreciation ? [appreciation] : []),
      ])
    ),
    ...(generale ? partie("Appréciation générale", [generale]) : []),
  ];
}

/** Les appréciations de la classe : une ligne par élève, une colonne par texte ; une discipline où rien n'est écrit n'a pas de colonne.
 *  Rien si aucun texte n'est écrit. @param {string[]} listeEleves @param {number} numero @returns {string[][]} */
function tableauDesAppreciations(listeEleves, numero) {
  const texteDe = (/** @type {string} */ eleve, /** @type {string} */ cle) => {
      const appreciation = Resultats.appr(numero, eleve);
      return (cle === "g" ? appreciation?.generale : appreciation?.disciplines?.[cle])?.trim() || "";
    },
    colonnes = [
      { cle: "g", titre: "Appréciation générale" },
      ...Resultats.discsLsu(numero).map(discipline => ({ cle: discipline.k, titre: discipline.n })),
    ].filter(({ cle }) => listeEleves.some(eleve => texteDe(eleve, cle)));
  if (!colonnes.length) return [];
  return [
    ["Élève", ...colonnes.map(({ titre }) => titre)],
    ...listeEleves.map(eleve => [eleve, ...colonnes.map(({ cle }) => texteDe(eleve, cle))]),
  ];
}

export {
  deLEleve,
  nomDeLaPeriode,
  libelleDuPositionnement,
  bilanDeLEleve,
  bilanVide,
  lignesDuBilan,
  tableauDesAppreciations,
};

/* Résultats ↔ classeur Excel : ce que Glacis met dans chaque feuille du classeur. Une feuille par discipline (élèves ×
   compétences, cases avec les sigles réglés), une feuille « Appréciations » (élève × période du livret), une feuille
   « Compétences » et une feuille « Lisez-moi ».
   Couche : fonctions (resultats/). Emploie resultats-xlsx.js (les cases, les couleurs) et les banques programme-cp.js.
   Données : aucune : rend des feuilles à partir des résultats qu'on lui donne.
   Accroches : aucune ; resultats-excel.js en fait un fichier, resultats-excel-lecture.js reconnaît les feuilles à leur nom.
   Pourquoi ainsi : le contenu des feuilles ne dépend ni du dossier de la classe, ni du moment où on l'écrit. */
import { jourEntier } from "./observations.js";
import { nomDansLeClasseur, PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { ClasseurXlsx, melangeHex } from "./resultats-xlsx.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** @typedef {import("./resultats-xlsx.js").CodeXlsx} CodeXlsx */
/** @typedef {import("./resultats-xlsx.js").FeuilleXlsx} FeuilleXlsx */

/** Les feuilles du classeur qui ne sont pas celles d'une discipline. */
const FEUILLE_COMPETENCES = "Compétences",
  FEUILLE_AIDE = "Lisez-moi",
  FEUILLE_APPRECIATIONS = "Appréciations",
  FEUILLE_OBSERVATIONS = "Observations";
/** Ce qu'on mélange à la couleur d'un code pour en tirer, dans le classeur, le texte (foncé) et le fond (clair).
 *  @type {Readonly<Record<string, string>>} */
const COULEURS_MELANGE_EXCEL = Object.freeze({ assombrir: "#000000", eclaircir: "#ffffff" });

/** Les codes tels qu'ils s'affichent (sigles, couleurs réglées dans le rouage des Résultats).
 *  @param {ResultatsComplet} resultats @returns {CodeXlsx[]} */
function codesDuClasseur(resultats) {
  const reglages = resultats.reg();
  return ["A", "PA", "NA", "D", "Abs"]
    .filter(code => code !== "D" || reglages.avecD)
    .map(code => {
      const couleurReglee = reglages.couleurs?.[code],
        defaut = ClasseurXlsx.codes.find(codeXlsx => codeXlsx.sigle === code);
      return {
        code,
        sigle: resultats.sig(code, reglages),
        texte: couleurReglee
          ? melangeHex(couleurReglee, COULEURS_MELANGE_EXCEL.assombrir, 0.82)
          : /** @type {CodeXlsx} */ (defaut).texte,
        fond: couleurReglee
          ? melangeHex(couleurReglee, COULEURS_MELANGE_EXCEL.eclaircir, 0.16)
          : /** @type {CodeXlsx} */ (defaut).fond,
      };
    });
}
/** Une feuille par discipline qui a des compétences : élèves × compétences, cases avec les sigles réglés
 *  @param {ResultatsComplet} resultats
 *  @param {Donnees} donnees
 *  @param {string[]} listeEleves
 *  @returns {FeuilleXlsx[]}
 */
function feuillesDesDisciplines(resultats, donnees, listeEleves) {
  const feuilles = [];
  for (const discipline of RES_DISC) {
    const competences = donnees.competences.filter(competence => competence.disc === discipline.k);
    if (!competences.length) continue;
    const lignes = [
      [{ valeur: "Élève", style: 1 }, ...competences.map(competence => ({ valeur: competence.lib, style: 1 }))],
      [
        { valeur: "code (ne pas modifier)", style: 2 },
        ...competences.map(competence => ({ valeur: competence.id, style: 2 })),
      ],
      ...listeEleves.map(eleve => [
        { valeur: eleve, style: 4 },
        ...competences.map(competence => {
          const valeur = resultats.codeDe(competence.id, eleve);
          return { valeur: valeur ? resultats.sig(valeur) : "", style: 3 };
        }),
      ]),
    ];
    feuilles.push({
      nom: ClasseurXlsx.nomFeuille(nomDansLeClasseur(discipline)),
      lignes,
      largeurs: [22, ...competences.map(() => 15)],
      hauteurs: { 0: 75 },
      figer: [2, 1],
      valeurs:
        competences.length && listeEleves.length
          ? `B3:${ClasseurXlsx.colonne(competences.length)}${listeEleves.length + 2}`
          : "",
    });
  }
  return feuilles;
}
/** La feuille des appréciations : une ligne par élève et par période du livret
 *  @param {ResultatsComplet} resultats
 *  @param {Donnees} donnees
 *  @param {string[]} listeEleves
 *  @returns {FeuilleXlsx}
 */
function feuilleDesAppreciations(resultats, donnees, listeEleves) {
  /* appréciations : une ligne par élève et par période du livret, jusqu'à la période en cours */
  const { periodes } = resultats.decoupe(),
    nombreA = periodes.length,
    ecrites = periodes.map((_, rang) => donnees.appr?.[rang + 1] || {}),
    jusqu = Math.min(
      nombreA,
      Math.max(
        1,
        resultats.perLsuDe(resultats.periodeActuelle()),
        ...Object.keys(donnees.appr || {})
          .map(Number)
          .filter(cle => cle <= nombreA)
      )
    );
  const disciplines = RES_DISC.filter(
    discipline =>
      donnees.competences.some(competence => competence.disc === discipline.k) ||
      ecrites.some(periode =>
        Object.values(periode).some(appreciation => appreciation.disciplines?.[discipline.k]?.trim())
      )
  );
  const lignesA = [
    [
      { valeur: "Élève", style: 1 },
      { valeur: "Période", style: 1 },
      { valeur: "Appréciation générale", style: 1 },
      ...disciplines.map(discipline => ({ valeur: nomDansLeClasseur(discipline), style: 1 })),
    ],
  ];
  for (let i = 1; i <= jusqu; i++)
    listeEleves.forEach(eleve => {
      const appreciation = resultats.appr(i, eleve);
      lignesA.push([
        { valeur: eleve, style: 4 },
        { valeur: resultats.perNom(i), style: 3 },
        { valeur: appreciation?.generale || "", style: 5 },
        ...disciplines.map(discipline => ({ valeur: appreciation?.disciplines?.[discipline.k] || "", style: 5 })),
      ]);
    });
  return {
    nom: FEUILLE_APPRECIATIONS,
    lignes: lignesA,
    largeurs: [22, 9, 70, ...disciplines.map(() => 45)],
    figer: [1, 2],
  };
}
/** Les titres de la feuille « Compétences », dans l'ordre. */
const COLONNES_DES_COMPETENCES = [
  ...["Code", "Discipline", "Niveau", "Domaine", "Libellé", "Périodes", "Lien au programme", "Coefficient"],
];
/** La feuille des compétences : code, discipline, niveau, domaine, libellé, périodes, lien au programme, coefficient
 *  @param {ResultatsComplet} resultats
 *  @param {Donnees} donnees
 *  @returns {FeuilleXlsx}
 */
function feuilleDesCompetences(resultats, donnees) {
  return {
    nom: FEUILLE_COMPETENCES,
    largeurs: [11, 20, 8, 28, 44, 10, 70, 12],
    figer: [1, 0],
    lignes: [
      COLONNES_DES_COMPETENCES.map(titre => ({ valeur: titre, style: 1 })),
      ...donnees.competences.map(competence => {
        const programme = /** @type {Attendu | undefined} */ (competence.prog && PROG_PAR_ID[competence.prog]);
        return [
          { valeur: competence.id, style: 2 },
          { valeur: nomDansLeClasseur(resultats.discInfo(competence.disc)), style: 5 },
          { valeur: competence.niv || programme?.n || "", style: 5 },
          { valeur: competence.dom || "", style: 5 },
          { valeur: competence.lib, style: 5 },
          { valeur: (competence.per || []).join(", "), style: 5 },
          { valeur: programme ? `${programme.n} · ${programme.dom} : ${programme.titre}` : "", style: 5 },
          { valeur: +(/** @type {number} */ (competence.coef)) || 1, style: 3 },
        ];
      }),
    ],
  };
}
/** La feuille des observations (maternelle) et des séances (vie affective), à lire seulement : Glacis ne la relit pas. Rien s'il n'y en
 *  a pas. @param {ResultatsComplet} resultats @param {Donnees} donnees @param {string[]} listeEleves @returns {FeuilleXlsx[]} */
function feuilleDesObservations(resultats, donnees, listeEleves) {
  const lignes = donnees.competences.flatMap(({ id, disc, lib, seance }) => {
    const ligne = (/** @type {string} */ qui, /** @type {string} */ date, /** @type {string} */ texte) => [
      { valeur: qui, style: 4 },
      ...[nomDansLeClasseur(resultats.discInfo(disc)), lib, jourEntier(date), texte].map(valeur => ({
        valeur,
        style: 5,
      })),
    ];
    return [
      ...(seance ? [ligne("Toute la classe", seance, "Séance faite")] : []),
      ...listeEleves.flatMap(eleve => {
        const observation = resultats.observationDe(id, eleve);
        return observation ? [ligne(eleve, observation.date, observation.texte)] : [];
      }),
    ];
  });
  if (!lignes.length) return [];
  const titres = ["Élève", "Discipline", "Compétence", "Date", "Observation"].map(valeur => ({ valeur, style: 1 }));
  return [{ nom: FEUILLE_OBSERVATIONS, lignes: [titres, ...lignes], largeurs: [22, 22, 44, 18, 70], figer: [1, 1] }];
}
/** La feuille « Lisez-moi » : comment utiliser le classeur
 *  @param {ResultatsComplet} resultats
 *  @returns {FeuilleXlsx}
 */
function feuilleDAide(resultats) {
  const aide = [
    "Glacis · résultats de la classe",
    "",
    "Une feuille par discipline : une ligne par élève, une colonne par compétence.",
    `Codes : ${codesDuClasseur(resultats)
      .map(entree => `${entree.sigle} (${resultats.lib(/** @type {string} */ (entree.code)).toLowerCase()})`)
      .join(", ")}. Une case vide = pas encore évalué.`,
    "Glacis relit ce classeur quand vous revenez dans l'appli : enregistrez-le (format .xlsx) dans « Glacis/resultats ».",
    "Ajouter une compétence : écrivez son libellé en ligne 1 d'une colonne vide et laissez la ligne « code » vide.",
    "Ne modifiez pas les codes (ligne 2) ni les noms des élèves (colonne A) : ils servent à retrouver chaque case.",
    "Feuille « Compétences » : vous pouvez y changer le libellé, le domaine, les périodes (ex. 1, 2) et le coefficient.",
    "Feuille « Appréciations » : une ligne par élève et par période du livret ; 1 500 caractères au plus pour l'appréciation générale, 600 par discipline.",
    "Feuille « Observations » (maternelle, vie affective), s'il y en a : à lire seulement, elle se remplit dans Glacis.",
    "Saisissez soit dans Excel, soit dans Glacis, pas les deux en même temps : fermez le classeur avant de saisir dans l'appli.",
    "Une case vidée ici n'efface rien : ce que Glacis contient y revient. Pour effacer une note ou un texte, faites-le dans Glacis.",
    "La même case changée ici et dans Glacis : Glacis garde la sienne et range l'autre dans la feuille « À vérifier ». Effacez sa ligne une fois vérifiée.",
    "Deux ordinateurs : laissez la synchronisation finir avant d'ouvrir ce classeur sur l'autre.",
    "Glacis réécrit tout le classeur à chaque saisie : gardez vos calculs, vos commentaires et vos propres feuilles dans un autre fichier.",
    "La feuille masquée « Suivi Glacis » sert à Glacis pour voir ce que vous avez changé : laissez-la telle quelle.",
    "Ce classeur contient les noms des élèves : ne le diffusez pas.",
  ];
  return {
    nom: FEUILLE_AIDE,
    largeurs: [120],
    lignes: aide.map((ligne, i) => [i ? ligne : { valeur: ligne, style: 6 }]),
  };
}

export {
  FEUILLE_COMPETENCES,
  FEUILLE_AIDE,
  FEUILLE_APPRECIATIONS,
  codesDuClasseur,
  feuillesDesDisciplines,
  feuilleDesAppreciations,
  COLONNES_DES_COMPETENCES,
  feuilleDesCompetences,
  feuilleDesObservations,
  feuilleDAide,
};

// couvre: coeur/page.js coeur/temps.js coeur/noms-des-formats.js coeur/empreinte.js coeur/conversion-noms.js
/* Conversion des noms abrégés de plus de deux lettres : une donnée écrite avec les anciens noms (« ress », « cur »,
   « nbPer »…) est relue avec les noms entiers de la vraie table (coeur/noms-des-formats.js) ; idempotente, et sans
   toucher ce que la forme ne désigne pas. Les anciennes données s'écrivent ici comme dans leur fichier, en texte JSON :
   leurs noms abrégés ne sont pas ceux du code. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ConversionNoms } from "../../src/coeur/conversion-noms.js";

const ancienne = texte => JSON.parse(texte);
const convertir = (source, valeur) => ConversionNoms.convertir(source, valeur);
/** Vérifie une conversion (ancien texte JSON → nouvelle donnée), puis son idempotence. */
function verifierConversion(source, avant, apres, message) {
  const { valeur, change } = convertir(source, ancienne(avant));
  vrai(change, message + " : quelque chose a changé");
  const { versionDesNoms, ...sansMarque } = valeur;
  vrai(/^\d{4}-\d{2}-\d{2}$/.test(versionDesNoms), message + " : la marque de version");
  egal(sansMarque, apres, message);
  const encore = convertir(source, valeur);
  egal([encore.change, encore.valeur], [false, valeur], message + " : idempotente");
}

bloc("emploi du temps, journées préparées et fichier du jour : documents joints, niveaux, activité en cours", () => {
  const ancienCreneau = `{"id": "c1", "titre": "Lecture", "ress": [{"type": "doc", "nom": "a.pdf"}],
      "niv": {"CE1": {"titre": "Lecture CE1"}}}`,
    nouveauCreneau = {
      id: "c1",
      titre: "Lecture",
      ressources: [{ type: "doc", nom: "a.pdf" }],
      variantesParNiveau: { CE1: { titre: "Lecture CE1" } },
    };
  verifierConversion(
    "dossier:edt",
    `{"jours": {"lundi": [${ancienCreneau}]}, "variantes": [{"creneaux": [${ancienCreneau}]}]}`,
    { jours: { lundi: [nouveauCreneau] }, variantes: [{ creneaux: [nouveauCreneau] }] },
    "emploi du temps"
  );
  verifierConversion(
    "dossier:cj",
    `{"jours": {"2026-11-09": {"plan": [${ancienCreneau}]}}}`,
    { jours: { "2026-11-09": { plan: [nouveauCreneau] } } },
    "journée préparée"
  );
  verifierConversion(
    "dossier:jour",
    `{"deroule": {"cur": {"i": 2, "titre": "Lecture"}, "journal": []}}`,
    { deroule: { enCours: { i: 2, titre: "Lecture" }, journal: [] } },
    "fichier du jour"
  );
});

bloc("Atelier : numéro de consigne, tableau, numération, résultat d'une opération (selon le type)", () => {
  verifierConversion(
    "dossier:atelier",
    `{"fiches": [{"pages": [{"elements": [
      {"type": "consigne", "texte": "Lis.", "num": 1},
      {"type": "tableau", "lignes": 2, "cols": 3, "col1": 1.5},
      {"type": "numeration", "cols": "cdu", "lignes": 2},
      {"type": "operation", "res": true}]}]}]}`,
    {
      fiches: [
        {
          pages: [
            {
              elements: [
                { type: "consigne", texte: "Lis.", numero: 1 },
                { type: "tableau", lignes: 2, colonnes: 3, largeurPremiereColonne: 1.5 },
                { type: "numeration", rangs: "cdu", lignes: 2 },
                { type: "operation", avecResultat: true },
              ],
            },
          ],
        },
      ],
    },
    "fiches"
  );
});

bloc("tableaux : texte des éléments posés, réglages des opérations (réglages et séance)", () => {
  verifierConversion(
    "dossier:prefs",
    `{"tableau": {"blanc": {"elements": [{"kind": "etiquette", "txt": "le chat"}]},
      "ops": {"sel": 1, "dec": 2, "explic": true, "illus": false, "prec": 1, "liste": [{"prec": 2, "illus": true}]}}}`,
    {
      tableau: {
        blanc: { elements: [{ kind: "etiquette", texte: "le chat" }] },
        ops: {
          operationChoisie: 1,
          decimales: 2,
          avecExplication: true,
          avecIllustration: false,
          decimalesDuQuotient: 1,
          liste: [{ decimalesDuQuotient: 2, avecIllustration: true }],
        },
      },
    },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-tableau",
    `{"type": "lignes", "prefs": {"lignesEl": {"elements": [{"kind": "bulle", "txt": "dort"}]}}}`,
    { type: "lignes", prefs: { lignesEl: { elements: [{ kind: "bulle", texte: "dort" }] } } },
    "séance"
  );
});

bloc("rituels : sources des nombres et représentations du Flash (réglages, progression, séance)", () => {
  verifierConversion(
    "dossier:prefs",
    `{"rituels": {"nbSource": "choisi", "nbChoisi": "27", "flSource": "auto", "flChoisi": "", "flash": {"reps": ["de"]},
      "progressionReglages": {"CP|2": {"nbSource": "jours", "flash": {"reps": ["doigts"]}}},
      "progressionAvant": {"nbChoisi": "5", "flash": {"reps": ["boite"]}}}}`,
    {
      rituels: {
        sourceDuNombre: "choisi",
        nombreChoisi: "27",
        sourceDeLaFleur: "auto",
        nombreChoisiPourLaFleur: "",
        flash: { representations: ["de"] },
        progressionReglages: { "CP|2": { sourceDuNombre: "jours", flash: { representations: ["doigts"] } } },
        progressionAvant: { nombreChoisi: "5", flash: { representations: ["boite"] } },
      },
    },
    "réglages"
  );
  verifierConversion(
    "fichier:seance-rituels",
    `{"reglages": {"nbSource": "auto", "flash": {"min": 0, "max": 10, "reps": ["de"]}}}`,
    { reglages: { sourceDuNombre: "auto", flash: { min: 0, max: 10, representations: ["de"] } } },
    "séance"
  );
});

bloc("structure de l'école et livret scolaire", () => {
  verifierConversion(
    "dossier:structure",
    `{"scenarios": [{"niveaux": [], "classes": [], "gen": {"n": 3, "nbVoulus": {"CP-CE1": 2}}}]}`,
    { scenarios: [{ niveaux: [], classes: [], generation: { n: 3, classesVoulues: { "CP-CE1": 2 } } }] },
    "structure"
  );
  verifierConversion(
    "dossier:resultats",
    `{"lsu": {"nbPer": 3, "dir": {"nom": "Durand"}, "ens": {"nom": "Martin"}}}`,
    { lsu: { nombrePeriodes: 3, direction: { nom: "Durand" }, enseignant: { nom: "Martin" } } },
    "livret"
  );
});

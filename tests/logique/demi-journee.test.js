// couvre: journee/demi-journee.js
/* Le widget Journée : ce qui se passe au même moment sur la même rangée, une colonne par niveau ; le matin et l'après-midi,
   et celle des deux qu'on montre. Des journées fictives de CP, puis de CP-CE1, un jeudi. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT, dateDuTexte } from "../../src/calendrier/calendrier.js";
import { demiJourneeDuMoment, demiJournees, rangeesDuJour } from "../../src/journee/demi-journee.js";

const JEUDI = dateDuTexte("2026-11-05");

/** Une activité : titre, heures, puis ce qui change (niveau, type). */
const activite = (titre, debut, fin, reste = {}) => ({ id: titre, titre, debut, fin, type: "francais", ...reste });
const PAUSE = { type: "pause" };

/** Une classe avec ces niveaux et ce jeudi. @param {string[]} niveaux @param {object[]} jeudi */
function classe(niveaux, jeudi) {
  const memoire = {
    cal: structuredClone(CAL_DEFAUT),
    prefs: {},
    eleves: { liste: ["Alice", "Bruno"], niveaux },
    edt: { jours: { jeudi } },
  };
  Store.retablir({ dir: null, connus: {}, memoire });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  return rangeesDuJour(JEUDI);
}
/** Les titres d'une rangée, colonne par colonne. */
const titres = ({ colonnes }) => colonnes.map(colonne => colonne.map(({ titre }) => titre).join(" + "));

const JOURNEE = [
  activite("Lecture", "08:30", "09:30"),
  activite("Récréation", "09:30", "09:45", PAUSE),
  activite("Calcul", "09:45", "11:45"),
  activite("Pause de midi", "11:45", "13:30", PAUSE),
  activite("Sciences", "13:30", "16:30"),
];

bloc("un niveau : une rangée par créneau, une seule colonne", () => {
  const rangees = classe(["CP"], JOURNEE);
  egal(rangees.map(titres).flat(), ["Lecture", "Récréation", "Calcul", "Pause de midi", "Sciences"]);
  vrai(rangees.every(({ commune }) => commune));
  egal(
    rangees.map(({ pause }) => pause),
    [false, true, false, true, false]
  );
});

bloc("la pause de midi ferme le matin ; sans elle, on coupe à midi", () => {
  const { matin, apresMidi } = demiJournees(classe(["CP"], JOURNEE));
  egal([matin.length, apresMidi.length], [4, 1]);
  const sansPause = demiJournees(
    classe(["CP"], [activite("Lecture", "08:30", "11:30"), activite("Sciences", "13:30", "16:30")])
  );
  egal([sansPause.matin.length, sansPause.apresMidi.length], [1, 1]);
  const matinSeul = demiJournees(classe(["CP"], JOURNEE.slice(0, 3)));
  egal([matinSeul.matin.length, matinSeul.apresMidi.length], [3, 0]);
});

bloc("la demi-journée montrée : celle de l'activité en cours, sinon celle de l'heure", () => {
  const demis = demiJournees(classe(["CP"], JOURNEE));
  egal(
    demiJourneeDuMoment(demis, { rangEnCours: 2, minutes: 13 * 60 }),
    "matin",
    "en retard : l'activité en cours décide"
  );
  egal(demiJourneeDuMoment(demis, { rangEnCours: 3, minutes: 12 * 60 }), "matin", "début de la pause de midi");
  egal(demiJourneeDuMoment(demis, { rangEnCours: 3, minutes: 13 * 60 }), "apresMidi", "la pause de midi se termine");
  egal(demiJourneeDuMoment(demis, { rangEnCours: 4, minutes: 14 * 60 }), "apresMidi");
  egal(demiJourneeDuMoment(demis, { minutes: 17 * 60 }), "apresMidi", "journée finie");
  egal(demiJourneeDuMoment(demis), "matin", "un autre jour");
  egal(demiJourneeDuMoment({ matin: [], apresMidi: demis.apresMidi }), "apresMidi", "rien le matin");
});

bloc("deux niveaux : une colonne chacun, et une seule quand ils font la même chose", () => {
  const rangees = classe(
    ["CP", "CE1"],
    [
      activite("Accueil", "08:30", "09:00"),
      activite("Écriture", "09:00", "09:40", { niveau: "CP" }),
      activite("Dictée", "09:00", "09:20", { niveau: "CE1" }),
      activite("Copie", "09:20", "09:40", { niveau: "CE1" }),
      activite("Récréation", "09:40", "10:00", PAUSE),
    ]
  );
  egal(rangees.map(titres), [["Accueil"], ["Écriture", "Dictée et Copie"], ["Récréation"]]);
  egal(
    rangees.map(({ commune }) => commune),
    [true, false, true]
  );
  egal([rangees[1].debut, rangees[1].fin], ["09:00", "09:40"]);
});

bloc("une activité d'un niveau qui dure plus que celle de l'autre réunit les rangées qu'elle touche", () => {
  const rangees = classe(
    ["CP", "CE1"],
    [
      activite("Lecture", "09:00", "09:30", { niveau: "CP" }),
      activite("Écriture", "09:30", "10:00", { niveau: "CP" }),
      activite("Rédaction", "09:00", "10:00", { niveau: "CE1" }),
      activite("Chant", "10:00", "10:20"),
    ]
  );
  egal(rangees.map(titres), [["Lecture + Écriture", "Rédaction"], ["Chant"]]);
  egal([rangees[0].debut, rangees[0].fin], ["09:00", "10:00"]);
});

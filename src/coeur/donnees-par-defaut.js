/* Données par défaut : la liste des élèves de la construction (ELEVES_DEFAUT) et l'emploi du temps de départ
   (EDT_DEFAUT : une semaine type de CP, quatre jours).
   Couche : socle (coeur/), données. Emploie construction.js ; employé par le stockage et la classe de démonstration.
   Données : aucune lue ni écrite : des valeurs de départ.
   Accroches : aucune.
   Pourquoi ainsi : les créneaux communs (edtAccueil, edtMidi…) sont au premier niveau, sans fonction enveloppante. */
import { CONSTRUCTION } from "./construction.js";

/** Les élèves de départ : la liste et les élèves hors tirage de la construction (config/classe.local.json, jamais dans le dépôt). */
const ELEVES_DEFAUT = { liste: CONSTRUCTION.eleves, horsTirage: CONSTRUCTION.horsTirage }; // la liste vient de config/classe.local.json (jamais dans le dépôt), par coeur/construction.js

/** Un créneau de l'emploi du temps de départ. Types : rituel, francais, maths, eps, anglais, musique, arts, emc,
 *  pause, et les deux matières des programmes de 2026 (journee/matieres-des-programmes.js). Le pictogramme se déduit du titre (journee/pictogramme-du-creneau.js).
 *  Le détail reste vide : seul le nom de la matière est donné, chacun écrit le sien sans être influencé.
 *  @param {string} debut @param {string} fin @param {string} titre @param {string} type */
function creneauModele(debut, fin, titre, type) {
  return { debut, fin, titre, type, detail: "" };
}
const edtAccueil = creneauModele("08:30", "08:45", "Accueil et rituels", "rituel");
const edtRitMaths = creneauModele("08:45", "09:00", "Calcul mental", "maths");
const edtRecre1 = creneauModele("10:10", "10:30", "Récréation", "pause");
const edtMaths1 = creneauModele("10:30", "11:00", "Maths", "maths");
const edtDictee = creneauModele("11:00", "11:15", "Dictée", "francais");
const edtMidi = creneauModele("11:45", "13:45", "Pause de midi", "pause");
const edtRecre2 = creneauModele("15:30", "15:40", "Récréation", "pause");
const edtMaths2 = creneauModele("15:40", "16:05", "Maths", "maths");
const edtBilan = creneauModele("16:20", "16:30", "Bilan de la journée", "rituel");
const edtCode = creneauModele("09:00", "09:40", "Lecture", "francais");
const edtEcrit = creneauModele("09:40", "10:10", "Écriture", "francais");
/** L'emploi du temps de départ : une semaine type de CP sur quatre jours (jours → créneaux). */
const EDT_DEFAUT = {
  version: 1,
  jours: {
    lundi: [
      edtAccueil,
      edtRitMaths,
      edtCode,
      edtEcrit,
      edtRecre1,
      edtMaths1,
      edtDictee,
      creneauModele("11:15", "11:45", "Compréhension", "francais"),
      edtMidi,
      creneauModele("13:45", "14:00", "Anglais en mouvement", "anglais"),
      creneauModele("14:00", "14:45", "EPS", "eps"),
      creneauModele("14:45", "15:30", "Arts plastiques", "arts"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Lecture offerte", "francais"),
      edtBilan,
    ],
    mardi: [
      edtAccueil,
      edtRitMaths,
      edtCode,
      edtEcrit,
      edtRecre1,
      edtMaths1,
      edtDictee,
      creneauModele("11:15", "11:45", "Grammaire et orthographe", "francais"),
      edtMidi,
      creneauModele("13:45", "14:00", "Danses et rythmes", "musique"),
      creneauModele("14:00", "14:45", "EPS", "eps"),
      creneauModele("14:45", "15:10", "Espace et temps", "x-histoire-et-geographie"),
      creneauModele("15:10", "15:30", "Anglais", "anglais"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Rappel de récit", "francais"),
      edtBilan,
    ],
    jeudi: [
      edtAccueil,
      edtRitMaths,
      edtCode,
      edtEcrit,
      edtRecre1,
      edtMaths1,
      edtDictee,
      creneauModele("11:15", "11:45", "Production d'écrits", "francais"),
      edtMidi,
      creneauModele("13:45", "14:00", "Anglais en mouvement", "anglais"),
      creneauModele("14:00", "14:45", "EPS", "eps"),
      creneauModele("14:45", "15:30", "Sciences", "x-sciences-et-technologie"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Poésie", "francais"),
      edtBilan,
    ],
    vendredi: [
      edtAccueil,
      edtRitMaths,
      edtCode,
      edtEcrit,
      edtRecre1,
      edtMaths1,
      edtDictee,
      creneauModele("11:15", "11:45", "Vocabulaire", "francais"),
      edtMidi,
      creneauModele("13:45", "14:00", "Rondes et danses", "musique"),
      creneauModele("14:00", "14:25", "Anglais", "anglais"),
      creneauModele("14:25", "14:45", "Musique", "musique"),
      creneauModele("14:45", "15:30", "EPS", "eps"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:30", "Conseil d'élèves", "emc"),
    ],
  },
};

export { ELEVES_DEFAUT, EDT_DEFAUT };

/* Données par défaut : la liste des élèves de la construction (ELEVES_DEFAUT) et l'emploi du temps de départ
   (EDT_DEFAUT : une semaine type de CP, quatre jours).
   Couche : socle (coeur/), données. Emploie construction.js ; employé par le stockage et la classe de démonstration.
   Données : aucune lue ni écrite : des valeurs de départ.
   Accroches : aucune.
   Pourquoi ainsi : les créneaux communs (edtAccueil, edtMidi…) sont au premier niveau, sans fonction enveloppante. */
import { CONSTRUCTION } from "./construction.js";

/** Les élèves de départ : la liste et les élèves hors tirage de la construction (config/classe.local.json, jamais dans le dépôt). */
const ELEVES_DEFAUT = { liste: CONSTRUCTION.eleves, horsTirage: CONSTRUCTION.horsTirage }; // la liste vient de config/classe.local.json (jamais dans le dépôt), par coeur/construction.js

/** Un créneau de l'emploi du temps de départ. Types : rituel, francais, maths, eps, anglais, musique, arts, qlm, emc,
 *  pause ; icone : un des pictogrammes ci-dessus.
 *  Le détail reste vide : seul le nom de la matière est donné, chacun écrit le sien sans être influencé.
 *  @param {string} debut @param {string} fin @param {string} titre @param {string} type @param {string} icone */
function creneauModele(debut, fin, titre, type, icone) {
  return { debut, fin, titre, type, icone, detail: "" };
}
const edtAccueil = creneauModele("08:30", "08:45", "Accueil et rituels", "rituel", "calendrier");
const edtRitMaths = creneauModele("08:45", "09:00", "Calcul mental", "maths", "nombres");
const edtRecre1 = creneauModele("10:10", "10:30", "Récréation", "pause", "soleil");
const edtMaths1 = creneauModele("10:30", "11:00", "Maths", "maths", "nombres");
const edtDictee = creneauModele("11:00", "11:15", "Dictée", "francais", "ardoise");
const edtMidi = creneauModele("11:45", "13:45", "Pause de midi", "pause", "repas");
const edtRecre2 = creneauModele("15:30", "15:40", "Récréation", "pause", "soleil");
const edtMaths2 = creneauModele("15:40", "16:05", "Maths", "maths", "nombres");
const edtBilan = creneauModele("16:20", "16:30", "Bilan de la journée", "rituel", "etoile");
const edtCode = creneauModele("09:00", "09:40", "Lecture", "francais", "livre");
const edtEcrit = creneauModele("09:40", "10:10", "Écriture", "francais", "crayon");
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
      creneauModele("11:15", "11:45", "Compréhension", "francais", "livre"),
      edtMidi,
      creneauModele("13:45", "14:00", "Anglais en mouvement", "anglais", "bulle"),
      creneauModele("14:00", "14:45", "EPS", "eps", "ballon"),
      creneauModele("14:45", "15:30", "Arts plastiques", "arts", "palette"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Lecture offerte", "francais", "livre"),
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
      creneauModele("11:15", "11:45", "Grammaire et orthographe", "francais", "crayon"),
      edtMidi,
      creneauModele("13:45", "14:00", "Danses et rythmes", "musique", "note"),
      creneauModele("14:00", "14:45", "EPS", "eps", "ballon"),
      creneauModele("14:45", "15:10", "Espace et temps", "qlm", "globe"),
      creneauModele("15:10", "15:30", "Anglais", "anglais", "bulle"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Rappel de récit", "francais", "livre"),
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
      creneauModele("11:15", "11:45", "Production d'écrits", "francais", "crayon"),
      edtMidi,
      creneauModele("13:45", "14:00", "Anglais en mouvement", "anglais", "bulle"),
      creneauModele("14:00", "14:45", "EPS", "eps", "ballon"),
      creneauModele("14:45", "15:30", "Sciences", "qlm", "loupe"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:20", "Poésie", "francais", "livre"),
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
      creneauModele("11:15", "11:45", "Vocabulaire", "francais", "livre"),
      edtMidi,
      creneauModele("13:45", "14:00", "Rondes et danses", "musique", "note"),
      creneauModele("14:00", "14:25", "Anglais", "anglais", "bulle"),
      creneauModele("14:25", "14:45", "Musique", "musique", "note"),
      creneauModele("14:45", "15:30", "EPS", "eps", "ballon"),
      edtRecre2,
      edtMaths2,
      creneauModele("16:05", "16:30", "Conseil d'élèves", "emc", "coeur"),
    ],
  },
};

export { ELEVES_DEFAUT, EDT_DEFAUT };

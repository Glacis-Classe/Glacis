// couvre: journee/lecture-seance.js journee/etapes-cochees.js
/* Lire une séance du cahier journal (objectif, étapes, texte autour), son matériel, et suivre ses étapes cochées : ce qui
   est en cours, ce qui reste. Séances fictives ; l'écran est vérifié dans le navigateur (journee_etapes). */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { lireMateriel, lireSeance } from "../../src/journee/lecture-seance.js";
import {
  basculerEtape,
  cleDesEtapes,
  etapeEnCours,
  etapesCochees,
  etapesRestantes,
  phraseDesEtapesRestantes,
} from "../../src/journee/etapes-cochees.js";

const etape = (titre, minutes = 0, detail = "") => ({ titre, detail, minutes });

bloc("séance : objectif, étapes numérotées, durées et détails", () => {
  const seance = lireSeance(
    "Objectif : lire le son ou\n1. Rappel (5 min) : cartes sons\n2. Lecture au tableau (env. 10 min.)\n3) Dictée : trois mots\nRéussite : deux mots sur trois"
  );
  egal(seance.objectif, "lire le son ou");
  egal(seance.etapes, [
    etape("Rappel", 5, "cartes sons"),
    etape("Lecture au tableau", 10),
    etape("Dictée", 0, "trois mots"),
  ]);
  egal([seance.avant, seance.apres], [[], ["Réussite : deux mots sur trois"]]);
});

bloc("séance écrite sur une seule ligne : « · » sépare les étapes, pas le reste", () => {
  const seance = lireSeance("Réviser les doubles. Objectif : aller vite · 1. Jeu (5 min) : dés · cartes · 2. Fichier");
  egal(seance.avant, ["Réviser les doubles."]);
  egal(seance.objectif, "aller vite");
  egal(seance.etapes, [etape("Jeu", 5, "dés · cartes"), etape("Fichier")]);
});

bloc("séance : une ligne sans numéro reste à sa place, rien ne se perd", () => {
  const seance = lireSeance("Salle de motricité\n1. Échauffement\ncourir, sauter\n2. Jeu\nRanger");
  egal(seance.avant, ["Salle de motricité"]);
  egal(seance.etapes, [etape("Échauffement", 0, "courir, sauter"), etape("Jeu")]);
  egal(seance.apres, ["Ranger"]);
  egal(lireSeance("12 cahiers · la règle").avant, ["12 cahiers", "la règle"], "sans numéro : tel quel");
  egal(lireSeance("2. Suite\n5. Fin").etapes, [], "les étapes se comptent à partir de 1");
  egal(lireSeance(null), { objectif: "", avant: [], etapes: [], apres: [] });
});

bloc("séance : la suite reportée d'un autre jour passe avant les étapes du jour", () => {
  const seance = lireSeance("↪ Suite de jeudi 5 : le fichier · puis : 1. Rappel · 2. Dictée");
  egal(seance.avant, ["↪ Suite de jeudi 5 : le fichier"]);
  egal(
    seance.etapes.map(uneEtape => uneEtape.titre),
    ["Rappel", "Dictée"]
  );
});

bloc("matériel : ce qu'il faut sortir, les documents, les outils de Glacis", () => {
  egal(
    lireMateriel("Ardoises · feutres\nDocuments : S12, Lect - Rév\nOutils Glacis : Horloge (heures, demi-heures), Dés"),
    {
      materiel: ["Ardoises", "feutres"],
      documents: ["S12", "Lect - Rév"],
      outils: ["Horloge (heures, demi-heures)", "Dés"],
    }
  );
  egal(lireMateriel(undefined), { materiel: [], documents: [], outils: [] });
});

bloc("étapes cochées : rangées par activité, et par niveau quand il a un travail à part", () => {
  const suivi = {},
    lecture = cleDesEtapes({ id: "lecture" }, 2);
  egal([lecture, cleDesEtapes({}, 2), cleDesEtapes({ id: "lecture" }, 2, "CE1")], ["lecture", "2", "lecture/CE1"]);
  basculerEtape(suivi, lecture, 1);
  basculerEtape(suivi, lecture, 0);
  egal(etapesCochees(suivi, lecture), [0, 1]);
  basculerEtape(suivi, lecture, 1);
  basculerEtape(suivi, lecture, 0);
  egal([suivi, etapesCochees(suivi, lecture), etapesCochees(null, lecture)], [{ etapes: {} }, [], []]);
});

bloc("étape en cours : la première non cochée, sinon celle de l'horaire", () => {
  const etapes = [etape("Rappel", 5), etape("Lecture", 10), etape("Dictée", 5)];
  egal(
    [0, 5, 14, 40].map(ecoule => etapeEnCours(etapes, [], ecoule)),
    [0, 1, 1, 2]
  );
  egal([etapeEnCours(etapes, [0, 2], 40), etapeEnCours(etapes, [0, 1, 2], 3)], [1, -1]);
  egal(etapeEnCours([etape("Rappel", 5), etape("Jeu"), etape("Dictée", 5)], [], 30), 1, "sans durée : on s'y arrête");
  egal([etapeEnCours([], [], 3), etapeEnCours(etapes, [7], 6)], [-1, 1], "coche d'une étape retirée : oubliée");
});

bloc("étapes qui restent, une fois la séance commencée", () => {
  const etapes = [etape("Rappel"), etape("Lecture"), etape("Dictée")];
  egal(etapesRestantes(etapes, []), [], "rien de coché : on ne sait pas");
  egal(phraseDesEtapesRestantes(etapesRestantes(etapes, [0])), "Il reste les étapes 2 et 3");
  egal(phraseDesEtapesRestantes(etapesRestantes(etapes, [0, 1])), "Il reste l'étape 3");
  egal(phraseDesEtapesRestantes(etapesRestantes(etapes, [0, 1, 2])), "");
});

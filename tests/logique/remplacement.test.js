// couvre: coeur/travail-remplacant.js eleves/prenoms-cites.js remplacant/compte-rendu.js remplacant/arrivee.js journee/cahier-journal.js
/* Le travail du remplaçant : son programme rangé à côté de celui de l'enseignant, les jours à revoir, le mot de relais, le
   compte rendu d'une journée, les repères de l'arrivée et les prénoms signalés dans un texte. Le jour est celui du poste,
   les élèves sont fictifs ; les écrans restent vérifiés dans le navigateur (remplacant_*). */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import "../../src/calendrier/calendrier-vue.js"; // redessiné après chaque changement de plan
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { maintenant, texteDeLaDate } from "../../src/coeur/temps.js";
import { TravailRemplacant } from "../../src/coeur/travail-remplacant.js";
import { prenomsCites } from "../../src/eleves/prenoms-cites.js";
import { CahierJournal } from "../../src/journee/cahier-journal.js";
import "../../src/journee/deroule.js";
import { assurerIdsCreneaux, creneaux, EdtDonnees } from "../../src/journee/edt-modele.js";
import { Annuler } from "../../src/preparer/annuler.js";
import { reperes } from "../../src/remplacant/arrivee.js";
import { activitesTenues, changementsDuProgramme, pastillesDesStatuts } from "../../src/remplacant/compte-rendu.js";

EdtDonnees.declarerHistorique(Annuler); // comme preparer/ma-journee.js dans la page
const DATE = maintenant(),
  AUJOURD_HUI = texteDeLaDate(DATE);
/** Un créneau : identifiant, titre, heures, matière. */
const creneau = (id, titre, debut, fin, type = "francais", reste = {}) => ({ id, titre, debut, fin, type, ...reste });
const PLAN = [
  creneau("lecture", "Lecture", "08:30", "09:30", "francais", { contenu: "Page 24" }),
  creneau("calcul", "Calcul", "09:30", "10:15", "maths"),
  creneau("recreation", "Récréation", "10:15", "10:30", "pause"),
  creneau("dictee", "Dictée", "10:30", "11:30"),
];
/** Une classe dont l'enseignant a préparé aujourd'hui ; en remplacement ou non. @param {boolean} [enRemplacement] */
function classe(enRemplacement = true) {
  ModeRemplacant.noter(false);
  localStorage.clear();
  Store.refusDit = 0;
  Store.retablir({
    dir: null,
    connus: {},
    fermees: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Zoé", "Jean-Baptiste", "Rose"] },
      edt: { jours: {} },
      fiches: { fiches: [] },
      ["jour:" + AUJOURD_HUI]: { date: AUJOURD_HUI, absents: [] },
    },
  });
  Store.memoire.cj = { jours: { [AUJOURD_HUI]: { plan: structuredClone(PLAN) } }, imports: {}, bilans: {} };
  ModeRemplacant.noter(enRemplacement);
}
const titresDuJour = () => creneaux(DATE).map(activite => activite.titre);
/** Le remplaçant enregistre ce plan pour aujourd'hui. */
const changer = plan => CahierJournal.enregistrerPlan(DATE, structuredClone(plan), true);

bloc("programme : celui du remplaçant se range à part et passe devant, celui de l'enseignant ne bouge pas", () => {
  classe();
  const change = [PLAN[0], PLAN[1], PLAN[2], creneau("chant", "Chant", "10:30", "11:30", "arts")];
  changer(change);
  egal(titresDuJour(), ["Lecture", "Calcul", "Récréation", "Chant"], "à l'écran, le programme changé");
  egal(Store.memoire.cj.jours[AUJOURD_HUI].plan, PLAN, "le cahier journal de l'enseignant est intact");
  egal(TravailRemplacant.aRevoir(), [AUJOURD_HUI], "l'enseignant le verra à son retour");
  egal(changementsDuProgramme(PLAN, creneaux(DATE)), { ajoutees: ["Chant"], retirees: ["Dictée"], changees: [] });
  changer(PLAN);
  egal(TravailRemplacant.programme(AUJOURD_HUI), null, "redevenu celui de l'enseignant : rien à garder");
  ModeRemplacant.noter(false);
});

bloc("programme : au retour, la journée que l'enseignant enregistre prend la place de celle du remplaçant", () => {
  classe();
  changer([PLAN[0]]);
  ModeRemplacant.noter(false);
  egal(titresDuJour(), ["Lecture"], "jusqu'à son choix, l'enseignant voit la journée qui a eu lieu");
  changer([PLAN[0], PLAN[1]]);
  egal(Store.memoire.cj.jours[AUJOURD_HUI].plan.length, 2);
  egal(TravailRemplacant.programme(AUJOURD_HUI), null);
});

bloc(
  "programme : au retour, rien d'automatique ne retire la journée du remplaçant avant le choix de l'enseignant",
  () => {
    classe();
    changer([PLAN[0]]);
    ModeRemplacant.noter(false);
    const nouveau = [creneau("sortie", "Sortie", "08:30", "11:30", "eps")];
    // un cahier journal Word relu tout seul change le programme de l'enseignant, pas la journée qui a eu lieu
    const lus = { [AUJOURD_HUI]: { plan: structuredClone(nouveau), complet: true } };
    CahierJournal.enregistrerJours(lus, "Cahier journal : semaine.docx", { enseignant: true });
    egal(Store.memoire.cj.jours[AUJOURD_HUI].plan[0].titre, "Sortie", "le programme de l'enseignant suit son cahier");
    egal(titresDuJour(), ["Lecture"], "la journée du remplaçant reste montrée");
    // une journée remise dans l'ordre des heures, des identifiants complétés : le rangement de Glacis, pas un choix
    const sansOrdre = structuredClone([PLAN[1], PLAN[0]]);
    sansOrdre.forEach(activite => delete activite.id);
    Store.memoire.cj.jours[AUJOURD_HUI] = { plan: sansOrdre };
    egal(CahierJournal.reordonner(), 1);
    egal(titresDuJour(), ["Lecture"], "après la remise en ordre");
    Store.memoire.cj.jours[AUJOURD_HUI] = { plan: structuredClone(sansOrdre) };
    egal(assurerIdsCreneaux(), 1);
    egal(titresDuJour(), ["Lecture"], "après les identifiants complétés");
    egal(TravailRemplacant.aRevoir(), [AUJOURD_HUI], "toujours à revoir");
  }
);

bloc("travail : un jour noté une fois, seulement en remplacement ; « Tout est vu » le retire", () => {
  classe(false);
  TravailRemplacant.noterLeJour("2026-11-10");
  egal(TravailRemplacant.aRevoir(), [], "l'enseignant lui-même n'est pas un remplaçant");
  ModeRemplacant.noter(true);
  ["2026-11-12", "2026-11-10", "2026-11-12"].forEach(jour => TravailRemplacant.noterLeJour(jour));
  TravailRemplacant.ecrireRelais("  Le vidéoprojecteur met une minute à s'allumer. ");
  egal(TravailRemplacant.aRevoir(), ["2026-11-10", "2026-11-12"]);
  egal(TravailRemplacant.lire().relais, { texte: "Le vidéoprojecteur met une minute à s'allumer.", jour: AUJOURD_HUI });
  TravailRemplacant.ecrireRelais("  ");
  egal(TravailRemplacant.lire().relais, null, "un mot vidé se retire");
  ModeRemplacant.noter(false);
  TravailRemplacant.toutEstVu();
  egal(TravailRemplacant.aRevoir(), []);
});

bloc("compte rendu : chaque activité et son statut, sans la récréation ; une pastille par statut employé", () => {
  classe();
  const journal = [
    { i: 0, id: "lecture", titre: "Lecture", statut: "fait" },
    { i: 1, id: "calcul", titre: "Calcul", statut: "partiel", noteRemplacant: "jusqu'à l'exercice 3" },
  ];
  const activites = activitesTenues(DATE, { deroule: { journal } });
  egal(
    activites.map(({ creneau: { titre }, rang, entree }) => [titre, rang, entree?.statut]),
    [
      ["Lecture", 0, "fait"],
      ["Calcul", 1, "partiel"],
      ["Dictée", 3, undefined],
    ]
  );
  egal(pastillesDesStatuts(activites).length, 2, "faite et en partie, rien pour les autres");
  egal(activitesTenues(DATE, null).filter(({ entree }) => entree).length, 0, "un jour sans bilan");
  ModeRemplacant.noter(false);
});

bloc("changements du programme : une activité renommée ou déplacée est « changée », pas retirée puis ajoutée", () => {
  const apres = [{ ...PLAN[0], titre: "Lecture à deux" }, { ...PLAN[1], debut: "09:45" }, PLAN[2], PLAN[3]];
  egal(changementsDuProgramme(PLAN, apres), { ajoutees: [], retirees: [], changees: ["Lecture à deux", "Calcul"] });
  egal(changementsDuProgramme(PLAN, PLAN), { ajoutees: [], retirees: [], changees: [] });
  const sansIdentifiant = PLAN.map(({ id: _id, ...reste }) => reste);
  egal(changementsDuProgramme(sansIdentifiant, PLAN).changees, [], "sans identifiant, le titre suffit");
});

bloc(
  "arrivée : trois repères ; la santé dit de demander quand personne n'en a parlé, l'heure de la sortie est là",
  () => {
    classe();
    const sansRien = reperes(false);
    egal(
      sansRien.map(repere => repere.titre),
      ["PAI non indiqués", "Appel et cantine", "Sortie à 11 h 30"]
    );
    vrai(sansRien[0].detail.includes("direction"), "l'écran ne se tait pas");
    Store.memoire.prefs = { reperesRemplacant: { sante: "Deux trousses, armoire bleue.", sortie: "Portail bleu." } };
    egal(
      reperes(true).map(repere => [repere.detail, repere.bouton]),
      [
        ["Deux trousses, armoire bleue.", "Lire"],
        ["Touchez les absents, puis validez.", "Faire l'appel"],
        ["Portail bleu.", "Notice"],
      ]
    );
    ModeRemplacant.noter(false);
  }
);

bloc("prénoms : reconnus comme mots entiers, sans accents ni majuscules, même composés", () => {
  classe(false);
  egal(prenomsCites("L'ardoise de zoe, et celle de Jean Baptiste."), ["Zoé", "Jean-Baptiste"]);
  egal(prenomsCites("Les roses du jardin, aliceté"), [], "un morceau de mot ne compte pas");
  egal(prenomsCites("Une feuille rose."), ["Rose"], "un mot courant est signalé : seul celui qui écrit sait");
  egal(prenomsCites("", ["Alice"]), []);
  egal(prenomsCites("Tout va bien.", ["", " "]), [], "une ligne vide de la liste ne compte pas");
});

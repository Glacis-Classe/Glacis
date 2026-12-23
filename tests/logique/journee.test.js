// couvre: journee/edt-modele.js journee/deroule.js journee/cahier-journal-word.js documents/consignes.js
/* Journée : la logique sans écran. Les utilitaires descendus au socle et au calendrier (norm, heureVers,
   lundiDe), les consignes d'une activité (étapes, pictogramme), la matière comptée d'un rituel, le prochain jour de
   classe (aussi offert au calendrier, inscrit), les activités en même temps, l'entrée du bilan d'une activité, le
   temps d'une activité, l'écran de la journée inscrit auprès du déroulé, les horaires complétés d'un cahier journal
   Word. Activités fictives ; l'écran reste vérifié dans le navigateur (journee*, cahier_journal, preparer_*…). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { heureVers, texteDeLaDate, texteDeRecherche } from "../../src/coeur/temps.js";
import { Store } from "../../src/coeur/stockage.js";
import { etapesConsigne, pictoConsigne } from "../../src/documents/consignes.js";
import { CAL_DEFAUT, Calendrier, lundiDe } from "../../src/calendrier/calendrier.js";
import { creneaux, enMemeTemps, matiereDe, planComplet, prochainJourDeClasse } from "../../src/journee/edt-modele.js";
import {
  couleur,
  EcranJournee,
  entreeBilan,
  indexHoraire,
  noterBilan,
  tempsActivite,
} from "../../src/journee/deroule.js";
import { cjCompleterHoraires, cjCompleterSemaineType } from "../../src/journee/cahier-journal-word.js";

const act = (debut, fin, x = {}) => ({ debut, fin, titre: "A", type: "francais", icone: "livre", ...x });
/** Une classe de deux élèves dont les quatre jours suivent le même emploi du temps. */
const semaine = plan => {
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
  Store.memoire.eleves = { liste: ["Alice", "Bruno"] };
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  Store.memoire.edt = { jours: { lundi: plan, mardi: plan, jeudi: plan, vendredi: plan } };
};

bloc("utilitaires : norm, heureVers (socle), lundiDe (calendrier)", () => {
  egal(texteDeRecherche("  Questionner le Monde ! "), "questionner le monde");
  egal(texteDeRecherche("Récréation (10 h)"), "recreation 10 h");
  egal(texteDeRecherche(null), "");
  egal([heureVers(500), heureVers(0), heureVers(13 * 60 + 5)], ["08:20", "00:00", "13:05"]);
  egal(texteDeLaDate(lundiDe(new Date(2026, 10, 5))), "2026-11-02");
  egal(texteDeLaDate(lundiDe(new Date(2026, 10, 8))), "2026-11-02", "un dimanche : le lundi d'avant");
});
bloc("consignes : une par ligne, sans puce ; pictogramme d'après les mots", () => {
  egal(etapesConsigne("1. Lis le texte\n- Colorie les mots ; range ton cahier"), [
    "Lis le texte",
    "Colorie les mots",
    "range ton cahier",
  ]);
  egal(etapesConsigne("Écris · Montre / Joue"), ["Écris", "Montre", "Joue"]);
  egal(etapesConsigne(""), []);
  egal(["Lis l'album", "Recopie la date", "Colorie", "Range ta trousse", "Bonjour"].map(pictoConsigne), [
    "livre",
    "crayon",
    "palette",
    "panier",
    "etoile",
  ]);
});
bloc("matière comptée : un rituel compté en maths, sinon son type", () => {
  semaine([]);
  egal(matiereDe({ type: "rituel", compte: "maths" }), "maths");
  egal(matiereDe({ type: "rituel", compte: "inconnu" }), "rituel", "une matière inconnue ne compte pas");
  egal(matiereDe({ type: "eps" }), "eps");
});
bloc("prochain jour de classe (offert au calendrier) ; activités en même temps", () => {
  const activites = [
    act("08:30", "10:00"),
    act("09:00", "09:45", { titre: "Atelier", parallele: true }),
    act("10:15", "11:00"),
  ];
  semaine(activites);
  const jeudi = new Date(2026, 10, 5);
  egal(texteDeLaDate(prochainJourDeClasse(jeudi)), "2026-11-06");
  egal(texteDeLaDate(prochainJourDeClasse(new Date(2026, 10, 6))), "2026-11-09", "après le vendredi : le lundi");
  egal(
    texteDeLaDate(Calendrier.prochainJourDeClasse(jeudi)),
    "2026-11-06",
    "le calendrier reçoit la même fonction (Cal.declarerEmploiDuTemps)"
  );
  let refus = null;
  try {
    Calendrier.declarerEmploiDuTemps({ periodesDu: () => [] });
  } catch (e) {
    refus = e.message;
  }
  vrai(refus && /existe déjà/.test(refus), "une partie déjà inscrite n'est pas remplacée");
  const plan = planComplet(jeudi);
  egal(
    enMemeTemps(jeudi, plan[0]).map(activite => activite.titre),
    ["Atelier"]
  );
  egal(enMemeTemps(jeudi, plan[2]), [], "rien en même temps après la récréation");
  egal(
    creneaux(jeudi).map(activite => activite.titre),
    ["A", "A"],
    "le fil principal laisse l'activité en parallèle"
  );
});
bloc("bilan : l'entrée d'une activité, par identifiant puis par rang ; noter la crée", () => {
  const entrees = [
    { i: 0, titre: "Lecture", statut: "fait" },
    { i: 1, id: "b", titre: "Maths", statut: "partiel" },
  ];
  egal(
    entreeBilan(entrees, { id: "b", titre: "Maths" }, 3)?.statut,
    "partiel",
    "par identifiant, même si le rang a changé"
  );
  egal(entreeBilan(entrees, { titre: "Lecture" }, 0)?.statut, "fait", "sans identifiant : rang et titre");
  egal(
    entreeBilan(entrees, { id: "z", titre: "Lecture" }, 0)?.statut,
    "fait",
    "une activité à identifiant retrouve une entrée ancienne"
  );
  egal(entreeBilan([], { titre: "x" }, 0), null);
  const nouvelles = [];
  const x = noterBilan(
    nouvelles,
    { id: "c", titre: "EPS", debut: "14:00", fin: "15:00" },
    4,
    y => (y.statut = "nonfait")
  );
  egal(nouvelles.length, 1);
  egal([x.id, x.i, x.titre, x.statut], ["c", 4, "EPS", "nonfait"]);
  noterBilan(nouvelles, { id: "c", titre: "EPS", debut: "14:00", fin: "15:00" }, 5);
  egal([nouvelles.length, nouvelles[0].i], [1, 5], "la même entrée prend le nouveau rang");
});
bloc("temps d'une activité ; l'activité de l'horaire", () => {
  const activite = act("10:00", "11:00");
  egal(tempsActivite(activite, null), { prevu: 60, ecoule: 0, reste: 60 });
  const temps = tempsActivite(activite, new Date(2026, 10, 5, 10, 0));
  egal([temps.prevu, Math.round(temps.ecoule), Math.round(temps.reste)], [60, 20, 40], "il est 10 h 20");
  egal(indexHoraire([act("08:30", "10:00"), act("10:00", "11:00")]), 1);
  egal(couleur("maths"), "var(--c-maths)");
  egal(couleur(), "var(--c-rituel)");
});
bloc("l'écran de la journée s'inscrit auprès du déroulé ; la fin de journée garde l'ordre des inscriptions", () => {
  const vus = [];
  const avant = { rendre: EcranJournee.rendre, oublier: EcranJournee.oublier, oublierBilan: EcranJournee.oublierBilan };
  EcranJournee.declarer({ rendre: force => vus.push("rendre " + force), oublierBilan: () => vus.push("bilan") });
  EcranJournee.rendre(true);
  EcranJournee.oublierBilan();
  egal(vus, ["rendre true", "bilan"]);
  egal(EcranJournee.oublier, avant.oublier, "une partie non donnée reste celle d'avant");
  const n = EcranJournee.apresFin.length;
  EcranJournee.declarerFin(() => vus.push("un"));
  EcranJournee.declarerFin(() => vus.push("deux"));
  EcranJournee.apresFin.slice(n).forEach(inscrite => inscrite());
  egal(vus.slice(2), ["un", "deux"]);
  EcranJournee.apresFin.splice(n);
  EcranJournee.declarer(avant);
});
bloc("cahier journal Word : horaires complétés niveau par niveau, semaine type complétée", () => {
  semaine([act("08:30", "09:30", { titre: "Lecture" }), act("09:30", "10:30", { titre: "Maths" })]);
  const jours = {
    "2026-11-05": [
      { titre: "Accueil", debut: "08:30", fin: "" },
      { titre: "Lecture", debut: "", fin: "" },
      { titre: "Dessin", debut: "10:00", fin: "10:30", contenu: "" },
    ],
  };
  cjCompleterHoraires(jours);
  egal(
    jours["2026-11-05"].map(seance => [seance.titre, seance.debut, seance.fin]),
    [
      ["Accueil", "08:30", "09:00"],
      ["Lecture", "09:00", "10:00"],
      ["Dessin", "10:00", "10:30"],
    ],
    "un début manquant : la fin d'avant ; une fin manquante : le début suivant, sinon 30 min"
  );
  vrai(!("contenu" in jours["2026-11-05"][2]), "un champ vide est retiré");
  const autresJours = { "2026-11-05": [{ titre: "Maths", contenu: "Les doubles", materiel: "", diff: "" }] };
  cjCompleterSemaineType(autresJours, new Set());
  egal(
    autresJours["2026-11-05"].map(seance => [seance.titre, seance.contenu || ""]),
    [
      ["Lecture", ""],
      ["Maths", "Les doubles"],
    ],
    "un jour sans horaire suit la semaine type, la séance écrite rejoint son activité"
  );
});

// couvre: journee/edt-modele.js journee/deroule.js journee/statuts-du-bilan.js journee/cahier-journal-word.js journee/consignes-du-jour.js documents/consignes.js
/* Journée : la logique sans écran. Les utilitaires descendus au socle et au calendrier (norm, heureVers,
   lundiDe), les consignes d'une activité (étapes, pictogramme), la matière comptée d'un rituel, le prochain jour de
   classe (aussi offert au calendrier, inscrit), les activités en même temps, l'entrée du bilan d'une activité, les
   statuts du bilan et leurs phrases, le temps d'une activité, l'écran de la journée inscrit auprès du déroulé, les horaires complétés d'un cahier journal
   Word. Activités fictives ; l'écran reste vérifié dans le navigateur (journee*, cahier_journal, preparer_*…). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { heureVers, texteDeLaDate, texteDeRecherche } from "../../src/coeur/temps.js";
import { Store } from "../../src/coeur/stockage.js";
import { etapesConsigne, pictoConsigne } from "../../src/documents/consignes.js";
import { CAL_DEFAUT, Calendrier, lundiDe } from "../../src/calendrier/calendrier.js";
import {
  creneaux,
  EdtDonnees,
  enMemeTemps,
  matiereDe,
  planComplet,
  prochainJourDeClasse,
  trierPlan,
} from "../../src/journee/edt-modele.js";
import { entreeBilan, noterBilan } from "../../src/journee/bilan-du-jour.js";
import { couleur, EcranJournee, indexHoraire, tempsActivite } from "../../src/journee/deroule.js";
import {
  bilanDeLaSemaine,
  compteCommeFait,
  compterLesStatuts,
  estAReprendre,
  legendeDesStatuts,
  resumeDuBilan,
  STATUTS,
  statutDuBilan,
  texteDuStatut,
} from "../../src/journee/statuts-du-bilan.js";
import { avecLaConsigne, consigneEcrite, consignesDeLaSeance } from "../../src/journee/consignes-du-jour.js";
import { lireSeance } from "../../src/journee/lecture-seance.js";
import { reprendreLeJour } from "../../src/journee/reprise-du-cahier.js";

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
  egal(etapesConsigne("1) Prends ton cahier\n2.Écris\n3. 4 calculs\n10 jetons"), [
    "Prends ton cahier",
    "Écris",
    "4 calculs",
    "10 jetons",
  ]);
  egal(["Lis l'album", "Recopie la date", "Colorie", "Range ta trousse", "Bonjour"].map(pictoConsigne), [
    "livre",
    "crayon",
    "palette",
    "panier",
    "etoile",
  ]);
});
bloc("consignes du jour : elles suivent leur activité, même déplacée", () => {
  const dictee = { id: "dictee", titre: "Dictée" },
    ajoutee = { id: "ajoutee", titre: "Ajoutée" };
  const consignes = avecLaConsigne(undefined, dictee, 1, "_", "Écris la date");
  egal(consignes, { dictee: { _: "Écris la date" } });
  egal(consigneEcrite(consignes, dictee, 2, "_"), "Écris la date", "une activité ajoutée avant : même consigne");
  egal(consigneEcrite(consignes, ajoutee, 1, "_"), undefined, "l'activité qui prend son rang n'en reçoit pas");
  egal(avecLaConsigne(consignes, dictee, 2, "CE1", "Lis"), { dictee: { _: "Écris la date", CE1: "Lis" } });
  egal(consignes, { dictee: { _: "Écris la date" } }, "les consignes reçues ne changent pas");
});

bloc("consignes d'une séance : ses étapes, sans objectif ni durée ; sans étapes, son texte", () => {
  const seance = [
    "Objectif : compter jusqu'à 59.",
    "Distribuer les jetons.",
    "1. Estimer (5 min)",
    "2. Grouper par dix (20 min) : à deux ; écrire le nombre",
    "3. Fichier page 36 (9 min, autonomie)",
    "Réussite : je groupe par dix.",
  ].join("\n");
  egal(consignesDeLaSeance(lireSeance(seance)), [
    "Estimer",
    "Grouper par dix : à deux, écrire le nombre",
    "Fichier page 36",
  ]);
  egal(consignesDeLaSeance(lireSeance("Objectif : lire.\nRelire le texte ; souligner les verbes")), [
    "Relire le texte",
    "souligner les verbes",
  ]);
  egal(consignesDeLaSeance(lireSeance("Objectif : compter jusqu'à 59.")), [], "un objectif n'est pas une consigne");
});

bloc("consignes du jour : une section rangée par rang se lit encore, puis prend l'identifiant", () => {
  const avant = { 1: { CP: "Lire" }, 4: { _: "Ranger" } },
    dictee = { id: "dictee" };
  egal(consigneEcrite(avant, dictee, 1, "CP"), "Lire");
  egal(avecLaConsigne(avant, dictee, 1, "CE1", "Écrire"), {
    4: { _: "Ranger" },
    dictee: { CP: "Lire", CE1: "Écrire" },
  });
  egal(avecLaConsigne(avant, {}, 1, "CP", ""), { 1: { CP: "" }, 4: { _: "Ranger" } }, "sans identifiant : par rang");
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
bloc("statuts du bilan : « À revoir » compte comme faite et reste à reprendre", () => {
  egal(Object.keys(STATUTS), ["fait", "partiel", "revoir", "nonfait", "passe"]);
  egal(Object.keys(STATUTS).filter(compteCommeFait), ["fait", "revoir"]);
  egal(Object.keys(STATUTS).filter(estAReprendre), ["partiel", "revoir", "nonfait", "passe"]);
  egal([statutDuBilan(undefined), statutDuBilan("inconnu"), statutDuBilan("toString")], [null, null, null]);
  egal([compteCommeFait(null), estAReprendre("inconnu")], [false, false], "sans statut connu : ni l'un ni l'autre");
  egal([texteDuStatut("revoir", "non cochée"), texteDuStatut(null, "non cochée")], ["↻ À revoir", "? non cochée"]);
});
bloc("statuts du bilan : les phrases des rapports", () => {
  const sansRevoir = compterLesStatuts(["fait", "partiel", "nonfait", "nonfait", "passe", "passe", undefined]);
  egal(
    resumeDuBilan(sansRevoir, "non cochée"),
    "1 activité faite sur 7 · 1 en partie · 2 pas faites · 2 créneaux passés · 1 non cochée."
  );
  egal(
    bilanDeLaSemaine(sansRevoir),
    "Activités faites : 1 sur 7 · en partie : 1 · pas faites : 2 · créneaux passés : 2 · non renseignées : 1."
  );
  const avecRevoir = compterLesStatuts(["fait", "revoir", "revoir", "fait", "inconnu", null]);
  egal(resumeDuBilan(avecRevoir, "non renseignée"), "4 activités faites sur 6, dont 2 à revoir · 2 non renseignées.");
  egal(bilanDeLaSemaine(avecRevoir), "Activités faites : 4 sur 6, dont 2 à revoir · non renseignées : 2.");
  egal(resumeDuBilan(compterLesStatuts([]), "non cochée"), "0 activité faite sur 0.");
  egal(
    legendeDesStatuts(),
    "Légende : ✓ faite · ½ faite en partie · ↻ à revoir · ✕ pas faite · ↷ créneau passé · ? non renseignée"
  );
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
bloc("cahier journal Word : horaires complétés par Glacis, à défaut par les activités voisines", () => {
  semaine([act("08:30", "09:30", { titre: "Lecture" }), act("09:30", "10:30", { titre: "Maths" })]);
  // dans l'ordre des heures, comme le cahier journal les enregistre
  const reprendre = lues => trierPlan(reprendreLeJour("2026-11-05", lues, { toutSuivre: true }).plan);
  const complete = reprendre([
    { titre: "Accueil", debut: "08:30", fin: "" },
    { titre: "Poésie", debut: "", fin: "" },
    { titre: "Dessin", debut: "10:00", fin: "10:30", contenu: "" },
    { titre: "Maths", debut: "", fin: "" },
  ]);
  egal(
    complete.map(seance => [seance.titre, seance.debut, seance.fin]),
    [
      ["Accueil", "08:30", "09:00"],
      ["Poésie", "09:00", "10:00"],
      ["Maths", "09:30", "10:30"],
      ["Dessin", "10:00", "10:30"],
    ],
    "un début manquant : la fin d'avant ; une fin manquante : le début suivant, sinon 30 min ; Maths : l'emploi du temps"
  );
  vrai(!("contenu" in complete.at(-1)), "un champ vide est retiré");
  egal(
    reprendre([{ titre: "Maths", debut: "", fin: "", contenu: "Les doubles", materiel: "", diff: "" }]).map(seance => [
      seance.titre,
      seance.contenu || "",
    ]),
    [
      ["Lecture", ""],
      ["Maths", "Les doubles"],
    ],
    "un jour sans horaire suit la semaine type, la séance écrite rejoint son activité"
  );
});
bloc(
  "l'emploi du temps change : un jour où quelque chose est noté garde son plan, un jour sans note suit",
  async () => {
    const depart = { ...Store.memoire };
    Store.memoire.cal = structuredClone(CAL_DEFAUT);
    Store.memoire.edt = { jours: { jeudi: [{ id: "a", titre: "Lecture", debut: "08:30", fin: "09:30" }] } };
    const jeudi = "2026-11-05",
      avant = { [jeudi]: [{ id: "b", titre: "Calcul", debut: "08:30", fin: "09:30" }] },
      geles = async deroule => {
        Store.memoire["jour:" + jeudi] = { date: jeudi, absents: [], deroule };
        return Object.keys(await EdtDonnees.plansAGeler(avant, jeudi));
      };
    egal(await geles({ enCours: { id: "b" }, debut: "08:30", journal: [] }), [], "commencé, rien de noté");
    egal(await geles({ journal: [{ id: "b", statut: "fait" }] }), [jeudi], "une activité notée");
    Object.assign(Store.memoire, depart);
  }
);

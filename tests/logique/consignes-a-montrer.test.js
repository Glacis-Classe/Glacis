// couvre: journee/consignes-a-montrer.js
/* Ce qu'on montre aux élèves qui travaillent seuls : la bonne activité pour chaque niveau, d'où viennent les consignes, le
   temps, l'activité suivante. Une matinée fictive de CP-CE1, un jeudi. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { maintenant } from "../../src/coeur/temps.js";
import { consignesAMontrer, rienAMontrer, tempsAMontrer } from "../../src/journee/consignes-a-montrer.js";
import { Apercu, Deroule, EcranJournee } from "../../src/journee/deroule.js";
// les fiches et les gestes du déroulé (valider un niveau) s'inscrivent auprès de la journée au chargement de ces modules
import "../../src/journee/gestes-du-deroule.js";
import "../../src/preparer/fiches-accueil.js";

const vraieHorloge = Date.now,
  decalage = maintenant().getTime() - Date.now(); // les tests de logique vivent déjà à une autre heure (page-vide.mjs)
EcranJournee.declarer({ rendre: () => undefined, oublier: () => undefined, oublierBilan: () => undefined });

const FICHE = {
  id: "dizaines",
  titre: "Les dizaines",
  phases: [
    { id: "a", nom: "Recherche", modalite: "Binômes", duree: 10, role: "", consigne: "Groupe par dix.\nCompte." },
    { id: "b", nom: "Entraînement", modalite: "", duree: 20, role: "", consigne: "" },
  ],
};
const MATINEE = [
  { id: "maths", titre: "Dizaines", debut: "09:00", fin: "09:30", niveau: "CP", type: "maths", icone: "nombres" },
  { id: "copie", titre: "Copie", debut: "09:00", fin: "09:20", niveau: "CE1", contenu: "1. Lis (5 min)\n2. Copie" },
  { id: "dessin", titre: "Dessin", debut: "09:20", fin: "09:30", niveau: "CE1", contenu: "Dessine la phrase" },
  { id: "poesie", titre: "Poésie", debut: "09:30", fin: "10:00", detail: "Apprends la strophe" },
];

/** L'horloge de la classe. @param {string} heure « HH:MM » */
function ilEst(heure) {
  const moment = new Date(`2026-11-05T${heure}`).getTime() - decalage;
  Date.now = () => moment;
}
/** Une classe de CP-CE1, à 9 h. @param {object} [reste] ce qui change dans l'activité des CP
 *  @param {Object<string, Object<string, string>>} [consignes] celles écrites pour aujourd'hui */
function classe(reste = {}, consignes = {}) {
  const [maths, ...autres] = MATINEE;
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Bruno"], niveaux: ["CP", "CE1"] },
      edt: { jours: { jeudi: [{ ...maths, ...reste }, ...autres] } },
      fiches: { fiches: [FICHE] },
      "jour:2026-11-05": { date: "2026-11-05", absents: [], consignes },
    },
  });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  ilEst("09:00");
  Deroule.ancrer();
}
/** Le titre, les consignes et l'activité suivante d'un niveau, à cette heure. */
function montreesA(heure, niveau) {
  ilEst(heure);
  const { activite, etapes, suite } = consignesAMontrer(niveau);
  return [activite.titre, etapes, suite?.titre];
}

bloc("chaque niveau a son activité, ses consignes et sa suite", () => {
  classe();
  egal(montreesA("09:05", "CE1"), ["Copie", ["Lis", "Copie"], "Poésie"]);
  egal(montreesA("09:22", "CE1"), ["Dessin", ["Dessine la phrase"], "Poésie"], "la deuxième activité du créneau");
  egal(montreesA("09:05", "CP"), ["Dizaines", [], "Poésie"], "rien d'écrit : aucune consigne");
  egal(montreesA("09:05", null), ["Dizaines", [], "Poésie"], "toute la classe : le fil du premier niveau");
});

bloc("d'abord la consigne écrite pour aujourd'hui, puis la phase de la fiche, puis les étapes de la séance", () => {
  const avecFiche = { contenu: "1. Au tableau", ressources: [{ type: "fiche", id: "dizaines" }] };
  classe({ contenu: "1. Au tableau" });
  egal(consignesAMontrer("CP").etapes, ["Au tableau"]);
  classe(avecFiche);
  const { phase, etapes } = consignesAMontrer("CP");
  egal([phase.nom, phase.rang, phase.nombre, etapes], ["Recherche · Binômes", 0, 2, ["Groupe par dix.", "Compte."]]);
  classe(avecFiche, { maths: { CP: "Sors ton ardoise\nÉcris" } });
  const ecrites = consignesAMontrer("CP");
  egal([ecrites.phase, ecrites.etapes], [null, ["Sors ton ardoise", "Écris"]]);
  egal(consignesAMontrer("CE1").etapes, ["Lis", "Copie"], "celles des CP ne passent pas aux CE1");
  classe(avecFiche, { maths: { CP: "" } });
  egal(consignesAMontrer("CP").etapes, ["Groupe par dix.", "Compte."], "effacée : celle de la fiche revient");
});

bloc("les étapes à faire avec l'enseignant se disent, quand la séance en mêle d'autres", () => {
  const seance = { contenu: "1. Au tableau (10 min)\n2. Page 24 (20 min)" };
  classe({ ...seance, enseignant: { CP: [{ avec: true, jusqua: 10 }, { avec: false }] } });
  egal(consignesAMontrer("CP").avecLEnseignant, [0]);
  classe({ ...seance, enseignant: { CP: [{ avec: true }] } });
  egal(consignesAMontrer("CP").avecLEnseignant, [], "toute la séance avec lui : rien à distinguer");
  classe(seance, { maths: { CP: "Sors ton ardoise" } });
  egal(consignesAMontrer("CP").avecLEnseignant, [], "une consigne écrite à la main ne se rapporte à aucune étape");
});

bloc("une consigne écrite se range avec l'activité de la classe et sous le nom du niveau", () => {
  classe();
  const pourLesCE1 = consignesAMontrer("CE1");
  egal([pourLesCE1.creneau.id, pourLesCE1.rang, pourLesCE1.cleDuNiveau], ["maths", 0, "CE1"]);
  egal(consignesAMontrer(null).cleDuNiveau, "_");
});

bloc("le temps : prévu avant le début, puis ce qui reste, puis écoulé", () => {
  classe();
  /** Le temps des CE1, à cette heure. @param {string} heure */
  const tempsA = heure => {
    ilEst(heure);
    const { texte, depasse } = tempsAMontrer(consignesAMontrer("CE1"));
    return [texte.replace(/\u00a0/g, " "), depasse];
  };
  egal(tempsA("09:10"), ["Encore 20 min", false]);
  egal(tempsA("09:31"), ["Temps écoulé", true]);
  egal(tempsAMontrer({ temps: { reste: 74.2 }, prevu: {} }).texte.replace(/\u00a0/g, " "), "Encore 1 h 15");
  egal(tempsAMontrer({ temps: null, prevu: { debut: "09:00", fin: "09:30" } }).depasse, false);
  vrai(tempsAMontrer({ temps: null, prevu: { debut: "09:00", fin: "09:30" } }).texte.startsWith("Prévu"));
});

bloc("un niveau qui attend les autres ou qui a fini ne prend pas leur activité : on dit où il en est", () => {
  classe();
  Deroule.validerNiveau("CP");
  egal(consignesAMontrer("CP"), null, "les CE1 copient encore");
  egal([rienAMontrer("CP").titre, rienAMontrer("CP").suite?.titre], ["En attente", "Poésie"]);
  egal(montreesA("09:05", "CE1"), ["Copie", ["Lis", "Copie"], "Poésie"], "les CE1 gardent la leur");
  classe();
  Store.memoire.edt = { jours: { jeudi: MATINEE.slice(0, 3) } };
  Deroule.validerNiveau("CP");
  egal([consignesAMontrer("CP"), rienAMontrer("CP")], [null, { titre: "La journée est finie", niveau: "CP" }]);
  classe();
  Store.memoire.edt = { jours: { jeudi: MATINEE.filter(({ niveau }) => niveau === "CP") } };
  egal(
    [consignesAMontrer("CE1"), rienAMontrer("CE1")],
    [null, { titre: "Pas d'activité en cours", niveau: "CE1" }],
    "rien pour lui"
  );
});

bloc("une activité de toute la classe se reconnaît, sauf pour le niveau qui l'a commencée seul", () => {
  /** @param {string} heure */
  const ensembleA = heure => (ilEst(heure), consignesAMontrer("CE1").ensemble);
  classe();
  egal(ensembleA("09:05"), false, "les CE1 copient, les CP comptent");
  Deroule.validerNiveau("CP");
  Deroule.commencerSansAttendre("CP");
  egal(consignesAMontrer("CP").ensemble, false, "les CP apprennent la poésie pendant que les CE1 copient");
  Deroule.validerNiveau("CE1");
  egal([consignesAMontrer("CE1").activite.titre, ensembleA("09:35")], ["Poésie", true]);
});

bloc("l'aperçu d'un autre jour se dit, sans les consignes écrites pour aujourd'hui", () => {
  classe({ contenu: "1. Au tableau" }, { maths: { CP: "Sors ton ardoise" } });
  egal([consignesAMontrer("CP").etapes, consignesAMontrer("CP").apercu], [["Sors ton ardoise"], null]);
  const jeudiSuivant = new Date("2026-11-12T00:00");
  Object.assign(Apercu, { date: jeudiSuivant, i: 0, depuis: Date.now() });
  egal([consignesAMontrer("CP").etapes, consignesAMontrer("CP").apercu], [["Au tableau"], jeudiSuivant]);
  Apercu.date = null;
});

bloc("hors de la classe, rien à montrer", () => {
  classe();
  Store.memoire.edt = { jours: { jeudi: [] } };
  egal(consignesAMontrer("CE1"), null);
  egal(rienAMontrer("CE1"), { titre: "Pas d'activité en cours", niveau: null }, "vrai de tous : aucun niveau nommé");
});

Date.now = vraieHorloge;

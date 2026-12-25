// couvre: journee/avance-par-niveau.js journee/bilan-par-niveau.js journee/bilan-du-jour.js journee/pointeur.js
// couvre: journee/bilan-recale.js journee/gestes-par-niveau.js journee/gestes-du-deroule.js journee/action-valider.js
/* Cours double : chaque niveau a ses créneaux, les valide et avance à son rythme ; il attend les autres avant une activité
   commune ou une récréation ; un geste de toute la classe les remet ensemble. Une matinée fictive de CP-CE1, un jeudi. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT, dateDuTexte } from "../../src/calendrier/calendrier.js";
import { Actions } from "../../src/coeur/actions.js";
import { maintenant } from "../../src/coeur/temps.js";
import {
  activiteDuMoment,
  activiteQuiSuit,
  creneauxDuNiveau,
  etatPourLeNiveau,
  sontDecales,
} from "../../src/journee/avance-par-niveau.js";
import { activitesANoter, nomAvecNiveau, phraseDuReste, statutDe } from "../../src/journee/bilan-par-niveau.js";
import { bilanRecale } from "../../src/journee/bilan-recale.js";
import { Deroule, EcranJournee, etatJournee } from "../../src/journee/deroule.js";
import { creneaux } from "../../src/journee/edt-modele.js";
import "../../src/journee/gestes-du-deroule.js";
import "../../src/journee/action-valider.js";
import { activitesTenues } from "../../src/remplacant/compte-rendu.js";

const JEUDI = dateDuTexte("2026-11-05"),
  vraieHorloge = Date.now,
  decalage = maintenant().getTime() - Date.now(); // les tests de logique vivent déjà à une autre heure (page-vide.mjs)
EcranJournee.declarer({ rendre: () => undefined, oublier: () => undefined, oublierBilan: () => undefined });

/** Un créneau : identifiant, titre, heures, matière. */
const creneau = (id, titre, debut, fin, type = "francais", reste = {}) => ({ id, titre, debut, fin, type, ...reste });
const PLAN = [
  creneau("rituels", "Rituels", "08:30", "08:45", "rituel"),
  creneau("lecture", "Lecture", "08:45", "09:30"),
  creneau("dictee", "Dictée", "08:45", "09:05", "francais", { niveau: "CE1", contenu: "1. Relire\n2. Écrire" }),
  creneau("grammaire", "Grammaire", "09:05", "09:30", "francais", { niveau: "CE1" }),
  creneau("calcul", "Calcul", "09:30", "10:15", "maths", {
    contenu: "Les doubles",
    variantesParNiveau: { CE1: { contenu: "Les moitiés" } },
  }),
  creneau("recre", "Récréation", "10:15", "10:30", "pause"),
  creneau("poesie", "Poésie", "10:30", "11:00"),
  creneau("sport", "Sport", "11:00", "11:30", "eps"),
];
const RANG = { rituels: 0, lecture: 1, calcul: 2, recre: 3, poesie: 4, sport: 5 };

/** L'horloge de la classe. @param {string} heure « HH:MM » */
function ilEst(heure) {
  const moment = new Date(`2026-11-05T${heure}`).getTime() - decalage;
  Date.now = () => moment;
}
/** Une classe qui commence sa journée à 8 h 30. @param {{niveaux?: string[], plan?: object[]}} [choix] */
function classe({ niveaux = ["CP", "CE1"], plan = PLAN } = {}) {
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Bruno"], niveaux },
      edt: { jours: { jeudi: structuredClone(plan) } },
      fiches: { fiches: [] },
      "jour:2026-11-05": { date: "2026-11-05", absents: [] },
    },
  });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  ilEst("08:30");
  Deroule.ancrer();
}
/** Où en est un niveau : son créneau, et ceux qu'il attend. @param {string} niveau */
function place(niveau) {
  const trouvee = Deroule.places().find(autre => autre.niveau === niveau);
  if (!trouvee) return "journée finie";
  return [trouvee.creneau?.titre ?? "fini", ...trouvee.attend.map(autre => `attend ${autre}`)].join(", ");
}
/** Ce que dit le bilan : « Lecture CP » → statut ; une activité de toute la classe n'a pas de niveau. */
const bilan = () =>
  Object.fromEntries(
    activitesANoter(JEUDI).flatMap(activite => {
      const statut = statutDe(Deroule.etat().journal, activite),
        { titre, niveau } = activite.creneau,
        nom = niveau ? `${titre} ${niveau}` : titre;
      return statut ? [[nom, statut]] : [];
    })
  );
/** Un pointeur par niveau dans le fichier ? */
const separes = () => Object.keys(Deroule.etat().enCoursParNiveau || {});

bloc(
  "les créneaux d'un niveau : ceux de la classe, et à leur place ses propres activités, réunies si elles se suivent",
  () => {
    classe();
    const resume = niveau => creneauxDuNiveau(JEUDI, niveau).map(({ titre, rang, commun }) => [titre, rang, commun]);
    egal(resume("CP"), [
      ["Rituels", 0, true],
      ["Lecture", 1, false],
      ["Calcul", 2, false],
      ["Récréation", 3, true],
      ["Poésie", 4, true],
      ["Sport", 5, true],
    ]);
    egal(resume("CE1"), [
      ["Rituels", 0, true],
      ["Dictée et Grammaire", 1, false],
      ["Calcul", 2, false],
      ["Récréation", 3, true],
      ["Poésie", 4, true],
      ["Sport", 5, true],
    ]);
    const calcul = creneauxDuNiveau(JEUDI, "CE1")[2].activites[0];
    egal([calcul.contenu, calcul.niveau], ["Les moitiés", "CE1"], "la même activité, avec ce qui est prévu pour lui");
  }
);

bloc("une activité à cheval sur deux créneaux de la classe appartient à celui où elle finit", () => {
  const plan = PLAN.filter(autre => autre.id !== "grammaire").map(autre =>
    autre.id === "dictee" ? { ...autre, fin: "10:00" } : autre
  );
  classe({ plan });
  egal(
    creneauxDuNiveau(JEUDI, "CE1").map(({ titre, rang }) => [titre, rang]),
    [
      ["Rituels", 0],
      ["Dictée", 2],
      ["Récréation", 3],
      ["Poésie", 4],
      ["Sport", 5],
    ]
  );
  Deroule.valider();
  egal([place("CP"), place("CE1")], ["Lecture", "Dictée"]);
  Deroule.valider();
  egal([place("CP"), place("CE1")], ["Calcul", "Dictée"], "la classe valide la lecture : les CE1 continuent");
  egal(bilan(), { Rituels: "fait", "Lecture CP": "fait" });
});

bloc("le bilan a les activités de tous les niveaux ; une classe à un niveau garde son plan", () => {
  classe();
  egal(
    activitesANoter(JEUDI).map(({ creneau: { titre, niveau }, i, rang }) => [titre, niveau ?? "", i ?? "", rang]),
    [
      ["Rituels", "", 0, 0],
      ["Lecture", "CP", 1, 1],
      ["Calcul", "CP", 2, 2],
      ["Récréation", "", 3, 3],
      ["Poésie", "", 4, 4],
      ["Sport", "", 5, 5],
      ["Dictée", "CE1", "", 1],
      ["Grammaire", "CE1", "", 1],
      ["Calcul", "CE1", 2, 2],
    ]
  );
  classe({ niveaux: ["CP"], plan: PLAN.filter(autre => !autre.niveau) });
  egal(
    activitesANoter(JEUDI).map(({ creneau: activite }) => activite),
    creneaux(JEUDI)
  );
});

bloc("le compte rendu d'un remplacement lit tous les niveaux, chacun au rang que « Reporter » attend", () => {
  classe();
  const journal = [{ id: "dictee", titre: "Dictée", statut: "partiel" }],
    tenues = activitesTenues(JEUDI, { deroule: { journal } });
  egal(
    tenues.map(({ creneau: activite, entree }) => [nomAvecNiveau(activite), entree?.statut ?? ""]),
    [
      ["Rituels", ""],
      ["CP : Lecture", ""],
      ["CE1 : Dictée", "partiel"],
      ["CE1 : Grammaire", ""],
      ["CP : Calcul", ""],
      ["CE1 : Calcul", ""],
      ["Poésie", ""],
      ["Sport", ""],
    ]
  );
  const aNoter = activitesANoter(JEUDI);
  egal(
    tenues.map(({ rang }) => aNoter[rang].creneau.titre),
    tenues.map(({ creneau: activite }) => activite.titre)
  );
});

bloc("la classe qui valide tout le monde d'un coup n'a qu'un pointeur, et note chaque niveau", () => {
  classe();
  Deroule.valider();
  Deroule.valider();
  Deroule.valider("partiel");
  egal([separes(), etatJournee().i], [[], RANG.recre]);
  egal(bilan(), {
    Rituels: "fait",
    "Lecture CP": "fait",
    "Dictée CE1": "fait",
    "Grammaire CE1": "fait",
    "Calcul CP": "partiel",
    "Calcul CE1": "partiel",
  });
  egal(
    Deroule.etat().journal.map(({ id, i, niveau }) => [id, i ?? "", niveau ?? ""]),
    [
      ["rituels", 0, ""],
      ["lecture", 1, ""],
      ["dictee", "", ""],
      ["grammaire", "", ""],
      ["calcul", 2, ""],
    ],
    "le même statut à tous les niveaux : une seule entrée, comme avant les cours doubles"
  );
});

bloc("un niveau valide et passe à la suite, l'autre reste ; la classe en est au moins avancé", () => {
  classe();
  Deroule.valider();
  ilEst("09:20");
  Deroule.validerNiveau("CP");
  egal([place("CP"), place("CE1")], ["Calcul", "Dictée et Grammaire"]);
  const etat = etatJournee();
  egal([etat.i, sontDecales(etat.niveaux), activiteDuMoment(etat).titre], [1, true, "CE1 : Dictée et Grammaire"]);
  egal(etat.niveaux[0].depuis, new Date("2026-11-05T09:20"), "la suite commence à la validation");
  egal(bilan(), { Rituels: "fait", "Lecture CP": "fait" });
  ilEst("09:32");
  Deroule.validerNiveau("CE1", "revoir");
  egal([place("CP"), place("CE1"), sontDecales(etatJournee().niveaux)], ["Calcul", "Calcul", false]);
  egal(etatJournee().niveaux[0].depuis, new Date("2026-11-05T09:20"), "chacun garde son heure de début");
  egal(bilan()["Grammaire CE1"], "revoir", "une seule validation pour les deux activités");
});

bloc("« en partie » laisse faite une activité dont toutes les étapes sont cochées", () => {
  classe();
  Deroule.valider();
  Deroule.modifier(suivi => (suivi.etapes = { "dictee/CE1": [0, 1] }));
  Deroule.validerNiveau("CE1", "partiel");
  egal([bilan()["Dictée CE1"], bilan()["Grammaire CE1"]], ["fait", "partiel"]);
});

bloc("une même activité au travail différent : un statut par niveau, une seule entrée quand il est le même", () => {
  classe();
  Deroule.valider();
  Deroule.valider();
  Deroule.validerNiveau("CP");
  egal(bilan()["Calcul CE1"], undefined);
  Deroule.validerNiveau("CE1", "nonfait");
  egal([bilan()["Calcul CP"], bilan()["Calcul CE1"]], ["fait", "nonfait"]);
  Deroule.statutDUneActivite(activitesANoter(JEUDI)[8], "fait");
  egal(
    Deroule.etat()
      .journal.filter(entree => entree.id === "calcul")
      .map(({ niveau, statut }) => [niveau ?? "", statut]),
    [["", "fait"]]
  );
});

bloc(
  "avant une récréation, un niveau en avance attend ; quand l'autre arrive, la classe n'a plus qu'un pointeur",
  () => {
    classe();
    Deroule.valider();
    Deroule.valider();
    ilEst("10:05");
    Deroule.validerNiveau("CP");
    egal([place("CP"), place("CE1")], ["Récréation, attend CE1", "Calcul"]);
    Deroule.validerNiveau("CP");
    Deroule.commencerSansAttendre("CP");
    egal(
      place("CP"),
      "Récréation, attend CE1",
      "ni valider ni commencer : la récréation est à la même heure pour tous"
    );
    ilEst("10:14");
    Deroule.validerNiveau("CE1");
    egal([separes(), place("CP"), place("CE1")], [[], "Récréation", "Récréation"]);
    ilEst("10:31");
    egal([etatJournee().i, place("CE1")], [RANG.poesie, "Poésie"], "la récréation finie, la classe est à la suite");
  }
);

bloc("avant une activité commune, il attend, ou la commence sans attendre", () => {
  classe();
  Deroule.valider();
  Deroule.valider();
  Deroule.validerNiveau("CP");
  ilEst("10:32");
  egal([place("CP"), place("CE1")], ["Poésie, attend CE1", "Calcul"], "la récréation est passée");
  Deroule.commencerSansAttendre("CP");
  egal(place("CP"), "Poésie");
  ilEst("10:40");
  Deroule.validerNiveau("CE1");
  egal([separes(), etatJournee().i], [[], RANG.poesie]);
  egal(etatJournee().debut, new Date("2026-11-05T10:32"), "l'activité a commencé avec le premier");
});

bloc(
  "« Précédente » défait le dernier pas d'un niveau, puis celui de l'autre ; la colonne d'un niveau, le sien",
  () => {
    classe();
    Deroule.valider();
    Deroule.valider();
    ilEst("10:05");
    Deroule.validerNiveau("CP");
    ilEst("10:14");
    Deroule.validerNiveau("CE1");
    egal(separes(), []);
    Deroule.precedente();
    egal([place("CP"), place("CE1")], ["Récréation, attend CE1", "Calcul"], "réunis, puis l'un d'eux n'avait pas fini");
    egal([bilan()["Calcul CP"], bilan()["Calcul CE1"]], ["fait", undefined]);
    Deroule.precedente();
    egal([place("CP"), place("CE1")], ["Calcul", "Calcul"]);
    egal(bilan()["Calcul CP"], undefined);
    Deroule.precedenteDuNiveau("CE1");
    egal([place("CP"), place("CE1")], ["Calcul", "Dictée et Grammaire"]);
    egal([bilan()["Lecture CP"], bilan()["Dictée CE1"]], ["fait", undefined]);
  }
);

bloc("un geste de toute la classe remet les niveaux ensemble", () => {
  classe();
  Deroule.valider();
  Deroule.validerNiveau("CP");
  Deroule.valider("partiel");
  egal([place("CP"), place("CE1")], ["Calcul", "Calcul"], "décalés : seul le moins avancé passe à la suite");
  egal([bilan()["Lecture CP"], bilan()["Dictée CE1"]], ["fait", "partiel"]);
  Deroule.valider();
  egal([separes(), etatJournee().i], [[], RANG.recre], "ensemble : tous passent à la suite");
  Deroule.aller(RANG.lecture);
  egal(
    [separes(), place("CE1"), bilan()["Lecture CP"], bilan()["Dictée CE1"]],
    [[], "Dictée et Grammaire", undefined, "partiel"]
  );
  Deroule.validerNiveau("CP");
  ilEst("10:40");
  Deroule.rattraper();
  egal([separes(), etatJournee().i], [[], RANG.poesie]);
  egal([bilan()["Dictée CE1"], bilan()["Calcul CE1"]], ["partiel", "fait"], "un statut déjà donné reste");
});

bloc("cocher ou décocher une ligne de la Journée vaut pour tous les niveaux de ce créneau", () => {
  classe();
  Deroule.valider();
  Deroule.statut(RANG.lecture, PLAN[1], "revoir");
  egal([bilan()["Lecture CP"], bilan()["Grammaire CE1"], etatJournee().i], ["revoir", "revoir", RANG.calcul]);
  Deroule.statut(RANG.lecture, PLAN[1], null);
  egal([bilan(), etatJournee().i], [{ Rituels: "fait" }, RANG.lecture]);
  Deroule.validerNiveau("CP");
  Deroule.statut(RANG.lecture, PLAN[1], null);
  egal([bilan(), separes(), etatJournee().i], [{ Rituels: "fait" }, [], RANG.lecture]);
});

bloc("dans le bilan, une activité se note à son niveau : celui qui en est là passe à la suite, puis y revient", () => {
  classe();
  Deroule.valider();
  const [, , , , , , dictee, grammaire] = activitesANoter(JEUDI);
  Deroule.statutDUneActivite(dictee, "fait");
  egal(place("CE1"), "Dictée et Grammaire", "il lui reste la grammaire");
  Deroule.statutDUneActivite(grammaire, "partiel");
  egal([place("CP"), place("CE1")], ["Lecture", "Calcul"]);
  Deroule.statutDUneActivite(grammaire, null);
  egal([place("CP"), place("CE1"), bilan()["Grammaire CE1"]], ["Lecture", "Dictée et Grammaire", undefined]);
});

bloc("la journée est finie quand tous les niveaux ont fini", () => {
  classe();
  Deroule.aller(RANG.sport);
  Deroule.validerNiveau("CP");
  egal([etatJournee().type, place("CP"), place("CE1")], ["cours", "fini", "Sport"]);
  Deroule.precedenteDuNiveau("CP");
  egal(place("CP"), "Sport");
  Deroule.validerNiveau("CP");
  Deroule.validerNiveau("CE1");
  egal([etatJournee().type, separes()], ["apres", []]);
  Deroule.precedente();
  egal([etatJournee().type, place("CP"), place("CE1")], ["cours", "fini", "Sport"]);
});

bloc("annuler la validation de l'assistant rend à chaque niveau sa place et son statut", () => {
  const action = Actions.liste.find(({ id }) => id === "valider");
  classe();
  Deroule.valider();
  Deroule.validerNiveau("CP", "revoir");
  ilEst("09:40");
  const proposition = action.quand(),
    fait = action.faire({ act: proposition.act });
  vrai(proposition.titre.includes("CE1 : Dictée et Grammaire"), proposition.titre);
  egal([place("CE1"), bilan()["Dictée CE1"]], ["Calcul", "fait"]);
  action.annuler(fait.donnees);
  egal([place("CP"), place("CE1")], ["Calcul", "Dictée et Grammaire"]);
  egal([bilan()["Lecture CP"], bilan()["Dictée CE1"]], ["revoir", undefined]);
});

bloc("cours triple : un niveau en avance attend tous ceux qui sont derrière lui", () => {
  classe({ niveaux: ["CP", "CE1", "CE2"] });
  egal(creneauxDuNiveau(JEUDI, "CE2")[1].titre, "Lecture", "sans travail à part, il fait celui de la classe");
  Deroule.valider();
  Deroule.valider();
  Deroule.validerNiveau("CE1");
  egal(place("CE1"), "Récréation, attend CP, attend CE2");
  Deroule.validerNiveau("CP");
  egal(place("CE1"), "Récréation, attend CE2");
  Deroule.validerNiveau("CE2");
  egal([separes(), etatJournee().i], [[], RANG.recre]);
  egal(bilan()["Calcul CE2"], "fait");
});

bloc("ce qui suit l'activité du moment, et la journée vue par un niveau", () => {
  classe();
  Deroule.valider();
  const vue = niveau => {
    const etat = etatPourLeNiveau(etatJournee(), niveau);
    return etat && etat.plan[etat.i].titre;
  };
  egal([activiteQuiSuit(etatJournee()).titre, vue("CP"), vue("CE1")], ["Calcul", "Lecture", "Lecture"]);
  Deroule.validerNiveau("CP");
  egal(activiteQuiSuit(etatJournee()).titre, "CE1 : Calcul", "décalés : la suite du moins avancé");
  egal([vue("CP"), vue("CE1")], ["Calcul", "Lecture"]);
  Deroule.validerNiveau("CP");
  egal(vue("CP"), null, "il attend les autres : aucune activité en cours pour lui");
});

bloc("« en partie » : ce qui reste dépend des étapes cochées de chaque activité", () => {
  classe();
  const [, , , , , , dictee, grammaire] = activitesANoter(JEUDI),
    reste = cochees => phraseDuReste({ etapes: { "dictee/CE1": cochees } }, [dictee, grammaire]);
  egal(reste([]), "", "rien de coché : on ne sait pas où il s'est arrêté");
  egal(reste([0]), "Il reste Dictée (étape 2) et Grammaire");
  egal(reste([0, 1]), "Il reste Grammaire");
});

bloc("le plan du jour change : le bilan suit les activités de tous les niveaux", () => {
  const plan = PLAN.filter(autre => !autre.niveau),
    dictee = PLAN[2],
    journal = [
      { id: "lecture", i: 1, titre: "Lecture", statut: "fait" },
      { id: "dictee", titre: "Dictée", statut: "partiel" },
      { id: "sport", i: 5, titre: "Sport", statut: "fait" },
    ],
    recale = (apres, aPart) => bilanRecale(journal, { avant: plan, apres, aPart });
  const pareil = recale(plan, [dictee]);
  vrai(
    pareil.every((entree, rang) => entree === journal[rang]),
    "rien n'a bougé : les mêmes entrées"
  );
  const sansRituels = plan.slice(1).filter(autre => autre.id !== "sport");
  egal(
    recale(sansRituels, [{ ...dictee, titre: "Dictée de mots" }]).map(({ id, i, titre }) => [id, i ?? "", titre]),
    [
      ["lecture", 0, "Lecture"],
      ["dictee", "", "Dictée de mots"],
      ["sport", -1, "Sport"],
    ],
    "le rang et le nom suivent ; une activité retirée garde sa note, hors du plan"
  );
});

bloc("l'horloge de l'ordinateur est rendue", () => {
  Date.now = vraieHorloge;
  vrai(Math.abs(Date.now() - new Date().getTime()) < 1000);
});

// couvre: preparer/edt-grille.js preparer/edt-semaine.js preparer/conjugaison.js preparer/compteurs.js preparer/compteurs-formes.js preparer/structure-ecole.js
/* Préparer : la logique sans écran. Axe du temps de la grille horaire (bornes communes, bandes des pauses,
   hauteur tenue, aller-retour minutes ↔ position), place des activités (voies du cours double, activités en même temps
   côte à côte, chevauchements), durées lisibles, tableau de conjugaison d'un verbe, couleur des paliers d'un compteur,
   structures d'école proposées (tous les élèves placés, contraintes tenues, messages). Activités et effectifs fictifs ;
   l'écran reste vérifié dans le navigateur (edt_*, preparer_*, outils_preparer*, fiches_preparation). */
import "./page-glacis.mjs";
import { PIEGE } from "./fichiers-recus.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { FormesDesCompteurs } from "../../src/preparer/compteurs-formes.js";
import { EdtSemaine } from "../../src/preparer/edt-semaine.js";
import { GenConjug } from "../../src/preparer/conjugaison.js";
import { pagesDeLaFiche } from "../../src/preparer/conjugaison-fiche.js";
import { GenHorloges } from "../../src/preparer/horloges.js";
import { GenCompteurs } from "../../src/preparer/compteurs.js";
import { Structure } from "../../src/preparer/structure-ecole.js";
import "../../src/preparer/structure-ecole-recherche.js";
import { EdtGrille } from "../../src/preparer/edt-grille.js";

const act = (debut, fin, x = {}) => ({ debut, fin, titre: "A", type: "francais", ...x });

bloc("grille horaire : axe commun, bande de pause commune, hauteur tenue, minutes ↔ position", () => {
  const lundi = [act("08:30", "10:00"), act("10:00", "10:15", { type: "pause" }), act("10:15", "11:45")],
    mardi = [
      act("08:30", "09:15"),
      act("09:15", "10:00"),
      act("10:00", "10:15", { type: "pause" }),
      act("10:15", "12:00"),
    ];
  const grille = EdtGrille.mise([lundi, mardi], 600);
  egal(grille.debut, 510);
  egal(grille.fin, 720);
  egal(grille.instants, [510, 555, 600, 615, 705, 720], "chaque horaire de la semaine est une borne");
  egal(grille.bandes.length, 1, "la récréation commune aux deux jours est une bande");
  egal([grille.bandes[0].debut, grille.bandes[0].fin, grille.bandes[0].midi], [600, 615, false]);
  vrai(Math.abs(grille.total - 600) < 1, "la grille prend la hauteur donnée");
  vrai(
    grille.y(510) === 0 && grille.y(555) < grille.y(600) && grille.y(600) < grille.y(615),
    "l'axe monte avec l'heure"
  );
  for (const minutes of [520, 600, 650, 719])
    vrai(Math.abs(grille.minutes(grille.y(minutes)) - minutes) < 1e-6, `aller-retour à ${minutes} min`);
  egal(EdtGrille.mise([lundi], 600).bandes, [], "un seul jour : pas de bande");
  const seule = EdtGrille.mise([[act("08:30", "16:30")]], 500);
  egal([seule.debut, seule.fin, seule.instants.length], [510, 990, 2], "une seule activité : ses deux bornes");
});
bloc("grille horaire : voies du cours double, activités en même temps", () => {
  const plan = [
    act("09:00", "10:00"),
    act("10:00", "11:00", { niveau: "CE1" }),
    act("10:00", "10:30"),
    act("11:00", "11:30"),
    act("11:00", "11:30", { parallele: true }),
  ];
  const places = EdtGrille.places(plan, ["CP", "CE1"]);
  egal(places.length, 5);
  const placeDe = i => places.find(place => place.i === i);
  egal([placeDe(0).x0, placeDe(0).x1], [0, 1], "toute la classe, seule : les deux voies");
  egal([placeDe(1).x0, placeDe(1).x1], [0.5, 1], "une activité du CE1 : la voie du CE1");
  egal([placeDe(2).x0, placeDe(2).x1], [0, 0.5], "toute la classe pendant le CE1 : la voie libre");
  egal(
    [placeDe(3).x0, placeDe(3).x1, placeDe(4).x0, placeDe(4).x1],
    [0, 0.5, 0.5, 1],
    "deux activités en même temps : côte à côte"
  );
  vrai(!places.some(place => place.conflit), "rien ne se chevauche");
  const superposees = EdtGrille.places([act("09:00", "10:00"), act("09:30", "10:30")], ["CP"]);
  vrai(
    superposees.every(place => place.conflit),
    "deux activités de la classe au même moment : chevauchement"
  );
});
bloc("grille horaire : ce qui se chevauche ou non, niveau absent de la classe", () => {
  const activite = act("09:00", "10:00");
  vrai(!EdtGrille.chevauche([activite], activite), "une activité ne se chevauche pas elle-même");
  vrai(
    EdtGrille.chevauche([activite, act("09:30", "09:45", { type: "pause" })], activite),
    "une pause au milieu d'une activité : chevauchement"
  );
  vrai(
    !EdtGrille.chevauche([activite, act("09:30", "09:45", { niveau: "CE1" })], activite),
    "un autre niveau au même moment : pas de chevauchement"
  );
  vrai(
    EdtGrille.places([act("09:00", "10:00", { niveau: "CM1" })], ["CP", "CE1"]).length === 0,
    "un niveau absent de la classe n'est pas dessiné"
  );
});
bloc("durées lisibles du volume horaire", () => {
  egal(EdtSemaine.duree(0), "—");
  egal(EdtSemaine.duree(40), "40 min");
  egal(EdtSemaine.duree(60), "1 h");
  egal(EdtSemaine.duree(65), "1 h 05");
  egal(EdtSemaine.duree(24 * 60 + 30), "24 h 30");
});
bloc("conjugaison : tableau d'un verbe (six personnes, impératif à trois), corrigé", () => {
  const tableau = GenConjug.tableauVerbe({ verbe: "chanter", temps: "present" }, true);
  egal((tableau.match(/class="conjugaisonTableauLigne"/g) || []).length, 6);
  vrai(
    tableau.includes("chante") && tableau.includes("chantons") && tableau.includes("ils / elles"),
    "les formes du présent"
  );
  const i = GenConjug.tableauVerbe({ verbe: "chanter", temps: "imperatif" }, false);
  egal((i.match(/class="conjugaisonTableauLigne"/g) || []).length, 3);
  vrai(
    !i.includes("conjugaisonReponse") && i.includes('class="conjugaisonLigne"'),
    "sans corrigé : des lignes à remplir"
  );
  vrai(
    GenConjug.tableauVerbe({ verbe: "aimer", temps: "present" }, true).includes(">j'<"),
    "« j' » devant une voyelle"
  );
});
bloc("fiches d'horloges et de conjugaison : un réglage qui contient une balise reste du texte", () => {
  const heures = [{ h: 3, minutes: 30, sens: "lire" }];
  const horloges = {
    min: {},
    taille: PIEGE,
    nombreHorloges: 1,
    heures,
    chiffres: true,
    couleurHeures: PIEGE,
    couleurMinutes: PIEGE,
  };
  const question = { verbe: `chanter${PIEGE}er`, temps: "present", sujet: { texte: PIEGE, personne: 2 } };
  const deuxTemps = { ...question, tempsDepart: "present", tempsArrivee: "present", secondSujet: question.sujet };
  const conjugaison = {
    sujets: "varies",
    temps: ["present"],
    tirage: { completer: [question], tableau: [question], transformer: [deuxTemps], identifier: [question] },
  };
  for (const corrige of [false, true]) {
    const feuille = GenHorloges.pages(horloges, corrige).join("");
    vrai(feuille.includes("<svg") && !feuille.includes("<img"), "horloges");
    const fiche = pagesDeLaFiche(GenConjug, conjugaison, corrige).join("");
    vrai(fiche.includes("&lt;img") && !fiche.includes("<img"), "conjugaison");
  }
});
bloc("compteurs : couleur du cran selon les paliers (même réponse par GenCompteurs et CptF)", () => {
  const compteur = {
    crans: 20,
    paliers: [
      { limite: 25, couleur: "r" },
      { limite: 50, couleur: "o" },
      { limite: 100, couleur: "v" },
    ],
  };
  egal(
    [1, 5, 6, 10, 11, 20].map(cran => FormesDesCompteurs.palier(compteur, cran).couleur),
    ["r", "r", "o", "o", "v", "v"]
  );
  egal(
    [1, 5, 6, 10, 11, 20].map(cran => GenCompteurs.palier(compteur, cran).couleur),
    ["r", "r", "o", "o", "v", "v"]
  );
  egal(
    FormesDesCompteurs.palier({ crans: 10, paliers: [{ limite: 40, couleur: "a" }] }, 9).couleur,
    "a",
    "au-delà du dernier palier : le dernier"
  );
});
bloc("structure d'école : tous les élèves placés, contraintes tenues, messages", () => {
  const ecole = {
    niveaux: [
      { n: "CP", effectif: 26 },
      { n: "CE1", effectif: 22 },
      { n: "CE2", effectif: 25 },
    ],
    classes: [],
    seuil: 26,
    generation: { n: 3 },
  };
  // 26 + 22 + 25 = 73 élèves à répartir en 3 classes
  const propositions = Structure.proposer0(ecole);
  egal(propositions.T, 73);
  vrai(propositions.liste.length > 0, "au moins une structure");
  // chaque structure proposée doit placer tous les élèves et respecter les contraintes (2 niveaux au plus, 4 élèves au moins par niveau)
  for (const proposition of propositions.liste) {
    egal(
      proposition.totaux.reduce((total, effectif) => total + effectif, 0),
      73,
      "chaque structure place tous les élèves"
    );
    egal(proposition.classes.length, 3);
    vrai(
      proposition.classes.every(composition => Object.keys(composition).length <= 2),
      "deux niveaux par classe au plus (max : 2)"
    );
    vrai(
      proposition.classes.every(composition => Object.values(composition).every(effectif => effectif >= 4)),
      "au moins 4 élèves d'un niveau dans une classe à plusieurs niveaux (min)"
    );
  }
  egal(propositions.liste[0].doubles, 0, "à l'équilibre, la meilleure n'a pas de cours double (26, 22, 25)");
  // un niveau déclaré « seul » (CE1) ne doit jamais partager sa classe
  const seul = Structure.proposer0({ ...ecole, generation: { n: 3, seuls: ["CE1"] } });
  vrai(
    seul.liste.every(proposition =>
      proposition.classes.every(composition => !("CE1" in composition) || Object.keys(composition).length === 1)
    ),
    "« jamais en double » tenu"
  );
  // un cours double souhaité (CP-CE1) doit apparaître dès la première structure
  const voulu = Structure.proposer0({ ...ecole, generation: { n: 3, voulus: ["CP-CE1"] } });
  egal(voulu.liste[0].manque, 0, "le cours double souhaité est dans la première structure");
  // les cas sans solution donnent un message clair
  egal(
    Structure.proposer0({ niveaux: [], classes: [], generation: {} }).message,
    "Indiquez d'abord les effectifs par niveau."
  );
  egal(
    Structure.proposer0({ niveaux: [{ n: "CP", effectif: 3 }], classes: [], generation: { n: 5 } }).message,
    "Il y a plus de classes que d'élèves."
  );
  // un dispositif (ULIS) ne s'ajoute pas au total des élèves à répartir
  const ulis = Structure.proposer0({
    niveaux: [
      { n: "CP", effectif: 20 },
      { n: "ULIS", effectif: 8 },
    ],
    classes: [],
    generation: { n: 1 },
  });
  egal(ulis.T, 20, "les élèves d'un dispositif (ULIS) ne sont pas comptés à part");
});

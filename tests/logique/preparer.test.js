// couvre: preparer/edt-grille.js preparer/edt-semaine.js preparer/conjugaison.js preparer/compteurs.js preparer/compteurs-formes.js preparer/structure-ecole.js
/* Préparer : la logique sans écran. Axe du temps de la grille horaire (bornes communes, bandes des pauses,
   hauteur tenue, aller-retour minutes ↔ position), place des activités (voies du cours double, activités en même temps
   côte à côte, chevauchements), durées lisibles, tableau de conjugaison d'un verbe, couleur des paliers d'un compteur,
   structures d'école proposées (tous les élèves placés, contraintes tenues, messages). Activités et effectifs fictifs ;
   l'écran reste vérifié dans le navigateur (edt_*, preparer_*, outils_preparer*, fiches_preparation). */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { FormesDesCompteurs } from "../../src/preparer/compteurs-formes.js";
import { EdtSemaine } from "../../src/preparer/edt-semaine.js";
import { GenConjug } from "../../src/preparer/conjugaison.js";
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
  const L = EdtGrille.mise([lundi, mardi], 600);
  egal(L.debut, 510);
  egal(L.fin, 720);
  egal(L.instants, [510, 555, 600, 615, 705, 720], "chaque horaire de la semaine est une borne");
  egal(L.bandes.length, 1, "la récréation commune aux deux jours est une bande");
  egal([L.bandes[0].debut, L.bandes[0].fin, L.bandes[0].midi], [600, 615, false]);
  vrai(Math.abs(L.total - 600) < 1, "la grille prend la hauteur donnée");
  vrai(L.y(510) === 0 && L.y(555) < L.y(600) && L.y(600) < L.y(615), "l'axe monte avec l'heure");
  for (const m of [520, 600, 650, 719]) vrai(Math.abs(L.minutes(L.y(m)) - m) < 1e-6, `aller-retour à ${m} min`);
  egal(EdtGrille.mise([lundi], 600).bandes, [], "un seul jour : pas de bande");
  const un = EdtGrille.mise([[act("08:30", "16:30")]], 500);
  egal([un.debut, un.fin, un.instants.length], [510, 990, 2], "une seule activité : ses deux bornes");
});
bloc("grille horaire : voies du cours double, activités en même temps, chevauchements", () => {
  const plan = [
    act("09:00", "10:00"),
    act("10:00", "11:00", { niveau: "CE1" }),
    act("10:00", "10:30"),
    act("11:00", "11:30"),
    act("11:00", "11:30", { parallele: true }),
  ];
  const p = EdtGrille.places(plan, ["CP", "CE1"]);
  egal(p.length, 5);
  const de = i => p.find(o => o.i === i);
  egal([de(0).x0, de(0).x1], [0, 1], "toute la classe, seule : les deux voies");
  egal([de(1).x0, de(1).x1], [0.5, 1], "une activité du CE1 : la voie du CE1");
  egal([de(2).x0, de(2).x1], [0, 0.5], "toute la classe pendant le CE1 : la voie libre");
  egal([de(3).x0, de(3).x1, de(4).x0, de(4).x1], [0, 0.5, 0.5, 1], "deux activités en même temps : côte à côte");
  vrai(!p.some(o => o.conflit), "rien ne se chevauche");
  const q = EdtGrille.places([act("09:00", "10:00"), act("09:30", "10:30")], ["CP"]);
  vrai(
    q.every(o => o.conflit),
    "deux activités de la classe au même moment : chevauchement"
  );
  const a = act("09:00", "10:00");
  vrai(!EdtGrille.chevauche([a], a), "une activité ne se chevauche pas elle-même");
  vrai(
    EdtGrille.chevauche([a, act("09:30", "09:45", { type: "pause" })], a),
    "une pause au milieu d'une activité : chevauchement"
  );
  vrai(
    !EdtGrille.chevauche([a, act("09:30", "09:45", { niveau: "CE1" })], a),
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
  const t = GenConjug.tableauVerbe({ verbe: "chanter", temps: "present" }, true);
  egal((t.match(/class="conjugaisonTableauLigne"/g) || []).length, 6);
  vrai(t.includes("chante") && t.includes("chantons") && t.includes("ils / elles"), "les formes du présent");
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
bloc("compteurs : couleur du cran selon les paliers (même réponse par GenCompteurs et CptF)", () => {
  const m = {
    crans: 20,
    paliers: [
      { limite: 25, couleur: "r" },
      { limite: 50, couleur: "o" },
      { limite: 100, couleur: "v" },
    ],
  };
  egal(
    [1, 5, 6, 10, 11, 20].map(k => FormesDesCompteurs.palier(m, k).couleur),
    ["r", "r", "o", "o", "v", "v"]
  );
  egal(
    [1, 5, 6, 10, 11, 20].map(k => GenCompteurs.palier(m, k).couleur),
    ["r", "r", "o", "o", "v", "v"]
  );
  egal(
    FormesDesCompteurs.palier({ crans: 10, paliers: [{ limite: 40, couleur: "a" }] }, 9).couleur,
    "a",
    "au-delà du dernier palier : le dernier"
  );
});
bloc("structure d'école : tous les élèves placés, contraintes tenues, messages", () => {
  const s = {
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
  const R = Structure.proposer0(s);
  egal(R.T, 73);
  vrai(R.liste.length > 0, "au moins une structure");
  // chaque structure proposée doit placer tous les élèves et respecter les contraintes (2 niveaux au plus, 4 élèves au moins par niveau)
  for (const p of R.liste) {
    egal(
      p.tot.reduce((a, v) => a + v, 0),
      73,
      "chaque structure place tous les élèves"
    );
    egal(p.classes.length, 3);
    vrai(
      p.classes.every(c => Object.keys(c).length <= 2),
      "deux niveaux par classe au plus (max : 2)"
    );
    vrai(
      p.classes.every(c => Object.values(c).every(v => v >= 4)),
      "au moins 4 élèves d'un niveau dans une classe à plusieurs niveaux (min)"
    );
  }
  egal(R.liste[0].doubles, 0, "à l'équilibre, la meilleure n'a pas de cours double (26, 22, 25)");
  // un niveau déclaré « seul » (CE1) ne doit jamais partager sa classe
  const seul = Structure.proposer0({ ...s, generation: { n: 3, seuls: ["CE1"] } });
  vrai(
    seul.liste.every(p => p.classes.every(c => !("CE1" in c) || Object.keys(c).length === 1)),
    "« jamais en double » tenu"
  );
  // un cours double souhaité (CP-CE1) doit apparaître dès la première structure
  const voulu = Structure.proposer0({ ...s, generation: { n: 3, voulus: ["CP-CE1"] } });
  egal(voulu.liste[0].manque, 0, "le cours double souhaité est dans la première structure");
  // les cas sans solution donnent un message clair
  egal(
    Structure.proposer0({ niveaux: [], classes: [], generation: {} }).msg,
    "Indiquez d'abord les effectifs par niveau."
  );
  egal(
    Structure.proposer0({ niveaux: [{ n: "CP", effectif: 3 }], classes: [], generation: { n: 5 } }).msg,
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

// couvre: journee/relais.js journee/seance-suivie.js journee/etapes-cochees.js journee/rangees-de-creneaux.js
/* Le relais de l'enseignant d'un niveau à l'autre : l'annonce d'après l'horloge ou d'après les coches, le clic qui coche les
   étapes finies, ce qu'on change pour aujourd'hui ; et la liste d'un jour, une colonne par niveau. Une leçon de lecture
   fictive de CP-CE1, un jeudi de 9 h à 9 h 40. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { maintenant } from "../../src/coeur/temps.js";
import { voiesDuMoment } from "../../src/journee/colonnes-du-moment.js";
import { Deroule, EcranJournee, etatJournee } from "../../src/journee/deroule.js";
import { changerLaPresence, cocherLesEtapes, etapesCochees } from "../../src/journee/etapes-cochees.js";
import { colonnesDeLaRangee, rangeesDeCreneaux } from "../../src/journee/rangees-de-creneaux.js";
import { passerLeRelais, prochainRelais } from "../../src/journee/relais.js";

const vraieHorloge = Date.now,
  decalage = maintenant().getTime() - Date.now(); // les tests de logique vivent déjà à une autre heure (page-vide.mjs)
EcranJournee.declarer({ rendre: () => undefined, oublier: () => undefined, oublierBilan: () => undefined });

const RELAIS = {
  CP: [{ avec: true, jusqua: 20 }, { avec: false }],
  CE1: [{ avec: false, jusqua: 20 }, { avec: true }],
};
const ETAPES_CP = "1. Son nouveau (20 min) · 2. Étiquettes (20 min)",
  ETAPES_CE1 = "1. Relire (10 min) · 2. Questions (10 min) · 3. Correction (20 min)";

/** L'horloge de la classe. @param {string} heure « HH:MM » */
function ilEst(heure) {
  const moment = new Date(`2026-11-05T${heure}`).getTime() - decalage;
  Date.now = () => moment;
}
/** Une classe de CP-CE1 qui commence la lecture à 9 h. @param {object} [reste] ce qui change dans le créneau */
function classe(reste = {}) {
  const lecture = {
    id: "lecture",
    titre: "Lecture",
    type: "francais",
    debut: "09:00",
    fin: "09:40",
    enseignant: RELAIS,
    contenu: ETAPES_CP,
    variantesParNiveau: { CE1: { titre: "Lecture", contenu: ETAPES_CE1 } },
    ...reste,
  };
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Bruno"], niveaux: ["CP", "CE1"] },
      edt: { jours: { jeudi: [lecture] } },
      fiches: { fiches: [] },
      "jour:2026-11-05": { date: "2026-11-05", absents: [] },
    },
  });
  Store.memoire.cj = { jours: {}, imports: {}, bilans: {} };
  ilEst("09:00");
  Deroule.ancrer();
}
/** Les colonnes de la carte, à cette heure. @param {string} heure */
function voiesA(heure) {
  ilEst(heure);
  return voiesDuMoment(etatJournee());
}
const annonce = heure => prochainRelais(voiesA(heure));
/** Les étapes cochées des CP et des CE1. */
const cochees = () => voiesA("09:12").map(voie => etapesCochees(Deroule.etat(), voie.activites[0].seance.cle));

bloc("sans coche, le relais suit l'horloge : il approche, il est là, puis l'annonce s'en va", () => {
  classe();
  egal(annonce("09:05"), { niveau: "CE1", dans: 15, pret: false });
  egal(annonce("09:18").dans, 2);
  egal(annonce("09:21"), { niveau: "CE1", dans: 0, pret: false }, "c'est l'heure");
  egal(annonce("09:25"), null, "trois minutes après, plus rien à dire");
});

bloc("un niveau qui a fini son travail seul attend l'enseignant", () => {
  classe();
  const [, ce1] = voiesA("09:12");
  Deroule.modifier(suivi => cocherLesEtapes(suivi, ce1.activites[0].seance.cle, [0, 1]));
  egal(annonce("09:12"), { niveau: "CE1", dans: 0, pret: true });
});

bloc("passer le relais coche ce qui est fini : l'enseignant est avec l'autre niveau", () => {
  classe();
  const voies = voiesA("09:12");
  Deroule.modifier(suivi => passerLeRelais(suivi, voies, "CE1"));
  egal(cochees(), [[0], [0, 1]]);
  egal(
    voiesA("09:12").map(voie => voie.avec),
    [false, true]
  );
  egal(annonce("09:12"), null, "aucun autre relais ce matin-là");
});

bloc("rien de réglé, ou un seul niveau réglé pareil : aucun relais", () => {
  classe({ enseignant: undefined });
  egal(annonce("09:05"), null);
  classe({ enseignant: { CP: [{ avec: true }], CE1: [{ avec: true }] } });
  egal(annonce("09:05"), null, "toute la classe ensemble");
});

bloc(
  "ce qu'on change en classe pour une étape passe devant l'emploi du temps ; un second clic revient au prévu",
  () => {
    classe();
    const [voieDesCp] = voiesA("09:05"),
      { cle } = voieDesCp.activites[0].seance;
    Deroule.modifier(suivi => changerLaPresence(suivi, cle, 0, false));
    egal(voiesA("09:05")[0].avec, false);
    Deroule.modifier(suivi => changerLaPresence(suivi, cle, 0, undefined));
    egal([voiesA("09:05")[0].avec, Deroule.etat().presences], [true, {}]);
  }
);

bloc("une séance sans étapes suit les moments de l'emploi du temps", () => {
  classe({ contenu: "", variantesParNiveau: undefined });
  egal(
    ["09:05", "09:30"].map(heure => voiesA(heure).map(voie => voie.avec)),
    [
      [true, false],
      [false, true],
    ]
  );
  const voies = voiesA("09:12");
  Deroule.modifier(suivi => passerLeRelais(suivi, voies, "CE1"));
  vrai(!Object.keys(Deroule.etat().etapes || {}).length, "rien à cocher, rien d'écrit");
  Date.now = vraieHorloge;
});

bloc("la liste d'un jour : une colonne par niveau, même quand un niveau enchaîne deux activités", () => {
  /** Une activité de français d'un niveau. */
  const creneau = (titre, debut, fin, niveau, reste = {}) => ({
      titre,
      debut,
      fin,
      type: "francais",
      niveau,
      ...reste,
    }),
    plan = [
      creneau("Dictée", "09:00", "09:20", "CE1"),
      creneau("Lecture", "09:00", "09:40", "CP"),
      creneau("Grammaire", "09:20", "09:40", "CE1"),
      creneau("Atelier", "09:10", "09:30", undefined, { parallele: true }),
    ],
    [rangee] = rangeesDeCreneaux(plan);
  const colonnes = colonnesDeLaRangee(rangee.k, plan).map(rangs => rangs.map(rang => plan[rang].titre));
  egal(colonnes.length, 3);
  vrai(
    colonnes.some(titres => titres.join() === "Dictée,Grammaire"),
    JSON.stringify(colonnes)
  );
  const deux = plan.slice(0, 3);
  egal(
    colonnesDeLaRangee([0, 1, 2], deux).map(rangs => rangs.map(rang => deux[rang].titre)),
    [["Lecture"], ["Dictée", "Grammaire"]],
    "dans l'ordre des niveaux de la classe"
  );
});

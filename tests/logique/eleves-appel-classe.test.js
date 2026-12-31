// couvre: eleves/appel.js eleves/appel-statistiques.js eleves/appel-historique.js eleves/eleves-et-appel.js eleves/classe-donnees.js
// couvre: eleves/tirage.js eleves/metiers.js eleves/cantine.js eleves/panneau-eleves.js
/* Élèves, compléments (eleves/) : l'appel d'un jour (bascule, absence prévue, correction), les statistiques d'absences
   d'un mois, les fichiers .csv, les changements de la liste de la classe (renommer, retirer, coller une nouvelle liste)
   et le tirage au sort avec une graine fixe. Prénoms fictifs. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import "../../src/coeur/stockage-fichiers.js"; // ajoute à Store la lecture des jours
import { CAL_DEFAUT, Calendrier, dateDuTexte } from "../../src/calendrier/calendrier.js";
import {
  appelAvecAbsencePrevue,
  appelBascule,
  appelCorrige,
  choixDeLaDemi,
  erreurDesDatesPrevues,
  joursDeClasseDeLEleve,
} from "../../src/eleves/eleves-et-appel.js";
import { Appel, appelDe, basculerAbsent } from "../../src/eleves/appel.js";
import "../../src/eleves/appel-historique.js"; // ajoute à Appel ses statistiques et son historique
import {
  apAppelDeLaDemi,
  apAppelValide,
  apChiffresDuMois,
  apDemisACompter,
  apLigneStatsEleve,
  apPct,
  apPluriel,
  apTableauNiveaux,
} from "../../src/eleves/appel-statistiques.js";
import { Metiers } from "../../src/eleves/metiers.js";
import { Tirage, titreDuBouton } from "../../src/eleves/tirage.js";
import {
  dateEcrite,
  eleveAjoute,
  eleveEfface,
  eleveMisAPart,
  eleveRetire,
  listeRemplacee,
  prenomChange,
  prenomLaisseDeCote,
  prenomNettoye,
  prenomsDuTexteColle,
} from "../../src/eleves/classe-donnees.js";
import { Classe } from "../../src/eleves/classe.js";

Store.memoire.cal = structuredClone(CAL_DEFAUT);
const CLASSE = ["Alice", "Bruno", "Chloé", "David"];
/* la classe de quatre élèves, un fichier du jour sans absent et un tirage neuf */
const classe = (extra = {}) => {
  Store.memoire.eleves = { liste: [...CLASSE], ...extra };
  Store.memoire[Store.cleJour()] = { date: "2026-11-05", absents: [] };
  Store.memoire.tirage = {};
  Tirage.prepare = null;
};
/* l'appel d'un jour sans aucun absent ni retard, dans sa forme actuelle */
const vide = () => ({
  matin: { absents: [], valide: null },
  motifs: {},
  retards: { matin: [], apm: [] },
});
const dateDe = texte => dateDuTexte(texte);

bloc("appel d'un jour : forme actuelle, ancien fichier, jour sans fichier", () => {
  egal(appelDe(undefined), { ...vide(), apm: null }, "jour sans fichier : aucun appel de l'après-midi");
  egal(appelDe({}).retards, { matin: [], apm: [] });
  const ancien = appelDe({ absents: ["Alice"] });
  egal(ancien.matin.absents, ["Alice"]);
  egal(ancien.apm.absents, ["Alice"], "ancien fichier avec des absents : valable aussi l'après-midi");
  egal(appelDe({ absents: [] }).apm, null, "ancien fichier sans absent : pas d'appel de l'après-midi");
  const original = { appel: { matin: { absents: ["Bruno"], valide: 5 } } };
  const copie = appelDe(original);
  copie.matin.absents.push("Chloé");
  egal(original.appel.matin.absents, ["Bruno"], "le fichier d'origine n'est pas modifié");
  egal(copie.retards.apm, [], "retards complétés");
});
bloc("bascule absent / présent : l'après-midi reprend le matin, un absent n'est plus en retard", () => {
  const depart = { ...vide(), matin: { absents: ["Alice"], valide: 1 }, retards: { matin: ["Bruno"], apm: ["Bruno"] } };
  const matin = appelBascule(depart, "matin", "Bruno");
  egal(matin.matin.absents, ["Alice", "Bruno"]);
  egal(matin.retards, { matin: [], apm: ["Bruno"] }, "devenu absent le matin : plus en retard le matin seulement");
  const retour = appelBascule(matin, "matin", "Bruno");
  egal(retour.matin.absents, ["Alice"], "un second appui le remet présent");
  const apm = appelBascule(depart, "apm", "Chloé");
  egal(apm.apm.absents, ["Alice", "Chloé"], "appel de l'après-midi créé d'après le matin");
  egal(apm.apm.valide, null);
  egal(depart.apm, undefined, "l'appel d'origine n'est pas modifié");
  egal(appelBascule(apm, "apm", "Alice").apm.absents, ["Chloé"]);
});
bloc("bascule absent : un prénom qui n'est plus dans Glacis n'entre pas dans l'appel du jour", () => {
  classe({ anciens: ["Emma"] });
  basculerAbsent("Zoé");
  egal(Store.get(Store.cleJour()).absents, []);
  basculerAbsent("Emma");
  basculerAbsent("Bruno");
  egal(Store.get(Store.cleJour()).absents, ["Emma", "Bruno"]);
});
bloc("demi-journées à compter : à venir aucune, passé les deux, aujourd'hui selon l'heure", () => {
  const auj = new Date(2026, 10, 5, 10, 20);
  egal(apDemisACompter(dateDe("2026-11-06"), auj, 600), []);
  egal(apDemisACompter(dateDe("2026-11-04"), auj, 600), ["matin", "apm"]);
  egal(apDemisACompter(dateDe("2026-11-05"), auj, 8 * 60 + 29), [], "avant 8 h 30");
  egal(apDemisACompter(dateDe("2026-11-05"), auj, 8 * 60 + 30), ["matin"]);
  egal(apDemisACompter(dateDe("2026-11-05"), auj, 13 * 60 + 44), ["matin"]);
  egal(apDemisACompter(dateDe("2026-11-05"), auj, 13 * 60 + 45), ["matin", "apm"]);
});
bloc("appel de la demi-journée d'un jour du registre, ancien fichier compris", () => {
  const matin = { absents: ["A"] },
    apm = { absents: ["B"] };
  egal(apAppelDeLaDemi({ appel: { matin, apm }, j: { appel: {} } }, "matin"), matin);
  egal(apAppelDeLaDemi({ appel: { matin, apm }, j: { appel: {} } }, "apm"), apm);
  egal(
    apAppelDeLaDemi({ appel: { matin, apm: null }, j: { appel: {} } }, "apm"),
    null,
    "appel du matin seul : rien l'après-midi"
  );
  egal(
    apAppelDeLaDemi({ appel: { matin, apm: null }, j: { absents: ["A"] } }, "apm"),
    matin,
    "ancien fichier : reprend le matin"
  );
});
bloc("pourcentages et pluriels des statistiques", () => {
  egal(apPct(0, 0), "—");
  egal(apPct(1, 8).replace(/\s/g, " "), "12,5 %");
  egal(apPct(3, 3).replace(/\s/g, " "), "100,0 %");
  egal(apPct(0, 10).replace(/\s/g, " "), "0,0 %");
  egal(
    [0, 1, 2].map(nombre => apPluriel(nombre, "arrivée")),
    ["0 arrivée", "1 arrivée", "2 arrivées"]
  );
  egal(
    ["Motif donné", "Raison familiale", "Autre"].map(motif => Appel.motivee(motif)),
    [true, true, true]
  );
  egal(
    ["Non précisé", "Sans nouvelles", "", undefined].map(motif => Appel.motivee(motif)),
    [false, false, false, false]
  );
});
bloc("absence prévue : dates contrôlées, jours de classe de l'élève inscrit", () => {
  const erreur = (debut, fin) => erreurDesDatesPrevues(debut, fin, "2026-11-05");
  egal(erreur("2026-11-06", "2026-11-10"), null);
  egal(erreur("2026-11-05", "2026-11-05"), null, "aujourd'hui compte");
  vrai(erreur("", "2026-11-10"), "début vide");
  vrai(erreur("2026-11-06", ""), "fin vide");
  vrai(erreur("2026-11-04", "2026-11-10"), "début avant aujourd'hui");
  vrai(erreur("2026-11-10", "2026-11-09"), "dates à l'envers");
  egal(erreur("2026-11-06", "2027-11-06"), null, "un an");
  vrai(erreur("2026-11-06", "2027-11-08"), "plus d'un an");
  classe({ dates: { Bruno: { entree: "2026-11-09" }, David: { sortie: "2026-11-06" } } });
  egal(
    joursDeClasseDeLEleve("Alice", "2026-11-02", "2026-11-09"),
    ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06", "2026-11-09"],
    "le mercredi et le week-end n'y sont pas"
  );
  egal(joursDeClasseDeLEleve("Bruno", "2026-11-02", "2026-11-10"), ["2026-11-09", "2026-11-10"], "entré le 9 novembre");
  egal(
    joursDeClasseDeLEleve("David", "2026-11-02", "2026-11-10"),
    ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"],
    "sorti le 6 novembre"
  );
  egal(joursDeClasseDeLEleve("Alice", "2026-10-19", "2026-10-30"), [], "vacances : aucun jour");
});
bloc("absence prévue sur l'appel d'un jour : matin seul, journée, motif et note", () => {
  const depart = {
    ...vide(),
    matin: { absents: ["Chloé"], valide: 1 },
    retards: { matin: ["Alice"], apm: ["Alice"] },
    motifs: { Alice: { motif: "Autre", note: "avant" } },
  };
  const matin = appelAvecAbsencePrevue(depart, { nom: "Alice", demi: "matin", motif: "Raison familiale", note: "" });
  egal(matin.matin, { absents: ["Chloé", "Alice"], valide: null });
  egal(
    matin.apm,
    { absents: ["Chloé"], valide: null },
    "l'après-midi est figé avant de modifier le matin : l'absence du matin ne déborde pas"
  );
  egal(matin.retards, { matin: [], apm: ["Alice"] });
  egal(
    matin.motifs.Alice,
    { motif: "Raison familiale", note: "avant" },
    "l'ancienne note est gardée si aucune nouvelle"
  );
  const journee = appelAvecAbsencePrevue(depart, {
    nom: "Alice",
    demi: "jour",
    motif: "Motif donné",
    note: "mot reçu",
  });
  egal(
    [journee.matin.absents, journee.apm.absents],
    [
      ["Chloé", "Alice"],
      ["Chloé", "Alice"],
    ]
  );
  egal(journee.motifs.Alice, { motif: "Motif donné", note: "mot reçu" });
  const encore = appelAvecAbsencePrevue(journee, { nom: "Alice", demi: "apm", motif: "Motif donné", note: "" });
  egal(encore.apm.absents, ["Chloé", "Alice"], "pas de doublon");
  egal(depart.matin.absents, ["Chloé"], "l'appel d'origine n'est pas modifié");
});
bloc("correction d'un élève : absent, en retard, présent ; motif et note", () => {
  /* départ : Alice absente le matin, Bruno en retard l'après-midi ; on les corrige et l'appel d'origine reste intact */
  const depart = {
    ...vide(),
    matin: { absents: ["Alice"], valide: 1 },
    apm: { absents: [], valide: 2 },
    retards: { matin: [], apm: ["Bruno"] },
    motifs: { Alice: { motif: "Motif donné" } },
  };
  egal(
    ["matin", "apm"].map(demi => choixDeLaDemi(depart, "Alice", demi)),
    ["abs", "ok"]
  );
  egal(
    ["matin", "apm"].map(demi => choixDeLaDemi(depart, "Bruno", demi)),
    ["ok", "ret"]
  );
  const reglages = { futur: false, motif: "Non précisé", note: "" };
  const corrige = appelCorrige(depart, "Alice", { matin: "ok", apm: "ret" }, reglages);
  egal(corrige.matin.absents, []);
  egal(corrige.retards, { matin: [], apm: ["Bruno", "Alice"] });
  egal(corrige.motifs, {}, "« Non précisé » sans note : la ligne est effacée");
  egal(corrige.matin.valide, 1, "un jour passé garde son appel validé");
  const futur = appelCorrige(
    depart,
    "Bruno",
    { matin: "abs", apm: "abs" },
    { futur: true, motif: "Raison familiale", note: "le matin" }
  );
  egal([futur.matin.absents, futur.apm.absents], [["Alice", "Bruno"], ["Bruno"]]);
  egal([futur.matin.valide, futur.apm.valide], [null, null], "jour à venir : appel à valider de nouveau");
  egal(futur.retards.apm, [], "plus en retard");
  egal(futur.motifs.Bruno, { motif: "Raison familiale", note: "le matin" });
  egal(depart.matin.absents, ["Alice"], "l'appel d'origine n'est pas modifié");
  const sansApm = { ...vide(), matin: { absents: ["Alice"], valide: null } };
  egal(
    appelCorrige(sansApm, "Alice", { matin: "abs", apm: "ok" }, reglages).apm,
    undefined,
    "après-midi inchangé : pas d'appel créé"
  );
  egal(
    appelCorrige(sansApm, "Alice", { matin: "abs", apm: "abs" }, reglages).apm.absents,
    ["Alice"],
    "après-midi changé : appel créé d'après le matin"
  );
  egal(appelCorrige(sansApm, "Alice", { matin: "ok", apm: "ok" }, { ...reglages, note: "mot reçu" }).motifs.Alice, {
    motif: "Non précisé",
    note: "mot reçu",
  });
});
/* trois jours de classe : mardi 3 (appel complet), jeudi 5 (matin seulement, après-midi pas commencé), vendredi 6 (sans appel) */
const jourDuRegistre = (date, appel, demis, plus = {}) => ({
  date: dateDe(date),
  j: appel ? { appel } : null,
  prevu: false,
  appel: appel ? appelDe({ appel }) : null,
  fait: !!appel,
  demis,
  ...plus,
});
bloc("statistiques du mois : possibles, absences motivées ou non, retards, demi-journées sans appel", () => {
  classe({ dates: { David: { entree: "2026-11-05" } } }); // David arrive le jeudi 5
  const mardi = jourDuRegistre(
    "2026-11-03",
    {
      matin: { absents: ["Alice", "Bruno"], valide: 1 },
      apm: { absents: ["Alice"], valide: 1 },
      motifs: { Alice: { motif: "Motif donné" }, Bruno: { motif: "Sans nouvelles" } },
      retards: { matin: ["Chloé"], apm: [] },
    },
    ["matin", "apm"]
  );
  const jeudi = jourDuRegistre("2026-11-05", { matin: { absents: [], valide: 1 } }, ["matin"]);
  const vendredi = jourDuRegistre("2026-11-06", null, ["matin", "apm"], { fait: false });
  const bilan = Appel.stats([mardi, jeudi, vendredi], "2026-11-01", "2026-11-30");
  egal(bilan.noms, ["Alice", "Bruno", "Chloé", "David"]);
  egal(bilan.demis, 5);
  egal(bilan.sansAppel, 2, "vendredi : matin et après-midi sans appel");
  egal(bilan.par.Alice, { possibles: 5, abs: 2, mot: 2, sansMotif: 0, ret: 0 });
  egal(
    bilan.par.Bruno,
    { possibles: 5, abs: 1, mot: 0, sansMotif: 1, ret: 0 },
    "« sans nouvelles » : absence sans motif"
  );
  egal(bilan.par.Chloé, { possibles: 5, abs: 0, mot: 0, sansMotif: 0, ret: 1 });
  egal(
    bilan.par.David.possibles,
    3,
    "David n'est compté qu'à partir de son entrée (jeudi : 1 demi-journée, vendredi : 2)"
  );
  egal([bilan.possibles, bilan.abs, bilan.mot, bilan.sansMotif, bilan.ret], [18, 3, 2, 1, 1]);
  egal(bilan.debutMois, 3, "David n'est pas encore là le 1er");
  egal(bilan.finMois, 4);
  egal(bilan.arrivees, 1, "David est arrivé en cours de mois");
  egal(bilan.departs, 0);
});
bloc("statistiques : classe vide, mois sans jour de classe, élève parti", () => {
  Store.memoire.eleves = { liste: [] };
  const rien = Appel.stats([], "2026-11-01", "2026-11-30");
  egal([rien.noms, rien.possibles, rien.abs, rien.demis, rien.debutMois, rien.finMois], [[], 0, 0, 0, 0, 0]);
  classe({ dates: { Bruno: { sortie: "2026-11-04" } }, anciens: ["Zoé"] });
  Store.memoire.eleves.dates.Zoé = { sortie: "2026-10-15" };
  const mardi = jourDuRegistre(
    "2026-11-03",
    { matin: { absents: [], valide: 1 }, apm: { absents: ["Bruno"], valide: 1 } },
    ["matin", "apm"]
  );
  const jeudi = jourDuRegistre("2026-11-05", { matin: { absents: [], valide: 1 } }, ["matin"]);
  const bilan = Appel.stats([mardi, jeudi], "2026-11-01", "2026-11-30");
  egal(bilan.noms.includes("Zoé"), false, "parti avant le mois : absent des statistiques");
  egal(bilan.par.Bruno.possibles, 2, "Bruno est parti le 4 : ni le jeudi ni après");
  egal(bilan.departs, 1);
  egal(bilan.finMois, 3, "à la date du dernier jour de classe du mois");
  egal(bilan.sansAppel, 0);
  const jourPrevu = jourDuRegistre(
    "2026-11-20",
    { matin: { absents: ["Alice"], valide: null }, apm: { absents: ["Alice"], valide: null } },
    [],
    { prevu: true }
  );
  egal(
    Appel.stats([jourPrevu], "2026-11-01", "2026-11-30").abs,
    0,
    "un jour à venir (aucune demi-journée à compter) ne compte pas"
  );
});
bloc("état d'un élève dans une demi-journée : absent, prévu, en retard, présent, sans appel", () => {
  classe();
  const x = jourDuRegistre(
    "2026-11-03",
    {
      matin: { absents: ["Alice"], valide: 1 },
      apm: { absents: [], valide: 1 },
      retards: { matin: ["Bruno"], apm: [] },
    },
    ["matin", "apm"]
  );
  egal(
    [
      Appel.etat(x, "Alice", "matin"),
      Appel.etat(x, "Bruno", "matin"),
      Appel.etat(x, "Chloé", "matin"),
      Appel.etat(x, "Alice", "apm"),
    ],
    ["abs", "ret", "ok", "ok"]
  );
  egal(Appel.etat({ ...x, prevu: true }, "Alice", "matin"), "prevue");
  egal(Appel.etat({ ...x, prevu: true }, "Chloé", "matin"), "", "jour à venir : rien à dire d'un élève présent");
  egal(Appel.etat({ ...x, appel: null }, "Alice", "matin"), "", "appel non fait");
  const matinSeul = jourDuRegistre("2026-11-03", { matin: { absents: ["Alice"], valide: 1 } }, ["matin", "apm"]);
  egal(Appel.etat(matinSeul, "Alice", "apm"), "", "appel de l'après-midi non fait");
});
bloc("fichiers .csv : statistiques et grille du mois, motifs entre parenthèses", () => {
  classe({ dates: { David: { entree: "2026-11-05" } } });
  const mardi = jourDuRegistre(
    "2026-11-03",
    {
      matin: { absents: ["Alice"], valide: 1 },
      apm: { absents: [], valide: 1 },
      motifs: { Alice: { motif: "Motif donné" } },
      retards: { matin: [], apm: ["Bruno"] },
    },
    ["matin", "apm"]
  );
  const jours = [mardi];
  const bilan = Appel.stats(jours, "2026-11-01", "2026-11-30");
  const stats = Appel.lignesCsvStats(bilan);
  egal(stats[0].length, 10);
  egal(stats[1].slice(0, 2), ["Alice", "CP"]);
  egal(
    stats.find(([titre]) => titre === "Classe")[4],
    6,
    "présences possibles de la classe : trois élèves, deux demi-journées"
  );
  egal(stats.at(-3), ["Absences (demi-journées)", 1]);
  const grille = Appel.lignesCsvGrille(bilan, jours);
  egal(
    grille[0].join(";"),
    "Élève;2026-11-03 matin;2026-11-03 après-midi;Absences motivées;Absences sans motif;Retards"
  );
  egal(grille[1], ["Alice", "Absent (Motif donné)", "", 1, 0, 0]);
  egal(grille[2], ["Bruno", "", "Retard", 0, 0, 1]);
  egal(grille[4], ["David", "non inscrit", "non inscrit", 0, 0, 0], "pas encore dans la classe");
  const prevu = Appel.lignesCsvGrille(Appel.stats([], "2026-11-01", "2026-11-30"), [
    jourDuRegistre("2026-11-20", { matin: { absents: ["Chloé"], valide: null } }, [], { prevu: true }),
  ]);
  egal(prevu[3].slice(0, 3), ["Chloé", "Absence prévue", ""], "absence annoncée pour un jour à venir");
});
bloc("liste de la classe : prénoms nettoyés, collés, et ceux écrits deux fois", () => {
  egal([prenomNettoye("  Léa   Marie "), prenomNettoye(null), prenomNettoye(undefined)], ["Léa Marie", "", ""]);
  egal(
    prenomsDuTexteColle("Alice\r\nbruno; Chloé\tDavid\n\n  \nALICE\nÉmilie\nemilie"),
    { prenoms: ["Alice", "bruno", "Chloé", "David", "Émilie"], doublons: ["Alice", "Émilie"] },
    "deux élèves peut-être : ils ne disparaissent pas en silence"
  );
  egal(prenomsDuTexteColle("\n \n"), { prenoms: [], doublons: [] });
});
bloc("élève renommé : liste, hors tirage, anciens et dates suivent", () => {
  classe({ horsTirage: ["Alice"], anciens: ["Alice"], dates: { Alice: { entree: "2026-09-01" } } });
  const donnees = structuredClone(Store.memoire.eleves);
  prenomChange(donnees, "Alice", "Alicia");
  egal(donnees.liste, ["Alicia", "Bruno", "Chloé", "David"]);
  egal([donnees.horsTirage, donnees.anciens], [["Alicia"], ["Alicia"]]);
  egal(donnees.dates, { Alicia: { entree: "2026-09-01" } });
  classe({ niveaux: ["CP", "CE1"], niveau: { Alice: "CE1", Bruno: "CP" } });
  const double = structuredClone(Store.memoire.eleves);
  prenomChange(double, "Alice", "Alicia");
  egal(double.niveau, { Bruno: "CP", Alicia: "CE1" }, "cours double : le niveau suit");
  const deCote = { liste: ["Zoé"], oublies: ["Zoe", "Lou"] };
  prenomChange(deCote, "Zoe", "Zoé");
  egal([deCote.liste, deCote.oublies], [["Zoé"], ["Lou"]], "laissé de côté puis rendu à son élève : plus de trace");
  const sans = { liste: ["A", "B"] };
  prenomChange(sans, "A", "C");
  egal(
    sans,
    { liste: ["C", "B"], horsTirage: [], anciens: [] },
    "listes absentes : créées vides, pas de date inventée"
  );
});
bloc("élève retiré : ancien élève avec sa date de sortie, historique gardé", () => {
  classe({ horsTirage: ["Bruno"], dates: { Bruno: { entree: "2026-10-01" } } });
  const donnees = structuredClone(Store.memoire.eleves);
  eleveRetire(donnees, "Bruno", "2026-11-04");
  egal(donnees.liste, ["Alice", "Chloé", "David"]);
  egal(donnees.horsTirage, []);
  egal(donnees.anciens, ["Bruno"]);
  egal(donnees.dates.Bruno, { entree: "2026-10-01", sortie: "2026-11-04" });
  eleveRetire(donnees, "Bruno", "2026-11-05");
  egal(donnees.anciens, ["Bruno"], "retiré deux fois : une seule fois dans les anciens");
  eleveRetire(donnees, "Alice", "2026-11-04");
  egal(donnees.dates.Alice.entree, Calendrier.data().debut, "entrée par défaut : la rentrée");
});
bloc(
  "prénom sans élève laissé de côté : il n'est noté qu'une fois, et ne l'est plus s'il arrive dans la classe",
  () => {
    const donnees = { liste: ["Alice"] };
    prenomLaisseDeCote(donnees, "Zoé");
    prenomLaisseDeCote(donnees, "Zoé");
    egal(donnees, { liste: ["Alice"], oublies: ["Zoé"] });
    listeRemplacee(donnees, ["Alice", "Zoé"], "2026-11-05");
    egal(donnees.oublies, []);
  }
);
bloc("élève effacé : rien de lui ne reste dans la liste de la classe, pas même son prénom", () => {
  const donnees = {
    liste: ["Alice", "Bruno"],
    horsTirage: ["Zoé", "Alice"],
    anciens: ["Zoé", "Yanis"],
    oublies: ["Zoé"],
    dates: { Zoé: { entree: "2026-09-01" }, Alice: { entree: "2026-09-01" } },
    niveau: { Zoé: "CP", Bruno: "CE1" },
  };
  eleveEfface(donnees, "Zoé");
  egal(donnees, {
    liste: ["Alice", "Bruno"],
    horsTirage: ["Alice"],
    anciens: ["Yanis"],
    oublies: [],
    dates: { Alice: { entree: "2026-09-01" } },
    niveau: { Bruno: "CE1" },
  });
});
bloc("un nouvel élève prend un prénom connu : l'autre reçoit un nom à part, avec ses dates", () => {
  classe({ anciens: ["Zoé"], dates: { Zoé: { entree: "2026-09-01", sortie: "2026-10-02" } } });
  const donnees = structuredClone(Store.memoire.eleves);
  eleveMisAPart(donnees, "Zoé", "Zoé (jusqu'au 02/10/2026)", "2026-11-05");
  egal(donnees.anciens, ["Zoé (jusqu'au 02/10/2026)"]);
  egal(donnees.dates, { "Zoé (jusqu'au 02/10/2026)": { entree: "2026-09-01", sortie: "2026-10-02" } });
  eleveMisAPart(donnees, "Alice", "Alice (jusqu'au 05/11/2026)", "2026-11-05");
  egal(donnees.liste, ["Bruno", "Chloé", "David"], "encore dans la classe : l'élève en sort");
  egal(donnees.dates["Alice (jusqu'au 05/11/2026)"].sortie, "2026-11-05");
  eleveMisAPart(donnees, "Yanis", "Yanis (avant le 05/11/2026)", "2026-11-05");
  egal(donnees.oublies, ["Yanis (avant le 05/11/2026)"], "sans élève : laissé de côté, pas compté au registre");
  eleveAjoute(donnees, "Zoé", "2026-11-05");
  egal(donnees.dates.Zoé, { entree: "2026-11-05" }, "la nouvelle commence à son entrée");
});
bloc("nouvelle liste collée : les partants deviennent anciens, les arrivants entrent aujourd'hui", () => {
  classe({ horsTirage: ["Alice", "David"], anciens: ["Zoé"], dates: { Alice: { entree: "2026-09-01" } } });
  const donnees = structuredClone(Store.memoire.eleves);
  listeRemplacee(donnees, ["Bruno", "Chloé", "Zoé", "Éva"], "2026-11-05");
  egal(donnees.liste, ["Bruno", "Chloé", "Zoé", "Éva"]);
  egal(donnees.horsTirage, [], "Alice et David sont partis");
  egal(donnees.anciens, ["Alice", "David"], "Zoé revient : plus ancienne");
  egal(donnees.dates.Alice, { entree: "2026-09-01", sortie: "2026-11-05" });
  egal(donnees.dates.David.sortie, "2026-11-05");
  egal(donnees.dates.Zoé, { entree: Calendrier.data().debut }, "Zoé garde sa date d'entrée : ici, la rentrée");
  egal(donnees.dates.Éva, { entree: "2026-11-05" });
  egal(donnees.dates.Bruno, undefined, "Bruno reste : rien à changer");
});
bloc("date d'entrée ou de sortie : une sortie effacée retire la date", () => {
  classe({ dates: { Alice: { entree: "2026-09-01", sortie: "2026-11-04" } } });
  const donnees = structuredClone(Store.memoire.eleves);
  dateEcrite(donnees, "Alice", "sortie", "");
  egal(donnees.dates.Alice, { entree: "2026-09-01" });
  dateEcrite(donnees, "Alice", "entree", "2026-09-07");
  egal(donnees.dates.Alice.entree, "2026-09-07");
  dateEcrite(donnees, "Alice", "entree", "");
  egal(donnees.dates.Alice.entree, "2026-09-07", "une entrée vide n'efface rien");
  dateEcrite(donnees, "Bruno", "sortie", "2026-11-06");
  egal(donnees.dates.Bruno, { entree: Calendrier.data().debut, sortie: "2026-11-06" });
});
/* un générateur de nombres au hasard à graine fixe (mulberry32) : même graine, même tirage */
const graine = depart => {
  let etat = depart;
  return () => {
    etat = (etat + 0x6d2b79f5) | 0;
    let brouille = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    brouille = (brouille + Math.imul(brouille ^ (brouille >>> 7), 61 | brouille)) ^ brouille;
    return ((brouille ^ (brouille >>> 14)) >>> 0) / 4294967296;
  };
};
/* lance l'action avec Math.random remplacé par la suite à graine fixe, puis le remet */
const avecGraine = (depart, action) => {
  const origine = Math.random;
  Math.random = graine(depart);
  try {
    return action();
  } finally {
    Math.random = origine;
  }
};
bloc("tirage avec une graine fixe : toujours le même, et équitable sur un tour complet", () => {
  /* un tour complet de tirages avec une graine donnée : les choix, dans l'ordre */
  const suite = depart =>
    avecGraine(depart, () => {
      classe();
      return CLASSE.map(() => Tirage.choisir().choix[0]);
    });
  egal(suite(7), suite(7), "même graine, même tirage");
  for (let depart = 1; depart <= 200; depart++)
    egal([...suite(depart)].sort(), [...CLASSE].sort(), `graine ${depart} : chacun une fois par tour`);
  vrai(
    new Set([1, 2, 3, 4, 5, 6, 7, 8].map(depart => suite(depart).join())).size > 1,
    "des graines différentes donnent des ordres différents"
  );
});
bloc(
  "tirage avec une graine fixe : plusieurs élèves, préparé d'abord, niveau choisi, nouveau tour sans répétition",
  () => {
    for (let depart = 1; depart <= 100; depart++)
      avecGraine(depart, () => {
        classe({ horsTirage: ["David"] });
        Store.memoire.tirage.nombre = 2;
        Tirage.prepare = "David";
        const premier = Tirage.choisir().choix;
        vrai(
          premier.includes("David") && premier.length === 2 && new Set(premier).size === 2,
          `graine ${depart} : ${premier}`
        );
        const passes = Tirage.etat().passes;
        egal(passes.length, 2);
        const deuxieme = Tirage.choisir().choix;
        vrai(
          !deuxieme.some(nom => passes.includes(nom)) || passes.length + deuxieme.length > 3,
          "pas de répétition tant que le tour n'est pas fini"
        );
      });
  }
);
bloc("tirage : l'état ne garde que les élèves encore dans la classe", () => {
  classe();
  Store.memoire.tirage = { passes: ["Alice", "Parti"], nombre: 2 };
  egal(Tirage.etat().passes, ["Alice"]);
  egal(Tirage.etat().nombre, 2);
  egal(titreDuBouton(true, true), "Absent·e à l'appel");
  egal(titreDuBouton(false, true), "Déjà tiré·e dans ce tour");
  egal(titreDuBouton(false, false), "");
});

/** Le texte d'un morceau de page, sans ses balises. */
const texteDe = morceau =>
  String(morceau)
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#39;", "'")
    .replace(/\s+/g, " ")
    .trim();

bloc("élève renommé : métiers passés et du jour, cantine, tirage, groupes ; un doublon est refusé", async () => {
  classe({ horsTirage: ["Bruno"] });
  Store.memoire.metiers = {
    postes: [{ id: "date", nom: "Date", nombre: 1 }],
    semaines: { "2026-10-12": { date: ["Bruno"] }, "2026-11-02": { date: ["Alice"] } },
    exclus: ["Bruno"],
  };
  Store.memoire.cantine = { habitudes: { lundi: ["Alice", "Bruno"] }, inscriptions: { "2026-11-06": ["Bruno"] } };
  Store.memoire.prefs = { groupes: { exclus: ["Bruno"], jamais: [["Bruno", "Chloé"]] } };
  Store.memoire.tirage = { passes: ["Bruno"], nombre: 1 };
  Store.memoire[Store.cleJour()] = {
    date: "2026-11-05",
    absents: ["Bruno"],
    remplacements: { Bruno: "David", Alice: "Bruno" },
    cantine: { liste: ["Bruno"] },
    groupes: { groupes: [["Alice", "Bruno"]], aPlacer: ["Bruno"] },
  };
  Classe.rendre = () => {}; // la fenêtre de la classe n'est pas ouverte
  await Classe.renommer("Bruno", "  chloe ");
  egal(Store.get("eleves").liste, CLASSE, "déjà pris, aux accents près");
  await Classe.renommer("Bruno", " Basile ");
  const jour = Store.get(Store.cleJour());
  egal(Store.get("eleves").liste, ["Alice", "Basile", "Chloé", "David"]);
  egal(Store.get("metiers").semaines["2026-10-12"], { date: ["Basile"] });
  egal([Store.get("metiers").exclus, Store.get("tirage").passes], [["Basile"], ["Basile"]]);
  egal(Store.get("cantine"), {
    habitudes: { lundi: ["Alice", "Basile"] },
    inscriptions: { "2026-11-06": ["Basile"] },
  });
  egal(Store.get("prefs").groupes, { exclus: ["Basile"], jamais: [["Basile", "Chloé"]] });
  egal([jour.absents, jour.remplacements], [["Basile"], { Basile: "David", Alice: "Basile" }]);
  egal([jour.cantine.liste, jour.groupes], [["Basile"], { groupes: [["Alice", "Basile"]], aPlacer: ["Basile"] }]);
});

bloc("élève retiré : il quitte les métiers de la semaine et la cantine, son passé reste", () => {
  classe();
  Store.memoire.metiers = {
    postes: [{ id: "date", nom: "Date", nombre: 1 }],
    semaines: { "2026-10-12": { date: ["Bruno"] }, "2026-11-02": { date: ["Bruno"] } },
    exclus: ["Bruno"],
  };
  Metiers.retirerEleve("Bruno");
  egal(Store.get("metiers").semaines, { "2026-10-12": { date: ["Bruno"] }, "2026-11-02": { date: [] } });
  egal(Store.get("metiers").exclus, []);
});

bloc(
  "tableaux du registre : arrivée et départ dans le mois, niveaux, taux ; un mois vide ne divise pas par zéro",
  () => {
    classe({
      niveaux: ["CP", "CE1"],
      niveau: { Bruno: "CE1" },
      dates: { Bruno: { entree: "2026-11-12", sortie: "2026-11-20" }, Chloé: { sortie: "2026-12-04" } },
    });
    const totaux = (possibles, abs, mot, sansMotif, ret) => ({ possibles, abs, mot, sansMotif, ret });
    const bilan = {
      ...totaux(60, 6, 4, 2, 1),
      noms: ["Alice", "Bruno"],
      par: { Alice: totaux(40, 2, 2, 0, 1), Bruno: totaux(20, 4, 2, 2, 0) },
      sansAppel: 3,
      demis: 40,
      debutMois: 1,
      finMois: 1,
      arrivees: 1,
      departs: 2,
    };
    const ligne = eleve => texteDe(apLigneStatsEleve(bilan, eleve, "2026-11-01", "2026-11-30"));
    egal(ligne("Alice"), "Alice CP tout le mois 40 2 · 2 95,0 % 1");
    egal(ligne("Bruno"), "Bruno CE1 depuis le 12, jusqu'au 20 20 2 2 4 80,0 % ·");
    egal(ligne("Chloé"), "Chloé CP 0 · · · — ·", "sans bilan, partie plus tard que le mois");
    vrai(texteDe(apTableauNiveaux(bilan)).endsWith("CP 1 40 2 0 2 5,0 % 95,0 % CE1 1 20 2 2 4 20,0 % 80,0 %"));
    const chiffres = texteDe(apChiffresDuMois(bilan, [{ demis: ["matin"] }, { demis: [] }]));
    vrai(chiffres.includes("1 au début · 1 en fin de mois · 1 arrivée · 2 départs"), chiffres);
    vrai(chiffres.includes("1 jour · 3 sans appel") && chiffres.includes("10,0 % d'absence effective"), chiffres);
    egal(
      [null, { matin: { valide: null } }, { matin: { valide: "8h40" }, apm: { valide: "13h50" } }].map(apAppelValide),
      ["—", "––", "✓✓"]
    );
  }
);

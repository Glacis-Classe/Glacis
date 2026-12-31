// couvre: preparer/edt-horaires.js preparer/edt-semaine.js
/* Volume horaire et horaires officiels (preparer/edt-horaires.js) : quelle grille pour quel niveau et quelle année,
   dans quel domaine compte chaque activité, récréations réparties, écart à la cible, cibles modifiées. */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { EdtSemaine } from "../../src/preparer/edt-semaine.js";
import { activiteDuNiveau, EdtHoraires } from "../../src/preparer/edt-horaires.js";

/* les niveaux de la classe, comme les Réglages les écrivent (lus par niveauxClasse de eleves/eleves-et-appel.js) */
const classe = (...niveaux) => (Store.memoire.eleves = { liste: [], niveaux });
classe("CP");
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/* les codes des domaines, écrits en toutes lettres pour les clés des tableaux */
const FRANCAIS = "fr",
  MATHS = "ma",
  LANGUES = "lv";
const horaires = EdtHoraires;
const creneau = (debut, fin, type, plus = {}) => ({ debut, fin, titre: type, type, ...plus });
const edt = (extra = {}) => (Store.memoire.edt = { jours: {}, types: {}, ...extra });
/* 24 h comme dans une semaine de 4 jours : on ne vérifie ici que les proportions */
const jourType = () => [
  creneau("08:30", "09:30", "francais"),
  creneau("09:30", "10:15", "maths"),
  creneau("10:15", "10:30", "pause", { titre: "Récréation" }),
  creneau("10:30", "11:00", "eps"),
  creneau("11:30", "13:30", "pause", { titre: "Pause méridienne" }),
];

bloc("grille officielle selon le niveau et l'année de la rentrée", () => {
  egal(horaires.grille("CP", 2025), "c2_2015");
  egal(horaires.grille("CP", 2026), "c2_2026");
  egal(horaires.grille("CE1", 2026), "c2_2015", "CE1 et CE2 : nouvelle grille à la rentrée 2027");
  egal(horaires.grille("CE2", 2027), "c2_2026");
  egal(horaires.grille("CM1", 2020), "c3");
  egal(horaires.grille("CM2", 2030), "c3");
  egal(horaires.grille("GS", 2026), null, "maternelle : pas de répartition");
  egal(horaires.grille(undefined, 2026), null);
});
bloc("année de la rentrée : depuis le début de l'année scolaire du calendrier", () => {
  edt();
  egal(horaires.annee(), 2026);
  Store.memoire.cal.debut = "2027-01-04"; // une année commencée après le 1er janvier compte pour la précédente
  egal(horaires.annee(), 2026);
  Store.memoire.cal.debut = "2027-09-01";
  egal(horaires.annee(), 2027);
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
});
bloc("heures visées : la grille officielle, puis les cibles modifiées de la classe", () => {
  edt();
  egal(horaires.cibles("CP").fr, 600);
  egal(horaires.cibles("CP").sci, 70, "grille de 2026");
  egal(horaires.cibles("CM2").hge, 150);
  egal(horaires.cibles("GS"), null);
  edt({ cibles: { CP: { [FRANCAIS]: 540 }, CE1: { [MATHS]: 200 } } });
  egal(horaires.cibles("CP").fr, 540);
  egal(horaires.cibles("CP").ma, 300, "les autres domaines gardent l'officiel");
  egal(horaires.cibles("CM1").fr, 480, "un autre niveau n'est pas touché");
});
bloc("les grilles officielles font 24 h de classe, récréations comprises", () => {
  const total = grille => Object.values(horaires.GRILLES[grille].h).reduce((somme, minutes) => somme + minutes, 0);
  egal(total("c2_2015"), 1440);
  egal(total("c2_2026"), 1440);
  egal(total("c3"), 1440);
  egal(
    Object.keys(horaires.GRILLES.c2_2026.h).sort(),
    Object.keys(horaires.COURT)
      .filter(cle => cle !== "qlm")
      .sort()
  );
});
bloc("part de « Questionner le monde » : choix de l'activité, titre, nom de matière, pictogramme", () => {
  egal(
    horaires.partQlm({ domaine: "hge", titre: "Le vivant", icone: "loupe" }),
    "hge",
    "le choix fait sur l'activité prime"
  );
  egal(horaires.partQlm({ domaine: "sci" }), "sci");
  egal(horaires.partQlm({ domaine: "moitie", titre: "Histoire" }), "moitie");
  egal(horaires.partQlm({ titre: "Le vivant : les plantes" }), "sci");
  egal(horaires.partQlm({ titre: "L'espace et le temps" }), "hge");
  egal(horaires.partQlm({ titre: "Les objets du passé et l'histoire" }), "moitie", "mots des deux côtés : partagé");
  egal(horaires.partQlm({ titre: "Atelier", icone: "loupe" }), "sci", "loupe enregistrée autrefois");
  egal(horaires.partQlm({ titre: "Robotique" }), "sci", "sans loupe enregistrée : le titre qui la donnait");
  egal(horaires.partQlm({ titre: "Atelier", icone: "globe" }), "moitie");
  egal(
    horaires.partQlm({ titre: "Histoire / Sciences" }),
    "moitie",
    "des deux côtés, même si le titre donnait la loupe"
  );
  egal(horaires.partQlm({ titre: "Atelier" }, "Géographie du quartier"), "hge", "nom de la matière");
  egal(horaires.partQlm(undefined), "moitie");
});
bloc("domaine d'une activité : matières de base, EMC, musique avec les arts, matière créée", () => {
  edt({ types: { "x-piscine": { nom: "Piscine", icone: "vague" }, "x-zzz": { nom: "Zzz", icone: "etoile" } } });
  const domaine = (type, grille = "c2_2026") => horaires.domaine(type, "", grille);
  egal(
    ["francais", "maths", "anglais", "eps", "arts", "musique"].map(type => domaine(type)),
    ["fr", "ma", "lv", "eps", "art", "art"]
  );
  egal(domaine("emc"), "hge", "grille de 2026 : EMC avec l'histoire-géographie");
  egal(domaine("emc", "c2_2015"), "qlm", "grille de 2015 : EMC avec QLM");
  egal(domaine("qlm", "c2_2015"), "qlm");
  egal(domaine("qlm"), "sci", "sans choix ni pictogramme : moitié-moitié, les sciences passent en premier à égalité");
  egal(horaires.domaine("qlm", "loupe", "c2_2026"), "sci");
  egal(domaine("x-piscine"), "eps", "matière créée : domaine deviné d'après son nom");
  egal(domaine("x-zzz"), null, "matière inconnue : hors domaines");
  egal(domaine("pause"), null);
  egal(horaires.parts("qlm", { type: "qlm" }, "c2_2026"), { sci: 0.5, hge: 0.5 });
  egal(horaires.parts("qlm", { type: "qlm", domaine: "sci" }, "c3"), { sci: 1 });
});
bloc("une activité de « questionner le monde » et les grilles qui le partagent", () => {
  edt({ types: { "x-sciences": { nom: "Sciences", icone: "loupe" } } });
  egal(horaires.estQlm({ type: "qlm" }), true);
  egal(horaires.estQlm({ type: "x-sciences" }), true, "matière créée : devinée d'après son nom");
  egal(horaires.estQlm({ type: "maths" }), false);
  egal(horaires.estQlm({ type: "rituel", compte: "qlm" }), true, "rituel compté dans la matière");
  classe("CP");
  egal(horaires.partage(), true, "grille de 2026 : sciences et histoire-géographie séparées");
  classe("CE1");
  egal(horaires.partage(), false, "CE1 en 2026-2027 : « questionner le monde » entier");
  classe("CE1", "CP");
  egal(horaires.partage(), true);
  classe("GS");
  egal(horaires.partage(), false, "maternelle : pas de grille");
  classe("CP");
});
bloc("durée de l'activité d'un niveau : en parallèle, autre niveau, cours double", () => {
  const classeEntiere = creneau("09:00", "10:00", "francais"),
    ce1 = creneau("09:00", "10:00", "maths", { niveau: "CE1" }),
    creneauCp = creneau("09:00", "10:00", "maths", { niveau: "CP" }),
    parallele = creneau("09:00", "10:00", "eps", { parallele: true });
  const jour = [classeEntiere, ce1, creneauCp, parallele];
  egal(activiteDuNiveau(parallele, jour, "CP", false), false, "en parallèle : jamais comptée en plus");
  egal(activiteDuNiveau(ce1, jour, "CP", true), false, "autre niveau");
  egal(activiteDuNiveau(ce1, jour, "CE1", true), true);
  egal(activiteDuNiveau(classeEntiere, jour, "CP", true), false, "activité propre du niveau au même moment");
  egal(activiteDuNiveau(classeEntiere, [classeEntiere], "CP", true), true);
  egal(activiteDuNiveau(classeEntiere, jour, "CP", false), true, "un seul niveau : tout compte");
  egal(
    activiteDuNiveau(classeEntiere, [classeEntiere, creneau("10:00", "11:00", "maths", { niveau: "CP" })], "CP", true),
    true,
    "pas au même moment"
  );
});
bloc("volume horaire d'une journée : récréations réparties, pause méridienne ignorée", () => {
  edt();
  classe("CP");
  const calcul = horaires.calcul("CP", [jourType()]);
  egal(calcul.grille, "c2_2026");
  egal([calcul.par.fr, calcul.par.ma, calcul.par.eps], [60, 45, 30]);
  egal(calcul.total, 135);
  egal(calcul.recre, 15, "la pause méridienne (120 min) n'est pas une récréation");
  egal(
    Math.round(calcul.imp.fr * 1000) / 1000,
    Math.round(60 * (150 / 135) * 1000) / 1000,
    "part de récréation au prorata"
  );
  egal(
    Math.round(Object.values(calcul.imp).reduce((somme, minutes) => somme + minutes, 0)),
    150,
    "tout le temps est réparti"
  );
  egal(calcul.sans, {});
  egal(calcul.cibles.fr, 600);
});
bloc("volume horaire : classe vide, activité sans heure, fin avant début", () => {
  edt();
  classe("CP");
  const vide = horaires.calcul("CP", []);
  egal([vide.total, vide.recre, vide.par, vide.imp], [0, 0, {}, {}]);
  const sansHeure = horaires.calcul("CP", [
    [{ type: "maths", debut: "09:00" }, { type: "maths", fin: "10:00" }, creneau("10:00", "09:00", "maths"), null],
  ]);
  egal(sansHeure.total, 0, "ni heure manquante, ni fin avant le début ne comptent");
  const seulementRecre = horaires.calcul("CP", [[creneau("10:00", "10:15", "pause", { titre: "Récré" })]]);
  egal([seulementRecre.total, seulementRecre.recre], [0, 15]);
  egal(seulementRecre.imp, {}, "pas d'activité : rien à répartir, pas de division par zéro");
  const pauseCourteSansNom = horaires.calcul("CP", [[creneau("12:00", "12:45", "pause", { titre: "Atelier libre" })]]);
  egal(pauseCourteSansNom.recre, 45, "une pause de moins d'une heure compte comme récréation");
  const sieste = horaires.calcul("CP", [[creneau("12:00", "13:00", "pause", { titre: "Cantine" })]]);
  egal(sieste.recre, 0, "une heure ou plus, sans « récréation » dans le nom : pause méridienne");
  const recreLongue = horaires.calcul("CP", [[creneau("12:00", "13:30", "pause", { titre: "Grande récréation" })]]);
  egal(recreLongue.recre, 90, "« récréation » dans le nom : comptée même longue");
});
bloc("volume horaire : matière hors domaine, rituel rattaché, « questionner le monde » partagé", () => {
  edt({ types: { "x-zzz": { nom: "Zzz", icone: "etoile" } } });
  classe("CP");
  const calcul = horaires.calcul("CP", [
    [
      creneau("09:00", "10:00", "x-zzz"),
      creneau("10:00", "10:30", "rituel", { compte: "maths" }),
      creneau("10:30", "11:00", "rituel"),
      creneau("11:00", "12:00", "qlm"),
      creneau("13:00", "13:30", "qlm", { domaine: "sci" }),
    ],
  ]);
  egal(calcul.sans, { "x-zzz": 60, rituel: 30 }, "matière inconnue et rituel non rattaché : hors domaines");
  egal(calcul.par.ma, 30, "rituel compté en maths");
  egal([calcul.par.sci, calcul.par.hge], [30 + 30, 30]);
  egal(calcul.partages, { sci: 30, hge: 30 }, "seule la moitié sans choix est « partagée »");
  egal(calcul.total, 60 + 30 + 30 + 60 + 30);
});
bloc("volume horaire en cours double : chaque niveau compte ses propres activités", () => {
  edt();
  classe("CP", "CE1");
  const jour = [
    creneau("09:00", "10:00", "francais"), // toute la classe, mais le CE1 a son activité au même moment
    creneau("09:00", "10:00", "maths", { niveau: "CE1" }),
    creneau("10:00", "11:00", "eps"),
    creneau("10:00", "11:00", "arts", { parallele: true }),
  ];
  const calculCp = horaires.calcul("CP", [jour]),
    ce1 = horaires.calcul("CE1", [jour]);
  egal([calculCp.par.fr, calculCp.par.ma, calculCp.par.eps, calculCp.par.art], [60, undefined, 60, undefined]);
  egal([ce1.par.fr, ce1.par.ma, ce1.par.eps], [undefined, 60, 60]);
  egal([calculCp.grille, ce1.grille], ["c2_2026", "c2_2015"]);
  classe("CP");
});
bloc("volume horaire : semaines A et B, une activité qui change compte pour moitié", () => {
  const jour = [creneau("09:00", "10:00", "francais", { enSemaineB: { type: "maths" } })];
  classe("CP");
  edt({ alternance: { actif: true } });
  const avec = horaires.calcul("CP", [jour]);
  egal([avec.par.fr, avec.par.ma], [30, 30]);
  egal(avec.total, 60);
  edt({ alternance: { actif: false } });
  const sans = horaires.calcul("CP", [jour]);
  egal([sans.par.fr, sans.par.ma], [60, undefined], "alternance désactivée : la semaine A seule");
});
bloc("écart à la cible : juste à moins de 10 minutes, signe lisible", () => {
  const calcul = {
    imp: { [FRANCAIS]: 600, [MATHS]: 295, eps: 100 },
    cibles: { [FRANCAIS]: 600, [MATHS]: 300, eps: 180, [LANGUES]: 90 },
    total: 1300,
    recre: 130,
  };
  egal(EdtSemaine.ecartDuDomaine(calcul, "fr", 600), { valeur: 600, ecart: 0, conforme: true });
  egal(EdtSemaine.ecartDuDomaine(calcul, "ma", 300), { valeur: 295, ecart: -5, conforme: true });
  egal(EdtSemaine.ecartDuDomaine(calcul, "eps", 180), { valeur: 100, ecart: -80, conforme: false });
  egal(
    EdtSemaine.ecartDuDomaine(calcul, "lv", 90),
    { valeur: 0, ecart: -90, conforme: false },
    "domaine sans activité"
  );
  egal(EdtSemaine.ecartDuDomaine(calcul, "ma", 285).conforme, false, "10 minutes pile : pas « juste »");
  egal(EdtSemaine.totauxDeComparaison(calcul), { totalCibles: 1170, ecartTotal: 260, conforme: false });
  egal(EdtSemaine.totauxDeComparaison({ cibles: { [FRANCAIS]: 60 }, total: 55, recre: 10 }), {
    totalCibles: 60,
    ecartTotal: 5,
    conforme: true,
  });
  egal(
    [-4, 4, 4.4, 5, -5, 10, -65, 90].map(minutes => horaires.signe(minutes)),
    ["juste", "juste", "juste", "+5 min", "−5 min", "+10 min", "−1 h 05", "+1 h 30"]
  );
});
bloc("durée écrite : 1h30, 9 h 30, 1:05, 45, 45 min ; le reste est refusé", () => {
  egal(
    ["1h30", "9 h 30", "1:05", "2H", "10h5"].map(texte => horaires.lireDuree(texte)),
    [90, 570, 65, 120, 605]
  );
  egal(
    ["45", "45 min", " 45 "].map(texte => horaires.lireDuree(texte)),
    [45, 45, 45]
  );
  egal(
    ["", "abc", "h30", "-5", null, undefined].map(texte => horaires.lireDuree(texte)),
    [null, null, null, null, null, null]
  );
});
bloc("cible modifiée : retirée si elle redevient officielle, niveau vide supprimé", () => {
  const cibles = {};
  EdtSemaine.reglerCible(cibles, "CP", "fr", 540, 600);
  egal(cibles, { CP: { [FRANCAIS]: 540 } });
  EdtSemaine.reglerCible(cibles, "CP", "ma", 280, 300);
  egal(cibles, { CP: { [FRANCAIS]: 540, [MATHS]: 280 } });
  EdtSemaine.reglerCible(cibles, "CP", "fr", 600, 600);
  egal(cibles, { CP: { [MATHS]: 280 } }, "cible officielle : retirée");
  EdtSemaine.reglerCible(cibles, "CP", "ma", 300, 300);
  egal(cibles, {}, "plus aucune cible : le niveau disparaît");
  EdtSemaine.reglerCible(cibles, "CE1", "eps", 180, 180);
  egal(cibles, {}, "rien à retenir pour un niveau neuf");
  const autres = { CE1: { [FRANCAIS]: 500 } };
  EdtSemaine.reglerCible(autres, "CP", "fr", 540, 600);
  egal(autres, { CE1: { [FRANCAIS]: 500 }, CP: { [FRANCAIS]: 540 } }, "les autres niveaux sont intacts");
});

// couvre: journee/connu-du-jour.js journee/reprise-du-cahier.js journee/completer-cahier-journal.js journee/cahier-journal.js
// couvre: journee/cahier-journal-word.js journee/lecture-cahier-journal.js
/* Un jour relu depuis un cahier journal Word ne perd rien de ce que Word ne porte pas. Chaque essai écrit le vrai tableau
   Word du jour (CahierJournalWord.table), y change ce qu'un enseignant y changerait, le relit et l'enregistre par les
   mêmes étapes que l'import. Le premier parcourt tous les champs d'une activité, lus dans leur déclaration (edt-modele.js),
   plus un champ inventé : un champ ajouté demain est donc essayé aussi, sans qu'on y pense. */
import fs from "node:fs";
import { Store } from "./dossier-en-memoire.mjs";
import { changerCase, lignesDuCahier, sansColonne, tableauWord } from "./tableau-word.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT, dateDuTexte } from "../../src/calendrier/calendrier.js";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import "../../src/calendrier/calendrier-vue.js"; // redessiné après chaque changement de plan
import { CahierJournal } from "../../src/journee/cahier-journal.js";
import { CahierJournalWord } from "../../src/journee/cahier-journal-word.js";
import { assurerIdsCreneaux, EdtDonnees, pisteNiveau, planComplet } from "../../src/journee/edt-modele.js";
import { cjLireTableau, nouvelleLecture } from "../../src/journee/lecture-cahier-journal.js";
import { reprendreLeCahier, retenirLeCahier } from "../../src/journee/relecture-du-cahier.js";
import { reprendreLeJour } from "../../src/journee/reprise-du-cahier.js";
import { Annuler } from "../../src/preparer/annuler.js";

EdtDonnees.declarerHistorique(Annuler); // comme preparer/ma-journee.js dans la page
const JOUR = "2026-11-05",
  JEUDI = dateDuTexte(JOUR);
const piece = nom => ({ type: "doc", nom, chemin: `documents/journee/${nom}` });
/** Une activité : titre, heures, matière, et le reste. */
const activite = (titre, debut, fin, type = "francais", reste = {}) => ({ titre, debut, fin, type, ...reste });
const SEMAINE_TYPE = [
  activite("Lecture", "08:30", "09:30"),
  activite("Calcul", "09:30", "10:15", "maths"),
  activite("Récréation", "10:15", "10:30", "pause"),
  activite("Dictée", "10:30", "11:30"),
];

/** Une classe dont ce jeudi est préparé avec ce plan (null : il suit la semaine type).
 *  @param {?object[]} plan @param {{niveaux?: string[], semaine?: object[]}} [options] */
function classe(plan, { niveaux = ["CP"], semaine = SEMAINE_TYPE } = {}) {
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice", "Bruno"], niveaux },
      edt: { jours: { jeudi: structuredClone(semaine) } },
      fiches: { fiches: [] },
      [`jour:${JOUR}`]: { date: JOUR, absents: [] },
    },
  });
  Store.memoire.cj = { jours: plan ? { [JOUR]: { plan: structuredClone(plan) } } : {}, imports: {}, bilans: {} };
}

/** Le tableau Word du jour, lu comme un cahier entier. @param {string[][]} lignes le texte de chaque case (titres compris) */
function cahierLu(lignes) {
  const lecture = Object.assign(nouvelleLecture(), { courant: JOUR, jours: { [JOUR]: [] } });
  cjLireTableau(lecture, tableauWord(lignes));
  return { nom: "essai.docx", modif: 0, contenu: "", lecture };
}
/** Écrit le tableau Word du jour, laisse l'enseignant le changer, l'importe et l'enregistre. Relu tout seul, comparé à ce que
 *  Glacis venait d'écrire, il donnerait le même jour : personne n'a rien changé dans Glacis entre les deux.
 *  @param {(lignes: string[][]) => string[][]} [changer] reçoit et rend le texte de chaque case (titres compris)
 *  @returns {string[]} ce que Glacis dit à l'enseignant */
function relireDepuisWord(changer = lignes => lignes) {
  assurerIdsCreneaux();
  const ecrit = CahierJournalWord.jours(JEUDI).find(([date]) => Number(date) === Number(JEUDI))?.[1] ?? [],
    avecPresence = ecrit.some(({ enseignant }) => enseignant) || undefined,
    lignes = lignesDuCahier(CahierJournalWord.table(ecrit, avecPresence)),
    ecriture = retenirLeCahier(cahierLu(lignes)),
    change = cahierLu(changer(lignes)),
    importe = reprendreLeCahier(change, { toutSuivre: true });
  Store.memoire.cj.lectures = { "essai.docx": ecriture };
  const relu = reprendreLeCahier(change).jours[JOUR];
  delete Store.memoire.cj.lectures;
  if (relu) egal(sansLesVides(relu.plan), sansLesVides(importe.jours[JOUR].plan), "relu tout seul : pareil");
  CahierJournal.suivre(importe);
  return importe.remarques.map(({ quoi }) => quoi);
}
/** Un plan sans ses identifiants ni ses champs vides (une présence vide suit l'emploi du temps : elle n'est pas enregistrée). */
const sansLesVides = plan =>
  plan.map(({ id: _id, ...reste }) => ({
    ...reste,
    enseignant: Object.keys(reste.enseignant ?? {}).length ? reste.enseignant : undefined,
  }));
/** Le plan enregistré ce jour-là. @returns {object[]} */
const enregistre = () => Store.get("cj").jours[JOUR].plan;
const lActivite = (titre, niveau) =>
  enregistre().find(candidate => candidate.titre === titre && (!niveau || candidate.niveau === niveau));
/** Les champs d'une activité, lus dans la déclaration de CreneauDuPlan. */
function champsDUneActivite() {
  const source = fs.readFileSync(new URL("../../src/journee/edt-modele.js", import.meta.url), "utf8"),
    declaration = /@typedef \{\{(id\?: string, titre: string[\s\S]*?)\}\} CreneauDuPlan/.exec(source)?.[1] ?? "";
  return [...declaration.replace(/<[^>]*>/g, "").matchAll(/(?:^|[,\s*])(\w+)\??:/g)].map(trouve => trouve[1]);
}
/** Une activité dont chaque champ est rempli, y compris un champ que Glacis ne connaît pas encore. */
const TOUT_REMPLI = {
  id: "c-lecture",
  titre: "Lecture",
  debut: "08:30",
  fin: "09:30",
  type: "francais",
  icone: "ardoise",
  niveau: "CP",
  parallele: true,
  contenu: "Lire la page 12",
  detail: "Le son ou",
  materiel: "Ardoises",
  lieu: "Bibliothèque",
  intervenant: "La conteuse",
  ressources: [piece("page.pdf")],
  domaine: "lecture",
  compte: "maths",
  avec: "tous",
  enseignant: { CP: [{ avec: true, jusqua: 20 }, { avec: false }] },
  variantesParNiveau: { CE1: { titre: "Copie", contenu: "Copier" } },
  enSemaineB: { titre: "Poésie" },
  lettreSemaine: "A",
  modifType: true,
  variante: "Semaine du goût",
  report: { de: "2026-11-03", titre: "Lecture", avant: "Lire" },
  diff: "Texte agrandi",
  principale: true,
  inventePourLeTest: { profond: ["gardé"] },
};

bloc("tous les champs d'une activité reviennent de Word, un champ inventé aussi", () => {
  const champs = champsDUneActivite();
  vrai(champs.length >= 26, `la déclaration est bien lue (${champs.length} champs)`);
  egal(
    champs.filter(champ => !(champ in TOUT_REMPLI)),
    [],
    "tout champ déclaré a sa valeur dans TOUT_REMPLI : en ajouter une pour un nouveau champ"
  );
  const { enseignant, ...sansPresence } = TOUT_REMPLI;
  for (const [cas, avant] of [
    ["sans la colonne « Enseignant ou autonomie »", sansPresence],
    ["avec elle", (({ avec: _avec, ...reste }) => ({ ...reste, enseignant }))(TOUT_REMPLI)],
  ]) {
    // la lecture n'est pas dans l'emploi du temps : ce qu'elle dit de l'enseignant ne vient que du jour
    classe([avant, ...SEMAINE_TYPE.slice(1)], { semaine: SEMAINE_TYPE.slice(1) });
    egal(relireDepuisWord(), [], cas);
    const apres = lActivite("Lecture");
    for (const champ of Object.keys(avant)) egal(apres[champ], avant[champ], `${champ}, ${cas}`);
    egal(Object.keys(apres).sort(), Object.keys(avant).sort(), `rien de plus, ${cas}`);
  }
});

bloc("une case vidée dans Word est vidée ; une colonne retirée du tableau ne dit rien", () => {
  const preparee = { contenu: "Lire", materiel: "Ardoises", diff: "Texte agrandi", detail: "Le son ou", lieu: "BCD" };
  classe([activite("Lecture", "08:30", "09:30", "francais", preparee), ...SEMAINE_TYPE.slice(1)]);
  relireDepuisWord(lignes =>
    changerCase(changerCase(lignes, "Lecture", "Matériel", ""), "Lecture", "Activité", "Lecture")
  );
  egal(
    [lActivite("Lecture").materiel, lActivite("Lecture").detail, lActivite("Lecture").lieu],
    [undefined, undefined, "BCD"]
  );
  classe([activite("Lecture", "08:30", "09:30", "francais", preparee), ...SEMAINE_TYPE.slice(1)]);
  relireDepuisWord(lignes => sansColonne(sansColonne(lignes, "Matériel"), "Différenciation"));
  egal([lActivite("Lecture").materiel, lActivite("Lecture").diff], ["Ardoises", "Texte agrandi"]);
});

bloc("ce que Word écrit gagne : heures, texte et titre changés, le reste suit", () => {
  classe([
    activite("Lecture", "08:30", "09:30", "francais", { id: "a", lieu: "BCD", ressources: [piece("a.pdf")] }),
    ...SEMAINE_TYPE.slice(1),
  ]);
  relireDepuisWord(lignes =>
    changerCase(changerCase(lignes, "Lecture", "Horaire", "8 h 40 – 9 h 20"), "Lecture", "Séance", "Page 13")
  );
  const { debut, fin, contenu, lieu, ressources, id } = lActivite("Lecture");
  egal([debut, fin, contenu, lieu, ressources[0].nom, id], ["08:40", "09:20", "Page 13", "BCD", "a.pdf", "a"]);
});

bloc("un texte de plusieurs lignes garde ses lignes tant qu'on ne le change pas dans Word", () => {
  const seance = "1. Rappel (5 min)\n2. Lire  la page 12\n\n3. Copier";
  classe([activite("Lecture", "08:30", "09:30", "francais", { contenu: seance }), ...SEMAINE_TYPE.slice(1)]);
  relireDepuisWord();
  egal(lActivite("Lecture").contenu, seance);
  relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Séance", "1. Rappel (5 min)\n2. Lire la page 13"));
  egal(lActivite("Lecture").contenu, "1. Rappel (5 min)\n2. Lire la page 13");
});

bloc("une activité renommée garde ses documents et le dit ; une activité retirée le dit aussi", () => {
  const plan = [
    activite("Lecture", "08:30", "09:30", "francais", { ressources: [piece("a.pdf"), piece("b.pdf")], lieu: "BCD" }),
    ...SEMAINE_TYPE.slice(1),
  ];
  classe(plan);
  let aDire = relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Activité", "Lecture suivie"));
  egal(aDire, [
    "Jeudi 5 novembre 2026 : « Lecture » est devenue « Lecture suivie » ; elle garde 2 pièces jointes, le lieu.",
  ]);
  egal([lActivite("Lecture suivie").lieu, lActivite("Lecture suivie").ressources.length], ["BCD", 2]);
  classe(plan);
  aDire = relireDepuisWord(lignes => lignes.filter(ligne => ligne[1] !== "Lecture"));
  egal(aDire.length, 1);
  vrai(aDire[0].includes("« Lecture » n'est plus dans le cahier journal"), aDire[0]);
  vrai(!aDire[0].includes("a.pdf"), "aucun nom de document : le message peut être projeté");
});

bloc("deux activités du même titre gardent chacune la leur, même déplacées", () => {
  const lieu = nom => ({ lieu: nom });
  classe([
    activite("Lecture", "08:30", "09:30", "francais", lieu("BCD")),
    activite("Calcul", "09:30", "10:15", "maths"),
    activite("Lecture", "10:30", "11:30", "francais", lieu("Cour")),
  ]);
  // la première est retirée : la seconde ne prend pas son lieu
  relireDepuisWord(lignes => lignes.filter((_ligne, rang) => rang !== 1));
  egal(
    enregistre()
      .filter(({ titre }) => titre === "Lecture")
      .map(relue => relue.lieu),
    ["Cour"]
  );
});

bloc("une pause garde ce que Word n'écrit pas d'elle", () => {
  classe([
    activite("Récréation", "10:15", "10:30", "pause", {
      contenu: "Service de cour",
      detail: "Portail",
      lieu: "Cour",
      enseignant: { CP: [{ avec: false }] },
    }),
  ]);
  relireDepuisWord();
  const { contenu, detail, lieu, type, enseignant } = lActivite("Récréation");
  egal(enseignant, { CP: [{ avec: false }] });
  egal([contenu, detail, lieu, type], ["Service de cour", "Portail", "Cour", "pause"]);
});

bloc("classe à deux niveaux : chaque ligne garde ce que son niveau voyait, sans la fiche de la classe", () => {
  const fiche = { type: "fiche", id: "f1", nom: "Fiche de lecture" },
    commune = activite("Lecture", "08:30", "09:30", "francais", {
      lieu: "BCD",
      ressources: [piece("page.pdf"), fiche],
      contenu: "Page 12",
      variantesParNiveau: { CE1: { titre: "Copie", contenu: "Copier" }, CE2: { titre: "Dictée" } },
    });
  classe([commune, activite("Sciences", "14:00", "15:00", "monde", { niveau: "CM1", lieu: "Labo" })], {
    niveaux: ["CP", "CE1"],
  });
  egal(relireDepuisWord(), []);
  const [lecture, copie] = [lActivite("Lecture"), lActivite("Copie")];
  egal([lecture.niveau, lecture.lieu, lecture.contenu, lecture.ressources.length], ["CP", "BCD", "Page 12", 2]);
  egal([copie.niveau, copie.lieu, copie.contenu], ["CE1", "BCD", "Copier"]);
  egal(copie.ressources, [piece("page.pdf")]);
  egal(lActivite("Sciences")?.lieu, "Labo", "un niveau hors de la classe n'est pas dans le Word : gardé");
  relireDepuisWord();
  egal(
    enregistre().map(({ titre, niveau }) => [titre, niveau]),
    [
      ["Lecture", "CP"],
      ["Copie", "CE1"],
      ["Sciences", "CM1"],
    ],
    "relu une seconde fois : rien ne se répète"
  );
});

/** CP et CE1 en lecture ; le CE1 copie pendant ce temps. */
const avecUneCopie = (reste = {}) => [
  activite("Lecture", "08:30", "09:30", "francais", {
    lieu: "BCD",
    contenu: "Page 12",
    variantesParNiveau: { CE1: { titre: "Copie", contenu: "Copier" } },
    ...reste,
  }),
  activite("Calcul", "09:30", "10:15", "maths"),
];
/** Ce qui est enregistré : titre et niveau de chaque activité, et les niveaux qui y font autre chose. */
const lignesEnregistrees = () =>
  enregistre().map(({ titre, niveau = "", variantesParNiveau = {} }) =>
    [titre, niveau, ...Object.keys(variantesParNiveau)].join(" ").trim()
  );

bloc("classe à deux niveaux : une activité rendue à toute la classe dans Word l'est dans Glacis", () => {
  classe(avecUneCopie(), { niveaux: ["CP", "CE1"] });
  relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Niveau", "Tous").filter(ligne => ligne[2] !== "Copie"));
  egal(lignesEnregistrees(), ["Lecture", "Calcul"]);
  egal(pisteNiveau(JEUDI, "CE1")[0].titre, "Lecture");
  classe(avecUneCopie(), { niveaux: ["CP", "CE1"] });
  relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Niveau", "Tous"));
  egal(lignesEnregistrees(), ["Lecture", "Copie CE1", "Calcul"], "la ligne du CE1 est restée");
  relireDepuisWord();
  egal(lignesEnregistrees(), ["Lecture", "Copie CE1", "Calcul"], "et rien ne se répète au tour suivant");
});

bloc("classe à deux niveaux : niveaux échangés, colonne « Niveau » retirée, ligne d'un niveau supprimée", () => {
  classe(avecUneCopie(), { niveaux: ["CP", "CE1"] });
  relireDepuisWord(lignes => changerCase(changerCase(lignes, "Lecture", "Niveau", "CE1"), "Copie", "Niveau", "CP"));
  egal(lignesEnregistrees().sort(), ["Calcul", "Copie CP", "Lecture CE1"]);
  classe(avecUneCopie(), { niveaux: ["CP", "CE1"] });
  egal(
    relireDepuisWord(lignes => sansColonne(lignes, "Niveau")),
    []
  );
  egal(lignesEnregistrees(), ["Lecture", "Copie CE1", "Calcul"]);
  classe([...avecUneCopie(), activite("Géométrie", "10:30", "11:30", "maths", { niveau: "CE1" })], {
    niveaux: ["CP", "CE1"],
  });
  relireDepuisWord(lignes =>
    changerCase(lignes, "Lecture", "Niveau", "Tous").filter(ligne => !["Copie", "Géométrie"].includes(ligne[2]))
  );
  egal(lignesEnregistrees(), ["Lecture", "Calcul"], "il ne reste que des lignes « Tous »");
});

bloc("classe à trois niveaux : celui qui fait comme la classe a sa ligne aussi, et garde l'activité", () => {
  classe(avecUneCopie({ enseignant: { CE2: [{ avec: false }] } }), { niveaux: ["CP", "CE1", "CE2"] });
  for (const tour of [1, 2]) {
    egal(relireDepuisWord(), []);
    egal(lignesEnregistrees(), ["Lecture CP", "Copie CE1", "Lecture CE2", "Calcul"], `tour ${tour}`);
    const [activiteDuCE2] = pisteNiveau(JEUDI, "CE2");
    egal([activiteDuCE2.titre, activiteDuCE2.contenu, activiteDuCE2.lieu], ["Lecture", "Page 12", "BCD"]);
    egal(activiteDuCE2.enseignant, { CE2: [{ avec: false }] });
  }
});

bloc("un titre qui ne dit pas sa matière ne la change pas", () => {
  const choisie = { lieu: "Cour", modifType: true, domaine: "vivant" };
  classe([activite("Jardinage", "08:30", "09:30", "qlm", choisie), ...SEMAINE_TYPE.slice(1)]);
  egal(relireDepuisWord(lignes => changerCase(lignes, "Jardinage", "Activité", "Jardinage au potager")).length, 1);
  egal([lActivite("Jardinage au potager").type, lActivite("Jardinage au potager").lieu], ["qlm", "Cour"]);
  // le CE1 en plan de travail pendant les maths : ses minutes restent en maths
  const maths = activite("Calcul", "08:30", "09:30", "maths", {
    variantesParNiveau: { CE1: { titre: "Plan de travail" } },
  });
  classe([maths], { niveaux: ["CP", "CE1"] });
  relireDepuisWord();
  egal(lActivite("Plan de travail").type, "maths");
});

bloc("une activité devenue tout autre chose n'est plus une pause, et sa matière incertaine se dit", () => {
  classe(SEMAINE_TYPE);
  relireDepuisWord(lignes =>
    changerCase(
      changerCase(lignes, "Récréation", "Séance", "Apporter la blouse"),
      "Récréation",
      "Activité",
      "Photo de classe"
    )
  );
  egal([lActivite("Photo de classe").type, lActivite("Photo de classe").contenu], ["rituel", "Apporter la blouse"]);
  classe(SEMAINE_TYPE);
  relireDepuisWord(lignes => changerCase(lignes, "Récréation", "Activité", "Goûter"));
  egal(lActivite("Goûter").type, "pause", "sans rien de préparé, c'est toujours une pause");
  classe(SEMAINE_TYPE);
  egal(
    relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Activité", "Sortie au château")),
    ["Jeudi 5 novembre 2026 : « Lecture » est devenue « Sortie au château » ; elle compte toujours en « Français »."]
  );
  // un titre que l'emploi du temps connaît a sa matière
  classe(SEMAINE_TYPE, { semaine: [...SEMAINE_TYPE, activite("Quoi de neuf", "14:00", "14:30", "rituel")] });
  relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Activité", "Quoi de neuf"));
  egal(lActivite("Quoi de neuf").type, "rituel");
});

bloc("une activité d'un niveau que la classe n'a plus reste une seule fois, avec ou sans horaires", () => {
  const dictee = activite("Dictée", "09:30", "10:15", "francais", { niveau: "CE1", lieu: "BCD" });
  for (const plan of [[...avecUneCopie(), dictee], null])
    for (const colonne of ["Horaire", "aucune"]) {
      classe(plan, { semaine: [...avecUneCopie(), dictee] });
      for (const tour of [1, 2, 3]) {
        relireDepuisWord(lignes => (colonne === "aucune" ? lignes : sansColonne(lignes, colonne)));
        egal(
          enregistre().filter(({ titre }) => titre === "Dictée").length,
          1,
          `colonne ${colonne} retirée, tour ${tour}`
        );
      }
    }
});

bloc("colonne « Niveau » retirée : l'activité d'un autre niveau se retrouve même à une autre heure", () => {
  const calcul = activite("Géométrie", "10:30", "11:30", "maths", { niveau: "CE1", lieu: "Cour" });
  classe([...avecUneCopie(), calcul], { niveaux: ["CP", "CE1"] });
  relireDepuisWord(lignes => sansColonne(changerCase(lignes, "Géométrie", "Horaire", "10 h 45 – 11 h 30"), "Niveau"));
  egal(lignesEnregistrees(), ["Lecture", "Copie CE1", "Calcul", "Géométrie CE1"]);
  egal([lActivite("Géométrie").debut, lActivite("Géométrie").lieu], ["10:45", "Cour"]);
});

bloc("même titre, mêmes heures : l'activité en parallèle ne prend pas ce que l'autre portait", () => {
  classe([
    activite("Lecture", "08:30", "09:30", "francais", { lieu: "BCD" }),
    activite("Lecture", "08:30", "09:30", "francais", { lieu: "Couloir", parallele: true }),
  ]);
  relireDepuisWord(([titres, premiere, seconde]) => [titres, seconde, premiere]);
  egal(
    enregistre().map(({ lieu, parallele }) => [lieu, !!parallele]),
    [
      ["BCD", false],
      ["Couloir", true],
    ]
  );
});

bloc("un jour non préparé reprend ce que dit l'emploi du temps", () => {
  classe(null, {
    semaine: [activite("Lecture", "08:30", "09:30", "francais", { lieu: "BCD", domaine: "lecture", inconnu: 1 })],
  });
  egal(
    relireDepuisWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 12")),
    []
  );
  const { lieu, domaine, contenu, inconnu } = lActivite("Lecture");
  egal([lieu, domaine, contenu, inconnu], ["BCD", "lecture", "Page 12", 1]);
  // renommée dans le Word de la semaine, avant toute préparation dans Glacis : elle garde ce qu'elle avait, et on le dit
  classe(null, {
    semaine: [activite("EPS", "08:30", "09:30", "eps", { lieu: "Gymnase", ressources: [piece("e.pdf")] })],
  });
  const aDire = relireDepuisWord(lignes => changerCase(lignes, "EPS", "Activité", "EPS : basket"));
  egal([lActivite("EPS : basket").lieu, aDire.length], ["Gymnase", 1]);
});

bloc("un cahier sans horaires complète le jour préparé au lieu de le remplacer par la semaine type", () => {
  classe([
    activite("Lecture", "08:45", "09:30", "francais", { contenu: "Page 12", materiel: "Ardoises", lieu: "BCD" }),
    activite("Sortie", "09:30", "11:30", "monde", { lieu: "Forêt", ressources: [piece("plan.pdf")] }),
  ]);
  relireDepuisWord(() => [
    ["Activité", "Séance du jour", "Matériel"],
    ["Lecture", "Page 13", ""],
    ["Dictée", "Mots de la semaine", ""],
  ]);
  const { debut, contenu, materiel, lieu } = lActivite("Lecture");
  egal([debut, contenu, materiel, lieu], ["08:45", "Page 13", undefined, "BCD"]);
  egal([lActivite("Sortie").lieu, lActivite("Sortie").ressources.length], ["Forêt", 1]);
  egal(lActivite("Dictée").contenu, "Mots de la semaine", "elle n'est que dans la semaine type : elle revient");
});

bloc("mode remplaçant : le cahier de l'enseignant se compare à son plan, pas à la journée du remplaçant", () => {
  classe([activite("Lecture", "08:30", "09:30", "francais", { lieu: "BCD" }), ...SEMAINE_TYPE.slice(1)]);
  const journeeChangee = [activite("Lecture", "08:30", "09:30", "francais", { lieu: "Cour" })];
  Store.memoire.remplacement = { programmes: { [JOUR]: { plan: journeeChangee } } };
  ModeRemplacant.noter(true);
  try {
    egal(planComplet(JEUDI)[0].lieu, "Cour", "le remplaçant voit sa journée");
    const reprise = () => reprendreLeJour(JOUR, [activite("Lecture", "08:30", "09:30")], { toutSuivre: true }).plan;
    egal(reprise()[0].lieu, "BCD");
    // de retour, avant d'avoir décidé quoi faire de la journée du remplaçant : c'est encore son plan à lui qui compte
    ModeRemplacant.noter(false);
    egal(planComplet(JEUDI)[0].lieu, "Cour");
    egal(reprise()[0].lieu, "BCD");
  } finally {
    ModeRemplacant.noter(false);
  }
});

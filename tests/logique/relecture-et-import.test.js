// couvre: journee/relecture-du-cahier.js journee/reprise-du-cahier.js journee/lecture-cahier-journal.js journee/remarques-de-lecture.js
// couvre: journee/cahier-journal.js journee/colonnes-du-cahier.js journee/completer-cahier-journal.js journee/ecart-du-cahier.js
/* Un cahier journal Word à côté d'un autre, un cahier importé sur un jour déjà préparé, une ligne de remarque sur toute la
   largeur du tableau : ce que Glacis en garde et ce qu'il en dit. Venus de la seconde relecture du code, décembre 2026. */
import {
  activite,
  changerLeWord,
  classe,
  classeDouble,
  creerLeWord,
  deposer,
  HEURE,
  importer,
  lireLeWord,
  NOM,
  preparer,
  relire,
  remplir,
  titres,
  trouver,
  wordDe,
} from "./classe-et-cahier-word.mjs";
import { Store } from "./dossier-en-memoire.mjs";
import { changerCase } from "./tableau-word.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { phrasesDesRemarques, remarque } from "../../src/journee/remarques-de-lecture.js";
import { Annuler } from "../../src/preparer/annuler.js";

const JEUDI_LU = "Cahier journal lu : 1 journée (jeudi 5).",
  DE_LA_SEMAINE = ["Lecture", "Calcul", "Récréation", "Dictée"],
  ENTETES = ["Horaire", "Activité", "Séance", "Matériel"];
/** Un cahier fait à la main : ces lignes le jeudi, sous quatre titres. */
const cahierDuJeudi = (...lignes) => wordDe({ "Jeudi 5 novembre": [ENTETES, ...lignes] });
const large = (texte, colonnes = 5) => [{ texte, colonnes }];

/* ---------- une ligne sur toute la largeur du tableau ---------- */

bloc("une remarque sur toute la largeur n'est pas une activité, même si elle porte une heure", async () => {
  for (const texte of [
    "Attention : Bruno part à 15 h",
    "Penser aux photos de classe à 10 h",
    "Bilan : séance de 9 h 30 à reprendre",
    "10 h : photos de classe",
  ]) {
    classe();
    await creerLeWord();
    await changerLeWord(lignes => [...lignes, large(texte)]);
    const dit = await relire();
    egal(titres(), DE_LA_SEMAINE, texte);
    vrai(dit.includes("toute la largeur") && dit.includes("horaire en premier"), dit);
  }
});
bloc("« Après-midi (de 13 h 30 à 16 h 30) » partage la journée : ni activité, ni message", async () => {
  for (const texte of [
    "Après-midi (de 13 h 30 à 16 h 30)",
    "Matinée de 8 h 30 à 11 h 30",
    "8 h 30 – 11 h 30 : Matin",
  ]) {
    classe();
    await creerLeWord();
    await changerLeWord(([entetes, ...lignes]) => [entetes, large(texte), ...lignes]);
    egal([await relire(), titres()], ["", DE_LA_SEMAINE], texte);
  }
});
bloc(
  "une activité de l'emploi du temps, sur toute la largeur, est lue avec ses heures où qu'elles soient",
  async () => {
    classe({
      semaine: [
        activite("Lecture", "08:30", "09:30"),
        activite("Pause méridienne", "11:30", "13:30", "pause"),
        activite("Arts", "13:30", "14:30", "arts"),
      ],
    });
    deposer(
      "a la main.docx",
      cahierDuJeudi(["8h30 - 9h30", "Lecture", "Page 12", ""], large("Pause méridienne 11 h 30 – 13 h 45", 4), [
        "13h45 - 14h30",
        "Arts",
        "",
        "",
      ])
    );
    egal(await relire(), JEUDI_LU);
    egal(titres(), ["Lecture", "Pause méridienne", "Arts"]);
    egal([trouver("Pause méridienne").debut, trouver("Pause méridienne").fin], ["11:30", "13:45"]);
  }
);
bloc(
  "« Bilan : … », récrit chaque jour, ne se signale qu'une fois ; en tête d'un tableau sans titres, aussi",
  async () => {
    classe();
    await creerLeWord();
    await changerLeWord(lignes => [...lignes, large("Bilan : rien à dire")]);
    vrai((await relire()).includes("toute la largeur"));
    await changerLeWord(lignes => [...lignes.slice(0, -1), large("Bilan : à reprendre lundi")]);
    egal(await relire(), "");
    classe();
    const sansTitres = [
      large("8 h 30 – 10 h 15 Sortie à la ferme", 4),
      ["10h30 - 11h30", "Dictée", "Les mots en ou", ""],
    ];
    deposer("a la main.docx", wordDe({ "Jeudi 5 novembre": sansTitres }));
    vrai((await relire()).includes("toute la largeur"));
  }
);

/* ---------- deux cahiers pour la même semaine ---------- */

/** Un jour préparé dans Glacis, son cahier Word créé, puis un autre cahier déposé à cette date. @param {number} [ecart] */
async function unAutreCahier(ecart) {
  classe();
  remplir("Lecture", { contenu: "Page 12", materiel: "Ardoises" });
  remplir("Dictée", { contenu: "Les mots en ou" });
  await creerLeWord();
  const date = ecart === undefined ? undefined : Store.get("cj").imports[NOM] + ecart;
  deposer(
    "ma semaine.docx",
    cahierDuJeudi(["8h30 - 9h30", "Lecture", "Page 20", ""], ["9h30 - 10h15", "Calcul", "Les doubles", ""]),
    date
  );
}
bloc("un autre cahier de la semaine, ancien ou récent, n'efface rien de ce qui est préparé dans Glacis", async () => {
  for (const ecart of [-24 * HEURE, undefined]) {
    await unAutreCahier(ecart);
    const dit = await relire(),
      { contenu, materiel } = trouver("Lecture");
    egal([contenu, materiel, trouver("Dictée")?.contenu], ["Page 12", "Ardoises", "Les mots en ou"], String(ecart));
    egal(trouver("Calcul").contenu, "Les doubles", "ce que Glacis n'avait pas est repris");
    vrai(dit.includes("« Lecture » (séance)") && dit.includes("« Dictée »"), dit);
  }
});
bloc("le cahier de l'enseignant, à moitié vide, ne passe pas pour une copie de celui que Glacis a écrit", async () => {
  const semaine = [
      activite("Accueil", "08:20", "08:30", "pause"),
      activite("Lecture", "08:30", "09:30"),
      activite("Calcul", "09:30", "10:15", "maths"),
      activite("Récréation", "10:15", "10:30", "pause"),
      activite("Dictée", "10:30", "11:30"),
      activite("Arts", "13:30", "14:30", "arts"),
      activite("Sport", "14:30", "15:30", "eps"),
    ],
    lignes = seance =>
      semaine.map(({ titre, debut, fin }) => [`${debut} - ${fin}`, titre, titre === "Lecture" ? seance : "", ""]);
  for (const seance of ["", "Le son ou"]) {
    classe({ semaine });
    remplir("Lecture", { contenu: "Page 12", materiel: "Ardoises" });
    remplir("Calcul", { contenu: "Les doubles" });
    preparer(plan => [...plan, activite("Chant", "11:30", "12:00", "musique")]);
    await creerLeWord();
    deposer("mon cahier.docx", cahierDuJeudi(...lignes(seance)));
    const dit = await relire(),
      { contenu, materiel } = trouver("Lecture");
    egal([contenu, materiel, trouver("Calcul").contenu], ["Page 12", "Ardoises", "Les doubles"], seance);
    vrai(titres().includes("Chant") && dit.includes("« Chant »"), dit);
    egal(dit.includes("« Lecture » (séance)"), !!seance, dit);
  }
});
bloc("une copie, sous un autre nom, du cahier que Glacis a écrit : ses changements sont suivis", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12", materiel: "Ardoises" });
  remplir("Calcul", { contenu: "Les doubles" });
  remplir("Dictée", { contenu: "Les mots en ou" });
  await creerLeWord();
  const [[jeudi, lignes]] = Object.entries(await lireLeWord());
  deposer("chez moi.docx", wordDe({ [jeudi]: changerCase(lignes, "Calcul", "Séance", "Les triples") }));
  egal([await relire(), trouver("Calcul").contenu], [JEUDI_LU, "Les triples"]);
});
bloc("un enseignant qui prépare tout dans Word peut renommer son cahier et y changer presque tout", async () => {
  classe();
  const recreation = ["10h15 - 10h30", "Récréation", "", ""];
  deposer(
    "semaine.docx",
    cahierDuJeudi(
      ["8h30 - 9h30", "Lecture", "Page 12", ""],
      ["9h30 - 10h15", "Calcul", "Les doubles", ""],
      recreation,
      ["10h30 - 11h30", "Dictée", "Les mots en ou", ""]
    )
  );
  await relire();
  remplir("Lecture", { ressources: [{ nom: "texte.pdf", chemin: "documents/texte.pdf" }], materiel: "Ardoises" });
  deposer(
    "semaine v2.docx",
    cahierDuJeudi(["8h30 - 9h30", "Lecture", "Page 13", ""], ["9h30 - 10h15", "Calcul", "Les triples", ""], recreation)
  );
  egal([await relire(), titres()], [JEUDI_LU, ["Lecture", "Calcul", "Récréation"]]);
  const { contenu, materiel, ressources } = trouver("Lecture");
  egal([contenu, materiel, ressources.length], ["Page 13", "Ardoises", 1]);
});
bloc("une copie d'avant le cahier que Glacis vient de refaire n'efface pas ce qu'il a de plus", async () => {
  classe();
  await creerLeWord();
  const copie = await (await Store.dir.fichier(`cahier-journal/${NOM}`).getFile()).arrayBuffer(),
    date = Store.get("cj").imports[NOM] - HEURE;
  remplir("Lecture", { contenu: "Page 12" });
  preparer(plan => [...plan, activite("Chant", "11:30", "12:00", "musique", { contenu: "La ronde" })]);
  await creerLeWord();
  deposer("copie.docx", copie, date);
  await relire();
  egal([trouver("Lecture").contenu, trouver("Chant")?.contenu], ["Page 12", "La ronde"]);
});
bloc("un autre cahier qui ne dit rien de neuf ne touche pas au jour préparé", async () => {
  await unAutreCahier();
  deposer(
    "ma semaine.docx",
    cahierDuJeudi(["8h30 - 9h30", "Lecture", "Page 12", "Ardoises"], ["10h15 - 10h30", "Récréation", "", ""])
  );
  remplir("Calcul", { contenu: "Les doubles" });
  remplir("Récréation", { contenu: "Service de cour" });
  const avant = Store.get("cj").jours;
  const dit = await relire();
  vrai(dit.includes("« Calcul », « Dictée »") && dit.includes("gardées"), dit);
  egal(Store.get("cj").jours, avant);
});

/* ---------- importer sur un jour préparé ---------- */

bloc("importer un cahier jamais lu dit ce qu'il remplace dans un jour préparé, et s'annule", async () => {
  await unAutreCahier();
  Store.memoire.cj = { ...Store.get("cj"), lectures: {} };
  const dit = await importer("ma semaine.docx");
  egal(titres(), ["Lecture", "Calcul"]);
  vrai(dit.includes("« Lecture » (séance, matériel)") && dit.includes("« Dictée »") && dit.includes("Annuler"), dit);
  vrai(!dit.includes("« Récréation »"), "elle vient de l'emploi du temps");
  await Annuler.annuler();
  egal([titres(), trouver("Lecture").materiel], [DE_LA_SEMAINE, "Ardoises"]);
});
bloc("importer sur un jour que personne n'a préparé ne dit rien de plus", async () => {
  classe();
  deposer("ma semaine.docx", cahierDuJeudi(["8h30 - 9h30", "Lecture", "Page 20", ""]));
  egal([await importer("ma semaine.docx"), titres()], [JEUDI_LU, ["Lecture"]]);
});
bloc("ce que l'import laisse en place n'est pas dit remplacé : le texte d'une pause", async () => {
  classe();
  await creerLeWord();
  remplir("Récréation", { contenu: "Service de cour" });
  const dit = await importer();
  egal(trouver("Récréation").contenu, "Service de cour");
  vrai(!dit.includes("remplace"), dit);
});

/* ---------- ce qui était joint, en cours double ---------- */

bloc("la ligne du premier niveau retirée : ce que l'autre niveau ne garde pas se dit", async () => {
  const fiche = { type: "fiche", id: "f1", nom: "Le son ou" },
    texte = { nom: "texte.pdf", chemin: "documents/texte.pdf" };
  for (const [ressources, perdu] of [
    [[fiche], "ni ce qu'elle gardait (une pièce jointe)"],
    [[fiche, texte], "ni ce qu'elle gardait (une pièce jointe)"],
    [[texte], ""],
  ]) {
    classeDouble({ CE1: { titre: "Copie" } });
    remplir("Lecture", { ressources, lieu: "BCD" });
    await creerLeWord();
    await changerLeWord(lignes => lignes.filter(ligne => ligne[2] !== "Lecture"));
    const dit = await relire(),
      { lieu, ressources: gardees = [] } = trouver("Copie");
    egal([lieu, gardees.length], ["BCD", ressources.includes(texte) ? 1 : 0], dit);
    vrai(perdu ? dit.includes(perdu) : !dit.includes("n'est plus"), dit);
  }
});

/* ---------- l'horaire écrit après coup, pour une activité que Glacis avait déjà ---------- */

bloc("l'horaire que Glacis garde faute de mieux laisse la place à celui qu'on écrit ensuite dans le Word", async () => {
  classe();
  preparer(plan => [...plan, activite("Chant", "14:00", "14:30", "musique")]);
  /** La semaine type, et « Chant » avec cette case Horaire. */
  const lignes = heure => [
    ["8h30 - 9h30", "Lecture", "Page 12", ""],
    ["9h30 - 10h15", "Calcul", "", ""],
    ["10h15 - 10h30", "Récréation", "", ""],
    ["10h30 - 11h30", "Dictée", "", ""],
    [heure, "Chant", "La ronde", ""],
  ];
  deposer("a la main.docx", cahierDuJeudi(...lignes("")));
  const dit = await relire();
  vrai(dit.includes("celui de Glacis est gardé"), dit);
  egal(trouver("Chant").debut, "14:00");
  deposer("a la main.docx", cahierDuJeudi(...lignes("15h - 15h30")));
  egal([await relire(), trouver("Chant").debut], [JEUDI_LU, "15:00"]);
  remplir("Chant", { debut: "16:00", fin: "16:30" });
  deposer(
    "a la main.docx",
    cahierDuJeudi(...changerCase([ENTETES, ...lignes("13h - 13h30")], "Lecture", "Séance", ""))
  );
  await relire();
  egal(trouver("Chant").debut, "16:00", "déplacée dans Glacis depuis");
});

/* ---------- ce que Glacis dit ---------- */

bloc("un message long dit d'abord ce qui n'est pas lu, et une seule fois qu'un cahier est ancien", () => {
  const jours = ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"],
    dit = phrasesDesRemarques([
      ...jours.map(jour => remarque("ancien", jour, "« ma semaine.docx »")),
      ...jours.map(jour => remarque("dispute", jour, "« Lecture » (séance)")),
      remarque("sansHoraire", "2026-11-03", "« Chant »"),
      remarque("tableau", "2026-11-05"),
    ]);
  egal(dit.split("est plus ancien").length, 2, dit);
  vrai(dit.includes("« Chant » n'a pas d'horaire clair") && dit.includes("le tableau n'est pas lu"), dit);
  vrai(dit.includes("Importer un .docx"), dit);
});
bloc("un conseil ne se lit pas sans sa phrase", () => {
  const jours = ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"],
    dit = phrasesDesRemarques([
      ...jours.flatMap(jour => [
        remarque("dispute", jour, `« Lecture du ${jour} » (séance)`),
        remarque("horaire", jour, `« Calcul du ${jour} »`),
      ]),
      remarque("largeur", "2026-11-05"),
    ]);
  vrai(dit.includes("recopiez-le") && dit.includes("Et 4 autres points"), dit);
  vrai(!dit.includes("écrivez son horaire"), dit);
});
bloc("la colonne « Enseignant ou autonomie » non comprise se dit une fois, avec ses jours", () => {
  const dit = phrasesDesRemarques([
    remarque("presence", "2026-11-05", "« Lecture »"),
    remarque("presence", "2026-11-06", "« Lecture »"),
  ]);
  vrai(dit.startsWith("Jeudi 5 novembre, Vendredi 6 novembre : colonne « Enseignant ou autonomie »"), dit);
  egal(dit.split("« Lecture »").length, 2, dit);
});
bloc("sans titres, une première ligne de niveau « CP/CE1 » n'est pas prise pour une activité", async () => {
  classe({ niveaux: ["CP", "CE1"] });
  deposer(
    "a la main.docx",
    wordDe({
      "Jeudi 5 novembre": [
        ["8h30 - 9h30", "CP/CE1", "Lecture", "Page 12"],
        ["9h30 - 10h15", "CE1", "Calcul", ""],
      ],
    })
  );
  const dit = await relire();
  egal(titres(), DE_LA_SEMAINE);
  vrai(dit.includes("titres des colonnes"), dit);
});

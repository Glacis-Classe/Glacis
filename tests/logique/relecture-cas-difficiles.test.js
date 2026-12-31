// couvre: journee/cahier-journal.js journee/relecture-du-cahier.js journee/ecart-du-cahier.js journee/reprise-du-cahier.js
// couvre: journee/colonnes-du-cahier.js journee/lecture-cahier-journal.js journee/completer-cahier-journal.js journee/remarques-de-lecture.js
/* Un cahier journal Word relu tout seul, dans les cas où il était facile de se tromper : l'horaire écrit après coup, la
   description que Glacis tient de l'emploi du temps, une ligne qui ressemble à des titres, une copie à la date d'origine, un
   remplacement en cours. Venus de la relecture du code, décembre 2026. */
import {
  activite,
  changerLeWord,
  chemin,
  classe,
  classeDouble,
  creerLeWord,
  deposer,
  HEURE,
  importer,
  JOUR,
  lireLeWord,
  NOM,
  parNiveau,
  preparer,
  relire,
  remplir,
  titres,
  trouver,
  VENDREDI,
  wordDe,
} from "./classe-et-cahier-word.mjs";
import { Store } from "./dossier-en-memoire.mjs";
import { changerCase, sansColonne } from "./tableau-word.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { ModeRemplacant } from "../../src/coeur/edition.js";
import { ouvrirWord } from "../../src/coeur/fichiers-word.js";
import { phrasesDesRemarques, remarque } from "../../src/journee/remarques-de-lecture.js";
import { Annuler } from "../../src/preparer/annuler.js";

const sansLaLigne =
  (...retires) =>
  lignes =>
    lignes.filter(ligne => !retires.includes(ligne[1]));
const heuresDe = titre => [trouver(titre).debut, trouver(titre).fin];
const JEUDI_LU = "Cahier journal lu : 1 journée (jeudi 5).";

/* ---------- un horaire mal tapé ---------- */

bloc("« 25h70 » n'est pas une heure : l'horaire de Glacis est gardé, et Glacis le dit", async () => {
  for (const ecrit of ["9h30 – 25h70", "25h70 – 10h15", "9h75 – 10h15", "24h – 25h"]) {
    classe();
    await creerLeWord();
    await changerLeWord(lignes => changerCase(lignes, "Calcul", "Horaire", ecrit));
    const dit = await relire();
    egal(heuresDe("Calcul"), ["09:30", "10:15"], ecrit);
    vrai(dit.includes("mal écrit pour « Calcul »"), `${ecrit} : ${dit}`);
  }
});
bloc("« 25h70 » pour une activité nouvelle : Glacis choisit un vrai horaire, et demande de le vérifier", async () => {
  classe({ semaine: [] });
  const lignes = [
    ["Horaire", "Activité", "Séance"],
    ["8h30 - 9h30", "Lecture", "Page 12"],
    ["9h30 - 25h70", "Calcul", "Les doubles"],
    ["10h30 - 11h30", "Dictée", ""],
  ];
  deposer("ma semaine.docx", wordDe({ "Jeudi 5 novembre": lignes }));
  const dit = await relire();
  egal(
    [titres(), heuresDe("Calcul")],
    [
      ["Lecture", "Calcul", "Dictée"],
      ["09:30", "10:30"],
    ]
  );
  vrai(dit.includes("« Calcul » ; vérifiez"), dit);
});

/* ---------- un caractère de contrôle, venu d'un autre logiciel ---------- */

bloc("un caractère de contrôle collé dans une séance n'abîme pas le Word, et revient sans rien changer", async () => {
  classe();
  const colle = { contenu: "Les doubles\u000bpuis\u0002 les moitiés", materiel: "Ardoises\u000cet craies" };
  remplir("Calcul", colle);
  await creerLeWord();
  const { zip } = await ouvrirWord(await (await Store.dir.fichier(chemin(NOM)).getFile()).arrayBuffer());
  egal(
    (await zip.texte("word/document.xml")).match(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g),
    null,
    "ce que Word refuse"
  );
  const [lignes] = Object.values(await lireLeWord()),
    calcul = lignes.find(([, titre]) => titre === "Calcul");
  egal(
    [calcul[2], calcul[3]],
    ["Les doubles puis les moitiés", "Ardoises et craies"],
    "une coupure ne colle pas les mots"
  );
  await importer();
  egal(trouver("Calcul").contenu, colle.contenu, "le Word dit la même chose : Glacis garde le texte tel quel");
});

/* ---------- ce qui vient de l'emploi du temps n'est pas un travail fait dans Glacis ---------- */

const AVEC_DESCRIPTION = [
  activite("Lecture", "08:30", "09:30", "francais", { detail: "Manuel, étude du code" }),
  activite("Calcul", "09:30", "10:15", "maths", { detail: "Calcul mental puis fichier" }),
  activite("Dictée", "10:30", "11:30"),
];
bloc("une ligne retirée d'un Word qui n'a pas les descriptions de l'emploi du temps retire l'activité", async () => {
  classe({ semaine: AVEC_DESCRIPTION });
  const lignes = [
    ["Horaire", "Activité", "Séance"],
    ["8h30 - 9h30", "Lecture", "Page 12"],
    ["9h30 - 10h15", "Calcul", "Les doubles"],
    ["10h30 - 11h30", "Dictée", ""],
  ];
  deposer("ma semaine.docx", wordDe({ "Jeudi 5 novembre": lignes }));
  await relire();
  deposer("ma semaine.docx", wordDe({ "Jeudi 5 novembre": sansLaLigne("Calcul")(lignes) }));
  egal([await relire(), titres()], [JEUDI_LU, ["Lecture", "Dictée"]]);
});
bloc("une description effacée sous le titre, puis réécrite dans le Word : le Word est suivi", async () => {
  classe({ semaine: AVEC_DESCRIPTION });
  await creerLeWord();
  const sous = detail => lignes =>
    lignes.map(ligne => (ligne[1].startsWith("Calcul") ? ligne.with(1, ["Calcul", ...detail].join("\n")) : ligne));
  await changerLeWord(sous([]));
  egal(
    [await relire(), trouver("Calcul").detail],
    [JEUDI_LU, undefined],
    "effacée dans le Word, elle l'est dans Glacis"
  );
  await changerLeWord(sous(["Les ardoises d'abord"]));
  egal([await relire(), trouver("Calcul").detail], [JEUDI_LU, "Les ardoises d'abord"]);
});
bloc("un texte écrit dans la case d'une pause se change, se vide et part avec elle", async () => {
  classe();
  await creerLeWord();
  const service = texte => changerLeWord(lignes => changerCase(lignes, "Récréation", "Séance", texte));
  await service("Service de cour");
  egal([await relire(), trouver("Récréation").contenu], [JEUDI_LU, "Service de cour"]);
  await service("Pas de service");
  egal([await relire(), trouver("Récréation").contenu], [JEUDI_LU, "Pas de service"]);
  await service("");
  egal([await relire(), trouver("Récréation").contenu], [JEUDI_LU, undefined]);
  await service("Service de cour");
  await relire();
  await changerLeWord(sansLaLigne("Récréation"));
  egal([await relire(), titres()], [JEUDI_LU, ["Lecture", "Calcul", "Dictée"]]);
});

/* ---------- ce que le Word n'écrit pas ---------- */

bloc(
  "un document joint dans Glacis depuis garde l'activité retirée du Word ; s'il y était avant, elle part",
  async () => {
    const fiche = { ressources: [{ type: "fiche", id: "f1", nom: "Les doubles" }], lieu: "BCD" };
    classe();
    await creerLeWord();
    remplir("Calcul", fiche);
    await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 12"));
    await relire();
    await changerLeWord(sansLaLigne("Calcul", "Dictée"));
    let dit = await relire();
    egal([titres(), trouver("Calcul").ressources.length], [["Lecture", "Calcul", "Récréation"], 1]);
    vrai(dit.includes("« Calcul »") && dit.includes("gardée"), dit);
    classe();
    remplir("Calcul", fiche);
    await creerLeWord();
    await changerLeWord(sansLaLigne("Calcul"));
    dit = await relire();
    egal(titres(), ["Lecture", "Récréation", "Dictée"]);
    vrai(dit.includes("une pièce jointe, le lieu"), dit);
  }
);

/* ---------- l'horaire écrit après coup ---------- */

bloc("une activité ajoutée sans heure : l'horaire choisi par Glacis se dit, celui du Word le remplace", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  await changerLeWord(lignes => [...lignes, ["", "Chant", "La ronde", "", ""]]);
  const dit = await relire();
  vrai(dit.includes("« Chant »") && dit.includes("vérifiez"), dit);
  await changerLeWord(lignes => changerCase(lignes, "Lecture", "Matériel", "Ardoises"));
  egal(await relire(), JEUDI_LU, "l'heure toujours vide n'est pas redite");
  await changerLeWord(lignes => changerCase(lignes, "Chant", "Horaire", "13 h 30 – 14 h"));
  egal([await relire(), heuresDe("Chant")], [JEUDI_LU, ["13:30", "14:00"]]);
});
bloc("l'horaire choisi par Glacis, puis déplacé dans Préparer, n'est pas remplacé en silence", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  await changerLeWord(lignes => [...lignes, ["", "Chant", "La ronde", "", ""]]);
  await relire();
  remplir("Chant", { debut: "14:00", fin: "14:30" });
  await changerLeWord(lignes => changerCase(lignes, "Chant", "Horaire", "13 h 30 – 14 h"));
  const dit = await relire();
  egal(heuresDe("Chant"), ["14:00", "14:30"]);
  vrai(dit.includes("« Chant » (horaire)"), dit);
});
bloc("une ligne retirée pendant qu'une autre n'avait pas d'heure part dès que l'heure est écrite", async () => {
  classe();
  await creerLeWord();
  await changerLeWord(lignes => {
    const [entetes, lecture, ...suite] = sansLaLigne("Dictée")(lignes);
    return [entetes, lecture, ["", "Chant", "La ronde", "", ""], ...suite];
  });
  const dit = await relire();
  vrai(dit.includes("« Chant » n'a pas d'horaire clair") && !dit.includes("vérifiez"), dit);
  vrai(titres().includes("Dictée"), "tant qu'une ligne n'est pas placée, aucune activité n'est retirée");
  await changerLeWord(lignes => changerCase(lignes, "Chant", "Horaire", "11 h 30 – 12 h"));
  egal([await relire(), titres()], [JEUDI_LU, ["Lecture", "Calcul", "Récréation", "Chant"]]);
});

/* ---------- les lignes d'un tableau qui trompent ---------- */

const AVEC_ATELIERS = [
  activite("Lecture", "08:30", "09:30"),
  activite("Activités autonomes", "09:30", "10:15", "autre", { contenu: "Travail sur fichier" }),
  activite("Dictée", "10:30", "11:30"),
];
bloc("« Activités autonomes » sans heure n'est pas prise pour une ligne de titres", async () => {
  classe({ semaine: AVEC_ATELIERS });
  await creerLeWord();
  await changerLeWord(lignes =>
    changerCase(changerCase(lignes, "Activités autonomes", "Horaire", ""), "Dictée", "Séance", "Les mots en ou")
  );
  const dit = await relire();
  egal([titres(), trouver("Dictée").contenu], [["Lecture", "Activités autonomes", "Dictée"], "Les mots en ou"]);
  egal(heuresDe("Activités autonomes"), ["09:30", "10:15"]);
  vrai(dit.includes("horaire vide") && !dit.includes("Colonne"), dit);
});
bloc(
  "la même, dans un Word fait à la main et sans horaires : sa séance et les lignes suivantes sont lues",
  async () => {
    classe({ semaine: AVEC_ATELIERS });
    deposer(
      "a la main.docx",
      wordDe({
        "Jeudi 5 novembre": [
          ["Activité", "Séance", "Matériel"],
          ["Activités autonomes", "Travail sur ardoise", ""],
          ["Dictée", "Les mots en ou", "Ardoises"],
        ],
      })
    );
    await relire();
    egal(
      [trouver("Activités autonomes").contenu, trouver("Dictée").contenu, trouver("Dictée").materiel],
      ["Travail sur ardoise", "Les mots en ou", "Ardoises"]
    );
  }
);
bloc("une ligne de titres répétée au milieu du tableau n'est pas une activité", async () => {
  classe();
  await creerLeWord();
  await changerLeWord(([entetes, lecture, ...suite]) => [entetes, lecture, entetes, ...suite]);
  egal([await relire(), titres()], ["", ["Lecture", "Calcul", "Récréation", "Dictée"]]);
});
bloc(
  "une ligne fusionnée sur toute la largeur est lue si elle porte une heure ; sinon Glacis le dit, une fois",
  async () => {
    classe();
    await creerLeWord();
    const large = texte => [{ texte, colonnes: 5 }];
    await changerLeWord(([entetes, , , , dictee]) => [
      entetes,
      large("Matin (8 h 30 – 11 h 30)"),
      large("8 h 30 – 10 h 15  Sortie à la ferme"),
      large("Récréation"),
      large("Penser aux gourdes"),
      dictee,
    ]);
    const dit = await relire();
    egal(
      [titres(), heuresDe("Sortie à la ferme")],
      [
        ["Sortie à la ferme", "Récréation", "Dictée"],
        ["08:30", "10:15"],
      ]
    );
    vrai(dit.includes("toute la largeur") && !dit.includes("gourdes") && !dit.includes("Matin"), dit);
    await changerLeWord(lignes => lignes);
    egal(await relire(), "");
  }
);
bloc("cours double, tableau sans titres : la colonne « Niveau » n'est pas prise pour les activités", async () => {
  classeDouble();
  await creerLeWord();
  await changerLeWord(lignes => sansColonne(sansColonne(lignes, "Enseignant"), "Différenciation").slice(1));
  const dit = await relire();
  egal(parNiveau(), ["Lecture Tous", "Calcul Tous"]);
  vrai(dit.includes("titres des colonnes"), dit);
});

/* ---------- la date du fichier, deux cahiers ---------- */

bloc("une copie faite à la maison, à sa date d'origine, est lue même si elle est plus ancienne", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  const journees = await lireLeWord(),
    [jeudi] = Object.keys(journees),
    hier = Store.get("cj").imports[NOM] - 24 * HEURE;
  remplir("Calcul", { materiel: "Jetons" });
  deposer(NOM, wordDe({ ...journees, [jeudi]: changerCase(journees[jeudi], "Lecture", "Séance", "Page 14") }), hier);
  egal([await relire(), trouver("Lecture").contenu, trouver("Calcul").materiel], [JEUDI_LU, "Page 14", "Jetons"]);
  egal(await relire(), "");
  // la même copie, un peu plus ancienne sur un autre ordinateur : rien ne s'écrit, sinon les deux postes se répondraient
  deposer(NOM, await (await Store.dir.fichier(`cahier-journal/${NOM}`).getFile()).arrayBuffer(), hier - 1);
  const avant = Store.get("cj");
  egal([await relire(), Store.get("cj") === avant || Store.get("cj").imports[NOM]], ["", true]);
});
bloc("un cahier plus ancien que celui qui est suivi n'est pas repris, et Glacis le dit", async () => {
  classe();
  await creerLeWord();
  await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 12"));
  await relire();
  const hier = Store.get("cj").imports[NOM] - 24 * HEURE,
    /** Un cahier d'une seule activité, avec cette séance. */
    maison = seance =>
      wordDe({
        "Jeudi 5 novembre": [
          ["Horaire", "Activité", "Séance"],
          ["8h30-9h30", "Lecture", seance],
        ],
      });
  deposer("ma semaine.docx", maison("Page 20"), hier);
  const dit = await relire();
  egal(trouver("Lecture").contenu, "Page 12");
  vrai(dit.includes("« ma semaine.docx » est plus ancien"), dit);
  deposer("copie.docx", maison("Page 12"), hier);
  egal(await relire(), "", "il ne dit rien de différent");
});

/* ---------- ce que Glacis dit ---------- */

bloc("un cahier importé dit le travail qu'il remplace, et « Annuler » le rend", async () => {
  classe();
  await creerLeWord();
  remplir("Calcul", { contenu: "Les doubles", materiel: "Jetons" }, VENDREDI);
  preparer(plan => [...plan, activite("Chant", "11:30", "12:00", "musique", { contenu: "La ronde" })], VENDREDI);
  const dit = await importer();
  vrai(dit.includes("« Calcul » (séance, matériel)") && dit.includes("« Chant »"), dit);
  egal([titres(VENDREDI).includes("Chant"), trouver("Calcul", VENDREDI).contenu], [false, undefined]);
  await Annuler.annuler();
  egal([trouver("Chant", VENDREDI).contenu, trouver("Calcul", VENDREDI).materiel], ["La ronde", "Jetons"]);
});
bloc("pendant un remplacement, le cahier est suivi ; ce qu'il faut en dire attend l'enseignant", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  remplir("Lecture", { contenu: "Page 13" });
  ModeRemplacant.noter(true);
  await changerLeWord(lignes =>
    changerCase(changerCase(lignes, "Lecture", "Séance", "Page 14"), "Calcul", "Séance", "Les doubles")
  );
  egal(await relire(), JEUDI_LU);
  egal(Store.get("cj").jours[JOUR].plan[1].contenu, "Les doubles");
  ModeRemplacant.noter(false);
  const dit = await relire();
  vrai(dit.includes("« Lecture » (séance)"), dit);
  egal([await relire(), "aDire" in Store.get("cj")], ["", false]);
});
bloc("un message long compte la suite, avec les jours à relire ; une colonne sans titre se dit", () => {
  const jours = ["2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"],
    remarques = jours.flatMap(jour => [
      remarque("sansTitre", jour),
      remarque("gardee", jour, `« Calcul ${jour} »`),
      ...["Lire", "Dire", "Écrire", "Compter", "Chanter", "Courir"].map(titre =>
        remarque("horaire", jour, `« ${titre} » le ${jour}`)
      ),
    ]),
    dit = phrasesDesRemarques(remarques);
  vrai(
    dit.endsWith("Et 4 autres points (Lundi 2 novembre, Mardi 3 novembre, Jeudi 5 novembre, Vendredi 6 novembre)."),
    dit
  );
  vrai(!dit.includes("Préparer"), dit);
  egal(phrasesDesRemarques([remarque("colonne", "", "sans titre")]), "Colonne que Glacis ne lit pas : sans titre.");
  const noms = phrasesDesRemarques(remarques.filter(({ sorte, jour }) => sorte === "horaire" && jour === jours[0]));
  vrai(noms.includes(`« Compter » le ${jours[0]} et 2 autres`), noms);
});

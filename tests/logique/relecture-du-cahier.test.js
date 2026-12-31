// couvre: journee/cahier-journal.js journee/relecture-du-cahier.js journee/ecart-du-cahier.js journee/reprise-du-cahier.js
// couvre: journee/connu-du-jour.js journee/remarques-de-lecture.js
// couvre: journee/colonnes-du-cahier.js journee/lecture-cahier-journal.js journee/completer-cahier-journal.js journee/cahier-journal-word.js
/* Un cahier journal Word relu tout seul n'efface pas ce qui a été fait dans Glacis. Chaque essai écrit le vrai fichier de la
   semaine dans un dossier en mémoire, le change comme on le ferait dans Word, fait autre chose dans Glacis, puis le laisse
   relire (classe-et-cahier-word.mjs). Les tableaux maladroits et les dates : relecture-cas-difficiles.test.js. */
import {
  activite,
  changerLeWord,
  classe,
  classeDouble,
  creerLeWord,
  dater,
  deposer,
  importer,
  JEUDI,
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
  chemin,
} from "./classe-et-cahier-word.mjs";
import { messages, Store } from "./dossier-en-memoire.mjs";
import { changerCase, sansColonne, tableauXml } from "./tableau-word.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { TravailRemplacant } from "../../src/coeur/travail-remplacant.js";
import { CahierJournalWord } from "../../src/journee/cahier-journal-word.js";
import { planComplet, planDuJour } from "../../src/journee/edt-modele.js";
import { Annuler } from "../../src/preparer/annuler.js";

bloc("un fichier recopié sans changement, ou enregistré sans rien changer, ne ramène rien d'ancien", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  preparer(plan => {
    Object.assign(plan[0], { contenu: "Page 13", debut: "08:40" });
    return plan.filter(({ titre }) => titre !== "Calcul");
  });
  const attendu = structuredClone(planDuJour(JEUDI));
  dater(NOM); // rendu par une clé ou une synchronisation : la date seule avance
  egal(await relire(), "");
  egal(planDuJour(JEUDI), attendu);
  await changerLeWord(lignes => lignes); // un autre fichier, octet pour octet, qui dit la même chose
  egal(await relire(), "");
  egal(planDuJour(JEUDI), attendu);
  egal(planDuJour(VENDREDI), null, "un jour que personne n'a changé suit toujours l'emploi du temps");
});

bloc("une case changée dans Word ne reprend qu'elle : le travail fait dans Glacis reste", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12", materiel: "Ardoises" });
  await creerLeWord();
  preparer(plan => {
    Object.assign(plan[0], { materiel: "Ardoises et feutres", debut: "08:40", titre: "Lecture suivie" });
    const reste = plan.filter(({ titre }) => titre !== "Dictée"); // retirée dans Glacis
    return [...reste, activite("Chant", "10:30", "11:00", "musique", { contenu: "La ronde" })]; // ajoutée dans Glacis
  });
  remplir("Calcul", { contenu: "Les doubles" }, VENDREDI);
  await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 13"));
  egal(await relire(), "Cahier journal lu : 1 journée (jeudi 5).");
  const { contenu, materiel, debut } = trouver("Lecture suivie");
  egal([contenu, materiel, debut], ["Page 13", "Ardoises et feutres", "08:40"]);
  egal(titres(), ["Lecture suivie", "Calcul", "Récréation", "Chant"]);
  egal([trouver("Chant").contenu, trouver("Calcul", VENDREDI).contenu], ["La ronde", "Les doubles"]);
  // une seconde fois, sans repasser par Glacis
  await changerLeWord(lignes => changerCase(lignes, "Calcul", "Matériel", "Jetons"));
  await relire();
  egal([trouver("Calcul").materiel, trouver("Lecture suivie").contenu], ["Jetons", "Page 13"]);
  egal(titres(), ["Lecture suivie", "Calcul", "Récréation", "Chant"]);
});

bloc("la même case changée des deux côtés : Glacis garde la sienne et le dit, une fois", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  remplir("Lecture", { contenu: "Page 12, puis le son ou" });
  await changerLeWord(lignes =>
    changerCase(changerCase(lignes, "Lecture", "Séance", "Page 14"), "Lecture", "Matériel", "Ardoises")
  );
  const dit = await relire();
  egal([trouver("Lecture").contenu, trouver("Lecture").materiel], ["Page 12, puis le son ou", "Ardoises"]);
  vrai(dit.includes("« Lecture » (séance)") && dit.includes("recopiez-le"), dit);
  await changerLeWord(lignes => changerCase(lignes, "Calcul", "Séance", "Les doubles"));
  egal(await relire(), "Cahier journal lu : 1 journée (jeudi 5).", "déjà dit : rien de neuf dans cette case");
  // choisi par l'enseignant lui-même, le cahier est suivi en entier ; il dit ce qu'il remplace, et « Annuler » le rend
  const ditALImport = await importer();
  egal(trouver("Lecture").contenu, "Page 14");
  vrai(ditALImport.includes("remplace") && ditALImport.includes("« Lecture » (séance)"), ditALImport);
  await Annuler.annuler();
  egal(trouver("Lecture").contenu, "Page 12, puis le son ou");
});

bloc("une ligne retirée du Word retire l'activité, sauf si elle a été préparée depuis dans Glacis", async () => {
  classe();
  await creerLeWord();
  remplir("Calcul", { contenu: "Les doubles" });
  await changerLeWord(lignes => lignes.filter(ligne => !["Calcul", "Dictée"].includes(ligne[1])));
  const dit = await relire();
  egal(titres(), ["Lecture", "Calcul", "Récréation"]);
  vrai(dit.includes("« Calcul »") && dit.includes("gardée"), dit);
  vrai(!dit.includes("Dictée"), dit);
});

bloc("une activité retirée dans Glacis revient si Word la change, pas sinon", async () => {
  classe();
  await creerLeWord();
  preparer(plan => plan.filter(({ titre }) => !["Calcul", "Dictée"].includes(titre)));
  await changerLeWord(lignes => changerCase(lignes, "Calcul", "Séance", "Les doubles"));
  await relire();
  egal(titres(), ["Lecture", "Calcul", "Récréation"]);
  egal([trouver("Calcul").contenu, trouver("Calcul").type], ["Les doubles", "maths"]);
});

bloc(
  "un fichier copié à moitié n'est pas noté comme lu : il l'est dès qu'il est entier, et ne le dit qu'une fois",
  async () => {
    classe();
    await creerLeWord();
    await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 12"));
    const entier = await (await Store.dir.fichier(chemin(NOM)).getFile()).arrayBuffer(),
      { modif } = Store.dir.fichier(chemin(NOM)),
      avant = Store.get("cj").imports[NOM];
    deposer(NOM, entier.slice(0, entier.byteLength / 2), modif);
    vrai((await relire()).startsWith("Lecture impossible"), messages.join());
    egal(Store.get("cj").imports[NOM], avant);
    egal(await relire(), "", "retenté sans le redire");
    deposer(NOM, entier, modif); // la copie se termine : même date
    await relire();
    egal(trouver("Lecture").contenu, "Page 12");
    egal(Store.get("cj").imports[NOM], modif);
  }
);

bloc("un cahier sans aucune journée est dit une fois, puis noté", async () => {
  classe();
  deposer("Réunion.docx", CahierJournalWord.paquet(CahierJournalWord.paragraphe("Ordre du jour")));
  vrai((await relire()).includes("aucune journée reconnue"), messages.join());
  egal(await relire(), "");
});

bloc("une copie sous un autre nom se compare au cahier dont elle vient", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  remplir("Lecture", { contenu: "Page 13" });
  const journees = await lireLeWord();
  deposer("semaine de novembre.docx", wordDe(journees));
  egal(await relire(), "");
  egal(trouver("Lecture").contenu, "Page 13");
  await changerLeWord(lignes => changerCase(lignes, "Calcul", "Séance", "Les doubles"), "semaine de novembre.docx");
  await relire();
  egal([trouver("Lecture").contenu, trouver("Calcul").contenu], ["Page 13", "Les doubles"]);
});

bloc(
  "un cahier noté par une version d'avant, sans empreinte : ce qu'il dit déjà est retenu sans être repris",
  async () => {
    classe();
    remplir("Lecture", { contenu: "Page 12" });
    await creerLeWord();
    remplir("Lecture", { contenu: "Page 13" });
    const { jours, imports } = structuredClone(Store.get("cj"));
    Store.memoire.cj = { jours, imports, bilans: {} };
    egal(await relire(), "");
    egal(trouver("Lecture").contenu, "Page 13");
    await changerLeWord(lignes => changerCase(lignes, "Calcul", "Séance", "Les doubles"));
    await relire();
    egal([trouver("Lecture").contenu, trouver("Calcul").contenu], ["Page 13", "Les doubles"]);
  }
);

bloc("un cahier jamais vu complète un jour préparé dans Glacis ; ce qui y était préparé reste, et se dit", async () => {
  classe();
  preparer(plan => {
    Object.assign(plan[0], { contenu: "Page 12", materiel: "Ardoises" });
    return [...plan, activite("Chant", "13:30", "14:00", "musique")];
  });
  deposer(
    "écrit à la maison.docx",
    wordDe({
      "Jeudi 5 novembre": [
        ["Horaire", "Activité", "Contenu", "Matériel"],
        ["8h30 - 9h20", "Lecture", "Page 14", ""],
        ["9h30 - 10h15", "Calcul", "Les doubles", "Jetons"],
      ],
      Vendredi: [
        ["Horaire", "Activité", "Contenu"],
        ["8h30 - 11h30", "Sortie", "La ferme"],
      ],
    })
  );
  const dit = await relire(),
    { contenu, materiel, fin } = trouver("Lecture");
  egal([contenu, materiel, fin], ["Page 12", "Ardoises", "09:20"]);
  egal(trouver("Calcul").contenu, "Les doubles");
  egal(titres(), ["Lecture", "Calcul", "Chant"], "Récréation et Dictée n'y sont plus, Chant venait de Glacis");
  vrai(dit.includes("« Lecture » (séance)") && dit.includes("« Chant »"), dit);
  egal(titres(VENDREDI), ["Sortie"], "un jour que Glacis n'avait pas préparé suit le cahier en entier");
});

bloc("une colonne ajoutée à la main ne prend pas la place de « Séance », et se dit une fois", async () => {
  classe();
  await creerLeWord();
  const avecCompetences = (lignes, texte) =>
    lignes.map((ligne, rang) => [...ligne.slice(0, 2), rang ? texte : "Compétences", ...ligne.slice(2)]);
  await changerLeWord(lignes => avecCompetences(changerCase(lignes, "Lecture", "Séance", "Page 12"), "Lire un mot"));
  let dit = await relire();
  egal([trouver("Lecture").contenu, trouver("Calcul").contenu], ["Page 12", undefined]);
  vrai(dit.includes("« Compétences »"), dit);
  await changerLeWord(lignes => changerCase(lignes, "Calcul", "Séance", "Les doubles"));
  dit = await relire();
  egal([trouver("Lecture").contenu, trouver("Calcul").contenu], ["Page 12", "Les doubles"]);
  vrai(!dit.includes("Compétences"), dit);
});

bloc("des cases fusionnées ne décalent pas les suivantes ; celles qu'elles couvrent ne disent rien", async () => {
  classe();
  remplir("Lecture", { contenu: "Page 12", materiel: "Ardoises", diff: "Texte agrandi" });
  await creerLeWord();
  await changerLeWord(lignes =>
    changerCase(lignes, "Lecture", "Différenciation", "Avec le tuteur").map(ligne =>
      ligne[1] === "Lecture" ? [ligne[0], ligne[1], { texte: "Page 12\nArdoises", colonnes: 2 }, ligne[4]] : ligne
    )
  );
  await relire();
  const { contenu, materiel, diff } = trouver("Lecture");
  egal([contenu, materiel, diff], ["Page 12\nArdoises", "Ardoises", "Avec le tuteur"]);
  // l'horaire et l'activité réunis dans une seule case
  await changerLeWord(lignes =>
    lignes.map(ligne =>
      ligne[1] === "Calcul" ? [{ texte: `${ligne[0]}\nCalcul`, colonnes: 2 }, "Les doubles", ...ligne.slice(3)] : ligne
    )
  );
  await relire();
  egal([trouver("Calcul").contenu, trouver("Calcul").debut], ["Les doubles", "09:30"]);
});

bloc("des titres de colonnes incompris : la journée reste telle quelle, et Glacis le dit", async () => {
  classe({ niveaux: ["CP", "CE1"] });
  remplir("Lecture", { contenu: "Page 12" });
  await creerLeWord();
  const avant = structuredClone(planDuJour(JEUDI));
  await changerLeWord(([, ...lignes]) => [["Quand", "Qui", "Quoi", "Comment", "Où", "Avec", "Et puis"], ...lignes]);
  const dit = await relire();
  egal(planDuJour(JEUDI), avant);
  vrai(dit.includes("titres des colonnes") && dit.includes("eudi 5 novembre"), dit);
});

bloc("un tableau coupé en deux dont une moitié n'est pas comprise ne retire aucune activité", async () => {
  classe();
  await creerLeWord();
  const [jeudi] = Object.keys(await lireLeWord()),
    { [jeudi]: lignes, ...reste } = await lireLeWord(),
    [entetes, lecture, ...suite] = changerCase(lignes, "Lecture", "Séance", "Page 12");
  const corps =
    CahierJournalWord.paragraphe(jeudi) +
    tableauXml([entetes, lecture]) +
    tableauXml([["Quand", "Quoi", "Comment", "Avec quoi", "Pour qui"], ...suite]);
  egal(Object.keys(reste).length, 1);
  deposer(NOM, CahierJournalWord.paquet(corps));
  vrai((await relire()).includes("titres des colonnes"), messages.join());
  egal(titres(), ["Lecture", "Calcul", "Récréation", "Dictée"]);
  egal(trouver("Lecture").contenu, "Page 12");
});

bloc("une heure mal écrite ou effacée : celle de Glacis est reprise, et Glacis le dit", async () => {
  classe();
  await creerLeWord();
  await changerLeWord(lignes => {
    const maladroit = changerCase(lignes, "Lecture", "Horaire", "8 h 30 – 8 h 10");
    return changerCase(changerCase(maladroit, "Lecture", "Séance", "Page 12"), "Calcul", "Horaire", "");
  });
  const dit = await relire(),
    [lecture, calcul] = [trouver("Lecture"), trouver("Calcul")];
  egal([lecture.debut, lecture.fin, lecture.contenu], ["08:30", "09:30", "Page 12"]);
  egal([calcul.debut, calcul.fin], ["09:30", "10:15"]);
  vrai(dit.includes("« Lecture »") && dit.includes("« Calcul »") && dit.includes("horaire"), dit);
  // l'heure corrigée est suivie
  await changerLeWord(lignes => changerCase(lignes, "Lecture", "Horaire", "8 h 30 – 9 h 10"));
  await relire();
  egal([trouver("Lecture").debut, trouver("Lecture").fin], ["08:30", "09:10"]);
});

bloc("sans horaires, une activité que Glacis ne connaît pas est signalée, et le niveau est suivi", async () => {
  classe({
    niveaux: ["CP", "CE1"],
    semaine: [
      activite("Lecture", "08:30", "09:30", "francais", { variantesParNiveau: { CE1: { titre: "Copie" } } }),
      activite("Calcul", "09:30", "10:15", "maths", { niveau: "CE1" }),
    ],
  });
  deposer(
    "sans heures.docx",
    wordDe({
      "Jeudi 5 novembre": [
        ["Niveau", "Activité", "Séance"],
        ["Tous", "Lecture", "Page 12"],
        ["CP", "Calcul", "Les doubles"],
        ["Tous", "Judo", "Les chutes"],
      ],
    })
  );
  const dit = await relire(),
    lecture = trouver("Lecture");
  egal([lecture.debut, lecture.contenu, lecture.variantesParNiveau], ["08:30", "Page 12", undefined]);
  egal([trouver("Calcul").niveau, trouver("Calcul").contenu], ["CP", "Les doubles"]);
  egal(titres(), ["Lecture", "Calcul"]);
  vrai(dit.includes("« Judo »") && dit.includes("horaire"), dit);
});

bloc(
  "au retour d'un remplacement : le cahier est suivi, la journée du remplaçant reste, et Glacis le dit",
  async () => {
    classe();
    remplir("Lecture", { contenu: "Page 12" });
    await creerLeWord();
    TravailRemplacant.ecrireProgramme(JOUR, { plan: [activite("Sortie", "08:30", "11:30", "eps")] });
    await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "Page 13"));
    const dit = await relire();
    egal(titres(), ["Sortie"], "la journée du remplaçant est toujours là");
    egal(Store.get("cj").jours[JOUR].plan[0].contenu, "Page 13", "le programme de l'enseignant suit son cahier");
    vrai(dit.includes("Pendant votre absence"), dit);
    // importé par un geste : pareil, il n'a encore rien choisi
    await importer();
    egal(titres(), ["Sortie"]);
  }
);

bloc("la colonne « Matériel » retirée du Word ne dit rien, même après une relecture", async () => {
  classe();
  remplir("Lecture", { materiel: "Ardoises" });
  await creerLeWord();
  await changerLeWord(lignes => sansColonne(changerCase(lignes, "Lecture", "Séance", "Page 12"), "Matériel"));
  await relire();
  egal([trouver("Lecture").materiel, trouver("Lecture").contenu], ["Ardoises", "Page 12"]);
});

bloc(
  "cours double : la ligne d'un niveau retirée du Word l'est dans Glacis, sauf si elle y a été préparée",
  async () => {
    const sansLaCopie = lignes => lignes.filter(ligne => ligne[2] !== "Copie");
    classeDouble({ CE1: { titre: "Copie" } });
    await creerLeWord();
    await changerLeWord(sansLaCopie);
    egal(await relire(), "Cahier journal lu : 1 journée (jeudi 5).");
    egal(parNiveau(), ["Lecture CP", "Calcul Tous"]);
    classeDouble({ CE1: { titre: "Copie" } });
    await creerLeWord();
    remplir("Lecture", { variantesParNiveau: { CE1: { titre: "Copie", contenu: "Le poème" } } });
    await changerLeWord(lignes => changerCase(sansLaCopie(lignes), "Lecture", "Séance", "Page 12"));
    const dit = await relire();
    egal(parNiveau(), ["Lecture CP", "Copie CE1", "Calcul Tous"]);
    egal([trouver("Copie").contenu, trouver("Lecture").contenu], ["Le poème", "Page 12"]);
    vrai(dit.includes("« Copie »") && dit.includes("gardée"), dit);
  }
);

bloc("cours double : une activité « Tous » coupée en deux lignes garde son lieu des deux côtés", async () => {
  classeDouble();
  await creerLeWord();
  remplir("Lecture", { materiel: "Ardoises" });
  await changerLeWord(lignes =>
    lignes.flatMap(ligne => {
      if (ligne[2] !== "Lecture") return [ligne];
      const duCE1 = ligne.with(1, "CE1").with(3, "Page 13");
      return [ligne.with(1, "CP").with(3, "Page 12"), duCE1];
    })
  );
  egal(await relire(), "Cahier journal lu : 1 journée (jeudi 5).");
  egal(
    planComplet(JEUDI).map(({ niveau, lieu, contenu, materiel }) => [niveau, lieu, contenu, materiel]),
    [
      ["CP", "BCD", "Page 12", "Ardoises"],
      ["CE1", "BCD", "Page 13", "Ardoises"],
      [undefined, undefined, undefined, undefined],
    ]
  );
});

bloc("une séance de plusieurs lignes changée d'un mot dans Word garde ses lignes", async () => {
  classe();
  remplir("Lecture", { contenu: "1. Rappel\n2. Page 12" });
  await creerLeWord();
  await changerLeWord(lignes => changerCase(lignes, "Lecture", "Séance", "1. Rappel\n2. Page 13"));
  await relire();
  egal(trouver("Lecture").contenu, "1. Rappel\n2. Page 13");
});

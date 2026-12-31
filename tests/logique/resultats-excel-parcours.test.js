// couvre: resultats/resultats-excel.js resultats/resultats-excel-lecture.js resultats/resultats-excel-trace.js
// couvre: resultats/resultats-excel-fusion.js resultats/resultats-excel-contenu.js resultats/resultats-excel-a-verifier.js
/* Le classeur Excel lié, du début à la fin : ni un classeur illisible, ni un classeur en retard, ni une case vidée ne font
   perdre une note ou un texte. Un vrai dossier (en mémoire), de vrais fichiers .xlsx, des élèves fictifs. */
import {
  dansExcel,
  feuillesDuClasseur,
  fichierDuClasseur,
  messages,
  photographier,
  redemarrer,
  relierLaClasse,
  remettre,
  remplacerLeClasseur,
  Resultats,
  ResultatsExcel,
  Store,
  verrouiller,
} from "./classeur-de-la-classe.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { lireFichier, refuserEcriture } from "./dossier-en-memoire.mjs";
import { PrenomsSuivis } from "../../src/eleves/prenoms-suivis.js";
import { POURQUOI } from "../../src/resultats/resultats-excel-fusion.js";
import { resultatsRemplaces } from "../../src/resultats/resultats-prenoms.js";

/* les lignes des trois élèves dans une feuille de discipline : ligne 1 le titre, ligne 2 le code, puis Alice, Bruno, Chloé */
const ALICE = 2,
  BRUNO = 3;
/** Ce que Glacis montre et ce que le classeur contient, pour un élève et la première compétence d'une discipline. */
const noteDansLeClasseur = async (discipline, ligne) => (await feuillesDuClasseur())[discipline][ligne][1] ?? "";
console.warn = () => {}; // un classeur verrouillé est noté dans la console : ici, c'est voulu
const illisible = "un classeur protégé par un mot de passe, ou copié à moitié";

bloc("classeur illisible, note saisie, classeur revenu : rien n'est perdu, ni d'un côté ni de l'autre", async () => {
  await relierLaClasse({ evals: { lire: { Alice: { code: "A", date: "2026-10-01" } } } });
  /* dans Excel, Bruno reçoit PA ; mais le classeur arrive d'abord à moitié copié */
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  const entier = await photographier();
  remplacerLeClasseur(illisible);
  await ResultatsExcel.verifier();
  Resultats.poser("compter", "Alice", "NA"); // une note saisie dans Glacis pendant ce temps
  await ResultatsExcel.synchroniser();
  egal(await fichierDuClasseur().blob.text(), illisible, "rien n'est écrit sur un classeur illisible");
  egal(messages.filter(texte => /classeur/i.test(texte)).length, 1, `dit une seule fois : ${messages.join(" | ")}`);
  /* Glacis est fermé, rouvert, et le classeur finit d'arriver */
  redemarrer();
  remettre(entier);
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "PA", "la note saisie dans Excel est arrivée");
  egal(Resultats.codeDe("compter", "Alice"), "NA", "la note saisie dans Glacis est restée");
  egal(await noteDansLeClasseur("Mathématiques", ALICE), "NA", "elle est dans le classeur, sans nouvelle saisie");
  egal(await noteDansLeClasseur("Français", BRUNO), "PA");
});
bloc(
  "une vieille copie du classeur revient : la note saisie entre-temps reste, et revient dans le classeur",
  async () => {
    await relierLaClasse();
    const vieilleCopie = await photographier();
    Resultats.poser("lire", "Bruno", "PA");
    await ResultatsExcel.synchroniser();
    remettre(vieilleCopie);
    await ResultatsExcel.verifier();
    egal(Resultats.codeDe("lire", "Bruno"), "PA");
    egal(await noteDansLeClasseur("Français", BRUNO), "PA", "la vieille copie est remise à jour");
  }
);
bloc(
  "une case vidée dans Excel : la note de Glacis reste, revient dans le classeur, et Glacis le dit une fois",
  async () => {
    await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = ""));
    await ResultatsExcel.verifier();
    egal(Resultats.codeDe("lire", "Bruno"), "PA");
    egal(await noteDansLeClasseur("Français", BRUNO), "PA");
    egal(messages.length, 1, messages.join(" | "));
    vrai(/1 case vidée/.test(messages[0]) && /Glacis/.test(messages[0]), messages[0]);
    await ResultatsExcel.verifier();
    egal(messages.length, 1, "pas redit à la passe suivante");
  }
);
bloc("la même case changée des deux côtés : la note de Glacis reste, celle d'Excel est gardée à vérifier", async () => {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  Resultats.poser("lire", "Bruno", "A");
  await dansExcel(feuilles => {
    feuilles["Français"][BRUNO][1] = "NA";
    feuilles["Français"][ALICE][1] = "TB";
    feuilles["Appréciations"][1][2] = "Un texte écrit dans Excel.";
  });
  Resultats.appr(1, "Alice", true).generale = "Un texte écrit dans Glacis.";
  Resultats.ecrire();
  await ResultatsExcel.synchroniser();
  egal(Resultats.codeDe("lire", "Bruno"), "A");
  egal(Resultats.appr(1, "Alice").generale, "Un texte écrit dans Glacis.");
  egal(messages.length, 1, messages.join(" | "));
  vrai(/^3 saisies d'Excel sont à vérifier/.test(messages[0]) && !/Bruno|Alice|NA/.test(messages[0]), messages[0]);
  const aVerifier = async () =>
    ((await feuillesDuClasseur())["À vérifier"] || []).slice(1).map(ligne => ligne.slice(0, 5));
  egal(await aVerifier(), [
    [
      "Alice",
      "Appréciation générale · P1",
      "Un texte écrit dans Excel.",
      "Un texte écrit dans Glacis.",
      "changé aussi dans Glacis",
    ],
    ["Alice", "Français · Lire des syllabes", "TB", "", "sigle inconnu"],
    ["Bruno", "Français · Lire des syllabes", "NA", "A", "changé aussi dans Glacis"],
  ]);
  /* la liste survit à une fermeture ; reporter la valeur dans Glacis, ou effacer la ligne dans Excel, la règle */
  redemarrer();
  await ResultatsExcel.verifier();
  egal(ResultatsExcel.aVerifier.length, 3);
  Resultats.poser("lire", "Bruno", "NA");
  await ResultatsExcel.synchroniser();
  egal(
    (await aVerifier()).map(ligne => ligne[2]),
    ["Un texte écrit dans Excel.", "TB"]
  );
  await dansExcel(feuilles => feuilles["À vérifier"].splice(2, 1));
  await ResultatsExcel.verifier();
  egal(
    ResultatsExcel.aVerifier.map(({ excel }) => excel),
    ["Un texte écrit dans Excel."]
  );
  egal(messages.length, 1, "rien n'est redit");
});
bloc("Excel resté ouvert : la même case changée trois fois est reprise trois fois, sans fausse alerte", async () => {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  verrouiller(true); // Excel tient le classeur : Glacis le lit, sans pouvoir y écrire
  for (const code of ["NA", "A", "D"]) {
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = code));
    Resultats.poser("compter", "Alice", code); // une saisie dans Glacis entre-temps, qui attend
    await ResultatsExcel.synchroniser();
    egal(Resultats.codeDe("lire", "Bruno"), code);
  }
  egal(ResultatsExcel.aVerifier, []);
  egal(messages.filter(texte => /ouvert ailleurs/.test(texte)).length, 1, "dit une seule fois");
  /* Glacis est fermé avant qu'Excel ne lâche le classeur : à son retour, ce qui attendait est écrit */
  redemarrer();
  verrouiller(false);
  await ResultatsExcel.verifier();
  egal(await noteDansLeClasseur("Mathématiques", ALICE), "D");
  egal(await noteDansLeClasseur("Français", BRUNO), "D");
});
bloc(
  "Excel enregistre pendant que Glacis écrit : l'écriture est abandonnée, le classeur est relu d'abord",
  async () => {
    await relierLaClasse();
    Resultats.poser("lire", "Alice", "A");
    const fichier = fichierDuClasseur(),
      ouvrir = fichier.createWritable;
    /** Excel enregistre juste après que Glacis a ouvert le fichier. */
    fichier.createWritable = async function () {
      fichier.createWritable = ouvrir;
      const ecriture = await ouvrir.call(this);
      await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA")); // juste à ce moment-là
      return ecriture;
    };
    await ResultatsExcel.synchroniser();
    egal(await noteDansLeClasseur("Français", BRUNO), "PA", "l'enregistrement d'Excel est toujours là");
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno")], ["A", "PA"]);
    egal([await noteDansLeClasseur("Français", ALICE), await noteDansLeClasseur("Français", BRUNO)], ["A", "PA"]);
  }
);
bloc("resultats.json ne s'enregistre pas : le classeur attend, pour ne jamais passer devant lui", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  refuserEcriture(/resultats\.json/);
  const avant = fichierDuClasseur().modif;
  Resultats.poser("lire", "Alice", "A");
  await ResultatsExcel.synchroniser();
  egal(Resultats.codeDe("lire", "Bruno"), "PA");
  egal(fichierDuClasseur().modif, avant, "une coupure de courant maintenant ne perdrait pas la note tapée dans Excel");
  refuserEcriture(/^rien$/);
  Store.attente.add("resultats"); // le stockage réessaie de lui-même, trente secondes plus tard
  await ResultatsExcel.verifier();
  egal([await noteDansLeClasseur("Français", ALICE), await noteDansLeClasseur("Français", BRUNO)], ["A", "PA"]);
  egal(Object.keys((await lireFichier("resultats/resultats.json")).evals.lire), ["Alice", "Bruno"]);
});
bloc("plusieurs demandes en même temps : le classeur n'est jamais écrit deux fois à la fois", async () => {
  await relierLaClasse();
  Resultats.poser("lire", "Alice", "A");
  const fichier = fichierDuClasseur(),
    ouvrir = fichier.createWritable;
  let ouvertes = 0,
    auPlus = 0;
  /** Compte les écritures ouvertes en même temps. */
  fichier.createWritable = async function () {
    auPlus = Math.max(auPlus, ++ouvertes);
    const ecriture = await ouvrir.call(this),
      fermer = ecriture.close.bind(ecriture);
    /** Ferme un peu plus tard, comme sur un disque lent. */
    ecriture.close = async () => {
      await new Promise(suite => setTimeout(suite, 5));
      ouvertes--;
      return fermer();
    };
    return ecriture;
  };
  const passes = [ResultatsExcel.verifier(), ResultatsExcel.ecrire(), ResultatsExcel.synchroniser()];
  Resultats.poser("lire", "Bruno", "PA");
  passes.push(ResultatsExcel.relireMaintenant(), ResultatsExcel.ecrire());
  egal(await Promise.all(passes), [true, true, true, true, true]);
  egal([auPlus, ouvertes], [1, 0]);
  egal([await noteDansLeClasseur("Français", ALICE), await noteDansLeClasseur("Français", BRUNO)], ["A", "PA"]);
});
bloc("un classeur d'une ancienne version, sans trace : rien n'est effacé, ce qui diffère est à vérifier", async () => {
  await relierLaClasse({
    evals: {
      lire: { Bruno: { code: "PA", date: "2026-10-01" } },
      compter: { Bruno: { code: "A", date: "2026-10-01" } },
    },
  });
  await dansExcel(feuilles => {
    delete feuilles["Suivi Glacis"];
    feuilles["Français"][ALICE][1] = "A"; // vide dans Glacis : reprise
    feuilles["Français"][BRUNO][1] = "NA"; // différente : on ne sait pas laquelle est la plus récente
    feuilles["Mathématiques"][BRUNO][1] = ""; // vide : n'efface rien
  });
  await ResultatsExcel.verifier();
  egal(
    [Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno"), Resultats.codeDe("compter", "Bruno")],
    ["A", "PA", "A"]
  );
  egal(
    ResultatsExcel.aVerifier.map(({ excel, glacis }) => [excel, glacis]),
    [["NA", "PA"]]
  );
  vrai((await feuillesDuClasseur())["Suivi Glacis"], "le classeur a maintenant sa trace");
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "D"));
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "D", "avec sa trace, il est de nouveau suivi case par case");
});
bloc("le classeur d'une autre grille n'est ni repris ni écrasé, sauf si l'enseignant le demande", async () => {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  const taille = fichierDuClasseur().blob.size;
  /* le dossier d'une autre classe, où le même classeur a été copié : ce poste ne l'a jamais écrit pour elle */
  Resultats.enregistrer({ competences: [], evals: {}, note: 0, niveaux: null, appr: {}, lsu: {} });
  localStorage.clear();
  redemarrer();
  Resultats.donnees().competences.push({ id: "mesurer", disc: "maths", lib: "Mesurer", dom: "", prog: "", per: [1] });
  Resultats.ecrire();
  await ResultatsExcel.synchroniser();
  egal(fichierDuClasseur().blob.size, taille, "le classeur n'a pas changé");
  vrai(/aucune de ses compétences n'est dans Glacis/.test(messages.join()), messages.join(" | "));
  vrai(await ResultatsExcel.repartirDeZero());
  egal((await feuillesDuClasseur())["Mathématiques"][1][1], "mesurer");
});
bloc(
  "un classeur vide, chiffré, ou dont une feuille n'a plus sa ligne « code » : Glacis dit pourquoi et n'y touche pas",
  async () => {
    for (const [abimer, cause] of [
      [() => remplacerLeClasseur(""), /il est vide/],
      [() => remplacerLeClasseur(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1])), /mot de passe/],
      [() => dansExcel(feuilles => feuilles["Français"].splice(1, 1)), /« Français » n'a plus sa ligne « code »/],
      [() => dansExcel(feuilles => (feuilles["Appréciations"].length = 0)), /« Appréciations » est vide/],
      [
        () => dansExcel(feuilles => Object.keys(feuilles).forEach(nom => nom !== "Lisez-moi" && delete feuilles[nom])),
        /aucune feuille/,
      ],
    ]) {
      await relierLaClasse();
      await abimer();
      const taille = fichierDuClasseur().blob.size;
      Resultats.poser("lire", "Alice", "A");
      await ResultatsExcel.synchroniser();
      egal(await ResultatsExcel.ecrire(), false, "« Réécrire depuis Glacis » ne l'écrase pas non plus");
      egal(fichierDuClasseur().blob.size, taille, String(cause));
      egal(messages.length, 1, messages.join(" | "));
      vrai(cause.test(messages[0]), messages[0]);
      vrai(await ResultatsExcel.repartirDeZero());
      egal(await noteDansLeClasseur("Français", ALICE), "A");
      egal(ResultatsExcel.illisible, "");
    }
  }
);
bloc("« Créer le classeur » alors qu'il en existe déjà un : il est lu avant d'être réécrit", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  redemarrer();
  vrai(await ResultatsExcel.ecrire(true));
  egal(Resultats.codeDe("lire", "Bruno"), "PA");
});
bloc(
  "import à la main d'un classeur de la semaine passée : il remplit les cases vides, le reste de Glacis est gardé",
  async () => {
    await relierLaClasse({
      evals: { lire: { Alice: { code: "NA", date: "2026-10-01" }, Bruno: { code: "PA", date: "2026-10-01" } } },
    });
    await dansExcel(feuilles => {
      feuilles["Mathématiques"][ALICE][1] = "A"; // tapé dans cette copie
      feuilles["Mathématiques"][BRUNO][1] = "NA";
    });
    const copie = new File([(await photographier()).octets], "resultats-2026-10-29.xlsx");
    await ResultatsExcel.verifier();
    Resultats.poser("lire", "Alice", "A"); // progrès noté depuis
    Resultats.poser("lire", "Bruno", ""); // effacé dans Glacis
    Resultats.poser("compter", "Bruno", "D"); // changé depuis la reprise
    await ResultatsExcel.synchroniser();
    const bilan = await ResultatsExcel.importer(copie, false);
    egal(
      [Resultats.codeDe("lire", "Alice"), Resultats.codeDe("compter", "Alice"), Resultats.codeDe("compter", "Bruno")],
      ["A", "A", "D"]
    );
    egal(
      Resultats.codeDe("lire", "Bruno"),
      "PA",
      "une case vide de Glacis est remplie : l'enseignant a choisi ce fichier"
    );
    egal([bilan.cases, bilan.gardees, bilan.refusees.length], [1, 2, 0]);
  }
);
bloc(
  "deux ordinateurs : le classeur écrit par l'autre ne change pas une note que celui-ci a gardée plus récente",
  async () => {
    await relierLaClasse({ evals: { lire: { Alice: { code: "NA", date: "2026-10-01" } } } });
    const vuIci = structuredClone(Store.get("resultats"));
    /* l'autre ordinateur, avec les mêmes résultats, note Bruno et change Alice */
    localStorage.clear();
    redemarrer();
    Resultats.poser("lire", "Alice", "PA");
    Resultats.poser("lire", "Bruno", "A");
    await ResultatsExcel.synchroniser();
    /* de retour ici : les résultats de l'autre ne sont pas encore arrivés, son classeur si */
    localStorage.clear();
    redemarrer();
    Resultats.enregistrer(vuIci);
    Resultats.poser("compter", "Chloé", "D");
    await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "A"));
    await ResultatsExcel.synchroniser();
    egal(
      Resultats.codeDe("lire", "Alice"),
      "NA",
      "le changement de l'autre ordinateur arrivera par resultats.json, pas par Excel"
    );
    egal(Resultats.codeDe("compter", "Alice"), "A", "ce qui a été tapé dans Excel est repris");
    egal([ResultatsExcel.aVerifier, messages.filter(texte => /vérifier/.test(texte))], [[], []]);
  }
);
bloc(
  "une colonne ajoutée dans Excel ne revient pas en double quand sa compétence change de nom ou est supprimée",
  async () => {
    await relierLaClasse();
    verrouiller(true); // Excel garde le classeur ouvert : la colonne reste sans code
    await dansExcel(feuilles => {
      feuilles["Français"][0][2] = "Écrire son prénom";
      feuilles["Français"][ALICE][2] = "A";
    });
    await ResultatsExcel.verifier();
    const creee = Resultats.donnees().competences.at(-1);
    egal([creee.lib, Resultats.codeDe(creee.id, "Alice")], ["Écrire son prénom", "A"]);
    Resultats.competence(creee.id).lib = "Écrire son prénom en cursive";
    Resultats.ecrire();
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][2] = "PA"));
    await ResultatsExcel.verifier();
    egal(Resultats.donnees().competences.length, 3);
    egal(Resultats.codeDe(creee.id, "Bruno"), "PA");
    Resultats.donnees().competences.pop();
    Resultats.ecrire();
    await dansExcel(() => {});
    await ResultatsExcel.verifier();
    egal(Resultats.donnees().competences.length, 2, "supprimée dans Glacis, elle ne revient pas");
    egal(ResultatsExcel.aVerifier, []);
  }
);
bloc("les sigles ont changé dans les réglages : un vieux classeur est lu avec les siens", async () => {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  await dansExcel(feuilles => (feuilles["Français"][ALICE][1] = "A"));
  /* « Lettres » : D, C, B, A ; « A » veut maintenant dire « dépassé » */
  Resultats.reg().sigles = { NA: "D", PA: "C", A: "B", D: "A" };
  Resultats.ecrire();
  await ResultatsExcel.synchroniser();
  egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno")], ["A", "PA"]);
  egal([await noteDansLeClasseur("Français", ALICE), await noteDansLeClasseur("Français", BRUNO)], ["B", "C"]);
});
bloc("un caractère de contrôle collé depuis Word n'abîme pas le classeur", async () => {
  await relierLaClasse();
  Resultats.appr(1, "Alice", true).generale = "Très bon début.\u000bContinue\r\nainsi. \ud83d";
  Resultats.ecrire();
  await ResultatsExcel.synchroniser();
  redemarrer();
  await ResultatsExcel.verifier();
  egal([ResultatsExcel.illisible, messages, ResultatsExcel.aVerifier], ["", [], []]);
  egal((await feuillesDuClasseur())["Appréciations"][1][2], "Très bon début. Continue\r\nainsi. ");
});
/** Bruno et une ligne « Moyenne » ont chacun une saisie à vérifier ; rend les noms de cette liste. */
async function deuxSaisiesAVerifier() {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  Resultats.poser("lire", "Bruno", "A");
  await dansExcel(feuilles => {
    feuilles["Français"][BRUNO][1] = "NA";
    feuilles["Français"].push(["Moyenne", "12"]);
  });
  await ResultatsExcel.synchroniser();
  const deQui = () => ResultatsExcel.aVerifier.map(({ eleve }) => eleve);
  egal(deQui(), ["Bruno", "Moyenne"]);
  return deQui;
}
/** Change la liste des élèves, puis ce qui en dépend, comme le panneau « Élèves de la classe ». */
function changerLaClasse(changements) {
  Store.set("eleves", { ...Store.get("eleves"), ...changements });
  ResultatsExcel.suivreLaClasse();
}
bloc("un prénom changé suit dans la liste à vérifier et dans le classeur", async () => {
  const deQui = await deuxSaisiesAVerifier();
  await PrenomsSuivis.renommer("Bruno", "Brice", {
    changerLaListe: () => Store.set("eleves", { ...Store.get("eleves"), liste: ["Alice", "Brice", "Chloé"] }),
    redessiner() {},
  });
  await ResultatsExcel.synchroniser();
  egal(deQui(), ["Brice", "Moyenne"]);
  vrai(!JSON.stringify(await feuillesDuClasseur()).includes("Bruno"));
  /* un autre Bruno arrive : sa note n'est pas celle dont parle la saisie de Brice */
  changerLaClasse({ liste: ["Alice", "Brice", "Bruno", "Chloé"] });
  Resultats.poser("lire", "Bruno", "NA");
  await ResultatsExcel.synchroniser();
  egal(
    ResultatsExcel.aVerifier.map(({ eleve, excel, glacis }) => [eleve, excel, glacis]),
    [
      ["Brice", "NA", "A"],
      ["Moyenne", "12", ""],
    ]
  );
  Resultats.competence("lire").lib = "Lire des mots";
  Resultats.poser("lire", "Brice", "NA");
  await ResultatsExcel.synchroniser();
  egal(deQui(), ["Moyenne"], "reportée dans Glacis après un prénom et un libellé changés, elle s'en va");
});
bloc(
  "un élève part : sa saisie à vérifier attend son retour ; effacé, ou remplacé par un homonyme, elle s'en va",
  async () => {
    const deQui = await deuxSaisiesAVerifier(),
      tous = Store.get("eleves").liste,
      parti = { liste: ["Alice", "Chloé"], anciens: ["Bruno"], dates: { Bruno: { entree: "2026-09-01" } } };
    changerLaClasse(parti);
    await ResultatsExcel.synchroniser();
    egal(deQui(), ["Moyenne"]);
    vrai(!JSON.stringify(await feuillesDuClasseur()).includes("Bruno"), "le classeur ne le montre plus");
    changerLaClasse({ liste: tous, anciens: [] });
    egal(deQui(), ["Bruno", "Moyenne"], "il est revenu");
    const avant = structuredClone(Resultats.donnees());
    for (const [suite, qui] of [
      [{ anciens: [], dates: {} }, "effacé des anciens élèves"],
      [{ liste: tous, anciens: [], dates: { Bruno: { entree: "2026-12-01" } } }, "un autre Bruno arrive"],
    ]) {
      Resultats.enregistrer(structuredClone(avant));
      changerLaClasse(parti);
      changerLaClasse(suite);
      vrai(!JSON.stringify(Resultats.donnees().suiviDuClasseur).includes("Bruno"), qui);
    }
  }
);
bloc("un suivi du classeur abîmé dans resultats.json : il est refait, sans rien bloquer ni rien perdre", async () => {
  const saisie = { eleve: "Bruno", lieu: "Français · Lire des syllabes", excel: "bof", glacis: "", pourquoi: "" };
  for (const suiviDuClasseur of [
    "x",
    [],
    {},
    { cle: "0123456789abcdef" },
    { cle: "0123456789abcdef", copies: [{ marque: "ancien-1", reprises: {}, colonnes: {} }] }, // une version d'essai
    { cle: 12, copies: [null, "x"], aVerifier: [null, {}, saisie] },
    { cle: "0123456789abcdef", copies: {}, aVerifier: "x" },
  ]) {
    const forme = JSON.stringify(suiviDuClasseur);
    await relierLaClasse({ suiviDuClasseur, evals: { lire: { Alice: { code: "A", date: "2026-10-01" } } } });
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
    vrai(await ResultatsExcel.verifier(), forme);
    egal(
      [Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno"), messages.length],
      ["A", "NA", 1],
      forme
    );
    egal(ResultatsExcel.aVerifier.length, forme.includes("bof") ? 1 : 0, forme);
  }
});
bloc(
  "un suivi du classeur abîmé, sans classeur relu entre-temps : la fenêtre s'ouvre et un prénom se change",
  async () => {
    const saisie = {
      eleve: "Bruno",
      lieu: "Français · Lire",
      excel: "bof",
      glacis: "",
      pourquoi: "",
      dansLaClasse: true,
    };
    await relierLaClasse();
    for (const [aVerifier, attendues] of [
      [undefined, []],
      ["x", []],
      [[null, {}, saisie], ["Brice"]],
    ]) {
      Resultats.donnees().suiviDuClasseur = { cle: "0123456789abcdef", copies: null, aVerifier };
      egal(ResultatsExcel.aVerifier.length, attendues.length);
      Resultats.donnees().suiviDuClasseur = { cle: "0123456789abcdef", copies: null, aVerifier };
      const remplaces = resultatsRemplaces(Resultats.donnees(), prenom => (prenom === "Bruno" ? "Brice" : prenom));
      egal(
        remplaces.suiviDuClasseur.aVerifier.map(({ eleve }) => eleve),
        attendues
      );
    }
  }
);
bloc(
  "import à la main d'une copie en retard, réenregistrée depuis : Glacis ne revient pas à l'ancienne valeur",
  async () => {
    await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
    verrouiller(true); // Excel reste ouvert sur le classeur lié
    const { octets, modif } = await photographier();
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "A"));
    await ResultatsExcel.verifier();
    const copie = new File([octets], "copie.xlsx", { lastModified: modif + 86_400_000 });
    const bilan = await ResultatsExcel.importer(copie, false);
    egal(Resultats.codeDe("lire", "Bruno"), "A");
    egal(
      bilan.refusees.map(({ excel, pourquoi }) => [excel, pourquoi]),
      [["PA", POURQUOI.depassee]],
      "la différence est montrée"
    );
  }
);
bloc(
  "une case vidée pendant qu'Excel tient le classeur : dite une seule fois, tant qu'elle n'y est pas revenue",
  async () => {
    await relierLaClasse({ evals: { lire: { Alice: { code: "A", date: "2026-10-01" } } } });
    verrouiller(true);
    await dansExcel(feuilles => (feuilles["Français"][ALICE][1] = ""));
    await ResultatsExcel.verifier();
    for (const code of ["PA", "NA"]) {
      await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = code));
      await ResultatsExcel.verifier();
    }
    egal(messages.filter(texte => /vidée/.test(texte)).length, 1, messages.join(" | "));
    egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno")], ["A", "NA"]);
  }
);
bloc(
  "import à la main d'une copie du classeur lié : le classeur lié n'y gagne ni fausse alerte ni retour en arrière",
  async () => {
    await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
    const lie = await photographier();
    await dansExcel(feuilles => {
      feuilles["Français"][BRUNO][1] = "A"; // la copie emportée à la maison
      feuilles["Français"][ALICE][1] = "NA";
    });
    const { octets, modif } = await photographier();
    remettre(lie);
    verrouiller(true); // Excel reste ouvert sur le classeur lié
    await ResultatsExcel.importer(new File([octets], "copie.xlsx", { lastModified: modif }), false);
    messages.length = 0;
    await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "PA"));
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), Resultats.codeDe("lire", "Alice")], ["A", "NA"]);
    egal([Resultats.codeDe("compter", "Alice"), ResultatsExcel.aVerifier], ["PA", []]);
    vrai(!/vidée/.test(messages.join()), messages.join(" | "));
  }
);
bloc(
  "import à la main d'une copie qui a une colonne de plus : la suite du classeur lié n'en paraît pas dépassée",
  async () => {
    await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
    verrouiller(true);
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "A"));
    await ResultatsExcel.verifier();
    const lie = await photographier();
    await dansExcel(feuilles => (feuilles["Français"][0][2] = "Lire des mots"));
    const { octets, modif } = await photographier();
    remettre(lie);
    const lastModified = modif + 86_400_000; // l'horloge de l'autre ordinateur avance d'un jour
    await ResultatsExcel.importer(new File([octets], "copie.xlsx", { lastModified }), false);
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
    await ResultatsExcel.verifier();
    egal([Resultats.donnees().competences.length, Resultats.codeDe("lire", "Bruno")], [3, "NA"]);
    egal(ResultatsExcel.aVerifier, []);
  }
);
bloc(
  "le classeur d'un autre ordinateur, qui n'a pas encore la même clé : rien n'est pris pour une correction",
  async () => {
    const note = code => ({ code, date: "2026-10-01" });
    await relierLaClasse({ evals: { lire: { Alice: note("A"), Bruno: note("PA") } } });
    await dansExcel(feuilles => {
      feuilles["Français"][ALICE][1] = "";
      feuilles["Français"][BRUNO][1] = "NA";
    });
    Resultats.donnees().suiviDuClasseur.cle = "0123456789abcdef"; // la clé de cet ordinateur
    Resultats.ecrire();
    await ResultatsExcel.synchroniser();
    egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno")], ["A", "PA"]);
    egal(
      ResultatsExcel.aVerifier.map(({ excel, pourquoi }) => [excel, pourquoi]),
      [["NA", POURQUOI.sansTrace]]
    );
    vrai(!/vidée/.test(messages.join()), "on ne sait pas si la case a été vidée");
  }
);
bloc("un autre dossier de classe relié : rien de la classe d'avant n'arrive dans son classeur", async () => {
  await relierLaClasse({ evals: { lire: { Bruno: { code: "PA", date: "2026-10-01" } } } });
  Resultats.poser("lire", "Bruno", "A");
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
  await ResultatsExcel.synchroniser();
  egal(ResultatsExcel.aVerifier.length, 1);
  const navigateur = { ...localStorage };
  await relierLaClasse();
  Object.assign(localStorage, navigateur);
  redemarrer();
  await ResultatsExcel.verifier();
  egal(ResultatsExcel.aVerifier, []);
  vrai(!(await feuillesDuClasseur())["À vérifier"]);
});

// couvre: resultats/resultats-excel-cases.js resultats/resultats-excel-lecture.js resultats/resultats-excel.js
/* Le classeur Excel lié, remanié par l'enseignant : ligne laissée vide, feuille triée, renommée ou recopiée, faute de frappe
   corrigée. Ce qui y est écrit arrive dans Glacis, ou Glacis dit pourquoi il ne le prend pas. Des élèves fictifs. */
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
import { REFUS } from "../../src/resultats/resultats-excel-cases.js";

/* les lignes des élèves dans une feuille de discipline, et celle d'Alice en période 1 dans « Appréciations » */
const ALICE = 2,
  BRUNO = 3,
  TEXTE_D_ALICE = 1;
/** Le rang de la colonne XFD, la dernière d'une feuille Excel. */
const DERNIERE_COLONNE = 16_383;
const UN_TEXTE = "Un texte écrit dans Excel.";
/** Une note donnée avant l'essai. */
const uneNote = (eleve, code) => ({ evals: { lire: { [eleve]: { code, date: "2026-10-01" } } } });
/** L'appréciation générale d'Alice, en période 1. */
const texteDAlice = () => Resultats.appr(1, "Alice")?.generale || "";
/** Les saisies d'Excel que Glacis montre à vérifier. */
const aVerifier = () => ResultatsExcel.aVerifier.map(({ excel }) => excel);
console.warn = () => {}; // un classeur verrouillé est noté dans la console : ici, c'est voulu

bloc("une ligne vide puis une remarque sous un tableau : ce qui est tapé dans Excel arrive quand même", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => {
    feuilles["Français"][BRUNO][1] = "PA";
    feuilles["Français"][6] = ["Légende : A = acquis"]; // la ligne 5 reste vide : un tableur ne l'enregistre pas
    feuilles["Appréciations"][TEXTE_D_ALICE][2] = UN_TEXTE;
    feuilles["Appréciations"][feuilles["Appréciations"].length + 1] = ["", "", "pense-bête"];
  });
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), texteDAlice()], ["PA", UN_TEXTE]);
  /* une saisie dans Glacis réécrit le classeur : rien ne s'y perd, la remarque reste à vérifier */
  Resultats.poser("compter", "Alice", "A");
  await ResultatsExcel.synchroniser();
  egal((await feuillesDuClasseur())["Français"][BRUNO][1], "PA");
  egal(aVerifier(), ["pense-bête"]);
});
bloc("une feuille triée dans Excel, ou une ligne ajoutée sous les titres : les libellés ne changent pas", async () => {
  await relierLaClasse(uneNote("Chloé", "A"));
  await dansExcel(feuilles => {
    const [titres, codes, alice, bruno, chloe] = feuilles["Français"];
    alice[1] = "NA";
    feuilles["Français"] = [titres, chloe, bruno, alice, codes]; // la ligne « code » est descendue avec le tri
    feuilles["Mathématiques"].splice(1, 0, ["", "évalué le 12/11"]);
  });
  await ResultatsExcel.verifier();
  egal(
    ["lire", "compter"].map(id => Resultats.competence(id).lib),
    ["Lire des syllabes", "Compter jusqu'à 100"]
  );
  egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Chloé")], ["NA", "A"], "les notes suivent");
});
bloc("des feuilles renommées dans Excel : reconnues à leur contenu", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => {
    for (const [ancien, nouveau] of [
      ["Appréciations", "Livret T1"],
      ["Compétences", "Mes compétences"],
      ["Français", "Lecture"],
    ]) {
      feuilles[nouveau] = feuilles[ancien];
      delete feuilles[ancien];
    }
    feuilles["Livret T1"][TEXTE_D_ALICE][2] = UN_TEXTE;
    feuilles["Mes compétences"][1][4] = "Lire des mots";
    feuilles["Lecture"][BRUNO][1] = "A";
  });
  await ResultatsExcel.verifier();
  egal([texteDAlice(), Resultats.competence("lire").lib], [UN_TEXTE, "Lire des mots"]);
  egal([Resultats.codeDe("lire", "Bruno"), Resultats.donnees().competences.length], ["A", 2]);
});
bloc("une feuille recopiée puis corrigée : la dernière copie ne fait pas revenir l'ancienne note", async () => {
  await relierLaClasse(uneNote("Bruno", "PA"));
  verrouiller(true); // Excel reste ouvert : Glacis ne peut pas remettre le classeur en ordre entre les deux
  await dansExcel(feuilles => {
    feuilles["Français (2)"] = structuredClone(feuilles["Français"]);
    feuilles["Français"][BRUNO][1] = "A";
  });
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "A");
  await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "NA"));
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), Resultats.codeDe("compter", "Alice"), aVerifier()], ["A", "NA", []]);
});
bloc(
  "la feuille cachée de Glacis abîmée (une ligne effacée) : le classeur reste suivi, sans fausse alerte",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => {
      feuilles["Suivi Glacis"][2] = [];
      feuilles["Français"][ALICE][1] = "A";
    });
    vrai(await ResultatsExcel.verifier());
    egal([Resultats.codeDe("lire", "Alice"), Resultats.codeDe("lire", "Bruno"), aVerifier()], ["A", "PA", []]);
    egal(messages, ["Résultats relus depuis Excel : 1 case."]);
  }
);
bloc("une case d'Excel revient à sa valeur d'avant : Glacis la suit, et l'autre valeur reste à vérifier", async () => {
  await relierLaClasse({
    ...uneNote("Bruno", "A"),
    appr: { 1: { Alice: { generale: "Bon début.", disciplines: {}, positionnements: {} } } },
  });
  for (const [code, texte, suite] of [
    ["PA", "Bon début. Bavarde.", []],
    ["A", "Bon début.", ["Bon début. Bavarde.", "PA"]], // une erreur corrigée, ou une vieille copie réenregistrée : rien ne le dit
    ["NA", "Très bon début.", []], // les cases sont retapées : c'est réglé
  ]) {
    await dansExcel(feuilles => {
      feuilles["Français"][BRUNO][1] = code;
      feuilles["Appréciations"][TEXTE_D_ALICE][2] = texte;
    });
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), texteDAlice(), aVerifier().sort()], [code, texte, suite]);
    egal((await feuillesDuClasseur())["Français"][BRUNO][1], code);
  }
});
bloc("un sigle mal tapé, puis corrigé, Excel resté ouvert : la note est prise et n'est plus à vérifier", async () => {
  await relierLaClasse();
  verrouiller(true);
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "AP"));
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["", ["AP"]]);
  redemarrer(); // la liste est gardée avec les résultats, pas seulement dans le classeur
  egal(aVerifier(), ["AP"]);
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", []]);
  verrouiller(false);
});
bloc(
  "la même case retapée plus tard, une fois le classeur rouvert : l'ancienne saisie n'est plus à vérifier",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => {
      feuilles["Français"][ALICE][1] = "acquis";
      feuilles["Français"][BRUNO][1] = "bof";
    });
    await ResultatsExcel.verifier(); // Glacis réécrit le classeur, avec la feuille « À vérifier »
    egal(aVerifier(), ["acquis", "bof"]);
    await dansExcel(feuilles => {
      feuilles["Français"][ALICE][1] = "A";
      feuilles["Mathématiques"][BRUNO][1] = "NA"; // une autre case de Bruno : « bof » reste à vérifier
    });
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Alice"), aVerifier()], ["A", ["bof"]]);
  }
);
bloc("une saisie à vérifier reste, même si une vieille copie du classeur revient après une fermeture", async () => {
  await relierLaClasse(uneNote("Bruno", "PA"));
  const vieilleCopie = await photographier();
  Resultats.poser("lire", "Bruno", "A");
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
  await ResultatsExcel.synchroniser();
  egal(aVerifier(), ["NA"]);
  redemarrer();
  remettre(vieilleCopie);
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["A", ["NA"]]);
  egal((await feuillesDuClasseur())["À vérifier"].length, 2, "la feuille du classeur est refaite, titres compris");
  /* l'enseignant efface la ligne dans Excel : elle ne revient plus */
  await dansExcel(feuilles => (feuilles["À vérifier"][1] = []));
  await ResultatsExcel.verifier();
  await ResultatsExcel.verifier();
  egal(aVerifier(), []);
});
bloc("une colonne supprimée dans « Compétences » : les autres champs ne prennent pas sa place", async () => {
  const competence = { id: "lire", disc: "francais", dom: "Lecture", lib: "Lire", prog: "", per: [2], coef: 3 };
  for (const [colonne, erreur] of [
    [0, /colonne « Code »/],
    [3, null],
    [4, null],
    [5, null],
    [7, null],
  ]) {
    await relierLaClasse({ competences: [competence] });
    await dansExcel(feuilles => {
      for (const ligne of feuilles["Compétences"]) ligne.splice(colonne, 1);
      feuilles["Français"][BRUNO][1] = "PA";
    });
    await ResultatsExcel.verifier();
    const { dom, lib, per, coef } = Resultats.competence("lire");
    egal([dom, lib, per, coef], ["Lecture", "Lire", [2], 3], `colonne ${colonne}`);
    if (erreur) vrai(erreur.test(ResultatsExcel.illisible), ResultatsExcel.illisible);
    else egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", []]);
    if (!erreur) egal(messages, ["Résultats relus depuis Excel : 1 case."], "aucune case dite vidée");
  }
});
bloc(
  "dans « Compétences », une colonne supprimée et une autre renommée : ce qui y est tapé est à vérifier",
  async () => {
    const COLONNES = { Domaine: 3, Libellé: 4, "Lien au programme": 6, Coefficient: 7 };
    for (const [supprimee, renommee, tape] of [
      ["Domaine", "Libellé", "Lire vite"],
      ["Lien au programme", "Coefficient", 5],
    ]) {
      await relierLaClasse();
      const avant = structuredClone(Resultats.competence("lire"));
      await dansExcel(feuilles => {
        const lignes = feuilles["Compétences"];
        lignes[0][COLONNES[renommee]] = "À moi";
        lignes[1][COLONNES[renommee]] = tape;
        for (const ligne of lignes) ligne.splice(COLONNES[supprimee], 1);
      });
      await ResultatsExcel.verifier();
      egal([Resultats.competence("lire"), aVerifier()], [avant, [String(tape)]], `${supprimee} supprimée`);
    }
  }
);
bloc("une colonne ajoutée dans « Compétences » : tout ce qu'elle contient est à vérifier", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => {
    const [titres, lire, compter] = feuilles["Compétences"];
    titres.push("Priorité", "Remarque");
    lire.push(1, "Lecture"); // comme sa période et son domaine
    compter.push(2);
  });
  await ResultatsExcel.verifier();
  egal(
    ResultatsExcel.aVerifier.map(({ lieu, excel }) => [lieu.split(" · ").at(-1), excel]),
    [
      ["Priorité", "1"],
      ["Remarque", "Lecture"],
      ["Priorité", "2"],
    ]
  );
});
bloc(
  "« Compétences » renommée, un de ses titres changé ou supprimé : elle n'est pas prise pour une discipline",
  async () => {
    for (const changer of [
      lignes => (lignes[0][4] = "Intitulé"),
      lignes => lignes.forEach(ligne => ligne.splice(4, 1)),
    ]) {
      await relierLaClasse();
      await dansExcel(feuilles => {
        feuilles["Mes compétences"] = feuilles["Compétences"];
        delete feuilles["Compétences"];
        changer(feuilles["Mes compétences"]);
      });
      await ResultatsExcel.verifier();
      egal([aVerifier(), messages], [[], []], String(changer));
    }
  }
);
bloc("« Élève » changé ou effacé : la ligne des titres se retrouve à ses libellés", async () => {
  for (const [titre, premiereLigne] of [
    ["Prénom", ["Légende", "A = acquis"]],
    ["Prénom", ["Zoé", "PA"]],
    ["", null],
  ]) {
    await relierLaClasse(uneNote("Alice", "A"));
    await dansExcel(feuilles => {
      const [titres, codes, ...reste] = feuilles["Français"];
      titres[0] = titre;
      feuilles["Français"] = premiereLigne ? [premiereLigne, codes, ...reste, titres] : [titres, codes, ...reste];
      if (!premiereLigne) titres[2] = "Lire des mots"; // une compétence ajoutée
    });
    await ResultatsExcel.verifier();
    egal(Resultats.competence("lire").lib, "Lire des syllabes", String(premiereLigne));
    egal(Resultats.donnees().competences.length, premiereLigne ? 2 : 3);
    egal(aVerifier(), premiereLigne ? [premiereLigne[1]] : [], "aucune fausse ligne");
  }
});
bloc(
  "tous les titres d'une discipline changés, « Élève » compris : la ligne au-dessus des codes fait foi",
  async () => {
    for (const titre of ["Prénom", ""]) {
      await relierLaClasse();
      await dansExcel(feuilles => (feuilles["Français"][0] = [titre, "Lire des mots"]));
      await ResultatsExcel.verifier();
      egal([Resultats.competence("lire").lib, aVerifier()], ["Lire des mots", []], titre || "(vide)");
    }
    await relierLaClasse(uneNote("Alice", "A"));
    await dansExcel(feuilles => {
      const [, codes, alice, ...reste] = feuilles["Français"];
      feuilles["Français"] = [alice, codes, ...reste, ["Prénom", "Lire des mots"]];
    });
    await ResultatsExcel.verifier();
    egal(
      [Resultats.competence("lire").lib, aVerifier()],
      ["Lire des syllabes", ["Lire des mots"]],
      "triée : c'est Alice"
    );
  }
);
bloc(
  "dans « Compétences », un titre changé ou une colonne ajoutée : chaque champ se retrouve, le reste est à vérifier",
  async () => {
    await relierLaClasse();
    await dansExcel(feuilles => {
      feuilles["Compétences"][0][4] = "Intitulé";
      feuilles["Compétences"][1][4] = "Lire des mots";
    });
    await ResultatsExcel.verifier();
    egal(Resultats.competence("lire").lib, "Lire des mots");
    await ResultatsExcel.ecrire();
    await dansExcel(feuilles => {
      feuilles["Compétences"].forEach((ligne, rang) => ligne.splice(0, 0, ["Remarque", "à revoir"][rang]));
      feuilles["Compétences"][1][5] = "Lire des phrases";
    });
    await ResultatsExcel.verifier();
    egal([Resultats.competence("lire").lib, Resultats.competence("lire").dom], ["Lire des phrases", "Lecture"]);
    egal(aVerifier(), ["à revoir"]);
    await ResultatsExcel.ecrire();
    await dansExcel(feuilles => {
      feuilles["Compétences"].forEach(ligne => ligne.splice(0, 0, ""));
      feuilles["Compétences"][0][5] = "Intitulé"; // déplacé et renommé : Glacis ne sait plus que c'est le libellé
      feuilles["Compétences"][1][5] = "Lire un texte";
    });
    await ResultatsExcel.verifier();
    egal([Resultats.competence("lire").lib, aVerifier().sort()], ["Lire des phrases", ["Lire un texte", "à revoir"]]);
  }
);
bloc("« Élève » renommé puis feuille triée : la ligne d'un élève n'est pas prise pour celle des titres", async () => {
  await relierLaClasse(uneNote("Alice", "A"));
  await dansExcel(feuilles => {
    const [titres, codes, alice, bruno, chloe] = feuilles["Français"];
    titres[0] = "Prénom";
    feuilles["Français"] = [alice, codes, bruno, chloe, titres];
  });
  await ResultatsExcel.verifier();
  egal([Resultats.competence("lire").lib, Resultats.codeDe("lire", "Alice")], ["Lire des syllabes", "A"]);
});
bloc("une case tapée par erreur tout en bas ou loin à droite : le classeur se lit, et vite", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => {
    feuilles["Français"][400_000] = ["", "zz"];
    for (let ligne = 0; ligne < 300; ligne++) feuilles["Mathématiques"].push([`remarque ${ligne}`]);
    for (const ligne of feuilles["Mathématiques"].slice(ALICE)) ligne[DERNIERE_COLONNE] = "y";
    feuilles["Français"][BRUNO][1] = "PA";
    feuilles["Français"][0][600] = "Écrire son prénom"; // une compétence ajoutée, très loin elle aussi
    feuilles["Français"][BRUNO][600] = "A";
  });
  const debut = performance.now();
  await ResultatsExcel.verifier();
  const duree = Math.round(performance.now() - debut);
  egal([Resultats.codeDe("lire", "Bruno"), ResultatsExcel.illisible], ["PA", ""]);
  const ajoutee = Resultats.donnees().competences.find(({ lib }) => lib === "Écrire son prénom");
  egal(
    ajoutee && Resultats.codeDe(ajoutee.id, "Bruno"),
    "A",
    "une colonne qui a un titre se lit, aussi loin soit-elle"
  );
  egal([...new Set(aVerifier())].sort(), ["y", "zz"], "ce qui y est tapé n'est pas perdu");
  vrai(duree < 3000, `${duree} ms`);
});
bloc("des copies plus anciennes que la dernière lecture : ce qu'elles disent ne remplace rien", async () => {
  await relierLaClasse(uneNote("Bruno", "A"));
  verrouiller(true); // toutes ces copies viennent du même exemplaire, que Glacis n'a pas pu réécrire
  const audebut = await photographier();
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
  const entreDeux = await photographier(); // Glacis ne l'a pas lue
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  await ResultatsExcel.verifier();
  remettre(audebut);
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", []], "une valeur déjà vue : rien à dire");
  remettre(entreDeux);
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", ["NA"]], "une valeur jamais vue : à vérifier");
  verrouiller(false);
});
bloc("ni une case vidée, ni une vieille copie ne retirent une saisie de la liste à vérifier", async () => {
  await relierLaClasse(uneNote("Bruno", "A"));
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
  const vieilleCopie = await photographier(); // Glacis ne l'a pas lue
  Resultats.poser("lire", "Bruno", "PA");
  await ResultatsExcel.repartirDeZero();
  verrouiller(true);
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
  await ResultatsExcel.verifier();
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = ""));
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", ["bof"]]);
  remettre(vieilleCopie);
  await ResultatsExcel.verifier();
  egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["PA", ["bof", "NA"]]);
  verrouiller(false);
});
bloc("la même note mise des deux côtés, puis changée dans Excel : reprise, ce n'est pas un désaccord", async () => {
  await relierLaClasse(uneNote("Bruno", "A"));
  verrouiller(true);
  Resultats.poser("lire", "Bruno", "PA");
  for (const code of ["PA", "NA"]) {
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = code));
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], [code, []]);
  }
  verrouiller(false);
});
bloc(
  "deux saisies refusées l'une après l'autre, puis une copie de la première réenregistrée : les deux restent",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    verrouiller(true); // toujours le même exemplaire du classeur
    Resultats.poser("lire", "Bruno", "A");
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
    await ResultatsExcel.verifier();
    const copieDuMatin = await photographier();
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "D"));
    await ResultatsExcel.verifier();
    egal(aVerifier(), ["D"], "la case a été retapée");
    const copieDuSoir = await photographier();
    remettre(copieDuMatin);
    await ResultatsExcel.verifier();
    egal(aVerifier(), ["D"], "la copie du matin revient telle quelle : rien de neuf");
    remettre(copieDuSoir);
    await dansExcel(feuilles => (feuilles["Mathématiques"][BRUNO][1] = "PA"), copieDuMatin.octets);
    await ResultatsExcel.verifier();
    egal(
      [Resultats.codeDe("lire", "Bruno"), Resultats.codeDe("compter", "Bruno"), aVerifier()],
      ["A", "PA", ["D", "NA"]]
    );
    await dansExcel(feuilles => {
      feuilles["Français T1"] = feuilles["Français"];
      delete feuilles["Français"];
    }, copieDuMatin.octets);
    await ResultatsExcel.verifier();
    egal(aVerifier(), ["D", "NA"], "même dans une feuille renommée");
    verrouiller(false);
  }
);
bloc(
  "une vieille copie, oubliée depuis, réenregistrée : la saisie du soir dans la même case reste à vérifier",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "TB"));
    const copieDuMatin = await photographier();
    await ResultatsExcel.verifier();
    for (const code of ["A", "PA", "NA", "A", "PA", "NA"]) {
      await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = code));
      await ResultatsExcel.verifier();
      Resultats.poser("compter", "Chloé", code);
      await ResultatsExcel.synchroniser(); // un nouvel exemplaire du classeur : Glacis n'en retient que cinq
    }
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
    await ResultatsExcel.verifier();
    vrai(aVerifier().includes("bof") && !aVerifier().includes("TB"), "la case a été retapée");
    await dansExcel(feuilles => (feuilles["Mathématiques"][BRUNO][1] = "A"), copieDuMatin.octets);
    await ResultatsExcel.verifier();
    vrai(
      ["bof", "TB"].every(saisie => aVerifier().includes(saisie)),
      aVerifier().join()
    );
  }
);
bloc(
  "une copie d'avant la dernière frappe, que Glacis n'avait pas lue, réenregistrée plus tard : les deux restent",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "TB"));
    const copie = await photographier();
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
    await ResultatsExcel.verifier();
    await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "A"), copie.octets);
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("compter", "Alice"), aVerifier()], ["A", ["bof", "TB"]]);
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["NA", []], "une vraie correction règle les deux");
  }
);
bloc(
  "un libellé changé dans Excel, puis la ligne effacée ou la case retapée : la saisie quitte bien la liste",
  async () => {
    for (const [regler, reste] of [
      [feuilles => feuilles["À vérifier"].splice(1, 1), []],
      [feuilles => (feuilles["Français"][BRUNO][1] = "A"), []],
      [feuilles => (feuilles["Mathématiques"][BRUNO][1] = "A"), ["bof"]], // rien qui la règle
    ]) {
      await relierLaClasse(uneNote("Bruno", "PA"));
      await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
      await ResultatsExcel.verifier();
      await dansExcel(feuilles => (feuilles["Compétences"][1][4] = "Lire des mots"));
      await ResultatsExcel.verifier(); // le classeur montre encore l'ancien libellé dans « À vérifier »
      await dansExcel(regler);
      await ResultatsExcel.verifier();
      egal([Resultats.competence("lire").lib, aVerifier()], ["Lire des mots", reste], String(regler));
    }
  }
);
bloc(
  "un tableur resté ouvert, sans tenir le fichier : la faute corrigée dans l'exemplaire d'avant quitte la liste",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
    const ouvert = await photographier();
    await ResultatsExcel.verifier(); // Glacis réécrit le classeur ; le tableur garde le sien
    egal(aVerifier(), ["bof"]);
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"), ouvert.octets);
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["NA", []]);
  }
);
bloc(
  "une copie qui n'a jamais contenu la saisie à vérifier ne la règle pas, même si Glacis prend sa valeur",
  async () => {
    await relierLaClasse(uneNote("Bruno", "PA"));
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "NA"));
    const autreCopie = await photographier(); // Glacis ne l'a pas lue
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
    await ResultatsExcel.verifier();
    Resultats.poser("compter", "Alice", "A");
    await ResultatsExcel.synchroniser(); // un nouvel exemplaire
    await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "bof"));
    await ResultatsExcel.verifier();
    remplacerLeClasseur(autreCopie.octets);
    await ResultatsExcel.verifier();
    egal([Resultats.codeDe("lire", "Bruno"), aVerifier()], ["NA", ["bof"]]);
  }
);
bloc(
  "un libellé à vérifier reporté dans Glacis : sa ligne s'en va ; un autre libellé changé n'y touche pas",
  async () => {
    await relierLaClasse();
    Resultats.competence("lire").lib = "Lire dans Glacis";
    await dansExcel(feuilles => {
      feuilles["Compétences"][1][4] = "Lire dans Excel";
      feuilles["Français"][BRUNO][1] = "bof";
    });
    await ResultatsExcel.verifier();
    egal(aVerifier().sort(), ["Lire dans Excel", "bof"]);
    Resultats.competence("lire").lib = "Lire autrement";
    Resultats.ecrire();
    await ResultatsExcel.synchroniser();
    egal(
      ResultatsExcel.aVerifier.map(({ lieu, glacis }) => [lieu, glacis]).sort(),
      [
        ["Compétences · Lire autrement · Libellé", "Lire autrement"],
        ["Français · Lire autrement", ""],
      ],
      "la liste montre le libellé d'aujourd'hui"
    );
    Resultats.competence("lire").lib = "Lire dans Excel";
    Resultats.ecrire();
    await ResultatsExcel.synchroniser();
    egal(aVerifier(), ["bof"]);
  }
);
bloc(
  "la feuille « À vérifier » renommée, triée, élargie ou supprimée : la liste reste ; une ligne effacée la quitte",
  async () => {
    for (const [geste, reste] of [
      [feuilles => (feuilles["Vu"] = feuilles["À vérifier"]), 2],
      [feuilles => feuilles["À vérifier"].reverse(), 2],
      [feuilles => feuilles["À vérifier"].forEach(ligne => ligne.unshift("vu")), 2],
      [feuilles => delete feuilles["À vérifier"], 2],
      [feuilles => (feuilles["Vu"] = feuilles["À vérifier"].slice(0, 2)), 1],
    ]) {
      await relierLaClasse();
      await dansExcel(feuilles => {
        feuilles["Français"][ALICE][1] = "TB";
        feuilles["Français"][BRUNO][1] = "bof";
      });
      await ResultatsExcel.verifier();
      await dansExcel(feuilles => {
        geste(feuilles);
        if (feuilles["Vu"]) delete feuilles["À vérifier"];
      });
      await ResultatsExcel.verifier();
      egal(aVerifier().length, reste, String(geste));
    }
  }
);
bloc("deux élèves au même nom sans accents : la note d'une ligne écrite sans accent est à vérifier", async () => {
  await relierLaClasse();
  Store.set("eleves", { ...Store.get("eleves"), liste: ["Alice", "Léa", "Lea"] });
  await ResultatsExcel.ecrire();
  await dansExcel(feuilles => feuilles["Français"].push(["LEA", "PA"]));
  await ResultatsExcel.verifier();
  egal(
    ResultatsExcel.aVerifier.map(({ eleve, excel, pourquoi }) => [eleve, excel, pourquoi]),
    [["LEA", "PA", REFUS.homonymes]]
  );
});
bloc("un texte de Glacis plus long que le livret n'est pas coupé quand Glacis relit son propre classeur", async () => {
  const long = "x".repeat(1600);
  await relierLaClasse({ appr: { 1: { Alice: { generale: long, disciplines: {}, positionnements: {} } } } });
  redemarrer();
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA")); // le fichier change, pas ce texte
  await ResultatsExcel.verifier();
  egal([texteDAlice().length, Resultats.codeDe("lire", "Bruno")], [1600, "PA"]);
  egal(messages, ["Résultats relus depuis Excel : 1 case."]);
});
bloc("création du classeur interrompue : Glacis dit qu'il est vide, et comment le refaire", async () => {
  await relierLaClasse();
  remplacerLeClasseur("");
  redemarrer();
  await ResultatsExcel.verifier();
  vrai(/il est vide.*« Réécrire depuis Glacis »/.test(messages.join()), messages.join(" | "));
  await ResultatsExcel.repartirDeZero();
  vrai((await feuillesDuClasseur())["Français"].length > 2 && !ResultatsExcel.illisible);
});
bloc("« Réécrire depuis Glacis » pendant qu'Excel tient le classeur : Glacis dit à chaque fois pourquoi", async () => {
  await relierLaClasse();
  verrouiller(true);
  Resultats.poser("lire", "Alice", "A");
  await ResultatsExcel.synchroniser();
  egal(messages.length, 1);
  await ResultatsExcel.reecrire(); // le bouton de la fenêtre
  egal([messages.length, messages[1]], [2, messages[0]]);
  verrouiller(false);
});
bloc("un classeur d'avant la trace, en retard d'une note : Glacis ne parle pas d'une case vidée", async () => {
  await relierLaClasse();
  await dansExcel(feuilles => delete feuilles["Suivi Glacis"]); // écrit par l'ancienne version
  redemarrer();
  Resultats.poser("lire", "Alice", "A");
  await ResultatsExcel.verifier();
  egal([messages, (await feuillesDuClasseur())["Français"][ALICE][1]], [[], "A"]);
  vrai(fichierDuClasseur().blob.size > 0);
});

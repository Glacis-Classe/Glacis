// couvre: resultats/resultats.js resultats/resultats-saisie.js resultats/reglages-resultats.js resultats/resultats-notation.js resultats/resultats-competence.js resultats/resultats-organiser.js
/* Résultats, notation (resultats/) : réglages complétés, positionnement selon les seuils (avec ou sans « dépassé »),
   périodes de la saisie (P1 à P5 ou celles du livret), compétences d'une période, note, couleurs, contrôle des réglages
   saisis et petits gestes de la saisie. Élèves fictifs. */
import "./page-glacis.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { RES_LIB, Resultats } from "../../src/resultats/resultats.js";
import "../../src/resultats/resultats-saisie.js";
import { erreurDesReglages, moyenneDesCodes } from "../../src/resultats/reglages-resultats.js";
import "../../src/resultats/resultats-banque.js";
import "../../src/resultats/resultats-bilan.js";
import "../../src/resultats/resultats-competence.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/resultats-organiser.js";
import "../../src/resultats/appreciations-ecran.js";
import "../../src/resultats/appreciations-redaction.js";
import "../../src/resultats/propositions-analyse.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/* une compétence du livret : identifiant, discipline, libellé et périodes où elle compte */
const competenceDe = (id, disc, lib, per = []) => ({ id, disc, lib, dom: "", prog: "", per });
/* pose en mémoire les compétences, les résultats {compétence: {élève: code}} et les réglages du livret */
const grille = (competences, evals = {}, reglages = {}) => {
  Store.memoire.resultats = { competences, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {}, reglages };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [eleve, code] of Object.entries(parEleve))
      Store.memoire.resultats.evals[cid] = {
        ...Store.memoire.resultats.evals[cid],
        [eleve]: { code, date: "2026-11-05" },
      };
  Resultats.per = 0;
};

bloc("réglages : valeurs, seuils et options complétés sans écraser ce qui est choisi", () => {
  grille([competenceDe("a", "maths", "a")], {}, { valeurs: { PA: 50 }, seuils: { A: 70 }, sigles: { A: "Acq" } });
  const reglages = Resultats.reg();
  egal(reglages.valeurs, { NA: 0, PA: 50, A: 80, D: 100 });
  egal(reglages.seuils, { PA: 30, A: 70, D: 90 });
  egal(
    [reglages.avecD, reglages.coef, reglages.calquer],
    [true, undefined, undefined],
    "coefficients et calque : désactivés tant qu'on ne les choisit pas"
  );
  egal(reglages.libelles, {});
  egal(reglages.langue, "anglais", "la langue vivante de la classe, tant qu'elle n'est pas choisie");
  grille([], {}, { avecD: false });
  egal(Resultats.reg().avecD, false, "un choix « sans dépassé » est gardé");
});
bloc("sigle et libellé d'un code : réglés, sinon d'origine", () => {
  grille([], {}, { sigles: { A: "  Acq ", PA: "  " }, libelles: { NA: " À revoir " } });
  egal(
    [Resultats.sig("A"), Resultats.sig("PA"), Resultats.sig("NA"), Resultats.sig("Abs")],
    ["Acq", "PA", "NA", "Abs"]
  );
  egal(Resultats.lib("NA"), "À revoir");
  egal(Resultats.lib("A"), RES_LIB.A);
  egal(Resultats.sig("A", { sigles: { A: "X" } }), "X", "réglages donnés");
  egal(Resultats.sig("A", {}), "A", "réglages sans sigles");
});
bloc("positionnement selon les seuils : bornes comprises, « dépassé » seulement s'il est utilisé", () => {
  grille([]);
  egal(
    [0, 0.299, 0.3, 0.649, 0.65, 0.899, 0.9, 1].map(taux => Resultats.niveau(taux)),
    ["NA", "NA", "PA", "PA", "A", "A", "D", "D"]
  );
  grille([], {}, { avecD: false });
  egal(
    [0.9, 1].map(taux => Resultats.niveau(taux)),
    ["A", "A"]
  );
  egal(Resultats.cycle(), ["A", "PA", "NA", "Abs"]);
  grille([], {}, { seuils: { PA: 50, A: 75, D: 95 } });
  egal(
    [0.49, 0.5, 0.75, 0.95].map(taux => Resultats.niveau(taux)),
    ["NA", "PA", "A", "D"]
  );
});
bloc("bilan : codes inconnus, absences et cases vides ignorés ; coefficient minimum 0,1", () => {
  const competences = [
    competenceDe("premiere", "maths", "a"),
    competenceDe("seconde", "maths", "b"),
    competenceDe("troisieme", "maths", "c"),
  ];
  grille(competences, {
    premiere: { Alice: "A" },
    seconde: { Alice: "Zzz" },
    troisieme: { Alice: "Abs", Bruno: "NA" },
  });
  const bilan = Resultats.bilanDe("Alice", competences);
  egal([bilan.n, bilan.pourcentage, bilan.positionnement, bilan.note], [1, 0.8, "A", 0.8]);
  egal(Resultats.bilanDe("Chloé", competences), null);
  /* le pourcentage d'Alice avec deux compétences, la première de ce coefficient (NA) et la seconde de coefficient 2 (A) */
  const ponderee = coefficient => {
    grille(
      [
        { ...competenceDe("premiere", "maths", "a"), coef: coefficient },
        { ...competenceDe("seconde", "maths", "b"), coef: 2 },
      ],
      { premiere: { Alice: "NA" }, seconde: { Alice: "A" } },
      { coef: true }
    );
    return Resultats.bilanDe("Alice", Resultats.donnees().competences).pourcentage;
  };
  vrai(
    Math.abs(ponderee(0.05) - (0 * 0.1 + 80 * 2) / 2.1 / 100) < 1e-9,
    "un coefficient trop petit compte pour 0,1 : " + ponderee(0.05)
  );
  vrai(Math.abs(ponderee(0) - (80 * 2) / 3 / 100) < 1e-9, "un coefficient vide ou nul compte pour 1 : " + ponderee(0));
});
bloc("note : sur 10 ou 20, au demi-point, vide sans note ni bilan", () => {
  grille([]);
  egal(Resultats.noteTxt({ note: 0.5 }), "", "pas de note réglée");
  Resultats.donnees().note = 20;
  egal(
    [0.5, 0.526, 0.549, 0.55].map(taux => Resultats.noteTxt({ note: taux })),
    ["10/20", "10,5/20", "11/20", "11/20"]
  );
  egal(Resultats.noteTxt(null), "");
  egal(
    [null, 0, 0.5, 1].map(taux => Resultats.pourcentageTexte(taux)),
    ["", "0 %", "50 %", "100 %"]
  );
});
bloc("couleurs : fond clair et texte foncé tirés de la couleur choisie, rien sans couleur", () => {
  egal(Resultats.styleCode(""), "");
  vrai(
    Resultats.styleCode("#1d7a43").includes("#1d7a43 16%") && Resultats.styleCode("#1d7a43").includes("#1d7a43 82%")
  );
  grille([], {}, { couleurs: { A: "#00ff00", PA: "" } });
  egal(Resultats.cssCodes(), `[data-code-resultat="A"]{${Resultats.styleCode("#00ff00")}}`);
  // un signe par niveau, tous différents ; un visage est déjà un dessin et reste seul
  const signes = ["NA", "PA", "A", "D"].map(
    code => String(Resultats.niveauAvecSigne(code)).match(/<svg.*<\/svg>/)?.[0]
  );
  egal([signes.every(Boolean), new Set(signes).size], [true, 4]);
  const sigles = Resultats.donnees().reglages.sigles;
  Resultats.donnees().reglages.sigles = { A: "🙂" };
  egal(String(Resultats.niveauAvecSigne("A")).includes("<svg"), false);
  Resultats.donnees().reglages.sigles = sigles;
  egal(Resultats.teinte(null), "");
  egal(Resultats.teinte(0), "background:hsl(0 70% 90%);color:hsl(0 70% 26%)");
  egal(Resultats.teinte(1), "background:hsl(120 70% 90%);color:hsl(120 70% 26%)");
  egal(Resultats.teinte(0.5).startsWith("background:hsl(60 "), true);
});
bloc("périodes de la saisie : P1 à P5, ou celles du livret quand on les calque", () => {
  grille([competenceDe("a", "maths", "a")]);
  egal(
    Resultats.pers().map(periode => periode.n),
    ["P1", "P2", "P3", "P4", "P5"]
  );
  egal(Resultats.calque(), false);
  egal(Resultats.perCourante(), 2, "5 novembre 2026 : période 2");
  egal(Resultats.perNomLong(1), "période 1");
  egal(Resultats.perNomLong(0), "toute l'année");
  egal(Resultats.perApp(0), []);
  egal(Resultats.perApp(3), [3]);
  Resultats.donnees().lsu.nombrePeriodes = 3;
  egal(Resultats.calque(), false, "le calque est un réglage");
  Resultats.donnees().reglages.calquer = true;
  egal(Resultats.calque(), true);
  egal(Resultats.pers(), [
    { n: "T1", periodes: [1, 2] },
    { n: "T2", periodes: [3] },
    { n: "T3", periodes: [4, 5] },
  ]);
  egal(Resultats.perCourante(), 1, "la période 2 est dans le premier trimestre");
  egal([Resultats.perNomLong(1), Resultats.perNomLong(2)], ["trimestre 1", "trimestre 2"]);
  egal(Resultats.perApp(1), [1, 2]);
  Resultats.donnees().lsu.nombrePeriodes = 2;
  egal(Resultats.perNomLong(2), "semestre 2");
  Resultats.donnees().lsu.nombrePeriodes = 5;
  egal(Resultats.calque(), false, "5 périodes : rien à calquer");
});
bloc("compétences d'une période et d'une discipline : celles sans période comptent toujours", () => {
  grille([
    competenceDe("a", "maths", "a", [1]),
    competenceDe("b", "maths", "b", [2, 3]),
    competenceDe("c", "francais", "c"),
    competenceDe("d", "maths", "d"),
  ]);
  const ids = (disc, periode) =>
    Resultats.comps(disc, periode)
      .map(competence => competence.id)
      .join("");
  egal(ids(null, 0), "abcd", "toute l'année");
  egal(ids("maths", 0), "abd");
  egal(ids("maths", 2), "bd");
  egal(ids("maths", 1), "ad");
  egal(ids(null, 4), "cd", "aucune compétence propre à la période 4");
  Resultats.per = 3;
  egal(ids("maths"), "bd", "la période choisie à l'écran");
});
bloc("niveaux proposés : ceux choisis, sinon ceux du nom de la classe, sinon CP", () => {
  grille([]);
  Store.memoire.prefs = {};
  egal(Resultats.niveaux(), ["CP"]);
  Store.memoire.prefs = { classe: "CE1-CE2" };
  egal(Resultats.niveaux(), ["CE1", "CE2"]);
  Store.memoire.prefs = { classe: "Classe de CM2 B" };
  egal(Resultats.niveaux(), ["CM2"]);
  Store.memoire.prefs = { classe: "Les CE10" };
  egal(Resultats.niveaux(), ["CP"], "« CE10 » n'est pas « CE1 »");
  Resultats.donnees().niveaux = ["GS"];
  egal(Resultats.niveaux(), ["GS"], "le choix enregistré l'emporte");
  Store.memoire.prefs = {};
});
bloc("poser un code : enregistré avec la date du jour, un code vide l'efface", () => {
  grille([competenceDe("a", "maths", "a")]);
  Resultats.ecrire = () => {}; // l'enregistrement n'a pas lieu ici
  Resultats.poser("a", "Alice", "PA");
  egal(Resultats.donnees().evals.a.Alice, { code: "PA", date: "2026-11-05" });
  egal(Resultats.codeDe("a", "Alice"), "PA");
  Resultats.poser("a", "Alice", "");
  egal(Resultats.codeDe("a", "Alice"), "");
  egal(Resultats.donnees().evals.a, {});
  egal(Resultats.codeDe("inconnue", "Alice"), "");
  egal(Resultats.discInfo("maths").n, "Mathématiques");
  egal(Resultats.discInfo("zzz").k, "autre", "discipline inconnue : « autre »");
});
bloc("poser un code : un ancien élève en reçoit encore un ; un prénom qui n'est plus dans Glacis, jamais", () => {
  grille([competenceDe("a", "maths", "a")]);
  Store.memoire.eleves = { liste: [...ELEVES], anciens: ["Zéphyr"] };
  egal([Resultats.poser("a", "Zéphyr", "A"), Resultats.codeDe("a", "Zéphyr")], [true, "A"]);
  egal(Resultats.poser("a", "Yanis", "A"), false, "la case ne prend pas ce code");
  egal(Object.keys(Resultats.donnees().evals.a), ["Zéphyr"]);
  Store.memoire.eleves = { liste: [...ELEVES] };
});
bloc("contrôle des réglages saisis : sigles, seuils et valeurs qui montent", () => {
  /* partir de réglages corrects, puis gâter un seul point à la fois : le message dit lequel */
  const codes = ["NA", "PA", "A", "D"];
  /* des réglages corrects, neufs à chaque appel ; chaque essai en gâte un seul point */
  const bons = () => ({
    sigles: {},
    seuils: { PA: 30, A: 65, D: 90 },
    valeurs: { NA: 0, PA: 40, A: 80, D: 100 },
    avecD: true,
  });
  egal(erreurDesReglages(bons(), codes, false), "");
  vrai(erreurDesReglages(bons(), codes, true).startsWith("Chaque code"), "sigle vide");
  vrai(
    erreurDesReglages({ ...bons(), sigles: { A: "pa" } }, codes, false).startsWith("Chaque code"),
    "sigles en double, majuscules ignorées"
  );
  egal(
    erreurDesReglages({ ...bons(), sigles: { D: "A" }, avecD: false }, codes, false),
    "",
    "le sigle de « dépassé » ne compte pas sans « dépassé »"
  );
  vrai(
    erreurDesReglages({ ...bons(), sigles: { Abs: "NA" } }, codes, false).startsWith("Chaque code"),
    "« Abs » aussi"
  );
  egal(
    erreurDesReglages({ ...bons(), seuils: { PA: 70, A: 65, D: 90 } }, codes, false),
    "Les seuils doivent monter : PA, puis A, puis D."
  );
  egal(
    erreurDesReglages({ ...bons(), seuils: { PA: 0, A: 65, D: 90 } }, codes, false),
    "Les seuils doivent monter : PA, puis A, puis D.",
    "PA doit dépasser 0"
  );
  egal(
    erreurDesReglages({ ...bons(), seuils: { PA: 30, A: 65, D: 60 }, avecD: false }, codes, false),
    "",
    "seuil D ignoré sans « dépassé »"
  );
  egal(
    erreurDesReglages({ ...bons(), seuils: { PA: 30, A: 65, D: 60 }, avecD: true }, codes, false),
    "Les seuils doivent monter : PA, puis A, puis D."
  );
  egal(
    erreurDesReglages({ ...bons(), valeurs: { NA: 50, PA: 40, A: 80, D: 100 }, avecD: false }, codes, false),
    "Les valeurs doivent monter : NA, PA, A."
  );
  egal(
    erreurDesReglages({ ...bons(), valeurs: { NA: 0, PA: 40, A: 80, D: 70 } }, codes, false),
    "Les valeurs doivent monter : NA, PA, A, D."
  );
  egal(
    erreurDesReglages({ ...bons(), valeurs: { NA: 0, PA: 40, A: 40, D: 100 } }, codes, false),
    "",
    "valeurs égales : permis"
  );
});
bloc("exemples de calcul des réglages : moyenne d'une suite de codes", () => {
  const valeurs = { NA: 0, PA: 40, A: 80, D: 100 };
  egal(
    [["A"], ["A", "PA"], ["A", "A", "PA"], ["PA", "PA", "NA"], ["D", "D", "A"]].map(suite =>
      Math.round(moyenneDesCodes(suite, valeurs) * 100)
    ),
    [80, 60, 67, 27, 93]
  );
});
bloc("saisie : recopier les champs d'une compétence, une nouvelle n'entre qu'avec un libellé", test => {
  test.mock.timers.enable({ apis: ["setTimeout"] }); // l'avertissement reste 4,5 s à l'écran : sa minuterie est simulée
  grille([competenceDe("a", "maths", "Compter", [1])]);
  const competence = Resultats.donnees().competences[0];
  Resultats.recopierLesChamps(competence, { lib: "", disc: "francais", dom: "Lecture", per: [2], coef: 0 });
  egal(
    [competence.lib, competence.disc, competence.dom, competence.per, competence.coef],
    ["Compter", "francais", "Lecture", [2], undefined],
    "libellé vidé : l'ancien reste ; coefficient vide : aucun"
  );
  Resultats.recopierLesChamps(competence, { lib: "Lire", disc: "francais", dom: "", per: [], coef: 2 });
  egal([competence.lib, competence.coef], ["Lire", 2]);
  Resultats.mode = "saisie";
  Resultats.disc = "tout";
  const nouvelle = competenceDe("n", "eps", "");
  Resultats.ajouterLaNouvelle(nouvelle);
  egal(Resultats.donnees().competences.length, 1, "sans libellé : refusée");
  nouvelle.lib = "Courir";
  egal(Resultats.ajouterLaNouvelle(nouvelle), true);
  egal(
    Resultats.donnees().competences.map(compet => compet.id),
    ["a", "n"]
  );
  egal(Resultats.disc, "eps", "la liste suit la discipline de la nouvelle compétence");
  Resultats.mode = "org";
  Resultats.disc = "tout";
  Resultats.ajouterLaNouvelle(competenceDe("m", "arts", "Dessiner"));
  egal(Resultats.disc, "tout", "en vue « organiser » : la discipline affichée ne change pas");
});

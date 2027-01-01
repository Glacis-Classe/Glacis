// couvre: resultats/appreciations.js resultats/propositions.js resultats/propositions-analyse.js resultats/informations-lsu-retirees.js resultats/appreciations-ecran.js
/* Résultats, compléments (resultats/) : données du livret, bilan complet d'un élève, pastilles, informations de
   l'ancienne fenêtre du livret effacées, analyse d'un élève par discipline (points forts, à consolider,
   évolution) et brouillons d'appréciation. Élèves fictifs. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { informationsLsuSaisies, sansInformationsLsu } from "../../src/resultats/informations-lsu-retirees.js";
import { LSU_LIM, Resultats } from "../../src/resultats/resultats.js";
import { Propositions, tranche, TRANCHES } from "../../src/resultats/propositions.js";
import "../../src/resultats/reglages-resultats.js";
import "../../src/resultats/resultats-banque.js";
import "../../src/resultats/resultats-bilan.js";
import "../../src/resultats/resultats-competence.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/resultats-organiser.js";
import "../../src/resultats/appreciations-ecran.js";
import "../../src/resultats/appreciations-redaction.js";
import "../../src/resultats/propositions-analyse.js";
import "../../src/resultats/resultats-excel-lecture.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/* une compétence du livret : identifiant, discipline, libellé, domaine et périodes où elle compte */
const competenceDe = (id, disc, lib, dom = "", per = []) => ({ id, disc, lib, dom, per });
/* pose en mémoire les compétences, les résultats {compétence: {élève: code}} et les réglages du livret */
const grille = (competences, evals = {}, reglages = {}) => {
  Store.memoire.resultats = { competences, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {}, reglages };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [eleve, code] of Object.entries(parEleve))
      Store.memoire.resultats.evals[cid] = {
        ...Store.memoire.resultats.evals[cid],
        [eleve]: { code, date: "2026-11-05" },
      };
};

bloc("données du livret : un découpage inconnu ou absent est ramené à 5 périodes dans une classe commencée", () => {
  const commencee = [competenceDe("a", "maths", "a")];
  grille(commencee);
  const livret = Resultats.lsu();
  egal(livret, { nombrePeriodes: 5 }, "rien d'autre que le découpage");
  grille(commencee);
  Store.memoire.resultats.lsu = { nombrePeriodes: 7 };
  egal(Resultats.lsu().nombrePeriodes, 5);
  Resultats.lsu().nombrePeriodes = 3;
  egal(Resultats.lsu().nombrePeriodes, 3, "un découpage connu est gardé");
  egal([Resultats.perNom(1), Resultats.perNom(3)], ["T1", "T3"]);
  egal(
    [1, 2, 3, 4, 5, 6].map(periode => Resultats.perLsuDe(periode)),
    [1, 1, 2, 3, 3, 0],
    "hors découpage : 0"
  );
});
bloc("appréciation d'un élève : lue sans être créée, créée à la demande", () => {
  grille([]);
  egal(Resultats.appr(1, "Alice"), null);
  egal(Resultats.donnees().appr, {}, "lire ne crée rien");
  const creee = Resultats.appr(1, "Alice", true);
  egal(creee, { generale: "", disciplines: {}, positionnements: {}, decoupage: "S" });
  creee.generale = "Bien.";
  egal(Resultats.appr(1, "Alice").generale, "Bien.");
  egal(Resultats.appr(2, "Alice"), null, "une autre période n'est pas touchée");
});
bloc("appréciation d'un prénom qui n'est plus dans Glacis : ce qu'on y écrit n'entre pas dans les résultats", () => {
  grille([]);
  Resultats.appr(1, "Zéphyr", true).generale = "Bien.";
  egal([Resultats.donnees().appr, Resultats.appr(1, "Zéphyr")], [{}, null]);
  Store.memoire.eleves = { liste: [...ELEVES], anciens: ["Zéphyr"] };
  Resultats.appr(1, "Zéphyr", true).generale = "Bien.";
  egal(Resultats.appr(1, "Zéphyr").generale, "Bien.", "un ancien élève garde les siennes");
  Store.memoire.eleves = { liste: [...ELEVES] };
});
bloc("positionnement d'un élève dans le livret : automatique d'après le bilan, ou choisi par l'enseignant", () => {
  grille(
    [competenceDe("competenceUne", "maths", "a", "", [1]), competenceDe("competenceDeux", "maths", "b", "", [1])],
    { competenceUne: { Alice: "A" }, competenceDeux: { Alice: "A" } }
  );
  egal(Resultats.positionnementCalcule("Alice", "maths", 1), "A");
  egal(Resultats.positionnementCalcule("Bruno", "maths", 1), "", "rien d'évalué");
  egal(Resultats.positionnementRetenu("Alice", "maths", 1), "A");
  Resultats.appr(1, "Alice", true).positionnements.maths = "PA";
  egal(Resultats.positionnementRetenu("Alice", "maths", 1), "PA", "le choix de l'enseignant l'emporte");
  egal(Resultats.positionnementCalcule("Alice", "maths", 1), "A", "sans changer le calcul");
  egal(Resultats.positionnementRetenu("Alice", "maths", 2), "", "autre période : aucune compétence concernée");
});
bloc("disciplines du livret : avec compétences, ou déjà une appréciation ou un positionnement", () => {
  grille([competenceDe("competenceUne", "maths", "a", "", [1])]);
  egal(
    Resultats.discsLsu(1).map(discipline => discipline.k),
    ["maths"]
  );
  egal(Resultats.discsLsu(2), [], "période 2 : aucune compétence");
  Resultats.appr(2, "Alice", true).disciplines.eps = "  ";
  egal(Resultats.discsLsu(2), [], "une appréciation vide ne compte pas");
  Resultats.appr(2, "Alice", true).disciplines.eps = "Courir.";
  egal(
    Resultats.discsLsu(2).map(discipline => discipline.k),
    ["eps"]
  );
  Resultats.appr(2, "Bruno", true).positionnements.arts = "A";
  egal(
    Resultats.discsLsu(2).map(discipline => discipline.k),
    ["eps", "arts"],
    "dans l'ordre des disciplines"
  );
});
/* quatre disciplines évaluées en période 1 : Alice a tout, Bruno peu, Chloé rien */
const bilanComplet = () => {
  const competences = ["maths", "francais", "eps", "qlm"].map(discipline =>
    competenceDe("c-" + discipline, discipline, discipline, "", [1])
  );
  grille(
    competences,
    Object.fromEntries(
      competences.map(competence => [competence.id, { Alice: "A", Bruno: competence.disc === "maths" ? "PA" : "" }])
    )
  );
};
bloc("bilan complet : appréciation générale et au moins trois disciplines positionnées", () => {
  bilanComplet();
  const disciplines = Resultats.discsLsu(1);
  egal(Resultats.complet("Alice", 1, disciplines), { generale: false, n: 4, ok: false });
  Resultats.appr(1, "Alice", true).generale = "  ";
  egal(Resultats.complet("Alice", 1, disciplines).generale, false, "des espaces ne sont pas une appréciation");
  Resultats.appr(1, "Alice", true).generale = "Très bien.";
  egal(Resultats.complet("Alice", 1, disciplines), { generale: true, n: 4, ok: true });
  egal(Resultats.complet("Bruno", 1).n, 1);
  egal(Resultats.complet("Chloé", 1).n, 0);
  Resultats.appr(1, "Alice", true).positionnements = { maths: "NE", francais: "NE" };
  egal(Resultats.complet("Alice", 1, disciplines).n, 2, "« non évalué » ne compte pas comme positionné");
  egal(Resultats.complet("Alice", 1, disciplines).ok, false);
});
bloc("pastille d'un élève et compteur de la période : complet, à finir, pas fini", () => {
  bilanComplet();
  const disciplines = Resultats.discsLsu(1);
  Resultats.appr(1, "Alice", true).generale = "Très bien.";
  Resultats.appr(1, "Bruno", true).rappel = "revoir les maths";
  Resultats.appr(1, "Chloé", true).rappel = "";
  egal(Resultats.etatEleve("Alice", 1, disciplines).k, "ok");
  egal(Resultats.etatEleve("Bruno", 1, disciplines), { k: "mi", titre: "À finir : revoir les maths" });
  egal(
    Resultats.etatEleve("Chloé", 1, disciplines),
    { k: "mi", titre: "À finir" },
    "un rappel vide : « à finir » tout court"
  );
  Resultats.appr(1, "Alice", true).rappel = "";
  egal(Resultats.etatEleve("Alice", 1, disciplines).k, "mi", "la marque « à finir » l'emporte sur un bilan complet");
  delete Resultats.appr(1, "Alice").rappel;
  delete Resultats.appr(1, "Chloé").rappel;
  const pasFini = Resultats.etatEleve("Chloé", 1, disciplines);
  egal(pasFini.k, "");
  vrai(pasFini.titre.includes("à écrire") && pasFini.titre.includes("0 discipline positionnée"), pasFini.titre);
  Resultats.appr(1, "Chloé", true).generale = "Début d'année.";
  vrai(Resultats.etatEleve("Chloé", 1, disciplines).titre.includes("écrite"), "appréciation écrite");
  vrai(Resultats.etatEleve("Bruno", 1, disciplines).k === "mi");
  const compte = Resultats.compteur(1, disciplines);
  egal([compte.ok, compte.aFinir, compte.n, compte.texte], [1, 1, 3, "1 / 3 bilans complets · 1 à finir"]);
  delete Resultats.appr(1, "Bruno").rappel;
  egal(Resultats.compteur(1, disciplines).texte, "1 / 3 bilans complets", "rien à finir : rien n'est dit");
  vrai(
    String(Resultats.pastille("Alice", 1, disciplines)).includes('class="resultatsEtatAppreciation ok"'),
    Resultats.pastille("Alice", 1, disciplines)
  );
});
bloc("informations de l'ancienne fenêtre du livret : reconnues, puis effacées sans toucher au reste", () => {
  egal(informationsLsuSaisies(undefined), false);
  egal(informationsLsuSaisies({}), false);
  const vide = {
    nombrePeriodes: 3,
    uai: "",
    direction: { civ: "MME", nom: "", prenom: "" },
    enseignant: {},
    eleves: {},
  };
  egal(informationsLsuSaisies(vide), false, "la civilité était choisie d'avance : rien n'a été saisi");
  egal(informationsLsuSaisies({ ...vide, eleves: { Alice: { ine: "", acc: [] } } }), false);
  for (const saisie of [
    { ecole: "École des Tilleuls" },
    { uai: "0570001A" },
    { classe: "CP" },
    { idBe: "12345" },
    { direction: { civ: "MME", nom: "Martin" } },
    { enseignant: { prenom: "Paul" } },
    { eleves: { Alice: { ine: "1234567890A" } } },
    { eleves: { Alice: {}, Bruno: { acc: ["PPRE"] } } },
  ])
    egal(informationsLsuSaisies({ ...vide, ...saisie }), true, JSON.stringify(saisie));
  grille([competenceDe("compter", "maths", "Compter")], { compter: { Alice: "A" } });
  const donnees = Resultats.donnees();
  Resultats.appr(1, "Alice", true).generale = "Bien.";
  const eleves = { Alice: { ine: "1234567890A", acc: ["PAP"] } };
  donnees.lsu = { ...vide, uai: "0570001A", dates: [{ debut: "2026-09-01" }], eleves };
  const avant = structuredClone(donnees);
  egal(sansInformationsLsu(donnees), { ...avant, lsu: { nombrePeriodes: 3 } }, "seul le découpage du livret reste");
  egal(donnees, avant, "les données lues ne sont pas modifiées");
});
bloc("remarques d'une page : celles qui sont écrites, puis effacées sans toucher au reste", () => {
  grille([]);
  Resultats.appr(1, "Alice", true).generale = "Bien.";
  Resultats.appr(1, "Alice", true).disciplines = { maths: "Compte bien.", eps: "  " };
  Resultats.appr(1, "Alice", true).positionnements = { maths: "A" };
  Resultats.appr(1, "Bruno", true).generale = "";
  const liste = [
    ["g", "Alice"],
    ["maths", "Alice"],
    ["eps", "Alice"],
    ["g", "Bruno"],
    ["maths", "Bruno"],
    ["g", "Chloé"],
  ];
  egal(
    Resultats.champsSelonRemarque(liste, 1, true),
    [
      ["g", "Alice"],
      ["maths", "Alice"],
    ],
    "espaces, vide ou absent : pas de remarque"
  );
  egal(Resultats.champsSelonRemarque(liste, 2, true), [], "autre période");
  egal(Resultats.champsSelonRemarque(liste, 1, false).length, liste.length - 2, "les champs sans remarque");
  egal(Resultats.dateFr("2026-11-05").replace(/\s/g, " "), "5 novembre 2026");
  egal(Resultats.dateFr(""), "?");
});
/* Alice : bonne en nombres, fragile en géométrie, une absence ; Bruno : tout réussi ; le tout en période 1 et 2 */
const grilleDeMaths = () => {
  const nombres = ["nombreUn", "nombreDeux"].map(id =>
      competenceDe(id, "maths", "Compter " + id, "Nombres et calcul", [1, 2])
    ),
    geometrie = ["geometrieUne", "geometrieDeux"].map(id =>
      competenceDe(id, "maths", "Tracer " + id, "Espace et géométrie", [1, 2])
    ),
    seule = competenceDe("problemeSeul", "maths", "Résoudre un problème", "", [1, 2]);
  grille([...nombres, ...geometrie, seule], {
    nombreUn: { Alice: "D", Bruno: "A" },
    nombreDeux: { Alice: "A", Bruno: "A" },
    geometrieUne: { Alice: "NA", Bruno: "A" },
    geometrieDeux: { Alice: "PA", Bruno: "A" },
    problemeSeul: { Alice: "Abs", Bruno: "A" },
  });
};
bloc("analyse d'un élève dans une discipline : points forts, à consolider, absences", () => {
  grilleDeMaths();
  const analyse = Propositions.analyse("Alice", "maths", 1);
  egal(analyse.bilan.n, 4, "l'absence n'est pas une évaluation");
  egal(analyse.abs, 1);
  egal(analyse.evol, null, "première période : pas d'évolution");
  egal(
    analyse.forts.map(({ evaluees, niveau }) => [evaluees.map(({ competence }) => competence.id), niveau]),
    [[["nombreUn", "nombreDeux"], "D"]],
    "le domaine des nombres est le point fort"
  );
  vrai(analyse.forts[0].nom.includes("nombres"), analyse.forts[0].nom);
  egal(analyse.faibles.length, 1);
  egal(analyse.faibles[0].niveau, "NA", "la géométrie est à consolider");
  egal(Propositions.analyse("Chloé", "maths", 1), null, "rien d'évalué : pas d'analyse");
  egal(Propositions.analyse("Alice", "francais", 1), null, "discipline sans compétence");
  const sansDomaine = Propositions.analyse("Bruno", "maths", 1);
  egal(
    [sansDomaine.forts.length, sansDomaine.faibles.length],
    [0, 0],
    "tout « atteint » : rien ne se détache du niveau de l'élève"
  );
  egal(sansDomaine.bilan.positionnement, "A");
});
bloc("analyse : évolution depuis la période d'avant", () => {
  grilleDeMaths();
  Resultats.donnees().evals.nombreUn.Alice = { code: "NA", date: "2026-11-05" };
  const dep = Propositions.analyse("Alice", "maths", 2);
  vrai(dep.evol !== null, "la période 1 existe : évolution calculée");
  egal(dep.evol, 0, "mêmes compétences dans les deux périodes : pas d'évolution");
  const competences = [competenceDe("avant", "maths", "a", "", [1]), competenceDe("apres", "maths", "b", "", [2])];
  grille(competences, { avant: { Alice: "NA" }, apres: { Alice: "D" } });
  vrai(Propositions.analyse("Alice", "maths", 2).evol >= 0.9, "de non atteint à dépassé : forte hausse");
});
bloc("phrase d'évolution : hausse nette, recul net (plus tôt si les acquis sont fragiles), sinon rien", () => {
  const seuils = { monte: 0.15, reculFragile: -0.15, recul: -0.25 };
  egal(Propositions.phraseEvolution(null, 3, 0, seuils), "");
  vrai(Propositions.phraseEvolution(0.2, 3, 0, seuils).length > 0, "hausse");
  egal(Propositions.phraseEvolution(0.1, 3, 0, seuils), "");
  vrai(Propositions.phraseEvolution(-0.16, 2, 0, seuils).length > 0, "recul de 16 points, acquis fragiles : signalé");
  egal(Propositions.phraseEvolution(-0.16, 5, 0, seuils), "", "recul de 16 points, acquis solides : pas signalé");
  vrai(Propositions.phraseEvolution(-0.26, 5, 0, seuils).length > 0, "recul net : toujours signalé");
});
bloc("raisons d'une proposition : ce sur quoi elle s'appuie", () => {
  grilleDeMaths();
  const analyse = Propositions.analyse("Alice", "maths", 1);
  const raisons = Propositions.raisonsDiscipline(analyse, TRANCHES[tranche(analyse.bilan.pourcentage)], undefined, 1);
  vrai(raisons[0].includes("4 évaluations") && raisons[0].includes("positionnement"), raisons[0]);
  vrai(
    raisons.some(raison => raison.startsWith("Points forts : ")),
    raisons.join(" | ")
  );
  vrai(
    raisons.some(raison => raison.startsWith("À consolider : ")),
    raisons.join(" | ")
  );
  vrai(raisons.includes("Absences aux évaluations : 1"), raisons.join(" | "));
  vrai(!raisons.some(raison => raison.startsWith("Depuis ")), "pas d'évolution en période 1");
  const choisi = Propositions.raisonsDiscipline(analyse, TRANCHES[tranche(analyse.bilan.pourcentage)], "NA", 1);
  vrai(choisi[0].includes("choisi"), "le positionnement choisi par l'enseignant est signalé");
  const unSeul = Propositions.raisonsDiscipline(
    { ...analyse, bilan: { ...analyse.bilan, n: 1 }, forts: [], faibles: [], abs: 0, evol: 0.2 },
    TRANCHES[3],
    undefined,
    2
  );
  vrai(unSeul[0].startsWith("1 évaluation ·"), "singulier");
  vrai(unSeul[1].startsWith("Depuis P1 : +20 points"), unSeul[1]);
});
bloc(
  "brouillons d'appréciation : rien sans résultat, la même proposition pour la même grille, d'autres sur demande",
  () => {
    grilleDeMaths();
    egal(Propositions.proposer("Chloé", "maths", 1), null, "rien d'évalué");
    egal(Propositions.proposer("Chloé", "g", 1), null);
    const premiere = Propositions.proposer("Alice", "maths", 1),
      encore = Propositions.proposer("Alice", "maths", 1);
    egal(premiere.texte, encore.texte);
    vrai(premiere.texte.includes("Alice") || premiere.texte.length > 20, premiere.texte);
    vrai(premiere.texte.length <= LSU_LIM.discipline, "longueur du livret");
    vrai(premiere.raisons.length >= 1, "raisons données");
    const autres = new Set([0, 1, 2, 3, 4, 5].map(essai => Propositions.proposer("Alice", "maths", 1, essai).texte));
    vrai(autres.size >= 3, `${autres.size} propositions différentes seulement`);
    const generale = Propositions.proposer("Alice", "g", 1);
    vrai(generale && generale.texte.length <= LSU_LIM.generale, "appréciation générale");
  }
);
bloc("phrases à compléter : repères remplacés, virgule décimale", () => {
  egal(
    Propositions.remplir("{N} progresse {en} {L}{X}.", { N: "Alice", en: "en maths", L: "nombres", X: "" }),
    "Alice progresse en maths nombres."
  );
  egal(Propositions.remplir("{N} {N}", {}), " ", "repères sans valeur : vides");
  egal(
    [1.25, 2, 0.04, 12.96].map(valeur => Propositions.virgule(valeur)),
    ["1,3", "2", "0", "13"]
  );
});

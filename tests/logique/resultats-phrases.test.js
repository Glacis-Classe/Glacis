// couvre: resultats/propositions.js resultats/propositions-analyse.js resultats/propositions-amorces.js
// couvre: resultats/propositions-choix.js resultats/propositions-nommer.js resultats/propositions-points.js
// couvre: resultats/propositions-noms.js resultats/resultats-notation.js
/* Les brouillons d'appréciations dans des situations choisies : noms simples, compétences jamais citées, conseil, langue
   vivante, positionnement choisi par l'enseignant, niveau inconnu ou mêlé, absences, recul. La lecture de tous les brouillons,
   niveau par niveau, est dans resultats-phrases-ps, -ms, -gs, -cp, -ce1, -ce2, -cm1 et -cm2 ; le menu « Amorces »,
   dans resultats-phrases-menu. */
import { bloc, egal, vrai } from "./verifications.mjs";
import {
  ACQUIS,
  competencesDe,
  domainesDe,
  JAMAIS_CITES,
  LSU,
  MOTS_DU_CP,
  poserLaClasse,
  poserLaGrille,
  SANS_BROUILLON,
  sansInsecables,
} from "./phrases-lues.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { PROG_TOUT } from "../../src/resultats/programmes-niveaux.js";
import { NOMS_DES_ATTENDUS } from "../../src/resultats/propositions-noms.js";
import { THEMES_CP_FRANCAIS } from "../../src/resultats/propositions-themes-cp-francais.js";
import { Resultats } from "../../src/resultats/resultats.js";
import { Propositions } from "../../src/resultats/propositions.js";

/** Une compétence écrite par l'enseignant, sans lien au programme. */
const libre = (id, disc, lib, dom) => ({ id, disc, lib, dom, per: [1] });
/** Les douze premières formulations d'un brouillon. */
const formulations = (rubrique, periode = 1) =>
  Array.from({ length: 12 }, (_, essai) =>
    sansInsecables(Propositions.proposer("Alice", rubrique, periode, essai).texte)
  );
/** Les compétences du CP liées à ces attendus, dans cet ordre. */
const duCp = (discipline, ...attendus) => {
  const competences = competencesDe("CP", discipline);
  return attendus.map(attendu => competences.find(({ id }) => id === attendu));
};

bloc("appréciations : un attendu du CP se dit avec son nom simple, jamais avec le texte officiel", () => {
  poserLaClasse("CP");
  const [copier] = duCp("francais", "fr-cp2");
  poserLaGrille([copier], ["NA"]);
  for (const rubrique of ["francais", "g"])
    for (const texte of formulations(rubrique))
      vrai(texte.includes(" : copier une phrase.") && !texte.includes("CGP"), texte);
  // l'enseignant a réécrit la compétence : ce sont ses mots qui sont cités, en entier
  poserLaGrille([{ ...copier, lib: "Copier sans erreur la phrase « Il pleut. » du tableau, puis la relire." }], ["NA"]);
  for (const texte of formulations("francais"))
    vrai(texte.includes(" : « copier sans erreur la phrase “Il pleut.” du tableau, puis la relire »."), texte);
});
bloc("appréciations : sans nom simple, le texte officiel est cité en entier", () => {
  poserLaClasse("CM2");
  const longue = competencesDe("CM2", "francais").sort((une, autre) => autre.lib.length - une.lib.length)[0];
  vrai(longue.lib.length > 100, longue.lib);
  poserLaGrille([longue], ["PA"]);
  const fin = longue.lib.slice(-60).replaceAll("« ", "“").replaceAll(" »", "”");
  for (const texte of formulations("francais")) vrai(texte.includes(`${fin} ».`), texte);
});
bloc("appréciations : à chaque niveau, quelques attendus comptent, mais ne sont jamais cités", () => {
  for (const attendu of JAMAIS_CITES) {
    const { n: niveau, discipline } = PROG_TOUT.find(({ id }) => id === attendu),
      voisines = competencesDe(niveau, discipline),
      tue = voisines.find(({ id }) => id === attendu),
      autre = voisines.find(({ id }) => !JAMAIS_CITES.includes(id));
    poserLaClasse(niveau);
    poserLaGrille([tue], ["NA"]);
    const seul = [...formulations(discipline), ...formulations("g")];
    egal(
      seul.filter(texte => / : |«/.test(texte)),
      [],
      `${attendu} seul : aucun point cité`
    );
    poserLaGrille([tue, autre], ["NA", "D"]);
    const { texte, raisons } = Propositions.proposer("Alice", discipline, 1);
    vrai(!texte.toLowerCase().includes(tue.lib.toLowerCase().slice(0, 25)), texte);
    vrai(raisons[0].startsWith("2 évaluations · réussite 50"), `${attendu} compte dans la réussite : ${raisons[0]}`);
    vrai(
      raisons.some(raison => raison.startsWith("1 compétence évaluée compte sans être citée")),
      raisons.join(" | ")
    );
  }
});
/** Un résultat dans chaque compétence de vie affective d'un niveau, puis dans deux compétences d'une autre discipline. */
const grilleDeVieAffective = (niveau, code, autres = []) => {
  const intimes = competencesDe(niveau, SANS_BROUILLON);
  poserLaClasse(niveau);
  poserLaGrille([...intimes, ...autres], [...intimes.map(() => code), ...autres.map(() => "A")]);
  return intimes;
};
bloc("appréciations : aucun brouillon en vie affective, à aucun niveau", () => {
  for (const niveau of ["PS", "MS", "GS", "CP", "CE1", "CE2", "CM1", "CM2"])
    for (const code of ["NA", "PA", "A", "D"]) {
      vrai(grilleDeVieAffective(niveau, code).length > 2, `${niveau} : des compétences de vie affective`);
      egal(Propositions.proposer("Alice", SANS_BROUILLON, 1), null, `${niveau}, ${code}`);
      egal(Propositions.proposer("Alice", "g", 1), null, `${niveau}, ${code} : rien d'autre n'est évalué`);
    }
  // une compétence écrite par l'enseignant dans cette discipline n'a pas de brouillon non plus
  poserLaGrille([libre("a", SANS_BROUILLON, "Dire ce que l'on ressent")], ["NA"]);
  egal(Propositions.proposer("Alice", SANS_BROUILLON, 1), null);
  // rangé par l'enseignant dans une autre discipline, l'attendu y compte sans être cité
  poserLaClasse("CE1");
  const intimite = competencesDe("CE1", SANS_BROUILLON).find(({ id }) => id === "ce1-va2");
  poserLaGrille([{ ...intimite, disc: "emc" }], ["NA"]);
  egal(
    [...formulations("emc"), ...formulations("g")].filter(texte => /intimité|corps/.test(texte)),
    []
  );
});
bloc("appréciation générale : la vie affective n'y entre pas, ni pour le ton, ni pour les noms", () => {
  for (const niveau of ["PS", "CP", "CE1", "CM2"])
    for (const code of ["NA", "D"]) {
      const intimes = grilleDeVieAffective(niveau, code, domainesDe(niveau, "francais")[0]);
      for (const texte of formulations("g")) {
        vrai(!/vie affective/i.test(texte), `${niveau}, ${code} : ${texte}`);
        for (const { lib } of intimes)
          vrai(!texte.toLowerCase().includes(lib.toLowerCase().slice(1, 25)), `${niveau}, ${code} : ${texte}`);
      }
      const raisons = Propositions.proposer("Alice", "g", 1).raisons.map(sansInsecables);
      vrai(raisons[0].startsWith("Ensemble : 2 évaluations · "), raisons[0]);
      vrai(raisons.includes("Vie affective : évaluée, elle n'entre pas dans cette proposition."), raisons.join(" | "));
      // deux compétences de français atteintes : le même texte que sans elle, et le même menu « Amorces »
      const [avec, menu] = [formulations("g"), String(Resultats.amorcesHtml("g", "Alice", 1))];
      const francais = domainesDe(niveau, "francais")[0];
      poserLaGrille(francais, ["A", "A"]);
      egal(avec, formulations("g"), `${niveau}, ${code}`);
      egal(menu, String(Resultats.amorcesHtml("g", "Alice", 1)), `${niveau}, ${code} : amorces`);
    }
});
bloc("appréciations : en enseignement moral et civique, chaque compétence se cite elle-même", () => {
  poserLaClasse("CP");
  // les droits de l'enfant et le matériel de l'école sont du même domaine : son nom dirait autre chose que l'un et l'autre
  const reglesEtDroits = duCp("emc", "em-8", "em-9"),
    autres = duCp("emc", "em-1", "em-2");
  poserLaGrille([...reglesEtDroits, ...autres], ["D", "D", "NA", "NA"]);
  for (const rubrique of ["emc", "g"])
    for (const texte of formulations(rubrique)) vrai(!/règles communes|dire les émotions/.test(texte), texte);
  for (const texte of formulations("emc"))
    // les quatre points tiennent dans le champ
    for (const { id } of [...reglesEtDroits, ...autres])
      vrai(texte.includes(NOMS_DES_ATTENDUS[id]), `${id} : ${texte}`);
  // rangées par l'enseignant dans une autre discipline, elles se citent toujours une à une
  poserLaGrille(
    [...reglesEtDroits, ...autres].map(competence => ({ ...competence, disc: "autre" })),
    ["D", "D", "NA", "NA"]
  );
  for (const texte of formulations("autre")) vrai(!/collectives|maitrise de soi/.test(texte), texte);
});
bloc("appréciations : à aucun niveau l'hygiène n'est nommée dans un brouillon, même en sciences", () => {
  const hygiene = PROG_TOUT.filter(({ titre }) => /hygiène/i.test(titre));
  vrai(hygiene.length >= 5, `${hygiene.length} attendus parlent d'hygiène`);
  for (const { id, n: niveau, discipline } of hygiene) {
    poserLaClasse(niveau);
    for (const code of ["NA", "PA", "A", "D"]) {
      poserLaGrille(
        competencesDe(niveau, discipline).filter(({ prog }) => prog === id),
        [code]
      );
      for (const rubrique of [discipline, "g"])
        for (const texte of formulations(rubrique)) vrai(!/hygiène|dentaire/i.test(texte), `${id} : ${texte}`);
    }
  }
});
bloc("appréciations : le conseil suit le premier point fragile cité", () => {
  poserLaClasse("CP");
  const maths = duCp("maths", "ma-no1", "ma-gm8"),
    dizaines = "Compter de vrais objets en faisant des paquets de dix aide à comprendre les dizaines.",
    monnaie = "Jouer au magasin avec des pièces aide à connaitre leur valeur.";
  for (const [codes, conseil] of [
    [["NA", "PA"], dizaines],
    [["PA", "NA"], monnaie],
    [["PA", "A"], dizaines],
    [["PA", "PA"], dizaines], // rien ne ressort : le conseil suit le premier point évalué encore fragile
  ]) {
    poserLaGrille(maths, codes);
    egal(
      formulations("maths").filter(texte => !texte.endsWith(conseil)),
      [],
      `${codes}`
    );
  }
  poserLaGrille(maths, ["A", "A"]);
  vrai(
    formulations("maths").every(texte => !/ aide /.test(texte)),
    "tout est atteint : pas de conseil"
  );
});
bloc("appréciations : une compétence non atteinte dans un domaine réussi est dite", () => {
  poserLaClasse("CP");
  const parDomaine = Object.values(Object.groupBy(competencesDe("CP", "maths"), ({ dom }) => dom)),
    [premier, second] = parDomaine.filter(domaine => domaine.length >= 3).map(domaine => domaine.slice(0, 3));
  poserLaGrille([...premier, ...second], ["D", "D", "NA", "A", "A", "A"]);
  const nom = NOMS_DES_ATTENDUS[premier[2].prog];
  egal(
    formulations("maths").filter(texte => !texte.includes(` : ${nom}.`)),
    [],
    nom
  );
});
bloc("appréciations : la conclusion (« Bravo ») est réservée à l'appréciation générale", () => {
  poserLaClasse("CP");
  poserLaGrille(domainesDe("CP", "maths").flat().slice(0, 4), ["D", "D", "D", "D"]);
  egal(
    formulations("maths").filter(texte => /Bravo|Félicitations|continuer/.test(texte)),
    []
  );
  vrai(
    formulations("g").every(texte => /Bravo|Félicitations/.test(texte)),
    formulations("g")[0]
  );
});
bloc("appréciations : « en anglais », ou la langue des réglages", () => {
  poserLaClasse("CP");
  const competences = domainesDe("CP", "anglais")[0];
  /** Les phrases d'Alice quand la classe apprend une langue (« undefined » : réglage jamais ouvert). */
  const avecLaLangue = langue => {
    poserLaGrille(competences, ["D", "D"]);
    if (langue !== undefined) Store.memoire.resultats.reglages.langue = langue;
    return [...formulations("anglais"), ...formulations("g")].join(" ");
  };
  for (const [langue, mots] of [
    [undefined, "en anglais"],
    ["allemand", "en allemand"],
    ["plusieurs", "en langue vivante"],
    ["langue inconnue", "en langue vivante"],
  ]) {
    const texte = avecLaLangue(langue);
    vrai(texte.includes(mots), `${langue} : ${texte.slice(0, 200)}`);
    vrai(mots === "en anglais" || !texte.includes("en anglais"), `${langue} : ${texte.slice(0, 200)}`);
  }
});
bloc("appréciations : une appréciation déjà écrite ne change pas", () => {
  poserLaClasse("CP");
  poserLaGrille(domainesDe("CP", "maths")[0], ["NA", "PA"]);
  const ecrites = { generale: "Mon texte ; déjà écrit", disciplines: { maths: "Bon début !" }, positionnements: {} };
  Store.memoire.resultats.appr = { 1: { Alice: structuredClone(ecrites) } };
  for (const rubrique of ["maths", "g"]) {
    formulations(rubrique);
    String(Resultats.amorcesHtml(rubrique, "Alice", 1));
  }
  egal(Resultats.donnees().appr[1].Alice, ecrites);
});
bloc("appréciations : le positionnement choisi par l'enseignant commande les phrases", () => {
  poserLaClasse("CP");
  const competences = domainesDe("CP", "maths")[0];
  /** L'enseignant choisit lui-même le positionnement d'Alice en mathématiques. */
  const choisir = position => {
    Store.memoire.resultats.appr = {
      1: { Alice: { generale: "", disciplines: {}, positionnements: { maths: position } } },
    };
    Store.memoire.resultats = { ...Store.memoire.resultats }; // une autre version : la copie de travail est refaite
  };
  poserLaGrille(competences, ["D", "D"], LSU);
  choisir("A");
  egal(
    formulations("maths").filter(texte => /dépass|au-delà|Excellent/.test(texte)),
    [],
    "tout dépassé, mais « atteint » choisi"
  );
  choisir("D");
  poserLaGrille(competences, ["A", "D"], LSU);
  choisir("PA");
  egal(
    formulations("maths").filter(texte => /objectifs évalués|est acquis|bien maitrisé/.test(texte)),
    [],
    "« partiellement atteint » choisi"
  );
  poserLaGrille(competences, ["D", "D"], ACQUIS);
  choisir("NE");
  egal(
    formulations("maths").filter(texte => /dépass|au-delà|Excellent/.test(texte)),
    [],
    "« non évalué » choisi : le positionnement calculé"
  );
});
bloc("appréciations : quand rien ne dit le niveau, des phrases neutres, jamais celles du CP", () => {
  poserLaClasse("");
  poserLaGrille([libre("a", "francais", "Réciter une poésie"), libre("b", "autre", "Jardiner")], ["PA", "NA"], LSU);
  const textes = [...formulations("francais"), ...formulations("autre"), ...formulations("g")];
  egal(
    textes.filter(texte => MOTS_DU_CP.test(texte) || /lecture|lire/i.test(texte)),
    []
  );
  egal(
    textes.filter(texte => /Il faut continuer ainsi/.test(texte)),
    [],
    "un élève en difficulté n'a pas à « continuer ainsi »"
  );
  egal(
    formulations("g").filter(texte => texte.includes("dans ce domaine")),
    [],
    "la générale ne dit pas « dans ce domaine » sans domaine"
  );
});
bloc("appréciations : une compétence d'un autre niveau a les conseils de ce niveau", () => {
  poserLaClasse("CM1");
  poserLaGrille(duCp("francais", "fr-id2"), ["NA"]);
  const conseilsDuCp = THEMES_CP_FRANCAIS.flatMap(({ conseils }) => conseils.map(({ phrase }) => phrase));
  egal(
    formulations("francais").filter(texte => !conseilsDuCp.some(conseil => texte.endsWith(conseil))),
    []
  );
});
bloc("appréciations : résultats homogènes, le brouillon nomme ce qui a été évalué", () => {
  poserLaClasse("CP");
  poserLaGrille(domainesDe("CP", "maths")[0], ["A", "A"], LSU);
  for (const texte of formulations("maths"))
    vrai(/porté sur : |Évalué cette période : /.test(texte) && texte.includes(" ; "), texte);
  const cinq = domainesDe("CP", "maths")
    .slice(0, 3)
    .flat()
    .map(({ dom: _domaine, ...reste }) => reste);
  poserLaGrille(
    cinq,
    cinq.map(() => "A"),
    LSU
  );
  for (const texte of formulations("maths")) vrai(texte.includes("entre autres"), texte);
});
bloc("appréciations : une absence n'est pas « plusieurs », un fort recul n'est pas « léger »", () => {
  poserLaClasse("CP");
  const [premiere, seconde] = domainesDe("CP", "maths")[0];
  poserLaGrille([premiere, seconde], ["A", "Abs"], LSU);
  vrai(
    formulations("g").every(texte => texte.includes("Une absence lors des évaluations")),
    formulations("g")[0]
  );
  poserLaGrille([premiere, { ...seconde, per: [2] }], ["D", "NA"], LSU);
  egal(
    formulations("maths", 2).filter(
      texte => !/plus fragiles|moins bien réussi/.test(texte) || /léger|un peu/.test(texte)
    ),
    []
  );
});
bloc("appréciations : la copie et l'écriture cursive ne donnent pas un conseil de rédaction", () => {
  poserLaClasse("CP");
  for (const dom of ["Écriture — Copier", "Écriture — Écriture cursive", "Écriture — Encoder, écrire sous dictée"]) {
    poserLaGrille([libre("a", "francais", "Copier des syllabes simples", dom)], ["NA"], LSU);
    egal(
      formulations("francais").filter(texte => /histoire|idées/.test(texte)),
      [],
      dom
    );
  }
});
bloc("appréciation générale : une discipline entièrement manquée se dit", () => {
  poserLaClasse("CP");
  const maths = domainesDe("CP", "maths")[0].slice(0, 1),
    francais = domainesDe("CP", "francais").flat().slice(0, 5);
  poserLaGrille([...maths, ...francais], ["A", "Abs", "Abs", "Abs", "Abs", "Abs"], LSU);
  vrai(
    formulations("g").every(texte => texte.includes("Plusieurs absences lors des évaluations")),
    formulations("g")[0]
  );
  const raisons = Propositions.proposer("Alice", "g", 1).raisons.map(sansInsecables);
  vrai(raisons.includes("Absences aux évaluations : 5"), raisons.join(" | "));
});
bloc("appréciation générale : elle ne contredit pas le positionnement choisi dans une discipline", () => {
  poserLaClasse("CP");
  const maths = domainesDe("CP", "maths")[0],
    francais = domainesDe("CP", "francais")[0];
  poserLaGrille([...maths, ...francais], ["D", "D", "PA", "PA"], LSU);
  Store.memoire.resultats.appr = {
    1: { Alice: { generale: "", disciplines: {}, positionnements: { maths: "NA" } } },
  };
  const reussites = /(nettes|bons|l'aise) [^.]*en mathématiques/;
  egal(
    formulations("g").filter(texte => reussites.test(texte)),
    []
  );
  vrai(
    formulations("g").every(texte => /(consolider|difficultés)[^.]*en mathématiques/.test(texte)),
    formulations("g")[0]
  );
});
bloc("appréciation générale : l'ouverture et la conclusion suivent les positionnements choisis", () => {
  poserLaClasse("CP");
  const competences = [...domainesDe("CP", "maths")[0], ...domainesDe("CP", "francais")[0]];
  /** Les générales d'Alice, avec des codes et un même positionnement choisi en mathématiques et en français. */
  const generales = (codes, position) => {
    poserLaGrille(competences, codes, LSU);
    Store.memoire.resultats.appr = {
      1: { Alice: { generale: "", disciplines: {}, positionnements: { maths: position, francais: position } } },
    };
    return formulations("g");
  };
  const eloges = /excellente|remarquables|Félicitations|Bravo|bonne période|bons résultats/i,
    difficultes = /difficile|fragiles|pas encore acquises|difficultés/;
  for (const position of ["NA", "PA"])
    egal(
      generales(["D", "D", "D", "D"], position).filter(texte => eloges.test(texte)),
      [],
      `tout réussi, mais ${position} choisi partout`
    );
  egal(
    generales(["NA", "NA", "NA", "PA"], "D").filter(texte => difficultes.test(texte)),
    [],
    "tout fragile, mais D choisi partout"
  );
  vrai(
    Propositions.proposer("Alice", "g", 1).raisons[0].includes("d'après vos positionnements"),
    "le choix suivi est dit dans les raisons"
  );
});
bloc("appréciations : une seule évaluation ne montre pas « beaucoup de notions »", () => {
  poserLaClasse("CP");
  for (const code of ["PA", "A"]) {
    poserLaGrille(domainesDe("CP", "maths")[0].slice(0, 1), [code], LSU);
    egal(
      [...formulations("maths"), ...formulations("g")].filter(texte =>
        /(beaucoup de|plusieurs|certaines|quelques|la plupart des) notions/.test(texte)
      ),
      []
    );
  }
});

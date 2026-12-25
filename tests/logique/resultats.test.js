// couvre: coeur/page.js coeur/temps.js calendrier/calendrier.js resultats/programme-cp.js resultats/programmes-niveaux.js resultats/resultats.js resultats/resultats-saisie.js resultats/propositions.js resultats/appreciations.js resultats/reglages-resultats.js resultats/resultats-banque.js resultats/resultats-bilan.js resultats/resultats-competence.js resultats/resultats-notation.js resultats/resultats-organiser.js resultats/appreciations-ecran.js resultats/appreciations-livret.js resultats/appreciations-redaction.js resultats/propositions-analyse.js
/* Résultats (resultats/) : positionnement, bilan d'un élève, périodes du livret, propositions d'appréciations.
   Élèves fictifs ; une grille fabriquée ici, jamais de données de classe. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { PROG_PAR_ID } from "../../src/resultats/programme-cp.js";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { LSU_LIM, Resultats } from "../../src/resultats/resultats.js";
import "../../src/resultats/resultats-saisie.js";
import { Propositions, tranche } from "../../src/resultats/propositions.js";
import "../../src/resultats/reglages-resultats.js";
import "../../src/resultats/resultats-banque.js";
import "../../src/resultats/resultats-bilan.js";
import "../../src/resultats/resultats-competence.js";
import "../../src/resultats/resultats-notation.js";
import "../../src/resultats/resultats-organiser.js";
import "../../src/resultats/appreciations-ecran.js";
import "../../src/resultats/appreciations-livret.js";
import "../../src/resultats/appreciations-redaction.js";
import "../../src/resultats/propositions-analyse.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.memoire.cal = structuredClone(CAL_DEFAUT);
/** Remplace la grille en mémoire : compétences, codes par compétence et par élève, réglages. */
const grille = (comps, evals, reg = {}) => {
  Store.memoire.resultats = {
    competences: comps,
    evals: {},
    note: 0,
    niveaux: null,
    appr: {},
    lsu: {},
    reglages: reg,
  };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [eleve, code] of Object.entries(parEleve))
      Store.memoire.resultats.evals[cid] = {
        ...Store.memoire.resultats.evals[cid],
        [eleve]: { code, date: "2026-11-05" },
      };
};
const competence = (id, disc, lib, dom = "", per = []) => ({ id, disc, lib, dom, per });

bloc("positionnement selon le taux de réussite (seuils 30, 65, 90 %)", () => {
  grille([], {});
  egal(
    [0, 0.29, 0.3, 0.6499, 0.65, 0.8999, 0.9, 1].map(taux => Resultats.niveau(taux)),
    ["NA", "NA", "PA", "PA", "A", "A", "D", "D"]
  );
  egal(
    Resultats.niveau((80 + 80 + 40) / 3 / 100 + (65 - (80 + 80 + 40) / 3) / 100),
    "A",
    "65 % obtenu par un calcul (arrondi flottant)"
  );
  grille([], {}, { avecD: false });
  egal(Resultats.niveau(1), "A", "sans « dépassé »");
  egal(Resultats.cycle(), ["A", "PA", "NA", "Abs"]);
});
bloc("bilan d'un élève : absences et cases vides ne comptent pas", () => {
  grille(
    [
      competence("attendu1", "maths", "a"),
      competence("attendu2", "maths", "b"),
      competence("attendu3", "maths", "c"),
      competence("attendu4", "maths", "d"),
    ],
    {
      attendu1: { Alice: "A" },
      attendu2: { Alice: "PA" },
      attendu3: { Alice: "Abs" },
    }
  );
  const bilan = Resultats.bilanDe("Alice", Resultats.donnees().competences);
  egal(bilan.n, 2);
  egal(Math.round(bilan.pourcentage * 100), 60);
  egal(bilan.positionnement, "PA");
  egal(Resultats.bilanDe("Bruno", Resultats.donnees().competences), null, "rien d'évalué : pas de bilan");
});
bloc("coefficients, quand ils sont activés", () => {
  grille([{ ...competence("attendu1", "maths", "a"), coef: 3 }, competence("attendu2", "maths", "b")], {
    attendu1: { Alice: "D" },
    attendu2: { Alice: "NA" },
  });
  egal(Resultats.bilanDe("Alice", Resultats.donnees().competences).pourcentage, 0.5, "sans coefficients");
  Resultats.donnees().reglages.coef = true;
  egal(Resultats.bilanDe("Alice", Resultats.donnees().competences).pourcentage, 0.75, "avec coefficients");
});
bloc("note sur 10, arrondie au demi-point", () => {
  grille([], {});
  Resultats.donnees().note = 10;
  egal(Resultats.noteTxt({ note: 0.62 }), "6/10");
  egal(Resultats.noteTxt({ note: 0.66 }), "6,5/10");
});
bloc("réussite d'une compétence dans la classe", () => {
  grille([competence("attendu1", "maths", "a")], { attendu1: { Alice: "A", Bruno: "NA", Chloé: "Abs" } });
  egal(Resultats.tauxComp(Resultats.donnees().competences[0]), { n: 2, pourcentage: 0.4 });
});
bloc("période en cours d'après les vacances du calendrier (5 novembre 2026 : période 2)", () => {
  grille([], {});
  egal(Resultats.periodeActuelle(), 2);
});
bloc("périodes du livret : 5 périodes, 3 trimestres, 2 semestres", () => {
  grille(
    [
      competence("attendu1", "francais", "a", "", [1]),
      competence("attendu2", "francais", "b", "", [2]),
      competence("attendu3", "francais", "c", "", [3]),
      competence("attendu4", "francais", "d"),
    ],
    {}
  );
  egal(
    Resultats.compsLsu("francais", 2).map(une => une.id),
    ["attendu2", "attendu4"],
    "P2 : les siennes et celles de toute l'année"
  );
  Resultats.donnees().lsu.nombrePeriodes = 3;
  egal(
    [1, 2, 3, 4, 5].map(periode => Resultats.perLsuDe(periode)),
    [1, 1, 2, 3, 3]
  );
  egal(Resultats.perNom(2), "T2");
  egal(
    Resultats.compsLsu("francais", 1).map(une => une.id),
    ["attendu1", "attendu2", "attendu4"],
    "T1 = P1 + P2"
  );
  Resultats.donnees().lsu.nombrePeriodes = 2;
  egal(
    [1, 2, 3, 4, 5].map(periode => Resultats.perLsuDe(periode)),
    [1, 1, 1, 2, 2]
  );
  Resultats.donnees().lsu.nombrePeriodes = 4;
  egal(Resultats.decoupe().n, "5 périodes", "découpage inconnu : 5 périodes");
});
bloc("disciplines du livret : celles qui ont des compétences", () => {
  grille([competence("attendu1", "maths", "a"), competence("attendu2", "eps", "b")], {});
  egal(
    Resultats.discsLsu(1).map(discipline => discipline.k),
    ["maths", "eps"]
  );
});

bloc("propositions : mise en forme des listes et des noms", () => {
  egal(Propositions.liste(["a"]), "a");
  egal(Propositions.liste(["a", "b", "c"]), "a, b et c");
  egal(Propositions.liste([]), "");
  egal(Propositions.minus("Lecture"), "lecture");
  egal(Propositions.minus("EPS et jeux"), "EPS et jeux");
  egal(Propositions.nomDom("Lecture — Identifier les mots."), "lecture (identifier les mots)");
  egal(Propositions.nomComp("Lire à voix haute (fluence)."), "« lire à voix haute »");
  const long = Propositions.nomComp(
    "Résoudre des problèmes additifs et soustractifs en une étape, avec des nombres inférieurs à 100, en s'aidant de schémas"
  );
  vrai(long.length <= 76 && !long.includes("schémas"), long);
});
bloc("propositions : « en », « dans » ou « pour » devant un domaine", () => {
  egal(Propositions.enPhrase({ dom: true, nom: "lecture" }), "en lecture");
  egal(Propositions.enPhrase({ dom: true, nom: "les nombres" }), "dans les nombres");
  egal(Propositions.enPhrase({ dom: true, nom: "lire à voix haute" }), "pour lire à voix haute");
  egal(Propositions.enPhrase({ dom: true, nom: "coopérer et s'opposer" }), "pour coopérer et s'opposer");
  egal(Propositions.enPhrase({ dom: true, nom: "hiver et saisons" }), "en hiver et saisons");
  egal(
    Propositions.listeEn([
      { dom: true, nom: "lecture (identifier les mots)" },
      { dom: true, nom: "lecture (comprendre)" },
      { dom: true, nom: "écriture" },
    ]),
    "en lecture (identifier les mots, comprendre) et en écriture"
  );
});
bloc("propositions : évolution et tranches de réussite", () => {
  egal(Propositions.evolTxt(0.02), "stable");
  egal(Propositions.evolTxt(0.15), "+15 points");
  egal(Propositions.evolTxt(-0.2), "-20 points");
  egal([0, 0.19, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1].map(tranche), [0, 0, 1, 2, 3, 4, 5, 6, 6]);
});

/* une grille de CP vraisemblable, remplie au hasard (graine fixe), pour éprouver les propositions */
let x = 12345;
const hasard = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
const COMPS = [
  ...["Identifier les mots", "Comprendre un texte lu par l'adulte", "Lire à voix haute"].flatMap((domaine, j) =>
    [0, 1, 2].map(rang =>
      competence(
        `f${j}${rang}`,
        "francais",
        `Compétence ${j}-${rang} de lecture, assez longue pour être raccourcie dans une proposition`,
        `Lecture — ${domaine}`
      )
    )
  ),
  ...[0, 1, 2].map(rang => competence(`e${rang}`, "francais", `Copier et écrire ${rang}`, "Écriture")),
  ...["Nombres et calcul", "Grandeurs et mesures", "Espace et géométrie"].flatMap((domaine, j) =>
    [0, 1, 2].map(rang => competence(`m${j}${rang}`, "maths", `Compétence ${j}-${rang} de mathématiques`, domaine))
  ),
  ...[0, 1].map(rang => competence(`q${rang}`, "qlm", `Questionner le monde ${rang}`)),
  competence("s0", "eps", "Courir longtemps"),
  competence("a0", "anglais", "Comprendre des consignes simples"),
];
const VALS = ["NA", "PA", "A", "D"];
/** Un code tiré au hasard : 8 % d'absences et de cases vides, sinon d'autant plus haut que `biais` est grand. */
const codeAuHasard = biais => {
  const sort = hasard();
  if (sort < 0.04) return "Abs";
  if (sort < 0.08) return "";
  return VALS[Math.min(3, Math.floor((hasard() + biais) * 2))];
};
/** Les résultats d'un élève tiré au hasard, dans toutes les compétences de la grille. */
const evaluationsAuHasard = () => {
  const biais = hasard(),
    evaluations = {};
  for (const { id } of COMPS) {
    const code = codeAuHasard(biais);
    if (code) evaluations[id] = { Alice: code };
  }
  return evaluations;
};
/** Ce qui ne va pas dans le texte d'une proposition (liste vide : rien), pour une longueur permise. */
const ennuisDuTexte = (texte, longueurPermise) => {
  const ennuis = [];
  if (texte.length > longueurPermise) ennuis.push(`${texte.length} caractères`);
  if (/[{}]/.test(texte)) ennuis.push(`gabarit oublié : ${texte}`);
  if ((texte.match(/Alice/g) || []).length > 1) ennuis.push(`prénom répété : ${texte}`);
  if (!/[.!]$/.test(texte)) ennuis.push(`phrase coupée : …${texte.slice(-40)}`);
  if (/ {2}| [,.]/.test(texte)) ennuis.push(`espaces : ${texte}`);
  return ennuis;
};
bloc(
  "propositions : longueur du livret respectée, aucun gabarit oublié, prénom une fois au plus (300 élèves tirés au hasard)",
  () => {
    const ennuis = [];
    let faites = 0,
      longues = 0;
    /** Demande deux fois la même proposition : même texte, sans défaut. */
    const essayer = (tirage, rubrique, essai) => {
      const texte = Propositions.proposer("Alice", rubrique, 1, essai)?.texte,
        generale = rubrique === "g";
      if (texte === undefined) return;
      faites++;
      if (texte.length > (generale ? 400 : 250)) longues++;
      const defauts = ennuisDuTexte(texte, generale ? LSU_LIM.generale : LSU_LIM.discipline);
      if (Propositions.proposer("Alice", rubrique, 1, essai).texte !== texte)
        defauts.push("deux propositions différentes pour la même grille");
      ennuis.push(...defauts.map(defaut => `${tirage}/${rubrique} : ${defaut}`));
    };
    for (let tirage = 0; tirage < 300; tirage++) {
      grille(COMPS, evaluationsAuHasard(), tirage % 3 === 0 ? { avecD: false } : {});
      if (tirage % 4 === 1) Resultats.donnees().lsu.eleves = { Alice: { acc: ["PPRE", "PAP"] } };
      for (const rubrique of ["g", "francais", "maths", "qlm", "eps"])
        for (const essai of [0, 1]) essayer(tirage, rubrique, essai);
    }
    egal(ennuis.slice(0, 5), [], `${ennuis.length} ennui(s)`);
    vrai(faites >= 2500, `${faites} propositions seulement`);
    vrai(longues >= 100, `${longues} propositions développées seulement`);
  }
);

/* --- la saisie (resultats-saisie.js) et les réglages (reglages-resultats.js) --- */
bloc("saisie : échanger une compétence avec sa voisine de la même discipline", () => {
  grille(
    [
      competence("a", "maths", "a"),
      competence("b", "francais", "b"),
      competence("c", "maths", "c"),
      competence("d", "maths", "d"),
    ],
    {}
  );
  const ids = () =>
    Resultats.donnees()
      .competences.map(une => une.id)
      .join("");
  egal(Resultats.echangerComp(Resultats.donnees().competences[0], 1), true);
  egal(ids(), "cbad", "a et c échangées ; b (français) ne bouge pas");
  egal(Resultats.echangerComp(Resultats.donnees().competences[3], 1), false, "d est la dernière de sa discipline");
  egal(ids(), "cbad");
  egal(Resultats.echangerComp(Resultats.donnees().competences[0], -1), false, "c est la première de sa discipline");
  egal(ids(), "cbad");
});
bloc("copie de travail : gardée tant que Store ne change pas, refaite dès qu'il a une autre version", () => {
  grille([competence("compter", "maths", "Compter")], { compter: { Alice: "A" } });
  const copie = Resultats.donnees();
  vrai(copie !== Store.get("resultats"), "ce qu'on change n'est pas ce que Store garde");
  copie.evals.compter.Bruno = { code: "PA", date: "2026-11-05" };
  egal(Resultats.codeDe("compter", "Bruno"), "PA", "la même copie sert jusqu'à l'enregistrement");
  egal(Store.get("resultats").evals.compter.Bruno, undefined);
  grille([competence("compter", "maths", "repris du dossier")], { compter: { Chloé: "D" } });
  egal(Resultats.competence("compter").lib, "repris du dossier");
  egal([Resultats.codeDe("compter", "Alice"), Resultats.codeDe("compter", "Chloé")], ["", "D"]);
  egal(Resultats.ecranPerime, true, "l'écran dessiné avant est à refaire");
  egal(Resultats.competence("supprimée"), undefined);
});
bloc("saisie : la fenêtre d'une compétence change celle des résultats actuels, pas celle d'avant", () => {
  grille([competence("compter", "maths", "Compter")], {});
  const affichee = Resultats.competence("compter");
  grille([competence("compter", "maths", "Compter")], { compter: { Alice: "A" } }); // repris du dossier, fenêtre ouverte
  vrai(Resultats.competenceAChanger(affichee, false) !== affichee);
  egal(Resultats.competenceAChanger(affichee, false).lib, "Compter");
  const nouvelle = competence("n", "maths", "");
  vrai(Resultats.competenceAChanger(nouvelle, true) === nouvelle, "une compétence nouvelle n'est pas encore rangée");
  egal(Resultats.nombreEvaluees("compter"), 1);
  egal(Resultats.nombreEvaluees("n"), 0);
});
bloc("saisie : lier une compétence au programme, puis retirer le lien", () => {
  grille([], {});
  const liee = { id: "attendu1", disc: "autre", dom: "", lib: "", prog: "", per: [] },
    attendu = PROG_PAR_ID["fr-id1"];
  Resultats.lierProg(liee, attendu);
  egal([liee.prog, liee.disc, liee.niv, liee.dom], ["fr-id1", "francais", "CP", attendu.dom]);
  egal(liee.lib, Resultats.court(attendu.titre), "sans libellé : celui de l'attendu");
  liee.dom = "Mon domaine";
  Resultats.lierProg(liee, PROG_PAR_ID["fr-id2"]);
  egal(liee.dom, "Mon domaine", "un domaine déjà écrit est gardé");
  Resultats.retirerLien(liee);
  egal([liee.prog, "niv" in liee], ["", false]);
});
bloc("saisie : remplir les cases vides d'une colonne, ou l'effacer", () => {
  grille([competence("attendu1", "maths", "a")], { attendu1: { Alice: "A" } });
  Resultats.remplirComp(Resultats.donnees().competences[0], "PA");
  egal(
    ELEVES.map(eleve => Resultats.codeDe("attendu1", eleve)),
    ["A", "PA", "PA"],
    "la case déjà remplie ne change pas"
  );
  Resultats.remplirComp(Resultats.donnees().competences[0]);
  egal(
    ELEVES.map(eleve => Resultats.codeDe("attendu1", eleve)),
    ["", "", ""]
  );
});
bloc("saisie : libellé court d'un attendu (sans la parenthèse finale ni le point)", () => {
  egal(Resultats.court("Décoder des mots (CGP)."), "Décoder des mots");
  egal(Resultats.court("Lire une phrase."), "Lire une phrase");
});
bloc("réglages : proposer des dates pour un découpage ne change pas celui qui est enregistré", () => {
  grille([], {});
  const livret = Resultats.lsu();
  livret.nombrePeriodes = 5;
  const trimestres = Resultats.datesPour(3),
    semestres = Resultats.datesPour(2);
  egal([trimestres.length, semestres.length, livret.nombrePeriodes], [3, 2, 5]);
  egal(
    (String(Resultats.periodesHtml(3, trimestres)).match(/data-decoupage-debut=/g) || []).length,
    3,
    "une ligne de dates par période"
  );
});

/** Le tableau exporté : son nom de fichier et son texte, relevés au moment du téléchargement. */
const tableauExporte = async () => {
  let fichier = null,
    nom = "";
  const { createObjectURL } = URL,
    fabriquer = document.createElement;
  URL.createObjectURL = recu => ((fichier = recu), "blob:essai");
  /* le lien de téléchargement : on relève son nom de fichier, on ne le suit pas */
  document.createElement = balise =>
    Object.assign(fabriquer(balise), {
      click: () => {},
      setAttribute: (cle, valeur) => cle === "download" && (nom = valeur),
    });
  document.body.append ??= () => {};
  try {
    Resultats.exporter();
  } finally {
    URL.createObjectURL = createObjectURL;
    document.createElement = fabriquer;
  }
  return { nom, octets: new Uint8Array(await fichier.arrayBuffer()), texte: await fichier.text() };
};
bloc("tableau exporté : une colonne par compétence, guillemets doublés, accents lisibles par Excel", async () => {
  const [point] = Object.keys(PROG_PAR_ID);
  grille(
    [
      { ...competence("lire", "francais", 'Lire « ou » ; écrire "ou"'), prog: point },
      competence("autre", "maths", "Compter"),
    ],
    {
      lire: { Alice: "A", Bruno: "NA" },
      autre: { Alice: "Abs" },
    }
  );
  Resultats.per = 0;
  const { nom, octets, texte } = await tableauExporte();
  egal([...octets.slice(0, 3)], [0xef, 0xbb, 0xbf], "marque invisible lue par Excel");
  const lignes = texte.replace("\ufeff", "").split("\r\n");
  egal(nom, "resultats-annee.csv");
  vrai(lignes[0].includes('— Lire « ou » ; écrire ""ou"""'), lignes[0]);
  egal(lignes[0].split('";"').length, 5, "l'élève, deux compétences, deux disciplines");
  egal(lignes.slice(1, 5), ['"Alice";"A";"Abs";"80 %";""', '"Bruno";"NA";"";"0 %";""', '"Chloé";"";"";"";""', ""]);
  egal(lignes[5], `"Lien au programme";"${PROG_PAR_ID[point].titre.replaceAll('"', '""')}";""`);
});
bloc("bilan par compétence : qui est à reprendre, qui n'est pas évalué", () => {
  grille([competence("lire", "francais", "Lire"), competence("autre", "francais", "Écrire")], {
    lire: { Alice: "NA", Bruno: "PA" },
  });
  /* les trois colonnes de prénoms de cette compétence */
  const noms = id =>
    [
      ...String(
        Resultats.ligneBilanCompetenceHtml(
          Resultats.comps(null).find(comp => comp.id === id),
          ELEVES
        )
      ).matchAll(/resultatsBilanNoms[^>]*>([^<]*)</g),
    ].map(trouve => trouve[1]);
  egal(noms("lire"), ["Alice", "Bruno", "Chloé"], "non acquis, en cours, non évalués");
  egal(noms("autre"), ["", "", "tous"]);
});

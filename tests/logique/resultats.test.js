// couvre: coeur/page.js coeur/temps.js calendrier/calendrier.js resultats/programme-cp.js resultats/programmes-niveaux.js resultats/resultats.js resultats/resultats-saisie.js resultats/propositions.js resultats/appreciations.js resultats/reglages-resultats.js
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

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.mem.eleves = { liste: [...ELEVES] }; // la classe de trois élèves (lue par eleves() de eleves/eleves-et-appel.js)
Store.mem.cal = structuredClone(CAL_DEFAUT);
const R = Resultats,
  P = Propositions;
const grille = (comps, evals, reg = {}) => {
  R.donneesEnMemoire = { competences: comps, evals: {}, note: 0, niveaux: null, appr: {}, lsu: {}, reglages: reg };
  for (const [cid, parEleve] of Object.entries(evals))
    for (const [e, v] of Object.entries(parEleve))
      R.donneesEnMemoire.evals[cid] = { ...R.donneesEnMemoire.evals[cid], [e]: { code: v, date: "2026-11-05" } };
};
const C = (id, disc, lib, dom = "", per = []) => ({ id, disc, lib, dom, per });

bloc("positionnement selon le taux de réussite (seuils 30, 65, 90 %)", () => {
  grille([], {});
  egal(
    [0, 0.29, 0.3, 0.6499, 0.65, 0.8999, 0.9, 1].map(p => R.niveau(p)),
    ["NA", "NA", "PA", "PA", "A", "A", "D", "D"]
  );
  egal(
    R.niveau((80 + 80 + 40) / 3 / 100 + (65 - (80 + 80 + 40) / 3) / 100),
    "A",
    "65 % obtenu par un calcul (arrondi flottant)"
  );
  grille([], {}, { avecD: false });
  egal(R.niveau(1), "A", "sans « dépassé »");
  egal(R.cycle(), ["A", "PA", "NA", "Abs"]);
});
bloc("bilan d'un élève : absences et cases vides ne comptent pas", () => {
  grille([C("c1", "maths", "a"), C("c2", "maths", "b"), C("c3", "maths", "c"), C("c4", "maths", "d")], {
    c1: { Alice: "A" },
    c2: { Alice: "PA" },
    c3: { Alice: "Abs" },
  });
  const b = R.bilanDe("Alice", R.donnees().competences);
  egal(b.n, 2);
  egal(Math.round(b.pct * 100), 60);
  egal(b.pos, "PA");
  egal(R.bilanDe("Bruno", R.donnees().competences), null, "rien d'évalué : pas de bilan");
});
bloc("coefficients, quand ils sont activés", () => {
  grille([{ ...C("c1", "maths", "a"), coef: 3 }, C("c2", "maths", "b")], { c1: { Alice: "D" }, c2: { Alice: "NA" } });
  egal(R.bilanDe("Alice", R.donnees().competences).pct, 0.5, "sans coefficients");
  R.donnees().reglages.coef = true;
  egal(R.bilanDe("Alice", R.donnees().competences).pct, 0.75, "avec coefficients");
});
bloc("note sur 10, arrondie au demi-point", () => {
  grille([], {});
  R.donnees().note = 10;
  egal(R.noteTxt({ note: 0.62 }), "6/10");
  egal(R.noteTxt({ note: 0.66 }), "6,5/10");
});
bloc("réussite d'une compétence dans la classe", () => {
  grille([C("c1", "maths", "a")], { c1: { Alice: "A", Bruno: "NA", Chloé: "Abs" } });
  egal(R.tauxComp(R.donnees().competences[0]), { n: 2, pct: 0.4 });
});
bloc("période en cours d'après les vacances du calendrier (5 novembre 2026 : période 2)", () => {
  grille([], {});
  egal(R.periodeActuelle(), 2);
});
bloc("périodes du livret : 5 périodes, 3 trimestres, 2 semestres", () => {
  grille(
    [
      C("c1", "francais", "a", "", [1]),
      C("c2", "francais", "b", "", [2]),
      C("c3", "francais", "c", "", [3]),
      C("c4", "francais", "d"),
    ],
    {}
  );
  egal(
    R.compsLsu("francais", 2).map(c => c.id),
    ["c2", "c4"],
    "P2 : les siennes et celles de toute l'année"
  );
  R.donnees().lsu.nombrePeriodes = 3;
  egal(
    [1, 2, 3, 4, 5].map(p => R.perLsuDe(p)),
    [1, 1, 2, 3, 3]
  );
  egal(R.perNom(2), "T2");
  egal(
    R.compsLsu("francais", 1).map(c => c.id),
    ["c1", "c2", "c4"],
    "T1 = P1 + P2"
  );
  R.donnees().lsu.nombrePeriodes = 2;
  egal(
    [1, 2, 3, 4, 5].map(p => R.perLsuDe(p)),
    [1, 1, 1, 2, 2]
  );
  R.donnees().lsu.nombrePeriodes = 4;
  egal(R.decoupe().n, "5 périodes", "découpage inconnu : 5 périodes");
});
bloc("disciplines du livret : celles qui ont des compétences", () => {
  grille([C("c1", "maths", "a"), C("c2", "eps", "b")], {});
  egal(
    R.discsLsu(1).map(x => x.k),
    ["maths", "eps"]
  );
});

bloc("propositions : mise en forme des listes et des noms", () => {
  egal(P.liste(["a"]), "a");
  egal(P.liste(["a", "b", "c"]), "a, b et c");
  egal(P.liste([]), "");
  egal(P.minus("Lecture"), "lecture");
  egal(P.minus("EPS et jeux"), "EPS et jeux");
  egal(P.nomDom("Lecture — Identifier les mots."), "lecture (identifier les mots)");
  egal(P.nomComp("Lire à voix haute (fluence)."), "« lire à voix haute »");
  const long = P.nomComp(
    "Résoudre des problèmes additifs et soustractifs en une étape, avec des nombres inférieurs à 100, en s'aidant de schémas"
  );
  vrai(long.length <= 76 && !long.includes("schémas"), long);
});
bloc("propositions : « en », « dans » ou « pour » devant un domaine", () => {
  egal(P.enPhrase({ dom: true, nom: "lecture" }), "en lecture");
  egal(P.enPhrase({ dom: true, nom: "les nombres" }), "dans les nombres");
  egal(P.enPhrase({ dom: true, nom: "lire à voix haute" }), "pour lire à voix haute");
  egal(P.enPhrase({ dom: true, nom: "coopérer et s'opposer" }), "pour coopérer et s'opposer");
  egal(P.enPhrase({ dom: true, nom: "hiver et saisons" }), "en hiver et saisons");
  egal(
    P.listeEn([
      { dom: true, nom: "lecture (identifier les mots)" },
      { dom: true, nom: "lecture (comprendre)" },
      { dom: true, nom: "écriture" },
    ]),
    "en lecture (identifier les mots, comprendre) et en écriture"
  );
});
bloc("propositions : évolution et tranches de réussite", () => {
  egal(P.evolTxt(0.02), "stable");
  egal(P.evolTxt(0.15), "+15 points");
  egal(P.evolTxt(-0.2), "-20 points");
  egal([0, 0.19, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 1].map(tranche), [0, 0, 1, 2, 3, 4, 5, 6, 6]);
});

/* une grille de CP vraisemblable, remplie au hasard (graine fixe), pour éprouver les propositions */
let x = 12345;
const hasard = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
const COMPS = [
  ...["Identifier les mots", "Comprendre un texte lu par l'adulte", "Lire à voix haute"].flatMap((d, j) =>
    [0, 1, 2].map(k =>
      C(
        `f${j}${k}`,
        "francais",
        `Compétence ${j}-${k} de lecture, assez longue pour être raccourcie dans une proposition`,
        `Lecture — ${d}`
      )
    )
  ),
  ...[0, 1, 2].map(k => C(`e${k}`, "francais", `Copier et écrire ${k}`, "Écriture")),
  ...["Nombres et calcul", "Grandeurs et mesures", "Espace et géométrie"].flatMap((d, j) =>
    [0, 1, 2].map(k => C(`m${j}${k}`, "maths", `Compétence ${j}-${k} de mathématiques`, d))
  ),
  ...[0, 1].map(k => C(`q${k}`, "qlm", `Questionner le monde ${k}`)),
  C("s0", "eps", "Courir longtemps"),
  C("a0", "anglais", "Comprendre des consignes simples"),
];
const VALS = ["NA", "PA", "A", "D", "Abs", ""];
bloc(
  "propositions : longueur du livret respectée, aucun gabarit oublié, prénom une fois au plus (300 élèves tirés au hasard)",
  () => {
    const ennuis = [];
    let faites = 0,
      longues = 0;
    for (let t = 0; t < 300; t++) {
      const biais = hasard(),
        ev = {};
      for (const c of COMPS) {
        const r = hasard();
        const v = r < 0.08 ? VALS[4 + (r < 0.04 ? 0 : 1)] : VALS[Math.min(3, Math.floor((hasard() + biais) * 2))];
        if (v) ev[c.id] = { Alice: v };
      }
      grille(COMPS, ev, t % 3 === 0 ? { avecD: false } : {});
      if (t % 4 === 1) R.donnees().lsu.eleves = { Alice: { acc: ["PPRE", "PAP"] } };
      for (const k of ["g", "francais", "maths", "qlm", "eps"])
        for (const essai of [0, 1]) {
          const p = P.proposer("Alice", k, 1, essai);
          if (!p) continue;
          faites++;
          if (p.texte.length > (k === "g" ? 400 : 250)) longues++;
          const lim = k === "g" ? LSU_LIM.generale : LSU_LIM.discipline,
            q = P.proposer("Alice", k, 1, essai);
          if (p.texte !== q.texte) ennuis.push(`${t}/${k} : deux propositions différentes pour la même grille`);
          if (p.texte.length > lim) ennuis.push(`${t}/${k} : ${p.texte.length} caractères`);
          if (/[{}]/.test(p.texte)) ennuis.push(`${t}/${k} : gabarit oublié : ${p.texte}`);
          if ((p.texte.match(/Alice/g) || []).length > 1) ennuis.push(`${t}/${k} : prénom répété : ${p.texte}`);
          if (!/[.!]$/.test(p.texte)) ennuis.push(`${t}/${k} : phrase coupée : …${p.texte.slice(-40)}`);
          if (/ {2}| [,.]/.test(p.texte)) ennuis.push(`${t}/${k} : espaces : ${p.texte}`);
        }
    }
    egal(ennuis.slice(0, 5), [], `${ennuis.length} ennui(s)`);
    vrai(faites >= 2500, `${faites} propositions seulement`);
    vrai(longues >= 100, `${longues} propositions développées seulement`);
  }
);

/* --- lot 7 : la saisie (resultats-saisie.js) et les réglages (reglages-resultats.js), découpés en petites méthodes --- */
bloc("saisie : échanger une compétence avec sa voisine de la même discipline", () => {
  grille([C("a", "maths", "a"), C("b", "francais", "b"), C("c", "maths", "c"), C("d", "maths", "d")], {});
  const ids = () =>
    R.donnees()
      .competences.map(c => c.id)
      .join("");
  egal(R.echangerComp(R.donnees().competences[0], 1), true);
  egal(ids(), "cbad", "a et c échangées ; b (français) ne bouge pas");
  egal(R.echangerComp(R.donnees().competences[3], 1), false, "d est la dernière de sa discipline");
  egal(ids(), "cbad");
  egal(R.echangerComp(R.donnees().competences[0], -1), false, "c est la première de sa discipline");
  egal(ids(), "cbad");
});
bloc("saisie : lier une compétence au programme, puis retirer le lien", () => {
  grille([], {});
  const c = { id: "c1", disc: "autre", dom: "", lib: "", prog: "", per: [] },
    Q = PROG_PAR_ID["fr-id1"];
  R.lierProg(c, Q);
  egal([c.prog, c.disc, c.niv, c.dom], ["fr-id1", "francais", "CP", Q.dom]);
  c.dom = "Mon domaine";
  R.lierProg(c, PROG_PAR_ID["fr-id2"]);
  egal(c.dom, "Mon domaine", "un domaine déjà écrit est gardé");
  R.retirerLien(c);
  egal([c.prog, "niv" in c], ["", false]);
});
bloc("saisie : remplir les cases vides d'une colonne, ou l'effacer", () => {
  grille([C("c1", "maths", "a")], { c1: { Alice: "A" } });
  R.remplirComp(R.donnees().competences[0], { action: "remplir", code: "PA" });
  egal(
    ELEVES.map(e => R.val("c1", e)),
    ["A", "PA", "PA"],
    "la case déjà remplie ne change pas"
  );
  R.remplirComp(R.donnees().competences[0], { action: "vider" });
  egal(
    ELEVES.map(e => R.val("c1", e)),
    ["", "", ""]
  );
});
bloc("saisie : libellé court d'un attendu (sans la parenthèse finale ni le point)", () => {
  egal(R.court("Décoder des mots (CGP)."), "Décoder des mots");
  egal(R.court("Lire une phrase."), "Lire une phrase");
});
bloc("réglages : proposer des dates pour un découpage ne change pas celui qui est enregistré", () => {
  grille([], {});
  const L = R.lsu();
  L.nombrePeriodes = 5;
  const d3 = R.datesPour(L, 3),
    d2 = R.datesPour(L, 2);
  egal([d3.length, d2.length, L.nombrePeriodes], [3, 2, 5]);
  egal(
    (String(R.periodesHtml(3, d3)).match(/data-decoupage-debut=/g) || []).length,
    3,
    "une ligne de dates par période"
  );
});

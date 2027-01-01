// couvre: resultats/bilan-de-l-eleve.js resultats/bilan-de-l-eleve-imprime.js coeur/tableau-csv.js
/* Résultats, le bilan d'un élève pour sa famille : ce qui y paraît, ce qui n'y paraît jamais, et le tableau des appréciations de la classe
   prêt à coller. Élèves fictifs. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";

import { Store } from "../../src/coeur/stockage.js";
import { texteAColler } from "../../src/coeur/tableau-csv.js";
import {
  bilanDeLEleve,
  bilanVide,
  deLEleve,
  lignesDuBilan,
  tableauDesAppreciations,
} from "../../src/resultats/bilan-de-l-eleve.js";
import "../../src/resultats/appreciations.js";
import "../../src/resultats/resultats-notation.js";

const ELEVES = ["Alice", "Bruno", "Chloé"];
Store.memoire.eleves = { liste: ELEVES, niveaux: ["CP", "CE1"], niveau: { Bruno: "CE1" } };
const code = valeur => ({ code: valeur, date: "2026-11-05" });
Store.memoire.resultats = {
  competences: [
    { id: "lire", disc: "francais", lib: "Lire des syllabes", dom: "", per: [1] },
    { id: "ecrire", disc: "francais", lib: "Écrire des syllabes", dom: "", per: [2] },
    { id: "compter", disc: "maths", lib: "Compter jusqu'à 20", dom: "", per: [1] },
    { id: "plus-tard", disc: "maths", lib: "Compter jusqu'à 100", dom: "", per: [5] },
  ],
  evals: {
    lire: { Alice: code("A"), Bruno: code("NA") },
    ecrire: { Alice: code("Abs") },
    compter: { Alice: code("PA") },
    "plus-tard": { Alice: code("D") },
  },
  note: 20,
  niveaux: null,
  lsu: { nombrePeriodes: 2 },
  appr: {
    1: {
      Alice: {
        generale: "Un bon début.\nÀ poursuivre.",
        disciplines: { francais: " Lit bien. " },
        positionnements: { maths: "A" },
      },
      Bruno: { generale: "", disciplines: {}, positionnements: { eps: "NE" } },
    },
  },
};
const texteDe = (eleve, periode) =>
  lignesDuBilan(bilanDeLEleve(eleve, periode))
    .map(({ texte }) => texte)
    .join("\n");

bloc("« de » ou « d' » devant un prénom", () => {
  egal(
    ["Alice", "Élodie", "Bruno", "Yanis", "Yves", "Hugo", "Hadrien", "Hélène", "Hamza", "Œdipe", "inès"].map(deLEleve),
    [
      "d'Alice",
      "d'Élodie",
      "de Bruno",
      "de Yanis",
      "d'Yves",
      "d'Hugo",
      "d'Hadrien",
      "d'Hélène",
      "de Hamza",
      "d'Œdipe",
      "d'inès",
    ]
  );
});
bloc(
  "le bilan à coller : positionnement retenu, évaluations de la période, textes ; ni pourcentage, ni note, ni absence",
  () => {
    egal(
      texteDe("Alice", 1),
      [
        "Bilan d'Alice",
        "CP · Semestre 1",
        "",
        "Français : atteint",
        "• Lire des syllabes : atteint",
        "Lit bien.",
        "",
        "Mathématiques : atteint",
        "• Compter jusqu'à 20 : partiellement atteint",
        "",
        "Appréciation générale",
        "Un bon début.",
        "À poursuivre.",
      ].join("\n")
    );
    vrai(!/%|\/ ?20\b/.test(texteDe("Alice", 1).replace("jusqu'à 20", "")), "aucun chiffre de réussite");
    egal(
      texteDe("Bruno", 1),
      "Bilan de Bruno\nCE1 · Semestre 1\n\nFrançais : non atteint\n• Lire des syllabes : non atteint\n\nEPS : non évalué"
    );
  }
);
bloc("rien d'évalué ni d'écrit : le bilan est vide", () => {
  egal(
    ELEVES.map(eleve => bilanVide(bilanDeLEleve(eleve, 1))),
    [false, false, true]
  );
  egal(bilanVide(bilanDeLEleve("Alice", 2)), false, "le semestre 2 a sa compétence");
});
bloc("les appréciations de la classe : une ligne par élève, seulement les colonnes où quelque chose est écrit", () => {
  const lignes = tableauDesAppreciations(ELEVES, 1);
  egal(lignes, [
    ["Élève", "Appréciation générale", "Français"],
    ["Alice", "Un bon début.\nÀ poursuivre.", "Lit bien."],
    ["Bruno", "", ""],
    ["Chloé", "", ""],
  ]);
  egal(tableauDesAppreciations(ELEVES, 2), [], "aucun texte : aucun tableau");
  egal(
    texteAColler(lignes.slice(0, 2)),
    'Élève\tAppréciation générale\tFrançais\r\nAlice\t"Un bon début.\nÀ poursuivre."\tLit bien.'
  );
});
bloc("collé dans un tableur, un texte n'est ni coupé ni calculé", () => {
  egal(
    texteAColler([["- lit bien", 'dit « "oui" »', "a\tb", 12, null]]),
    '\'- lit bien\t"dit « ""oui"" »"\t"a\tb"\t12\t'
  );
});

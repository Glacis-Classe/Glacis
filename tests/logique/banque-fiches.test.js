// couvre: atelier/banque.js atelier/banque-francais.js atelier/banque-maths.js atelier/banque-sciences.js atelier/banque-histoire.js atelier/banque-langues.js
/* Les fiches de la banque de l'Atelier, relues comme une feuille d'élève : un mot n'est demandé qu'une fois, et les
   corrigés qui étaient faux le 27 décembre 2026 ne reviennent pas. */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { AtelierBanque } from "../../src/atelier/banque.js";
import "../../src/atelier/banque-francais.js";
import "../../src/atelier/banque-maths.js";
import "../../src/atelier/banque-sciences.js";
import "../../src/atelier/banque-histoire.js";
import "../../src/atelier/banque-langues.js";

/** Les deux formats d'une fiche, avec la largeur de leur zone utile (mm). */
const FORMATS = [
  { a4: false, W: 128 },
  { a4: true, W: 192 },
];
/** Tous les textes d'une fiche fabriquée (consignes, objets, corrigé), l'un sous l'autre. */
const textesDe = valeur => {
  if (typeof valeur === "string") return [valeur];
  return valeur && typeof valeur === "object" ? Object.values(valeur).flatMap(textesDe) : [];
};
/** Une fiche dans un format : ses textes, et son corrigé à part. */
const fiche = (identifiant, format) => {
  const theme = AtelierBanque.themes.find(candidat => candidat.id === identifiant),
    fabriquee = theme.fabriquer(format),
    note = fabriquee.note ?? theme.note;
  return {
    textes: textesDe(fabriquee).join("\n"),
    corrige: typeof note === "function" ? note(format) : note,
  };
};

bloc("chaque fiche ne demande un même mot qu'une seule fois (« possible : …… » deux fois)", () => {
  const doublons = [];
  for (const { id } of AtelierBanque.themes)
    for (const format of FORMATS) {
      const demandes = [...fiche(id, format).textes.matchAll(/^([\p{L}' -]+) : \.{6,}$/gmu)].map(trouve => trouve[1]);
      const repetes = demandes.filter((mot, rang) => demandes.indexOf(mot) !== rang);
      if (repetes.length) doublons.push([id, format.a4 ? "A4" : "A5", ...repetes]);
    }
  egal(doublons, []);
});
bloc("compter les syllabes : le même compte pour tous les mots, celui qu'on entend", () => {
  const { corrige } = fiche("fr-gs-syllabes", FORMATS[1]);
  const comptes = Object.fromEntries([...corrige.matchAll(/(\p{L}+) (\d)/gu)].map(([, mot, compte]) => [mot, +compte]));
  // les mots en « e » : on ne compte pas la fin, qu'on n'entend pas
  egal([comptes.pomme, comptes.tortue, comptes.banane], [1, 2, 2]);
});
bloc("synonymes : une réponse est de même nature que le mot demandé", () => {
  for (const format of FORMATS)
    vrai(!/\bvite\b/.test(fiche("fr-ce2-synonymes", format).corrige), "rapide n'est pas vite");
});
bloc("multiplier et diviser par 1 000 : une ramette a 500 feuilles", () => {
  vrai(!/une ramette de 1 000/i.test(fiche("ma-cm2-x10-100-1000", FORMATS[1]).textes));
});
bloc("changements d'état de l'eau : l'évaporation, sans ébullition, est dite dans les deux formats", () => {
  for (const format of FORMATS) {
    const { textes, corrige } = fiche("sci-cm2-etats-eau", format);
    vrai(/s'évapore/.test(textes), "la fiche");
    vrai(/évaporation/.test(corrige), "le corrigé");
  }
});
bloc("chaînes alimentaires : elles commencent par un producteur", () => {
  vrai(/commence toujours par un producteur/.test(fiche("sci-cm1-chaines", FORMATS[0]).corrige));
});
bloc("proportionnalité au cours moyen : des raisonnements en phrases, aucun tableau (BO du 17 avril 2025)", () => {
  for (const format of FORMATS) {
    const { textes, corrige } = fiche("ma-cm2-proportionnalite", format);
    vrai(!/tableau/i.test(textes), "ni tableau à compléter, ni le mot");
    vrai(/fois plus/.test(textes), "l'élève dit combien de fois plus");
    vrai(/14 €.*35 €.*42 €.*15 €/.test(corrige), "le corrigé suit 3 cahiers pour 7 €, puis 4 croissants pour 6 €");
  }
});

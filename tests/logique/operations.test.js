// couvre: tableaux/operations-illustration.js tableaux/operations-posees.js
/* Illustration des opérations (tableaux/operations-illustration.js) avec le modèle que construisent les opérations
   posées (tableaux/operations-posees.js) : cubes, barres, plaques et gros cubes qui suivent chaque étape de l'addition
   et des deux soustractions (nombres entiers jusqu'à 9 999). Le dessin se vérifie sur la valeur du modèle et en
   comptant les pièces dessinées ; son aspect reste vérifié dans le navigateur (operations_tableaux). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Poser } from "../../src/tableaux/operations-posees.js";
import { Illus } from "../../src/tableaux/operations-illustration.js";

const valeur = (cols, f) => cols.reduce((t, c, j) => t + f(c) * 10 ** j, 0);
/* chaque pièce dessinée est un groupe <g> ou <g opacity…> (Illus : bloc) */
const pieces = s => (s.match(/<g[ >]/g) || []).length;
const attendu = m =>
  m.colonnes.reduce(
    (t, c) =>
      t +
      (m.type === "add"
        ? c.a + c.b + (c.res != null ? c.res + (c.ech ? 10 : 0) : c.ret ? 1 : 0)
        : m.type === "cas"
          ? c.n + c.casse
          : c.haut + c.bas),
    0
  );
const sain = (s, m) => {
  vrai(!/NaN|undefined|null|Infinity/.test(s), m + " : valeur manquante dans le dessin");
  const v = s.match(/^<svg viewBox="0 0 ([\d.]+) ([\d.]+)"/);
  vrai(v && +v[1] > 0 && +v[2] > 0, m + " : cadre du dessin");
  egal((s.match(/<g[ >]/g) || []).length, (s.match(/<\/g>/g) || []).length, m + " : groupes fermés");
};
let germe = 7;
const hasard = n => (germe = (germe * 1103515245 + 12345) % 2147483648) % n;
const paires = sous => {
  const l = [
    [478, 356],
    [999, 1],
    [1000, 1],
    [503, 278],
    [5, 4],
    [9000, 8999],
    [4321, 1234],
  ];
  for (let i = 0; i < 250; i++) {
    let a = 1 + hasard(9999),
      b = 1 + hasard(9999);
    if (sous && b > a) [a, b] = [b, a];
    if (!sous && a + b > 9999) continue;
    l.push([a, b]);
  }
  return sous ? l.filter(([a, b]) => a >= b) : l.filter(([a, b]) => a + b <= 9999);
};
function parcourir(fn, op, final) {
  let n = 0;
  for (const [a, b] of paires(op !== "add")) {
    const g = Poser[fn](String(a), String(b)),
      m = `${a} ${op} ${b}`,
      ill = g.ill;
    vrai(ill.init, m + " : illustration construite");
    egal(ill.init.type, op, m);
    egal(ill.l.length, g.etapes.length, m + " : un dessin par étape");
    for (const [k, etat] of [ill.init, ...ill.l].entries()) {
      const s = Illus.svg(etat);
      sain(s, `${m}, étape ${k}`);
      egal(pieces(s), attendu(etat), `${m}, étape ${k} : pièces dessinées`);
    }
    final(ill.init, ill.l.at(-1), a, b, m);
    n++;
  }
  vrai(n > 100, "assez d'opérations essayées : " + n);
}
bloc("addition : le résultat dessiné vaut la somme", () =>
  parcourir("addition", "add", (d, f, a, b, m) => {
    egal(
      valeur(d.colonnes, c => c.a),
      a,
      m + " : 1er nombre"
    );
    egal(
      valeur(d.colonnes, c => c.b),
      b,
      m + " : 2e nombre"
    );
    egal(
      valeur(f.colonnes, c => c.res ?? 0),
      a + b,
      m + " : résultat"
    );
  })
);
bloc("soustraction par dégroupement : rien ne se perd en cassant, il reste la différence", () =>
  parcourir("cassage", "cas", (d, f, a, b, m) => {
    egal(
      valeur(d.colonnes, c => c.n),
      a,
      m + " : nombre de départ"
    );
    egal(
      valeur(d.colonnes, c => c.bas),
      b,
      m + " : nombre à enlever"
    );
    egal(
      valeur(f.colonnes, c => c.n),
      a,
      m + " : après les dégroupements, le nombre est le même"
    );
    f.colonnes.forEach((c, j) => {
      vrai(c.fait && c.enleve === c.bas && c.n >= c.enleve, `${m}, rang ${j} : on enlève ce qui est demandé`);
    });
    egal(
      valeur(f.colonnes, c => c.n - c.enleve),
      a - b,
      m + " : différence"
    );
  })
);
bloc("soustraction par compensation : on ajoute autant en haut qu'en bas", () =>
  parcourir("compensation", "comp", (d, f, a, b, m) => {
    egal(
      valeur(d.colonnes, c => c.haut),
      a,
      m + " : nombre du haut"
    );
    egal(
      valeur(d.colonnes, c => c.bas),
      b,
      m + " : nombre du bas"
    );
    f.colonnes.forEach((c, j) => {
      if (c.plusH) egal(f.colonnes[j + 1]?.plusB, 1, `${m}, rang ${j} : 10 en haut, 1 en bas au rang suivant`);
      vrai(c.haut >= c.bas, `${m}, rang ${j}`);
    });
    egal(
      valeur(f.colonnes, c => c.haut - c.bas),
      a - b,
      m + " : différence"
    );
  })
);
bloc("au-delà de 9 999 ou avec des décimaux : pas d'illustration", () => {
  egal(Poser.addition("9999", "1").ill.init, null);
  egal(Poser.addition("12,5", "3").ill.init, null);
  egal(Poser.cassage("12345", "2").ill.init, null);
});

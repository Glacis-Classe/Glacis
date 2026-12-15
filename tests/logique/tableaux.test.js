// couvre: tableaux/tableaux.js tableaux/tableaux-dessin.js tableaux/tableau-numeration.js tableaux/dizaines.js tableaux/geometrie.js tableaux/operations-posees.js tableaux/operations.js
/* Tableaux (lot 9) : la logique sans écran. Contrôle d'un fichier de tableau avant de l'ouvrir, nombre de la Numération
   (chiffres par rang, bornes du niveau), gomme vectorielle (distance, traits et rectangles touchés), figures aux mesures
   précises de la Géométrie, résultats des opérations posées, nombre tapé dans « Poser », dessin des dizaines (un
   élément par jeton, représentation inconnue dessinée en boîte de dix). L'écran reste vérifié dans le navigateur
   (tableaux_*, geometrie_*, operations_tableaux, manipuler). */
import "./page-vide.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Poser } from "../../src/tableaux/operations-posees.js";
import { rangsActifs, reglagesNumeration, Tableau } from "../../src/tableaux/tableaux.js";
import { dessinDiz } from "../../src/tableaux/dizaines.js";
import { Geometrie } from "../../src/tableaux/geometrie.js";
import "../../src/tableaux/tableau-numeration.js";
import { nombreTape } from "../../src/tableaux/operations.js";
import "../../src/tableaux/tableaux-dessin.js";

const tableau = (maths, numeration) => {
  Store.mem.prefs = { tableau: { type: "maths", maths }, numeration };
};

bloc("fichier de tableau : un fichier sain s'ouvre, un fichier piégé est refusé avec sa raison", () => {
  egal(
    Tableau.refusFichier({
      type: "blanc",
      prefs: { blanc: { elements: [{ kind: "texte", texte: "<b>du texte</b>" }] } },
    }),
    ""
  );
  egal(Tableau.refusFichier(null), "ce n'est pas un tableau");
  egal(Tableau.refusFichier({ type: "echecs" }), "type de tableau inconnu");
  egal(Tableau.refusFichier({ type: "blanc", prefs: [] }), "réglages illisibles");
  egal(Tableau.refusFichier({ type: "blanc", cases: [{}] }), "cases non valides");
  egal(Tableau.refusFichier({ type: "blanc", bande: [1.5] }), "bande non valide");
  egal(
    Tableau.refusFichier({ type: "blanc", prefs: { couleursNum: 'x" onload="' } }),
    "valeur non valide (couleursNum)"
  );
  egal(Tableau.refusFichier({ type: "blanc", prefs: { fond: "url(https://exemple.fr)" } }), "valeur non valide (fond)");
  egal(
    Tableau.refusFichier({ type: "blanc", prefs: JSON.parse('{"__proto__": {"x": 1}}') }),
    "nom de réglage non valide"
  );
  egal(
    Tableau.refusFichier({
      type: "blanc",
      prefs: { blanc: { elements: [{ kind: "image", src: "https://exemple.fr/a.png" }] } },
    }),
    "image non valide"
  );
  egal(Tableau.refusFichier({ type: "blanc", prefs: { taille: Infinity } }), "nombre non valide");
});
bloc("Numération : chiffres par rang, nombre, bornes du niveau (CP, CE1, CE2)", () => {
  tableau({ mill: 0, cent: 0, diz: 4, unites: 7 }, { rang: "d" });
  egal(Tableau.nombre(), 47);
  egal(Tableau.maxNombre(), 109, "CP : jusqu'à 10 dizaines et 9 unités");
  egal(Tableau.chiffres(57), { u: 7, d: 5, c: 0, m: 0 });
  egal(Tableau.chiffres(105), { u: 5, d: 10, c: 0, m: 0 }, "le rang le plus haut va jusqu'à 10");
  egal(Tableau.chiffres(500), { u: 9, d: 10, c: 0, m: 0 }, "au-delà du maximum : borné");
  tableau({}, { rang: "c" });
  egal(Tableau.maxNombre(), 1099);
  egal(Tableau.chiffres(354), { u: 4, d: 5, c: 3, m: 0 });
  tableau({}, { rang: "m", chiffres: "m", flechesHautBas: "c", flechesGaucheDroite: "d" });
  egal(Tableau.chiffres(2087), { u: 7, d: 8, c: 0, m: 2 });
  egal(reglagesNumeration(), { rang: "m", chiffres: "m", flechesHautBas: "c", flechesGaucheDroite: "d" });
  tableau({}, { rang: "d", chiffres: "m", flechesHautBas: "c" });
  egal(
    reglagesNumeration(),
    { rang: "d", chiffres: "d", flechesHautBas: "d", flechesGaucheDroite: "u" },
    "touches bornées au rang le plus haut"
  );
  egal(rangsActifs(), ["u", "d"]);
  Store.mem.prefs = {};
});
bloc("gomme vectorielle : distance à un segment, trait et rectangle touchés", () => {
  egal(Tableau.distanceSegment([0, 5], [0, 0], [10, 0]), 5);
  egal(Tableau.distanceSegment([15, 0], [0, 0], [10, 0]), 5, "au-delà du bout : distance au bout");
  egal(Tableau.distanceSegment([3, 4], [0, 0], [0, 0]), 5, "segment réduit à un point");
  const trait = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  vrai(Tableau.toucheTraitGomme(trait, [50, -5], [50, 5], 1), "la gomme coupe le trait");
  vrai(Tableau.toucheTraitGomme(trait, [50, 15], [60, 15], 20), "la gomme passe assez près");
  vrai(!Tableau.toucheTraitGomme(trait, [50, 50], [60, 50], 10), "la gomme passe loin");
  const z = { x: 10, y: 10, w: 20, h: 20 };
  vrai(Tableau.toucheRectGomme([15, 15], [16, 16], 1, z), "dans le rectangle");
  vrai(Tableau.toucheRectGomme([0, 20], [40, 20], 1, z), "traverse le rectangle");
  vrai(!Tableau.toucheRectGomme([0, 0], [0, 50], 2, z), "à côté du rectangle");
  const m = Tableau.masqueGomme("<path/>", [{ trajet: [[0.5, 0.5]], rayonX: 0.1, rayonY: 0.1 }], "a<b>", 100, 60, {
    x: 0,
    y: 0,
    w: 100,
    h: 60,
  });
  vrai(
    m.includes('<mask id="ab"') && m.includes('<g mask="url(#ab)"><path/></g>') && m.includes("<circle"),
    "masque : identifiant nettoyé, un point devient un rond"
  );
  egal(Tableau.masqueGomme("<path/>", [], "a", 1, 1, {}), "<path/>", "sans effacement : rien ne change");
});
bloc("Géométrie : figures aux mesures précises (1 cm = 50 unités), mesures refusées", () => {
  const v = (type, a, b, c, mesures = true) => ({ type, a, b, c, couleur: "#123456", plein: false, mesures });
  const r = Geometrie.figureMesuree(v("rectangle", 4, 3, 0));
  egal([r.type, r.w, r.h], ["rectangle", 200, 150]);
  egal(
    r.mesures.map(m => m.texte),
    ["4 cm", "3 cm"]
  );
  egal(Geometrie.figureMesuree(v("cercle", 2.5, 0, 0)).mesures[0].texte, "r = 2,5 cm");
  egal(Geometrie.figureMesuree(v("cercle", 6, 0, 0)), null, "rayon : 5 cm au plus");
  egal(Geometrie.figureMesuree(v("carre", 0, 0, 0)), null, "au moins 0,1 cm");
  const t = Geometrie.figureMesuree(v("triangleCotes", 4, 3, 5));
  egal(
    t.sommets,
    [
      [0, 0],
      [200, 0],
      [0, 150],
    ],
    "3, 4, 5 : triangle rectangle"
  );
  egal(Geometrie.figureMesuree(v("triangleCotes", 1, 2, 5)), null, "inégalité triangulaire");
  egal(Geometrie.figureMesuree(v("triangleIso", 4, 3, 0)).sommets[2], [100, 150]);
  egal(Geometrie.figureMesuree(v("point", 0, 0, 0)).mesures, undefined, "point : aucune mesure");
  egal(Geometrie.figureMesuree(v("segment", 7, 0, 0, false)).mesures, undefined, "mesures masquées");
});
bloc("opérations posées : le résultat, le reste et l'égalité sont justes (entiers et décimaux)", () => {
  const val = (v, k) => v / 10 ** k;
  for (let a = 0; a < 400; a += 7)
    for (let b = 0; b < 400; b += 13) {
      egal(Poser.addition(a, b).resultat, a + b, `${a} + ${b}`);
      if (a >= b) {
        egal(Poser.cassage(a, b).resultat, a - b, `${a} − ${b} (dégroupement)`);
        egal(Poser.compensation(a, b).resultat, a - b, `${a} − ${b} (compensation)`);
      }
      egal(Poser.multiplication(a, b).resultat, a * b, `${a} × ${b}`);
    }
  for (let x = 0; x < 2000; x += 37)
    for (let d = 1; d < 40; d += 3) {
      const g = Poser.division(x, d);
      egal([g.resultat, g.reste], [Math.floor(x / d), x % d], `${x} ÷ ${d}`);
      vrai(g.etapes.length > 0 && g.egalite.includes(String(g.resultat)), `${x} ÷ ${d} : étapes et égalité`);
    }
  const m = Poser.multiplication("4,75", "3,2");
  vrai(Math.abs(val(m.resultat, m.k) - 15.2) < 1e-9, "4,75 × 3,2");
  const q = Poser.division("12,5", 4, { decimales: 2 });
  egal([q.resultat, q.k, q.reste], [312, 2, 2], "12,5 ÷ 4 au centième : 3,12, reste 2 centièmes");
  egal(Poser.division(5, 7).egalite, "5 = (7 × 0) + 5", "dividende plus petit que le diviseur");
  egal([Poser.lire("12,5"), Poser.lire(" 1 234 "), Poser.lire("abc")], [{ v: 125, k: 1 }, { v: 1234, k: 0 }, null]);
});
bloc("« Poser » : le nombre tapé est nettoyé (virgule, zéros, signes)", () => {
  const cas = {
    12.5: "12,5",
    "0012": "12",
    ",5": "0,5",
    "3,": "3",
    "1,2,3": "1,23",
    "4 5a6": "456",
    "000": "0",
    "": "",
  };
  for (const [tape, att] of Object.entries(cas)) egal(nombreTape(tape), att, `« ${tape} »`);
});
bloc("dessin des dizaines : un élément par jeton, représentation inconnue dessinée en boîte de dix", () => {
  const st = { repr: "boite", forme: "rond", couleur: "#d23b3b", couleur2: "#2f6fd6", cinq: true, sens: "h" };
  for (let k = 0; k <= 10; k++)
    egal((dessinDiz(st, k, true).svg.match(/<g transform/g) || []).length, k, `boîte : ${k} jetons`);
  egal(dessinDiz({ ...st, repr: "inconnue" }, 7, true), dessinDiz(st, 7, true));
  egal(
    dessinDiz({ ...st, repr: "toString" }, 7, true),
    dessinDiz(st, 7, true),
    "un nom hérité d'Object n'est pas une représentation"
  );
  egal([dessinDiz(st, 10, false).w, dessinDiz({ ...st, sens: "v" }, 10, false).w], [5.2, 2.2], "boîte couchée, debout");
  egal(
    (dessinDiz({ ...st, repr: "constellation" }, 8, true).svg.match(/<g transform/g) || []).length,
    8,
    "constellation : 5 + 3"
  );
  const barre = dessinDiz({ ...st, repr: "barre" }, 10, false);
  egal([barre.w, barre.h], [10.4, 1.4]);
});

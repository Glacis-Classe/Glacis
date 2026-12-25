// couvre: tableaux/tableaux.js tableaux/tableaux-dessin.js tableaux/tableau-numeration.js tableaux/dizaines.js tableaux/operations-posees.js tableaux/operations.js
/* Tableaux : la logique sans écran. Contrôle d'un fichier de tableau avant de l'ouvrir, nombre de la Numération
   (chiffres par rang, bornes du niveau), gomme vectorielle (distance, traits et rectangles touchés), figures aux mesures
   précises de la Géométrie, résultats des opérations posées, nombre tapé dans « Poser », dessin des dizaines (un
   élément par jeton, représentation inconnue dessinée en boîte de dix). L'écran reste vérifié dans le navigateur
   (tableaux_*, geometrie_*, operations_tableaux, manipuler). */
import "./page-vide.mjs";
import {
  avecUneAutreValeur,
  PIEGE,
  placeDuChemin,
  TABLEAU_COMPLET,
  TEXTES_DU_TABLEAU,
  valeurs,
} from "./fichiers-recus.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Poser } from "../../src/tableaux/operations-posees.js";
import { rangsActifs, reglagesNumeration, Tableau } from "../../src/tableaux/tableaux.js";
import { dessinDiz } from "../../src/tableaux/dizaines.js";
import "../../src/tableaux/nombres-concurrents.js";
import "../../src/tableaux/tableau-numeration.js";
import { nombreTape } from "../../src/tableaux/operations.js";
import "../../src/tableaux/tableaux-dessin.js";

const tableau = (maths, numeration) => {
  Store.memoire.prefs = { tableau: { type: "maths", maths }, numeration };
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
  egal(Tableau.refusFichier({ type: "constructor" }), "type de tableau inconnu");
  egal(Tableau.refusFichier(TABLEAU_COMPLET), "");
});
bloc("fichier de tableau : un texte à caractères libres n'est admis qu'aux places où l'enseignant écrit", () => {
  const admises = new Set();
  for (const [chemin] of valeurs(TABLEAU_COMPLET))
    if (!Tableau.refusFichier(avecUneAutreValeur(TABLEAU_COMPLET, chemin, PIEGE))) admises.add(placeDuChemin(chemin));
  egal([...admises].sort(), [...TEXTES_DU_TABLEAU].sort());
  // un texte libre reste un texte : ni liste, ni objet, ni longueur sans fin à sa place
  for (const [chemin] of valeurs(TABLEAU_COMPLET)) {
    const refus = valeur => Tableau.refusFichier(avecUneAutreValeur(TABLEAU_COMPLET, chemin, valeur));
    const place = placeDuChemin(chemin);
    vrai(refus([PIEGE]) && refus({ texte: PIEGE }), `${place} : une liste ou un objet`);
    if (place.startsWith("prefs.") && TEXTES_DU_TABLEAU.includes(place))
      egal(refus("a".repeat(200001)), "texte trop long", place);
  }
});
bloc("fichier de tableau : un nombre reste un nombre, un oui ou non le reste, un compte est borné", () => {
  for (const [chemin, saine] of valeurs(TABLEAU_COMPLET.prefs)) {
    const refus = valeur =>
      Tableau.refusFichier({ ...TABLEAU_COMPLET, prefs: avecUneAutreValeur(TABLEAU_COMPLET.prefs, chemin, valeur) });
    const place = chemin.join(".");
    egal(refus(null), "", `${place} : un réglage vide est admis`);
    // un réglage sans description (la couleur gardée d'un paquet) accepte toute valeur sans danger
    if (typeof saine === "string" || place.includes("couleurs.1")) continue;
    vrai(refus("abc"), `${place} : un mot`);
    vrai(refus(typeof saine === "number" ? true : 1), `${place} : l'autre sorte`);
  }
  const refusDuCompte = (cle, prefs) =>
    egal(Tableau.refusFichier({ type: "blanc", prefs }), `valeur non valide (${cle})`);
  refusDuCompte("maths › fin", { maths: { fin: 1e12 } });
  refusDuCompte("maths › pas", { maths: { pas: 0.001 } });
  refusDuCompte("ops › decimalesDuQuotient", { ops: { decimalesDuQuotient: 1000 } });
  refusDuCompte("blanc › elements › 0 › lignes", { blanc: { elements: [{ lignes: 1e6 }] } });
  refusDuCompte("geometrie › figures › 0 › longueur", { geometrie: { figures: [{ longueur: 1e9 }] } });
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
  Store.memoire.prefs = {};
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
  const zone = { x: 10, y: 10, w: 20, h: 20 };
  vrai(Tableau.toucheRectGomme([15, 15], [16, 16], 1, zone), "dans le rectangle");
  vrai(Tableau.toucheRectGomme([0, 20], [40, 20], 1, zone), "traverse le rectangle");
  vrai(!Tableau.toucheRectGomme([0, 0], [0, 50], 2, zone), "à côté du rectangle");
  const masque = Tableau.masqueGomme("<path/>", [{ trajet: [[0.5, 0.5]], rayonX: 0.1, rayonY: 0.1 }], "a<b>", 100, 60, {
    x: 0,
    y: 0,
    w: 100,
    h: 60,
  });
  vrai(
    masque.includes('<mask id="ab"') && masque.includes('<g mask="url(#ab)"><path/></g>') && masque.includes("<circle"),
    "masque : identifiant nettoyé, un point devient un rond"
  );
  egal(Tableau.masqueGomme("<path/>", [], "a", 1, 1, {}), "<path/>", "sans effacement : rien ne change");
});
bloc("opérations posées : le résultat, le reste et l'égalité sont justes (entiers et décimaux)", () => {
  const valeur = (nombreEntier, decimales) => nombreEntier / 10 ** decimales;
  for (let premier = 0; premier < 400; premier += 7)
    for (let second = 0; second < 400; second += 13) {
      egal(Poser.addition(premier, second).resultat, premier + second, `${premier} + ${second}`);
      if (premier >= second) {
        egal(Poser.cassage(premier, second).resultat, premier - second, `${premier} − ${second} (dégroupement)`);
        egal(Poser.compensation(premier, second).resultat, premier - second, `${premier} − ${second} (compensation)`);
      }
      egal(Poser.multiplication(premier, second).resultat, premier * second, `${premier} × ${second}`);
    }
  for (let dividende = 0; dividende < 2000; dividende += 37)
    for (let diviseur = 1; diviseur < 40; diviseur += 3) {
      const division = Poser.division(dividende, diviseur);
      egal(
        [division.resultat, division.reste],
        [Math.floor(dividende / diviseur), dividende % diviseur],
        `${dividende} ÷ ${diviseur}`
      );
      vrai(
        division.etapes.length > 0 && division.egalite.includes(String(division.resultat)),
        `${dividende} ÷ ${diviseur} : étapes et égalité`
      );
    }
  const produit = Poser.multiplication("4,75", "3,2");
  vrai(Math.abs(valeur(produit.resultat, produit.k) - 15.2) < 1e-9, "4,75 × 3,2");
  const quotient = Poser.division("12,5", 4, { decimales: 2 });
  egal([quotient.resultat, quotient.k, quotient.reste], [312, 2, 2], "12,5 ÷ 4 au centième : 3,12, reste 2 centièmes");
  egal(Poser.division(5, 7).egalite, "5 = (7 × 0) + 5", "dividende plus petit que le diviseur");
  egal(
    [Poser.lire("12,5"), Poser.lire(" 1 234 "), Poser.lire("abc")],
    [{ valeur: 125, k: 1 }, { valeur: 1234, k: 0 }, null]
  );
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
  const reglages = { repr: "boite", forme: "rond", couleur: "#d23b3b", couleur2: "#2f6fd6", cinq: true, sens: "h" };
  for (let k = 0; k <= 10; k++)
    egal((dessinDiz(reglages, k, true).svg.match(/<g transform/g) || []).length, k, `boîte : ${k} jetons`);
  egal(dessinDiz({ ...reglages, repr: "inconnue" }, 7, true), dessinDiz(reglages, 7, true));
  egal(
    dessinDiz({ ...reglages, repr: "toString" }, 7, true),
    dessinDiz(reglages, 7, true),
    "un nom hérité d'Object n'est pas une représentation"
  );
  egal(
    [dessinDiz(reglages, 10, false).w, dessinDiz({ ...reglages, sens: "v" }, 10, false).w],
    [5.2, 2.2],
    "boîte couchée, debout"
  );
  egal(
    (dessinDiz({ ...reglages, repr: "constellation" }, 8, true).svg.match(/<g transform/g) || []).length,
    8,
    "constellation : 5 + 3"
  );
  const barre = dessinDiz({ ...reglages, repr: "barre" }, 10, false);
  egal([barre.w, barre.h], [10.4, 1.4]);
});

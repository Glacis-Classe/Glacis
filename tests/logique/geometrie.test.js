// couvre: tableaux/geometrie.js tableaux/geometrie-figures.js tableaux/geometrie-aimant.js
/* Géométrie : la logique sans écran. Figures aux mesures précises (1 cm = 50 unités) et mesures refusées ; lignes
   qui attirent la règle et l'équerre (aimant). L'écran reste vérifié dans le navigateur (geometrie_*). */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { Store } from "../../src/coeur/stockage.js";
import { Geometrie } from "../../src/tableaux/geometrie.js";
import "../../src/tableaux/geometrie-aimant.js";
import "../../src/tableaux/geometrie-figures.js";
import "../../src/tableaux/geometrie-guides.js";

bloc("Géométrie : figures aux mesures précises (1 cm = 50 unités), mesures refusées", () => {
  /** Les choix du formulaire « Figures » : type, trois mesures en cm, couleur, remplissage, mesures affichées. */
  const valeurs = (type, mesure1, mesure2, mesure3, mesures = true) => ({
    type,
    mesure1,
    mesure2,
    mesure3,
    couleur: "#123456",
    plein: false,
    mesures,
  });
  const rectangle = Geometrie.figureMesuree(valeurs("rectangle", 4, 3, 0));
  egal([rectangle.type, rectangle.w, rectangle.h], ["rectangle", 200, 150]);
  egal(
    rectangle.mesures.map(mesure => mesure.texte),
    ["4 cm", "3 cm"]
  );
  egal(Geometrie.figureMesuree(valeurs("cercle", 2.5, 0, 0)).mesures[0].texte, "r = 2,5 cm");
  egal(Geometrie.figureMesuree(valeurs("cercle", 6, 0, 0)), null, "rayon : 5 cm au plus");
  egal(Geometrie.figureMesuree(valeurs("carre", 0, 0, 0)), null, "au moins 0,1 cm");
  const triangle = Geometrie.figureMesuree(valeurs("triangleCotes", 4, 3, 5));
  egal(
    triangle.sommets,
    [
      [0, 0],
      [200, 0],
      [0, 150],
    ],
    "3, 4, 5 : triangle rectangle"
  );
  egal(Geometrie.figureMesuree(valeurs("triangleCotes", 1, 2, 5)), null, "inégalité triangulaire");
  egal(Geometrie.figureMesuree(valeurs("triangleIso", 4, 3, 0)).sommets[2], [100, 150]);
  egal(Geometrie.figureMesuree(valeurs("point", 0, 0, 0)).mesures, undefined, "point : aucune mesure");
  egal(Geometrie.figureMesuree(valeurs("segment", 7, 0, 0, false)).mesures, undefined, "mesures masquées");
});

bloc("Géométrie, aimant : la règle et l'équerre se collent aux traits droits et aux côtés des figures", () => {
  const poser = figures => (Store.memoire.prefs = { tableau: { type: "geometrie", geometrie: { figures } } });
  const arrondi = nombre => Math.round(nombre * 100) / 100 + 0;
  /** L'instrument approché des figures : son angle et la hauteur de son bord gradué, ou « libre » s'il n'a pas bougé. */
  const approcher = (instrument, figures) => {
    const essai = { id: "i", angle: 0, longueur: 300, ...instrument },
      avant = JSON.stringify(essai);
    poser([...figures, structuredClone(essai)]);
    Geometrie.aimanterInstrument(essai);
    if (JSON.stringify(essai) === avant) return "libre";
    return [arrondi(essai.angle), arrondi(Geometrie.monde(essai, { x: 0, y: 0 }).y)];
  };
  const regle = { type: "regle", x: 100, y: 205, angle: 4 },
    equerre = { type: "equerre", x: 100, y: 205, angle: 4 };
  const trait = points => ({ id: "t", type: "trace", x: 0, y: 0, points });
  const trembler = hauteur =>
    trait(Array.from({ length: 31 }, (_, i) => [100 + i * 10, 200 + (i % 2 && i < 30 ? hauteur : 0)]));

  for (const instrument of [regle, equerre]) {
    egal(approcher(instrument, []), "libre", "aucune ligne : l'instrument ne se colle pas à lui-même");
    egal(approcher(instrument, [trembler(0)]), [0, 200], "trait droit");
    egal(approcher(instrument, [trembler(3)]), "libre", "trait qui tremble, en zigzag");
    egal(
      approcher(instrument, [{ id: "r", type: "rectangle", x: 120, y: 200, w: 250, h: 150 }]),
      [0, 200],
      "rectangle"
    );
    egal(
      approcher(instrument, [{ id: "r", type: "rectangle", x: 370, y: 350, w: -250, h: -150 }]),
      [0, 200],
      "négatif"
    );
    egal(
      approcher(instrument, [{ id: "c", type: "carre", x: 120, y: 50, w: 150, h: 200 }]),
      [0, 200],
      "carré : 150 de côté"
    );
    egal(approcher(instrument, [{ id: "c", type: "cercle", x: 250, y: 300, w: 100, h: 0 }]), "libre", "cercle");
  }
  const oblique = {
    id: "o",
    type: "triangle",
    x: 100,
    y: 100,
    sommets: [
      [0, 0],
      [200, 200],
      [0, 200],
    ],
  };
  egal(approcher({ ...regle, x: 60, y: 45, angle: 41 }, [oblique])[0], 45, "côté oblique d'un triangle");
  egal(approcher({ ...regle, y: 140 }, [trembler(0)]), [0, 135], "le bord bas de la règle se colle aussi");

  /** Un passage de gomme le long du trait, de l'abscisse « debut » à l'abscisse « fin ». */
  const gommer = (debut, fin) => ({
    trajet: [
      [debut / 1000, 200 / 600],
      [fin / 1000, 200 / 600],
    ],
    rayonX: 0.014,
    rayonY: 14 / 600,
  });
  egal(approcher(regle, [{ ...trembler(0), effacements: [gommer(100, 400)] }]), "libre", "trait entièrement gommé");
  egal(approcher(regle, [{ ...trembler(0), effacements: [gommer(100, 200)] }]), [0, 200], "la moitié qui reste attire");
  egal(approcher({ type: "compas", x: 200, y: 205, rayon: 100 }, [trembler(0)]), "libre", "compas");
});

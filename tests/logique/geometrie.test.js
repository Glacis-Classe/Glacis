// couvre: tableaux/geometrie.js tableaux/geometrie-figures.js
/* Géométrie : la logique sans écran. Figures aux mesures précises (1 cm = 50 unités) et mesures refusées. L'écran reste
   vérifié dans le navigateur (geometrie_*). */
import "./page-vide.mjs";
import { bloc, egal } from "./verifications.mjs";
import { Geometrie } from "../../src/tableaux/geometrie.js";
import "../../src/tableaux/geometrie-figures.js";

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

/* Outils à manipuler, tuiles : les quatre tuiles illustrées du menu Outils (Boîtes de 10, Balance des nombres, Triangle
   des opérations, Réglettes).
   Couche : fonctions (outils/). Emploie la gamme des icônes (coeur/icones-gamme.js) et les couleurs des réglettes ; employé par le menu Outils
     à travers les icônes déclarées.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipuler.js (fenêtre commune) pour tenir sous 400 lignes : des dessins, sans geste. */
import {
  CRAYONS,
  disqueCerne,
  formeCernee,
  PAPIER_DES_ICONES,
  pointPlein,
  rectangleCerne,
  traitDEncre,
} from "../coeur/icones-gamme.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { COULEURS_CUISENAIRE } from "./couleurs-cuisenaire.js";

declarerIconesIllustrees({
  /* cinq jetons rouges en haut, deux jetons d'encre en bas */
  boitesDix: {
    dessin:
      rectangleCerne(6.5, 19, 51, 26, 4) +
      traitDEncre("M16.7 19v26M26.9 19v26M37.1 19v26M47.3 19v26M6.5 32h51", 2) +
      [11.6, 21.8, 32, 42.2, 52.4].map(abscisse => pointPlein(abscisse, 25.5, 3.7, CRAYONS.corail)).join("") +
      pointPlein(11.6, 38.5, 3.7) +
      pointPlein(21.8, 38.5, 3.7),
  },
  /* des poids pendus de part et d'autre du fléau */
  balanceNb: {
    dessin:
      traitDEncre("M32 19v33M21 53.5h22") +
      rectangleCerne(6.5, 14, 51, 8, 4, CRAYONS.miel) +
      traitDEncre("M12.5 22v6M22.5 22v6M51.5 22v6", 2.2) +
      rectangleCerne(8.2, 28, 8.6, 11, 2.5, CRAYONS.corail, 2.3) +
      rectangleCerne(18.2, 28, 8.6, 11, 2.5, CRAYONS.corail, 2.3) +
      rectangleCerne(47.2, 28, 8.6, 11, 2.5, CRAYONS.ciel, 2.3) +
      pointPlein(32, 18, 2.5),
  },
  triangleOps: {
    dessin:
      formeCernee("M32 17 50.5 47.5H13.5Z", PAPIER_DES_ICONES, 3) +
      traitDEncre("M28 38.5h8M32 34.5v8", 2.7) +
      disqueCerne(32, 15.5, 7, CRAYONS.corail) +
      disqueCerne(50, 47, 7, CRAYONS.sauge) +
      disqueCerne(14, 47, 7, CRAYONS.ciel),
  },
  /* l'escalier des réglettes, de 1 à 5, aux couleurs du matériel */
  reglettes: {
    dessin: [
      COULEURS_CUISENAIRE.blanche,
      COULEURS_CUISENAIRE.rouge,
      COULEURS_CUISENAIRE.vertClair,
      COULEURS_CUISENAIRE.rose,
      COULEURS_CUISENAIRE.jaune,
    ]
      .map((teinte, i) => rectangleCerne(9.5, 10 + i * 9, 9 * (i + 1), 9, 1.8, teinte, 2.2))
      .join(""),
  },
});

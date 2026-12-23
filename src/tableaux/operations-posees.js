/* Opérations posées : chaque opération devient une grille de cases (chiffres, retenues, cassages, compensations,
   produits partiels, potence) et une suite d'étapes expliquées. Une case n'apparaît qu'à son étape.
   Lignes : "n" chiffres, "petite" ligne basse (retenues, cassages), "bar" trait.
   Nombres décimaux : un nombre est {valeur, k} (valeur entière, k chiffres après la virgule).
   Couche : fonctions (tableaux/).
   Données : rien de lu ni d'écrit : du calcul seul, vérifié sans navigateur (tests/logique/operations.test.js).
   Accroches : aucune.
   Pourquoi ainsi : l'écran (tableaux/operations.js) et l'illustration (operations-illustration.js) ne font que montrer ce
     modèle, étape par étape. La fonction anonyme de 631 lignes qui enveloppait le module devient
     des fonctions du module ; chaque opération est coupée en étapes nommées (colonnes, cassage en cascade, produits
     partiels, partage, abaissement), dans le même ordre qu'avant.
   Le travail est réparti : operations-posees-base.js (la grille et les nombres), -addition.js, -soustraction.js,
     -multiplication.js, -division.js ; ce module assemble Poser. */
import { addition } from "./operations-posees-addition.js";
import { ecrire, lire, rang } from "./operations-posees-base.js";
import { division } from "./operations-posees-division.js";
import { multiplication } from "./operations-posees-multiplication.js";
import { cassage, compensation } from "./operations-posees-soustraction.js";

/** Les opérations posées : chaque fonction rend la grille (lignes, cases, décorations), les étapes expliquées, le modèle
 *  de l'illustration et le résultat. */
const Poser = { addition, cassage, compensation, multiplication, division, rang, lire, ecrire };

export { Poser };

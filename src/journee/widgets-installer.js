/* ACCUEIL : installation de la grille de widgets
   L'Accueil s'installe une fois tous les widgets déclarés : juste après le chargement du programme entier (une
   micro-tâche passe après lui), quel que soit l'ordre où les modules de widgets se chargent.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js).
   Données : aucune.
   Accroches : aucune ; installe l'Accueil à la fin du chargement (Widgets.installer). */
import { Widgets } from "./widgets.js";

queueMicrotask(() => Widgets.installer());

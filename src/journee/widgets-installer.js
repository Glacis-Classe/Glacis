/* ACCUEIL : installation de la grille de widgets
   Dernier module de widgets (build/modules.txt) : l'Accueil s'installe une fois tous les widgets déclarés.
   Un nouveau module de widgets se place AVANT celui-ci.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js).
   Données : aucune.
   Accroches : aucune ; installe l'Accueil à son chargement (Widgets.installer). */
import { Widgets } from "./widgets.js";

Widgets.installer();

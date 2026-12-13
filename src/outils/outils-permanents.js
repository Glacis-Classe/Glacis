/* Outils permanents : le calendrier, l'horloge, le thermomètre et le tableau de conversion dans la boîte à outils.
   Couche : fonctions (outils/). Emploie aussi calendrier/ (VueCal.ouvrir : entrée « calendrier » de la boîte à
     outils).
   Données : aucune.
   Accroches : inscrit quatre entrées dans OUTILS (calendrier en 2ᵉ position, horloge, thermomètre, conversion).
   Pourquoi ainsi : ce module ne fait qu'inscrire : chaque outil vit dans son fichier. */
import { declarerOutils } from "./outils.js";
import { VueCal } from "../calendrier/calendrier.js";
import { Horloge } from "./horloge.js";
import { Thermometre } from "./thermometre.js";
import { Conversion } from "./conversion.js";

declarerOutils({
  id: "calendrier",
  rang: 30,
  nom: "Calendrier",
  icone: "calendrier",
  desc: "L'année, les vacances, le rituel de la date",
  ouvrir: () => VueCal.ouvrir(),
});
declarerOutils(
  {
    id: "horloge",
    rang: 40,
    nom: "Horloge",
    icone: "horloge",
    desc: "Lire et écrire l'heure, du CP au CM",
    ouvrir: () => Horloge.ouvrir(),
  },
  {
    id: "thermometre",
    rang: 50,
    nom: "Thermomètre",
    icone: "thermo",
    desc: "Lire une température",
    ouvrir: () => Thermometre.ouvrir(),
  },
  {
    id: "conversion",
    rang: 60,
    nom: "Tableau de conversion",
    icone: "conv",
    desc: "Longueurs, masses, contenances (CM)",
    ouvrir: () => Conversion.ouvrir(),
  }
);

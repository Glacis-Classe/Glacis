/* La visite « L'essentiel en 5 gestes » : ce qu'un remplaçant fait dans une journée, montré sur le vrai écran en moins d'une
   minute (lancer une activité, la valider, afficher une fiche, régler le minuteur, laisser un message).
   Couche : haut (accompagnement/). Emploie le registre des visites (coeur/visites.js), le moteur (visites-guidees.js) et la
     préparation du minuteur (visites-etapes.js).
   Données : aucune.
   Accroches : déclare la visite « essentiel » ; le panneau du remplaçant la lance (Visites.lancer). Elle n'est pas dans le
     menu des visites, qui la répéterait.
   Pourquoi ainsi : la visite complète compte plus de quarante étapes, et un remplaçant a dix minutes. */
import { montrerLeMinuteur } from "./visites-etapes.js";
import { Tour } from "./visites-guidees.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerVisite } from "../coeur/visites.js";
import { afficherVue } from "../coeur/vues.js";

declarerVisite("essentiel", {
  titre: "L'essentiel en 5 gestes",
  icone: "etoile",
  etapes: [
    {
      avant: () => afficherVue("journee"),
      cible: "#rows",
      clic: true,
      titre: "1. Lancer une activité",
      texte: "Touchez une activité de la journée : elle passe en grand, avec ce que l'enseignant a préparé.",
    },
    {
      cible: "@journee.suivante",
      titre: "2. La valider",
      texte:
        "En classe, ce bouton note l'activité faite et passe à la suivante. La flèche à côté permet de la noter en partie," +
        " à revoir ou pas faite : l'enseignant saura où vous en êtes.",
    },
    {
      cible: "#chipDocs",
      clic: true,
      titre: "3. Afficher une fiche",
      texte:
        "Les documents de la classe sont ici. Ceux que l'enseignant a joints à une activité s'ouvrent depuis l'activité en cours.",
    },
    {
      cible: "@minuteur.durees",
      clic: true,
      prep: montrerLeMinuteur,
      titre: "4. Régler le minuteur",
      texte: "La languette « Outils », à gauche, l'ouvre. Choisissez une durée, puis « Démarrer ».",
    },
    {
      avant: () => {
        if (!Tour.minuteurAvant) Panneaux.fermer("minuteur");
        afficherVue("journee");
      },
      cible: "#chipRemp",
      clic: true,
      titre: "5. Laisser un message",
      texte:
        "Avant de partir, ouvrez ce bouton : son menu propose d'écrire un message à l'enseignant. La notice de la classe" +
        " s'y trouve aussi.",
    },
  ],
});

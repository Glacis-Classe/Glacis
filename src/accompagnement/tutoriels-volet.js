/* Tutoriels de l'assistant, catalogue : les consignes d'un niveau à côté des Tableaux ou des Rituels.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel), les Tableaux et le volet du socle.
   Données : aucune lue au chargement : le tutoriel est une liste d'étapes (repère, titre, texte), ajoutée au catalogue dans sa
     partie « volet », juste après ceux de l'Accueil (AjouterTutoriel.volet).
   Accroches : aucune.
   Pourquoi ainsi : à part, il garde tutoriels-accueil.js sous les 400 lignes de code. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { Volet } from "../coeur/volet.js";
import { Tableau } from "../tableaux/tableaux.js";

/** Ouvre les consignes à côté des Tableaux (l'état d'avant revient à la fin : Tour.memoriser). */
const tutoVoletDAutonomie = () => {
  Tableau.ouvrir();
  Volet.ouvrir("autonomie");
};
AjouterTutoriel.volet(
  "volet-autonomie",
  "Garder les consignes à côté du tableau",
  "Pendant que vous travaillez avec un groupe, les autres lisent leurs consignes sur le même écran.",
  "journee",
  "deuxZones",
  ["auto", "journee"],
  tutoVoletDAutonomie,
  [
    [
      "#volet|#vueDesTableaux",
      "Les consignes à côté",
      "Le volet montre les consignes d’un niveau en autonomie à côté des Tableaux ou des Rituels, sur un tiers de" +
        " l’écran. Rien ne s’ouvre seul : quand un niveau passe en autonomie, une languette se présente au bord de" +
        " l’écran avec ses minutes, et un clic l’ouvre. Une séance en autonomie d’une classe à un seul niveau la" +
        " présente aussi. Sur une page étroite (vidéoprojecteur 4:3), le volet n’est pas proposé.",
    ],
    [
      "#volet|#vueDesTableaux",
      "Les mêmes consignes qu’en grand",
      "Le volet dit la même chose que les consignes en grand de l’Accueil : l’activité, le temps qui reste, les étapes" +
        " et la suite. Le bouton Consignes écrit celles du jour ; en cours double, les boutons des niveaux passent de" +
        " l’un à l’autre. Une étape à faire avec vous reste dans la liste, plus pâle. Le tutoriel n’écrit rien.",
    ],
    [
      '#volet [data-commande-du-volet="cote"]|#vueDesTableaux',
      "Du côté du groupe",
      "Le premier niveau de la classe a ses consignes à gauche, le dernier à droite. Si vos groupes sont assis dans" +
        " l’autre sens, ce bouton échange les côtés ; le choix est gardé avec la classe.",
    ],
    [
      '#volet [data-commande-du-volet="masquer"]|#vueDesTableaux',
      "Rendre toute la place au tableau",
      "« Masquer le volet » le replie en languette : le tableau reprend tout l’écran, un clic sur la languette le" +
        " ramène. À côté, un bouton agrandit les consignes sur tout l’écran, la croix les retire jusqu’à la prochaine" +
        " autonomie.",
    ],
  ]
);

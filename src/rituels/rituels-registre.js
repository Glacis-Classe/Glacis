/* Registre des onglets des rituels : l'identifiant, le nom, la description, le rendu et la touche des six rituels
   visibles, dans l'ordre de l'onglet Rituels.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : une liste de rituels, chacun avec ses fonctions de rendu.
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js pour que le socle des rituels n'ait plus à connaître chacun d'eux :
     le registre est le seul endroit qui les nomme tous. Avant, la liste était écrite ici dans l'ordre d'origine
     (avec « Date du jour » et « Fluence calcul »), puis fleur-des-nombres.js y insérait la fleur et organisation.js retirait
     la date, la fluence et la fleur (reprises par les autres rituels) et renommait le nombre du jour, en se chargeant. Ces
     ajustements faits par d'autres modules obligeaient à charger le registre avant eux, au milieu de la boucle des rituels,
     ce qu'esbuild ne garantit pas : la liste finale est maintenant écrite ici, telle qu'ils la laissaient.
     Boucle admise : l'un des 15 modules de la boucle des rituels (cause : tous appellent Rituels.rendre).
     Piste : une boucle propre de 15 modules. */
import { RitFleur } from "./fleur-des-nombres.js";
import { RitOrganisation } from "./organisation.js";
import { Probleme, Rituels } from "./problemes.js";
import { RitCalcul } from "./rituel-calcul.js";
import { RitLecture } from "./rituel-lecture.js";
import { RitNombre } from "./rituel-nombre.js";
import { RitCartes } from "./rituels-multi-niveaux.js";

/* ---------- registre, onglets, engrenage ---------- */
/** Le registre des onglets des rituels : identifiant, nom, description, rendu et touche de chacun, dans l'ordre de l'onglet. */
const RITUELS = [
  {
    id: "calcul",
    nom: "Calcul mental",
    desc: "Calcul réfléchi et fluence : choisir un objectif et un format",
    rendre: () => RitCalcul.rendre(),
    touche: avant => RitCartes.touche(avant),
    paliers: true,
  },
  {
    id: "flash",
    nom: "Flash Maths",
    desc: "Reconnaissance de quantités et représentations, surtout en GS/CP ; à activer selon les objectifs",
    rendre: () => Rituels.rendreFlash(),
    touche: avant => (avant ? Rituels.touche() : null),
  },
  {
    id: "nombre",
    nom: "Explorer un nombre",
    desc: "Un même nombre à explorer en cartes ou en fleur",
    rendre: () => RitNombre.rendre(),
    touche: avant => (RitOrganisation.vueNombre() === "fleur" ? RitFleur.touche(avant) : RitCartes.touche(avant)),
    paliers: true,
  },
  {
    id: "lecture",
    nom: "Lecture flash",
    desc: "Mots outils, mots invariables, mots irréguliers affichés un instant",
    rendre: () => RitLecture.rendre(),
    touche: avant => RitLecture.touche(avant),
    paliers: true,
  },
  {
    id: "mot",
    nom: "Mot et phrase du jour",
    desc: "En cursive, avec un défi adapté au niveau",
    rendre: () => Rituels.rendreMot(),
  },
  {
    id: "pb",
    nom: "Problèmes",
    desc: "Au moins dix problèmes par semaine : comprendre, modéliser, calculer, répondre",
    rendre: () => Probleme.rendre(),
    touche: avant => (avant ? Probleme.suivant() : Probleme.precedent()),
  },
];
/* (les méthodes de l'onglet Rituels sont dans rituels/problemes.js) */

export { RITUELS };

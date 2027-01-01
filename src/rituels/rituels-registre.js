/* Registre des onglets des rituels : l'identifiant, le nom, la description, le rendu et la touche des six rituels
   visibles, dans l'ordre de l'onglet Rituels.
   Couche : fonctions (rituels/).
   Données : rien lu ni écrit : une liste de rituels, chacun avec ses fonctions de rendu (« ajuster » : redessiner quand la largeur de l'écran change).
   Accroches : inscrit auprès de l'onglet (Rituels.inscrire, inscrireArret, inscrireOubli) les onglets, l'organisation,
     la progression, l'arrêt des minuteurs et l'oubli des tirages ; auprès des problèmes (Probleme.inscrire) leur
     tirage et leur manipulation : le seul module qui les connaît tous, sans qu'aucun ne l'importe.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js pour que le socle des rituels n'ait plus à connaître chacun d'eux :
     le registre est le seul endroit qui les nomme tous. Avant, la liste était écrite ici dans l'ordre d'origine
     (avec « Date du jour » et « Fluence calcul »), puis fleur-des-nombres.js y insérait la fleur et organisation.js retirait
     la date, la fluence et la fleur (reprises par les autres rituels) et renommait le nombre du jour, en se chargeant. Ces
     ajustements faits par d'autres modules obligeaient à charger le registre avant eux, au milieu de la boucle des rituels,
     ce qu'esbuild ne garantit pas : la liste finale est maintenant écrite ici, telle qu'ils la laissaient.
     Hors de toute boucle : il importe l'onglet et les rituels, et personne parmi eux ne l'importe, sauf les séances
     (seances.js, qui en lisent la liste). */
import { RitCartes } from "./cartes-des-rituels.js";
import { RitFleur } from "./fleur-des-nombres.js";
import { Rituels } from "./onglet-rituels.js";
import { RitOrganisation } from "./organisation.js";
import { PbManip } from "./problemes-manipuler.js";
import { Probleme } from "./problemes.js";
import { RitProblemes } from "./progression-problemes.js";
import { RitProgression } from "./progression.js";
import { RitCalcul } from "./rituel-calcul.js";
import { RitLecture } from "./rituel-lecture.js";
import { RitNombre } from "./rituel-nombre.js";

/* ---------- registre, onglets, engrenage ---------- */
/** Le registre des onglets des rituels : identifiant, nom, description, rendu et touche de chacun, dans l'ordre de l'onglet.
 *  @type {import("./onglet-rituels.js").DefinitionDeRituel[]} */
const RITUELS = [
  {
    id: "calcul",
    nom: "Calcul mental",
    desc: "Calcul réfléchi et fluence : choisir un objectif et un format",
    rendre: () => RitCalcul.rendre(),
    touche: (/** @type {boolean} */ avant) => RitCartes.touche(avant),
    paliers: true,
  },
  {
    id: "flash",
    nom: "Flash Maths",
    desc: "Reconnaissance de quantités et représentations, surtout en GS/CP ; à activer selon les objectifs",
    rendre: () => Rituels.rendreFlash(),
    touche: (/** @type {boolean} */ avant) => (avant ? Rituels.touche() : null),
    ajuster: () => Rituels.afficherCarte(), // les boîtes de dix sont mesurées sur la carte
  },
  {
    id: "nombre",
    nom: "Explorer un nombre",
    desc: "Un même nombre à explorer en cartes ou en fleur",
    rendre: () => RitNombre.rendre(),
    touche: (/** @type {boolean} */ avant) =>
      RitOrganisation.vueNombre() === "fleur" ? RitFleur.touche(avant) : RitCartes.touche(avant),
    paliers: true,
  },
  {
    id: "lecture",
    nom: "Lecture flash",
    desc: "Mots outils, mots invariables, mots irréguliers affichés un instant",
    rendre: () => RitLecture.rendre(),
    touche: (/** @type {boolean} */ avant) => RitLecture.touche(avant),
    paliers: true,
  },
  {
    id: "mot",
    nom: "Mot et phrase du jour",
    desc: "En cursive, avec un défi adapté au niveau",
    rendre: () => Rituels.rendreMot(),
    ajuster: () => Rituels.afficherMots(), // les lignes d'écriture ont la largeur de leur carte
  },
  {
    id: "pb",
    nom: "Problèmes",
    desc: "Au moins dix problèmes par semaine : comprendre, modéliser, calculer, répondre",
    rendre: () => Probleme.rendre(),
    touche: (/** @type {boolean} */ avant) => (avant ? Probleme.suivant() : Probleme.precedent()),
  },
];

/* ---------- branchements : ce que l'onglet, la progression et les problèmes appellent sans l'importer ---------- */
Rituels.inscrire("onglets", RITUELS);
Rituels.inscrire("organisation", RitOrganisation);
Rituels.inscrire("progression", RitProgression);
Rituels.inscrireArret(() => clearInterval(RitCartes.minut));
Rituels.inscrireArret(() => clearTimeout(RitLecture.minut));
Rituels.inscrireOubli("nombre", () => RitNombre.retablir({ n: null }));
Rituels.inscrireOubli("probleme", () => Probleme.retablir({ problemeCourant: null }));
Rituels.inscrireOubli("phaseDuProbleme", () => Probleme.retablir({ phase: 0 }));
Probleme.inscrire("tirage", RitProblemes);
Probleme.inscrire("manipulation", PbManip);

export { RITUELS };

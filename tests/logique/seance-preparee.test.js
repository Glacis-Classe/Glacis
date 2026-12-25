// couvre: journee/seance-preparee.js
// couvre: preparer/fiches-accueil.js
/* La séance d'une activité : écrite dans le cahier journal, ou dans une fiche de préparation dont les phases deviennent les
   étapes. Des séances fictives de CP. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { etapesPlacees, vueAvecSaVariante } from "../../src/journee/presence-enseignant.js";
import {
  aDesPhases,
  contenuPrepare,
  differenciationDeLActivite,
  estPreparee,
  FichesLiees,
  materielDeLActivite,
  sansSeance,
  seanceDeLActivite,
  texteDeLaSeance,
} from "../../src/journee/seance-preparee.js";
// les fiches s'inscrivent auprès de la journée au chargement de ce module
import "../../src/preparer/fiches-accueil.js";

const FICHE = {
  id: "f1",
  titre: "Compléments à 10",
  objectif: "Compléter à 10.",
  materiel: "Jetons",
  aide: "Une boîte de dix.",
  plus: "",
  modifie: 7,
  phases: [
    { id: "a", nom: "Découverte", modalite: "Collectif", duree: 10, role: "Montrer.", consigne: "Regarde" },
    { id: "b", nom: "", modalite: "Autonomie", duree: "", role: "", consigne: "" },
  ],
};
/** Les fiches du dossier de la classe. @param {object[]} fiches */
const poserLesFiches = fiches => Store.retablir({ dir: null, connus: {}, memoire: { fiches: { fiches } } });

const CRENEAU = {
  titre: "Maths",
  type: "maths",
  debut: "10:30",
  fin: "11:00",
  contenu: "Objectif : dénombrer.\nPrévoir la salle.\n1. Rappel (5 min)\n2. Fichier (10 min)\n3. Bilan",
  detail: "Nombres jusqu'à 59",
};
const AVEC_FICHE = { ...CRENEAU, ressources: [{ type: "fiche", id: "f1" }] };

bloc("sans fiche : la séance du cahier journal, son matériel et sa différenciation", () => {
  poserLesFiches([FICHE]);
  const activite = { ...CRENEAU, materiel: "Ardoises", diff: "Avec l'AESH" };
  egal(seanceDeLActivite(activite).etapes.length, 3);
  egal(seanceDeLActivite(activite).objectif, "dénombrer.");
  egal([materielDeLActivite(activite), differenciationDeLActivite(activite)], ["Ardoises", ["Avec l'AESH"]]);
  vrai(estPreparee(activite) && !aDesPhases(activite));
  // la fiche n'existe plus : son lien ne compte pas
  egal(FichesLiees.lire({ ressources: [{ type: "fiche", id: "perdue" }] }), null);
});

bloc(
  "avec une fiche : ses phases sont les étapes, l'objectif n'est dit qu'une fois, le reste du texte est gardé",
  () => {
    poserLesFiches([FICHE]);
    const { objectif, avant, etapes, apres } = seanceDeLActivite(AVEC_FICHE);
    egal([objectif, avant, apres], ["Compléter à 10.", ["Prévoir la salle."], []]);
    egal(etapes, [
      { titre: "Découverte", detail: "Montrer.", minutes: 10, modalite: "Collectif", consigne: "Regarde" },
      { titre: "Phase 2", detail: "", minutes: 0, modalite: "Autonomie", consigne: "", avec: false },
    ]);
    egal(materielDeLActivite(AVEC_FICHE), "Jetons");
    egal(materielDeLActivite({ ...AVEC_FICHE, materiel: "Dés" }), "Dés", "celui de l'activité passe avant");
    egal(differenciationDeLActivite(AVEC_FICHE), ["Pour aider : Une boîte de dix."]);
    egal(FichesLiees.lire(AVEC_FICHE)?.version, 7, "la carte sait quand la fiche a changé");
  }
);

bloc("une fiche sans phases garde les étapes du cahier journal", () => {
  poserLesFiches([{ ...FICHE, phases: [], objectif: "" }]);
  egal(seanceDeLActivite(AVEC_FICHE).etapes.length, 3);
  egal(seanceDeLActivite(AVEC_FICHE).objectif, "dénombrer.");
  vrai(!aDesPhases(AVEC_FICHE));
});

bloc("où lire le texte : la description de l'emploi du temps seulement quand rien n'est préparé", () => {
  poserLesFiches([FICHE]);
  const sansTexte = { ...CRENEAU, contenu: "" };
  egal(texteDeLaSeance(CRENEAU), CRENEAU.contenu);
  egal(texteDeLaSeance(sansTexte), "Nombres jusqu'à 59");
  egal(texteDeLaSeance({ ...AVEC_FICHE, contenu: "" }), "");
  vrai(!estPreparee(sansTexte));
});

bloc(
  "les phases à leur place dans le temps ; un niveau qui a son propre travail ne suit pas la fiche de la classe",
  () => {
    poserLesFiches([FICHE]);
    const creneau = {
      ...AVEC_FICHE,
      enseignant: { CP: [{ avec: true }] },
      variantesParNiveau: { CE1: { contenu: "1. Lire (5 min)" } },
    };
    egal(
      etapesPlacees(creneau, "CP").map(({ commence, finit, avec }) => [commence, finit, avec]),
      [
        [0, 10, true],
        [10, 30, false],
      ]
    );
    egal(
      etapesPlacees(vueAvecSaVariante(creneau, "CE1"), "CE1").map(({ titre }) => titre),
      ["Lire"]
    );
    egal(etapesPlacees(sansSeance(creneau), "CP"), [], "l'emploi du temps ne montre pas les phases");
  }
);

bloc("les rapports disent ce qui était prévu : le cahier journal d'abord, sinon l'objectif de la fiche liée", () => {
  poserLesFiches([FICHE]);
  egal(contenuPrepare({ ...AVEC_FICHE, contenu: "" }), "Compléter à 10.");
  egal(contenuPrepare(AVEC_FICHE), CRENEAU.contenu);
  egal(contenuPrepare({ ...CRENEAU, contenu: "" }), "");
});

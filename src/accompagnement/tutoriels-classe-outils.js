/* Tutoriels de l'assistant, catalogue : les outils de Préparer et les fiches de préparation.
   Couche : haut (accompagnement/). Emploie assistant-tutoriels.js (AjouterTutoriel), tutoriels-accueil.js (tutoPanneau…) et Préparer.
   Données : aucune lue au chargement : chaque tutoriel est une liste d'étapes (repère, titre, texte, geste, préparation),
     ajoutée au catalogue dans sa partie, à la place que lui donne PARTIES_DU_CATALOGUE.
   Accroches : aucune.
   Pourquoi ainsi : suite du module voisin, à part pour garder chaque fichier sous les 400 lignes de code ; sa partie
   du catalogue suit celle du module d'origine dans la liste, sans dépendre de l'ordre de chargement. */

import { AjouterTutoriel } from "./assistant-tutoriels.js";
import { tutoPrep } from "./tutoriels-accueil.js";
import { vue } from "../coeur/vues.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";

AjouterTutoriel.classeOutils(
  "resultats",
  "Comprendre la saisie des résultats",
  "Compétences, statuts et bilans dans l’espace protégé.",
  "classe",
  "eleves",
  ["res", "classe-privee"],
  () => {
    if (vue !== "res") return Resultats.ouvrir();
  },
  [
    [
      "@resultats.barre",
      "Choisir la vue de suivi",
      "La barre propose trois écrans : « Saisie », « Appréciations » et « Bilan ». Le rouage règle la notation ; «" +
        " Excel » relie un classeur. Évitez de projeter des résultats individuels devant la classe.",
    ],
    [
      "#resultatsZoneDeTravail",
      "Renseigner une compétence",
      "Les compétences s’ajoutent par « Depuis le programme » (attendus officiels) ou « Compétence libre » ; elles" +
        " forment les colonnes de la grille. Un clic dans une case note A, PA, NA, D ou Abs, selon les" +
        " réglages. Le tutoriel n’ajoute ni ne note rien.",
      null,
      () => {
        if (Resultats.vue !== "saisie") {
          Resultats.choisirVue("saisie");
          Resultats.rendre();
        }
      },
    ],
    [
      "#resultatsSousOnglets",
      "Lire un bilan avec prudence",
      "L’écran « Bilan » résume ce qui est saisi : « La classe », « Un élève » ou « Par compétence », qui distingue" +
        " aussi les non évalués. Une case vide n’est pas un échec : vérifiez les données avant de former des" +
        " groupes de besoin. Le tutoriel ne saisit rien.",
      null,
      () => {
        if (Resultats.vue !== "bilan") {
          Resultats.choisirVue("bilan");
          Resultats.rendre();
        }
      },
    ],
  ],
  true
);

/* ---------- audit de l'assistant (12 novembre 2026) : les écrans qui n'avaient pas de tutoriel ---------- */
/* outils de Préparer : même trame (réglages à gauche, aperçu A4, impression) ; contexte « preparer:<outil> » */
const tutoPrepOutil = (/** @type {string} */ k) => () => {
  if (vue !== "prep" || Preparer.outil !== k) Preparer.ouvrir(k);
};
/** Déclare un tutoriel d'un outil de Préparer : l'outil s'ouvre, puis les étapes s'enchaînent. */
const tutoOutilPrep = (
  /** @type {string} */ k,
  /** @type {string} */ id,
  /** @type {string} */ nom,
  /** @type {string} */ description,
  /** @type {string} */ icone,
  /** @type {import("./assistant-tutoriels.js").LigneDeTutoriel[]} */ lignes
) =>
  AjouterTutoriel.classeOutils(
    id,
    nom,
    description,
    "preparer",
    icone,
    ["preparer:" + k, "classe-privee"],
    tutoPrepOutil(k),
    lignes
  );
tutoOutilPrep(
  "ecriture",
  "prep-ecriture",
  "Imprimer des modèles d’écriture",
  "Lignage du cahier, police, lignes à repasser, bandes à coller.",
  "crayon",
  [
    [
      "#modelesEcritureFormulaire",
      "Régler le cahier et l’écriture",
      "« 1. Le cahier » choisit le lignage (Seyès de 2 à 4 mm) et ses couleurs ; « 2. L'écriture », la police : au" +
        " CP, la cursive garde ses majuscules en bâtons. Ce sont les réglages du tableau avec lignages, pour que" +
        " le modèle ressemble au cahier des élèves.",
    ],
    [
      "#modelesEcritureFormulaire",
      "Écrire les lignes",
      "Dans « 3. Les lignes du modèle », tapez le texte de chaque ligne. « 1re ligne en gris partout » recopie la" +
        " première en gris sur les autres, à repasser ; « Vider le reste » ne garde que la première. « 4. La page A4 »" +
        " règle l’orientation et le nombre de colonnes. Le tutoriel n’écrit rien.",
    ],
    [
      "#modelesEcritureZone",
      "Relire la page",
      "L’aperçu montre la page telle qu’elle sortira de l’imprimante, à l’échelle du cahier : des bandes à découper et à coller. Il suit chaque réglage.",
    ],
    [
      "#meImp",
      "Imprimer",
      "« Imprimer » ouvre l’impression, sur papier ou en PDF. Les réglages sont gardés pour la prochaine fois ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "graphisme",
  "prep-graphisme",
  "Préparer une fiche de graphisme",
  "Frises à repasser ou à continuer, sur un vrai lignage.",
  "graphisme",
  [
    [
      "#graphismeFormulaire",
      "Choisir le lignage et les frises",
      "« 1. Le lignage et la feuille » choisit la réglure (Seyès, petits carreaux, lignes de maternelle) et le format" +
        " : fiche A4 ou bandes à coller dans le cahier. « 2. Les frises » règle chaque frise (motif, hauteur, à" +
        " repasser ou à continuer) ; « + Ajouter une frise » en ajoute une.",
    ],
    [
      "#graphismeZone",
      "Relire la fiche",
      "L’aperçu suit chaque réglage. Le dé « Frises au hasard » remplace les frises par une série tirée au hasard, pour varier d’un jour à l’autre : le tutoriel ne tire rien.",
    ],
    [
      "#grImp",
      "Imprimer",
      "« Imprimer » ouvre l’impression de la fiche, sur papier ou en PDF. Les réglages sont gardés ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "conjugaison",
  "prep-conjugaison",
  "Composer une fiche de conjugaison",
  "Verbes, temps, personnes, exercices et corrigé.",
  "conjug",
  [
    [
      "#conjugaisonFormulaire",
      "Choisir verbes, temps et personnes",
      "« 1. Les verbes » : cochez les verbes, ou partez de « Sélection CP » ou de « Verbes du cycle 2 ». « 2. Les" +
        " temps » et « 3. Les personnes et les phrases » limitent la fiche à ce qui a été étudié.",
    ],
    [
      "#conjugaisonFormulaire",
      "Doser les exercices",
      "« 4. Les exercices » fixe le nombre de questions de chaque sorte avec − et + : compléter une phrase, remplir" +
        " un tableau, récrire une phrase, retrouver l’infinitif. À zéro, l’exercice disparaît de la fiche.",
    ],
    [
      "#conjugaisonZone",
      "Relire la fiche et son corrigé",
      "L’œil « Voir le corrigé » montre les réponses dans l’aperçu ; le dé « Nouveau tirage » change les phrases en gardant vos réglages. Le tutoriel ne tire rien.",
    ],
    [
      "#cgImp",
      "Imprimer",
      "« Imprimer la fiche » ouvre l’impression de la fiche ; dans le petit groupe du corrigé, l’imprimante imprime" +
        " le corrigé ; chaque icône PDF enregistre le document correspondant. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "horloges",
  "prep-horloges",
  "Préparer une fiche d’horloges",
  "Lire l’heure ou placer les aiguilles, avec le corrigé.",
  "horlogeP",
  [
    [
      "#horlogesFormulaire",
      "Choisir l’exercice",
      "« 1. L'exercice » : lire l’heure ou placer les aiguilles, et les minutes travaillées, de « Heures pleines » à" +
        " « Toutes les minutes ». « 2. Les horloges » règle leur nombre, la couleur des aiguilles et les chiffres du" +
        " cadran ; « Noir pour les deux » est plus lisible en photocopie.",
    ],
    [
      "#horlogesZone",
      "Relire la fiche",
      "L’œil « Voir le corrigé » montre les réponses dans l’aperçu ; le dé « Nouveau tirage » propose d’autres heures avec les mêmes réglages. Le tutoriel ne tire rien.",
    ],
    [
      "#hgImp",
      "Imprimer",
      "« Imprimer la fiche » ouvre l’impression de la fiche ; dans le petit groupe du corrigé, l’imprimante imprime" +
        " le corrigé ; chaque icône PDF enregistre le document correspondant. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "cartes",
  "prep-cartes",
  "Préparer une carte de géographie",
  "France, Europe, monde : légendée, muette ou à étiquettes.",
  "carteGeo",
  [
    [
      "#cartesFormulaire",
      "Choisir le fond et ce qu’on voit",
      "« 1. Le fond de carte » : la France (régions ou départements), l’Europe, le monde ou un continent. « 2. Ce" +
        " qu'on voit » allume les couches (relief, fleuves, villes, mers) ; pour chacune," +
        " « nommer » écrit les noms sur la carte.",
    ],
    [
      "#cartesFormulaire",
      "Choisir l’exercice et la feuille",
      "« 3. L'exercice » : une carte « Légendée », « Muette » ou « À étiquettes » à découper. « 4. La feuille » règle le format, la couleur ou le noir et blanc, le titre et la ligne du prénom.",
    ],
    [
      "#cartesZone",
      "Relire la carte",
      "L’aperçu montre la page des élèves ; « Voir le corrigé » affiche la carte complétée.",
    ],
    [
      "#caImp",
      "Imprimer",
      "« Imprimer » donne la carte des élèves, l’imprimante du groupe du corrigé la vôtre ; chaque icône PDF les enregistre. Le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "compteurs",
  "prep-compteurs",
  "Fabriquer un compteur de réussite",
  "Jauges à colorier avec des paliers : affiche ou vignettes.",
  "jauge",
  [
    [
      "#compteursFormulaire",
      "Choisir la jauge",
      "« 1. La jauge » : barre, thermomètre, crayon, chemin, escalier, fleur ou gommettes, et le nombre de crans (un" +
        " cran = une réussite). Deux réglages tout prêts pour la maternelle : « Chemin de 10 à colorier, 2 par page »" +
        " et « Gommettes : 12 cases, 4 par page ».",
    ],
    [
      "#compteursFormulaire",
      "Fixer les paliers et la page",
      "« 2. Les paliers de réussite » découpe la jauge en couleurs : « 4 quarts » et « Bronze · Argent · Or » posent" +
        " des paliers tout faits, « + Palier » en ajoute un. « 3. La page » choisit" +
        " une affiche ou des vignettes à découper.",
    ],
    [
      "#cptImp",
      "Relire et imprimer",
      "L’aperçu suit chaque réglage. « Imprimer » ouvre l’impression, sur papier ou en PDF ; le tutoriel n’imprime rien.",
    ],
  ]
);
tutoOutilPrep(
  "plan",
  "prep-plan",
  "Faire le plan de classe",
  "La salle à l’échelle, les élèves, les règles de placement.",
  "planClasse",
  [
    [
      "#planClasseFormulaire",
      "Dessiner la salle",
      "« La salle » : largeur et profondeur en mètres, puis une disposition toute faite (rangées, îlots, en U…) ou" +
        " des meubles ajoutés un à un : « + Table double », « + Bureau »… Tout est enregistré au fur et à mesure.",
    ],
    [
      "#planClasseZone",
      "Placer les élèves",
      "Dans le plan, faites glisser un meuble pour le déplacer et un prénom vers une place. « Placement automatique »" +
        " remplit les places en suivant les règles ; « Vider les places » libère tout. Le tutoriel ne déplace rien.",
    ],
    [
      "#planClasseFormulaire",
      "Écrire les règles",
      "« Les règles » : séparer deux élèves, en mettre deux ensemble (tutorat), un élève seul à sa table, dans une" +
        " zone ou à une place fixe. Chaque règle est « Obligatoire » ou « Souhaitée » ; « Ajouter »" +
        " l’enregistre. Le tutoriel n’en ajoute aucune.",
    ],
    [
      "#plImp",
      "Imprimer et partager",
      "« Imprimer le plan » donne la feuille, « Image (PNG) » une image et « Étiquettes prénoms » les étiquettes des" +
        " tables. « Fichier du plan » sert à le rouvrir sur un autre ordinateur. Le plan porte les prénoms :" +
        " il ne se projette pas devant la classe.",
    ],
  ]
);
tutoOutilPrep(
  "structure",
  "prep-structure",
  "Préparer la structure de l’école",
  "Effectifs par niveau, répartitions, scénarios à comparer.",
  "groupe",
  [
    [
      "#structureNiveauAjout",
      "Saisir les effectifs",
      "Dans « Effectifs par niveau », tapez le nombre d’élèves de chaque niveau ; « + Niveau » en ajoute un. Les colonnes « Réparti » et « Reste » se calculent seules.",
    ],
    [
      "#structureAjouterClasse",
      "Composer les classes",
      "« Ajouter une classe » crée une classe à remplir niveau par niveau ; « Propositions automatiques » laisse" +
        " Glacis proposer des répartitions à comparer. « Alerte au-delà de » signale les classes" +
        " trop chargées. Le tutoriel n’ajoute rien.",
    ],
    [
      "#seImp",
      "Comparer et imprimer",
      "En haut, l’icône « Nouveau scénario vide » crée un scénario vide et l’icône « Copier ce scénario » copie" +
        " celui-ci, pour comparer deux organisations. « Imprimer la structure » donne le" +
        " tableau à présenter en conseil des maîtres.",
    ],
  ]
);
AjouterTutoriel.classeOutils(
  "prep-fiches",
  "Écrire une fiche de préparation",
  "Objectif, matériel, phases et consignes d’une séance.",
  "preparer",
  "fichePrep",
  ["preparer", "classe-privee"],
  tutoPrep("fiches"),
  [
    [
      "#preparerOnglets",
      "Ouvrir les fiches",
      "« Fiches de préparation », à côté de « Le jour », « La semaine » et « Emploi du temps », garde une fiche par séance : son objectif, le matériel, les phases et les consignes.",
    ],
    [
      "#nouvelleFichePreparation",
      "Créer une fiche",
      "« Nouvelle fiche » ouvre l’éditeur : titre, matière, objectif, matériel, puis les phases avec leur durée, ce" +
        " que vous faites et la consigne des élèves. L’aperçu de la page se tient à" +
        " droite. Le tutoriel ne crée aucune fiche.",
    ],
    [
      "#preparerZoneDeTravail",
      "Lier, projeter, imprimer",
      "Une fiche se lie à une activité depuis la fiche elle-même ou depuis l’activité. Elle s’affiche alors sur" +
        " l’Accueil, phase par phase, dans le widget de l’activité en cours : le numéro d’une phase la coche. Sa consigne se montre en" +
        " grand. Depuis la fiche ouverte, on l’imprime ou on l’enregistre en PDF.",
    ],
  ]
);

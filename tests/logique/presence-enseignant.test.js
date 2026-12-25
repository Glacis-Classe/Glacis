// couvre: journee/presence-enseignant.js journee/lecture-seance.js
/* Avec l'enseignant ou en autonomie : les moments d'un créneau par niveau, ce que devient chaque étape, où est l'enseignant
   minute par minute, et ce que l'étape écrit d'elle-même. Un créneau fictif de lecture, de 9 h à 9 h 40, en CP-CE1. */
import "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { avecQuiDansLEtape, lireSeance } from "../../src/journee/lecture-seance.js";
import {
  avecLEnseignantA,
  etapesPlacees,
  momentsDuNiveau,
  passagesDeLEnseignant,
  phraseDesPassages,
  presenceDifferente,
} from "../../src/journee/presence-enseignant.js";
import { ajouterUnRelais, basculerLeMoment, deplacerLeRelais } from "../../src/journee/reglages-de-la-presence.js";

const RELAIS = {
  CP: [{ avec: true, jusqua: 20 }, { avec: false }],
  CE1: [{ avec: false, jusqua: 20 }, { avec: true }],
};
/** Un créneau de lecture. @param {object} [reste] */
const lecture = reste => ({ titre: "Lecture", type: "francais", debut: "09:00", fin: "09:40", ...reste });
const SEANCE = "1. Rappel (5 min) · 2. Découverte (15 min) : écouter · 3. Manuel (12 min) · 4. Étiquettes (8 min)";

bloc("les moments d'un niveau : le dernier va jusqu'au bout, même si la durée change", () => {
  egal(momentsDuNiveau(lecture({ enseignant: RELAIS }), "CP"), [
    { commence: 0, finit: 20, avec: true },
    { commence: 20, finit: 40, avec: false },
  ]);
  egal(momentsDuNiveau(lecture({ enseignant: RELAIS, fin: "10:00" }), "CP")[1], {
    commence: 20,
    finit: 60,
    avec: false,
  });
  egal(
    momentsDuNiveau(lecture({ enseignant: RELAIS, fin: "09:15" }), "CP"),
    [{ commence: 0, finit: 15, avec: true }],
    "raccourci avant le relais"
  );
  egal(momentsDuNiveau(lecture(), "CP"), [], "rien de réglé");
});

bloc("un ancien fichier Excel ne dit qu'une chose pour tout le créneau", () => {
  const avec = (qui, niveau) => momentsDuNiveau(lecture({ avec: qui }), niveau).map(moment => moment.avec);
  egal(
    [avec("tous", "CP"), avec("tous", "CE1"), avec("CP", "CP"), avec("CP", "CE1")],
    [[true], [true], [true], [false]]
  );
  egal(
    [lecture({ avec: "tous" }), lecture({ avec: "CP" }), lecture({ enseignant: RELAIS }), lecture()].map(creneau =>
      presenceDifferente(creneau, ["CP", "CE1"])
    ),
    [false, true, true, false]
  );
});

bloc("régler les moments : basculer, ajouter un relais, le déplacer de cinq en cinq minutes", () => {
  const moments = momentsDuNiveau(lecture({ enseignant: RELAIS }), "CP");
  egal(basculerLeMoment(moments, 1), [{ avec: true }], "deux moments semblables n'en font qu'un");
  const entier = momentsDuNiveau(lecture({ enseignant: { CP: [{ avec: true }] } }), "CP");
  egal(ajouterUnRelais(entier), [{ avec: true, jusqua: 20 }, { avec: false }]);
  egal(ajouterUnRelais(moments), [{ avec: true, jusqua: 10 }, { avec: false }], "le premier des plus longs est coupé");
  egal(deplacerLeRelais(moments, 0, 27), [{ avec: true, jusqua: 25 }, { avec: false }]);
  egal(deplacerLeRelais(moments, 0, 90)[0].jusqua, 35, "jamais plus loin que le moment suivant");
  egal(deplacerLeRelais(moments, 0, -5)[0].jusqua, 5);
  const court = momentsDuNiveau({ debut: "09:00", fin: "09:05", enseignant: { CP: [{ avec: true }] } }, "CP");
  egal(ajouterUnRelais(court), [{ avec: true }], "trop court pour un relais");
});

bloc("une étape suit l'emploi du temps, sauf si elle dit autre chose ; ce qu'on change en classe passe devant", () => {
  // chaque étape des CP : quand elle commence, quand elle finit, avec l'enseignant ou non
  const etapes = (contenu, changees) =>
    etapesPlacees(lecture({ contenu, enseignant: RELAIS }), "CP", changees).map(({ commence, finit, avec }) => [
      commence,
      finit,
      avec,
    ]);
  egal(etapes(SEANCE), [
    [0, 5, true],
    [5, 20, true],
    [20, 32, false],
    [32, 40, false],
  ]);
  const ecrite = avecQuiDansLEtape(SEANCE, 3, true);
  vrai(ecrite.endsWith("4. Étiquettes (8 min, avec l'enseignant)"), ecrite);
  egal(
    etapes(ecrite).map(([, , avec]) => avec),
    [true, true, false, true]
  );
  egal(
    etapes(ecrite, { 3: false, 0: false }).map(([, , avec]) => avec),
    [false, true, false, false]
  );
  egal(
    etapes("1. Lire · 2. Écrire (10 min) · 3. Dire").map(([commence, finit]) => [commence, finit]),
    [
      [0, 15],
      [15, 25],
      [25, 40],
    ],
    "sans durée, elles se partagent le temps qui reste"
  );
});

bloc("où est l'enseignant : les passages et leur phrase", () => {
  // une heure ne se coupe pas au bout d'une ligne : ses espaces sont insécables
  const phrase = plan =>
    phraseDesPassages(passagesDeLEnseignant(plan, ["CP", "CE1"], lecture())).replaceAll("9\u00a0h\u00a0", "9 h ");
  egal(phrase([lecture({ enseignant: RELAIS })]), "L'enseignant est avec les CP jusqu'à 9 h 20, puis les CE1.");
  egal(phrase([lecture()]), "", "rien de réglé : rien à dire");
  const deuxActivites = [
    lecture({ niveau: "CP", enseignant: { CP: RELAIS.CP } }),
    lecture({ titre: "Exercices", niveau: "CE1", fin: "09:30", enseignant: { CE1: [{ avec: false }] } }),
    lecture({ titre: "Dictée", niveau: "CE1", debut: "09:30", enseignant: { CE1: [{ avec: true }] } }),
  ];
  egal(
    phrase(deuxActivites),
    "L'enseignant est avec les CP jusqu'à 9 h 20, puis personne en particulier jusqu'à 9 h 30, puis les CE1."
  );
  const ensemble = [lecture({ enseignant: { ...RELAIS, CE1: [{ avec: true }] } })];
  egal(phrase(ensemble), "L'enseignant est avec les CP et les CE1 jusqu'à 9 h 20, puis les CE1.");
  const parEtapes = [lecture({ enseignant: { CP: RELAIS.CP }, contenu: avecQuiDansLEtape(SEANCE, 3, true) })];
  egal(
    passagesDeLEnseignant(parEtapes, ["CP"], lecture()).map(({ niveaux, commence, finit }) => [
      niveaux.length,
      finit - commence,
    ]),
    [
      [1, 20],
      [0, 12],
      [1, 8],
    ],
    "les étapes disent où il est"
  );
});

bloc("la parenthèse d'une étape : écrite, relue, retirée, sans toucher au reste", () => {
  const seance =
    "Objectif : lire. · 1. Rappel (5 min) : phrases (deux par deux). · 2. Écoute (env. 15 min.) · 3. Étiquettes : coller\n4) Bilan";
  const ecrite = [true, false, true, false].reduce((texte, avec, rang) => avecQuiDansLEtape(texte, rang, avec), seance);
  egal(
    lireSeance(ecrite).etapes.map(({ titre, minutes, avec }) => [titre, minutes, avec]),
    [
      ["Rappel", 5, true],
      ["Écoute", 15, false],
      ["Étiquettes", 0, true],
      ["Bilan", 0, false],
    ]
  );
  egal(
    [0, 1, 2, 3].reduce((texte, rang) => avecQuiDansLEtape(texte, rang, undefined), ecrite),
    seance
  );
  egal(avecQuiDansLEtape(seance, 7, true), seance, "une étape qui n'existe pas");
  egal(
    lireSeance(
      "1. Jeu (autonomie, 10 min) : à deux · 2. Tri (10 min, par deux) · 3. Oral (avec la maîtresse)"
    ).etapes.map(({ titre, minutes, avec }) => [titre, minutes, avec]),
    [
      ["Jeu", 10, false],
      ["Tri (10 min, par deux)", 0, undefined],
      ["Oral", 0, true],
    ],
    "une parenthèse qui dit autre chose reste dans le titre"
  );
});

bloc("à une minute donnée", () => {
  const moments = momentsDuNiveau(lecture({ enseignant: RELAIS }), "CE1");
  egal(
    [0, 19, 20, 39, 55].map(minute => avecLEnseignantA(moments, minute)),
    [false, false, true, true, true]
  );
  egal(avecLEnseignantA([], 5), undefined);
});

// couvre: journee/presence-en-texte.js journee/completer-cahier-journal.js journee/edt-excel-feuilles.js
// couvre: journee/reglages-de-la-presence.js
/* « CP jusqu'à 9 h 20, puis CE1 » : ce qu'Excel et le cahier journal Word écrivent et relisent, avec les variantes que l'on tape
   à la main ; et ce qu'un jour préparé garde pour lui. Un créneau fictif de lecture, de 9 h à 9 h 40. */
import { Store } from "./dossier-en-memoire.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { completerLesHoraires, lireLesPresences } from "../../src/journee/completer-cahier-journal.js";
import { EdtXlsx } from "../../src/journee/edt-excel.js";
import {
  avecPourToutLeCreneau,
  choixDePresence,
  partagerLesPresences,
  presenceDuTexte,
  presenceEnTexte,
} from "../../src/journee/presence-en-texte.js";
import {
  avecLaPresencePrevue,
  momentsDUnePartie,
  momentsEnFace,
  momentsReunis,
  sansLaPresencePrevue,
} from "../../src/journee/reglages-de-la-presence.js";

const DEUX = ["CP", "CE1"],
  TROIS = ["CP", "CE1", "CE2"],
  AVEC = [{ avec: true }],
  SEUL = [{ avec: false }],
  RELAIS = {
    CP: [{ avec: true, jusqua: 20 }, { avec: false }],
    CE1: [{ avec: false, jusqua: 20 }, { avec: true }],
  };
/** Un créneau de lecture. @param {object} [reste] */
const lecture = reste => ({ titre: "Lecture", type: "francais", debut: "09:00", fin: "09:40", ...reste });
/** Une classe à ces niveaux, sans emploi du temps. @param {string[]} niveaux */
function classe(niveaux) {
  Store.retablir({
    dir: null,
    connus: {},
    memoire: {
      cal: structuredClone(CAL_DEFAUT),
      prefs: {},
      eleves: { liste: ["Alice"], niveaux },
      edt: { jours: {} },
      fiches: { fiches: [] },
    },
  });
}

bloc("écrire : les relais, tous, l'autonomie, dans les mots de la classe", () => {
  const texte = (enseignant, niveaux = DEUX, reste = {}) => presenceEnTexte(lecture({ enseignant, ...reste }), niveaux);
  egal(texte(RELAIS), "CP jusqu'à 9 h 20, puis CE1");
  egal(texte({ CP: AVEC, CE1: AVEC }), "les deux");
  egal(texte({ CP: SEUL, CE1: SEUL }), "autonomie");
  egal(texte({ CP: AVEC, CE1: AVEC, CE2: SEUL }, TROIS), "CP et CE1");
  egal(texte({ CP: AVEC, CE1: AVEC, CE2: AVEC }, TROIS), "tous");
  egal(texte({ CP: RELAIS.CP }, ["CP"]), "enseignant jusqu'à 9 h 20, puis autonomie", "une classe à un niveau");
  egal(texte(RELAIS, DEUX, { niveau: "CE1" }), "autonomie jusqu'à 9 h 20, puis CE1", "l'activité d'un seul niveau");
  egal(texte(undefined), "", "rien de réglé");
  egal(texte(undefined, DEUX, { avec: "tous" }), "les deux", "un ancien fichier Excel");
  egal(texte(undefined, DEUX, { avec: "CE1" }), "CE1");
  const parEtapes = { contenu: "1. Lire (40 min, autonomie)", variantesParNiveau: { CE1: { titre: "Dictée" } } };
  egal(texte(RELAIS, DEUX, parEtapes), "CP jusqu'à 9 h 20, puis CE1", "les étapes ont leur propre écriture");
});

bloc("relire ce qui est écrit redonne le même réglage", () => {
  const cas = [
    [RELAIS, DEUX],
    [{ CP: AVEC, CE1: SEUL }, DEUX],
    [{ CP: SEUL, CE1: SEUL }, DEUX],
    [{ CP: RELAIS.CP, CE1: RELAIS.CE1, CE2: RELAIS.CP }, TROIS],
    [{ CP: RELAIS.CE1 }, ["CP"]],
  ];
  for (const [enseignant, niveaux] of cas)
    egal(
      presenceDuTexte(presenceEnTexte(lecture({ enseignant }), niveaux), lecture(), niveaux),
      enseignant,
      JSON.stringify(enseignant)
    );
});

bloc("lire ce qui est tapé à la main : heures, mots et oublis", () => {
  const lire = (texte, reste = {}, niveaux = DEUX) => presenceDuTexte(texte, lecture(reste), niveaux);
  for (const texte of ["cp jusqu'à 9h20 puis ce1", "CP jusqu’à 9:20, puis les CE1", "Avec les CP jusqu'à 9 h 20"])
    egal(lire(texte), RELAIS, texte);
  egal(lire("CP puis CE1"), RELAIS, "sans heure : le temps se partage");
  egal(lire("CP, puis CE1 jusqu'à 9 h 30, puis CP").CP, [
    { avec: true, jusqua: 15 },
    { avec: false, jusqua: 30 },
    { avec: true },
  ]);
  egal(lire("CP en autonomie", { niveau: "CP" }), { CP: SEUL });
  egal(lire("enseignant", { niveau: "CE1" }), { CE1: AVEC });
  egal(lire("toute la classe"), { CP: AVEC, CE1: AVEC });
});

bloc("ce qui n'est pas compris n'est jamais deviné", () => {
  const lire = texte => presenceDuTexte(texte, lecture(), DEUX);
  egal(
    ["à voir", "CP en autonomie", "CP jusqu'à 8 h 20, puis CE1", "CP jusqu'à 11 h, puis CE1"].map(lire),
    [null, null, null, null],
    "autre chose, un seul niveau en autonomie, une heure avant ou après l'activité"
  );
});

bloc("les réponses proposées, et celles des anciens fichiers", () => {
  egal([["CP"], DEUX, TROIS].map(choixDePresence), [
    ["enseignant", "autonomie"],
    ["CP", "CE1", "les deux", "autonomie"],
    ["CP", "CE1", "CE2", "tous", "autonomie"],
  ]);
  egal(["deux niveaux", "ce1", "zzz", "cp puis ce1"].map(avecPourToutLeCreneau), ["tous", "CE1", null, null]);
});

bloc("la ligne d'un niveau répond aussi pour l'autre, au même moment", () => {
  const plan = partagerLesPresences([
    lecture({ niveau: "CP", enseignant: RELAIS }),
    lecture({ niveau: "CE1", titre: "Dictée", debut: "09:10" }),
    lecture({ niveau: "CE1", titre: "Calcul", debut: "09:40", fin: "10:00" }),
  ]);
  egal(
    plan.map(({ enseignant }) => enseignant),
    [{ CP: RELAIS.CP }, { CE1: [{ avec: false, jusqua: 10 }, { avec: true }] }, undefined]
  );
});

bloc("Excel : la colonne se lit, une phrase obscure est signalée, une feuille sans la colonne ne change rien", () => {
  classe(DEUX);
  // une feuille d'une seule ligne, avec cette dernière colonne ; puis son rapprochement avec le réglage d'avant
  const analyser = (entete, avec) =>
      EdtXlsx.analyser({
        "Semaine type": [
          ["Jour", "Début", "Fin", "Activité", "Type", "Icône", entete],
          ["Jeudi", "9h", "9h40", "Lecture", "Français", "livre", avec],
        ],
      }),
    ancien = { jours: { jeudi: [lecture({ id: "a", icone: "livre", enseignant: { CP: RELAIS.CP } })] } },
    apres = analyse => EdtXlsx.rapprocher(analyse, structuredClone(ancien));
  const relais = analyser("Avec l'enseignant", "CP jusqu'à 9 h 15, puis CE1"),
    { e, diff } = apres(relais);
  egal(relais.alertes, []);
  egal(e.jours.jeudi[0].enseignant.CE1, [{ avec: false, jusqua: 15 }, { avec: true }]);
  egal(diff.jours[0].modifs[0].champs, ["avec"]);
  const obscur = analyser("Avec l'enseignant", "à voir");
  vrai(obscur.alertes[0].message.includes("« à voir »"), JSON.stringify(obscur.alertes));
  const memePhrase = apres(analyser("Avec l'enseignant", "CP jusqu'à 9 h 20, puis autonomie"));
  egal([memePhrase.e.jours.jeudi[0].enseignant, memePhrase.diff.vide], [{ CP: RELAIS.CP }, true], "rien de changé");
  const sansColonne = apres(analyser("Remarque", ""));
  egal([sansColonne.e.jours.jeudi[0].enseignant, sansColonne.diff.vide], [{ CP: RELAIS.CP }, true]);
  const videe = apres(analyser("Avec l'enseignant", ""));
  egal([videe.e.jours.jeudi[0].enseignant, videe.diff.vide], [undefined, false], "case vidée : plus de réglage");
});

bloc("Word : la colonne se lit une fois les horaires connus ; vide, l'activité suit l'emploi du temps", () => {
  classe(DEUX);
  const aCompleter = {
    jour: "2026-11-05",
    correspondances: [
      { lue: { ...lecture({ fin: "" }), horaire: "8 h 30", presence: "CP jusqu'à 9 h 20, puis CE1" } },
      { lue: { titre: "Calcul", debut: "09:40", fin: "10:00", presence: "" } },
      { lue: { titre: "Dictée", debut: "10:00", fin: "10:20", presence: "à voir" } },
      { lue: { titre: "Poésie", debut: "10:20", fin: "10:40" } },
    ],
    sansHoraires: false,
    remarques: [],
  };
  completerLesHoraires(aCompleter);
  lireLesPresences(aCompleter);
  const lignes = aCompleter.correspondances.map(({ lue }) => lue);
  egal(
    lignes.map(({ enseignant }) => enseignant),
    [RELAIS, {}, undefined, undefined]
  );
  vrai(
    lignes.every(ligne => !("presence" in ligne)),
    "le texte lu ne reste pas dans le jour"
  );
  egal(
    aCompleter.remarques.map(({ quoi }) => quoi),
    ["« Dictée »"],
    "le texte de la case n'est pas cité : le message peut être projeté"
  );
});

bloc("un jour préparé n'écrit que ce qui diffère de l'emploi du temps, niveau par niveau", () => {
  const type = [lecture({ id: "a", enseignant: RELAIS })],
    jour = [lecture({ id: "a", enseignant: { CP: RELAIS.CP, CE1: AVEC } })],
    ecrit = sansLaPresencePrevue(jour, type);
  egal(ecrit[0].enseignant, { CE1: AVEC });
  egal(avecLaPresencePrevue(ecrit, type)[0].enseignant, { CP: RELAIS.CP, CE1: AVEC });
  const autreType = [lecture({ id: "a", enseignant: { CP: SEUL, CE1: SEUL } })];
  egal(avecLaPresencePrevue(ecrit, autreType)[0].enseignant, { CP: SEUL, CE1: AVEC }, "l'emploi du temps a changé");
  vrai(!("enseignant" in sansLaPresencePrevue([lecture({ id: "a", enseignant: {} })], type)[0]), "colonne Word vide");
  const aPart = [lecture({ id: "z", niveau: "CE1", titre: "Dictée" })];
  egal(avecLaPresencePrevue(aPart, type)[0].enseignant.CE1, RELAIS.CE1, "un niveau à part, aux mêmes heures");
  egal(sansLaPresencePrevue([{ ...aPart[0], enseignant: { CE1: RELAIS.CE1 } }], type)[0].enseignant, undefined);
});

bloc("premier réglage, activité coupée, activités réunies", () => {
  const reglage = [
    { commence: 540, finit: 560, avec: true },
    { commence: 560, finit: 580, avec: false },
  ];
  egal(momentsEnFace(lecture(), reglage, false), RELAIS.CE1, "l'autre niveau fait l'inverse");
  egal(momentsEnFace(lecture({ debut: "09:10" }), reglage, true), [{ avec: true, jusqua: 10 }, { avec: false }]);
  const creneau = lecture({ enseignant: RELAIS });
  egal(momentsDUnePartie(creneau, 0, 30).CP, RELAIS.CP);
  egal(momentsDUnePartie(creneau, 30, 40), { CP: SEUL, CE1: AVEC });
  egal(momentsDUnePartie(lecture(), 0, 10), undefined);
  egal(
    momentsReunis(
      lecture({ fin: "09:20", enseignant: { CP: AVEC, CE1: SEUL } }),
      lecture({ debut: "09:20", enseignant: { CP: SEUL, CE1: AVEC } })
    ),
    RELAIS
  );
});

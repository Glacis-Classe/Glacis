// couvre: eleves/classe-depart.js
/* Retirer un élève de la classe : la date proposée est son dernier jour de présence d'après l'appel, pas la date du jour.
   Le dossier est en mémoire. Jeudi 5 novembre 2026, 10 h 20. Prénoms fictifs. */
import { bloc, egal } from "./verifications.mjs";
import { relierUnDossier, Store } from "./dossier-en-memoire.mjs";
import { CAL_DEFAUT } from "../../src/calendrier/calendrier.js";
import { dernierJourDePresence } from "../../src/eleves/classe-depart.js";

/** Le fichier d'un jour dont l'appel du matin (et de l'après-midi, s'il diffère) a été validé. */
const jourValide = (absentsDuMatin, absentsDeLApresMidi) => ({
  absents: absentsDuMatin,
  appel: {
    matin: { absents: absentsDuMatin, valide: "08:40" },
    apm: absentsDeLApresMidi && { absents: absentsDeLApresMidi, valide: "13:40" },
    retards: { matin: [], apm: [] },
    motifs: {},
  },
});
/** Relie un dossier où ces jours ont été enregistrés ; Zoé est dans la classe depuis la rentrée. */
function classe(jours, dates = {}) {
  relierUnDossier(Object.fromEntries(Object.entries(jours).map(([date, jour]) => [`suivi/${date}.json`, jour])));
  Store.memoire.cal = structuredClone(CAL_DEFAUT);
  Store.memoire.eleves = { liste: ["Zoé", "Bruno"], dates };
}

bloc(
  "absente depuis lundi : le vendredi d'avant est proposé, ou le jour où elle n'est venue que le matin",
  async () => {
    const jours = {
      "2026-11-02": jourValide(["Zoé"]),
      "2026-11-03": jourValide(["Zoé"]),
      "2026-10-16": jourValide([], ["Zoé"]),
      "2026-10-15": jourValide([]),
    };
    classe(jours);
    egal(await dernierJourDePresence("Zoé"), { date: "2026-10-16", selonLAppel: true });
    egal(await dernierJourDePresence("Bruno"), { date: "2026-11-03", selonLAppel: true });
  }
);
bloc("sans appel validé, ou depuis son entrée : le dernier jour de classe, aujourd'hui compris", async () => {
  classe({
    "2026-11-03": { ...jourValide([]), appel: { matin: { absents: [], valide: null }, retards: {}, motifs: {} } },
  });
  egal(await dernierJourDePresence("Zoé"), { date: "2026-11-05", selonLAppel: false });
  classe({ "2026-11-03": jourValide([]) }, { Zoé: { entree: "2026-11-05" } });
  egal(
    await dernierJourDePresence("Zoé"),
    { date: "2026-11-05", selonLAppel: false },
    "un jour d'avant son entrée ne compte pas"
  );
});
bloc("un jour illisible est passé, le précédent répond", async () => {
  classe({ "2026-11-04": "{", "2026-11-03": jourValide([]) });
  Store.memoire.cal.sansEcole = {};
  egal(await dernierJourDePresence("Zoé"), { date: "2026-11-03", selonLAppel: true });
});

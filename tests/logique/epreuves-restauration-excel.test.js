// couvre: coeur/sauvegardes-heritage.js coeur/sauvegardes.js resultats/resultats-excel.js
/* Restaurer une sauvegarde quand la classe a un classeur Excel des résultats : il suit les résultats restaurés, et rien de ce
   qu'il disait avant n'y revient. Un vrai dossier (en mémoire), de vrais fichiers .xlsx, des élèves fictifs. */
import {
  dansExcel,
  feuillesDuClasseur,
  fichierDuClasseur,
  messages,
  photographier,
  redemarrer,
  relierLaClasse,
  remettre,
  Resultats,
  ResultatsExcel,
  Store,
  verrouiller,
} from "./classeur-de-la-classe.mjs";
import { photo } from "./dossier-a-pannes.mjs";
import { questions } from "./classe-sauvegardee.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

const AVANT_RESTAURATION = /^sauvegardes\/avant-restauration_[^/]*\//;
/* les lignes d'Alice et de Bruno dans une feuille de discipline */
const ALICE = 2,
  BRUNO = 3;
const note = code => ({ code, date: "2026-10-01" });
const dansLeClasseur = async (discipline, ligne) => (await feuillesDuClasseur())[discipline][ligne][1] ?? "";
/** Une classe dont le classeur a changé depuis la sauvegarde : Alice a « A » dans les deux ; Bruno n'avait rien, et a « PA »
 *  aujourd'hui. @param {{documents?: boolean}} [options] documents : la sauvegarde garde aussi le classeur */
async function classeurAvance({ documents = false } = {}) {
  await relierLaClasse({ evals: { lire: { Alice: note("A") } } });
  Store.memoire.prefs = { derniereSauvegarde: maintenant().toISOString() };
  Store.set("prefs", Store.get("prefs"));
  vrai(await Sauvegarde.faire("2026-11-04_10-00-00-000_aaaaa", false, { documents }), messages.join(" | "));
  await dansExcel(feuilles => (feuilles["Français"][BRUNO][1] = "PA"));
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "PA", "la note d'aujourd'hui est dans Glacis");
  await Store.vider();
  messages.length = questions.length = 0;
}
const restaurerIci = () => Sauvegarde.restaurer("2026-11-04_10-00-00-000_aaaaa");
/** Bruno n'a plus de note, ni dans Glacis, ni dans le classeur. @param {string} moment */
async function rienNEstRevenu(moment) {
  egal(Resultats.codeDe("lire", "Bruno"), "", "dans Glacis, " + moment);
  egal(await dansLeClasseur("Français", BRUNO), "", "dans le classeur, " + moment);
  egal(await dansLeClasseur("Français", ALICE), "A", moment);
}

for (const documents of [false, true])
  bloc(
    `restauration ${documents ? "avec" : "sans"} les documents : le classeur Excel dit la même chose que Glacis`,
    async () => {
      await classeurAvance({ documents });
      await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "NA")); // pas encore relu par Glacis
      egal(await restaurerIci(), true, messages.join(" | "));
      vrai(/classeur Excel des résultats sera réécrit/.test(questions[0]), "c'est dit avant : " + questions[0]);
      egal(Resultats.codeDe("compter", "Alice"), "");
      await rienNEstRevenu("tout de suite");
      const fichiers = await photo(Store.dir),
        copies = Object.keys(fichiers).filter(chemin => AVANT_RESTAURATION.test(chemin)),
        resultats = copies.find(chemin => chemin.endsWith("/resultats/resultats.json"));
      vrai(
        copies.some(chemin => chemin.endsWith("/resultats/resultats.xlsx")),
        "le classeur d'avant est gardé"
      );
      egal(JSON.parse(fichiers[resultats]).evals.compter.Alice.code, "NA", "ce qui n'était que dans Excel aussi");
      redemarrer();
      await ResultatsExcel.verifier();
      await rienNEstRevenu("à la réouverture");
    }
  );
bloc("restauration, classeur ouvert dans Excel : c'est dit, et rien de ce qu'il montre ne revient", async () => {
  await classeurAvance();
  const ouvert = await photographier();
  verrouiller(true);
  egal(await restaurerIci(), true, messages.join(" | "));
  vrai(
    messages.some(texte => /ouvert ailleurs : il sera mis à jour/.test(texte)),
    messages.join(" | ")
  );
  egal(Resultats.codeDe("lire", "Bruno"), "");
  /* Glacis est fermé, puis rouvert : Excel tient toujours le classeur */
  redemarrer();
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "", "après une réouverture");
  /* Excel l'enregistre tel quel en se fermant */
  verrouiller(false);
  remettre({ octets: ouvert.octets });
  await ResultatsExcel.verifier();
  await rienNEstRevenu("Excel fermé");
});
bloc("restauration, puis une note tapée dans Excel resté ouvert : elle est prise, les anciennes non", async () => {
  await classeurAvance();
  verrouiller(true);
  await restaurerIci();
  verrouiller(false);
  await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "NA"));
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("compter", "Alice"), "NA");
  await rienNEstRevenu("note prise");
});
bloc("restauration sur un ordinateur, classeur relu sur un autre : rien ne revient", async () => {
  await classeurAvance();
  verrouiller(true);
  await restaurerIci();
  localStorage.clear(); // l'autre ordinateur ne sait rien du classeur
  redemarrer();
  verrouiller(false);
  await Store.charger(["eleves", "resultats", "cal"]);
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("lire", "Bruno"), "");
});
bloc("restauration sans classeur Excel : rien n'est créé, rien n'est dit", async () => {
  await classeurAvance();
  Store.dir.retirer("resultats/resultats.xlsx");
  egal(await restaurerIci(), true, messages.join(" | "));
  vrai(!/classeur/i.test(questions[0]), questions[0]);
  egal(fichierDuClasseur(), null);
  egal(
    messages.filter(texte => /classeur/i.test(texte)),
    []
  );
});
bloc("restauration impossible : le classeur Excel reste celui d'aujourd'hui, et se suit encore", async () => {
  await classeurAvance();
  const [chemin] = Object.keys(await photo(Store.dir)).filter(nom => /aaaaa\/reglages\/eleves\.json$/.test(nom));
  Store.dir.poser(chemin, "{}"); // une copie altérée
  egal(await restaurerIci(), false);
  egal(await dansLeClasseur("Français", BRUNO), "PA");
  await dansExcel(feuilles => (feuilles["Mathématiques"][ALICE][1] = "NA"));
  await ResultatsExcel.verifier();
  egal(Resultats.codeDe("compter", "Alice"), "NA");
});

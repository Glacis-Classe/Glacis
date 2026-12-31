// couvre: coeur/sauvegardes-heritage.js coeur/sauvegardes.js coeur/sauvegardes-restauration.js coeur/code-protection.js
/* Restaurer une sauvegarde faite avec un autre code de protection, ou sans : le code en service reste celui d'aujourd'hui, même
   si le courant est coupé en route. Élèves fictifs, empreintes de code inventées. */
import {
  Store,
  allumerGlacis,
  couperPartout,
  departRejouable,
  messages,
  photo,
  unDossier,
} from "./dossier-a-pannes.mjs";
import { bloc, egal, vrai } from "./verifications.mjs";
import "./classe-sauvegardee.mjs";
import { Code } from "../../src/coeur/code-protection.js";
import { Sauvegarde } from "../../src/coeur/sauvegardes.js";
import { maintenant } from "../../src/coeur/temps.js";

const PREFS = "reglages/preferences.json";

/** Une classe sauvegardée avec ce code, qui en a un autre aujourd'hui (« » : aucun). */
const classeQuiAChangeDeCode = (codeDeLaSauvegarde, codeDAujourdHui) =>
  departRejouable(async () => {
    const reglages = codeHash => ({ ...(codeHash && { codeHash }), tailleDuTexte: 1 }),
      dossier = unDossier({
        "reglages/eleves.json": { liste: ["Alice"], horsTirage: [] },
        [PREFS]: { ...reglages(codeDeLaSauvegarde), derniereSauvegarde: maintenant().toISOString() },
      });
    await allumerGlacis(dossier);
    vrai(await Sauvegarde.faire("2026-11-04_10-00-00-000_aaaaa"), "la sauvegarde est faite : " + messages);
    const { codeHash: _ancien, ...prefs } = Store.get("prefs");
    dossier.poser(PREFS, JSON.stringify({ ...prefs, ...reglages(codeDAujourdHui), tailleDuTexte: 2 }));
    dossier.poser("reglages/eleves.json", JSON.stringify({ liste: ["Alice", "Bruno"], horsTirage: [] }));
    return dossier;
  });
/** Restaure la seule sauvegarde ordinaire du dossier, le code du jour donné. */
async function restaurer(dossier) {
  await allumerGlacis(dossier);
  Code.suivreLeCode();
  Code.ouvrir();
  const nom = (await Sauvegarde.liste()).find(sauvegarde => !sauvegarde.startsWith("avant"));
  egal(await Sauvegarde.restaurer(nom), true, messages.join(" | "));
}
/** Les préférences telles qu'elles sont dans le dossier. */
const preferencesDe = async dossier => JSON.parse((await photo(dossier))[PREFS]);

/* chaque cas essaie une étape sur trois : à eux trois, elles y passent toutes */
for (const [depuis, titre, ancien, actuel] of [
  [1, "changé depuis la sauvegarde", "empreinte-oubliee", "empreinte-du-jour"],
  [2, "supprimé depuis la sauvegarde", "empreinte-oubliee", ""],
  [3, "choisi depuis la sauvegarde", "", "empreinte-du-jour"],
])
  bloc(`restauration coupée en route : un code ${titre} reste celui d'aujourd'hui`, async () => {
    const tailles = new Set(),
      essayees = await couperPartout({
        depuis,
        pas: 3,
        dossierDeDepart: classeQuiAChangeDeCode(ancien, actuel),
        geste: restaurer,
        /** Le code du dossier est celui d'aujourd'hui, que la restauration soit terminée ou annulée. */
        constater: async (dossier, coupure) => {
          const { codeHash, tailleDuTexte } = await preferencesDe(dossier);
          egal(codeHash ?? "", actuel, coupure);
          egal(Store.get("prefs").codeHash ?? "", actuel, "à l'écran, " + coupure);
          tailles.add(tailleDuTexte);
        },
      });
    vrai(essayees > 10, "la restauration est coupée partout : " + essayees);
    egal([...tailles].sort(), [1, 2], "les autres réglages suivent la sauvegarde");
  });
bloc("restauration sans préférences lisibles : celles d'aujourd'hui restent, code compris", async () => {
  const dossier = await classeQuiAChangeDeCode("empreinte-oubliee", "empreinte-du-jour")(),
    chemin = "sauvegardes/2026-11-04_10-00-00-000_aaaaa/_sauvegarde.json",
    manifeste = JSON.parse((await photo(dossier))[chemin]),
    estLeSien = fichier => fichier.chemin === PREFS;
  manifeste.illisibles = manifeste.fichiers.filter(estLeSien);
  manifeste.fichiers = manifeste.fichiers.filter(fichier => !estLeSien(fichier));
  dossier.poser(chemin, JSON.stringify(manifeste));
  await restaurer(dossier);
  const { codeHash, tailleDuTexte } = await preferencesDe(dossier);
  egal([codeHash, tailleDuTexte], ["empreinte-du-jour", 2]);
});

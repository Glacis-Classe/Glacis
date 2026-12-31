/* Les actions GitHub se lisent : un fichier mal écrit ne se voit sinon qu'après l'envoi, par une exécution rouge où aucun
   travail n'a démarré. Contrôle la syntaxe YAML et la forme attendue, pas ce que font les étapes. */
import fs from "node:fs";
import { load } from "js-yaml";
import { bloc, egal, vrai } from "./verifications.mjs";

const RACINE = new URL("../../", import.meta.url);
/* les actions de ce dépôt et, dans l'atelier, celles qui partent dans le dépôt public */
const DOSSIERS = [".github/workflows/", ".github/workflows/"].filter(dossier =>
  fs.existsSync(new URL(dossier, RACINE))
);

/** Ce qui empêcherait GitHub de lancer cette action, ou une chaîne vide. */
function defautDe(texte) {
  let action;
  try {
    action = load(texte);
  } catch (erreur) {
    return `ligne ${(erreur.mark?.line ?? 0) + 1} : ${erreur.reason ?? erreur.message}`;
  }
  if (!action?.on) return "aucun déclencheur (on:)";
  const travaux = Object.entries(action.jobs ?? {});
  if (!travaux.length) return "aucun travail (jobs:)";
  for (const [nom, travail] of travaux) {
    if (travail.uses) continue;
    if (!travail["runs-on"]) return `${nom} : machine manquante (runs-on:)`;
    if (!travail.steps?.length) return `${nom} : aucune étape (steps:)`;
    const vide = travail.steps.findIndex(etape => !etape?.run === !etape?.uses);
    if (vide >= 0) return `${nom}, étape ${vide + 1} : il faut run: ou uses:, et un seul des deux`;
  }
  return "";
}

bloc("actions GitHub : chaque fichier se lit et a la forme attendue", () => {
  vrai(DOSSIERS.length > 0, "aucun dossier d'actions trouvé");
  for (const dossier of DOSSIERS)
    for (const nom of fs.readdirSync(new URL(dossier, RACINE)).filter(fichier => /\.ya?ml$/.test(fichier)))
      egal(defautDe(fs.readFileSync(new URL(dossier + nom, RACINE), "utf8")), "", dossier + nom);
});

bloc("actions GitHub : une action mal écrite est refusée, avec la ligne", () => {
  const action = etape => `on: push\njobs:\n  essai:\n    runs-on: ubuntu-24.04\n    steps:\n      - ${etape}\n`;
  egal(defautDe(action("run: echo bon")), "");
  // « : » au milieu d'un texte sans guillemets : il faut un bloc « run: | »
  vrai(defautDe(action("run: printf '.a { color: #123456; }' >> a.css")).startsWith("ligne 6"), "deux-points nus");
  egal(defautDe(action("name: Rien")), "essai, étape 1 : il faut run: ou uses:, et un seul des deux");
  egal(defautDe("on: push\n"), "aucun travail (jobs:)");
});

/* La racine du dépôt et le parcours de ses dossiers, partagés par les outils de build/ (noms, échappement, types, forme
   du code, renommage, règles de taille…) : écrits une fois, au lieu d'une fois par outil. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rangDeLaRacine = process.argv.indexOf("--racine");
/** Le dossier du dépôt ; avec « --racine DOSSIER », un autre dépôt (les tests rapides en fabriquent de minuscules). */
export const RACINE =
  rangDeLaRacine > 0
    ? path.resolve(process.argv[rangDeLaRacine + 1])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Les fichiers d'un dossier et de ses sous-dossiers, en chemins depuis « racine » écrits avec « / » (« src/coeur/a.js »),
    rangés : ceux dont « garder » retient le nom, sans descendre dans les dossiers dont « sauter » retient le nom. */
export function fichiersDe(racine, dossier, garder, sauter = () => false) {
  if (!fs.existsSync(path.join(racine, dossier))) return [];
  const trouves = [];
  for (const entree of fs.readdirSync(path.join(racine, dossier), { withFileTypes: true })) {
    const chemin = `${dossier}/${entree.name}`;
    if (!entree.isDirectory()) {
      if (garder(entree.name)) trouves.push(chemin);
    } else if (!sauter(entree.name)) trouves.push(...fichiersDe(racine, chemin, garder, sauter));
  }
  return trouves.sort();
}

/** Les modules JavaScript de build/modules.txt (chemins depuis src/). */
export function modulesListes() {
  return fs
    .readFileSync(path.join(RACINE, "build", "modules.txt"), "utf8")
    .split("\n")
    .map(ligne => ligne.trim())
    .filter(ligne => ligne.endsWith(".js") && !ligne.startsWith("#"));
}

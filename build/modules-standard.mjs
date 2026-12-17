/* Retrait des import / export d'un module de src/ : le texte que lisent les analyseurs de build/.

   Chaque module de src/ s'écrit comme un module JavaScript standard : en tête, ce qu'il emprunte à d'autres modules
   (« import { Store } from "../coeur/stockage.js"; »), en fin, ce qu'il offre aux autres (« export { Classe, eleves }; »).
   Les analyseurs de build/ lisent chaque module comme un simple script (acorn, eslint-scope) : il leur faut le texte sans
   ces deux blocs. Employé par l'écriture des import / export (build/imports.mjs), l'analyse des dépendances
   (build/dependances.mjs) et celle des données (build/donnees.mjs). Les contrôles de la construction (build/cliquets.py,
   build/reperes.py, build/contrat_applis.py) lisent le texte entier : les blocs d'import et d'export n'y changent rien.

   Forme attendue, et seule admise (sinon « npm run verifier:code » s'arrête en le disant, donc la garde avant chaque
   commit aussi) :
     - un seul bloc d'« import { … } from "…"; » consécutifs, suivi d'une ligne vide (en général juste après l'en-tête) ;
     - un seul « export { … }; » à la toute fin du fichier, précédé d'une ligne vide ;
     - aucune autre ligne qui commence par « import » ou « export ». */

const IMPORTS = /^(?:import\s*\{[^}]*\}\s*from\s*"[^"\n]+";\n)+\n/m;
const EXPORTS = /\n\nexport\s*\{[^}]*\};\n$/;
const AUTRE = /^(?:import|export)\b/m;

export function sansImportExport(texte, nom = "module") {
  const t = texte.replace(IMPORTS, "").replace(EXPORTS, "\n");
  const m = AUTRE.exec(t);
  if (m) {
    const ligne = t.slice(0, m.index).split("\n").length;
    throw new Error(
      `${nom} : « ${t.slice(m.index, m.index + 40).split("\n")[0]} » (vers la ligne ${ligne} du texte sans import) : ` +
        "les import vont en un seul bloc suivi d'une ligne vide, l'export en un seul « export { … }; » à la fin (voir build/modules-standard.mjs)"
    );
  }
  return t;
}

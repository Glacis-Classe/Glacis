/* Retrait des import / export d'un module de src/ : le texte que lisent les contrôles, les tests rapides et l'analyse.
   Même règle et même résultat que build/modules_standard.py (la construction, en Python) ; tests/logique.py le vérifie
   pour chaque module. Employé par les tests rapides (tests/logique/lanceur.mjs) et l'analyse des dépendances
   (build/dependances.mjs). Explications : voir build/modules_standard.py. */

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
        "les import vont en un seul bloc suivi d'une ligne vide, l'export en un seul « export { … }; » à la fin (voir build/modules_standard.py)"
    );
  }
  return t;
}

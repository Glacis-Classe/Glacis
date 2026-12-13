// modules: coeur/edition.js coeur/page.js coeur/temps.js coeur/version.js coeur/mises-a-jour.js
/* Numéros de version (coeur/mises-a-jour.js, docs/VERSIONS_ET_PUBLICATION.md § 1) : même ordre que build/numeros.py
   et tauri/src-tauri/src/chemins.rs (le lanceur Python compare les trois listes triées). */
const c = (a, b) => MiseAJour.comparer(a, b);
bloc("nombre par nombre : 4.10 > 4.9", () => {
  egal(c("4.10", "4.9"), 1);
  egal(c("4.9", "4.10"), -1);
});
bloc("zéros implicites : 6.0 = 6.0.0", () => {
  egal(c("6.0", "6.0.0"), 0);
  egal(c("6", "6.0.0"), 0);
});
bloc("pré-versions avant la version finale", () => {
  egal(c("6.0.0-beta.2", "6.0.0-beta.10"), -1);
  egal(c("6.0.0-beta.10", "6.0.0-rc.1"), -1);
  egal(c("6.0.0-rc.1", "6.0.0"), -1);
  egal(c("6.0.0", "6.0.0-rc.9"), 1);
  egal(c("5.2.9", "6.0.0-beta.1"), -1);
});
bloc("métadonnées de construction ignorées (+…)", () => egal(c("6.0.0+abc", "6.0.0"), 0));
bloc("libellé lisible", () => {
  egal(MiseAJour.libelle("6.0.0-beta.3"), "6.0 · bêta 3");
  egal(MiseAJour.libelle("6.0.0-rc.1"), "6.0 · version candidate 1");
  egal(MiseAJour.libelle("6.0.0"), "6.0");
  egal(MiseAJour.libelle("6.1.2"), "6.1.2");
});
bloc("la version de la page se compare à elle-même", () => {
  egal(c(VERSION_APPLI, VERSION_APPLI), 0);
  vrai(/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(VERSION_APPLI), VERSION_APPLI);
});
/* comparé par tests/logique.py à build/numeros.py (cle, libelle) : les deux doivent dire la même chose */
const LISTE = [
  "6.0.0",
  "5.2.10",
  "6.0.0-rc.1",
  "6.0.0-beta.10",
  "5.2.9",
  "6.0.0-beta.2",
  "6.1",
  "6.0.0-alpha.1",
  "4.18",
  "6.0.1",
  "6.1.0-beta.1",
  "5.2.51",
];
globalThis.EXPORT = {
  versions: { triees: [...LISTE].sort(c), libelles: Object.fromEntries(LISTE.map(v => [v, MiseAJour.libelle(v)])) },
};

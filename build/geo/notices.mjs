// Écrit vendor/geo/LICENCES.txt : mentions de droits et textes complets des licences de ce qui est intégré dans
// vendor/geo/ (bibliothèque geo.min.js et données cartes.json). À relancer avec les deux autres étapes :
//   cd build/geo && npm install && node donnees.mjs && npm run geo && node notices.mjs
// Le fichier est intégré à la page (Réglages › À propos › Licences des composants, build/construire.py).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const ICI = path.dirname(new URL(import.meta.url).pathname),
  PAQUETS = path.join(ICI, "node_modules");
const SORTIE = path.join(ICI, "..", "..", "vendor", "geo", "LICENCES.txt");
const paquet = nom => JSON.parse(readFileSync(path.join(PAQUETS, nom, "package.json"), "utf8"));
/** Le texte de licence d'un paquet, fins de ligne et espaces de fin nettoyés. */
const licence = nom =>
  readFileSync(path.join(PAQUETS, nom, "LICENSE"), "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim(); // espaces de fin de ligne retirés
const trait = "=".repeat(78);

const PARTIES = [
  [
    "d3-geo",
    "geo.min.js : projections et tracé des cartes (contient aussi du code de GeographicLib, licence MIT ci-dessous)",
  ],
  ["d3-array", "geo.min.js : fonctions de calcul utilisées par d3-geo (sommes exactes, intervalles)"],
  ["topojson-client", "geo.min.js : lecture des fonds au format TopoJSON"],
  ["world-atlas", "cartes.json : frontières des pays (Natural Earth 1:110m et 1:50m, mises en TopoJSON)"],
  ["datamaps", "cartes.json : départements français (fonds de datamaps)"],
];
const lignes = [
  "Licences des fonds de carte et de la bibliothèque de projection de Glacis (vendor/geo/)",
  "Fichier écrit par build/geo/notices.mjs à partir des paquets npm utilisés pour fabriquer geo.min.js et cartes.json.",
  "",
];
for (const [nom, role] of PARTIES) {
  const fiche = paquet(nom);
  lignes.push(trait, `${nom} ${fiche.version} — licence ${fiche.license}`, role, trait, "", licence(nom), "");
}
const paysDuMonde = paquet("world-countries");
lignes.push(
  trait,
  `world-countries ${paysDuMonde.version} — Open Database License (ODbL) 1.0`,
  "cartes.json : noms français des pays, rattachement aux continents et codes à trois lettres (propriétés n, k, i)",
  trait,
  "",
  "Contient des informations issues de world-countries (© Mohammed Le Doze et contributeurs,",
  "https://github.com/mledoze/countries), mises à disposition sous la licence Open Database License (ODbL) 1.0 :",
  "https://opendatacommons.org/licenses/odbl/1-0/",
  "",
  "La table des noms, continents et codes de pays de cartes.json est une base de données dérivée de world-countries :",
  "elle est elle-même diffusée sous la licence ODbL 1.0 (et non sous la licence de Glacis). Sa fabrication est",
  "décrite par build/geo/donnees.mjs (fonctions « nommer » et suivantes), dans le code source de Glacis.",
  "Les drapeaux de world-countries ne sont pas utilisés.",
  "",
  "Texte de la licence (fichier LICENSE du paquet) :",
  "",
  licence("world-countries"),
  ""
);
lignes.push(
  trait,
  "Natural Earth — domaine public",
  "cartes.json : frontières des pays (par world-atlas), des départements (par datamaps) et capitales (lieux habités 1:10m, version 5.1.2)",
  trait,
  "",
  "Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com.",
  "Les données de Natural Earth sont dans le domaine public : https://www.naturalearthdata.com/about/terms-of-use/",
  ""
);
lignes.push(
  trait,
  "Tracés propres à Glacis",
  "cartes.json : fleuves, massifs, villes et mers de France (tracés simplifiés écrits dans donnees.mjs)",
  trait,
  "",
  "© 2026 Franck VARAULT, sous la licence de Glacis (GNU GPL version 3 ou ultérieure).",
  ""
);
writeFileSync(SORTIE, lignes.join("\n"));
console.log(`vendor/geo/LICENCES.txt : ${PARTIES.length + 4} parties`);

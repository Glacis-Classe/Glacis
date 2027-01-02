// Prépare vendor/geo/cartes.json (fonds de carte de l'outil « Cartes de géographie »).
// À relancer seulement si l'on veut changer les fonds :
//   cd build/geo && npm install && node donnees.mjs && node notices.mjs
// Sources : Natural Earth (domaine public) via world-atlas, datamaps (MIT), world-countries (ODbL : la table des pays
// qui en est tirée reste sous ODbL), capitales de Natural Earth (domaine public, capitales.mjs). Fleuves, reliefs, villes et mers : tracés
// simplifiés écrits ici. Ce que la France reconnaît (Crimée, Chypre, Somalie), la Guyane et la limite de l'Europe en Russie : écrits
// ici aussi, appliqués aux frontières de Natural Earth. Mentions et licences complètes : vendor/geo/LICENCES.txt (notices.mjs).
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url),
  ICI = path.dirname(new URL(import.meta.url).pathname),
  PAQUETS = path.join(ICI, "node_modules");
const topojson = require("topojson-client");
const SORTIE = path.join(ICI, "..", "..", "vendor", "geo", "cartes.json");
const mapshaper = (...arguments_) =>
  execFileSync(path.join(PAQUETS, ".bin", "mapshaper"), arguments_, { stdio: "pipe" });
const lire = chemin => JSON.parse(readFileSync(chemin, "utf8"));

/* ---------- pays : noms français et continents ---------- */
const PAYS = lire(path.join(PAQUETS, "world-countries", "countries.json"));
const parNum = new Map(PAYS.filter(pays => pays.ccn3).map(pays => [String(+pays.ccn3), pays]));
const CONTINENT_PAR_REGION = {
  Europe: "europe",
  Africa: "afrique",
  Asia: "asie",
  Oceania: "oceanie",
  Antarctic: "antarctique",
};
/** Le continent d'un pays de world-countries ("" si inconnu) : les Amériques se partagent d'après la sous-région. */
function continent(pays) {
  if (!pays) return "";
  if (pays.region !== "Americas") return CONTINENT_PAR_REGION[pays.region] ?? "";
  return pays.subregion === "South America" ? "amerique-sud" : "amerique-nord";
}
/* Les pays que world-countries nomme autrement que la liste française officielle (Commission nationale de toponymie, 2026). */
const NOMS_CORRIGES = {
  ALA: "Îles Åland",
  ESH: "Sahara occidental",
  KGZ: "Kirghizstan",
  SAU: "Arabie saoudite",
  SUR: "Suriname",
  SWZ: "Eswatini",
};
const NOMS_MANQUANTS = {
  Kosovo: ["Kosovo", "europe", "XKX"],
  Guyane: ["Guyane", "amerique-sud", "GUF"],
  "W. Sahara": ["Sahara occidental", "afrique", "ESH"],
};
let EUROPE_EN_COURS = null;
/** Ce que la carte garde d'un pays : son nom français (n), son continent (k) et son code (i). */
function proprietesDuPays(pays, manquant, forme) {
  if (pays) return { n: NOMS_CORRIGES[pays.cca3] || pays.translations.fra.common, k: continent(pays), i: pays.cca3 };
  if (manquant) return { n: manquant[0], k: manquant[1], i: manquant[2] };
  return { n: forme.properties?.name || "", k: "", i: "" };
}
/* ---------- territoires : ce que la France reconnaît, et la Guyane ---------- */
const RUSSIE = "643",
  UKRAINE = "804",
  FRANCE = "250",
  CHYPRE = "196",
  SOMALIE = "706",
  CRIMEE = [34.2, 45.3],
  GUYANE = [-53, 4];
/** Une forme qui n'a qu'un des polygones d'une autre. */
const unPolygone = (forme, rang) => ({ ...forme, type: "MultiPolygon", arcs: [forme.arcs[rang]] });
/** Réunit ces formes en une seule, qui garde le nom et le numéro de la première. */
function reunir(topologie, [premiere, ...autres]) {
  const { type, arcs } = topojson.mergeArcs(topologie, [premiere, ...autres]);
  Object.assign(premiere, { type, arcs });
}
/** Retire d'un pays le polygone dont la boîte contient ce point, et le rend ; une erreur s'il n'y en a pas un et un seul. */
function detacher(topologie, pays, [longitude, latitude]) {
  const trouves = pays.arcs
    .map((_, rang) => rang)
    .filter(rang => {
      const contour = topojson.feature(topologie, unPolygone(pays, rang)).geometry.coordinates[0][0],
        [longitudes, latitudes] = [0, 1].map(axe => contour.map(point => point[axe])),
        [ouest, est, sud, nord] = [longitudes, latitudes].flatMap(liste => [Math.min(...liste), Math.max(...liste)]);
      return est - ouest < 20 && longitude > ouest && longitude < est && latitude > sud && latitude < nord;
    });
  if (trouves.length !== 1) throw new Error(`${trouves.length} polygones au point ${longitude}, ${latitude}`);
  const detache = unPolygone(pays, trouves[0]);
  pays.arcs = pays.arcs.filter((_, rang) => rang !== trouves[0]);
  return detache;
}
/** Rend la Crimée à l'Ukraine, le nord de Chypre à Chypre et le Somaliland à la Somalie (Natural Earth dessine qui tient le
 *  terrain) ; sépare la Guyane du reste de la France, pour la ranger en Amérique du Sud. */
function corrigerLesTerritoires(topologie) {
  const { geometries } = topologie.objects.countries,
    numero = code => geometries.find(forme => String(+forme.id) === code),
    nomme = nom => geometries.find(forme => forme.properties.name === nom);
  reunir(topologie, [numero(UKRAINE), detacher(topologie, numero(RUSSIE), CRIMEE)]);
  const absorbes = [
    [numero(CHYPRE), nomme("N. Cyprus")],
    [numero(SOMALIE), nomme("Somaliland")],
  ].filter(([pays, partie]) => pays && partie);
  for (const paire of absorbes) reunir(topologie, paire);
  topologie.objects.countries.geometries = geometries.filter(forme => !absorbes.some(([, partie]) => partie === forme));
}
/** Sépare la Guyane du reste de la France (fond du monde). */
function separerLaGuyane(topologie) {
  const { geometries } = topologie.objects.countries,
    france = geometries.find(forme => String(+forme.id) === FRANCE);
  geometries.push({ ...detacher(topologie, france, GUYANE), id: undefined, properties: { name: "Guyane" } });
}
/** Ajoute au fond du monde la couche « continents », faite des mêmes tracés que les pays : une forme par continent. La Russie y
 *  est coupée en deux, le long de l'Oural. */
function ajouterLesContinents(topologie, russieDEurope, russieDAsie) {
  for (const forme of russieDEurope) detacher(topologie, forme, CRIMEE); // déjà avec l'Ukraine
  const parContinent = { europe: [...russieDEurope], asie: [...russieDAsie] };
  for (const forme of topologie.objects.countries.geometries)
    if (forme.properties.k && forme.properties.i !== "RUS") (parContinent[forme.properties.k] ??= []).push(forme);
  topologie.objects.continents = {
    type: "GeometryCollection",
    geometries: Object.keys(CONTINENTS)
      .filter(continent => parContinent[continent])
      .map(continent => ({
        ...topojson.mergeArcs(topologie, parContinent[continent]),
        properties: { k: continent },
      })),
  };
}
/** Renomme les propriétés des pays d'un fond et n'y garde que la couche « objet ». */
function nommer(topo, objet) {
  for (const forme of topo.objects[objet].geometries) {
    const pays = parNum.get(String(+forme.id)),
      manquant = NOMS_MANQUANTS[forme.properties?.name];
    forme.properties = proprietesDuPays(pays, manquant, forme);
    if (forme.properties.i === "RUS")
      forme.properties.k = objet === "countries" && topo === EUROPE_EN_COURS ? "europe" : "asie"; // le pays entier : en Europe sur la carte d'Europe, en Asie sur celle de l'Asie
    if (forme.properties.i === "TUR") forme.properties.k = "asie";
    delete forme.id;
  }
  for (const k of Object.keys(topo.objects)) if (k !== objet) delete topo.objects[k];
  return topo;
}
/* ---------- capitales (noms français) ---------- */
const CAP_FR = {
  London: "Londres",
  Lisbon: "Lisbonne",
  Vienna: "Vienne",
  Warsaw: "Varsovie",
  Copenhagen: "Copenhague",
  Athens: "Athènes",
  Bucharest: "Bucarest",
  Valletta: "La Valette",
  Nicosia: "Nicosie",
  Brussels: "Bruxelles",
  Bern: "Berne",
  Kyiv: "Kyiv",
  Moscow: "Moscou",
  "Andorra la Vella": "Andorre-la-Vieille",
  "Vatican City": "Vatican",
  "San Marino": "Saint-Marin",
  Tbilisi: "Tbilissi",
  Yerevan: "Erevan",
  Baku: "Bakou",
  Beijing: "Pékin",
  Seoul: "Séoul",
  Cairo: "Le Caire",
  Algiers: "Alger",
  "Addis Ababa": "Addis-Abeba",
  "Mexico City": "Mexico",
  "Washington, D.C.": "Washington",
  "Washington,  D.C.": "Washington",
  Andorra: "Andorre-la-Vieille",
  København: "Copenhague",
  "Nur-Sultan": "Astana",
  Tarawa: "Tarawa-Sud",
  "Port-of-Spain": "Port-d'Espagne",
  Washington: "Washington",
  Brasília: "Brasilia",
  Havana: "La Havane",
  Singapore: "Singapour",
  "Kuwait City": "Koweït",
  Riyadh: "Riyad",
  Tehran: "Téhéran",
  Baghdad: "Bagdad",
  Damascus: "Damas",
  Beirut: "Beyrouth",
  Amman: "Amman",
  Bogotá: "Bogota",
  Prague: "Prague",
  Belgrade: "Belgrade",
  Bratislava: "Bratislava",
  Budapest: "Budapest",
  Ljubljana: "Ljubljana",
  Zagreb: "Zagreb",
  Sarajevo: "Sarajevo",
  Tirana: "Tirana",
  Skopje: "Skopje",
  Sofia: "Sofia",
  Podgorica: "Podgorica",
  Pristina: "Pristina",
  Chișinău: "Chisinau",
  Chisinau: "Chisinau",
  Minsk: "Minsk",
  Vilnius: "Vilnius",
  Riga: "Riga",
  Tallinn: "Tallinn",
  Helsinki: "Helsinki",
  Stockholm: "Stockholm",
  Oslo: "Oslo",
  Reykjavík: "Reykjavik",
  Reykjavik: "Reykjavik",
  Dublin: "Dublin",
  Amsterdam: "Amsterdam",
  Luxembourg: "Luxembourg",
  Monaco: "Monaco",
  Vaduz: "Vaduz",
  Ankara: "Ankara",
  Madrid: "Madrid",
  Rome: "Rome",
  Paris: "Paris",
  Berlin: "Berlin",
  "New Delhi": "New Delhi",
  Tokyo: "Tokyo",
  Canberra: "Canberra",
  Wellington: "Wellington",
  Ottawa: "Ottawa",
  "Buenos Aires": "Buenos Aires",
  Santiago: "Santiago",
  Lima: "Lima",
  Caracas: "Caracas",
  Pretoria: "Pretoria",
  Nairobi: "Nairobi",
  Dakar: "Dakar",
  Rabat: "Rabat",
  Tunis: "Tunis",
  Tripoli: "Tripoli",
  Khartoum: "Khartoum",
  Kinshasa: "Kinshasa",
  Abuja: "Abuja",
  Accra: "Accra",
  Bamako: "Bamako",
  Niamey: "Niamey",
  "N'Djamena": "N'Djaména",
  Nouakchott: "Nouakchott",
  Antananarivo: "Antananarivo",
  Luanda: "Luanda",
  Maputo: "Maputo",
  Harare: "Harare",
  Lusaka: "Lusaka",
  "Dar es Salaam": "Dar es Salam",
  Dodoma: "Dodoma",
  Mogadishu: "Mogadiscio",
  Djibouti: "Djibouti",
  Kabul: "Kaboul",
  Islamabad: "Islamabad",
  Dhaka: "Dacca",
  Kathmandu: "Katmandou",
  Bangkok: "Bangkok",
  Hanoi: "Hanoï",
  Manila: "Manille",
  Jakarta: "Jakarta",
  "Kuala Lumpur": "Kuala Lumpur",
  Ulaanbaatar: "Oulan-Bator",
  Astana: "Astana",
  Tashkent: "Tachkent",
  Muscat: "Mascate",
  "Sana'a": "Sanaa",
  Doha: "Doha",
  "Abu Dhabi": "Abou Dabi",
  Manama: "Manama",
  Quito: "Quito",
  "La Paz": "La Paz",
  Asunción: "Asuncion",
  Montevideo: "Montevideo",
  Georgetown: "Georgetown",
  Paramaribo: "Paramaribo",
  "Panama City": "Panama",
  "San José": "San José",
  Managua: "Managua",
  Tegucigalpa: "Tegucigalpa",
  "San Salvador": "San Salvador",
  "Guatemala City": "Guatemala",
  Belmopan: "Belmopan",
  Kingston: "Kingston",
  "Port-au-Prince": "Port-au-Prince",
  "Santo Domingo": "Saint-Domingue",
  "Port Moresby": "Port Moresby",
  Yaoundé: "Yaoundé",
  Libreville: "Libreville",
  Brazzaville: "Brazzaville",
  Bangui: "Bangui",
  Kampala: "Kampala",
  Kigali: "Kigali",
  Gitega: "Gitega",
  Lilongwe: "Lilongwe",
  Gaborone: "Gaborone",
  Windhoek: "Windhoek",
  Maseru: "Maseru",
  Mbabane: "Mbabane",
  Conakry: "Conakry",
  Freetown: "Freetown",
  Monrovia: "Monrovia",
  Yamoussoukro: "Yamoussoukro",
  Ouagadougou: "Ouagadougou",
  Lomé: "Lomé",
  "Porto-Novo": "Porto-Novo",
  Banjul: "Banjul",
  Bissau: "Bissau",
  Asmara: "Asmara",
  Juba: "Djouba",
  "Ciudad de la Paz": "Ciudad de la Paz",
  Naypyidaw: "Naypyidaw",
  "Phnom Penh": "Phnom Penh",
  Vientiane: "Vientiane",
  Colombo: "Colombo",
  Thimphu: "Thimphou",
  Bishkek: "Bichkek",
  Dushanbe: "Douchanbé",
  Ashgabat: "Achgabat",
  Pyongyang: "Pyongyang",
  Taipei: "Taipei",
  Dili: "Dili",
  Suva: "Suva",
  Honiara: "Honiara",
  "Port Vila": "Port-Vila",
  Nuuk: "Nuuk",
};
const SANS_CAPITALE = new Set(["ISR", "PSE", "NRU"]); // statut discuté (Israël, Palestine) ; Nauru : pas de capitale officielle
/* Pays qui ont plusieurs capitales chez Natural Earth : celle que Glacis montre. */
const CAPITALE_CHOISIE = {
  BEN: "Porto-Novo",
  BOL: "Sucre",
  CIV: "Yamoussoukro",
  ZAF: "Pretoria",
  TZA: "Dodoma",
};
/* Les capitales que Natural Earth 5.1.2 n'a pas, ou plus : Gitega depuis 2019, Ciudad de la Paz depuis le 2 janvier 2026, et
   Djouba, oubliée. */
const CAPITALES_AJOUTEES = {
  BDI: { nom: "Gitega", lon: 29.92, lat: -3.43 },
  GNQ: { nom: "Ciudad de la Paz", lon: 10.82, lat: 1.59 },
  SSD: { nom: "Juba", lon: 31.58, lat: 4.85 },
};
const NATURAL_EARTH = lire(path.join(ICI, "capitales-natural-earth.json")).capitales;

/** La capitale d'un pays chez Natural Earth (lieu choisi par CAPITALE_CHOISIE, sinon la seule capitale principale). */
function capitaleDe(pays) {
  if (CAPITALES_AJOUTEES[pays.cca3]) return CAPITALES_AJOUTEES[pays.cca3];
  const lieux = NATURAL_EARTH.filter(lieu => lieu.pays === pays.cca3 || lieu.iso2 === pays.cca2);
  if (CAPITALE_CHOISIE[pays.cca3]) return lieux.find(lieu => lieu.nom === CAPITALE_CHOISIE[pays.cca3]);
  const principales = lieux.filter(lieu => lieu.principale);
  if (principales.length > 1)
    throw new Error(`${pays.cca3} : plusieurs capitales (${principales.map(lieu => lieu.nom)}) : en choisir une`);
  return principales[0];
}

const caps = {};
/** Retient la capitale d'un pays, sous le code de la carte. */
const retenir = (code, lieu) =>
  (caps[code] = [CAP_FR[lieu.nom] || lieu.nom, +lieu.lon.toFixed(2), +lieu.lat.toFixed(2)]);
for (const pays of PAYS) {
  if (!pays.independent || SANS_CAPITALE.has(pays.cca3)) continue;
  const lieu = capitaleDe(pays);
  if (lieu) retenir(pays.cca3, lieu);
}
/* le Kosovo, que la France reconnaît, a un autre code chez Natural Earth et n'a pas de numéro chez world-countries */
retenir(
  "XKX",
  NATURAL_EARTH.find(lieu => lieu.pays === "KOS")
);

/* ---------- France : départements (datamaps, Natural Earth), régions par fusion ---------- */
const DEP = {
  "01": ["Ain", "ARA"],
  "02": ["Aisne", "HDF"],
  "03": ["Allier", "ARA"],
  "04": ["Alpes-de-Haute-Provence", "PAC"],
  "05": ["Hautes-Alpes", "PAC"],
  "06": ["Alpes-Maritimes", "PAC"],
  "07": ["Ardèche", "ARA"],
  "08": ["Ardennes", "GES"],
  "09": ["Ariège", "OCC"],
  10: ["Aube", "GES"],
  11: ["Aude", "OCC"],
  12: ["Aveyron", "OCC"],
  13: ["Bouches-du-Rhône", "PAC"],
  14: ["Calvados", "NOR"],
  15: ["Cantal", "ARA"],
  16: ["Charente", "NAQ"],
  17: ["Charente-Maritime", "NAQ"],
  18: ["Cher", "CVL"],
  19: ["Corrèze", "NAQ"],
  "2A": ["Corse-du-Sud", "COR"],
  "2B": ["Haute-Corse", "COR"],
  21: ["Côte-d'Or", "BFC"],
  22: ["Côtes-d'Armor", "BRE"],
  23: ["Creuse", "NAQ"],
  24: ["Dordogne", "NAQ"],
  25: ["Doubs", "BFC"],
  26: ["Drôme", "ARA"],
  27: ["Eure", "NOR"],
  28: ["Eure-et-Loir", "CVL"],
  29: ["Finistère", "BRE"],
  30: ["Gard", "OCC"],
  31: ["Haute-Garonne", "OCC"],
  32: ["Gers", "OCC"],
  33: ["Gironde", "NAQ"],
  34: ["Hérault", "OCC"],
  35: ["Ille-et-Vilaine", "BRE"],
  36: ["Indre", "CVL"],
  37: ["Indre-et-Loire", "CVL"],
  38: ["Isère", "ARA"],
  39: ["Jura", "BFC"],
  40: ["Landes", "NAQ"],
  41: ["Loir-et-Cher", "CVL"],
  42: ["Loire", "ARA"],
  43: ["Haute-Loire", "ARA"],
  44: ["Loire-Atlantique", "PDL"],
  45: ["Loiret", "CVL"],
  46: ["Lot", "OCC"],
  47: ["Lot-et-Garonne", "NAQ"],
  48: ["Lozère", "OCC"],
  49: ["Maine-et-Loire", "PDL"],
  50: ["Manche", "NOR"],
  51: ["Marne", "GES"],
  52: ["Haute-Marne", "GES"],
  53: ["Mayenne", "PDL"],
  54: ["Meurthe-et-Moselle", "GES"],
  55: ["Meuse", "GES"],
  56: ["Morbihan", "BRE"],
  57: ["Moselle", "GES"],
  58: ["Nièvre", "BFC"],
  59: ["Nord", "HDF"],
  60: ["Oise", "HDF"],
  61: ["Orne", "NOR"],
  62: ["Pas-de-Calais", "HDF"],
  63: ["Puy-de-Dôme", "ARA"],
  64: ["Pyrénées-Atlantiques", "NAQ"],
  65: ["Hautes-Pyrénées", "OCC"],
  66: ["Pyrénées-Orientales", "OCC"],
  67: ["Bas-Rhin", "GES"],
  68: ["Haut-Rhin", "GES"],
  69: ["Rhône", "ARA"],
  70: ["Haute-Saône", "BFC"],
  71: ["Saône-et-Loire", "BFC"],
  72: ["Sarthe", "PDL"],
  73: ["Savoie", "ARA"],
  74: ["Haute-Savoie", "ARA"],
  75: ["Paris", "IDF"],
  76: ["Seine-Maritime", "NOR"],
  77: ["Seine-et-Marne", "IDF"],
  78: ["Yvelines", "IDF"],
  79: ["Deux-Sèvres", "NAQ"],
  80: ["Somme", "HDF"],
  81: ["Tarn", "OCC"],
  82: ["Tarn-et-Garonne", "OCC"],
  83: ["Var", "PAC"],
  84: ["Vaucluse", "PAC"],
  85: ["Vendée", "PDL"],
  86: ["Vienne", "NAQ"],
  87: ["Haute-Vienne", "NAQ"],
  88: ["Vosges", "GES"],
  89: ["Yonne", "BFC"],
  90: ["Territoire de Belfort", "BFC"],
  91: ["Essonne", "IDF"],
  92: ["Hauts-de-Seine", "IDF"],
  93: ["Seine-Saint-Denis", "IDF"],
  94: ["Val-de-Marne", "IDF"],
  95: ["Val-d'Oise", "IDF"],
  971: ["Guadeloupe", "GUA"],
  972: ["Martinique", "MTQ"],
  973: ["Guyane", "GUY"],
  974: ["La Réunion", "LRE"],
  976: ["Mayotte", "MAY"],
};
/* les clés d'un département dans cartes.json, lues par la page : code, nom, région */
const CLES_D_UN_DEPARTEMENT = ["c", "n", "r"];
const REG = {
  ARA: "Auvergne-Rhône-Alpes",
  BFC: "Bourgogne-Franche-Comté",
  BRE: "Bretagne",
  CVL: "Centre-Val de Loire",
  COR: "Corse",
  GES: "Grand Est",
  HDF: "Hauts-de-France",
  IDF: "Île-de-France",
  NOR: "Normandie",
  NAQ: "Nouvelle-Aquitaine",
  OCC: "Occitanie",
  PDL: "Pays de la Loire",
  PAC: "Provence-Alpes-Côte d'Azur",
  GUA: "Guadeloupe",
  MTQ: "Martinique",
  GUY: "Guyane",
  LRE: "La Réunion",
  MAY: "Mayotte",
};
/** Un nom de département sans accents, majuscules ni ponctuation : la clé pour le retrouver. */
const norm = texte =>
  texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
const CORR = {
  hauterhin: "Haut-Rhin",
  meurheetmoselle: "Meurthe-et-Moselle",
  seienetmarne: "Seine-et-Marne",
  guyanefrancaise: "Guyane",
};
const src = readFileSync(path.join(PAQUETS, "datamaps", "dist", "datamaps.fra.js"), "utf8"),
  deb = src.indexOf("Datamap.prototype.fraTopo = ") + 28;
const fra = JSON.parse(src.slice(deb, src.indexOf("};", deb) + 1).replace(/;$/, ""));
const parNom = new Map(Object.entries(DEP).map(([code, [nom]]) => [norm(nom), code]));
for (const forme of fra.objects.fra.geometries) {
  const nom = CORR[norm(forme.properties.name)] || forme.properties.name,
    code = parNom.get(norm(nom));
  if (!code) throw new Error("département inconnu : " + forme.properties.name);
  forme.properties = Object.fromEntries(CLES_D_UN_DEPARTEMENT.map((cle, rang) => [cle, [code, ...DEP[code]][rang]]));
  delete forme.id;
}
fra.objects = { dep: fra.objects.fra };

/* ---------- monde (1:110 M) et Europe (1:50 M, découpée) ---------- */
/* L'Europe s'arrête à l'Oural : à l'ouest de cette ligne (la crête, puis la frontière du Kazakhstan), la Russie est en Europe.
   La ligne laisse à l'ouest la Nouvelle-Zemble, à l'est la presqu'île de Yamal. */
const EUROPE_JUSQU_A_L_OURAL = [
  [75, 83],
  [72, 77],
  [64.5, 73],
  [65.5, 70.5],
  [66.2, 68.5],
  [65.5, 67.5],
  [62.5, 66],
  [60, 65],
  [59.2, 62],
  [59.5, 60],
  [59, 58],
  [60, 56.5],
  [59, 55],
  [58.7, 53],
  [58.6, 51],
  [58.6, 38],
  [10, 38],
  [10, 83],
];
/** Ramène d'un seul côté un anneau qui franchit l'antiméridien (la Tchoukotka passe au-delà de 180°) : sans cela, un découpage
 *  « à plat » fabrique une bande parasite et perd la côte arctique, et une petite île devient le globe entier sauf elle. */
function recoller(anneau) {
  const longitudes = anneau.map(point => point[0]);
  return Math.max(...longitudes) - Math.min(...longitudes) > 180
    ? anneau.map(([x, y]) => [x < 0 ? x + 360 : x, y])
    : anneau;
}
/** Écrit les pays de world-atlas en GeoJSON, chaque anneau d'un seul côté de l'antiméridien. L'Antarctique fait le tour du pôle :
 *  il reste comme il est. */
function paysRecolles(fichier, sortie) {
  const topologie = lire(path.join(PAQUETS, "world-atlas", fichier)),
    collection = topojson.feature(topologie, topologie.objects.countries);
  collection.features.forEach(entite => {
    const forme = entite.geometry;
    if (!forme) return;
    entite.properties = { ...entite.properties, wid: entite.id };
    if (entite.properties.name === "Antarctica") return;
    if (forme.type === "Polygon") forme.coordinates = forme.coordinates.map(recoller);
    else if (forme.type === "MultiPolygon")
      forme.coordinates = forme.coordinates.map(polygone => polygone.map(recoller));
  });
  writeFileSync(sortie, JSON.stringify(collection));
}
/** Remet à chaque pays le numéro que mapshaper a gardé parmi ses propriétés. */
function remettreLesNumeros(topologie) {
  for (const objet of Object.values(topologie.objects))
    for (const forme of objet.geometries) forme.id = forme.properties?.wid;
  return topologie;
}
paysRecolles("countries-110m.json", "/tmp/pays110.json");
paysRecolles("countries-50m.json", "/tmp/pays50.json");
writeFileSync(
  "/tmp/oural.json",
  JSON.stringify({ type: "Polygon", coordinates: [[...EUROPE_JUSQU_A_L_OURAL, EUROPE_JUSQU_A_L_OURAL[0]]] })
);
mapshaper(
  "/tmp/pays110.json",
  "-rename-layers",
  "countries",
  "-filter",
  `wid === "${RUSSIE}"`,
  "+",
  "name=russieDEurope",
  "-filter",
  "true",
  "+",
  "name=russieDAsie",
  "-clip",
  "/tmp/oural.json",
  "target=russieDEurope",
  "-erase",
  "/tmp/oural.json",
  "target=russieDAsie",
  "-o",
  "format=topojson",
  "quantization=8500",
  "target=*",
  "/tmp/monde.json"
);
mapshaper(
  "/tmp/pays50.json",
  "-rename-layers",
  "countries",
  "-clip",
  "bbox=-32,26,65,72",
  "-simplify",
  "30%",
  "keep-shapes",
  "-o",
  "format=topojson",
  "quantization=10000",
  "/tmp/europe.json"
);
const mondeT = remettreLesNumeros(lire("/tmp/monde.json")),
  europeT = remettreLesNumeros(lire("/tmp/europe.json")),
  { russieDEurope, russieDAsie } = mondeT.objects;
EUROPE_EN_COURS = europeT;
corrigerLesTerritoires(mondeT);
corrigerLesTerritoires(europeT);
separerLaGuyane(mondeT);
const monde = nommer(mondeT, "countries"),
  europe = nommer(europeT, "countries");

/* ---------- tracés simplifiés (longitude, latitude) ---------- */
const FLEUVES_FR = {
  Seine: [
    [4.72, 47.49],
    [4.57, 47.86],
    [4.38, 48.11],
    [4.08, 48.3],
    [3.72, 48.52],
    [3.5, 48.49],
    [2.95, 48.38],
    [2.66, 48.54],
    [2.48, 48.61],
    [2.35, 48.85],
    [2.25, 48.9],
    [2.09, 48.9],
    [1.71, 48.99],
    [1.49, 49.09],
    [1.41, 49.25],
    [1.01, 49.29],
    [1.1, 49.44],
    [0.8, 49.43],
    [0.4, 49.44],
    [0.12, 49.46],
  ],
  Loire: [
    [4.22, 44.84],
    [3.9, 45.03],
    [4.07, 46.04],
    [3.98, 46.48],
    [3.46, 46.83],
    [3.16, 46.99],
    [3.02, 47.18],
    [2.63, 47.69],
    [1.9, 47.9],
    [1.33, 47.59],
    [0.69, 47.39],
    [-0.08, 47.26],
    [-0.55, 47.39],
    [-1.18, 47.37],
    [-1.55, 47.21],
    [-2.2, 47.28],
  ],
  Garonne: [
    [0.85, 42.75],
    [0.72, 43.11],
    [1.33, 43.46],
    [1.43, 43.6],
    [1.08, 44.08],
    [0.62, 44.2],
    [0.17, 44.5],
    [-0.25, 44.55],
    [-0.57, 44.84],
    [-0.55, 45.03],
    [-0.75, 45.3],
    [-1.05, 45.58],
  ],
  Dordogne: [
    [2.81, 45.53],
    [2.5, 45.4],
    [1.94, 45.09],
    [1.48, 44.9],
    [0.48, 44.85],
    [-0.04, 44.85],
    [-0.24, 44.92],
    [-0.55, 45.03],
  ],
  Rhône: [
    [6.15, 46.2],
    [5.83, 46.11],
    [5.83, 45.96],
    [5.7, 45.75],
    [5.3, 45.8],
    [4.83, 45.75],
    [4.87, 45.52],
    [4.89, 44.93],
    [4.75, 44.56],
    [4.81, 43.95],
    [4.63, 43.68],
    [4.8, 43.35],
  ],
  Saône: [
    [6.18, 48.1],
    [5.59, 47.45],
    [5.39, 47.19],
    [4.86, 46.78],
    [4.91, 46.56],
    [4.83, 46.31],
    [4.83, 45.75],
  ],
  Rhin: [
    [9.17, 47.66],
    [8.63, 47.7],
    [7.59, 47.56],
    [7.8, 48.57],
    [8.23, 48.97],
    [8.35, 49.01],
    [8.45, 49.49],
    [8.27, 50.0],
    [7.6, 50.36],
    [6.96, 50.94],
    [6.77, 51.23],
    [6.1, 51.85],
    [4.2, 51.9],
  ],
  Meuse: [
    [5.62, 48.0],
    [5.7, 48.36],
    [5.59, 48.76],
    [5.38, 49.16],
    [4.94, 49.7],
    [4.72, 49.77],
    [4.83, 50.14],
    [4.87, 50.47],
    [5.57, 50.63],
    [5.69, 50.85],
    [6.17, 51.37],
    [5.5, 51.75],
    [4.6, 51.85],
  ],
  Moselle: [
    [6.85, 47.88],
    [6.59, 48.02],
    [6.45, 48.17],
    [5.89, 48.68],
    [6.06, 48.9],
    [6.17, 49.12],
    [6.17, 49.36],
    [6.36, 49.47],
    [6.64, 49.75],
    [7.6, 50.36],
  ],
};
const RELIEF_FR = {
  Alpes: [
    [6.05, 46.35],
    [6.8, 46.4],
    [7.05, 45.9],
    [7.15, 45.25],
    [6.95, 44.65],
    [7.6, 44.15],
    [7.05, 43.8],
    [6.45, 43.9],
    [5.75, 44.15],
    [5.45, 44.65],
    [5.6, 45.15],
    [5.75, 45.65],
  ],
  Pyrénées: [
    [-1.75, 43.3],
    [-1.0, 43.12],
    [0.0, 42.97],
    [1.0, 42.78],
    [2.0, 42.57],
    [3.05, 42.47],
    [2.5, 42.33],
    [1.5, 42.42],
    [0.5, 42.6],
    [-0.5, 42.8],
    [-1.5, 43.03],
  ],
  "Massif central": [
    [2.1, 46.1],
    [3.0, 46.25],
    [3.9, 45.95],
    [4.5, 45.4],
    [4.4, 44.6],
    [3.9, 44.0],
    [3.3, 43.6],
    [2.5, 43.6],
    [2.0, 44.0],
    [1.6, 44.8],
    [1.6, 45.5],
  ],
  Jura: [
    [5.4, 46.25],
    [5.9, 46.15],
    [6.6, 46.75],
    [7.0, 47.35],
    [6.8, 47.5],
    [6.3, 47.2],
    [5.8, 46.8],
  ],
  Vosges: [
    [6.65, 47.78],
    [7.15, 47.78],
    [7.35, 48.4],
    [7.2, 48.9],
    [7.0, 48.95],
    [6.85, 48.4],
    [6.55, 48.0],
  ],
};
const VILLES_FR = [
  ["Paris", 2.35, 48.86, 1],
  ["Lyon", 4.84, 45.76, 1],
  ["Marseille", 5.37, 43.3, 1],
  ["Toulouse", 1.44, 43.6, 1],
  ["Bordeaux", -0.58, 44.84, 1],
  ["Lille", 3.06, 50.63, 1],
  ["Nantes", -1.55, 47.22, 1],
  ["Strasbourg", 7.75, 48.58, 1],
  ["Rennes", -1.68, 48.11, 1],
  ["Rouen", 1.1, 49.44, 1],
  ["Orléans", 1.91, 47.9, 1],
  ["Dijon", 5.04, 47.32, 1],
  ["Ajaccio", 8.74, 41.93, 1],
  ["Nice", 7.26, 43.7, 2],
  ["Montpellier", 3.88, 43.61, 2],
  ["Metz", 6.18, 49.12, 2],
  ["Nancy", 6.18, 48.69, 2],
  ["Brest", -4.49, 48.39, 2],
  ["Clermont-Ferrand", 3.09, 45.78, 2],
  ["Limoges", 1.26, 45.83, 2],
  ["Tours", 0.69, 47.39, 2],
  ["Grenoble", 5.72, 45.19, 2],
  ["Reims", 4.03, 49.26, 2],
  ["Le Havre", 0.11, 49.49, 2],
  ["Caen", -0.37, 49.18, 2],
  ["Amiens", 2.3, 49.89, 2],
  ["Besançon", 6.02, 47.24, 2],
  ["Poitiers", 0.34, 46.58, 2],
  ["Perpignan", 2.9, 42.7, 2],
  ["Pau", -0.37, 43.3, 2],
  ["Saint-Étienne", 4.39, 45.43, 2],
  ["Toulon", 5.93, 43.12, 2],
];
const MERS = {
  france: [
    ["Manche", -1.4, 50.05],
    ["Mer du Nord", 2.5, 51.55],
    ["Océan Atlantique", -3.4, 45.4],
    ["Mer Méditerranée", 5.6, 42.75],
  ],
  europe: [
    ["Océan Atlantique", -20, 47],
    ["Mer du Nord", 3.5, 56.2],
    ["Mer Baltique", 19.5, 57.7],
    ["Mer Méditerranée", 17, 35.6],
    ["Mer Noire", 34, 43.3],
    ["Mer de Norvège", 3, 67],
    ["Mer Caspienne", 50.8, 42.2],
  ],
  monde: [
    ["Océan Pacifique", -145, 5],
    ["Océan Pacifique", 165, 15],
    ["Océan Atlantique", -35, 20],
    ["Océan Atlantique", -20, -25],
    ["Océan Indien", 78, -20],
    ["Océan Arctique", 0, 84],
    ["Océan Austral", 30, -60],
  ],
};
const CONTINENTS = {
  europe: "Europe",
  afrique: "Afrique",
  asie: "Asie",
  "amerique-nord": "Amérique du Nord",
  "amerique-sud": "Amérique du Sud",
  oceanie: "Océanie",
  antarctique: "Antarctique",
};
ajouterLesContinents(monde, russieDEurope.geometries, russieDAsie.geometries);
const arrondir = points => points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
const sortie = {
  france: fra,
  regions: REG,
  monde,
  europe,
  capitales: caps,
  continents: CONTINENTS,
  villesFr: VILLES_FR,
  fleuvesFr: Object.fromEntries(Object.entries(FLEUVES_FR).map(([nom, points]) => [nom, arrondir(points)])),
  reliefFr: RELIEF_FR,
  mers: MERS,
  sources:
    "Contient des informations issues de world-countries (© Mohammed Le Doze), disponibles sous la licence Open " +
    "Database License (ODbL) 1.0 (https://opendatacommons.org/licenses/odbl/1-0/) : la table des noms, continents " +
    "et codes des pays de ce fichier est diffusée sous cette licence. " +
    "Frontières : Natural Earth (domaine public), par world-atlas (ISC) et datamaps (MIT). " +
    "Capitales : Natural Earth (domaine public). " +
    "Fleuves, reliefs, villes et mers : tracés simplifiés de Glacis (GPL-3.0-or-later). " +
    "Détails : vendor/geo/LICENCES.txt.",
};
writeFileSync(SORTIE, JSON.stringify(sortie));
console.log(
  "vendor/geo/cartes.json :",
  Math.round(JSON.stringify(sortie).length / 1024),
  "Ko,",
  Object.keys(caps).length,
  "capitales"
);

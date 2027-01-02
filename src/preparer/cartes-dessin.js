/* PRÉPARER › CARTES : LE DESSIN (SVG en mm) ET LA LISTE DES ÉLÉMENTS NOMMÉS
   La carte en SVG : fond, zones coloriées ou en trames, frontières, relief et fleuves, villes, capitales, mers, repères,
   noms ou numéros des zones, outre-mer en cartouches ; et la liste des éléments nommés qui sert de corrigé et d'étiquettes.
   Couche : fonctions (preparer/) ; emploie les couches de géographie (cartes-geographie.js), d3-geo (Geo) et le socle ;
     reçoit la carte (Cartes) en argument : il n'importe pas cartes.js (qui l'emploie).
   Données : aucune en propre ; lit les réglages et les données géographiques qu'on lui donne.
   Accroches : aucune.
   Pourquoi ainsi : sorti de cartes.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md § 2) ; les
     fonctions reçoivent la carte au lieu de « this » pour rester des fonctions libres, typées sans objet-partie. */
import { esc } from "../coeur/page.js";
import { couchesGeo, couleurs, COULEURS_REGIONS_DE_CARTE, projection, zonesNumerotees } from "./cartes-geographie.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les couleurs d'une carte : trames, eau, relief, lieux et leurs noms. */
const COULEURS_CARTE = Object.freeze({
  trame: "#555",
  trameFine: "#666",
  trameRelief: "#777",
  cadre: "#7d8793",
  eau: "#e3f1fb",
  fondDeCarte: "#fbfaf4",
  terreVoisine: "#efefea",
  terreVoisineSansCouleur: "#fafafa",
  relief: "#b98a5a",
  fleuve: "#2f6fd6",
  fleuveSansCouleur: "#333",
  pointDeVille: "#c23b3b",
  etoileDeRepere: "#e0761e",
  repere: "#7a3c0a",
  nomDeFleuve: "#1f4fa8",
  nomDeRelief: "#6b4a2b",
  nomDeCapitale: "#8c2020",
  nomDeMer: "#2a6fb0",
});

/** @typedef {import("./cartes.js").ReglagesDeCarte} ReglagesDeCarte */
/** @typedef {import("./cartes.js").CouchesChoisies} CouchesChoisies */
/** @typedef {import("./cartes.js").MembresDeCartes} MembresDeCartes */
/** @typedef {import("./cartes.js").DonneesGeo} DonneesGeo */
/** @typedef {import("./cartes.js").LieuDeCarte} LieuDeCarte */
/** @typedef {import("./cartes.js").ElementDeCarte} ElementDeCarte */
/** @typedef {import("./cartes.js").ElementPlace} ElementPlace */
/** @typedef {import("./cartes.js").ParametresDeCarte} ParametresDeCarte */
/** @typedef {import("./cartes.js").InfosDeCarte} InfosDeCarte */
/** @typedef {import("./cartes.js").ZoneDeCarte} ZoneDeCarte */

/** Les huit trames (noir et blanc) et la trame du relief, définies une fois dans chaque dessin. */
const TRAMES = `<pattern id="carteTrame0" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.4" \
stroke="${COULEURS_CARTE.trame}" stroke-width=".35"/></pattern>
    <pattern id="carteTrame1" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".35" fill="${COULEURS_CARTE.trame}"/></pattern>
    <pattern id="carteTrame2" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 0H2.6M0 0V2.6" stroke="${COULEURS_CARTE.trameFine}" stroke-width=".25" fill="none"/></pattern>
    <pattern id="carteTrame3" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><path d="M0 0V2.2" stroke="${COULEURS_CARTE.trame}" stroke-width=".3"/></pattern>
    <pattern id="carteTrame4" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H2.6M0 0V2.6" \
stroke="${COULEURS_CARTE.trame}" stroke-width=".3" fill="none"/></pattern>
    <pattern id="carteTrame5" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><path d="M0 1.1H2.2" stroke="${COULEURS_CARTE.trame}" stroke-width=".3"/></pattern>
    <pattern id="carteTrame6" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".7" fill="none" stroke="${COULEURS_CARTE.trame}" stroke-width=".25"/></pattern>
    <pattern id="carteTrame7" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="${COULEURS_PREPARER.papier}"/></pattern>
    <pattern id="carteTrameRelief" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".45" fill="${COULEURS_CARTE.trameRelief}"/></pattern>`;

// la référence à l'une des huit trames (carteTrame0 à carteTrame7) du fond noir et blanc
/** @param {number} indice @returns {string} */
const urlTrame = indice => `url(#carteTrame${indice})`;

/* pour chaque sorte d'objet, la case qui dit si on écrit son nom (les repères ont toujours le leur) */
const CASE_DES_NOMS = new Map([
  ["zone", "nomsZones"],
  ["fleuve", "nomsFleuves"],
  ["relief", "nomsRelief"],
  ["ville", "nomsVilles"],
  ["capitale", "nomsCapitales"],
  ["mer", "nomsMers"],
]);

/** Les noms de cette sorte d'objet sont-ils cochés dans les couches ?
 *  @param {string} type @param {CouchesChoisies} couches @returns {boolean} */
function nomsCoches(type, couches) {
  const cle = CASE_DES_NOMS.get(type);
  return cle ? /** @type {boolean} */ (couches[cle]) : true;
}

/** Le fond d'une zone : couleur ou trame (noir et blanc) si les zones sont coloriées, sinon un fond clair.
 *  @param {boolean} avecZones @param {boolean} enCouleur @param {number} colonne @returns {string} */
function remplissageDeZone(avecZones, enCouleur, colonne) {
  if (!avecZones) return enCouleur ? COULEURS_CARTE.fondDeCarte : COULEURS_PREPARER.papier;
  return enCouleur ? COULEURS_REGIONS_DE_CARTE[colonne] : urlTrame(colonne % 8);
}

/** Les mers à nommer sur ce fond de carte. @param {DonneesGeo} base @param {boolean} france @param {string} fond
 *  @returns {LieuDeCarte[]} */
function mersDuFond(base, france, fond) {
  if (france) return base.mers.france;
  if (fond === "monde") return base.mers.monde;
  return base.mers.europe;
}

/** La taille du nom des zones : plus petite sur les fonds chargés (départements, continent, Europe).
 *  @param {string} fond @returns {number} */
function tailleDuNomDesZones(fond) {
  if (fond === "france-dep") return 2.2;
  if (fond === "continent") return 2.3;
  if (fond === "europe") return 2.4;
  return 3.4;
}

/** Le point d'une ville (plus gros pour Paris) ou le carré rouge d'une capitale. @param {ElementPlace} objet @returns {string} */
function pointDeVilleHtml(objet) {
  if (objet.type === "capitale")
    return (
      `<rect x="${(objet.x - 0.9).toFixed(2)}" y="${(objet.y - 0.9).toFixed(2)}" width="1.8" height="1.8" ` +
      `fill="${COULEURS_CARTE.pointDeVille}" stroke="${COULEURS_PREPARER.papier}" stroke-width=".25"/>`
    );
  return (
    `<circle cx="${objet.x.toFixed(2)}" cy="${objet.y.toFixed(2)}" r="${objet.n === "Paris" ? 1.2 : 0.9}" ` +
    `fill="${COULEURS_PREPARER.encre}" stroke="${COULEURS_PREPARER.papier}" stroke-width=".25"/>`
  );
}

/* La Guyane est étroite : au centre, son nom couvrait celui du Suriname. En millimètres, vers le bas. */
const NOM_DESCENDU = /** @type {Record<string, number>} */ ({ GUF: 3 });

/** Le nom d'une zone, écrit en son centre, détouré de blanc. @param {ElementPlace} objet @param {number} taille
 *  @param {string|undefined} nom @returns {string} */
function nomDeZoneHtml(objet, taille, nom) {
  return (
    `<text x="${objet.x.toFixed(2)}" y="${(objet.y + taille * 0.35 + (NOM_DESCENDU[objet.code || ""] || 0)).toFixed(2)}" font-size="${taille}" ` +
    `text-anchor="middle" font-weight="700" fill="${COULEURS_PREPARER.encre}" paint-order="stroke" stroke="${COULEURS_PREPARER.papier}" ` +
    `stroke-width="${taille * 0.22}" stroke-opacity=".75">${esc(nom)}</text>`
  );
}

/** Le numéro d'une zone dans un rond (plus petit pour les départements). @param {ElementPlace} objet
 *  @param {boolean} departements @returns {string} */
function numeroDeZoneHtml(objet, departements) {
  return (
    `<g><circle cx="${objet.x.toFixed(2)}" cy="${objet.y.toFixed(2)}" r="${departements ? 1.7 : 2.4}" ` +
    `fill="${COULEURS_PREPARER.papier}" stroke="${COULEURS_PREPARER.encre}" stroke-width=".25"/>` +
    `<text x="${objet.x.toFixed(2)}" y="${(objet.y + (departements ? 0.7 : 1)).toFixed(2)}" ` +
    `font-size="${departements ? 2 : 2.8}" text-anchor="middle" font-weight="700">${objet.numero}</text></g>`
  );
}

/** Le style du nom selon la sorte d'objet : taille, couleur, italique, graisse.
 *  @type {Map<string, [number, string, string, number]>} */
const STYLES_DES_NOMS = new Map([
  ["fleuve", [2.6, COULEURS_CARTE.nomDeFleuve, "italic", 400]],
  ["relief", [2.8, COULEURS_CARTE.nomDeRelief, "italic", 700]],
  ["ville", [2.4, COULEURS_PREPARER.encre, "normal", 700]],
  ["capitale", [2.2, COULEURS_CARTE.nomDeCapitale, "normal", 700]],
  ["mer", [3, COULEURS_CARTE.nomDeMer, "italic", 400]],
  ["repere", [2.5, COULEURS_CARTE.repere, "normal", 700]],
]);

/** Le nom d'un objet de la carte : villes, capitales et repères à droite du point ; les autres centrés.
 *  @param {ElementPlace} objet @param {boolean} enCouleur @returns {string} */
function texteDEtiquetteHtml(objet, enCouleur) {
  const styleTexte = /** @type {[number, string, string, number]} */ (STYLES_DES_NOMS.get(objet.type));
  let dx = 0;
  if (objet.type === "ville" || objet.type === "capitale") dx = 1.4;
  else if (objet.type === "repere") dx = 2;
  const ancre = dx ? "start" : "middle";
  return (
    `<text x="${(objet.x + dx).toFixed(2)}" y="${(objet.y + (dx ? 0.8 : 1)).toFixed(2)}" font-size="${styleTexte[0]}" ` +
    `text-anchor="${ancre}" fill="${enCouleur ? styleTexte[1] : COULEURS_PREPARER.encre}" font-style="${styleTexte[2]}" ` +
    `font-weight="${styleTexte[3]}" paint-order="stroke" stroke="${COULEURS_PREPARER.papier}" stroke-width="${styleTexte[0] * 0.25}" ` +
    `stroke-opacity=".8"${objet.type === "mer" ? ' letter-spacing=".4"' : ""}>${esc(objet.n)}</text>`
  );
}

/** Une ligne de la légende du corrigé : le numéro et le nom (et le code d'un département).
 *  @param {ElementDeCarte} zone @param {boolean} departements @returns {string} */
function numeroDeLaLegendeHtml(zone, departements) {
  return `<span><b>${zone.numero}</b> ${esc(zone.n)}${departements ? ` (${esc(zone.code)})` : ""}</span>`;
}

/** relief et fleuves (France) (P : la carte, ses données et sa projection)
 *  @param {MembresDeCartes} cartes la carte @param {string[]} dessin @param {ElementDeCarte[]} items
 *  @param {ParametresDeCarte} parametres */
function reliefFleuves(cartes, dessin, items, parametres) {
  const { D: base, k, enCouleur, france, proj, path } = parametres;
  if (france && k.relief)
    for (const [n, pts] of Object.entries(base.reliefFr)) {
      const geometrie = cartes.remettre({ type: "Polygon", coordinates: [[...pts, pts[0]]] }),
        centre = path.centroid(geometrie);
      dessin.push(
        `<path d="${path(geometrie)}" fill="${enCouleur ? COULEURS_CARTE.relief : "url(#carteTrameRelief)"}" fill-opacity="${enCouleur ? 0.5 : 0.8}" stroke="none"/>`
      );
      items.push({ type: "relief", n, x: centre[0], y: centre[1] });
    }
  if (france && k.fleuves)
    for (const [n, pts] of Object.entries(base.fleuvesFr)) {
      const geometrie = { type: "LineString", coordinates: pts },
        mid = proj(pts[Math.floor(pts.length / 2)]);
      dessin.push(
        `<path d="${path(geometrie)}" fill="none" stroke="${enCouleur ? COULEURS_CARTE.fleuve : COULEURS_CARTE.fleuveSansCouleur}" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round"/>`
      );
      if (mid) items.push({ type: "fleuve", n, x: mid[0], y: mid[1] });
    }
}

/** villes, capitales, mers, repères : leur place sur la carte
 *  @param {ElementDeCarte[]} items @param {ParametresDeCarte} parametres */
function lieux(items, parametres) {
  const { modele, C: couches, D: base, k, france, W: largeurCarte, H: hauteurCarte, proj } = parametres;
  if (france && k.villes)
    base.villesFr
      .filter(ville => ville[3] <= k.villesNiv)
      .forEach(([nom, longitude, latitude]) => {
        const point = proj([longitude, latitude]);
        if (point) items.push({ type: "ville", n: nom, x: point[0], y: point[1] });
      });
  if (!france && k.capitales)
    couches.zones.forEach(zone => {
      const capitale = base.capitales[zone.code];
      if (!capitale) return;
      const point = proj([capitale[1], capitale[2]]);
      if (point && point[0] > 0 && point[0] < largeurCarte && point[1] > 0 && point[1] < hauteurCarte)
        items.push({ type: "capitale", n: capitale[0], x: point[0], y: point[1] });
    });
  if (k.mers) {
    const mers = mersDuFond(base, france, modele.fond);
    mers.forEach(([mer, longitude, latitude]) => {
      const point = proj([longitude, latitude]);
      if (point && point[0] > 4 && point[0] < largeurCarte - 4 && point[1] > 4 && point[1] < hauteurCarte - 4)
        items.push({ type: "mer", n: mer, x: point[0], y: point[1] });
    });
  }
  (modele.reperes || []).forEach(repere => {
    const point = proj([repere.longitude, repere.latitude]);
    if (point) items.push({ type: "repere", n: repere.n, x: point[0], y: point[1] });
  });
}

/** les étiquettes de la carte : noms, numéros, villes, capitales, repères (X : la carte et ses réglages)
 *  @param {string[]} dessin @param {ElementPlace[]} items @param {InfosDeCarte} infos */
function etiquettes(dessin, items, infos) {
  const { modele, k, enCouleur: estEnCouleur, noms, numeros } = infos;
  // taille du nom des zones : plus petite sur les fonds chargés (départements, continent, Europe)
  const fsZ = tailleDuNomDesZones(modele.fond);
  const nomZ = /** @param {ElementDeCarte} zone */ zone =>
    modele.fond === "france-dep" && modele.nomsDep === "codes" ? zone.code : zone.n;
  // un objet de la carte à la fois : son repère (point, carré, étoile) puis son nom
  for (const objet of items) {
    // le nom n'est écrit que si la carte montre les noms et que les noms de cette couche sont cochés
    const nom = noms && nomsCoches(objet.type, k);
    if (objet.type === "ville" || objet.type === "capitale") dessin.push(pointDeVilleHtml(objet));
    if (objet.type === "repere")
      dessin.push(
        `<path d="M${objet.x} ${objet.y - 2.2}l.65 1.4 1.55.15-1.15 1.05.35 1.55-1.4-.8-1.4.8.35-1.55-1.15-1.05 1.55-.15z" \
fill="${COULEURS_CARTE.etoileDeRepere}" stroke="${COULEURS_CARTE.repere}" stroke-width=".2"/>`
      );
    // zone : nom au centre (si elle est assez grande, ou pour les départements) ; sans nom, un numéro dans un rond si la carte est numérotée
    if (objet.type === "zone") {
      // la mise en forme automatique déplace la conversion de type hors de ses parenthèses : on la laisse telle quelle
      // prettier-ignore
      if (nom && (/** @type {number} */ (objet.aire) > 6 || modele.fond === "france-dep"))
        dessin.push(nomDeZoneHtml(objet, fsZ, nomZ(objet)));
      else if (!nom && numeros) dessin.push(numeroDeZoneHtml(objet, modele.fond === "france-dep"));
      continue;
    }
    if (!nom) continue;
    dessin.push(texteDEtiquetteHtml(objet, estEnCouleur));
  }
}

/** l'outre-mer en cartouches, à gauche de la carte de France (zl : les zones déjà numérotées)
 *  @param {string[]} dessin @param {ElementDeCarte[]} items @param {ElementPlace[]} zonesLisibles
 *  @param {InfosDeCarte} infos */
function outreMer(dessin, items, zonesLisibles, infos) {
  const { modele, C: couches, k, enCouleur: estEnCouleur, H: hauteurCarte, decalageX, noms, numeros } = infos;
  const h = (hauteurCarte - 8) / 5;
  /** @type {ZoneDeCarte[]} */ (couches.drom).forEach((dom, i) => {
    const y = 2 + i * (h + 1),
      projectionDrom = Geo.geoMercator().fitExtent(
        [
          [3, y + 3],
          [decalageX - 3, y + h - 5],
        ],
        dom.geo
      ),
      trace = Geo.geoPath(projectionDrom),
      centre = trace.centroid(dom.geo);
    /** @type {string} */
    let fondDuCartouche = COULEURS_CARTE.fondDeCarte;
    if (k.zones)
      fondDuCartouche = estEnCouleur ? COULEURS_REGIONS_DE_CARTE[i % COULEURS_REGIONS_DE_CARTE.length] : urlTrame(i);
    dessin.push(
      `<rect x="1" y="${y}" width="${decalageX - 2}" height="${h}" fill="${estEnCouleur ? COULEURS_CARTE.eau : COULEURS_PREPARER.papier}" stroke="${COULEURS_CARTE.cadre}" stroke-width=".25"/>`
    );
    dessin.push(
      `<path d="${trace(dom.geo)}" fill="${fondDuCartouche}" stroke="${COULEURS_PREPARER.encreArdoise}" stroke-width=".25"/>`
    );
    if (noms && k.nomsZones)
      dessin.push(
        `<text x="${decalageX / 2}" y="${y + h - 1.4}" font-size="2.2" text-anchor="middle" font-weight="700">` +
          `${esc(modele.fond === "france-dep" && modele.nomsDep === "codes" ? dom.code : dom.n)}</text>`
      );
    else if (!noms && numeros) {
      const numero = zonesLisibles.length + i + 1;
      dessin.push(
        `<circle cx="${centre[0].toFixed(2)}" cy="${centre[1].toFixed(2)}" r="2" fill="${COULEURS_PREPARER.papier}" stroke="${COULEURS_PREPARER.encre}" stroke-width=".25"/>` +
          `<text x="${centre[0].toFixed(2)}" y="${(centre[1] + 0.8).toFixed(2)}" font-size="2.3" text-anchor="middle" font-weight="700">${numero}</text>`
      );
      items.push({ type: "zone", n: dom.n, code: dom.code, numero: numero });
    } else if (noms) items.push({ type: "zone", n: dom.n, code: dom.code });
  });
}

/** ----- la carte (SVG en mm) et la liste des éléments nommés -----
 *  @param {MembresDeCartes} cartes la carte @param {ReglagesDeCarte} modele @param {number} largeurCarte
 *  @param {number} hauteurCarte @param {{noms: boolean, numeros: boolean}} options @returns {{svg: string, items: ElementDeCarte[]}} */
function carteEnSvg(cartes, modele, largeurCarte, hauteurCarte, { noms, numeros }) {
  const geo = Geo,
    base = cartes.D(),
    couches = couchesGeo(cartes, modele),
    enCouleur = modele.couleur,
    k = modele.couches,
    france = cartes.estFrance(modele);
  const avecDrom = france && k.drom,
    decalageX = avecDrom ? 30 : 0;
  const proj = projection(cartes, modele, couches, decalageX + 2, 2, largeurCarte - decalageX - 4, hauteurCarte - 4),
    path = geo.geoPath(proj);
  cartes.proj = proj;
  cartes.projBox = [largeurCarte, hauteurCarte];
  const dessin = [
    `<svg viewBox="0 0 ${largeurCarte} ${hauteurCarte}" width="${largeurCarte}mm" height="${hauteurCarte}mm" class="carteDessinSvg" font-family="Glacis Lecture">` +
      `<defs>${TRAMES}<clipPath id="carteClipDessin"><rect width="${largeurCarte}" height="${hauteurCarte}"/></clipPath>` +
      `</defs><g clip-path="url(#carteClipDessin)">`,
  ];
  dessin.push(
    `<rect width="${largeurCarte}" height="${hauteurCarte}" fill="${enCouleur ? COULEURS_CARTE.eau : COULEURS_PREPARER.papier}"/>`
  );
  if (modele.fond === "monde")
    dessin.push(
      `<path d="${path({ type: "Sphere" })}" fill="${enCouleur ? COULEURS_CARTE.eau : COULEURS_PREPARER.papier}" stroke="${COULEURS_CARTE.cadre}" stroke-width=".3"/>`
    );
  for (const objet of couches.contexte || [])
    dessin.push(
      `<path d="${path(objet)}" fill="${enCouleur ? COULEURS_CARTE.terreVoisine : COULEURS_CARTE.terreVoisineSansCouleur}" stroke="${COULEURS_PREPARER.traitLeger}" stroke-width=".2"/>`
    );
  const colonnes = couleurs(couches.zones, path),
    items = /** @type {ElementDeCarte[]} */ ([]);
  couches.zones.forEach((zone, i) => {
    const fill = remplissageDeZone(k.zones, enCouleur, colonnes[i]);
    dessin.push(
      `<path d="${path(zone.geo)}" fill="${fill}" stroke="${COULEURS_PREPARER.encreArdoise}" stroke-width="${modele.fond === "france-dep" ? 0.22 : 0.32}" stroke-linejoin="round"/>`
    );
  });
  if (couches.frontieres)
    dessin.push(
      `<path d="${path(couches.frontieres)}" fill="none" stroke="${COULEURS_PREPARER.papier}" stroke-width=".25" opacity=".9"/>`
    );
  const parametres = {
    modele,
    C: couches,
    D: base,
    k,
    enCouleur: enCouleur,
    france,
    W: largeurCarte,
    H: hauteurCarte,
    proj,
    path,
  };
  reliefFleuves(cartes, dessin, items, parametres);
  /* zones : noms ou numéros */
  const zonesLisibles = zonesNumerotees(couches.zones, path, largeurCarte, hauteurCarte);
  items.push(...zonesLisibles);
  lieux(items, parametres);
  const infos = {
    modele,
    C: couches,
    k,
    enCouleur: enCouleur,
    W: largeurCarte,
    H: hauteurCarte,
    decalageX,
    noms,
    numeros,
  };
  etiquettes(dessin, /** @type {ElementPlace[]} */ (items), infos); // ici, tous les objets ont leur place
  if (avecDrom) outreMer(dessin, items, zonesLisibles, infos);
  dessin.push(
    `</g><rect width="${largeurCarte}" height="${hauteurCarte}" fill="none" stroke="${COULEURS_PREPARER.encreArdoise}" stroke-width=".4"/></svg>`
  );
  return { svg: dessin.join(""), items };
}

export { nomsCoches, numeroDeLaLegendeHtml, carteEnSvg };

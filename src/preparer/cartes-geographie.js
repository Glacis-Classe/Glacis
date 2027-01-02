/* PRÉPARER › CARTES : LES COUCHES DE GÉOGRAPHIE
   Les formes à dessiner selon le fond de carte (France en régions ou départements, Europe, monde, un continent) : zones,
   décor, frontières, cadre, outre-mer ; la projection d3-geo qui les place dans la page ; le coloriage (deux zones voisines
   n'ont jamais la même couleur) et la numérotation des zones.
   Couche : fonctions (preparer/) ; emploie d3-geo (Geo, vendor/geo/geo.min.js) ; reçoit la carte (Cartes) en argument : il
     n'importe pas cartes.js (qui l'emploie).
   Données : lit les données géographiques de la page par Cartes.D (coeur/geo-donnees.js) ; garde les dernières couches
     construites dans Cartes._cg.
   Accroches : aucune.
   Pourquoi ainsi : sorti de cartes.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md § 2) ; les
     fonctions reçoivent la carte au lieu de « this » pour rester des fonctions libres, typées sans objet-partie. */

/** @typedef {import("./cartes.js").ReglagesDeCarte} ReglagesDeCarte */
/** @typedef {import("./cartes.js").MembresDeCartes} MembresDeCartes */
/** @typedef {import("./cartes.js").DonneesGeo} DonneesGeo */
/** @typedef {import("./cartes.js").CouchesGeo} CouchesGeo */
/** @typedef {import("./cartes.js").ZoneDeCarte} ZoneDeCarte */
/** @typedef {import("./cartes.js").EntiteGeo} EntiteGeo */
/** @typedef {import("./cartes.js").ObjetGeo} ObjetGeo */
/** @typedef {import("./cartes.js").GeometrieGeo} GeometrieGeo */
/** @typedef {import("./cartes.js").TraceurDeCarte} TraceurDeCarte */
/** @typedef {import("./cartes.js").ProjectionDeCarte} ProjectionDeCarte */
/** @typedef {import("./cartes.js").ElementPlace} ElementPlace */

/** La boîte [ouest, sud, est, nord] de chaque continent. @type {Object<string, number[]>} */
const CA_CONT_BOITE = {
  europe: [-25, 34, 45, 71],
  afrique: [-19, -36, 52, 38],
  asie: [26, -11, 150, 78],
  "amerique-nord": [-168, 7, -52, 83],
  "amerique-sud": [-82, -56, -34, 13],
  oceanie: [112, -48, 179, 0],
};

/** Les huit couleurs des zones (la trame du même rang en noir et blanc). */
const COULEURS_REGIONS_DE_CARTE = Object.freeze([
  "#f6c6a8",
  "#bfe3c0",
  "#c8d8f4",
  "#f7e3a1",
  "#e4c8ee",
  "#bfe7e4",
  "#f4c0cf",
  "#dcd3b8",
]);

/** Fabrique les couches de la France (départements ou régions, pays voisins, outre-mer).
 *  @param {ReglagesDeCarte} modele @param {DonneesGeo} base @returns {CouchesGeo} */
function couchesFrance(modele, base) {
  const geo = Geo;
  const deps = /** @type {EntiteGeo[]} */ (geo.feature(base.france, base.france.objects.dep).features),
    metro = deps.filter(objet => objet.properties.c.length === 2);
  let zones;
  if (modele.fond === "france-dep")
    zones = metro.map(objet => ({ geo: objet, n: objet.properties.n, code: objet.properties.c }));
  else {
    const parR = /** @type {Object<string, {properties: Object<string, string>}[]>} */ ({});
    base.france.objects.dep.geometries.forEach(geometrie => {
      if (geometrie.properties.c.length === 2) (parR[geometrie.properties.r] ||= []).push(geometrie);
    });
    zones = Object.entries(parR).map(([region, geometries]) => ({
      geo: { type: "Feature", geometry: geo.merge(base.france, geometries) },
      n: base.regions[region],
      code: region,
    }));
  }
  const contexte = /** @type {EntiteGeo[]} */ (geo.feature(base.europe, base.europe.objects.countries).features).filter(
    objet => objet.properties.i !== "FRA"
  );
  const drom = deps
    .filter(objet => objet.properties.c.length === 3)
    .map(objet => ({
      geo: objet,
      n: modele.fond === "france-dep" ? objet.properties.n : base.regions[objet.properties.r],
      code: objet.properties.c,
    }));
  return {
    zones,
    contexte,
    drom,
    cadre: {
      type: "MultiPoint",
      coordinates: metro.flatMap(objet => [geo.geoBounds(objet)[0], geo.geoBounds(objet)[1]]),
    },
  };
}

/** Fabrique les couches de la carte (zones, contexte, frontières) selon le fond choisi.
 *  @param {MembresDeCartes} cartes la carte @param {ReglagesDeCarte} modele @returns {CouchesGeo} */
function couchesGeo0(cartes, modele) {
  const base = cartes.D(),
    geo = Geo;
  // France : ses propres couches (régions ou départements)
  if (cartes.estFrance(modele)) return couchesFrance(modele, base);
  // fond : l'Europe (ou le continent Europe) a ses données, tout le reste vient de la carte du monde
  const topologie =
      modele.fond === "europe" || (modele.fond === "continent" && modele.continent === "europe")
        ? base.europe
        : base.monde,
    pays = /** @type {EntiteGeo[]} */ (geo.feature(topologie, topologie.objects.countries).features);
  // monde : une zone par continent, tel que build/geo l'a fait (la Russie coupée à l'Oural) ; l'Antarctique reste en décor
  if (modele.fond === "monde") {
    const continents = /** @type {EntiteGeo[]} */ (geo.feature(topologie, topologie.objects.continents).features);
    return {
      zones: continents
        .filter(continent => continent.properties.k !== "antarctique")
        .map(continent => ({
          geo: continent,
          n: base.continents[continent.properties.k],
          code: continent.properties.k,
        })),
      contexte: pays.filter(objet => objet.properties.k === "antarctique"),
      frontieres: geo.mesh(
        topologie,
        topologie.objects.countries,
        /** @param {object} premier @param {object} second */ (premier, second) => premier !== second
      ),
      cadre: { type: "Sphere" },
    };
  }
  // Europe ou un continent : une zone par pays du continent, les autres pays en décor ; le cadre est la boîte du continent
  const k = modele.fond === "europe" ? "europe" : modele.continent,
    boite = CA_CONT_BOITE[k] || CA_CONT_BOITE.europe;
  const dedans = pays.filter(objet => objet.properties.k === k);
  return {
    zones: dedans.map(objet => ({ geo: objet, n: objet.properties.n, code: objet.properties.i })),
    contexte: pays.filter(objet => objet.properties.k !== k),
    cadre: {
      type: "MultiPoint",
      coordinates: [
        [boite[0], boite[1]],
        [boite[2], boite[1]],
        [boite[0], boite[3]],
        [boite[2], boite[3]],
        [(boite[0] + boite[2]) / 2, boite[1]],
        [(boite[0] + boite[2]) / 2, boite[3]],
        [boite[0], (boite[1] + boite[3]) / 2],
        [boite[2], (boite[1] + boite[3]) / 2],
      ],
    },
    boite,
  };
}

/** Les couches de la carte, redessinées au besoin.
 *  @param {MembresDeCartes} cartes la carte @param {ReglagesDeCarte} modele @returns {CouchesGeo} */
function couchesGeo(cartes, modele) {
  const k = JSON.stringify([modele.fond, modele.continent]);
  if (cartes._cg?.k === k) return cartes._cg.couches;
  const couches = couchesGeo0(cartes, modele);
  [
    ...couches.zones.map(zone => zone.geo),
    ...(couches.contexte || []),
    ...(couches.drom || []).map(dom => dom.geo),
  ].forEach(objet => cartes.remettre(objet));
  /* carte d'un continent : on écarte les morceaux de pays très loin du cadre (ex. extrême-orient russe) */
  if (couches.boite) {
    const boite = couches.boite,
      /** Dit si un polygone est trop loin du pays (outre-mer à écarter). */
      loin = /** @param {number[][][]} poly */ poly => {
        const centre = Geo.geoCentroid({ type: "Polygon", coordinates: poly }),
          abscisses = poly[0].map(sommet => sommet[0]),
          ordonnees = poly[0].map(sommet => sommet[1]);
        return (
          centre[0] < boite[0] - 25 ||
          centre[0] > boite[2] + 40 ||
          (Math.max(...abscisses) - Math.min(...abscisses) > 80 && Math.max(...ordonnees) - Math.min(...ordonnees) < 5)
        );
      }; // ou bande parasite née du découpage
    [...couches.zones.map(zone => zone.geo), ...couches.contexte].forEach(objet => {
      const geometrie = objet.geometry;
      if (geometrie?.type === "MultiPolygon")
        geometrie.coordinates = geometrie.coordinates.filter(polygone => !loin(polygone));
    });
    /* les bords du découpage suivent un parallèle : on les densifie, sinon d3 les trace en arc de grand cercle (pointe en
       « toit »). Un pas de 180 à -180 (l'Antarctique) n'est pas un bord : le densifier ferait le tour du monde, et le pays
       deviendrait le globe entier sauf lui. */
    const dens = /** @param {number[][]} anneau */ anneau =>
        anneau.flatMap((sommet, i) => {
          const suivant = anneau[i + 1];
          const ecart = suivant ? Math.abs(suivant[0] - sommet[0]) : 0;
          if (ecart < 3 || ecart > 180 || Math.abs(suivant[1] - sommet[1]) > 0.01) return [sommet];
          const n = Math.ceil(ecart);
          return Array.from({ length: n }, (_, j) => [sommet[0] + ((suivant[0] - sommet[0]) * j) / n, sommet[1]]);
        }),
      /** Ajoute des points au contour pour le lisser (densification). */
      densG = /** @param {GeometrieGeo|undefined} geometrie */ geometrie => {
        if (geometrie?.type === "Polygon") geometrie.coordinates = geometrie.coordinates.map(dens);
        else if (geometrie?.type === "MultiPolygon")
          geometrie.coordinates = geometrie.coordinates.map(polygone => polygone.map(dens));
      };
    [...couches.zones.map(zone => zone.geo), ...couches.contexte].forEach(objet =>
      densG(/** @type {GeometrieGeo} */ (objet.geometry || objet))
    );
  }
  cartes._cg = { k, couches };
  return couches;
}

/** Choisit la projection de la carte (cadre et orientation).
 *  @param {MembresDeCartes} cartes la carte @param {ReglagesDeCarte} modele @param {CouchesGeo} couches
 *  @param {number} x @param {number} y @param {number} w @param {number} h @returns {ProjectionDeCarte} */
function projection(cartes, modele, couches, x, y, w, h) {
  const geo = Geo;
  let projection;
  if (cartes.estFrance(modele)) projection = geo.geoConicConformal().parallels([44, 49]).rotate([-3, 0]);
  else if (modele.fond === "monde") projection = geo.geoNaturalEarth1();
  else {
    const boite = /** @type {number[]} */ (couches.boite);
    projection = geo.geoAzimuthalEqualArea().rotate([-(boite[0] + boite[2]) / 2, -(boite[1] + boite[3]) / 2]);
  }
  return projection.fitExtent(
    [
      [x, y],
      [x + w, y + h],
    ],
    couches.cadre
  );
}

/** coloriage : deux zones voisines n'ont jamais la même couleur (ou la même trame)
 *  @param {ZoneDeCarte[]} zones @param {TraceurDeCarte} path @returns {number[]} la couleur (ou la trame) de chaque zone */
function couleurs(zones, path) {
  const n = zones.length,
    boites = zones.map(zone => path.bounds(zone.geo)),
    colonne = Array(n).fill(-1);
  /** Donne les zones voisines de la zone numéro i. @param {number} i */
  const voisins = i => {
    const boiteA = boites[i],
      out = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const boiteB = boites[j];
      if (
        boiteA[0][0] <= boiteB[1][0] + 0.5 &&
        boiteB[0][0] <= boiteA[1][0] + 0.5 &&
        boiteA[0][1] <= boiteB[1][1] + 0.5 &&
        boiteB[0][1] <= boiteA[1][1] + 0.5
      )
        out.push(j);
    }
    return out;
  };
  const ordre = [...zones.keys()].sort((premier, second) => voisins(second).length - voisins(premier).length);
  for (const i of ordre) {
    const pris = new Set(voisins(i).map(j => colonne[j]));
    let compteur = 0;
    while (pris.has(compteur)) compteur++;
    colonne[i] = compteur % COULEURS_REGIONS_DE_CARTE.length;
  }
  return colonne;
}

/** Les zones dont le centre tombe dans la carte, numérotées par bandes de haut en bas, puis de gauche à droite.
 *  @param {ZoneDeCarte[]} zones @param {TraceurDeCarte} path @param {number} largeurCarte
 *  @param {number} hauteurCarte @returns {ElementPlace[]} */
function zonesNumerotees(zones, path, largeurCarte, hauteurCarte) {
  const lisibles = zones
    .map(
      /** @returns {ElementPlace} */ zone => {
        const centre = path.centroid(zone.geo);
        return { type: "zone", n: zone.n, code: zone.code, x: centre[0], y: centre[1], aire: path.area(zone.geo) };
      }
    )
    .filter(zone => isFinite(zone.x) && zone.x > 0 && zone.x < largeurCarte && zone.y > 0 && zone.y < hauteurCarte);
  lisibles
    .sort((premier, second) => Math.round(premier.y / 12) - Math.round(second.y / 12) || premier.x - second.x)
    .forEach((zone, i) => {
      zone.numero = i + 1;
    });
  return lisibles;
}

export { CA_CONT_BOITE, COULEURS_REGIONS_DE_CARTE, couchesGeo, projection, couleurs, zonesNumerotees };

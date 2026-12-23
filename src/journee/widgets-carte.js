/* WIDGET « OÙ EST-CE ? », les FONDS DE CARTE : les pays d'Europe, leurs capitales et les voisins de la France, les
   lieux montrés par leur forme, le cadre de chaque fond (France, Grand Est, départements) ; les données géographiques
   (chargées une fois), les lieux de chaque niveau, les couches d'un fond et son dessin en SVG (gardé en mémoire).
   Couche : fonctions (journee/), widgets. Membres de la carte du monde (WgCarte, widgets-culture.js), qui les reprend
     à sa création ; emploie les données géographiques (coeur/geo-donnees.js) et le socle.
   Données : aucune ; les fonds viennent de vendor/geo/cartes.json.
   Accroches : aucune.
   Pourquoi ainsi : les fonds de carte forment un tout ; à part, ils gardent widgets-culture.js sous les 400 lignes de
     code (décembre 2026). Ses membres restent ceux de WgCarte : qui importe widgets-culture.js les a tous, comme
     avant. */

import { GeoDonnees } from "../coeur/geo-donnees.js";

const WG_CA_EUROPE = [
  "FRA",
  "DEU",
  "BEL",
  "LUX",
  "NLD",
  "CHE",
  "AUT",
  "ITA",
  "ESP",
  "PRT",
  "GBR",
  "IRL",
  "DNK",
  "NOR",
  "SWE",
  "FIN",
  "ISL",
  "POL",
  "CZE",
  "SVK",
  "HUN",
  "ROU",
  "BGR",
  "GRC",
  "HRV",
  "SVN",
  "SRB",
  "BIH",
  "MNE",
  "ALB",
  "MKD",
  "EST",
  "LVA",
  "LTU",
  "UKR",
  "BLR",
  "MDA",
  "RUS",
];
/** Le nom d'usage de quelques capitales (sinon celui des données). @type {Object<string, string>} */
const WG_CA_CAPITALES = { UKR: "Kyiv (Kiev)", MDA: "Chișinău" };
const WG_CA_VOISINS = ["BEL", "LUX", "DEU", "CHE", "ITA", "ESP", "GBR"];
/** Les lieux que la carte montre par leur forme (les autres par un point ou un tracé). */
const ZONES_DE_LA_CARTE = new Set(["continent", "region", "dep", "pays", "relief"]);
/** Ce que la carte doit faire tenir : la France métropolitaine, le Grand Est, ou tous les départements.
 *  @param {string} fond @param {FormeGeo[]} departements */
function cadreDuFond(fond, departements) {
  if (fond === "france")
    return {
      type: "MultiPoint",
      coordinates: [
        [-6.5, 41.2],
        [11.5, 41.2],
        [-6.5, 52.4],
        [11.5, 52.4],
      ],
    };
  if (fond === "grandest")
    return {
      type: "FeatureCollection",
      features: departements.filter(departement => departement.properties.r === "GES"),
    };
  return { type: "FeatureCollection", features: departements };
}

/** @typedef {import("./widgets-culture.js").WgCarteEntier} WgCarteEntier */
/** Les données géographiques (vendor/geo/cartes.json, lues par GeoDonnees) : topologies, noms, mers, villes…
 *  @typedef {{france: TopologieGeo, monde: TopologieGeo, europe: TopologieGeo, regions: Object<string, string>,
 *    capitales: Object<string, LieuNomme>, continents: Object<string, string>, villesFr: LieuNomme[],
 *    fleuvesFr: Object<string, Array<[number, number]>>, reliefFr: Object<string, Array<[number, number]>>,
 *    mers: {france: LieuNomme[], europe: LieuNomme[], monde: LieuNomme[]}}} DonneesGeo */
/** Une forme d'une topologie ou d'une couche : ses propriétés (i code du pays, n nom, k continent, r région,
 *  c département). @typedef {{properties: Object<string, string>}} FormeGeo */
/** Une topologie (TopoJSON) : ses objets (pays, départements), chacun une collection de formes.
 *  @typedef {{objects: Object<string, {geometries: FormeGeo[]}>}} TopologieGeo */
/** Un lieu nommé : [nom, longitude, latitude, niveau] (le niveau : villes seulement). @typedef {[string, number, number, number]} LieuNomme */
/** Ce qu'emploient les fonds dans d3-geo et topojson (vendor/) : formes, fusions, bords, projections, traceur.
 *  @typedef {{feature(topologie: TopologieGeo, objet: object): {features: FormeGeo[]},
 *    merge(topologie: TopologieGeo, formes: FormeGeo[]): object,
 *    mesh(topologie: TopologieGeo, objet: object, filtre: (premier: FormeGeo, second: FormeGeo) => boolean): object,
 *    geoNaturalEarth1(): ProjectionGeo, geoAzimuthalEqualArea(): ProjectionGeo, geoConicConformal(): ProjectionGeo,
 *    geoPath(projection: ProjectionGeo): TraceurGeo}} OutilsGeo */
/** La projection de d3-geo : d'un lieu [longitude, latitude] à un point de l'écran, avec ses réglages.
 *  @typedef {{(lieu: [number, number]): [number, number], rotate(angles: number[]): ProjectionGeo,
 *    parallels(latitudes: number[]): ProjectionGeo,
 *    fitExtent(cadre: Array<[number, number]>, objet: object): ProjectionGeo}} ProjectionGeo */
/** Le traceur de d3-geo : le chemin SVG d'une forme (null : rien à dessiner) et son centre.
 *  @typedef {{(forme: object|undefined): ?string, centroid(forme: object|undefined): [number, number]}} TraceurGeo */
/** Un lieu à trouver : son fond, son genre (pays, ville…), son nom, la question ; selon le genre, son code de pays,
 *  de continent, de région ou de département, et le pays d'une capitale.
 *  @typedef {{fond: string, type: string, nom: string, question: string, i?: string, k?: string, region?: string,
 *    code?: string, pays?: string}} CibleDeLaCarte */
/** Les couches d'un fond, en GeoJSON, selon le fond : pays, continents et bords (monde, Europe) ; départements,
 *  régions, France, bords et pays autour (France) ; le cadre à faire tenir, la boîte de l'Europe.
 *  @typedef {{pays: FormeGeo[], continents: Object<string, object>, bords: object, cadre: object, boite: number[],
 *    deps: FormeGeo[], regions: Object<string, object>, france: FormeGeo, bordsRegions: object, bordsDeps: object,
 *    autres: FormeGeo[]}} CouchesDUnFond */
/** Un fond dessiné pour une taille : le SVG, la projection et le traceur de d3-geo.
 *  @typedef {{svg: string, proj: ProjectionGeo, path: TraceurGeo}} FondDessine */
/** Les fonds de la carte : les signatures de leurs membres (le « this » des parties, sans boucle de types).
 *  @typedef {{D(): DonneesGeo,
 *    nomPays(i: string): string,
 *    fleuves(liste: string[]): CibleDeLaCarte[],
 *    continents(donnees: DonneesGeo): CibleDeLaCarte[],
 *    oceans(donnees: DonneesGeo): CibleDeLaCarte[],
 *    regions(donnees: DonneesGeo): CibleDeLaCarte[],
 *    villes(donnees: DonneesGeo, niveau: number): CibleDeLaCarte[],
 *    cibles(niveau: number): CibleDeLaCarte[],
 *    geo(fond: string): CouchesDUnFond,
 *    projection(fond: string, largeurCarte: number, hauteurCarte: number): ProjectionGeo,
 *    fond(fond: string, largeurCarte: number, hauteurCarte: number): FondDessine}} MembresDesFonds */
/** Les fonds de la carte (membres de WgCarte) ; « satisfies » donne à « this » la carte entière. */
const FONDS_DE_LA_CARTE = /** @type {MembresDesFonds} */ (
  /** @satisfies {MembresDesFonds & ThisType<WgCarteEntier>} */ ({
    D() {
      return /** @type {DonneesGeo} */ (GeoDonnees.lire());
    },
    /** Le nom d'un pays d'après son code. */
    nomPays(i) {
      const geometrie =
        this.D().europe.objects.countries.geometries.find(geometrie => geometrie.properties.i === i) ||
        this.D().monde.objects.countries.geometries.find(geometrie => geometrie.properties.i === i);
      return geometrie?.properties.n || i;
    },
    /** Les fleuves de France à trouver (nom et tracé). */
    fleuves(liste) {
      return liste.map(nom => ({
        fond: "regions",
        type: "fleuve",
        nom,
        question:
          nom === "Moselle" || nom === "Meuse" || nom === "Saône" || nom === "Dordogne" ? "Cette rivière" : "Ce fleuve",
      }));
    },
    /** Les continents à trouver (sauf l'Antarctique). */
    continents(donnees) {
      return Object.keys(donnees.continents)
        .filter(cle => cle !== "antarctique")
        .map(cle => ({
          fond: "monde",
          type: "continent",
          k: cle,
          nom: donnees.continents[cle],
          question: "Ce continent",
        }));
    },
    /** Les océans du monde (un par nom de mer de la carte du monde). */
    oceans(donnees) {
      return [...new Set(donnees.mers.monde.map(mer => mer[0]))].map(nom => ({
        fond: "monde",
        type: "ocean",
        nom,
        question: "Cet océan",
      }));
    },
    /** Les régions de France (nom et code). */
    regions(donnees) {
      return Object.entries(donnees.regions)
        .filter(
          ([region]) =>
            region.length === 3 &&
            donnees.france.objects.dep.geometries.some(
              geometrie => geometrie.properties.r === region && geometrie.properties.c.length === 2
            )
        )
        .map(([region, nom]) => ({ fond: "regions", type: "region", region, nom, question: "Cette région" }));
    },
    /** Les villes de France jusqu'à un niveau. */
    villes(donnees, niveau) {
      return donnees.villesFr
        .filter(ville => ville[3] <= niveau)
        .map(([nom]) => ({ fond: "regions", type: "ville", nom, question: "Cette ville" }));
    },
    /* les lieux à trouver selon le niveau */
    cibles(niveau) {
      const donnees = this.D(),
        liste = [];
      /** Un pays voisin de la France, à trouver sur la carte. @param {string} i */
      const voisin = i => ({
        fond: "france",
        type: "pays",
        i,
        nom: this.nomPays(i),
        question: "Ce pays voisin de la France",
      });
      // les lieux changent à chaque niveau : monde, voisins, régions, Grand Est, Europe
      if (niveau <= 1)
        liste.push(...this.continents(donnees), ...this.oceans(donnees), {
          fond: "monde",
          type: "pays",
          i: "FRA",
          nom: "La France",
          question: "Ce pays",
        });
      else if (niveau === 2)
        liste.push(
          ...WG_CA_VOISINS.map(voisin),
          ...donnees.mers.france.map(([nom]) => ({
            fond: "france",
            type: "mer",
            nom,
            question: nom.startsWith("Océan") ? "Cet océan" : "Cette mer",
          })),
          { fond: "france", type: "ville", nom: "Paris", question: "Cette ville" },
          { fond: "france", type: "ville", nom: "Metz", question: "Cette ville" }
        );
      else if (niveau === 3)
        liste.push(
          ...this.regions(donnees),
          ...this.villes(donnees, 1),
          ...this.fleuves(["Seine", "Loire", "Garonne", "Rhône", "Rhin"])
        );
      else if (niveau === 4)
        liste.push(
          ...this.regions(donnees),
          ...donnees.france.objects.dep.geometries
            .filter(geometrie => geometrie.properties.r === "GES")
            .map(geometrie => ({
              fond: "grandest",
              type: "dep",
              code: geometrie.properties.c,
              nom: geometrie.properties.n,
              question: "Ce département du Grand Est",
            })),
          ...Object.keys(donnees.reliefFr).map(nom => ({
            fond: "regions",
            type: "relief",
            nom,
            question: "Ce massif",
          })),
          ...this.fleuves(["Meuse", "Moselle", "Saône", "Dordogne"])
        );
      else
        liste.push(
          ...WG_CA_EUROPE.map(i => ({
            fond: "europe",
            type: "pays",
            i,
            nom: this.nomPays(i),
            question: "Ce pays d'Europe",
          })),
          ...WG_CA_EUROPE.filter(i => donnees.capitales[i]).map(i => ({
            fond: "europe",
            type: "capitale",
            i,
            nom: WG_CA_CAPITALES[i] || donnees.capitales[i][0],
            pays: this.nomPays(i),
            question: "Cette capitale",
          })),
          ...this.continents(donnees)
        );
      return liste;
    },
    /* géographie d'un fond (non projetée), une fois */
    geo(fond) {
      if (this._geographies[fond]) return this._geographies[fond];
      const donnees = this.D(),
        geoLib = /** @type {OutilsGeo} */ (/** @type {unknown} */ (Geo)),
        rem = /** @param {object} x */ x => /** @type {FormeGeo} */ (GeoDonnees.remettre(x)),
        resultat = /** @type {CouchesDUnFond} */ ({});
      if (fond === "monde") {
        const topologie = donnees.monde;
        resultat.pays = geoLib.feature(topologie, topologie.objects.countries).features.map(rem);
        resultat.continents = {};
        const par = /** @type {Object<string, FormeGeo[]>} */ ({});
        topologie.objects.countries.geometries.forEach(geometrie => {
          if (geometrie.properties.k) (par[geometrie.properties.k] ||= []).push(geometrie);
        });
        for (const [k, geometries] of Object.entries(par))
          resultat.continents[k] = rem({ type: "Feature", geometry: geoLib.merge(topologie, geometries) });
        resultat.bords = geoLib.mesh(topologie, topologie.objects.countries, (premier, second) => premier !== second);
        resultat.cadre = { type: "Sphere" };
      } else if (fond === "europe") {
        /* le fond du monde, qui n'est pas découpé (celui de l'Europe l'est, ce qui laisse une arête droite à l'est) */
        const topologie = donnees.monde;
        resultat.pays = geoLib.feature(topologie, topologie.objects.countries).features.map(rem);
        resultat.bords = geoLib.mesh(topologie, topologie.objects.countries, (premier, second) => premier !== second);
        const boite = [-24, 35, 42, 71];
        resultat.boite = boite;
        resultat.cadre = {
          type: "MultiPoint",
          coordinates: [
            [boite[0], boite[1]],
            [boite[2], boite[1]],
            [boite[0], boite[3]],
            [boite[2], boite[3]],
            [(boite[0] + boite[2]) / 2, boite[1]],
            [(boite[0] + boite[2]) / 2, boite[3]],
          ],
        };
      } else {
        const topologie = donnees.france,
          metro = topologie.objects.dep.geometries.filter(geometrie => geometrie.properties.c.length === 2);
        resultat.deps = geoLib.feature(topologie, { type: "GeometryCollection", geometries: metro }).features.map(rem);
        const par = /** @type {Object<string, FormeGeo[]>} */ ({});
        metro.forEach(geometrie => (par[geometrie.properties.r] ||= []).push(geometrie));
        resultat.regions = Object.fromEntries(
          Object.entries(par).map(([region, geometries]) => [
            region,
            rem({ type: "Feature", geometry: geoLib.merge(topologie, geometries) }),
          ])
        );
        resultat.france = rem({ type: "Feature", geometry: geoLib.merge(topologie, metro) });
        resultat.bordsRegions = geoLib.mesh(
          topologie,
          { type: "GeometryCollection", geometries: metro },
          (premier, second) => premier !== second && premier.properties.r !== second.properties.r
        );
        resultat.bordsDeps = geoLib.mesh(
          topologie,
          { type: "GeometryCollection", geometries: metro.filter(geometrie => geometrie.properties.r === "GES") },
          (premier, second) => premier !== second
        );
        resultat.autres = geoLib
          .feature(donnees.europe, donnees.europe.objects.countries)
          .features.filter(feature => feature.properties.i !== "FRA")
          .map(rem);
        resultat.cadre = cadreDuFond(fond, resultat.deps);
      }
      return (this._geographies[fond] = resultat);
    },
    /** Choisit la projection de la carte selon le fond. */
    projection(fond, largeurCarte, hauteurCarte) {
      const geoLib = /** @type {OutilsGeo} */ (/** @type {unknown} */ (Geo)),
        couchesGeo = this.geo(fond),
        marge = Math.round(Math.min(largeurCarte, hauteurCarte) * (fond === "grandest" ? 0.08 : 0.04));
      let projection;
      if (fond === "monde") projection = geoLib.geoNaturalEarth1();
      else if (fond === "europe")
        projection = geoLib
          .geoAzimuthalEqualArea()
          .rotate([-(couchesGeo.boite[0] + couchesGeo.boite[2]) / 2, -(couchesGeo.boite[1] + couchesGeo.boite[3]) / 2]);
      else projection = geoLib.geoConicConformal().parallels([44, 49]).rotate([-3, 0]);
      return projection.fitExtent(
        [
          [marge, marge],
          [largeurCarte - marge, hauteurCarte - marge],
        ],
        couchesGeo.cadre
      );
    },
    /* le fond de carte en SVG (gardé pour une taille donnée) */
    fond(fond, largeurCarte, hauteurCarte) {
      const cle = `${fond}|${largeurCarte}|${hauteurCarte}`;
      if (this._fonds[cle]) return this._fonds[cle];
      const geoLib = /** @type {OutilsGeo} */ (/** @type {unknown} */ (Geo)),
        couchesGeo = this.geo(fond),
        proj = this.projection(fond, largeurCarte, hauteurCarte),
        path = geoLib.geoPath(proj),
        texte = [`<rect class="oceansDeCarte" width="${largeurCarte}" height="${hauteurCarte}"/>`];
      if (fond === "monde") {
        texte.push(`<path class="oceansDeCarte globeDeCarte" d="${path({ type: "Sphere" })}"/>`);
        texte.push(
          `<path class="terreDeCarte" d="${couchesGeo.pays.map(pays => path(pays) || "").join("")}"/>`,
          `<path class="bordDeCarte" d="${path(couchesGeo.bords) || ""}"/>`
        );
      } else if (fond === "europe") {
        texte.push(
          `<path class="terreDeCarte" d="${couchesGeo.pays.map(pays => path(pays) || "").join("")}"/>`,
          `<path class="bordDeCarte" d="${path(couchesGeo.bords) || ""}"/>`
        );
      } else {
        texte.push(
          `<path class="autreLieuCarte" d="${couchesGeo.autres.map(autre => path(autre) || "").join("")}"/>`,
          `<path class="terreDeCarte" d="${path(couchesGeo.france) || ""}"/>`
        );
        if (fond !== "france") texte.push(`<path class="bordDeCarte" d="${path(couchesGeo.bordsRegions) || ""}"/>`);
        if (fond === "grandest") texte.push(`<path class="bordDeCarte fin" d="${path(couchesGeo.bordsDeps) || ""}"/>`);
      }
      return (this._fonds[cle] = { svg: texte.join(""), proj, path });
    },
  })
);

export { ZONES_DE_LA_CARTE, FONDS_DE_LA_CARTE };

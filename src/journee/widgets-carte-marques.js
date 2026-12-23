/* WIDGET « OÙ EST-CE ? », les MARQUES : le lieu mis en évidence sur la carte (une zone, une capitale, un point ou
   un tracé) et la place de son nom.
   Couche : fonctions (journee/), widgets. Membres de la carte du monde (WgCarte, widgets-culture.js), qui les reprend
     à sa création ; emploie les fonds (widgets-carte.js) et le socle.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la marque du lieu forme un tout ; à part, elle garde widgets-culture.js sous les 400 lignes de
     code (décembre 2026). Ses membres restent ceux de WgCarte : qui importe widgets-culture.js les a tous, comme
     avant. */

import { GeoDonnees } from "../coeur/geo-donnees.js";
import { ZONES_DE_LA_CARTE } from "./widgets-carte.js";

/** @typedef {import("./widgets-culture.js").WgCarteEntier} WgCarteEntier */
/** @typedef {import("./widgets-carte.js").CibleDeLaCarte} CibleDeLaCarte */
/** @typedef {import("./widgets-carte.js").DonneesGeo} DonneesGeo */
/** @typedef {import("./widgets-carte.js").CouchesDUnFond} CouchesDUnFond */
/** @typedef {import("./widgets-carte.js").FondDessine} FondDessine */
/** Le lieu mis en évidence : son dessin et la place de son nom. @typedef {{svg: string, x: number, y: number}} MarqueDuLieu */
/** Ce qu'emploient les marques d'un lieu : les données, les couches du fond, la projection, la taille du point.
 *  @typedef {{donnees: DonneesGeo, couchesGeo: CouchesDUnFond, path: import("./widgets-carte.js").TraceurGeo,
 *    proj: import("./widgets-carte.js").ProjectionGeo, rayon: number,
 *    projeter: (longitude: number, latitude: number) => [number, number],
 *    zone: (geometrie: object | undefined) => MarqueDuLieu, point: (lieu: [number, number]) => MarqueDuLieu,
 *    largeurCarte: number}} OutilsDeLaMarque */
/** Les marques de la carte : les signatures de leurs membres (le « this » des parties, sans boucle de types).
 *  @typedef {{marque(cible: CibleDeLaCarte, largeurCarte: number, hauteurCarte: number, fond: FondDessine): MarqueDuLieu | null | undefined,
 *    marqueDUneZone(cible: CibleDeLaCarte, outils: OutilsDeLaMarque): ?MarqueDuLieu,
 *    marqueDUneCapitale(cible: CibleDeLaCarte,
 *      outils: Pick<OutilsDeLaMarque, "donnees" | "couchesGeo" | "path" | "projeter" | "point">): ?MarqueDuLieu,
 *    marqueDUnLieu(cible: CibleDeLaCarte, outils: OutilsDeLaMarque): MarqueDuLieu | null | undefined}} MembresDesMarques */
/** Les marques de la carte (membres de WgCarte) ; « satisfies » donne à « this » la carte entière. */
const MARQUES_DE_LA_CARTE = /** @type {MembresDesMarques} */ (
  /** @satisfies {MembresDesMarques & ThisType<WgCarteEntier>} */ ({
    /* le lieu mis en évidence et la place de son nom */
    marque(cible, largeurCarte, hauteurCarte, fond) {
      const donnees = this.D(),
        couchesGeo = this.geo(cible.fond),
        { proj, path } = fond,
        rayon = Math.max(4, largeurCarte / 95),
        projeter = /** @param {number} longitude @param {number} latitude */ (longitude, latitude) =>
          proj([longitude, latitude]);
      /** Convertit une géométrie en zone dessinable. @param {object|undefined} geometrie @returns {MarqueDuLieu} */
      const zone = geometrie => ({
        svg: `<path class="cibleDeCarte" d="${path(geometrie) || ""}"/>`,
        x: path.centroid(geometrie)[0],
        y: path.centroid(geometrie)[1],
      });
      /** Convertit un lieu en point dessinable. @param {[number, number]} lieu @returns {MarqueDuLieu} */
      const point = lieu =>
        lieu && {
          svg: `<circle class="haloDeCarte" cx="${lieu[0]}" cy="${lieu[1]}" r="${rayon * 2.4}"/><circle class="pointDeCarte" cx="${lieu[0]}" cy="${lieu[1]}" r="${rayon}"/>`,
          x: lieu[0],
          y: lieu[1] - rayon * 2.8,
        };
      const outils = { donnees, couchesGeo, path, proj, rayon, projeter, zone, point, largeurCarte };
      if (ZONES_DE_LA_CARTE.has(cible.type)) return this.marqueDUneZone(cible, outils);
      return this.marqueDUnLieu(cible, outils);
    },
    /* un continent, une région, un département, un pays ou un relief : sa forme */
    marqueDUneZone(cible, { couchesGeo, path, zone, largeurCarte, donnees }) {
      if (cible.type === "continent") return zone(couchesGeo.continents[/** @type {string} */ (cible.k)]);
      if (cible.type === "region") return zone(couchesGeo.regions[/** @type {string} */ (cible.region)]);
      if (cible.type === "dep")
        return zone(couchesGeo.deps.find(departement => departement.properties.c === cible.code));
      if (cible.type === "pays") {
        const geometrie =
          (couchesGeo.pays || couchesGeo.autres || []).find(forme => forme.properties.i === cible.i) ||
          (cible.i === "FRA" && couchesGeo.france);
        if (!geometrie) return null;
        const zoneCarte = zone(geometrie);
        if (cible.fond === "monde") {
          const centre = path.centroid(geometrie);
          zoneCarte.svg += `<circle class="haloDeCarte" cx="${centre[0]}" cy="${centre[1]}" r="${largeurCarte / 22}"/>`;
          zoneCarte.y = centre[1] - largeurCarte / 18;
        }
        return zoneCarte;
      }
      if (cible.type === "relief") {
        const points = donnees.reliefFr[cible.nom];
        if (!points) return null;
        return zone(GeoDonnees.remettre({ type: "Polygon", coordinates: [[...points, points[0]]] }));
      }
      return null;
    },
    /* une capitale : son point, sur son pays légèrement teinté */
    marqueDUneCapitale(cible, { donnees, couchesGeo, path, projeter, point }) {
      const capitale = donnees.capitales[/** @type {string} */ (cible.i)],
        pays = (couchesGeo.pays || []).find(forme => forme.properties.i === cible.i),
        repere = capitale && point(projeter(capitale[1], capitale[2]));
      if (repere && pays) repere.svg = `<path class="cibleDeCarte leger" d="${path(pays) || ""}"/>` + repere.svg;
      return repere;
    },
    /* un océan, une mer, une ville, une capitale ou un fleuve : son point ou son tracé */
    marqueDUnLieu(cible, { donnees, couchesGeo, path, proj, rayon, projeter, point, largeurCarte }) {
      if (cible.type === "ocean") {
        const points = donnees.mers.monde
          .filter(mer => mer[0] === cible.nom)
          .map(mer => projeter(mer[1], mer[2]))
          .filter(Boolean);
        if (!points.length) return null;
        return { svg: points.map(lieu => point(lieu).svg).join(""), x: points[0][0], y: points[0][1] - rayon * 2.8 };
      }
      if (cible.type === "mer") {
        const mer = donnees.mers.france.find(ligne => ligne[0] === cible.nom);
        return mer && point(projeter(mer[1], mer[2]));
      }
      if (cible.type === "ville") {
        const ville = donnees.villesFr.find(ligne => ligne[0] === cible.nom);
        return ville && point(projeter(ville[1], ville[2]));
      }
      if (cible.type === "capitale")
        return this.marqueDUneCapitale(cible, { donnees, couchesGeo, path, projeter, point });
      if (cible.type === "fleuve") {
        const points = donnees.fleuvesFr[cible.nom];
        if (!points) return null;
        const geometrie = { type: "LineString", coordinates: points },
          mid = proj(points[Math.floor(points.length / 2)]);
        return {
          svg: `<path class="fleuveDeCarte" d="${path(geometrie)}" stroke-width="${Math.max(3, largeurCarte / 110)}"/>`,
          x: mid[0],
          y: mid[1] - rayon * 2,
        };
      }
      return null;
    },
  })
);

export { MARQUES_DE_LA_CARTE };

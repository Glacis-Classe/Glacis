/* Géométrie, guides : les bords des instruments (règle, équerre) et le cercle du compas comme guides du crayon, les
   contacts et le prolongement d'un tracé guidé (l'aimant des instruments est dans geometrie-aimant.js).
   Couche : fonctions (tableaux/).
   Données : lit les figures de la Géométrie ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de geometrie.js pour tenir le plafond de taille de ce fichier ; ce sont les calculs de
     géométrie pure des instruments. Membres ajoutés à Geometrie par declarerPartie, comme les autres objets écrits
     en plusieurs fichiers. */
import { GEO_MARGE, Geometrie } from "./geometrie.js";

/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").PointXY} PointXY */
/** @typedef {import("./geometrie.js").Guide} Guide */
/** @typedef {import("./geometrie.js").GuideDroit} GuideDroit */
/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** Là où un segment touche un guide : le guide, la fraction du segment et le point. @typedef {{guide: GuideDroit,
 *  parametre: number, point: PointXY}} Contact */
/** Le tracé guidé en cours : le guide que le crayon suit. @typedef {{guide: Guide|null}} DepartDeTrace */
/** Les membres que ce module ajoute à la Géométrie : guides, contacts et prolongement d'un tracé guidé.
 *  @typedef {{projeter: (point: PointXY, depart: PointXY, bouton: PointXY) => PointXY, guides: () => Guide[],
 *    surGuide: (point: PointXY, guide: Guide|null, ecart?: number) => PointXY, guide: (point: PointXY) => Guide|null,
 *    surBord: (point: PointXY, id: string) => boolean, dansInstrument: (point: PointXY, id?: string) => boolean,
 *    contact: (depart: PointXY, bouton: PointXY, ecart: number) => Contact|null,
 *    poursuivre: (dep: DepartDeTrace, point: PointXY) => void}} MembresDesGuides */

const GEO_BORD = 6; // crayon ou gomme en main : un appui à moins de 6 unités (1,2 mm) d'un bord droit, côté instrument, trace ou gomme
/* les bords d'un instrument, dans son repère (règle : avec ses bouts avant 0 et après la dernière graduation) ; rien
   pour une figure ni pour le compas */
/** @param {Figure} figure @returns {number[][]|null} */
function bordsDeLInstrument(figure) {
  const longueur = figure.longueur || 500,
    marge = GEO_MARGE;
  if (figure.type === "regle")
    return [
      [-marge, 0],
      [longueur + marge, 0],
      [longueur + marge, 65],
      [-marge, 65],
    ];
  if (figure.type === "equerre")
    return [
      [0, 0],
      [longueur, 0],
      [0, (longueur * 2) / 3],
    ];
  return null;
}
/** Les guides et le tracé guidé. */
Geometrie.declarerPartie(
  /** @type {MembresDesGuides & ThisType<GeometrieComplete>} */ ({
    /** Projette un point sur le segment [début, fin]. @param {PointXY} point @param {PointXY} depart
     *  @param {PointXY} bouton @returns {PointXY} */
    projeter(point, depart, bouton) {
      const dx = bouton.x - depart.x,
        dy = bouton.y - depart.y,
        parametre = Math.max(
          0,
          Math.min(1, ((point.x - depart.x) * dx + (point.y - depart.y) * dy) / (dx * dx + dy * dy || 1))
        );
      return { x: depart.x + parametre * dx, y: depart.y + parametre * dy };
    },
    /* bords des instruments (règle : avec ses bouts avant 0 et après la dernière graduation) et cercle du compas */
    /** @returns {Guide[]} */
    guides() {
      return this.reglages().figures.flatMap(
        /** @param {Figure} figure @returns {Guide[]} */ figure => {
          const pts = bordsDeLInstrument(figure);
          if (pts) {
            const points = pts.map(([x, y]) => this.monde(figure, { x, y }));
            return points.map((point, i) => {
              const suivant = points[(i + 1) % points.length],
                longueur = Math.hypot(suivant.x - point.x, suivant.y - point.y);
              return {
                instrument: figure.id,
                debut: point,
                fin: suivant,
                n: { x: (suivant.y - point.y) / longueur, y: -(suivant.x - point.x) / longueur },
              };
            });
          }
          return figure.type === "compas" ? [{ centre: { x: figure.x, y: figure.y }, rayon: figure.rayon || 100 }] : [];
        }
      );
    },
    /** Colle un point sur un guide (règle, équerre, compas). @param {PointXY} point @param {Guide|null} guide
     *  @param {number} [ecart] @returns {PointXY} */
    surGuide(point, guide, ecart = 0) {
      if (!guide) return point;
      if (guide.centre) {
        const depart = Math.atan2(point.y - guide.centre.y, point.x - guide.centre.x);
        return {
          x: guide.centre.x + guide.rayon * Math.cos(depart),
          y: guide.centre.y + guide.rayon * Math.sin(depart),
        };
      }
      const projete = this.projeter(point, guide.debut, guide.fin);
      return { x: projete.x + (guide.n?.x || 0) * ecart, y: projete.y + (guide.n?.y || 0) * ecart };
    },
    /** Le guide le plus proche du point, s'il est assez près. @param {PointXY} point @returns {Guide|null} */
    guide(point) {
      /** @type {Guide|null} */
      let best = null,
        portee = 18;
      for (const guide of this.guides()) {
        const projete = this.surGuide(point, guide),
          dist = Math.hypot(point.x - projete.x, point.y - projete.y);
        if (dist < portee) {
          best = guide;
          portee = dist;
        }
      }
      return best;
    },
    /* le point est-il sur le bord intérieur d'un instrument (bande de GEO_BORD unités le long d'un côté droit) ? */
    /** @param {PointXY} point @param {string} id @returns {boolean} */
    surBord(point, id) {
      return this.guides().some(guide => {
        if (!guide.n || guide.instrument !== id) return false;
        const dx = guide.fin.x - guide.debut.x,
          dy = guide.fin.y - guide.debut.y,
          parametre = ((point.x - guide.debut.x) * dx + (point.y - guide.debut.y) * dy) / (dx * dx + dy * dy || 1),
          distance = -((point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y);
        return parametre >= 0 && parametre <= 1 && distance >= -1 && distance <= GEO_BORD;
      });
    },
    /** Dit si un point est dans un instrument. @param {PointXY} point @param {string} [id] @returns {boolean} */
    dansInstrument(point, id) {
      const guides = /** @type {GuideDroit[]} */ (
          this.guides().filter(guide => guide.n && (!id || guide.instrument === id))
        ),
        ids = [...new Set(guides.map(guide => guide.instrument))];
      return ids.some(i =>
        guides
          .filter(guide => guide.instrument === i)
          .every(guide => (point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y <= 0)
      );
    },
    /** Cherche où le segment (début, fin) touche un guide. @param {PointXY} depart @param {PointXY} bouton
     *  @param {number} ecart @returns {Contact|null} */
    contact(depart, bouton, ecart) {
      /** @type {Contact|null} */
      let best = null;
      for (const guide of this.guides()) {
        if (!guide.n) continue;
        const pointA = { x: guide.debut.x + guide.n.x * ecart, y: guide.debut.y + guide.n.y * ecart },
          pointB = { x: guide.fin.x + guide.n.x * ecart, y: guide.fin.y + guide.n.y * ecart },
          dx = bouton.x - depart.x,
          dy = bouton.y - depart.y,
          vecteurX = pointB.x - pointA.x,
          vecteurY = pointB.y - pointA.y,
          determinant = dx * vecteurY - dy * vecteurX;
        if (Math.abs(determinant) < 1e-8 || dx * guide.n.x + dy * guide.n.y >= 0) continue;
        const parametre = ((pointA.x - depart.x) * vecteurY - (pointA.y - depart.y) * vecteurX) / determinant,
          parametreU = ((pointA.x - depart.x) * dy - (pointA.y - depart.y) * dx) / determinant;
        if (
          parametre >= -1e-7 &&
          parametre <= 1 &&
          parametreU >= 0 &&
          parametreU <= 1 &&
          (!best || parametre < best.parametre)
        )
          best = {
            guide: /** @type {GuideDroit} */ (guide),
            parametre: parametre,
            point: { x: depart.x + parametre * dx, y: depart.y + parametre * dy },
          };
      }
      return best;
    },
    /** Prolonge le tracé en suivant un guide. @param {DepartDeTrace} dep @param {PointXY} point */
    poursuivre(dep, point) {
      const points = /** @type {number[][]} */ (/** @type {Figure} */ (this.apercu).points),
        valeur = /** @type {number[]} */ (points.at(-1)),
        depart = { x: valeur[0], y: valeur[1] },
        ecart = this.ecartTrait();
      let guide = dep.guide;
      if (guide?.n) {
        const dx = guide.fin.x - guide.debut.x,
          dy = guide.fin.y - guide.debut.y,
          parametre = ((point.x - guide.debut.x) * dx + (point.y - guide.debut.y) * dy) / (dx * dx + dy * dy),
          distance = (point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y;
        if (
          distance > 18 + ecart ||
          ((parametre < -0.04 || parametre > 1.04) && !this.dansInstrument(point, guide.instrument))
        )
          guide = null;
      } else if (
        guide?.centre &&
        Math.abs(Math.hypot(point.x - guide.centre.x, point.y - guide.centre.y) - guide.rayon) > 18
      )
        guide = null;
      if (!guide) {
        const contact = this.contact(depart, point, ecart);
        if (contact) {
          guide = contact.guide;
          if (Math.hypot(contact.point.x - depart.x, contact.point.y - depart.y) > 0.5)
            points.push([contact.point.x, contact.point.y]);
        } else guide = this.guide(point);
      }
      dep.guide = guide;
      const projete = this.surGuide(point, guide, ecart),
        dernier = /** @type {number[]} */ (points.at(-1));
      if (Math.hypot(projete.x - dernier[0], projete.y - dernier[1]) > 0.5) points.push([projete.x, projete.y]);
    },
  })
);

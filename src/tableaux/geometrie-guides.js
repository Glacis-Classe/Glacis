/* Géométrie, guides et aimant : les bords des instruments (règle, équerre) et le cercle du compas comme guides du
   crayon, le collage de l'équerre sur une ligne (aimant), les contacts et le prolongement d'un tracé guidé.
   Couche : fonctions (tableaux/).
   Données : lit les figures de la Géométrie ; n'écrit rien (l'équerre aimantée est modifiée sur place par son
     appelant).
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
/** Une ligne sur laquelle l'équerre peut se coller : une règle (avec sa normale), une droite, un segment ou un trait droit.
 *  @typedef {{debut: PointXY, fin: PointXY, n?: PointXY, droite?: boolean, regle: boolean}} LigneAimant */
/** Le meilleur collage d'un côté de l'équerre : la ligne, l'écart d'angle, les deux bouts du côté et le score.
 *  @typedef {{ligne: LigneAimant, ecartAngle: number, premierPoint: PointXY, secondPoint: PointXY,
 *    score: number}} Collage */
/** Là où un segment touche un guide : le guide, la fraction du segment et le point. @typedef {{guide: GuideDroit,
 *  parametre: number, point: PointXY}} Contact */
/** Le tracé guidé en cours : le guide que le crayon suit. @typedef {{guide: Guide|null}} DepartDeTrace */
/** Les membres que ce module ajoute à la Géométrie : guides, aimant, contacts et prolongement d'un tracé guidé.
 *  @typedef {{projeter: (point: PointXY, depart: PointXY, bouton: PointXY) => PointXY, guides: () => Guide[],
 *    surGuide: (point: PointXY, guide: Guide|null, ecart?: number) => PointXY, guide: (point: PointXY) => Guide|null,
 *    surBord: (point: PointXY, id: string) => boolean, dansInstrument: (point: PointXY, id?: string) => boolean,
 *    lignesAimant: () => LigneAimant[],
 *    meilleurCollage: (figure: Figure, cotes: PointXY[][], longueur: number) => Collage|null,
 *    aimanterEquerre: (figure: Figure) => LigneAimant|null,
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
/* une ligne : sa longueur, sa direction (de longueur 1) et sa normale */
/** @param {{debut: PointXY, fin: PointXY}} ligne
 *  @returns {{longueurLigne: number, direction: PointXY, normale: PointXY}} */
function reperesDeLaLigne(ligne) {
  const longueurLigne = Math.hypot(ligne.fin.x - ligne.debut.x, ligne.fin.y - ligne.debut.y),
    direction = {
      x: (ligne.fin.x - ligne.debut.x) / longueurLigne,
      y: (ligne.fin.y - ligne.debut.y) / longueurLigne,
    };
  return { longueurLigne, direction, normale: { x: -direction.y, y: direction.x } };
}
/* écart d'angle en degrés, à un demi-tour près (le côté peut être posé dans un sens ou dans l'autre) */
/** @param {number} angleCote @param {number} angleLigne @returns {number} */
function ecartDAngle(angleCote, angleLigne) {
  let ecartAngle = (((angleCote - angleLigne) * 180) / Math.PI) % 180;
  if (ecartAngle > 90) ecartAngle -= 180;
  if (ecartAngle < -90) ecartAngle += 180;
  return ecartAngle;
}
/** Les guides, l'aimant de l'équerre et le tracé guidé. */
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
    /* Équerre « magnétique » : pendant qu'on la déplace, un de ses côtés proche
     d'une ligne et presque parallèle à elle s'y colle (tourné juste ce qu'il faut, plaqué contre elle) ; elle glisse
     ensuite le long de la ligne. La règle d'abord, puis une droite, un segment ou un trait droit tracé. Rend la ligne
     choisie (ou null). */
    /** @returns {LigneAimant[]} */
    lignesAimant() {
      const figures = this.reglages().figures,
        regles = /** @type {GuideDroit[]} */ (
          this.guides().filter(
            guide => guide.n && figures.find(figure => figure.id === guide.instrument)?.type === "regle"
          )
        ),
        traits = figures.flatMap(
          /** @param {Figure} figure @returns {{debut: PointXY, fin: PointXY, droite?: boolean}[]} */ figure => {
            if (["segment", "droite"].includes(figure.type)) {
              const depart = this.monde(figure, { x: 0, y: 0 }),
                bouton = this.monde(figure, { x: figure.w || 0, y: figure.h || 0 });
              return Math.hypot(bouton.x - depart.x, bouton.y - depart.y) > 20
                ? [{ debut: depart, fin: bouton, droite: figure.type === "droite" }]
                : [];
            }
            if (figure.type !== "trace" || (figure.points || []).length < 2) return [];
            const points = /** @type {number[][]} */ (figure.points).map(([x, y]) => this.monde(figure, { x, y })),
              depart = points[0],
              bouton = points[points.length - 1],
              longueur = Math.hypot(bouton.x - depart.x, bouton.y - depart.y);
            /* un trait de crayon compte s'il est droit : aucun point à plus de 2 unités (0,4 mm) de la corde */
            const droit =
              longueur > 40 &&
              points.every(
                point =>
                  Math.abs(
                    (point.x - depart.x) * (bouton.y - depart.y) - (point.y - depart.y) * (bouton.x - depart.x)
                  ) /
                    longueur <=
                  2
              );
            return droit ? [{ debut: depart, fin: bouton }] : [];
          }
        );
      return [
        ...regles.map(guide => ({ debut: guide.debut, fin: guide.fin, n: guide.n, regle: true })),
        ...traits.map(trait => ({ ...trait, regle: false })),
      ];
    },
    /* le côté de l'équerre le mieux placé pour se coller à une ligne : assez droit, assez près, une règle d'abord */
    /** @param {Figure} figure @param {PointXY[][]} cotes @param {number} longueur @returns {Collage|null} */
    meilleurCollage(figure, cotes, longueur) {
      const ANGLE = 9,
        PRES = 22;
      /** @type {Collage|null} */
      let mieux = null;
      for (const ligne of this.lignesAimant()) {
        const angleLigne = Math.atan2(ligne.fin.y - ligne.debut.y, ligne.fin.x - ligne.debut.x),
          { longueurLigne, direction, normale } = reperesDeLaLigne(ligne);
        for (const [premierPoint, secondPoint] of cotes) {
          const pointA = this.monde(figure, premierPoint),
            pointB = this.monde(figure, secondPoint),
            angleCote = Math.atan2(pointB.y - pointA.y, pointB.x - pointA.x);
          const ecartAngle = ecartDAngle(angleCote, angleLigne);
          if (Math.abs(ecartAngle) > ANGLE) continue;
          const marge = { x: (pointA.x + pointB.x) / 2, y: (pointA.y + pointB.y) / 2 },
            distance = (marge.x - ligne.debut.x) * normale.x + (marge.y - ligne.debut.y) * normale.y,
            parametre = (marge.x - ligne.debut.x) * direction.x + (marge.y - ligne.debut.y) * direction.y;
          if (
            Math.abs(distance) > PRES ||
            (!ligne.droite && (parametre < -longueur / 2 || parametre > longueurLigne + longueur / 2))
          )
            continue;
          /* la règle d'abord : une ligne tracée ne l'emporte que si aucune règle n'est assez proche */
          const score = Math.abs(distance) + Math.abs(ecartAngle) * 2 + (ligne.regle ? 0 : 1000);
          if (!mieux || score < mieux.score)
            mieux = {
              ligne: ligne,
              ecartAngle: ecartAngle,
              premierPoint: premierPoint,
              secondPoint: secondPoint,
              score,
            };
        }
      }
      return mieux;
    },
    /** Colle l'équerre sur la ligne la plus proche. @param {Figure} figure @returns {LigneAimant|null} */
    aimanterEquerre(figure) {
      if (figure.type !== "equerre") return null;
      const longueur = figure.longueur || 500,
        cotes = [
          [
            { x: 0, y: 0 },
            { x: longueur, y: 0 },
          ],
          [
            { x: 0, y: 0 },
            { x: 0, y: (longueur * 2) / 3 },
          ],
        ];
      const mieux = this.meilleurCollage(figure, cotes, longueur);
      if (!mieux) return null;
      this.tourner(figure, -mieux.ecartAngle);
      const { ligne: ligne } = mieux,
        { normale } = reperesDeLaLigne(ligne),
        pointA = this.monde(figure, mieux.premierPoint),
        pointB = this.monde(figure, mieux.secondPoint),
        marge = { x: (pointA.x + pointB.x) / 2, y: (pointA.y + pointB.y) / 2 },
        distance = (marge.x - ligne.debut.x) * normale.x + (marge.y - ligne.debut.y) * normale.y;
      figure.x -= normale.x * distance;
      figure.y -= normale.y * distance;
      return ligne;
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

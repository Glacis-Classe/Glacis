/* Géométrie, aimant : le collage de la règle et de l'équerre sur une ligne proche (autre règle, droite, segment, trait
   droit tracé au crayon, côté d'un carré, d'un rectangle ou d'un triangle).
   Couche : fonctions (tableaux/).
   Données : lit les figures de la Géométrie ; n'écrit rien (l'instrument aimanté est modifié sur place par son
     appelant).
   Accroches : aucune.
   Pourquoi ainsi : l'aimant déplace un instrument, les guides (geometrie-guides.js) conduisent le crayon : deux sujets,
     deux modules. Membres ajoutés à Geometrie par declarerPartie, comme les autres objets écrits en plusieurs
     fichiers. */
import { Geometrie } from "./geometrie.js";

/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").PointXY} PointXY */
/** @typedef {import("./geometrie.js").GuideDroit} GuideDroit */
/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** Une ligne d'une figure, dans son repère ; droite : elle continue au-delà de ses deux bouts.
 *  @typedef {{debut: PointXY, fin: PointXY, droite: boolean}} LigneDeFigure */
/** Une ligne du tableau sur laquelle un instrument peut se coller ; regle : c'est le bord d'une règle.
 *  @typedef {{debut: PointXY, fin: PointXY, droite?: boolean, regle: boolean}} LigneAimant */
/** Le meilleur collage d'un côté de l'instrument : la ligne, l'écart d'angle, les deux bouts du côté et le score.
 *  @typedef {{ligne: LigneAimant, ecartAngle: number, premierPoint: PointXY, secondPoint: PointXY,
 *    score: number}} Collage */
/** Les membres que ce module ajoute à la Géométrie : l'aimant des instruments.
 *  @typedef {{lignesAimant: (instrument: Figure) => LigneAimant[],
 *    meilleurCollage: (figure: Figure, cotes: PointXY[][], longueur: number) => Collage|null,
 *    aimanterInstrument: (figure: Figure) => void}} MembresDeLAimant */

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
/* longueurs en unités du tableau (1 cm = 50) */
const LIGNE_MINIMALE = 20; // une ligne plus courte (4 mm) n'attire pas
const TRAIT_MINIMAL = 40; // un trait de crayon plus court (8 mm) est un point ou une lettre, pas une ligne
const PAS_DE_GOMME = 5; // une ligne gommée est relue tous les millimètres
/* un trait est droit si aucun point ne s'écarte de la corde de plus d'une unité (0,2 mm, la moitié de l'épaisseur du
   trait : l'œil ne le voit pas) ; un trait tremblé, en zigzag ou courbe n'attire pas */
const ECART_DU_TRAIT_DROIT = 1;

/* les côtés de l'instrument qui se collent : les deux longs bords de la règle, les deux côtés de l'angle droit de
   l'équerre ; aucun pour le compas ni pour une figure */
/** @param {string} type @param {number} longueur @returns {PointXY[][]} */
function cotesAColler(type, longueur) {
  const origine = { x: 0, y: 0 },
    bout = { x: longueur, y: 0 };
  if (type === "regle")
    return [
      [origine, bout],
      [
        { x: 0, y: 65 },
        { x: longueur, y: 65 },
      ],
    ];
  if (type === "equerre")
    return [
      [origine, bout],
      [origine, { x: 0, y: (longueur * 2) / 3 }],
    ];
  return [];
}
/* un trait de crayon est-il vraiment droit, comme un trait tracé le long d'un instrument ? */
/** @param {PointXY[]} points @returns {boolean} */
function traitDroit(points) {
  const depart = points[0],
    bout = points[points.length - 1],
    longueur = Math.hypot(bout.x - depart.x, bout.y - depart.y);
  if (longueur <= TRAIT_MINIMAL) return false;
  const { normale } = reperesDeLaLigne({ debut: depart, fin: bout });
  return points.every(
    point => Math.abs((point.x - depart.x) * normale.x + (point.y - depart.y) * normale.y) <= ECART_DU_TRAIT_DROIT
  );
}
/* les sommets d'un carré, d'un rectangle ou d'un triangle, tels qu'ils sont dessinés (geometrie-dessin.js) : ceux
   gardés dans la figure, sinon calculés d'après sa largeur et sa hauteur, qui peuvent être négatives */
/** @param {Figure} figure @returns {number[][]} */
function sommetsDuPolygone(figure) {
  if (figure.sommets) return figure.sommets;
  const largeur = figure.w || 0,
    hauteur = figure.h || 0;
  if (figure.type === "triangle") {
    const bas = Math.max(0, hauteur);
    return [
      [largeur / 2, Math.min(0, hauteur)],
      [largeur, bas],
      [0, bas],
    ];
  }
  if (figure.type !== "carre" && figure.type !== "rectangle") return [];
  const cote = Math.min(Math.abs(largeur), Math.abs(hauteur)),
    droite = figure.type === "carre" ? Math.sign(largeur) * cote : largeur,
    bas = figure.type === "carre" ? Math.sign(hauteur) * cote : hauteur;
  return [
    [0, 0],
    [droite, 0],
    [droite, bas],
    [0, bas],
  ];
}
/* les lignes d'une figure avant tout effacement : un segment, une droite, un trait droit ou les côtés d'un polygone ;
   aucune pour un cercle, un point, un trait courbe ou un instrument */
/** @param {Figure} figure @returns {LigneDeFigure[]} */
function lignesEntieres(figure) {
  if (figure.type === "segment" || figure.type === "droite")
    return [{ debut: { x: 0, y: 0 }, fin: { x: figure.w || 0, y: figure.h || 0 }, droite: figure.type === "droite" }];
  if (figure.type === "trace") {
    const points = (figure.points || []).map(([x, y]) => ({ x, y }));
    return points.length > 1 && traitDroit(points)
      ? [{ debut: points[0], fin: points[points.length - 1], droite: false }]
      : [];
  }
  const sommets = sommetsDuPolygone(figure).map(([x, y]) => ({ x, y }));
  return sommets.map((sommet, i) => ({ debut: sommet, fin: sommets[(i + 1) % sommets.length], droite: false }));
}
/* la gomme est-elle passée sur ce point de la figure ? (trajets gardés en fractions d'une feuille de 1000 × 600) */
/** @param {Figure} figure @param {PointXY} point @returns {boolean} */
const pointGomme = (figure, point) =>
  (figure.effacements || []).some(({ trajet, rayonX }) =>
    trajet.some((passage, i) => {
      const [debut, fin] = [trajet[Math.max(0, i - 1)], passage].map(([x, y]) => ({ x: x * 1000, y: y * 600 })),
        proche = Geometrie.projeter(point, debut, fin);
      return Math.hypot(point.x - proche.x, point.y - proche.y) <= rayonX * 1000;
    })
  );
/* ce que la gomme a laissé d'une ligne : ses morceaux encore visibles. Une ligne effacée n'attire plus rien, sinon
   l'instrument se collerait dans le vide. */
/** @param {Figure} figure @param {LigneDeFigure} ligne @returns {LigneDeFigure[]} */
function morceauxVisibles(figure, ligne) {
  if (!figure.effacements?.length) return [ligne];
  const { debut, fin } = ligne,
    // une droite est dessinée 20 fois son vecteur avant ses repères, et 20 fois après
    [premier, dernier] = ligne.droite ? [-20, 21] : [0, 1],
    longueur = Math.hypot(fin.x - debut.x, fin.y - debut.y) * (dernier - premier),
    nombre = Math.max(1, Math.ceil(longueur / PAS_DE_GOMME));
  /** @type {LigneDeFigure[]} */
  const morceaux = [];
  let enCours = /** @type {LigneDeFigure|null} */ (null);
  for (let i = 0; i <= nombre; i++) {
    const part = premier + ((dernier - premier) * i) / nombre,
      point = { x: debut.x + (fin.x - debut.x) * part, y: debut.y + (fin.y - debut.y) * part };
    if (pointGomme(figure, point)) enCours = null;
    else if (enCours) enCours.fin = point;
    else morceaux.push((enCours = { debut: point, fin: point, droite: false }));
  }
  return morceaux;
}
/* les lignes d'une figure qui attirent un instrument, dans son repère : visibles et assez longues */
/** @param {Figure} figure @returns {LigneDeFigure[]} */
const lignesDeLaFigure = figure =>
  lignesEntieres(figure)
    .flatMap(ligne => morceauxVisibles(figure, ligne))
    .filter(({ debut, fin }) => Math.hypot(fin.x - debut.x, fin.y - debut.y) > LIGNE_MINIMALE);

/** L'aimant de la règle et de l'équerre. */
Geometrie.declarerPartie(
  /** @type {MembresDeLAimant & ThisType<GeometrieComplete>} */ ({
    /* Instruments « magnétiques » : pendant qu'on déplace la règle ou l'équerre, un de ses côtés proche d'une ligne et
     presque parallèle à elle s'y colle (tourné juste ce qu'il faut, plaqué contre elle) ; il glisse ensuite le long de
     la ligne. Une autre règle d'abord, puis une droite, un segment, un trait droit ou le côté d'une figure. */
    /** Les lignes qui attirent l'instrument déplacé (lui-même excepté). @param {Figure} instrument @returns {LigneAimant[]} */
    lignesAimant(instrument) {
      const figures = this.reglages().figures.filter(figure => figure.id !== instrument.id),
        regles = new Set(figures.filter(figure => figure.type === "regle").map(figure => figure.id)),
        bords = /** @type {GuideDroit[]} */ (this.guides().filter(guide => guide.n && regles.has(guide.instrument)));
      return [
        ...bords.map(guide => ({ debut: guide.debut, fin: guide.fin, regle: true })),
        ...figures.flatMap(figure =>
          lignesDeLaFigure(figure).map(ligne => ({
            debut: this.monde(figure, ligne.debut),
            fin: this.monde(figure, ligne.fin),
            droite: ligne.droite,
            regle: false,
          }))
        ),
      ];
    },
    /* le côté de l'instrument le mieux placé pour se coller à une ligne : assez droit, assez près, une règle d'abord */
    /** @param {Figure} figure @param {PointXY[][]} cotes @param {number} longueur @returns {Collage|null} */
    meilleurCollage(figure, cotes, longueur) {
      const ANGLE = 9,
        PRES = 22;
      /** @type {Collage|null} */
      let mieux = null;
      for (const ligne of this.lignesAimant(figure)) {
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
    /** Colle la règle ou l'équerre sur la ligne la plus proche. @param {Figure} figure */
    aimanterInstrument(figure) {
      const longueur = figure.longueur || 500,
        cotes = cotesAColler(figure.type, longueur);
      const mieux = this.meilleurCollage(figure, cotes, longueur);
      if (!mieux) return;
      this.tourner(figure, -mieux.ecartAngle);
      const { ligne } = mieux,
        { normale } = reperesDeLaLigne(ligne),
        pointA = this.monde(figure, mieux.premierPoint),
        pointB = this.monde(figure, mieux.secondPoint),
        marge = { x: (pointA.x + pointB.x) / 2, y: (pointA.y + pointB.y) / 2 },
        distance = (marge.x - ligne.debut.x) * normale.x + (marge.y - ligne.debut.y) * normale.y;
      figure.x -= normale.x * distance;
      figure.y -= normale.y * distance;
    },
  })
);

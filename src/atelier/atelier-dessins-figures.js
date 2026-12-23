/* Atelier, dessins des figures : les figures, le quadrillage, les fractions et les frises.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier-geometrie.js (mesures),
     texte-riche.js et atelier-couleurs.js.
   Données : rien ne s'enregistre ici : chaque dessin rend du HTML ou du SVG (en millimètres) d'après un élément.
   Accroches : aucune ; atelier-dessins.js range ces dessins dans Atelier.DESSIN, par type d'élément.
   Pourquoi ainsi : ce qui se trace (figures, fractions, frises) vit ici, à part des nombres et des écritures, pour que chaque module reste court. */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";

/** Les couleurs propres aux dessins des figures. */
const COULEURS_DES_FIGURES = Object.freeze({
  /** les points d'un papier pointé */
  pointDuQuadrillage: "#5b6573",
  /** les lignes d'un quadrillage */
  ligneDuQuadrillage: "#7d8794",
});

/** Les dessins des figures et des frises : un type d'élément donne le HTML ou le SVG qui le dessine.
 *  @type {Record<string, (e: import("./atelier.js").ElementAtelier) => string>} */
const DESSINS_DES_FIGURES = {
  /** Dessine une figure géométrique. */
  figure(e) {
    const styleForme = `fill="none" stroke="${COULEURS_ATELIER.noir}" stroke-width=".4" stroke-linejoin="round"`,
      forme = e.forme,
      enCm = (/** @type {number} */ valeur) => String(Math.round(valeur) / 10).replace(".", ",") + " cm",
      sommets = Atelier.sommets(e);
    const corps = Atelier.contourDeFigure(e, sommets, styleForme);
    const extra = Atelier.figureExtra(e, sommets);
    const cotes =
      !e.cotes || !["carre", "triangle", "segment", "cercle"].includes(forme) ? "" : Atelier.cotesDeFigure(e, enCm);
    return Atelier.svgmm(e, corps + cotes + extra);
  },
  /** Dessine un quadrillage. */
  quadrillage(e) {
    const morceaux = [];
    if (e.style === "points") {
      for (let x = 0; x <= e.w + 0.01; x += e.pas)
        for (let y = 0; y <= e.h + 0.01; y += e.pas) morceaux.push(`<circle cx="${x}" cy="${y}" r=".35"/>`);
      morceaux.unshift(`<g fill="${COULEURS_DES_FIGURES.pointDuQuadrillage}">`);
      morceaux.push("</g>");
    } else {
      for (let x = 0; x <= e.w + 0.01; x += e.pas) morceaux.push(`<path d="M${x} 0V${e.h}"/>`);
      for (let y = 0; y <= e.h + 0.01; y += e.pas) morceaux.push(`<path d="M0 ${y}H${e.w}"/>`);
      morceaux.unshift(`<g stroke="${COULEURS_DES_FIGURES.ligneDuQuadrillage}" stroke-width=".2">`);
      morceaux.push("</g>");
    }
    if (e.axe === "vertical") {
      const x = Math.round(e.w / 2 / e.pas) * e.pas;
      morceaux.push(
        `<path d="M${x} 0V${e.h}" stroke="${COULEURS_ATELIER.axeDeSymetrie}" stroke-width=".45" ` +
          `stroke-dasharray="2 1.2"/>`
      );
    }
    if (e.axe === "horizontal") {
      const y = Math.round(e.h / 2 / e.pas) * e.pas;
      morceaux.push(
        `<path d="M0 ${y}H${e.w}" stroke="${COULEURS_ATELIER.axeDeSymetrie}" stroke-width=".45" ` +
          `stroke-dasharray="2 1.2"/>`
      );
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  frise(e) {
    const corps = +e.taille || 12;
    return e.modele === "dates" ? Atelier.friseDates(e, corps) : Atelier.friseCases(e, corps);
  },
  /** Dessine une fraction : disque, droite graduée ou bande partagée. */
  fraction(e) {
    if (e.modele === "disque") return Atelier.svgmm(e, Atelier.fractionDisque(e).join(""));
    if (e.modele === "droite") return Atelier.svgmm(e, Atelier.fractionDroite(e).join(""));
    return Atelier.svgmm(e, Atelier.fractionBande(e).join(""));
  },
};

const PARTIE_DES_FIGURES = {
  /** Le contour d'une figure : cercle, triangle rectangle, segment, carré ou polygone de ses sommets.
   *  @returns {string} */
  contourDeFigure(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number[][]} */ sommets,
    /** @type {string} */ styleForme
  ) {
    if (e.forme === "cercle")
      return `<ellipse cx="${e.w / 2}" cy="${e.h / 2}" rx="${e.w / 2}" ry="${e.h / 2}" ${styleForme}/>`;
    if (e.forme === "triangle") return `<path d="M0 ${e.h}H${e.w}L0 0z" ${styleForme}/>`;
    if (e.forme === "segment")
      return `<path d="M0 ${e.h / 2}H${e.w}M0 ${e.h / 2 - 1.5}v3M${e.w} ${e.h / 2 - 1.5}v3" ${styleForme}/>`;
    if (e.forme === "carre") return `<rect width="${e.w}" height="${e.h}" ${styleForme}/>`;
    return `<path d="M${sommets.map(point => point.join(" ")).join("L")}z" ${styleForme}/>`;
  },
  /** Les longueurs écrites d'une figure : la largeur dessous, la hauteur à droite (sauf segment et cercle).
   *  @returns {string} */
  cotesDeFigure(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {(valeur: number) => string} */ enCm
  ) {
    const police = `font-size="3.4" font-family="Glacis Lecture" fill="${COULEURS_ATELIER.encreGrise}"`;
    const basY = (e.forme === "segment" ? e.h / 2 : e.h) + 4.3;
    const largeur = `<text x="${e.w / 2}" y="${basY}" text-anchor="middle" ${police}>${enCm(e.w)}</text>`;
    if (e.forme === "segment" || e.forme === "cercle") return largeur;
    return largeur + `<text x="${e.w + 1.5}" y="${e.h / 2 + 1.2}" ${police}>${enCm(e.h)}</text>`;
  },
  /** Fraction en disque : n parts égales dont les k premières sont colorées. @returns {string[]} */
  fractionDisque(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const n = e.n,
      k = e.partsColoriees,
      couleurPart = COULEURS_ATELIER.partColoriee,
      morceaux = [],
      styleTrait = `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"`;
    const rayon = Math.min(e.w, e.h) / 2 - 0.3,
      centreX = e.w / 2,
      centreY = e.h / 2;
    if (n === 1)
      morceaux.push(
        `<circle cx="${centreX}" cy="${centreY}" r="${rayon}" ` +
          `fill="${k ? couleurPart : COULEURS_ATELIER.papier}" ${styleTrait}/>`
      );
    else
      for (let i = 0; i < n; i++) {
        const angleDebut = (i * 2 * Math.PI) / n,
          angleFin = ((i + 1) * 2 * Math.PI) / n,
          point = (/** @type {number} */ angle) =>
            `${centreX + rayon * Math.sin(angle)} ${centreY - rayon * Math.cos(angle)}`;
        const grandArc = angleFin - angleDebut > Math.PI ? 1 : 0,
          arc = `A${rayon} ${rayon} 0 ${grandArc} 1 ${point(angleFin)}`;
        morceaux.push(
          `<path d="M${centreX} ${centreY}L${point(angleDebut)}${arc}z" ` +
            `fill="${i < k ? couleurPart : COULEURS_ATELIER.papier}" ` +
            `${styleTrait} stroke-linejoin="round"/>`
        );
      }
    return morceaux;
  },
  /** Fraction sur une droite graduée de 0 à a, partagée en n parts par unité ; les fractions de « vides » sont des
   *  cases à remplir. @returns {string[]} */
  fractionDroite(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const n = e.n,
      morceaux = [];
    const departX = 4,
      unite = (e.w - 9) / e.unites,
      y = 5,
      vides = String(e.vides ?? "")
        .split(/[\s;]+/)
        .map(fraction => {
          const [numerateur, denominateur] = fraction.split("/").map(Number);
          return denominateur ? numerateur / denominateur : NaN;
        })
        .filter(Number.isFinite);
    morceaux.push(
      `<path d="M${departX - 2} ${y}H${e.w - 1.5}M${e.w - 4} ${y - 1.7}l2.5 1.7-2.5 1.7" fill="none" ` +
        `stroke="${COULEURS_ATELIER.noir}" stroke-width=".4" stroke-linecap="round"/>`
    );
    for (let j = 0; j <= e.unites * n; j++) {
      const x = departX + (j * unite) / n,
        ent = j % n === 0;
      morceaux.push(
        `<path d="M${x} ${y - (ent ? 2.2 : 1.3)}V${y + (ent ? 2.2 : 1.3)}" stroke="${COULEURS_ATELIER.noir}" ` +
          `stroke-width="${ent ? 0.4 : 0.25}"/>`
      );
      if (vides.some(vide => Math.abs(vide - j / n) < 1e-6))
        morceaux.push(
          `<rect x="${x - 4}" y="${y + 3.2}" width="8" height="6.4" rx=".8" fill="${COULEURS_ATELIER.papier}" ` +
            `stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>`
        );
      else if (ent)
        morceaux.push(
          `<text x="${x}" y="${y + 7.8}" text-anchor="middle" font-size="4" ` +
            `font-family="Glacis Lecture">${j / n}</text>`
        );
    }
    return morceaux;
  },
  /** Fraction en bande découpée en n parts dont les k premières sont colorées. @returns {string[]} */
  fractionBande(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const n = e.n,
      k = e.partsColoriees,
      couleurPart = COULEURS_ATELIER.partColoriee,
      morceaux = [],
      styleTrait = `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"`;
    for (let i = 0; i < n; i++)
      morceaux.push(
        `<rect x="${0.2 + (i * (e.w - 0.4)) / n}" y=".2" width="${(e.w - 0.4) / n}" height="${e.h - 0.4}" ` +
          `fill="${i < k ? couleurPart : COULEURS_ATELIER.papier}" ${styleTrait}/>`
      );
    return morceaux;
  },
  /* frise graduée en années : axe, graduations, évènements (traits puis étiquettes) */
  /** @returns {string} */
  friseDates(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {number} */ corps) {
    const taillePolice = corps * 0.3528,
      largeurFleche = 5,
      morceaux = [],
      styleTrait = `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"`;
    const debut = +e.de,
      fin = Math.max(+e.jusqua, debut + 1),
      pas = Math.max(+e.pas || 1, (fin - debut) / 300),
      evenements = /** @type {Array<{ annee: number, texte: string }>} */ (Atelier.evenements(e.evenements)),
      axeY = e.h - taillePolice * 1.4 - 3,
      largeurUtile = e.w - largeurFleche - 2,
      positionDeLAnnee = (/** @type {number} */ valeur) => 1 + ((valeur - debut) / (fin - debut)) * largeurUtile,
      pasEtiquette = Math.max(1, +e.etiq || 1);
    morceaux.push(
      `<path d="M0 ${axeY}H${e.w - largeurFleche}" fill="none" ${styleTrait}/>` +
        `<path d="M${e.w - largeurFleche} ${axeY - 2}L${e.w} ${axeY}L${e.w - largeurFleche} ${axeY + 2}Z" ` +
        `fill="${COULEURS_ATELIER.noir}"/>`
    );
    for (let k = 0; debut + k * pas <= fin + 1e-9; k++) {
      const valeur = debut + k * pas,
        positionX = positionDeLAnnee(valeur),
        lab = k % pasEtiquette === 0;
      morceaux.push(`<path d="M${positionX} ${axeY - (lab ? 1.8 : 1)}V${axeY + (lab ? 1.8 : 1)}" ${styleTrait}/>`);
      if (lab)
        morceaux.push(
          Atelier.texteSvg(
            positionX,
            axeY + 2.2 + taillePolice,
            Atelier.annee(Math.round(valeur * 100) / 100),
            taillePolice * 0.9,
            'text-anchor="middle"'
          )
        );
    }
    /* les traits d'abord, puis les étiquettes (un trait ne barre pas l'étiquette d'un autre évènement) */
    const nombreNiveaux = evenements.length > 4 ? 3 : 2,
      places = evenements.map((evenement, i) => {
        const positionX = positionDeLAnnee(evenement.annee),
          boiteY = axeY - 4 - (i % nombreNiveaux) * (taillePolice * 1.6 + 3),
          vide = evenement.texte === "?" || !evenement.texte,
          w = vide ? 26 : Atelier.largeurTexte(evenement.texte, corps) + 3;
        return {
          evenement: evenement,
          X: positionX,
          boiteY: boiteY,
          vide,
          w,
          centreX: Math.max(w / 2, Math.min(e.w - w / 2, positionX)),
        };
      });
    for (const { X: positionX, boiteY: boiteY } of places)
      morceaux.push(
        `<path d="M${positionX} ${axeY}V${boiteY}" fill="none" stroke="${COULEURS_ATELIER.encreRouge}" ` +
          `stroke-width=".35"/><circle cx="${positionX}" cy="${axeY}" r="1" fill="${COULEURS_ATELIER.encreRouge}"/>`
      );
    places.forEach(({ evenement: evenement, boiteY: boiteY, vide, w, centreX: centreX }) => {
      const hauteurVide = Math.max(7, taillePolice * 1.5),
        hauteur = taillePolice * 1.5;
      const caseVide =
        `<rect x="${centreX - w / 2}" y="${boiteY - hauteurVide}" width="${w}" height="${hauteurVide}" ` +
        `fill="${COULEURS_ATELIER.papier}" ` +
        `stroke="${COULEURS_ATELIER.noir}" stroke-width=".3" stroke-dasharray="1.2 .8"/>`;
      const texte = () =>
        Atelier.texteSvg(centreX, boiteY - taillePolice * 0.4, evenement.texte, taillePolice, 'text-anchor="middle"');
      morceaux.push(
        vide
          ? caseVide
          : `<rect x="${centreX - w / 2}" y="${boiteY - hauteur}" width="${w}" height="${hauteur}" rx="1" ` +
              `fill="${COULEURS_ATELIER.pastelJaune}" stroke="none"/>${texte()}`
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },

  /* frise en cases : une case par étape, bornes graduées dessous */
  /** @returns {string} */
  friseCases(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {number} */ corps) {
    const taillePolice = corps * 0.3528,
      largeurFleche = 5,
      morceaux = [],
      styleTrait = `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"`;
    const cases = Atelier.liste(/** @type {string} */ (e.cases)),
      n = Math.max(1, cases.length),
      vid = Atelier.nombres(e.vides),
      hauteurCase = Math.max(8, taillePolice * 2.4),
      hautCases = 1.5,
      largeurUtile = e.w - largeurFleche,
      largeurCase = largeurUtile / n,
      bornes = Atelier.liste(e.bornes);
    // une case colorée par étape ; sa phrase est réduite pour tenir, et omise pour les cases « vides » à remplir
    cases.forEach((/** @type {string} */ texte, /** @type {number} */ i) => {
      morceaux.push(
        `<rect x="${i * largeurCase}" y="${hautCases}" width="${largeurCase}" height="${hauteurCase}" ` +
          `fill="${Atelier.PASTEL[i % 6]}" ${styleTrait}/>`
      );
      if (!vid.includes(i + 1)) {
        const largeurLibelle = Atelier.largeurTexte(texte, corps),
          tailleAjustee =
            largeurLibelle > largeurCase - 1.5 ? (taillePolice * (largeurCase - 1.5)) / largeurLibelle : taillePolice;
        morceaux.push(
          Atelier.texteSvg(
            i * largeurCase + largeurCase / 2,
            hautCases + hauteurCase / 2 + tailleAjustee * 0.35,
            texte,
            tailleAjustee,
            'text-anchor="middle"'
          )
        );
      }
    });
    // la pointe de flèche au bout de la frise
    morceaux.push(
      `<path d="M${largeurUtile} ${hautCases - 1.5}L${e.w} ${hautCases + hauteurCase / 2}L${largeurUtile} ${hautCases + hauteurCase + 1.5}Z" fill="${Atelier.PASTEL[(n - 1) % 6]}" ${styleTrait}/>`
    );
    // avec n + 1 bornes, la première est au début de la frise ; sinon la borne n° i marque la fin de la case n° i
    const rangs = bornes.length === n + 1 ? bornes.map((_, indice) => indice) : bornes.map((_, indice) => indice + 1);
    // les bornes graduées sous la frise ; collées au bord, elles s'alignent vers l'intérieur pour ne pas sortir de la page
    bornes.forEach((/** @type {string} */ texte, /** @type {number} */ i) => {
      const positionX = rangs[i] * largeurCase;
      morceaux.push(
        `<path d="M${positionX} ${hautCases + hauteurCase}v2.2" ${styleTrait}/>`,
        Atelier.texteSvg(
          Math.max(0, Math.min(e.w, positionX)),
          hautCases + hauteurCase + 2.4 + taillePolice * 0.85,
          texte,
          taillePolice * 0.85,
          `text-anchor="${Atelier.ancrageDeBorne(positionX, largeurUtile)}"`
        )
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },

  /* une borne collée au bord de la frise s'aligne vers l'intérieur */
  /** @returns {"start" | "end" | "middle"} */
  ancrageDeBorne(/** @type {number} */ positionX, /** @type {number} */ largeurUtile) {
    if (positionX < 1) return "start";
    return positionX > largeurUtile - 1 ? "end" : "middle";
  },
};
Atelier.declarerPartie(PARTIE_DES_FIGURES);
/** Les membres des dessins de figures (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DES_FIGURES} MembresDesDessinsDeFigures */

export { DESSINS_DES_FIGURES };

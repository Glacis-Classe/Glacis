/* Géométrie, dessin : la surface (quadrillage, figures, instruments, traits, sélection de zone) et chaque figure en SVG,
   avec ses ronds de rotation, son bouton « Supprimer », ses mesures et ses effacements.
   Couche : fonctions (tableaux/).
   Données : lit les figures de la Géométrie (prefs.tableau.geometrie) ; n'écrit rien.
   Accroches : aucune.
   Pourquoi ainsi : sorti de geometrie.js ; figure() (157 lignes) est coupé en forme, instrument,
     ronds de la figure sélectionnée et bouton « Supprimer », dans le même ordre qu'avant (une forme peut être remplacée
     par la suivante : un triangle par ses sommets). Membres ajoutés à Geometrie par declarerPartie. */
import { $, esc, html } from "../coeur/page.js";
import { GEO_MARGE, Geometrie } from "./geometrie.js";
import { HistoTab } from "./historique.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/* les couleurs des instruments posés sur la feuille : des teintes transparentes, pour voir le dessin au travers */
const COULEURS_INSTRUMENTS = Object.freeze({
  regle: "#f9df8955",
  equerre: "#b9e2ce66",
  compas: "#c7d4f277",
  charniereDuCompas: "#c7d4f299",
  rapporteur: "#c7e4ff77",
  /** le second trait, pointillé, qui donne son grain au crayon de papier */
  grainDuCrayon: "#262626",
});

/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").MesureEcrite} MesureEcrite */
/** @typedef {import("./geometrie.js").ReglagesGeometrie} ReglagesGeometrie */
/** Un instrument dessiné : son trait et les places de ses ronds de rotation. @typedef {{trait: string, poignees: number[][]}} DessinDInstrument */
/** Les membres de la Géométrie écrits dans ce module : le dessin des figures.
 *  @typedef {{dessiner: () => void,
 *    figure: (figure: Figure) => string,
 *    commandesDeLaFigure: (figure: Figure, poignees: number[][], instrument: boolean, longueur: number) => string,
 *    traitForme: (figure: Figure, mesures: MesuresDeLaFigure) => string,
 *    traitInstrument: (figure: Figure, mesures: MesuresDeLaFigure, trait: string) => DessinDInstrument,
 *    poigneesSelection: (figure: Figure, mesures: MesuresDeLaFigure) => number[][],
 *    boutonRetirer: (figure: Figure, instrument: boolean, longueur: number) => string}} MembresDuDessinDeGeometrie */

/* les mesures d'une figure : largeur et hauteur (signées, puis positives), coin en haut à gauche, remplissage, longueur */
function mesuresDeLaFigure(/** @type {Figure} */ figure, /** @type {string} */ teinte) {
  const w = figure.w || 0,
    h = figure.h || 0,
    largeur = Math.abs(w),
    hauteur = Math.abs(h),
    fill = figure.plein ? teinte + "22" : "transparent",
    longueur = figure.longueur || 500;
  return { w, h, xMin: Math.min(0, w), yMin: Math.min(0, h), W: largeur, H: hauteur, fill, L: longueur };
}
/** Un rond de rotation, à l'endroit donné. @param {number[]} sommet */
const rondDeRotation = ([x, y]) =>
  `<g data-tourner="1" class="geometrieTourne"><title>Tourner</title>` +
  `<circle class="geometriePrise" cx="${x}" cy="${y}" r="14"/><circle class="geometriePoignee" cx="${x}" cy="${y}" r="7"/></g>`;
/* les mesures écrites sur une figure */
function mesuresEcrites(/** @type {Figure} */ figure) {
  if (!figure.mesures) return "";
  return figure.mesures
    .map(
      (/** @type {MesureEcrite} */ marque) =>
        `<text class="geometrieMesureTexte" x="${marque.x}" y="${marque.y}" text-anchor="middle" fill="currentColor" ` +
        `stroke="none" font-size="14">${esc(marque.texte)}</text>`
    )
    .join("");
}
/* le curseur de la surface : un crayon (de la couleur du stylo), la gomme, sinon la flèche */
function curseurDeLaSurface(/** @type {string} */ outil, /** @type {ReglagesGeometrie} */ geo) {
  if (outil === "dessin")
    return Tableau.curseurOutil("crayon", geo.mine === "stylo" ? geo.couleur : COULEURS_TABLEAUX.crayonGris);
  if (outil === "gomme") return Tableau.curseurOutil("gomme");
  return "default";
}

/* trait de crayon : le gris crayonné a un grain (un second trait, plus fin et pointillé, par-dessus) ; un seul point
   devient un petit rond */
function traitDeCrayon(/** @type {Figure} */ figure) {
  if (figure.points?.length === 1)
    return (
      `<circle cx="${figure.points[0][0]}" cy="${figure.points[0][1]}" r="${(figure.epaisseur || 2) / 2}" ` +
      `fill="currentColor" stroke="none"/>`
    );
  const forme = `M${(figure.points || []).map(point => point.join(" ")).join("L")}`,
    epaisseur = figure.epaisseur || 2;
  const trait =
    figure.mine === "crayon"
      ? `<path d="${forme}" stroke-width="${epaisseur}" stroke-opacity=".68" stroke-linecap="round"/>` +
        `<path d="${forme}" stroke="${COULEURS_INSTRUMENTS.grainDuCrayon}" stroke-opacity=".32" stroke-width="${Math.max(0.6, epaisseur * 0.45)}" ` +
        `stroke-dasharray="1.4 2.2" stroke-linecap="round"/>`
      : `<path d="${forme}" stroke-width="${epaisseur}" stroke-linecap="round"/>`;
  return trait + `<path class="geometriePrendre" d="${forme}"/>`;
}
/** Un segment, ou une droite (le même trait prolongé loin des deux côtés). @param {Figure} figure @param {MesuresDeLaFigure} mesures */
function traitDeSegment(figure, { w, h }) {
  const decalage = figure.type === "droite" ? 20 : 0;
  return (
    `<path d="M${-w * decalage} ${-h * decalage}L${w * (1 + decalage)} ${h * (1 + decalage)}"/>` +
    `<path class="geometriePrendre" d="M${-w * decalage} ${-h * decalage}L${w * (1 + decalage)} ${h * (1 + decalage)}"/>` +
    `<circle r="3" fill="currentColor"/><circle cx="${w}" cy="${h}" r="3" fill="currentColor"/>`
  );
}
/** Un rectangle, ou un carré (le plus petit des deux côtés). @param {Figure} figure @param {MesuresDeLaFigure} mesures */
function traitDeRectangle(figure, { w, h, W: largeur, H: hauteur, fill }) {
  const largeurForme = figure.type === "carre" ? Math.min(largeur, hauteur) : largeur,
    hauteurForme = figure.type === "carre" ? largeurForme : hauteur;
  return (
    `<rect x="${w < 0 ? -largeurForme : 0}" y="${h < 0 ? -hauteurForme : 0}" ` +
    `width="${largeurForme}" height="${hauteurForme}" fill="${fill}"/>`
  );
}
/* le tracé de chaque type de figure (une figure, puis ses mesures) */
/** Les mesures d'une figure : largeur et hauteur signées, coin, taille, remplissage, longueur. @typedef {ReturnType<typeof mesuresDeLaFigure>} MesuresDeLaFigure */
/** @typedef {(figure: Figure, mesures: MesuresDeLaFigure) => string} TraceDeForme */
const TRACES_DES_FORMES = new Map(
  /** @type {[string, TraceDeForme][]} */ ([
    ["trace", traitDeCrayon],
    ["point", () => '<circle r="5" fill="currentColor"/><circle class="geometriePrendre" r="9"/>'],
    ["segment", traitDeSegment],
    ["droite", traitDeSegment],
    ["cercle", (figure, { w, h, fill }) => `<circle r="${Math.hypot(w, h)}" fill="${fill}"/><path d="M-4 0h8M0-4v8"/>`],
    ["rectangle", traitDeRectangle],
    ["carre", traitDeRectangle],
    [
      "triangle",
      (figure, { xMin: xMin, yMin: yMin, W: largeur, H: hauteur, fill }) =>
        `<path d="M${xMin + largeur / 2} ${yMin}L${xMin + largeur} ${yMin + hauteur}H${xMin}Z" fill="${fill}"/>`,
    ],
  ])
);

/* règle : graduée de 0,5 en 0,5 cm (25 unités), seuls les entiers sont écrits ; un bout avant 0 et après la fin, où
   sont ses ronds */
function regleDessinee(/** @type {number} */ longueur) {
  const marge = GEO_MARGE,
    graduations = Array.from({ length: Math.floor(longueur / 25) + 1 }, (_, i) => `M${i * 25} 0v${i % 2 ? 12 : 22}`);
  const trait =
    `<rect x="${-marge}" width="${longueur + 2 * marge}" height="65" rx="4" fill="${COULEURS_INSTRUMENTS.regle}"/>` +
    `<path d="${graduations.join("")}"/>${Array.from(
      { length: Math.floor(longueur / 50) + 1 },
      (_, i) =>
        `<text x="${i * 50}" y="44" text-anchor="middle" ` +
        `stroke="none" fill="currentColor" font-size="15">${i}</text>`
    ).join("")}`;
  return {
    trait: trait,
    poignees: [
      [-marge / 2, 32.5],
      [longueur + marge / 2, 32.5],
    ],
  };
}
/* équerre : mêmes graduations sur ses deux côtés de l'angle droit ; ses ronds près des deux pointes */
function equerreDessinee(/** @type {number} */ longueur) {
  const hauteurTrait = (longueur * 2) / 3,
    traitsDuBas = Array.from(
      { length: Math.floor((longueur - 60) / 25) + 1 },
      (_, i) => `M${i * 25} 0v${i % 2 ? 10 : 18}`
    ).join(""),
    traitsDuCote = Array.from(
      { length: Math.floor((hauteurTrait - 60) / 25) + 1 },
      (_, i) => `M0 ${i * 25}h${i % 2 ? 10 : 18}`
    ).join("");
  const trait =
    `<path d="M0 0H${longueur}L0 ${hauteurTrait}Z M35 35V${hauteurTrait - 65}L${longueur - 110} 35Z" ` +
    `fill="${COULEURS_INSTRUMENTS.equerre}" fill-rule="evenodd"/>` +
    `<path d="M0 25h25V0${traitsDuBas}${traitsDuCote}"/>${Array.from(
      { length: Math.floor((longueur - 60) / 50) },
      (_, i) =>
        `<text x="${(i + 1) * 50}" y="31" ` +
        `text-anchor="middle" fill="currentColor" stroke="none" ` +
        `font-size="13">${i + 1}</text>`
    ).join("")}${Array.from(
      { length: Math.floor((hauteurTrait - 60) / 50) },
      (_, i) =>
        `<text x="25" y="${(i + 1) * 50 + 5}" ` +
        `text-anchor="middle" fill="currentColor" stroke="none" font-size="13">${i + 1}</text>`
    ).join("")}`;
  return {
    trait: trait,
    poignees: [
      [longueur - 40, 12],
      [12, hauteurTrait - 40],
    ],
  };
}
/* compas : crayon en main, le bout du crayon du compas reste libre pour commencer un arc ; la charnière le tourne */
function compasDessine(/** @type {number} */ longueur, /** @type {Figure} */ figure, /** @type {string} */ outil) {
  const rayon = figure.rayon || 100;
  const trait =
    `<circle class="geometrieCercleGuide" r="${rayon}" stroke-dasharray="5 6" stroke-width="1"/>` +
    `<path d="M-9 0L-9 -145Q0 -165 9 -145L${rayon + 9} -3L${rayon} 0L0 -130L0 0Z" fill="${COULEURS_INSTRUMENTS.compas}"/>` +
    `<path d="M0 -165v-25M0 -190h18M${rayon} 0v14M0 0v8"/><circle cy="-145" r="9" fill="${COULEURS_INSTRUMENTS.charniereDuCompas}"/>`;
  if (outil === "dessin") return { trait: trait, poignees: [[0, -145]] };
  return {
    trait: trait,
    poignees: [
      [0, -145],
      [rayon, 0],
    ],
  };
}
/* rapporteur : demi-disque gradué de 10 en 10 degrés */
function rapporteurDessine() {
  const trait = `<path d="M-150 0A150 150 0 0 1 150 0Z" fill="${COULEURS_INSTRUMENTS.rapporteur}"/>${Array.from(
    { length: 19 },
    (_, i) => {
      const angle = (i * Math.PI) / 18,
        x = Math.cos(angle),
        y = -Math.sin(angle);
      return (
        `<path d="M${x * 150} ${y * 150}L${x * 130} ${y * 130}"/>` +
        `<text x="${x * 112}" y="${y * 112}" text-anchor="middle" font-size="12" fill="currentColor" stroke="none">${i * 10}</text>`
      );
    }
  ).join("")}<path d="M-8 0h16M0-8v16"/>`;
  return {
    trait: trait,
    poignees: [
      [-150, 0],
      [150, 0],
    ],
  };
}
/* le dessin de chaque instrument */
const INSTRUMENTS_DESSINES = new Map([
  ["regle", regleDessinee],
  ["equerre", equerreDessinee],
  ["compas", compasDessine],
  ["rapporteur", rapporteurDessine],
]);

/** Les sommets d'une figure, pour y placer ses ronds de rotation. @param {Figure} figure @param {MesuresDeLaFigure} mesures */
function sommetsDeLaFigure(figure, { w, h, xMin: xMin, yMin: yMin, W: largeur, H: hauteur }) {
  if (figure.sommets) return figure.sommets;
  if (figure.type === "triangle")
    return [
      [xMin + largeur / 2, yMin],
      [xMin + largeur, yMin + hauteur],
      [xMin, yMin + hauteur],
    ];
  if (["segment", "droite"].includes(figure.type))
    return [
      [0, 0],
      [w, h],
    ];
  if (figure.type === "cercle") {
    const rayon = Math.hypot(w, h);
    return [
      [-rayon, 0],
      [rayon, 0],
    ];
  }
  if (figure.type === "point") return [[40, 0]];
  return [
    [xMin, yMin],
    [xMin + largeur, yMin + hauteur],
  ];
}
/* où se place le bouton « Supprimer » d'un instrument, à côté de lui */
function placeDuBoutonDInstrument(/** @type {string} */ type, /** @type {number} */ longueur) {
  if (type === "regle") return [longueur + GEO_MARGE + 22, -24];
  if (type === "equerre") return [longueur + 24, -24];
  if (type === "compas") return [26, -160];
  if (type === "rapporteur") return [135, -90];
  return [135, -24];
}

/** Le dessin de la Géométrie (membres de Geometrie). */
Geometrie.declarerPartie(
  /** @satisfies {MembresDuDessinDeGeometrie & ThisType<GeometrieComplete>} */ ({
    /** Redessine toute la surface de la Géométrie : grille, figures, instruments et poignées. */
    dessiner() {
      const surface = this.svg;
      if (!surface?.isConnected) return;
      const geo = this.reglages(),
        ids = new Set(geo.figures.map((/** @type {Figure} */ figure) => figure.id));
      /* sélection : un objet seul suit « selection » ; les objets retirés en sortent */
      if (this.choisies.size <= 1) this.choisies = new Set(this.selection ? [this.selection] : []);
      for (const id of [...this.choisies]) if (!ids.has(id)) this.choisies.delete(id);
      this.syncSel();
      let figures = geo.figures.map(
        (/** @type {Figure} */ figure) =>
          this.apercus.get(figure.id) || (this.apercu?.id === figure.id ? this.apercu : figure)
      );
      if (
        this.apercu &&
        !figures.some((/** @type {Figure} */ figure) => figure.id === /** @type {Figure} */ (this.apercu).id)
      )
        figures.push(this.apercu);
      figures = [
        ...figures.filter(
          (/** @type {Figure} */ figure) => !this.instruments.includes(figure.type) && figure.type !== "trace"
        ),
        ...figures.filter((/** @type {Figure} */ figure) => this.instruments.includes(figure.type)),
        ...figures.filter((/** @type {Figure} */ figure) => figure.type === "trace"),
      ];
      /* quadrillage : bien plus large que la vue, car un écran plus large que le tableau en montre davantage sur les côtés */
      const boite = this.vueBox(),
        zone = this.zone;
      surface.classList.toggle("geometrieDessine", ["dessin", "gomme"].includes(this.outil));
      surface.style.cursor = curseurDeLaSurface(this.outil, geo);
      const figuresHtml = figures.map((/** @type {Figure} */ figure) => this.figure(figure)).join("");
      surface.innerHTML = html`<defs><pattern id="geometrieGrille" width="25" height="25"
      patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--rf-trait)" stroke-width="1"/></pattern></defs>${
        geo.quadrillage
          ? html`<rect x="${boite.x - boite.w}" y="${boite.y - boite.h}" width="${3 * boite.w}" height="${3 * boite.h}" fill="url(#geometrieGrille)"/>`
          : ""
      }${html.brut(figuresHtml)}${zone ? html`<rect class="geometrieZone" x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}"/>` : ""}`;
      HistoTab.maj();
      $("#geometrieTourner")?.toggleAttribute("disabled", !this.choisies.size);
      $("#geometrieSupprimer")?.toggleAttribute("disabled", !this.choisies.size);
    },
    /** Le dessin SVG d'une figure (forme, instrument, poignées de sélection). */
    figure(/** @type {Figure} */ figure) {
      const teinte = esc(figure.couleur || COULEURS_TABLEAUX.figure),
        mesures = mesuresDeLaFigure(figure, teinte),
        longueur = mesures.L,
        instrument = this.instruments.includes(figure.type);
      let { trait: trait, poignees } = this.traitInstrument(figure, mesures, this.traitForme(figure, mesures));
      if (!instrument && figure.type !== "trace" && figure.id === this.selection && this.outil === "selection")
        poignees = this.poigneesSelection(figure, mesures);
      const commandes = this.commandesDeLaFigure(figure, poignees, instrument, longueur);
      trait += mesuresEcrites(figure);
      if (figure.effacements?.length && !instrument)
        trait = Tableau.masqueGomme(
          trait,
          figure.effacements,
          "geo-gomme-" + figure.id,
          1000,
          600,
          this.bornes(figure, true)
        );
      const cls = [
        this.choisies.has(figure.id) ? "geometrieSelection" : "",
        instrument ? "geometrieInstrument" : "",
        figure.type === "trace" ? "geometrieTrace" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return (
        `<g data-figure="${esc(figure.id)}" ` +
        `transform="translate(${figure.x} ${figure.y}) rotate(${figure.angle || 0})" color="${teinte}" ` +
        `stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"${cls ? ` class="${cls}"` : ""}>` +
        `<title>${this.formes[figure.type] || "Figure"}</title>${trait}${commandes}</g>`
      );
    },
    /* les commandes d'une figure : ses ronds de rotation, puis son bouton « Supprimer » */
    commandesDeLaFigure(
      /** @type {Figure} */ figure,
      /** @type {number[][]} */ poignees,
      /** @type {boolean} */ instrument,
      /** @type {number} */ longueur
    ) {
      let commandes = "";
      /* ronds de rotation : toujours là sur les instruments (même crayon en main), sur la figure sélectionnée sinon */
      if (poignees.length && figure.id !== "apercu") commandes += poignees.map(rondDeRotation).join("");
      if (figure.type !== "trace" && figure.id !== "apercu")
        commandes += this.boutonRetirer(figure, instrument, longueur);
      return commandes;
    },
    /* le tracé d'une figure (trait, point, segment, droite, cercle, rectangle, carré, triangle) ; une figure donnée par
     ses sommets est tracée par ses sommets, quel que soit son type */
    traitForme(/** @type {Figure} */ figure, /** @type {MesuresDeLaFigure} */ mesures) {
      if (figure.sommets)
        return `<path d="M${figure.sommets.map(point => point.join(" ")).join("L")}Z" fill="${mesures.fill}"/>`;
      return TRACES_DES_FORMES.get(figure.type)?.(figure, mesures) ?? "";
    },
    /* le tracé d'un instrument et ses ronds de rotation (règle, équerre, compas, rapporteur) ; trait : la forme déjà
     tracée, gardée pour une figure qui n'est pas un instrument */
    traitInstrument(/** @type {Figure} */ figure, { L: longueur }, /** @type {string} */ trait) {
      const dessiner = INSTRUMENTS_DESSINES.get(figure.type);
      return dessiner ? dessiner(longueur, figure, this.outil) : { trait: trait, poignees: [] };
    },
    /* une figure seule sélectionnée, sans outil : ses ronds de rotation, près des sommets */
    poigneesSelection(/** @type {Figure} */ figure, /** @type {MesuresDeLaFigure} */ mesures) {
      const centre = this.centre(figure);
      let poignees = sommetsDeLaFigure(figure, mesures);
      poignees = poignees.map((/** @type {number[]} */ [x, y]) => {
        const dx = x - centre.x,
          dy = y - centre.y,
          distance = Math.hypot(dx, dy);
        return distance
          ? [centre.x + dx * Math.max(1, 40 / distance), centre.y + dy * Math.max(1, 40 / distance)]
          : [centre.x + 40, centre.y];
      });
      return poignees;
    },
    /* le bouton « Supprimer » d'une figure (en haut à droite de ses bornes) ou d'un instrument (à sa place fixe) */
    boutonRetirer(/** @type {Figure} */ figure, /** @type {boolean} */ instrument, /** @type {number} */ longueur) {
      let x, y;
      if (instrument) [x, y] = placeDuBoutonDInstrument(figure.type, longueur);
      else {
        const boite = this.bornes(figure.type === "droite" ? { ...figure, type: "segment" } : figure, true);
        [x, y] = [boite.x + boite.w + 24, boite.y - 24];
      }
      return (
        `<g data-retirer="${esc(figure.id)}" class="geometrieRetirer" transform="translate(${x} ${y})" role="button" tabindex="0" aria-label="Supprimer : ${this.formes[figure.type]}">` +
        `<title>Supprimer ${instrument ? "cet instrument" : "cette figure"}</title><circle class="geometriePrise" r="20"/>` +
        `<path d="M-4 -4l8 8M-4 4l8-8"/></g>`
      );
    },
  })
);

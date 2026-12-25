/* Géométrie : figures, instruments transparents et tracés guidés en coordonnées du tableau (1 cm = 50 unités).
   Instruments (10 novembre 2026) : toujours saisissables, quel que soit l'outil pris (le crayon peut rester en main) ;
   tout le dessin de l'instrument le déplace, ses ronds de côté le font tourner (plus de prise centrale). Un trait commencé
   hors d'un instrument reste un trait : il longe le bord sans jamais emporter l'instrument ; crayon ou gomme en main, un appui
   sur le bord lui-même (bande de 1,2 mm le long des côtés droits) trace ou gomme au lieu de prendre l'instrument.
   Dock : Crayon (gris crayonné ou couleur, épaisseur : palette au-dessus), Gomme, Règle et Équerre (palette 10, 15 ou 20 cm,
   graduées de 0,5 en 0,5 cm, entiers écrits), Compas (palette : écartement de 1 à 10 cm, par demi-centimètre ; il règle aussi
   le compas sélectionné), Figures, puis le zoom du tableau (− 100 % + ; molette avec Ctrl ; molette ou bouton du milieu pour
   se déplacer quand la vue est agrandie).
   Sélection, sans outil, comme le Tableau blanc et la Numération : clic court = sélectionner (Maj ou Ctrl : ajouter, retirer),
   clic maintenu dans le vide = sélection de zone, clic maintenu sur un objet = le déplacer avec la sélection, Suppr = retirer
   (↶ en haut, Ctrl+Z), Échap = vider la sélection. ↶ ↷ et la corbeille (tout supprimer) sont communs aux tableaux
   (tableaux/historique.js) ; ils se servent de la pile de la Géométrie (annules, retablis).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les figures et réglages de la Géométrie (prefs.tableau.geometrie, par Tableau.regler).
   Accroches : aucune ; s'inscrit auprès de Tableau comme type « geometrie » (Tableau.declarerType).
   Pourquoi ainsi : le dessin des figures (geometrie-dessin.js), les gestes sur la surface (geometrie-gestes.js), le dock
     et ses palettes (geometrie-dock.js), les figures aux mesures précises (geometrie-figures.js), les guides du
     crayon (geometrie-guides.js) et l'aimant (geometrie-aimant.js) en sont sortis : ce module garde l'état, la pile ↶ ↷, la
     sélection, le zoom et les calculs d'une figure (bornes, centre, rotation). Il est typé en strict. */
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau, ZOOMS_TAB } from "./tableaux.js";

/** Un point du tableau (1 cm = 50 unités). @typedef {{x: number, y: number}} PointXY */
/** Une mesure écrite sur une figure, à sa place. @typedef {{x: number, y: number, texte: string}} MesureEcrite */
/** Une figure ou un instrument posé : sa place, son angle et ses mesures ; les membres propres à un type (longueur d'un
 *  instrument, rayon du compas, points d'un tracé, sommets d'un triangle) sont facultatifs.
 *  @typedef {{id: string, type: string, x: number, y: number, w?: number, h?: number, angle?: number,
 *    longueur?: number, rayon?: number, couleur?: string, plein?: boolean, mine?: string, epaisseur?: number,
 *    points?: number[][], sommets?: number[][], mesures?: MesureEcrite[],
 *    effacements?: import("./outils-lignes.js").Effacement[]}} Figure */
/** Les réglages de la Géométrie (prefs.tableau.geometrie). @typedef {{figures: Figure[], quadrillage: boolean,
 *  aimant: boolean, couleur: string, plein: boolean, mine: string, epaisseur: number, ecartement: number,
 *  zoom: number, encre?: import("../coeur/encre-traits.js").TraitEncre[]}} ReglagesGeometrie */
/** Un rectangle, en unités du tableau. @typedef {{x: number, y: number, w: number, h: number}} Rectangle */
/** Le cadre visible de la surface et son centre. @typedef {Rectangle & {centreX: number, centreY: number}} CadreDeLaVue */
/** Un bord d'instrument qui guide le crayon : ses deux bouts et sa normale (côté de l'instrument).
 *  @typedef {{instrument: string, debut: PointXY, fin: PointXY, n: PointXY, centre?: undefined, rayon?: undefined}} GuideDroit */
/** Le cercle du compas, guide du crayon.
 *  @typedef {{centre: PointXY, rayon: number, instrument?: undefined, debut?: undefined, fin?: undefined, n?: undefined}} GuideCercle */
/** Un guide du crayon : bord droit d'un instrument ou cercle du compas. @typedef {GuideDroit | GuideCercle} Guide */
/** Les membres écrits dans geometrie.js : l'état, la pile ↶ ↷, la sélection, le zoom et les calculs d'une figure.
 *  @typedef {{retablir: (etat: EtatDe<MembresDeGeometrie>) => void, declarerPartie: (partie: object) => void,
 *    outil: string, selection: string|null, choisies: Set<string>, menu: string|null, annules: string[],
 *    retablis: string[], apercu: Figure|null, apercus: Map<string, Figure>, zone: Rectangle|null,
 *    vue: {centreX: number, centreY: number}, formes: Object<string, string>, instruments: string[],
 *    reglages: () => ReglagesGeometrie, memoriser: (avant: string) => void,
 *    changer: (modifier: (geo: ReglagesGeometrie) => void) => void, historique: (sens: number) => void,
 *    syncSel: () => void, selectionner: (ids: Iterable<string>) => void, vider: () => void,
 *    retirer: (id: string|null|undefined) => void, retirerSelection: () => void,
 *    touche: (evenement: KeyboardEvent) => boolean, choisir: (outil: string) => void, choisirCrayon: () => void,
 *    ouvrirMenu: (k: string) => void, zoom: () => number, vueBox: () => CadreDeLaVue, borner: () => void,
 *    zoomer: (sens: number, autour?: PointXY) => void, cadrer: () => void, centre: (figure: Figure) => PointXY,
 *    monde: (figure: Figure, point: PointXY) => PointXY, local: (figure: Figure, point: PointXY) => PointXY,
 *    ecartTrait: () => number, bornes: (figure: Figure, avecMesures?: boolean) => Rectangle,
 *    tourner: (figure: Figure, angle: number) => void}} MembresDeGeometrie */
/** Tous les membres de la Géométrie : les siens, ceux de ses parties (dock, figures, guides) et le dessin.
 *  @typedef {MembresDeGeometrie & import("./geometrie-dessin.js").MembresDuDessinDeGeometrie &
 *    import("./geometrie-gestes.js").MembresDesGestesDeGeometrie & import("./geometrie-dock.js").MembresDuDock &
 *    import("./geometrie-figures.js").MembresDesFigures & import("./geometrie-guides.js").MembresDesGuides &
 *    import("./geometrie-aimant.js").MembresDeLAimant} GeometrieComplete */

const tableau = Tableau;

/** Bout de la règle avant le 0 et après la dernière graduation, en unités du tableau (dessin et bornes). */
const GEO_MARGE = 24; // bout de la règle avant le 0 et après la dernière graduation (unités du tableau)
/* les points qui comptent pour le cadre d'une figure : le tracé libre, les sommets, ou deux coins (0, 0) et (largeur,
   hauteur) ; un cercle va de −rayon à +rayon (le rayon est la longueur du vecteur (w, h)), une droite de −20 à +21
   fois son vecteur */
/** @param {Figure} figure @returns {number[][]} */
function pointsDeLaFigure(figure) {
  if (figure.type === "cercle") {
    const rayon = Math.hypot(figure.w || 0, figure.h || 0);
    return [
      [-rayon, -rayon],
      [rayon, rayon],
    ];
  }
  if (figure.type === "droite") {
    const w = figure.w || 0,
      h = figure.h || 0;
    return [
      [-20 * w, -20 * h],
      [21 * w, 21 * h],
    ];
  }
  if (figure.type === "trace") return figure.points || [];
  return (
    figure.sommets || [
      [0, 0],
      [figure.w || 0, figure.h || 0],
    ]
  );
}
/** Le tableau Géométrie : figures, instruments, tracés guidés, sélection, zoom, pile ↶ ↷ propre. */
const Geometrie = /** @type {GeometrieComplete} */ (
  /** @type {MembresDeGeometrie & ThisType<GeometrieComplete>} */ ({
    /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
     *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeGeometrie>} etat */
    retablir(etat) {
      Object.assign(this, etat);
    },
    /** Le dessin et les gestes de la Géométrie sont écrits dans geometrie-dessin.js et geometrie-gestes.js : ils ajoutent
     *  leurs membres ici, sans en remplacer un. @param {object} partie */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k))
          throw new Error(`Geometrie.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
          /** @type {Record<string, unknown>} */ (partie)[k];
      }
    },
    outil: "selection",
    selection: /** @type {string|null} */ (null),
    choisies: /** @type {Set<string>} */ (new Set()),
    menu: /** @type {string|null} */ (null),
    annules: /** @type {string[]} */ ([]),
    retablis: /** @type {string[]} */ ([]),
    apercu: /** @type {Figure|null} */ (null),
    apercus: /** @type {Map<string, Figure>} */ (new Map()),
    zone: /** @type {Rectangle|null} */ (null),
    vue: { centreX: 500, centreY: 300 },
    formes: {
      selection: "Déplacer",
      point: "Point",
      segment: "Segment",
      droite: "Droite",
      cercle: "Cercle",
      carre: "Carré",
      rectangle: "Rectangle",
      triangle: "Triangle",
      regle: "Règle",
      equerre: "Équerre",
      compas: "Compas",
      rapporteur: "Rapporteur",
      trace: "Dessin",
    },
    instruments: ["regle", "equerre", "compas", "rapporteur"],
    /** @returns {ReglagesGeometrie} */
    reglages() {
      return Tableau.prefs().geometrie;
    },
    /** Garde l'état d'avant pour pouvoir annuler. @param {string} avant */
    memoriser(avant) {
      if (avant === JSON.stringify(this.reglages())) return;
      this.annules.push(avant);
      if (this.annules.length > 50) this.annules.shift();
      this.retablis = [];
    },
    /** Modifie la géométrie (fonction donnée) et l'enregistre. @param {(geo: ReglagesGeometrie) => void} modifier */
    changer(modifier) {
      const avant = JSON.stringify(this.reglages());
      tableau.regler(etat => modifier(etat.geometrie));
      this.memoriser(avant);
      this.dessiner();
    },
    /** Annule (sens -1) ou rétablit (sens 1) un geste. @param {number} sens */
    historique(sens) {
      const pileOrigine = sens < 0 ? this.annules : this.retablis,
        pileDestination = sens < 0 ? this.retablis : this.annules;
      if (!pileOrigine.length) return;
      pileDestination.push(JSON.stringify(this.reglages()));
      tableau.regler(etat => (etat.geometrie = JSON.parse(/** @type {string} */ (pileOrigine.pop()))));
      this.vider();
      Tableau.rendre();
    },
    /* ----- sélection : choisies (tous les objets choisis) ; selection = l'objet seul choisi (poignées de rotation d'une figure) ----- */
    syncSel() {
      this.selection = this.choisies.size === 1 ? [...this.choisies][0] : null;
    },
    /** @param {Iterable<string>} ids */
    selectionner(ids) {
      this.choisies = new Set(ids);
      this.syncSel();
    },
    vider() {
      this.choisies.clear();
      this.selection = null;
    },
    /** Retire une figure. @param {string|null|undefined} id */
    retirer(id) {
      if (!id) return;
      this.choisies.delete(id);
      this.syncSel();
      this.changer(geo => (geo.figures = geo.figures.filter(figure => figure.id !== id)));
    },
    /** Retire les figures sélectionnées. */
    retirerSelection() {
      const ids = new Set(this.choisies);
      if (!ids.size) return;
      this.vider();
      this.changer(geo => (geo.figures = geo.figures.filter(figure => !ids.has(figure.id))));
      tableau.outils();
    },
    /** Réagit aux touches du clavier dans la géométrie. @param {KeyboardEvent} evenement @returns {boolean} */
    touche(evenement) {
      if (["Delete", "Backspace"].includes(evenement.key) && this.choisies.size) {
        this.retirerSelection();
        return true;
      }
      if (evenement.key === "Escape" && (this.choisies.size || this.menu)) {
        this.vider();
        this.menu = null;
        this.dessiner();
        tableau.outils();
        return true;
      }
      return false;
    },
    /* ----- outils du dock ----- */
    /** @param {string} outil */
    choisir(outil) {
      this.outil = this.outil === outil ? "selection" : outil;
      this.menu = null;
      this.vider();
      this.dessiner();
      tableau.outils();
    },
    choisirCrayon() {
      this.choisir("dessin");
    },
    /** @param {string} k */
    ouvrirMenu(k) {
      this.menu = this.menu === k ? null : k;
      tableau.outils();
    },
    /* ----- zoom et vue : 100 % = le tableau entier (1000 × 600) ; agrandi, la vue se déplace (molette, bouton du milieu) ----- */
    zoom() {
      const zoom = +this.reglages().zoom;
      return ZOOMS_TAB.includes(zoom) ? zoom : 1;
    },
    /** Le cadre visible de la surface (selon le zoom et le centre). @returns {CadreDeLaVue} */
    vueBox() {
      const zoom = this.zoom(),
        w = 1000 / zoom,
        h = 600 / zoom,
        centreX = zoom > 1 ? this.vue.centreX : 500,
        centreY = zoom > 1 ? this.vue.centreY : 300;
      return { x: centreX - w / 2, y: centreY - h / 2, w, h, centreX: centreX, centreY: centreY };
    },
    borner() {
      this.vue.centreX = Math.max(0, Math.min(1000, this.vue.centreX));
      this.vue.centreY = Math.max(0, Math.min(600, this.vue.centreY));
    },
    /** Zoome (sens) autour d'un point. @param {number} sens @param {PointXY} [autour] */
    zoomer(sens, autour) {
      const zoom = this.zoom(),
        i = ZOOMS_TAB.indexOf(zoom),
        nouveauZoom = sens ? ZOOMS_TAB[Math.max(0, Math.min(ZOOMS_TAB.length - 1, i + sens))] : 1;
      if (nouveauZoom === zoom) return;
      const boite = this.vueBox();
      if (!sens) this.vue = { centreX: 500, centreY: 300 };
      else if (autour) {
        const w = 1000 / nouveauZoom,
          h = 600 / nouveauZoom,
          echelleX = (autour.x - boite.x) / boite.w,
          echelleY = (autour.y - boite.y) / boite.h;
        this.vue = { centreX: autour.x - echelleX * w + w / 2, centreY: autour.y - echelleY * h + h / 2 };
      } else this.vue = { centreX: boite.centreX, centreY: boite.centreY };
      this.borner();
      tableau.regler(etat => (etat.geometrie.zoom = nouveauZoom));
      this.cadrer();
      tableau.outils();
    },
    /** Place la vue sur la surface selon le zoom. */
    cadrer() {
      const surface = this.svg;
      if (!surface) return;
      const boite = this.vueBox();
      surface.setAttribute("viewBox", `${boite.x} ${boite.y} ${boite.w} ${boite.h}`);
      this.dessiner();
    },
    /** Le centre d'une figure. @param {Figure} figure @returns {PointXY} */
    centre(figure) {
      const longueur = figure.longueur || 500;
      if (figure.type === "regle") return { x: longueur / 2, y: 32.5 };
      if (figure.type === "equerre") return { x: longueur / 3, y: (longueur * 2) / 9 };
      if (this.instruments.includes(figure.type)) return { x: 0, y: 0 };
      const limites = this.bornes(figure);
      return { x: limites.x + limites.w / 2, y: limites.y + limites.h / 2 };
    },
    /** Passe d'un point du repère de la figure à la surface (inverse de local). @param {Figure} figure @param {PointXY} point
     *  @returns {PointXY} */
    monde(figure, point) {
      const depart = ((figure.angle || 0) * Math.PI) / 180;
      return {
        x: figure.x + point.x * Math.cos(depart) - point.y * Math.sin(depart),
        y: figure.y + point.x * Math.sin(depart) + point.y * Math.cos(depart),
      };
    },
    /** Passe d'un point de la surface au repère de la figure (inverse de monde). @param {Figure} figure @param {PointXY} point
     *  @returns {PointXY} */
    local(figure, point) {
      const depart = (-(figure.angle || 0) * Math.PI) / 180,
        x = point.x - figure.x,
        y = point.y - figure.y;
      return { x: x * Math.cos(depart) - y * Math.sin(depart), y: x * Math.sin(depart) + y * Math.cos(depart) };
    },
    /** Distance gardée entre le trait et le bord de la règle. @returns {number} */
    ecartTrait() {
      const matrice = this.svg?.getScreenCTM(),
        e = this.reglages();
      return 1 + (e.epaisseur || 2) / 2 + 2 / (matrice ? Math.hypot(matrice.a, matrice.b) : 1);
    },
    /** Le plus petit rectangle qui contient la figure (avec ses mesures si demandé). @param {Figure} figure
     *  @param {boolean} [avecMesures] @returns {Rectangle} */
    bornes(figure, avecMesures = false) {
      // les points qui comptent : le tracé libre, les sommets, ou deux coins (0, 0) et (largeur, hauteur) ; marge autour
      let points = pointsDeLaFigure(figure);
      const marge = figure.type === "trace" ? Math.max(2, figure.epaisseur || 2) : 6;
      // avec les mesures : on ajoute la place de leurs textes (estimée à 9 unités par lettre)
      if (avecMesures && figure.mesures)
        points = [
          ...points,
          ...figure.mesures.flatMap(mesure => [
            [mesure.x - mesure.texte.length * 4.5, mesure.y - 16],
            [mesure.x + mesure.texte.length * 4.5, mesure.y + 4],
          ]),
        ];
      if (!points.length) points = [[0, 0]];
      // le plus petit rectangle qui contient tous les points
      const limites = points.reduce(
        (limites, point) => ({
          x: Math.min(limites.x, point[0]),
          y: Math.min(limites.y, point[1]),
          X: Math.max(limites.X, point[0]),
          Y: Math.max(limites.Y, point[1]),
        }),
        { x: Infinity, y: Infinity, X: -Infinity, Y: -Infinity }
      );
      // ce rectangle, agrandi de la marge de chaque côté
      return {
        x: limites.x - marge,
        y: limites.y - marge,
        w: limites.X - limites.x + 2 * marge,
        h: limites.Y - limites.y + 2 * marge,
      };
    },
    /** Tourne la figure autour de son centre. @param {Figure} figure @param {number} angle */
    tourner(figure, angle) {
      const centre = this.centre(figure),
        point = this.monde(figure, centre);
      figure.angle = (figure.angle || 0) + angle;
      const projete = this.monde(figure, centre);
      figure.x += point.x - projete.x;
      figure.y += point.y - projete.y;
    },
  })
);
Tableau.declarerType("geometrie", {
  /** Les réglages de la géométrie. */
  prefs: reglages => ({
    figures: [],
    quadrillage: true,
    aimant: true,
    couleur: COULEURS_TABLEAUX.bleu,
    plein: false,
    mine: "crayon",
    epaisseur: 2,
    ecartement: 3,
    zoom: 1,
    .../** @type {Partial<ReglagesGeometrie> | undefined} */ (reglages.tableau?.geometrie),
  }),
  /** @param {HTMLElement} fond */
  fond: fond => Geometrie.fond(fond),
  /** @param {HTMLElement} conteneur */
  options: conteneur => Geometrie.options(conteneur),
  actions: () => [],
  /** @param {KeyboardEvent} evenement */
  touche: evenement => Geometrie.touche(evenement),
});

export { GEO_MARGE, Geometrie };

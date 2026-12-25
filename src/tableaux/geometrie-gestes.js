/* Géométrie, gestes sur la surface : prendre, déplacer et tourner les figures et les instruments, tracer au crayon
   (guidé par les bords des instruments), gommer, sélection de zone, déplacer et agrandir la vue (bouton du milieu, molette).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les figures de la Géométrie (prefs.tableau.geometrie, par Tableau.regler).
   Accroches : aucune ; gestes de la souris et du doigt sur la surface du tableau.
   Pourquoi ainsi : sorti de geometrie.js : fond() faisait 295 lignes, dont les gestes en fonctions
     enfermées les unes dans les autres. Chaque surface a son état (E : le geste en cours, la molette), comme avant ; ces
     membres sont ajoutés à Geometrie par declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { $, html } from "../coeur/page.js";
import { Geometrie } from "./geometrie.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").Guide} Guide */
/* le geste en cours sur la surface, selon ce que l'appui a pris : la vue (pan), la gomme, la sélection de zone, des
   figures (origines : leur place au début) ou un trait de crayon (figure) ; « avant » : les réglages d'avant, pour ↶ */
/** @typedef {{pan: true, x: number, y: number, vueDeDepart: {centreX: number, centreY: number}, pointDeReference?: undefined, nouveau?: false,
 *    avant?: undefined, gomme?: false, zone?: false, origines?: false, figure?: undefined}} GesteSurLaVue */
/** @typedef {{gomme: true, pointDeReference: PointXY, avant: string, pan?: false, zone?: false,
 *    origines?: false, figure?: undefined, nouveau?: false}} GesteDeGomme */
/** @typedef {{zone: true, pointDeReference: PointXY, pan?: false, avant?: undefined, gomme?: false,
 *    origines?: false, figure?: undefined, nouveau?: false}} GesteDeZone */
/** @typedef {{origines: Map<string, Figure>, pointDeReference: PointXY, avant: string, id: string, rotation: boolean,
 *    ajout: boolean, etaitSel: boolean, clientXDepart: number, clientYDepart: number, bouge: boolean, pan?: false,
 *    gomme?: false, zone?: false, figure?: undefined, nouveau?: false}} GesteDeFigures */
/** @typedef {{figure: Figure, nouveau: true, guide: Guide|null, pointDeReference: PointXY, avant: string, pan?: false,
 *    gomme?: false, zone?: false, origines?: false}} GesteDeTrace */
/** @typedef {GesteSurLaVue|GesteDeGomme|GesteDeZone|GesteDeFigures|GesteDeTrace} GesteEnCours */
/** L'état d'une surface : le geste en cours et le cumul de la molette. @typedef {{dep: GesteEnCours|null, molette: number}} EtatDuGeste */
/** Les membres de la Géométrie écrits dans ce module : les gestes sur la surface.
 *  @typedef {{fond: (fond: HTMLElement) => void, svg?: SVGSVGElement | null,
 *    echelleSurface: (surface: SVGSVGElement) => number,
 *    pointSurface: (surface: SVGSVGElement, e: MouseEvent, aimant?: boolean) => PointXY,
 *    gommerFigures: (depart: PointXY, arrivee: PointXY) => void,
 *    appuyer: (e: PointerEvent, surface: SVGSVGElement, etatGeste: EtatDuGeste) => void,
 *    appuyerMilieu: (e: PointerEvent, surface: SVGSVGElement, etatGeste: EtatDuGeste) => void,
 *    figureVisee: (e: PointerEvent, point: PointXY) => {id: string|undefined, rotation: boolean, aPrendre: boolean},
 *    prendreFigure: (e: PointerEvent, etatGeste: EtatDuGeste,
 *      prise: {id: string, pointDeReference: PointXY, avant: string, rotation: boolean}) => void,
 *    commencerTrace: (etatGeste: EtatDuGeste, point: PointXY, avant: string) => void,
 *    deplacer: (e: PointerEvent, surface: SVGSVGElement, etatGeste: EtatDuGeste) => void,
 *    deplacerVue: (e: PointerEvent, surface: SVGSVGElement, dep: GesteSurLaVue) => void,
 *    deplacerFigures: (e: PointerEvent, point: PointXY, dep: GesteDeFigures) => void,
 *    finir: (e: PointerEvent, etatGeste: EtatDuGeste) => void,
 *    abandonnerGeste: (geste: GesteEnCours) => void,
 *    finirZone: () => void,
 *    finirFigures: (geste: GesteDeFigures) => void,
 *    molette: (e: WheelEvent, surface: SVGSVGElement, etatGeste: EtatDuGeste) => void}} MembresDesGestesDeGeometrie */

/** Les gestes sur la surface de la Géométrie (membres de Geometrie). */
Geometrie.declarerPartie(
  /** @satisfies {MembresDesGestesDeGeometrie & ThisType<GeometrieComplete>} */ ({
    /** Prépare la surface de dessin de la Géométrie dans le fond du tableau. */
    fond(/** @type {HTMLElement} */ fond) {
      fond.classList.add("geometrieFond");
      fond.innerHTML = html`<svg class="geometrieSurface" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Tableau de géométrie"></svg>`;
      const surface = /** @type {SVGSVGElement} */ (/** @type {unknown} */ ($(".geometrieSurface", fond)));
      this.svg = surface;
      this.apercu = null;
      this.apercus.clear();
      this.zone = null;
      this.cadrer();
      /* le geste en cours sur cette surface et le cumul de la molette : un état par surface */
      const etatGeste = /** @type {EtatDuGeste} */ ({ dep: null, molette: 0 });
      surface.onpointerdown = e => this.appuyer(e, surface, etatGeste);
      surface.onpointermove = e => this.deplacer(e, surface, etatGeste);
      surface.onpointerup = e => this.finir(e, etatGeste);
      surface.onpointercancel = e => {
        Tableau.masquerApercuGomme();
        this.finir(e, etatGeste);
      };
      surface.onpointerleave = () => Tableau.masquerApercuGomme();
      surface.onkeydown = e => {
        const bouton = /** @type {Element} */ (e.target).closest("[data-retirer]");
        if (bouton && ["Enter", " "].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          this.retirer(bouton.dataset.retirer);
        }
      };
      surface.onwheel = e => this.molette(e, surface, etatGeste);
    },
    /* la taille d'une unité du tableau à l'écran */
    echelleSurface(/** @type {SVGSVGElement} */ surface) {
      const matrice = surface.getScreenCTM();
      return matrice ? Math.hypot(matrice.a, matrice.b) : 1;
    },
    /* le point du tableau sous la souris ; avec l'aimant, calé sur la grille (25 unités) */
    pointSurface(/** @type {SVGSVGElement} */ surface, /** @type {MouseEvent} */ e, aimant = false) {
      const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
          /** @type {DOMMatrix} */ (surface.getScreenCTM()).inverse()
        ),
        pasAimant = aimant && this.reglages().aimant ? 25 : 1;
      return { x: Math.round(point.x / pasAimant) * pasAimant, y: Math.round(point.y / pasAimant) * pasAimant };
    },
    /* la gomme passe de p à q : chaque figure touchée (sauf les instruments) reçoit cet effacement */
    gommerFigures(/** @type {PointXY} */ depart, /** @type {PointXY} */ arrivee) {
      const copieGeo = structuredClone(this.reglages()),
        debut = [depart.x, depart.y],
        fin = [arrivee.x, arrivee.y];
      let change = false;
      for (const figure of copieGeo.figures) {
        if (this.instruments.includes(figure.type)) continue;
        const debutLocal = this.local(figure, depart),
          finLocal = this.local(figure, arrivee),
          points = (figure.points || []).map(([x, y]) => {
            const pointMonde = this.monde(figure, { x, y });
            return [pointMonde.x, pointMonde.y];
          });
        if (
          figure.type === "trace"
            ? !Tableau.toucheTraitGomme(points, debut, fin, 14 + (figure.epaisseur || 2) / 2)
            : !Tableau.toucheRectGomme(
                [debutLocal.x, debutLocal.y],
                [finLocal.x, finLocal.y],
                14,
                this.bornes(figure, true)
              )
        )
          continue;
        (figure.effacements ||= []).push({
          trajet: [
            [debutLocal.x / 1000, debutLocal.y / 600],
            [finLocal.x / 1000, finLocal.y / 600],
          ],
          rayonX: 14 / 1000,
          rayonY: 14 / 600,
        });
        change = true;
      }
      if (change) Tableau.regler(etat => (etat.geometrie = copieGeo));
    },
    /* appui : instrument ou figure pris, gomme, crayon, ou sélection de zone dans le vide */
    appuyer(/** @type {PointerEvent} */ e, /** @type {SVGSVGElement} */ surface, /** @type {EtatDuGeste} */ etatGeste) {
      if (Tableau.dessin || Tableau.pointeur) return;
      if (e.button === 1) return this.appuyerMilieu(e, surface, etatGeste);
      if (e.button > 0) return;
      if (this.menu) {
        this.menu = null;
        Tableau.outils();
      }
      const retirer = /** @type {Element} */ (e.target).closest("[data-retirer]");
      if (retirer) {
        e.preventDefault();
        this.retirer(retirer.dataset.retirer);
        return;
      }
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      const avant = JSON.stringify(this.reglages()),
        point = this.pointSurface(surface, e),
        { id, rotation, aPrendre } = this.figureVisee(e, point);
      if (aPrendre)
        return this.prendreFigure(e, etatGeste, {
          id: /** @type {string} */ (id),
          pointDeReference: point,
          avant,
          rotation,
        });
      if (this.outil === "gomme") {
        etatGeste.dep = { pointDeReference: point, avant, gomme: true };
        this.gommerFigures(point, point);
        this.dessiner();
        return;
      }
      if (this.outil === "dessin") return this.commencerTrace(etatGeste, point, avant);
      /* dans le vide, sans outil : sélection de zone (Maj ou Ctrl : ajouter à la sélection) */
      if (!(e.shiftKey || e.ctrlKey || e.metaKey)) this.vider();
      etatGeste.dep = { pointDeReference: point, zone: true };
      this.zone = { x: point.x, y: point.y, w: 0, h: 0 };
      this.dessiner();
      Tableau.outils();
    },
    /* bouton du milieu : déplacer la vue agrandie */
    appuyerMilieu(
      /** @type {PointerEvent} */ e,
      /** @type {SVGSVGElement} */ surface,
      /** @type {EtatDuGeste} */ etatGeste
    ) {
      if (this.zoom() <= 1) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      etatGeste.dep = { pan: true, x: e.clientX, y: e.clientY, vueDeDepart: { ...this.vue } };
    },
    /* ce que vise l'appui : la figure sous le pointeur, son rond de rotation, et s'il faut la prendre */
    figureVisee(/** @type {PointerEvent} */ e, /** @type {PointXY} */ point) {
      const id = /** @type {Element} */ (e.target).closest("[data-figure]")?.dataset.figure,
        fig = id && this.reglages().figures.find(figure => figure.id === id),
        instrument = !!fig && this.instruments.includes(fig.type),
        rotation = !!(/** @type {Element} */ (e.target).closest("[data-tourner]"));
      /* crayon ou gomme en main, un appui sur le bord d'un instrument trace ou gomme au lieu de le prendre */
      const bord = instrument && !rotation && ["dessin", "gomme"].includes(this.outil) && this.surBord(point, id);
      const aPrendre = !!fig && !bord && (rotation || instrument || this.outil === "selection");
      return { id, rotation, aPrendre };
    },
    /* un instrument se prend toujours (tout son dessin) et se tourne par ses ronds, quel que soit l'outil ;
     une figure ou un trait se prend sans outil. Un clic court sélectionne, un clic maintenu déplace la sélection. */
    prendreFigure(
      /** @type {PointerEvent} */ e,
      /** @type {EtatDuGeste} */ etatGeste,
      { id, pointDeReference: point, avant, rotation }
    ) {
      const ajout = e.shiftKey || e.ctrlKey || e.metaKey,
        etaitSel = this.choisies.has(id);
      if (!etaitSel) {
        if (ajout && !rotation) {
          this.choisies.add(id);
          this.syncSel();
        } else this.selectionner([id]);
      }
      const groupe = rotation ? [id] : [...this.choisies],
        figs = this.reglages().figures;
      etatGeste.dep = {
        pointDeReference: point,
        avant,
        id,
        rotation,
        ajout,
        etaitSel,
        clientXDepart: e.clientX,
        clientYDepart: e.clientY,
        bouge: false,
        origines: new Map(
          /** @type {[string, Figure][]} */ (
            groupe
              .map(i => [i, figs.find(fig => fig.id === i)])
              .filter(([, figure]) => figure)
              .map(([i, figure]) => [i, structuredClone(figure)])
          )
        ),
      };
      this.dessiner();
    },
    /* un trait de crayon commence, déjà calé sur le guide le plus proche */
    commencerTrace(/** @type {EtatDuGeste} */ etatGeste, /** @type {PointXY} */ point, /** @type {string} */ avant) {
      const guide = this.guide(point),
        pointAimante = this.surGuide(point, guide, this.ecartTrait()),
        copieGeo = this.reglages(),
        figure = {
          id: crypto.randomUUID(),
          type: "trace",
          x: 0,
          y: 0,
          angle: 0,
          points: [[pointAimante.x, pointAimante.y]],
          couleur: copieGeo.mine === "stylo" ? copieGeo.couleur : COULEURS_TABLEAUX.crayonGris,
          epaisseur: copieGeo.epaisseur || 2,
          mine: copieGeo.mine === "stylo" ? "stylo" : "crayon",
        };
      etatGeste.dep = { pointDeReference: point, avant, figure: figure, nouveau: true, guide };
      this.apercu = figure;
      this.dessiner();
    },
    /** Suit le pointeur : aperçu de la gomme, déplacement de la vue, de la figure ou du tracé en cours. */
    deplacer(
      /** @type {PointerEvent} */ e,
      /** @type {SVGSVGElement} */ surface,
      /** @type {EtatDuGeste} */ etatGeste
    ) {
      if (this.outil === "gomme" && !etatGeste.dep?.origines) {
        const rayon = 14 * this.echelleSurface(surface);
        Tableau.apercuGomme(e, rayon, rayon, surface);
      }
      if (!etatGeste.dep) return;
      if (etatGeste.dep.pan) return this.deplacerVue(e, surface, etatGeste.dep);
      const point = this.pointSurface(surface, e);
      if (etatGeste.dep.gomme) {
        this.gommerFigures(etatGeste.dep.pointDeReference, point);
        etatGeste.dep.pointDeReference = point;
        this.dessiner();
        return;
      }
      if (etatGeste.dep.zone) {
        this.zone = {
          x: Math.min(etatGeste.dep.pointDeReference.x, point.x),
          y: Math.min(etatGeste.dep.pointDeReference.y, point.y),
          w: Math.abs(point.x - etatGeste.dep.pointDeReference.x),
          h: Math.abs(point.y - etatGeste.dep.pointDeReference.y),
        };
        this.dessiner();
        return;
      }
      if (etatGeste.dep.origines) return this.deplacerFigures(e, point, etatGeste.dep);
      if (etatGeste.dep.figure?.type === "trace" && etatGeste.dep.nouveau) {
        this.poursuivre(etatGeste.dep, point);
        this.dessiner();
      }
    },
    /* bouton du milieu : la vue agrandie suit la souris */
    deplacerVue(/** @type {PointerEvent} */ e, /** @type {SVGSVGElement} */ surface, /** @type {GesteSurLaVue} */ dep) {
      const k = this.echelleSurface(surface);
      this.vue = {
        centreX: dep.vueDeDepart.centreX - (e.clientX - dep.x) / k,
        centreY: dep.vueDeDepart.centreY - (e.clientY - dep.y) / k,
      };
      this.borner();
      this.cadrer();
    },
    /* figures prises : au-delà de 3 pixels, elles tournent (par leur rond) ou se déplacent, en aperçu jusqu'au lâcher */
    deplacerFigures(/** @type {PointerEvent} */ e, /** @type {PointXY} */ point, /** @type {GesteDeFigures} */ dep) {
      if (Math.hypot(e.clientX - dep.clientXDepart, e.clientY - dep.clientYDepart) > 3) dep.bouge = true;
      if (!dep.bouge) return;
      if (dep.rotation) {
        const figure = structuredClone(/** @type {Figure} */ (dep.origines.get(dep.id))),
          centre = this.monde(figure, this.centre(figure)),
          angle =
            Math.atan2(point.y - centre.y, point.x - centre.x) -
            Math.atan2(dep.pointDeReference.y - centre.y, dep.pointDeReference.x - centre.x);
        this.tourner(figure, (angle * 180) / Math.PI);
        this.apercus.set(figure.id, figure);
      } else
        for (const [i, origine] of dep.origines) {
          const figure = structuredClone(origine);
          figure.x += point.x - dep.pointDeReference.x;
          figure.y += point.y - dep.pointDeReference.y;
          /* « Aimant » allumé, une règle ou une équerre déplacée seule se colle à une ligne proche (geometrie-aimant.js) */
          if (dep.origines.size === 1 && this.reglages().aimant) this.aimanterInstrument(figure);
          this.apercus.set(i, figure);
        }
      this.dessiner();
    },
    /* fin du geste : la zone sélectionne, la figure déplacée ou tournée s'enregistre, le trait rejoint les figures */
    finir(/** @type {PointerEvent} */ e, /** @type {EtatDuGeste} */ etatGeste) {
      if (!etatGeste.dep) return;
      const geste = etatGeste.dep;
      etatGeste.dep = null;
      // geste de déplacement de la vue : rien à finir ici
      if (geste.pan) return;
      if (e.type === "pointercancel") return this.abandonnerGeste(geste);
      if (geste.zone) return this.finirZone();
      if (geste.origines) return this.finirFigures(geste);
      // gomme : les figures effacées pendant le geste sont déjà retirées ; on garde seulement l'état d'avant pour annuler
      if (geste.gomme) {
        this.memoriser(geste.avant);
        this.dessiner();
        return;
      }
      // sinon, une nouvelle figure vient d'être tracée : elle est ajoutée au tableau
      const figure = this.apercu || geste.figure;
      this.apercu = null;
      Tableau.regler(etat => etat.geometrie.figures.push(figure));
      this.memoriser(geste.avant);
      this.dessiner();
    },
    /* geste interrompu : les aperçus sont abandonnés, et la gomme rend l'état d'avant (geste.avant) */
    abandonnerGeste(/** @type {GesteEnCours} */ geste) {
      this.apercus.clear();
      this.apercu = null;
      this.zone = null;
      if (geste.gomme) Tableau.regler(etat => (etat.geometrie = JSON.parse(geste.avant)));
      this.dessiner();
    },
    /* rectangle de sélection (plus de 3 unités de large ou de haut) : les figures dont le centre est dedans s'ajoutent à la sélection */
    finirZone() {
      const zone = this.zone;
      this.zone = null;
      if (zone && (zone.w > 3 || zone.h > 3))
        for (const figure of this.reglages().figures) {
          const centre = this.monde(figure, this.centre(figure));
          if (centre.x >= zone.x && centre.x <= zone.x + zone.w && centre.y >= zone.y && centre.y <= zone.y + zone.h)
            this.choisies.add(figure.id);
        }
      this.syncSel();
      this.dessiner();
      Tableau.outils();
    },
    /* figures existantes saisies (déplacement, rotation) */
    finirFigures(/** @type {GesteDeFigures} */ geste) {
      // simple clic sans mouvement : il ne fait que changer la sélection
      if (!geste.bouge) {
        this.apercus.clear();
        if (geste.ajout && geste.etaitSel) this.choisies.delete(geste.id);
        else if (geste.etaitSel && !geste.ajout && !geste.rotation) this.choisies = new Set([geste.id]);
        this.syncSel();
        this.dessiner();
        Tableau.outils();
        return;
      }
      // vrai mouvement : les aperçus remplacent les figures du tableau, et l'état d'avant est gardé pour annuler
      const maj = [...this.apercus.values()];
      this.apercus.clear();
      Tableau.regler(etat => {
        for (const figure of maj) {
          const i = etat.geometrie.figures.findIndex(figureDuTableau => figureDuTableau.id === figure.id);
          if (i >= 0) etat.geometrie.figures[i] = figure;
        }
      });
      this.memoriser(geste.avant);
      this.dessiner();
    },
    /* molette : Ctrl (ou le pincement du pavé tactile) zoome autour de la souris ; seule, elle déplace la vue agrandie */
    molette(/** @type {WheelEvent} */ e, /** @type {SVGSVGElement} */ surface, /** @type {EtatDuGeste} */ etatGeste) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        etatGeste.molette += e.deltaY;
        if (Math.abs(etatGeste.molette) < 40) return;
        const sens = etatGeste.molette < 0 ? 1 : -1;
        etatGeste.molette = 0;
        this.zoomer(sens, this.pointSurface(surface, e));
        return;
      }
      if (this.zoom() <= 1) return;
      e.preventDefault();
      const k = this.echelleSurface(surface);
      this.vue.centreX += (e.shiftKey ? e.deltaY : e.deltaX) / k;
      this.vue.centreY += (e.shiftKey ? 0 : e.deltaY) / k;
      this.borner();
      this.cadrer();
    },
  })
);

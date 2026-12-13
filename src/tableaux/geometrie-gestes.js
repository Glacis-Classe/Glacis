/* Géométrie, gestes sur la surface : prendre, déplacer et tourner les figures et les instruments, tracer au crayon
   (guidé par les bords des instruments), gommer, sélection de zone, déplacer et agrandir la vue (bouton du milieu, molette).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les figures de la Géométrie (prefs.tableau.geometrie, par Tableau.regler).
   Accroches : aucune ; gestes de la souris et du doigt sur la surface du tableau.
   Pourquoi ainsi : sorti de geometrie.js : fond() faisait 295 lignes, dont les gestes en fonctions
     enfermées les unes dans les autres. Chaque surface a son état (E : le geste en cours, la molette), comme avant ; ces
     membres sont ajoutés à Geometrie par declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { $ } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";
import { Geometrie } from "./geometrie.js";

/** Les gestes sur la surface de la Géométrie (membres de Geometrie). */
Geometrie.declarerPartie({
  /** Prépare la surface de dessin de la Géométrie dans le fond du tableau. */
  fond(fond) {
    fond.classList.add("geoFond");
    fond.innerHTML =
      '<svg class="geoSurface" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Tableau de géométrie"></svg>';
    const surface = $(".geoSurface", fond);
    this.svg = surface;
    this.apercu = null;
    this.apercus.clear();
    this.zone = null;
    this.cadrer();
    /* le geste en cours sur cette surface et le cumul de la molette : un état par surface */
    const etatGeste = { dep: null, molette: 0 };
    surface.onpointerdown = e => this.appuyer(e, surface, etatGeste);
    surface.onpointermove = e => this.deplacer(e, surface, etatGeste);
    surface.onpointerup = e => this.finir(e, etatGeste);
    surface.onpointercancel = e => {
      Tableau.masquerApercuGomme();
      this.finir(e, etatGeste);
    };
    surface.onpointerleave = () => Tableau.masquerApercuGomme();
    surface.onkeydown = e => {
      const bouton = e.target.closest("[data-retirer]");
      if (bouton && ["Enter", " "].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        this.retirer(bouton.dataset.retirer);
      }
    };
    surface.onwheel = e => this.molette(e, surface, etatGeste);
  },
  /* la taille d'une unité du tableau à l'écran */
  echelleSurface(surface) {
    const matrice = surface.getScreenCTM();
    return matrice ? Math.hypot(matrice.a, matrice.b) : 1;
  },
  /* le point du tableau sous la souris ; avec l'aimant, calé sur la grille (25 unités) */
  pointSurface(surface, e, aimant = false) {
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(surface.getScreenCTM().inverse()),
      pasAimant = aimant && this.p().aimant ? 25 : 1;
    return { x: Math.round(point.x / pasAimant) * pasAimant, y: Math.round(point.y / pasAimant) * pasAimant };
  },
  /* la gomme passe de p à q : chaque figure touchée (sauf les instruments) reçoit cet effacement */
  gommerFigures(depart, arrivee) {
    const copieGeo = structuredClone(this.p()),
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
  appuyer(e, surface, etatGeste) {
    if (Tableau.dessin || Tableau.pointeur) return;
    /* bouton du milieu : déplacer la vue agrandie */
    if (e.button === 1) {
      if (this.zoom() <= 1) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      etatGeste.dep = { pan: true, x: e.clientX, y: e.clientY, vueDeDepart: { ...this.vue } };
      return;
    }
    if (e.button > 0) return;
    if (this.menu) {
      this.menu = null;
      Tableau.outils();
    }
    const retirer = e.target.closest("[data-retirer]");
    if (retirer) {
      e.preventDefault();
      this.retirer(retirer.dataset.retirer);
      return;
    }
    e.preventDefault();
    surface.setPointerCapture(e.pointerId);
    const id = e.target.closest("[data-figure]")?.dataset.figure,
      fig = id && this.p().figures.find(figure => figure.id === id),
      instrument = !!fig && this.instruments.includes(fig.type),
      rotation = !!e.target.closest("[data-tourner]");
    const avant = JSON.stringify(this.p()),
      point = this.pointSurface(surface, e);
    /* crayon ou gomme en main, un appui sur le bord d'un instrument trace ou gomme au lieu de le prendre */
    const bord = instrument && !rotation && ["dessin", "gomme"].includes(this.outil) && this.surBord(point, id);
    if (fig && !bord && (rotation || instrument || this.outil === "selection"))
      return this.prendreFigure(e, etatGeste, { id, pointDeReference: point, avant, rotation });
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
  /* un instrument se prend toujours (tout son dessin) et se tourne par ses ronds, quel que soit l'outil ;
     une figure ou un trait se prend sans outil. Un clic court sélectionne, un clic maintenu déplace la sélection. */
  prendreFigure(e, etatGeste, { id, pointDeReference: point, avant, rotation }) {
    const ajout = e.shiftKey || e.ctrlKey || e.metaKey,
      etaitSel = this.choisies.has(id);
    if (!etaitSel) {
      if (ajout && !rotation) {
        this.choisies.add(id);
        this.syncSel();
      } else this.selectionner([id]);
    }
    const groupe = rotation ? [id] : [...this.choisies],
      figs = this.p().figures;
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
        groupe
          .map(i => [i, figs.find(fig => fig.id === i)])
          .filter(([, figure]) => figure)
          .map(([i, figure]) => [i, structuredClone(figure)])
      ),
    };
    this.dessiner();
  },
  /* un trait de crayon commence, déjà calé sur le guide le plus proche */
  commencerTrace(etatGeste, point, avant) {
    const guide = this.guide(point),
      pointAimante = this.surGuide(point, guide, this.ecartTrait()),
      copieGeo = this.p(),
      figure = {
        id: crypto.randomUUID(),
        type: "trace",
        x: 0,
        y: 0,
        angle: 0,
        points: [[pointAimante.x, pointAimante.y]],
        couleur: copieGeo.mine === "stylo" ? copieGeo.couleur : "#555555",
        epaisseur: copieGeo.epaisseur || 2,
        mine: copieGeo.mine === "stylo" ? "stylo" : "crayon",
      };
    etatGeste.dep = { pointDeReference: point, avant, figure: figure, nouveau: true, guide };
    this.apercu = figure;
    this.dessiner();
  },
  /** Suit le pointeur : aperçu de la gomme, déplacement de la vue, de la figure ou du tracé en cours. */
  deplacer(e, surface, etatGeste) {
    if (this.outil === "gomme" && !etatGeste.dep?.origines) {
      const rayon = 14 * this.echelleSurface(surface);
      Tableau.apercuGomme(e, rayon, rayon, surface);
    }
    if (!etatGeste.dep) return;
    if (etatGeste.dep.pan) {
      const k = this.echelleSurface(surface);
      this.vue = {
        centreX: etatGeste.dep.vueDeDepart.centreX - (e.clientX - etatGeste.dep.x) / k,
        centreY: etatGeste.dep.vueDeDepart.centreY - (e.clientY - etatGeste.dep.y) / k,
      };
      this.borner();
      this.cadrer();
      return;
    }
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
    if (etatGeste.dep.origines) {
      if (Math.hypot(e.clientX - etatGeste.dep.clientXDepart, e.clientY - etatGeste.dep.clientYDepart) > 3)
        etatGeste.dep.bouge = true;
      if (!etatGeste.dep.bouge) return;
      if (etatGeste.dep.rotation) {
        const figure = structuredClone(etatGeste.dep.origines.get(etatGeste.dep.id)),
          centre = this.monde(figure, this.centre(figure)),
          angle =
            Math.atan2(point.y - centre.y, point.x - centre.x) -
            Math.atan2(etatGeste.dep.pointDeReference.y - centre.y, etatGeste.dep.pointDeReference.x - centre.x);
        this.tourner(figure, (angle * 180) / Math.PI);
        this.apercus.set(figure.id, figure);
      } else
        for (const [i, origine] of etatGeste.dep.origines) {
          const figure = structuredClone(origine);
          figure.x += point.x - etatGeste.dep.pointDeReference.x;
          figure.y += point.y - etatGeste.dep.pointDeReference.y;
          /* « Aimant » allumé, une équerre déplacée seule se colle à la règle ou à une ligne proche (aimanterEquerre) */
          if (etatGeste.dep.origines.size === 1 && this.p().aimant) this.aimanterEquerre(figure);
          this.apercus.set(i, figure);
        }
      this.dessiner();
      return;
    }
    if (etatGeste.dep.figure?.type === "trace" && etatGeste.dep.nouveau) {
      this.poursuivre(etatGeste.dep, point);
      this.dessiner();
    }
  },
  /* fin du geste : la zone sélectionne, la figure déplacée ou tournée s'enregistre, le trait rejoint les figures */
  finir(e, etatGeste) {
    if (!etatGeste.dep) return;
    const geste = etatGeste.dep;
    etatGeste.dep = null;
    // geste de déplacement de la vue : rien à finir ici
    if (geste.pan) return;
    // geste interrompu : les aperçus sont abandonnés, et la gomme rend l'état d'avant (geste.avant)
    if (e.type === "pointercancel") {
      this.apercus.clear();
      this.apercu = null;
      this.zone = null;
      if (geste.gomme) Tableau.regler(etat => (etat.geometrie = JSON.parse(geste.avant)));
      this.dessiner();
      return;
    }
    // rectangle de sélection (plus de 3 unités de large ou de haut) : les figures dont le centre est dedans s'ajoutent à la sélection
    if (geste.zone) {
      const zone = this.zone;
      this.zone = null;
      if (zone && (zone.w > 3 || zone.h > 3))
        for (const figure of this.p().figures) {
          const centre = this.monde(figure, this.centre(figure));
          if (centre.x >= zone.x && centre.x <= zone.x + zone.w && centre.y >= zone.y && centre.y <= zone.y + zone.h)
            this.choisies.add(figure.id);
        }
      this.syncSel();
      this.dessiner();
      Tableau.outils();
      return;
    }
    // figures existantes saisies (déplacement, rotation)
    if (geste.origines) {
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
      return;
    }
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
  /* molette : Ctrl (ou le pincement du pavé tactile) zoome autour de la souris ; seule, elle déplace la vue agrandie */
  molette(e, surface, etatGeste) {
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
});

/* Tableaux, dessin : le calque de dessin de chaque tableau (stylo, gomme), la forme de la souris selon l'outil, l'aperçu
   de la gomme, et les découpes de gomme vectorielles (le masque retire seulement les pixels parcourus, sans changer le
   trait ni le fond ; coordonnées et rayons normalisés pour les séances), que la Géométrie et les lignages emploient aussi.
   Couche : fonctions (tableaux/).
   Données : rien d'écrit à lui : le dessin d'un calque est gardé par tableaux/historique.js et les séances.
   Accroches : aucune.
   Pourquoi ainsi : sorti de tableaux.js, sans rien changer ; membres ajoutés à Tableau par
     declarerPartie. */
import { ICONES } from "../coeur/icones.js";
import { $, el, esc } from "../coeur/page.js";
import { HistoTab } from "./historique.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./outils-lignes.js").Effacement} Effacement */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{masqueGomme: (dessinSvg: string, effacements: Effacement[]|undefined, id: string, largeur: number,
 *      hauteur: number, limites: Rectangle) => string,
 *    distanceSegment: (point: number[], debut: number[], fin: number[]) => number,
 *    toucheTraitGomme: (trait: number[][], debut: number[], fin: number[], rayon: number) => boolean,
 *    toucheRectGomme: (debut: number[], fin: number[], rayon: number, zone: Rectangle) => boolean,
 *    curseurOutil: (nom: string, couleur?: string) => string,
 *    masquerApercuGomme: () => void,
 *    apercuGomme: (evenement: PointerEvent, rayonX: number, rayonY?: number, surface?: Element|null) => void,
 *    majCurseur: () => void,
 *    calque: (type: string) => void,
 *    point: (calque: HTMLCanvasElement, depart: number[], arrivee: number[]) => void,
 *    _ro?: ResizeObserver}} MembresDuDessinDuTableau */

/* le passage de la gomme : un point seul, ou un trait qui suit le geste */
function traitDeGomme(/** @type {number[][]} */ pointsRelatifs) {
  if (pointsRelatifs.length === 1)
    return `<circle cx="${pointsRelatifs[0][0]}" cy="${pointsRelatifs[0][1]}" r="1" stroke="none"/>`;
  return `<path d="M${pointsRelatifs.map(point => point.join(" ")).join("L")}" fill="none"/>`;
}
/* la pointe de chaque curseur dessiné (l'endroit qui touche le tableau) */
/** @type {Object<string, string>} */
const POINTES_DES_CURSEURS = { gomme: "16 16", crayon: "5 27", stylo: "7 28" };
/** Le calque de dessin et la gomme des tableaux (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDuDessinDuTableau & ThisType<TableauEntier>} */ ({
    /* Découpes de gomme vectorielles : le masque retire seulement les pixels parcourus,
     sans changer le trait ni le fond. Coordonnées et rayons normalisés pour les séances. */
    masqueGomme(
      /** @type {string} */ dessinSvg,
      /** @type {Effacement[]|undefined} */ effacements,
      /** @type {string} */ id,
      /** @type {number} */ largeur,
      /** @type {number} */ hauteur,
      /** @type {Rectangle} */ limites
    ) {
      if (!effacements?.length) return dessinSvg;
      id = id.replace(/[^a-zA-Z0-9_-]/g, "");
      const traces = effacements
        .map(effacement => {
          const rayonX = effacement.rayonX * largeur,
            rayonY = effacement.rayonY * hauteur,
            points = effacement.trajet || [];
          if (!rayonX || !rayonY || !points.length) return "";
          const pointsRelatifs = points.map((/** @type {number[]} */ [x, y]) => [
            (x * largeur) / rayonX,
            (y * hauteur) / rayonY,
          ]);
          return (
            `<g transform="scale(${rayonX} ${rayonY})" fill="black" stroke="black" stroke-width="2" ` +
            `stroke-linecap="round" ` +
            `stroke-linejoin="round">${traitDeGomme(pointsRelatifs)}</g>`
          );
        })
        .join("");
      return (
        `<defs><mask id="${id}" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="${limites.x}" ` +
        `y="${limites.y}" width="${Math.max(1, limites.w)}" ` +
        `height="${Math.max(1, limites.h)}" style="mask-type:luminance">` +
        `<rect x="${limites.x}" y="${limites.y}" width="${Math.max(1, limites.w)}" height="${Math.max(1, limites.h)}" fill="white" stroke="none"/>${traces}</mask>` +
        `</defs><g mask="url(#${id})">${dessinSvg}</g>`
      );
    },
    /** Distance du point au segment [début, fin]. */
    distanceSegment(/** @type {number[]} */ point, /** @type {number[]} */ debut, /** @type {number[]} */ fin) {
      const dx = fin[0] - debut[0],
        dy = fin[1] - debut[1],
        carre = dx * dx + dy * dy,
        k = carre ? Math.max(0, Math.min(1, ((point[0] - debut[0]) * dx + (point[1] - debut[1]) * dy) / carre)) : 0;
      return Math.hypot(point[0] - debut[0] - k * dx, point[1] - debut[1] - k * dy);
    },
    /** Dit si le trait touche le segment (début, fin) avec une gomme de ce rayon. */
    toucheTraitGomme(
      /** @type {number[][]} */ trait,
      /** @type {number[]} */ debut,
      /** @type {number[]} */ fin,
      /** @type {number} */ rayon
    ) {
      /* le côté du segment (premier, second) où se trouve le troisième point : le signe du produit en croix */
      const orient = (
        /** @type {number[]} */ premier,
        /** @type {number[]} */ second,
        /** @type {number[]} */ troisieme
      ) =>
        (second[0] - premier[0]) * (troisieme[1] - premier[1]) - (second[1] - premier[1]) * (troisieme[0] - premier[0]);
      return trait.some((sommet, i) => {
        if (!i) return this.distanceSegment(sommet, debut, fin) <= rayon;
        const precedent = trait[i - 1];
        const croise =
          Math.max(Math.min(debut[0], fin[0]), Math.min(precedent[0], sommet[0])) <=
            Math.min(Math.max(debut[0], fin[0]), Math.max(precedent[0], sommet[0])) &&
          Math.max(Math.min(debut[1], fin[1]), Math.min(precedent[1], sommet[1])) <=
            Math.min(Math.max(debut[1], fin[1]), Math.max(precedent[1], sommet[1])) &&
          orient(debut, fin, precedent) * orient(debut, fin, sommet) <= 0 &&
          orient(precedent, sommet, debut) * orient(precedent, sommet, fin) <= 0;
        return (
          croise ||
          Math.min(
            this.distanceSegment(debut, precedent, sommet),
            this.distanceSegment(fin, precedent, sommet),
            this.distanceSegment(precedent, debut, fin),
            this.distanceSegment(sommet, debut, fin)
          ) <= rayon
        );
      });
    },
    /** Dit si le segment (début, fin) touche la zone avec une gomme de ce rayon. */
    toucheRectGomme(
      /** @type {number[]} */ debut,
      /** @type {number[]} */ fin,
      /** @type {number} */ rayon,
      /** @type {Rectangle} */ zone
    ) {
      return (
        [debut, fin].some(
          point =>
            point[0] >= zone.x && point[0] <= zone.x + zone.w && point[1] >= zone.y && point[1] <= zone.y + zone.h
        ) ||
        this.toucheTraitGomme(
          [
            [zone.x, zone.y],
            [zone.x + zone.w, zone.y],
            [zone.x + zone.w, zone.y + zone.h],
            [zone.x, zone.y + zone.h],
            [zone.x, zone.y],
          ],
          debut,
          fin,
          rayon
        )
      );
    },
    /** Dessine le curseur d'un outil (crayon, gomme…) en SVG. */
    curseurOutil(/** @type {string} */ nom, couleur = COULEURS_TABLEAUX.encre) {
      const k = ["crayon", "gomme"].includes(nom) ? nom : "stylo",
        svg =
          `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24">` +
          `<g fill="none" stroke="${esc(couleur)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[k]}</g></svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${POINTES_DES_CURSEURS[k]}, ${k === "gomme" ? "cell" : "crosshair"}`;
    },
    masquerApercuGomme() {
      document.getElementById("tableauGommeZone")?.remove();
    },
    /** Montre le rond ou l'ovale qui suit la souris et montre où la gomme efface. */
    apercuGomme(
      /** @type {PointerEvent} */ evenement,
      /** @type {number} */ rayonX,
      rayonY = rayonX,
      /** @type {Element|null} */ surface = null
    ) {
      if (surface) {
        const rect = surface.getBoundingClientRect();
        if (
          evenement.clientX < rect.left ||
          evenement.clientX > rect.right ||
          evenement.clientY < rect.top ||
          evenement.clientY > rect.bottom
        )
          return this.masquerApercuGomme();
      }
      let zoneGomme = document.getElementById("tableauGommeZone");
      if (!zoneGomme) {
        zoneGomme = el("div", { id: "tableauGommeZone", class: "tableauGommeZone", "aria-hidden": "true" });
        document.body.append(zoneGomme);
      }
      Object.assign(zoneGomme.style, {
        left: evenement.clientX + "px",
        top: evenement.clientY + "px",
        width: 2 * rayonX + "px",
        height: 2 * rayonY + "px",
      });
    },
    /** Remet le curseur de l'outil à jour. */
    majCurseur() {
      this.masquerApercuGomme();
      const calque = this.calques[this.prefs().type];
      if (calque) {
        calque.style.pointerEvents = this.outil === "main" ? "none" : "auto";
        calque.style.cursor =
          this.outil === "gomme" ? this.curseurOutil("gomme") : this.curseurOutil("stylo", this.couleur);
      }
    },
    /** Rend le calque d'encre de l'écran, le crée si besoin. */
    calque(/** @type {string} */ type) {
      const zone = /** @type {ElementDePage} */ ($("#tableauZone"));
      let calque = this.calques[type];
      if (!calque) {
        calque = document.createElement("canvas");
        calque.className = "tableauCalque";
        this.calques[type] = calque;
        let trace = false,
          dernier = /** @type {number[] | null} */ (null);
        const position = (/** @type {PointerEvent} */ evenement) => {
          const rect = calque.getBoundingClientRect();
          return [
            ((evenement.clientX - rect.left) * calque.width) / rect.width,
            ((evenement.clientY - rect.top) * calque.height) / rect.height,
          ];
        };
        calque.addEventListener("pointerdown", (/** @type {PointerEvent} */ evenement) => {
          if (this.outil === "gomme") this.apercuGomme(evenement, 20, 20, calque);
          trace = true;
          calque.setPointerCapture(evenement.pointerId);
          HistoTab.avantTrait(type);
          dernier = position(evenement);
          this.point(calque, dernier, dernier);
        });
        calque.addEventListener("pointermove", (/** @type {PointerEvent} */ evenement) => {
          if (this.outil === "gomme") this.apercuGomme(evenement, 20, 20, calque);
          if (!trace) return;
          const point = position(evenement);
          this.point(calque, /** @type {number[]} */ (dernier), point);
          dernier = point;
        });
        calque.addEventListener("pointerup", () => {
          if (trace) HistoTab.apresTrait(type);
          trace = false;
        });
        calque.addEventListener("pointercancel", () => {
          trace = false;
          this.masquerApercuGomme();
        });
        calque.addEventListener("pointerleave", () => this.masquerApercuGomme());
      }
      zone.append(calque);
      /** Ajuste la taille du calque à celle de la zone. */
      const ajuster = () => {
        const rect = zone.getBoundingClientRect(),
          dpr = Math.min(devicePixelRatio || 1, 2);
        const largeur = Math.round(rect.width * dpr),
          hauteur = Math.round(rect.height * dpr);
        if (largeur <= 0 || hauteur <= 0) return; // une vue masquée ne doit pas effacer le dessin
        if (calque.width !== largeur || calque.height !== hauteur) {
          const provisoire = document.createElement("canvas");
          provisoire.width = calque.width;
          provisoire.height = calque.height;
          if (calque.width)
            /** @type {CanvasRenderingContext2D} */ (provisoire.getContext("2d")).drawImage(calque, 0, 0);
          calque.width = largeur;
          calque.height = hauteur;
          if (provisoire.width && provisoire.height)
            /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d")).drawImage(
              provisoire,
              0,
              0,
              largeur,
              hauteur
            );
        }
      };
      ajuster();
      if (this._ro) this._ro.disconnect();
      this._ro = new ResizeObserver(ajuster);
      this._ro.observe(zone);
      this.majCurseur();
    },
    /** Trace un petit segment de crayon ou de gomme entre deux points. */
    point(/** @type {HTMLCanvasElement} */ calque, /** @type {number[]} */ depart, /** @type {number[]} */ arrivee) {
      const contexte = /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d")),
        dpr = Math.min(devicePixelRatio || 1, 2);
      contexte.lineCap = "round";
      contexte.lineJoin = "round";
      if (this.outil === "gomme") {
        contexte.globalCompositeOperation = "destination-out";
        contexte.lineWidth = 40 * dpr;
      } else {
        contexte.globalCompositeOperation = "source-over";
        contexte.strokeStyle = this.couleur;
        contexte.lineWidth = this.epaisseur * dpr;
      }
      contexte.beginPath();
      contexte.moveTo(depart[0], depart[1]);
      contexte.lineTo(arrivee[0] + 0.01, arrivee[1]);
      contexte.stroke();
    },
  })
);

/* Tableau des nombres, mode Croix : une fenêtre en croix (n au centre, n − 1, n + 1, n − 10, n + 10) qu'on promène sur le tableau.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, coeur/page.js et manipuler.js ; employé
     par outils/tableau-nombres.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie ce que le TabNombres de la séance retient (centre de la
     croix, croix soulevée, croix seule visible) ; rien n'est gardé.
   Accroches : ajoute ses membres à TabNombres par TabNombres.declarerPartie.
   Pourquoi ainsi : sorti de tableau-nombres.js (fenêtre, réglages, grille) pour tenir sous 400 lignes ; une partie ajoute
     des membres à l'objet, elle n'en remplace aucun. */

import { Mouv } from "../coeur/animations.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { TabNombres } from "./tableau-nombres.js";

/** @typedef {import("./tableau-nombres.js").TableauDesNombres} TableauDesNombres */
/** Le mode Croix : où peut aller la croix, ce qu'elle voile, la promener, la soulever et la phrase sous le tableau.
 *  @typedef {{centres: () => number[], procheCentre: (n: number) => ?number, croixN: () => ?number,
 *    casesCroix: (n?: ?number) => number[], voile: (n: number) => boolean, majVoiles: () => void,
 *    placerCroix: (options?: {depuis?: {dx: number, dy: number}}) => void, amenerCroix: (n: number) => void,
 *    glisserCroix: (evenement: PointerEvent) => void, soulever: () => void, majInfo: () => void}} MembresDeLaCroix */

/** La boîte qui entoure les cinq bras de la croix, à l'écran.
 *  @param {HTMLElement} croix @returns {{gauche: number, droite: number, haut: number, bas: number}} */
function contourDeLaCroix(croix) {
  const cadres = [...croix.children].map(bloc => bloc.getBoundingClientRect());
  return {
    gauche: Math.min(...cadres.map(cadre => cadre.left)),
    droite: Math.max(...cadres.map(cadre => cadre.right)),
    haut: Math.min(...cadres.map(cadre => cadre.top)),
    bas: Math.max(...cadres.map(cadre => cadre.bottom)),
  };
}

/** Le centre de croix dont la case est la plus près d'un point de l'écran.
 *  @param {Map<number, PointXY>} positions le milieu de chaque case possible @param {number} x @param {number} y
 *  @param {?number} actuel rendu tel quel s'il n'y a aucune case @returns {?number} */
function centreLePlusProche(positions, x, y, actuel) {
  let meilleur = actuel,
    ecartMinimal = Infinity;
  for (const [candidat, position] of positions) {
    const ecart = Math.hypot(position.x - x, position.y - y);
    if (ecart < ecartMinimal) {
      ecartMinimal = ecart;
      meilleur = candidat;
    }
  }
  return meilleur;
}

TabNombres.declarerPartie(
  /** @satisfies {MembresDeLaCroix & ThisType<TableauDesNombres>} */ ({
    /** ---------- fenêtre en croix : n au centre, n − 1, n + 1, n − 10, n + 10 ---------- */
    /** les centres possibles : les quatre voisins existent, dans le tableau et sur les mêmes lignes et colonnes */
    centres() {
      const { debut, max } = this.prefs();
      return this.nombres().filter(nombre => {
        const colonne = this.position(nombre).colonne;
        return colonne >= 1 && colonne <= 8 && nombre - 10 >= debut && nombre + 10 <= max;
      });
    },
    /** le centre possible le plus proche de n (dans le plan lignes × colonnes) */
    procheCentre(n) {
      const centres = this.centres();
      if (!centres.length) return null;
      const position = this.position(n);
      return centres.reduce(
        (meilleur, candidat) => {
          const autre = this.position(candidat),
            ecart = (autre.rangee - position.rangee) ** 2 + (autre.colonne - position.colonne) ** 2;
          return ecart < meilleur.distance ? { nombre: candidat, distance: ecart } : meilleur;
        },
        { nombre: centres[0], distance: Infinity }
      ).nombre;
    },
    /** la croix, remise sur un centre possible si les réglages (limite, début) ont changé */
    croixN() {
      const centres = this.centres();
      if (!centres.length) return null;
      if (!centres.includes(/** @type {number} */ (this.croix))) {
        const { debut, max } = this.prefs();
        this.croix = this.procheCentre(this.croix ?? Math.round((debut + max) / 2));
      }
      return this.croix;
    },
    casesCroix(/** @type {number | null | undefined} */ n) {
      if (n === undefined) n = this.croixN();
      return n == null ? [] : [n - 10, n - 1, n, n + 1, n + 10];
    },
    /** une case est voilée par la croix (elle cache ses cinq cases, soulevée elle ne cache plus) ou par son contraire (« ne voir que la croix ») */
    voile(n) {
      if (this.mode !== "croix" || this.croixN() == null) return false;
      const dans = this.casesCroix().includes(n);
      return this.croixVoir ? !dans : dans && !this.croixLevee;
    },
    /** met à jour le voile des cases sans redessiner la grille (la croix se promène) */
    majVoiles() {
      this.corps.querySelectorAll("#tableauNombresGrille .tableauNombresCase[data-nombre-case]").forEach(cellule => {
        const n = +(/** @type {string} */ (cellule.dataset.nombreCase)),
          voile = this.voile(n);
        cellule.classList.toggle("voile", voile);
        cellule.textContent = this.contenu(n);
        cellule.setAttribute(
          "aria-label",
          this.caches.has(n) || this.mystere === n || voile ? "nombre caché" : String(n)
        );
      });
    },
    /** dessine la croix : cinq blocs posés sur les cinq cases ; depuis = {dx, dy} : elle arrive en ressort de ce décalage */
    placerCroix({ depuis } = /** @type {{ depuis?: { dx: number, dy: number } }} */ ({})) {
      const zoneCroix = $("#tableauNombresCroixZone", this.corps);
      if (!zoneCroix) return;
      const n = this.mode === "croix" ? this.croixN() : null;
      if (n == null) {
        zoneCroix.replaceChildren();
        return;
      }
      const cadreZone = zoneCroix.getBoundingClientRect(),
        levee = this.croixLevee && !this.croixVoir;
      const voisins = /** @type {[number, string][]} */ ([
        [n - 10, "−10"],
        [n - 1, "−1"],
        [n, ""],
        [n + 1, "+1"],
        [n + 10, "+10"],
      ]);
      const blocs = voisins.map(([numero, texte]) => {
        const cadre = this.cellEl(numero)?.getBoundingClientRect();
        if (!cadre) return "";
        return html`<div class="tableauNombresCroixBras${numero === n ? " centre" : ""}"
        style="left:${cadre.left - cadreZone.left}px;top:${cadre.top - cadreZone.top}px;width:${cadre.width}px;height:${cadre.height}px">${levee && texte ? html`<i>${texte}</i>` : ""}</div>`;
      });
      zoneCroix.innerHTML = html`<div class="tableauNombresCroixPlan${levee ? " levee" : ""}${this.croixVoir ? " seule" : ""}">${blocs}</div>`;
      const croix = /** @type {HTMLElement} */ (zoneCroix.firstElementChild);
      croix.onpointerdown = evenement => this.glisserCroix(evenement);
      if (depuis) Physique.aimanter(croix, depuis.dx, depuis.dy);
    },
    /** un clic sur une case amène la croix sur cette case (ou la plus proche possible) */
    amenerCroix(n) {
      const centre = this.procheCentre(n);
      if (centre == null || centre === this.croixN()) return;
      const cadreAvant = this.cellEl(this.croix)?.getBoundingClientRect(),
        cadreApres = this.cellEl(centre)?.getBoundingClientRect();
      this.croix = centre;
      this.majVoiles();
      this.placerCroix(
        cadreAvant && cadreApres
          ? { depuis: { dx: cadreAvant.left - cadreApres.left, dy: cadreAvant.top - cadreApres.top } }
          : {}
      );
      this.majInfo();
    },
    /** promener la croix : elle suit le doigt, les cases qu'elle voile changent en direct ; lâchée, elle se cale sur la case la plus proche (aimanter).
     Un appui sans déplacement la soulève ou la repose. */
    glisserCroix(evenement) {
      if (evenement.button > 0) return;
      evenement.preventDefault();
      const zoneCroix = /** @type {ElementDePage} */ ($("#tableauNombresCroixZone", this.corps)),
        croix = /** @type {HTMLElement | null} */ (zoneCroix.firstElementChild),
        cadreGrille = elementExige("#tableauNombresGrille", this.corps).getBoundingClientRect();
      if (!croix) return;
      const centres = this.centres(),
        positions = new Map(
          centres.map(candidat => {
            const cadre = /** @type {ElementDePage} */ (this.cellEl(candidat)).getBoundingClientRect();
            return [candidat, { x: cadre.left + cadre.width / 2, y: cadre.top + cadre.height / 2 }];
          })
        );
      const contour = contourDeLaCroix(croix);
      const positionDepart = /** @type {PointXY} */ (positions.get(/** @type {number} */ (this.croixN()))),
        departX = evenement.clientX,
        departY = evenement.clientY;
      let parti = false,
        decalageX = 0,
        decalageY = 0,
        proche = this.croix;
      /** Pendant le geste : la croix suit la souris (le glissement ne commence qu'au-delà de 6 pixels). */
      const bouge = (/** @type {PointerEvent} */ e) => {
        if (!parti) {
          if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
          parti = true;
          croix.getAnimations().forEach(animation => animation.cancel());
          croix.classList.add("tenuEnMain");
        }
        decalageX = Math.max(
          cadreGrille.left - contour.gauche,
          Math.min(cadreGrille.right - contour.droite, e.clientX - departX)
        );
        decalageY = Math.max(
          cadreGrille.top - contour.haut,
          Math.min(cadreGrille.bottom - contour.bas, e.clientY - departY)
        );
        croix.style.transform = `translate(${decalageX}px, ${decalageY}px)`;
        const meilleur = centreLePlusProche(
          positions,
          positionDepart.x + decalageX,
          positionDepart.y + decalageY,
          proche
        );
        if (meilleur !== proche) {
          proche = meilleur;
          this.croix = meilleur;
          this.majVoiles();
          this.majInfo();
        }
      };
      /** Fin du geste : la croix se cale sur le centre le plus proche. */
      const fin = (/** @type {PointerEvent} */ e) => {
        removeEventListener("pointermove", bouge);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        if (!parti) {
          if (e.type === "pointerup") this.soulever();
          return;
        }
        const positionArrivee = /** @type {PointXY} */ (positions.get(/** @type {number} */ (proche)));
        this.croix = proche;
        this.placerCroix({
          depuis: {
            dx: positionDepart.x + decalageX - positionArrivee.x,
            dy: positionDepart.y + decalageY - positionArrivee.y,
          },
        }); // elle se cale sur la case
      };
      addEventListener("pointermove", bouge);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
    },
    /** soulever la croix : ses nombres et leurs écarts apparaissent ; la reposer les cache de nouveau */
    soulever() {
      if (this.croixVoir) return;
      this.croixLevee = !this.croixLevee;
      this.construire();
      if (!Mouv.reduit())
        this.corps
          .querySelectorAll(".tableauNombresCroixBras")
          .forEach(bloc =>
            bloc.animate(
              [
                { transform: "translateY(0)" },
                { transform: `translateY(${this.croixLevee ? -0.5 : -0.2}rem)` },
                { transform: "none" },
              ],
              { duration: 360, easing: "ease-out" }
            )
          );
    },
    /** la phrase sous le tableau : de quoi parler des régularités (+1, −1, +10, −10) */
    majInfo() {
      const e = $("#tableauNombresInformationZone", this.corps);
      if (!e) return;
      const n = this.mode === "croix" ? this.croixN() : null;
      let texte = "";
      if (this.mode === "puzzle")
        texte = this.tuiles.length
          ? "Glisser chaque étiquette à sa place dans le tableau."
          : "Cacher des nombres (clic, « Cacher au hasard »), puis les remettre avec les étiquettes.";
      else if (this.mode === "croix") {
        if (n == null) texte = "Pas de croix possible avec ces réglages (il faut au moins trois lignes).";
        else if (this.croixVoir) texte = "Seule la croix est visible : quels sont les autres nombres du tableau ?";
        else
          texte = this.croixLevee
            ? `Au centre ${n} · avant (−1) ${n - 1} · après (+1) ${n + 1} · au-dessus (−10) ${n - 10} · au-dessous (+10) ${n + 10}`
            : "Quels sont les cinq nombres cachés par la croix ? Appui sur la croix pour vérifier.";
      }
      e.textContent = texte;
    },
  })
);

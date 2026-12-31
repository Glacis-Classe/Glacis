/* Tableau des nombres, mode Puzzle : les nombres cachés deviennent des étiquettes à glisser dans la case qui les attend.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, coeur/page.js et manipuler.js ; employé
     par outils/tableau-nombres.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie ce que le TabNombres de la séance retient (nombres cachés,
     étiquettes, leurres) ; rien n'est gardé.
   Accroches : ajoute ses membres à TabNombres par TabNombres.declarerPartie ; TabNombres.majReserve est appelée par la
     fenêtre à chaque changement de grille.
   Pourquoi ainsi : sorti de tableau-nombres.js (fenêtre, réglages, grille) pour tenir sous 400 lignes ; une partie ajoute
     des membres à l'objet, elle n'en remplace aucun. */

import { melanger } from "../coeur/hasard.js";
import { $, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { TabNombres } from "./tableau-nombres.js";

/** @typedef {import("./tableau-nombres.js").TableauDesNombres} TableauDesNombres */
/** Le mode Puzzle : les étiquettes attendues, leur réserve, viser une case, poser une étiquette et la vague finale.
 *  @typedef {{leurresMyst: () => number[], attendues: () => Set<number>, majReserve: () => void,
 *    viser: (ecranX?: number, ecranY?: number) => void,
 *    poserEtiquette: (nombre: number, tuile: HTMLElement, ecranX: number, ecranY: number) => boolean,
 *    vague: () => void}} MembresDuPuzzle */

TabNombres.declarerPartie(
  /** @satisfies {MembresDuPuzzle & ThisType<TableauDesNombres>} */ ({
    /** ---------- puzzle : les nombres cachés deviennent des étiquettes mélangées ---------- */
    /** trois voisins du nombre mystère (± 1, ± 10 : les nombres des régularités), jamais le bon ni un nombre caché */
    leurresMyst() {
      if (this.mystere == null) return [];
      if (!this.leurres || this.leurres.n !== this.mystere) {
        const existants = new Set(this.nombres()),
          mystere = this.mystere;
        this.leurres = {
          n: mystere,
          voisins: melanger(
            [mystere - 10, mystere - 1, mystere + 1, mystere + 10].filter(
              valeur => existants.has(valeur) && !this.caches.has(valeur)
            )
          ).slice(0, 3),
        };
      }
      return this.leurres.voisins;
    },
    /** Les nombres attendus parmi les étiquettes : cachés, mystère et ses trois voisins. */
    attendues() {
      const attendus = new Set(this.caches);
      if (this.mystere != null) {
        attendus.add(this.mystere);
        this.leurresMyst().forEach(leurre => attendus.add(leurre));
      }
      return attendus;
    },
    /** Met à jour la réserve des étiquettes à placer. */
    majReserve() {
      const reserve = $("#tableauNombresReserve", this.corps);
      if (!reserve) return;
      const attendus = this.attendues();
      this.tuiles = this.tuiles.filter(tuile => attendus.has(tuile));
      for (const nombre of attendus)
        if (!this.tuiles.includes(nombre))
          this.tuiles.splice(Math.floor(Math.random() * (this.tuiles.length + 1)), 0, nombre);
      const montre = this.mode === "puzzle" && this.tuiles.length > 0;
      reserve.hidden = !montre;
      reserve.innerHTML = montre
        ? html`<span class="tableauNombresReserveNom">À placer</span>${this.tuiles.map(
            tuile =>
              html`<button type="button" class="tableauNombresEtiquette" data-nombre-etiquette="${tuile}" aria-label="Étiquette ${tuile}">${tuile}</button>`
          )}`
        : html``;
      reserve.querySelectorAll(".tableauNombresEtiquette").forEach(
        etiquette =>
          (etiquette.onpointerdown = evenement => {
            const nombre = Number(etiquette.dataset.nombreEtiquette),
              cadre = etiquette.getBoundingClientRect();
            Manipuler.glisser(evenement, {
              html: html`<span class="tableauNombresEtiquette">${nombre}</span>`,
              w: cadre.width,
              h: cadre.height,
              depart: () => etiquette.classList.add("tenuEnMain"),
              annule: () => etiquette.classList.remove("tenuEnMain"),
              bouge: (/** @type {PointerEvent} */ e) => this.viser(e.clientX, e.clientY),
              poser: (/** @type {number} */ ecranX, /** @type {number} */ ecranY) => {
                this.viser();
                return this.poserEtiquette(nombre, etiquette, ecranX, ecranY);
              },
            });
          })
      );
    },
    /** la case visée par le doigt s'éclaire */
    viser(ecranX, ecranY) {
      this.corps
        .querySelectorAll(".tableauNombresCase.cibleDuGlisser")
        .forEach(cellule => cellule.classList.remove("cibleDuGlisser"));
      if (ecranX == null) return;
      Manipuler.sous(ecranX, /** @type {number} */ (ecranY))
        ?.closest?.(".tableauNombresCase[data-nombre-case]")
        ?.classList.add("cibleDuGlisser");
    },
    /** juste : l'étiquette se cale (aimanter) et la case ondule (accueillir) ; faux : la case se secoue, l'étiquette retourne à la réserve */
    poserEtiquette(nombre, tuile, ecranX, ecranY) {
      const cel = Manipuler.sous(ecranX, ecranY)?.closest?.(".tableauNombresCase[data-nombre-case]"),
        n = cel ? Number(cel.dataset.nombreCase) : null,
        avant = this.tuiles.length;
      if (n !== nombre || !(this.caches.has(n) || this.mystere === n)) {
        if (cel) Physique.secouer(cel, { amplitude: 7 });
        const cadre = tuile.getBoundingClientRect();
        tuile.classList.remove("tenuEnMain");
        Physique.aimanter(tuile, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
        return true;
      }
      if (this.mystere === n) this.mystere = null;
      else this.caches.delete(n);
      this.grille();
      const cellule = /** @type {ElementDePage} */ (this.cellEl(n)),
        cadre = cellule.getBoundingClientRect();
      Physique.aimanter(cellule, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
      Physique.accueillir(cellule);
      if (avant > 0 && !this.tuiles.length) this.vague();
      return true;
    },
    /** tout est replacé : une seule petite vague, en diagonale, sur la grille */
    vague() {
      Physique.vague(this.corps.querySelectorAll("#tableauNombresGrille .tableauNombresCase[data-nombre-case]"), {
        forme: "gonfle",
        retard: /** @param {Element} cellule */ cellule => {
          const position = this.position(Number(/** @type {HTMLElement} */ (cellule).dataset.nombreCase));
          return (position.rangee + position.colonne) * 26;
        },
      });
    },
  })
);

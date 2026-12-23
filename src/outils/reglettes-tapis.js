/* Réglettes Cuisenaire, Le tapis : disposition des trains, dessin des rangées et mouvements de glissement, de retrait et d'écart.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/physique.js, coeur/page.js, coeur/messages.js et
     manipuler.js ; employé par outils/reglettes.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie les réglages des réglettes par
     Reglettes.lireReglages et Reglettes.regler (section « manipuler » des préférences).
   Accroches : ajoute ses membres à Reglettes par Reglettes.declarerPartie.
   Pourquoi ainsi : sorti de reglettes.js pour tenir sous 400 lignes ; une partie ajoute des membres à l'objet, elle
     n'en remplace aucun. */

import { Mouv } from "../coeur/animations.js";
import { html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { regleGradueeHtml } from "./reglettes-calculs.js";
import { Reglettes, REGLETTES } from "./reglettes.js";

/** @typedef {import("./reglettes.js").ReglettesEntieres} ReglettesEntieres */
/** @typedef {import("./reglettes.js").Reglette} Reglette */
/** @typedef {import("./reglettes.js").PreferencesDeReglettes} PreferencesDeReglettes */
/** @typedef {import("./reglettes.js").EcartDeTrain} EcartDeTrain */
/** @typedef {import("./reglettes-calculs.js").GeometrieDuTapis} GeometrieDuTapis */
/** @typedef {import("./reglettes-calculs.js").TrainDeReglettes} TrainDeReglettes */
/** @typedef {import("./reglettes-vol.js").VolDeReglettes} VolDeReglettes */
/** Le tapis des réglettes : les signatures de ces membres (le « this » des parties).
 *  @typedef {{disposer(options?: {flip?: boolean, parRang?: boolean}): void,
 *    tapisHtml(geometrie: GeometrieDuTapis, reglages: PreferencesDeReglettes, trains: TrainDeReglettes[],
 *      ecarts: EcartDeTrain[]): string,
 *    jouerGlissements(plan: HTMLElement, reglages: PreferencesDeReglettes, avant: Map<number, DOMRect>,
 *      parRang: boolean): void,
 *    jouerRetraits(plan: HTMLElement, reglages: PreferencesDeReglettes, anciens: Map<number, HTMLElement>): void,
 *    jouerEcarts(plan: HTMLElement, ecarts: EcartDeTrain[], parRang: boolean): void,
 *    ranger(vol: VolDeReglettes): void,
 *    atterrir(numeros: number[]): void}} MembresDuTapis */

/** Membres de Reglettes ; « satisfies » donne à « this » les réglettes entières. */
Reglettes.declarerPartie(
  /** @type {MembresDuTapis} */ (
    /** @satisfies {MembresDuTapis & ThisType<ReglettesEntieres>} */ ({
      /** redessine le tapis ; flip : les réglettes déjà là glissent de leur ancienne place à la nouvelle (↶, Comparer, zoom) */
      disposer({ flip = false, parRang = false } = {}) {
        const plan = this.plan(),
          zone = this.zone(),
          reglages = this.lireReglages();
        if (!plan || !zone) return;
        const geometrie = (this.geometrie = /** @type {GeometrieDuTapis} */ (this.mesurer())), // le plan est là
          { unite: unite } = geometrie;
        const uBoite = Math.max(12, Math.min(30, Math.floor((zone.clientHeight - 80) / (reglages.gamme * 1.34))));
        zone.style.setProperty("--u", unite + "px");
        zone.style.setProperty("--ru", uBoite + "px");
        zone.style.setProperty("--rgN", /** @type {string} */ (/** @type {unknown} */ (reglages.gamme)));
        zone.classList.toggle("avecNombres", reglages.afficherNombres);
        zone.classList.toggle("unites", reglages.unites);
        plan.classList.toggle("regletteQuadrille", reglages.quad);
        const anim = flip && !Mouv.reduit(),
          avant = new Map(),
          anciens = new Map();
        plan.querySelectorAll(".reglette[data-numero]").forEach(element => {
          anciens.set(+(/** @type {string} */ (element.dataset.numero)), element);
          if (anim) avant.set(+(/** @type {string} */ (element.dataset.numero)), element.getBoundingClientRect());
        });
        const trains = this.trains(reglages),
          ecarts = reglages.comparer ? this.ecarts(trains) : [];
        plan.innerHTML = html`${this.tapisHtml(geometrie, reglages, trains, ecarts)}`;
        if (anim) {
          this.jouerGlissements(plan, reglages, avant, parRang);
          this.jouerRetraits(plan, reglages, anciens);
        }
        this.jouerEcarts(plan, ecarts, parRang);
        this.brancher(plan, trains);
      },
      /** le HTML du tapis : grille, règle, écarts, réglettes, poignées des trains, calculs */
      tapisHtml(geometrie, reglages, trains, ecarts) {
        const { unite, origineX, origineY, colonnes, rangees } = geometrie,
          versEcranX = (/** @type {number} */ x) => origineX + x * unite,
          versEcranY = (/** @type {number} */ y) => origineY + y * unite;
        // la grille d'unités, en fond
        const grille = html`<div class="grilleDeReglettes" style="left:${origineX}px;top:${origineY}px;width:${colonnes * unite}px;height:${rangees * unite}px"></div>`;
        // la règle graduée, si elle est demandée
        const regle = reglages.regle ? regleGradueeHtml(geometrie, trains) : "";
        // les écarts du mode Comparer : un bouton en pointillés par rangée, où l'on clique pour poser la réglette qui comble
        const boutonsEcarts = ecarts.map(
          ecart =>
            html`<button type="button" class="ecartDeTrain" data-colonne="${ecart.x}" data-rangee="${ecart.y}" data-valeur="${ecart.longueur}"
          style="left:${versEcranX(ecart.x) + 1}px;top:${versEcranY(ecart.y) + 1.5}px;width:${ecart.longueur * unite - 2}px;height:${unite - 3}px" \
title="Écart : ${ecart.longueur}. Un clic : la réglette qui le \
comble" aria-label="Écart de ${ecart.longueur}"><span>${reglages.afficherNombres ? ecart.longueur : "?"}</span></button>`
        );
        // les réglettes ; celle qu'on tient en main reste dans la page mais cachée (« pris »)
        const reglettes = reglages.reglettes.map(reglette =>
          this.pieceHtml(
            reglette.longueur,
            this.cachees.has(reglette.numero) ? " tenuEnMain" : "",
            html` data-numero="${reglette.numero}" role="img" aria-label="Réglette ${REGLETTES.nom[reglette.longueur]}${reglages.afficherNombres ? ", " + reglette.longueur : ""}"`,
            `left:${versEcranX(reglette.x) + 1}px;top:${versEcranY(reglette.y) + 1.5}px;width:${reglette.longueur * unite - 2}px`
          )
        );
        // une poignée à gauche de chaque train (au moins deux réglettes) pour le déplacer d'un bloc
        const poignees = trains
          .filter(train => train.numeros.length > 1)
          .map(
            train =>
              html`<div class="poigneeDeTrain${train.numeros.some(cle => this.cachees.has(cle)) ? " tenuEnMain" : ""}" data-rangee="${train.y}" data-colonne="${train.x}"
            style="left:${versEcranX(train.x) - unite * 0.42}px;top:${versEcranY(train.y) + 1.5}px;height:${unite - 3}px" title="Déplacer tout le train"></div>`
          );
        // « Écrire les calculs » : la somme au bout de chaque train, sauf celui qu'on déplace
        const calculs = reglages.calc
          ? trains
              .filter(train => train.numeros.length > 1 && !train.numeros.some(cle => this.cachees.has(cle)))
              .map(train => {
                // après le train, et après l'écart de sa rangée s'il y en a un
                const ecart = ecarts.find(ecartDuRang => ecartDuRang.y === train.y)?.longueur || 0,
                  gauche = versEcranX(train.x + train.longueur + ecart) + unite * 0.22;
                return html`<div class="calculDeTrain" style="left:${gauche}px;top:${versEcranY(train.y) + 1.5}px;height:${unite - 3}px">${train.longueurs.join(" + ")} = ${train.longueur}</div>`;
              })
          : "";
        return html`${grille}${regle}${boutonsEcarts}${reglettes}${poignees}${calculs}<div class="fantomeDeReglette"></div>`;
      },
      /** glissements (FLIP) : de l'ancienne place à la nouvelle ; une réglette en vol n'est pas concernée */
      jouerGlissements(plan, reglages, avant, parRang) {
        const ressort = Physique.courbe({ k: 17, zeta: 0.5, x: 1, duree: 560 }); // même ressort que Physique.aimanter
        plan.querySelectorAll(".reglette[data-numero]").forEach(element => {
          const k = +(/** @type {string} */ (element.dataset.numero)),
            avantCadre = avant.get(k);
          if (!avantCadre || this.cachees.has(k)) return;
          const apresCadre = element.getBoundingClientRect();
          const dx = avantCadre.left - apresCadre.left,
            dy = avantCadre.top - apresCadre.top,
            echelleX = avantCadre.width / (apresCadre.width || 1),
            echelleY = avantCadre.height / (apresCadre.height || 1);
          if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(echelleX - 1) < 0.01 && Math.abs(echelleY - 1) < 0.01) return;
          const reglette = reglages.reglettes.find(candidate => candidate.numero === k);
          element.animate(
            ressort.map(progres => ({
              transform: `translate(${(dx * progres).toFixed(2)}px, ${(dy * progres).toFixed(2)}px) scale(${1 + (echelleX - 1) * progres}, ${1 + (echelleY - 1) * progres})`,
              transformOrigin: "0 0",
            })),
            { duration: 560, delay: parRang && reglette ? Math.min(400, reglette.y * 45) : 0, fill: "backwards" }
          );
        });
      },
      /** réglettes retirées (corbeille, ↶) : elles s'effacent en rapetissant */
      jouerRetraits(plan, reglages, anciens) {
        anciens.forEach((ancien, indice) => {
          if (reglages.reglettes.some(reglette => reglette.numero === indice) || this.cachees.has(indice)) return;
          ancien.classList.add("reglettePartagee");
          plan.append(ancien);
          ancien.animate(
            [
              { opacity: 1, transform: "none" },
              { opacity: 0, transform: "scale(.6)" },
            ],
            { duration: 240, easing: "ease-in", fill: "forwards" }
          ).onfinish = () => ancien.remove();
        });
      },
      /** écarts qui apparaissent : ils se déroulent depuis le bout du train */
      jouerEcarts(plan, ecarts, parRang) {
        const vus = new Set(ecarts.map(ecart => `${ecart.x},${ecart.y},${ecart.longueur}`));
        if (!Mouv.reduit())
          plan.querySelectorAll(".ecartDeTrain").forEach((bouton, i) => {
            if (this.ecartsMontres.has(`${bouton.dataset.colonne},${bouton.dataset.rangee},${bouton.dataset.valeur}`))
              return;
            bouton.animate(
              [
                { opacity: 0, transform: "scaleX(.15)", transformOrigin: "0 50%" },
                { opacity: 1, transform: "none", transformOrigin: "0 50%" },
              ],
              { duration: 420, delay: (parRang ? 420 : 0) + i * 50, easing: Mouv.ressort, fill: "backwards" }
            );
          });
        this.ecartsMontres = vus;
      },
      /** retour dans la boîte : vers la réglette de même longueur (ou le milieu de la boîte), en rapetissant et s'effaçant */
      ranger(vol) {
        const boite = Manipuler.trouver("reglettes", ".boiteDeReglettes"),
          pioche = boite?.querySelector(`.piocheDeReglettes[data-valeur="${vol.pieces[0].longueur}"]`),
          cadre = (vol.pieces.length === 1 && pioche ? pioche : boite)?.getBoundingClientRect();
        if (!cadre) {
          vol.ressortEchelle.cible = 0.3;
          return;
        }
        const echelle = Math.max(0.15, Math.min(1, cadre.width / (vol.longueur * vol.unite)));
        this.cibler(
          vol,
          ...this.coin(
            vol,
            cadre.left + (cadre.width - vol.longueur * vol.unite * echelle) / 2,
            cadre.top + (cadre.height - vol.unite * echelle) / 2,
            echelle
          ),
          echelle
        );
        if (!Mouv.reduit())
          vol.element.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], {
            duration: 520,
            fill: "forwards",
          });
        /** Fin du vol de retour : la réglette disparaît. */
        vol.fin = () => {
          if (pioche && !Mouv.reduit())
            pioche.animate([{ translate: "0 0" }, { translate: "4px 0" }, { translate: "0 0" }], {
              duration: 240,
              easing: "ease-out",
            });
        };
      },
      /** à l'arrivée : la réglette se tasse puis se détend ; ses voisines de rangée sont poussées un instant */
      atterrir(numeros) {
        const plan = this.plan(),
          reglages = this.lireReglages();
        numeros.forEach(numero => this.cachees.delete(numero));
        if (!plan) return;
        /* calculs et poignées du train : redessinés une fois la réglette posée */
        if (
          reglages.calc ||
          this.trains(reglages).some(
            train => train.numeros.length > 1 && train.numeros.some(cle => numeros.includes(cle))
          )
        )
          this.disposer();
        const els = /** @type {HTMLElement[]} */ (
          numeros.map(numero => plan.querySelector(`.reglette[data-numero="${numero}"]`)).filter(Boolean)
        );
        els.forEach(element => element.classList.remove("tenuEnMain"));
        plan
          .querySelectorAll(".poigneeDeTrain.tenuEnMain, .calculDeTrain.tenuEnMain")
          .forEach(element => element.classList.remove("tenuEnMain"));
        if (Mouv.reduit()) return;
        els.forEach(element =>
          element.animate(
            [
              { transform: "scale(1.03, .82)", transformOrigin: "50% 100%" },
              { transform: "scale(.99, 1.05)", transformOrigin: "50% 100%", offset: 0.5 },
              { transform: "none", transformOrigin: "50% 100%" },
            ],
            { duration: 320, easing: "ease-out" }
          )
        );
        const choisies = /** @type {Reglette[]} */ (
          numeros.map(numero => reglages.reglettes.find(reglette => reglette.numero === numero)).filter(Boolean)
        );
        if (!choisies.length) return;
        const y = choisies[0].y,
          debutX = Math.min(...choisies.map(reglette => reglette.x)),
          finX = Math.max(...choisies.map(reglette => reglette.x + reglette.longueur));
        reglages.reglettes
          .filter(
            reglette =>
              reglette.y === y &&
              !numeros.includes(reglette.numero) &&
              (reglette.x + reglette.longueur === debutX || reglette.x === finX)
          )
          .forEach(reglette => {
            const sens = reglette.x === finX ? 1 : -1;
            Physique.aimanter(plan.querySelector(`.reglette[data-numero="${reglette.numero}"]`), sens * 5, 0, {
              duree: 360,
            });
          });
      },
    })
  )
);

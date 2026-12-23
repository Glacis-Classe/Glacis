/* =====================================================================
   AIDE EN BULLES (charte § 14, article 7 ; harmonisation du 27 novembre 2026)
   Le « ? » d'une fenêtre pose une bulle numérotée (numéro miel) sur chaque commande, avec une phrase : plus de phrase
   d'aide grise sous l'outil. Un clic n'importe où, la touche Échap ou un nouveau clic sur le « ? » les retirent.
   · racine : l'élément qui contient les commandes (une fenêtre, le panneau d'Explorer) ; le voile et les bulles s'y
     posent, positionnés par rapport à lui ;
   · chaque bulle se pose « sur » une commande (sélecteur ou élément) ; une commande absente ou cachée n'a pas de bulle (le
     numéro suit l'ordre des bulles posées) ; une bulle se pose sous sa commande (au-dessus pour une commande du bas de la fenêtre ou s'il n'y a pas la place).
   Style : styles/composants.css § 10 (.aideVoile, .bulleAide).
   =====================================================================
   Couche : socle (coeur/). Emploie temps.js ; employé par les panneaux (Panneaux.aide) et par Explorer.
   Données : aucune.
   Accroches : aucune (Échap écouté en capture, avant les panneaux : ils lisent AideBulles.actif()). */
import { el, html } from "./page.js";

const ECART = 8; // espace entre une commande et sa bulle, en pixels

/** La place d'une bulle posée, en pixels dans sa racine : gauche, haut, largeur, hauteur.
 *  @typedef {{x: number, y: number, w: number, h: number}} PlaceDeBulle */
/** Vrai si deux rectangles se touchent ou presque (à moins d'ECART). @param {PlaceDeBulle} premier @param {PlaceDeBulle} second */
function seRecouvrent(premier, second) {
  return (
    premier.x < second.x + second.w + ECART &&
    premier.x + premier.w + ECART > second.x &&
    premier.y < second.y + second.h + ECART &&
    premier.y + premier.h + ECART > second.y
  );
}
/** Les bulles d'aide : `AideBulles.basculer(racine, bulles)` les pose ou les retire ; `AideBulles.actif()` dit si l'une est posée. */
const AideBulles = {
  /** @returns {boolean} vrai si des bulles sont posées quelque part */
  actif() {
    return !!document.querySelector(".aideVoile");
  },
  /** @param {HTMLElement} racine @returns {boolean} vrai si des bulles sont posées dans cette racine */
  ouvert(racine) {
    return !!racine?.querySelector(":scope > .aideVoile");
  },
  /** Pose les bulles, ou les retire si elles y sont déjà.
   *  @param {HTMLElement} racine
   *  @param {{sur: string | HTMLElement, texte: string}[]} bulles
   *  @returns {boolean} vrai si les bulles sont maintenant posées */
  basculer(racine, bulles) {
    if (this.ouvert(racine)) {
      this.retirer(racine);
      return false;
    }
    this.poser(racine, bulles);
    return true;
  },
  /** Pose les bulles d'aide sur leurs cibles.
   *  @param {HTMLElement} racine @param {{sur: string | HTMLElement, texte: string}[]} bulles */
  poser(racine, bulles) {
    this.retirer(racine);
    if (getComputedStyle(racine).position === "static") racine.style.position = "relative";
    const voile = el("div", { class: "aideVoile", role: "presentation" });
    racine.append(voile);
    const zone = racine.getBoundingClientRect(),
      posees = /** @type {PlaceDeBulle[]} */ ([]);
    for (const uneBulle of bulles) {
      const cible = typeof uneBulle.sur === "string" ? racine.querySelector(uneBulle.sur) : uneBulle.sur;
      const rect = cible?.getBoundingClientRect();
      if (!cible || !rect || !rect.width || !rect.height || getComputedStyle(cible).visibility === "hidden") continue;
      const n = posees.length + 1;
      const bulle = el(
        "div",
        { class: "bulleAide", role: "note" },
        html`<span class="numeroDeBulle">${n}</span><span>${uneBulle.texte}</span>`
      );
      voile.append(bulle);
      const w = bulle.offsetWidth,
        h = bulle.offsetHeight;
      let x = Math.min(Math.max(rect.left - zone.left + rect.width / 2 - w / 2, ECART), zone.width - w - ECART),
        y = rect.bottom - zone.top + ECART;
      const enBas = rect.top + rect.height / 2 - zone.top > zone.height / 2; // une commande du bas : la bulle au-dessus, pour ne pas la cacher
      if (enBas || y + h > zone.height - ECART) y = Math.max(ECART, rect.top - zone.top - h - ECART);
      for (const posee of posees) {
        // deux bulles ne se recouvrent pas : la nouvelle descend sous la précédente (monte au-dessus pour une commande du bas)
        if (!seRecouvrent({ x, y, w, h }, posee)) continue;
        y = enBas ? Math.max(ECART, posee.y - h - ECART) : Math.min(posee.y + posee.h + ECART, zone.height - h - ECART);
      }
      bulle.style.left = x + "px";
      bulle.style.top = y + "px";
      posees.push({ x, y, w, h });
    }
    voile.addEventListener("pointerdown", () => this.retirer(racine));
  },
  /** @param {HTMLElement} racine */
  retirer(racine) {
    racine?.querySelectorAll(":scope > .aideVoile").forEach(voile => {
      voile.remove();
      racine.dispatchEvent(new Event("aide:retiree")); // le « ? » de la fenêtre se désallume
    });
  },
  /** Retire les bulles posées partout dans la page. */
  retirerTout() {
    document
      .querySelectorAll(".aideVoile")
      .forEach(voile => this.retirer(/** @type {HTMLElement} */ (voile.parentElement)));
  },
};

/* Échap retire les bulles et ne ferme rien d'autre : écouté en capture, avant les panneaux et Explorer */
document.addEventListener(
  "keydown",
  evenement => {
    if (evenement.key !== "Escape" || !AideBulles.actif()) return;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
    AideBulles.retirerTout();
  },
  true
);

export { AideBulles };

/* =====================================================================
   PAGE D'ACCUEIL : petite entrée de la carte, reflet qui suit la souris,
   et sortie en fondu quand on commence.
   =====================================================================
   Couche : socle (coeur/). Emploie animations.js ; employé par le démarrage.
   Données : aucune.
   Accroches : aucune. */
import { Mouv } from "./animations.js";
import { $ } from "./page.js";

/** La page d'accueil : entrée de la carte, reflet qui suit la souris, sortie en fondu quand on commence (quitter). */
const Accueil = {
  carte() {
    return document.querySelector("#start .accueilCarte");
  },
  /** Joue l'animation d'entrée dans l'application. */
  entrer() {
    const carte = this.carte();
    if (!carte || Mouv.reduit()) return;
    carte.animate(
      [
        { opacity: 0, scale: ".94", translate: "0 1.2rem", filter: "blur(6px)" },
        { opacity: 1, scale: "1", translate: "0 0", filter: "blur(0)" },
      ],
      { duration: 620, easing: Mouv.ressort }
    );
    carte.querySelector(".accueilIcone")?.animate(
      [
        { opacity: 0, scale: ".6" },
        { opacity: 1, scale: "1" },
      ],
      { duration: 560, delay: 120, easing: Mouv.ressort, fill: "backwards" }
    );
    carte.querySelectorAll(".accueilBoutons > .btn").forEach((bouton, i) =>
      bouton.animate(
        [
          { opacity: 0, translate: "0 .6rem" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 420, delay: 220 + i * 70, easing: Mouv.doux, fill: "backwards" }
      )
    );
  },
  /** Démarrage en douceur : l'accueil s'efface en fondu pendant que l'appli apparaît avec un léger zoom.
   *  Si la fenêtre change de taille à ce moment-là, la carte glisse jusqu'à son nouveau centre au lieu de sauter.
   *  @param {Promise<unknown> | undefined} [pleinEcran] le passage en plein écran, s'il est demandé */
  async quitter(pleinEcran) {
    const ecranDepart = $("#start");
    if (!ecranDepart || ecranDepart.classList.contains("hidden") || ecranDepart.classList.contains("accueilEnSortie"))
      return;
    if (Mouv.reduit()) {
      ecranDepart.classList.add("hidden");
      return;
    }
    ecranDepart.classList.add("accueilEnSortie"); /* plus aucun clic sur l'accueil ; ils passent à l'appli */
    /* chaque élément est figé à sa place, sinon tout se recentre d'un coup quand la fenêtre grandit */
    const figes = [.../** @type {HTMLCollectionOf<HTMLElement>} */ (ecranDepart.children)]
      .filter(element => !element.classList.contains("fondDeTheme") && element.getClientRects().length)
      .map(
        element =>
          /** @type {[HTMLElement, string, DOMRect]} */ ([
            element,
            element.style.cssText,
            element.getBoundingClientRect(),
          ])
      );
    figes.forEach(([element, , rect]) =>
      Object.assign(element.style, {
        position: "fixed",
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width + "px",
        height: rect.height + "px",
        right: "auto",
        bottom: "auto",
        margin: "0",
      })
    );
    /** Remet les éléments en place à la fin de l'animation. */
    const fin = () => {
      if (ecranDepart.classList.contains("hidden")) return;
      ecranDepart.classList.add("hidden");
      ecranDepart.classList.remove("accueilEnSortie");
      figes.forEach(([element, avant]) => (element.style.cssText = avant));
    };
    setTimeout(fin, 3000); /* filet de sécurité */
    await this.tailleStable(pleinEcran);
    /* la carte (et le reste) glisse vers sa place dans la nouvelle fenêtre */
    figes.forEach(([element, avant, rect]) => {
      element.style.cssText = avant;
      const placeApres = element.getBoundingClientRect(),
        dx = rect.left - placeApres.left,
        dy = rect.top - placeApres.top;
      if (Math.abs(dx) + Math.abs(dy) > 0.5)
        element.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 420, easing: Mouv.doux });
    });
    /** @type {KeyframeAnimationOptions} */
    const reglageAnim = { duration: 520, delay: 140, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" };
    this.carte()?.animate([{ scale: "1" }, { scale: "1.05" }], reglageAnim);
    $("#app")?.animate([{ scale: "1.025" }, { scale: "1" }], { duration: 760, easing: Mouv.doux });
    ecranDepart.animate([{ opacity: 1 }, { opacity: 0 }], reglageAnim).onfinish = fin;
  },
  /** Attend la fin du passage en plein écran, puis que la fenêtre ne change plus de taille.
   *  @param {Promise<unknown> | undefined} [pleinEcran] */
  async tailleStable(pleinEcran) {
    if (!pleinEcran) return;
    await Promise.race([pleinEcran, new Promise(resoudre => setTimeout(resoudre, 700))]);
    await new Promise((/** @type {(valeur?: unknown) => void} */ resoudre) => {
      let minuterie = 0;
      const fini = setTimeout(stop, 400);
      /** Arrête d'attendre et continue. */
      function stop() {
        removeEventListener("resize", calme);
        clearTimeout(minuterie);
        clearTimeout(fini);
        resoudre();
      }
      function calme() {
        clearTimeout(minuterie);
        minuterie = setTimeout(stop, 90);
      }
      addEventListener("resize", calme);
      calme();
    });
  },
  /** Lance l'écran d'accueil (la carte suit la souris). */
  demarrer() {
    const carte = this.carte();
    if (!carte) return;
    carte.addEventListener("pointermove", evenement => {
      const rect = carte.getBoundingClientRect();
      carte.style.setProperty("--mx", evenement.clientX - rect.left + "px");
      carte.style.setProperty("--my", evenement.clientY - rect.top + "px");
      carte.style.setProperty("--reflet", "1");
    });
    carte.addEventListener("pointerleave", () => carte.style.setProperty("--reflet", "0"));
    this.entrer();
  },
};
Accueil.demarrer();

export { Accueil };

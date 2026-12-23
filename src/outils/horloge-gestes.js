/* Horloge, gestes : déplacer les aiguilles à la souris (saisir la petite ou la grande, les tourner, les lâcher).
   Couche : fonctions (outils/). Emploie coeur/page.js ; employé par outils/horloge.js.
   Données : ne lit ni n'écrit rien lui-même : il lit l'heure de l'horloge qui se donne à lui et la déplace (heure,
     minute, aiguille saisie, verdict effacé).
   Accroches : aucune.
   Pourquoi ainsi : sortis de horloge.js (fenêtre, réglages, phrase de l'heure) ; l'horloge se passe elle-même en
     paramètre, elle reste la seule à déclarer ces données. L'aiguille saisie dépend de où l'on touche : la petite
     (« h ») près du centre ou en heures entières, la grande (« m ») près du bord. */
import { $ } from "../coeur/page.js";

/** L'horloge qui se donne à ce module. @typedef {typeof import("./horloge.js").Horloge} HorlogeAManipuler */

/** L'aiguille qu'on attrape : la petite près du centre (seule en heures entières), la grande près du bord.
 *  @param {HorlogeAManipuler} horloge l'horloge @param {number} distance du point touché au centre (dessin de 112)
 *  @param {number} ecartHeures angle entre le point touché et la petite aiguille
 *  @param {number} ecartMinutes angle entre le point touché et la grande aiguille @returns {"h" | "m"} */
function aiguilleVisee(horloge, distance, ecartHeures, ecartMinutes) {
  if (horloge.pas() === 60 || (distance < 62 && ecartHeures < ecartMinutes + 25)) return "h";
  return ecartMinutes < 40 || distance >= 62 ? "m" : "h";
}

/** Branche le cadran : le doigt ou la souris saisit une aiguille, la tourne, la lâche.
 *  @param {HorlogeAManipuler} horloge l'horloge */
function brancherSvg(horloge) {
  const dessin = $("#horlogeDessinSvg", horloge.corps);
  if (!dessin) return;
  /** Angle (en degrés depuis le haut) et distance au centre d'un point de la souris sur le cadran.
   *  @param {PointerEvent} evenement @returns {{ angle: number, distance: number }} */
  const angle = evenement => {
    const cadre = dessin.getBoundingClientRect(),
      x = evenement.clientX - (cadre.left + cadre.width / 2),
      y = evenement.clientY - (cadre.top + cadre.height / 2);
    return {
      angle: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
      distance: (Math.hypot(x, y) / (cadre.width / 2)) * 112,
    };
  };
  dessin.addEventListener("pointerdown", evenement => {
    const { angle: angleSouris, distance } = angle(evenement);
    horloge.arreterMarche();
    if (horloge.verdict) horloge.verdict = null;
    const angleMinutes = horloge.minute * 6,
      angleHeures = (horloge.h % 12) * 30 + horloge.minute * 0.5,
      ecart = (/** @type {number} */ angleAiguille) =>
        Math.min(Math.abs(angleSouris - angleAiguille), 360 - Math.abs(angleSouris - angleAiguille));
    horloge.glisse = aiguilleVisee(horloge, distance, ecart(angleHeures), ecart(angleMinutes));
    dessin.setPointerCapture(evenement.pointerId);
    tourner(horloge, angleSouris);
  });
  dessin.addEventListener("pointermove", evenement => {
    if (horloge.glisse) tourner(horloge, angle(evenement).angle);
  });
  const fin = () => {
    horloge.glisse = null;
  };
  dessin.addEventListener("pointerup", fin);
  dessin.addEventListener("pointercancel", fin);
}

/** Déplace l'aiguille saisie jusqu'à l'angle donné. @param {HorlogeAManipuler} horloge l'horloge @param {number} angle en degrés
 *  depuis le haut */
function tourner(horloge, angle) {
  if (horloge.glisse === "m") {
    const pas = horloge.pas();
    let minute = (Math.round(angle / 6 / pas) * pas) % 60;
    const saut = minute - horloge.minute;
    let heure = horloge.h;
    if (saut < -30) heure = (heure + 1) % 24;
    else if (saut > 30) heure = (heure + 23) % 24;
    if (minute !== horloge.minute || heure !== horloge.h) {
      horloge.h = heure;
      horloge.minute = minute;
      horloge.dessiner();
    }
  } else {
    const heureSurLeCadran = ((Math.round((angle - horloge.minute * 0.5) / 30) % 12) + 12) % 12;
    const heureChoisie = [heureSurLeCadran, heureSurLeCadran + 12].sort(
      (premier, second) =>
        Math.min(Math.abs(premier - horloge.h), 24 - Math.abs(premier - horloge.h)) -
        Math.min(Math.abs(second - horloge.h), 24 - Math.abs(second - horloge.h))
    )[0];
    if (heureChoisie !== horloge.h) {
      horloge.h = heureChoisie;
      horloge.dessiner();
    }
  }
}

export { brancherSvg };

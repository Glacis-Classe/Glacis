/* Triangle des opérations, mouvement : rouler d'un tiers de tour, retourner, atterrir (le triangle bascule autour de son
   sommet du bas pendant que le sol défile ; les nombres restent droits).
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js, coeur/physique.js et triangle-geometrie.js ;
     employé par outils/triangle-operations.js et triangle-gestes.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie l'état du TriangleOps qui se donne à lui (réglages,
     mouvement en cours, symboles).
   Accroches : aucune.
   Pourquoi ainsi : sorti de triangle-operations.js (réglages, glisser, clavier) ; le TriangleOps se passe lui-même en
     paramètre. Les anciens symboles s'effacent au départ, les nouveaux apparaissent à l'arrivée. */

import { Mouv } from "../coeur/animations.js";
import { $ } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { GEOMETRIE_DU_TRIANGLE } from "./triangle-geometrie.js";

/** @typedef {import("./triangle-geometrie.js").TriangleEnJeu} TriangleEnJeu */

/** rouler d'un tiers de tour : autour du sommet du bas à droite (sens 1, vers la droite) ou à gauche (sens −1) ;
   le sol défile pour que le triangle reste au milieu ; les nombres restent droits
 *  @param {TriangleEnJeu} triangle @param {number} sens */
function rouler(triangle, sens) {
  if (triangle.anim) return;
  const avant = { ...triangle.lireReglages() },
    /** Fin du roulement : le tiers de tour est enregistré. */
    fin = () => {
      triangle.regler(etat => {
        etat.rotation = (etat.rotation + sens + 3) % 3;
      });
      triangle.apres();
    };
  if (Mouv.reduit() || !triangle.svg?.isConnected) {
    fin();
    return;
  }
  const pivot = GEOMETRIE_DU_TRIANGLE.places[sens > 0 ? 1 : 2],
    depart = triangle.positions(avant),
    angleTotal = (sens * 2 * Math.PI) / 3;
  triangle.anim = true;
  triangle.majSignes(false);
  const sol = /** @type {ElementDePage} */ ($(".triangleSupport", triangle.svg));
  /* le tiers de tour suit le ressort commun : il part vite, dépasse à peine, puis se cale */
  Physique.mener({
    /** Une image du roulement : le triangle tourne autour du sommet du bas et le sol défile. */
    dessiner: avancee => {
      const ang = angleTotal * avancee,
        cosinus = Math.cos(ang),
        sinus = Math.sin(ang),
        dx = -sens * GEOMETRIE_DU_TRIANGLE.cote * avancee;
      triangle.dessiner(
        depart.map(([pointX, pointY]) => [
          pivot[0] + (pointX - pivot[0]) * cosinus - (pointY - pivot[1]) * sinus + dx,
          pivot[1] + (pointX - pivot[0]) * sinus + (pointY - pivot[1]) * cosinus,
        ])
      );
      sol.setAttribute("transform", `translate(${(((dx % 40) + 40) % 40) - 40} 0)`);
    },
    /** Le triangle est posé : le sol redevient fixe et le tiers de tour est enregistré. */
    fin: () => {
      sol.removeAttribute("transform");
      triangle.anim = false;
      fin();
      atterrir(triangle);
    },
  });
}

/** retourner : le triangle pivote autour de son axe vertical (les deux parties échangent leurs places)
 *  @param {TriangleEnJeu} triangle */
function retourner(triangle) {
  if (triangle.anim) return;
  const avant = { ...triangle.lireReglages() },
    /** Fin du retournement : les deux parties ont échangé leurs places. */
    fin = () => {
      triangle.regler(etat => {
        etat.estRetourne = 1 - etat.estRetourne;
        etat.rotation = (3 - etat.rotation) % 3;
      });
      triangle.apres();
    };
  if (Mouv.reduit() || !triangle.svg?.isConnected) {
    fin();
    return;
  }
  const depart = triangle.positions(avant);
  triangle.anim = true;
  triangle.majSignes(false);
  Physique.mener({
    /** Une image du retournement : le triangle se resserre sur son axe vertical puis se rouvre. */
    dessiner: avancee => {
      const resserrement = Math.cos(Math.PI * avancee),
        soulevement = Math.sin(Math.PI * avancee) * 26;
      triangle.dessiner(
        depart.map(([pointX, pointY]) => [
          GEOMETRIE_DU_TRIANGLE.centreX + (pointX - GEOMETRIE_DU_TRIANGLE.centreX) * resserrement,
          pointY - soulevement,
        ])
      );
    },
    /** Le triangle est retourné : les deux parties ont échangé leurs places. */
    fin: () => {
      triangle.anim = false;
      fin();
      atterrir(triangle);
    },
  });
}

/** à l'arrivée : le triangle se tasse un peu, les nouveaux symboles apparaissent
 *  @param {TriangleEnJeu} triangle */
function atterrir(triangle) {
  if (Mouv.reduit() || !triangle.svg?.isConnected) return;
  Physique.souder(/** @type {ElementDePage} */ ($(".triangleCorps", triangle.svg)), {
    largeur: 0.03,
    hauteur: -0.05,
    duree: 360,
  });
  triangle.svg.querySelectorAll(".triangleSigneInterieur").forEach((signeEl, i) =>
    signeEl.animate(
      [
        { opacity: 0, scale: ".3" },
        { opacity: 1, scale: "1.18", offset: 0.7 },
        { opacity: 1, scale: "1" },
      ],
      { duration: 340, delay: 60 + i * 90, easing: "ease-out", fill: "backwards" }
    )
  );
  Manipuler.trouver("triangle", ".triangleEgalite")?.animate(
    [
      { opacity: 0.2, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 260 }
  );
}

export { rouler, retourner };

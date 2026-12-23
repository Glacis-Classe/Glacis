/* Triangle des opérations, gestes : glisser les nombres depuis la réserve, choisir un sommet, rouler ou retourner au doigt,
   écrire au clavier.
   Couche : fonctions (outils/). Emploie coeur/page.js, coeur/messages.js, triangle-mouvement.js ; employé par
     outils/triangle-operations.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie l'état du TriangleOps qui se donne à lui (réglages,
     sommet choisi, nombres posés).
   Accroches : aucune.
   Pourquoi ainsi : sorti de triangle-operations.js (réglages, dessin) ; le TriangleOps se passe lui-même en paramètre. */

import { elementExige, html } from "../coeur/page.js";
import { Manipuler } from "./manipuler.js";
import { retourner, rouler } from "./triangle-mouvement.js";

/** @typedef {import("./triangle-geometrie.js").TriangleEnJeu} TriangleEnJeu */

/** Branche la réserve de nombres, les sommets (glisser, clic, clavier) et le glissement du triangle.
 *  @param {TriangleEnJeu} triangle @param {HTMLElement} contenant */
function brancher(triangle, contenant) {
  /** @type {NodeListOf<HTMLElement>} */ (contenant.querySelectorAll(".triangleTuile")).forEach(
    tuile =>
      (tuile.onpointerdown = evenement => {
        const texte = tuile.dataset.valeurTuile;
        if (!texte) return;
        const valeur = texte === "?" ? "?" : Number(texte),
          w = Math.max(54, tuile.offsetWidth * 1.1);
        Manipuler.glisser(evenement, {
          html: html`<span class="triangleCopieFlottante">${texte}</span>`,
          w,
          h: w,
          poser: (/** @type {number} */ x, /** @type {number} */ y) => triangle.poser(valeur, x, y),
        });
      })
  );
  const dessin = /** @type {Element} */ (triangle.svg);
  /** @type {NodeListOf<SVGElement>} */ (dessin.querySelectorAll(".triangleSommet")).forEach(sommetEl => {
    const sommet = Number(sommetEl.dataset.sommetNumero);
    sommetEl.onpointerdown = evenement => {
      if (triangle.anim) return;
      const valeur = triangle.lireReglages().valeurs[sommet];
      if (valeur == null) {
        evenement.preventDefault();
        triangle.choisir(sommet);
        return;
      }
      const cadre = elementExige(".triangleRond", sommetEl).getBoundingClientRect();
      Manipuler.glisser(evenement, {
        html: html`<span class="triangleCopieFlottante">${triangle.affiche(sommet)}</span>`,
        w: cadre.width * 0.9,
        h: cadre.width * 0.9,
        depart: () => sommetEl.classList.add("tenuEnMain"),
        annule: () => sommetEl.classList.remove("tenuEnMain"),
        poser: (/** @type {number} */ x, /** @type {number} */ y) => {
          sommetEl.classList.remove("tenuEnMain");
          return triangle.poser(valeur, x, y, sommet);
        },
        /** Un clic sur un sommet : le nombre « ? » se montre, sinon le sommet est choisi. */
        clic: () => {
          if (triangle.cache === sommet) {
            triangle.cache = null;
            triangle.apres();
          } else triangle.choisir(sommet);
        },
      });
    };
    sommetEl.onkeydown = evenement => {
      if (evenement.key === "Enter" || evenement.key === " ") {
        evenement.preventDefault();
        triangle.choisir(sommet);
      }
    };
  });
  /* glisser le triangle d'un côté le fait rouler de ce côté */
  elementExige(".triangleFond", dessin).onpointerdown = evenement => {
    if (triangle.anim) return;
    const departX = evenement.clientX;
    /** Fin du glissement du triangle : un geste assez long le fait rouler de ce côté. */
    const fin = (/** @type {PointerEvent} */ relache) => {
      removeEventListener("pointerup", fin);
      const dx = relache.clientX - departX;
      if (Math.abs(dx) > 40) rouler(triangle, dx > 0 ? 1 : -1);
    };
    addEventListener("pointerup", fin);
  };
}

/** clavier : ← → roulent, ↑ ↓ retournent ; un sommet choisi : chiffres, ?, Retour arrière, Échap
 *  @param {TriangleEnJeu} triangle @param {KeyboardEvent} evenement */
function touche(triangle, evenement) {
  // avec un sommet choisi, le clavier saisit son nombre
  if (triangle.sommetChoisi != null) {
    const sommet = triangle.sommetChoisi,
      valeur = triangle.lireReglages().valeurs[sommet];
    // un chiffre s'ajoute à droite (les quatre derniers sont gardés) ; un nombre caché sur ce sommet est dévoilé
    if (/^\d$/.test(evenement.key)) {
      const saisie = (typeof valeur === "number" ? String(valeur) : "") + evenement.key;
      triangle.regler(etat => {
        etat.valeurs[sommet] = Math.min(9999, +saisie.slice(-4));
      });
      if (triangle.cache === sommet) triangle.cache = null;
      triangle.apres();
      return true;
    }
    // « ? » met le sommet à trouver
    if (evenement.key === "?") {
      triangle.regler(etat => {
        etat.valeurs[sommet] = "?";
      });
      triangle.apres();
      return true;
    }
    // Retour arrière (ou Suppr) efface le dernier chiffre ; sans chiffre, le sommet redevient vide
    if (evenement.key === "Backspace" || evenement.key === "Delete") {
      const saisie = typeof valeur === "number" ? String(valeur).slice(0, -1) : "";
      triangle.regler(etat => {
        etat.valeurs[sommet] = saisie ? +saisie : null;
      });
      triangle.apres();
      return true;
    }
    // Échap lâche le sommet choisi
    if (evenement.key === "Escape") {
      triangle.sommetChoisi = null;
      triangle.apres();
      return true;
    }
  }
  // les flèches ← → roulent le triangle et ↑ ↓ le retournent, qu'un sommet soit choisi ou non
  if (evenement.key === "ArrowRight") {
    rouler(triangle, 1);
    return true;
  }
  if (evenement.key === "ArrowLeft") {
    rouler(triangle, -1);
    return true;
  }
  if (evenement.key === "ArrowUp" || evenement.key === "ArrowDown") {
    retourner(triangle);
    return true;
  }
  return false;
}

export { brancher, touche };

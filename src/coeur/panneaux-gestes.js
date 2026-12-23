/* Gestes d'une fenêtre flottante : la déplacer par sa poignée, changer sa taille par son coin et ses bords.
   Couche : socle (coeur/). Emploie seulement la page ; offert à panneaux.js, qui lui passe ce qu'il faut retenir.
   Données : aucune ; la place et la taille choisies sont retenues par panneaux.js (réglage du poste), appelé en retour.
   Accroches : aucune ; la fenêtre reçoit l'évènement « taille » pendant et à la fin d'un redimensionnement.
   Pourquoi ainsi : un geste ne connaît ni la mémoire des places ni l'ordre des fenêtres : panneaux.js lui donne deux
     fonctions (devant, retenir), pour qu'il n'y ait pas de boucle entre les deux modules. */
import { el } from "./page.js";

/** Rend un panneau déplaçable par sa poignée, sauf quand le geste commence sur un bouton.
 *  @param {HTMLElement} panneau la fenêtre @param {HTMLElement} poignee ce qu'on saisit (son en-tête)
 *  @param {(() => void) | null} retenir appelé quand le geste a bougé la fenêtre (pas si elle est agrandie) ; absent :
 *    la place n'est pas retenue */
function rendreDeplacable(panneau, poignee, retenir) {
  let origineX = 0,
    origineY = 0,
    departX = 0,
    departY = 0,
    actif = false,
    bouge = false;
  poignee.addEventListener("pointerdown", evenement => {
    if (/** @type {HTMLElement} */ (evenement.target).closest("button")) return;
    actif = true;
    bouge = false;
    poignee.setPointerCapture(evenement.pointerId);
    origineX = evenement.clientX;
    origineY = evenement.clientY;
    departX = panneau.offsetLeft;
    departY = panneau.offsetTop;
  });
  poignee.addEventListener("pointermove", evenement => {
    if (!actif) return;
    if (Math.abs(evenement.clientX - origineX) + Math.abs(evenement.clientY - origineY) > 3) bouge = true;
    const nouveauX = Math.min(
        Math.max(departX + evenement.clientX - origineX, -panneau.offsetWidth + 120),
        innerWidth - 120
      ),
      nouveauY = Math.min(Math.max(departY + evenement.clientY - origineY, 0), innerHeight - 60);
    panneau.style.left = nouveauX + "px";
    panneau.style.top = nouveauY + "px";
  });
  poignee.addEventListener("pointerup", () => {
    actif = false;
    if (bouge && retenir && !panneau.classList.contains("grand")) retenir();
  });
}

/** Rend un panneau redimensionnable : poignée du coin bas-droit, bords droit, gauche et bas.
 *  @param {HTMLElement} panneau la fenêtre
 *  @param {{ devant: () => void, retenir: () => void, marquer: (enCours: boolean) => void }} quand devant : la fenêtre
 *    passe au premier plan quand on la saisit ; retenir : la taille choisie est retenue à la fin du geste ; marquer : la
 *    fenêtre porte (ou perd) son marquage « en cours de redimensionnement » (écrit par panneaux.js, lu par la feuille de
 *    style et par le démarrage) */
function rendreRedimensionnable(panneau, { devant, retenir, marquer }) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const minW = 16 * rem,
    minH = 8 * rem,
    droite = () => innerWidth - 6.2 * rem - 4; // ne pas recouvrir la barre latérale
  /** Branche une poignée : « d » pour la droite, « g » pour la gauche, « b » pour le bas. @param {HTMLElement} poignee
   *  @param {string} sens */
  const brancher = (poignee, sens) => {
    let origineX = 0,
      origineY = 0,
      largeurDepart = 0,
      hauteurDepart = 0,
      gaucheDepart = 0,
      actif = false,
      raf = 0;
    poignee.addEventListener("pointerdown", evenement => {
      evenement.preventDefault();
      evenement.stopPropagation();
      actif = true;
      poignee.setPointerCapture(evenement.pointerId);
      devant();
      if (panneau.classList.contains("grand")) {
        panneau.classList.remove("grand");
        delete panneau.dataset.avant;
      }
      origineX = evenement.clientX;
      origineY = evenement.clientY;
      largeurDepart = panneau.offsetWidth;
      hauteurDepart = panneau.offsetHeight;
      gaucheDepart = panneau.offsetLeft;
      marquer(true);
    });
    poignee.addEventListener("pointermove", evenement => {
      if (!actif) return;
      const dx = evenement.clientX - origineX,
        dy = evenement.clientY - origineY;
      if (sens.includes("d"))
        panneau.style.width = Math.max(Math.min(largeurDepart + dx, droite() - panneau.offsetLeft), minW) + "px";
      if (sens.includes("g")) {
        const w = Math.min(Math.max(largeurDepart - dx, minW), gaucheDepart + largeurDepart);
        panneau.style.width = w + "px";
        panneau.style.left = gaucheDepart + largeurDepart - w + "px";
      }
      if (sens.includes("b"))
        panneau.style.height = Math.min(Math.max(hauteurDepart + dy, minH), innerHeight - panneau.offsetTop - 4) + "px";
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          panneau.dispatchEvent(new Event("taille"));
        });
    });
    /** Termine le redimensionnement. */
    const fin = () => {
      if (!actif) return;
      actif = false;
      marquer(false);
      retenir();
      panneau.dispatchEvent(new Event("taille"));
    };
    poignee.addEventListener("pointerup", fin);
    poignee.addEventListener("pointercancel", fin);
  };
  const coin = el("div", { class: "poigneeDeTaille", title: "Tirer pour changer la taille de la fenêtre" });
  const bordDroit = el("div", { class: "bordDeTaille bordDroit" }),
    bordBas = el("div", { class: "bordDeTaille bordBas" }),
    bordGauche = el("div", { class: "bordDeTaille bordGauche" });
  panneau.append(bordDroit, bordBas, bordGauche, coin);
  brancher(coin, "db");
  brancher(bordDroit, "d");
  brancher(bordBas, "b");
  brancher(bordGauche, "g");
}

export { rendreDeplacable, rendreRedimensionnable };

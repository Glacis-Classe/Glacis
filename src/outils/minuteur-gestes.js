/* Minuteur, gestes : tirer la part colorée du cadran pour régler la durée, et taper la durée à la place des chiffres.
   Couche : fonctions (outils/). Emploie coeur/messages.js et minuteur-affichage.js ; employé par outils/minuteur.js.
   Données : ne lit ni n'écrit rien lui-même : il règle le minuteur qu'on lui donne (durée, saisie en cours).
   Accroches : aucune.
   Pourquoi ainsi : sortis de minuteur.js (état du décompte, fenêtre) parce que chaque geste ne dépend que du minuteur
     qu'on lui passe ; le geste du cadran n'a lieu qu'à l'arrêt, sur le cadran de 60 minutes. */
import { toast } from "../coeur/messages.js";
import { minChiffres, minLire } from "./minuteur-affichage.js";

/** Le minuteur qui se donne à ce module. @typedef {typeof import("./minuteur.js").Minuteur} MinuteurARegler */

/** En mode cadran, à l'arrêt : tirer la part colorée règle la durée (depuis midi, dans le sens des aiguilles d'une
 *  montre). @param {MinuteurARegler} minuteur le minuteur @param {HTMLElement} disque le disque, qui reçoit les gestes */
function brancherCadran(minuteur, disque) {
  /** Règle la durée d'après la position de la souris sur le cadran (la part colorée suit). @param {PointerEvent} evenement */
  const regle = evenement => {
    const cadre = disque.getBoundingClientRect(),
      x = evenement.clientX - cadre.left - cadre.width / 2,
      y = evenement.clientY - cadre.top - cadre.height / 2;
    let fraction = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1; // 0 à midi, croît vers 3 h, 6 h, 9 h
    if (fraction > 0.985) fraction = 1; // tout près de midi, du côté de 11 h : le tour complet
    const minutes = fraction * 60,
      millisecondes = minutes < 5 ? Math.round(minutes * 2) * 30000 : Math.round(minutes) * 60000;
    if (millisecondes !== minuteur.total || minuteur.reste !== minuteur.total) minuteur.regler(millisecondes);
  };
  disque.addEventListener("pointerdown", evenement => {
    if (
      minuteur.prefs().cadran !== "60" ||
      minuteur.fin ||
      minuteur.saisie ||
      evenement.button > 0 ||
      /** @type {Element} */ (evenement.target).closest(".minuteurDuree")
    )
      return;
    evenement.preventDefault();
    disque.setPointerCapture?.(evenement.pointerId);
    disque.classList.add("minuteurGlisse");
    regle(evenement);
    const bouge = (/** @type {PointerEvent} */ suite) => regle(suite),
      /** Fin du geste : retire les écouteurs. */
      fin = () => {
        disque.classList.remove("minuteurGlisse");
        disque.removeEventListener("pointermove", bouge);
        disque.removeEventListener("pointerup", fin);
        disque.removeEventListener("pointercancel", fin);
      };
    disque.addEventListener("pointermove", bouge);
    disque.addEventListener("pointerup", fin);
    disque.addEventListener("pointercancel", fin);
  });
}

/** Taper la durée à la place des chiffres (Entrée valide, Échap annule) ; un décompte en cours est mis en pause.
 *  @param {MinuteurARegler} minuteur le minuteur */
function saisir(minuteur) {
  const chiffres = minuteur.chercher("#minuteurDureeZone");
  if (!chiffres || minuteur.saisie) return;
  if (minuteur.fin) {
    minuteur.reste = Math.max(0, minuteur.fin - Date.now());
    minuteur.arreter();
  }
  minuteur.saisie = true;
  const champ = /** @type {HTMLInputElement} */ (minuteur.racine().createElement("input"));
  Object.assign(champ, {
    className: "minuteurChampDuree champBrut",
    value: minChiffres(minuteur.total),
    title: "Minutes, ou minutes:secondes (7, 7:30, 90 s, 1 h 15)",
  });
  champ.setAttribute("aria-label", "Durée du minuteur");
  champ.setAttribute("inputmode", "text");
  champ.setAttribute("autocomplete", "off");
  chiffres.textContent = "";
  chiffres.append(champ);
  champ.focus();
  champ.select();
  minuteur.rendre();
  /** Valide ou annule la durée tapée (« valide » : faux pour annuler). @param {boolean} valide */
  const finir = valide => {
    if (!minuteur.saisie) return;
    minuteur.saisie = false;
    const texte = champ.value,
      millisecondes = valide ? minLire(texte) : null;
    champ.remove();
    if (millisecondes) minuteur.regler(millisecondes);
    else {
      if (valide && texte.trim() && texte.trim() !== minChiffres(minuteur.total))
        toast("Durée non comprise : écrivez par exemple 7, 7:30, 90 s ou 1 h 15.", "warn");
      minuteur.rendre();
    }
  };
  champ.addEventListener("keydown", evenement => {
    evenement.stopPropagation();
    if (evenement.key === "Enter") {
      evenement.preventDefault();
      finir(true);
    } else if (evenement.key === "Escape") {
      evenement.preventDefault();
      finir(false);
    }
  });
  champ.addEventListener("blur", () => finir(true));
}

export { brancherCadran, saisir };

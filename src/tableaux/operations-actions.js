/* OPÉRATIONS › les gestes de la barre d'outils : les boutons d'étape (précédente, suivante, tout, vérifier) et les
   touches du clavier (espace, flèches, début, fin).
   Couche : fonctions (tableaux/). Sorti de operations.js sans rien changer ; ne fait qu'appeler l'opération en cours.
   Données : aucune.
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";

/** @typedef {import("./operations.js").ActionOperation} ActionOperation */
/** @typedef {import("./operations-posees-base.js").PlanPose} PlanPose */
/** Ce que ces gestes emploient du tableau des opérations (OpsTab) : le plan montré, l'étape, aller à une étape, vérifier.
 *  @typedef {{plan: import("./operations.js").PlanOuErreur|null|undefined, k: number, aller: (k: number) => void,
 *    verifier: () => void}} OperationEnCours */

/** Les actions de la barre d'outils. @param {OperationEnCours} tab @returns {ActionOperation[]} */
function actionsDeLOperation(tab) {
  /** @param {string} id @param {string} contenu @param {string} title @param {() => void} action @param {boolean} [actif] */
  const fabrique = (id, contenu, title, action, actif) => ({ id, contenu, title, faire: action, on: actif }),
    nombreEtapes = /** @type {Partial<PlanPose>|null|undefined} */ (tab.plan)?.etapes?.length || 0,
    k = tab.k;
  return [
    {
      ...fabrique("acPoP", "", "Étape précédente (←)", () => tab.aller(k - 1)),
      icone: "precedent",
      nom: "Étape précédente",
    },
    fabrique(
      "acPoS",
      k >= nombreEtapes
        ? html`${svg("coche", "iconeSvg iconeDansTexte")}Terminé`
        : html`${svg("lectureMedia", "iconeSvg iconeDansTexte")}Étape suivante`,
      "Étape suivante (espace ou →)",
      () => tab.aller(k + 1)
    ),
    fabrique("acPoT", html`${svg("suivant", "iconeSvg iconeDansTexte")}Tout`, "Montrer toute l'opération", () =>
      tab.aller(nombreEtapes)
    ),
    /* « ↺ Effacer » (cases vides) : remplacé par la corbeille commune aux tableaux (tableaux/historique.js) */
    fabrique(
      "acPoV",
      html`${svg("coche", "iconeSvg iconeDansTexte")}Vérifier`,
      "Vérifier les cases remplies par les élèves",
      () => tab.verifier()
    ),
  ];
}

/** Réagit aux touches du clavier : espace ou → étape suivante, ← précédente, début, fin.
 *  @param {OperationEnCours} tab @param {KeyboardEvent} evenement */
function toucheDeLOperation(tab, evenement) {
  if (evenement.key === " " || evenement.key === "ArrowRight") {
    tab.aller(tab.k + 1);
    return true;
  }
  if (evenement.key === "ArrowLeft") {
    tab.aller(tab.k - 1);
    return true;
  }
  if (evenement.key === "Home") {
    tab.aller(0);
    return true;
  }
  if (evenement.key === "End") {
    tab.aller(/** @type {Partial<PlanPose>|null|undefined} */ (tab.plan)?.etapes?.length || 0);
    return true;
  }
  return false;
}

export { actionsDeLOperation, toucheDeLOperation };

/* =====================================================================
   TÉLÉCOMMANDE DE PRÉSENTATION (touches Page suivante / Page précédente)
   =====================================================================
   Couche : haut (demarrage/). Emploie la journée, les élèves, les documents et les rituels ; personne ne l'emploie.
   Données : aucune.
   Accroches : écoute les touches « suivant » et « précédent » de la télécommande. */
import { demarre } from "../coeur/application.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { vue } from "../coeur/vues.js";
import { Visionneuse } from "../documents/documents.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { Presentation } from "../documents/presentation.js";
import { ongletEleves } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Deroule, etatJournee } from "../journee/deroule.js";
import { Rituels } from "../rituels/onglet-rituels.js";

/* une touche qui ne s'adresse pas à la télécommande : raccourci, saisie de texte, dialogue ou visite guidée ouverts */
/** @param {KeyboardEvent} evenement */
function horsTelecommande(evenement) {
  if (!demarre || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return true;
  const champ = "input,textarea,select,[contenteditable]:not([contenteditable=false])";
  return !!(evenement.target?.closest?.(champ) || document.querySelector(".fondDeDialogue,#tourFond"));
}
/* la fenêtre de document au premier plan prend la touche : elle ne va pas plus loin */
/** @param {KeyboardEvent} evenement */
function priseParLaFenetreDeDocument(evenement) {
  if (!FenDoc.touche(evenement)) return false;
  evenement.preventDefault();
  evenement.stopImmediatePropagation();
  return true;
}
/* Page suivante / Page précédente dans l'écran affiché : page du PDF, onglet des rituels, tirage au sort, journée */
/** @param {boolean} avancer */
function avancerDansLaVue(avancer) {
  // les modules de la journée et des documents offrent leurs gestes par parties : décrits ici par ce que cette touche emploie
  const Parcours = /** @type {{precedente(): unknown, demarrer(): unknown, valider(): unknown}} */ (
    /** @type {unknown} */ (Deroule)
  );
  if (vue === "doc" && Visionneuse.pdf) return Visionneuse.aller(avancer ? 1 : -1);
  if (vue === "rit") return Rituels.toucheOnglet(avancer);
  const fenetreTirage = $("#panneau-tirage");
  if (fenetreTirage && ongletEleves === "tirage" && +fenetreTirage.style.zIndex === Panneaux.dernierPlan)
    return avancer ? Tirage.tirer() : null;
  if (vue === "journee") {
    const etat = etatJournee();
    if (etat.type !== "cours") return avancer ? null : Parcours.precedente();
    if (!avancer) return Parcours.precedente();
    return etat.avant ? Parcours.demarrer() : Parcours.valider(); // la journée n'avance qu'à la validation (journee/deroule.js)
  }
}

document.addEventListener(
  "keydown",
  evenement => {
    if (horsTelecommande(evenement)) return;
    if (Presentation.actif) return; // la présentation reçoit elle-même ses touches
    const touche = evenement.key;
    if (touche === "F5" && !evenement.shiftKey) {
      priseParLaFenetreDeDocument(evenement); // F5 : seulement pour la fenêtre de document
      return;
    }
    if (touche !== "PageDown" && touche !== "PageUp") return;
    if (priseParLaFenetreDeDocument(evenement)) return;
    evenement.preventDefault();
    return avancerDansLaVue(touche === "PageDown");
  },
  true
);

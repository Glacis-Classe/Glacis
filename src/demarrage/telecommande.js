/* =====================================================================
   TÉLÉCOMMANDE DE PRÉSENTATION (touches Page suivante / Page précédente)
   =====================================================================
   Couche : haut (demarrage/). Emploie la journée, les élèves, les documents et les rituels ; personne ne l'emploie.
   Données : aucune.
   Accroches : écoute les touches « suivant » et « précédent » de la télécommande. */
import { demarre } from "../coeur/application.js";
import { $ } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Visionneuse } from "../documents/documents.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { Presentation } from "../documents/presentation.js";
import { Deroule, etatJournee } from "../journee/deroule.js";
import { ongletEleves } from "../eleves/panneau-eleves.js";
import { Tirage } from "../eleves/tirage.js";
import { Rituels } from "../rituels/problemes.js";

document.addEventListener(
  "keydown",
  evenement => {
    if (
      !demarre ||
      evenement.ctrlKey ||
      evenement.metaKey ||
      evenement.altKey ||
      evenement.target.closest("input,textarea,select,[contenteditable]:not([contenteditable=false])") ||
      document.querySelector(".dlgFond,#tourFond")
    )
      return;
    if (Presentation.actif) return; // la présentation reçoit elle-même ses touches
    const touche = evenement.key;
    if (touche === "F5" && !evenement.shiftKey) {
      if (FenDoc.touche(evenement)) {
        evenement.preventDefault();
        evenement.stopImmediatePropagation();
      }
      return;
    }
    if (touche !== "PageDown" && touche !== "PageUp") return;
    if (FenDoc.touche(evenement)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      return;
    }
    const avancer = touche === "PageDown";
    evenement.preventDefault();
    if (vue === "doc" && Visionneuse.pdf) return Visionneuse.aller(avancer ? 1 : -1);
    if (vue === "rit") return Rituels.toucheOnglet(avancer);
    const fenetreTirage = $("#p-tirage");
    if (fenetreTirage && ongletEleves === "tirage" && +fenetreTirage.style.zIndex === Panneaux.z)
      return avancer ? Tirage.tirer() : null;
    if (vue === "journee") {
      const etat = etatJournee();
      if (etat.type !== "cours") return avancer ? null : Deroule.precedente();
      if (!avancer) return Deroule.precedente();
      return etat.avant ? Deroule.demarrer() : Deroule.valider(); // la journée n'avance qu'à la validation (journee/deroule.js)
    }
  },
  true
);

/* =====================================================================
   LICENCES DES COMPOSANTS (Réglages › À propos › « Licences des composants »)
   · Textes complets des licences de Glacis et de ce que la page intègre (polices, pdf.js, cartes, images),
     reçus à la construction (coeur/construction.js, fabriqué par build/construire.py : LICENSE et fichiers de vendor/).
   · Dans l'application de bureau, la commande « licences_rust » y ajoute Tauri, les bibliothèques Rust de ce
     système et, sous Windows, le chargeur WebView2 (tauri/src-tauri/licences/, une liste par système, écrites par
     build/licences-rust.py avec cargo-about ; la même liste est installée dans le dossier de l'application, sous le
     nom licences/licences-rust.txt).
   · Bloc replié : le texte (plusieurs dizaines de Ko) n'est mis dans la page qu'à la première ouverture.
   =====================================================================
   Couche : socle (coeur/). Emploie construction.js ; employé par les Réglages.
   Données : aucune ; les textes viennent de la construction.
   Accroches : aucune. */
import { AppliBureau } from "./appli-bureau.js";
import { CONSTRUCTION } from "./construction.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { $ } from "./page.js";

/** Les licences des composants : brancher(details) remplit leurs textes complets dans Réglages › À propos. */
const Licences = {
  PAGE: CONSTRUCTION.licences,
  /** Branche le bouton qui ouvre les licences. @param {?HTMLDetailsElement} dialogue */
  brancher(dialogue) {
    if (!dialogue) return;
    dialogue.addEventListener("toggle", () => {
      if (dialogue.open && !dialogue.dataset.rempli) this.remplir(dialogue);
    });
  },
  /** Remplit la fenêtre des licences. @param {HTMLDetailsElement} dialogue */
  async remplir(dialogue) {
    dialogue.dataset.rempli = "1";
    const pre = /** @type {HTMLElement} */ ($("pre", dialogue)); // la fenêtre des licences a toujours son <pre>
    pre.textContent = this.PAGE || "Textes des licences : fichier LICENSE et dossier vendor/ du code source de Glacis.";
    if (!AppliBureau.actif) return;
    try {
      pre.textContent += "\n\n" + (await AppliBureau.appeler("licences_rust"));
    } catch (e) {
      JournalErreurs.rattrapee(e, "licences des bibliothèques de l'application");
      pre.textContent +=
        "\n\nLicences de Tauri et des bibliothèques Rust de l'application : fichier « licences/licences-rust.txt » du dossier d'installation.";
    }
  },
};

export { Licences };

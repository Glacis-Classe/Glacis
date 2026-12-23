/* Télécharger un fichier fabriqué dans la page (classeur Excel, document Word, PDF, image, tableau .csv, texte).
   Le navigateur ne sait télécharger qu'une adresse : on en donne une au fichier, on clique un lien posé dans la page le
   temps du clic (Firefox ignore un lien resté hors de la page), puis l'adresse est rendue pour libérer la mémoire.
   Couche : cœur (coeur/). Emploie page.js (el).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : la même suite de gestes était écrite dans une douzaine de modules, avec des délais différents. */
import { el } from "./page.js";

/** le temps laissé au navigateur pour commencer le téléchargement, avant de rendre l'adresse (ms) */
const DELAI_AVANT_DE_RENDRE_L_ADRESSE = 5000;

/** Propose un fichier au téléchargement sous ce nom. @param {Blob} fichier @param {string} nom */
function telechargerFichier(fichier, nom) {
  const adresse = URL.createObjectURL(fichier),
    lien = el("a", { href: adresse, download: nom });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(adresse), DELAI_AVANT_DE_RENDRE_L_ADRESSE);
}

export { telechargerFichier };

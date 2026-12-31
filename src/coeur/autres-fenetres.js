/* Les autres fenêtres de Glacis ouvertes sur cet ordinateur (deux onglets, deux fenêtres du navigateur). L'application n'en ouvre qu'une.
   Couche : socle (coeur/). Emploie l'édition ; demarrage.js y inscrit la fenêtre ; employé par eleves/effacer-un-eleve.js.
   Données : aucune. Chaque fenêtre garde un verrou partagé du navigateur (Web Locks), rendu dès qu'elle se ferme.
   Accroches : aucune.
   Pourquoi ainsi : ces fenêtres ont le même identifiant de poste, donc le même fichier dans reglages/postes/ : Dossier.autrePoste ne
     les voit pas. Un verrou du navigateur ne reste jamais derrière une fenêtre fermée, même par une coupure de courant. */
import { DEMO, PREFIXE_DES_CLES } from "./edition.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** Le nom du verrou que toutes les fenêtres partagent. */
const VERROU_DES_FENETRES = PREFIXE_DES_CLES + "-fenetre";

/** Inscrit cette fenêtre jusqu'à sa fermeture. La classe de démonstration n'a pas les données de la classe : elle ne compte pas. */
function inscrireCetteFenetre() {
  if (DEMO) return;
  navigator.locks
    ?.request(VERROU_DES_FENETRES, { mode: "shared" }, () => new Promise(() => {}))
    .catch(erreur => JournalErreurs.rattrapee(erreur, "fenêtres : inscription"));
}
/** Vrai si Glacis est ouvert dans une autre fenêtre de cet ordinateur ; faux aussi quand le navigateur ne sait pas le dire.
 *  @returns {Promise<boolean>} */
async function autreFenetreOuverte() {
  try {
    const { held = [] } = (await navigator.locks?.query()) ?? {};
    return held.filter(({ name }) => name === VERROU_DES_FENETRES).length > 1;
  } catch (erreur) {
    JournalErreurs.rattrapee(erreur, "fenêtres : compte");
    return false;
  }
}

export { inscrireCetteFenetre, autreFenetreOuverte };

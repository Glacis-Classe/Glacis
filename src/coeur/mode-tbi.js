/* =====================================================================
   MODE TBI / ENI — pour un poste relié à un tableau blanc interactif ou à un écran numérique interactif
   (réglage de CE poste, comme le mode léger ; demande du 17 novembre 2026).
   · Le choix est gardé dans ce navigateur seulement : le PC de classe relié au TBI l'active, l'ordinateur de la
     maison qui partage le même dossier ne le voit pas.
   · Il n'apporte que des outils : écrire au stylet ou au doigt dans les Tableaux (tableaux/encre-tableaux.js) et
     écrire par-dessus les autres écrans (tableaux/surcouche.js). Sans lui, ces outils n'existent pas ; l'encre déjà
     écrite dans un tableau reste visible partout, comme ses autres éléments.
   · Un changement est annoncé par l'accroche « tbi:change » (true ou false).
   =====================================================================
   Couche : socle (coeur/). Emploie les accroches ; employé par les Réglages, les tableaux et la surcouche d'écriture.
   Données : clé du navigateur MC + « -tbi » (ce poste seulement).
   Accroches : annonce « tbi:change ». */
import { MC } from "./edition.js";
import { Crochets } from "./crochets.js";
import { JournalErreurs } from "./journal-erreurs.js";

/** Le mode TBI / ENI de ce poste (écriture dans les tableaux, surcouche) : actif, tactile (écran tactile détecté), regler. */
const ModeTBI = {
  cle: MC + "-tbi",
  /* écran tactile : le navigateur dit qu'il a au moins un point de contact (le TBI ou l'ENI branché en USB) */
  tactile() {
    return (navigator.maxTouchPoints || 0) > 0;
  },
  /** Dit si le mode TBI est allumé. */
  actif() {
    try {
      return localStorage.getItem(this.cle) === "1";
    } catch {
      return false;
    }
  },
  /** Allume ou éteint le mode TBI. */
  regler(actif) {
    try {
      localStorage.setItem(this.cle, actif ? "1" : "0");
    } catch (e) {
      JournalErreurs.rattrapee(e, "mode TBI : réglage du poste non gardé");
    }
    this.appliquer();
    Crochets.annoncer("tbi:change", this.actif());
  },
  appliquer() {
    document.body.classList.toggle("pageModeTbi", this.actif());
  },
};
ModeTBI.appliquer();

export { ModeTBI };

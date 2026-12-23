/* Les visites guidées, la fin : ranger la bulle, terminer une visite et remettre les écrans comme avant (préférences,
   Préparer, Tableau, Géométrie, élèves, cantine, fenêtres). Partie de l'objet Tour (declarerPartie).
   Couche : haut (accompagnement/). Emploie visites-guidees.js (Tour.declarerPartie) et les écrans qu'il remet en état.
   Données : rétablit des préférences et des états d'écran lus au lancement de la visite (origine) ; n'écrit aucun fichier du dossier.
   Accroches : aucune.
   Pourquoi ainsi : sorti de visites-guidees.js pour tenir sous 400 lignes de code ; le moteur appelle ces membres par this (aucun import en retour). */

import { Tour } from "./visites-guidees.js";
import { Applis } from "../applis/applis.js";
import { Dialogue } from "../coeur/dialogues.js";
import { PREFIXE_DES_CLES } from "../coeur/edition.js";
import { $, elementExige } from "../coeur/page.js";
import { cleDuPanneau } from "../coeur/panneaux-identifiants.js";
import { Panneaux } from "../coeur/panneaux.js";
import { afficherVue } from "../coeur/vues.js";
import { Cantine } from "../eleves/cantine.js";
import { afficherOngletEleves, choisirOngletEleves } from "../eleves/panneau-eleves.js";
import { Rappels } from "../entete/rappels.js";
import { Apercu } from "../journee/deroule.js";
import { Widgets } from "../journee/widgets.js";
import { Preparer } from "../preparer/preparer.js";
import { Resultats } from "../resultats/resultats.js";
import { Fluence } from "../tableaux/fluence.js";
import { Geometrie } from "../tableaux/geometrie.js";
import { Tableau } from "../tableaux/tableaux.js";

/** @typedef {import("./visites-guidees.js").EtatAvantLaVisite} EtatAvantLaVisite */
/** Les membres que cette partie ajoute au Tour : ranger la bulle, terminer la visite, remettre les écrans comme avant.
 *  @typedef {{ranger: () => void, fin: (revenir?: boolean) => void,
 *    retablirOrigine: (origine: EtatAvantLaVisite, revenir: boolean) => void,
 *    retablirEcrans: (origine: EtatAvantLaVisite) => void}} MembresDeLaFin */

/* ferme ce que le tutoriel a ouvert : « Modifier l'accueil », la fenêtre de fluence, Explorer */
/** @param {EtatAvantLaVisite} origine */
function fermerCeQueLeTutorielAOuvert(origine) {
  if (!origine.ecrans.accueil && Widgets.edition) Widgets.modifier(false);
  if (!origine.ecrans.fluence && Fluence.actif) Fluence.basculer();
  if (!origine.ecrans.explorer && Applis.ouvert) Applis.fermer();
}

Tour.declarerPartie(
  /** @satisfies {MembresDeLaFin & ThisType<import("./visites-guidees.js").MembresDuTour>} */ ({
    /* une étape peut ouvrir une boîte de dialogue ou un menu pour les MONTRER : ils sont refermés sans rien
     enregistrer (comme « Annuler ») au changement d'étape et à la fin ; l'étape suivante les rouvre si besoin */
    ranger() {
      if (document.querySelector(".fondDeDialogue")) Dialogue.fermer?.(null);
      try {
        document.querySelectorAll(":popover-open").forEach(fenetre => fenetre.hidePopover());
      } catch {
        // fenêtres flottantes non gérées par ce navigateur : rien à fermer
      }
    },
    /** Termine la visite et remet l'écran comme avant. */
    fin(revenir = true) {
      this.actif = false;
      this.jeton = (this.jeton || 0) + 1;
      clearTimeout(this._minuterieDuClic);
      clearInterval(this._essai);
      this.ranger();
      ["tourFond", "tourTrou", "tourBulle", "tourMain"].forEach(id => $("#" + id)?.remove());
      if (this.origine) {
        const origine = this.origine;
        this.origine = null;
        this.retablirOrigine(origine, revenir);
        return;
      }
      document.querySelectorAll(".panel[id]").forEach(panneau => {
        if (!this.panneaux0?.has(panneau.id) && cleDuPanneau(panneau) !== "visites")
          Panneaux.fermer(cleDuPanneau(panneau));
      });
      if (Tableau.dessin !== this.dessin0) {
        if ($("#tbDes")) elementExige("#tbDes").click();
        else Tableau.retablir({ dessin: this.dessin0 });
      } // visite quittée en cours : le dessin revient comme avant
      if (this.typeTab) Tableau.regler(etat => (etat.type = /** @type {string} */ (this.typeTab)));
      afficherVue("journee");
      if (revenir && this.retour) setTimeout(this.retour, 200);
    },
    /* fin, 1 : l'écran remis comme au lancement : fenêtres, préférences, tableaux, écrans, vue, élèves et cantine */
    retablirOrigine(origine, revenir) {
      document.querySelectorAll(".panel[id]").forEach(panneau => {
        if (!origine.panneaux.has(panneau.id)) Panneaux.fermer(cleDuPanneau(panneau));
      });
      this.retablirPreferences(origine.prefs);
      Preparer.retablir(origine.prep);
      Tableau.retablir(origine.tabEtat);
      Geometrie.retablir(origine.geometrie);
      this.retablirEcrans(origine);
      afficherVue(origine.vue);
      fermerCeQueLeTutorielAOuvert(origine);
      choisirOngletEleves(origine.eleves);
      Cantine.retablir({ onglet: origine.cantine });
      if ($("#panneau-tirage")) afficherOngletEleves();
      if ($("#panneau-cantine")) Cantine.rendre();
      if (origine.vue === "tab") Tableau.afficherDock(origine.dock);
      this.detaille = false;
      if (revenir && this.retour) this.retour();
      else if (revenir && origine.focus?.isConnected) origine.focus.focus({ preventScroll: true });
    },
    /* fin, 2 : Résultats, Rappels, rubrique des Réglages et aperçu d'un autre jour, comme avant le tutoriel */
    retablirEcrans(origine) {
      Resultats.choisirVue(origine.ecrans.resultats);
      Rappels.poserOnglet(origine.ecrans.rappels);
      Rappels.editer(origine.ecrans.edition);
      try {
        sessionStorage.setItem(PREFIXE_DES_CLES + "-rg-rubrique", origine.ecrans.rubrique ?? "");
      } catch {
        // stockage de session inaccessible : la rubrique n'est pas remise
      }
      if ($("#panneau-rappels")) Rappels.rendre(true);
      /* aperçu d'un autre jour ouvert par le tutoriel : refermé (ou remis sur le jour d'avant) */
      if (!origine.ecrans.apercu && Apercu.date) Apercu.fermer();
      else if (origine.ecrans.apercu && +(/** @type {Date} */ (Apercu.date)) !== +origine.ecrans.apercu.date) {
        Apercu.ouvrir(origine.ecrans.apercu.date);
        Apercu.aller(origine.ecrans.apercu.i);
      }
    },
  })
);

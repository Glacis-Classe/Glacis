/* Les gestes de la fenêtre « Modifier une journée » (partie d'EditeurPlan, cahier-journal.js) : les champs de chaque ligne,
   retirer, monter ou descendre une activité, la glisser ; ajouter une activité, annuler, enregistrer, revenir à l'emploi
   du temps type, importer un cahier journal Word (copié dans le dossier « cahier-journal »).
   Couche : fonctions (journee/). Partie d'EditeurPlan (cahier-journal.js), ajoutée par EditeurPlan.declarerPartie ;
     emploie le cahier journal (CahierJournal), les listes de créneaux (glisser-creneaux.js), l'activité en cours gardée
     (suivi-activite-en-cours.js), le modèle (edt-modele.js) et le socle.
   Données : écrit les imports du cahier journal par EdtDonnees.enregistrerCj ; copie le fichier importé dans le
     sous-dossier « cahier-journal » du dossier de la classe.
   Accroches : aucune.
   Pourquoi ainsi : les gestes de la fenêtre forment un tout ; à part, ils gardent cahier-journal.js sous les 400 lignes
     de code (décembre 2026). Ils emploient les membres d'EditeurPlan (lignes, date, rendre, charger, enregistrer) par this,
     comme avant. */
import { Dialogue } from "../coeur/dialogues.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { CahierJournal, EditeurPlan } from "./cahier-journal.js";
import { devinerType } from "./edt-modele.js";
import { Creneaux, GlisserC } from "./glisser-creneaux.js";
import { changerLaMatiere } from "./pictogramme-du-creneau.js";
import { memoriserActivite } from "./suivi-activite-en-cours.js";

/** Un élément de la fenêtre : il y est toujours (EditeurPlan.html le dessine). @param {string} selecteur
 *  @param {ParentNode} racine @returns {ElementDePage} */
const elementDeLaFenetre = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));

/** Écrit un champ d'une activité. Un titre donne la matière, sauf si elle a été choisie à la main.
 *  @param {import("./edt-modele.js").CreneauDuPlan} activite @param {string} champ @param {string} valeur */
function ecrireLeChamp(activite, champ, valeur) {
  if (champ === "type") changerLaMatiere(activite, { type: valeur, modifType: true });
  else if (champ === "titre")
    changerLaMatiere(activite, activite.modifType ? { titre: valeur } : { titre: valeur, type: devinerType(valeur) });
  else if (champ === "niveau" && !valeur) delete activite.niveau;
  else /** @type {Record<string, unknown>} */ (activite)[champ] = valeur;
}

/** Les gestes de la fenêtre « Modifier une journée » (membres d'EditeurPlan). */
const GESTES_DE_L_EDITEUR = {
  /** Chaque ligne : ses champs, retirer, monter ou descendre d'un créneau ; glisser une ligne.
   *  @this {typeof EditeurPlan} @param {HTMLElement} zone le corps de la fenêtre */
  brancherLignes(zone) {
    zone.querySelectorAll(/** @type {"div"} */ (".ligneCreneauEditeur")).forEach(ligne => {
      const i = Number(ligne.dataset.indice);
      ligne.querySelectorAll(/** @type {"input"} */ ("[data-champ]")).forEach(saisie =>
        saisie.addEventListener("change", () => {
          ecrireLeChamp(this.lignes[i], /** @type {string} */ (saisie.dataset.champ), saisie.value);
          if (saisie.dataset.champ === "type") this.rendre();
          if (saisie.dataset.champ === "titre")
            elementDeLaFenetre("[data-champ=type]", ligne).value = this.lignes[i].type ?? "";
        })
      );
      elementDeLaFenetre("[data-retirer]", ligne).onclick = () => {
        this.lignes.splice(i, 1);
        this.rendre();
      };
      ligne.querySelectorAll(/** @type {"button"} */ ("[data-deplacement]")).forEach(
        element =>
          (element.onclick = () => {
            const nouveauPlan = Creneaux.cran(structuredClone(this.lignes), i, Number(element.dataset.deplacement));
            if (nouveauPlan) {
              this.lignes = nouveauPlan;
              this.rendre();
            }
          })
      );
    });
    GlisserC.brancher(elementDeLaFenetre(".listeCreneauxEditeur", zone), {
      lire: () => this.lignes,
      /** Enregistre le plan modifié. */
      ecrire: (/** @type {import("./edt-modele.js").CreneauDuPlan[]} */ nouveauPlan, /** @type {string} */ message) => {
        this.lignes = nouveauPlan;
        this.rendre();
        toast(message);
      },
    });
  },
  /** Ajouter une activité, annuler, enregistrer, revenir à l'emploi du temps type, importer un cahier journal Word.
   *  @this {typeof EditeurPlan} @param {HTMLElement} zone le corps de la fenêtre */
  brancherBoutons(zone) {
    // « Ajouter » : la nouvelle ligne commence quand la dernière finit (8 h 30 s'il n'y en a pas), pour 30 minutes
    elementDeLaFenetre("#boutonAjouterActivite", zone).onclick = () => {
      const derniere = this.lignes[this.lignes.length - 1];
      const debut = derniere ? derniere.fin : "08:30";
      this.lignes.push({
        debut,
        fin: heureVers(minutesDepuisMinuit(debut) + 30),
        titre: "",
        type: "rituel",
        detail: "",
      });
      this.rendre();
      zone.querySelector(/** @type {"input"} */ (".ligneCreneauEditeur:last-child [data-champ=titre]"))?.focus();
    };
    // Annuler ferme le panneau sans rien changer ; Enregistrer écrit le plan du jour
    elementDeLaFenetre("#boutonAnnulerJournee", zone).onclick = () => Panneaux.fermer("plan");
    elementDeLaFenetre("#boutonEnregistrerJournee", zone).onclick = () => this.enregistrer();
    // « Revenir au type » : efface les changements de ce jour, après confirmation
    $("#boutonEmploiDuTempsType", zone)?.addEventListener("click", async () => {
      const [question, valider] = ModeRemplacant.actif()
        ? ["Effacer vos changements de ce jour et revenir au programme de l'enseignant ?", "Revenir au programme"]
        : ["Effacer les modifications de ce jour et revenir à l'emploi du temps type ?", "Revenir au type"];
      if (!(await Dialogue.confirmer(question, { ok: valider }))) return;
      CahierJournal.effacerJour(this.date);
      this.charger();
      this.rendre();
    });
    const champFichier = /** @type {?HTMLInputElement} */ ($("#champFichierCahierJournal", zone));
    if (!champFichier) return; // un remplaçant n'importe pas de cahier journal
    elementDeLaFenetre("#boutonImporterCahierJournal", zone).onclick = () => {
      if (!EnLigne.reservee("cahier-journal")) champFichier.click();
    };
    champFichier.onchange = async () => {
      const fichier = champFichier.files?.[0];
      if (!fichier) return;
      memoriserActivite();
      await CahierJournal.importerEtRanger(fichier);
      this.charger();
      this.rendre();
    };
  },
};

EditeurPlan.declarerPartie(GESTES_DE_L_EDITEUR);

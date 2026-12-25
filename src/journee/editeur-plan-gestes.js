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
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $ } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { heureVers, minutesDepuisMinuit } from "../coeur/temps.js";
import { CahierJournal, EditeurPlan } from "./cahier-journal.js";
import { devinerType, EdtDonnees, typesActivites } from "./edt-modele.js";
import { Creneaux, GlisserC } from "./glisser-creneaux.js";
import { memoriserActivite } from "./suivi-activite-en-cours.js";

/** Un élément de la fenêtre : il y est toujours (EditeurPlan.html le dessine). @param {string} selecteur
 *  @param {ParentNode} racine @returns {ElementDePage} */
const elementDeLaFenetre = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));

/** Les gestes de la fenêtre « Modifier une journée » (membres d'EditeurPlan). */
const GESTES_DE_L_EDITEUR = {
  /** Chaque ligne : ses champs, retirer, monter ou descendre d'un créneau ; glisser une ligne.
   *  @this {typeof EditeurPlan} @param {HTMLElement} zone le corps de la fenêtre */
  brancherLignes(zone) {
    zone.querySelectorAll(/** @type {"div"} */ (".ligneCreneauEditeur")).forEach(ligne => {
      const i = Number(ligne.dataset.indice);
      ligne.querySelectorAll(/** @type {"input"} */ ("[data-champ]")).forEach(saisie =>
        saisie.addEventListener("change", () => {
          const champ = /** @type {string} */ (saisie.dataset.champ);
          /** @type {Record<string, unknown>} */ (this.lignes[i])[champ] = saisie.value;
          if (champ === "niveau" && !saisie.value) delete this.lignes[i].niveau;
          if (champ === "type") {
            this.lignes[i].icone = typesActivites()[saisie.value].icone;
            this.rendre();
          }
          if (champ === "titre" && !this.lignes[i].modifType) {
            const devine = devinerType(saisie.value);
            this.lignes[i].type = devine.type;
            this.lignes[i].icone = devine.icone;
            elementDeLaFenetre("[data-champ=type]", ligne).value = devine.type;
          }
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
        icone: "etoile",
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
      // import réussi et dossier connecté : le fichier est aussi copié dans « cahier-journal »
      if ((await CahierJournal.importerFichier(fichier, fichier.name)) && Store.dir) {
        try {
          const poignee = await (
            await Store.sousDossier(["cahier-journal"], true)
          ).getFileHandle(fichier.name, { create: true });
          const ecriture = await poignee.createWritable();
          await ecriture.write(fichier);
          await ecriture.close();
          const copie = structuredClone(Store.get("cj"));
          // copie notée comme déjà lue, à une date un peu dans le futur : le scan du dossier ne la réimportera pas
          copie.imports = { ...(copie.imports || {}), [fichier.name]: Date.now() + 5000 };
          EdtDonnees.enregistrerCj(copie);
        } catch (erreur) {
          JournalErreurs.rattrapee(erreur, "cahier journal : copie de " + fichier.name + " dans le dossier");
        }
      }
      this.charger();
      this.rendre();
    };
  },
};

EditeurPlan.declarerPartie(GESTES_DE_L_EDITEUR);

/* =====================================================================
   RÉINITIALISATION (fonction cachée de maintenance, pour une copie de démonstration ou de test)
   · déclenchement : 7 clics rapides sur la ligne « Version … » des Réglages
   · protections : Réglages déjà sous code ; le code est redemandé ; il faut taper RÉINITIALISER ;
     si le dossier est effacé, une sauvegarde complète est faite juste avant
   =====================================================================
   Couche : haut (demarrage/). Emploie le stockage, les sauvegardes, les dialogues et le code ; personne ne l'emploie.
   Données : efface les clés du navigateur PREFIXE_DES_CLES + …, la base IndexedDB et, sur demande, le dossier de la classe (après une sauvegarde).
   Accroches : aucune. */
import { Code } from "../coeur/code-protection.js";
import { Dialogue } from "../coeur/dialogues.js";
import { DOSSIER_NOM, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc } from "../coeur/page.js";
import { Sauvegarde } from "../coeur/sauvegardes.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";

/** La réinitialisation cachée (Réglages, protégée par le code) : effacer le poste ou le dossier, après une sauvegarde. */
const Reinit = {
  /** Les heures (ms) des derniers clics sur la ligne « Version ». @type {number[]} */
  clics: [],
  /** Demande le code, puis ce qu'il faut effacer (ce navigateur, ou le navigateur et le dossier) et le mot «
   *  RÉINITIALISER », avant d'effacer. */
  async lancer() {
    if (Code.defini()) {
      Code.retablir({ ouvert: false });
      if (!(await Code.exiger("Réinitialisation : code de protection"))) return;
    }
    const dossier = !!Store.dir;
    const aideDuDossierHtml = dossier
      ? "Efface aussi les réglages, le calendrier, l'appel, le cahier journal et les rapports du dossier. " +
        "Une sauvegarde complète est faite juste avant (Réglages › Restaurer). Les documents et les sauvegardes sont gardés."
      : "Aucun dossier connecté dans ce navigateur.";
    const portee = await Dialogue.ouvrir(
      `<h3>⚠ Réinitialiser Glacis</h3>
      <p class="small">Fonction de maintenance, pour remettre à zéro une copie de démonstration ou de test.</p>
      <label class="caseACocher reinitialisationOption"><input type="radio" name="rsP" value="nav" checked> <span><b>Ce navigateur seulement</b><br>` +
        `<span class="small">Efface les données gardées dans ce navigateur et oublie le dossier. ` +
        `Les fichiers du dossier « ${DOSSIER_NOM} » (Nuage, clé USB…) ne sont pas touchés.</span></span></label>
      <label class="caseACocher reinitialisationOption${dossier ? "" : " off"}"><input type="radio" name="rsP" value="tout"${dossier ? "" : " disabled"}> ` +
        `<span><b>Ce navigateur et le dossier « ${esc(Dossier.nom || "Glacis")} »</b><br><span class="small">${aideDuDossierHtml}</span></span></label>
      <p>Pour confirmer, tapez <b>RÉINITIALISER</b> :</p><input type="text" id="champMotReinitialisation" autocomplete="off" spellcheck="false">
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale danger" data-ok disabled>Tout effacer</button></div>`,
      /** @param {HTMLElement} dialogue @param {(valeur: ?string) => void} fermer */
      (dialogue, fermer) => {
        const champ = /** @type {ElementDePage} */ ($("#champMotReinitialisation", dialogue)),
          boutonEffacer = /** @type {HTMLButtonElement} */ ($("[data-ok]", dialogue)),
          motJuste = () => texteDeRecherche(champ.value ?? "") === "reinitialiser";
        champ.addEventListener("input", () => (boutonEffacer.disabled = !motJuste()));
        champ.addEventListener("keydown", evenement => {
          evenement.stopPropagation();
          if (evenement.key === "Enter" && motJuste()) boutonEffacer.click();
        });
        setTimeout(() => champ.focus(), 30);
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        boutonEffacer.onclick = () =>
          fermer(/** @type {HTMLInputElement} */ (dialogue.querySelector("[name=rsP]:checked")).value);
      }
    );
    if (!portee) return;
    await this.effacer(portee === "tout");
  },
  /** Efface tout : sauvegarde du dossier d'abord (si elle échoue, rien n'est effacé), puis le dossier, les réglages
   *  du navigateur et sa base ; la page est rechargée. */
  async effacer(/** @type {boolean} */ dossier) {
    toast("Réinitialisation en cours…", "", 20000);
    if (dossier && Store.dir) {
      if (
        !(await Sauvegarde.faire(
          "avant-reinitialisation_" +
            texteDeLaDate(maintenant()) +
            "_" +
            String(maintenant().getHours()).padStart(2, "0") +
            "h" +
            String(maintenant().getMinutes()).padStart(2, "0")
        ))
      ) {
        return toast("La sauvegarde a échoué : rien n'a été effacé.", "warn", 9000);
      }
    }
    /* plus aucune écriture à partir d'ici */
    Store.geler();
    clearInterval(/** @type {import("../coeur/stockage.js").VerrouDuPoste} */ (Dossier)._minuterieVerrou);
    if (dossier && Store.dir) {
      for (const sousDossier of ["reglages", "calendrier", "cahier-journal", "suivi", "rapports"]) {
        try {
          await Store.dir.removeEntry(sousDossier, { recursive: true });
        } catch (e) {
          console.warn(sousDossier, e);
          JournalErreurs.rattrapee(e, "réinitialisation : suppression d'un sous-dossier");
        }
      }
    }
    try {
      for (const cle of Object.keys(localStorage))
        if (cle.startsWith(PREFIXE_DES_CLES + "")) localStorage.removeItem(cle);
    } catch {
      // stockage inaccessible : rien à effacer
    }
    try {
      sessionStorage.clear();
    } catch {
      // stockage de session inaccessible : rien à vider
    }
    try {
      if (dossier) {
        const base = await DossierRetenu.ouvrir();
        await new Promise(finir => {
          const transaction = base.transaction("kv", "readwrite"),
            rangement = transaction.objectStore("kv");
          rangement.openCursor().onsuccess = evenement => {
            const curseur = /** @type {IDBRequest} */ (evenement.target).result;
            if (!curseur) return;
            if (curseur.key !== "dossier") curseur.delete();
            curseur.continue();
          };
          transaction.oncomplete = finir;
          transaction.onerror = finir;
        });
      } else {
        DossierRetenu.base?.close();
        await new Promise(finir => {
          const demande = indexedDB.deleteDatabase(PREFIXE_DES_CLES + "");
          demande.onsuccess = demande.onerror = demande.onblocked = finir;
        });
      }
    } catch (e) {
      console.warn(e);
      JournalErreurs.rattrapee(e, "réinitialisation");
    }
    setTimeout(() => location.reload(), 400);
  },
};
document.addEventListener("click", evenement => {
  const ligneVersion = evenement.target?.closest?.("#panneau-reglages p.small");
  if (!ligneVersion || !/^Version /.test(ligneVersion.textContent.trim())) return;
  const instant = Date.now();
  Reinit.clics = [...Reinit.clics.filter(clic => instant - clic < 3000), instant];
  if (Reinit.clics.length >= 7) {
    Reinit.clics = [];
    Reinit.lancer();
  }
});

export { Reinit };

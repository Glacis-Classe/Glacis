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
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { DOSSIER_NOM, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { quelquesChemins } from "../coeur/pannes-du-dossier.js";
import { DossierRetenu } from "../coeur/stockage-navigateur.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { effacerLeDossier, sauvegarderAvantDEffacer } from "./dossier-a-effacer.js";

const REINITIALISATION = declarerEcranProtege("Réinitialisation : code de protection", { seulementUnGeste: true });

/** Sauvegarde le dossier avant de l'effacer ; faux, et dit pourquoi, s'il manquerait un fichier à la sauvegarde. */
async function toutEstSauvegarde() {
  const manquants = await sauvegarderAvantDEffacer().catch(erreur => {
    JournalErreurs.rattrapee(erreur, "réinitialisation : sauvegarde à relire");
    return null;
  });
  if (!manquants) toast("La sauvegarde a échoué : rien n'a été effacé.", "warn", 9000);
  else if (manquants.length)
    toast(
      `Rien n'a été effacé : la sauvegarde ne peut pas garder ${quelquesChemins(manquants)}. Rangez ailleurs ce que vous voulez garder, supprimez le reste, puis recommencez.`,
      "warn",
      15000
    );
  return manquants?.length === 0;
}

/** Les dossiers que l'ordinateur a refusé d'effacer. @param {string[]} restes */
const direCeQuiReste = restes =>
  DialogueProtege.confirmer(
    html`Tout est effacé, sauf : <b>${restes.join(", ")}</b>.<br><span class="small">Un fichier y est sans doute ouvert dans un
      autre logiciel (Excel, Word…). Fermez-le, puis recommencez la réinitialisation.</span>`,
    { ok: "Compris" }
  );

/** La réinitialisation cachée (Réglages, protégée par le code) : effacer le poste ou le dossier, après une sauvegarde. */
const Reinit = {
  /** Les heures (ms) des derniers clics sur la ligne « Version ». @type {number[]} */
  clics: [],
  /** Demande le code, puis ce qu'il faut effacer (ce navigateur, ou le navigateur et le dossier) et le mot «
   *  RÉINITIALISER », avant d'effacer. */
  async lancer() {
    if (!(await Code.exiger(REINITIALISATION, { redemander: true }))) return;
    const dossier = !!Store.dir;
    const aideDuDossierHtml = dossier
      ? "Efface aussi les données de la classe : réglages, élèves, calendrier, appel, cahier journal, rapports, résultats, " +
        "fiches de préparation, fiches de l'Atelier, et ce que les applis ont gardé. Une sauvegarde complète est faite juste avant " +
        "(Réglages › Dossier et sauvegardes). Les documents, les thèmes, les applis et les sauvegardes restent."
      : "Aucun dossier connecté dans ce navigateur.";
    const portee = await DialogueProtege.ouvrir(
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
    const leDossierAussi = dossier && !!Store.dir;
    if (leDossierAussi && !(await toutEstSauvegarde())) return;
    /* plus aucune écriture à partir d'ici */
    Store.geler();
    const restes = leDossierAussi ? await effacerLeDossier() : [];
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
    if (restes.length) await direCeQuiReste(restes);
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

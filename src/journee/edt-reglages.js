/* L'emploi du temps : la section « Fichier Excel » des Réglages (Réglages › Emploi du temps).
   Glacis est la seule référence (décision D1) : la section dit d'où vient l'emploi du temps (dernier import, dernier
   export), garde les lignes à vérifier du dernier import et propose Importer depuis Excel…, Exporter vers Excel,
   Télécharger une copie (edt-excel.js). Préparer › Emploi du temps a ses propres boutons Importer et Exporter (boutons).
   Options désactivées par défaut : semaines A et B (edt.alternance = {actif, debut}, journee/edt-modele.js,
   semaineAB) ; annonce de la fin d'une activité (prefs.transition = {actif, minutes, son}, journee/rendu.js, finProche) ;
   délai avant de proposer la validation de l'activité en cours (prefs.transition.delai, 5 min par défaut,
   journee/rendu.js, aValider).
   Couche : fonctions (journee/). Emploie Excel (edt-excel.js), le modèle (EdtDonnees, semaineAB), l'écran de la journée
     (rendu.js : TRANSITION_DEFAUT, delaiValidation, oublierDessinJournee), le calendrier et le socle.
   Données : écrit la section « transition » des préférences (par Prefs) ; l'alternance A/B par EdtDonnees.ecrireEdt.
   Accroches : écoute « edt:change » (la section se redessine si les Réglages sont ouverts). */
import { Calendrier } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant } from "../coeur/temps.js";
import { EMPLOI_DU_TEMPS } from "./code-emploi-du-temps.js";
import { EDT_XLSX } from "./edt-excel-lecture.js";
import { EdtXlsx } from "./edt-excel.js";
import { EdtDonnees, semaineAB } from "./edt-modele.js";
import { delaiValidation, TRANSITION_DEFAUT } from "./progression-activite.js";
import { oublierDessinJournee } from "./rendu.js";

/** La fin d'activité annoncée (préférences « transition ») : allumée, combien de minutes avant, avec un son doux, et le
 *  délai avant de proposer la validation (minutes).
 *  @typedef {{actif: boolean, minutes: number, son: boolean, delai: number}} ReglageDeTransition */
/** @typedef {import("./edt-modele.js").AlternanceAB} AlternanceAB */
/** @typedef {import("./edt-modele.js").EmploiDuTemps} EmploiDuTemps */

/** d'où vient l'emploi du temps : le dernier import, ou le fichier Excel autrefois relu tout seul
 * @param {EmploiDuTemps["importe"]} imp le dernier import @param {EmploiDuTemps} e
 *  l'emploi du temps */
function origineHtml(imp, e) {
  if (imp)
    return html`<p class="small">Dernier import : ${EdtXlsx.quand(imp.quand)}, « ${imp.fichier || EDT_XLSX} » (${imp.format === "grille" ? "grille" : "modèle de Glacis"}).</p>`;
  if (e.source !== "xlsx") return "";
  const dateDeLecture = e.lu && html` (lu ${EdtXlsx.quand(e.lu)})`;
  return html`<p class="small">Emploi du temps venu du fichier Excel${dateDeLecture}. Le fichier n'est plus relu tout seul : \
importez-le pour prendre ses changements.</p>`;
}

/** les lignes à vérifier du dernier fichier importé (12 au plus)
 * @param {import("./edt-excel.js").AlerteDeLecture[]} alertes */
function alertesHtml(alertes) {
  if (!alertes.length) return "";
  const lignes = alertes
    .slice(0, 12)
    .map(
      anomalie => html`<li>${anomalie.feuille}${anomalie.n ? `, ligne ${anomalie.n}` : ""} : ${anomalie.message}</li>`
    );
  return html`<div class="reglagesAlerte"><b>${alertes.length} ligne${alertes.length > 1 ? "s" : ""} à vérifier dans le dernier fichier importé :</b><ul>${lignes}</ul></div>`;
}

/** où va l'export : le fichier du dossier (avec sa date), ou un téléchargement sans dossier relié
 * @param {?File} fichier */
function exportHtml(fichier) {
  if (!Store.dir) return "Sans dossier relié, l'export est téléchargé.";
  const modifie = fichier?.size ? ` (modifié ${EdtXlsx.quand(fichier.lastModified)})` : "";
  return `Export : Glacis/reglages/${EDT_XLSX}${modifie}.`;
}

/** semaines A et B allumées : la date de la première semaine A et la semaine en cours
 * @param {AlternanceAB} alternance @param {?string} auj la semaine en cours (A ou B), rien sans alternance */
function semainesABHtml(alternance, auj) {
  if (!alternance.actif) return "";
  const cetteSemaine = auj && html` ; cette semaine : <b>semaine ${auj}</b>`;
  return html` Première semaine A : <input type="date" id="debutAlternanceSemaines" value="${alternance.debut || Calendrier.data().debut || ""}"> ; \
on compte les semaines de classe, les vacances ne comptent pas${cetteSemaine}. Dans Préparer › Emploi du temps, \
le panneau d'une activité propose « Une autre activité en semaine B ».`;
}

/** les choix d'une liste de minutes, la valeur choisie cochée @param {number[]} liste @param {number} choisie */
function optionsDeMinutes(liste, choisie) {
  return liste.map(
    minutes => html`<option value="${minutes}"${choisie === minutes ? html` selected` : ""}>${minutes} min</option>`
  );
}

/** fin d'activité annoncée : combien de minutes avant, et le son doux @param {ReglageDeTransition} transition */
function annonceDeFinHtml(transition) {
  if (!transition.actif) return " avant la fin prévue d'une activité.";
  return html` <select id="minutesAvantFinTransition" aria-label="Minutes avant la fin">${optionsDeMinutes([1, 2, 3, 5, 10], transition.minutes)}</select> avant la fin prévue.
        <label class="reglageSignalSonore"><input type="checkbox" id="signalSonoreTransition"${transition.son ? html` checked` : ""}> Avec un son doux</label>`;
}

/** La section « Fichier Excel » des Réglages (section, brancher) et ses options (semaines A et B, fin d'activité annoncée, délai de validation). */
const EdtReglages = {
  /** Dessine la section de l'emploi du temps dans les réglages.
   *  @param {?HTMLElement} contexte la section @param {function(): void} [relancer] redessine les Réglages */
  async section(contexte, relancer) {
    const e = Store.get("edt"),
      h = await EdtXlsx.handle();
    if (!contexte?.isConnected) return;
    const fichier = h ? await h.getFile().catch(() => null) : null,
      imp = e.importe;
    const dernierExport = e.exporte && html`<p class="small">Dernier export : ${EdtXlsx.quand(e.exporte)}.</p>`;
    contexte.innerHTML = html`<p class="small" style="margin-top:0">L'emploi du temps se modifie dans Glacis (Préparer › Emploi du temps). Le fichier Excel sert à en importer un
        (le modèle de Glacis ou une grille, jours en colonnes) ou à en garder une copie lisible, à partager avec un collègue.</p>
      ${origineHtml(imp, e)}
      ${dernierExport}
      ${alertesHtml(e.alertes || [])}
      <div class="ligne ligneBoutonsClasseurExcel">${this.boutons()}<button class="btn" id="boutonTelechargerClasseurExcel" title="Télécharger le classeur de l'emploi du temps de Glacis">\
${svg("enregistrer")}<span>Télécharger une copie</span></button></div>
      <p class="small">${exportHtml(fichier)}</p>
      ${this.options()}`;
    this.brancher(contexte, relancer);
    this.brancherOptions(contexte, relancer);
    $("#boutonTelechargerClasseurExcel", contexte)?.addEventListener("click", () => EdtXlsx.telecharger());
  },
  /* ---------- options : semaines A et B ; fin d'activité annoncée ---------- */
  options() {
    const alternance = Store.get("edt").alternance || {},
      transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) },
      auj = semaineAB(maintenant());
    return html`<div class="optionsEmploiDuTemps"><label class="caseACocher"><input type="checkbox" id="caseAlternanceSemaines"${alternance.actif ? html` checked` : ""}> Semaines A et B</label>
      <p class="small emploiDuTempsExplication">Une activité peut changer une semaine sur deux (histoire en semaine A, géographie en semaine B…).${semainesABHtml(alternance, auj)}</p>
      <label class="caseACocher"><input type="checkbox" id="caseAnnonceTransition"${transition.actif ? html` checked` : ""}> Annoncer la fin d'une activité</label>
      <p class="small emploiDuTempsExplication">Sur l'Accueil, la barre de temps et la carte « En ce moment » s'allument doucement${annonceDeFinHtml(transition)}</p>
      <label class="reglageValidationTransition">Proposer de valider une activité <select id="delaiValidationTransition" aria-label="Délai avant de proposer la validation">\
${optionsDeMinutes([2, 5, 10, 15], delaiValidation())}</select> après son temps prévu</label>
      <p class="small emploiDuTempsExplication">La journée n'avance que quand vous validez l'activité en cours : « Valider » \
sur la carte « En ce moment », sa case cochée dans la journée ou la touche Page suivante. Passé ce délai, « \
Valider » est mis en avant et l'assistant le propose (Ce que l'assistant peut faire › Valider l'activité en cours).</p></div>`;
  },
  /** Branche les choix de la section (alternance, transition).
   *  @param {HTMLElement} contexte @param {function(): void} [relancer] */
  brancherOptions(contexte, relancer) {
    /** Applique une modification à l'alternance. */
    const alt = async (/** @type {function(AlternanceAB): void} */ action) => {
      const avant = EdtDonnees.avantChangement(),
        e = structuredClone(Store.get("edt"));
      e.alternance = { ...(e.alternance || {}), debut: e.alternance?.debut || Calendrier.data().debut };
      action(e.alternance);
      if (
        !e.alternance.actif &&
        !Object.keys(e.jours || {}).some(j =>
          (e.jours[j] || []).some(
            (/** @type {?import("./edt-modele.js").CreneauDuPlan} */ creneau) => creneau?.enSemaineB
          )
        )
      )
        delete e.alternance;
      EdtDonnees.ecrireEdt(e);
      const gel = await EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
      if (gel.ajd) toast("La journée d'aujourd'hui, déjà commencée, garde son déroulé.", "warn");
      this.section(contexte, relancer);
    };
    $("#caseAlternanceSemaines", contexte)?.addEventListener("change", evenement =>
      alt(alternance => {
        alternance.actif = /** @type {HTMLInputElement} */ (evenement.target).checked;
      })
    );
    $("#debutAlternanceSemaines", contexte)?.addEventListener("change", evenement => {
      if (/** @type {HTMLInputElement} */ (evenement.target).value)
        alt(alternance => {
          alternance.debut = /** @type {HTMLInputElement} */ (evenement.target).value;
        });
    });
    /** Applique une modification à la transition. */
    const reglerTransition = (/** @type {function(ReglageDeTransition): void} */ action) => {
      const transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) };
      action(transition);
      Prefs.ecrire({ transition });
      this.section(contexte, relancer);
    };
    $("#caseAnnonceTransition", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.actif = /** @type {HTMLInputElement} */ (evenement.target).checked;
      })
    );
    $("#minutesAvantFinTransition", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.minutes = +(/** @type {HTMLInputElement} */ (evenement.target).value);
      })
    );
    $("#signalSonoreTransition", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.son = /** @type {HTMLInputElement} */ (evenement.target).checked;
      })
    );
    $("#delaiValidationTransition", contexte)?.addEventListener("change", evenement => {
      reglerTransition(transition => {
        transition.delai = +(/** @type {HTMLInputElement} */ (evenement.target).value);
      });
      oublierDessinJournee();
    });
  },
  /* les deux boutons, aussi en haut de Préparer › Emploi du temps */
  boutons() {
    return html`<button class="btn actionPrincipale" data-edt-imp title="Lire un classeur Excel : aperçu des changements avant de les appliquer">\
${svg("importer")}<span>Importer depuis Excel…</span></button>\
<button class="btn" data-edt-exp title="Écrire l'emploi du temps de Glacis dans un classeur Excel">${svg("exporter")}<span>Exporter vers Excel</span></button>`;
  },
  /** Branche la section sur ses boutons. Ils sont aussi dans Préparer, qui s'ouvre sans code : chacun le demande.
   *  @param {ParentNode} zone @param {function(): void} [relancer] */
  brancher(zone, relancer) {
    zone.querySelectorAll(/** @type {"button"} */ ("[data-edt-imp]")).forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await Code.exiger(EMPLOI_DU_TEMPS))) return;
          if (await EdtXlsx.choisirEtImporter()) relancer?.();
        })
    );
    zone.querySelectorAll(/** @type {"button"} */ ("[data-edt-exp]")).forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await Code.exiger(EMPLOI_DU_TEMPS))) return;
          if (await EdtXlsx.exporter()) relancer?.();
        })
    );
  },
};
Crochets.sur("edt:change", donnees => {
  if (donnees.edt) $("#panneau-reglages .panneauCorps")?._rendre?.();
});

export { EdtReglages };

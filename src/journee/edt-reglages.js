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
import { Crochets } from "../coeur/crochets.js";
import { $, esc } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Calendrier } from "../calendrier/calendrier.js";
import { EdtDonnees, semaineAB } from "./edt-modele.js";
import { EDT_XLSX, EdtXlsx } from "./edt-excel.js";
import { delaiValidation, oublierDessinJournee, TRANSITION_DEFAUT } from "./rendu.js";

/* d'où vient l'emploi du temps : le dernier import, ou le fichier Excel autrefois relu tout seul */
function origineHtml(imp, e) {
  if (imp)
    return `<p class="small">Dernier import : ${esc(EdtXlsx.quand(imp.quand))}, « ${esc(imp.fichier || EDT_XLSX)} » (${imp.format === "grille" ? "grille" : "modèle de Glacis"}).</p>`;
  if (e.source !== "xlsx") return "";
  return (
    `<p class="small">Emploi du temps venu du fichier ` +
    `Excel${e.lu ? ` (lu ${esc(EdtXlsx.quand(e.lu))})` : ""}. Le fichier n'est plus relu tout seul : ` +
    `importez-le pour prendre ses changements.</p>`
  );
}

/* les lignes à vérifier du dernier fichier importé (12 au plus) */
function alertesHtml(alertes) {
  if (!alertes.length) return "";
  return `<div class="rgAlerte"><b>${alertes.length} ligne${alertes.length > 1 ? "s" : ""} à vérifier dans le dernier fichier importé :</b><ul>${alertes
    .slice(0, 12)
    .map(
      anomalie =>
        `<li>${esc(anomalie.feuille)}${anomalie.n ? `, ligne ${anomalie.n}` : ""} : ${esc(anomalie.message)}</li>`
    )
    .join("")}</ul></div>`;
}

/* où va l'export : le fichier du dossier (avec sa date), ou un téléchargement sans dossier relié */
function exportHtml(fichier) {
  if (!Store.dir) return "Sans dossier relié, l'export est téléchargé.";
  const modifie = fichier?.size ? ` (modifié ${esc(EdtXlsx.quand(fichier.lastModified))})` : "";
  return `Export : Glacis/reglages/${EDT_XLSX}${modifie}.`;
}

/* semaines A et B allumées : la date de la première semaine A et la semaine en cours */
function semainesABHtml(alternance, auj) {
  if (!alternance.actif) return "";
  return (
    ` Première semaine A : <input type="date" id="edtABd" ` +
    `value="${esc(alternance.debut || Calendrier.data().debut || "")}"> ; on compte les semaines de classe, les ` +
    `vacances ne comptent pas${auj ? ` ; cette semaine : <b>semaine ${auj}</b>` : ""}. Dans Préparer › Emploi du ` +
    `temps, le panneau d'une activité propose « Une autre activité en semaine B ».`
  );
}

/* les choix d'une liste de minutes, la valeur choisie cochée */
function optionsDeMinutes(liste, choisie) {
  return liste
    .map(minutes => `<option value="${minutes}"${choisie === minutes ? " selected" : ""}>${minutes} min</option>`)
    .join("");
}

/* fin d'activité annoncée : combien de minutes avant, et le son doux */
function annonceDeFinHtml(transition) {
  if (!transition.actif) return " avant la fin prévue d'une activité.";
  return (
    ` <select id="edtTrM" aria-label="Minutes avant la ` +
    `fin">${optionsDeMinutes([1, 2, 3, 5, 10], transition.minutes)}</select> avant la fin prévue.
        <label class="edtSon"><input type="checkbox" id="edtTrS"${transition.son ? " checked" : ""}> Avec un son doux</label>`
  );
}

/** La section « Fichier Excel » des Réglages (section, brancher) et ses options (semaines A et B, fin d'activité annoncée, délai de validation). */
const EdtReglages = {
  /** Dessine la section de l'emploi du temps dans les réglages. */
  async section(contexte, relancer) {
    const e = Store.get("edt"),
      h = await EdtXlsx.handle();
    if (!contexte?.isConnected) return;
    const fichier = h ? await h.getFile().catch(() => null) : null,
      imp = e.importe;
    contexte.innerHTML =
      `<p class="small" style="margin-top:0">L'emploi du temps se modifie dans Glacis (Préparer › Emploi du temps). Le fichier Excel sert à en importer un
        (le modèle de Glacis ou une grille, jours en colonnes) ou à en garder une copie lisible, à partager avec un collègue.</p>
      ${origineHtml(imp, e)}
      ${e.exporte ? `<p class="small">Dernier export : ${esc(EdtXlsx.quand(e.exporte))}.</p>` : ""}
      ${alertesHtml(e.alertes || [])}
      <div class="ligne edtXlB">${this.boutons()}<button class="btn" id="edtTel" title="Télécharger le ` +
      `classeur de l'emploi du temps de ` +
      `Glacis">${svg("enregistrer")}<span>Télécharger une copie</span></button></div>
      <p class="small">${exportHtml(fichier)}</p>
      ${this.options()}`;
    this.brancher(contexte, relancer);
    this.brancherOptions(contexte, relancer);
    $("#edtTel", contexte)?.addEventListener("click", () => EdtXlsx.telecharger());
  },
  /* ---------- options : semaines A et B ; fin d'activité annoncée ---------- */
  options() {
    const alternance = Store.get("edt").alternance || {},
      transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) },
      auj = semaineAB(maintenant());
    return (
      `<div class="edtOpt"><label class="caseACocher"><input type="checkbox" id="caseSemainesAetB"${alternance.actif ? " checked" : ""}> Semaines A et B</label>
      <p class="small edtSous">Une activité peut changer une semaine sur deux (histoire en semaine A, ` +
      `géographie en semaine ` +
      `B…).${semainesABHtml(alternance, auj)}</p>
      <label class="caseACocher"><input type="checkbox" id="caseAnnonceTransition"${transition.actif ? " checked" : ""}> Annoncer la fin d'une activité</label>
      <p class="small edtSous">Sur l'Accueil, la barre de temps et la carte « En ce moment » s'allument doucement${annonceDeFinHtml(transition)}</p>
      <label class="edtVal">Proposer de valider une activité <select id="edtTrD" aria-label="Délai avant de ` +
      `proposer la ` +
      `validation">${optionsDeMinutes([2, 5, 10, 15], delaiValidation())}</select> après son temps prévu</label>
      <p class="small edtSous">La journée n'avance que quand vous validez l'activité en cours : « Valider » ` +
      `sur la carte « En ce moment », sa case cochée dans la journée ou la touche Page suivante. Passé ce délai, « ` +
      `Valider » est mis en avant et l'assistant le propose (Ce que l'assistant peut faire ` +
      `› Valider l'activité en cours).</p></div>`
    );
  },
  /** Branche les choix de la section (alternance, transition). */
  brancherOptions(contexte, relancer) {
    /** Applique une modification à l'alternance. */
    const alt = async action => {
      const avant = EdtDonnees.avantChangement(),
        e = structuredClone(Store.get("edt"));
      e.alternance = { ...(e.alternance || {}), debut: e.alternance?.debut || Calendrier.data().debut };
      action(e.alternance);
      if (
        !e.alternance.actif &&
        !Object.keys(e.jours || {}).some(j => (e.jours[j] || []).some(creneau => creneau?.enSemaineB))
      )
        delete e.alternance;
      EdtDonnees.ecrireEdt(e);
      const gel = await EdtDonnees.figer(avant, "emploi du temps suivi ce jour-là (avant sa modification)");
      if (gel.ajd) toast("La journée d'aujourd'hui, déjà commencée, garde son déroulé.", "warn");
      this.section(contexte, relancer);
    };
    $("#caseSemainesAetB", contexte)?.addEventListener("change", evenement =>
      alt(alternance => {
        alternance.actif = evenement.target.checked;
      })
    );
    $("#edtABd", contexte)?.addEventListener("change", evenement => {
      if (evenement.target.value)
        alt(alternance => {
          alternance.debut = evenement.target.value;
        });
    });
    /** Applique une modification à la transition. */
    const reglerTransition = action => {
      const transition = { ...TRANSITION_DEFAUT, ...(Prefs.lire().transition || {}) };
      action(transition);
      Prefs.ecrire({ transition });
      this.section(contexte, relancer);
    };
    $("#caseAnnonceTransition", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.actif = evenement.target.checked;
      })
    );
    $("#edtTrM", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.minutes = +evenement.target.value;
      })
    );
    $("#edtTrS", contexte)?.addEventListener("change", evenement =>
      reglerTransition(transition => {
        transition.son = evenement.target.checked;
      })
    );
    $("#edtTrD", contexte)?.addEventListener("change", evenement => {
      reglerTransition(transition => {
        transition.delai = +evenement.target.value;
      });
      oublierDessinJournee();
    });
  },
  /* les deux boutons, aussi en haut de Préparer › Emploi du temps */
  boutons() {
    return (
      `<button class="btn actionPrincipale" data-edt-imp title="Lire un classeur Excel : aperçu des ` +
      `changements avant de les appliquer">${svg("importer")}<span>Importer depuis Excel…</span></button>` +
      `<button class="btn" data-edt-exp title="Écrire l'emploi du temps de Glacis dans un classeur Excel">${svg("exporter")}<span>Exporter vers Excel</span></button>`
    );
  },
  /** Branche la section sur ses boutons. */
  brancher(zone, relancer) {
    zone.querySelectorAll("[data-edt-imp]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (await EdtXlsx.choisirEtImporter()) relancer?.();
        })
    );
    zone.querySelectorAll("[data-edt-exp]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (await EdtXlsx.exporter()) relancer?.();
        })
    );
  },
};
Crochets.sur("edt:change", donnees => {
  if (donnees.edt) $("#p-reglages .pbody")?._rendre?.();
});

export { EdtReglages };

/* JOURNÉE : une case à cocher par activité (« faite ») et le rapport du jour.
   · La case écrit le même statut que le bilan de fin de journée et le menu d'une activité
     (✓ faite ; ½ en partie = case à moitié cochée ; ✕ pas faite, ↷ passée = case barrée) :
     un seul endroit où l'information est rangée, donc un rapport cohérent.
   · Rapport du jour : faites, en partie, pas faites, passées, non cochées, notes et ce qui est
     à reprendre ; mêmes règles que le rapport de la semaine. Copier, télécharger, enregistrer
     dans le dossier « rapports ».
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), le modèle, le rapport de la semaine (rapport.js) et le
     calendrier.
   Données : écrit le statut des activités par Deroule (section « deroule » des fichiers du jour) ; enregistre le rapport
     du jour dans le dossier « rapports ».
   Accroches : écoute « journee:rendu » (les cases de la journée) ; déclare l'action « rapport » de l'assistant. */
import { ajouterJours, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, heureTexte, maintenant, majuscule, plage, texteDeLaDate } from "../coeur/temps.js";
import { jour } from "../eleves/eleves-et-appel.js";
import { Deroule, entreeBilan, etatJournee, STATUTS } from "./deroule.js";
import { creneaux, planDuJour } from "./edt-modele.js";
import { hhmm, mdVersHtml, Rapport } from "./rapport.js";

/* la bulle de la case « faite » d'une activité, selon son bilan */
const BULLES_DES_CASES = new Map([
  ["fait", "Faite : cliquer pour décocher"],
  ["partiel", "Faite en partie : cliquer pour la marquer faite"],
  ["nonfait", "Pas faite : cliquer pour la marquer faite"],
  ["passe", "Créneau passé : cliquer pour la marquer faite"],
]);
/* « s » au pluriel */
function sAuPluriel(nombre) {
  return nombre > 1 ? "s" : "";
}
/* la ligne « Plan suivi » du rapport : le plan, le remplaçant, le nombre d'absents */
function lignePlanSuivi(planDuJourLu, j) {
  const source = planDuJourLu ? planDuJourLu.source : "emploi du temps type";
  const remplacant = j.remplacant ? " · journée assurée par un·e remplaçant·e" : "";
  const absents = j.absents?.length ? ` · ${j.absents.length} absent${sAuPluriel(j.absents.length)}` : "";
  return `Plan suivi : ${source}${remplacant}${absents}`;
}
/* la ligne « Bilan » du rapport ; compter(k) : le nombre d'activités du bilan k (fait, partiel, nonfait, passe, rien) */
function ligneDuBilanDuRapport(compter, faites, total) {
  const partiel = compter("partiel") ? ` · ${compter("partiel")} en partie` : "";
  const nonFait = compter("nonfait") ? ` · ${compter("nonfait")} pas faite${sAuPluriel(compter("nonfait"))}` : "";
  const finDeCreneau = compter("passe") > 1 ? "x" : "";
  const passe = compter("passe")
    ? ` · ${compter("passe")} créneau${finDeCreneau} passé${sAuPluriel(compter("passe"))}`
    : "";
  const rien = compter("rien") ? ` · ${compter("rien")} non cochée${sAuPluriel(compter("rien"))}` : "";
  return `Bilan : ${faites} activité${sAuPluriel(faites)} faite${sAuPluriel(faites)} sur ${total}${partiel}${nonFait}${passe}${rien}.`;
}
/** Les cases « faite » de la journée et le rapport du jour (texte, ouvrir, ecrire). */
const JourneeFaites = {
  /* la case d'une ligne de la frise */
  caseHtml(statut) {
    const texte = BULLES_DES_CASES.get(statut) ?? "Cocher quand l'activité est faite";
    return html`<label class="rowCk${statut ? " " + statut : ""}" title="${texte}"><input type="checkbox"${statut === "fait" ? html` checked` : ""} aria-label="Activité faite"><i></i></label>`;
  },
  /** Place la case à cocher sur chaque ligne de la journée. */
  poser() {
    const e = etatJournee();
    if (!["cours", "apres"].includes(e.type) || e.apercu) return $("#rows")?.classList.remove("avecCaseFaite");
    const rows = [...document.querySelectorAll("#rows > .row")],
      plan = e.sl || [];
    if (rows.length !== plan.length) return;
    $("#rows").classList.add("avecCaseFaite");
    rows.forEach((ligne, i) => {
      const creneau = plan[i];
      if (!creneau || creneau.type === "pause" || ligne.querySelector(".rowCk")) return;
      const statutLigne = Deroule.entree(i, creneau)?.statut,
        h = ligne.querySelector(".h");
      if (!h) return;
      ligne.classList.add("avecCaseFaite");
      h.querySelector(".iconeStatutActivite")?.remove();
      h.insertAdjacentHTML("afterbegin", this.caseHtml(statutLigne));
      const caseCoche = h.querySelector(".rowCk"),
        x = caseCoche.querySelector("input");
      x.indeterminate = statutLigne === "partiel";
      caseCoche.addEventListener("click", evenement => evenement.stopPropagation());
      x.addEventListener("change", () => Deroule.statut(i, creneau, x.checked ? "fait" : null));
    });
  },
  /* ---------- rapport du jour ---------- */
  async donnees(date) {
    return memeJour(date, maintenant()) ? jour() : (await Store.lireCle("jour:" + texteDeLaDate(date))) || {};
  },
  /** Écrit le texte du rapport du jour. */
  async texte(date) {
    const plan = creneaux(date) || [],
      j = await this.donnees(date),
      journal = j.deroule?.journal || [],
      planDuJourLu = planDuJour(date);
    const ent = (creneau, i) => entreeBilan(journal, creneau, i);
    const cell = valeur =>
      String(valeur || "")
        .replace(/\|/g, "/")
        .replace(/\n/g, " ");
    const groupes = { fait: [], partiel: [], nonfait: [], passe: [], rien: [] },
      notes = [],
      lignes = [];
    lignes.push(
      `# Rapport du ${dateTexte(date)}`,
      "",
      `Généré par Glacis le ${dateTexte(maintenant())} à ${heureTexte(maintenant().getHours() * 60 + maintenant().getMinutes())}.`,
      "",
      lignePlanSuivi(planDuJourLu, j),
      ""
    );
    const acts = plan.map((creneau, i) => ({ s: creneau, i })).filter(entree => entree.s.type !== "pause");
    acts.forEach(({ s: creneau, i }) => {
      const e = ent(creneau, i),
        k = e?.statut && STATUTS[e.statut] ? e.statut : "rien";
      groupes[k].push({ s: creneau, e });
      const n = [e?.note, e?.noteRemplacant ? "Remplaçant : " + e.noteRemplacant : ""].filter(Boolean).join(" / ");
      if (n) notes.push(`- ${creneau.titre} : ${n}`);
    });
    const n = k => groupes[k].length,
      faites = n("fait"),
      total = acts.length;
    lignes.push(ligneDuBilanDuRapport(n, faites, total), "");
    lignes.push("| Prévu | Activité | Contenu prévu | Statut | Réel | Note |", "|---|---|---|---|---|---|");
    acts.forEach(({ s: creneau, i }) => {
      const e = ent(creneau, i),
        statutLigne = e?.statut ? STATUTS[e.statut] : null;
      const reel = e?.debut && e?.fin ? `${hhmm(e.debut)} – ${hhmm(e.fin)}` : "",
        note = [e?.note, e?.noteRemplacant ? "Remplaçant : " + e.noteRemplacant : ""].filter(Boolean).join(" / ");
      const statutTexte = statutLigne ? statutLigne.icone + " " + statutLigne.nom : "? non cochée";
      lignes.push(
        `| ${plage(creneau)} | ${cell(creneau.titre)} | ${cell(creneau.contenu || creneau.detail)} ` +
          `| ${statutTexte} | ${reel} | ${cell(note)} |`
      );
    });
    /** Écrit une liste d'activités sous un titre. */
    const liste = (k, titre) => {
      if (n(k))
        lignes.push(
          "",
          `## ${titre}`,
          "",
          ...groupes[k].map(
            ({ s: creneau, e: entree }) =>
              `- ${creneau.titre}${creneau.contenu ? " : " + creneau.contenu : ""}${entree?.reporte ? ` (reporté au ${dateTexte(dateDuTexte(entree.reporte.date))})` : ""}`
          )
        );
    };
    liste("fait", "Faites");
    liste("partiel", "Faites en partie : à reprendre");
    liste("nonfait", "Pas faites : à reprendre");
    liste("passe", "Créneaux passés");
    liste("rien", "Non cochées");
    if (notes.length) lignes.push("", "## Notes", "", ...notes);
    if (j.messageRemplacant) lignes.push("", `Message du remplaçant : ${j.messageRemplacant}`);
    return lignes.join("\n") + "\n";
  },
  nomFichier(date) {
    return `rapports/rapport-du-${texteDeLaDate(date)}.md`;
  },
  /** Écrit le rapport du jour dans un fichier. */
  async ecrire(date) {
    if (!Store.dir) return false;
    try {
      await Store.ecrire(this.nomFichier(date), await this.texte(date));
      return true;
    } catch {
      return false;
    }
  },
  /* le jour du rapport par défaut : la journée en cours ou finie (rien sur un aperçu ou hors des jours de classe) */
  jourDefaut() {
    const e = etatJournee();
    if (e.apercu || !["cours", "apres"].includes(e.type)) return null;
    return e.jour || maintenant();
  },
  /** Ouvre le rapport du jour. */
  async ouvrir(date) {
    if (!(await Code.exiger("Rapport du jour"))) return;
    this.d = date || this.jourDefaut() || this.dernierJour();
    if (!this.d) return toast("Aucun jour de classe à résumer.", "warn");
    Panneaux.fermer("rapportjour");
    Panneaux.ouvrir("rapportjour", { titre: "Rapport du jour", icone: "fichier", largeur: 70, h: 46 }, bouton => {
      this.corps = bouton;
      this.rendre();
    });
  },
  /** Donne le dernier jour de classe passé. */
  dernierJour() {
    let x = maintenant();
    for (let k = 0; k < 30; k++) {
      if (creneaux(x)?.length) return x;
      x = ajouterJours(x, -1);
    }
    return null;
  },
  /** Dessine le rapport du jour. */
  async rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    // rapport du jour, écrit en texte (markdown) puis affiché
    const jourRapport = this.d,
      texte = await this.texte(jourRapport);
    // le panneau : date avec flèches, texte du rapport, boutons Copier, Télécharger, Enregistrer
    const ouEstLeRapport = Store.dir
      ? html`Enregistré dans <b>${this.nomFichier(jourRapport)}</b>.`
      : "Dossier non connecté : utilisez « Télécharger ».";
    const rapportHtml = mdVersHtml(texte);
    corps.innerHTML = html`<div class="panneauEnColonne">
      <div class="enTeteNavigation"><button class="btn" data-saut-jours="-1" title="Jour de classe précédent">‹</button>\
<b>${majuscule(dateTexte(jourRapport))}</b><button class="btn" data-saut-jours="1" title="Jour de classe suivant">›</button>
        <span style="flex:1"></span><button class="btn mini" id="boutonRapportSemaine" title="Le rapport de toute la semaine">Rapport de la semaine</button></div>
      <div class="rpTxt">${rapportHtml}</div>
      <div class="rangeeBoutonsBas"><span class="small">${ouEstLeRapport} Cochez ou décochez dans la journée : le rapport suit.</span><span style="flex:1"></span>
        <button class="btn" id="boutonCopierRapportJour">Copier le texte</button><button class="btn" id="boutonTelechargerRapportJour">Télécharger</button>\
<button class="btn actionPrincipale" id="boutonValiderRapportJour">${Store.dir ? "Enregistrer" : "Fermer"}</button></div></div>`;
    // flèches : jour de classe précédent ou suivant (les jours sans activité sont sautés, 60 jours au plus)
    corps.querySelectorAll("[data-saut-jours]").forEach(
      element =>
        (element.onclick = () => {
          let y = new Date(jourRapport);
          for (let k = 0; k < 60; k++) {
            y = ajouterJours(y, +element.dataset.sautJours);
            if (creneaux(y)?.length) break;
          }
          this.d = y;
          this.rendre();
        })
    );
    $("#boutonRapportSemaine", corps).onclick = () => Rapport.ouvrir(lundiDe(jourRapport));
    // copier dans le presse-papiers ; le navigateur peut refuser
    $("#boutonCopierRapportJour", corps).onclick = async () => {
      try {
        await navigator.clipboard.writeText(texte);
        toast("Rapport du jour copié.");
      } catch {
        toast("Copie impossible dans ce navigateur.", "warn");
      }
    };
    // télécharger : le fichier est fabriqué sur place à partir du texte
    $("#boutonTelechargerRapportJour", corps).onclick = () => {
      const lien = el("a", {
        href: URL.createObjectURL(new Blob([texte], { type: "text/markdown" })),
        download: this.nomFichier(jourRapport).split("/")[1],
      });
      lien.click();
    };
    // Enregistrer écrit le rapport dans le dossier « rapports » (si connecté), puis ferme le panneau
    $("#boutonValiderRapportJour", corps).onclick = async () => {
      if (Store.dir && (await this.ecrire(jourRapport)))
        toast("Rapport du jour enregistré dans le dossier « rapports ».");
      Panneaux.fermer("rapportjour");
    };
  },
};
/* la frise de la Journée reçoit ses cases ; le rapport ouvert suit les changements */
Crochets.sur("journee:rendu", () => {
  try {
    JourneeFaites.poser();
  } catch (e) {
    console.warn(e);
    JournalErreurs.rattrapee(e, "journée : activités faites");
  }
  if (JourneeFaites.corps?.isConnected && JourneeFaites.d && memeJour(JourneeFaites.d, maintenant()))
    (clearTimeout(JourneeFaites._t), (JourneeFaites._t = setTimeout(() => JourneeFaites.rendre(), 300)));
});
/* bouton « Rapport du jour » à côté du rapport de la semaine */
{
  const bouton = $("#btnRapport");
  if (bouton) {
    bouton.innerHTML = html`${html.brut(svg("semaine"))}<span>Semaine</span>`;
    bouton.setAttribute("aria-label", "Rapport de la semaine");
    bouton.title = "Rapport de la semaine : toutes les activités, faites ou à reprendre";
    const x = el(
      "button",
      {
        class: "btn",
        id: "btnRapportJour",
        title: "Rapport du jour : ce qui est fait, en partie, pas fait, à reprendre",
      },
      html`${html.brut(svg("notes"))}<span>Rapport du jour</span>`
    );
    x.onclick = () => JourneeFaites.ouvrir();
    bouton.before(x);
  }
}

/* ---------- action de l'assistant (registre coeur/actions.js) : le rapport du jour, une fois le bilan complet ---------- */
Actions.declarer({
  id: "rapport",
  rang: 90,
  nom: "Rapport du jour",
  icone: "fichier",
  priorite: 35,
  niveaux: ["proposer", "auto"],
  description:
    "Quand la journée est finie et que chaque activité a son bilan : écrit le rapport du jour dans le dossier « rapports » (le fichier se réécrit sans risque).",
  /** Dit quand proposer le rapport du jour. */
  async quand(semaine, contexte) {
    if (!semaine.dossier || !contexte.bilanPret || !contexte.bilanDate) return null;
    const jourBilan = contexte.bilanDate,
      cle = "rapport:" + texteDeLaDate(jourBilan);
    if (Actions.entree(cle) && !Actions.entree(cle).annule) return null;
    if ((this._ecrits ||= new Set()).has(cle)) return null;
    if ((await Store.lire(JourneeFaites.nomFichier(jourBilan))) != null) {
      this._ecrits.add(cle);
      return null;
    } // déjà écrit depuis la fenêtre « Rapport du jour »
    return {
      cle,
      date: texteDeLaDate(jourBilan),
      titre: `Écrire le rapport du ${dateTexte(jourBilan)}`,
      bouton: "Écrire le rapport",
      raison:
        "Le bilan de cette journée est complet. Le rapport (activités faites, à reprendre, notes) sera rangé dans le dossier « rapports » ; il reste modifiable depuis « Rapport du jour ».",
      gestes: [{ nom: "Voir le rapport", faire: () => JourneeFaites.ouvrir(jourBilan) }],
    };
  },
  /** Fait ce que propose le rapport du jour. */
  async faire(options) {
    const jourDemande = dateDuTexte(options.date);
    if (!(await JourneeFaites.ecrire(jourDemande))) return null;
    return { texte: `Rapport du ${dateTexte(jourDemande)} écrit dans le dossier « rapports »` };
  },
});

export { JourneeFaites };

/* PRÉPARER › LE JOUR, REPORTS : la suite d'une activité pas faite va au prochain créneau de la même matière. Ce
   module cherche ce créneau (suggestion), reporte une activité (reporter : la fenêtre du report, ecrireReport),
   propose les reports groupés (aReprendre, reporterPlusieurs) et annule un report (annulerReport). Partie de l'objet Apres.
   Couche : fonctions (preparer/). Partie d'Apres (apres-classe.js), ajoutée par Apres.declarerPartie ; emploie le plan
     du jour (journee/), les dialogues, le bilan (deroule.js) et les morceaux de page (apres-classe-html.js).
   Données : écrit le plan d'un jour par Apres.enregistrerPlan et le bilan par Apres.modJour (qui passe par
     Deroule.enregistrer) ; rien d'autre.
   Accroches : aucune.
   Pourquoi ainsi : sortie de apres-classe.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; les reports forment un tout, appelé par le bilan, l'assistant et les tutoriels. */
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { dateTexte, JOURS, plage, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { entreeBilan, etatJournee, noterBilan, STATUTS } from "../journee/deroule.js";
import { creneaux, planComplet, prochainJourDeClasse } from "../journee/edt-modele.js";
import { suiteDuReportHtml } from "./apres-classe-html.js";
import { Apres } from "./apres-classe.js";

/** @typedef {import("./apres-classe.js").CreneauDuJour} CreneauDuJour */
/** @typedef {import("./apres-classe.js").MembresDuCoeurDApres} MembresDuCoeurDApres */
/** @typedef {import("./apres-classe.js").MembresDesReports} MembresDesReports */
/** @typedef {import("./apres-classe.js").EntreeDuBilan} EntreeDuBilan */
/** @typedef {import("./apres-classe.js").SuiteProposee} SuiteProposee */
/** @typedef {import("./apres-classe.js").ReportDemande} ReportDemande */

Apres.declarerPartie(
  /** @type {MembresDesReports & ThisType<MembresDesReports & MembresDuCoeurDApres>} */ ({
    /* ----- reports : la suite d'une activité va au prochain créneau de la même matière ----- */
    suggestion(dateDepart, seance) {
      for (let x = ajouterJours(dateDepart, 1), k = 0; k < 28; k++, x = ajouterJours(x, 1)) {
        const planJour = /** @type {CreneauDuJour[]|null} */ (creneaux(x));
        if (!planJour) continue;
        let j = planJour.findIndex(creneau => texteDeRecherche(creneau.titre) === texteDeRecherche(seance.titre));
        if (j < 0 && !["pause", "rituel"].includes(seance.type))
          j = planJour.findIndex(creneau => creneau.type === seance.type);
        if (j >= 0) return { date: x, j };
      }
      return null;
    },
    /** Reporte une activité à un autre jour. */
    async reporter(dateDepart, i) {
      const seance = /** @type {CreneauDuJour[]} */ (creneaux(dateDepart))[i],
        sug = this.suggestion(dateDepart, seance),
        defaut = /** @type {Date} */ (sug?.date || prochainJourDeClasse(dateDepart));
      const ligne = await Dialogue.ouvrir(
        html`<h3>↪ Reporter : ${seance.titre}</h3><p class="small">La suite sera écrite en tête du créneau choisi, dans la préparation de ce jour-là.</p>
      <label>Jour <input type="date" id="jourReport" value="${texteDeLaDate(defaut)}"></label> <label>Créneau <select id="reportJourneeCreneau"></select></label>
      <label>Ce qu'il reste à faire <input type="text" id="reportJourneeTexte" value="${seance.contenu || seance.titre}" style="width:100%"></label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Reporter</button></div>`,
        (
          /** @type {HTMLElement} */ dialogue,
          /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<ReportDemande>} */ fermer
        ) => {
          dialogue.dataset.tour = "bilan.report"; // repère des tutoriels
          const remplir = () => {
            const x = dateDuTexte(/** @type {string} */ (elementExige("#jourReport", dialogue).value)),
              planJour = /** @type {CreneauDuJour[]} */ ((x && creneaux(x)) || []);
            const choisi = sug && texteDeLaDate(sug.date) === texteDeLaDate(x) ? sug.j : -1;
            elementExige("#reportJourneeCreneau", dialogue).innerHTML = planJour.length
              ? html`${planJour.map(
                  (creneau, j) =>
                    html`<option value="${j}"${j === choisi ? html` selected` : ""}>${plage(creneau)} · ${creneau.titre}</option>`
                )}`
              : html`<option value="">Pas de classe ce jour-là</option>`;
          };
          remplir();
          elementExige("#jourReport", dialogue).onchange = remplir;
          dialogue.addEventListener("keydown", evenement => evenement.stopPropagation());
          elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
          elementExige("[data-ok]", dialogue).onclick = () => {
            const x = /** @type {string} */ (elementExige("#jourReport", dialogue).value),
              j = /** @type {string} */ (elementExige("#reportJourneeCreneau", dialogue).value);
            if (!x || j === "") return toast("Choisissez un jour de classe et un créneau.", "warn");
            fermer({
              date: dateDuTexte(x),
              j: +j,
              texte: /** @type {string} */ (elementExige("#reportJourneeTexte", dialogue).value).trim(),
            });
          };
        }
      );
      if (!ligne) return;
      const creneau = await this.ecrireReport(dateDepart, i, ligne);
      if (!creneau) return toast("Ce créneau n'existe plus : rouvrez la fenêtre de report.", "warn");
      toast(html`Reporté au ${dateTexte(ligne.date)} (${creneau.titre}).`);
      this.rendre(etatJournee(), true);
    },
    /* écrit un report : r = {d (jour), j (rang dans creneaux(d)), t (ce qu'il reste à faire)} ; rend l'activité d'arrivée */
    async ecrireReport(dateDepart, i, ligne) {
      const seance = /** @type {CreneauDuJour[]} */ (creneaux(dateDepart))[i],
        tout = /** @type {CreneauDuJour[]} */ (planComplet(ligne.date)),
        plan = structuredClone(tout),
        creneau = plan[tout.indexOf(/** @type {CreneauDuJour[]} */ (creneaux(ligne.date))[ligne.j])],
        court = `${JOURS[dateDepart.getDay()]} ${dateDepart.getDate()}`;
      if (!seance || !creneau) return null;
      creneau.report = { de: texteDeLaDate(dateDepart), titre: seance.titre, avant: creneau.contenu || "" };
      creneau.contenu = `↪ Suite de ${court} : ${ligne.texte || seance.titre}${creneau.contenu ? " · puis : " + creneau.contenu : ""}`;
      this.enregistrerPlan(ligne.date, plan, true);
      await this.modJour(dateDepart, deroule =>
        noterBilan(deroule.journal, seance, i, (/** @type {EntreeDuBilan} */ x) => {
          x.reporte = { date: texteDeLaDate(ligne.date), titre: creneau.titre };
        })
      );
      return creneau;
    },
    /* activités d'un jour notées en partie, pas faites ou passées, sans report (même règle que le conseil de l'assistant) */
    aReprendre(dateDepart, j) {
      const journal = j?.deroule?.journal || [];
      return /** @type {CreneauDuJour[]} */ (creneaux(dateDepart) || [])
        .map((seance, i) => ({ seance, i, x: entreeBilan(journal, seance, i) }))
        .filter(
          ({ seance, x }) =>
            seance.type !== "pause" &&
            x &&
            (x.id ? x.id === seance.id : x.titre === seance.titre) &&
            ["partiel", "nonfait", "passe"].includes(/** @type {string} */ (x.statut)) &&
            !x.reporte
        );
    },
    /* reports groupés (assistant : « Reporter les reprises ») : chaque reprise avec le créneau où elle irait ; rien n'est
     écrit avant « Reporter » ; rend les rangs des activités reportées, ou null */
    async reporterPlusieurs(dateDepart) {
      const pris = new Set(),
        liste = this.aReprendre(dateDepart, await this.donneesJour(dateDepart)).map(option => {
          const sug = this.suggestion(dateDepart, option.seance),
            creneau = sug && /** @type {CreneauDuJour[]} */ (creneaux(sug.date))[sug.j],
            k = sug && texteDeLaDate(sug.date) + "|" + sug.j;
          const libre = !!creneau && !creneau.report && !pris.has(k);
          if (libre) pris.add(k); // un créneau ne reçoit qu'une suite : la deuxième se reporte à la main
          return { ...option, sug, creneau, libre };
        });
      if (!liste.length) return null;
      const ligne = await Dialogue.ouvrir(
        html`<h3>↪ Reporter la suite des activités</h3><p class="small">Bilan du ${dateTexte(dateDepart)}. La suite \
de chaque activité cochée sera écrite en tête du créneau indiqué, dans la préparation de ce jour-là. \
Rien n'est écrit avant « Reporter ».</p>
      <div class="reportsGroupe">${liste.map(
        ({ seance, i, x, sug, creneau, libre }) =>
          html`<label class="reportLigne${libre ? "" : " sans"}">\
<input type="checkbox" data-report-creneau="${i}"${libre ? html` checked` : html` disabled`}>\
<span><b>${seance.titre}</b> <span class="small">${(STATUTS[/** @type {keyof typeof STATUTS} */ (x.statut)]?.nom || "").toLowerCase()}</span>
        <small>${suiteDuReportHtml(libre, sug, creneau)}</small></span></label>`
      )}</div>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Reporter</button></div>`,
        (
          /** @type {HTMLElement} */ dialogue,
          /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<number[]>} */ fermer
        ) => {
          dialogue.dataset.tour = "bilan.reports";
          elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
          elementExige("[data-ok]", dialogue).onclick = () =>
            fermer(
              [...dialogue.querySelectorAll("[data-report-creneau]:checked")].map(
                caseCochee => +(/** @type {string} */ (caseCochee.dataset.reportCreneau))
              )
            );
        }
      );
      if (!ligne?.length) return null;
      const faits = [];
      for (const option of liste) {
        if (!option.libre || !ligne.includes(option.i)) continue;
        if (
          await this.ecrireReport(dateDepart, option.i, {
            date: /** @type {SuiteProposee} */ (option.sug).date,
            j: /** @type {SuiteProposee} */ (option.sug).j,
            texte: option.seance.contenu || option.seance.titre,
          })
        )
          faits.push(option.i);
      }
      return faits.length ? faits : null;
    },
    /** Annule le report d'une activité. */
    async annulerReport(dateDepart, i) {
      const seanceDepart = creneaux(dateDepart)?.[i],
        j = await this.donneesJour(dateDepart),
        x = entreeBilan(j.deroule?.journal, seanceDepart, i);
      if (!x?.reporte) return;
      const dateReport = dateDuTexte(x.reporte.date),
        plan = structuredClone(/** @type {CreneauDuJour[]} */ (planComplet(dateReport) || [])),
        creneau = plan.find(
          seance => seance.report?.de === texteDeLaDate(dateDepart) && seance.report.titre === x.titre
        );
      if (creneau) {
        creneau.contenu = /** @type {{avant: string}} */ (creneau.report).avant;
        delete creneau.report;
        if (!creneau.contenu) delete creneau.contenu;
        this.enregistrerPlan(dateReport, plan, true);
      }
      await this.modJour(dateDepart, deroule => {
        const y = entreeBilan(deroule.journal, seanceDepart, i);
        if (y) delete y.reporte;
      });
      this.rendre(etatJournee(), true);
    },
  })
);

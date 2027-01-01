/* PRÉPARER › LE JOUR, REPORTS : la suite d'une activité pas faite va au prochain créneau de la même matière. Ce
   module cherche ce créneau (suggestion), reporte une activité (reporter : la fenêtre du report, ecrireReport),
   propose les reports groupés (aReprendre, reporterPlusieurs) et annule un report (annulerReport). Partie de l'objet Apres.
   Couche : fonctions (preparer/). Partie d'Apres (apres-classe.js), ajoutée par Apres.declarerPartie ; emploie le plan
     du jour (journee/), les dialogues, le bilan (journee/bilan-par-niveau.js) et les morceaux de page (apres-classe-html.js).
   Données : écrit le plan d'un jour par Apres.enregistrerPlan et le bilan par Apres.modJour (qui passe par
     Deroule.enregistrer) ; rien d'autre.
   Accroches : aucune.
   Pourquoi ainsi : sortie de apres-classe.js pour tenir le plafond de taille de ce fichier (docs/REGLES_DU_CODE.md
     § 2) ; les reports forment un tout, appelé par le bilan, l'assistant et les tutoriels. */
import { ajouterJours, dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { dateTexte, jourEcrit, JOURS, plage, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { coursDouble, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { niveauxDuCreneau } from "../journee/avance-par-niveau.js";
import { entreeBilan, noterBilan, sansEntreesVides } from "../journee/bilan-du-jour.js";
import {
  activitesANoter,
  activitesEnOrdre,
  bilanEnOrdre,
  cleDesEtapesDe,
  nomAvecNiveau,
  statutDe,
} from "../journee/bilan-par-niveau.js";
import { etatJournee } from "../journee/deroule.js";
import { creneaux, planComplet, prochainJourDeClasse } from "../journee/edt-modele.js";
import { etapesCochees, etapesRestantes } from "../journee/etapes-cochees.js";
import { seanceDeLActivite } from "../journee/seance-preparee.js";
import { compteCommeFait, estAReprendre, statutDuBilan } from "../journee/statuts-du-bilan.js";
import { suiteDuReportHtml } from "./apres-classe-html.js";
import { Apres } from "./apres-classe.js";

/** @typedef {import("./apres-classe.js").CreneauDuJour} CreneauDuJour */
/** @typedef {import("./apres-classe.js").MembresDuCoeurDApres} MembresDuCoeurDApres */
/** @typedef {import("./apres-classe.js").MembresDesReports} MembresDesReports */
/** @typedef {import("./apres-classe.js").EntreeDuBilan} EntreeDuBilan */
/** @typedef {import("./apres-classe.js").SuiteProposee} SuiteProposee */
/** @typedef {import("./apres-classe.js").ReportDemande} ReportDemande */
/** @typedef {import("../journee/bilan-par-niveau.js").ActiviteANoter} ActiviteANoter */

/** L'endroit du plan où s'écrit une activité : le créneau lui-même, ou ce qu'il prévoit pour un autre niveau.
 *  @param {CreneauDuJour[]} plan le plan à écrire, tous niveaux @param {Date} date @param {ActiviteANoter} activite
 *  @returns {CreneauDuJour|import("../journee/edt-modele.js").VarianteDeNiveau|undefined} */
function placeDansLePlan(plan, date, { creneau, i }) {
  const origine = i === undefined ? creneau : (creneaux(date) || [])[i],
    ecrit = plan[(planComplet(date) || []).indexOf(origine)];
  return (creneau.niveau && ecrit?.variantesParNiveau?.[creneau.niveau]) || ecrit;
}

/** « Suite de jeudi 5 », « À revoir, vu jeudi 5 » ; le niveau devant, quand l'activité d'arrivée est à plus d'un niveau.
 *  @param {ActiviteANoter} depart @param {ActiviteANoter} arrivee @param {Date} date le jour de départ @param {boolean} aRevoir */
function origineDuReport({ creneau: { niveau } }, arrivee, date, aRevoir) {
  const court = `${JOURS[date.getDay()]} ${jourEcrit(date)}`;
  if (niveau && coursDouble() && arrivee.creneau.niveau !== niveau)
    return `${niveau}, ${aRevoir ? "à revoir, vu" : "suite de"} ${court}`;
  return aRevoir ? `À revoir, vu ${court}` : `Suite de ${court}`;
}

/** Ce qu'un report écrit pour une activité : la séance entière (son titre, si rien n'est écrit) ; commencée puis arrêtée en
 *  route, seulement les étapes qui n'ont pas été cochées ce jour-là.
 *  @param {{journal?: Array<EntreeDuBilan>, etapes?: import("../journee/etapes-cochees.js").EtapesDuJour}|undefined} deroule
 *  @param {ActiviteANoter} activite @returns {string} */
function texteAReporter(deroule, activite) {
  const { creneau: seance, i, rang } = activite,
    entiere = seance.contenu || seance.titre,
    statut = entreeBilan(deroule?.journal, seance, i)?.statut;
  if (statut === "nonfait" || compteCommeFait(statut)) return entiere;
  const restantes = etapesRestantes(
    seanceDeLActivite(seance).etapes,
    etapesCochees(deroule, cleDesEtapesDe(seance, rang))
  );
  return (
    restantes
      .map(({ numero, titre, detail }) => `étape ${numero}, ${titre}${detail ? ` : ${detail}` : ""}`)
      .join(" ; ")
      .replace(/\s*\n\s*/g, " ") || entiere
  );
}

/** L'activité est-elle notée « À revoir » (séance allée au bout) ? Sinon, il en reste une suite à faire.
 *  @param {Date} date le jour du bilan @param {ActiviteANoter} activite */
async function estARevoir(date, activite) {
  const { deroule } = await Apres.donneesJour(date);
  return compteCommeFait(statutDe(deroule?.journal, activite));
}

Apres.declarerPartie(
  /** @type {MembresDesReports & ThisType<MembresDesReports & MembresDuCoeurDApres>} */ ({
    /* ----- reports : la suite d'une activité va au prochain créneau de la même matière, à son niveau (les rangs sont ceux
       d'activitesANoter) ----- */
    suggestion(dateDepart, seance) {
      const niveau = seance.niveau || niveauxClasse()[0];
      for (let x = ajouterJours(dateDepart, 1), k = 0; k < 28; k++, x = ajouterJours(x, 1)) {
        const deSonNiveau = activitesEnOrdre(x).filter(({ creneau, rang }) =>
            creneau.niveau ? creneau.niveau === niveau : niveauxDuCreneau(x, rang).includes(niveau)
          ),
          trouvee =
            deSonNiveau.find(({ creneau }) => texteDeRecherche(creneau.titre) === texteDeRecherche(seance.titre)) ||
            (!["pause", "rituel"].includes(seance.type) &&
              deSonNiveau.find(({ creneau }) => creneau.type === seance.type));
        if (trouvee) return { date: x, j: trouvee.numero };
      }
      return null;
    },
    /** Reporte une activité à un autre jour. */
    async reporter(dateDepart, i) {
      const activite = activitesANoter(dateDepart)[i],
        sug = this.suggestion(dateDepart, activite.creneau),
        defaut = /** @type {Date} */ (sug?.date || prochainJourDeClasse(dateDepart));
      const [ceQuiSeraEcrit, question] = (await estARevoir(dateDepart, activite))
        ? ["La notion à revoir sera écrite", "Ce qu'il faut revoir"]
        : ["La suite sera écrite", "Ce qu'il reste à faire"];
      const texte = texteAReporter((await this.donneesJour(dateDepart)).deroule, activite);
      const ligne = await Dialogue.ouvrir(
        html`<h3>↪ Reporter : ${nomAvecNiveau(activite.creneau)}</h3><p class="small">${ceQuiSeraEcrit} en tête du créneau choisi, dans la préparation de ce jour-là.</p>
      <label>Jour <input type="date" id="jourReport" value="${texteDeLaDate(defaut)}"></label> <label>Créneau <select id="reportJourneeCreneau"></select></label>
      <label>${question} <input type="text" id="reportJourneeTexte" value="${texte}" style="width:100%"></label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Reporter</button></div>`,
        (
          /** @type {HTMLElement} */ dialogue,
          /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<ReportDemande>} */ fermer
        ) => {
          dialogue.dataset.tour = "bilan.report"; // repère des tutoriels
          const remplir = () => {
            const x = dateDuTexte(/** @type {string} */ (elementExige("#jourReport", dialogue).value)),
              activites = x ? activitesEnOrdre(x) : [];
            const choisi = sug && texteDeLaDate(sug.date) === texteDeLaDate(x) ? sug.j : -1;
            elementExige("#reportJourneeCreneau", dialogue).innerHTML = activites.length
              ? html`${activites.map(
                  ({ creneau, numero }) =>
                    html`<option value="${numero}"${numero === choisi ? html` selected` : ""}>${plage(creneau)} · ${nomAvecNiveau(creneau)}</option>`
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
    /* écrit un report : le jour d'arrivée, le rang de l'activité dans activitesANoter de ce jour, ce qu'il reste à faire ;
       rend l'activité d'arrivée */
    async ecrireReport(dateDepart, i, ligne) {
      const depart = activitesANoter(dateDepart)[i],
        arrivee = activitesANoter(ligne.date)[ligne.j],
        plan = structuredClone(/** @type {CreneauDuJour[]} */ (planComplet(ligne.date))),
        place = arrivee && placeDansLePlan(plan, ligne.date, arrivee);
      if (!depart || !place) return null;
      const { titre, niveau } = depart.creneau,
        origine = origineDuReport(depart, arrivee, dateDepart, await estARevoir(dateDepart, depart)),
        avant = place.contenu || "";
      place.report = { de: texteDeLaDate(dateDepart), titre, avant, ...(niveau ? { niveau } : {}) };
      place.contenu = `↪ ${origine} : ${ligne.texte || titre}${avant ? " · puis : " + avant : ""}`;
      this.enregistrerPlan(ligne.date, plan, true);
      await this.modJour(dateDepart, deroule =>
        noterBilan(deroule.journal, depart.creneau, depart.i, (/** @type {EntreeDuBilan} */ x) => {
          x.reporte = { date: texteDeLaDate(ligne.date), titre: arrivee.creneau.titre };
        })
      );
      return arrivee.creneau;
    },
    /* activités d'un jour à reprendre (en partie, à revoir, pas faites ou passées), sans report ; même règle que le
       conseil de l'assistant */
    aReprendre(dateDepart, j) {
      return bilanEnOrdre(j?.deroule?.journal, dateDepart).flatMap(({ numero, entree, ...activite }) => {
        const { id, titre } = activite.creneau,
          aReprendre =
            entree &&
            (entree.id ? entree.id === id : entree.titre === titre) &&
            estAReprendre(entree.statut) &&
            !entree.reporte;
        return aReprendre ? [{ activite, seance: activite.creneau, i: numero, x: entree }] : [];
      });
    },
    /* reports groupés (assistant : « Reporter les reprises ») : chaque reprise avec le créneau où elle irait ; rien n'est
     écrit avant « Reporter » ; rend les rangs des activités reportées, ou null */
    async reporterPlusieurs(dateDepart) {
      const pris = new Set(),
        donnees = await this.donneesJour(dateDepart),
        liste = this.aReprendre(dateDepart, donnees).map(option => {
          const sug = this.suggestion(dateDepart, option.seance),
            creneau = sug && activitesANoter(sug.date)[sug.j].creneau,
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
<span><b>${nomAvecNiveau(seance)}</b> <span class="small">${(statutDuBilan(x.statut)?.nom || "").toLowerCase()}</span>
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
            texte: texteAReporter(donnees.deroule, option.activite),
          })
        )
          faits.push(option.i);
      }
      return faits.length ? faits : null;
    },
    /** Annule le report d'une activité. */
    async annulerReport(dateDepart, i) {
      const depart = activitesANoter(dateDepart)[i],
        j = await this.donneesJour(dateDepart),
        x = depart && entreeBilan(j.deroule?.journal, depart.creneau, depart.i);
      if (!x?.reporte) return;
      const { titre, niveau } = depart.creneau,
        dateReport = dateDuTexte(x.reporte.date),
        plan = structuredClone(/** @type {CreneauDuJour[]} */ (planComplet(dateReport) || [])),
        place = plan
          .flatMap(creneau => [creneau, ...Object.values(creneau.variantesParNiveau || {})])
          .find(
            ({ report }) =>
              report?.de === texteDeLaDate(dateDepart) &&
              [x.titre, titre].includes(report.titre) &&
              (!report.niveau || report.niveau === niveau)
          );
      if (place) {
        place.contenu = place.report?.avant;
        delete place.report;
        if (!place.contenu) delete place.contenu;
        this.enregistrerPlan(dateReport, plan, true);
      }
      await this.modJour(dateDepart, deroule => {
        // le report d'un niveau, et celui que toute la classe aurait gardé
        for (const creneau of [depart.creneau, { ...depart.creneau, niveau: undefined }])
          noterBilan(deroule.journal, creneau, depart.i, (/** @type {EntreeDuBilan} */ entree) => {
            delete entree.reporte;
          });
        deroule.journal = sansEntreesVides(deroule.journal);
      });
      this.rendre(etatJournee(), true);
    },
  })
);

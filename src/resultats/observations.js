/* Résultats : ce qui s'observe au lieu de se noter. En maternelle (PS, MS, GS), la case d'un élève garde une date et, si l'on veut,
   une phrase courte ; en vie affective et relationnelle, on retient la date de la séance, faite avec toute la classe.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (fenêtres, icônes, messages, page,
     temps), eleves/ (les niveaux de la classe), la banque programme-cp.js et evaluations.js.
   Données : change les évaluations (`observation`) et les compétences (`seance`) de resultats/resultats.json, par
     Resultats.donnees et Resultats.ecrire.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; la grille (resultats-saisie.js), les bilans, les appréciations et
     le classeur Excel demandent `modeDe`.
   Pourquoi ainsi : le mode se déduit de la compétence, il n'est écrit nulle part. Une note posée avant reste dans sa case, à la
     vue de tous les écrans ; elle ne compte simplement plus dans une réussite en pourcentage. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { dateTexte, jourEcrit, maintenant, MOIS, MOIS_COURTS, texteDeLaDate } from "../coeur/temps.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { avecLObservation, retirerLaNote, retirerLObservation } from "./evaluations.js";
import { PROG_PAR_ID } from "./programme-cp.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").Observation} Observation */
/** Comment se suit une compétence : par une note, par une observation datée, ou par la séance faite avec la classe.
 *  @typedef {"note" | "observation" | "seance"} ModeDeSuivi */
/** Ce que rend la fenêtre d'une date : enregistrer (avec la date et la phrase), ou effacer.
 *  @typedef {{effacer?: boolean, date: string, texte: string}} ReponseDeLaDate */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    modeDe: (competence: Competence) => ModeDeSuivi,
 *    suiviesPar: (mode: ModeDeSuivi, competences: Competence[]) => Competence[],
 *    observationDe: (idCompetence: string, eleve: string) => Observation | undefined,
 *    nombreObservations: (eleve: string, competences: Competence[]) => number,
 *    changerLObservation: (idCompetence: string, eleve: string, reponse: ReponseDeLaDate, affichee?: Observation) => boolean,
 *    ouvrirLObservation: (idCompetence: string, eleve: string) => Promise<boolean>,
 *    caseObserveeHtml: (idCompetence: string, eleve: string) => MorceauHtml,
 *    titreDeLaCase: (idCompetence: string, eleve: string) => string,
 *    notesDAvantHtml: (competence: Competence) => MorceauHtml | string,
 *    rendreSeances: (zone: ElementDePage, competences: Competence[]) => void,
 *    ligneDeSeanceHtml: (competence: Competence, avecNotes: boolean) => MorceauHtml,
 *    noterLaSeance: (idCompetence: string) => Promise<void>}} MembresDesObservations */

const NIVEAUX_DE_MATERNELLE = ["PS", "MS", "GS"];

/** « 4 janv. », pour une case étroite. @param {string} date AAAA-MM-JJ */
function jourCourt(date) {
  const jour = dateDuTexte(date);
  return `${jourEcrit(jour)} ${MOIS_COURTS[jour.getMonth()]}`;
}
/** « 4 janvier 2027 ». @param {string} date AAAA-MM-JJ */
function jourEntier(date) {
  const jour = dateDuTexte(date);
  return `${jourEcrit(jour)} ${MOIS[jour.getMonth()]} ${jour.getFullYear()}`;
}
/** « observation du 4 janvier 2027 : écrit son prénom ». @param {Observation} observation */
const observationEnToutesLettres = ({ date, texte }) =>
  `observation du ${jourEntier(date)}${texte ? ` : ${texte}` : ""}`;

/** Le contenu de la fenêtre d'une date. @param {{titre: string, precision: string, date: string, texte?: string, effacer: string}} choix
 *  `texte` absent : la fenêtre ne demande que la date ; `effacer` : le nom du bouton qui efface (« » : il n'y a rien à effacer) */
function fenetreDeLaDateHtml({ titre, precision, date, texte, effacer }) {
  const phrase =
    texte === undefined
      ? ""
      : html`<label class="resultatsChamp"><span>Ce que j'ai vu <small>facultatif</small></span><input id="resultatsObservationTexte"
        value="${texte}" maxlength="300" placeholder="Ex. : écrit son prénom sans modèle"></label>`;
  return html`<h3>${titre}</h3><p class="small">${precision}</p>
    <label class="resultatsChamp"><span>Date</span><input id="resultatsObservationDate" type="date" required value="${date}"
      max="${texteDeLaDate(maintenant())}"></label>${phrase}
    <div class="boutonsDialogue">${effacer ? html`<button class="btn danger" data-effacer>${effacer}</button>` : ""}<span
      style="flex:1"></span><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`;
}
/** Demande une date (et une phrase) ; null si l'on renonce. @param {Parameters<typeof fenetreDeLaDateHtml>[0]} choix
 *  @returns {Promise<ReponseDeLaDate | null>} */
const demanderLaDate = choix =>
  DialogueProtege.ouvrir(fenetreDeLaDateHtml(choix), (boite, fermer) => {
    const date = /** @type {HTMLInputElement} */ (elementExige("#resultatsObservationDate", boite)),
      texte = /** @type {HTMLInputElement | null} */ ($("#resultatsObservationTexte", boite));
    const valider = () => {
      if (date.reportValidity()) fermer({ date: date.value, texte: texte?.value.trim() || "" });
    };
    elementExige("[data-ok]", boite).onclick = valider;
    elementExige("[data-annuler]", boite).onclick = () => fermer(null);
    $("[data-effacer]", boite)?.addEventListener("click", () => fermer({ effacer: true, date: "", texte: "" }));
    boite.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key !== "Enter" || !(/** @type {HTMLElement} */ (evenement.target).matches("input"))) return;
      evenement.preventDefault();
      valider();
    });
    setTimeout(() => (texte || date).focus(), 30);
  });

/** @type {MembresDesObservations & ThisType<ResultatsComplet>} */
const membresDesObservations = {
  /** Une compétence sans niveau (libre) suit la classe : observée si tous ses niveaux sont en maternelle. */
  modeDe(competence) {
    if (competence.disc === "evar") return "seance";
    const niveau = competence.niv || PROG_PAR_ID[competence.prog || ""]?.n,
      niveaux = niveau ? [niveau] : niveauxClasse();
    return niveaux.every(unNiveau => NIVEAUX_DE_MATERNELLE.includes(unNiveau)) ? "observation" : "note";
  },
  suiviesPar(mode, competences) {
    return competences.filter(competence => this.modeDe(competence) === mode);
  },
  observationDe(idCompetence, eleve) {
    return this.donnees().evals[idCompetence]?.[eleve]?.observation;
  },
  /** Combien de ces compétences ont été observées chez cet élève. */
  nombreObservations(eleve, competences) {
    return competences.filter(({ id }) => this.observationDe(id, eleve)).length;
  },

  /* ---------- une observation, dans la grille ---------- */
  /** Ce que montre la case : la note posée avant, le jour de l'observation, et un signe s'il y a une phrase. */
  caseObserveeHtml(idCompetence, eleve) {
    const code = this.codeDe(idCompetence, eleve),
      observation = this.observationDe(idCompetence, eleve),
      note = code ? this.sig(code) : "";
    if (!observation) return html`${note}`;
    const bulle = observation.texte ? svg("bulle", "iconeSvg iconeDansTexte") : "";
    return html`${note}<span class="observationJour">${jourCourt(observation.date)}${bulle}</span>`;
  },
  /** Ce que dit la case au survol, et aux lecteurs d'écran. */
  titreDeLaCase(idCompetence, eleve) {
    const { code, date, observation } = this.donnees().evals[idCompetence]?.[eleve] || {},
      note = [`note posée avant : ${this.sig(code)}`, date && `le ${jourEntier(date)}`].filter(Boolean).join(", "),
      textes = [observation && observationEnToutesLettres(observation), code && note].filter(Boolean);
    return `${eleve} : ${textes.join("\n") || "pas encore d'observation"}`;
  },
  /** Ouvre la fenêtre d'une observation ; vrai si quelque chose a changé. */
  async ouvrirLObservation(idCompetence, eleve) {
    const competence = this.competence(idCompetence),
      observation = this.observationDe(idCompetence, eleve),
      code = this.codeDe(idCompetence, eleve);
    if (!competence) {
      this.rendre();
      return false;
    }
    let effacer = observation ? "Effacer l'observation" : "";
    if (!observation && code) effacer = "Effacer la note";
    const reponse = await demanderLaDate({
      titre: "Observation",
      precision: `${eleve} · ${competence.lib}${code ? ` · note posée avant : ${this.sig(code)}` : ""}`,
      date: observation?.date || texteDeLaDate(maintenant()),
      texte: observation?.texte || "",
      effacer,
    });
    return !!reponse && this.changerLObservation(idCompetence, eleve, reponse, observation);
  },
  /** Enregistre ce que dit la fenêtre. La compétence, l'élève ou l'observation ont pu changer sur un autre poste pendant qu'elle
   *  était ouverte (`affichee` : l'observation qu'elle montrait) : la phrase qui n'a plus de place est rendue à l'écran. */
  changerLObservation(idCompetence, eleve, { effacer, date, texte }, affichee) {
    const rendu = texte ? ` Votre phrase : « ${texte} »` : "";
    if (!this.competence(idCompetence)) {
      toast(`Cette compétence vient d'être supprimée sur un autre poste.${rendu}`, "warn");
      this.rendre();
      return false;
    }
    if (!this.encoreUnEleve(eleve)) return false;
    const evaluations = (this.donnees().evals[idCompetence] ||= {}),
      actuelle = evaluations[eleve]?.observation;
    if (effacer) (actuelle ? retirerLObservation : retirerLaNote)(evaluations, eleve);
    else {
      if (actuelle?.texte && actuelle.texte !== affichee?.texte && actuelle.texte !== texte)
        toast(`Un autre poste venait d'écrire ici : « ${actuelle.texte} »`, "warn");
      evaluations[eleve] = avecLObservation(evaluations[eleve], { date, texte });
    }
    this.ecrire();
    return true;
  },

  /* ---------- les notes posées avant, et les séances ---------- */
  /** « A : Alice, Bruno · PA : Chloé » : ce que la grille gardait avant les observations ; vide s'il n'y a rien. */
  notesDAvantHtml({ id }) {
    const notes = Object.entries(this.donnees().evals[id] || {}).filter(([, { code }]) => code),
      codes = [...new Set([...this.cycle(), "D"])].filter(code => notes.some(([, note]) => note.code === code));
    return html`${codes.map(
      code =>
        html`<span class="resultatsNotesDAvant">${this.chip(code)} ${notes
          .filter(([, note]) => note.code === code)
          .map(([eleve]) => eleve)
          .join(", ")}</span>`
    )}`;
  },
  /** La saisie de la vie affective et relationnelle : une ligne par compétence, et la séance faite avec la classe. */
  rendreSeances(zone, competences) {
    const avecNotes = competences.some(({ id }) =>
      Object.values(this.donnees().evals[id] || {}).some(({ code }) => code)
    );
    zone.innerHTML = html`<div class="card resultatsSeances"><table class="resultatsSeancesTableau">
      <thead><tr><th>Compétence</th><th>Séance</th>${avecNotes ? html`<th>Notes posées avant</th>` : ""}</tr></thead>
      <tbody>${competences.map(competence => this.ligneDeSeanceHtml(competence, avecNotes))}</tbody></table>
      <p class="small">En vie affective et relationnelle, on retient la séance faite avec la classe, sans note par élève.</p></div>`;
    zone
      .querySelectorAll("[data-seance]")
      .forEach(bouton => (bouton.onclick = () => this.noterLaSeance(/** @type {string} */ (bouton.dataset.seance))));
    zone.querySelectorAll("[data-modifier-competence]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const competence = this.competence(/** @type {string} */ (bouton.dataset.modifierCompetence));
          if (competence) this.editerComp(competence);
          else this.rendre();
        })
    );
  },
  /** Une compétence de vie affective : son libellé, sa séance, et les notes d'avant. */
  ligneDeSeanceHtml(competence, avecNotes) {
    const { id, lib, seance } = competence,
      modifier = html`<button class="btn mini" data-modifier-competence="${id}" title="Modifier la compétence"
        aria-label="Modifier la compétence">${svg("crayonEdit")}</button>`;
    const bouton = seance
      ? html`<button class="btn resultatsSeanceFaite" data-seance="${id}"
        title="Changer ou effacer la date">${svg("coche", "iconeSvg iconeDansTexte")}Faite le ${dateTexte(dateDuTexte(seance))}</button>`
      : html`<button class="btn" data-seance="${id}"
        title="Retenir la séance d'aujourd'hui ; un second clic change la date">Séance faite</button>`;
    return html`<tr><th>${lib} ${modifier}</th><td>${bouton}</td>${
      avecNotes ? html`<td>${this.notesDAvantHtml(competence)}</td>` : ""
    }</tr>`;
  },
  /** Un premier clic retient la séance d'aujourd'hui ; ensuite, la fenêtre change ou efface la date. */
  async noterLaSeance(idCompetence) {
    const affichee = this.competence(idCompetence);
    if (!affichee) return this.rendre();
    const reponse = affichee.seance
      ? await demanderLaDate({
          titre: "Séance faite",
          precision: affichee.lib,
          date: affichee.seance,
          effacer: "Effacer la séance",
        })
      : { date: texteDeLaDate(maintenant()) };
    const competence = this.competence(idCompetence);
    if (!reponse || !competence) return this.rendre();
    if ("effacer" in reponse) delete competence.seance;
    else competence.seance = reponse.date;
    this.ecrire();
    this.rendre();
  },
};
Resultats.declarerPartie(membresDesObservations);

export { jourCourt, jourEntier, observationEnToutesLettres };

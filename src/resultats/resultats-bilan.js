/* Le bilan de Résultats : le tableau de la classe, la fiche d'un élève, le bilan par compétence, l'impression en
   pages A4 et l'export CSV.
   Couche : fonctions (resultats/). Partie de `Resultats` (resultats.js), ajoutée par `declarerPartie`. Emploie
     coeur/ (page, icônes, temps), eleves/ (la liste de la classe), documents/fiche-a4.js (impression), la banque
     programme-cp.js et resultats-couleurs.js.
   Données : lit `resultats` (compétences, évaluations, note) ; n'écrit que la note affichée (`Resultats.ecrire`).
   Accroches : `Resultats.rendre` appelle `rendreBilan` ; `imprimer` et `exporter` sont reliés par le bouton Imprimer et
     le classeur Excel.
   Pourquoi ainsi : sorti de resultats.js (plus de 400 lignes de code) ; le bilan est un écran à part entière, avec
     ses trois vues (classe, élève, compétence). */
import { svg } from "../coeur/icones.js";
import { elementExige, html } from "../coeur/page.js";
import { feuilleDeCharte } from "../coeur/palette.js";
import { telechargerLeTableau } from "../coeur/tableau-csv.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { A4 } from "../documents/fiche-a4.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { deLEleve } from "./bilan-de-l-eleve.js";
import { nombreDObservations } from "./bilan-des-observations.js";
import { jourEntier, observationEnToutesLettres } from "./observations.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { COULEURS_CODES_RESULTAT } from "./resultats-couleurs.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** @typedef {import("./resultats.js").DisciplineDeResultats} DisciplineDeResultats */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    rendreBilan: (sousBarre: ElementDePage, zone: ElementDePage) => void, cellule: (bilan?: Omit<BilanDeResultats, "n"> | null, observations?: number) => string,
 *    celluleDe: (eleve: string, competences: Competence[]) => string,
 *    htmlClasse: (listeEleves: string[], discs: DisciplineDeResultats[]) => string,
 *    htmlEleve: (eleve: string, discs: DisciplineDeResultats[], nav: boolean) => string,
 *    navigationEleveHtml: (listeEleves: string[], eleve: string, indice: number) => string,
 *    sectionBilanEleveHtml: (eleve: string, discipline: DisciplineDeResultats, appreciation: Appreciation | null) => string,
 *    lierEleve: (zone: ElementDePage, listeEleves: string[]) => void, htmlComp: (discs: DisciplineDeResultats[]) => string,
 *    teteBilanCompetencesHtml: () => string, ligneBilanCompetenceHtml: (competence: Competence, listeEleves: string[]) => string,
 *    titrePer: () => string, legendeDesNiveauxHtml: (codes?: string[]) => string, imprimer: () => void, exporter: () => void}} MembresDuBilan */

/** La fin de l'aide sous le tableau du bilan de la classe : où sont les réglages, et ce que vaut la note au CP. */
const AIDE_NOTE_DU_BILAN =
  " Réglages : le rouage, en haut à droite. Au CP, le livret scolaire (LSU) attend un positionnement, pas une moyenne :" +
  " la note est un repère personnel.";

/** Les couleurs des pages imprimées du bilan (le texte des codes est dans resultats-couleurs.js).
 *  @type {Readonly<Record<string, string>>} */
const COULEURS_BILAN_IMPRIME = Object.freeze({
  encre: "#1d2733",
  texteSecondaire: "#5a6470",
  valeurAbsente: "#9aa3ad",
  bordure: "#b7bec7",
  pointille: "#c9cfd6",
  fondEnTete: "#eef1f5",
  fondDeBarre: "#eceff3",
});

/** La feuille de style des pages imprimées du bilan (tableau de la classe, fiche d'un élève, compétences).
 *  @param {string} codes les règles des couleurs des codes choisis (Resultats.cssCodes)
 *  @returns {string} les règles CSS, telles que la fenêtre d'impression les reçoit */
function cssImpressionBilan(codes) {
  return [
    feuilleDeCharte() + "\n",
    ".resultatsBilanTableau,.resultatsBilanClasseTableau{width:100%;border-collapse:collapse;font-size:10pt}",
    ".resultatsBilanTableau th,.resultatsBilanTableau td," +
      `.resultatsBilanClasseTableau th,.resultatsBilanClasseTableau td{border:.3mm solid ${COULEURS_BILAN_IMPRIME.bordure};padding:.8mm 1mm;line-height:1.2;text-align:center;vertical-align:middle}`,
    ".resultatsBilanBarre{white-space:nowrap}\n      .resultatsBilanTableau th:first-child,.resultatsBilanClasseTableau td:first-child{text-align:left}",
    `.resultatsBilanTableau thead th{background:${COULEURS_BILAN_IMPRIME.fondEnTete}}`,
    ".resultatsBilanTableau thead th i,.resultatsBilanClasseTitre i{display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;margin-right:1mm}",
    `\n      .resultatsBilanTableau small{display:block;font-weight:400;color:${COULEURS_BILAN_IMPRIME.texteSecondaire};font-size:8pt}`,
    // sur une seule ligne : une classe entière tient alors sur une feuille
    ".resultatsBilanTableau{font-size:9.5pt}.resultatsBilanTableau .resultatsBilanValeur small{display:inline;font-size:7.5pt}",
    ".resultatsBilanValeur>span{display:inline-flex;flex-wrap:wrap;justify-content:center;align-items:baseline;column-gap:.8mm}",
    ".resultatsBilanValeur>span>span:nth-child(2){min-width:7.5mm;text-align:right}",
    ".resultatsBilanTableau tbody th{width:1%;min-width:22mm;white-space:nowrap}.resultatsBilanTableau thead th+th{width:10%}",
    // le lien au programme se lit à l'écran, au survol : sur le papier, son dessin ne dirait rien ; le conseil n'y sert pas non plus
    ".resultatsBilanClasseTableau td svg{display:none}",
    ...Object.entries(COULEURS_CODES_RESULTAT).map(
      ([code, couleur]) => `[data-code-resultat=${code}]{color:${couleur}}`
    ),
    codes,
    // les couleurs choisies dans les réglages posent aussi un fond : le papier reste blanc, le signe suffit
    ".resultatsNiveauSigne[data-code-resultat]{background:none;white-space:nowrap}.resultatsNiveauSigne b{display:inline-block;min-width:4.4mm;text-align:left}",
    ".resultatsNiveauSigne svg{width:3mm;height:3mm;margin-right:.8mm;vertical-align:-.4mm;fill:none;stroke:currentColor;stroke-width:3}",
    "\n      *{-webkit-print-color-adjust:exact;print-color-adjust:exact}",
    `.resultatsBilanEleveEntete{display:flex;align-items:baseline;gap:5mm;border-bottom:.5mm solid ${COULEURS_BILAN_IMPRIME.encre};margin-bottom:3mm}`,
    ".resultatsBilanEleveEntete h2{margin:0;font-size:18pt}",
    "\n      .resultatsBilanEleveGroupes{columns:2;column-gap:7mm}.resultatsBilanEleveGroupes section{break-inside:avoid;margin-bottom:4mm}",
    ".resultatsBilanEleveGroupes h3{display:flex;gap:2mm;align-items:center;font-size:12pt;margin:0 0 1.5mm;border-left:1.6mm solid var(--dc);padding-left:2mm}",
    ".resultatsBilanEleveGroupes h3>span:first-child{flex:1}",
    "\n      .resultatsBilanEleveGroupes ul{list-style:none;margin:0;padding:0}",
    `.resultatsBilanEleveGroupes li{display:flex;gap:2mm;font-size:9.5pt;padding:.7mm 0;border-bottom:.2mm dotted ${COULEURS_BILAN_IMPRIME.pointille}}`,
    `.resultatsBilanEleveValeur{min-width:9mm}.resultatsBilanEleveValeur i{color:${COULEURS_BILAN_IMPRIME.valeurAbsente}}`,
    `.resultatsObservationEcrite{display:block;color:${COULEURS_BILAN_IMPRIME.texteSecondaire};font-size:9pt}`,
    // un nom de code par ligne, dans la colonne des notes posées avant
    ".resultatsNotesDAvant{display:block}",
    "\n      .resultatsBilanRemarque{margin:1.2mm 0 0;font-size:9.5pt;font-style:italic;white-space:pre-line}",
    `.resultatsBilanAppreciationGenerale{border:.4mm solid ${COULEURS_BILAN_IMPRIME.bordure};border-radius:2mm;padding:2mm 3mm;margin-top:3mm;break-inside:avoid}`,
    `.resultatsBilanAppreciationGenerale h3{margin:0 0 1mm;font-size:12pt}.resultatsBilanAppreciationGenerale h3 small{font-weight:400;color:${COULEURS_BILAN_IMPRIME.texteSecondaire}}`,
    ".resultatsBilanAppreciationGenerale p{margin:0;font-size:10.5pt;white-space:pre-line}",
    `\n      .resultatsBilanBarre span{display:inline-block;width:22mm;height:3mm;background:${COULEURS_BILAN_IMPRIME.fondDeBarre};border-radius:1mm;vertical-align:middle;margin-right:1.5mm;` +
      `overflow:hidden}`,
    `.resultatsBilanBarre i{display:block;height:100%;background:${COULEURS_BILAN_IMPRIME.texteSecondaire}}.resultatsBilanClasseTableau td.resultatsBilanNoms{font-size:8.5pt;text-align:left}`,
    ".resultatsBilanLegende{display:flex;gap:7mm;margin:3mm 0 0;font-size:9pt}",
    `.resultatsBilanClasseTitre{font-size:12pt;margin:4mm 0 1.5mm}.small{color:${COULEURS_BILAN_IMPRIME.texteSecondaire}}.pageA4>.small{display:none}`,
  ].join("");
}

/** Les codes déjà donnés à au moins un élève. @param {import("./resultats.js").DonneesDesResultats["evals"]} evals */
const codesDonnes = evals => Object.values(evals).flatMap(parEleve => Object.values(parEleve).map(({ code }) => code));

/** @type {MembresDuBilan & ThisType<ResultatsComplet>} */
const membresDuBilan = {
  /* ---------- BILAN ---------- */
  rendreBilan(sousBarre, zone) {
    const donnees = this.donnees(),
      listeEleves = OrdreDesPrenoms.eleves("resultats"),
      sousVues = { classe: "La classe", eleve: "Un élève", comp: "Par compétence" };
    // garder l'élève affiché s'il est encore dans la classe, sinon prendre le premier
    if (!this.eleve || !listeEleves.includes(this.eleve)) this.eleve = listeEleves[0] || null;
    // la barre du haut : choix de la vue, de la période, de la note et bouton Imprimer
    sousBarre.innerHTML = html`<div class="segmentsDeBoutons">${Object.entries(sousVues).map(
      ([cle, valeur]) =>
        html`<button class="${this.sousVue === cle ? "on" : ""}" data-sous-vue-resultats="${cle}">${valeur}</button>`
    )}</div>${this.segPer()}
      <span class="small">Note :</span><div class="segmentsDeBoutons">${[
        [0, "aucune"],
        [10, "sur 10"],
        [20, "sur 20"],
      ].map(
        ([valeur, libelle]) =>
          html`<button class="${donnees.note === valeur ? "on" : ""}" data-note="${valeur}">${libelle}</button>`
      )}</div>
      <span style="flex:1"></span><button class="btn actionPrincipale" id="resultatsImprimer">${svg("imprimer", "iconeSvg iconeDansTexte")}Imprimer</button>`;
    // brancher les boutons de la barre : chaque clic redessine tout l'onglet
    sousBarre.querySelectorAll("[data-sous-vue-resultats]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.sousVue = /** @type {string} */ (bouton.dataset.sousVueResultats);
          this.rendre();
        })
    );
    this.lierPer(sousBarre);
    sousBarre.querySelectorAll("[data-note]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.donnees().note = +(/** @type {string} */ (bouton.dataset.note));
          this.ecrire();
          this.rendre();
        })
    );
    elementExige("#resultatsImprimer", sousBarre).onclick = () => this.imprimer();
    // ne garder que les disciplines qui ont au moins une compétence pour la période choisie
    const discs = RES_DISC.filter(discipline => this.comps(discipline.k).length);
    if (!discs.length)
      return (zone.innerHTML = html`<div class="card seancesVide"><p>Rien à résumer : aucune compétence pour cette sélection.</p></div>`);
    // dessiner la vue choisie : un élève, toutes les compétences une à une, ou (par défaut) la classe entière
    if (this.sousVue === "eleve")
      return (
        (zone.innerHTML = html`<div class="card resultatsBilanEleve">${this.htmlEleve(/** @type {string} */ (this.eleve), discs, true)}</div>`),
        this.lierEleve(zone, listeEleves)
      );
    if (this.sousVue === "comp")
      return (zone.innerHTML = html`<div class="card resultatsBilanCompetences">${this.htmlComp(discs)}</div>`);
    const aide = html`<p class="small resultatsNoteAide">${this.aideNotation()}${donnees.note ? ` Note : la réussite rapportée à ${donnees.note}.` : ""}${AIDE_NOTE_DU_BILAN}</p>`;
    zone.innerHTML = html`<div class="card resultatsBilanClasse">${this.htmlClasse(listeEleves, discs)}</div>${this.suiviesPar("note", this.comps(null)).length ? aide : ""}`;
    // un clic sur le nom d'un élève dans le tableau ouvre sa fiche
    zone.querySelectorAll("[data-vue-eleve]").forEach(
      cellule =>
        (cellule.onclick = () => {
          this.sousVue = "eleve";
          this.eleve = /** @type {string} */ (cellule.dataset.vueEleve);
          this.rendre();
        })
    );
  },
  /** Une case du tableau de bilan : niveau, réussite et note, ou le nombre d'observations (maternelle). */
  cellule(bilan, observations = 0) {
    const observe = observations ? html`<small>${nombreDObservations(observations)}</small>` : "";
    if (!bilan) return html`<td class="resultatsBilanValeur">${observe}</td>`;
    const noteHtml = this.donnees().note ? html`<small>${this.noteTxt(bilan)}</small>` : "";
    // une seule échelle dans la case : celle du niveau ; la réussite l'accompagne, en texte ordinaire
    return html`<td class="resultatsBilanValeur"><span>${this.niveauAvecSigne(bilan.positionnement)}<span>${this.pourcentageTexte(bilan.pourcentage)}</span>${noteHtml}${observe}</span></td>`;
  },
  /** La case d'un élève pour ces compétences : ce qui est noté compte dans la réussite, ce qui est observé se compte à part. */
  celluleDe(eleve, competences) {
    return this.cellule(
      this.bilanDe(eleve, this.suiviesPar("note", competences)),
      this.nombreObservations(eleve, this.suiviesPar("observation", competences))
    );
  },
  /** Le tableau de bilan de la classe : une ligne par élève, une colonne par discipline, puis la moyenne. La vie affective n'y est
   *  pas : elle n'a rien par élève. */
  htmlClasse(listeEleves, toutes) {
    const discs = toutes.filter(({ k: cle }) =>
      this.comps(cle).some(competence => this.modeDe(competence) !== "seance")
    );
    if (!discs.length)
      return html`<p>Rien par élève pour cette sélection : la vie affective se suit par séance, dans « Par compétence ».</p>`;
    const tous = this.comps(null),
      /** Moyenne d'une ligne de bilans (les cases vides sont ignorées). */
      ligneMoy = (/** @type {Array<BilanDeResultats | null>} */ liste) => {
        const valeurs = /** @type {BilanDeResultats[]} */ (liste.filter(Boolean));
        if (!valeurs.length) return null;
        const pourcentage =
          valeurs.reduce(
            (/** @type {number} */ cumul, /** @type {BilanDeResultats} */ bilan) => cumul + bilan.pourcentage,
            0
          ) / valeurs.length;
        return { pourcentage, note: pourcentage, positionnement: this.niveau(pourcentage) };
      };
    const titreDiscipline = (/** @type {DisciplineDeResultats} */ discipline) =>
        html`<th><i style="background:${discipline.couleur}"></i>${discipline.n}<small>${this.comps(discipline.k).length} comp.</small></th>`,
      casesDeLEleve = (/** @type {string} */ eleve) => [
        ...discs.map(discipline => this.celluleDe(eleve, this.comps(discipline.k))),
        this.celluleDe(eleve, tous),
      ],
      ligneEleve = (/** @type {string} */ eleve) =>
        html`<tr><th class="resultatsLienEleve" data-vue-eleve="${eleve}">${eleve}</th>${casesDeLEleve(eleve)}</tr>`,
      moyenneDe = (/** @type {Competence[]} */ competences) =>
        this.cellule(ligneMoy(listeEleves.map(eleve => this.bilanDe(eleve, this.suiviesPar("note", competences))))),
      moyennes = [...discs.map(discipline => moyenneDe(this.comps(discipline.k))), moyenneDe(tous)];
    return html`<table class="resultatsBilanTableau"><thead><tr><th>Élève</th>${discs.map(titreDiscipline)}<th>Ensemble</th></tr></thead>
      <tbody>${listeEleves.map(ligneEleve)}</tbody>
      ${this.suiviesPar("note", tous).length ? html`<tfoot><tr><th>Moyenne de la classe</th>${moyennes}</tr></tfoot>` : ""}</table>`;
  },
  /** Le bilan d'un élève : ensemble, puis discipline par discipline avec ses compétences. */
  htmlEleve(e, discs, nav) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats"),
      i = listeEleves.indexOf(e),
      tous = this.comps(null),
      bilanTotal = this.bilanDe(e, this.suiviesPar("note", tous)),
      observations = nombreDObservations(this.nombreObservations(e, tous)),
      periodeLivret = this.per ? this.perLsuDe(this.perApp()[0]) : 0,
      appreciation = periodeLivret ? this.appr(periodeLivret, e) : null;
    const tete = nav ? this.navigationEleveHtml(listeEleves, e, i) : html`<h2>${e}</h2>`,
      ensemble = bilanTotal
        ? html`Ensemble : <b>${this.pourcentageTexte(bilanTotal.pourcentage)}</b> ${this.niveauAvecSigne(bilanTotal.positionnement)} ${this.noteTxt(bilanTotal)}`
        : observations || "Pas encore d'évaluation.",
      sections = discs.map(discipline => this.sectionBilanEleveHtml(e, discipline, appreciation)),
      generale = appreciation?.generale?.trim();
    const blocGenerale = generale
      ? html`<div class="resultatsBilanAppreciationGenerale"><h3>Appréciation générale <small>${this.perNom(periodeLivret)}</small></h3><p>${generale}</p></div>`
      : "";
    return html`<div class="resultatsBilanEleveEntete">${tete}
        <span class="resultatsBilanEleveSynthese">${ensemble}</span></div>
      <div class="resultatsBilanEleveGroupes">${sections}</div>
      ${blocGenerale}`;
  },
  /** Les flèches et la liste qui passent d'un élève à l'autre, en tête du bilan d'un élève. */
  navigationEleveHtml(listeEleves, e, i) {
    const options = listeEleves.map(eleve => html`<option${eleve === e ? html` selected` : ""}>${eleve}</option>`);
    const precedent = html`<button class="btn" data-pas-eleve="-1"${i <= 0 ? html` disabled` : ""}>${svg("precedent")}</button>`,
      suivant = html`<button class="btn" data-pas-eleve="1"${i >= listeEleves.length - 1 ? html` disabled` : ""}>${svg("suivant")}</button>`;
    return html`${precedent}<select id="resultatsChoixEleve">${options}</select>${suivant}`;
  },
  /** Une discipline dans le bilan d'un élève : sa réussite, chaque compétence et l'appréciation de la discipline. */
  sectionBilanEleveHtml(e, discipline, appreciation) {
    // une séance se fait avec la classe : chez un élève, il n'en reste que les notes posées avant
    const competences = this.comps(discipline.k).filter(
        competence => this.modeDe(competence) !== "seance" || this.codeDe(competence.id, e)
      ),
      bilan = this.bilanDe(e, this.suiviesPar("note", competences)),
      remarque = appreciation?.disciplines?.[discipline.k]?.trim();
    if (!competences.length && !remarque) return "";
    const reussite = bilan
      ? html`<b>${this.pourcentageTexte(bilan.pourcentage)}</b>${this.niveauAvecSigne(bilan.positionnement)}<small>${this.noteTxt(bilan)}</small>`
      : html`<small>${nombreDObservations(this.nombreObservations(e, competences))}</small>`;
    const lignes = competences.map(competence => this.ligneDuBilanEleveHtml(competence, e));
    return html`<section style="--dc:${discipline.couleur}"><h3><span>${discipline.n}</span>${reussite}</h3>
          <ul>${lignes}</ul>${remarque ? html`<p class="resultatsBilanRemarque">${remarque}</p>` : ""}</section>`;
  },
  /** Branche la navigation entre élèves du bilan. */
  lierEleve(zone, listeEleves) {
    elementExige("#resultatsChoixEleve", zone).onchange = evenement => {
      this.eleve = /** @type {HTMLInputElement} */ (evenement.target).value;
      this.rendre();
    };
    zone.querySelectorAll("[data-pas-eleve]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const i =
            listeEleves.indexOf(/** @type {string} */ (this.eleve)) +
            +(/** @type {string} */ (bouton.dataset.pasEleve));
          if (listeEleves[i]) {
            this.eleve = listeEleves[i];
            this.rendre();
          }
        })
    );
  },
  /** Le bilan par compétence : qui a eu quel code, et les élèves non évalués. */
  htmlComp(discs) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats");
    // par discipline, ses compétences, et qui en est à NA, à PA ou n'est pas évalué ; puis ce qui s'observe, et les séances
    const tableauDesNotes = (/** @type {Competence[]} */ competences) =>
      competences.length
        ? html`<table class="resultatsBilanClasseTableau">${this.teteBilanCompetencesHtml()}<tbody>
      ${competences.map(competence => this.ligneBilanCompetenceHtml(competence, listeEleves))}</tbody></table>`
        : "";
    const partie = (/** @type {DisciplineDeResultats} */ discipline) => {
      const competences = this.comps(discipline.k);
      return html`<h3 class="resultatsBilanClasseTitre"><i style="background:${discipline.couleur}"></i>${discipline.n}</h3>
        ${tableauDesNotes(this.suiviesPar("note", competences))}
        ${this.tableauDesObservationsHtml(this.suiviesPar("observation", competences))}
        ${this.tableauDesSeancesHtml(this.suiviesPar("seance", competences))}`;
    };
    const aide = html`<p class="small">Les colonnes « ${this.lib("NA")} » et « ${this.lib("PA")} » donnent des groupes de besoin tout prêts pour la différenciation.</p>`;
    return html`${discs.map(partie)}${this.suiviesPar("note", this.comps(null)).length ? aide : ""}`;
  },
  /** La ligne des titres d'un tableau du bilan par compétence. */
  teteBilanCompetencesHtml() {
    const colonne = (/** @type {string} */ code) => html`<th>${this.niveauAvecSigne(code)} ${this.lib(code)}</th>`;
    return html`<thead><tr><th>Compétence</th><th>Réussite</th>${colonne("NA")}${colonne("PA")}<th>Non évalués</th></tr></thead>`;
  },
  /** Une compétence du bilan : sa réussite en barre, puis qui en est à NA, à PA, et qui n'est pas évalué. */
  ligneBilanCompetenceHtml(competence, listeEleves) {
    const taux = this.tauxComp(competence),
      qui = (/** @type {string} */ code) => listeEleves.filter(eleve => this.codeDe(competence.id, eleve) === code),
      sans = listeEleves.filter(eleve => !this.codeDe(competence.id, eleve));
    const lien = competence.prog
      ? html` <span class="small" title="${PROG_PAR_ID[competence.prog]?.titre || ""}">${svg("lien")}</span>`
      : "";
    const barre = taux
      ? html`<span><i style="width:${Math.round(taux.pourcentage * 100)}%"></i></span><b>${this.pourcentageTexte(taux.pourcentage)}</b>`
      : "";
    const nonEvalues = sans.length === listeEleves.length ? "tous" : sans.join(", ");
    return html`<tr><td>${competence.lib}${lien}</td><td class="resultatsBilanBarre">${barre}</td>
          <td class="resultatsBilanNoms">${qui("NA").join(", ")}</td><td class="resultatsBilanNoms">${qui("PA").join(", ")}</td><td class="resultatsBilanNoms small">${nonEvalues}</td></tr>`;
  },
  /* ---------- impression, export ---------- */
  titrePer() {
    const titre = this.perNomLong();
    return titre.charAt(0).toUpperCase() + titre.slice(1);
  },
  /** Ce que veut dire chaque signe, sous un bilan imprimé : ceux de la notation choisie, et ceux d'une notation d'avant encore montrés. */
  legendeDesNiveauxHtml(codes) {
    const montres = codes || codesDonnes(this.donnees().evals);
    // rien n'est noté (maternelle) : aucun signe à expliquer
    if (!this.suiviesPar("note", this.comps(null)).length && !montres.some(code => code && code !== "Abs"))
      return html``;
    const niveaux = ["NA", "PA", "A", "D"].filter(code => this.cycle().includes(code) || montres.includes(code));
    return html`<p class="resultatsBilanLegende">${niveaux.map(code => html`<span>${this.niveauAvecSigne(code)} ${this.lib(code)}</span>`)}</p>`;
  },
  /** Imprime le bilan choisi (classe, élève ou compétence) en pages A4. */
  imprimer() {
    const listeEleves = OrdreDesPrenoms.eleves("resultats"),
      discs = RES_DISC.filter(discipline => this.comps(discipline.k).length);
    if (!discs.length) return;
    const css = cssImpressionBilan(this.cssCodes());
    const tete = (/** @type {string} */ titre) =>
      html`<div class="ficheA4EnTete"><h1>${titre}<small>${this.titrePer()}</small></h1><div class="ficheA4PrenomDate">${dateTexte(maintenant())}</div></div>`;
    let pages;
    if (this.sousVue === "eleve")
      pages = [
        A4.pageSuivie(
          tete("Bilan " + deLEleve(/** @type {string} */ (this.eleve))),
          html`${this.htmlEleve(/** @type {string} */ (this.eleve), discs, false)}${this.legendeDesNiveauxHtml()}`
        ),
      ];
    else if (this.sousVue === "comp")
      pages = [A4.page(html`${tete("Réussite par compétence")}${this.htmlComp(discs)}`, "paysage")];
    else
      pages = [
        A4.page(
          html`${tete("Résultats de la classe")}${this.htmlClasse(listeEleves, discs)}${this.legendeDesNiveauxHtml()}`,
          "paysage"
        ),
        ...listeEleves.map(eleve =>
          A4.pageSuivie(
            tete("Bilan " + deLEleve(eleve)),
            html`${this.htmlEleve(eleve, discs, false)}${this.legendeDesNiveauxHtml()}`
          )
        ),
      ];
    A4.imprimer("Résultats", pages, {
      orient: this.sousVue === "eleve" ? "portrait" : "paysage",
      css,
      aSuivre: true, // une classe nombreuse, une longue liste de compétences : la suite va sur une autre feuille
    });
  },
  /** Exporte les résultats en fichier CSV (une ligne par élève, une colonne par compétence). */
  exporter() {
    const listeEleves = OrdreDesPrenoms.eleves("resultats"),
      competences = this.comps(null),
      disciplinesTraitees = RES_DISC.filter(discipline => this.comps(discipline.k).length);
    // première ligne : les titres des colonnes (une par compétence, puis la réussite de chaque discipline)
    const lignes = [
      [
        "Élève",
        ...competences.map(competence => `${this.discInfo(competence.disc).n} — ${competence.lib}`),
        ...disciplinesTraitees.map(discipline => `${discipline.n} : réussite`),
      ],
    ];
    // une ligne par élève : son niveau pour chaque compétence, puis sa réussite par discipline
    listeEleves.forEach(eleve =>
      lignes.push([
        eleve,
        ...competences.map(({ id }) => {
          const observation = this.observationDe(id, eleve);
          return [this.codeDe(id, eleve), observation && observationEnToutesLettres(observation)]
            .filter(Boolean)
            .join(" ; ");
        }),
        ...disciplinesTraitees.map(discipline => {
          const bilan = this.bilanDe(eleve, this.suiviesPar("note", this.comps(discipline.k)));
          return bilan ? Math.round(bilan.pourcentage * 100) + " %" : "";
        }),
      ])
    );
    // en bas, après une ligne vide : à quel point du programme chaque compétence se rattache
    lignes.push(
      [],
      [
        "Lien au programme",
        ...competences.map(competence => (competence.prog ? PROG_PAR_ID[competence.prog]?.titre || "" : "")),
      ]
    );
    if (competences.some(({ seance }) => seance))
      lignes.push(["Séance faite", ...competences.map(({ seance }) => (seance ? jourEntier(seance) : ""))]);
    telechargerLeTableau(lignes, `resultats-${this.per ? this.pers()[this.per - 1].n : "annee"}.csv`);
  },
};

Resultats.declarerPartie(membresDuBilan);

export { cssImpressionBilan };

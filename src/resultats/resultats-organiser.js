/* Résultats, saisie « Organiser » : la liste des compétences, discipline par discipline (libellés, domaines,
   périodes, coefficients, lien au programme, ordre, suppression).
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (page, icônes) et la banque
     programme-cp.js.
   Données : lit et écrit les compétences de resultats/resultats.json (par Resultats.donnees et Resultats.ecrire).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; Resultats.rendreSaisie appelle rendreOrg quand le
     mode « Organiser » est choisi.
   Pourquoi ainsi : sortie de resultats-saisie.js (plus de 400 lignes de code). */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { jourCourt } from "./observations.js";
import { PROG_PAR_ID } from "./programme-cp.js";
import { disciplinesAProposer } from "./programmes-niveaux.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    rendreOrg: (zone: ElementDePage) => void,
 *    htmlOrg: (donnees: Donnees, competences: Competence[], coef?: boolean) => string,
 *    listeVideHtml: () => string,
 *    ligneOrg: (competence: Competence, donnees: Donnees, coef?: boolean) => string,
 *    lienDeLaLigneHtml: (programme: Attendu | "" | undefined) => string,
 *    brancherOrg: (zone: ElementDePage) => void, brancherLigneOrg: (ligne: ElementDePage) => void,
 *    brancherChampsOrg: (ligne: ElementDePage, changer: (geste: (competence: Competence) => void) => void) => void}} MembresDeLOrganisation */

/** @type {MembresDeLOrganisation & ThisType<ResultatsComplet>} */
const membresDeLOrganisation = {
  /* ---------- SAISIE · ORGANISER : la liste des compétences ---------- */
  rendreOrg(zone) {
    const donnees = this.donnees(),
      competences = this.comps(this.disc === "tout" ? null : this.disc),
      coef = this.reg().coef;
    zone.innerHTML = html`${this.htmlOrg(donnees, competences, coef)}`;
    this.brancherOrg(zone);
  },
  /* la liste des compétences, discipline par discipline */
  htmlOrg(donnees, competences, coef) {
    if (!competences.length) return html`<div class="card resultatsCompetencesCarte">${this.listeVideHtml()}</div>`;
    const titres = html`<th></th><th>Libellé (affiché dans la grille et le bilan)</th><th>Discipline · domaine</th><th>Périodes</th>${
      coef ? html`<th>Coef.</th>` : ""
    }<th>Lien au programme</th><th>Évaluées</th><th></th>`;
    return html`<div class="card resultatsCompetencesCarte"><table class="resultatsCompetencesTableau"><thead><tr>${titres}</tr></thead><tbody>
      ${competences.map(competence => this.ligneOrg(competence, donnees, coef))}</tbody></table></div>`;
  },
  /** La liste des compétences quand elle est vide pour la discipline et la période choisies. */
  listeVideHtml() {
    const precision =
      (this.disc === "tout" ? "" : " dans cette discipline") + (this.per ? " pour la " + this.perNomLong() : "");
    const aide =
      "« + Depuis le programme » propose les attendus officiels, de la petite section au CM2 ; vous choisissez ensuite le libellé.";
    return html`<div class="seancesVide"><p>Aucune compétence${precision}. ${aide}</p></div>`;
  },
  /* une ligne de la liste : déplacer, libellé, discipline et domaine, périodes, coefficient, lien, évaluations, suppression */
  ligneOrg(competence, donnees, coef) {
    const programme = competence.prog && PROG_PAR_ID[competence.prog],
      discipline = this.discInfo(competence.disc),
      n = this.nombreEvaluees(competence.id);
    const deplacer = html`<button class="btn mini" data-deplacement="-1" title="Monter (plus à gauche dans la grille)">${svg("haut")}</button><button
      class="btn mini" data-deplacement="1" title="Descendre (plus à droite dans la grille)">${svg("bas")}</button>`;
    const disciplines = disciplinesAProposer(this.niveaux(), donnees.competences).map(
      autre => html`<option value="${autre.k}"${autre.k === competence.disc ? html` selected` : ""}>${autre.n}</option>`
    );
    const domaine = html`<input class="resultatsDomaine" value="${competence.dom || ""}"
      placeholder="Domaine (facultatif)" style="border-left:4px solid ${discipline.couleur}">`;
    const coefficient = coef
      ? html`<td><input class="resultatsCoefficientLigne" type="number" min="0.5" max="10" step="0.5" value="${+(/** @type {number} */ (competence.coef)) || 1}" title="Coefficient"></td>`
      : "";
    // ce qui part avec la compétence, dit au survol du bouton
    let nombreEfface = "";
    if (n) nombreEfface = n > 1 ? ` (et ses ${n} évaluations)` : " (et son évaluation)";
    const sansNote = competence.seance ? `séance du ${jourCourt(competence.seance)}` : "—";
    const evaluees = n
      ? html`<button class="btn mini" data-voir-colonne title="Voir la colonne dans la grille">${n} ${svg("coche", "iconeSvg iconeDansTexte")}</button>`
      : html`<span class="small">${sansNote}</span>`;
    return html`<tr data-id="${competence.id}"><td class="resultatsDeplacer">${deplacer}</td>
        <td><input class="resultatsLibelle" value="${competence.lib}"></td>
        <td><select data-discipline-saisie>${disciplines}</select>${domaine}</td>
        <td class="resultatsPeriodesCompetence">${this.boutonsPer(competence)}</td>${coefficient}
        <td class="resultatsLienProgramme">${this.lienDeLaLigneHtml(programme)}</td>
        <td class="resultatsNombreEvaluations">${evaluees}</td>
        <td><button class="btn mini" data-retirer title="Supprimer${nombreEfface}">${svg("corbeille")}</button></td></tr>`;
  },
  /** Le lien au programme dans une ligne de la liste : l'attendu lié, puis « Lier » ou « Changer » et « Retirer ». */
  lienDeLaLigneHtml(programme) {
    const attendu = programme
      ? html`<span title="${programme.n + " · " + programme.dom + " : " + programme.titre}">${this.badgeNiv(programme.n)}${svg("lien", "iconeSvg iconeDansTexte")}${programme.titre}</span>`
      : html`<span class="small">—</span>`;
    const retirer = programme
      ? html`<button class="btn mini" data-delier title="Retirer le lien">${svg("fermer")}</button>`
      : "";
    return html`${attendu}<button class="btn mini" data-lier>${programme ? "Changer" : "Lier"}</button>${retirer}`;
  },
  /* gestes de la liste : saisie au clavier sans raccourcis de l'appli, puis une ligne après l'autre */
  brancherOrg(zone) {
    zone.onkeydown = evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).matches("input,select,textarea")) evenement.stopPropagation();
    };
    zone.querySelectorAll("tr[data-id]").forEach(ligne => this.brancherLigneOrg(ligne));
  },
  /** Branche les gestes d'une ligne de la liste. La compétence est redemandée à chaque geste : les résultats ont pu être
   *  repris du dossier depuis que la ligne est dessinée. */
  brancherLigneOrg(ligne) {
    const id = /** @type {string} */ (ligne.dataset.id);
    /** Change la compétence de la ligne et l'enregistre (rien si elle a été supprimée sur un autre poste). */
    const changer = (/** @type {(competence: Competence) => void} */ geste) => {
      const competence = this.competence(id);
      if (!competence) return;
      geste(competence);
      this.ecrire();
    };
    /** Change la compétence, puis redessine la liste : la ligne change de place, de groupe ou de lien. */
    const changerEtRedessiner = (/** @type {(competence: Competence) => void} */ geste) => {
      changer(geste);
      this.rendre();
    };
    this.brancherChampsOrg(ligne, changer);
    elementExige("[data-discipline-saisie]", ligne).onchange = evenement =>
      changerEtRedessiner(competence => (competence.disc = /** @type {HTMLInputElement} */ (evenement.target).value));
    ligne
      .querySelectorAll("[data-deplacement]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            changerEtRedessiner(competence =>
              this.echangerComp(competence, +(/** @type {string} */ (bouton.dataset.deplacement)))
            ))
      );
    // lien au programme : choisir un attendu, ou retirer le lien
    elementExige("[data-lier]", ligne).onclick = async () => {
      const attendusChoisis = await this.choisirProg({ un: true, disc: this.competence(id)?.disc });
      if (!attendusChoisis?.length) return;
      changerEtRedessiner(competence => this.lierProg(competence, PROG_PAR_ID[attendusChoisis[0]]));
    };
    $("[data-delier]", ligne)?.addEventListener("click", () =>
      changerEtRedessiner(competence => this.retirerLien(competence))
    );
    $("[data-voir-colonne]", ligne)?.addEventListener("click", () => {
      this.mode = "eval";
      this.disc = this.competence(id)?.disc || this.disc;
      this.rendre();
    });
    // supprimer : la confirmation n'est demandée que s'il y a des évaluations
    elementExige("[data-retirer]", ligne).onclick = () => {
      const competence = this.competence(id);
      if (competence) this.supprimerComp(competence, this.nombreEvaluees(id));
    };
  },
  /** Les champs d'une ligne, enregistrés dès qu'ils changent, sans redessiner : libellé (vidé, il garde l'ancien),
   *  domaine, périodes, coefficient (entre 0,5 et 10, remis à 1 s'il est illisible ; colonne absente selon les réglages). */
  brancherChampsOrg(ligne, changer) {
    elementExige(".resultatsLibelle", ligne).onchange = evenement =>
      changer(competence => {
        competence.lib = /** @type {HTMLInputElement} */ (evenement.target).value.trim() || competence.lib;
      });
    elementExige(".resultatsDomaine", ligne).onchange = evenement =>
      changer(competence => {
        competence.dom = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
      });
    ligne.querySelectorAll("[data-periode]").forEach(
      bouton =>
        (bouton.onclick = () =>
          changer(competence => {
            const per = new Set(competence.per || []);
            bouton.classList.toggle("on", this.basculerPer(per, +(/** @type {string} */ (bouton.dataset.periode))));
            competence.per = [...per].sort();
          }))
    );
    $(".resultatsCoefficientLigne", ligne)?.addEventListener("change", evenement => {
      const champ = /** @type {HTMLInputElement} */ (evenement.target),
        coef = Math.min(10, Math.max(0.5, +champ.value || 1));
      champ.value = String(coef);
      changer(competence => (competence.coef = coef));
    });
  },
};

Resultats.declarerPartie(membresDeLOrganisation);

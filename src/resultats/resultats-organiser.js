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
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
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
 *    brancherOrg: (zone: ElementDePage, donnees: Donnees) => void,
 *    brancherLigneOrg: (ligne: ElementDePage, competence: Competence, donnees: Donnees) => void}} MembresDeLOrganisation */

/** @type {MembresDeLOrganisation & ThisType<ResultatsComplet>} */
const membresDeLOrganisation = {
  /* ---------- SAISIE · ORGANISER : la liste des compétences ---------- */
  rendreOrg(zone) {
    const donnees = this.donnees(),
      competences = this.comps(this.disc === "tout" ? null : this.disc),
      coef = this.reg().coef;
    zone.innerHTML = html`${this.htmlOrg(donnees, competences, coef)}`;
    this.brancherOrg(zone, donnees);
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
      n = Object.keys(donnees.evals[competence.id] || {}).length;
    const deplacer = html`<button class="btn mini" data-deplacement="-1" title="Monter (plus à gauche dans la grille)">${svg("haut")}</button><button
      class="btn mini" data-deplacement="1" title="Descendre (plus à droite dans la grille)">${svg("bas")}</button>`;
    const disciplines = RES_DISC.map(
      autre => html`<option value="${autre.k}"${autre.k === competence.disc ? html` selected` : ""}>${autre.n}</option>`
    );
    const domaine = html`<input class="resultatsDomaine" value="${competence.dom || ""}"
      placeholder="Domaine (facultatif)" style="border-left:4px solid ${discipline.couleur}">`;
    const coefficient = coef
      ? html`<td><input class="resultatsCoefficientLigne" type="number" min="0.5" max="10" step="0.5" value="${+(/** @type {number} */ (competence.coef)) || 1}" title="Coefficient"></td>`
      : "";
    const evaluees = n
      ? html`<button class="btn mini" data-voir-colonne title="Voir la colonne dans la grille">${n} ${svg("coche", "iconeSvg iconeDansTexte")}</button>`
      : html`<span class="small">—</span>`;
    return html`<tr data-id="${competence.id}"><td class="resultatsDeplacer">${deplacer}</td>
        <td><input class="resultatsLibelle" value="${competence.lib}"></td>
        <td><select data-discipline-saisie>${disciplines}</select>${domaine}</td>
        <td class="resultatsPeriodesCompetence">${this.boutonsPer(competence)}</td>${coefficient}
        <td class="resultatsLienProgramme">${this.lienDeLaLigneHtml(programme)}</td>
        <td class="resultatsNombreEvaluations">${evaluees}</td>
        <td><button class="btn mini" data-retirer title="Supprimer${n ? ` (et ses ${n} évaluations)` : ""}">${svg("corbeille")}</button></td></tr>`;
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
  brancherOrg(zone, donnees) {
    zone.onkeydown = evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).matches("input,select,textarea")) evenement.stopPropagation();
    };
    const trouve = (/** @type {string} */ id) => donnees.competences.find(competence => competence.id === id);
    zone
      .querySelectorAll("tr[data-id]")
      .forEach(ligne =>
        this.brancherLigneOrg(
          ligne,
          /** @type {Competence} */ (trouve(/** @type {string} */ (ligne.dataset.id))),
          donnees
        )
      );
  },
  /* gestes d'une ligne de la liste (c : sa compétence, d : les résultats) */
  brancherLigneOrg(ligne, competence, donnees) {
    // libellé, domaine : enregistrés dès que le champ change (un libellé vidé garde l'ancien)
    elementExige(".resultatsLibelle", ligne).onchange = evenement => {
      competence.lib = /** @type {HTMLInputElement} */ (evenement.target).value.trim() || competence.lib;
      this.ecrire(true);
    };
    elementExige(".resultatsDomaine", ligne).onchange = evenement => {
      competence.dom = /** @type {HTMLInputElement} */ (evenement.target).value.trim();
      this.ecrire(true);
    };
    // changer de discipline : la compétence passe dans un autre groupe de la liste, donc on redessine
    elementExige("[data-discipline-saisie]", ligne).onchange = evenement => {
      competence.disc = /** @type {HTMLInputElement} */ (evenement.target).value;
      this.ecrire(true);
      this.rendre();
    };
    // périodes : un bouton par période, allumé ou éteint
    ligne.querySelectorAll("[data-periode]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const per = new Set(competence.per || []);
          bouton.classList.toggle("on", this.basculerPer(per, +(/** @type {string} */ (bouton.dataset.periode))));
          competence.per = [...per].sort();
          this.ecrire(true);
        })
    );
    // coefficient (colonne absente selon les réglages) : entre 0,5 et 10, remis à 1 s'il est illisible
    $(".resultatsCoefficientLigne", ligne)?.addEventListener("change", evenement => {
      competence.coef = Math.min(10, Math.max(0.5, +(/** @type {HTMLInputElement} */ (evenement.target).value) || 1));
      /** @type {HTMLInputElement} */ (evenement.target).value = /** @type {string} */ (
        /** @type {unknown} */ (competence.coef)
      );
      this.ecrire(true);
    });
    ligne.querySelectorAll("[data-deplacement]").forEach(
      bouton =>
        (bouton.onclick = () => {
          if (!this.echangerComp(competence, +(/** @type {string} */ (bouton.dataset.deplacement)))) return;
          this.ecrire(true);
          this.rendre();
        })
    );
    // lien au programme : choisir un attendu, ou retirer le lien
    elementExige("[data-lier]", ligne).onclick = async () => {
      const attendusChoisis = await this.choisirProg({ un: true, disc: competence.disc });
      if (!attendusChoisis?.length) return;
      this.lierProg(competence, PROG_PAR_ID[attendusChoisis[0]]);
      this.ecrire(true);
      this.rendre();
    };
    $("[data-delier]", ligne)?.addEventListener("click", () => {
      this.retirerLien(competence);
      this.ecrire(true);
      this.rendre();
    });
    $("[data-voir-colonne]", ligne)?.addEventListener("click", () => {
      this.mode = "eval";
      this.disc = competence.disc;
      this.rendre();
    });
    // supprimer : la confirmation n'est demandée que s'il y a des évaluations
    elementExige("[data-retirer]", ligne).onclick = () =>
      this.supprimerComp(competence, Object.keys(donnees.evals[competence.id] || {}).length);
  },
};

Resultats.declarerPartie(membresDeLOrganisation);

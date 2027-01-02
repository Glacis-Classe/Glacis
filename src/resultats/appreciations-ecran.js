/* Résultats · appréciations : l'écran. Élève par élève, ou discipline par discipline pour toute la classe : le
   champ de l'appréciation générale (1 500 caractères au plus) et celui de chaque discipline (600 au plus), le
   positionnement calculé d'après la grille (NA, PA, A, D) et corrigeable, la pastille d'état et le compteur de bilans.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (page, icônes, stockage),
     eleves/ (la liste de la classe), appreciations.js et propositions-menu.js (le menu « Amorces »).
   Données : lit et écrit les appréciations de resultats/resultats.json (par Resultats.appr et Resultats.ecrire).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; Resultats.rendre appelle rendreAppr ; la rédaction
     (propositions, « à finir », suppressions) est dans appreciations-redaction.js.
   Pourquoi ainsi : sortie de appreciations.js (plus de 400 lignes de code) ; les gros gabarits sont coupés en petites
     méthodes qui rendent chacune un morceau de HTML. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { autresPeriodesHtml, brancherLesAutresPeriodes } from "./appreciations-autres-periodes.js";
import { ecrireDansLeChamp, LSU_POS } from "./appreciations.js";
import { nombreDObservations } from "./bilan-des-observations.js";
import {
  boutonCopierHtml,
  boutonCopierOuImprimerHtml,
  brancherCopier,
  brancherCopierOuImprimer,
} from "./copier-ou-imprimer.js";
import { textesDesAutresDecoupages } from "./decoupages.js";
import { LSU_LIM, Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./appreciations.js").CompteurDuLivret} CompteurDuLivret */
/** @typedef {import("./appreciations.js").ChampDAppreciation} ChampDAppreciation */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    rendreAppr: (sousBarre: ElementDePage, zone: ElementDePage) => void,
 *    champ: (reglages: {e: string, k: string, i: number, valeur?: string, titreHtml?: string, indication?: string}) => string,
 *    choisirPosition: (e: string, x: Discipline, i: number) => string,
 *    chipPos: (e: string, k: string, i: number) => string,
 *    apprParEleve: (zone: ElementDePage, i: number, discs: Discipline[]) => void,
 *    teteEleveHtml: (listeEleves: string[], n: number, i: number, appreciation: Appreciation) => string,
 *    sectionDisciplineHtml: (e: string, discipline: Discipline, i: number, appreciation: Appreciation) => string,
 *    ligneParDisciplineHtml: (eleve: string, k: string, x: Discipline | null, i: number, discs: Discipline[]) => string,
 *    apprParDisc: (zone: ElementDePage, i: number, discs: Discipline[]) => void,
 *    lierChamps: (zone: ElementDePage, i: number, discs: Discipline[]) => void,
 *    suivreLePositionnement: (zone: ElementDePage, e: string, k: string, i: number) => void}} MembresDeLEcranDesAppreciations */

/** La pastille du compteur de bilans complets, dans la barre de l'onglet. */
function compteurDuLivretHtml(/** @type {CompteurDuLivret} */ compteurLivret) {
  const complet = compteurLivret.ok === compteurLivret.n && compteurLivret.n;
  const infoBulle =
    "Pastille verte : bilan complet (appréciation générale et au moins trois disciplines positionnées). Orange : marqué « à finir ». Vide : pas fini.";
  return html`<span class="resultatsLivretCompteur${complet ? " ok" : ""}" title="${infoBulle}">${compteurLivret.texte}</span>`;
}
/** Les deux boutons « pour toute la page » de l'écran par discipline : proposer un brouillon partout, tout supprimer. */
function boutonsTousPageHtml() {
  const proposer = "Écrire un brouillon pour chaque élève dont le champ est encore vide, d'après ses résultats";
  const supprimer = "Supprimer les remarques de tous les élèves sur cette page (une confirmation est demandée)";
  return boutonsTousHtml(proposer, supprimer);
}
/** Les deux boutons « pour tout l'élève » : proposer un brouillon partout, tout supprimer. */
function boutonsTousEleveHtml() {
  const proposer = "Écrire un brouillon dans chaque champ encore vide de cet élève, d'après ses résultats";
  const supprimer = "Supprimer toutes les remarques de cet élève pour cette période (une confirmation est demandée)";
  return boutonsTousHtml(proposer, supprimer);
}
/** Ajoute une amorce là où est le curseur, séparée de ses voisins par une espace. @param {HTMLTextAreaElement} zoneTexte @param {string} amorce */
function insererAuCurseur(zoneTexte, amorce) {
  const curseur = zoneTexte.selectionStart ?? zoneTexte.value.length,
    avant = zoneTexte.value.slice(0, curseur),
    apres = zoneTexte.value.slice(curseur),
    sep = avant && !/\s$/.test(avant) ? " " : "";
  ecrireDansLeChamp(zoneTexte, avant + sep + amorce + (apres && !/^\s/.test(apres) ? " " : "") + apres);
}
/** Le sélecteur du champ d'appréciation d'un élève (`e`) pour une rubrique (`k`). */
const selecteurDuChamp = (/** @type {string} */ e, /** @type {string} */ k) =>
  `.resultatsAppreciationChamp[data-eleve="${CSS.escape(e)}"][data-cle-appreciation="${k}"]`;
/** Les deux boutons « pour tous » (proposer un brouillon dans les champs vides, tout supprimer), avec leurs info-bulles. */
function boutonsTousHtml(/** @type {string} */ proposer, /** @type {string} */ supprimer) {
  const boutonProposer = html`<button class="btn mini resultatsProposerTous" data-proposer-tous title="${proposer}">${svg("ampoule")} Proposer pour les champs vides</button>`;
  return html`${boutonProposer}<button class="btn mini resultatsSupprimerTous" data-supprimer-tous title="${supprimer}">${svg("corbeille")} Tout supprimer</button>`;
}

/** Donne à une zone de texte la hauteur de ce qu'elle contient. @param {HTMLTextAreaElement} zoneTexte */
function grandirAvecLeTexte(zoneTexte) {
  zoneTexte.style.height = "auto";
  zoneTexte.style.height = Math.min(zoneTexte.scrollHeight + 3, 360) + "px";
}

/** @type {MembresDeLEcranDesAppreciations & ThisType<ResultatsComplet>} */
const membresDeLEcranDesAppreciations = {
  /* ---------- APPRÉCIATIONS ---------- */
  rendreAppr(sousBarre, zone) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats"),
      decoupage = this.decoupe(),
      nombrePeriodes = decoupage.periodes.length;
    // période du livret : à défaut (ou si le découpage a changé), la période en cours
    if (!this.perA || this.perA > nombrePeriodes) this.perA = this.perLsuDe(this.periodeActuelle()) || 1;
    const i = this.perA,
      discs = this.discsLsu(i),
      compteurLivret = this.compteur(i, discs);
    // la barre du haut : périodes, « par élève / par discipline », compteur de bilans complets
    const periode = (/** @type {unknown} */ _, /** @type {number} */ indice) => {
      const infoBulle = `${decoupage.n} : périodes P${decoupage.periodes[indice].join(", P")} de l'appli`;
      return html`<button class="${i === indice + 1 ? "on" : ""}" data-periode-appreciation="${indice + 1}" title="${infoBulle}">${this.perNom(indice + 1)}</button>`;
    };
    sousBarre.innerHTML = html`<div class="segmentsDeBoutons">${decoupage.periodes.map(periode)}</div>
      <div class="segmentsDeBoutons">${[
        ["eleve", "Par élève"],
        ["disc", "Par discipline"],
      ].map(
        ([cle, libelle]) =>
          html`<button class="${this.modeAppreciations === cle ? "on" : ""}" data-mode-appreciation="${cle}">${libelle}</button>`
      )}</div>
      ${compteurDuLivretHtml(compteurLivret)}`;
    // brancher la barre : chaque choix redessine l'onglet
    sousBarre.querySelectorAll("[data-periode-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.perA = +(/** @type {string} */ (bouton.dataset.periodeAppreciation));
          this.rendre();
        })
    );
    sousBarre.querySelectorAll("[data-mode-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.modeAppreciations = /** @type {string} */ (bouton.dataset.modeAppreciation);
          this.rendre();
        })
    );
    // sans élèves, il n'y a rien à apprécier
    if (!listeEleves.length)
      return (zone.innerHTML = html`<div class="card seancesVide"><p>La liste de la classe est vide : ajoutez les élèves dans « Élèves ».</p></div>`);
    // en écrivant dans un champ, les touches ne remontent pas aux raccourcis de la page
    zone.onkeydown = evenement => {
      if (/** @type {HTMLElement} */ (evenement.target).matches("input,select,textarea")) evenement.stopPropagation();
    };
    // dessiner l'écran choisi, puis brancher ses champs de texte
    if (this.modeAppreciations === "disc") this.apprParDisc(zone, i, discs);
    else this.apprParEleve(zone, i, discs);
    this.lierChamps(zone, i, discs);
    const eleveAffiche = this.modeAppreciations === "disc" ? null : this.eleve;
    brancherCopierOuImprimer(elementExige("[data-copier-ou-imprimer]", zone), eleveAffiche, i);
  },
  /* une zone de texte avec son compteur et ses amorces */
  champ({ e, k, i, valeur: valeur = "", titreHtml = "", indication: aide = "" }) {
    const max = k === "g" ? LSU_LIM.generale : LSU_LIM.discipline;
    const proposer = html`<button class="btn mini resultatsProposer"
        title="Écrire un brouillon d'après les résultats de l'élève (réussites, points à consolider, évolution)">${svg("ampoule")} Proposer</button>`,
      phrases = this.amorcesHtml(k, e, i),
      // sans aucune phrase à proposer (la vie affective), pas de menu
      amorces = String(phrases)
        ? html`<select class="resultatsAmorceChoix" title="Insérer une amorce, à reprendre avec vos mots"><option value="">Amorces…</option>${phrases}</select>`
        : "",
      compteur = html`<span class="resultatsCompteur${valeur.length > max * 0.9 ? " haut" : ""}">${valeur.length} / ${max}</span>`,
      supprimer = html`<button class="btn mini seanceSupprimer" title="Supprimer cette remarque (Ctrl+Z dans la case la remet)" \
        aria-label="Supprimer cette remarque">${svg("corbeille")}</button>`;
    return html`<div class="resultatsAppreciationChamp${valeur.trim() ? "" : " vide"}"
      data-eleve="${e}" data-cle-appreciation="${k}">${titreHtml ? html`<div class="resultatsAppreciationTitre">${html.brut(titreHtml)}</div>` : ""}
      <textarea maxlength="${max}" rows="${k === "g" ? 4 : 2}" placeholder="${aide}">${valeur}</textarea>
      <div class="resultatsAppreciationOutils">${proposer}${amorces}<span style="flex:1"></span>${boutonCopierHtml()}${compteur}${supprimer}</div>
      ${autresPeriodesHtml(textesDesAutresDecoupages(this.donnees(), i, e, k))}</div>`;
  },
  /** Le sélecteur de positionnement d'une discipline (calculé ou choisi) pour un élève. */
  choisirPosition(e, x, i) {
    const auto = this.positionnementCalcule(e, x.k, i),
      man = this.appr(i, e)?.positionnements?.[x.k] || "";
    return html`<label class="resultatsPosition" data-eleve="${e}" data-cle-appreciation="${x.k}"><select title="Positionnement dans le livret : calculé d'après la grille, ou choisi">
      <option value="">${auto ? `calculé : ${this.sig(auto)}` : "calculé : —"}</option>${Object.entries(LSU_POS).map(
        ([code, libelle]) =>
          html`<option value="${code}"${man === code ? html` selected` : ""}>${code === "NE" ? "" : this.sig(code) + " — "}${libelle}</option>`
      )}</select>${this.chipPos(e, x.k, i)}</label>`;
  },
  chipPos(e, k, i) {
    const position = this.positionnementRetenu(e, k, i);
    return html`<span class="resultatsPositionPastille">${position === "NE" ? html`<b class="resultatsPastille" data-code-resultat="Abs">NE</b>` : this.chip(position)}</span>`;
  },
  /** L'écran « Par élève » : la liste des élèves et les champs d'appréciation de l'élève choisi. */
  apprParEleve(zone, i, discs) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats");
    // garder l'élève affiché s'il est toujours dans la classe, sinon prendre le premier
    if (!this.eleve || !listeEleves.includes(this.eleve)) this.eleve = listeEleves[0];
    const e = this.eleve,
      appreciation = this.appr(i, e) || { generale: "", disciplines: {}, positionnements: {} },
      n = listeEleves.indexOf(e);
    // à gauche la liste des élèves (avec pastille d'avancement), à droite l'appréciation générale puis une section par discipline
    const liste = listeEleves.map(
      eleve =>
        html`<button class="${eleve === e ? "on" : ""}" data-eleve-appreciation="${eleve}"><span>${eleve}</span>${this.pastille(eleve, i, discs)}</button>`
    );
    const generale = this.champ({
      e,
      k: "g",
      i,
      valeur: appreciation.generale,
      titreHtml: html`<b>Appréciation générale</b>`,
      indication: "Progrès, attitude, réussites, conseils pour la suite…",
    });
    const sections = discs.length
      ? discs.map(discipline => this.sectionDisciplineHtml(e, discipline, i, appreciation))
      : html`<p class="small">Aucune compétence pour cette période : ajoutez-en dans « Saisie ».</p>`;
    zone.innerHTML = html`<div class="resultatsAppreciations"><nav class="card resultatsAppreciationListe">${liste}</nav>
      <div class="card resultatsAppreciationEleve">${this.teteEleveHtml(listeEleves, n, i, appreciation)}
        ${generale}
        ${sections}
      </div></div>`;
    // choisir un élève dans la liste
    zone.querySelectorAll("[data-eleve-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.eleve = /** @type {string} */ (bouton.dataset.eleveAppreciation);
          this.rendre();
        })
    );
    // boutons de l'élève : brouillons pour les champs vides, tout supprimer, marque « à finir » et son rappel
    elementExige("[data-proposer-tous]", zone).onclick = () =>
      this.proposerVides(
        /** @type {ChampDAppreciation[]} */ ([["g", e], ...discs.map(discipline => [discipline.k, e])]),
        i
      );
    elementExige("[data-supprimer-tous]", zone).onclick = () =>
      this.supprimerRemarques(
        /** @type {ChampDAppreciation[]} */ ([["g", e], ...discs.map(discipline => [discipline.k, e])]),
        i,
        `de ${e}`
      );
    elementExige("[data-fin]", zone).onclick = () => this.aFinir(e, i, appreciation.rappel == null);
    $("[data-rap]", zone)?.addEventListener("click", () => this.aFinir(e, i, true));
    // flèches : élève précédent ou suivant (rien aux extrémités de la liste)
    zone.querySelectorAll("[data-pas-eleve]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const x = listeEleves[n + +(/** @type {string} */ (bouton.dataset.pasEleve))];
          if (x) {
            this.eleve = x;
            this.rendre();
          }
        })
    );
  },
  /** La tête de l'écran d'un élève : flèches, nom, marque « à finir » et son rappel, période, et les boutons qui
   *  proposent ou suppriment toutes ses remarques. */
  teteEleveHtml(listeEleves, n, i, appreciation) {
    const e = listeEleves[n],
      aFinir = appreciation.rappel != null;
    const fleches = [
      html`<button class="btn" data-pas-eleve="-1"${n <= 0 ? html` disabled` : ""}>${svg("precedent")}</button><h2>${e}</h2>`,
      html`<button class="btn" data-pas-eleve="1"${n >= listeEleves.length - 1 ? html` disabled` : ""}>${svg("suivant")}</button>`,
    ];
    const titreFin = aFinir
      ? "Retirer la marque : la pastille redevient verte (bilan complet) ou vide"
      : "Marquer cet élève « à finir » : la pastille passe à l'orange, avec un rappel";
    const libelleFin = aFinir ? html`${svg("coche")} Retirer « à finir »` : "Marquer « à finir »";
    const marque = html`<button class="btn mini resultatsAFinir${aFinir ? " on" : ""}" data-fin title="${titreFin}">${libelleFin}</button>`,
      rappel = aFinir
        ? html`<button class="resultatsRappel" data-rap title="Modifier le rappel">${appreciation.rappel || "À finir"}</button>`
        : "";
    const periode = html`<span class="small">${this.perNom(i)} · d'après la grille (P${this.decoupe().periodes[i - 1].join(", P")})</span>`;
    return html`<div class="resultatsAppreciationEntete">${fleches}
        ${marque}
        ${rappel}
        <span style="flex:1"></span>${boutonCopierOuImprimerHtml()}</div>
      <div class="resultatsAppreciationEntete">${periode}<span style="flex:1"></span>${boutonsTousEleveHtml()}</div>`;
  },
  /** Une discipline dans l'écran d'un élève : sa réussite, son positionnement et son appréciation. */
  sectionDisciplineHtml(e, discipline, i, appreciation) {
    const competences = this.compsLsu(discipline.k, i),
      bilan = this.bilanDe(e, this.suiviesPar("note", competences)), // ce qui s'observe n'a pas de réussite
      pluriel = /** @type {number} */ (bilan?.n) > 1 ? "s" : "";
    const reussite = [
      nombreDObservations(this.nombreObservations(e, competences)),
      bilan && `${bilan.n} évaluation${pluriel} · réussite ${this.pourcentageTexte(bilan.pourcentage)}`,
    ].filter(Boolean);
    if (!reussite.length && competences.some(({ seance }) => seance)) reussite.push("séance faite avec la classe");
    if (!reussite.length) reussite.push(this.bilanDe(e, competences) ? "notes posées avant" : "pas encore évalué");
    const champ = this.champ({
      e,
      k: discipline.k,
      i,
      valeur: appreciation.disciplines?.[discipline.k] || "",
      indication: `Appréciation en ${discipline.n.toLowerCase()} (facultative)`,
    });
    const entete = html`<b>${discipline.n}</b><span class="small">${reussite.join(" · ")}</span><span style="flex:1"></span>${this.choisirPosition(e, discipline, i)}`;
    return html`<section class="resultatsAppreciationDiscipline" style="--dc:${discipline.couleur}"><div class="resultatsAppreciationTitre">${entete}</div>
            ${champ}</section>`;
  },
  /** Une ligne de l'écran « Par discipline » : l'élève, sa pastille, son positionnement et son champ. */
  ligneParDisciplineHtml(eleve, k, x, i, discs) {
    const appreciation = this.appr(i, eleve),
      generale = k === "g";
    const pastille = html`<button class="resultatsPastilleAFinir" data-eleve-a-finir="${eleve}" title="Clic : marquer ou retirer « à finir »">${this.pastille(eleve, i, discs)}</button>`;
    const entete = html`<span>${eleve}</span>${pastille}${x ? this.choisirPosition(eleve, x, i) : ""}`;
    const champ = this.champ({
      e: eleve,
      k,
      i,
      valeur: generale ? appreciation?.generale || "" : appreciation?.disciplines?.[k] || "",
      indication: generale
        ? "Appréciation générale"
        : `Appréciation en ${/** @type {Discipline} */ (x).n.toLowerCase()}`,
    });
    return html`<tr><th>${entete}</th><td>${champ}</td></tr>`;
  },
  /** L'écran « Par discipline » : une discipline à la fois, tous les élèves. */
  apprParDisc(zone, i, discs) {
    const listeEleves = OrdreDesPrenoms.eleves("resultats");
    if (this.discA !== "g" && !discs.some(discipline => discipline.k === this.discA)) this.discA = "g";
    const k = this.discA,
      x = k === "g" ? null : this.discInfo(k);
    // dessiner : un onglet par discipline, la barre de la page, une ligne par élève
    const ongletDiscipline = (/** @type {Discipline} */ discipline) =>
      html`<button class="${k === discipline.k ? "on" : ""}" data-discipline-appreciation="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}</button>`;
    const onglets = html`<button class="${k === "g" ? "on" : ""}" data-discipline-appreciation="g">Appréciation générale</button>${discs.map(ongletDiscipline)}`;
    const titrePage = k === "g" ? "Appréciation générale" : /** @type {Discipline} */ (x).n;
    zone.innerHTML = html`<div class="card resultatsAppreciationCarte"><div class="segmentsDeBoutons resultatsDisciplines">${onglets}</div>
      <div class="resultatsAppreciationBarre"><span class="small">${titrePage} · ${this.perNom(i)}</span><span style="flex:1"></span>${boutonsTousPageHtml()}${boutonCopierOuImprimerHtml()}</div>
      <table class="resultatsAppreciationTableau"${x ? html` style="--dc:${x.couleur}"` : ""}><tbody>${listeEleves.map(
        eleve => this.ligneParDisciplineHtml(eleve, k, x, i, discs)
      )}</tbody></table></div>`;
    // brancher : changer de discipline, proposer ou supprimer pour toute la page, marquer « à finir »
    zone.querySelectorAll("[data-discipline-appreciation]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.discA = /** @type {string} */ (bouton.dataset.disciplineAppreciation);
          this.rendre();
        })
    );
    elementExige("[data-proposer-tous]", zone).onclick = () =>
      this.proposerVides(/** @type {ChampDAppreciation[]} */ (listeEleves.map(eleve => [k, eleve])), i);
    elementExige("[data-supprimer-tous]", zone).onclick = () =>
      this.supprimerRemarques(
        /** @type {ChampDAppreciation[]} */ (listeEleves.map(eleve => [k, eleve])),
        i,
        k === "g"
          ? "d'appréciation générale de la classe"
          : `de ${/** @type {Discipline} */ (x).n.toLowerCase()} de la classe`
      );
    zone
      .querySelectorAll("[data-eleve-a-finir]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            this.aFinir(
              /** @type {string} */ (bouton.dataset.eleveAFinir),
              i,
              this.appr(i, /** @type {string} */ (bouton.dataset.eleveAFinir))?.rappel == null,
              false
            ))
      );
  },
  /* enregistrement au fil de la frappe ; pastilles d'avancement à jour */
  lierChamps(zone, i, discs) {
    const periode = this.perNom(i); // celle qu'on a sous les yeux, même si un autre poste change de découpage
    /** Met à jour la pastille d'avancement de l'élève et le compteur de bilans complets. */
    const etat = (/** @type {string} */ e) => {
      zone
        .querySelectorAll(
          `[data-eleve-appreciation="${CSS.escape(e)}"] .resultatsEtatAppreciation, [data-eleve-a-finir="${CSS.escape(e)}"] .resultatsEtatAppreciation`
        )
        .forEach(pastille => (pastille.outerHTML = html`${this.pastille(e, i, discs)}`));
      const compteur = this.compteur(i, discs),
        zoneCompteur = $(".resultatsLivretCompteur");
      if (zoneCompteur) {
        zoneCompteur.textContent = compteur.texte;
        zoneCompteur.classList.toggle("ok", compteur.ok === compteur.n && compteur.n > 0);
      }
    };
    zone.querySelectorAll(".resultatsAppreciationChamp").forEach(zoneChamp => {
      const e = /** @type {string} */ (zoneChamp.dataset.eleve),
        k = /** @type {string} */ (zoneChamp.dataset.cleAppreciation),
        zoneTexte = /** @type {HTMLTextAreaElement} */ ($("textarea", zoneChamp)),
        compteur = /** @type {ElementDePage} */ ($(".resultatsCompteur", zoneChamp)),
        max = +zoneTexte.maxLength;
      if (zoneTexte.value) requestAnimationFrame(() => grandirAvecLeTexte(zoneTexte));
      zoneTexte.oninput = () => {
        if (!this.encoreUnEleve(e)) return;
        grandirAvecLeTexte(zoneTexte);
        const appreciation = this.appr(periode, e, true);
        if (k === "g") appreciation.generale = zoneTexte.value;
        else appreciation.disciplines[k] = zoneTexte.value;
        compteur.textContent = `${zoneTexte.value.length} / ${max}`;
        compteur.classList.toggle("haut", zoneTexte.value.length > max * 0.9);
        // la proposition ouverte dit « Utiliser » sur un champ vide, « Remplacer » ou « Ajouter » dès qu'il a du texte
        const etaitVide = zoneChamp.classList.contains("vide"),
          estVide = zoneChamp.classList.toggle("vide", !zoneTexte.value.trim());
        if (estVide !== etaitVide && $(".resultatsPropositionAffichee", zoneChamp))
          this.panneauProposition(zoneChamp, e, k, i);
        this.ecrire();
        if (k === "g") etat(e);
      };
      /* supprimer une remarque : tout de suite, par l'annulation du navigateur, sans message : Ctrl+Z dans la case la remet */
      elementExige(".seanceSupprimer", zoneChamp).onclick = () => {
        if (!zoneTexte.value) return;
        zoneTexte.focus();
        zoneTexte.select();
        if (!document.execCommand("delete")) {
          zoneTexte.value = "";
          zoneTexte.oninput?.(new InputEvent("input"));
        }
      };
      const menu = $(".resultatsAmorceChoix", zoneChamp);
      if (menu)
        menu.onchange = evenement => {
          const amorce = /** @type {HTMLInputElement} */ (evenement.target).value;
          /** @type {HTMLInputElement} */ (evenement.target).value = "";
          if (amorce) insererAuCurseur(zoneTexte, amorce);
        };
      brancherLesAutresPeriodes(zoneChamp, zoneTexte);
      brancherCopier(elementExige(".resultatsCopier", zoneChamp), zoneTexte);
      elementExige(".resultatsProposer", zoneChamp).onclick = () => this.panneauProposition(zoneChamp, e, k, i);
    });
    zone.querySelectorAll(".resultatsPosition").forEach(etiquette => {
      const e = /** @type {string} */ (etiquette.dataset.eleve),
        k = /** @type {string} */ (etiquette.dataset.cleAppreciation);
      elementExige("select", etiquette).onchange = evenement => {
        if (!this.encoreUnEleve(e)) return;
        const appreciation = this.appr(periode, e, true);
        if (/** @type {HTMLInputElement} */ (evenement.target).value)
          appreciation.positionnements[k] = /** @type {HTMLInputElement} */ (evenement.target).value;
        else delete appreciation.positionnements[k];
        this.ecrire();
        elementExige(".resultatsPositionPastille", etiquette).outerHTML = html`${this.chipPos(e, k, i)}`;
        etat(e);
        this.suivreLePositionnement(zone, e, k, i);
      };
    });
  },
  /** Les phrases suivent le positionnement choisi, dans le champ de la discipline et dans celui de l'appréciation générale : les
   *  amorces du menu, et la proposition si elle est ouverte. Le texte déjà écrit ne change pas. */
  suivreLePositionnement(zone, e, k, i) {
    for (const cle of [k, "g"])
      zone.querySelectorAll(selecteurDuChamp(e, cle)).forEach(zoneChamp => {
        const menu = $(".resultatsAmorceChoix", zoneChamp);
        if (menu) menu.innerHTML = html`<option value="">Amorces…</option>${this.amorcesHtml(cle, e, i)}`;
        if ($(".resultatsPropositionAffichee", zoneChamp)) this.panneauProposition(zoneChamp, e, cle, i);
      });
  },
};

Resultats.declarerPartie(membresDeLEcranDesAppreciations);

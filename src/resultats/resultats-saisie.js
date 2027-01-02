/* Résultats, saisie : la grille « Évaluer » (élèves × compétences ; un clic fait défiler A → PA → NA → D → Abs → vide,
   le clavier marche aussi) et la barre qui choisit la discipline et le mode.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (icônes, page), eleves/ (la
     liste de la classe) et la banque programme-cp.js.
   Données : lit et écrit les évaluations de resultats/resultats.json (par Resultats.donnees et Resultats.ecrire).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; Resultats.rendre appelle rendreSaisie ; « + Depuis le
     programme » et « + Compétence libre » ouvrent banque (resultats-banque.js) et nouvelleLibre (resultats-competence.js) ;
     la ligne « A pour tous » est dans resultats-pour-tous.js, le mode « Organiser » dans resultats-organiser.js ; aucun événement.
   Pourquoi ainsi : sorti de resultats.js (plus de 1 000 lignes) puis coupé en quatre (grille, fenêtre d'une
     compétence, liste « Organiser », banque des attendus), à moins de 400 lignes de code chacun. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { encoreUnEleve } from "../eleves/eleves-et-appel.js";
import { OrdreDesPrenoms } from "../eleves/ordre-des-prenoms.js";
import { avecLaNote, retirerLaNote } from "./evaluations.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { oublierPourTous } from "./resultats-pour-tous.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DisciplineDeResultats} Discipline */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./resultats.js").BilanDeResultats} BilanDeResultats */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    encoreUnEleve: (prenom: string) => boolean,
 *    poser: (idCompetence: string, eleve: string, code: string) => boolean,
 *    rendreSaisie: (sousBarre: ElementDePage, zone: ElementDePage, discs: Discipline[]) => void,
 *    htmlBarreSaisie: (org: boolean, disciplines: Discipline[], nombreCompetences: (k: string) => number, donnees: Donnees) => string,
 *    boutonsDisciplinesHtml: (org: boolean, disciplines: Discipline[], nombreCompetences: (k: string) => number, donnees: Donnees) => string,
 *    brancherBarreSaisie: (barre: ElementDePage) => void,
 *    htmlGrille: (competences: Competence[], discipline: Discipline, listeEleves: string[], note: number) => string,
 *    titreDeColonneHtml: (competence: Competence, j: number) => string,
 *    ligneDeLaGrilleHtml: (eleve: string, i: number, competences: Competence[], note: number) => string,
 *    legendeTouches: () => string, legendeDeLaGrilleHtml: (competences: Competence[]) => string,
 *    caseHtml: (competence: Competence, eleve: string, i: number, j: number) => MorceauHtml,
 *    majGrille: (zone: ElementDePage, listeEleves: string[], competences: Competence[]) => void,
 *    brancherGrille: (zone: ElementDePage, listeEleves: string[], competences: Competence[]) => void,
 *    brancherLObservation: (zone: ElementDePage, cellule: ElementDePage, maj: () => void) => void,
 *    clavierGrille: (evenement: KeyboardEvent, cellule: ElementDePage, zone: ElementDePage, fixer: (cellule: ElementDePage, code: string) => void) => void}} MembresDeLaSaisie */
/** Les deux boutons d'ajout à droite de la barre de la saisie : depuis les programmes, ou une compétence libre. */
const TITRE_DE_LA_BANQUE = "Les attendus des programmes officiels, de la petite section au CM2";
const BOUTONS_AJOUTER_COMPETENCE = html`<button class="btn actionPrincipale" id="resultatsDepuisProgramme"
  title="${TITRE_DE_LA_BANQUE}">+ Depuis le programme</button><button class="btn" id="resultatsCompetenceLibre">+ Compétence libre</button>`;

/** @type {MembresDeLaSaisie & ThisType<ResultatsComplet>} */
const membresDeLaSaisie = {
  /* ---------- SAISIE : choisir ses compétences, les organiser, les évaluer ----------
     « Évaluer » : la grille élèves × compétences ; un clic sur un titre de colonne ouvre la compétence.
     « Organiser » : la liste des compétences (libellés, domaines, périodes, lien au programme, ordre). */
  rendreSaisie(sousBarre, zone, discs) {
    const donnees = this.donnees(),
      org = this.mode === "org",
      listeEleves = OrdreDesPrenoms.eleves("resultats"),
      nombreCompetences = (/** @type {string} */ k) =>
        donnees.competences.filter(competence => competence.disc === k).length;
    if (!org && (this.disc === "tout" || !discs.some(discipline => discipline.k === this.disc)))
      this.disc = discs[0]?.k || (this.disc === "tout" ? "francais" : this.disc);
    const disciplines = RES_DISC.filter(discipline => discipline.k === this.disc || nombreCompetences(discipline.k));
    sousBarre.innerHTML = html`${this.htmlBarreSaisie(org, disciplines, nombreCompetences, donnees)}`;
    this.brancherBarreSaisie(sousBarre);
    if (!donnees.competences.length)
      return this.vide(
        zone,
        "Que voulez-vous évaluer ?",
        "Ajoutez vos compétences depuis les programmes officiels (de la petite section au CM2) ou librement, avec vos" +
          " mots. Elles deviennent les colonnes de la grille : il ne reste plus qu'à évaluer, d'un clic par élève."
      );
    if (org) return this.rendreOrg(zone);
    const competences = this.comps(this.disc),
      discipline = this.discInfo(this.disc);
    if (!listeEleves.length)
      return (zone.innerHTML = html`<div class="card seancesVide"><p>La liste de la classe est vide : ajoutez les élèves dans « Élèves ».</p></div>`);
    if (!competences.length)
      return this.vide(
        zone,
        "",
        `Aucune compétence de ${discipline.n} pour ${this.per ? "la " + this.perNomLong() : "cette sélection"}.`
      );
    this.suivreLEcranPourTous();
    if (this.disc === "evar") return this.rendreSeances(zone, competences);
    zone.innerHTML = html`${this.htmlGrille(competences, discipline, listeEleves, donnees.note)}`;
    this.brancherGrille(zone, listeEleves, competences);
  },
  /* la barre de la saisie : mode, disciplines, périodes, ajout */
  htmlBarreSaisie(org, disciplines, nombreCompetences, donnees) {
    return html`<div class="segmentsDeBoutons resultatsMode">${[
      ["eval", "coche", "Évaluer", "La grille : un clic par élève et par compétence"],
      [
        "org",
        "crayonEdit",
        "Organiser",
        "La liste des compétences : libellés, domaines, périodes, lien au programme, ordre",
      ],
    ].map(([cle, i, libelle, infobulle]) => {
      const actif = (org ? "org" : "eval") === cle;
      return html`<button class="${actif ? "on" : ""}" data-mode="${cle}" title="${infobulle}">${svg(i)}${libelle}</button>`;
    })}</div>
      <div class="segmentsDeBoutons resultatsDisciplines">${this.boutonsDisciplinesHtml(org, disciplines, nombreCompetences, donnees)}</div>${this.segPer()}
      <span style="flex:1"></span>${BOUTONS_AJOUTER_COMPETENCE}`;
  },
  /** Les boutons des disciplines de la saisie (et « Toutes », pour organiser, avec le nombre de compétences). */
  boutonsDisciplinesHtml(org, disciplines, nombreCompetences, donnees) {
    const classeToutes = this.disc === "tout" ? "on" : "";
    const toutes = org
      ? html`<button class="${classeToutes}" data-disc="tout">Toutes <small>${donnees.competences.length || ""}</small></button>`
      : "";
    const bouton = (/** @type {Discipline} */ discipline) => {
      const nombre = org ? html` <small>${nombreCompetences(discipline.k) || ""}</small>` : "";
      return html`<button class="${this.disc === discipline.k ? "on" : ""}" data-disc="${discipline.k}"><i style="background:${discipline.couleur}"></i>${discipline.n}${nombre}</button>`;
    };
    return html`${toutes}${disciplines.map(bouton)}`;
  },
  /* gestes de la barre : mode, discipline, période, ajout d'une compétence */
  brancherBarreSaisie(barre) {
    barre.querySelectorAll("[data-mode]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.mode = /** @type {string} */ (bouton.dataset.mode);
          this.rendre();
        })
    );
    barre.querySelectorAll("[data-disc]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.disc = /** @type {string} */ (bouton.dataset.disc);
          this.rendre();
        })
    );
    this.lierPer(barre);
    elementExige("#resultatsDepuisProgramme", barre).onclick = () => this.banque();
    elementExige("#resultatsCompetenceLibre", barre).onclick = () => this.nouvelleLibre();
  },
  /* la grille élèves × compétences d'une discipline, avec sa légende ; les totaux sont remplis par majGrille */
  htmlGrille(competences, discipline, listeEleves, note) {
    const synthese = html`<th class="resultatsColonneSynthese">Réussite</th><th class="resultatsColonneSynthese">Niveau</th>`,
      plus = html`<th class="resultatsEntetePlus"><button class="resultatsBoutonPlus" id="resultatsAjouterCompetence" title="Ajouter une compétence">${svg("ajouter")}</button></th>`,
      titres = competences.map((competence, j) => this.titreDeColonneHtml(competence, j)),
      sansNote = this.suiviesPar("note", competences).length ? "" : " sansNote"; // ni réussite, ni « A pour tous »
    const totaux = html`${competences.map(
      (competence, j) => html`<td class="resultatsTotalCompetence" data-total-competence="${j}"></td>`
    )}<td class="resultatsCelluleSeparation"></td><td class="resultatsColonneSynthese" id="resultatsTotalClasse"></td><td
      class="resultatsColonneSynthese"></td>${note ? html`<td class="resultatsColonneSynthese"></td>` : ""}`;
    return html`<div class="card resultatsGrilleCarte"><div class="resultatsGrilleDefilement"><table class="resultatsGrille${sansNote}" style="--dc:${discipline.couleur}">
      <thead><tr><th class="resultatsEnteteEleve">Élève</th>${titres}${plus}${synthese}${note ? html`<th class="resultatsColonneSynthese">Note</th>` : ""}</tr>
        ${this.lignePourTousHtml(competences, note)}</thead>
      <tbody>${listeEleves.map((eleve, i) => this.ligneDeLaGrilleHtml(eleve, i, competences, note))}</tbody>
      <tfoot><tr><th class="resultatsEnteteEleve">Classe</th>${totaux}</tr></tfoot></table></div>
      ${this.legendeDeLaGrilleHtml(competences)}</div>`;
  },
  /** La légende sous la grille : comment noter, comment observer, selon les compétences affichées. */
  legendeDeLaGrilleHtml(competences) {
    const notees = this.suiviesPar("note", competences).length,
      signes = this.cycle().map(code => html`<span>${this.chip(code)} ${this.lib(code)}</span>`),
      tour = this.cycle()
        .map(code => this.sig(code))
        .join(" → ");
    const pourNoter = html`${signes}${this.legendePourTousHtml()}<span class="small">Un clic : ${tour} → vide ·
      clavier : ${this.legendeTouches()}, Suppr · clic sur un titre de colonne : modifier la compétence.</span>
      <span class="small resultatsLegendeNotation">${this.aideNotation()}</span>`;
    const pourObserver = html`<span class="small">En maternelle, un clic sur une case date une observation, avec une phrase si
      vous voulez. Une note posée avant reste dans sa case, sans compter dans une réussite.</span>`;
    return html`<div class="resultatsLegende">${notees ? pourNoter : ""}${notees < competences.length ? pourObserver : ""}</div>`;
  },
  /** Le titre d'une colonne de la grille : la compétence, son lien au programme et son coefficient. */
  titreDeColonneHtml(competence, j) {
    const programme = competence.prog ? "\n— Programme : " + (PROG_PAR_ID[competence.prog]?.titre || "") : "",
      infobulle = competence.lib + programme + "\n(clic : modifier, remplir, déplacer)",
      lien = competence.prog ? html`<em>${svg("lien", "iconeSvg iconeDansTexte")}</em>` : "",
      coefficient =
        this.reg().coef &&
        +(/** @type {number} */ (competence.coef)) &&
        +(/** @type {number} */ (competence.coef)) !== 1
          ? html`<em class="resultatsCoefficient">×${String(+(/** @type {number} */ (competence.coef))).replace(".", ",")}</em>`
          : "";
    return html`<th class="resultatsEnteteCompetence" data-col="${j}" title="${infobulle}"><div><span>${competence.lib}</span></div>${lien}${coefficient}</th>`;
  },
  /** La ligne d'un élève dans la grille : une case par compétence, puis les cases de synthèse (remplies plus tard). */
  ligneDeLaGrilleHtml(eleve, i, competences, note) {
    const cases = competences.map((competence, j) => this.caseHtml(competence, eleve, i, j));
    const synthese = html`<td class="resultatsCelluleSeparation"></td><td class="resultatsColonneSynthese"
      data-reussite-synthese="${i}"></td><td class="resultatsColonneSynthese" data-note-synthese="${i}"></td>${
        note ? html`<td class="resultatsColonneSynthese" data-synthese-niveau="${i}"></td>` : ""
      }`;
    return html`<tr data-row="${i}" data-ligne-de-l-eleve="${eleve}"><th class="resultatsEnteteEleve">${eleve}</th>${cases}${synthese}</tr>`;
  },
  /** La case d'un élève pour une compétence : une note, ou en maternelle une observation. */
  caseHtml(competence, eleve, i, j) {
    const { id } = competence,
      code = this.codeDe(id, eleve),
      place = html`tabindex="0" data-rang-eleve="${i}" data-rang-competence="${j}" data-code-resultat="${code}"`;
    if (this.modeDe(competence) !== "observation")
      return html`<td class="resultatsCellule" ${place}>${code ? this.sig(code) : ""}</td>`;
    const titre = this.titreDeLaCase(id, eleve);
    return html`<td class="resultatsCellule" ${place} data-observee="${id}" title="${titre}"
      aria-label="${titre}">${this.caseObserveeHtml(id, eleve)}</td>`;
  },
  /* les touches du clavier pour chaque code, dans la légende de la grille */
  legendeTouches() {
    const table = this.touches();
    return this.cycle()
      .map(
        code =>
          Object.keys(table)
            .filter(cle => table[cle] === code)
            .map(cle => cle.toUpperCase())
            .join(" ou ") +
          " " +
          this.sig(code)
      )
      .join(", ");
  },
  /* réussite par élève, par compétence et pour la classe : refaite après chaque case */
  majGrille(zone, listeEleves, competences) {
    const notees = this.suiviesPar("note", competences);
    listeEleves.forEach((eleve, i) => {
      const bilan = this.bilanDe(eleve, notees),
        caseReussite = /** @type {ElementDePage} */ ($(`[data-reussite-synthese="${i}"]`, zone)),
        n = /** @type {ElementDePage} */ ($(`[data-note-synthese="${i}"]`, zone)),
        caseNiveau = $(`[data-synthese-niveau="${i}"]`, zone);
      caseReussite.textContent = bilan ? this.pourcentageTexte(bilan.pourcentage) : "";
      caseReussite.style.cssText = bilan ? this.teinte(bilan.pourcentage) : "";
      n.innerHTML = bilan ? html`${this.chip(bilan.positionnement)}` : html``;
      if (caseNiveau) caseNiveau.textContent = this.noteTxt(bilan);
    });
    competences.forEach((competence, j) => {
      const x = /** @type {ElementDePage} */ ($(`[data-total-competence="${j}"]`, zone));
      if (!notees.includes(competence)) {
        const nombre = listeEleves.filter(eleve => this.observationDe(competence.id, eleve)).length;
        x.textContent = `${nombre} / ${listeEleves.length}`;
        x.title = `Élèves observés : ${nombre} sur ${listeEleves.length}`;
        return;
      }
      const taux = this.tauxComp(competence);
      x.textContent = taux ? this.pourcentageTexte(taux.pourcentage) : "";
      x.style.cssText = taux ? this.teinte(taux.pourcentage) : "";
    });
    const tous = /** @type {BilanDeResultats[]} */ (
        listeEleves.map(eleve => this.bilanDe(eleve, notees)).filter(Boolean)
      ),
      caseTotal = /** @type {ElementDePage} */ ($("#resultatsTotalClasse", zone));
    caseTotal.textContent = tous.length
      ? this.pourcentageTexte(tous.reduce((cumul, bilan) => cumul + bilan.pourcentage, 0) / tous.length)
      : "";
  },
  /** Vrai si l'on peut écrire pour ce prénom ; sinon le dit, et redessine l'écran qui le montrait encore. */
  encoreUnEleve(prenom) {
    const oui = encoreUnEleve(prenom);
    if (!oui) this.rendre();
    return oui;
  },
  /** Enregistre le code d'un élève pour une compétence (un code vide l'efface) ; faux si ce n'est plus un élève. */
  poser(cid, e, code) {
    if (!this.encoreUnEleve(e)) return false;
    const donnees = this.donnees();
    const evaluations = (donnees.evals[cid] ||= {});
    if (code) evaluations[e] = avecLaNote(evaluations[e], code, texteDeLaDate(maintenant()));
    else retirerLaNote(evaluations, e);
    oublierPourTous(cid, e);
    this.ecrire();
    return true;
  },
  /* gestes de la grille : clic et clavier sur les cases, titre de colonne, « + » */
  brancherGrille(zone, listeEleves, competences) {
    const maj = () => {
      this.majGrille(zone, listeEleves, competences);
      this.majPourTous(zone, listeEleves, competences);
    };
    maj();
    this.brancherPourTous(zone, listeEleves, competences, maj);
    /** Fixe un code dans une case de la grille, l'enregistre et met à jour les réussites. */
    const fixer = (/** @type {ElementDePage} */ cellule, /** @type {string} */ code) => {
      const e = listeEleves[+(/** @type {string} */ (cellule.dataset.rangEleve))],
        competence = competences[+(/** @type {string} */ (cellule.dataset.rangCompetence))];
      if (!this.poser(competence.id, e, code)) return; // l'écran vient d'être redessiné, sans ce prénom
      cellule.dataset.codeResultat = code;
      cellule.textContent = code ? this.sig(code) : "";
      maj();
    };
    zone.querySelectorAll(".resultatsCellule").forEach(cellule => {
      if (cellule.dataset.observee !== undefined) return this.brancherLObservation(zone, cellule, maj);
      cellule.onclick = () => {
        const code = /** @type {string} */ (cellule.dataset.codeResultat),
          cycle = this.cycle(),
          k = cycle.indexOf(code);
        fixer(cellule, k < 0 ? cycle[0] : cycle[k + 1] || "");
      };
      cellule.onkeydown = evenement => this.clavierGrille(evenement, cellule, zone, fixer);
    });
    zone
      .querySelectorAll("[data-col]")
      .forEach(
        entete => (entete.onclick = () => this.editerComp(competences[+(/** @type {string} */ (entete.dataset.col))]))
      );
    elementExige("#resultatsAjouterCompetence", zone).onclick = () => this.ajouter();
  },
  /** Une case de maternelle : un clic, Entrée, Espace ou Suppr ouvre la fenêtre de l'observation ; les flèches déplacent. */
  brancherLObservation(zone, cellule, maj) {
    cellule.onclick = async () => {
      const ligne = /** @type {HTMLElement} */ (cellule.closest("[data-ligne-de-l-eleve]")),
        eleve = /** @type {string} */ (ligne.dataset.ligneDeLEleve),
        idCompetence = /** @type {string} */ (cellule.dataset.observee);
      if (!(await this.ouvrirLObservation(idCompetence, eleve))) return;
      if (!cellule.isConnected) return this.rendre(); // l'écran a été redessiné pendant que la fenêtre était ouverte
      cellule.dataset.codeResultat = this.codeDe(idCompetence, eleve);
      cellule.innerHTML = html`${this.caseObserveeHtml(idCompetence, eleve)}`;
      cellule.title = this.titreDeLaCase(idCompetence, eleve);
      cellule.setAttribute("aria-label", cellule.title);
      maj();
    };
    cellule.onkeydown = evenement => this.clavierGrille(evenement, cellule, zone, () => cellule.click());
  },
  /* une touche sur une case de la grille : code, effacement, déplacement */
  clavierGrille(evenement, cellule, zone, fixer) {
    const ligne = +(/** @type {string} */ (cellule.dataset.rangEleve)),
      colonne = +(/** @type {string} */ (cellule.dataset.rangCompetence)),
      /** Déplace le focus vers la case voisine, si elle existe. */
      aller = (/** @type {number} */ ligneCible, /** @type {number} */ colonneCible) => {
        const cible = $(
          `.resultatsCellule[data-rang-eleve="${ligneCible}"][data-rang-competence="${colonneCible}"]`,
          zone
        );
        if (cible) {
          evenement.preventDefault();
          cible.focus();
        }
      };
    const k = evenement.key.toLowerCase();
    const table = this.touches();
    if (table[k]) {
      evenement.preventDefault();
      evenement.stopPropagation();
      if (cellule.dataset.observee !== undefined) return; // une observation n'a pas de code, et la lettre n'ouvre rien d'autre
      fixer(cellule, table[k]);
      return aller(ligne + 1, colonne);
    }
    if (k === "delete" || k === "backspace") {
      evenement.preventDefault();
      evenement.stopPropagation();
      fixer(cellule, "");
      return;
    }
    if (k === " " || k === "enter") {
      evenement.preventDefault();
      evenement.stopPropagation();
      return cellule.click();
    }
    if (k === "arrowdown") return aller(ligne + 1, colonne);
    if (k === "arrowup") return aller(ligne - 1, colonne);
    if (k === "arrowright") return aller(ligne, colonne + 1);
    if (k === "arrowleft") return aller(ligne, colonne - 1);
  },
};
Resultats.declarerPartie(membresDeLaSaisie);

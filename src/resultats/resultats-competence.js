/* Résultats, saisie : la fenêtre d'une compétence (libellé, discipline, domaine, périodes, lien au programme,
   remplissage, ordre, suppression) et les deux manières d'en ajouter une (depuis le programme, ou libre).
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (temps, icônes, messages,
     dialogues), eleves/ (la liste de la classe) et la banque programme-cp.js.
   Données : écrit les compétences et les évaluations de resultats/resultats.json (par Resultats.donnees et Resultats.ecrire).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; un clic sur un titre de colonne de la grille appelle
     editerComp ; « + » de la grille appelle ajouter, qui ouvre banque (resultats-banque.js) ou nouvelleLibre.
   Pourquoi ainsi : sortie de resultats-saisie.js (plus de 400 lignes de code) ; chaque fenêtre est coupée en gabarit
     (le HTML), gestes (brancher…) et action, pour que chaque fonction tienne sur un écran. */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { PROG_PAR_ID, RES_DISC } from "./programme-cp.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./resultats.js").DonneesDesResultats} Donnees */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<string>} FermetureDuChoix */
/** @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<ReponseDeCompetence>} FermetureDeLaCompetence */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    court: (texte: string) => string,
 *    ajouter: () => Promise<boolean | void>,
 *    nouvelleLibre: () => Promise<boolean>,
 *    editerComp: (competence: Competence, nouveau?: boolean) => Promise<boolean>,
 *    gabaritComp: (competence: Competence, nouveau: boolean, n: number) => string,
 *    champLibelleHtml: (competence: Competence) => string,
 *    champDisciplineHtml: (competence: Competence) => string,
 *    champDomaineHtml: (competence: Competence, doms: string[]) => string,
 *    champProgrammeHtml: (programme: Attendu | "" | undefined) => string,
 *    champEvaluationsHtml: (n: number) => string,
 *    boutonsCompetenceExistanteHtml: () => string,
 *    brancherComp: (boite: ElementDePage, fermer: (reponse: ReponseDeCompetence | null) => void, competence: Competence) => void,
 *    appliquerComp: (competence: Competence, nouveau: boolean, reponse: ReponseDeCompetence, n: number) => Promise<boolean>,
 *    recopierLesChamps: (competence: Competence, champs: ChampsDeCompetence) => void,
 *    ajouterLaNouvelle: (competence: Competence, donnees: Donnees) => boolean,
 *    remplirOuVider: (competence: Competence, reponse: ReponseDeCompetence) => Promise<boolean>,
 *    changerLeLien: (competence: Competence, action: string) => Promise<void>,
 *    supprimerComp: (competence: Competence, n: number) => Promise<boolean>,
 *    echangerComp: (competence: Competence, sens: number) => boolean,
 *    lierProg: (competence: Competence, attendu: Attendu) => void,
 *    retirerLien: (competence: Competence) => void,
 *    remplirComp: (competence: Competence, reponse: ReponseDeCompetence) => void}} MembresDeLaCompetence */

/** Ce que la fenêtre d'une compétence rend à sa fermeture : le bouton choisi, les champs lus et, pour « remplir », le code.
 *  @typedef {{action: string, code?: string, champs: ChampsDeCompetence}} ReponseDeCompetence */
/** Les champs lus dans la fenêtre d'une compétence. @typedef {{lib: string, disc: string, dom: string, per: number[], coef?: number}} ChampsDeCompetence */

/** @type {MembresDeLaCompetence & ThisType<ResultatsComplet>} */
const membresDeLaCompetence = {
  /* « + » de la grille : depuis le programme ou libre */
  async ajouter() {
    const reponse = await Dialogue.ouvrir(
      html`<h3>Ajouter une compétence en ${this.discInfo(this.disc).n}</h3>
      <div class="resultatsChoixAjout"><button class="btn actionPrincipale" data-action-competence="banque">\
<b>Depuis le programme</b><small>les attendus officiels, de la petite section au CM2</small></button>
      <button class="btn" data-action-competence="libre"><b>Compétence libre</b><small>avec vos mots ; vous pourrez la lier au programme ensuite</small></button></div>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn" data-annuler>Annuler</button></div>`,
      (/** @type {ElementDePage} */ boite, /** @type {FermetureDuChoix} */ fermer) => {
        boite
          .querySelectorAll("[data-action-competence]")
          .forEach(
            /** @type {ElementDePage} */ bouton =>
              (bouton.onclick = () => fermer(/** @type {string} */ (bouton.dataset.actionCompetence)))
          );
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
      }
    );
    if (reponse === "banque") return this.banque();
    if (reponse === "libre") return this.nouvelleLibre();
  },
  court: texte => texte.replace(/\s*\([^)]*\)\.?$/, "").replace(/\.$/, ""),
  /** Ouvre la fenêtre d'une nouvelle compétence libre. */
  nouvelleLibre() {
    return this.editerComp(
      {
        id: this.id(),
        disc: this.disc === "tout" ? "francais" : this.disc,
        dom: "",
        lib: "",
        prog: "",
        per: [...(this.per ? this.perApp() : this.pers()[this.perCourante() - 1].periodes)],
      },
      true
    );
  },
  /* une compétence : libellé, discipline, domaine, périodes, lien au programme, remplissage, ordre, suppression */
  async editerComp(competence, nouveau = false) {
    const donnees = this.donnees();
    for (;;) {
      const n = Object.keys(donnees.evals[competence.id] || {}).length;
      const reponse = await Dialogue.ouvrir(
        this.gabaritComp(competence, nouveau, n),
        (/** @type {ElementDePage} */ boite, /** @type {FermetureDeLaCompetence} */ fermer) =>
          this.brancherComp(boite, fermer, competence)
      );
      if (!reponse) return false;
      if (await this.appliquerComp(competence, nouveau, reponse, n)) return true;
    }
  },
  /* le contenu de la fenêtre d'une compétence */
  gabaritComp(competence, nouveau, n) {
    const programme = competence.prog && PROG_PAR_ID[competence.prog],
      doms = /** @type {string[]} */ ([
        ...new Set(
          this.donnees()
            .competences.filter(autreCompetence => autreCompetence.disc === competence.disc && autreCompetence.dom)
            .map(competence => competence.dom)
        ),
      ]);
    const coefficient = this.reg().coef
      ? html`<label class="resultatsChamp resultatsCoefficientChamp"><span>Coefficient <small>poids dans la réussite (1 par défaut)</small></span><input
        id="resultatsCompetenceCoefficient" type="number" min="0.5" max="10" step="0.5" value="${+(/** @type {number} */ (competence.coef)) || 1}"></label>`
      : "";
    const valider = html`<button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-action-competence="ok">${nouveau ? "Ajouter" : "Enregistrer"}</button>`;
    return html`<h3>${nouveau ? "Nouvelle compétence" : "La compétence"}</h3>
        ${this.champLibelleHtml(competence)}
        <div class="resultatsChampsDeuxColonnes">${this.champDisciplineHtml(competence)}
          ${this.champDomaineHtml(competence, doms)}</div>
        <div class="resultatsChamp"><span>Périodes où elle est travaillée <small>aucune : toute l'année</small></span><div
          class="resultatsPeriodesCompetence">${this.boutonsPer(competence)}</div></div>
        ${coefficient}
        ${this.champProgrammeHtml(programme)}
        ${nouveau ? "" : this.champEvaluationsHtml(n)}
        <div class="boutonsDialogue">${nouveau ? "" : this.boutonsCompetenceExistanteHtml()}<span style="flex:1"></span>${valider}</div>`;
  },
  /** Le champ du libellé de la compétence. */
  champLibelleHtml(competence) {
    return html`<label class="resultatsChamp"><span>Libellé <small>affiché dans la grille, le bilan et le classeur</small></span><input
      id="resultatsCompetenceLibelle" value="${competence.lib}" placeholder="Ex. : Je lis les sons ou, on, an" maxlength="300"></label>`;
  },
  /** La liste des disciplines, celle de la compétence choisie. */
  champDisciplineHtml(competence) {
    const options = RES_DISC.map(
      discipline =>
        html`<option value="${discipline.k}"${discipline.k === competence.disc ? html` selected` : ""}>${discipline.n}</option>`
    );
    return html`<label class="resultatsChamp"><span>Discipline</span><select id="resultatsCompetenceDiscipline">${options}</select></label>`;
  },
  /** Le domaine de la compétence, avec les domaines déjà employés dans la discipline en propositions. */
  champDomaineHtml(competence, doms) {
    const propositions = doms.map(dom => html`<option value="${dom}">`);
    return html`<label class="resultatsChamp"><span>Domaine <small>facultatif</small></span><input id="resultatsCompetenceDomaine"
      value="${competence.dom || ""}" list="competenceDomaines" placeholder="Ex. : Lecture"><datalist id="competenceDomaines">${propositions}</datalist></label>`;
  },
  /** Le lien au programme : l'attendu lié (ou « pas de lien »), puis les boutons pour lier, changer ou retirer. */
  champProgrammeHtml(programme) {
    const lien = programme
      ? html`<p class="resultatsProgramme">${this.badgeNiv(programme.n)}${programme.dom} : ${programme.titre}</p>`
      : html`<p class="small">Pas de lien : la compétence reste libre.</p>`;
    const lier = programme ? "Changer le lien" : html`${svg("lien")} Lier au programme`;
    const boutons = html`<button class="btn" data-action-competence="lier">${lier}</button>${
      programme ? html`<button class="btn" data-action-competence="delier">Retirer le lien</button>` : ""
    }`;
    return html`<div class="resultatsChamp"><span>Lien au programme</span>${lien}
          <div class="resultatsRemplissage">${boutons}</div></div>`;
  },
  /** Les évaluations déjà saisies d'une compétence, et les boutons qui remplissent les cases vides ou vident la colonne. */
  champEvaluationsHtml(n) {
    const pluriel = n > 1 ? "s" : "",
      combien = n ? `${n} élève${pluriel} évalué${pluriel}` : "aucune pour l'instant";
    const remplir = this.cycle().map(
      code =>
        html`<button class="btn" data-code-remplir="${code}" title="Remplir les cases vides : ${this.lib(code)}">${this.chip(code)} aux autres</button>`
    );
    const vider = n ? html`<button class="btn" data-action-competence="vider">Effacer la colonne</button>` : "";
    return html`<div class="resultatsChamp"><span>Évaluations <small>${combien} · remplir les cases encore vides :</small></span><div class="resultatsRemplissage">${remplir}${vider}</div></div>`;
  },
  /** Supprimer la compétence, la déplacer à gauche ou à droite (seulement pour une compétence déjà créée). */
  boutonsCompetenceExistanteHtml() {
    return html`<button class="btn danger" data-action-competence="sup">${svg("corbeille", "iconeSvg iconeDansTexte")}Supprimer</button><button
      class="btn" data-action-competence="g" title="Déplacer vers la gauche">${svg("precedent")}</button><button
      class="btn" data-action-competence="dr" title="Déplacer vers la droite">${svg("suivant")}</button>`;
  },
  /* gestes de la fenêtre d'une compétence : périodes, boutons d'action, validation au clavier */
  brancherComp(boite, fermer, competence) {
    boite.classList.add("resultatsFenetreCompetence");
    const per = new Set(competence.per || []);
    boite
      .querySelectorAll("[data-periode]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            bouton.classList.toggle("on", this.basculerPer(per, +(/** @type {string} */ (bouton.dataset.periode)))))
      );
    /** Lit les champs de la fenêtre d'une compétence (libellé, discipline, domaine, périodes, coefficient). */
    const lireChamps = () => ({
      lib: /** @type {HTMLInputElement} */ ($("#resultatsCompetenceLibelle", boite)).value.trim(),
      disc: /** @type {HTMLInputElement} */ ($("#resultatsCompetenceDiscipline", boite)).value,
      dom: /** @type {HTMLInputElement} */ ($("#resultatsCompetenceDomaine", boite)).value.trim(),
      per: [...per].sort(),
      ...($("#resultatsCompetenceCoefficient", boite)
        ? {
            coef: Math.min(
              10,
              Math.max(0.5, +(/** @type {HTMLInputElement} */ ($("#resultatsCompetenceCoefficient", boite)).value) || 1)
            ),
          }
        : {}),
    });
    boite
      .querySelectorAll("[data-action-competence]")
      .forEach(
        bouton =>
          (bouton.onclick = () =>
            fermer({ action: /** @type {string} */ (bouton.dataset.actionCompetence), champs: lireChamps() }))
      );
    boite.querySelectorAll("[data-code-remplir]").forEach(
      bouton =>
        (bouton.onclick = () =>
          fermer({
            action: "remplir",
            code: /** @type {string} */ (bouton.dataset.codeRemplir),
            champs: lireChamps(),
          }))
    );
    elementExige("[data-annuler]", boite).onclick = () => fermer(null);
    boite.addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter" && /** @type {HTMLElement} */ (evenement.target).matches("input")) {
        evenement.preventDefault();
        fermer({ action: "ok", champs: lireChamps() });
      }
    });
    setTimeout(() => {
      const i = /** @type {HTMLInputElement} */ ($("#resultatsCompetenceLibelle", boite));
      i.focus();
      i.select();
    }, 30);
  },
  /* ce que fait le bouton choisi dans la fenêtre d'une compétence ; vrai quand la fenêtre n'a plus lieu de revenir */
  async appliquerComp(competence, nouveau, reponse, n) {
    const donnees = this.donnees();
    // supprimer : rien d'autre à enregistrer
    if (reponse.action === "sup") return this.supprimerComp(competence, n);
    // recopier les champs de la fenêtre dans la compétence (un libellé vidé garde l'ancien)
    this.recopierLesChamps(competence, reponse.champs);
    // lier ou délier le programme : la fenêtre revient (« faux ») ; rien à enregistrer pour une compétence nouvelle
    if (reponse.action === "lier" || reponse.action === "delier") {
      await this.changerLeLien(competence, reponse.action);
      if (!nouveau) {
        this.ecrire(true);
        this.rendre();
      }
      return false;
    }
    // déplacer d'un cran vers la gauche ou la droite, parmi les compétences de la même discipline
    if (reponse.action === "g" || reponse.action === "dr") {
      this.echangerComp(competence, reponse.action === "g" ? -1 : 1);
      this.ecrire(true);
      this.rendre();
      return false;
    }
    // remplir ou vider les évaluations de toute la compétence ; vider demande une confirmation
    if (
      (reponse.action === "remplir" || reponse.action === "vider") &&
      !(await this.remplirOuVider(competence, reponse))
    )
      return false;
    // une compétence nouvelle n'entre dans la liste qu'avec un libellé
    if (nouveau && !this.ajouterLaNouvelle(competence, donnees)) return false;
    this.ecrire(true);
    this.rendre();
    return true;
  },
  /** Recopie dans la compétence les champs de sa fenêtre (un libellé vidé garde l'ancien, un coefficient vide aussi). */
  recopierLesChamps(competence, champs) {
    Object.assign(competence, {
      lib: champs.lib || competence.lib,
      disc: champs.disc,
      dom: champs.dom,
      per: champs.per,
    });
    if (champs.coef) competence.coef = champs.coef;
  },
  /** Ajoute une compétence nouvelle à la liste, si elle a un libellé (sinon le demande) ; dit si elle est ajoutée. */
  ajouterLaNouvelle(competence, donnees) {
    if (!competence.lib) {
      toast("Écrivez d'abord le libellé de la compétence.", "warn");
      return false;
    }
    donnees.competences.push(competence);
    if (this.mode !== "org") this.disc = competence.disc;
    return true;
  },
  /** Remplit les cases vides de la compétence, ou les vide toutes après confirmation ; faux si l'on y renonce. */
  async remplirOuVider(competence, reponse) {
    if (
      reponse.action === "vider" &&
      !(await Dialogue.confirmer(`Effacer toutes les évaluations de « ${esc(competence.lib)} » ?`, {
        ok: "Effacer",
        danger: true,
      }))
    )
      return false;
    this.remplirComp(competence, reponse);
    return true;
  },
  /** Lie la compétence à un attendu du programme choisi dans la banque (son libellé en vient s'il est vide), ou retire
   *  le lien. */
  async changerLeLien(competence, action) {
    if (action === "delier") return this.retirerLien(competence);
    const attendusChoisis = await this.choisirProg({ un: true, disc: competence.disc });
    if (!attendusChoisis?.length) return;
    const attendu = PROG_PAR_ID[attendusChoisis[0]];
    this.lierProg(competence, attendu);
    if (!competence.lib) competence.lib = this.court(attendu.titre);
  },
  /* supprime une compétence et ses évaluations, après confirmation s'il y en a ; faux quand on y renonce */
  async supprimerComp(competence, n) {
    if (
      n &&
      !(await Dialogue.confirmer(`Supprimer « ${esc(competence.lib)} » et ses ${n} évaluations ?`, {
        ok: "Supprimer",
        danger: true,
      }))
    )
      return false;
    const donnees = this.donnees();
    donnees.competences = donnees.competences.filter(autreCompetence => autreCompetence !== competence);
    delete donnees.evals[competence.id];
    this.ecrire(true);
    this.rendre();
    return true;
  },
  /* échange une compétence avec sa voisine de la même discipline (sens -1 ou 1) ; faux si elle est déjà au bout */
  echangerComp(competence, sens) {
    const liste = this.donnees().competences,
      i = liste.indexOf(competence),
      memes = liste.filter(autreCompetence => autreCompetence.disc === competence.disc),
      k = memes.indexOf(competence) + sens;
    if (k < 0 || k >= memes.length) return false;
    const j = liste.indexOf(memes[k]);
    [liste[i], liste[j]] = [liste[j], liste[i]];
    return true;
  },
  /* rattache une compétence à un attendu du programme (la discipline, le niveau et le domaine suivent) */
  lierProg(competence, attendu) {
    competence.prog = attendu.id;
    competence.disc = attendu.discipline;
    competence.niv = attendu.n;
    if (!competence.dom) competence.dom = attendu.dom;
  },
  /* détache une compétence du programme : elle reste libre */
  retirerLien(competence) {
    competence.prog = "";
    delete competence.niv;
  },
  /* remplit les cases encore vides d'une colonne (un code), ou l'efface tout entière */
  remplirComp(competence, reponse) {
    const donnees = this.donnees();
    donnees.evals[competence.id] ||= {};
    eleves().forEach(eleve => {
      if (reponse.action === "vider") delete donnees.evals[competence.id][eleve];
      else if (!this.codeDe(competence.id, eleve))
        donnees.evals[competence.id][eleve] = {
          code: /** @type {string} */ (reponse.code),
          date: texteDeLaDate(maintenant()),
        };
    });
  },
};

Resultats.declarerPartie(membresDeLaCompetence);

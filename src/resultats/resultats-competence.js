/* Résultats, saisie : la fenêtre d'une compétence (libellé, discipline, domaine, périodes, lien au programme,
   remplissage, ordre, suppression) et les deux manières d'en ajouter une (depuis le programme, ou libre).
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (temps, icônes, messages,
     dialogues), eleves/ (la liste de la classe) et la banque programme-cp.js.
   Données : écrit les compétences et les évaluations de resultats/resultats.json (par Resultats.donnees et Resultats.ecrire).
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; un clic sur un titre de colonne de la grille appelle
     editerComp ; « + » de la grille appelle ajouter, qui ouvre banque (resultats-banque.js) ou nouvelleLibre.
   Pourquoi ainsi : sortie de resultats-saisie.js (plus de 400 lignes de code) ; chaque fenêtre est coupée en gabarit
     (le HTML), gestes (brancher…) et action, pour que chaque fonction tienne sur un écran. */
import { DialogueProtege, garderLeTexte } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { avecLaNote } from "./evaluations.js";
import { jourEntier } from "./observations.js";
import { PROG_PAR_ID } from "./programme-cp.js";
import { disciplinesAProposer } from "./programmes-niveaux.js";
import { oublierPourTous } from "./resultats-pour-tous.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Competence} Competence */
/** @typedef {import("./programme-cp.js").Attendu} Attendu */
/** @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<string>} FermetureDuChoix */
/** @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<ReponseDeCompetence>} FermetureDeLaCompetence */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    court: (texte: string) => string,
 *    ajouter: () => Promise<boolean | void>,
 *    nouvelleLibre: () => Promise<boolean>,
 *    editerComp: (demandee: Competence, nouveau?: boolean) => Promise<boolean>,
 *    gabaritComp: (competence: Competence, nouveau: boolean, n: number) => string,
 *    champLibelleHtml: (competence: Competence, nouveau: boolean) => string,
 *    champDisciplineHtml: (competence: Competence) => string,
 *    champDomaineHtml: (competence: Competence, doms: string[], nouveau: boolean) => string,
 *    champProgrammeHtml: (programme: Attendu | "" | undefined) => string,
 *    champEvaluationsHtml: (n: number, mode: import("./observations.js").ModeDeSuivi) => string,
 *    boutonsCompetenceExistanteHtml: () => string,
 *    brancherComp: (boite: ElementDePage, fermer: (reponse: ReponseDeCompetence | null) => void, competence: Competence) => void,
 *    appliquerComp: (affichee: Competence, nouveau: boolean, reponse: ReponseDeCompetence, n: number) => Promise<boolean>,
 *    recopierLesChamps: (competence: Competence, champs: ChampsDeCompetence) => void,
 *    ajouterLaNouvelle: (competence: Competence) => boolean, nombreEvaluees: (id: string) => number,
 *    competenceAChanger: (competence: Competence, nouveau: boolean) => Competence | undefined,
 *    confirmerVider: (libelle: string) => Promise<unknown>, choisirAttendu: (disc: string) => Promise<Attendu | undefined>,
 *    supprimerComp: (competence: Competence, n: number) => Promise<boolean>,
 *    echangerComp: (competence: Competence, sens: number) => boolean,
 *    lierProg: (competence: Competence, attendu: Attendu) => void,
 *    retirerLien: (competence: Competence) => void,
 *    changerComp: (competence: Competence, action: string, attendu?: Attendu, code?: string) => void,
 *    remplirComp: (competence: Competence, code?: string, liste?: string[]) => void}} MembresDeLaCompetence */

/** Ce que la fenêtre d'une compétence rend à sa fermeture : le bouton choisi, les champs lus et, pour « remplir », le code.
 *  @typedef {{action: string, code?: string, champs: ChampsDeCompetence}} ReponseDeCompetence */
/** Les champs lus dans la fenêtre d'une compétence. @typedef {{lib: string, disc: string, dom: string, per: number[], coef?: number}} ChampsDeCompetence */

/** Les boutons après lesquels la fenêtre d'une compétence revient : lier, délier, déplacer, renoncer à vider. */
const LA_FENETRE_REVIENT = new Set(["lier", "delier", "g", "dr", "renoncer"]);

/** @type {MembresDeLaCompetence & ThisType<ResultatsComplet>} */
const membresDeLaCompetence = {
  /* « + » de la grille : depuis le programme ou libre */
  async ajouter() {
    const reponse = await DialogueProtege.ouvrir(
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
  async editerComp(demandee, nouveau = false) {
    for (;;) {
      const competence = this.competenceAChanger(demandee, nouveau) || demandee;
      const n = this.nombreEvaluees(competence.id);
      const reponse = await DialogueProtege.ouvrir(
        this.gabaritComp(competence, nouveau, n),
        (/** @type {ElementDePage} */ boite, /** @type {FermetureDeLaCompetence} */ fermer) =>
          this.brancherComp(boite, fermer, competence)
      );
      if (!reponse) return false;
      if (await this.appliquerComp(competence, nouveau, reponse, n)) return true;
    }
  },
  /** Le nombre d'élèves évalués pour une compétence. */
  nombreEvaluees(id) {
    return Object.keys(this.donnees().evals[id] || {}).length;
  },
  /** La compétence à changer une fois sa fenêtre fermée : celle des résultats actuels, qui ont pu être repris du dossier
   *  pendant que la fenêtre était ouverte ; une compétence nouvelle n'y est pas encore. */
  competenceAChanger(competence, nouveau) {
    return nouveau ? competence : this.competence(competence.id);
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
        ${this.champLibelleHtml(competence, nouveau)}
        <div class="resultatsChampsDeuxColonnes">${this.champDisciplineHtml(competence)}
          ${this.champDomaineHtml(competence, doms, nouveau)}</div>
        <div class="resultatsChamp"><span>Périodes où elle est travaillée <small>aucune : toute l'année</small></span><div
          class="resultatsPeriodesCompetence">${this.boutonsPer(competence)}</div></div>
        ${coefficient}
        ${this.champProgrammeHtml(programme)}
        ${nouveau ? "" : this.champEvaluationsHtml(n, this.modeDe(competence))}
        <div class="boutonsDialogue">${nouveau ? "" : this.boutonsCompetenceExistanteHtml()}<span style="flex:1"></span>${valider}</div>`;
  },
  /** Le champ du libellé de la compétence. Celui d'une compétence nouvelle, comme son domaine, n'est écrit nulle part tant
   *  qu'elle n'est pas dans la liste, même quand la fenêtre revient avec (data-deja-tape : coeur/ecrans-proteges.js). */
  champLibelleHtml(competence, nouveau) {
    return html`<label class="resultatsChamp"><span>Libellé <small>affiché dans la grille, le bilan et le classeur</small></span><input
      id="resultatsCompetenceLibelle" value="${competence.lib}" placeholder="Ex. : Je lis les sons ou, on, an" maxlength="300"${nouveau ? html` data-deja-tape` : ""}></label>`;
  },
  /** La liste des disciplines, celle de la compétence choisie. */
  champDisciplineHtml(competence) {
    const options = disciplinesAProposer(this.niveaux(), this.donnees().competences).map(
      discipline =>
        html`<option value="${discipline.k}"${discipline.k === competence.disc ? html` selected` : ""}>${discipline.n}</option>`
    );
    return html`<label class="resultatsChamp"><span>Discipline</span><select id="resultatsCompetenceDiscipline">${options}</select></label>`;
  },
  /** Le domaine de la compétence, avec les domaines déjà employés dans la discipline en propositions. */
  champDomaineHtml(competence, doms, nouveau) {
    const propositions = doms.map(dom => html`<option value="${dom}">`),
      dejaTape = nouveau ? html` data-deja-tape` : "";
    return html`<label class="resultatsChamp"><span>Domaine <small>facultatif</small></span><input id="resultatsCompetenceDomaine"
      value="${competence.dom || ""}" list="competenceDomaines" placeholder="Ex. : Lecture"${dejaTape}><datalist id="competenceDomaines">${propositions}</datalist></label>`;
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
  /** Les évaluations déjà saisies d'une compétence, et les boutons qui remplissent les cases vides ou vident la colonne. Ce qui
   *  s'observe ne se remplit pas d'un coup. */
  champEvaluationsHtml(n, mode) {
    const pluriel = n > 1 ? "s" : "",
      combien = n ? `${n} élève${pluriel} évalué${pluriel}` : "aucune pour l'instant";
    const remplir = this.cycle().map(
      code =>
        html`<button class="btn" data-code-remplir="${code}" title="Remplir les cases vides : ${this.lib(code)}">${this.chip(code)} aux autres</button>`
    );
    const vider = n ? html`<button class="btn" data-action-competence="vider">Effacer la colonne</button>` : "";
    if (mode !== "note") {
      const titre = mode === "observation" ? "Observations" : "Notes posées avant";
      return n
        ? html`<div class="resultatsChamp"><span>${titre} <small>${n} élève${pluriel}</small></span><div class="resultatsRemplissage">${vider}</div></div>`
        : "";
    }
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
  async appliquerComp(affichee, nouveau, reponse, n) {
    const { champs, code } = reponse;
    let { action } = reponse;
    // supprimer : rien d'autre à enregistrer
    if (action === "sup") return this.supprimerComp(affichee, n);
    // d'abord ce qui ouvre une autre fenêtre (choisir l'attendu, confirmer), puis les changements, d'un seul tenant
    const attendu = action === "lier" ? await this.choisirAttendu(champs.disc) : undefined;
    if (action === "vider" && !(await this.confirmerVider(champs.lib || affichee.lib))) action = "renoncer";
    const competence = this.competenceAChanger(affichee, nouveau);
    if (!competence) {
      toast("Cette compétence vient d'être supprimée sur un autre poste.", "warn");
      return true;
    }
    this.recopierLesChamps(competence, champs);
    this.changerComp(competence, action, attendu, code);
    const revient = LA_FENETRE_REVIENT.has(action);
    // une compétence nouvelle n'entre dans la liste qu'une fois validée, avec un libellé
    if (nouveau && (revient || !this.ajouterLaNouvelle(competence))) {
      garderLeTexte("Nouvelle compétence", [competence.lib, competence.dom].filter(Boolean).join("\n"));
      return false;
    }
    this.ecrire();
    this.rendre();
    return !revient;
  },
  /** Change la compétence selon le bouton choisi dans sa fenêtre (« ok » et « renoncer » : rien de plus que les champs). */
  changerComp(competence, action, attendu, code) {
    if (attendu) this.lierProg(competence, attendu);
    if (action === "delier") this.retirerLien(competence);
    if (action === "g") this.echangerComp(competence, -1);
    if (action === "dr") this.echangerComp(competence, 1);
    if (action === "remplir" || action === "vider") this.remplirComp(competence, action === "vider" ? "" : code);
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
  ajouterLaNouvelle(competence) {
    if (!competence.lib) {
      toast("Écrivez d'abord le libellé de la compétence.", "warn");
      return false;
    }
    this.donnees().competences.push(competence);
    if (this.mode !== "org") this.disc = competence.disc;
    return true;
  },
  /** Demande s'il faut vraiment effacer toutes les évaluations d'une compétence. */
  confirmerVider(libelle) {
    return DialogueProtege.confirmer(`Effacer toutes les évaluations de « ${esc(libelle)} » ?`, {
      ok: "Effacer",
      danger: true,
    });
  },
  /** Fait choisir dans la banque un attendu du programme (undefined : on y renonce). */
  async choisirAttendu(disc) {
    const attendusChoisis = await this.choisirProg({ un: true, disc });
    return attendusChoisis?.length ? PROG_PAR_ID[attendusChoisis[0]] : undefined;
  },
  /* supprime une compétence et ses évaluations, après confirmation s'il y en a ; faux quand on y renonce */
  async supprimerComp(competence, n) {
    const { lib, seance } = competence,
      perdus = [
        n && (n > 1 ? `ses ${n} évaluations` : "son évaluation"),
        seance && `sa séance du ${jourEntier(seance)}`,
      ].filter(Boolean);
    if (
      perdus.length &&
      !(await DialogueProtege.confirmer(`Supprimer « ${esc(lib)} » et ${perdus.join(", ")} ?`, {
        ok: "Supprimer",
        danger: true,
      }))
    )
      return false;
    const donnees = this.donnees();
    donnees.competences = donnees.competences.filter(autreCompetence => autreCompetence.id !== competence.id);
    delete donnees.evals[competence.id];
    this.ecrire();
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
    if (!competence.lib) competence.lib = this.court(attendu.titre);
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
  /* remplit les cases encore vides d'une colonne (un code), ou l'efface tout entière (sans code) ; « liste » : ces élèves seulement */
  remplirComp(competence, code, liste = eleves()) {
    const donnees = this.donnees();
    donnees.evals[competence.id] ||= {};
    oublierPourTous(competence.id);
    liste.forEach(eleve => {
      const evaluations = donnees.evals[competence.id];
      if (!code) delete evaluations[eleve];
      else if (!this.codeDe(competence.id, eleve))
        evaluations[eleve] = avecLaNote(evaluations[eleve], code, texteDeLaDate(maintenant()));
    });
  },
};

Resultats.declarerPartie(membresDeLaCompetence);

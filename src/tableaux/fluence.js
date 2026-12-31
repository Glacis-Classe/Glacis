/* Fluence (Tableau › Lecture) : chronomètre, erreurs au clic, dernier mot lu,
   MCLM (mots correctement lus par minute), résultats par élève.
   Fichier : suivi/fluence.json
   Couche : fonctions (tableaux/) ; lit les prénoms (eleves/) et le calendrier (calendrier/).
   Données : lit et écrit suivi/fluence.json (donnée « fluence », déclarée ici).
   Accroches : PrenomsSuivis.declarer (un prénom changé suit dans les mesures) ; écoute « eleve:efface » (l'élève qui lit) ; ajoute ses boutons à ceux du tableau Lecture (Fluence.actionsLecture).
   Boucle admise avec lecture.js : la fluence est une partie du tableau Lecture (elle lit sa source et son curseur, la
     Lecture affiche ses boutons et lui passe ses touches) ; chacun emploie l'autre (règles du code, § 2). */
import { Crochets } from "../coeur/crochets.js";
import { DonneesFermees } from "../coeur/donnees-fermees.js";
import { DroitsAcces } from "../coeur/droits-acces.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { son } from "../coeur/son-et-ecran.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { estUnEleve, niveauDe } from "../eleves/eleves-et-appel.js";
import { brancherLEcrouDuMenu, menuDesElevesHtml } from "../eleves/menu-des-eleves.js";
import { PrenomsSuivis } from "../eleves/prenoms-suivis.js";
import { ouvrirLesResultats } from "./fluence-resultats.js";
import { Minute } from "./lecture-syllabaire-minute.js";
import { Lecture } from "./lecture.js";
import { Tableau } from "./tableaux.js";

/** Ce que le tableau Lecture compte pendant une lecture chronométrée (mots lus, erreurs, mots justes, durée, mots par minute).
 *  @typedef {{lus: number, err: number, ok: number, secondes: number, mclm: number}} ComptesDeLecture */
/** Une mesure telle que le chronomètre (ou le comptage des syllabes) la donne, avant la date, l'identifiant et le niveau ;
 *  « unite » vaut « syllabes » pour le syllabaire, sinon les mots.
 *  @typedef {{eleve: string, texte: string, premier: string, mots: number, erreurs: number, secondes: number,
 *    mclm: number, prepare?: boolean, unite?: string}} MesureALire */
/** Une mesure rangée dans suivi/fluence.json. @typedef {MesureALire & {id: string, date: string, niveau: string}} MesureDeFluence */
/** Les états du chronomètre : « prep » (réglages), « run » (lecture), « fin » (on clique le dernier mot lu), « res » (résultats).
 *  @typedef {"prep" | "run" | "fin" | "res"} EtatDuChronometre */
/** Ce que la fluence garde d'un tour à l'autre (un autre module peut le remettre d'un coup par « retablir »).
 *  @typedef {{actif: boolean, etat: EtatDuChronometre, eleve: string, duree: number, prepare: boolean, debut: number,
 *    fin: number | null, erreurs: Set<number>, ajust: number, heureDeDebut: number, ecoule: number,
 *    minut: ReturnType<typeof setInterval> | null, box: HTMLElement | null}} EtatDeFluence */
/** Les membres de la fluence (chacun est décrit plus bas, à sa place).
 *  @typedef {EtatDeFluence & {
 *    retablir: (etat: Partial<EtatDeFluence>) => void, basculer: () => void, raz: () => void, monter: () => void,
 *    mot: (i: number) => string, fmt: (secondes: number) => string, stats: () => ComptesDeLecture,
 *    rendre: () => void, teteHtml: () => string, corpsHtml: () => string, htmlEnCours: () => string,
 *    htmlFin: () => string, htmlBilan: () => string, htmlAvantLecture: () => string,
 *    brancher: (conteneur: HTMLElement) => void, corrigerErreurs: (sens: number) => void, demarrer: () => void,
 *    tic: () => void, terminer: () => void, clicMot: (i: number, droit?: boolean) => void, majMarques: () => void,
 *    touche: (evenement: KeyboardEvent) => boolean, titreTexte: () => string,
 *    ajouterMesure: (mesure: MesureALire) => void, enregistrer: () => void,
 *    resultats: () => Promise<void>, supprimerMesure: (id: string) => void,
 *    actionsLecture: (actions: import("./lecture.js").ActionDeLecture[]) => import("./lecture.js").ActionDeLecture[],
 *    brancherPage: (fond: HTMLElement) => void}} MembresDeFluence */

declarerDonnee("fluence", "suivi/fluence.json", { mesures: [] });
PrenomsSuivis.declarer({
  lieu: "Fluence",
  cle: "fluence",
  lire: () => /** @type {{mesures: MesureDeFluence[]}} */ (Store.get("fluence")),
  remplacer: (fluence, remplacer) => ({
    ...fluence,
    mesures: fluence.mesures.flatMap(mesure => {
      const eleve = remplacer(mesure.eleve);
      return eleve === null ? [] : { ...mesure, eleve };
    }),
  }),
  ecrire: fluence => Store.set("fluence", fluence),
});
const REPERES_FLUENCE = {
  CP: "Repères CP (programme 2024) : 15 à 30 mots/min en milieu d'année ; en fin d'année, 30 au minimum sans préparation, 50 après préparation.",
  CE1: "Repère de fin de CE1 (programme 2024) : 70 mots/min.",
  CE2: "Repère de fin de CE2 (programme 2024) : 90 mots/min.",
};
/** La fluence au tableau Lecture : chronomètre, erreurs au clic, dernier mot lu, mots correctement lus par minute, résultats par élève.
 *  @type {MembresDeFluence & ThisType<MembresDeFluence>} */
const Fluence = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). */
  retablir(etat) {
    Object.assign(this, etat);
  },
  actif: false,
  etat: "prep",
  eleve: "",
  duree: 60,
  prepare: false,
  debut: 0,
  fin: null,
  erreurs: new Set(),
  ajust: 0,
  heureDeDebut: 0,
  ecoule: 0,
  minut: null,
  box: null,
  /** Ouvre ou ferme la fenêtre de fluence. */
  basculer() {
    this.actif = !this.actif;
    if (this.actif) {
      if (Lecture.suivi) {
        Lecture.retablir({ suivi: false });
        $("#surfaceDuTableau .lectureMot.on")?.classList.remove("on");
      }
      this.raz();
    } else {
      clearInterval(/** @type {number | undefined} */ (this.minut));
      $("#tableauZone .fluenceZone")?.remove();
      $("#tableauZone")?.classList.remove("fluenceActive");
      this.majMarques();
    }
    Tableau.outils();
    this.monter();
  },
  /** Remet le compteur à zéro. */
  raz() {
    clearInterval(/** @type {number | undefined} */ (this.minut));
    this.etat = "prep";
    this.erreurs = new Set();
    this.fin = null;
    this.ajust = 0;
    this.ecoule = 0;
    this.debut = Math.max(0, Lecture.curseur);
    this.majMarques();
    this.rendre();
  },
  /** Pose la fenêtre de fluence sur l'écran. */
  monter() {
    $("#tableauZone .fluenceZone")?.remove();
    const zone = $("#tableauZone");
    zone?.classList.toggle("fluenceActive", this.actif);
    if (!this.actif || !zone) return;
    this.box = el("div", { class: "fluenceZone", "data-tour": "fluence.panneau" });
    zone.append(this.box);
    this.rendre();
    this.majMarques();
  },
  /** Le mot lu à cette place du texte affiché. @param {number} i @returns {string} */
  mot(i) {
    return (
      /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("#surfaceDuTableau .lectureMot"))[i]?.dataset
        .mot || ""
    );
  },
  fmt(secondes) {
    secondes = Math.max(0, Math.ceil(secondes));
    return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
  },
  /** Calcule les mots lus, les erreurs et les mots corrects. */
  stats() {
    const lus = this.fin == null ? 0 : this.fin - this.debut + 1;
    const err = Math.max(
      0,
      [...this.erreurs].filter(i => i >= this.debut && i <= (this.fin ?? 1e9)).length + this.ajust
    );
    const secondes = this.ecoule || this.duree,
      corrects = Math.max(0, lus - err);
    return { lus, err, ok: corrects, secondes: secondes, mclm: secondes ? Math.round((corrects * 60) / secondes) : 0 };
  },
  /** Dessine la fenêtre : réglages, chronomètre et résultats. */
  rendre() {
    const conteneur = this.box;
    if (!conteneur?.isConnected) return;
    // afficher, puis brancher les boutons ; ceux qui n'existent pas dans l'état affiché sont ignorés (d'où les « ?. »)
    conteneur.innerHTML = html`${this.teteHtml()}${this.corpsHtml()}`;
    elementExige("#fluenceFermer", conteneur).onclick = () => this.basculer();
    this.brancher(conteneur);
  },
  /* le haut du widget (titre, nom de l'élève, boutons) est commun aux quatre états */
  teteHtml() {
    const eleve = this.eleve && this.etat !== "prep" ? html`<span>${this.eleve}</span>` : "";
    return html`<div class="fluenceEntete"><b>${svg("chrono", "iconeSvg iconeDansTexte")}Fluence</b>${eleve}<button
      class="btn mini" id="fluenceFermer" title="Fermer le chronomètre de fluence">${svg("fermer")}</button></div>`;
  },
  /* quatre états : « prep » (réglages avant la lecture), « run » (lecture chronométrée), « fin » (on clique le dernier mot lu), puis les résultats */
  corpsHtml() {
    const corps =
      /** @type {Record<string, "htmlAvantLecture" | "htmlEnCours" | "htmlFin">} */ ({
        prep: "htmlAvantLecture",
        run: "htmlEnCours",
        fin: "htmlFin",
      })[this.etat] || "htmlBilan";
    return this[corps]();
  },
  /* lecture en cours : un clic sur un mot mal lu compte une erreur, un second clic l'annule */
  htmlEnCours() {
    return html`<div class="fluenceChrono" id="fluenceChrono">${this.fmt(this.duree - this.ecoule)}</div>
        <p class="small">Clic sur un mot mal lu : erreur (en rouge). Nouveau clic : annuler.</p>
        <div class="fluenceNombre">Erreurs : <b id="fluenceErreursNombre">${this.stats().err}</b></div>
        <button class="btn" id="fluenceStop"
          title="L'élève a fini le texte avant la fin du temps">${svg("stop")} Fini avant la fin <span class="small">(espace)</span></button>`;
  },
  /* lecture finie : l'enseignant clique sur le dernier mot lu */
  htmlFin() {
    return html`<div class="fluenceChrono fini">${this.fmt(this.duree - this.ecoule)}</div>
        <p class="fluenceMessage">${this.ecoule >= this.duree ? "Temps écoulé !" : "Lecture terminée."} Cliquez sur le <b>dernier mot lu</b>.</p>`;
  },
  /* résultats : mots lus, erreurs (corrigeables avec − et +) et mots correctement lus par minute, comparés aux repères du niveau de l'élève */
  htmlBilan() {
    const stats = this.stats(),
      niveau = /** @type {keyof typeof REPERES_FLUENCE | null} */ (this.eleve ? niveauDe(this.eleve) : null);
    const repere =
      niveau && REPERES_FLUENCE[niveau] ? html`<p class="small fluenceRepere">${REPERES_FLUENCE[niveau]}</p>` : "";
    return html`<div class="fluenceStatistiques"><div><span>Mots lus</span><b>${stats.lus}</b></div>
          <div><span>Erreurs</span><b><button class="btn mini" id="fluenceErreursMoins">${svg("moins")}</button> ${stats.err} <button class="btn mini"
            id="fluenceErreursPlus">${svg("ajouter")}</button></b></div>
          <div><span>Temps</span><b>${this.fmt(stats.secondes)}</b></div></div>
        <div class="fluenceBilan"><b>${stats.mclm}</b> mots correctement lus par minute</div>
        ${repere}
        <p class="small">Clic sur un mot : changer le dernier mot lu · clic droit : erreur.</p>
        <div class="fluenceBoutons"><button class="btn actionPrincipale"
          id="fluenceSave"${this.eleve ? "" : html` disabled`}>${svg("enregistrer", "iconeSvg iconeDansTexte")}Enregistrer${this.eleve ? " pour " + this.eleve : ""}</button><button
          class="btn" id="fluenceEleveSuivant">${svg("suivant")} Élève suivant</button></div>`;
  },
  /* les boutons de la fenêtre : réglages d'avant la lecture, puis arrêt, erreurs, enregistrement et élève suivant */
  brancher(conteneur) {
    /** Le champ (liste, case) qui a reçu l'évènement. @param {Event} evenement @returns {HTMLInputElement} */
    const champDe = evenement => /** @type {HTMLInputElement} */ (evenement.target);
    /** Branche une action sur un bouton ou un champ, s'il existe dans l'état affiché.
     *  @param {string} id @param {string} evenement @param {(evenement: Event) => void} action */
    const sur = (id, evenement, action) => $(id, conteneur)?.addEventListener(evenement, action);
    if (this.etat === "prep") brancherLEcrouDuMenu(conteneur, "fluence", "la fluence");
    sur("#fluenceEleve", "change", evenement => (this.eleve = champDe(evenement).value));
    sur("#fluenceDuree", "change", evenement => (this.duree = +champDe(evenement).value));
    sur("#fluenceTextePrepare", "change", evenement => (this.prepare = Boolean(champDe(evenement).checked)));
    sur("#fluenceDepart", "click", () => this.demarrer());
    sur("#boutonResultatsFluence", "click", () => this.resultats());
    sur("#fluenceStop", "click", () => this.terminer());
    sur("#fluenceErreursMoins", "click", () => this.corrigerErreurs(-1));
    sur("#fluenceErreursPlus", "click", () => this.corrigerErreurs(1));
    sur("#fluenceSave", "click", () => this.enregistrer());
    sur("#fluenceEleveSuivant", "click", () => {
      this.eleve = "";
      this.raz();
    });
  },
  /* corrige le nombre d'erreurs d'une unité (− ou +) */
  corrigerErreurs(sens) {
    this.ajust += sens;
    this.rendre();
  },
  /* avant la lecture : l'élève, la durée, le texte préparé, le mot de départ */
  htmlAvantLecture() {
    const durees = [30, 60, 120].map(
      valeur =>
        html`<option value="${valeur}"${valeur === this.duree ? html` selected` : ""}>${valeur < 60 ? valeur + " s" : valeur / 60 + " min"}</option>`
    );
    return html`<div class="fluenceEtiquetteEleve">${menuDesElevesHtml("fluenceEleve", "fluence", this.eleve)}</div>
        <div class="fluenceReglages"><label>Durée <select id="fluenceDuree">${durees}</select></label>
          <label class="caseACocher"><input type="checkbox" id="fluenceTextePrepare"${this.prepare ? html` checked` : ""}> texte préparé</label></div>
        <p class="small">Départ : <b>« ${this.mot(this.debut)} »</b> · un clic sur un mot change le départ.</p>
        <button class="btn actionPrincipale fluenceBoutonDepart" id="fluenceDepart">${svg("lectureMedia")} Top départ <span class="small">(espace)</span></button>
        <button class="btn fluenceBas" id="boutonResultatsFluence">${svg("resultats", "iconeSvg iconeDansTexte")}Résultats de la classe</button>`;
  },
  /** Lance le chronomètre de lecture. */
  demarrer() {
    if (!this.eleve) return toast("Choisissez d'abord l'élève qui lit.", "warn");
    if (!document.querySelectorAll("#surfaceDuTableau .lectureMot").length) return toast("Aucun texte à lire.", "warn");
    this.etat = "run";
    this.erreurs = new Set();
    this.ajust = 0;
    this.fin = null;
    this.ecoule = 0;
    this.heureDeDebut = Date.now();
    clearInterval(/** @type {number | undefined} */ (this.minut));
    this.minut = setInterval(() => this.tic(), 200);
    son([[660, 0, 0.15, 0.25]]);
    this.rendre();
    this.majMarques();
  },
  /** Met le chronomètre à jour à chaque seconde. */
  tic() {
    this.ecoule = Math.min(this.duree, (Date.now() - this.heureDeDebut) / 1000);
    if (this.ecoule >= this.duree) return this.terminer();
    const chrono = $("#fluenceChrono");
    if (chrono) {
      chrono.textContent = this.fmt(this.duree - this.ecoule);
      chrono.classList.toggle("bientot", this.duree - this.ecoule <= 10);
    }
  },
  /** Arrête le chronomètre et affiche le résultat. */
  terminer() {
    clearInterval(/** @type {number | undefined} */ (this.minut));
    this.ecoule = Math.min(this.duree, (Date.now() - this.heureDeDebut) / 1000);
    this.etat = "fin";
    son([
      [880, 0, 0.3, 0.3],
      [660, 0.32, 0.4, 0.3],
    ]);
    this.rendre();
  },
  /** Marque le mot cliqué (en erreur au clic droit). */
  clicMot(i, droit) {
    if (this.etat === "prep") {
      if (!droit) {
        this.debut = i;
        Lecture.retablir({ curseur: i });
      }
    } else if (this.etat === "run" || droit) {
      if (i < this.debut) return;
      this.erreurs.has(i) ? this.erreurs.delete(i) : this.erreurs.add(i);
      const n = $("#fluenceErreursNombre");
      if (n) n.textContent = String(this.stats().err);
      if (this.etat === "res") this.rendre();
    } else {
      if (i < this.debut) return toast("Ce mot est avant le départ.", "warn");
      this.fin = i;
      this.etat = "res";
    }
    this.majMarques();
    if (this.etat !== "run") this.rendre();
  },
  /** Redessine les marques des mots lus et des erreurs. */
  majMarques() {
    document.querySelectorAll("#surfaceDuTableau .lectureMot").forEach((element, i) => {
      element.classList.toggle("fluenceMotDebut", this.actif && i === this.debut);
      element.classList.toggle("fluenceMotErreur", this.actif && this.erreurs.has(i));
      element.classList.toggle("fluenceMotFin", this.actif && i === this.fin);
      element.classList.toggle("fluenceHors", this.actif && this.fin != null && (i > this.fin || i < this.debut));
    });
  },
  /** Réagit aux touches du clavier pendant la lecture. */
  touche(evenement) {
    if (evenement.key !== " ") return false;
    if (this.etat === "prep") {
      this.demarrer();
      return true;
    }
    if (this.etat === "run") {
      this.terminer();
      return true;
    }
    return false;
  },
  /* ----- enregistrement et résultats ----- */
  titreTexte() {
    const source = Lecture.reglages().source;
    return source?.nom ? source.nom.replace(/\.[^.]+$/, "") : "texte tapé";
  },
  /** Range une mesure dans suivi/fluence.json (seul point d'écriture des mesures) : texte lu ici, ou syllabes du
   *  syllabaire (tableaux/lecture-syllabaire-minute.js, unite « syllabes »). La date, l'identifiant et le niveau sont
   *  ajoutés ici. */
  ajouterMesure(mesure) {
    if (!DroitsAcces.enregistrable("fluence")) {
      toast(
        `Mesure non enregistrée : les résultats sont réservés à l'enseignant. Vous pouvez la noter dans votre message : ` +
          `${mesure.eleve}, ${mesure.mclm} par minute.`,
        "warn",
        12000
      );
      return;
    }
    if (!estUnEleve(mesure.eleve))
      return toast("Mesure non enregistrée : cet élève n'est plus dans Glacis. Choisissez l'élève qui lit.", "warn");
    const donnees = structuredClone(Store.get("fluence"));
    donnees.mesures = donnees.mesures || [];
    donnees.mesures.push({
      id: Date.now().toString(36),
      date: texteDeLaDate(maintenant()),
      niveau: niveauDe(mesure.eleve),
      ...mesure,
    });
    Store.set("fluence", donnees);
    const unite = mesure.unite === "syllabes" ? "syllabes" : "mots";
    toast(`${mesure.eleve} : ${mesure.mclm} ${unite}/min enregistrés.`);
  },
  /** Enregistre la mesure de l'élève. */
  enregistrer() {
    const stats = this.stats();
    this.ajouterMesure({
      eleve: this.eleve,
      texte: this.titreTexte(),
      premier: this.mot(this.debut),
      mots: stats.lus,
      erreurs: stats.err,
      secondes: Math.round(stats.secondes),
      mclm: stats.mclm,
      prepare: this.prepare,
    });
    this.eleve = "";
    this.raz();
  },
  /** Retire une mesure de suivi/fluence.json (la fenêtre des résultats le demande ici : la fluence est propriétaire de la donnée). @param {string} id */
  supprimerMesure(id) {
    const donnees = structuredClone(Store.get("fluence"));
    donnees.mesures = donnees.mesures.filter((/** @type {MesureDeFluence} */ autre) => autre.id !== id);
    Store.set("fluence", donnees);
  },
  /** Ouvre la fenêtre des résultats de fluence, élève par élève (le détail est dans fluence-resultats.js). */
  resultats() {
    if (!DroitsAcces.lisible("fluence")) return DonneesFermees.dire("Fluence : résultats de la classe");
    return ouvrirLesResultats(this);
  },
  /* ----- avec Lecture : le bouton dans les actions, les clics sur les mots ----- */
  actionsLecture(actions) {
    if (!Lecture.reglages().source) return actions;
    actions.splice(2, 0, {
      id: "acLFlu",
      contenu: html`${svg("chrono", "iconeSvg iconeDansTexte")}${Fluence.actif ? "Fluence (ouverte)" : "Fluence"}`,
      title: "Chronomètre de fluence : mots correctement lus par minute, résultats par élève",
      faire: () => Fluence.basculer(),
      on: Fluence.actif,
    });
    if (Fluence.actif) return actions.filter(action => action.id !== "acLSui");
    return actions;
  },
  /** Branche les clics sur la page lue (mots, menu contextuel). */
  brancherPage(fond) {
    const page = $(".lectureFeuille", fond);
    if (!page || page.classList.contains("vide")) return;
    page.addEventListener(
      "click",
      evenement => {
        const mot = /** @type {HTMLElement} */ (evenement.target).closest(".lectureMot");
        if (!mot || Tableau.dessin || !Fluence.actif) return;
        evenement.stopImmediatePropagation();
        Fluence.clicMot(+(/** @type {string} */ (/** @type {HTMLElement} */ (mot).dataset.rangMot)));
      },
      true
    );
    page.addEventListener(
      "dblclick",
      evenement => {
        if (Fluence.actif) {
          evenement.stopImmediatePropagation();
          getSelection()?.removeAllRanges();
        }
      },
      true
    );
    page.addEventListener("contextmenu", evenement => {
      const mot = /** @type {HTMLElement} */ (evenement.target).closest(".lectureMot");
      if (!mot || !Fluence.actif) return;
      evenement.preventDefault();
      Fluence.clicMot(+(/** @type {string} */ (/** @type {HTMLElement} */ (mot).dataset.rangMot)), true);
    });
    if (Fluence.actif) Fluence.monter();
  },
};

/* le comptage des syllabes en une minute (syllabaire) range ses mesures ici et ouvre les mêmes résultats */
Minute.declarerFluence({
  enregistrer: (/** @type {MesureALire} */ mesure) => Fluence.ajouterMesure(mesure),
  resultats: () => Fluence.resultats(),
});

/* la mesure en cours d'un élève effacé ne vaut plus rien : le chronomètre repart sans élève */
Crochets.sur("eleve:efface", prenom => {
  if (Fluence.eleve !== prenom) return;
  Fluence.eleve = "";
  if (Fluence.actif) Fluence.raz();
});

export { Fluence };

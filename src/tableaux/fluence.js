/* Fluence (Tableau › Lecture) : chronomètre, erreurs au clic, dernier mot lu,
   MCLM (mots correctement lus par minute), résultats par élève.
   Fichier : suivi/fluence.json
   Couche : fonctions (tableaux/) ; lit les prénoms (eleves/) et le calendrier (calendrier/).
   Données : lit et écrit suivi/fluence.json (donnée « fluence », déclarée ici).
   Accroches : aucune ; ajoute ses boutons à ceux du tableau Lecture (Fluence.actionsLecture).
   Boucle admise avec lecture.js : la fluence est une partie du tableau Lecture (elle lit sa source et son curseur, la
     Lecture affiche ses boutons et lui passe ses touches) ; chacun emploie l'autre (règles du code, § 2). */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { son } from "../coeur/son-et-ecran.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { badgeDuNiveau, coursDouble, eleves, niveauDe } from "../eleves/eleves-et-appel.js";
import { Minute } from "./lecture-syllabaire-minute.js";
import { Lecture } from "./lecture.js";
import { Tableau } from "./tableaux.js";

declarerDonnee("fluence", "suivi/fluence.json", { mesures: [] });
const REPERES_FLUENCE = {
  CP: "Repères CP (programme 2024) : 15 à 30 mots/min en milieu d'année ; en fin d'année, 30 au minimum sans préparation, 50 après préparation.",
  CE1: "Repère de fin de CE1 (programme 2024) : 70 mots/min.",
  CE2: "Repère de fin de CE2 (programme 2024) : 90 mots/min.",
};
/* l'écart entre la première et la dernière mesure, en vert s'il monte (« +12 »), en rouge s'il descend */
const ecartHtml = ecart => `<span class="${ecart >= 0 ? "fluUp" : "fluDn"}">${ecart >= 0 ? "+" : ""}${ecart}</span>`;
/** La fluence au tableau Lecture : chronomètre, erreurs au clic, dernier mot lu, mots correctement lus par minute, résultats par élève. */
const Fluence = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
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
        $("#tbFond .lectureMot.on")?.classList.remove("on");
      }
      this.raz();
    } else {
      clearInterval(this.minut);
      $("#tbZone .fluenceZone")?.remove();
      $("#tbZone")?.classList.remove("fluOn");
      this.majMarques();
    }
    Tableau.outils();
    this.monter();
  },
  /** Remet le compteur à zéro. */
  raz() {
    clearInterval(this.minut);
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
    $("#tbZone .fluenceZone")?.remove();
    const zone = $("#tbZone");
    zone?.classList.toggle("fluOn", this.actif);
    if (!this.actif || !zone) return;
    this.box = el("div", { class: "fluenceZone", "data-tour": "fluence.panneau" });
    zone.append(this.box);
    this.rendre();
    this.majMarques();
  },
  mot(i) {
    return document.querySelectorAll("#tbFond .lectureMot")[i]?.dataset.m || "";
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
    $("#fluenceFermer", conteneur).onclick = () => this.basculer();
    this.brancher(conteneur);
  },
  /* le haut du widget (titre, nom de l'élève, boutons) est commun aux quatre états */
  teteHtml() {
    const eleve = this.eleve && this.etat !== "prep" ? html`<span>${this.eleve}</span>` : "";
    return html`<div class="fluenceEntete"><b>${html.brut(svg("chrono", "iconeSvg iconeDansTexte"))}Fluence</b>${eleve}<button
      class="btn mini" id="fluenceFermer" title="Fermer le chronomètre de fluence">${html.brut(svg("fermer"))}</button></div>`;
  },
  /* quatre états : « prep » (réglages avant la lecture), « run » (lecture chronométrée), « fin » (on clique le dernier mot lu), puis les résultats */
  corpsHtml() {
    const corps = { prep: "htmlAvantLecture", run: "htmlEnCours", fin: "htmlFin" }[this.etat] || "htmlBilan";
    return this[corps]();
  },
  /* lecture en cours : un clic sur un mot mal lu compte une erreur, un second clic l'annule */
  htmlEnCours() {
    return html`<div class="fluChr" id="fluChr">${this.fmt(this.duree - this.ecoule)}</div>
        <p class="small">Clic sur un mot mal lu : erreur (en rouge). Nouveau clic : annuler.</p>
        <div class="fluNb">Erreurs : <b id="fluenceErreursNombre">${this.stats().err}</b></div>
        <button class="btn" id="fluStop"
          title="L'élève a fini le texte avant la fin du temps">${html.brut(svg("stop"))} Fini avant la fin <span class="small">(espace)</span></button>`;
  },
  /* lecture finie : l'enseignant clique sur le dernier mot lu */
  htmlFin() {
    return html`<div class="fluChr fini">${this.fmt(this.duree - this.ecoule)}</div>
        <p class="fluenceMessage">${this.ecoule >= this.duree ? "⏰ Temps écoulé !" : "Lecture terminée."} Cliquez sur le <b>dernier mot lu</b>.</p>`;
  },
  /* résultats : mots lus, erreurs (corrigeables avec − et +) et mots correctement lus par minute, comparés aux repères du niveau de l'élève */
  htmlBilan() {
    const stats = this.stats(),
      niveau = this.eleve ? niveauDe(this.eleve) : null;
    const repere =
      niveau && REPERES_FLUENCE[niveau] ? html`<p class="small fluRep">${REPERES_FLUENCE[niveau]}</p>` : "";
    return html`<div class="fluSt"><div><span>Mots lus</span><b>${stats.lus}</b></div>
          <div><span>Erreurs</span><b><button class="btn mini" id="fluenceErreursMoins">${html.brut(svg("moins"))}</button> ${stats.err} <button class="btn mini"
            id="fluenceErreursPlus">${html.brut(svg("ajouter"))}</button></b></div>
          <div><span>Temps</span><b>${this.fmt(stats.secondes)}</b></div></div>
        <div class="fluenceBilan"><b>${stats.mclm}</b> mots correctement lus par minute</div>
        ${repere}
        <p class="small">Clic sur un mot : changer le dernier mot lu · clic droit : erreur.</p>
        <div class="fluB2"><button class="btn actionPrincipale"
          id="fluSave"${this.eleve ? "" : html` disabled`}>${html.brut(svg("enregistrer", "iconeSvg iconeDansTexte"))}Enregistrer${this.eleve ? " pour " + this.eleve : ""}</button><button
          class="btn" id="fluRaz">${html.brut(svg("suivant"))} Élève suivant</button></div>`;
  },
  /* les boutons de la fenêtre : réglages d'avant la lecture, puis arrêt, erreurs, enregistrement et élève suivant */
  brancher(conteneur) {
    const sur = (id, evenement, action) => $(id, conteneur)?.addEventListener(evenement, action);
    sur("#fluenceEleve", "change", evenement => (this.eleve = evenement.target.value));
    sur("#fluenceDuree", "change", evenement => (this.duree = +evenement.target.value));
    sur("#fluenceTextePrepare", "change", evenement => (this.prepare = evenement.target.checked));
    sur("#fluenceDepart", "click", () => this.demarrer());
    sur("#fluRes", "click", () => this.resultats());
    sur("#fluStop", "click", () => this.terminer());
    sur("#fluenceErreursMoins", "click", () => this.corrigerErreurs(-1));
    sur("#fluenceErreursPlus", "click", () => this.corrigerErreurs(1));
    sur("#fluSave", "click", () => this.enregistrer());
    sur("#fluRaz", "click", () => {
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
    const choixEleves = eleves().map(
      eleve => html`<option${eleve === this.eleve ? html` selected` : ""}>${eleve}</option>`
    );
    const durees = [30, 60, 120].map(
      valeur =>
        html`<option value="${valeur}"${valeur === this.duree ? html` selected` : ""}>${valeur < 60 ? valeur + " s" : valeur / 60 + " min"}</option>`
    );
    return html`<label class="fluenceEtiquetteEleve">Élève <select id="fluenceEleve"><option value="">— qui lit ? —</option>${choixEleves}</select></label>
        <div class="fluenceReglages"><label>Durée <select id="fluenceDuree">${durees}</select></label>
          <label class="caseACocher"><input type="checkbox" id="fluenceTextePrepare"${this.prepare ? html` checked` : ""}> texte préparé</label></div>
        <p class="small">Départ : <b>« ${this.mot(this.debut)} »</b> · un clic sur un mot change le départ.</p>
        <button class="btn actionPrincipale fluGo" id="fluenceDepart">${html.brut(svg("lectureMedia"))} Top départ <span class="small">(espace)</span></button>
        <button class="btn fluBas" id="fluRes">${html.brut(svg("resultats", "iconeSvg iconeDansTexte"))}Résultats de la classe</button>`;
  },
  /** Lance le chronomètre de lecture. */
  demarrer() {
    if (!this.eleve) return toast("Choisissez d'abord l'élève qui lit.", "warn");
    if (!document.querySelectorAll("#tbFond .lectureMot").length) return toast("Aucun texte à lire.", "warn");
    this.etat = "run";
    this.erreurs = new Set();
    this.ajust = 0;
    this.fin = null;
    this.ecoule = 0;
    this.heureDeDebut = Date.now();
    clearInterval(this.minut);
    this.minut = setInterval(() => this.tic(), 200);
    son([[660, 0, 0.15, 0.25]]);
    this.rendre();
    this.majMarques();
  },
  /** Met le chronomètre à jour à chaque seconde. */
  tic() {
    this.ecoule = Math.min(this.duree, (Date.now() - this.heureDeDebut) / 1000);
    if (this.ecoule >= this.duree) return this.terminer();
    const chrono = $("#fluChr");
    if (chrono) {
      chrono.textContent = this.fmt(this.duree - this.ecoule);
      chrono.classList.toggle("bientot", this.duree - this.ecoule <= 10);
    }
  },
  /** Arrête le chronomètre et affiche le résultat. */
  terminer() {
    clearInterval(this.minut);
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
    document.querySelectorAll("#tbFond .lectureMot").forEach((element, i) => {
      element.classList.toggle("fluDeb", this.actif && i === this.debut);
      element.classList.toggle("fluErr", this.actif && this.erreurs.has(i));
      element.classList.toggle("fluFin", this.actif && i === this.fin);
      element.classList.toggle("fluHors", this.actif && this.fin != null && (i > this.fin || i < this.debut));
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
    const source = Lecture.p().source;
    return source?.nom ? source.nom.replace(/\.[^.]+$/, "") : "texte tapé";
  },
  /** Range une mesure dans suivi/fluence.json (seul point d'écriture des mesures) : texte lu ici, ou syllabes du
   *  syllabaire (tableaux/lecture-syllabaire-minute.js, unite « syllabes »). La date, l'identifiant et le niveau sont
   *  ajoutés ici. @param {object} mesure {eleve, texte, premier, mots, erreurs, secondes, mclm, prepare?, unite?} */
  ajouterMesure(mesure) {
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
    toast(`${esc(mesure.eleve)} : ${mesure.mclm} ${unite}/min enregistrés.`);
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
  /** Les mesures d'un élève, une pastille chacune (date et score ; clic pour la supprimer). @param {object[]} liste
   *  @returns {string} */
  boutonsMesures(liste) {
    return liste
      .map(
        mesure =>
          `<button class="fluenceSupprimerMesure" data-del="${mesure.id}" title="${esc(mesure.texte)} ` +
          `· ${mesure.mots} ${mesure.unite === "syllabes" ? "syllabes" : "mots"}, ${mesure.erreurs} ` +
          `erreur${mesure.erreurs > 1 ? "s" : ""}, ${mesure.secondes} s${mesure.prepare ? " · texte préparé" : ""} — ` +
          `clic pour supprimer">${dateDuTexte(mesure.date).getDate()}/${dateDuTexte(mesure.date).getMonth() + 1} · ` +
          `<b>${mesure.mclm}</b>${mesure.prepare ? svg("etoile", "iconeSvg iconeDansTexte") : ""}</button>`
      )
      .join("");
  },
  /** La petite courbe et l'écart entre la première et la dernière mesure. @param {object[]} liste
   *  @param {Function} courbe dessine la courbe @returns {string} */
  evolution(liste, courbe) {
    const ecart = liste.length > 1 ? liste.at(-1).mclm - liste[0].mclm : null;
    return `${courbe(liste)}${ecart != null ? ecartHtml(ecart) : ""}`;
  },
  /** Le tableau des résultats : une ligne par élève, ses mesures (textes, puis syllabes) et leur évolution.
   *  @returns {string} */
  htmlResultats() {
    const mesures = (Store.get("fluence").mesures || [])
      .slice()
      .sort((premier, second) => premier.date.localeCompare(second.date) || premier.id.localeCompare(second.id));
    const noms = [...eleves(), ...[...new Set(mesures.map(x => x.eleve))].filter(n => !eleves().includes(n))];
    /** Dessine la petite courbe des mesures d'un élève. */
    const spark = liste => {
      if (liste.length < 2) return "";
      const maximum = Math.max(...liste.map(x => x.mclm), 10),
        largeur = 90,
        hauteur = 26;
      const pts = liste
        .map(
          (x, k) =>
            `${((k / (liste.length - 1)) * largeur).toFixed(1)},${(hauteur - (x.mclm / maximum) * hauteur).toFixed(1)}`
        )
        .join(" ");
      return `<svg class="fluSpk" viewBox="-2 -2 ${largeur + 4} ${hauteur + 4}"><polyline points="${pts}"/></svg>`;
    };
    const sans = noms.filter(n => !mesures.some(x => x.eleve === n)),
      avec = noms.filter(n => mesures.some(x => x.eleve === n));
    if (!avec.length) return `<p>Aucune mesure enregistrée pour l'instant.</p>`;
    return `<table class="fluenceTableau"><thead><tr><th>Élève</th><th>Mesures (date · MCLM, puis syllabes · SCLM)</th><th>Évolution</th></tr></thead><tbody>${avec
      .map(n => {
        const mesuresEleve = mesures.filter(x => x.eleve === n);
        const textes = mesuresEleve.filter(mesure => mesure.unite !== "syllabes"),
          syllabes = mesuresEleve.filter(mesure => mesure.unite === "syllabes");
        const enSyllabes = syllabes.length
          ? `<div class="fluSyl"><span class="small">syllabes</span>${this.boutonsMesures(syllabes)}</div>`
          : "";
        return (
          `<tr><td><b>${esc(n)}</b> ${coursDouble() ? badgeDuNiveau(n) : ""}</td>` +
          `<td class="fluenceCelluleMesures">${textes.length ? this.boutonsMesures(textes) : '<span class="small">—</span>'}${enSyllabes}</td>
        <td>${this.evolution(textes, spark)}${syllabes.length > 1 ? `<div>${this.evolution(syllabes, spark)}</div>` : ""}</td></tr>`
        );
      })
      .join("")}</tbody></table>
      ${sans.length ? `<p class="small">Pas encore de mesure : ${sans.map(esc).join(", ")}.</p>` : ""}`;
  },
  /** Ouvre la fenêtre des résultats de fluence, élève par élève. */
  async resultats() {
    const rendre = () => this.htmlResultats();
    await Dialogue.ouvrir(
      `<h3>Fluence : résultats de la classe</h3>
      <p class="small">MCLM : mots correctement lus par minute ; SCLM : syllabes correctement lues par minute ` +
        `(syllabaire, « Une minute »). ★ : texte préparé. Clic sur une mesure pour la supprimer (erreur de saisie).</p>
      <div class="fluTab" id="fluTab">${rendre()}</div>
      <div class="boutonsDialogue"><button class="btn" id="fluCsv">Exporter (tableur CSV)</button><span style="flex:1"></span><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("dlgLarge");
        $("[data-annuler]", dialogue).onclick = () => fermer(null);
        /** Branche les boutons de la fenêtre des résultats. */
        const brancher = () =>
          dialogue.querySelectorAll("[data-del]").forEach(
            x =>
              (x.onclick = async () => {
                if (
                  !(await Dialogue.confirmer("Supprimer cette mesure de fluence ?", { ok: "Supprimer", danger: true }))
                )
                  return this.resultats();
                const donnees = structuredClone(Store.get("fluence"));
                donnees.mesures = donnees.mesures.filter(y => y.id !== x.dataset.del);
                Store.set("fluence", donnees);
                this.resultats();
              })
          );
        brancher();
        $("#fluCsv", dialogue).onclick = () => {
          const mesures = Store.get("fluence").mesures || [];
          const csv =
            "﻿Date;Élève;Niveau;Texte;Lus;Unité;Erreurs;Secondes;Par minute;Préparé\n" +
            mesures
              .map(x =>
                [
                  x.date,
                  x.eleve,
                  x.niveau,
                  x.texte,
                  x.mots,
                  x.unite || "mots",
                  x.erreurs,
                  x.secondes,
                  x.mclm,
                  x.prepare ? "oui" : "non",
                ]
                  .map(valeur => `"${String(valeur).replace(/"/g, '""')}"`)
                  .join(";")
              )
              .join("\n");
          const lien = el("a", {
            href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })),
            download: "fluence.csv",
          });
          document.body.append(lien);
          lien.click();
          lien.remove();
        };
      }
    );
  },
  /* ----- avec Lecture : le bouton dans les actions, les clics sur les mots ----- */
  actionsLecture(actions) {
    if (!Lecture.p().source) return actions;
    actions.splice(2, 0, {
      id: "acLFlu",
      contenuHtml: Fluence.actif ? "⏱ Fluence (ouverte)" : "⏱ Fluence",
      title: "Chronomètre de fluence : mots correctement lus par minute, résultats par élève",
      faire: () => Fluence.basculer(),
      on: Fluence.actif,
    });
    if (Fluence.actif) return actions.filter(action => action.id !== "acLSui");
    return actions;
  },
  /** Branche les clics sur la page lue (mots, menu contextuel). */
  brancherPage(fond) {
    const page = $(".lcPage", fond);
    if (!page || page.classList.contains("vide")) return;
    page.addEventListener(
      "click",
      evenement => {
        const w = evenement.target.closest(".lectureMot");
        if (!w || Tableau.dessin || !Fluence.actif) return;
        evenement.stopImmediatePropagation();
        Fluence.clicMot(+w.dataset.w);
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
      const w = evenement.target.closest(".lectureMot");
      if (!w || !Fluence.actif) return;
      evenement.preventDefault();
      Fluence.clicMot(+w.dataset.w, true);
    });
    if (Fluence.actif) Fluence.monter();
  },
};

/* le comptage des syllabes en une minute (syllabaire) range ses mesures ici et ouvre les mêmes résultats */
Minute.declarerFluence({ enregistrer: mesure => Fluence.ajouterMesure(mesure), resultats: () => Fluence.resultats() });

export { Fluence };

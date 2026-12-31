/* Lecture flash (rituel) : mots outils, mots invariables ou irréguliers affichés un instant puis cachés, listes par niveau.
   Couche : fonctions (rituels/).
   Données : lit et écrit les réglages de la lecture flash (liste, durée d'affichage : ritPrefs, ritRegler) et la série gardée
     (RitMemo).
   Accroches : aucune.
   Pourquoi ainsi : sorti de rituels-multi-niveaux.js, un fichier par rituel.
     Hors de toute boucle : appelle l'onglet (onglet-rituels.js : Rituels.rendre), qui ne l'importe pas. */

import { Dialogue } from "../coeur/dialogues.js";
import { melanger } from "../coeur/hasard.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { RitChrono } from "./cartes-des-rituels.js";
import { RitCommandes } from "./commandes.js";
import { ritImprimer, RitMemo, ritTete } from "./garder-imprimer.js";
import { Rituels } from "./onglet-rituels.js";
import { RIT_LIGNES, ritColonnes, ritCouleurLigne, ritNiveau, ritPalier } from "./rituels-multi-niveaux.js";
import { RIT_DEFAUT, ritPrefs, ritRegler } from "./rituels.js";
import { RitSerie } from "./serie-de-cartes.js";

/** @typedef {import("./garder-imprimer.js").ConteneurDeBoutons} ConteneurDeBoutons */
/** Ce que l'on choisit pour imprimer la lecture de mots : la durée (en minutes) et la répétition de la liste.
 *  @typedef {{min: number, repeter: boolean}} ChoixDeLecture */
/** La fermeture de la fenêtre d'impression. @typedef {import("../coeur/dialogues.js").FermetureDeDialogue<ChoixDeLecture>} FermetureDeLecture */
/** Les membres du rituel de lecture flash (`minut` : le minuteur en cours ; `cle` : la clé de la série en mémoire).
 *  @typedef {{retablir: (etat: EtatDe<MembresDeLecture>) => void, i: number, mots: string[], phase: string, minut: ?ReturnType<typeof setTimeout>, cle: ?string,
 *    liste: () => string[], duree: () => number, cleListe: (niveau?: string) => string, nombre: () => number,
 *    rendre: () => void, tirer: () => string[], dessinerListe: () => void, colonnes: () => number, plan: () => void,
 *    chronometree: (duree?: number) => void, imprimer: () => Promise<void>, suivant: () => void, basculerMot: () => void,
 *    montrer: () => void, afficher: () => void, majCommandes: (fin: boolean) => void, carteHtml: () => string,
 *    touche: (avant: boolean) => void, editer: () => Promise<void>}} MembresDeLecture */

/* ---------- LECTURE FLASH ---------- */
/** Les listes de mots proposées par niveau (au CP, ce sont les mots outils des réglages). @type {Record<string, string>} */
const LF_LISTES = {
  GS: "a, e, i, o, u, l, m, r, s, p, t, ma, la, ri, lo",
  CE1: "alors, après, aujourd'hui, aussi, avant, avec, beaucoup, bientôt, chez, comme, dans, depuis, dehors, encore, ensuite, hier, jamais, longtemps, maintenant, parce que, pendant, peut-être, plus, pourquoi, près, quand, souvent, toujours, très, trop, vite",
  CE2: "femme, monsieur, second, oignon, automne, août, sept, fusil, album, examen, chorale, orchestre, gentil, ville, fille, million, ville, cœur, sœur, yeux, œil, exemple, exercice",
  CM1: "aujourd'hui, néanmoins, quelquefois, auparavant, désormais, particulièrement, malheureusement, immédiatement, évidemment, suffisamment, extraordinaire, incroyable, inoubliable, dangereusement",
  CM2: "anticonstitutionnel, chrysanthème, rhinocéros, archéologue, hippopotame, préhistorique, philosophie, psychologie, orthographe, chorégraphie, technologie, catastrophe, enthousiasme, accueillir",
};
/** Le rituel de lecture flash : mots outils, mots invariables ou irréguliers affichés un instant, listes par niveau.
 *  @type {MembresDeLecture & ThisType<MembresDeLecture>} */
const RitLecture = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeLecture>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  i: -1,
  mots: [],
  phase: "vide",
  minut: null,
  cle: null,
  /** La liste des mots du niveau : celle choisie, sinon celle proposée. */
  liste() {
    const prefs = ritPrefs(),
      niveau = ritNiveau(),
      perso = (prefs.lfListes || {})[niveau];
    const texte = perso || (niveau === "CP" ? prefs.motsOutils : LF_LISTES[niveau] || LF_LISTES.CE1);
    return texte
      .split(/[,;\n]+/)
      .map((/** @type {string} */ mot) => mot.trim())
      .filter(Boolean);
  },
  /** Le temps d'affichage : choisi (socle commun, series.lecture.duree, en secondes), sinon selon le palier. @returns {number} */
  duree() {
    const secondes = +(/** @type {number} */ (RitSerie.brut("lecture").duree));
    return (
      (secondes > 0
        ? secondes
        : /** @type {Record<string, number>} */ ({ etaye: 2, attendu: 1, expert: 0.5 })[ritPalier()]) * 1000
    );
  },
  /** La clé de la série en mémoire (RitMemo) : niveau, liste, nombre de mots (aussi pour les séances).
   *  @param {string} [niveau] @returns {string} */
  cleListe(niveau = ritNiveau()) {
    return niveau + "|" + this.liste().join(",") + "|" + this.nombre();
  },
  /** Le nombre de mots de la série (0 : toute la liste). @returns {number} */
  nombre() {
    const n = RitSerie.reglages("lecture").n;
    return [6, 8, 10, 12, 15, 20].includes(/** @type {number} */ (n)) ? /** @type {number} */ (n) : 0;
  },
  /** Dessine le rituel : une série gardée (le cadenas) reprend le même ordre de mots ; boutons « Garder » et « Imprimer » sous la carte. */
  rendre() {
    const cle = this.cleListe(),
      verrou = RitMemo.verrou("lecture");
    if (verrou) {
      this.mots = [...verrou.data.mots];
      if (this.cle !== cle) {
        this.i = -1;
        this.phase = "vide";
      }
      this.cle = cle;
    }
    this.dessinerListe();
    RitMemo.poser("lecture", /** @type {string} */ (this.cle), { mots: [...this.mots] });
    const bar = $("#zoneDuRituel .flashBoutons");
    if (!bar) return;
    bar.insertAdjacentHTML("beforeend", html`${RitMemo.boutons("lecture")}${RitCommandes.imprimer("lfImp")}`);
    RitMemo.brancher(bar, "lecture", () => Rituels.rendre());
    elementExige("#lfImp", bar).onclick = () => this.imprimer();
  },
  /** La série : N mots tirés de la liste (ou toute la liste), mélangés ; à la fin, toute la série à relire, en lignes de
   *  couleurs numérotées (socle commun des rituels en cartes). @returns {string[]} */
  tirer() {
    const melangee = melanger(this.liste()),
      n = this.nombre();
    return n ? melangee.slice(0, n) : melangee;
  },
  /** Dessine les options de la lecture flash : liste, temps d'affichage, nombre de mots. */
  dessinerListe() {
    const options = /** @type {HTMLElement} */ ($("#optionsDuRituel")),
      niveau = ritNiveau(),
      cle = this.cleListe();
    // si le niveau, la liste ou le nombre de mots a changé, on tire une nouvelle série et on repart de zéro
    if (cle !== this.cle) {
      this.cle = cle;
      this.mots = this.tirer();
      this.i = -1;
      this.phase = "vide";
    }
    // durée d'affichage de chaque mot : 0 veut dire « selon le palier » (étayé 2 s, attendu 1 s, expert 0,5 s)
    const dureeChoisie = +(/** @type {number} */ (RitSerie.brut("lecture").duree)) || 0;
    options.innerHTML = html`<button class="btn" id="lectureFlashListe">${svg("crayonEdit", "iconeSvg iconeDansTexte")}Liste du ${niveau}…</button>
      <label title="Temps pendant lequel chaque mot reste affiché">Affichage <select id="lectureFlashDuree">${[
        [
          0,
          `selon le palier (${/** @type {Record<string, number>} */ ({ etaye: 2, attendu: 1, expert: 0.5 })[ritPalier()]} s)`,
        ],
        [0.5, "0,5 s"],
        [1, "1 s"],
        [1.5, "1,5 s"],
        [2, "2 s"],
        [3, "3 s"],
      ].map(
        ([valeur, libelle]) =>
          html`<option value="${valeur}"${valeur === dureeChoisie ? html` selected` : ""}>${libelle}</option>`
      )}</select></label>
      <span class="small">${this.liste().length} mots dans la liste</span>`;
    // nombre de mots de la série : 0 veut dire toute la liste
    RitSerie.options("lecture", {
      nom: "Mots",
      titre: "Nombre de mots de la série",
      valeurs: [0, 6, 8, 10, 12, 15, 20],
      libelles: { 0: "toute la liste" },
      defaut: 0,
      minuteur: false,
    });
    elementExige("#lectureFlashListe", options).onclick = () => this.editer();
    elementExige("#lectureFlashDuree", options).onchange = evenement => {
      RitSerie.regler("lecture", reglages => {
        reglages.duree = +(/** @type {HTMLSelectElement} */ (evenement.target).value);
      });
      Rituels.rendre();
    };
    // la carte du mot, puis les boutons : remontrer, suivant, lecture chronométrée, liste à imprimer
    elementExige("#zoneDuRituel").innerHTML =
      html`<div class="flash"><div class="carteFlash lectureFlashCarte" id="lectureFlashCarteZone"></div><div class="flashBoutons"><span class="small" id="lectureFlashCompteur"></span>${RitCommandes.html("oeil", "Remontrer le mot", { id: "lfM", etat: false })}${RitCommandes.html("suivant", "Mot suivant", { id: "lfS", texte: "Suivant", classe: "actionPrincipale" })}
      <button class="btn" id="lectureFlashChrono" title="Lecture chronométrée : toute la liste, en lignes de couleurs, pendant une minute">${svg("chrono", "iconeSvg iconeDansTexte")}<span>Lecture chronométrée</span></button>
      ${RitCommandes.html("grille", "Imprimer la liste plastifiée : les mots en lignes de couleurs numérotées", { id: "lfPlan" })}</div></div>`;
    elementExige("#lfS").onclick = () => this.suivant();
    elementExige("#lfM").onclick = () => this.basculerMot();
    elementExige("#lectureFlashChrono").onclick = () => this.chronometree();
    elementExige("#lfPlan").onclick = () => this.plan();
    this.afficher();
  },
  colonnes() {
    return ["GS", "CP"].includes(ritNiveau()) ? 4 : 5;
  },
  /** La liste plastifiée : toute la liste du niveau, en lignes de couleurs numérotées. */
  plan() {
    ritImprimer(RitSerie.planListe("Lecture de mots", this.liste(), this.colonnes()));
  },
  /** LECTURE CHRONOMÉTRÉE : la liste en lignes de couleurs numérotées, un minuteur (1 ou 2 min) ; un clic sur le dernier
   *  mot lu donne le nombre de mots lus. @param {number} [duree] */
  chronometree(duree = 60) {
    clearTimeout(this.minut);
    const colonnes = this.colonnes(),
      liste = this.liste(),
      zone = $("#zoneDuRituel");
    if (!zone) return;
    /* la liste, puis la liste mélangée, jusqu'à dix lignes : les bons lecteurs ne manquent pas de mots */
    const mots = [...liste];
    while (liste.length && mots.length < colonnes * 10) {
      const melange = melanger(liste);
      if (melange[0] === mots.at(-1)) melange.push(/** @type {string} */ (melange.shift()));
      mots.push(...melange);
    }
    const lignes = [];
    for (let i = 0, k = 0; i < mots.length; i += colonnes, k++) {
      const ligne = mots.slice(i, i + colonnes),
        casesVidesHtml = "<span></span>".repeat(colonnes - ligne.length);
      lignes.push(
        html`<div class="lectureChronoLigne" style="--lg:${RIT_LIGNES[k % RIT_LIGNES.length]};grid-template-columns:2.4rem repeat(${colonnes},1fr) 2.6rem"><b>${k + 1}</b>${ligne.map((mot, j) => html`<button type="button" data-mot-lu="${i + j + 1}">${mot}</button>`)}${html.brut(casesVidesHtml)}<i>${i + ligne.length}</i></div>`
      );
    }
    zone.innerHTML = html`<div class="lectureChronoVue"><div class="lectureChronoTitre"><b>Lecture chronométrée</b><label>Durée <select id="lectureChronoDuree"><option value="60"${duree === 60 ? html` selected` : ""}>1 minute</option><option value="120"${duree === 120 ? html` selected` : ""}>2 minutes</option></select></label>
      <button class="btn actionPrincipale" id="lectureChronoDemarrer">${svg("chrono", "iconeSvg iconeDansTexte")}<span>Partez !</span></button><span class="small" id="lectureChronoCompteMots">Cliquez sur le dernier mot lu.</span><span style="flex:1"></span><button class="btn" id="lectureChronoRevenir">${svg("precedent", "iconeSvg iconeDansTexte")}<span>Revenir</span></button></div>
      <div id="lectureChronoZone"></div><div class="lectureChronoLignes">${lignes}</div></div>`;
    elementExige("#lectureChronoDuree", zone).onchange = evenement =>
      this.chronometree(+(/** @type {HTMLSelectElement} */ (evenement.target).value));
    elementExige("#lectureChronoDemarrer", zone).onclick = () =>
      RitChrono.monter(/** @type {HTMLElement} */ ($("#lectureChronoZone", zone)), duree, {
        fin: "Stop ! Doigt sur le dernier mot lu.",
      });
    elementExige("#lectureChronoRevenir", zone).onclick = () => {
      RitChrono.arreter();
      Rituels.rendre();
    };
    /** @type {ConteneurDeBoutons} */ (zone).querySelectorAll("[data-mot-lu]").forEach(
      boutonMot =>
        (boutonMot.onclick = () => {
          /** @type {ConteneurDeBoutons} */ (zone)
            .querySelectorAll("[data-mot-lu]")
            .forEach(element =>
              element.classList.toggle(
                "lectureMotPrononce",
                +(/** @type {string} */ (element.dataset.motLu)) <= +(/** @type {string} */ (boutonMot.dataset.motLu))
              )
            );
          elementExige("#lectureChronoCompteMots", zone).textContent =
            `${boutonMot.dataset.motLu} mot${+(/** @type {string} */ (boutonMot.dataset.motLu)) > 1 ? "s" : ""} lu${+(/** @type {string} */ (boutonMot.dataset.motLu)) > 1 ? "s" : ""}`;
        })
    );
  },
  /** Imprime une grille de mots à lire (durée, liste répétée et mélangée). */
  async imprimer() {
    // choix de la durée et de la répétition de la liste
    /** @type {?ChoixDeLecture} */
    const reponse = await Dialogue.ouvrir(
      html`<h3>${svg("imprimer", "iconeSvg iconeDansTexte")}Imprimer : lecture de mots</h3>
      <p class="small">Une grille de mots à lire, avec le total au bout de chaque ligne pour compter vite les mots lus.</p>
      <label>Durée <select id="impressionLectureDuree"><option value="1">1 minute</option><option value="2">2 minutes</option></select></label>
      <label class="caseACocher"><input type="checkbox" id="impressionLectureRepeter" checked> répéter la liste (mélangée) pour remplir la page</label>
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button><button class="btn actionPrincipale" data-ok>Imprimer</button></div>`,
      (/** @type {HTMLElement} */ boite, /** @type {FermetureDeLecture} */ fermer) => {
        elementExige("[data-annuler]", boite).onclick = () => fermer(null);
        elementExige("[data-ok]", boite).onclick = () =>
          fermer({
            min: +(/** @type {HTMLSelectElement} */ ($("#impressionLectureDuree", boite)).value),
            repeter: /** @type {HTMLInputElement} */ ($("#impressionLectureRepeter", boite)).checked,
          });
      }
    );
    if (!reponse) return;
    // en GS et CP : moins de mots, plus gros (4 colonnes, 13 lignes, 22 pt) ; sinon 5 colonnes, 15 lignes, 18 pt
    const niveau = ritNiveau(),
      colonnes = ["GS", "CP"].includes(niveau) ? 4 : 5,
      lignes = ["GS", "CP"].includes(niveau) ? 13 : 15;
    // si « répéter » est coché, la série est reprise, mélangée, jusqu'à remplir la page ; à la jointure, le même mot ne se suit pas
    let mots = [...this.mots];
    if (reponse.repeter && mots.length)
      while (mots.length < colonnes * lignes) {
        const melange = melanger(this.mots);
        if (melange[0] === mots.at(-1)) melange.push(/** @type {string} */ (melange.shift()));
        mots.push(...melange);
      }
    mots = mots.slice(0, Math.max(colonnes, Math.min(mots.length, colonnes * lignes)));
    const grille = [];
    // chaque ligne finit par le total des mots lus jusque-là, pour compter vite
    for (let i = 0; i < mots.length; i += colonnes) {
      const ligne = mots.slice(i, i + colonnes);
      grille.push(
        ligne.map(mot => html`<span>${mot}</span>`),
        Array.from({ length: colonnes - ligne.length }, () => html`<span></span>`),
        html`<span class="compteDeMots">${i + ligne.length}</span>`
      );
    }
    ritImprimer({
      titre: "Lecture de mots",
      html: html`<div class="page"><div class="fiche">${ritTete("Je lis les mots", niveau)}
      <p class="consigne">👀 Lis les mots, ligne par ligne.</p>
      <div class="lectureGrilleMots" style="--c:${colonnes};--fs:${["GS", "CP"].includes(niveau) ? 22 : 18}pt">${grille}</div>
      <div class="fichePied"><span>⏱ ${reponse.min} min</span><span class="score">Mots lus : <b></b> · erreurs : <b></b></span></div></div></div>`,
    });
  },
  /** Passe au mot suivant (ou termine la série) puis redessine. */
  suivant() {
    if (!this.mots.length) return;
    if (this.phase === "fin") {
      if (!RitMemo.verrou("lecture")) this.mots = this.tirer();
      this.i = -1;
      RitMemo.poser("lecture", /** @type {string} */ (this.cle), { mots: [...this.mots] });
    } else if (this.i + 1 >= this.mots.length) {
      clearTimeout(this.minut);
      this.phase = "fin";
      return this.afficher();
    }
    this.i++;
    this.montrer();
  },
  /** « Cacher le mot » ou « Remontrer le mot » : le même œil. */
  basculerMot() {
    if (this.phase !== "montre") return this.montrer();
    clearTimeout(this.minut);
    this.phase = "cache";
    this.afficher();
  },
  /** Montre ou cache le mot courant. */
  montrer() {
    if (this.i < 0) return this.suivant();
    clearTimeout(this.minut);
    this.phase = "montre";
    this.afficher();
    this.minut = setTimeout(() => {
      this.phase = "cache";
      this.afficher();
    }, this.duree());
  },
  /** Dessine l'écran de la lecture flash : numéro, mot ou « ? », boutons. */
  afficher() {
    const zone = $("#lectureFlashCarteZone");
    if (!zone) return;
    const fin = this.phase === "fin",
      colonnes = ritColonnes(this.mots.length);
    this.majCommandes(fin);
    zone.classList.toggle("fin", fin);
    zone.classList.toggle("lignes", !fin && this.i >= 0 && this.phase !== "vide");
    if (fin) {
      RitSerie.corrige({ titre: "Lecture flash", grille: this.mots.map(esc) }, zone, () => this.suivant(), {
        bouton: "Nouvelle série",
        entete: "Série terminée · relisons tous les mots",
      });
      return;
    }
    if (this.i >= 0) zone.style.setProperty("--lg", ritCouleurLigne(this.i, colonnes));
    else zone.style.removeProperty("--lg");
    zone.innerHTML = html`${this.carteHtml()}`;
  },
  /** Met à jour le compteur et les deux commandes (« Remontrer le mot » et « Suivant ») selon la phase.
   *  @param {boolean} fin la série est terminée */
  majCommandes(fin) {
    let compteur = "";
    if (fin) compteur = "Série terminée";
    else if (this.i >= 0) compteur = `${this.i + 1} / ${this.mots.length}`;
    elementExige("#lectureFlashCompteur").textContent = compteur;
    RitCommandes.regler(/** @type {HTMLElement} */ ($("#lfS")), "suivant", fin ? "Nouvelle série" : "Mot suivant");
    RitCommandes.texte(/** @type {HTMLElement} */ ($("#lfS")), fin ? "Nouvelle série" : "Suivant");
    const montre = this.phase === "montre";
    RitCommandes.regler(
      /** @type {HTMLElement} */ ($("#lfM")),
      montre ? "oeilBarre" : "oeil",
      montre ? "Cacher le mot" : "Remontrer le mot",
      montre
    );
  },
  /** La carte du mot : message d'attente, « ? » pendant que le mot est caché, ou le mot lui-même, avec son numéro.
   *  @returns {string} un morceau html`…` */
  carteHtml() {
    if (this.phase === "vide")
      return html`<div class="messageSansObjectif">Prêts ? Les yeux sur le tableau… (${this.mots.length} mots)</div>`;
    const numero = this.i >= 0 ? html`<span class="numeroFlash">${this.i + 1}</span>` : "";
    const mot =
      this.phase === "cache"
        ? html`<div class="pointInterrogationCarte">?</div>`
        : html`<div class="lectureFlashMot">${this.mots[this.i]}</div>`;
    return html`${numero}${mot}`;
  },
  /** La touche d'avance : mot suivant, ou remontrer le mot. @param {boolean} avant */
  touche(avant) {
    if (avant) this.suivant();
    else this.montrer();
  },
  /** Ouvre la saisie de la liste de mots du niveau et l'enregistre. */
  async editer() {
    const niveau = ritNiveau();
    const saisie = await Dialogue.saisir({
      titre: `Lecture flash : liste du ${niveau}`,
      multi: true,
      valeur: this.liste().join(", "),
      ok: "Enregistrer",
      aide:
        niveau === "CP"
          ? "Séparez les mots par des virgules. Au CP, c'est la liste des mots outils (la même que pour la vérification des phrases du jour)."
          : "Séparez les mots par des virgules. Laissez vide pour revenir à la liste proposée.",
    });
    if (saisie == null) return;
    ritRegler(x => {
      if (niveau === "CP") x.motsOutils = saisie.trim() || RIT_DEFAUT.motsOutils;
      else {
        x.lfListes = { ...(x.lfListes || {}) };
        if (saisie.trim()) x.lfListes[niveau] = saisie.trim();
        else delete x.lfListes[niveau];
      }
    });
    this.cle = null;
    this.rendre();
  },
};

export { RitLecture };

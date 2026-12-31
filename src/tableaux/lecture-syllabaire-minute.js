/* Syllabaire, « Une minute » : un élève lit une grille de syllabes pendant une minute ; l'enseignant touche les
   syllabes mal lues, puis la dernière lue ; le résultat (syllabes correctement lues par minute) va dans les résultats
   de fluence de l'élève.
   Couche : fonctions (tableaux/). Emploie le tableau (Tableau), les élèves (eleves/) et le socle.
   Données : n'écrit rien lui-même : la mesure est confiée à la fluence (tableaux/fluence.js, propriétaire de
     suivi/fluence.json), qui s'inscrit ici par Minute.declarerFluence.
   Accroches : écoute « eleve:efface » (l'élève qui lit) ; dessiné par tableaux/lecture-syllabaire.js quand le mode « Une minute » est choisi.
   Pourquoi ainsi : la fluence garde seule ses données (un seul propriétaire par donnée) ; ce module ne l'importe pas,
     sinon lecture, syllabaire et fluence s'appelleraient en boucle. Décision du 3 décembre 2026
     (le défilé et ce comptage). */
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { brancherLEcrouDuMenu, menuDesElevesHtml } from "../eleves/menu-des-eleves.js";
import { Tableau } from "./tableaux.js";

/** Le nombre de syllabes de la grille : plus que ce qu'un élève de CP lit en une minute. */
const SYLLABES_PAR_GRILLE = 48;

/** Une syllabe de la grille : ses lettres, chacune voyelle ou consonne. @typedef {Array<{graphe: string, voyelle: boolean}>} SyllabeDeLaGrille */
/** Le syllabaire (lecture/syllabaire.js) tel que la minute l'emploie. @typedef {{tirerListe: (nombre: number) => SyllabeDeLaGrille[],
 *  classesAffichage: () => string, reglages: () => {forme: string}}} SyllabaireDeLaMinute */
/** La fluence (tableaux/fluence.js) telle que la minute l'emploie. @typedef {{enregistrer: (mesure: import("./fluence.js").MesureALire) => void, resultats: () => unknown}} FluenceDeLaMinute */
/** Les membres du comptage en une minute. @typedef {{etat: string, eleve: string, grille: SyllabeDeLaGrille[], erreurs: Set<number>,
 *  derniere: number | null, debut: number, ecoule: number, minuterie: number | null,
 *  fluence: FluenceDeLaMinute | null, syllabaire: SyllabaireDeLaMinute, declarerFluence: (fluence: FluenceDeLaMinute) => void,
 *  nouvelleGrille: () => void, rendre: (fond: HTMLElement, syllabaire: SyllabaireDeLaMinute) => void,
 *  toucherCase: (caseTouchee: HTMLElement | null) => void, majGrille: () => void, formatTemps: (secondes: number) => string,
 *  compte: () => {lues: number, erreurs: number, secondes: number, parMinute: number}, resultatTexte: () => string,
 *  commencer: () => void, arreter: () => void, enregistrer: () => void,
 *  changerDeGrille: () => void, actions: () => object[], touche: (evenement: KeyboardEvent) => boolean}} MembresDeLaMinute */

/** Le comptage en une minute : la grille, le chronomètre, les erreurs, la dernière syllabe lue, l'enregistrement.
 *  @type {MembresDeLaMinute & ThisType<MembresDeLaMinute>} */
const Minute = {
  etat: "prep",
  eleve: "",
  grille: [],
  erreurs: new Set(),
  derniere: null,
  debut: 0,
  ecoule: 0,
  minuterie: null,
  fluence: null,
  syllabaire: /** @type {SyllabaireDeLaMinute} */ (/** @type {unknown} */ (null)),
  /** La fluence s'inscrit ici pour recevoir les mesures et montrer les résultats (chacun chez soi).
   *  @param {FluenceDeLaMinute} fluence */
  declarerFluence(fluence) {
    this.fluence = fluence;
  },
  /** Remet tout à zéro avec une nouvelle grille (même élève). */
  nouvelleGrille() {
    clearInterval(/** @type {number} */ (this.minuterie));
    Object.assign(this, { etat: "prep", erreurs: new Set(), derniere: null, ecoule: 0, minuterie: null });
    this.grille = this.syllabaire.tirerListe(SYLLABES_PAR_GRILLE);
  },
  /** Dessine le bandeau (élève, chronomètre, consigne) et la grille dans le fond du tableau.
   *  @param {HTMLElement} fond @param {SyllabaireDeLaMinute} syllabaire le syllabaire (ses listes et son affichage) */
  rendre(fond, syllabaire) {
    this.syllabaire = syllabaire;
    if (!this.grille.length) this.nouvelleGrille();
    const cases = this.grille.map((syllabe, rang) => {
      const lettres = syllabe.map(
        ({ graphe, voyelle }) =>
          html`<span class="${voyelle ? "syllabaireVoyelle" : "syllabaireConsonne"}">${graphe}</span>`
      );
      return html`<button type="button" class="syllabaireCase" data-rang="${rang}">${lettres}</button>`;
    });
    fond.innerHTML = html`<div class="syllabaireMinute">
      <div class="syllabaireBandeau">${menuDesElevesHtml("syllabaireEleve", "minute", this.eleve)}
        <b class="syllabaireChrono" id="syllabaireChrono">1:00</b><span class="syllabaireConsigne" id="syllabaireConsigne"></span></div>
      <div class="syllabaireGrille ${syllabaire.classesAffichage()}" id="syllabaireGrille">${cases}</div></div>`;
    brancherLEcrouDuMenu(fond, "minute", "la minute des syllabes");
    elementExige("#syllabaireEleve", fond).onchange = evenement => {
      this.eleve = /** @type {HTMLInputElement} */ (evenement.target).value;
      Tableau.outils();
    };
    elementExige("#syllabaireGrille", fond).addEventListener("click", evenement =>
      this.toucherCase(/** @type {Element} */ (evenement.target).closest(".syllabaireCase"))
    );
    this.majGrille();
  },
  /** Une case touchée : pendant le chronomètre, une erreur (ou son retrait) ; après, la dernière syllabe lue.
   *  @param {HTMLElement|null} caseTouchee la case touchée */
  toucherCase(caseTouchee) {
    if (!caseTouchee || Tableau.dessin) return;
    const rang = +(/** @type {string} */ (caseTouchee.dataset.rang));
    if (this.etat === "chrono") {
      if (this.erreurs.has(rang)) this.erreurs.delete(rang);
      else this.erreurs.add(rang);
    } else if (this.etat === "fin" || this.etat === "resultat") {
      this.derniere = rang;
      this.etat = "resultat";
      Tableau.outils();
    }
    this.majGrille();
  },
  /** Met à jour les marques de la grille (erreurs, syllabes non lues) et la consigne du bandeau. */
  majGrille() {
    document.querySelectorAll("#syllabaireGrille .syllabaireCase").forEach(caseTouchee => {
      const rang = +(/** @type {string} */ (caseTouchee.dataset.rang));
      caseTouchee.classList.toggle("erreur", this.erreurs.has(rang));
      caseTouchee.classList.toggle("syllabaireCaseAVenir", this.derniere != null && rang > this.derniere);
      caseTouchee.classList.toggle("derniere", rang === this.derniere);
    });
    const consigne = $("#syllabaireConsigne");
    if (!consigne) return;
    const textes = {
      prep: this.eleve ? "« Commencer » lance une minute." : "Choisissez l'élève qui lit.",
      chrono: "Touchez une syllabe mal lue (encore une fois pour l'enlever).",
      fin: "Temps écoulé : touchez la dernière syllabe lue.",
      resultat: this.resultatTexte(),
    };
    consigne.textContent = /** @type {Object<string, string>} */ (textes)[this.etat];
    elementExige("#syllabaireChrono").textContent = this.formatTemps(60 - this.ecoule);
  },
  /** Écrit une durée en minutes et secondes (« 0:42 »). @param {number} secondes @returns {string} */
  formatTemps(secondes) {
    const arrondi = Math.max(0, Math.ceil(secondes));
    return `${Math.floor(arrondi / 60)}:${String(arrondi % 60).padStart(2, "0")}`;
  },
  /** Le compte : syllabes lues, erreurs, et syllabes correctement lues par minute.
   *  @returns {{lues: number, erreurs: number, secondes: number, parMinute: number}} */
  compte() {
    const lues = this.derniere == null ? 0 : this.derniere + 1;
    const erreurs = [...this.erreurs].filter(rang => rang < lues).length;
    const secondes = Math.max(1, Math.round(this.ecoule || 60));
    return { lues, erreurs, secondes, parMinute: Math.round(((lues - erreurs) * 60) / secondes) };
  },
  /** Le résultat en une phrase. @returns {string} */
  resultatTexte() {
    const { lues, erreurs, parMinute } = this.compte();
    return `${lues} syllabe${lues > 1 ? "s" : ""} lue${lues > 1 ? "s" : ""}, ${erreurs} erreur${erreurs > 1 ? "s" : ""} : ${parMinute} syllabes correctes par minute.`;
  },
  /** Lance la minute : le chronomètre tourne, la grille reçoit les erreurs. */
  commencer() {
    this.etat = "chrono";
    this.debut = performance.now();
    this.minuterie = setInterval(() => {
      if (!$("#syllabaireGrille")) return this.nouvelleGrille(); // le tableau a changé : le comptage s'arrête
      this.ecoule = Math.min(60, (performance.now() - this.debut) / 1000);
      if (this.ecoule >= 60) this.arreter();
      else this.majGrille();
    }, 250);
    Tableau.outils();
    this.majGrille();
  },
  /** Arrête le chronomètre (fin de la minute, ou « Arrêter » quand l'élève a tout lu avant). */
  arreter() {
    clearInterval(/** @type {number} */ (this.minuterie));
    this.minuterie = null;
    this.ecoule = Math.min(60, (performance.now() - this.debut) / 1000);
    this.etat = "fin";
    Tableau.outils();
    this.majGrille();
  },
  /** Confie la mesure à la fluence (suivi/fluence.json), puis prépare une nouvelle grille pour l'élève suivant. */
  enregistrer() {
    const { lues, erreurs, secondes, parMinute } = this.compte();
    const forme = this.syllabaire.reglages().forme;
    this.fluence?.enregistrer({
      eleve: this.eleve,
      texte: `Syllabes ${forme === "CVCV" ? "CV·CV" : forme}`,
      premier: this.grille[0].map(morceau => morceau.graphe).join(""),
      mots: lues,
      erreurs,
      secondes,
      mclm: parMinute,
      unite: "syllabes",
    });
    this.eleve = "";
    this.nouvelleGrille();
    Tableau.rendre();
  },
  /** Tire une autre grille et la montre. */
  changerDeGrille() {
    this.nouvelleGrille();
    Tableau.rendre();
  },
  /** Les boutons du dock, selon le moment du comptage. @returns {object[]} */
  actions() {
    const resultats = {
      id: "acSyRes",
      contenu: html`${svg("resultats", "iconeSvg iconeDansTexte")}Résultats`,
      title: "Résultats de fluence de la classe",
      faire: () => this.fluence?.resultats(),
    };
    const nouvelle = {
      id: "acSyNouv",
      contenu: html`${svg("de", "iconeSvg iconeDansTexte")}Nouvelle grille`,
      title: "Tirer une autre grille",
      faire: () => this.changerDeGrille(),
    };
    if (this.etat === "chrono")
      return [
        {
          id: "acSyStop",
          contenu: html`${svg("pauseMedia", "iconeSvg iconeDansTexte")}Arrêter`,
          title: "L'élève a tout lu avant la fin de la minute",
          faire: () => this.arreter(),
          on: true,
        },
      ];
    // le résultat est affiché : on l'enregistre pour l'élève
    if (this.etat === "resultat")
      return [
        {
          id: "acSyEnr",
          contenu: html`${svg("coche", "iconeSvg iconeDansTexte")}Enregistrer pour ${this.eleve}`,
          title: "Ranger ce résultat dans la fluence de l'élève",
          faire: () => this.enregistrer(),
        },
        nouvelle,
        resultats,
      ];
    if (this.etat === "fin") return [nouvelle];
    return [
      {
        id: "acSyGo",
        contenu: html`${svg("chrono", "iconeSvg iconeDansTexte")}Commencer`,
        title: "Lancer la minute",
        faire: () => this.eleve && this.commencer(),
        on: !!this.eleve,
      },
      nouvelle,
      resultats,
    ];
  },
  /** Espace : commencer, puis arrêter. @param {KeyboardEvent} evenement @returns {boolean} vrai si la touche est traitée */
  touche(evenement) {
    if (evenement.key !== " ") return false;
    if (this.etat === "prep" && this.eleve) this.commencer();
    else if (this.etat === "chrono") this.arreter();
    else return false;
    return true;
  },
};

/* la minute d'un élève effacé s'arrête : la grille attend un autre élève */
Crochets.sur("eleve:efface", prenom => {
  if (Minute.eleve !== prenom) return;
  Minute.eleve = "";
  Minute.nouvelleGrille();
  if ($("#syllabaireGrille")) Tableau.rendre();
});

export { Minute };

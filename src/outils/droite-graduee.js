/* Droite graduée : début, pas et nombre de graduations réglables.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « droite » des préférences (début, pas, nombre de graduations, nombres montrés,
     mode).
   Accroches : s'inscrit dans OUTILS (id « droite ») ; mouvements de coeur/physique.js et de coeur/animations.js ;
     Manipuler.glisser ; nbFr (format français des nombres) est aussi employé par fractions.js. */
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerOutils } from "./outils.js";
import { Manipuler } from "./manipuler.js";
import { CUISENAIRE } from "./couleurs-cuisenaire.js";

declarerOutils({
  id: "droite",
  rang: 70,
  nom: "Droite graduée",
  icone: "droite",
  desc: "Placer, encadrer, faire des bonds, décimaux",
  ouvrir: () => Droite.ouvrir(),
});
/** Écrit un nombre à la française (virgule, signe moins), arrondi au millième.
 * @param {number} nombre le nombre
 * @returns {string} par exemple « 2,5 » ou « −3 » */
const nombreEcritEnFrancais = nombre => {
  const texte = (Math.round(nombre * 1000) / 1000).toString();
  return (nombre < 0 ? "−" : "") + texte.replace("-", "").replace(".", ",");
};

/* =====================================================================
   DROITE GRADUÉE : début, pas, nombre de graduations · cacher/montrer des
   nombres, placer des points, dessiner des bonds, zoomer (×10) vers les décimaux
   Outil « vivant » (17 novembre 2026, outils « vivants ») : au glisser-déposer, avec des mouvements qui disent
   quelque chose de mathématique (coeur/physique.js) :
   · Pion (une coccinelle dessinée, pointe vers la graduation) : on le glisse le long de la droite, il se cale sur la
     graduation la plus proche en la dépassant un peu (Physique.aimanter) ; le nombre de sa graduation s'écrit dans
     une bulle au-dessus (bouton « Nombre du pion » pour le cacher) ; un clic sur une graduation le fait sauter jusque-là.
   · Bonds au doigt (mode Bonds) : glisser d'une graduation à une autre trace le bond (arc pointillé, valeur +3 ou −2
     écrite en direct) ; au lâcher l'arc se dessine et le pion saute le long de l'arc, puis se tasse à l'arrivée.
     Les deux clics (départ, puis arrivée) font toujours le bond.
   · Étiquettes (mode Étiquettes, et nombre mystère) : les nombres cachés deviennent des étiquettes mélangées dans une
     réserve, à glisser à leur place : juste, l'étiquette se cale ; faux, la graduation se secoue et l'étiquette
     retourne à la réserve ; la dernière posée fait une seule petite vague sur les nombres.
   Mode léger ou « réduire les animations » : rien ne bouge, l'état final s'affiche directement (le pion suit
   quand même le doigt qui le tient). État de la séance seulement (pion, étiquettes) ; les réglages restent dans prefs.droite.
   ===================================================================== */
/** Les six modes de la droite, en icônes dans l'en-tête (charte § 14, lexique). */
const MODES_DROITE = [
  { id: "nombres", icone: "nombres", nom: "Nombres" },
  { id: "points", icone: "points", nom: "Points" },
  { id: "bonds", icone: "bonds", nom: "Bonds" },
  { id: "zoom", icone: "zoomPlus", nom: "Zoom" },
  { id: "pion", icone: "pionDroite", nom: "Pion" },
  { id: "etiq", icone: "etiquette", nom: "Étiquettes" },
];
const PAS_DROITE = [0.01, 0.1, 0.5, 1, 2, 5, 10, 25, 50, 100, 1000];
/* la liste des pas, avec le pas réel s'il n'en fait pas partie (après un zoom depuis 25, 2 ou 0,5 : 2,5 ; 0,2 ; 0,05) */
const listePas = pas =>
  PAS_DROITE.includes(pas) ? PAS_DROITE : [...PAS_DROITE, pas].sort((premier, second) => premier - second);
/* la police des nombres rétrécit quand la droite a beaucoup de graduations */
function taillePoliceDesNombres(graduations) {
  if (graduations > 30) return 17;
  return graduations > 20 ? 21 : 26;
}
/* la demi-hauteur d'un trait : plus long toutes les 5 graduations, plus long encore toutes les 10 (en nombre de pas) */
function demiHauteurDuTrait(k) {
  if (k % 10 === 0) return 22;
  return k % 5 === 0 ? 16 : 10;
}
/** La droite graduée (outil) : pas, zoom, repères et bonds. */
const Droite = {
  /** Les graduations dont le nombre a été montré ou caché d'un clic (numéro de graduation → vrai ou faux). */
  bascules: new Map(),
  /** Les points placés (mode Points) : { i : numéro de graduation }. */
  points: [],
  /** Les bonds tracés : { de : départ, arrivee : arrivée } (numéros de graduation). */
  bonds: [],
  /** La graduation de départ du prochain bond (sinon null). */
  depart: null,
  /** La graduation cachée du nombre mystère (sinon null). */
  mystere: null,
  /** Les droites d'avant chaque zoom, pour dézoomer. */
  pile: [],
  /* séance seulement : graduation du pion, nombre du pion montré, étiquettes de la réserve (valeurs), leurres du nombre mystère */
  /** La graduation du pion (sinon null). */
  pion: null,
  /** Vrai quand le nombre du pion est écrit dans sa bulle. */
  voirPion: true,
  /** Les étiquettes de la réserve (valeurs), dans l'ordre où elles sont rangées. */
  tuiles: [],
  /** Les trois nombres voisins du mystère, mêlés aux étiquettes. */
  leurres: [],
  /** Le geste en cours (glisser le pion ou tracer un bond), sinon null. */
  geste: null,
  _finGlisse: 0,
  Y: 150, // hauteur de la droite dans le dessin (de y = −50 à 250 : la place des bonds et du pion au-dessus)
  prefs() {
    return { debut: 0, pas: 1, graduations: 20, nombres: "tous", mode: "nombres", ...(Prefs.lire().droite || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ droite: x });
  },
  /** Ouvre (ou ferme) la fenêtre de la droite graduée. */
  ouvrir() {
    Panneaux.basculer(
      "droite",
      { titre: "Droite graduée", icone: "droite", largeur: 84, h: 34, agrandir: true },
      corps => {
        this.corps = corps;
        this.monterEnTete(corps.closest(".panel"));
        this.construire();
      }
    );
  },
  /** L'en-tête de la fenêtre (charte § 14) : les six modes en icônes, la corbeille, l'écrou du tiroir (début, pas,
   *  graduations, nombres écrits), le « ? ». Monté une fois, à l'ouverture. @param {HTMLElement} fenetre la fenêtre */
  monterEnTete(fenetre) {
    const modes = Panneaux.modes(fenetre, MODES_DROITE, this.prefs().mode, id => {
      this.regler(y => (y.mode = id));
      this.depart = null;
      this.construire();
    });
    fenetre
      .querySelectorAll(".pModes [data-mode]")
      .forEach(element => (element.dataset.outilMode = element.dataset.mode));
    $(".pModes", fenetre).dataset.tour = "droite.modes";
    Panneaux.commandes(
      fenetre,
      `<button type="button" class="btnIc danger" id="droiteEffacer" title="Tout effacer : points, bonds, nombres cachés, nombre mystère" aria-label="Tout effacer">${svg("corbeille")}</button>`
    );
    $("#droiteEffacer", fenetre).onclick = () => {
      this.vider();
      this.dessiner();
    };
    const tiroir = Panneaux.tiroir(fenetre, {
      nom: "Réglages de la droite",
      construire: zone => this.dessinerTiroir(zone),
    });
    Panneaux.aide(fenetre, () => this.bulles());
    this.tete = { fenetre: fenetre, modes, tiroir };
    fenetre.addEventListener("fermeture", () => (this.tete = null));
  },
  /** Efface tout ce qui a été ajouté sur la droite : points, bonds, nombres cachés, mystère, pion, étiquettes. */
  vider() {
    this.bascules = new Map();
    this.points = [];
    this.bonds = [];
    this.depart = null;
    this.mystere = null;
    this.pion = null;
    this.tuiles = [];
    this.leurres = [];
  },
  /** Dessine toute la fenêtre : droite, début et pas, étiquettes à placer, commandes du bas. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    corps.innerHTML = `<div class="droiteEnsemble">
      <div class="drZone"><svg class="drSvg" id="droiteDessinSvg" viewBox="0 -50 1000 300" preserveAspectRatio="xMidYMid meet"><g id="drBase"></g><g id="drPionG"></g></svg>
        ${this.valeursHtml(preferences)}</div>
      <div class="drRes" id="droiteReserve" role="group" aria-label="Étiquettes à placer" hidden></div></div>`;
    const redessiner = () => this.construire();
    this.brancherValeurs(corps, redessiner);
    if (this.tete) {
      this.tete.modes.choisir(preferences.mode);
      Panneaux.capsule(this.tete.fenetre, this.capsuleHtml(preferences));
      this.brancherBoutons(this.tete.fenetre, redessiner);
      this.tete.tiroir.rendre();
    }
    this.brancherDroite(corps);
  },
  /* sur la feuille, en haut à gauche : le début (valeur touchable) et le pas (pas-à-pas) ; on agit sur l'objet (article 4) */
  valeursHtml(preferences) {
    return (
      `<div class="drVals" data-tour="droite.valeurs">
        <button type="button" class="valeur" id="droiteDebutValeur" title="Le début de la droite : toucher pour le changer">de <b>${nombreEcritEnFrancais(preferences.debut)}</b></button>
        <span class="pasApas drPas" title="Le pas entre deux graduations">pas
          <button type="button" class="btnIc" id="droitePasMoins" aria-label="Pas plus petit" title="Pas plus petit">${svg("moins")}</button>` +
      `<b>${nombreEcritEnFrancais(preferences.pas)}</b>` +
      `<button type="button" class="btnIc" id="droitePasPlus" aria-label="Pas plus grand" title="Pas plus grand">${svg("ajouter")}</button></span>
      </div>`
    );
  },
  /* changer le pas, d'où qu'on le change (tiroir, pas-à-pas) : le début est arrondi au nouveau pas */
  changerPas(pas, redessiner) {
    this.regler(x => {
      x.pas = pas;
      x.debut = Math.round(Math.round(x.debut / x.pas) * x.pas * 1000) / 1000;
    });
    this.vider();
    this.pile = [];
    redessiner();
  },
  /** Change le début de la droite (puis efface ce qui était posé et redessine). */
  changerDebut(debut, redessiner) {
    this.regler(x => (x.debut = +debut || 0));
    this.vider();
    redessiner();
  },
  /** Branche le début (un clic permet de le taper) et les boutons de pas plus petit ou plus grand. */
  brancherValeurs(corps, redessiner) {
    const boutonDebut = $("#droiteDebutValeur", corps);
    boutonDebut.onclick = () => {
      const preferences = this.prefs(),
        i = el("input", {
          type: "number",
          class: "drDvIn",
          value: preferences.debut,
          step: preferences.pas,
          "aria-label": "Début de la droite",
        });
      boutonDebut.replaceWith(i);
      i.focus();
      i.select();
      let fait = false;
      /** Valide ou annule le début tapé (« valide » : faux pour annuler). */
      const finir = valide => {
        if (fait) return;
        fait = true;
        valide && i.value !== "" ? this.changerDebut(i.value, redessiner) : redessiner();
      };
      i.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") finir(true);
        else if (evenement.key === "Escape") finir(false);
      };
      i.onblur = () => finir(true);
    };
    /** Passe au pas suivant (sens 1) ou précédent (sens −1) de la liste des pas. */
    const pasDe = sens => {
      const preferences = this.prefs(),
        liste = listePas(preferences.pas),
        k = liste.indexOf(preferences.pas) + sens;
      if (k >= 0 && k < liste.length) this.changerPas(liste[k], redessiner);
    };
    $("#droitePasMoins", corps).onclick = () => pasDe(-1);
    $("#droitePasPlus", corps).onclick = () => pasDe(1);
  },
  /* le tiroir ⚙ : l'ancien chemin des réglages, tel qu'avant (article 0) */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML =
      `<div class="grpNom">Début</div><input type="number" id="droiteDebut" value="${preferences.debut}" step="${preferences.pas}" aria-label="Début de la droite">
      <div class="grpNom">Pas</div><select id="droitePas" aria-label="Pas">${listePas(preferences.pas)
        .map(
          pas =>
            `<option value="${pas}"${pas === preferences.pas ? " selected" : ""}>${nombreEcritEnFrancais(pas)}</option>`
        )
        .join("")}</select>
      <div class="grpNom">Graduations : <b id="droiteGraduationsNombre">${preferences.graduations}</b></div>` +
      `<input type="range" id="droiteGraduationsCurseur" min="5" max="40" value="${preferences.graduations}" aria-label="Nombre de graduations">
      <div class="grpNom">Nombres écrits</div><select id="droiteNombresEcrits" aria-label="Nombres écrits">${[
        ["tous", "tous"],
        ["5", "de 5 en 5"],
        ["10", "de 10 en 10"],
        ["bornes", "début et fin"],
        ["aucun", "aucun"],
      ]
        .map(
          ([cle, libelle]) =>
            `<option value="${cle}"${preferences.nombres === cle ? " selected" : ""}>${esc(libelle)}</option>`
        )
        .join("")}</select>
      <label class="caseACocher"><input type="checkbox" id="droiteCaseUnites"${preferences.unites ? " checked" : ""}> Unités (réglettes)</label>`;
    this.brancherReglages(zone, () => this.construire());
  },
  /** Branche les réglages du tiroir : début, pas, graduations, nombres écrits, unités. */
  brancherReglages(zone, redessiner) {
    $("#droiteDebut", zone).onchange = evenement => this.changerDebut(evenement.target.value, redessiner);
    $("#droitePas", zone).onchange = evenement => this.changerPas(+evenement.target.value, redessiner);
    $("#droiteGraduationsCurseur", zone).oninput = evenement => {
      this.regler(x => (x.graduations = +evenement.target.value));
      $("#droiteGraduationsNombre", zone).textContent = evenement.target.value;
      this.dessiner();
    };
    $("#droiteCaseUnites", zone).onchange = evenement => {
      this.regler(x => (x.unites = evenement.target.checked));
      this.dessiner();
    };
    $("#droiteNombresEcrits", zone).onchange = evenement => {
      this.regler(x => (x.nombres = evenement.target.value));
      this.bascules = new Map();
      this.tuiles = [];
      this.dessiner();
    };
  },
  /* le bouton qui écrit (ou cache) le nombre sous le pion */
  boutonVoirPion() {
    return (
      `<button type="button" class="btnIc${this.voirPion ? " on" : ""}" id="droiteVoirPion" aria-pressed="${this.voirPion}" ` +
      `title="Écrire (ou cacher) le nombre de la graduation du pion" aria-label="Nombre du pion">` +
      `${svg(this.voirPion ? "oeil" : "cache")}</button>`
    );
  },
  /* la capsule du bas : décaler ‹ ›, le nombre mystère (action principale), puis ce que le mode ajoute */
  capsuleHtml(preferences) {
    const bouton = (id, nom, icone, plus = "") =>
      `<button type="button" class="btnIc${plus}" id="${id}" title="${esc(nom)}" aria-label="${esc(nom)}">${svg(icone)}</button>`;
    const extra = [
      preferences.mode === "pion" || preferences.mode === "bonds" ? this.boutonVoirPion() : "",
      preferences.mode === "etiq"
        ? bouton("drH", "Cacher cinq nombres au hasard : à remettre avec les étiquettes", "de")
        : "",
      this.pile.length ? bouton("drDz", "Dézoomer", "zoomMoins") : "",
    ].filter(Boolean);
    return (
      bouton("drG", "Décaler vers la gauche", "precedent") +
      (`<button type="button" class="btn actionPrincipale" id="droiteLancerMystere" title="Un point « ? » sur ` +
        `une graduation au hasard : quel est ce nombre ?">${svg("mystere")}Nombre mystère</button>`) +
      bouton("drDr", "Décaler vers la droite", "suivant") +
      extra.map(morceau => `<span class="filet"></span>${morceau}`).join("")
    );
  },
  /** Branche la capsule : décaler, nombre mystère, nombre du pion, cacher au hasard, dézoomer. */
  brancherBoutons(zone, redessiner) {
    /** Décale la droite d'une demi-droite (« sens » : −1 vers la gauche, 1 vers la droite). */
    const decale = sens => {
      this.regler(
        x => (x.debut = Math.round((x.debut + sens * Math.max(1, Math.floor(x.graduations / 2)) * x.pas) * 1000) / 1000)
      );
      this.vider();
      redessiner();
    };
    $("#drG", zone).onclick = () => decale(-1);
    $("#drDr", zone).onclick = () => decale(1);
    $("#drDz", zone)?.addEventListener("click", () => {
      const ancien = this.pile.pop();
      this.regler(x => Object.assign(x, ancien));
      this.vider();
      redessiner();
    });
    $("#droiteLancerMystere", zone).onclick = () => {
      const preferences = this.prefs();
      this.mystere = 1 + Math.floor(Math.random() * (preferences.graduations - 1));
      this.leurres = this.leurresDe(this.mystere);
      this.dessiner();
    };
    $("#droiteVoirPion", zone)?.addEventListener("click", () => {
      this.voirPion = !this.voirPion;
      redessiner();
    });
    $("#drH", zone)?.addEventListener("click", () => this.cacherAuHasard());
  },
  /** Les bulles du « ? » : une phrase par commande visible (celles du mode affiché). */
  bulles() {
    return [
      {
        sur: ".pModes",
        texte: "Six modes : nombres, points, bonds, zoom, pion, étiquettes. Le nom s'affiche au survol.",
      },
      { sur: "#droiteDebutValeur", texte: "Touchez le début pour le changer." },
      { sur: ".drPas", texte: "Le pas entre deux graduations : plus petit, plus grand." },
      { sur: "#droiteDessinSvg", texte: this.conseil() },
      { sur: "#droiteEffacer", texte: "Tout effacer : points, bonds, nombres cachés, nombre mystère." },
      { sur: ".boutonReglagesPanneau", texte: "Réglages : début, pas, nombre de graduations, nombres écrits." },
      {
        sur: "#droiteLancerMystere",
        texte: "Un « ? » sur une graduation au hasard : quel est ce nombre ? Les flèches décalent la droite.",
      },
      { sur: "#droiteVoirPion", texte: "Écrire ou cacher le nombre du pion." },
      { sur: "#drH", texte: "Cacher cinq nombres au hasard, à remettre avec les étiquettes." },
      { sur: "#drDz", texte: "Revenir à la droite d'avant le zoom." },
    ];
  },
  /** Ce qu'un clic fait sur la droite, dans le mode affiché. */
  conseil() {
    const preferences = this.prefs();
    return {
      nombres: "Clic sur une graduation : cacher ou montrer son nombre.",
      points: "Clic : placer un point (re-clic : l'enlever).",
      bonds:
        this.depart == null
          ? "Clic sur le nombre de départ, puis glisser jusqu'à l'arrivée (ou clic) : le pion fait le bond."
          : "Glisser jusqu'à l'arrivée (ou clic) : le pion fait le bond.",
      zoom: "Clic sur une graduation : l'intervalle qui suit est agrandi 10 fois.",
      pion: "Glisser le pion : il se cale sur une graduation (ou clic sur une graduation).",
      etiq: this.tuiles.length
        ? "Glisser chaque étiquette à sa place sur la droite."
        : "Clic sur une graduation : cacher son nombre ; le dé en cache cinq au hasard.",
    }[preferences.mode];
  },
  /* clics et glissers sur la droite elle-même */
  brancherDroite(corps) {
    const dessin = $("#droiteDessinSvg", corps);
    dessin.addEventListener("click", evenement => {
      if (performance.now() - this._finGlisse < 120) return; // la fin d'un glisser n'est pas un clic
      const preferences = this.prefs(),
        i = this.indice(evenement.clientX);
      if (i < 0 || i > preferences.graduations) return;
      this.clic(i);
    });
    dessin.addEventListener("pointerdown", evenement => this.appui(evenement));
    this.dessiner();
  },
  val(i) {
    const preferences = this.prefs();
    return Math.round((preferences.debut + i * preferences.pas) * 1000) / 1000;
  },
  /** Vrai quand le nombre de la graduation est écrit (sinon une case vide le remplace). */
  visible(i) {
    const preferences = this.prefs(),
      k = Math.round(this.val(i) / preferences.pas);
    if (this.bascules.has(i)) return this.bascules.get(i);
    if (i === this.mystere) return false;
    return (
      preferences.nombres === "tous" ||
      (preferences.nombres === "5" && k % 5 === 0) ||
      (preferences.nombres === "10" && k % 10 === 0) ||
      (preferences.nombres === "bornes" && (i === 0 || i === preferences.graduations))
    );
  },
  /* ---------- coordonnées : le dessin fait 1000 × 250, la droite va de x = 50 à x = 950 ---------- */
  X(i) {
    return 50 + (i * 900) / this.prefs().graduations;
  },
  versSvg(ecranX, ecranY) {
    return Physique.versSvg($("#droiteDessinSvg", this.corps), ecranX, ecranY);
  },
  /* graduation la plus proche d'un point de l'écran (pas bornée : le clic l'ignore hors de la droite) */
  indice(ecranX) {
    const preferences = this.prefs();
    return Math.round((this.versSvg(ecranX, 0)[0] - 50) / (900 / preferences.graduations));
  },
  bornee(ecranX) {
    return Math.max(0, Math.min(this.prefs().graduations, this.indice(ecranX)));
  },
  /** Un clic sur la graduation « i » : son effet dépend du mode (nombres, points, bonds, pion, zoom). */
  clic(i) {
    const preferences = this.prefs();
    if (i === this.mystere) {
      this.bascules.set(i, !this.visible(i));
      return this.dessiner();
    }
    if (preferences.mode === "nombres" || preferences.mode === "etiq") this.bascules.set(i, !this.visible(i));
    else if (preferences.mode === "points") {
      const k = this.points.findIndex(point => point.i === i);
      if (k >= 0) this.points.splice(k, 1);
      else this.points.push({ i });
    } else if (preferences.mode === "bonds") {
      if (this.depart == null || i !== this.depart) return this.clicDeBond(i);
    } else if (preferences.mode === "pion") {
      const origine = this.pion ?? 0;
      this.pion = i;
      this.dessiner();
      return this.saut(origine, i, false);
    } else if (preferences.mode === "zoom") return this.zoomerSur(i, preferences);
    this.dessiner();
  },
  /* mode « bonds » : le premier clic pose le départ, les suivants font un bond depuis la dernière graduation */
  clicDeBond(i) {
    if (this.depart == null) {
      this.depart = i;
      this.dessiner();
      return this.pose();
    }
    const origine = this.depart;
    this.bonds.push({ de: origine, arrivee: i });
    this.depart = i;
    this.dessiner();
    return this.saut(origine, i, true);
  },
  /* mode « zoom » : l'intervalle qui suit la graduation devient une droite de 10 graduations */
  zoomerSur(i, preferences) {
    if (i >= preferences.graduations) return;
    /* le pas suivant est le dixième du pas réel, à trois décimales au plus (jusqu'à 0,001) */
    const suivant = Math.round((preferences.pas / 10) * 1e6) / 1e6,
      possible = suivant >= 0.001 && Math.abs(suivant * 1000 - Math.round(suivant * 1000)) < 1e-6;
    if (!possible) return toast("On ne peut pas zoomer plus.", "warn");
    this.pile.push({ debut: preferences.debut, pas: preferences.pas, graduations: preferences.graduations });
    const valeur = this.val(i);
    this.regler(x => {
      x.debut = valeur;
      x.pas = suivant;
      x.graduations = 10;
      x.mode = "nombres";
    });
    this.vider();
    return this.construire();
  },
  /* une graduation : son trait, son nombre ou une case vide s'il est caché ; un rectangle invisible (drHit) élargit la
     zone où l'on touche */
  graduationHtml(i, x, dx, taillePolice, vise) {
    const axeY = this.Y,
      k = Math.round(this.val(i) / this.prefs().pas),
      h = demiHauteurDuTrait(k);
    let trace = `<g class="droiteGraduation" data-i="${i}"><line x1="${x}" y1="${axeY - h}" x2="${x}" y2="${axeY + h}" class="traitGraduation${k % 10 === 0 ? " traitFort" : ""}"/>`;
    if (this.visible(i))
      trace += `<text x="${x}" y="${axeY + 30 + taillePolice * 0.4}" class="droiteNombre" style="font-size:${taillePolice}px">${nombreEcritEnFrancais(this.val(i))}</text>`;
    else if (this.bascules.get(i) === false || i === this.mystere)
      trace += `<rect x="${x - taillePolice * 0.7}" y="${axeY + 26}" width="${taillePolice * 1.4}" height="${taillePolice * 1.2}" rx="4" class="drCache${vise ? " place" : ""}"/>`;
    return trace + `<rect x="${x - dx / 2}" y="${axeY - 60}" width="${dx}" height="140" class="drHit"/></g>`;
  },
  /* un bond : un arc entre deux graduations, sa pointe de flèche et l'écart écrit au-dessus */
  bondHtml(x1, x2, difference) {
    const axeY = this.Y,
      h = Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
      milieu = (x1 + x2) / 2,
      ecart = Math.round(difference * 1000) / 1000;
    return (
      `<path d="M${x1} ${axeY - 6}Q${milieu} ${axeY - 6 - h * 2} ${x2} ${axeY - 6}" class="droiteBond drArc" pathLength="1"/>` +
      `<path d="M${x2} ${axeY - 6}l${x2 > x1 ? -11 : 11} -9M${x2} ${axeY - 6}l${x2 > x1 ? -2 : 2} -14" class="droiteBond drPte"/>
        <text x="${milieu}" y="${axeY - 12 - h}" class="droiteBondTexte">${ecart > 0 ? "+" : "−"}${nombreEcritEnFrancais(Math.abs(ecart))}</text>`
    );
  },
  /** Dessine la droite : graduations, nombres, bonds, points, mystère, unités, pion et réserve. */
  dessiner() {
    const dessin = $("#droiteDessinSvg", this.corps),
      base = dessin && $("#drBase", dessin);
    if (!base) return;
    const preferences = this.prefs(),
      n = preferences.graduations,
      dx = 900 / n,
      abscisse = i => 50 + i * dx,
      axeY = this.Y;
    const taillePolice = taillePoliceDesNombres(n),
      vise = preferences.mode === "etiq" || this.mystere != null;
    // l'axe avec sa flèche : il commence à la graduation 0, ou plus à gauche si la droite commence ailleurs
    let trace =
      `<line x1="${preferences.debut === 0 ? abscisse(0) : 20}" y1="${axeY}" x2="985" y2="${axeY}" class="droiteLigne"/>` +
      `<path d="M985 ${axeY - 9}L998 ${axeY}L985 ${axeY + 9}" class="droiteFleche"/>`;
    // chaque graduation : trait plus long toutes les 5, plus long et plus épais toutes les 10 (en nombre de pas) ;
    // son nombre, ou une case vide si elle est cachée ; un rectangle invisible (drHit) élargit la zone où l'on touche
    for (let i = 0; i <= n; i++) trace += this.graduationHtml(i, abscisse(i), dx, taillePolice, vise);
    // les unités sous la droite, si elles sont demandées
    if (preferences.unites) trace += this.unites(preferences, abscisse, axeY);
    // chaque bond : un arc entre deux graduations, sa pointe de flèche et l'écart écrit au-dessus
    this.bonds.forEach(({ de: origine, arrivee: arrivee }) => {
      trace += this.bondHtml(abscisse(origine), abscisse(arrivee), this.val(arrivee) - this.val(origine));
    });
    // le point de départ du prochain bond
    if (this.depart != null && preferences.mode === "bonds")
      trace += `<circle cx="${abscisse(this.depart)}" cy="${axeY}" r="10" class="drDep"/>`;
    // les points repérés, lettrés A, B, C…
    this.points.forEach((point, indice) => {
      trace += `<circle cx="${abscisse(point.i)}" cy="${axeY}" r="9" class="droitePoint"/><text x="${abscisse(point.i)}" y="${axeY - 26}" class="drPtL">${String.fromCharCode(65 + indice)}</text>`;
    });
    // le nombre mystère, marqué d'un « ? »
    if (this.mystere != null)
      trace += `<circle cx="${abscisse(this.mystere)}" cy="${axeY}" r="13" class="droiteMystere"/><text x="${abscisse(this.mystere)}" y="${axeY - 30}" class="drMyL">?</text>`;
    // tout est écrit d'un coup, puis le pion et la réserve sont replacés
    base.innerHTML = trace;
    this.placerPion();
    this.majReserve();
  },

  /* ---------- les unités sous la droite, façon réglettes Cuisenaire ----------
     Pas entier de 1 à 10 : une réglette de la couleur du pas dans chaque intervalle, ses unités marquées (5 : jaune, cinq
     carreaux) ; pas plus petit que 1 (0,5 ; 0,1…) : des réglettes blanches d'une unité, qui couvrent plusieurs
     intervalles ; pas plus grand que 10 : des réglettes orange de dix, autant qu'il en faut par intervalle. Les unités
     restent visibles quel que soit le pas, sans déplacer le reste du dessin (bande sous les nombres). */
  unites(preferences, abscisse, axeY) {
    const n = preferences.graduations,
      dx = abscisse(1) - abscisse(0),
      y = axeY + 66,
      h = 16,
      pas = preferences.pas;
    let trace = "";
    /** Dessine une réglette de la valeur « valeur » (« coupes » : nombre d'unités marquées). */
    const reglette = (x, w, valeur, coupes) => {
      const teinte = CUISENAIRE.coul[valeur] || CUISENAIRE.coul[10];
      trace += `<rect x="${x + 1}" y="${y}" width="${Math.max(1, w - 2)}" height="${h}" rx="3" fill="${teinte}" stroke="#2b2b2e" stroke-opacity=".55" stroke-width="1.2" class="droiteUnite"/>`;
      if (coupes > 1 && w / coupes >= 4)
        for (let k = 1; k < coupes; k++)
          trace +=
            `<line x1="${x + (w * k) / coupes}" y1="${y + 3}" x2="${x + (w * k) / coupes}" ` +
            `y2="${y + h - 3}" stroke="${valeur === 7 ? "#ffffff" : "#2b2b2e"}" stroke-opacity=".45" stroke-width="1"/>`;
    };
    if (Number.isInteger(pas) && pas >= 1 && pas <= 10) for (let i = 0; i < n; i++) reglette(abscisse(i), dx, pas, pas);
    else if (pas < 1) {
      /* une unité couvre 1 / pas intervalles : elle part de la première graduation entière */
      const parU = Math.round(1 / pas),
        premiere = ((-Math.round(preferences.debut / pas) % parU) + parU) % parU;
      for (let i = premiere; i + parU <= n; i += parU) reglette(abscisse(i), dx * parU, 1, 1);
    } else {
      const dizaines = Math.max(1, Math.round(pas / 10));
      for (let i = 0; i < n; i++)
        for (let k = 0; k < dizaines; k++)
          reglette(abscisse(i) + (dx * k) / dizaines, dx / dizaines, 10, dizaines > 3 ? 1 : 10);
    }
    return `<g class="drUnites" aria-hidden="true">${trace}</g>`;
  },

  /* ---------- le pion : une coccinelle dont la pointe touche la graduation (origine du dessin = la pointe) ---------- */
  dessinPion() {
    return (
      `<g class="drPionP"><g class="drPionS"><circle class="drPionHit" cx="0" cy="-34" r="32"/><path class="drPionPied" d="M0 0L-8-15H8Z"/>
      <circle class="drPionCorps" cx="0" cy="-34" r="20" fill="#d23b3b" stroke="#7a1d1d"/>` +
      `<path class="drPionTete" d="M-15.8-46.3A20 20 0 0 1 15.8-46.3Q0-39-15.8-46.3Z"/>` +
      `<path class="drPionAile" d="M0-39V-14"/>
      ${[
        [-9, -31],
        [9, -31],
        [-7, -21],
        [7, -21],
      ]
        .map(([x, y]) => `<circle class="drPionTache" cx="${x}" cy="${y}" r="3.4"/>`)
        .join(
          ""
        )}<circle class="drPionOeil" cx="-5.5" cy="-49" r="2"/><circle class="drPionOeil" cx="5.5" cy="-49" r="2"/></g>
      <g class="drBulle"><rect class="drBulleF" x="-22" y="-94" width="44" height="30" rx="9"/><text class="drBulleT" x="0" y="-72"></text></g></g>`
    );
  },
  pionEl() {
    return $(".drPionP", this.corps);
  },
  /* le pion se pose sur sa graduation (mode Pion : toujours ; mode Bonds : au départ du prochain bond) */
  placerPion() {
    const groupePion = $("#drPionG", this.corps);
    if (!groupePion) return;
    const preferences = this.prefs();
    let i = null;
    if (preferences.mode === "pion") {
      this.pion = Math.max(0, Math.min(this.pion ?? 0, preferences.graduations));
      i = this.pion;
    } else if (preferences.mode === "bonds" && this.depart != null) i = Math.min(this.depart, preferences.graduations);
    let pionDessin = this.pionEl();
    if (i == null) {
      groupePion.innerHTML = "";
      return;
    }
    if (!pionDessin) {
      groupePion.innerHTML = this.dessinPion();
      pionDessin = this.pionEl();
    }
    pionDessin.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    pionDessin.style.transform = `translate(${this.X(i)}px, ${this.Y - 8}px)`;
    $(".drPionS", pionDessin).style.transform = "";
    this.majBulle(i);
  },
  /** Met à jour la bulle du pion : le nombre de sa graduation, ou cachée. */
  majBulle(i) {
    const pionDessin = this.pionEl();
    if (!pionDessin) return;
    const bulle = $(".drBulle", pionDessin);
    bulle.style.display = this.voirPion ? "" : "none";
    if (!this.voirPion) return;
    const texte = nombreEcritEnFrancais(this.val(i)),
      w = Math.max(44, 20 + texte.length * 15);
    $(".drBulleT", pionDessin).textContent = texte;
    $(".drBulleF", pionDessin).setAttribute("x", -w / 2);
    $(".drBulleF", pionDessin).setAttribute("width", w);
  },
  /* un pion qui apparaît (premier départ d'un bond) : il se pose d'un petit saut depuis le dessus */
  pose() {
    const pionDessin = this.pionEl();
    if (pionDessin) Physique.aimanter($(".drPionS", pionDessin), 0, -26);
  },
  /* le saut le long de l'arc de la graduation de à a : même courbe que le bond tracé (sommet à 28 + 0,35 × écart, 95 au plus) ;
     petit tassement à l'arrivée ; trace : l'arc se dessine en même temps (bond ajouté) */
  saut(origine, arrivee, trace) {
    const pionDessin = this.pionEl();
    if (!pionDessin || origine == null || origine === arrivee || Mouv.reduit()) return;
    const x1 = this.X(origine),
      x2 = this.X(arrivee),
      ordonneePion = this.Y - 8,
      duree = Math.round(380 + Math.min(320, Math.abs(x2 - x1) * 0.5));
    this.majBulle(origine);
    const vol = Physique.arc(pionDessin, x1, ordonneePion, x2, ordonneePion, {
      hauteur: Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
      duree,
    });
    if (trace) {
      const arc = [...this.corps.querySelectorAll(".drArc")].at(-1),
        pte = [...this.corps.querySelectorAll(".drPte")].at(-1),
        texte = [...this.corps.querySelectorAll(".droiteBondTexte")].at(-1);
      arc?.animate(
        [
          { strokeDasharray: "1 1", strokeDashoffset: 1 },
          { strokeDasharray: "1 1", strokeDashoffset: 0 },
        ],
        { duration: duree, easing: "cubic-bezier(.45,0,.55,1)" }
      );
      [pte, texte].forEach(element =>
        element?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: duree })
      );
    }
    vol.onfinish = () => {
      this.majBulle(arrivee);
      const corpsPion = $(".drPionS", pionDessin);
      corpsPion?.animate(
        [{ transform: "scale(1.2, .76)" }, { offset: 0.55, transform: "scale(.94, 1.08)" }, { transform: "none" }],
        { duration: 300, easing: "ease-out" }
      );
    };
  },

  /* ---------- glisser le pion, ou un bond d'une graduation à l'autre ---------- */
  appui(evenement) {
    const preferences = this.prefs();
    if (evenement.button > 0 || (preferences.mode !== "pion" && preferences.mode !== "bonds")) return;
    const surPion = !!evenement.target.closest?.(".drPionP"),
      sourisY = this.versSvg(evenement.clientX, evenement.clientY)[1];
    if (preferences.mode === "pion" ? !surPion : sourisY < 40 || sourisY > 235) return;
    evenement.preventDefault();
    const departX = evenement.clientX,
      departY = evenement.clientY,
      graduationDepart = this.indice(evenement.clientX);
    let parti = false;
    /** Pendant le geste : démarre le tracé dès que la souris a bougé de 6 pixels. */
    const bouge = e => {
      if (!parti) {
        if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
        parti = true;
        this.debutGeste(preferences.mode, surPion, graduationDepart);
      }
      if (this.geste) this.suiteGeste(e.clientX);
    };
    /** Fin du geste : retire les écouteurs et termine le tracé. */
    const fin = e => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      if (parti) {
        this._finGlisse = performance.now();
        this.finGeste(e.type === "pointerup");
      }
    };
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },
  /** Début d'un geste : le pion est saisi (mode Pion) ou un bond est amorcé depuis « graduationDepart » (mode
   *  Bonds). */
  debutGeste(mode, surPion, graduationDepart) {
    const preferences = this.prefs(),
      groupePion = $("#drPionG", this.corps);
    this.geste = null;
    if (mode === "pion") {
      const pionDessin = this.pionEl();
      if (!pionDessin) return;
      pionDessin.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
      $(".drPionS", pionDessin).style.transform = "translateY(-8px) scale(1.1)";
      pionDessin.classList.add("pris");
      groupePion.insertAdjacentHTML(
        "afterbegin",
        `<circle class="drAim" cx="${this.X(this.pion)}" cy="${this.Y}" r="13"/>`
      );
      this.geste = { mode, cur: this.pion, svgX: this.X(this.pion) };
    } else {
      const depart = surPion && this.depart != null ? this.depart : graduationDepart;
      if (depart < 0 || depart > preferences.graduations) return;
      if (this.depart !== depart) {
        this.depart = depart;
        this.dessiner();
      }
      $("#drPionG", this.corps).insertAdjacentHTML(
        "afterbegin",
        `<path class="droiteBond drApercu" d=""/><text class="droiteBondTexte drApercu" x="0" y="0"></text>`
      );
      this.geste = { mode, depart, cur: depart };
    }
  },
  /** Suite du geste : le pion suit la souris, ou l'arc du bond se dessine jusqu'à la graduation visée. */
  suiteGeste(ecranX) {
    const geste = this.geste,
      preferences = this.prefs(),
      n = preferences.graduations,
      i = this.bornee(ecranX);
    if (geste.mode === "pion") {
      const positionX = Math.max(this.X(0), Math.min(this.X(n), this.versSvg(ecranX, 0)[0]));
      geste.svgX = positionX;
      this.pionEl().style.transform = `translate(${positionX}px, ${this.Y - 8}px)`;
      if (i !== geste.cur) {
        geste.cur = i;
        this.majBulle(i);
        $(".drAim", this.corps)?.setAttribute("cx", this.X(i));
      } else $(".drAim", this.corps)?.setAttribute("cx", this.X(i));
    } else if (i !== geste.cur) {
      geste.cur = i;
      const apercu = $(".drApercu", this.corps),
        texteApercu = $("text.drApercu", this.corps);
      if (i === geste.depart) {
        apercu.setAttribute("d", "");
        texteApercu.textContent = "";
        return;
      }
      const x1 = this.X(geste.depart),
        x2 = this.X(i),
        h = Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
        milieu = (x1 + x2) / 2,
        ecart = Math.round((this.val(i) - this.val(geste.depart)) * 1000) / 1000;
      apercu.setAttribute("d", `M${x1} ${this.Y - 6}Q${milieu} ${this.Y - 6 - h * 2} ${x2} ${this.Y - 6}`);
      texteApercu.setAttribute("x", milieu);
      texteApercu.setAttribute("y", this.Y - 12 - h);
      texteApercu.textContent = `${ecart > 0 ? "+" : "−"}${nombreEcritEnFrancais(Math.abs(ecart))}`;
    }
  },
  /** Fin du geste : le pion se cale sur sa graduation, ou le bond tracé est enregistré (« valide » faux : geste
   *  annulé). */
  finGeste(valide) {
    const geste = this.geste;
    this.geste = null;
    if (!geste) return;
    $(".drAim", this.corps)?.remove();
    $(".drApercu", this.corps)?.remove();
    $("text.drApercu", this.corps)?.remove();
    if (geste.mode === "pion") {
      this.pion = geste.cur;
      const pionDessin = this.pionEl();
      if (!pionDessin) return;
      pionDessin.classList.remove("pris");
      this.placerPion(); // posé sur la graduation, bulle à jour
      Physique.aimanter(pionDessin, geste.svgX - this.X(geste.cur), 0); // il se cale en dépassant un peu
      const corpsPion = $(".drPionS", pionDessin);
      if (!Mouv.reduit())
        corpsPion.animate([{ transform: "translateY(-8px) scale(1.1)" }, { transform: "none" }], {
          duration: 200,
          easing: "ease-out",
        });
    } else if (valide && geste.cur !== geste.depart) {
      this.bonds.push({ de: geste.depart, arrivee: geste.cur });
      this.depart = geste.cur;
      this.dessiner();
      this.saut(geste.depart, geste.cur, true);
    }
  },

  /* ---------- étiquettes : les nombres cachés (et le nombre mystère avec trois leurres) à remettre à leur place ---------- */
  /* trois nombres voisins du mystère (à ± 1, 2, 5 graduations), jamais le bon */
  leurresDe(mystere) {
    const preferences = this.prefs(),
      voisins = [-5, -2, -1, 1, 2, 5]
        .map(decalage => mystere + decalage)
        .filter(i => i >= 0 && i <= preferences.graduations)
        .map(i => this.val(i));
    return voisins.sort(() => Math.random() - 0.5).slice(0, 3);
  },
  cachee(i) {
    return this.bascules.get(i) === false || (i === this.mystere && !this.bascules.get(i));
  },
  /** Les nombres attendus dans la réserve : ceux des graduations cachées, plus les voisins du mystère. */
  attendues() {
    const preferences = this.prefs(),
      valeurs = new Set();
    for (let i = 0; i <= preferences.graduations; i++) if (this.cachee(i)) valeurs.add(this.val(i));
    if (this.mystere != null && !this.bascules.get(this.mystere)) this.leurres.forEach(leurre => valeurs.add(leurre));
    return valeurs;
  },
  /* la réserve n'apparaît qu'en mode Étiquettes, ou tant qu'un nombre mystère n'est pas trouvé */
  majReserve() {
    const reserve = $("#droiteReserve", this.corps);
    if (!reserve) return;
    const preferences = this.prefs(),
      valeurs = this.attendues();
    // les étiquettes de la réserve gardent leur ordre : celles qui ne sont plus attendues partent, les nouvelles s'insèrent au hasard
    this.tuiles = this.tuiles.filter(tuile => valeurs.has(tuile));
    for (const x of valeurs)
      if (!this.tuiles.includes(x)) this.tuiles.splice(Math.floor(Math.random() * (this.tuiles.length + 1)), 0, x);
    // la réserve est cachée quand il n'y a plus d'étiquette à placer ou que le mode ne la demande pas
    const montre =
      this.tuiles.length > 0 &&
      (preferences.mode === "etiq" || (this.mystere != null && !this.bascules.get(this.mystere)));
    reserve.hidden = !montre;
    reserve.innerHTML = montre
      ? `<span class="drResN">À placer</span>` +
        this.tuiles
          .map(
            tuile =>
              `<button type="button" class="droiteEtiquette" data-v="${tuile}" aria-label="Étiquette ${nombreEcritEnFrancais(tuile)}">${nombreEcritEnFrancais(tuile)}</button>`
          )
          .join("")
      : "";
    // glisser une étiquette : la graduation visée est surlignée pendant le geste, et poserEtiquette juge au lâcher
    reserve.querySelectorAll(".droiteEtiquette").forEach(
      etiquette =>
        (etiquette.onpointerdown = evenement => {
          const x = +etiquette.dataset.v,
            cadre = etiquette.getBoundingClientRect();
          Manipuler.glisser(evenement, {
            html: `<span class="droiteEtiquette">${nombreEcritEnFrancais(x)}</span>`,
            w: cadre.width,
            h: cadre.height,
            depart: () => etiquette.classList.add("pris"),
            annule: () => etiquette.classList.remove("pris"),
            bouge: e => this.viser(e.clientX, e.clientY),
            poser: (ecranX, ecranY) => {
              this.viser();
              return this.poserEtiquette(x, etiquette, ecranX, ecranY);
            },
          });
        })
    );
  },
  /* la graduation visée par un point de l'écran (la bande de la droite, un peu au-dessus et au-dessous), ou null */
  cible(ecranX, ecranY) {
    const preferences = this.prefs(),
      [svgX, svgY] = this.versSvg(ecranX, ecranY),
      dx = 900 / preferences.graduations;
    if (svgY < 60 || svgY > 235 || svgX < 50 - dx / 2 || svgX > 950 + dx / 2) return null;
    return { i: Math.max(0, Math.min(preferences.graduations, Math.round((svgX - 50) / dx))), svgX: svgX, svgY: svgY };
  },
  /** Surligne la graduation visée par le point de l'écran donné (ou n'en surligne aucune si le point est absent). */
  viser(ecranX, ecranY) {
    this.corps.querySelectorAll(".droiteGraduation.vise").forEach(graduation => graduation.classList.remove("vise"));
    if (ecranX == null) return;
    const visee = this.cible(ecranX, ecranY);
    if (visee) $(`.droiteGraduation[data-i="${visee.i}"]`, this.corps)?.classList.add("vise");
  },
  /* juste : elle se cale à sa place ; faux : la graduation se secoue, l'étiquette retourne à la réserve (refus) */
  poserEtiquette(x, tuile, ecranX, ecranY) {
    const visee = this.cible(ecranX, ecranY),
      juste = visee && this.cachee(visee.i) && this.val(visee.i) === x,
      avant = this.tuiles.length;
    if (!juste) {
      if (visee) Physique.secouer($(`.droiteGraduation[data-i="${visee.i}"]`, this.corps), { amplitude: 7 });
      const cadre = tuile.getBoundingClientRect();
      tuile.classList.remove("pris");
      Physique.aimanter(tuile, ecranX - (cadre.left + cadre.width / 2), ecranY - (cadre.top + cadre.height / 2));
      return true;
    }
    this.bascules.set(visee.i, true);
    this.dessiner();
    const nombreEl = $(`.droiteGraduation[data-i="${visee.i}"] .droiteNombre`, this.corps),
      preferences = this.prefs(),
      taillePolice = taillePoliceDesNombres(preferences.graduations);
    Physique.aimanter(nombreEl, visee.svgX - this.X(visee.i), visee.svgY - (this.Y + 30 + taillePolice * 0.4));
    if (avant > 0 && !this.tuiles.length) this.vague();
    return true;
  },
  /* tout est replacé : une seule petite vague sur les nombres de la droite */
  vague() {
    Physique.vague(this.corps.querySelectorAll(".droiteGraduation .droiteNombre"));
  },
  /* cinq nombres visibles au hasard deviennent des étiquettes (bande lacunaire) */
  cacherAuHasard() {
    const preferences = this.prefs(),
      liste = [];
    for (let i = 0; i <= preferences.graduations; i++) if (this.visible(i) && i !== this.mystere) liste.push(i);
    if (!liste.length) return toast("Aucun nombre à cacher : choisissez « tous » dans « nombres ».", "warn");
    liste
      .sort(() => Math.random() - 0.5)
      .slice(0, 5)
      .forEach(i => this.bascules.set(i, false));
    this.dessiner();
  },
};

export { nombreEcritEnFrancais, Droite };

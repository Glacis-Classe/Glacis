/* Droite graduée : début, pas et nombre de graduations réglables.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « droite » des préférences (début, pas, nombre de graduations, nombres montrés,
     mode).
   Accroches : s'inscrit dans OUTILS (id « droite ») ; mouvements de coeur/physique.js et de coeur/animations.js ;
     Manipuler.glisser ; nbFr (format français des nombres) est aussi employé par fractions.js. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { dessiner } from "./droite-graduee-dessin.js";
import { cacherAuHasard, leurresDe } from "./droite-graduee-etiquettes.js";
import { nombreEcritEnFrancais } from "./droite-graduee-nombres.js";
import { appui, indice, pose, saut } from "./droite-graduee-pion.js";
import { declarerOutils } from "./outils.js";

declarerOutils({
  id: "droite",
  rang: 70,
  nom: "Droite graduée",
  icone: "droite",
  desc: "Placer, encadrer, faire des bonds, décimaux",
  ouvrir: () => Droite.ouvrir(),
});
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
/** Les réglages de la droite, enregistrés dans la section « droite » des préférences.
 *  @typedef {{debut: number, pas: number, graduations: number, nombres: string, mode: string, unites?: boolean}} PreferencesDeDroite */
/** Un bond tracé : de la graduation « de » à la graduation « arrivee » (numéros de graduation).
 *  @typedef {{de: number, arrivee: number}} Bond */
/** Le geste en cours : glisser le pion (mode « pion ») ou tracer un bond (mode « bonds »).
 *  @typedef {{mode: string, courante: number, depart?: number, abscisse?: number}} GesteDeDroite */
/** La droite graduée, telle que ses modules voisins la reçoivent (dessin, étiquettes, pion).
 *  @typedef {typeof Droite} LaDroite */
/** la liste des pas, avec le pas réel s'il n'en fait pas partie (après un zoom depuis 25, 2 ou 0,5 : 2,5 ; 0,2 ; 0,05)
 *  @param {number} pas */
const listePas = pas =>
  PAS_DROITE.includes(pas) ? PAS_DROITE : [...PAS_DROITE, pas].sort((premier, second) => premier - second);
/** La droite graduée (outil) : pas, zoom, repères et bonds. */
const Droite = {
  /** Le corps de la fenêtre, posé à son ouverture : rien ne se dessine avant.
   *  @type {ElementDePage} */
  corps: /** @type {ElementDePage} */ (/** @type {unknown} */ (null)),
  /** Les commandes de l'en-tête de la fenêtre ouverte (modes, tiroir) ; null quand elle est fermée.
   *  @type {?{fenetre: HTMLElement, modes: import("../coeur/panneaux.js").ModesDePanneau,
   *    tiroir: import("../coeur/panneaux.js").TiroirDePanneau}} */
  tete: null,
  /** Les graduations dont le nombre a été montré ou caché d'un clic (numéro de graduation → vrai ou faux).
   *  @type {Map<number, boolean>} */
  bascules: new Map(),
  /** Les points placés (mode Points) : { i : numéro de graduation }.
   *  @type {{i: number}[]} */
  points: [],
  /** Les bonds tracés (numéros de graduation).
   *  @type {Bond[]} */
  bonds: [],
  /** La graduation de départ du prochain bond (sinon null).
   *  @type {?number} */
  depart: null,
  /** La graduation cachée du nombre mystère (sinon null).
   *  @type {?number} */
  mystere: null,
  /** Les droites d'avant chaque zoom, pour dézoomer.
   *  @type {{debut: number, pas: number, graduations: number}[]} */
  pile: [],
  /* séance seulement : graduation du pion, nombre du pion montré, étiquettes de la réserve (valeurs), leurres du nombre mystère */
  /** La graduation du pion (sinon null).
   *  @type {?number} */
  pion: null,
  /** Vrai quand le nombre du pion est écrit dans sa bulle. */
  voirPion: true,
  /** Les étiquettes de la réserve (valeurs), dans l'ordre où elles sont rangées.
   *  @type {number[]} */
  tuiles: [],
  /** Les trois nombres voisins du mystère, mêlés aux étiquettes.
   *  @type {number[]} */
  leurres: [],
  /** Le geste en cours (glisser le pion ou tracer un bond), sinon null.
   *  @type {?GesteDeDroite} */
  geste: null,
  _finGlisse: 0,
  Y: 150, // hauteur de la droite dans le dessin (de y = −50 à 250 : la place des bonds et du pion au-dessus)
  /** Les réglages enregistrés, complétés des valeurs de départ. @returns {PreferencesDeDroite} */
  prefs() {
    return {
      debut: 0,
      pas: 1,
      graduations: 20,
      nombres: "tous",
      mode: "nombres",
      .../** @type {PreferencesLues<PreferencesDeDroite>} */ (Prefs.lire().droite || {}),
    };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(reglages: PreferencesDeDroite) => unknown} modification */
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
        this.monterEnTete(/** @type {HTMLElement} */ (corps.closest(".panel")));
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
      .querySelectorAll(".panneauModes [data-mode]")
      .forEach(element => (element.dataset.outilMode = element.dataset.mode));
    elementExige(".panneauModes", fenetre).dataset.tour = "droite.modes";
    Panneaux.commandes(
      fenetre,
      `<button type="button" class="boutonPictogramme danger" id="droiteEffacer" title="Tout effacer : points, bonds, nombres cachés, nombre mystère" \
        aria-label="Tout effacer">${svg("corbeille")}</button>`
    );
    elementExige("#droiteEffacer", fenetre).onclick = () => {
      this.vider();
      dessiner(this);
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
    corps.innerHTML = html`<div class="droiteEnsemble">
      <div class="droiteZone"><svg class="droiteDessin" id="droiteDessinSvg" viewBox="0 -50 1000 300" preserveAspectRatio="xMidYMid meet"><g id="droiteBase"></g><g id="droitePionCalque"></g></svg>
        ${this.valeursHtml(preferences)}</div>
      <div class="droiteReserveEtiquettes" id="droiteReserve" role="group" aria-label="Étiquettes à placer" hidden></div></div>`;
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
  /** sur la feuille, en haut à gauche : le début (valeur touchable) et le pas (pas-à-pas) ; on agit sur l'objet (article 4)
   *  @param {PreferencesDeDroite} preferences */
  valeursHtml(preferences) {
    return html`<div class="droiteValeurs" data-tour="droite.valeurs">
        <button type="button" class="valeur" id="droiteDebutValeur" title="Le début de la droite : toucher pour le changer">de <b>${nombreEcritEnFrancais(preferences.debut)}</b></button>
        <span class="pasApas droitePasReglage" title="Le pas entre deux graduations">pas
          <button type="button" class="boutonPictogramme" id="droitePasMoins" aria-label="Pas plus petit" title="Pas plus \
petit">${svg("moins")}</button><b>${nombreEcritEnFrancais(preferences.pas)}</b><button type="button" class="boutonPictogramme" id="droitePasPlus" aria-label="Pas plus grand" \
  title="Pas plus \
grand">${svg("ajouter")}</button></span>
      </div>`;
  },
  /** changer le pas, d'où qu'on le change (tiroir, pas-à-pas) : le début est arrondi au nouveau pas
   *  @param {number} pas
   *  @param {() => void} redessiner */
  changerPas(pas, redessiner) {
    this.regler(x => {
      x.pas = pas;
      x.debut = Math.round(Math.round(x.debut / x.pas) * x.pas * 1000) / 1000;
    });
    this.vider();
    this.pile = [];
    redessiner();
  },
  /** Change le début de la droite (puis efface ce qui était posé et redessine).
   *  @param {number | string} debut le nombre, ou le texte tapé
   *  @param {() => void} redessiner */
  changerDebut(debut, redessiner) {
    this.regler(x => (x.debut = +debut || 0));
    this.vider();
    redessiner();
  },
  /** Branche le début (un clic permet de le taper) et les boutons de pas plus petit ou plus grand.
   *  @param {ElementDePage} corps
   *  @param {() => void} redessiner */
  brancherValeurs(corps, redessiner) {
    const boutonDebut = /** @type {ElementDePage} */ ($("#droiteDebutValeur", corps));
    boutonDebut.onclick = () => {
      const preferences = this.prefs(),
        champ = el("input", {
          type: "number",
          class: "droiteDebutSaisie",
          value: preferences.debut,
          step: preferences.pas,
          "aria-label": "Début de la droite",
        });
      boutonDebut.replaceWith(champ);
      champ.focus();
      champ.select();
      let fait = false;
      /** Valide ou annule le début tapé (« valide » : faux pour annuler).
       *  @param {boolean} valide */
      const finir = valide => {
        if (fait) return;
        fait = true;
        valide && champ.value !== "" ? this.changerDebut(champ.value, redessiner) : redessiner();
      };
      champ.onkeydown = evenement => {
        evenement.stopPropagation();
        if (evenement.key === "Enter") finir(true);
        else if (evenement.key === "Escape") finir(false);
      };
      champ.onblur = () => finir(true);
    };
    /** Passe au pas suivant (sens 1) ou précédent (sens −1) de la liste des pas.
     *  @param {number} sens */
    const pasDe = sens => {
      const preferences = this.prefs(),
        liste = listePas(preferences.pas),
        k = liste.indexOf(preferences.pas) + sens;
      if (k >= 0 && k < liste.length) this.changerPas(liste[k], redessiner);
    };
    elementExige("#droitePasMoins", corps).onclick = () => pasDe(-1);
    elementExige("#droitePasPlus", corps).onclick = () => pasDe(1);
  },
  /** le tiroir ⚙ : l'ancien chemin des réglages, tel qu'avant (article 0)
   *  @param {HTMLElement} zone */
  dessinerTiroir(zone) {
    const preferences = this.prefs();
    zone.innerHTML = html`<div class="titreDeGroupe">Début</div><input type="number" id="droiteDebut" value="${preferences.debut}" step="${preferences.pas}" aria-label="Début de la droite">
      <div class="titreDeGroupe">Pas</div><select id="droitePas" aria-label="Pas">${listePas(preferences.pas).map(
        pas =>
          html`<option value="${pas}"${pas === preferences.pas ? html` selected` : ""}>${nombreEcritEnFrancais(pas)}</option>`
      )}</select>
      <div class="titreDeGroupe">Graduations : <b id="droiteGraduationsNombre">${preferences.graduations}</b></div><input type="range" id="droiteGraduationsCurseur" min="5" max="40"
        value="${preferences.graduations}" aria-label="Nombre de graduations">
      <div class="titreDeGroupe">Nombres écrits</div><select id="droiteNombresEcrits" aria-label="Nombres écrits">${[
        ["tous", "tous"],
        ["5", "de 5 en 5"],
        ["10", "de 10 en 10"],
        ["bornes", "début et fin"],
        ["aucun", "aucun"],
      ].map(
        ([cle, libelle]) =>
          html`<option value="${cle}"${preferences.nombres === cle ? html` selected` : ""}>${libelle}</option>`
      )}</select>
      <label class="caseACocher"><input type="checkbox" id="droiteCaseUnites"${preferences.unites ? html` checked` : ""}> Unités (réglettes)</label>`;
    this.brancherReglages(zone, () => this.construire());
  },
  /** Branche les réglages du tiroir : début, pas, graduations, nombres écrits, unités.
   *  @param {HTMLElement} zone
   *  @param {() => void} redessiner */
  brancherReglages(zone, redessiner) {
    elementExige("#droiteDebut", zone).onchange = evenement =>
      this.changerDebut(/** @type {HTMLInputElement} */ (evenement.target).value, redessiner);
    elementExige("#droitePas", zone).onchange = evenement =>
      this.changerPas(+(/** @type {HTMLInputElement} */ (evenement.target).value), redessiner);
    elementExige("#droiteGraduationsCurseur", zone).oninput = evenement => {
      this.regler(x => (x.graduations = +(/** @type {HTMLInputElement} */ (evenement.target).value)));
      elementExige("#droiteGraduationsNombre", zone).textContent = /** @type {HTMLInputElement} */ (
        evenement.target
      ).value;
      dessiner(this);
    };
    elementExige("#droiteCaseUnites", zone).onchange = evenement => {
      this.regler(x => (x.unites = /** @type {HTMLInputElement} */ (evenement.target).checked));
      dessiner(this);
    };
    elementExige("#droiteNombresEcrits", zone).onchange = evenement => {
      this.regler(x => (x.nombres = /** @type {HTMLInputElement} */ (evenement.target).value));
      this.bascules = new Map();
      this.tuiles = [];
      dessiner(this);
    };
  },
  /* le bouton qui écrit (ou cache) le nombre sous le pion */
  boutonVoirPion() {
    return html`<button type="button" class="boutonPictogramme${this.voirPion ? " on" : ""}" id="droiteVoirPion" aria-pressed="${String(this.voirPion)}" \
      title="Écrire (ou cacher) le nombre de la graduation \
du pion" aria-label="Nombre du pion">${svg(this.voirPion ? "oeil" : "cache")}</button>`;
  },
  /** la capsule du bas : décaler ‹ ›, le nombre mystère (action principale), puis ce que le mode ajoute
   *  @param {PreferencesDeDroite} preferences */
  capsuleHtml(preferences) {
    /**
     * @param {string} id
     * @param {string} nom
     * @param {string} icone
     */
    const bouton = (id, nom, icone, plus = "") =>
      html`<button type="button" class="boutonPictogramme${plus}" id="${id}" title="${nom}" aria-label="${nom}">${svg(icone)}</button>`;
    const extra = [
      preferences.mode === "pion" || preferences.mode === "bonds" ? this.boutonVoirPion() : "",
      preferences.mode === "etiq"
        ? bouton("drH", "Cacher cinq nombres au hasard : à remettre avec les étiquettes", "de")
        : "",
      this.pile.length ? bouton("drDz", "Dézoomer", "zoomMoins") : "",
    ].filter(Boolean);
    return html`${bouton("drG", "Décaler vers la gauche", "precedent")}<button type="button" class="btn actionPrincipale" id="droiteLancerMystere" title="Un point « ? » sur une graduation au \
hasard : quel est ce nombre ?">${svg("mystere")}Nombre mystère</button>${bouton("drDr", "Décaler vers la droite", "suivant")}${extra.map(
      morceau => html`<span
  class="filet"></span>${morceau}`
    )}`;
  },
  /** Branche la capsule : décaler, nombre mystère, nombre du pion, cacher au hasard, dézoomer.
   *  @param {HTMLElement} zone
   *  @param {() => void} redessiner */
  brancherBoutons(zone, redessiner) {
    /** Décale la droite d'une demi-droite (« sens » : −1 vers la gauche, 1 vers la droite).
     *  @param {number} sens */
    const decale = sens => {
      this.regler(
        x => (x.debut = Math.round((x.debut + sens * Math.max(1, Math.floor(x.graduations / 2)) * x.pas) * 1000) / 1000)
      );
      this.vider();
      redessiner();
    };
    elementExige("#drG", zone).onclick = () => decale(-1);
    elementExige("#drDr", zone).onclick = () => decale(1);
    $("#drDz", zone)?.addEventListener("click", () => {
      const ancien = this.pile.pop();
      this.regler(x => Object.assign(x, ancien));
      this.vider();
      redessiner();
    });
    elementExige("#droiteLancerMystere", zone).onclick = () => {
      const preferences = this.prefs();
      this.mystere = 1 + Math.floor(Math.random() * (preferences.graduations - 1));
      this.leurres = leurresDe(this, this.mystere);
      dessiner(this);
    };
    $("#droiteVoirPion", zone)?.addEventListener("click", () => {
      this.voirPion = !this.voirPion;
      redessiner();
    });
    $("#drH", zone)?.addEventListener("click", () => cacherAuHasard(this));
  },
  /** Les bulles du « ? » : une phrase par commande visible (celles du mode affiché). */
  bulles() {
    return [
      {
        sur: ".panneauModes",
        texte: "Six modes : nombres, points, bonds, zoom, pion, étiquettes. Le nom s'affiche au survol.",
      },
      { sur: "#droiteDebutValeur", texte: "Touchez le début pour le changer." },
      { sur: ".droitePasReglage", texte: "Le pas entre deux graduations : plus petit, plus grand." },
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
    return /** @type {Record<string, string>} */ ({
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
    })[preferences.mode];
  },
  /** clics et glissers sur la droite elle-même
   *  @param {ElementDePage} corps */
  brancherDroite(corps) {
    const dessin = /** @type {ElementDePage} */ ($("#droiteDessinSvg", corps));
    dessin.addEventListener("click", evenement => {
      if (performance.now() - this._finGlisse < 120) return; // la fin d'un glisser n'est pas un clic
      const preferences = this.prefs(),
        i = indice(this, evenement.clientX);
      if (i < 0 || i > preferences.graduations) return;
      this.clic(i);
    });
    dessin.addEventListener("pointerdown", evenement => appui(this, evenement));
    dessiner(this);
  },
  /** Relais vers dessiner() de droite-graduee-dessin.js : le pion et les étiquettes redessinent la droite par lui. */
  dessiner() {
    return dessiner(this);
  },
  /** Le nombre de la graduation « i ». @param {number} i @returns {number} */
  valeur(i) {
    const preferences = this.prefs();
    return Math.round((preferences.debut + i * preferences.pas) * 1000) / 1000;
  },
  /** Vrai quand le nombre de la graduation est écrit (sinon une case vide le remplace).
   *  @param {number} i @returns {boolean | undefined} */
  visible(i) {
    const preferences = this.prefs(),
      k = Math.round(this.valeur(i) / preferences.pas);
    if (this.bascules.has(i)) return this.bascules.get(i);
    if (i === this.mystere) return false;
    return (
      preferences.nombres === "tous" ||
      (preferences.nombres === "5" && k % 5 === 0) ||
      (preferences.nombres === "10" && k % 10 === 0) ||
      (preferences.nombres === "bornes" && (i === 0 || i === preferences.graduations))
    );
  },
  /** Un clic sur la graduation « i » : son effet dépend du mode (nombres, points, bonds, pion, zoom).
   *  @param {number} i */
  clic(i) {
    const preferences = this.prefs();
    if (i === this.mystere) {
      this.bascules.set(i, !this.visible(i));
      return dessiner(this);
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
      dessiner(this);
      return saut(this, origine, i, false);
    } else if (preferences.mode === "zoom") return this.zoomerSur(i, preferences);
    dessiner(this);
  },
  /** mode « bonds » : le premier clic pose le départ, les suivants font un bond depuis la dernière graduation
   *  @param {number} i */
  clicDeBond(i) {
    if (this.depart == null) {
      this.depart = i;
      dessiner(this);
      return pose(this);
    }
    const origine = this.depart;
    this.bonds.push({ de: origine, arrivee: i });
    this.depart = i;
    dessiner(this);
    return saut(this, origine, i, true);
  },
  /** mode « zoom » : l'intervalle qui suit la graduation devient une droite de 10 graduations
   *  @param {number} i
   *  @param {PreferencesDeDroite} preferences */
  zoomerSur(i, preferences) {
    if (i >= preferences.graduations) return;
    /* le pas suivant est le dixième du pas réel, à trois décimales au plus (jusqu'à 0,001) */
    const suivant = Math.round((preferences.pas / 10) * 1e6) / 1e6,
      possible = suivant >= 0.001 && Math.abs(suivant * 1000 - Math.round(suivant * 1000)) < 1e-6;
    if (!possible) return toast("On ne peut pas zoomer plus.", "warn");
    this.pile.push({ debut: preferences.debut, pas: preferences.pas, graduations: preferences.graduations });
    const valeur = this.valeur(i);
    this.regler(x => {
      x.debut = valeur;
      x.pas = suivant;
      x.graduations = 10;
      x.mode = "nombres";
    });
    this.vider();
    return this.construire();
  },
};

export { Droite };

/* Chronomètre : le temps qui passe, pause, tours (temps notés sans arrêter), dixièmes de seconde.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « chrono » des préférences (dixièmes affichés ou non).
   Accroches : s'inscrit dans OUTILS (id « chrono », inséré en 2ᵉ position) ; la touche Espace est lue par
     demarrage/demarrage.js, qui interroge espaceDessus (table-multiplication.js). */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerOutils } from "./outils.js";

/** Un tour noté : le temps total et le temps depuis le tour précédent, en millisecondes.
 *  @typedef {{ total: number, duree: number }} TourDeChrono */
/** Les réglages du chronomètre : les dixièmes affichés ou non. @typedef {{ dixiemes: boolean }} PreferencesDuChrono */
/** Le chronomètre : démarrer, arrêter, noter des tours, afficher les dixièmes. `Chrono.ouvrir()` ouvre sa fenêtre. */
const Chrono = {
  instantDepart: 0, // l'instant du dernier démarrage, à l'horloge du navigateur (millisecondes)
  cumul: 0, // le temps déjà compté avant ce démarrage (millisecondes)
  marche: false, // vrai tant que le chronomètre tourne
  tours: /** @type {TourDeChrono[]} */ ([]), // les tours notés, dans l'ordre
  raf: /** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined), // le prochain rafraîchissement programmé
  corps: /** @type {ElementDePage | undefined} */ (undefined), // le contenu de la fenêtre, quand elle est ouverte
  fenetre: /** @type {?HTMLElement} */ (null), // la fenêtre elle-même
  lab: "", // l'étiquette écrite par l'enseignant (« ce qu'on chronomètre »)
  aff: /** @type {?string} */ (null), // le dernier texte affiché, pour ne réécrire que s'il change
  /** Les réglages du chronomètre (dixièmes affichés par défaut). @returns {PreferencesDuChrono} */
  prefs() {
    return { dixiemes: true, ...(Prefs.lire().chrono || {}) };
  },
  /** Change un réglage du chronomètre et l'enregistre : « modifier » reçoit les réglages et y change ce qu'il veut.
   *  @param {(reglages: PreferencesDuChrono) => unknown} modifier */
  regler(modifier) {
    const reglages = this.prefs();
    modifier(reglages);
    Prefs.ecrire({ chrono: reglages });
  },
  /** Le temps écoulé, en millisecondes : ce qui était déjà compté, plus ce qui a passé depuis le dernier démarrage. */
  ecoule() {
    return this.cumul + (this.marche ? performance.now() - this.instantDepart : 0);
  },
  /** Une durée (en millisecondes) écrite « mm:ss », ou « h:mm:ss » au-delà d'une heure, suivie du chiffre des
   *  dixièmes si on les affiche.
   * @param {number} duree
   * @returns {MorceauHtml}
   */
  dureeHtml(duree, avecDixiemes = Chrono.prefs().dixiemes) {
    const totalDixiemes = Math.floor(duree / 100),
      chiffreDixieme = totalDixiemes % 10,
      totalSecondes = Math.floor(totalDixiemes / 10),
      heures = Math.floor(totalSecondes / 3600),
      minutes = Math.floor(totalSecondes / 60) % 60,
      secondes = totalSecondes % 60,
      deuxChiffres = (/** @type {number} */ n) => String(n).padStart(2, "0");
    const heuresEtMinutes = heures ? heures + ":" + deuxChiffres(minutes) : deuxChiffres(minutes);
    return html`${heuresEtMinutes}:${deuxChiffres(secondes)}${avecDixiemes && html`<small>,${chiffreDixieme}</small>`}`;
  },
  /** Ouvre la fenêtre du chronomètre (ou la referme si elle est ouverte) et y dessine son contenu. */
  ouvrir() {
    Panneaux.basculer(
      "chrono",
      { titre: "Chronomètre", icone: "chrono", largeur: 34, h: 38, agrandir: true },
      (corps, fenetre) => {
        this.corps = corps;
        this.monterEnTete(fenetre);
        this.construire();
      }
    );
  },
  /** l'en-tête dans le gabarit : corbeille (remettre à zéro), tiroir ⚙ (dixièmes), « ? » ; l'action principale est dans la capsule
   *  @param {HTMLElement} fenetre */
  monterEnTete(fenetre) {
    this.fenetre = fenetre;
    Panneaux.gabarit(fenetre, {
      corbeille: { nom: "Remettre à zéro", id: "chRaz", clic: () => this.raz() },
      reglages: { nom: "Réglages du chronomètre", construire: tiroir => this.dessinerTiroir(tiroir) },
      aide: () => this.bulles(),
    });
    fenetre.addEventListener("fermeture", () => (this.fenetre = null));
  },
  /** Le tiroir des réglages : la case « dixièmes de seconde », qui s'applique aussitôt à l'affichage.
   *  @param {HTMLElement} tiroir */
  dessinerTiroir(tiroir) {
    tiroir.innerHTML = html`<label class="caseACocher"><input type="checkbox" id="chronometreCaseDixiemes"${this.prefs().dixiemes ? html` checked` : ""}> dixièmes de seconde</label>`;
    elementExige("#chronometreCaseDixiemes", tiroir).onchange = evenement => {
      this.regler(reglages => (reglages.dixiemes = !!(/** @type {EventTarget} */ (evenement.target).checked)));
      this.majNum();
      this.majTours();
    };
  },
  /** Les bulles d'aide (bouton « ? ») : chaque commande et ce qu'elle fait. */
  bulles() {
    return [
      { sur: "#chronometreEtiquette", texte: "Écrire ce qu'on chronomètre (facultatif)." },
      { sur: "#chronometreDepart", texte: "Démarrer, arrêter, reprendre. La touche Espace fait la même chose." },
      { sur: "#chronometreTour", texte: "Noter le temps sans arrêter : tours de piste, arrivées…" },
      { sur: "#chRaz", texte: "Remettre à zéro." },
      { sur: ".boutonReglagesPanneau", texte: "Réglages : dixièmes de seconde." },
    ];
  },
  /** Dessine le contenu de la fenêtre (étiquette, temps, tours) et les deux boutons du bas, branche leurs gestes et
   *  ceux de l'étiquette, puis relance l'affichage si le chronomètre tournait déjà. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    this.aff = null;
    corps.innerHTML = html`<div class="chronometreCarte${this.marche ? " chronometreEnMarche" : ""}">
      <input class="chronometreLibelle" id="chronometreEtiquette" maxlength="60" placeholder="Ce qu'on chronomètre (facultatif)" value="${this.lab}">
      <div class="chronometreNombre" id="chronometreChiffres">${this.dureeHtml(this.ecoule())}</div>
      <ol class="chronometreTours" id="chronometreListeDesTours"></ol></div>`;
    const fenetre = /** @type {HTMLElement} */ (this.fenetre);
    Panneaux.capsule(
      fenetre,
      html`<button class="btn actionPrincipale chronometreBoutonDepart" id="chronometreDepart"></button>
       <button type="button" class="boutonPictogramme" id="chronometreTour" title="Noter le temps sans arrêter : tours de piste, arrivées…" \
         aria-label="Noter un tour">${svg("drapeau")}</button>`
    );
    elementExige("#chronometreEtiquette", corps).oninput = evenement => {
      this.lab = /** @type {HTMLInputElement} */ (evenement.target).value;
    };
    elementExige("#chronometreEtiquette", corps).onkeydown = evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") /** @type {HTMLElement} */ (evenement.target).blur();
    };
    elementExige("#chronometreDepart", fenetre).onclick = evenement => {
      /** @type {HTMLElement} */ (evenement.currentTarget).blur();
      this.basculer();
    };
    elementExige("#chronometreTour", fenetre).onclick = evenement => {
      /** @type {HTMLElement} */ (evenement.currentTarget).blur();
      this.tour();
    };
    this.majBoutons();
    this.majTours();
    if (this.marche) this.boucle();
  },
  /** Démarre le chronomètre, ou l'arrête en gardant le temps déjà écoulé (bouton principal et touche Espace). */
  basculer() {
    if (this.marche) {
      this.cumul = this.ecoule();
      this.marche = false;
    } else {
      this.instantDepart = performance.now();
      this.marche = true;
    }
    this.majBoutons();
    this.boucle();
  },
  /* l'affichage n'est réécrit que quand le texte change (dixièmes : 10 fois par seconde, sinon 1 fois) ; le temps reste
     celui de l'horloge (performance.now), le minuteur ne fait qu'attendre la prochaine valeur à afficher */
  boucle() {
    clearTimeout(this.raf);
    /** Réécrit le temps, puis se rappelle elle-même juste après le prochain changement de chiffre, tant que le
     *  chronomètre tourne. */
    const rafraichir = () => {
      this.majNum();
      if (this.marche && this.corps?.isConnected) {
        const pas = this.prefs().dixiemes ? 100 : 1000;
        // attendre jusqu'au prochain changement de chiffre (le prochain multiple du pas), plus 2 ms de marge
        this.raf = setTimeout(rafraichir, pas - (this.ecoule() % pas) + 2);
      }
    };
    rafraichir();
  },
  /** Réécrit le temps affiché, seulement si son texte a changé. */
  majNum() {
    const zone = this.corps?.isConnected && $("#chronometreChiffres", this.corps);
    if (!zone) return;
    const duree = this.dureeHtml(this.ecoule()),
      texte = String(duree);
    if (texte !== this.aff) {
      this.aff = texte;
      zone.innerHTML = html`${duree}`;
    }
  },
  /** le mot du bouton principal : on arrête ce qui tourne, on reprend ce qui a commencé
   *  @param {number} tempsEcoule */
  motDuBouton(tempsEcoule) {
    if (this.marche) return "Arrêter";
    return tempsEcoule ? "Reprendre" : "Démarrer";
  },
  /** Met les boutons dans l'état du chronomètre : « Démarrer », « Arrêter » ou « Reprendre » ; tour et remise à
   *  zéro grisés quand ils ne servent à rien. */
  majBoutons() {
    const corps = this.corps,
      fenetre = this.fenetre;
    if (!corps?.isConnected || !fenetre) return;
    const bouton = /** @type {ElementDePage} */ ($("#chronometreDepart", fenetre)),
      tempsEcoule = this.ecoule();
    bouton.innerHTML = html`${svg(this.marche ? "pauseMedia" : "lectureMedia", "iconeSvg iconeDansTexte")}${this.motDuBouton(tempsEcoule)}`;
    elementExige(".chronometreCarte", corps).classList.toggle("chronometreEnMarche", this.marche);
    elementExige(".chronometreCarte", corps).classList.toggle("pause", !this.marche && tempsEcoule > 0);
    elementExige("#chronometreTour", fenetre).disabled = !this.marche;
    elementExige("#chRaz", fenetre).disabled = !tempsEcoule && !this.marche;
  },
  /** Note un tour sans arrêter le chronomètre : le temps total, et le temps depuis le tour précédent. */
  tour() {
    if (!this.marche) return;
    const total = this.ecoule();
    this.tours.push({ total, duree: total - (this.tours.at(-1)?.total || 0) });
    this.majTours();
  },
  /** Réécrit la liste des tours, le plus récent en haut ; dès qu'il y en a deux, le plus rapide est mis en valeur
   *  (un seul temps noté s'appelle « Temps », pas « Tour 1 »). */
  majTours() {
    const liste = this.corps?.isConnected && $("#chronometreListeDesTours", this.corps);
    if (!liste) return;
    const meilleur = this.tours.length > 1 ? Math.min(...this.tours.map(tour => tour.duree)) : -1;
    liste.innerHTML = html`${this.tours
      .map(
        (tour, rang) =>
          html`<li class="${tour.duree === meilleur ? "best" : ""}"><b>${this.tours.length > 1 ? `Tour ${rang + 1}` : "Temps"}</b><span>${this.dureeHtml(tour.duree)}</span>${
            rang
              ? html`<span
            class="small">total ${this.dureeHtml(tour.total)}</span>`
              : ""
          }</li>`
      )
      .reverse()}`;
  },
  /** Remet tout à zéro : chronomètre arrêté, temps et tours effacés. */
  raz() {
    this.marche = false;
    this.cumul = 0;
    this.tours = [];
    clearTimeout(this.raf);
    this.majNum();
    this.majTours();
    this.majBoutons();
  },
};
declarerOutils({
  id: "chrono",
  rang: 20,
  nom: "Chronomètre",
  icone: "chrono",
  desc: "Compter le temps, avec des tours",
  ouvrir: () => Chrono.ouvrir(),
});

export { Chrono };

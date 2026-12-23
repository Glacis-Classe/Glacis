/* Tablette : un mode de la Table de multiplication, pour voir une multiplication comme un rectangle de carrés
.
   · Une tablette de carrés qu'on agrandit ou rétrécit en tirant ses poignées : celle de droite change les colonnes, celle du
     bas les rangées, celle du coin les deux. L'égalité suit : « 3 × 5 = 15 » et, dessous, « 3 rangées de 5 ».
   · Quatre apparences au choix : Chocolat, Cubes (une couleur par rangée, pour voir les groupes égaux), Jetons, Quadrillage.
   · « Quart de tour » : la tablette tourne, rangées et colonnes s'échangent (5 × 3 donne le même nombre que 3 × 5).
     « Compter par rangées » allume les rangées une à une, le total monte (5, 10, 15…). Le résultat peut être caché.
   Couche : fonctions (outils/). Employé par outils/table-multiplication.js, qui lui prête sa fenêtre.
   Données : lit et écrit `{apparence, rangees, colonnes}` dans `multiplication.tablette` par les réglages que la Table de
     multiplication lui passe.
   Accroches : aucune.
   Pourquoi ainsi : on agit sur l'objet lui-même (charte § 14 : on tire une poignée plutôt que de taper un nombre) ; la
     tablette est un quadrillage rectangulaire, la représentation de référence de la multiplication à l'école. Les couleurs
     des apparences sont posées par ce module (variables CSS de la tablette), la feuille de style n'en écrit aucune.
     Mouvements par coeur/physique.js. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { COULEURS_OUTILS } from "./outils-couleurs.js";

/** Le nombre maximal de rangées et de colonnes de la tablette. */
const COTE_MAXIMUM = 10;
/** Les apparences de la tablette : identifiant et nom. */
const APPARENCES = [
  { id: "chocolat", nom: "Chocolat" },
  { id: "cubes", nom: "Cubes" },
  { id: "jetons", nom: "Jetons" },
  { id: "quadrillage", nom: "Quadrillage" },
];
/** Les couleurs de l'apparence « Chocolat » : la plaque, un carré, une rangée allumée. */
const COULEURS_DU_CHOCOLAT = Object.freeze({ plaque: "#5a3420", carre: "#8a5532", allume: "#c98a4b" });
/** Les couleurs des rangées en apparence « Cubes » (palette des icônes illustrées) : une par rangée. */
const COULEURS_DES_RANGEES = Object.freeze([
  COULEURS_OUTILS.rougeVif,
  COULEURS_OUTILS.orangeVif,
  COULEURS_OUTILS.jaune,
  "#35b06a",
  COULEURS_OUTILS.bleuVif,
  "#8f5cd6",
]);
/** La couleur des jetons. */
const COULEUR_DES_JETONS = COULEURS_OUTILS.rougeVif;
/** Le temps entre deux rangées allumées par « Compter par rangées », en millisecondes. */
const PAUSE_ENTRE_RANGEES = 650;

/** Les réglages gardés de la tablette : son apparence, ses rangées et ses colonnes.
 *  @typedef {{ apparence: string, rangees: number, colonnes: number }} PreferencesDeLaTablette */
/** Ce que la Table de multiplication prête à la tablette pour lire et garder ses réglages.
 *  @typedef {import("./table-multiplication.js").ReglagesDuMode<PreferencesDeLaTablette>} ReglagesDeLaTablette */

/** La tablette : ses rangées, ses colonnes, son apparence, et les gestes qui les changent. */
const Tablette = {
  rangees: 3,
  colonnes: 5,
  apparence: "chocolat",
  /** Vrai quand le résultat de l'égalité est caché (la classe le cherche). */
  resultatCache: false,
  /** Vrai pendant un quart de tour ou un comptage : les autres gestes attendent. */
  occupee: false,
  /** Change chaque fois que le mode est affiché ou quitté : un comptage ou un quart de tour commencé avant s'arrête. */
  generation: 0,
  /** Les carrés déjà dessinés (« rangée-colonne »), pour ne faire apparaître que les nouveaux. */
  dejaDessines: new Set(),
  /** Le corps de la fenêtre et les réglages gardés (lire, ecrire) que la Table de multiplication prête. */
  corps: /** @type {HTMLElement | undefined} */ (undefined),
  reglages: /** @type {ReglagesDeLaTablette | undefined} */ (undefined),
  /** Réglages de départ de ce mode. */
  defauts: { apparence: "chocolat", rangees: 3, colonnes: 5 },

  /** Affiche le mode dans le corps de la fenêtre : options, tablette et poignées, égalité.
   *  @param {HTMLElement} corps @param {HTMLElement} fenetre
   *  @param {ReglagesDeLaTablette} reglages
   */
  monter(corps, fenetre, reglages) {
    const gardes = reglages.lire();
    this.corps = corps;
    this.reglages = reglages;
    this.generation++;
    this.occupee = false;
    this.rangees = Math.max(1, Math.min(COTE_MAXIMUM, gardes.rangees));
    this.colonnes = Math.max(1, Math.min(COTE_MAXIMUM, gardes.colonnes));
    this.apparence = APPARENCES.some(choix => choix.id === gardes.apparence) ? gardes.apparence : "chocolat";
    this.dejaDessines = new Set();
    corps.innerHTML = html`<div class="multiplicationEnsemble multiplicationTabletteMode">
      <div class="multiplicationBarre multiplicationTabletteOptions"><span class="small">Apparence :</span>
        <span class="boutonsSegmentes" id="multiplicationTabletteApparence">${APPARENCES.map(
          choix =>
            html`<button type="button" class="btn${choix.id === this.apparence ? " on" : ""}" data-apparence="${choix.id}">${choix.nom}</button>`
        )}</span>
        <span class="multiplicationTabletteDroite">
          <button type="button" class="btn" id="multiplicationTabletteBoutonQuartDeTour"
            title="Un quart de tour : rangées et colonnes s'échangent">${svg("quartDeTour", "iconeSvg iconeDansTexte")}Quart de tour</button>
          <button type="button" class="btn" id="multiplicationTabletteBoutonRangees"
            title="Allumer les rangées une à une">${svg("rangees", "iconeSvg iconeDansTexte")}Compter par rangées</button>
          <button type="button" class="boutonPictogramme" id="multiplicationTabletteBoutonCacher" aria-pressed="false" title="Cacher le résultat"
            aria-label="Cacher le résultat">${svg("cache")}</button>
        </span></div>
      <div class="multiplicationTabletteScene"><div class="multiplicationTabletteCadre" id="multiplicationTabletteCadreZone">
        <div class="multiplicationTablette" id="multiplicationTabletteZone"></div>
        <button type="button" class="multiplicationTabletteGlissiere multiplicationTabletteColonnes" id="multiplicationTabletteGlissiereColonnes" title="Plus ou moins de colonnes"
          aria-label="Plus ou moins de colonnes"></button>
        <button type="button" class="multiplicationTabletteGlissiere multiplicationTabletteRangees" id="multiplicationTabletteGlissiereRangees" title="Plus ou moins de rangées"
          aria-label="Plus ou moins de rangées"></button>
        <button type="button" class="multiplicationTabletteGlissiere multiplicationTabletteCoin" id="multiplicationTabletteGlissiereCoin" title="Les deux à la fois"
          aria-label="Plus ou moins de rangées et de colonnes"></button>
      </div><p class="multiplicationTabletteEgalite" id="multiplicationTabletteEgaliteTexte"></p></div></div>`;
    this.brancher();
    this.dessiner();
  },
  /** Quitte le mode : un comptage en cours s'arrête. */
  demonter() {
    this.generation++;
  },

  /** Les bulles d'aide du mode : ce que fait chaque commande. */
  bulles() {
    return [
      {
        sur: "#multiplicationTabletteApparence",
        texte: "L'apparence de la tablette : chocolat, cubes de couleur, jetons ou quadrillage.",
      },
      {
        sur: "#multiplicationTabletteGlissiereCoin",
        texte: "Tirer une poignée ajoute ou enlève des colonnes (droite), des rangées (bas) ou les deux (coin).",
      },
      {
        sur: "#multiplicationTabletteBoutonQuartDeTour",
        texte: "Un quart de tour : 3 × 5 et 5 × 3 font le même nombre de carrés.",
      },
      {
        sur: "#multiplicationTabletteBoutonRangees",
        texte: "Allume les rangées une à une : le total monte de rangée en rangée.",
      },
      { sur: "#multiplicationTabletteBoutonCacher", texte: "Cache le résultat : la classe le cherche." },
    ];
  },

  /** Branche l'apparence, les poignées et les trois boutons de la ligne d'options. */
  brancher() {
    const corps = /** @type {HTMLElement} */ (this.corps);
    corps
      .querySelectorAll("[data-apparence]")
      .forEach(
        bouton => (bouton.onclick = () => this.choisirApparence(/** @type {string} */ (bouton.dataset.apparence)))
      );
    this.brancherPoignee(/** @type {ElementDePage} */ ($("#multiplicationTabletteGlissiereColonnes", corps)), {
      colonnes: true,
    });
    this.brancherPoignee(/** @type {ElementDePage} */ ($("#multiplicationTabletteGlissiereRangees", corps)), {
      rangees: true,
    });
    this.brancherPoignee(/** @type {ElementDePage} */ ($("#multiplicationTabletteGlissiereCoin", corps)), {
      colonnes: true,
      rangees: true,
    });
    elementExige("#multiplicationTabletteBoutonQuartDeTour", corps).onclick = () => this.quartDeTour();
    elementExige("#multiplicationTabletteBoutonRangees", corps).onclick = () => this.compterParRangees();
    elementExige("#multiplicationTabletteBoutonCacher", corps).onclick = evenement =>
      this.basculerResultat(/** @type {HTMLElement} */ (evenement.currentTarget));
  },
  /** Change l'apparence de la tablette et la garde.
   *  @param {string} apparence */
  choisirApparence(apparence) {
    this.apparence = apparence;
    /** @type {ReglagesDeLaTablette} */ (this.reglages).ecrire({ apparence });
    /** @type {HTMLElement} */ (this.corps).querySelectorAll("[data-apparence]").forEach(bouton => {
      bouton.classList.toggle("on", bouton.dataset.apparence === apparence);
    });
    this.poserApparence();
  },
  /** Pose l'apparence sur la tablette : son nom et ses couleurs (variables CSS lues par la feuille de style). */
  poserApparence() {
    const tablette = /** @type {ElementDePage} */ ($("#multiplicationTabletteZone", this.corps));
    tablette.dataset.apparence = this.apparence;
    tablette.style.setProperty("--mtPlaque", COULEURS_DU_CHOCOLAT.plaque);
    tablette.style.setProperty("--mtCarre", COULEURS_DU_CHOCOLAT.carre);
    tablette.style.setProperty("--mtAllume", COULEURS_DU_CHOCOLAT.allume);
    tablette.style.setProperty("--mtJeton", COULEUR_DES_JETONS);
  },

  /** Le pas d'un carré en pixels (côté et espace), pour traduire un glissement en nombre de carrés. */
  pasDUnCarre() {
    const premier = $(".multiplicationTabletteCarre", this.corps);
    return premier ? premier.offsetWidth + 3 : 44;
  },
  /** Borne un nombre de rangées ou de colonnes entre 1 et le maximum.
   *  @param {number} valeur */
  borner(valeur) {
    return Math.max(1, Math.min(COTE_MAXIMUM, valeur));
  },
  /** Une poignée tirée (ou les flèches du clavier) change les colonnes, les rangées ou les deux, un carré à la fois.
   *  @param {HTMLElement} poignee @param {{colonnes?: boolean, rangees?: boolean}} change */
  brancherPoignee(poignee, change) {
    poignee.onpointerdown = evenement => {
      if (this.occupee) return;
      evenement.preventDefault();
      poignee.setPointerCapture(evenement.pointerId);
      const depart = { x: evenement.clientX, y: evenement.clientY, rangees: this.rangees, colonnes: this.colonnes },
        pas = this.pasDUnCarre();
      /* pendant le geste : un carré de plus (ou de moins) par pas parcouru */
      poignee.onpointermove = mouvement => {
        if (change.colonnes)
          this.colonnes = this.borner(depart.colonnes + Math.round((mouvement.clientX - depart.x) / pas));
        if (change.rangees)
          this.rangees = this.borner(depart.rangees + Math.round((mouvement.clientY - depart.y) / pas));
        this.dessiner();
      };
      /* au lâcher : la taille est gardée et la poignée ne suit plus le pointeur */
      poignee.onpointerup = () => {
        poignee.onpointermove = poignee.onpointerup = null;
        this.garderTaille();
      };
    };
    poignee.onkeydown = evenement => {
      /** @type {Record<string, number[]>} */
      const deplacements = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      const pas = deplacements[evenement.key];
      if (!pas || this.occupee) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      if (change.colonnes) this.colonnes = this.borner(this.colonnes + pas[0]);
      if (change.rangees) this.rangees = this.borner(this.rangees + pas[1]);
      this.dessiner();
      this.garderTaille();
    };
  },
  /** Garde la taille de la tablette dans les réglages. */
  garderTaille() {
    /** @type {ReglagesDeLaTablette} */ (this.reglages).ecrire({ rangees: this.rangees, colonnes: this.colonnes });
  },

  /** Dessine les carrés (les nouveaux apparaissent avec un petit élan) et l'égalité. */
  dessiner() {
    const tablette = /** @type {ElementDePage} */ ($("#multiplicationTabletteZone", this.corps)),
      presents = new Set(),
      nouveaux = [];
    tablette.style.setProperty("--colonnes", String(this.colonnes));
    this.poserApparence();
    const carres = [];
    for (let rangee = 0; rangee < this.rangees; rangee++)
      for (let colonne = 0; colonne < this.colonnes; colonne++) {
        const cle = `${rangee}-${colonne}`,
          couleur = COULEURS_DES_RANGEES[rangee % COULEURS_DES_RANGEES.length];
        presents.add(cle);
        if (!this.dejaDessines.has(cle)) nouveaux.push(cle);
        carres.push(
          html`<span class="multiplicationTabletteCarre" data-cle="${cle}" data-rangee="${rangee}" style="--couleur:${couleur}"></span>`
        );
      }
    tablette.innerHTML = html`${carres}`;
    for (const cle of nouveaux) {
      const carre = /** @type {ElementDePage} */ ($(`[data-cle="${cle}"]`, tablette));
      if (this.dejaDessines.size) Physique.souder(carre, { largeur: -0.7, hauteur: -0.7, opacite: 0.3, duree: 360 });
    }
    this.dejaDessines = presents;
    this.ecrireEgalite();
  },
  /** « 3 × 5 = 15 » et, dessous, « 3 rangées de 5 » ; le résultat peut être caché. @param {number} [totalEnCours] le total du comptage */
  ecrireEgalite(totalEnCours) {
    const produit = totalEnCours ?? this.rangees * this.colonnes,
      cache = this.resultatCache && totalEnCours === undefined ? " cache" : "",
      phrase = `${this.rangees} rangée${this.rangees > 1 ? "s" : ""} de ${this.colonnes}`;
    elementExige("#multiplicationTabletteEgaliteTexte", this.corps).innerHTML =
      html`${this.rangees} × ${this.colonnes} = <span class="multiplicationTabletteResultat${cache}">${produit}</span> <small class="multiplicationTablettePhrase">${phrase}</small>`;
  },
  /** Cache ou montre le résultat.
   *  @param {HTMLElement} bouton */
  basculerResultat(bouton) {
    this.resultatCache = !this.resultatCache;
    bouton.setAttribute("aria-pressed", String(this.resultatCache));
    bouton.classList.toggle("on", this.resultatCache);
    this.ecrireEgalite();
  },

  /** Le quart de tour : la tablette tourne, puis rangées et colonnes s'échangent (même nombre de carrés). */
  quartDeTour() {
    if (this.occupee) return;
    this.occupee = true;
    const cadre = /** @type {ElementDePage} */ ($("#multiplicationTabletteCadreZone", this.corps)),
      generation = this.generation;
    cadre.classList.add("tourne");
    Physique.mener({
      k: 12,
      /** Une image du quart de tour : la tablette a tourné de cette part de 90 degrés. */
      dessiner: avancee => (cadre.style.rotate = `${90 * avancee}deg`),
      /** La tablette a fait son quart de tour : elle est redessinée, rangées et colonnes échangées. */
      fin: () => {
        cadre.style.rotate = "";
        cadre.classList.remove("tourne");
        if (generation !== this.generation) return;
        [this.rangees, this.colonnes] = [this.colonnes, this.rangees];
        this.dejaDessines = new Set(); // la tablette retournée est dessinée d'un coup, sans carrés « nouveaux »
        this.dessiner();
        this.garderTaille();
        this.occupee = false;
      },
    });
  },
  /** Allume les rangées une à une ; l'égalité montre le total qui monte (5, 10, 15…), puis le résultat. */
  async compterParRangees() {
    if (this.occupee) return;
    this.occupee = true;
    const generation = this.generation;
    for (let rangee = 0; rangee < this.rangees && generation === this.generation; rangee++) {
      const corps = /** @type {HTMLElement} */ (this.corps);
      for (const carre of corps.querySelectorAll(`[data-rangee="${rangee}"]`)) carre.classList.add("allume");
      this.ecrireEgalite((rangee + 1) * this.colonnes);
      await new Promise(attendre => setTimeout(attendre, Physique.reduit() ? 0 : PAUSE_ENTRE_RANGEES));
    }
    if (generation === this.generation) {
      /** @type {HTMLElement} */ (this.corps)
        .querySelectorAll(".allume")
        .forEach(carre => carre.classList.remove("allume"));
      this.ecrireEgalite();
      this.occupee = false;
    }
  },
};

export { Tablette };

/* Bâton des nombres : un mode de la Table de multiplication.
   · Un bâton partagé en dix parts égales : la table choisie y fait des bonds réguliers (× 1, × 2 … × 10). Au-dessus de
     chaque repère, une carte cache le multiple ; un clic la retourne.
   · Un pion avance (ou recule) d'un bond et retourne la carte où il arrive : « Avancer » dans la capsule, ou les flèches
     → et ← du clavier. Le dé désigne un repère à trouver. L'égalité s'écrit en grand sous le bâton (« 3 × 4 = 12 »), son
     résultat reste caché tant que la carte n'est pas retournée.
   Couche : fonctions (outils/). Employé par outils/table-multiplication.js, qui lui prête sa fenêtre.
   Données : lit et écrit `{table}` dans `multiplication.baton` (la table choisie, de 2 à 10) par les réglages que la
     Table de multiplication lui passe ; les cartes montrées et la place du pion ne sont pas gardées.
   Accroches : aucune.
   Pourquoi ainsi : le bâton montre une table comme des bonds réguliers sur une ligne (la droite graduée des multiples),
     ce que la table de Pythagore ne montre pas ; les cartes cachées en font un jeu de mémoire sans rien écrire.
     Mouvements par coeur/physique.js, comme les autres outils à manipuler. */
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";
import { COULEURS_OUTILS } from "./outils-couleurs.js";

/** Le nombre de bonds sur le bâton (de × 1 à × 10). */
const NOMBRE_DE_BONDS = 10;
/** Les tables qu'on peut travailler sur le bâton. */
const TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Les deux couleurs, en alternance, des parts du bâton (palette des icônes illustrées). */
const COULEURS_DES_PARTS = Object.freeze([COULEURS_OUTILS.orangeVif, COULEURS_OUTILS.jaune]);
/** La hauteur du bond du pion, en pixels. */
const HAUTEUR_DU_BOND = 40;

/** Les réglages gardés du bâton : la table travaillée. @typedef {{ table: number }} PreferencesDuBaton */
/** Ce que la Table de multiplication prête au bâton pour lire et garder ses réglages.
 *  @typedef {import("./table-multiplication.js").ReglagesDuMode<PreferencesDuBaton>} ReglagesDuBaton */

/** Le bâton des nombres : la table, les cartes retournées, la place du pion. */
const BatonDesNombres = {
  /** La table travaillée (de 2 à 10). */
  table: 3,
  /** Les repères dont la carte est retournée (le 0 est toujours visible). */
  montres: new Set([0]),
  /** Le repère où se trouve le pion (de 0 à 10). */
  position: 0,
  /** Le repère désigné par le dé (sinon null).
   *  @type {?number} */
  designe: null,
  /** Vrai tant que le mode est affiché : les flèches du clavier ne servent qu'alors. */
  actif: false,
  /** Le corps de la fenêtre et les réglages gardés (lire, ecrire) que la Table de multiplication prête. */
  corps: /** @type {HTMLElement | undefined} */ (undefined),
  reglages: /** @type {ReglagesDuBaton | undefined} */ (undefined),
  /** Réglages de départ de ce mode. */
  defauts: { table: 3 },

  /** Affiche le mode dans le corps de la fenêtre : options, bâton, égalité, capsule et touches.
   *  @param {HTMLElement} corps @param {HTMLElement} fenetre
   *  @param {ReglagesDuBaton} reglages
   */
  monter(corps, fenetre, reglages) {
    this.corps = corps;
    this.reglages = reglages;
    this.actif = true;
    this.table = reglages.lire().table;
    this.montres = new Set([0]);
    this.position = 0;
    this.designe = null;
    corps.innerHTML = html`<div class="multiplicationEnsemble multiplicationBatonMode">
      <div class="multiplicationBarre multiplicationBatonOptions"><span class="small">Table de :</span>${TABLES.map(
        table =>
          html`<button type="button" class="tablePastille${table === this.table ? " on" : ""}" data-table="${table}" aria-label="Table de ${table}">${table}</button>`
      )}
        <span class="multiplicationBatonDroite">
          <button type="button" class="boutonPictogramme" id="multiplicationBatonBoutonMontrer" title="Tout montrer" aria-label="Tout montrer">${svg("oeil")}</button>
          <button type="button" class="boutonPictogramme" id="multiplicationBatonBoutonCacher" title="Tout cacher" aria-label="Tout cacher">${svg("cache")}</button>
          <button type="button" class="boutonPictogramme" id="multiplicationBatonBoutonHasard" title="Un repère au hasard, à trouver" aria-label="Un repère au hasard">${svg("de")}</button>
        </span></div>
      <div class="multiplicationBatonScene"><div class="multiplicationBatonRegle" id="multiplicationBatonRegleZone"
        style="--mbPartA:${COULEURS_DES_PARTS[0]};--mbPartB:${COULEURS_DES_PARTS[1]}">${this.batonHtml()}</div><p class="multiplicationBatonEgalite"
        id="multiplicationBatonEgaliteTexte"></p></div></div>`;
    Panneaux.capsule(
      fenetre,
      html`<button type="button" class="boutonPictogramme" id="multiplicationBatonBoutonReculer" title="Reculer d'un bond (flèche gauche)" \
        aria-label="Reculer d'un bond">${svg("precedent")}</button>
       <button type="button" class="btn actionPrincipale" id="multiplicationBatonBoutonAvancer"
         title="Avancer d'un bond (flèche droite)">Avancer${svg("suivant", "iconeSvg iconeDansTexte")}</button>`
    );
    this.brancher(fenetre);
    this.dessiner();
  },
  /** Quitte le mode : les flèches du clavier ne servent plus. */
  demonter() {
    this.actif = false;
  },

  /** Les bulles d'aide du mode : ce que fait chaque commande. */
  bulles() {
    return [
      {
        sur: ".multiplicationBatonOptions",
        texte: "La table à travailler : ses multiples sont cachés sous les cartes.",
      },
      { sur: ".multiplicationBatonRegle", texte: "Un clic sur une carte la retourne et montre le multiple." },
      { sur: "#multiplicationBatonBoutonHasard", texte: "Désigne au hasard un repère à trouver." },
      {
        sur: "#multiplicationBatonBoutonAvancer",
        texte: "Le pion avance d'un bond et retourne la carte où il arrive (flèche droite).",
      },
    ];
  },

  /** Le bâton : dix parts, onze repères avec leur carte et leur « × n », et le pion. */
  batonHtml() {
    const parts = Array.from({ length: NOMBRE_DE_BONDS }, () => html`<span class="multiplicationBatonPart"></span>`);
    const reperes = Array.from({ length: NOMBRE_DE_BONDS + 1 }, (_, rang) => this.repereHtml(rang));
    return html`<div class="multiplicationBatonBarre">${parts}</div>${reperes}<span class="multiplicationBatonPion" id="multiplicationBatonPionMobile"></span>`;
  },
  /** Un repère : sa carte (dos « ? », face : le multiple) et son « × n ».
   *  @param {number} rang @returns {MorceauHtml} */
  repereHtml(rang) {
    return html`<span class="multiplicationBatonRepere" style="left: ${this.placeDuRepere(rang)}">
      <button type="button" class="multiplicationBatonCarte" data-rang="${rang}" aria-label="Carte du repère ${rang}">
        <span class="multiplicationBatonFaces"><span class="multiplicationBatonFace multiplicationBatonVerso">?</span><span class="multiplicationBatonFace multiplicationBatonAvant"></span></span>
      </button><span class="multiplicationBatonFois">× ${rang}</span></span>`;
  },
  /** La place horizontale d'un repère (les repères et le pion partagent ce calcul : le pion tombe juste dessus).
   *  @param {number} rang */
  placeDuRepere(rang) {
    return `calc(2rem + (100% - 4rem) * ${rang} / ${NOMBRE_DE_BONDS})`;
  },

  /** Branche le choix de la table, les cartes, les commandes de la ligne d'options, la capsule et les flèches.
   *  @param {HTMLElement} fenetre */
  brancher(fenetre) {
    const corps = /** @type {HTMLElement} */ (this.corps);
    corps
      .querySelectorAll("[data-table]")
      .forEach(bouton => (bouton.onclick = () => this.choisirTable(+(/** @type {string} */ (bouton.dataset.table)))));
    corps
      .querySelectorAll(".multiplicationBatonCarte")
      .forEach(carte => (carte.onclick = () => this.retourner(+(/** @type {string} */ (carte.dataset.rang)))));
    elementExige("#multiplicationBatonBoutonMontrer", corps).onclick = () => this.toutMontrer(true);
    elementExige("#multiplicationBatonBoutonCacher", corps).onclick = () => this.toutMontrer(false);
    elementExige("#multiplicationBatonBoutonHasard", corps).onclick = () => this.designerAuHasard();
    elementExige("#multiplicationBatonBoutonAvancer", fenetre).onclick = () => this.avancer(1);
    elementExige("#multiplicationBatonBoutonReculer", fenetre).onclick = () => this.avancer(-1);
    fenetre.onkeydown = evenement => {
      if (!this.actif || /** @type {HTMLElement} */ (evenement.target).matches("input,textarea,select")) return;
      const pas = /** @type {Record<string, number>} */ ({ ArrowRight: 1, ArrowLeft: -1 })[evenement.key];
      if (!pas) return;
      evenement.preventDefault();
      this.avancer(pas);
    };
  },

  /** Écrit les multiples sur les cartes, retourne celles qui sont montrées, place le pion et l'égalité. */
  dessiner() {
    const corps = /** @type {HTMLElement} */ (this.corps);
    for (const carte of corps.querySelectorAll(".multiplicationBatonCarte")) {
      const rang = +(/** @type {string} */ (carte.dataset.rang));
      elementExige(".multiplicationBatonAvant", carte).textContent = String(rang * this.table);
      carte.classList.toggle("montree", this.montres.has(rang));
      carte.classList.toggle("designee", this.designe === rang);
    }
    elementExige("#multiplicationBatonPionMobile", this.corps).style.left = this.placeDuRepere(this.position);
    corps.querySelectorAll("[data-table]").forEach(bouton => {
      bouton.classList.toggle("on", +(/** @type {string} */ (bouton.dataset.table)) === this.table);
    });
    this.ecrireEgalite();
  },
  /** L'égalité du repère désigné ou du repère où est le pion ; son résultat reste caché tant que la carte ne l'est pas. */
  ecrireEgalite() {
    const egalite = /** @type {ElementDePage} */ ($("#multiplicationBatonEgaliteTexte", this.corps)),
      rang = this.designe ?? this.position;
    if (rang === 0 && this.designe === null) {
      egalite.innerHTML = html`&nbsp;`; // pion au départ : rien à écrire, la place reste réservée
      return;
    }
    const cache = this.montres.has(rang) ? "" : " cache";
    egalite.innerHTML = html`${this.table} × ${rang} = <span class="multiplicationBatonResultat${cache}">${this.table * rang}</span>`;
  },

  /** Change de table : toutes les cartes se recachent et le pion revient au départ ; la table est gardée.
   *  @param {number} table */
  choisirTable(table) {
    this.table = table;
    this.montres = new Set([0]);
    this.position = 0;
    this.designe = null;
    /** @type {ReglagesDuBaton} */ (this.reglages).ecrire({ table });
    this.dessiner();
  },
  /** Retourne une carte (montrée ou cachée) ; le repère 0 reste toujours visible.
   *  @param {number} rang */
  retourner(rang) {
    if (rang === 0) return;
    if (this.montres.has(rang)) this.montres.delete(rang);
    else this.montres.add(rang);
    this.dessiner();
  },
  /** Montre ou cache toutes les cartes.
   *  @param {boolean} montrer */
  toutMontrer(montrer) {
    this.montres = new Set(montrer ? Array.from({ length: NOMBRE_DE_BONDS + 1 }, (_, rang) => rang) : [0]);
    this.dessiner();
  },
  /** Le dé : désigne un repère caché (n'importe lequel si tout est montré) ; la classe dit le multiple. */
  designerAuHasard() {
    const tous = Array.from({ length: NOMBRE_DE_BONDS }, (_, rang) => rang + 1),
      caches = tous.filter(rang => !this.montres.has(rang)),
      candidats = caches.length ? caches : tous;
    this.designe = candidats[Math.floor(Math.random() * candidats.length)];
    this.dessiner();
  },

  /** Fait faire au pion un bond en avant (pas = 1) ou en arrière (pas = −1) ; en avant, la carte où il arrive se retourne.
   *  @param {number} pas */
  avancer(pas) {
    const arrivee = this.position + pas;
    if (arrivee < 0 || arrivee > NOMBRE_DE_BONDS) return;
    const pion = /** @type {ElementDePage} */ ($("#multiplicationBatonPionMobile", this.corps)),
      departX = pion.getBoundingClientRect().left;
    this.position = arrivee;
    this.designe = null;
    if (pas > 0) this.montres.add(arrivee);
    this.dessiner();
    this.sauter(pion, departX - pion.getBoundingClientRect().left);
  },
  /** L'animation du bond : un arc de l'ancienne place (écart en pixels) à la nouvelle, puis le pion se tasse en se posant.
   *  @param {HTMLElement} pion
   *  @param {number} ecart */
  sauter(pion, ecart) {
    if (!ecart) return;
    const arc = Physique.arc(pion, ecart, 0, 0, 0, { hauteur: HAUTEUR_DU_BOND, duree: 420 });
    if (arc) arc.onfinish = () => Physique.souder(pion, { largeur: 0.25, hauteur: -0.25, duree: 320 });
  },
};

export { BatonDesNombres };

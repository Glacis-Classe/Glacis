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
import { $, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";

/** Le nombre de bonds sur le bâton (de × 1 à × 10). */
const NOMBRE_DE_BONDS = 10;
/** Les tables qu'on peut travailler sur le bâton. */
const TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Les deux couleurs, en alternance, des parts du bâton (palette des icônes illustrées). */
const COULEURS_DES_PARTS = ["#f6902c", "#fbc531"];
/** La hauteur du bond du pion, en pixels. */
const HAUTEUR_DU_BOND = 40;

/** Le bâton des nombres : la table, les cartes retournées, la place du pion. */
const BatonDesNombres = {
  /** La table travaillée (de 2 à 10). */
  table: 3,
  /** Les repères dont la carte est retournée (le 0 est toujours visible). */
  montres: new Set([0]),
  /** Le repère où se trouve le pion (de 0 à 10). */
  position: 0,
  /** Le repère désigné par le dé (sinon null). */
  designe: null,
  /** Vrai tant que le mode est affiché : les flèches du clavier ne servent qu'alors. */
  actif: false,
  /** Le corps de la fenêtre et les réglages gardés (lire, ecrire) que la Table de multiplication prête. */
  corps: null,
  reglages: null,
  /** Réglages de départ de ce mode. */
  defauts: { table: 3 },

  /** Affiche le mode dans le corps de la fenêtre : options, bâton, égalité, capsule et touches.
   *  @param {HTMLElement} corps @param {HTMLElement} fenetre
   *  @param {{lire: () => object, ecrire: (partie: object) => void}} reglages */
  monter(corps, fenetre, reglages) {
    this.corps = corps;
    this.reglages = reglages;
    this.actif = true;
    this.table = reglages.lire().table;
    this.montres = new Set([0]);
    this.position = 0;
    this.designe = null;
    corps.innerHTML = html`<div class="multiplicationEnsemble mbMode">
      <div class="tmBar mbOptions"><span class="small">Table de :</span>${TABLES.map(
        table =>
          html`<button type="button" class="tmChip${table === this.table ? " on" : ""}" data-table="${table}" aria-label="Table de ${table}">${table}</button>`
      )}
        <span class="mbDroite">
          <button type="button" class="btnIc" id="mbMontrer" title="Tout montrer" aria-label="Tout montrer">${html.brut(svg("oeil"))}</button>
          <button type="button" class="btnIc" id="mbCacher" title="Tout cacher" aria-label="Tout cacher">${html.brut(svg("cache"))}</button>
          <button type="button" class="btnIc" id="mbHasard" title="Un repère au hasard, à trouver" aria-label="Un repère au hasard">${html.brut(svg("de"))}</button>
        </span></div>
      <div class="mbScene"><div class="mbBaton" id="mbBaton" style="--mbPartA:${COULEURS_DES_PARTS[0]};--mbPartB:${COULEURS_DES_PARTS[1]}">${this.batonHtml()}</div><p class="mbEgalite"
        id="mbEgalite"></p></div></div>`;
    Panneaux.capsule(
      fenetre,
      html`<button type="button" class="btnIc" id="mbReculer" title="Reculer d'un bond (flèche gauche)" aria-label="Reculer d'un bond">${html.brut(svg("precedent"))}</button>
       <button type="button" class="btn actionPrincipale" id="mbAvancer" title="Avancer d'un bond (flèche droite)">Avancer${html.brut(svg("suivant", "iconeSvg iconeDansTexte"))}</button>`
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
      { sur: ".mbOptions", texte: "La table à travailler : ses multiples sont cachés sous les cartes." },
      { sur: ".mbBaton", texte: "Un clic sur une carte la retourne et montre le multiple." },
      { sur: "#mbHasard", texte: "Désigne au hasard un repère à trouver." },
      { sur: "#mbAvancer", texte: "Le pion avance d'un bond et retourne la carte où il arrive (flèche droite)." },
    ];
  },

  /** Le bâton : dix parts, onze repères avec leur carte et leur « × n », et le pion. */
  batonHtml() {
    const parts = Array.from({ length: NOMBRE_DE_BONDS }, () => html`<span class="mbPart"></span>`);
    const reperes = Array.from({ length: NOMBRE_DE_BONDS + 1 }, (_, rang) => this.repereHtml(rang));
    return html`<div class="mbBarre">${parts}</div>${reperes}<span class="mbPion" id="mbPion"></span>`;
  },
  /** Un repère : sa carte (dos « ? », face : le multiple) et son « × n ». */
  repereHtml(rang) {
    return html`<span class="mbRepere" style="left: ${this.placeDuRepere(rang)}">
      <button type="button" class="mbCarte" data-rang="${rang}" aria-label="Carte du repère ${rang}">
        <span class="mbFaces"><span class="mbFace mbDos">?</span><span class="mbFace mbAvant"></span></span>
      </button><span class="mbFois">× ${rang}</span></span>`;
  },
  /** La place horizontale d'un repère (les repères et le pion partagent ce calcul : le pion tombe juste dessus). */
  placeDuRepere(rang) {
    return `calc(2rem + (100% - 4rem) * ${rang} / ${NOMBRE_DE_BONDS})`;
  },

  /** Branche le choix de la table, les cartes, les commandes de la ligne d'options, la capsule et les flèches. */
  brancher(fenetre) {
    const corps = this.corps;
    corps
      .querySelectorAll("[data-table]")
      .forEach(bouton => (bouton.onclick = () => this.choisirTable(+bouton.dataset.table)));
    corps.querySelectorAll(".mbCarte").forEach(carte => (carte.onclick = () => this.retourner(+carte.dataset.rang)));
    $("#mbMontrer", corps).onclick = () => this.toutMontrer(true);
    $("#mbCacher", corps).onclick = () => this.toutMontrer(false);
    $("#mbHasard", corps).onclick = () => this.designerAuHasard();
    $("#mbAvancer", fenetre).onclick = () => this.avancer(1);
    $("#mbReculer", fenetre).onclick = () => this.avancer(-1);
    fenetre.onkeydown = evenement => {
      if (!this.actif || evenement.target.matches("input,textarea,select")) return;
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[evenement.key];
      if (!pas) return;
      evenement.preventDefault();
      this.avancer(pas);
    };
  },

  /** Écrit les multiples sur les cartes, retourne celles qui sont montrées, place le pion et l'égalité. */
  dessiner() {
    for (const carte of this.corps.querySelectorAll(".mbCarte")) {
      const rang = +carte.dataset.rang;
      $(".mbAvant", carte).textContent = String(rang * this.table);
      carte.classList.toggle("montree", this.montres.has(rang));
      carte.classList.toggle("designee", this.designe === rang);
    }
    $("#mbPion", this.corps).style.left = this.placeDuRepere(this.position);
    this.corps.querySelectorAll("[data-table]").forEach(bouton => {
      bouton.classList.toggle("on", +bouton.dataset.table === this.table);
    });
    this.ecrireEgalite();
  },
  /** L'égalité du repère désigné ou du repère où est le pion ; son résultat reste caché tant que la carte ne l'est pas. */
  ecrireEgalite() {
    const egalite = $("#mbEgalite", this.corps),
      rang = this.designe ?? this.position;
    if (rang === 0 && this.designe === null) {
      egalite.innerHTML = html.brut("&nbsp;"); // pion au départ : rien à écrire, la place reste réservée
      return;
    }
    const cache = this.montres.has(rang) ? "" : " cache";
    egalite.innerHTML = html`${this.table} × ${rang} = <span class="mbResultat${cache}">${this.table * rang}</span>`;
  },

  /** Change de table : toutes les cartes se recachent et le pion revient au départ ; la table est gardée. */
  choisirTable(table) {
    this.table = table;
    this.montres = new Set([0]);
    this.position = 0;
    this.designe = null;
    this.reglages.ecrire({ table });
    this.dessiner();
  },
  /** Retourne une carte (montrée ou cachée) ; le repère 0 reste toujours visible. */
  retourner(rang) {
    if (rang === 0) return;
    if (this.montres.has(rang)) this.montres.delete(rang);
    else this.montres.add(rang);
    this.dessiner();
  },
  /** Montre ou cache toutes les cartes. */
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

  /** Fait faire au pion un bond en avant (pas = 1) ou en arrière (pas = −1) ; en avant, la carte où il arrive se retourne. */
  avancer(pas) {
    const arrivee = this.position + pas;
    if (arrivee < 0 || arrivee > NOMBRE_DE_BONDS) return;
    const pion = $("#mbPion", this.corps),
      departX = pion.getBoundingClientRect().left;
    this.position = arrivee;
    this.designe = null;
    if (pas > 0) this.montres.add(arrivee);
    this.dessiner();
    this.sauter(pion, departX - pion.getBoundingClientRect().left);
  },
  /** L'animation du bond : un arc de l'ancienne place (écart en pixels) à la nouvelle, puis le pion se tasse en se posant. */
  sauter(pion, ecart) {
    if (!ecart) return;
    const arc = Physique.arc(pion, ecart, 0, 0, 0, { hauteur: HAUTEUR_DU_BOND, duree: 420 });
    if (arc) arc.onfinish = () => Physique.souder(pion, { largeur: 0.25, hauteur: -0.25, duree: 320 });
  },
};

export { BatonDesNombres };

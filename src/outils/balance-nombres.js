/* Balance des nombres : un fléau qui oscille, des poids de 1 à 10 à accrocher.
   Couche : fonctions (outils/).
   Données : ses réglages sont gardés dans la section « manipuler » des préférences, par Manipuler.regler.
   Accroches : s'inscrit à Manipuler (declarerOutil « balance ») ; mouvements de coeur/physique.js et de
     coeur/animations.js.
   Pourquoi ainsi (demandes et décisions d'origine) :
   OUTIL « BALANCE DES NOMBRES » (17 novembre 2026) : une balance de maths avec les poids des chiffres
   (un poids sur 3 et un sur 5 équivaut à un poids sur 8 de l'autre côté), aux effets visuels fluides et non abrupts
   (mouvements naturels des poids et du balancier).
   · Le fléau a 10 crochets de chaque côté ; un poids accroché au crochet n vaut n. On glisse un poids depuis la réserve
     (en bas à gauche) jusqu'à un crochet ; on le décroche en le faisant glisser ailleurs ; un clic sur un numéro du fléau
     y accroche un poids. 6 poids au plus par crochet.
   · Mouvement : le fléau est un ressort amorti qui cherche son angle d'équilibre (proportionnel à l'écart des deux
     côtés, borné à 15°) : il dépasse, revient, oscille de moins en moins. Chaque pile de poids est un pendule amorti,
     poussé par les mouvements du fléau et par l'élan du poids qu'on accroche. Ressorts et boucle d'images : module commun
     coeur/physique.js (Physique.oscillateur, Physique.animer ; la balance est elle-même la simulation : avant, pas,
     dessiner, repos, figer, vivant) ; la boucle s'arrête dès que tout est immobile ; rien ne bouge en mode léger
     (Mouv.reduit) : le fléau prend tout de suite sa place. Un crochet plein (6 poids) se secoue (Physique.secouer).
   · « Caler » pose deux cales sous le fléau : il reste horizontal (on prévoit, puis on lâche pour vérifier).
   · « Écrire l'égalité » : 3 + 5 = 8 au-dessus de la balance (=, < ou >), les termes dans l'ordre où les poids ont été
     accrochés ; un côté vide vaut 0.
   État : prefs.manipuler.balance = {gauche:[n…], droite:[n…], cale, voir} (crochets des poids, dans l'ordre d'accrochage). */
import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";

/** Les réglages de la Balance des nombres : les crochets des poids de chaque côté (dans l'ordre d'accrochage), les
 *  cales, l'égalité écrite ou non. @typedef {{gauche: number[], droite: number[], cale: boolean, voir: boolean}}
 *    ReglagesBalanceNombres */
/** Un ressort amorti de la boucle commune. @typedef {ReturnType<typeof Physique.oscillateur>} RessortDeBalance */

/** Les couleurs des poids de la balance (métal, puis dégradé bleu). */
const COULEURS_BALANCE = Object.freeze({
  acier: "#5d6673",
  contourDuPoids: "#3b434e",
  reflet: "#fff",
  metalMoyen: "#9aa4b1",
  metalClair: "#d9dee5",
  metalSombre: "#7d8794",
  bleuHaut: "#4f7fc4",
  bleuBas: "#2d5a99",
});

/** Mesures de la balance (dessin de 1000 × 640) : pivot (px, py), écart entre crochets (pas), demi-longueur du
 *  fléau (demi), angle maximal (amax), ressorts du fléau (k, zeta) et des piles (pend, zp), fil et hauteur d'un
 *  poids, poids au plus par crochet (max). */
const MESURES_BALANCE = {
  pivotX: 500,
  pivotY: 200,
  pas: 40,
  demi: 440,
  amax: 0.26,
  k: 5,
  zeta: 0.3,
  pend: 6.5,
  amortissementPendule: 0.18,
  fil: 18,
  haut: 46,
  max: 6,
};
/** le signe qui compare deux sommes : =, < ou >
 *  @param {number} gauche
 *  @param {number} droite */
const signeEntre = (gauche, droite) => {
  if (gauche === droite) return "=";
  return gauche < droite ? "<" : ">";
};
/** La balance des nombres (outil de manipulation, dans Manipuler) : deux plateaux où l'on dépose des nombres. */
const BalanceNb = {
  /** Le fléau : un ressort amorti dont la position est son angle (radians).
   *  @type {?RessortDeBalance} */
  fleau: null,
  /** Les piles de poids : un pendule amorti par crochet occupé, rangés par numéro de crochet.
   *  @type {Map<number, RessortDeBalance>} */
  piles: new Map(),
  /** Le dessin de la balance (sinon null).
   *  @type {?Element} */
  svg: null,
  /** Vrai tant que la fenêtre reste ouverte : le fléau garde son mouvement d'un rendu à l'autre. */
  dejaOuverte: false,
  /* angle du fléau (radians, positif : penche à droite) */
  get angleFleau() {
    return this.fleau ? this.fleau.x : 0;
  },
  /** Les réglages de la balance.
   *  @returns {ReglagesBalanceNombres} */
  lireReglages() {
    return Manipuler.lireReglages().balance;
  },
  /** @param {(reglages: ReglagesBalanceNombres) => unknown} modification */
  regler(modification) {
    Manipuler.regler((/** @type {{balance: ReglagesBalanceNombres}} */ reglages) => modification(reglages.balance));
  },
  /** La somme des poids de chaque côté : [gauche, droite].
   *  @param {ReglagesBalanceNombres} [etat]
   *  @returns {[number, number]}
   */
  sommes(etat) {
    if (etat === undefined) etat = this.lireReglages();
    const somme = (/** @type {number[]} */ liste) => liste.reduce((total, nombre) => total + nombre, 0);
    return [somme(etat.gauche), somme(etat.droite)];
  },
  /** L'angle d'équilibre du fléau : 0 s'il est calé, sinon il penche du côté le plus lourd. */
  cible() {
    const etat = this.lireReglages(),
      [gauche, droite] = this.sommes(etat);
    return etat.cale ? 0 : MESURES_BALANCE.amax * Math.tanh((droite - gauche) / 5);
  },
  /* un poids : anneau, corps arrondi, reflet ; (0, 0) = haut de l'anneau */
  dessinPoids() {
    const { acier, contourDuPoids: bord, reflet } = COULEURS_BALANCE;
    return html`<circle cx="0" cy="5" r="4.6" fill="none" stroke="${acier}" stroke-width="2.6"/><rect x="-15" y="9.5" width="30" height="31" rx="7" fill="url(#balancePoidsMetal)" stroke="${bord}"
      stroke-width="1.6"/>
    <rect x="-10" y="13" width="5" height="22" rx="2.5" fill="${reflet}" opacity=".35"/><circle cx="0" cy="42.5" r="2.6" fill="none" stroke="${acier}" stroke-width="2"/>`;
  },
  /** une cale sous un bout du fléau (côté -1 : à gauche, 1 : à droite)
   *  @param {number} cote */
  dessinCale(cote) {
    const bout = MESURES_BALANCE.pivotX + cote * 455,
      basY = MESURES_BALANCE.pivotY + 15;
    return html`<path d="M${bout - 16} 588 L${bout + 16} 588 L${bout + 7} ${basY} L${bout - 7} ${basY} Z"/>`;
  },
  /* le pied de la balance, du pivot jusqu'au socle */
  traceDuPied() {
    const { pivotX, pivotY } = MESURES_BALANCE;
    return `M${pivotX - 12} ${pivotY} L${pivotX + 12} ${pivotY} L${pivotX + 16} 572 L${pivotX - 16} 572 Z`;
  },
  /* l'aiguille, en losange au-dessus du pivot */
  traceDeLAiguille() {
    const { pivotX, pivotY } = MESURES_BALANCE;
    return `M${pivotX} ${pivotY - 14} L${pivotX - 4} ${pivotY - 70} L${pivotX} ${pivotY - 84} L${pivotX + 4} ${pivotY - 70} Z`;
  },
  /** Dessine toute la balance dans « conteneur », puis relance la simulation.
   *  @param {HTMLElement} conteneur */
  rendre(conteneur) {
    const etat = this.lireReglages(),
      numero = (/** @type {number} */ n) =>
        html`<g class="balanceCrochet" data-balance-crochet="${n}"><circle cx="${n * MESURES_BALANCE.pas}" cy="0" r="17" fill="transparent"/><text x="${n * MESURES_BALANCE.pas}" y="7"
          text-anchor="middle">${Math.abs(n)}</text></g>`;
    const { metalMoyen, metalClair, metalSombre, bleuHaut, bleuBas } = COULEURS_BALANCE;
    conteneur.innerHTML = html`<div class="balancePoidsZone" data-tour="manipuler.balance">
      <div class="balanceEgalite${etat.voir ? "" : " cache"}" aria-live="polite">${etat.voir ? this.egalite() : ""}</div>
      <svg class="balancePoidsDessin" viewBox="0 0 1000 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Balance des nombres">
        <defs><linearGradient id="balancePoidsMetal" x1="0" x2="1"><stop offset="0" stop-color="${metalMoyen}"/><stop offset=".45" stop-color="${metalClair}"/><stop offset="1"
          stop-color="${metalSombre}"/></linearGradient>
          <linearGradient id="balancePoidsBois" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bleuHaut}"/><stop offset="1" stop-color="${bleuBas}"/></linearGradient></defs>
        <g class="balancePoidsCales">${[-1, 1].map(cote => this.dessinCale(cote))}</g>
        <path class="balancePoidsPied" d="${this.traceDuPied()}"/>
        <rect class="balancePoidsSocle" x="${MESURES_BALANCE.pivotX - 150}" y="566" width="300" height="26" rx="13"/>
        <path class="balancePoidsCadran" d="M${MESURES_BALANCE.pivotX - 70} ${MESURES_BALANCE.pivotY - 58} A 90 90 0 0 1 ${MESURES_BALANCE.pivotX + 70} ${MESURES_BALANCE.pivotY - 58}"/><path
          class="balancePoidsRepere" d="M${MESURES_BALANCE.pivotX} ${MESURES_BALANCE.pivotY - 92}v12"/>
        <g class="balancePoidsFleau">
          <path class="balancePoidsAiguille" d="${this.traceDeLAiguille()}"/>
          <rect class="balancePoidsBarre" x="${MESURES_BALANCE.pivotX - MESURES_BALANCE.demi}" y="${MESURES_BALANCE.pivotY - 15}" width="${2 * MESURES_BALANCE.demi}" height="30" rx="15"/>
          <g transform="translate(${MESURES_BALANCE.pivotX} ${MESURES_BALANCE.pivotY})">${Array.from({ length: 10 }, (_, i) => [numero(-(i + 1)), numero(i + 1)])}
            ${Array.from({ length: 10 }, (_, i) => [-1, 1].map(cote => html`<path class="balancePoidsCrochet" d="M${cote * (i + 1) * MESURES_BALANCE.pas} 15v6"/>`))}</g>
          <circle class="balancePoidsPivotCercle" cx="${MESURES_BALANCE.pivotX}" cy="${MESURES_BALANCE.pivotY}" r="13"/><circle cx="${MESURES_BALANCE.pivotX}" cy="${MESURES_BALANCE.pivotY}"
            r="4" class="balancePoidsBoulon"/>
        </g>
        <g class="balancePoidsPiles"></g>
        <g class="balancePoidsReserve" role="button" aria-label="Réserve de poids : en faire glisser un jusqu'à un crochet"><rect x="40" y="560" width="170" height="66" rx="16"
          class="balancePoidsReserveFond"/>
          ${[0, 1, 2].map(i => html`<g transform="translate(${80 + i * 45} 572)">${this.dessinPoids()}</g>`)}<text x="125" y="636" text-anchor="middle" class="balancePoidsReserveNom">Poids</text></g>
      </svg></div>`;
    this.svg = $(".balancePoidsDessin", conteneur);
    /* à l'ouverture (et à la réouverture) : fléau et poids immobiles, déjà à leur place */
    if (!this.fleau || !this.dejaOuverte) {
      this.fleau = Physique.oscillateur({ k: MESURES_BALANCE.k, zeta: MESURES_BALANCE.zeta, x: this.cible() });
      this.piles.clear();
      this.dejaOuverte = true;
    }
    this.rendrePiles();
    this.dessiner();
    this.brancher();
    this.boucle();
  },
  quitter() {
    Physique.arreter(this);
    this.dejaOuverte = false;
  },
  /* après ↶ ou « Tout enlever » : la balance repart de là où elle est */
  reprendre() {
    if (this.svg?.isConnected) {
      this.majEgalite();
      this.rendrePiles();
      this.dessiner();
      this.boucle();
    }
  },
  /* les piles : une par crochet occupé (côté g : -1, d : +1), autant de poids que d'accrochages */
  comptes() {
    const etat = this.lireReglages(),
      effectifs = new Map();
    etat.gauche.forEach(nombre => effectifs.set(-nombre, (effectifs.get(-nombre) || 0) + 1));
    etat.droite.forEach(nombre => effectifs.set(nombre, (effectifs.get(nombre) || 0) + 1));
    return effectifs;
  },
  /** Refait les piles de poids : une par crochet occupé, avec autant de poids que d'accrochages. */
  rendrePiles() {
    const groupe = $(".balancePoidsPiles", /** @type {Element} */ (this.svg));
    if (!groupe) return;
    const effectifs = this.comptes();
    for (const k of [...this.piles.keys()]) if (!effectifs.has(k)) this.piles.delete(k);
    groupe.innerHTML = html`${[...effectifs].map(([poids, effectif]) => {
      if (!this.piles.has(poids)) this.piles.set(poids, this.pendule());
      return html`<g class="balancePoidsPile" data-valeur-poids="${poids}"><path class="balancePoidsCorde"/>${Array.from(
        { length: effectif },
        (_, j) => html`<g class="balancePoidsMasse" data-valeur-poids="${poids}"
        data-rang-poids="${j}">${this.dessinPoids()}</g>`
      )}</g>`;
    })}`;
  },
  /* une pile de poids : pendule amorti, au repos à la verticale */
  pendule() {
    return Physique.oscillateur({ k: MESURES_BALANCE.pend, zeta: MESURES_BALANCE.amortissementPendule });
  },
  /** point d'accroche du crochet k (−10 … 10), pour un angle du fléau (par défaut celui du moment)
   *  @param {number} k
   *  @param {number} [angle]
   *  @returns {[number, number]}
   */
  crochet(k, angle) {
    if (angle === undefined) angle = this.angleFleau;
    const x = k * MESURES_BALANCE.pas,
      y = 21,
      cosinus = Math.cos(angle),
      sinus = Math.sin(angle);
    return [MESURES_BALANCE.pivotX + x * cosinus - y * sinus, MESURES_BALANCE.pivotY + x * sinus + y * cosinus];
  },
  /** Place le fléau et les piles de poids d'après la simulation (angles des pendules et du fléau). */
  dessiner() {
    if (!this.svg?.isConnected) return;
    elementExige(".balancePoidsFleau", this.svg).setAttribute(
      "transform",
      `rotate(${(this.angleFleau * 180) / Math.PI} ${MESURES_BALANCE.pivotX} ${MESURES_BALANCE.pivotY})`
    );
    /** @type {NodeListOf<SVGElement>} */ (this.svg.querySelectorAll(".balancePoidsPile")).forEach(pileSvg => {
      const k = Number(pileSvg.dataset.valeurPoids),
        pendule = this.piles.get(k) || { x: 0 },
        [crochetX, crochetY] = this.crochet(k),
        dx = Math.sin(pendule.x),
        dy = Math.cos(pendule.x),
        deg = (-pendule.x * 180) / Math.PI;
      /** @type {Element} */ (pileSvg.querySelector(".balancePoidsCorde")).setAttribute(
        "d",
        `M${crochetX} ${crochetY} L${crochetX + dx * MESURES_BALANCE.fil} ${crochetY + dy * MESURES_BALANCE.fil}`
      );
      /** @type {NodeListOf<SVGElement>} */ (pileSvg.querySelectorAll(".balancePoidsMasse")).forEach(element => {
        const distance = MESURES_BALANCE.fil + Number(element.dataset.rangPoids) * MESURES_BALANCE.haut;
        element.setAttribute(
          "transform",
          `translate(${crochetX + dx * distance} ${crochetY + dy * distance}) rotate(${deg})`
        );
      });
    });
    this.svg.classList.toggle("balanceCale", !!this.lireReglages().cale);
  },
  /* fléau = ressort amorti vers son angle d'équilibre ; chaque pile = pendule amorti poussé par le fléau
     (simulation menée par la boucle commune, coeur/physique.js) */
  boucle() {
    if (this.fleau) Physique.animer(this);
  },
  avant() {
    if (this.fleau) this.fleau.cible = this.cible();
  },
  /** @param {number} duree */
  pas(duree) {
    if (!this.fleau) return;
    const acceleration = this.fleau.pas(duree);
    this.piles.forEach((pendule, crochet) => pendule.pas(duree, -acceleration * 0.55 * (1 + Math.abs(crochet) / 10)));
  },
  /** Vrai quand le fléau et toutes les piles de poids ne bougent plus : la boucle peut s'arrêter. */
  repos() {
    return (
      (this.fleau?.repos(4e-4, 3e-3) ?? true) && [...this.piles.values()].every(pendule => pendule.repos(2e-3, 6e-3))
    );
  },
  figer() {
    this.fleau?.figer();
    this.piles.forEach(pendule => pendule.figer());
  },
  vivant() {
    return !!this.svg?.isConnected;
  },
  /** coordonnées du tableau SVG d'un point de l'écran
   *  @param {number} x
   *  @param {number} y */
  versSvg(x, y) {
    return Physique.versSvg(this.svg, x, y);
  },
  echelle() {
    return (this.svg?.getBoundingClientRect().width || 1000) / 1000;
  },
  /** Le poids tel qu'on le tient en glissant : son dessin et sa taille à l'écran. */
  poidsHtml() {
    const e = this.echelle();
    return {
      html: html`<svg viewBox="-17 -2 34 48" style="width:100%;height:100%;overflow:visible">${this.dessinPoids()}</svg>`,
      w: 34 * e * 1.05,
      h: 48 * e * 1.05,
    };
  },
  /** Branche la réserve de poids (à glisser), les numéros des crochets (un clic) et les poids déjà accrochés (à
   *  reprendre). */
  brancher() {
    const poser = (/** @type {number} */ x, /** @type {number} */ y, /** @type {{vitesseX: number}} */ geste) =>
      this.poser(x, y, geste);
    const dessin = /** @type {Element} */ (this.svg);
    elementExige(".balancePoidsReserve", dessin).onpointerdown = evenement =>
      Manipuler.glisser(evenement, { ...this.poidsHtml(), poser });
    /** @type {NodeListOf<SVGElement>} */ (dessin.querySelectorAll(".balanceCrochet")).forEach(
      crochet => (crochet.onclick = () => this.accrocher(Number(crochet.dataset.balanceCrochet), 0))
    );
    elementExige(".balancePoidsPiles", dessin).onpointerdown = evenement => {
      const masse = /** @type {Element} */ (evenement.target).closest(".balancePoidsMasse");
      if (!masse) return;
      const k = Number(masse.dataset.valeurPoids);
      /* on prend un poids de la pile (le dernier accroché à ce crochet) ; lâché ailleurs, il est décroché */
      Manipuler.glisser(evenement, { ...this.poidsHtml(), depart: () => this.decrocher(k), poser });
    };
  },
  /** le crochet visé : le plus proche en largeur, si le poids est lâché sous le fléau (ou juste au-dessus)
   *  @param {number} x
   *  @param {number} y */
  viser(x, y) {
    const [svgX, svgY] = this.versSvg(x, y);
    /** @type {?{crochet: number, ecart: number}} */
    let meilleur = null;
    for (let n = 1; n <= 10; n++)
      for (const cote of [-1, 1]) {
        const [crochetX, crochetY] = this.crochet(cote * n),
          ecart = Math.abs(svgX - crochetX);
        if (
          ecart < MESURES_BALANCE.pas * 0.55 &&
          svgY > crochetY - 70 &&
          svgY < crochetY + MESURES_BALANCE.fil + MESURES_BALANCE.max * MESURES_BALANCE.haut + 40 &&
          (!meilleur || ecart < meilleur.ecart)
        )
          meilleur = { crochet: cote * n, ecart };
      }
    return meilleur?.crochet ?? null;
  },
  /** Dépose un poids lâché à l'écran en (x, y) : il s'accroche au crochet visé, sinon rien ne se passe.
   *  @param {number} x
   *  @param {number} y
   *  @param {{vitesseX: number}} [geste] la vitesse du geste au lâcher */
  poser(x, y, geste) {
    const k = this.viser(x, y);
    if (k == null) return false;
    return this.accrocher(k, geste?.vitesseX || 0);
  },
  /** Accroche un poids au crochet k (négatif : à gauche) avec la vitesse du geste ; refuse au-delà du maximum par
   *  crochet.
   * @param {number} k
   * @param {number} vitesseX
   */
  accrocher(k, vitesseX) {
    if ((this.comptes().get(k) || 0) >= MESURES_BALANCE.max) {
      const pile = this.svg?.querySelector(`.balancePoidsPile[data-valeur-poids="${k}"]`);
      Physique.secouer(/** @type {?Element} */ (pile), { amplitude: 12 });
      toast(`${MESURES_BALANCE.max} poids au plus sur un crochet.`, "warn");
      return false;
    }
    this.regler(etat => {
      (k < 0 ? etat.gauche : etat.droite).push(Math.abs(k));
    });
    const pendule = this.piles.get(k) || this.pendule();
    pendule.vitesse += Math.max(-2.2, Math.min(2.2, -vitesseX / 900));
    this.piles.set(k, pendule);
    this.majEgalite();
    this.rendrePiles();
    this.dessiner();
    /* le poids arrive : petite chute au bout de son fil */
    const arrive = [...(this.svg?.querySelectorAll(`.balancePoidsMasse[data-valeur-poids="${k}"]`) ?? [])].at(-1);
    if (arrive && !Mouv.reduit()) arrive.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 160 });
    this.boucle();
    Manipuler.acts("balance");
    return true;
  },
  /** Décroche le dernier poids accroché au crochet k.
   *  @param {number} k */
  decrocher(k) {
    this.regler(etat => {
      const liste = k < 0 ? etat.gauche : etat.droite,
        i = liste.lastIndexOf(Math.abs(k));
      if (i >= 0) liste.splice(i, 1);
    });
    this.majEgalite();
    this.rendrePiles();
    this.dessiner();
    this.boucle();
  },
  /** L'égalité écrite au-dessus de la balance : « 3 + 5 < 9 » (un côté vide vaut 0). */
  egalite() {
    const etat = this.lireReglages(),
      [gauche, droite] = this.sommes(etat),
      cote = (/** @type {number[]} */ liste) => (liste.length ? liste.join(" + ") : "0"),
      rel = signeEntre(gauche, droite);
    return html`<span class="balanceTexteCote">${cote(etat.gauche)}</span><span class="balancePoidsRelation${gauche === droite ? " signeEgal" : ""}">${rel}</span><span
      class="balanceTexteCote">${cote(etat.droite)}</span>`;
  },
  /** Montre ou cache l'égalité écrite, selon le réglage. */
  majEgalite() {
    const e = Manipuler.trouver("balance", ".balanceEgalite");
    if (!e) return;
    const visible = this.lireReglages().voir;
    e.classList.toggle("cache", !visible);
    e.innerHTML = visible ? html`${this.egalite()}` : html``;
  },
  /** Les deux commandes de la barre : caler le fléau, écrire l'égalité. */
  actions() {
    const etat = this.lireReglages();
    return [
      {
        id: "blCale",
        icone: etat.cale ? "deverrou" : "verrou",
        nom: etat.cale ? "Lâcher le fléau" : "Caler le fléau",
        title: etat.cale
          ? "Retirer les cales : la balance penche du côté le plus lourd"
          : "Poser des cales : le fléau reste horizontal (pour faire prévoir, puis vérifier)",
        on: etat.cale,
        /** Cale ou décale le fléau. */
        faire: () => {
          this.regler(reglages => (reglages.cale = !reglages.cale));
          this.dessiner();
          this.boucle();
          Manipuler.acts("balance");
        },
      },
      {
        id: "blVoir",
        icone: etat.voir ? "cache" : "oeil",
        nom: etat.voir ? "Cacher l'égalité" : "Écrire l'égalité",
        title: "Écrire les deux côtés : 3 + 5 = 8 (ou < et >)",
        on: etat.voir,
        /** Montre ou cache l'égalité. */
        faire: () => {
          this.regler(reglages => (reglages.voir = !reglages.voir));
          this.majEgalite();
          Manipuler.acts("balance");
        },
      },
    ];
  },
};

Manipuler.declarerOutil("balance", BalanceNb);

export { BalanceNb };

/* =====================================================================
   PHYSIQUE COMMUNE DES OUTILS À MANIPULER.
   Un seul endroit pour que tous les outils à glisser-déposer aient le même toucher : la Balance des nombres, les
   Boîtes de 10 et les Réglettes Cuisenaire (outils/reglettes.js) s'en servent ; les lots suivants (Balance à plateaux, Monnaie,
   Tableau de numération, Droite graduée, Tableau des nombres) s'en serviront.
   Règle pédagogique : un mouvement dit quelque chose de mathématique (le fléau penche = plus lourd ; la boîte se secoue
   = c'est refusé ; l'objet se cale = il est à sa place). Pas d'effet décoratif.
   · Physique.oscillateur({k, zeta, x, vitesse}) : un ressort amorti qui cherche sa cible (o.cible) ; k = raideur (rad/s),
     zeta = amortissement (0 : oscille sans fin ; 1 : revient sans dépasser). o.pas(d, f) avance de d secondes avec une
     force f en plus et renvoie l'accélération (pour pousser un autre oscillateur : les poids qui se balancent sous le
     fléau) ; o.repos(tx, tv) : presque immobile ; o.figer() : posé sur sa cible.
   · Physique.animer(sim) : une seule boucle d'images (requestAnimationFrame) pour toutes les simulations ouvertes, à pas
     fixe de 1/240 s, arrêtée dès que tout est immobile. sim = {avant() (une fois par image, avant les pas),
     pas(d), dessiner(), repos() → vrai si immobile, figer(), vivant() → faux si sa fenêtre est fermée}.
     En mode léger ou avec « réduire les animations » (Mouv.reduit) : rien ne bouge, l'état final est dessiné tout de suite.
     Physique.arreter(sim) ; Physique.anime(sim) → vrai tant qu'elle bouge.
   · Physique.courbe({k, zeta, x, vitesse, duree}) : les positions successives d'un oscillateur, pour écrire les images d'une
     animation (Web Animations) qui obéit au même ressort.
   · Gestes prêts à l'emploi (sans effet en mode léger ; renvoient l'animation ou null) :
     tomber(el, x, y, {vol}) : l'objet arrive du point (x, y) de l'écran, monte un peu au-dessus de sa place, y tombe,
       s'écrase un peu et se pose, avec un tout petit rebond (jeton des Boîtes de 10, pièces et billets, matériel) ; vol : il vient de loin (clic sur une pile), trajet plus long ;
     accueillir(el) : la place qui reçoit l'objet ondule (case d'une boîte) ;
     secouer(el, {amplitude, duree, axe}) : secousse de refus, amortie (boîte pleine, crochet plein) ;
     aimanter(el, dx, dy, {duree}) : l'objet part de (dx, dy) pixels de sa place et s'y cale en dépassant un peu.
     arc(el, x1, y1, x2, y2, {hauteur, duree}) : l'objet suit un arc (courbe de Bézier, sommet de 2 × hauteur
       au-dessus du milieu) de (x1, y1) à (x2, y2), en unités du dessin SVG (écrit avant dans la Droite graduée) ;
     copieSvg(g, {classe}) : une copie d'un groupe d'un dessin SVG, posée au-dessus de la page à sa place ; doubler(g,
       copie, lancer) : le vrai objet est caché pendant que la copie joue le geste (tomber, aimanter, arc…), puis
       réapparaît (écrits avant dans la Numération) ;
     versSvg(svg, x, y) : les coordonnées du dessin d'un point de l'écran (écrit avant dans la Balance, la Balance des nombres et la Droite).
     rejoindre(el, {dx, dy, sx, sy}, {depuis, retard}) : un élément rejoint sa place au ressort (ou la quitte :
       depuis), avec un petit saut et un léger dépassement ; c'est le geste des « 10 font 1 » et « 1 font 10 » (Tableau
       de numération, outil Tableau de numération, Monnaie) ;
     souder(el, {largeur, hauteur}) : l'objet qui vient d'être formé se tasse puis se détend (un paquet de dix, un nombre posé sur un sommet, le triangle qui atterrit) ;
     mener({k, zeta, dessiner, fin}) : un nombre qui va de 0 à 1 comme un ressort amorti, pour un dessin qu'on trace
       image par image (le triangle qui roule ou se retourne) ; dessiner(x) à chaque image, fin() une fois posé.
     secouer et aimanter s'ajoutent à la transformation de l'élément (composite « add ») : ils marchent sur un objet déjà
     tourné ou déplacé par une transformation CSS. Dans un dessin SVG, viser un groupe sans attribut transform
     (l'envelopper au besoin) ; les pixels y sont des unités du dessin.
   =====================================================================
   Couche : socle (coeur/). Emploie les animations ; employé par les outils à glisser-déposer.
   Données : aucune.
   Accroches : aucune. */
import { Mouv } from "./animations.js";
import { JournalErreurs } from "./journal-erreurs.js";
import { html } from "./page.js";

/** Une simulation que la boucle commune fait avancer : avant (une fois par image), pas (un petit pas de temps), dessiner,
 *  repos (vrai si immobile), figer, vivant (faux si sa fenêtre est fermée). Seul pas est obligatoire.
 *  @typedef {{avant?: () => void, pas: (duree: number) => unknown, dessiner?: () => void, repos?: () => boolean,
 *    figer?: () => void, vivant?: () => boolean}} Simulation */

/** La copie d'un groupe d'un dessin, posée au-dessus de la page, et la place du groupe d'origine à l'écran.
 *  @typedef {{element: HTMLElement, rectangle: DOMRect}} CopieVolante */

/** Les mouvements des objets à glisser-déposer (élan, rebond, chute, aimantation). */
const Physique = {
  H: 1 / 240, // pas fixe de la simulation (s)
  DT_MAX: 0.05, // une image en retard (onglet caché, PC lent) ne fait pas sauter la simulation
  reduit() {
    return typeof Mouv !== "undefined" && Mouv.reduit();
  },
  /* ---------- ressort amorti ---------- */
  /** @param {{k?: number, zeta?: number, x?: number, vitesse?: number}} [reglages] */
  oscillateur({ k = 5, zeta = 0.3, x = 0, vitesse = 0 } = {}) {
    return {
      k,
      zeta,
      x,
      vitesse,
      cible: 0,
      /** Avance la simulation d'un petit pas de temps. @param {number} duree @param {number} [force] */
      pas(duree, force = 0) {
        const acceleration = -this.k * this.k * (this.x - this.cible) - 2 * this.zeta * this.k * this.vitesse + force;
        this.vitesse += acceleration * duree;
        this.x += this.vitesse * duree;
        return acceleration;
      },
      /** Vrai quand le ressort est presque immobile. @param {number} seuilPosition @param {number} seuilVitesse */
      repos(seuilPosition, seuilVitesse) {
        return Math.abs(this.x - this.cible) < seuilPosition && Math.abs(this.vitesse) < seuilVitesse;
      },
      figer() {
        this.x = this.cible;
        this.vitesse = 0;
      },
    };
  },
  /** Calcule d'avance les positions d'un ressort (pour une animation).
   *  @param {{k: number, zeta: number, x?: number, vitesse?: number, duree: number, n?: number}} reglages */
  courbe({ k, zeta, x = 0, vitesse = 0, duree, n = Math.max(8, Math.round(duree / 16)) }) {
    const ressort = this.oscillateur({ k, zeta, x, vitesse }),
      pasTemps = duree / 1000 / n,
      pts = [ressort.x];
    for (let i = 1; i <= n; i++) {
      let resteTemps = pasTemps;
      while (resteTemps > 1e-9) {
        const petitPas = Math.min(this.H, resteTemps);
        resteTemps -= petitPas;
        ressort.pas(petitPas);
      }
      pts.push(ressort.x);
    }
    pts[n] = ressort.cible;
    return pts;
  },
  /* ---------- boucle commune ---------- */
  _sims: new Set(),
  _raf: 0,
  _t0: 0,
  /** Vrai tant que la simulation bouge. @param {Simulation} sim */
  anime(sim) {
    return this._sims.has(sim);
  },
  /** Ajoute une simulation à celles qui tournent. @param {?Simulation} sim */
  animer(sim) {
    if (!sim) return false;
    if (this.reduit()) {
      this._sims.delete(sim);
      sim.avant?.();
      sim.figer?.();
      sim.dessiner?.();
      return false;
    }
    if (this._sims.has(sim)) return true;
    this._sims.add(sim);
    if (!this._raf) {
      this._t0 = performance.now();
      this._raf = requestAnimationFrame(instant => this._image(instant));
    }
    return true;
  },
  /** Arrête une simulation. @param {Simulation} sim */
  arreter(sim) {
    this._sims.delete(sim);
    if (!this._sims.size && this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  },
  /** Fait avancer toutes les simulations à chaque image. @param {number} instant */
  _image(instant) {
    this._raf = 0;
    const pasTemps = Math.min(this.DT_MAX, Math.max(0, (instant - this._t0) / 1000));
    this._t0 = instant;
    for (const simulation of [...this._sims]) {
      try {
        if (simulation.vivant && !simulation.vivant()) {
          this._sims.delete(simulation);
          continue;
        }
        simulation.avant?.();
        let resteTemps = pasTemps;
        while (resteTemps > 1e-6) {
          const petitPas = Math.min(this.H, resteTemps);
          resteTemps -= petitPas;
          simulation.pas(petitPas);
        }
        simulation.dessiner?.();
        if (simulation.repos?.()) {
          simulation.figer?.();
          simulation.dessiner?.();
          this._sims.delete(simulation);
        }
      } catch (e) {
        this._sims.delete(simulation);
        JournalErreurs.rattrapee(e, "Physique.animer");
      }
    }
    if (this._sims.size) this._raf = requestAnimationFrame((/** @type {number} */ x) => this._image(x));
  },
  /* ---------- gestes ---------- */
  /** L'objet arrive du point (x, y) de l'écran, monte un peu, tombe et se pose.
   *  @param {Element} element @param {number} x @param {number} y @param {{vol?: boolean}} [options] @returns {Animation | null} */
  tomber(element, x, y, { vol = false } = {}) {
    if (!element || this.reduit()) return null;
    const rect = element.getBoundingClientRect(),
      dx = x - (rect.left + rect.width / 2),
      dy = y - (rect.top + rect.height / 2),
      h = rect.height * 0.9;
    return element.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(1.14)` },
        {
          offset: vol ? 0.55 : 0.3,
          transform: `translate(0, ${-h}px) scale(1.1)`,
          easing: "cubic-bezier(.55,0,.9,.55)",
        },
        { offset: 0.78, transform: "translate(0, 0) scale(1.09, .9)", easing: "ease-out" },
        { offset: 0.9, transform: `translate(0, ${-h * 0.035}px) scale(.98, 1.02)` },
        { transform: "none" },
      ],
      { duration: vol ? 560 : 420 }
    );
  },
  /** Fait rebondir un élément qui vient d'arriver (rien si l'élément manque). @param {?Element} element @returns {Animation | null} */
  accueillir(element) {
    if (!element || this.reduit()) return null;
    return element.animate(
      [
        { boxShadow: "inset 0 0 0 0 transparent" },
        { offset: 0.75, boxShadow: "inset 0 0 0 0 transparent" },
        { boxShadow: "inset 0 0 0 .35rem var(--rf-sel-doux)" },
        { boxShadow: "inset 0 0 0 0 transparent" },
      ],
      { duration: 620 }
    );
  },
  /** Une secousse : un ressort raide (≈ 7 allers-retours par seconde) lancé depuis sa place, amorti en moins d'une demi-seconde.
   *  @param {?Element} element @param {{amplitude?: number, duree?: number, axe?: string}} [options] @returns {Animation | null} */
  secouer(element, { amplitude = 9, duree = 420, axe = "x" } = {}) {
    if (!element || this.reduit()) return null;
    const pts = this.courbe({ k: 44, zeta: 0.2, vitesse: 1, duree }),
      maximum = Math.max(...pts.map(Math.abs)) || 1,
      fonctionCss = axe === "y" ? "translateY" : "translateX";
    return element.animate(
      pts.map(point => ({ transform: `${fonctionCss}(${((point / maximum) * amplitude).toFixed(2)}px)` })),
      { duration: duree, composite: "add" }
    );
  },
  /** L'aimantation : un ressort plus souple, dépasse sa place d'environ 15 % puis s'y pose.
   *  @param {?Element} element @param {number} dx @param {number} dy @param {{duree?: number}} [options] @returns {Animation | null} */
  aimanter(element, dx, dy, { duree = 480 } = {}) {
    if (!element || this.reduit() || (!dx && !dy)) return null;
    return element.animate(
      this.courbe({ k: 17, zeta: 0.5, x: 1, duree }).map(point => ({
        transform: `translate(${(dx * point).toFixed(2)}px, ${(dy * point).toFixed(2)}px)`,
      })),
      { duration: duree, composite: "add" }
    );
  },
  /** Un élément rejoint sa place (ou la quitte) au ressort : un petit saut, un léger dépassement, puis il se pose.
   *  C'est le geste des paquets de dix : les dix éléments filent un à un, avec un décalage de quelques millisecondes.
   *  @param {Element} element l'élément (ou sa copie) qui bouge
   *  @param {{dx: number, dy: number, sx: number, sy: number}} vecteur le déplacement et l'échelle entre la place de départ et la place d'arrivée
   *  @param {{depuis?: boolean, retard?: number, duree?: number, levee?: number}} [reglages] depuis : l'élément part de
   *  la place « vecteur » et revient à la sienne (sinon il va de la sienne à « vecteur ») ; levee : hauteur du petit
   *  saut, en pixels
   *  @returns {Animation | null} */
  rejoindre(element, vecteur, { depuis = false, retard = 0, duree = 420, levee = 10 } = {}) {
    if (!element || this.reduit()) return null;
    const images = this.courbe({ k: 15, zeta: 0.62, x: 1, duree }).map(point => {
      const avancee = 1 - point,
        part = depuis ? point : avancee,
        saut = -levee * Math.sin(Math.PI * Math.min(1, Math.max(0, avancee)));
      return {
        transform:
          `translate(${(vecteur.dx * part).toFixed(2)}px, ${(vecteur.dy * part + saut).toFixed(2)}px) ` +
          `scale(${(1 + (vecteur.sx - 1) * part).toFixed(4)}, ${(1 + (vecteur.sy - 1) * part).toFixed(4)})`,
      };
    });
    return element.animate(images, { duration: duree, delay: retard, fill: depuis ? "backwards" : "forwards" });
  },
  /** L'objet qui vient d'être formé se tasse puis se détend, comme s'il était soudé. Il part agrandi de `largeur` et `hauteur`
   *  (une part de sa taille : 0,1 = 10 %), passe un peu en dessous de sa taille normale, puis se pose.
   *  @param {Element} element
   *  @param {{largeur?: number, hauteur?: number, duree?: number, opacite?: number}} [reglages] opacite : transparence de départ (1 = aucune), regagnée dans le premier tiers
   *  @returns {Animation | null} */
  souder(element, { largeur = 0.1, hauteur = 0.1, duree = 420, opacite = 1 } = {}) {
    if (!element || this.reduit()) return null;
    const points = this.courbe({ k: 22, zeta: 0.35, x: 1, duree }),
      tiers = Math.max(1, Math.round(points.length / 3));
    return element.animate(
      points.map((point, indice) => ({
        transform: `scale(${(1 + largeur * point).toFixed(4)}, ${(1 + hauteur * point).toFixed(4)})`,
        opacity: opacite + (1 - opacite) * Math.min(1, indice / tiers),
      })),
      { duration: duree }
    );
  },
  /** Un nombre qui va de 0 à 1 comme un ressort amorti, à la même boucle d'images que les autres outils : pour un dessin tracé
   *  image par image (le triangle qui roule). Il dépasse à peine 1 puis se cale. En mode léger, tout est dessiné d'un coup.
   *  @param {{k?: number, zeta?: number, dessiner: (avancee: number) => void, fin?: () => void}} reglages dessiner(avancee) à chaque image ; fin() une fois posé
   *  @returns {Simulation} la simulation (pour Physique.arreter) */
  mener({ k = 14, zeta = 0.8, dessiner, fin }) {
    const ressort = this.oscillateur({ k, zeta });
    ressort.cible = 1;
    let termine = false;
    /** Appelle fin une seule fois, même si un dessin a échoué (sinon l'outil resterait bloqué « en mouvement »). */
    const terminer = () => {
      if (termine) return;
      termine = true;
      fin?.();
    };
    const simulation = {
      pas: (/** @type {number} */ duree) => ressort.pas(duree),
      /** Dessine l'image, puis annonce la fin dès que le ressort est posé sur sa cible. */
      dessiner: () => {
        try {
          dessiner(ressort.x);
        } catch (e) {
          terminer();
          throw e;
        }
        if (ressort.x === ressort.cible) terminer();
      },
      repos: () => ressort.repos(0.0008, 0.02),
      figer: () => ressort.figer(),
    };
    this.animer(simulation);
    return simulation;
  },
  /** Les coordonnées d'un dessin SVG pour un point de l'écran ([0, 0] si le dessin n'est pas affiché).
   *  @param {?Element | undefined} svg le dessin SVG @param {number} x @param {number} y @returns {[number, number]} */
  versSvg(svg, x, y) {
    const matrice = /** @type {?SVGGraphicsElement | undefined} */ (svg)?.getScreenCTM?.();
    if (!matrice) return [0, 0];
    const pointSvg = new DOMPoint(x, y).matrixTransform(matrice.inverse());
    return [pointSvg.x, pointSvg.y];
  },
  /** Déplacement le long d'un arc (courbe de Bézier à trois points : le sommet est 2 × `hauteur` au-dessus du milieu), en 24 images,
   *  départ et arrivée en douceur ; l'élément est un groupe d'un dessin SVG (pixels = unités du dessin). Rien en mode léger.
   *  @param {Element} element @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2
   *  @param {{hauteur?: number, duree?: number}} [options]
   *  @returns {Animation | null} */
  arc(element, x1, y1, x2, y2, { hauteur = 28, duree = 420 } = {}) {
    if (!element || this.reduit()) return null;
    const nombrePas = 24,
      milieuX = (x1 + x2) / 2,
      sommetY = (y1 + y2) / 2 - 2 * hauteur,
      /** @type {Keyframe[]} */
      images = [];
    for (let k = 0; k <= nombrePas; k++) {
      const avancee = k / nombrePas,
        progres = avancee < 0.5 ? 2 * avancee * avancee : 1 - 2 * (1 - avancee) * (1 - avancee),
        inverse = 1 - progres;
      // le point de la courbe de Bézier (départ, sommet, arrivée) à cet instant
      const x = inverse * inverse * x1 + 2 * inverse * progres * milieuX + progres * progres * x2,
        y = inverse * inverse * y1 + 2 * inverse * progres * sommetY + progres * progres * y2;
      images.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` });
    }
    return element.animate(images, { duration: duree, easing: "linear" });
  },
  /** Copie d'un groupe d'un dessin SVG, posée au-dessus de la page exactement à sa place (un `div` fixe qui reprend son contenu).
   *  @param {SVGGraphicsElement} groupe
   *  @param {{classe?: string}} [o] classes du `div` de la copie
   *  @returns {?CopieVolante} la copie et la boîte d'origine, ou null si le groupe n'est pas dessiné */
  copieSvg(groupe, { classe = "numerationCopieVolante" } = {}) {
    const rect = groupe.getBoundingClientRect(),
      boite = groupe.getBBox();
    if (!rect.width || !boite.width) return null;
    const k = rect.width / boite.width,
      marge = 2,
      copie = document.createElement("div");
    copie.className = classe;
    copie.setAttribute("aria-hidden", "true");
    const dessinHtml = groupe.innerHTML; // le dessin du groupe, déjà dans la page
    copie.innerHTML = html`<svg viewBox="${boite.x - marge} ${boite.y - marge} ${boite.width + 2 * marge} ${boite.height + 2 * marge}">${html.brut(dessinHtml)}</svg>`;
    Object.assign(copie.style, {
      left: rect.left - marge * k + "px",
      top: rect.top - marge * k + "px",
      width: rect.width + 2 * marge * k + "px",
      height: rect.height + 2 * marge * k + "px",
    });
    document.body.append(copie);
    return { element: copie, rectangle: rect };
  },
  /** Le vrai objet `g` est caché pendant que sa copie joue un geste ; à la fin (ou après 1,2 s au plus) la copie disparaît et l'objet revient.
   *  @param {HTMLElement | SVGElement} groupe le vrai objet @param {CopieVolante} copies la copie de copieSvg
   *  @param {(copie: CopieVolante) => Animation | null} lancer le geste (tomber, aimanter, arc…), qui renvoie son animation */
  doubler(groupe, copies, lancer) {
    groupe.style.opacity = "0";
    const fin = () => {
        groupe.style.opacity = "";
        copies.element.remove();
      },
      animation = lancer(copies);
    if (!animation) return fin();
    animation.onfinish = fin;
    setTimeout(fin, 1200);
  },
  /** Vague de réussite (écrite avant dans la Droite graduée et le Tableau des nombres) : chaque élément saute
   *  (« saut » : monte de 9 px) ou gonfle (« gonfle » : 109 %), l'un après l'autre. Rien si l'on réduit les animations.
   *  @param {Iterable<Element>} els les éléments, dans l'ordre de la vague
   *  @param {{forme?: "saut" | "gonfle", retard?: (el: Element, k: number) => number, duree?: number}} [o] */
  vague(els, { forme = "saut", retard = (_, k) => k * 18, duree = forme === "saut" ? 420 : 380 } = {}) {
    if (this.reduit()) return;
    const transformations = forme === "saut" ? ["translateY(0)", "translateY(-9px)"] : ["scale(1)", "scale(1.09)"];
    [...els].forEach((element, indice) =>
      element.animate(
        [{ transform: transformations[0] }, { transform: transformations[1] }, { transform: transformations[0] }],
        {
          duration: duree,
          delay: retard(element, indice),
          easing: "ease-in-out",
        }
      )
    );
  },
};

export { Physique };

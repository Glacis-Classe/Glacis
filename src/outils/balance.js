/* Balance à plateaux : masses à comparer, égalités et équivalences.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « balance » des préférences.
   Accroches : s'inscrit dans OUTILS (id « balance ») et y inscrit aussi la Table de multiplication (id « multiplication
     ») ; mouvements de coeur/physique.js et de coeur/animations.js. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";
import { Prefs } from "../coeur/preferences.js";
import { CLASSE_DU_JETON, contenu, dessinerFleauEtPlateaux, etiquetteQuiGlisse } from "./balance-dessin.js";
import { jetonDeLaPalette, jetonsProposes } from "./balance-jetons.js";
import { iconeObjetHtml } from "./balance-objets.js";
import { COTES_DE_BALANCE, figer, pas, repos, SIMULATION_DE_BALANCE } from "./balance-simulation.js";
import { declarerOutils } from "./outils.js";
import { TableMult } from "./table-multiplication.js";

declarerOutils(
  {
    id: "balance",
    rang: 100,
    nom: "Balance à plateaux",
    icone: "balance",
    desc: "Comparer des masses, égalités",
    ouvrir: () => Balance.ouvrir(),
  },
  {
    id: "multiplication",
    rang: 110,
    nom: "Table de multiplication",
    icone: "multi",
    desc: "Table de Pythagore, trous, flash",
    ouvrir: () => TableMult.ouvrir(),
  }
);

/* =====================================================================
   BALANCE : deux plateaux, masses marquées, objets à masse cachée,
   jetons « nombres » et « ? » pour les égalités (3 + ? = 7)
   Balance « vivante » (17 novembre 2026, outils « vivants ») : comme la Balance des nombres, la balance est
   elle-même la simulation menée par la boucle commune (Physique.animer : avant, pas, dessiner, repos, figer, vivant).
   · Le fléau est un ressort amorti qui cherche son angle d'équilibre : il penche du côté le plus lourd, dépasse un peu,
     revient et se pose ; l'aiguille est solidaire du fléau. Il ne compte un objet qu'une fois posé sur son plateau.
   · Chaque plateau est suspendu au bout du fléau : un pendule amorti, poussé par les mouvements du fléau, qui reste
     presque vertical ; les objets posés suivent leur plateau.
   · Un objet lâché tombe sur le plateau, rebondit un peu, et le plateau s'enfonce un instant sous le choc ; un plateau
     plein (14 objets) refuse en se secouant (Physique.secouer).
   · Le dessin est construit une fois ; une image ne fait que changer des transformations. Les objets d'un plateau ne sont
     réécrits que quand le contenu change (objet ajouté, déplacé ou retiré). Rien ne bouge en mode léger ni avec
     « réduire les animations » (Mouv.reduit) : le fléau prend tout de suite sa place.
   B.O. du 31 octobre 2024, cycle 2 : comparer et ordonner des masses avec une balance de type Roberval (lourd, léger).
   ===================================================================== */
/** @typedef {import("./balance-simulation.js").CoteDeBalance} CoteDeBalance */
/** @typedef {import("./balance-simulation.js").JetonDeBalance} JetonDeBalance */
/** @typedef {import("./balance-simulation.js").ObjetPose} ObjetPose */
/** @typedef {import("./balance-simulation.js").OrigineDuGlisser} OrigineDuGlisser */
/** @typedef {import("./balance-simulation.js").ReglagesDeBalance} ReglagesDeBalance */
/** @typedef {import("./balance-simulation.js").Ressort} Ressort */
/** @typedef {import("./balance-simulation.js").ElementsDeLaBalance} ElementsDeLaBalance */

/** Les deux modes de la balance, en icônes dans l'en-tête. */
const MODES_BALANCE = [
  { id: "masses", icone: "balance", nom: "Masses" },
  { id: "nombres", icone: "nombres", nom: "Égalités" },
];
/** La balance à plateaux (outil) : poser des masses et voir l'équilibre. */
const Balance = {
  /** Les objets posés sur le plateau de gauche.
   *  @type {ObjetPose[]} */
  gauche: [],
  /** Les objets posés sur le plateau de droite.
   *  @type {ObjetPose[]} */
  droite: [],
  /** Le dernier plateau utilisé, où un clic pose le jeton.
   *  @type {CoteDeBalance} */
  cote: "gauche",
  /** Vrai quand la masse des objets (ou la valeur du « ? ») est montrée. */
  voir: false,
  /** Le numéro du prochain objet posé. */
  numeroSuivant: 1,
  /** Vrai pendant un glisser : le clic qui le termine ne pose rien. */
  glisse: false,
  /** Le corps de la fenêtre (sinon null).
   *  @type {?ElementDePage} */
  corps: null,
  /** Les modes posés dans l'en-tête de la fenêtre ouverte (sinon null).
   *  @type {?{modes: import("../coeur/panneaux.js").ModesDePanneau}} */
  tete: null,
  /** Le dessin de la balance (sinon null).
   *  @type {?Element} */
  svg: null,
  /** Les éléments du dessin : fléau, plateaux, objets, totaux (sinon null).
   *  @type {?ElementsDeLaBalance} */
  elementsDom: null,
  /** Le fléau : un ressort amorti dont la position est son angle (radians).
   *  @type {?Ressort} */
  ressortFleau: null,
  /** Les deux plateaux : pour chacun, un pendule et un ressort d'enfoncement (la suspension).
   *  @type {?import("./balance-simulation.js").ParCote<{pendule: Ressort, suspension: Ressort}>} */
  ressortsPlateaux: null,
  /** Les réglages : le mode « Masses » avec les totaux, complétés par la section « balance » des préférences.
   *  @returns {ReglagesDeBalance} */
  prefs() {
    return { mode: "masses", totaux: true, ...(Prefs.lire().balance || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre.
   *  @param {(reglages: ReglagesDeBalance) => unknown} modification */
  regler(modification) {
    const reglages = this.prefs();
    modification(reglages);
    Prefs.ecrire({ balance: reglages });
  },
  /** Ouvre (ou ferme) la fenêtre de la balance. */
  ouvrir() {
    Panneaux.basculer(
      "balance",
      { titre: "Balance à plateaux", icone: "balance", largeur: 66, h: 42, agrandir: true },
      corps => {
        this.corps = corps;
        this.monterEnTete(/** @type {HTMLElement} */ (corps.closest(".panel")));
        this.construire();
      }
    );
  },
  /** Vide les deux plateaux. */
  vider() {
    this.gauche = [];
    this.droite = [];
  },
  /** L'en-tête (charte § 14) : les deux modes en icônes, la corbeille (vider les plateaux), le « ? ». Monté une fois.
   *  @param {HTMLElement} fenetre la fenêtre */
  monterEnTete(fenetre) {
    const modes = Panneaux.modes(fenetre, MODES_BALANCE, this.prefs().mode, id => {
      this.regler(reglages => (reglages.mode = id));
      this.vider();
      this.voir = false;
      this.construire();
    });
    /** @type {NodeListOf<HTMLElement>} */ (fenetre.querySelectorAll(".panneauModes [data-mode]")).forEach(
      element => (element.dataset.balanceMode = element.dataset.mode)
    );
    elementExige(".panneauModes", fenetre).dataset.tour = "balance.modes";
    Panneaux.commandes(fenetre, Panneaux.corbeille("Vider les deux plateaux", "balanceVider"));
    elementExige("#balanceVider", fenetre).onclick = () => {
      this.vider();
      contenu(this);
    };
    Panneaux.aide(fenetre, () => this.bulles());
    this.tete = { modes };
    fenetre.addEventListener("fermeture", () => (this.tete = null));
  },
  /** Les bulles du « ? » : une phrase par commande (autrefois écrite sous les jetons). */
  bulles() {
    const egalites = this.prefs().mode === "nombres";
    return [
      {
        sur: ".panneauModes",
        texte:
          "Masses : masses marquées et objets. Égalités : nombres et une valeur inconnue « ? ». Changer de mode vide les plateaux.",
      },
      { sur: "#balanceBasculeTotaux", texte: "Montrer ou cacher le total de chaque plateau." },
      {
        sur: "#balanceBasculeValeurs",
        texte: egalites ? "Montrer ou cacher la valeur du « ? »." : "Montrer ou cacher la masse de chaque objet.",
      },
      {
        sur: "#balanceDessin",
        texte:
          "Glissez un jeton posé vers l'autre plateau, ou hors de la balance pour le retirer ; un clic sur un jeton posé le retire.",
      },
      {
        sur: ".balanceJetons",
        texte: "Glissez un jeton sur un plateau ; un clic le pose sur le dernier plateau utilisé.",
      },
      { sur: "#balanceVider", texte: "Vider les deux plateaux." },
    ];
  },
  /** Les jetons proposés selon le mode (balance-jetons.js). */
  palette() {
    return jetonsProposes(this.prefs().mode);
  },
  /** Dessine toute la fenêtre (scène, totaux, jetons) et branche les commandes. */
  construire() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const preferences = this.prefs();
    const voirNom = preferences.mode === "masses" ? "Masses des objets" : "Valeur du ?",
      voirTitre =
        preferences.mode === "masses" ? "Montrer la masse de chaque objet" : "Montrer la valeur cachée sous « ? »";
    corps.innerHTML = html`<div class="balanceEnsemble">
      <div class="balanceScene"><svg id="balanceDessin" viewBox="0 0 900 420" preserveAspectRatio="xMidYMid meet"></svg><div class="balanceMessage" id="balanceZoneMessage"></div>
        <div class="balanceZone" data-cote="gauche"><span>plateau de gauche</span></div><div class="balanceZone" data-cote="droite"><span>plateau de droite</span></div></div>
      <div class="balanceValeurs"><button type="button" class="valeur${preferences.totaux ? " on" : ""}" id="balanceBasculeTotaux" aria-pressed="${String(preferences.totaux)}"
        title="Montrer ou cacher \
le total de chaque plateau">${svg(preferences.totaux ? "oeil" : "cache", "iconeSvg iconeDansTexte")}Totaux</button>
          <button type="button" class="valeur${this.voir ? " on" : ""}" id="balanceBasculeValeurs" aria-pressed="${String(this.voir)}"
            title="${voirTitre}">${svg(this.voir ? "oeil" : "cache", "iconeSvg iconeDansTexte")}${voirNom}</button></div>
      <div class="balancePalette" data-tour="balance.jetons"><div class="balanceJetons">${this.palette().map(jetonDeLaPalette)}</div></div></div>`;
    this.tete?.modes.choisir(preferences.mode);
    elementExige("#balanceBasculeTotaux", corps).onclick = () => {
      this.regler(reglages => (reglages.totaux = !reglages.totaux));
      this.construire();
    };
    elementExige("#balanceBasculeValeurs", corps).onclick = () => {
      this.voir = !this.voir;
      this.construire();
    };
    /** @type {NodeListOf<HTMLElement>} */ (corps.querySelectorAll("[data-balance-jeton]")).forEach(element => {
      const jetonChoisi = () => this.palette()[Number(element.dataset.balanceJeton)];
      element.onpointerdown = evenement => this.glisser(evenement, jetonChoisi());
      element.onclick = () => {
        if (!this.glisse) this.poser(jetonChoisi());
      }; // clavier, ou clic sans glisser
    });
    this.monter();
  },
  /* le dessin, une fois : pied, mât, fléau (avec l'aiguille), deux plateaux suspendus (fils, plateau, objets) et leur total */
  monter() {
    const dessin = $("#balanceDessin", /** @type {ElementDePage} */ (this.corps));
    if (!dessin) return;
    this.svg = dessin;
    const { demiFleau, centreX: axeX, centreY: axeY } = SIMULATION_DE_BALANCE,
      plateau = (/** @type {CoteDeBalance} */ cote) =>
        html`<g class="balancePlateauGroupe" data-cote="${cote}"><g class="balanceSuspension"><path d="M0 0L-120 140M0 0L120 140" class="balanceCorde"/>
      <path d="M-135 146h270a135 18 0 0 1 -270 0z" class="balancePlateau"/><g class="balanceObjets" data-cote="${cote}"></g></g></g>`,
      total = (/** @type {CoteDeBalance} */ cote) =>
        html`<g class="balanceTotalGroupe" data-cote="${cote}"><text class="balanceTotal" y="200"></text></g>`;
    dessin.innerHTML = html`<rect x="390" y="388" width="120" height="16" rx="6" class="balancePied"/><path d="M450 388L436 ${axeY}h28z" class="balanceTige"/>
      <path class="balanceRepere" d="M${axeX - 44} ${axeY - 56}a${64} ${64} 0 0 1 88 0M${axeX} ${axeY - 70}v-8M${axeX - 40} ${axeY - 66}l-5 -6M${axeX + 40} ${axeY - 66}l5 -6"/>
      <g class="balanceFleauGroupe"><line x1="${axeX - demiFleau}" y1="${axeY}" x2="${axeX + demiFleau}" y2="${axeY}" class="balanceFleau"/><path
        d="M${axeX - 5} ${axeY - 6}L${axeX} ${axeY - 62}L${axeX + 5} ${axeY - 6}z" class="balanceAiguille"/></g>
      <circle cx="${axeX}" cy="${axeY}" r="11" class="balancePivot"/>${COTES_DE_BALANCE.map(plateau)}
      ${COTES_DE_BALANCE.map(total)}`;
    this.elementsDom = elementsDuDessin(dessin);
    /* à l'ouverture : tout est immobile, déjà à sa place */
    [...this.gauche, ...this.droite].forEach(objet => {
      delete objet.chute;
      delete objet.element;
    });
    const angle = this.cible();
    this.ressortFleau = Physique.oscillateur({
      k: SIMULATION_DE_BALANCE.raideurFleau,
      zeta: SIMULATION_DE_BALANCE.amortissementFleau,
      x: angle,
    });
    this.ressortFleau.cible = angle;
    this.ressortsPlateaux = { gauche: ressortsDUnPlateau(), droite: ressortsDUnPlateau() };
    contenu(this, false);
  },
  /** glisser-déposer : depuis la réserve (depuis = null) ou depuis un plateau (depuis = {cote, id}).
     Lâché sur une moitié de la scène : ce plateau ; un jeton posé lâché hors de la balance est retiré.
   * @param {PointerEvent} evenement
   * @param {JetonDeBalance | undefined} jeton
   * @param {?OrigineDuGlisser} [depuis]
   */
  glisser(evenement, jeton, depuis = null) {
    if (evenement.button > 0 || !jeton) return;
    const corps = /** @type {ElementDePage} */ (this.corps),
      ensemble = /** @type {ElementDePage} */ ($(".balanceEnsemble", corps)),
      scene = /** @type {ElementDePage} */ ($(".balanceScene", corps)),
      reserve = /** @type {ElementDePage} */ ($(".balancePalette", corps)),
      departX = evenement.clientX,
      departY = evenement.clientY;
    evenement.preventDefault(); // pas de sélection de texte ; le clic (clavier, ou sans glisser) reste
    /** Le jeton qui suit la souris, une fois le geste commencé.
     *  @type {?HTMLElement} */
    let fantome = null;
    /** Le plateau visé par la souris, « hors » (objet posé lâché hors de la balance) ou null.
     *  @param {PointerEvent} position @returns {CoteDeBalance | "hors" | null} */
    const zone = position => {
      const cadre = scene.getBoundingClientRect(),
        { clientX, clientY } = position;
      if (clientX >= cadre.left && clientX <= cadre.right && clientY >= cadre.top && clientY <= cadre.bottom)
        return clientX < cadre.left + cadre.width / 2 ? "gauche" : "droite";
      return depuis ? "hors" : null;
    };
    /** Surligne le plateau visé (ou la réserve de jetons, pour « hors »).
     *  @param {?string} zoneVisee */
    const marquer = zoneVisee => {
      /** @type {NodeListOf<HTMLElement>} */ (corps.querySelectorAll(".balanceZone")).forEach(plateau =>
        plateau.classList.toggle("cible", plateau.dataset.cote === zoneVisee)
      );
      reserve.classList.toggle("cible", zoneVisee === "hors");
    };
    /** Pendant le glisser : crée le jeton qui suit la souris et surligne le plateau visé.
     *  @param {PointerEvent} mouvement */
    const bouge = mouvement => {
      if (!fantome) {
        if (Math.hypot(mouvement.clientX - departX, mouvement.clientY - departY) < 6) return;
        this.glisse = true;
        ensemble.classList.add("glisse");
        depuis?.element?.classList.add("balanceElementLeve");
        fantome = el(
          "div",
          { class: `balanceJeton ${CLASSE_DU_JETON[jeton.type]} balanceFantome` },
          jeton.type === "objet" ? iconeObjetHtml(jeton.etiquette) : html`${etiquetteQuiGlisse(this, jeton)}`
        );
        document.body.append(fantome);
      }
      mouvement.preventDefault();
      fantome.style.left = mouvement.clientX + "px";
      fantome.style.top = mouvement.clientY + "px";
      marquer(zone(mouvement));
    };
    /** Fin du glisser : pose, déplace ou retire le jeton selon l'endroit où il est lâché (« lache » : faux si le
     *  geste est annulé).
     * @param {PointerEvent} fin
     * @param {boolean} lache
     */
    const finir = (fin, lache) => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", haut);
      removeEventListener("pointercancel", annule);
      if (!fantome) {
        if (lache && depuis) this.retirer(depuis.cote, depuis.id);
        return;
      } // simple clic sur un jeton posé : retiré
      fantome.remove();
      ensemble.classList.remove("glisse");
      depuis?.element?.classList.remove("balanceElementLeve");
      marquer(null);
      setTimeout(() => (this.glisse = false), 0);
      if (lache) this.lacher(jeton, depuis, zone(fin), { x: fin.clientX, y: fin.clientY });
    };
    const haut = (/** @type {PointerEvent} */ fin) => finir(fin, true),
      annule = (/** @type {PointerEvent} */ fin) => finir(fin, false);
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", haut);
    addEventListener("pointercancel", annule);
  },
  /** Un jeton glissé est lâché : de la réserve sur un plateau il se pose ; posé, il change de plateau ou il est retiré.
   *  @param {JetonDeBalance} jeton
   *  @param {?OrigineDuGlisser} depuis
   *  @param {CoteDeBalance | "hors" | null} zoneVisee
   *  @param {PointXY} point où il est lâché */
  lacher(jeton, depuis, zoneVisee, point) {
    if (!depuis) {
      if (zoneVisee && zoneVisee !== "hors") this.poser(jeton, zoneVisee, point);
    } else if (zoneVisee === "hors") this.retirer(depuis.cote, depuis.id);
    else if (zoneVisee && zoneVisee !== depuis.cote) this.deplacer(depuis.cote, depuis.id, zoneVisee, point);
  },
  /** plateau plein : message et secousse de refus
   *  @param {CoteDeBalance} cote */
  refus(cote) {
    toast("Ce plateau est plein.", "warn");
    Physique.secouer(this.elementsDom?.suspensions[cote] ?? null, { amplitude: 10 });
  },
  /** Pose un jeton sur un plateau (par défaut le dernier utilisé) ; point : celui de l'écran où il a été lâché (il en
   *  tombe) ; sans lui (clic, clavier), il tombe d'au-dessus du plateau.
   *  @param {JetonDeBalance} jeton
   *  @param {CoteDeBalance} [cote]
   *  @param {?PointXY} [point]
   */
  poser(jeton, cote, point = null) {
    if (cote === undefined) cote = this.cote;
    this.cote = cote;
    const objets = this[cote];
    if (objets.length >= SIMULATION_DE_BALANCE.objetsParPlateau) return this.refus(cote);
    /** @type {ObjetPose} */
    const objet = { ...jeton, id: this.numeroSuivant++, valeur: jeton.valeur ?? 0 };
    if (jeton.type === "inconnue") {
      /* tous les « ? » posés ont la même valeur */
      const dejaPose = [...this.gauche, ...this.droite].find(autre => autre.type === "inconnue");
      objet.valeur = dejaPose ? dejaPose.valeur : 1 + Math.floor(Math.random() * 12);
    }
    objets.push(objet);
    this.chute(objet, cote, point);
    contenu(this);
  },
  /**
   * @param {CoteDeBalance} cote
   * @param {number} id
   */
  retirer(cote, id) {
    this[cote] = this[cote].filter(objet => objet.id !== id);
    contenu(this);
  },
  /** Déplace un objet d'un plateau à l'autre.
   *  @param {CoteDeBalance} depart
   *  @param {number} id
   *  @param {CoteDeBalance} vers
   *  @param {?PointXY} [point] */
  deplacer(depart, id, vers, point = null) {
    const objet = this[depart].find(candidat => candidat.id === id);
    if (!objet) return;
    if (this[vers].length >= SIMULATION_DE_BALANCE.objetsParPlateau) return this.refus(vers);
    this[depart] = this[depart].filter(autre => autre !== objet);
    this[vers].push(objet);
    this.cote = vers;
    this.chute(objet, vers, point);
    contenu(this);
  },
  /** @param {ObjetPose[]} objets */
  total(objets) {
    return objets.reduce((somme, objet) => somme + objet.valeur, 0);
  },
  /** Écrit une masse (« 1,5 kg », « 250 g ») ou, en mode égalités, un nombre.
   *  @param {number} valeur */
  fmt(valeur) {
    if (this.prefs().mode === "nombres") return String(valeur);
    return valeur >= 1000 ? `${String(valeur / 1000).replace(".", ",")} kg` : `${valeur} g`;
  },
  /* ---------- simulation (boucle commune : coeur/physique.js) ---------- */
  /* angle d'équilibre du fléau (radians, positif : le côté droit descend) ; un objet en train de tomber ne compte pas encore */
  cible() {
    const poses = (/** @type {ObjetPose[]} */ objets) => objets.filter(objet => !objet.chute || objet.chute.pose),
      totalGauche = this.total(poses(this.gauche)),
      totalDroite = this.total(poses(this.droite)),
      ecart = totalDroite - totalGauche,
      plusLourd = Math.max(totalGauche, totalDroite, 1);
    if (ecart === 0) return 0;
    const degres = Math.min(SIMULATION_DE_BALANCE.angleMaximal, 4 + (10 * Math.abs(ecart)) / plusLourd);
    return (Math.sign(ecart) * degres * Math.PI) / 180;
  },
  /** place d'un objet sur son plateau (repère du plateau : l'origine est son point d'attache)
   *  @param {number} rang */
  place(rang) {
    const largeur = 46;
    return [-2.5 * largeur + (rang % 5) * largeur + largeur / 2, 128 - Math.floor(rang / 5) * 40];
  },
  /** Le bout du fléau qui porte un plateau, pour un angle (par défaut l'angle du moment).
   *  @param {CoteDeBalance} cote
   *  @param {number} [angle]
   *  @returns {[number, number]}
   */
  bout(cote, angle) {
    if (angle === undefined) angle = /** @type {Ressort} */ (this.ressortFleau).x;
    const sens = cote === "gauche" ? -1 : 1,
      { centreX, centreY, demiFleau } = SIMULATION_DE_BALANCE;
    return [centreX + sens * demiFleau * Math.cos(angle), centreY + sens * demiFleau * Math.sin(angle)];
  },
  /**
   * @param {number} x
   * @param {number} y
   */
  versSvg(x, y) {
    return Physique.versSvg(this.svg, x, y);
  },
  /** l'objet vient d'être ajouté en dernier à son plateau : il tombe du point lâché (ou d'au-dessus), au moins de la
   *  hauteur minimale de chute
   *  @param {ObjetPose} objet
   *  @param {CoteDeBalance} cote
   *  @param {?PointXY} point */
  chute(objet, cote, point) {
    if (Mouv.reduit() || !this.elementsDom || !this.ressortsPlateaux) return;
    const [placeX, placeY] = this.place(this[cote].length - 1),
      { chuteMinimale } = SIMULATION_DE_BALANCE;
    let dx = 0,
      dy = -chuteMinimale;
    if (point) {
      const [sourisX, sourisY] = this.versSvg(point.x, point.y),
        [boutX, boutY] = this.bout(cote);
      dx = sourisX - boutX - placeX;
      dy = sourisY - boutY - this.ressortsPlateaux[cote].suspension.x - placeY;
    }
    dy = Math.min(dy, -chuteMinimale);
    dx = Math.max(-260, Math.min(260, dx));
    objet.chute = { dx0: dx, dy0: dy, dy, vitesseY: 0, pose: false };
  },
  boucle() {
    if (this.ressortFleau) Physique.animer(this);
  },
  avant() {
    if (this.ressortFleau) this.ressortFleau.cible = this.cible();
  },
  /** Relais vers dessinerFleauEtPlateaux() de balance-dessin.js : la boucle de coeur/physique.js l'appelle à chaque image. */
  dessiner() {
    return dessinerFleauEtPlateaux(this);
  },
  /** Relais vers pas() de balance-simulation.js (appelé par la boucle de coeur/physique.js). @param {number} duree */
  pas(duree) {
    return pas(this, duree);
  },
  /** Relais vers repos() de balance-simulation.js (appelé par la boucle de coeur/physique.js). */
  repos() {
    return repos(this);
  },
  /** Relais vers figer() de balance-simulation.js (appelé par la boucle de coeur/physique.js). */
  figer() {
    return figer(this);
  },
  vivant() {
    return !!this.svg?.isConnected;
  },
};

/** Les ressorts d'un plateau : le pendule qui le tient au bout du fléau, et la suspension qui s'enfonce sous un choc. */
function ressortsDUnPlateau() {
  const { raideurPendule, amortissementPendule, raideurPlateau, amortissementPlateau } = SIMULATION_DE_BALANCE;
  return {
    pendule: Physique.oscillateur({ k: raideurPendule, zeta: amortissementPendule }),
    suspension: Physique.oscillateur({ k: raideurPlateau, zeta: amortissementPlateau }),
  };
}

/** Les éléments du dessin qu'on retrouvera à chaque image.
 *  @param {Element} dessin @returns {ElementsDeLaBalance} */
function elementsDuDessin(dessin) {
  const chercher = (/** @type {string} */ selecteur) =>
      /** @type {SVGElement} */ (/** @type {unknown} */ (dessin.querySelector(selecteur))),
    parCote = (/** @type {string} */ classe) => ({
      gauche: chercher(`.${classe}[data-cote="gauche"]`),
      droite: chercher(`.${classe}[data-cote="droite"]`),
    });
  return {
    fleau: chercher(".balanceFleauGroupe"),
    plateaux: parCote("balancePlateauGroupe"),
    objets: parCote("balanceObjets"),
    totaux: parCote("balanceTotalGroupe"),
    /* le groupe sans transformation de chaque plateau : c'est lui qui se secoue */
    suspensions: {
      gauche: chercher('.balancePlateauGroupe[data-cote="gauche"] .balanceSuspension'),
      droite: chercher('.balancePlateauGroupe[data-cote="droite"] .balanceSuspension'),
    },
  };
}

export { Balance };

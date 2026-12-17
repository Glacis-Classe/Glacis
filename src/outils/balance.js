/* Balance à plateaux : masses à comparer, égalités et équivalences.
   Couche : fonctions (outils/).
   Données : lit et écrit la section « balance » des préférences.
   Accroches : s'inscrit dans OUTILS (id « balance ») et y inscrit aussi la Table de multiplication (id « multiplication
     ») ; mouvements de coeur/physique.js et de coeur/animations.js. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Physique } from "../coeur/physique.js";
import { Prefs } from "../coeur/preferences.js";
import { dessinObjetHtml, iconeObjetHtml } from "./balance-objets.js";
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
const BAL_MASSES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
const BAL_NOMBRES = [1, 2, 5, 10];
const BAL_OBJETS = [
  ["🍎", "une pomme", 150],
  ["🍌", "une banane", 120],
  ["🥚", "un œuf", 60],
  ["🍐", "une poire", 180],
  ["📕", "un livre", 300],
  ["🧸", "une peluche", 200],
  ["✏️", "un crayon", 5],
  ["🔑", "une clé", 20],
  ["🥛", "un verre de lait", 250],
  ["🧀", "un fromage", 500],
];
/* L : demi-fléau ; (cx, cy) : axe ; max : objets par plateau ; G : chute (unités du dessin par s²) ; vol : hauteur minimale de chute */
const BAL_P = {
  L: 290,
  centreX: 450,
  centreY: 120,
  max: 14,
  G: 3000,
  vol: 70,
  amax: 14,
  k: 5,
  zeta: 0.4,
  pend: 6.5,
  amortissementPendule: 0.18,
  raideurPlateau: 13,
  amortissementPlateau: 0.3,
};
/** Les deux modes de la balance, en icônes dans l'en-tête. */
const MODES_BALANCE = [
  { id: "masses", icone: "balance", nom: "Masses" },
  { id: "nombres", icone: "nombres", nom: "Égalités" },
];
/* un jeton de la palette : un objet dessiné, une masse ou un nombre, à glisser sur un plateau */
const jetonDeLaPalette = (jetonPalette, i) => {
  const dessin = jetonPalette.type === "o" ? html.brut(iconeObjetHtml(jetonPalette.lab)) : jetonPalette.lab;
  return html`<button class="balJt t${jetonPalette.type}" data-balance-jeton="${i}" title="${jetonPalette.nom || jetonPalette.lab} : glisser sur un plateau">${dessin}</button>`;
};
/* la taille de l'étiquette d'un jeton : plus petite au-delà de trois, puis quatre caractères */
function tailleDEtiquette(longueur) {
  if (longueur > 4) return 11;
  return longueur > 3 ? 13 : 17;
}
/** La balance à plateaux (outil) : poser des masses et voir l'équilibre. */
const Balance = {
  /** Les objets posés sur le plateau de gauche ({ t : genre, v : valeur, lab : étiquette, id }). */
  g: [],
  /** Les objets posés sur le plateau de droite. */
  d: [],
  /** Le dernier plateau utilisé (« g » ou « d »), où un clic pose le jeton. */
  cote: "g",
  /** Vrai quand la masse des objets (ou la valeur du « ? ») est montrée. */
  voir: false,
  /** Le numéro du prochain objet posé. */
  nid: 1,
  /** Le dessin de la balance (sinon null). */
  svg: null,
  /** Les éléments du dessin : fléau, plateaux, objets, totaux (sinon null). */
  elementsDom: null,
  /** Le fléau : un ressort amorti dont la position est son angle (radians). */
  ressortFleau: null,
  /** Les deux plateaux : pour chacun, un pendule (p) et un ressort d'enfoncement (s). */
  ressortsPlateaux: null,
  prefs() {
    return { mode: "masses", totaux: true, ...(Prefs.lire().balance || {}) };
  },
  /** Modifie les réglages (« modification » reçoit leur objet et le change) et les enregistre. */
  regler(modification) {
    const x = this.prefs();
    modification(x);
    Prefs.ecrire({ balance: x });
  },
  /** Ouvre (ou ferme) la fenêtre de la balance. */
  ouvrir() {
    Panneaux.basculer(
      "balance",
      { titre: "Balance à plateaux", icone: "balance", largeur: 66, h: 42, agrandir: true },
      corps => {
        this.corps = corps;
        this.monterEnTete(corps.closest(".panel"));
        this.construire();
      }
    );
  },
  /** L'en-tête (charte § 14) : les deux modes en icônes, la corbeille (vider les plateaux), le « ? ». Monté une fois.
   *  @param {HTMLElement} fenetre la fenêtre */
  monterEnTete(fenetre) {
    const modes = Panneaux.modes(fenetre, MODES_BALANCE, this.prefs().mode, id => {
      this.regler(y => (y.mode = id));
      this.g = [];
      this.d = [];
      this.voir = false;
      this.construire();
    });
    fenetre
      .querySelectorAll(".pModes [data-mode]")
      .forEach(element => (element.dataset.balanceMode = element.dataset.mode));
    $(".pModes", fenetre).dataset.tour = "balance.modes";
    Panneaux.commandes(
      fenetre,
      `<button type="button" class="btnIc danger" id="balVid" title="Vider les deux plateaux" aria-label="Vider les deux plateaux">${svg("corbeille")}</button>`
    );
    $("#balVid", fenetre).onclick = () => {
      this.g = [];
      this.d = [];
      this.contenu();
    };
    Panneaux.aide(fenetre, () => this.bulles());
    this.tete = { modes };
    fenetre.addEventListener("fermeture", () => (this.tete = null));
  },
  /** Les bulles du « ? » : une phrase par commande (autrefois écrite sous les jetons). */
  bulles() {
    const n = this.prefs().mode === "nombres";
    return [
      {
        sur: ".pModes",
        texte:
          "Masses : masses marquées et objets. Égalités : nombres et une valeur inconnue « ? ». Changer de mode vide les plateaux.",
      },
      { sur: "#balanceBasculeTotaux", texte: "Montrer ou cacher le total de chaque plateau." },
      {
        sur: "#balanceBasculeValeurs",
        texte: n ? "Montrer ou cacher la valeur du « ? »." : "Montrer ou cacher la masse de chaque objet.",
      },
      {
        sur: "#balSvg",
        texte:
          "Glissez un jeton posé vers l'autre plateau, ou hors de la balance pour le retirer ; un clic sur un jeton posé le retire.",
      },
      {
        sur: ".balanceJetons",
        texte: "Glissez un jeton sur un plateau ; un clic le pose sur le dernier plateau utilisé.",
      },
      { sur: "#balVid", texte: "Vider les deux plateaux." },
    ];
  },
  /** Les jetons proposés selon le mode : nombres et « ? », ou masses marquées et objets. */
  palette() {
    const preferences = this.prefs();
    if (preferences.mode === "nombres")
      return [
        ...BAL_NOMBRES.map(valeur => ({ type: "n", valeur: valeur, lab: String(valeur) })),
        { type: "m", valeur: null, lab: "?" },
      ];
    return [
      ...BAL_MASSES.map(valeur => ({
        type: "p",
        valeur: valeur,
        lab: valeur >= 1000 ? `${valeur / 1000} kg` : `${valeur} g`,
      })),
      ...BAL_OBJETS.map(([emoji, nom, valeur]) => ({ type: "o", valeur: valeur, lab: emoji, nom })),
    ];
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
      <div class="balScene"><svg id="balSvg" viewBox="0 0 900 420" preserveAspectRatio="xMidYMid meet"></svg><div class="balMsg" id="balMsg"></div>
        <div class="balZone" data-cote="g"><span>plateau de gauche</span></div><div class="balZone" data-cote="d"><span>plateau de droite</span></div></div>
      <div class="balVals"><button type="button" class="valeur${preferences.totaux ? " on" : ""}" id="balanceBasculeTotaux" aria-pressed="${String(preferences.totaux)}" title="Montrer ou cacher \
le total de chaque plateau">${html.brut(svg(preferences.totaux ? "oeil" : "cache", "iconeSvg iconeDansTexte"))}Totaux</button>
          <button type="button" class="valeur${this.voir ? " on" : ""}" id="balanceBasculeValeurs" aria-pressed="${String(this.voir)}"
            title="${voirTitre}">${html.brut(svg(this.voir ? "oeil" : "cache", "iconeSvg iconeDansTexte"))}${voirNom}</button></div>
      <div class="balPal" data-tour="balance.jetons"><div class="balanceJetons">${this.palette().map(jetonDeLaPalette)}</div></div></div>`;
    this.tete?.modes.choisir(preferences.mode);
    $("#balanceBasculeTotaux", corps).onclick = () => {
      this.regler(y => (y.totaux = !y.totaux));
      this.construire();
    };
    $("#balanceBasculeValeurs", corps).onclick = () => {
      this.voir = !this.voir;
      this.construire();
    };
    corps.querySelectorAll("[data-balance-jeton]").forEach(element => {
      const jetonChoisi = () => this.palette()[+element.dataset.balanceJeton];
      element.onpointerdown = evenement => this.glisser(evenement, jetonChoisi());
      element.onclick = () => {
        if (!this.glisse) this.poser(jetonChoisi());
      }; // clavier, ou clic sans glisser
    });
    this.monter();
  },
  /* le dessin, une fois : pied, mât, fléau (avec l'aiguille), deux plateaux suspendus (fils, plateau, objets) et leur total */
  monter() {
    const dessin = $("#balSvg", this.corps);
    if (!dessin) return;
    this.svg = dessin;
    const { L: demiFleau, centreX: axeX, centreY: axeY } = BAL_P,
      plateau = cote =>
        html`<g class="balPlG" data-cote="${cote}"><g class="balSec"><path d="M0 0L-120 140M0 0L120 140" class="balFil"/>
      <path d="M-135 146h270a135 18 0 0 1 -270 0z" class="balPla"/><g class="balItems" data-cote="${cote}"></g></g></g>`;
    dessin.innerHTML = html`<rect x="390" y="388" width="120" height="16" rx="6" class="balPied"/><path d="M450 388L436 ${axeY}h28z" class="balMat"/>
      <path class="balRep" d="M${axeX - 44} ${axeY - 56}a${64} ${64} 0 0 1 88 0M${axeX} ${axeY - 70}v-8M${axeX - 40} ${axeY - 66}l-5 -6M${axeX + 40} ${axeY - 66}l5 -6"/>
      <g class="balFlG"><line x1="${axeX - demiFleau}" y1="${axeY}" x2="${axeX + demiFleau}" y2="${axeY}" class="balFl"/><path
        d="M${axeX - 5} ${axeY - 6}L${axeX} ${axeY - 62}L${axeX + 5} ${axeY - 6}z" class="balAig"/></g>
      <circle cx="${axeX}" cy="${axeY}" r="11" class="balPiv"/>${plateau("g")}${plateau("d")}
      <g class="balTotG" data-cote="g"><text class="balTot" y="200"></text></g><g class="balTotG" data-cote="d"><text class="balTot" y="200"></text></g>`;
    const chercher = x => dessin.querySelector(x),
      par = classe => ({ g: chercher(`.${classe}[data-cote="g"]`), d: chercher(`.${classe}[data-cote="d"]`) });
    /* sec : le groupe sans transformation de chaque plateau (c'est lui qui se secoue) */
    this.elementsDom = {
      fleau: chercher(".balFlG"),
      plateaux: par("balPlG"),
      objets: par("balItems"),
      tot: par("balTotG"),
      sec: { g: chercher('.balPlG[data-cote="g"] .balSec'), d: chercher('.balPlG[data-cote="d"] .balSec') },
    };
    /* à l'ouverture : tout est immobile, déjà à sa place */
    [...this.g, ...this.d].forEach(objet => {
      delete objet.f;
      delete objet.element;
    });
    const angle = this.cible();
    this.ressortFleau = Physique.oscillateur({ k: BAL_P.k, zeta: BAL_P.zeta, x: angle });
    this.ressortFleau.cible = angle;
    this.ressortsPlateaux = {};
    for (const cote of ["g", "d"])
      this.ressortsPlateaux[cote] = {
        pendule: Physique.oscillateur({ k: BAL_P.pend, zeta: BAL_P.amortissementPendule }),
        suspension: Physique.oscillateur({ k: BAL_P.raideurPlateau, zeta: BAL_P.amortissementPlateau }),
      };
    this.contenu(false);
  },
  /* glisser-déposer : depuis la réserve (depuis = null) ou depuis un plateau (depuis = {cote, id}).
     Lâché sur une moitié de la scène : ce plateau ; un jeton posé lâché hors de la balance est retiré. */
  glisser(evenement, item, depuis = null) {
    if (evenement.button > 0 || !item) return;
    const corps = this.corps,
      bal = $(".balanceEnsemble", corps),
      scene = $(".balScene", corps),
      pal = $(".balPal", corps),
      departX = evenement.clientX,
      departY = evenement.clientY;
    evenement.preventDefault(); // pas de sélection de texte ; le clic (clavier, ou sans glisser) reste
    let fant = null;
    /** Le plateau visé par la souris : « g », « d », « hors » (objet posé lâché hors de la balance) ou null. */
    const zone = e => {
      const cadre = scene.getBoundingClientRect();
      if (e.clientX >= cadre.left && e.clientX <= cadre.right && e.clientY >= cadre.top && e.clientY <= cadre.bottom)
        return e.clientX < cadre.left + cadre.width / 2 ? "g" : "d";
      return depuis ? "hors" : null;
    };
    /** Surligne le plateau visé (ou la réserve de jetons, pour « hors »). */
    const marquer = zoneVisee => {
      corps
        .querySelectorAll(".balZone")
        .forEach(zoneEl => zoneEl.classList.toggle("cible", zoneEl.dataset.cote === zoneVisee));
      pal.classList.toggle("cible", zoneVisee === "hors");
    };
    /** Pendant le glisser : crée le jeton qui suit la souris et surligne le plateau visé. */
    const bouge = e => {
      if (!fant) {
        if (Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
        this.glisse = true;
        bal.classList.add("glisse");
        depuis?.element?.classList.add("balanceElementLeve");
        fant = el(
          "div",
          { class: `balJt t${item.type} balFant` },
          item.type === "o" ? html.brut(iconeObjetHtml(item.lab)) : html`${this.etiquetteQuiGlisse(item)}`
        );
        document.body.append(fant);
      }
      e.preventDefault();
      fant.style.left = e.clientX + "px";
      fant.style.top = e.clientY + "px";
      marquer(zone(e));
    };
    /** Fin du glisser : pose, déplace ou retire le jeton selon l'endroit où il est lâché (« lache » : faux si le
     *  geste est annulé). */
    const finir = (e, lache) => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", haut);
      removeEventListener("pointercancel", annule);
      if (!fant) {
        if (lache && depuis) this.retirer(depuis.cote, depuis.id);
        return;
      } // simple clic sur un jeton posé : retiré
      fant.remove();
      bal.classList.remove("glisse");
      depuis?.element?.classList.remove("balanceElementLeve");
      marquer(null);
      setTimeout(() => (this.glisse = false), 0);
      if (!lache) return;
      const zoneVisee = zone(e),
        point = { x: e.clientX, y: e.clientY };
      if (!depuis) {
        if (zoneVisee === "g" || zoneVisee === "d") this.poser(item, zoneVisee, point);
      } else if (zoneVisee === "hors") this.retirer(depuis.cote, depuis.id);
      else if (zoneVisee && zoneVisee !== depuis.cote) this.deplacer(depuis.cote, depuis.id, zoneVisee, point);
    };
    const haut = e => finir(e, true),
      annule = e => finir(e, false);
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", haut);
    addEventListener("pointercancel", annule);
  },
  /* plateau plein : message et secousse de refus */
  refus(cote) {
    toast("Ce plateau est plein.", "warn");
    Physique.secouer(this.elementsDom?.sec[cote], { amplitude: 10 });
  },
  /* pt : point de l'écran où l'objet a été lâché (il en tombe) ; sans lui (clic, clavier), il tombe d'au-dessus du plateau */
  poser(x, cote = this.cote, point = null) {
    this.cote = cote;
    const objets = this[cote];
    if (objets.length >= BAL_P.max) return this.refus(cote);
    const objet = { ...x, id: this.nid++ };
    if (x.type === "m") {
      const inconnu = [...this.g, ...this.d].find(objet => objet.type === "m");
      objet.valeur = inconnu ? inconnu.valeur : 1 + Math.floor(Math.random() * 12);
    }
    objets.push(objet);
    this.chute(objet, cote, point);
    this.contenu();
  },
  retirer(cote, id) {
    this[cote] = this[cote].filter(objet => objet.id !== id);
    this.contenu();
  },
  /** Déplace un objet d'un plateau à l'autre. */
  deplacer(depart, id, vers, point = null) {
    const objet = this[depart].find(candidat => candidat.id === id);
    if (!objet) return;
    if (this[vers].length >= BAL_P.max) return this.refus(vers);
    this[depart] = this[depart].filter(autre => autre !== objet);
    this[vers].push(objet);
    this.cote = vers;
    this.chute(objet, vers, point);
    this.contenu();
  },
  total(liste) {
    return liste.reduce((somme, objet) => somme + objet.valeur, 0);
  },
  /** Écrit une masse (« 1,5 kg », « 250 g ») ou, en mode égalités, un nombre. */
  fmt(valeur) {
    if (this.prefs().mode === "nombres") return String(valeur);
    return valeur >= 1000 ? `${String(valeur / 1000).replace(".", ",")} kg` : `${valeur} g`;
  },
  /* ---------- simulation (boucle commune : coeur/physique.js) ---------- */
  /* angle d'équilibre du fléau (radians, positif : le côté droit descend) ; un objet en train de tomber ne compte pas encore */
  cible() {
    const pose = liste => liste.filter(objet => !objet.f || objet.f.pose),
      totalGauche = this.total(pose(this.g)),
      totalDroite = this.total(pose(this.d)),
      diff = totalDroite - totalGauche,
      max = Math.max(totalGauche, totalDroite, 1);
    return diff === 0 ? 0 : (Math.sign(diff) * Math.min(BAL_P.amax, 4 + (10 * Math.abs(diff)) / max) * Math.PI) / 180;
  },
  /* place d'un objet sur son plateau (repère du plateau : l'origine est son point d'attache) */
  place(i) {
    const w = 46;
    return [-2.5 * w + (i % 5) * w + w / 2, 128 - Math.floor(i / 5) * 40];
  },
  bout(cote, angle = this.ressortFleau.x) {
    const k = cote === "g" ? -1 : 1;
    return [BAL_P.centreX + k * BAL_P.L * Math.cos(angle), BAL_P.centreY + k * BAL_P.L * Math.sin(angle)];
  },
  versSvg(x, y) {
    return Physique.versSvg(this.svg, x, y);
  },
  /* l'objet vient d'être ajouté en dernier à son plateau : il tombe du point lâché (ou d'au-dessus), au moins de BAL_P.vol */
  chute(objet, cote, point) {
    if (Mouv.reduit() || !this.elementsDom) return;
    const [placeX, placeY] = this.place(this[cote].length - 1);
    let dx = 0,
      dy = -BAL_P.vol;
    if (point) {
      const [sourisX, sourisY] = this.versSvg(point.x, point.y),
        [boutX, boutY] = this.bout(cote);
      dx = sourisX - boutX - placeX;
      dy = sourisY - boutY - this.ressortsPlateaux[cote].suspension.x - placeY;
    }
    dy = Math.min(dy, -BAL_P.vol);
    dx = Math.max(-260, Math.min(260, dx));
    objet.f = { dx0: dx, dy0: dy, dy, vitesseY: 0, pose: false };
  },
  boucle() {
    if (this.ressortFleau) Physique.animer(this);
  },
  avant() {
    this.ressortFleau.cible = this.cible();
  },
  /** Un pas de simulation de durée « duree » : fléau, plateaux, objets qui tombent et rebondissent. */
  pas(duree) {
    const acc = this.ressortFleau.pas(duree);
    for (const cote of ["g", "d"]) {
      const plateau = this.ressortsPlateaux[cote];
      plateau.pendule.pas(duree, -acc * 0.5);
      plateau.suspension.pas(duree);
      for (const x of this[cote]) {
        const chute = x.f;
        if (!chute) continue;
        chute.vitesseY += BAL_P.G * duree;
        chute.dy += chute.vitesseY * duree;
        if (chute.dy >= 0) {
          // il touche le plateau : le plateau s'enfonce, le fléau reçoit un petit élan, l'objet rebondit
          const vitesse = chute.vitesseY;
          chute.dy = 0;
          chute.pose = true;
          plateau.suspension.v += Math.min(170, vitesse * 0.14);
          this.ressortFleau.v += (cote === "g" ? -1 : 1) * Math.min(vitesse, 900) * 1.2e-4;
          if (vitesse < 90) delete x.f;
          else chute.vitesseY = -vitesse * 0.42;
        }
      }
    }
  },
  /** Vrai quand tout est immobile : fléau, plateaux et objets. */
  repos() {
    return (
      this.ressortFleau.repos(4e-4, 3e-3) &&
      ["g", "d"].every(
        cote =>
          this.ressortsPlateaux[cote].pendule.repos(2e-3, 6e-3) &&
          this.ressortsPlateaux[cote].suspension.repos(0.05, 1) &&
          this[cote].every(objet => !objet.f)
      )
    );
  },
  /** Fige tout à sa position d'équilibre. */
  figer() {
    for (const cote of ["g", "d"]) {
      this[cote].forEach(objet => delete objet.f);
      this.ressortsPlateaux[cote].pendule.figer();
      this.ressortsPlateaux[cote].suspension.figer();
    }
    this.ressortFleau.cible = this.cible();
    this.ressortFleau.figer();
  },
  vivant() {
    return !!this.svg?.isConnected;
  },
  /* une image : seulement des transformations */
  dessiner() {
    const elements = this.elementsDom;
    if (!elements || !this.ressortFleau || !this.svg?.isConnected) return;
    const angle = this.ressortFleau.x,
      deuxDecimales = n => n.toFixed(2);
    elements.fleau.setAttribute(
      "transform",
      `rotate(${((angle * 180) / Math.PI).toFixed(3)} ${BAL_P.centreX} ${BAL_P.centreY})`
    );
    for (const cote of ["g", "d"]) {
      const [boutX, boutY] = this.bout(cote, angle),
        plateau = this.ressortsPlateaux[cote];
      elements.plateaux[cote].setAttribute(
        "transform",
        `translate(${deuxDecimales(boutX)} ${deuxDecimales(boutY + plateau.suspension.x)}) rotate(${((-plateau.pendule.x * 180) / Math.PI).toFixed(3)})`
      );
      elements.tot[cote].setAttribute("transform", `translate(${deuxDecimales(boutX)} ${deuxDecimales(boutY)})`);
      for (const x of this[cote]) {
        if (!x.element) continue;
        if (x.f) {
          x.element.setAttribute(
            "transform",
            `translate(${deuxDecimales(x.f.pose ? 0 : (x.f.dx0 * x.f.dy) / x.f.dy0)} ${deuxDecimales(x.f.dy)})`
          );
          x.sale = true;
        } else if (x.sale) {
          x.element.removeAttribute("transform");
          x.sale = false;
        }
      }
    }
  },
  /* ce qu'on lit sur un jeton posé : sa valeur, « ? » pour une masse inconnue tant qu'on ne la montre pas */
  etiquette(x) {
    if (x.type !== "m") return x.lab;
    return this.voir ? String(x.valeur) : "?";
  },
  /* ce qu'on lit sur le jeton qu'on fait glisser (une masse inconnue sans valeur reste « ? ») */
  etiquetteQuiGlisse(item) {
    if (item.type !== "m") return item.lab;
    return this.voir && item.valeur != null ? String(item.valeur) : "?";
  },
  /* ---------- contenu : seulement quand un objet est ajouté, déplacé ou retiré ---------- */
  objetHtml(x, i, cote) {
    const [placeX, placeY] = this.place(i),
      lab = this.etiquette(x);
    const sous =
      x.type === "o" && this.voir
        ? html`<text x="${placeX}" y="${placeY + 26}" class="balSous">${this.fmt(x.valeur)}</text>`
        : "";
    const dessin =
      x.type === "o"
        ? html.brut(dessinObjetHtml(lab, placeX, placeY))
        : html`<text x="${placeX}" y="${placeY}" class="balLab" style="font-size:${tailleDEtiquette(lab.length)}px">${lab}</text>`;
    return html`<g class="balIt t${x.type}" data-cote="${cote}" data-id="${x.id}"><title>Glisser vers l'autre plateau, ou hors de la balance pour retirer ; clic : retirer</title><rect
      x="${placeX - 21}" y="${placeY - 18}" width="42" height="36" rx="${x.type === "o" ? 18 : 6}"/>${dessin}${sous}</g>`;
  },
  /* le message sous la balance : la consigne, l'équilibre (avec les sommes s'il y a lieu), ou le côté qui descend */
  messageHtml(diff, egal, cote, sommes) {
    if (!this.g.length && !this.d.length) return html`Glissez des jetons sur les plateaux.`;
    if (diff === 0)
      return egal
        ? html`<b class="ok">Égalité : les deux côtés valent autant.${sommes}</b>`
        : html`<b class="ok">Équilibre : les deux plateaux ont la même masse.</b>`;
    return egal
      ? html`Le côté de <b>${cote}</b> est plus grand, l'autre est plus petit : le plateau de ${cote} descend.`
      : html`Le plateau de <b>${cote}</b> est plus lourd : il descend.`;
  },
  /** Réécrit les objets de chaque plateau, les totaux et le message ; « animer » relance la simulation. */
  contenu(animer = true) {
    if (!this.elementsDom) return;
    const preferences = this.prefs();
    for (const cotePlateau of ["g", "d"]) {
      const objets = this[cotePlateau],
        zoneObjets = this.elementsDom.objets[cotePlateau];
      zoneObjets.innerHTML = html`${objets.map((objet, i) => this.objetHtml(objet, i, cotePlateau))}`;
      zoneObjets.querySelectorAll(".balIt").forEach((element, i) => {
        const x = objets[i];
        x.element = element;
        x.sale = false;
        element.onpointerdown = evenement =>
          this.glisser(evenement, x, { cote: cotePlateau, id: x.id, element: element });
      });
    }
    const totalGauche = this.total(this.g),
      totalDroite = this.total(this.d),
      diff = totalDroite - totalGauche,
      cache = [...this.g, ...this.d].some(objet => objet.type === "m") && !this.voir;
    for (const cotePlateau of ["g", "d"]) {
      const total = this.elementsDom.tot[cotePlateau].firstElementChild,
        objets = this[cotePlateau];
      const inconnu = objets.some(objet => objet.type === "m") && !this.voir,
        totalDuPlateau = cotePlateau === "g" ? totalGauche : totalDroite,
        valeur = inconnu ? "?" : this.fmt(totalDuPlateau);
      total.textContent = preferences.totaux ? valeur : "";
    }
    /* mode « Égalités » : des nombres, pas des masses ; les sommes ne sont données que si aucun « ? » n'est caché */
    const message = $("#balMsg", this.corps),
      egal = preferences.mode === "nombres",
      cote = diff < 0 ? "gauche" : "droite";
    const sommes = preferences.totaux && !cache ? ` ${totalGauche} = ${totalDroite}.` : "";
    if (message) message.innerHTML = this.messageHtml(diff, egal, cote, sommes);
    this.dessiner();
    if (animer) this.boucle();
  },
};

export { Balance };

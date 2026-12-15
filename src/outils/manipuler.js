/* Outils à manipuler : les Boîtes de 10, et le cadre commun de la Balance des nombres, du Triangle des opérations et
   des Réglettes.
   Couche : fonctions (outils/). Emploie aussi tableaux/ (Tableau.oublierManipuler : le tableau blanc oublie la
     fenêtre quand elle se vide).
   Données : lit et écrit la section « manipuler » des préférences ; mpPrefs borne les réglages relus.
   Accroches : les trois autres outils s'inscrivent ici (Manipuler.declarerOutil) ; Manipuler.glisser est le
     glisser-déposer employé aussi par la droite graduée, le tableau des nombres et le tableau de numération.
   Pourquoi ainsi (demandes et décisions d'origine) :
   OUTILS À MANIPULER : trois fenêtres d'outil
   indépendantes, à glisser-déposer au doigt ou à la souris :
   · Boîtes de 10 (ce module) : des jetons de couleur à glisser depuis la réserve dans les cases ; le jeton « tombe »
     dans sa case (petite chute, puis il s'écrase et rebondit) ; boîtes en ligne de 10 ou en double colonne de 5 ;
     plusieurs couleurs de jetons ; un jeton lâché ailleurs dans la fenêtre y reste, un jeton remis dans la réserve
     disparaît ; un clic sur une pile remplit la case libre suivante.
   · Balance des nombres (outils/balance-nombres.js) : un poids accroché au crochet n vaut n ; le fléau penche et oscille
     comme une vraie balance (ressort amorti), les poids se balancent ; « Caler » tient le fléau à l'horizontale.
   · Triangle des opérations (outils/triangle-operations.js) : un nombre sur chaque sommet ; rouler le triangle fait
     tourner les symboles (a + b = c ; b = c − a ; c − a = b) ; le retourner échange les deux parties.
   · Réglettes Cuisenaire (outils/reglettes.js, ajoutées le soir du 17 novembre) : réglettes de 1 à 10 aux couleurs du
     commerce, posées sur un tapis d'unités, aimantées bout à bout en trains ; comparer, escalier, règle graduée.
   Commun (Manipuler) : la fenêtre (Panneaux : ligne de réglages, actions, ↶ et « Tout enlever »), le glisser-déposer
   (Manipuler.glisser : copie fixe .mpVol qui suit le doigt ou la souris ; un appui sans déplacement est un clic),
   l'état prefs.manipuler = {boites:{n, forme, couleurs, cases, libres, voir}, balance:{…}, triangle:{…}, reglettes:{…}} (couleurs :
   numéros dans MP_COUL ; cases : n tableaux de 10 numéros de couleur ou null ; libres : [{x, y, couleur}] en fractions de la
   zone) et l'historique ↶ de chaque outil (Ctrl+Z dans sa fenêtre). */
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { declarerIcones, svg } from "../coeur/icones.js";
import { Prefs } from "../coeur/preferences.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerOutils } from "./outils.js";
import { Tableau } from "../tableaux/tableaux.js";
import { Fenetres } from "../coeur/fenetres.js";

const MP_COUL = ["#d23b3b", "#2f6fd6", "#f0b400", "#2a8f51", "#e0761e", "#7048c2"];
const MP_COUL_NOM = ["rouge", "bleu", "jaune", "vert", "orange", "violet"];
declarerIcones({
  manipuler:
    '<circle cx="6.5" cy="6.5" r="3"/><circle cx="6.5" cy="17.5" r="3"/><path d="M17 3.5 21.5 11h-9z"/><path d="M13 15h8M13 19h8"/>',
  boitesDix:
    '<rect x="2.5" y="7.5" width="19" height="9" rx="1.6"/><path d="M6.3 7.5v9M10.1 7.5v9M13.9 7.5v9M17.7 7.5v9"/>' +
    '<circle cx="4.4" cy="12" r="1.1" fill="currentColor"/><circle cx="8.2" cy="12" r="1.1" fill="currentColor"/>',
  triangleOps: '<path d="M12 3.5 21.5 19.5h-19z"/><path d="M10 14.5h4M12 12.5v4"/>',
  balanceNb:
    '<path d="M12 5v14M8 20h8M3 8h18"/><path d="M6 8v3M18 8v5"/><rect x="4" y="11" width="4" height="4" rx="1"/><rect x="16" y="13" width="4" height="4" rx="1"/>',
});
/* les trois fenêtres (id du panneau, nom et pictogramme dans le menu Outils, taille d'ouverture en rem) */
const MP_FEN = {
  boites: {
    id: "boitesDix",
    rang: 140, // place dans la liste des outils
    nom: "Boîtes de 10",
    icone: "boitesDix",
    desc: "Jetons de couleur à glisser dans les cases",
    largeur: 64,
    h: 40,
  },
  balance: {
    id: "balanceNb",
    rang: 150, // place dans la liste des outils
    nom: "Balance des nombres",
    icone: "balanceNb",
    desc: "Un poids sur 3 et un sur 5 équilibrent un poids sur 8",
    largeur: 60,
    h: 42,
  },
  triangle: {
    id: "triangleOps",
    rang: 160, // place dans la liste des outils
    nom: "Triangle des opérations",
    icone: "triangleOps",
    desc: "Le faire rouler : + et −, × et ÷, place du signe =",
    largeur: 64,
    h: 42,
  },
  reglettes: {
    id: "reglettes",
    rang: 170, // place dans la liste des outils
    nom: "Réglettes Cuisenaire",
    icone: "reglettes",
    desc: "Les nombres de 1 à 10 en longueurs de couleur : trains, écarts, escalier",
    largeur: 70,
    h: 44,
  },
};
/* la bulle de la zone de chaque outil (le « ? » ajoute une bulle par action, ↶ et la corbeille) */
const MP_ZONE = {
  boites: {
    sur: ".mpRes",
    texte: "Un jeton : un clic le place dans la case libre suivante, ou le glisser dans une case.",
  },
  balance: { sur: ".blRes", texte: "Un poids : le glisser jusqu'à un crochet, ou cliquer sur un crochet." },
  triangle: { sur: ".trRes", texte: "Un nombre : le glisser sur un sommet du triangle." },
  reglettes: {
    sur: ".rgBoite",
    texte: "Une réglette : un clic la place au bout du dernier train, ou la glisser sur le tapis.",
  },
};
/* les trois autres outils de la fenêtre (balance, triangle, réglettes) s'y inscrivent à leur chargement :
   Manipuler.declarerOutil(id, objet, normaliser) ; « boites » est écrit ici */
const OUTILS_INSCRITS = {};
/** Réglages de départ des outils à manipuler (Boîtes de 10, Balance des nombres, Triangle, Réglettes), par outil. */
const MP_DEFAUT = {
  boites: { n: 2, forme: "ligne", couleurs: [0, 1], cases: [], libres: [], voir: false },
  balance: { gauche: [], droite: [], cale: false, voir: true },
  triangle: { ops: "add", valeurs: [null, null, null], rotation: 0, estRetourne: 0, autre: "" },
  reglettes: {
    reglettes: [],
    gamme: 10,
    afficherNombres: true,
    unites: false,
    quad: true,
    regle: false,
    calc: false,
    comparer: false,
  },
};
/* un nombre entier entre deux bornes, sinon la valeur par défaut */
const entierBorne = (nombre, mini, maxi, defaut) =>
  Number.isInteger(nombre) && nombre >= mini && nombre <= maxi ? nombre : defaut;
/* les réglages des boîtes de 10, bornés */
function bornerLesBoites(reglBoites) {
  // Boîtes de 10 : de 1 à 10 boîtes, en ligne ou en colonnes, et au moins une couleur de jeton
  reglBoites.n = entierBorne(reglBoites.n, 1, 10, 2);
  reglBoites.forme = reglBoites.forme === "colonnes" ? "colonnes" : "ligne";
  reglBoites.couleurs = [
    ...new Set(
      (Array.isArray(reglBoites.couleurs) ? reglBoites.couleurs : []).filter(
        teinte => entierBorne(teinte, 0, MP_COUL.length - 1, -1) >= 0
      )
    ),
  ];
  if (!reglBoites.couleurs.length) reglBoites.couleurs = [0];
  // les jetons posés : dix cases par boîte, vides ou d'une couleur connue
  const cases = Array.isArray(reglBoites.cases) ? reglBoites.cases : [];
  reglBoites.cases = Array.from({ length: reglBoites.n }, (_, i) =>
    Array.from({ length: 10 }, (_, k) => {
      const pastille = cases[i]?.[k];
      return entierBorne(pastille, 0, MP_COUL.length - 1, null);
    })
  );
  // les jetons lâchés hors des boîtes : leur place est une part de la zone (entre 0 et 1), 200 au plus
  reglBoites.libres = (Array.isArray(reglBoites.libres) ? reglBoites.libres : [])
    .filter(
      j => j && Number.isFinite(j.x) && Number.isFinite(j.y) && entierBorne(j.couleur, 0, MP_COUL.length - 1, -1) >= 0
    )
    .slice(0, 200)
    .map(j => ({ x: Math.max(0, Math.min(1, j.x)), y: Math.max(0, Math.min(1, j.y)), couleur: j.couleur }));
  reglBoites.voir = !!reglBoites.voir;
}
/* les réglages de la balance des nombres, bornés */
function bornerLaBalance(reglBalance) {
  // Balance des nombres : jusqu'à 60 poids, de 1 à 10, de chaque côté
  const cote = liste =>
    (Array.isArray(liste) ? liste : []).filter(nombre => entierBorne(nombre, 1, 10, 0)).slice(0, 60);
  reglBalance.gauche = cote(reglBalance.gauche);
  reglBalance.droite = cote(reglBalance.droite);
  reglBalance.cale = !!reglBalance.cale;
  reglBalance.voir = reglBalance.voir !== false;
}
/* les réglages du triangle des opérations, bornés */
function bornerLeTriangle(reglTriangle) {
  // Triangle des opérations : additions ou multiplications, triangle roulé (0 à 2) et retourné (0 ou 1), nombres jusqu'à 9999 ou « ? »
  reglTriangle.ops = reglTriangle.ops === "mul" ? "mul" : "add";
  reglTriangle.rotation = entierBorne(reglTriangle.rotation, 0, 2, 0);
  reglTriangle.estRetourne = entierBorne(reglTriangle.estRetourne, 0, 1, 0);
  reglTriangle.valeurs = Array.from({ length: 3 }, (_, i) => {
    const valeur = Array.isArray(reglTriangle.valeurs) ? reglTriangle.valeurs[i] : null;
    return valeur === "?" ? "?" : entierBorne(valeur, 0, 9999, null);
  });
  reglTriangle.autre = /^\d{0,4}$/.test(String(reglTriangle.autre ?? "")) ? String(reglTriangle.autre ?? "") : "";
}
/* réglages relus et bornés (un fichier de séance peut venir d'ailleurs) */
function mpPrefs(reglages) {
  reglages = reglages && typeof reglages === "object" ? reglages : {};
  // chaque outil part de ses réglages par défaut, complétés par ceux du fichier
  const reglBoites = { ...MP_DEFAUT.boites, ...(reglages.boites || {}) },
    reglBalance = { ...MP_DEFAUT.balance, ...(reglages.balance || {}) },
    reglTriangle = { ...MP_DEFAUT.triangle, ...(reglages.triangle || {}) };
  bornerLesBoites(reglBoites);
  bornerLaBalance(reglBalance);
  bornerLeTriangle(reglTriangle);
  // les réglettes ont leur propre bornage, inscrit par l'outil lui-même
  return {
    boites: reglBoites,
    balance: reglBalance,
    triangle: reglTriangle,
    reglettes: OUTILS_INSCRITS.reglettes.normaliser(reglages.reglettes),
  };
}
/* un bouton de la capsule d'un outil : l'action principale avec son nom, les autres en icône */
const boutonDAction = action => {
  const allume = action.on ? " on" : "";
  if (action.prim)
    return (
      `<button type="button" class="btn actionPrincipale${allume}" id="${action.id}" ` +
      `title="${esc(action.title)}">${svg(action.icone, "iconeSvg iconeDansTexte")}${esc(action.nom)}</button>`
    );
  return (
    `<button type="button" class="btnIc${allume}" id="${action.id}" title="${esc(action.title)}" ` +
    `aria-label="${esc(action.nom)}">${svg(action.icone)}</button>`
  );
};
/** La fenêtre commune des outils à manipuler, et leur glisser-déposer. `Manipuler.declarerOutil` y inscrit un outil ; `Manipuler.glisser` déplace un élément au doigt ou à la souris. */
const Manipuler = {
  reglagesLus: null,
  _raw: undefined,
  hist: { boites: [], balance: [], triangle: [], reglettes: [] },
  /** Un outil de la fenêtre s'inscrit : son objet, et (réglettes) la fonction qui borne ses réglages relus d'un fichier.
   *  @param {string} id boites, balance, triangle ou reglettes @param {object} def l'objet de l'outil
   *  @param {(brut: object) => object} [normaliser] */
  declarerOutil(id, defaut, normaliser) {
    if (OUTILS_INSCRITS[id]) throw new Error(`Manipuler : l'outil « ${id} » est déjà inscrit`);
    OUTILS_INSCRITS[id] = { def: defaut, normaliser };
  },
  def(outil) {
    return outil === "boites" ? Boites10 : OUTILS_INSCRITS[outil]?.def;
  },
  /* réglages relus et bornés (un fichier de séance peut venir d'ailleurs ; anciennes versions : prefs.tableau) */
  lireReglages() {
    const toutesPrefs = Prefs.lire(),
      raw = toutesPrefs.manipuler ?? toutesPrefs.tableau?.manipuler;
    if (!this.reglagesLus || raw !== this._raw) {
      this.reglagesLus = mpPrefs(raw);
      this._raw = raw;
    }
    return this.reglagesLus;
  },
  /* ce que ↶ remet (pas l'affichage du nombre ou de l'égalité, ni les couleurs de la réserve) */
  contenu(outil, reglages = this.lireReglages()) {
    const x = reglages[outil];
    if (outil === "boites") return { n: x.n, forme: x.forme, cases: x.cases, libres: x.libres };
    if (outil === "balance") return { gauche: x.gauche, droite: x.droite, cale: x.cale };
    if (outil === "reglettes") return { reglettes: x.reglettes };
    return { valeurs: x.valeurs, rotation: x.rotation, estRetourne: x.estRetourne, ops: x.ops };
  },
  /** Modifie les réglages (« modification » reçoit leur objet), garde de quoi annuler (↶) et enregistre. */
  regler(modification) {
    const reglages = this.lireReglages(),
      avant = {};
    for (const outil in MP_FEN) avant[outil] = JSON.stringify(this.contenu(outil, reglages));
    modification(reglages);
    const changes = Object.keys(MP_FEN).filter(outil => JSON.stringify(this.contenu(outil, reglages)) !== avant[outil]);
    changes.forEach(outil => {
      this.hist[outil].push(avant[outil]);
      if (this.hist[outil].length > 80) this.hist[outil].shift();
    });
    const n = mpPrefs(reglages); // relu et borné (ex. une boîte de plus : ses 10 cases vides)
    Prefs.ecrire({ manipuler: n });
    Tableau.oublierManipuler();
    this._raw = Prefs.lire().manipuler;
    this.reglagesLus = this._raw === n ? n : null;
    changes.forEach(outil => this.majHisto(outil));
  },
  /* le clavier (flèches du triangle, Ctrl+Z) va à la fenêtre touchée en dernier, tant qu'on n'a pas touché ailleurs */
  actif: null,
  /** Le clavier : Ctrl+Z annule, et l'outil actif reçoit ses touches (flèches du triangle). */
  clavier(evenement) {
    const outil = this.actif;
    if (!outil || !this.ouvert(outil) || evenement.target.closest?.("input, textarea, select, [contenteditable]"))
      return;
    if ((evenement.ctrlKey || evenement.metaKey) && !evenement.shiftKey && evenement.key.toLowerCase() === "z") {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      this.annuler(outil);
      return;
    }
    if (!evenement.ctrlKey && !evenement.metaKey && !evenement.altKey && this.def(outil).touche?.(evenement)) {
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
    }
  },
  /* la fenêtre d'un outil */
  /* cherché dans la fenêtre vivante : la copie qui joue la sortie d'une fenêtre fermée (coeur/animations.js) garde les
     identifiants de son contenu pendant 200 ms : sans cette recherche, une réouverture immédiate se dessinerait dans l'ancienne copie */
  fond(outil) {
    const fond = document.getElementById("p-" + MP_FEN[outil].id)?.querySelector("#mpF-" + outil);
    return fond?.isConnected ? fond : null;
  },
  trouver(outil, selection) {
    return this.fond(outil)?.querySelector(selection) ?? null;
  },
  ouvert(outil) {
    return !!this.fond(outil);
  },
  /** Ouvre (ou ferme) la fenêtre de l'outil « outil ». */
  ouvrir(outil) {
    const fenetreDef = MP_FEN[outil],
      definition = this.def(outil);
    Fenetres.declarerMini(fenetreDef.id); // fenêtre d'outil (coeur/fenetres.js, chargé après ce module) : poignée, réduire, charte des outils
    Panneaux.basculer(
      fenetreDef.id,
      { titre: fenetreDef.nom, icone: fenetreDef.icone, largeur: fenetreDef.largeur, h: fenetreDef.h, agrandir: true },
      (corps, fenetre) => {
        corps.classList.add("mpCorps");
        corps.style.setProperty("--cd", MP_COUL[0]);
        corps.innerHTML = `<div class="mpFond mp-${outil}" id="mpF-${outil}"></div>`;
        this.monterEnTete(outil, fenetre);
        fenetre.addEventListener("fermeture", () => {
          definition.quitter?.();
          delete this.tiroirs[outil];
          if (this.actif === outil) this.actif = null;
        });
        this.actif = outil;
        this.rendre(outil);
      }
    );
  },
  tiroirs: {},
  fenetre(outil) {
    return document.getElementById("p-" + MP_FEN[outil].id);
  },
  /* l'en-tête dans le gabarit : ↶ et la corbeille (tout enlever), le tiroir ⚙ des réglages de l'outil (s'il en a) et « ? » ; les actions sont dans la capsule */
  monterEnTete(outil, fenetre) {
    const definition = this.def(outil);
    Panneaux.commandes(
      fenetre,
      `<button type="button" class="btnIc mpAnn" title="Annuler (Ctrl+Z)" aria-label="Annuler">${svg("annuler")}</button>` +
        `<button type="button" class="btnIc danger mpVid" title="Tout enlever (annuler remet tout)" aria-label="Tout enlever">${svg("corbeille")}</button>`
    );
    fenetre.querySelector(".mpAnn").onclick = () => this.annuler(outil);
    fenetre.querySelector(".mpVid").onclick = () => this.vider(outil);
    if (definition.options)
      this.tiroirs[outil] = Panneaux.tiroir(fenetre, {
        nom: "Réglages de l'outil",
        construire: tiroir => {
          tiroir.innerHTML = "";
          definition.options(tiroir);
        },
      });
    Panneaux.aide(fenetre, () => this.bulles(outil));
  },
  /* une bulle par commande : la zone de l'outil, ses actions, ↶, la corbeille et l'écrou */
  bulles(outil) {
    const actions = this.def(outil).actions?.() || [];
    return [
      MP_ZONE[outil],
      ...actions.map(action => ({ sur: "#" + action.id, texte: action.title })),
      { sur: ".mpAnn", texte: "Annuler le dernier geste (Ctrl+Z)." },
      { sur: ".mpVid", texte: "Tout enlever : ↶ remet tout." },
      ...(this.tiroirs[outil] ? [{ sur: ".boutonReglagesPanneau", texte: "Réglages de l'outil." }] : []),
    ];
  },
  /* redessine l'outil et sa ligne de réglages */
  rendre(outil) {
    const fond = this.fond(outil);
    if (!fond) return;
    this.def(outil).rendre(fond);
    this.barre(outil);
  },
  barre(outil) {
    this.tiroirs[outil]?.rendre();
    this.acts(outil);
  },
  /* la capsule : les actions de l'outil (la première marquée « prim » en action principale, les autres en icônes) */
  acts(outil) {
    const fenetre = this.fenetre(outil);
    if (!fenetre) return;
    const actions = this.def(outil).actions?.() || [];
    Panneaux.capsule(fenetre, actions.map(boutonDAction).join(""));
    actions.forEach(action => {
      const x = fenetre.querySelector("#" + action.id);
      if (x) x.onclick = () => action.faire();
    });
    this.majHisto(outil);
  },
  majHisto(outil) {
    const boutonAnnuler = this.fenetre(outil)?.querySelector(".mpAnn");
    if (boutonAnnuler) boutonAnnuler.disabled = !this.hist[outil].length;
  },
  /** ↶ : remet l'état d'avant la dernière modification de l'outil. */
  annuler(outil) {
    const ancien = this.hist[outil].pop();
    if (!ancien) return;
    const reglages = this.lireReglages();
    Object.assign(reglages[outil], JSON.parse(ancien));
    Prefs.ecrire({ manipuler: reglages });
    this.reglagesLus = null;
    this.def(outil).reprendre?.();
    this.rendre(outil);
  },
  /** Tout enlever : vide l'outil (avec de quoi annuler). */
  vider(outil) {
    this.regler(reglages => {
      if (outil === "boites") {
        reglages.boites.cases = reglages.boites.cases.map(rangee => rangee.map(() => null));
        reglages.boites.libres = [];
      } else if (outil === "balance") {
        reglages.balance.gauche = [];
        reglages.balance.droite = [];
      } else if (outil === "reglettes") reglages.reglettes.reglettes = [];
      else reglages.triangle.valeurs = [null, null, null];
    });
    this.def(outil).apresVider?.();
    this.def(outil).reprendre?.();
    this.rendre(outil);
  },
  /* Glisser-déposer commun aux trois outils. o = {html, w, h (px de la copie), poser(x, y, e) → vrai si l'objet est posé
     (l'outil anime alors l'arrivée et la copie disparaît tout de suite), clic() (appui sans déplacement), bouge(e)}.
     Lâché sans être posé : la copie s'efface en rapetissant. */
  glisser(evenement, geste) {
    if (evenement.button > 0) return;
    evenement.preventDefault();
    const departX = evenement.clientX,
      departY = evenement.clientY,
      departT = performance.now();
    let parti = false,
      copie = null,
      vitesseX = 0,
      ancienX = departX,
      ancienT = departT;
    const placer = (x, y) => {
      copie.style.transform = `translate(${x - geste.w / 2}px, ${y - geste.h / 2}px)`;
    };
    /** Le glissement commence : une copie de l'objet suit la souris. */
    const partir = () => {
      parti = true;
      geste.depart?.();
      copie = el("div", { class: "mpVol", "aria-hidden": "true" }, geste.html);
      Object.assign(copie.style, { width: geste.w + "px", height: geste.h + "px" });
      document.body.append(copie);
      placer(departX, departY);
      if (!Mouv.reduit())
        copie.firstElementChild?.animate([{ scale: "1" }, { scale: "1.14" }], {
          duration: 140,
          easing: "ease-out",
          fill: "forwards",
        });
    };
    /** Pendant le geste : la copie suit la souris (le glissement ne commence qu'au-delà de 6 pixels). */
    const bouge = e => {
      if (!parti && Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
      if (!parti) partir();
      const instant = performance.now();
      if (instant > ancienT) vitesseX = ((e.clientX - ancienX) / (instant - ancienT)) * 1000;
      ancienX = e.clientX;
      ancienT = instant;
      placer(e.clientX, e.clientY);
      geste.bouge?.(e);
    };
    /** Fin du geste : un appui sans déplacement est un clic ; sinon l'objet est posé, ou la copie s'efface. */
    const fin = e => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      if (!parti) {
        if (e.type === "pointerup" && performance.now() - departT < 600) geste.clic?.();
        return;
      }
      const pose = e.type === "pointerup" && geste.poser(e.clientX, e.clientY, { vitesseX: vitesseX });
      if (pose || Mouv.reduit()) copie.remove();
      else
        copie.animate(
          [
            { opacity: 1, transform: copie.style.transform },
            { opacity: 0, transform: copie.style.transform + " scale(.4)" },
          ],
          { duration: 200, easing: "ease-in", fill: "forwards" }
        ).onfinish = () => copie.remove();
      if (!pose) geste.annule?.();
    };
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },
  /* cible sous le doigt, la copie qui glisse étant transparente aux clics */
  sous(x, y) {
    return document.elementFromPoint(x, y);
  },
};

/* ---------- Boîtes de 10 ---------- */
/* « 3 rouges » : le nombre de jetons d'une couleur, son nom accordé */
const jetonsDeCouleur = (nombre, numero) => {
  const nom = MP_COUL_NOM[numero];
  return `${nombre} ${nom}${nombre > 1 && !/s$/.test(nom) ? "s" : ""}`;
};
/** Les boîtes de 10 jetons (outil de manipulation, dans Manipuler). */
const Boites10 = {
  lireReglages() {
    return Manipuler.lireReglages().boites;
  },
  regler(modification) {
    Manipuler.regler(reglages => modification(reglages.boites));
  },
  /* ordre de remplissage d'une boîte : de gauche à droite (ligne), colonne après colonne (double colonne de 5) */
  jeton(teinte, cls = "", attrs = "", style = "") {
    return `<i class="manipulerJeton${cls}" style="--j:${MP_COUL[teinte]}${style}"${attrs}></i>`;
  },
  /* une case d'une boîte : vide, ou avec son jeton (qu'on peut reprendre) */
  caseDeBoite(teinte, boite, indice) {
    const jeton = teinte == null ? "" : this.jeton(teinte, "", ` data-boite-numero="${boite}" data-k="${indice}"`);
    return `<div class="mpCase" data-k="${indice}">${jeton}</div>`;
  },
  /** Dessine la fenêtre des boîtes : réserve de jetons, boîtes et total. */
  rendre(fond) {
    const reglages = this.lireReglages();
    fond.innerHTML =
      `<div class="manipulerBoites" data-tour="manipuler.boites">
      <div class="mpRes" role="group" aria-label="Réserve de ` +
      `jetons">${reglages.couleurs
        .map(
          teinte =>
            `<button type="button" class="mpPile" ` +
            `data-pile-couleur="${teinte}" ` +
            `title="Jeton ${MP_COUL_NOM[teinte]} : le glisser dans une case (un clic : la case libre suivante)" ` +
            `aria-label="Jeton ${MP_COUL_NOM[teinte]}">${this.jeton(teinte)}${this.jeton(teinte)}${this.jeton(teinte)}</button>`
        )
        .join("")}
        <span class="mpResN">Réserve</span></div>
      <div class="mpScene"><div class="mpBoites ${reglages.forme}">${reglages.cases
        .map(
          (rangee, i) =>
            `<div class="mpBoite" data-boite-numero="${i}" ` +
            `role="group" aria-label="Boîte ${i + 1} : ${rangee.filter(teinte => teinte != null).length} ` +
            `jetons">${rangee.map((teinte, indice) => this.caseDeBoite(teinte, i, indice)).join("")}</div>`
        )
        .join("")}</div>
        <div class="mpTotal${reglages.voir ? "" : " cache"}" aria-live="polite">${reglages.voir ? this.phrase() : ""}</div></div>
      <div class="mpLibres">${reglages.libres.map((j, i) => this.jeton(j.couleur, " libre", ` data-jeton-libre="${i}"`, `;left:${j.x * 100}%;top:${j.y * 100}%`)).join("")}</div>
    </div>`;
    this.taille(fond);
    this.brancher(fond);
    if (!fond._mpRo) {
      fond._mpRo = new ResizeObserver(() => {
        if (fond.isConnected) this.taille(fond);
      });
      fond._mpRo.observe(fond);
    }
  },
  /* taille d'une case : la disposition des boîtes (k par rangée) qui donne les plus grandes cases */
  taille(fond) {
    const scene = $(".mpScene", fond),
      conteneur = $(".mpBoites", fond);
    if (!scene || !conteneur) return;
    const reglages = this.lireReglages(),
      largeur = scene.clientWidth - 24,
      hauteur = scene.clientHeight - (reglages.voir ? 70 : 24),
      ligne = reglages.forme === "ligne";
    const [largeurCase, hauteurCase] = ligne ? [10 + 1.1, 1 + 0.95] : [2 + 0.95, 5 + 1.1];
    let best = { taille: 0, k: 1 };
    for (let k = 1; k <= reglages.n; k++) {
      const rangees = Math.ceil(reglages.n / k),
        unite = Math.min(largeur / (k * largeurCase), hauteur / (rangees * hauteurCase));
      if (unite > best.taille) best = { taille: unite, k };
    }
    const unite = Math.max(22, Math.min(96, best.taille));
    fond.style.setProperty("--mpC", unite + "px");
    conteneur.style.gridTemplateColumns = `repeat(${best.k}, auto)`;
  },
  /** Branche les glissements : de la réserve vers les boîtes, d'une case à l'autre. */
  brancher(fond) {
    fond.querySelectorAll(".mpPile").forEach(
      pioche =>
        (pioche.onpointerdown = evenement => {
          const teinte = +pioche.dataset.pileCouleur;
          Manipuler.glisser(evenement, {
            html: this.jeton(teinte),
            ...this.dim(),
            poser: (x, y) => this.poser({ couleur: teinte }, x, y),
            clic: () => this.ajouter(teinte, pioche),
          });
        })
    );
    fond.querySelectorAll(".mpCase .manipulerJeton, .manipulerJeton.libre").forEach(
      j =>
        (j.onpointerdown = evenement => {
          const src =
              j.dataset.jetonLibre != null
                ? { indiceLibre: +j.dataset.jetonLibre }
                : { indiceBoite: +j.dataset.boiteNumero, k: +j.dataset.k },
            teinte =
              j.dataset.jetonLibre != null
                ? this.lireReglages().libres[src.indiceLibre].couleur
                : this.lireReglages().cases[src.indiceBoite][src.k];
          Manipuler.glisser(evenement, {
            html: this.jeton(teinte),
            ...this.dim(),
            depart: () => j.classList.add("pris"),
            annule: () => j.classList.remove("pris"),
            poser: (x, y) => this.poser({ couleur: teinte, ...src }, x, y),
          });
        })
    );
  },
  /** La taille (largeur, hauteur) d'un jeton, d'après la taille des cases de la fenêtre. */
  dim() {
    const unite =
      parseFloat(getComputedStyle(Manipuler.fond("boites") || document.body).getPropertyValue("--mpC")) || 48;
    return { w: unite * 0.82, h: unite * 0.82 };
  },
  /* lâcher un jeton en (x, y) : dans une boîte (la case visée si elle est libre, sinon la case libre la plus proche de la
     boîte), dans la réserve (il disparaît), ailleurs sur le tableau (il y reste) ; src : {c} (nouveau), {c, b, k} ou {c, l} */
  poser(src, x, y) {
    // l'élément qui se trouve sous le doigt au moment du lâcher
    const e = Manipuler.sous(x, y),
      boite = e?.closest?.(".mpBoite"),
      zoneBoites = Manipuler.trouver("boites", ".manipulerBoites");
    // un jeton qui vient d'une case ou du tableau est d'abord retiré de sa place d'origine
    const retirer = reglages => {
      if (src.indiceLibre != null) reglages.libres.splice(src.indiceLibre, 1);
      else if (src.indiceBoite != null) reglages.cases[src.indiceBoite][src.k] = null;
    };
    // lâché sur une boîte : la case visée si elle est libre (ou si c'est la sienne), sinon la case libre la plus proche ; boîte pleine : elle se secoue
    if (boite) {
      const i = +boite.dataset.boiteNumero,
        casesEl = [...boite.querySelectorAll(".mpCase")],
        reglages = this.lireReglages();
      const libre = k => reglages.cases[i][k] == null || (src.indiceBoite === i && src.k === k);
      let k = e.closest(".mpCase") && libre(+e.closest(".mpCase").dataset.k) ? +e.closest(".mpCase").dataset.k : -1;
      if (k < 0) {
        let plusProche = Infinity;
        casesEl.forEach((cel, numero) => {
          if (!libre(numero)) return;
          const cadre = cel.getBoundingClientRect(),
            distance = Math.hypot(cadre.left + cadre.width / 2 - x, cadre.top + cadre.height / 2 - y);
          if (distance < plusProche) {
            plusProche = distance;
            k = numero;
          }
        });
      }
      if (k < 0) {
        Physique.secouer(boite);
        toast("Cette boîte est pleine.", "warn");
        return false;
      }
      this.regler(reglages => {
        retirer(reglages);
        reglages.cases[i][k] = src.couleur;
      });
      this.apres();
      this.tomber(
        Manipuler.trouver("boites", `.mpBoite[data-boite-numero="${i}"] .mpCase[data-k="${k}"] .manipulerJeton`),
        x,
        y
      );
      return true;
    }
    // lâché dans la réserve ou hors de la zone des boîtes : un jeton déjà posé disparaît
    if (!zoneBoites || e?.closest?.(".mpRes") || !zoneBoites.contains(e)) {
      if (src.indiceBoite != null || src.indiceLibre != null) {
        this.regler(retirer);
        this.apres();
      }
      return false;
    }
    // lâché dans la zone des boîtes mais hors d'une boîte : le jeton y reste, à une place gardée en proportion de la zone
    const cadre = zoneBoites.getBoundingClientRect(),
      partX = Math.max(0.01, Math.min(0.99, (x - cadre.left) / cadre.width)),
      partY = Math.max(0.01, Math.min(0.99, (y - cadre.top) / cadre.height));
    let n = 0;
    this.regler(reglages => {
      retirer(reglages);
      reglages.libres.push({ x: partX, y: partY, couleur: src.couleur });
      n = reglages.libres.length - 1;
    });
    this.apres();
    this.tomber(Manipuler.trouver("boites", `.manipulerJeton.libre[data-jeton-libre="${n}"]`), x, y, true);
    return true;
  },
  /* un clic sur une pile : le jeton vole jusqu'à la case libre suivante et y tombe */
  ajouter(teinte, pile) {
    const reglages = this.lireReglages();
    let i = -1,
      k = -1;
    for (let numeroBoite = 0; numeroBoite < reglages.n && i < 0; numeroBoite++) {
      const place = reglages.cases[numeroBoite].findIndex(pastille => pastille == null);
      if (place >= 0) {
        i = numeroBoite;
        k = place;
      }
    }
    if (i < 0) {
      Physique.secouer(Manipuler.trouver("boites", ".mpBoites"));
      return toast("Toutes les boîtes sont pleines : ajoutez une boîte (Boîtes +).", "warn");
    }
    const cadre = pile.getBoundingClientRect();
    this.regler(reglages => {
      reglages.cases[i][k] = teinte;
    });
    this.apres();
    this.tomber(
      Manipuler.trouver("boites", `.mpBoite[data-boite-numero="${i}"] .mpCase[data-k="${k}"] .manipulerJeton`),
      cadre.left + cadre.width / 2,
      cadre.top + cadre.height / 2,
      false,
      true
    );
  },
  apres() {
    const fond = Manipuler.fond("boites");
    if (fond) this.rendre(fond);
  },
  /* le jeton arrive de (x, y), monte un peu au-dessus de sa case, y tombe, s'écrase et rebondit ; la case ondule
     (gestes communs : coeur/physique.js) */
  tomber(j, x, y, libre = false, vol = false) {
    if (!j) return;
    Physique.tomber(j, x, y, { vol });
    if (!libre) Physique.accueillir(j.parentElement);
  },
  /** Le total des jetons posés, avec le détail par couleur. */
  compte() {
    const reglages = this.lireReglages(),
      n = Array(MP_COUL.length).fill(0);
    reglages.cases.flat().forEach(pastille => {
      if (pastille != null) n[pastille]++;
    });
    reglages.libres.forEach(j => n[j.couleur]++);
    return n;
  },
  /* « Montrer le nombre » : le total, les boîtes pleines, les couleurs */
  phrase() {
    const reglages = this.lireReglages(),
      n = this.compte(),
      total = n.reduce((somme, nombre) => somme + nombre, 0),
      pleines = reglages.cases.filter(rangee => rangee.every(pastille => pastille != null)).length;
    const dans = reglages.cases.flat().filter(pastille => pastille != null).length,
      seuls = dans - pleines * 10,
      accorder = (k, singulier, pluriel) => `${k} ${k > 1 ? pluriel : singulier}`;
    const parts = [];
    if (pleines)
      parts.push(
        `${accorder(pleines, "boîte pleine", "boîtes pleines")}${seuls ? ` et ${accorder(seuls, "jeton", "jetons")}` : ""}`
      );
    if (reglages.libres.length) parts.push(`${accorder(reglages.libres.length, "jeton", "jetons")} hors des boîtes`);
    const detailCouleurs = n.map((nombre, numero) => (nombre ? jetonsDeCouleur(nombre, numero) : "")).filter(Boolean);
    const detailDesBoites = parts.length ? `<span class="mpTotS">${parts.join(" · ")}</span>` : "",
      detailDesCouleurs = detailCouleurs.length > 1 ? `<span class="mpTotS">${detailCouleurs.join(" et ")}</span>` : "";
    return `<b>${total}</b><span>${total > 1 ? "jetons" : "jeton"}</span>${detailDesBoites}${detailDesCouleurs}`;
  },
  /** Les réglages du tiroir : nombre de boîtes, forme, couleurs des jetons, nombre affiché. */
  options(tiroir) {
    const reglages = this.lireReglages();
    // trois réglages : nombre de boîtes (1 à 10), forme et couleurs des jetons
    tiroir.insertAdjacentHTML(
      "beforeend",
      `<span class="numerationGroupeReglage"><span class="libelleReglage">Boîtes</span><span class="pasApas">` +
        `<button type="button" class="btnIc" id="manipulerBoiteMoins" aria-label="Une boîte de moins" title="Une boîte de moins"${reglages.n <= 1 ? " disabled" : ""}>${svg("moins")}</button>` +
        `<b class="manipulerNombreBoites">${reglages.n}</b>` +
        (`<button type="button" class="btnIc" id="manipulerBoitePlus" aria-label="Une boîte de plus" ` +
          `title="Une boîte de plus"${reglages.n >= 10 ? " disabled" : ""}>${svg("ajouter")}</button></span></span>
      <span class="numerationGroupeReglage"><span class="libelleReglage">Forme</span>`) +
        `<span class="boutonsSegmentes">` +
        `<button class="btn${reglages.forme === "ligne" ? " on" : ""}" data-mpf="ligne" title="Une ligne de 10 cases">Ligne de 10</button>` +
        `<button class="btn${reglages.forme === "colonnes" ? " on" : ""}" data-mpf="colonnes" title="Deux colonnes de 5 cases">2 colonnes de 5</button></span></span>
      <span class="numerationGroupeReglage"><span class="libelleReglage">Jetons</span>` +
        `<span class="mpCoul">${MP_COUL.map(
          (teinte, i) =>
            `<button type="button" class="manipulerCouleurJeton${reglages.couleurs.includes(i) ? " on" : ""}" ` +
            `data-mpc="${i}" style="--j:${teinte}" aria-pressed="${reglages.couleurs.includes(i)}" ` +
            `title="Jetons ${MP_COUL_NOM[i]}s dans la réserve" ` +
            `aria-label="Jetons ${MP_COUL_NOM[i]}s"></button>`
        ).join("")}</span></span>`
    );
    // une boîte de moins : les jetons de la boîte retirée disparaissent
    $("#manipulerBoiteMoins", tiroir).onclick = () => {
      this.regler(reglages => {
        reglages.n = Math.max(1, reglages.n - 1);
        reglages.cases = reglages.cases.slice(0, reglages.n);
      });
      Manipuler.barre("boites");
      this.apres();
    };
    // une boîte de plus, dix au plus
    $("#manipulerBoitePlus", tiroir).onclick = () => {
      this.regler(reglages => {
        reglages.n = Math.min(10, reglages.n + 1);
      });
      Manipuler.barre("boites");
      this.apres();
    };
    // forme des boîtes : une ligne de 10 ou deux colonnes de 5
    tiroir.querySelectorAll("[data-mpf]").forEach(
      element =>
        (element.onclick = () => {
          this.regler(reglages => (reglages.forme = element.dataset.mpf));
          Manipuler.barre("boites");
          this.apres();
        })
    );
    // un clic ajoute ou retire une couleur de jeton ; il en reste toujours une
    tiroir.querySelectorAll("[data-mpc]").forEach(
      element =>
        (element.onclick = () => {
          const teinte = +element.dataset.mpc,
            liste = this.lireReglages().couleurs;
          if (liste.includes(teinte) && liste.length === 1)
            return toast("Gardez au moins une couleur de jetons.", "warn");
          this.regler(reglages => {
            reglages.couleurs = liste.includes(teinte)
              ? liste.filter(autre => autre !== teinte)
              : [...liste, teinte].sort((premier, second) => premier - second);
          });
          Manipuler.barre("boites");
          this.apres();
        })
    );
  },
  /** Les boutons de la capsule : ranger, tout enlever… */
  actions() {
    const voir = this.lireReglages().voir;
    return [
      {
        id: "mpVoir",
        icone: voir ? "cache" : "oeil",
        nom: voir ? "Cacher le nombre" : "Montrer le nombre",
        title: "Cacher ou montrer le nombre de jetons, les boîtes pleines et les couleurs",
        on: voir,
        faire: () => {
          this.regler(reglages => (reglages.voir = !reglages.voir));
          Manipuler.rendre("boites");
        },
      },
    ];
  },
};

/* tuiles illustrées du menu Outils (même gabarit que coeur/icones-illustrees.js : fond propre, dessin plein cadre) */
declarerIconesIllustrees({
  boitesDix: {
    fond: ["#3ec1b4", "#178a80"],
    dessin:
      `<rect x="4" y="17" width="56" height="30" rx="4" fill="#27323d"/>` +
      [0, 1]
        .map(ligne =>
          [0, 1, 2, 3, 4]
            .map(
              colonne =>
                `<rect x="${6.6 + colonne * 10.4 + (colonne > 2 ? 1.4 : 0) * 0}" y="${19.6 + ligne * 13.2}" width="9" height="11.6" rx="2" fill="#fffdf9"/>`
            )
            .join("")
        )
        .join("") +
      [
        [0, 0, "#ef5148"],
        [1, 0, "#ef5148"],
        [2, 0, "#ef5148"],
        [3, 0, "#2f80e8"],
        [0, 1, "#2f80e8"],
      ]
        .map(
          ([colonne, ligne, teinte]) =>
            `<circle cx="${11.1 + colonne * 10.4}" cy="${25.4 + ligne * 13.2}" r="3.6" fill="${teinte}"/>`
        )
        .join(""),
  },
  balanceNb: {
    fond: ["#ffb46b", "#ee7a2a"],
    dessin:
      `<rect x="20" y="51" width="24" height="4.6" rx="2.3" fill="#fffdf9"/><rect x="30.4" y="19" width="3.2" height="34" rx="1.4" fill="#fffdf9"/>` +
      `<rect x="5" y="16.5" width="54" height="5" rx="2.5" fill="#fffdf9"/><circle cx="32" cy="19" r="3" fill="#27323d"/>` +
      [23.6, 18, 54.4]
        .map(
          x =>
            `<path d="M${x} 21.5v7" stroke="#fffdf9" stroke-width="1.6"/><rect x="${x - 3.6}" y="28.5" width="7.2" height="9" rx="2" fill="#27323d"/>`
        )
        .join("") +
      (`<text x="54.4" y="47" font-size="8" font-weight="700" text-anchor="middle" fill="#fffdf9">8</text>` +
        `<text x="21" y="47" font-size="8" font-weight="700" text-anchor="middle" fill="#fffdf9">3+5</text>`),
  },
  triangleOps: {
    fond: ["#ff7a6b", "#de4639"],
    dessin:
      `<path d="M32 12 53 48H11Z" fill="#fffdf9" fill-opacity=".25" stroke="#fffdf9" stroke-width="3.6" stroke-linejoin="round"/>` +
      [
        [32, 12, "#7048c2"],
        [53, 48, "#2a8f51"],
        [11, 48, "#f6902c"],
      ]
        .map(
          ([x, y, teinte]) =>
            `<circle cx="${x}" cy="${y}" r="7.6" fill="#fffdf9"/><circle cx="${x}" cy="${y}" r="5.2" fill="${teinte}"/>`
        )
        .join("") +
      `<text x="32" y="42" font-size="11" font-weight="800" text-anchor="middle" fill="#fffdf9">+ =</text>`,
  },
  /* réglettes en escalier (1 blanche, 2 rouge, 3 vert clair, 4 rose, 5 jaune) sur un fond de bois clair */
  reglettes: {
    fond: ["#fff6e6", "#efd7ae"],
    dessin: [
      [1, "#f4efe3"],
      [2, "#d9262f"],
      [3, "#62bd46"],
      [4, "#d863a6"],
      [5, "#f6cd2c"],
    ]
      .map(
        ([longueur, teinte], i) =>
          `<rect x="7" y="${9.5 + i * 9.4}" width="${longueur * 10}" height="8" rx="1.8" fill="${teinte}"${longueur === 1 ? ' stroke="#b9ad96" stroke-width="1"' : ""}/>`
      )
      .join(""),
  },
});
addEventListener(
  "pointerdown",
  evenement => {
    const id = evenement.target.closest?.(".panel")?.id;
    Manipuler.actif = Object.keys(MP_FEN).find(outil => "p-" + MP_FEN[outil].id === id) || null;
  },
  true
);
addEventListener("keydown", evenement => Manipuler.clavier(evenement), true);
/* ---------- raccord : le menu Outils (après le Tableau de numération) ---------- */
declarerOutils(
  ...Object.entries(MP_FEN).map(([outil, fenetreDef]) => ({
    id: fenetreDef.id,
    rang: fenetreDef.rang,
    nom: fenetreDef.nom,
    icone: fenetreDef.icone,
    desc: fenetreDef.desc,
    ouvrir: () => Manipuler.ouvrir(outil),
  }))
);

export { MP_DEFAUT, Manipuler, Boites10 };

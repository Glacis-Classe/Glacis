/* Tableau Numération, manipulation (toujours active) : les unités, dizaines, centaines se
   déplacent à la main (clic maintenu), on peut en mettre plus de 9 (13 unités).
   Sélection, sans outil (10 novembre 2026, comme le Tableau blanc et la Géométrie) :
   · un clic court sur un élément le sélectionne (Maj ou Ctrl : l'ajoute ou le retire) ;
   · maintenir le clic dans un espace vide trace une sélection de zone (rectangle par défaut ; ovale ou forme libre
     dans les Réglages de la Numération : prefs.tableau.maths.selForme) ; un clic dans le vide vide la sélection ;
   · maintenir le clic sur un élément (ou sur la sélection) le déplace, avec toute la sélection ;
   · Suppr ou ← efface retire les éléments sélectionnés, sans message (↶ ou Ctrl+Z les remet) ; Échap vide la sélection.
   Trois outils, dans le dock du tableau :
   · « Faire un paquet » : on entoure d'un tracé exactement 10 éléments identiques,
     qui deviennent 1 élément du rang supérieur (10 unités → 1 dizaine) ; sinon, un panneau « Attention » explique ;
     la forme du tracé (forme libre, rectangle, ovale) se choisit dans la petite palette au-dessus de l'outil pris :
     prefs.tableau.maths.paquetForme (forme libre par défaut) ;
   · « Additionner », dès deux nombres (manipulation-additionner.js) : on entoure de la même façon des éléments des deux premiers,
     ils rejoignent le troisième ; son tracé a sa propre forme (prefs.tableau.maths.additionForme) ;
   · « Casser un paquet » : un clic sur une dizaine (centaine…) la change en 10 éléments du rang inférieur
     (le double-clic le fait aussi, sans outil).
   Avec des éléments déjà sélectionnés (12 novembre 2026), un clic sur un de ces outils agit sur eux
   tout de suite, sans prendre l'outil : « Faire un paquet » et « Additionner » dès que deux éléments au moins sont sélectionnés (exactement
   10 identiques : le paquet ; sinon le panneau « Attention ») ; « Casser » dès que la sélection contient une dizaine
   (centaine…), chacune étant cassée en 10. Sinon (un seul élément, ou seulement des unités), l'outil est pris.
   Après chacun de ces outils, on revient au déplacement (réglable dans les Réglages de la Numération).
   Animation : pour un paquet, les 10 éléments filent un à un, en 0,5 s environ, à leur place exacte dans le dessin du
   rang supérieur (cases de la boîte de dix, jetons de la constellation, cubes de la barre, bûchettes du fagot, perles de
   la tige, pièces sur le billet ; dizaines en rangées dans la plaque, plaques en couches dans le gros cube), puis
   l'élément du rang supérieur apparaît ; « Casser » fait l'inverse (les 10 sortent de leur place). Les éléments qui
   filent sont des copies posées au-dessus de la page (.mnpG) : l'état est enregistré tout de suite. Rien en mode léger
   ni quand le système demande moins d'animations (Mouv.reduit).
   Couleurs, forme et sens :
   · les unités suivent les couleurs choisies, y compris « Deux couleurs : 5 + 5 » : chaque unité garde son rang k dans
     un groupe de dix (0 à 4 : couleur des unités ; 5 à 9 : 2ᵉ couleur), donné quand elle est posée (ranger, + 1 unité)
     ou quand elle sort d'une dizaine cassée (sa place dans la dizaine) ; déplacer une unité ne change pas sa couleur ;
   · un paquet défait garde la forme de son dessin, les éléments seulement espacés (formeCasse, 17 novembre 2026) : ligne
     de 10 pour une barre couchée, colonne de 10 debout, boîte de dix en 2 × 5, constellations, plaque en 10 rangées… ; le
     groupe se pose à la place du paquet si elle est libre, sinon à la place libre la plus proche (placeLibre)
   · les dizaines suivent le sens choisi (debout / couché) pour toutes les représentations, plus seulement les fagots.
   Zoom des éléments (− 100 % +, dans le dock) : prefs.tableau.maths.zoom, multiplie la taille de case du niveau ;
   il ne dépend pas du niveau, et les éléments se rangent de nouveau quand il change.
   Couleurs gardées dans les paquets :
   · un paquet fait de 10 éléments garde leurs couleurs, chacun à la place qu'il prend dans le dessin, dans l'ordre où ils
     étaient (ordre de lecture : rangée après rangée ; colonne après colonne pour une boîte ou une barre debout ; pour la
     double constellation, au plus près) ; « Casser » rend à chaque élément sa couleur ; réglage « Un paquet garde les
     couleurs de ses éléments » (Réglages de la Numération, coché par défaut : maths.garderCouleurs) ; décoché, un paquet
     prend la couleur de son rang, comme avant ;
   · outil « Colorier » du dock : un clic (ou un glisser) sur un élément, ou une zone tracée dans le vide, lui donne la
     couleur choisie dans la palette au-dessus de l'outil (maths.pinceau) ; avec des éléments sélectionnés, un clic sur
     une couleur les colorie tout de suite ; « D'origine » rend la couleur du rang. Pas de couleurs pour la monnaie.
   État : prefs.tableau.maths.manip = {on, items:[{id, r, x, y, k, c, cs}]} (x, y : fraction de la zone ; k : rang d'une
   unité dans son groupe de dix, pour sa couleur ; c : couleur choisie d'une unité ; cs : couleurs gardées d'une dizaine,
   centaine ou millier : une couleur pour tout l'élément, ou 10 descriptions de ses éléments, dans l'ordre de leurs places
   (unité : rang k ou couleur ; dizaine, centaine : null pour l'élément ordinaire, une couleur, ou 10 descriptions)).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation et ses réglages (prefs.tableau.maths : manip, zoom, selForme,
     paquetForme, additionForme, retourOutils, garderCouleurs, pinceau), par Tableau.regler.
   Accroches : aucune.
   Pourquoi ainsi : « Faire un paquet » et « Casser » (manipulation-paquets.js), la sélection de zone et « Colorier »
     (manipulation-gestes.js) en sont sortis ; le geste sur un élément (brancherItem, 90 lignes)
     est coupé en prendre, bouger, lâcher. */
import { dessinDePictogramme } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { collectionEnMots } from "./collection-en-mots.js";
import { COULEURS_BOITES, styleBoites } from "./dizaines.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau, ZOOMS_TAB } from "./tableaux.js";

/** Un rang de la numération : « u » unités, « d » dizaines, « c » centaines, « m » milliers.
 *  @typedef {"u" | "d" | "c" | "m"} Rang */
/** Les couleurs gardées d'un élément : une couleur pour tout l'élément, ou la description de chacun des 10 éléments qui
 *  le composent (une unité : son rang dans le groupe de dix ou sa couleur ; une dizaine ou une centaine : encore 10
 *  descriptions) ; null : l'élément ordinaire, à la couleur de son rang.
 *  @typedef {string | number | null | ListeDeDescriptions} DescriptionDeCouleurs */
/** Les 10 descriptions des éléments d'un paquet. @typedef {DescriptionDeCouleurs[]} ListeDeDescriptions */
/** Un élément posé sur le tapis : place en fraction de la zone, rang d'une unité dans son groupe de dix (numero), couleur
 *  choisie d'une unité (couleur), couleurs gardées d'une dizaine ou plus (couleurs), sens propre d'un paquet formé ; avec
 *  plusieurs nombres, la place du sien (nombre : 1 ou 2 ; absent : le premier) et, pour un paquet fait d'éléments de
 *  plusieurs nombres, celle de chacun (provenance).
 *  @typedef {{id: string, rang: Rang, x: number, y: number, numero?: number, couleur?: string,
 *    couleurs?: DescriptionDeCouleurs, sens?: "h" | "v", nombre?: number,
 *    provenance?: import("./provenance-des-elements.js").ListeDeProvenances}} ElementManip */
/** L'état enregistré de la manipulation (prefs.tableau.maths.manip).
 *  @typedef {{on: boolean, items: ElementManip[]}} EtatManip */
/** Le style des éléments (dizaines.js, styleBoites). @typedef {import("./dizaines.js").StyleBoites} StyleDeBoites */
/** Le dessin d'un élément : sa taille en cases et son SVG.
 *  @typedef {{w: number, h: number, svg: string}} DessinDeBloc */
/** La forme d'un tracé : à main levée, rectangle ou ovale.
 *  @typedef {"libre" | "rect" | "ovale"} FormeDeTrace */
/** L'outil pris dans le dock : null pour sélectionner et déplacer.
 *  @typedef {"additionner" | "paquet" | "casser" | "colorier" | null} ModeManip */
/** Un point en pixels : [x, y]. @typedef {[number, number]} Point */
/** Les réglages de la Numération que la manipulation lit ou écrit (prefs.tableau.maths).
 *  @typedef {import("./tableaux.js").ReglagesDesMaths} ReglagesDeLaManipulation */
/** Les réglages du tableau, tels que Tableau.regler les donne à celui qui les modifie, vus par la manipulation.
 *  @typedef {import("./tableaux.js").ReglagesDuTableau & {maths: ReglagesDeLaManipulation}} ReglagesDuTableau */
/** Un élément qu'on déplace : son dessin (x), sa place de départ (px) et le nombre dont il a pris l'aspect en chemin (null :
 *  le sien). @typedef {{x: HTMLElement, gauche: number, haut: number, place?: number | null}} ElementDeplace */
/** Le geste en cours sur un élément (appui, déplacement) : null hors geste ; ligne : celle du tableau au-dessus de laquelle
 *  on est, sur le fond commun de plusieurs nombres.
 *  @typedef {{x: number, y: number, bouge: boolean, etaitSel: boolean, ajout: boolean, els: ElementDeplace[],
 *    ligne?: number | null}} DeplacementEnCours */

/** Les membres que « Faire un paquet », « Casser » et leur animation ajoutent à Manip : leur description est écrite
 *  dans manipulation-paquets.js, manipulation-paquets-casse.js et manipulation-paquets-animation.js.
 *  @typedef {import("./manipulation-paquets.js").MembresDesPaquets} MembresDesPaquets */
/** @typedef {import("./manipulation-paquets-casse.js").MembresDeLaCasse} MembresDeLaCasse */
/** @typedef {import("./manipulation-paquets-animation.js").MembresDeLAnimation} MembresDeLAnimation */
/** Les membres du dessin et des couleurs des éléments (manipulation-dessin.js) et du geste sur un élément
 *  (manipulation-items.js). @typedef {import("./manipulation-dessin.js").MembresDuDessin} MembresDuDessin */
/** @typedef {import("./manipulation-items.js").MembresDesItems} MembresDesItems */
/** Le rangement des éléments (manipulation-rangement.js) ; avec plusieurs nombres : à qui est chaque élément
 *  (manipulation-nombres.js), les couloirs (manipulation-couloirs.js), les lignes du tableau (manipulation-lignes.js),
 *  « Additionner » (manipulation-additionner.js), la forme des éléments posés (manipulation-forme.js).
 *  @typedef {import("./manipulation-rangement.js").MembresDuRangement} MembresDuRangement */
/** @typedef {import("./manipulation-nombres.js").MembresDesNombresPoses} MembresDesNombresPoses */
/** @typedef {import("./manipulation-couloirs.js").MembresDesCouloirs} MembresDesCouloirs */
/** @typedef {import("./manipulation-lignes.js").MembresDesLignesDuFond} MembresDesLignesDuFond */
/** @typedef {import("./manipulation-additionner.js").MembresDeLAddition} MembresDeLAddition */
/** @typedef {import("./manipulation-forme.js").MembresDeLaForme} MembresDeLaForme */

/** Tout Manip : ses membres et ceux de ses parties (paquets, casse, animation, dessin, items, rangement, nombres,
 *  couloirs, lignes du tableau, addition, sélection de zone).
 *  @typedef {MembresDeManip & MembresDesPaquets & MembresDeLaCasse & MembresDeLAnimation & MembresDuDessin &
 *    MembresDesItems & MembresDuRangement & MembresDesNombresPoses & MembresDesCouloirs & MembresDesLignesDuFond &
 *    MembresDeLAddition & MembresDeLaForme & import("./manipulation-gestes.js").MembresDesGestes} ManipComplet */

/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier (ses parties comprises).
 *  @typedef {{
 *    declarerPartie: (partie: object) => void, viderSelection: () => void, mode: ModeManip, choisis: Set<string>,
 *    readonly lasso: boolean, retour: (outil: string) => boolean, finirLOutil: (outil: string) => void, reposerLOutilGris: () => void,
 *    apresOutil: (outil: string) => void, etat: () => EtatManip,
 *    actif: () => boolean, choisir: (mode: ModeManip, silence?: boolean) => void, annoncerOutil: () => void,
 *    formeSel: () => FormeDeTrace, forme: (outil: string) => FormeDeTrace,
 *    contour: (forme: string, ...extremites: number[]) => Point[],
 *    zoom: () => number, zoomer: (sens: number) => void, zoomDockHtml: () => string,
 *    formesHtml: (forme: FormeDeTrace, titre: string) => MorceauHtml, brancherDock: (dock: HTMLElement) => void,
 *    ecrire: (modifier: (etat: EtatManip) => unknown) => void, total: (items?: ElementManip[]) => number,
 *    id: () => string, garder: () => boolean, majTotal: () => void, numeroterLesUnites: () => void,
 *    poserLesPieces: (plateau: HTMLElement, zone: HTMLElement) => void, rendre: (zone: HTMLElement) => void, viderSel: () => void, supprimerSel: () => boolean,
 *    COULEURS: string[]}} MembresDeManip */

/** Rangs voisins de la manipulation : le rang supérieur (MANIP_SUP) et inférieur (MANIP_INF) de chaque rang.
 *  @type {Partial<Record<Rang, Rang>>} */
const MANIP_SUP = { u: "d", d: "c", c: "m" };
/** @type {Partial<Record<Rang, Rang>>} */
const MANIP_INF = { d: "u", c: "d", m: "c" };
/** @type {Record<FormeDeTrace, {nom: string, pictogramme: string}>} */
const FORMES_SEL = {
  libre: { nom: "Forme libre", pictogramme: "selectionLibre" },
  rect: { nom: "Rectangle", pictogramme: "selectionRectangle" },
  ovale: { nom: "Ovale", pictogramme: "selectionOvale" },
};
/** Les outils qui entourent les éléments d'un tracé : leur tuile dans le dock, et le réglage qui garde la forme du tracé.
 *  @type {Record<string, {tuile: string, reglage: "additionForme" | "paquetForme"}>} */
const OUTILS_A_TRACE = {
  additionner: { tuile: "#acAdditionner", reglage: "additionForme" },
  paquet: { tuile: "#acPaquet", reglage: "paquetForme" },
};
/** Le détail du total : « = 2 dizaines et 3 unités » (rien s'il n'y a aucun élément). @param {string} enMots */
const detailDuTotalHtml = enMots => (enMots ? html` <small>= ${enMots}</small>` : "");

/** La manipulation du tableau Numération : éléments posés, déplacés, sélectionnés, mis en paquets, cassés, coloriés.
 */
const Manip = /** @type {ManipComplet & ThisType<ManipComplet>} */ ({
  /** « Faire un paquet » et « Casser » (manipulation-paquets.js), la sélection et « Colorier » (manipulation-gestes.js)
   *  ajoutent leurs membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Manip.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Vide la sélection des objets manipulés (tableaux/historique.js : annuler, rétablir). */
  viderSelection() {
    this.choisis.clear();
  },
  /* l'outil choisi dans le dock : null (sélectionner, déplacer), ou son nom ; choisis : les éléments sélectionnés */
  mode: null,
  choisis: new Set(),
  /* vrai si l'outil pris entoure les éléments d'un tracé */
  get lasso() {
    return !!this.mode && this.mode in OUTILS_A_TRACE;
  },
  /* après « Additionner », « Faire un paquet » ou « Casser », revenir tout de suite au déplacement (par défaut) ; réglable dans les Réglages de la Numération */
  retour(outil) {
    const retours = Tableau.prefs().maths.retourOutils || {};
    return retours[outil] !== false;
  },
  /** Repose l'outil qui vient de servir, sauf si les Réglages le gardent. */
  finirLOutil(outil) {
    if (!this.retour(outil)) return;
    this.mode = null;
    this.choisis.clear();
  },
  /** Un nombre retiré, ou ↶ : s'il n'en reste qu'un, « Additionner », gris, ne peut pas rester pris. */
  reposerLOutilGris() {
    if (this.mode === "additionner" && !Tableau.plusieursNombres()) this.mode = null;
  },
  /** L'outil vient de servir : il se repose, et l'écran se met à jour. */
  apresOutil(outil) {
    this.finirLOutil(outil);
    Tableau.majNombre();
    Tableau.outils();
  },
  etat() {
    return Tableau.prefs().maths.manip || { on: true, items: [] };
  },
  actif() {
    return Tableau.prefs().type === "maths";
  },
  /* un clic sur l'outil allumé l'éteint (on revient au déplacement) */
  choisir(mode, silence) {
    /* éléments déjà choisis avec la sélection : les outils, sauf « Colorier », s'appliquent tout de suite à eux, sans
       qu'on les prenne */
    const surEux = mode && mode !== "colorier" && this.mode !== mode && this.choisis.size > 0;
    if (!silence && surEux && this.surSelection(mode)) return;
    /* « Colorier » garde la sélection : un clic sur une couleur de la palette la colorie */
    this.mode = this.mode === mode ? null : mode;
    if (mode !== "colorier" || !this.mode) this.choisis.clear();
    if (!silence) {
      Tableau.majNombre();
      Tableau.outils();
      this.annoncerOutil();
    }
  },
  /* le mode d'emploi de l'outil qu'on vient de prendre, en bas de l'écran */
  annoncerOutil() {
    if (this.mode === "casser") toast("Cliquez sur une dizaine (ou une centaine…) pour la casser en 10.");
    if (this.mode === "additionner")
      toast("Entourez ce que vous additionnez (forme libre, rectangle ou ovale : au-dessus de l'outil).");
    if (this.mode === "paquet")
      toast("Entourez 10 éléments identiques (forme libre, rectangle ou ovale : au-dessus de l'outil).");
    if (this.mode === "colorier")
      toast(
        this.choisis.size
          ? "Choisissez la couleur des éléments sélectionnés, au-dessus de l'outil."
          : "Choisissez une couleur au-dessus de l'outil, puis cliquez sur les éléments (ou tracez une zone autour)."
      );
  },
  /* forme de la sélection de zone (Réglages de la Numération) et du tracé de l'outil qui entoure (palette au-dessus de lui) */
  formeSel() {
    return this.forme("selection");
  },
  /** Lit la forme gardée pour cet outil dans les réglages. */
  forme(outil) {
    const aTrace = OUTILS_A_TRACE[outil],
      forme = /** @type {FormeDeTrace} */ (Tableau.prefs().maths[aTrace ? aTrace.reglage : "selForme"]);
    if (FORMES_SEL[forme]) return forme;
    return aTrace ? "libre" : "rect";
  },
  /* contour d'une forme tracée de (x0, y0) à (x, y) : rectangle ou ovale inscrit (polygone de 40 points) */
  contour(forme, departX, departY, x, y) {
    const gauche = Math.min(departX, x),
      haut = Math.min(departY, y),
      droite = Math.max(departX, x),
      bas = Math.max(departY, y);
    if (forme === "rect")
      return [
        [gauche, haut],
        [droite, haut],
        [droite, bas],
        [gauche, bas],
      ];
    const centreX = (gauche + droite) / 2,
      centreY = (haut + bas) / 2,
      rayonX = (droite - gauche) / 2,
      rayonY = (bas - haut) / 2;
    return Array.from({ length: 40 }, (_, i) => [
      centreX + rayonX * Math.cos((i * Math.PI) / 20),
      centreY + rayonY * Math.sin((i * Math.PI) / 20),
    ]);
  },
  /* zoom des éléments : un degré de ZOOMS_TAB (tableaux/actions.js) ; sens +1 / −1, ou 0 pour revenir à 100 % */
  zoom() {
    const valeur = +(/** @type {number|string} */ (Tableau.prefs().maths.zoom));
    return ZOOMS_TAB.includes(valeur) ? valeur : 1;
  },
  /** Change le zoom des blocs (sens -1 ou 1). */
  zoomer(sens) {
    const i = ZOOMS_TAB.indexOf(this.zoom()),
      valeur = sens ? ZOOMS_TAB[Math.max(0, Math.min(ZOOMS_TAB.length - 1, i + sens))] : 1;
    if (valeur === this.zoom()) return;
    Tableau.regler(
      /** @param {ReglagesDuTableau} x */ x => {
        x.maths.zoom = valeur;
      }
    );
    /* les éléments se rangent de nouveau à leur nouvelle taille (comme quand le niveau change) */
    const zone = $("#surfaceDuTableau .tableauNumerationZone");
    if (zone) {
      this.rangerTout(zone);
      this.rendre(zone);
    }
    Tableau.outils();
  },
  /** Le HTML du dock de manipulation. */
  zoomDockHtml() {
    return Tableau.zoomHtml("mnp", this.zoom(), {
      nom: "Taille des éléments",
      moins: "Rapetisser les éléments",
      plus: "Agrandir les éléments",
    });
  },
  /* boutons de forme (forme libre, rectangle, ovale) : palette de l'outil qui entoure, Réglages de la Numération */
  formesHtml(forme, titre) {
    return html`${Object.entries(FORMES_SEL).map(
      ([cle, choix]) =>
        html`<button type="button" class="${cle === forme ? "on" : ""}" data-forme-paquet="${cle}" aria-pressed="${cle === forme}" title="${titre} : ${choix.nom.toLowerCase()}"><svg viewBox="0 0 24 \
24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" \
stroke-dasharray="3 2.6">${dessinDePictogramme(choix.pictogramme)}</svg>${choix.nom}</button>`
    )}`;
  },
  /** Branche les boutons du dock de manipulation. */
  brancherDock(dock) {
    Tableau.brancherZoom(dock, "mnp", sens => this.zoomer(sens));
    dock.querySelector(".paletteDeManipulation")?.remove();
    if (this.mode === "colorier") return this.brancherPinceau(dock);
    const outil = this.mode && OUTILS_A_TRACE[this.mode],
      tuile = outil && $(outil.tuile, dock);
    if (!tuile) return;
    const zone = el(
      "span",
      { class: "menuDuDock paletteDeManipulation", role: "group", "aria-label": "Forme du tracé" },
      this.formesHtml(this.forme(/** @type {string} */ (this.mode)), "Entourer les éléments")
    );
    dock.append(zone);
    zone.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
    zone.querySelectorAll("[data-forme-paquet]").forEach(
      bouton =>
        (bouton.onclick = () => {
          Tableau.regler(
            /** @param {ReglagesDuTableau} x */ x => {
              x.maths[outil.reglage] = bouton.dataset.formePaquet;
            }
          );
          zone.querySelectorAll("[data-forme-paquet]").forEach(element => {
            element.classList.toggle("on", element === bouton);
            element.setAttribute("aria-pressed", String(element === bouton));
          });
        })
    );
  },
  /** Modifie l'état de la manipulation (fonction donnée) et redessine. */
  ecrire(modifier) {
    Tableau.regler(
      /** @param {ReglagesDuTableau} x */ x => {
        x.maths.manip = { on: true, items: [], ...(x.maths.manip || {}) };
        modifier(x.maths.manip);
      }
    );
  },
  /** La valeur de tous les éléments (par défaut : ceux de l'état). @param {ElementManip[]} [items] */
  total(items = Manip.etat().items) {
    return items.reduce((sens, bloc) => sens + RANGS[bloc.rang].valeur, 0);
  },
  id: () => "i" + Math.random().toString(36).slice(2, 8),
  garder() {
    return Tableau.prefs().maths.garderCouleurs !== false;
  },
  /* le nombre du tableau suit les éléments (chaque nombre, les siens) ; un nombre posé autrement (bande, clavier…) les
     range de nouveau */
  majTotal() {
    Tableau.retablir({ _manipInterne: true });
    try {
      Tableau.poserNombres(Tableau.nombres().map((_, place) => this.totalDuNombre(place)));
    } finally {
      Tableau.retablir({ _manipInterne: false });
    }
  },
  /* unités posées avant le 16 novembre 2026 : sans rang, elles en reçoivent un (une fois), dans l'ordre */
  numeroterLesUnites() {
    if (!this.etat().items.some(bloc => bloc.rang === "u" && bloc.numero == null)) return;
    this.ecrire(etat => {
      let n = 0;
      etat.items.forEach(bloc => {
        if (bloc.rang === "u") {
          if (bloc.numero == null) bloc.numero = n % 10;
          n++;
        }
      });
    });
  },
  /** Pose le dessin de chaque élément sur le tapis et branche ses gestes. */
  poserLesPieces(plateau, zone) {
    const teinte = this.caseZ(zone),
      styles = stylesDesNombres();
    for (const bloc of this.etat().items) {
      const tailleBloc = this.dessinItem(bloc, styles),
        dessinHtml = tailleBloc.svg, // un dessin fabriqué par le code (dizaines-dessins.js)
        piece = el(
          "div",
          {
            class: `pieceManipulable${this.choisis.has(bloc.id) ? " elementChoisi" : ""}`,
            "data-rang-piece": bloc.rang,
          },
          html.brut(dessinHtml)
        );
      Object.assign(piece.style, {
        left: bloc.x * 100 + "%",
        top: bloc.y * 100 + "%",
        width: tailleBloc.w * teinte + "px",
        height: tailleBloc.h * teinte + "px",
      });
      piece.dataset.id = bloc.id;
      plateau.append(piece);
      this.brancherItem(piece, bloc, zone);
    }
  },
  /** Dessine tous les blocs dans la zone et branche leurs gestes. */
  rendre(zone) {
    this.reposerLOutilGris();
    this.accorder(zone);
    this.numeroterLesUnites();
    const elements = this.etat().items;
    zone.classList.add("avecManipulation");
    zone.innerHTML = html`<div class="manipulationTapis${this.lasso ? " lasso" : ""}" data-outil-manipulation="${this.mode || ""}"></div>`;
    const plateau = /** @type {HTMLElement} */ ($(".manipulationTapis", zone)),
      ids = new Set(elements.map(bloc => bloc.id));
    [...this.choisis].forEach(id => {
      if (!ids.has(id)) this.choisis.delete(id);
    });
    this.dessinerLesCouloirs(plateau, zone);
    this.poserLesPieces(plateau, zone);
    /* avec plusieurs nombres, chaque ligne du tableau, et la légende de chaque couloir, disent le leur */
    if (styleBoites().total && !Tableau.plusieursNombres())
      zone.append(
        el(
          "div",
          { class: "dizainesTotal manipulationTotal" },
          html`${this.total(elements).toLocaleString("fr-FR")}${detailDuTotalHtml(collectionEnMots(this.comptes(elements)))}`
        )
      );
    this.brancherLasso(plateau, zone);
    this.brancherCadre(plateau, zone);
    this.animerLesPlaces(zone);
  },
  /* sélection : vider, retirer du tableau (Suppr, sans message ; ↶ ou Ctrl+Z les remet) */
  viderSel() {
    this.choisis.clear();
    document
      .querySelectorAll("#surfaceDuTableau .pieceManipulable.elementChoisi")
      .forEach(element => element.classList.remove("elementChoisi"));
  },
  /** Supprime les blocs sélectionnés. */
  supprimerSel() {
    if (!this.actif() || !this.choisis.size) return false;
    const ids = new Set(this.choisis);
    this.choisis.clear();
    this.ecrire(etat => {
      etat.items = etat.items.filter(i => !ids.has(i.id));
    });
    this.majTotal();
    return true;
  },
  /* ----- outil « Colorier » : couleur du pinceau, palette au-dessus de l'outil, éléments coloriés ----- */
  COULEURS: COULEURS_BOITES,
});
/** taille de case (px) adaptée au niveau (CP : dizaines, CE1 : centaines, CE2 : milliers), commune à la manipulation
   et à la représentation rangée : en passant de l'une à l'autre, les éléments gardent la même taille
   @param {HTMLElement} zone @returns {number} */
function tailleCaseNiveau(zone) {
  const style = styleBoites(),
    rangs = /** @type {Rang[]} */ (rangsActifs()),
    top = /** @type {Rang} */ (rangs.at(-1)),
    tailleBloc = /** @param {Rang} rang */ rang => Manip.dessin(rang, style);
  const largeur = Math.max(60, zone.clientWidth - 16),
    hauteur = Math.max(60, zone.clientHeight - 70);
  /* 10 éléments du rang le plus haut sur deux rangées de 5, ou sur une seule rangée quand ils sont debout (barres, tiges,
     fagots) : la disposition qui donne la plus grande case ; puis une rangée par rang inférieur */
  const autres = rangs.slice(0, -1).reduce((total, rang) => total + tailleBloc(rang).h + 0.8, 0) + 0.5;
  /** @param {number} par */
  const taille = par =>
    Math.min(largeur / (par * (tailleBloc(top).w + 0.5)), hauteur / ((10 / par) * (tailleBloc(top).h + 0.5) + autres));
  /* le zoom (dock) agrandit ou rapetisse à partir de la taille qui tient dans la zone, quel que soit le niveau */
  return Math.min(160, Math.max(6, Math.min(56, Math.max(taille(5), taille(10)))) * Manip.zoom());
}

export { MANIP_SUP, MANIP_INF, Manip, tailleCaseNiveau };

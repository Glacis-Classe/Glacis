/* Panneaux flottants : ouvrir, basculer, ramener devant, agrandir et fermer les fenêtres de Glacis (outils, documents,
   élèves, réglages…), avec leur place retenue.
   Couche : socle (coeur/). Emploie le lanceur, la navigation et les icônes ; employé par presque tous les écrans.
   Données : clé commune « gl-panneaux » (place et taille des fenêtres).
   Accroches : annonce « panneau:ouvert » et « panneau:fermeture ». */
import { AideBulles } from "./aide-bulles.js";
import { demarre } from "./application.js";
import { Crochets } from "./crochets.js";
import { DEMO } from "./edition.js";
import { svg } from "./icones.js";
import { Lanceur } from "./lanceur.js";
import { SitesBarre } from "./liens-barre.js";
import { Navigation } from "./navigation.js";
import { el, esc, html } from "./page.js";
import { rendreDeplacable, rendreRedimensionnable } from "./panneaux-gestes.js";
import { cleDuPanneau, identifiantDuPanneau, panneauOuvert } from "./panneaux-identifiants.js";
import { Visites } from "./visites.js";

/** Le bouton d'où vient chaque fenêtre ouverte : Échap lui rend le curseur. @type {WeakMap<HTMLElement, HTMLElement>} */
const boutonsDOrigine = new WeakMap();

/** L'en-tête de la fenêtre dans le gabarit commun (charte § 14, article 1) : la fenêtre reçoit la classe « gabarit » (une
 *  fenêtre d'outil y gagne une vraie ligne d'en-tête, sa tuile et son nom à gauche) et un écart qui pousse à droite ce qui
 *  suit les modes. @param {HTMLElement} panneau la fenêtre @returns {HTMLElement} l'en-tête */
function enTete(panneau) {
  const ligneEnTete = /** @type {HTMLElement} */ (panneau.querySelector(".panneauEntete"));
  panneau.classList.add("gabarit");
  if (!ligneEnTete.querySelector(":scope > .panneauEcart")) ligneEnTete.append(el("span", { class: "panneauEcart" }));
  return ligneEnTete;
}

/** Arrête un geste entier (appui, relâchement, clic, clic droit, appui long) avant ce qu'il touche. Un clic du clavier passe
 *  toujours (detail à 0). @param {HTMLElement} panneau la fenêtre
 *  @param {(touche: HTMLElement) => boolean} aRetenir vrai, à l'appui, si ce geste ne doit rien faire de plus */
function retenirLeGeste(panneau, aRetenir) {
  let retenu = false;
  for (const nom of ["pointerdown", "pointerup", "click", "contextmenu"])
    panneau.addEventListener(
      nom,
      evenement => {
        if (nom === "pointerdown") retenu = aRetenir(/** @type {HTMLElement} */ (evenement.target));
        if (!retenu || (nom === "click" && !(/** @type {MouseEvent} */ (evenement).detail))) return;
        evenement.stopPropagation();
        if (nom === "contextmenu") evenement.preventDefault();
      },
      { capture: true }
    );
}

/** Ce qu'on dit à « ouvrir » d'une fenêtre : son titre, son icône, sa place (x, y : centrée si absents), sa taille.
 *  @typedef {{titre?: string, icone?: string, x?: number, y?: number, largeur?: number, h?: number, agrandir?: boolean,
 *    tiroir?: boolean}} OptionsDePanneau */
/** Les modes d'une fenêtre, une fois posés : choisir(id) allume un mode. @typedef {{choisir: (id: string) => void}} ModesDePanneau */
/** Le tiroir des réglages d'une fenêtre : son bouton, son élément, l'ouvrir, le fermer, le redessiner.
 *  @typedef {{ouvert: () => boolean, ouvrir: () => void, fermer: () => void, rendre: () => void, bouton: HTMLElement,
 *    element: HTMLElement}} TiroirDePanneau */

/** Les panneaux flottants : basculer (ouvrir ou fermer), devant, agrandir, fermer, la place retenue de chaque fenêtre ;
 *  le gabarit d'en-tête (nom à gauche, modes en icônes, ⚙ tiroir, ? bulles, pastilles : charte § 14). */
const Panneaux = {
  dernierPlan: 60,
  /* ce qui garde la touche Échap pour soi (présentation, modification de l'Accueil, Explorer…) : chacun le déclare
     (Panneaux.garderEchap) ; Échap ne ferme alors pas la fenêtre du dessus (le socle ne connaît pas ces écrans) */
  /** @type {(() => unknown)[]} */
  _echap: [],
  /** @param {() => unknown} fonction vrai quand ce module garde la touche Échap */
  garderEchap(fonction) {
    this._echap.push(fonction);
  },
  /** Vrai si l'un des modules garde la touche Échap pour lui. */
  echapGardee() {
    return this._echap.some(fonction => fonction());
  },
  /* Deux gabarits de boutons, à droite du titre (charte § 4 ; audit d'ergonomie du 11 novembre 2026, lot B) :
     · fenêtre ordinaire : agrandir (vert) puis fermer (rouge), toujours les deux (agrandir:false pour s'en passer) ;
     · fenêtre minimale (coeur/fenetres.js : outils, documents) : réduire (jaune) puis fermer.
     Une action propre à la fenêtre (choisir les outils, détacher le minuteur) se place à GAUCHE du titre : Panneaux.action. */
  /* Taille et place d'origine d'une fenêtre (largeur et hauteur voulues en rem, place x, y en px, sinon au centre),
     bornées à l'écran (audit d'interface du 30 novembre 2026) : sur un écran étroit (iPad), une fenêtre large
     (droite graduée) ne déborde plus ; 16 px de marge, 8 de chaque côté. Un tiroir ne reçoit que sa largeur. */
  /** @param {number} largeurVoulue @param {number} h @param {number} [x] @param {number} [y] @param {boolean} [tiroir] */
  tailleOrigine(largeurVoulue, h, x, y, tiroir) {
    const largeurEcran = innerWidth,
      hauteurEcran = innerHeight,
      rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (tiroir) return { width: Math.min(largeurVoulue * rem, largeurEcran - 4 * rem) + "px" };
    const largeurFenetre = Math.min(largeurVoulue * rem, largeurEcran - 16),
      hauteurFenetre = Math.min(h * rem, hauteurEcran - 16);
    return {
      width: largeurFenetre + "px",
      height: hauteurFenetre + "px",
      left: (x ?? (largeurEcran - largeurFenetre) / 2) + "px",
      top: (y ?? (hauteurEcran - hauteurFenetre) / 2) + "px",
    };
  },
  /* tiroir:true (boîte à outils, 20 novembre 2026) : la fenêtre sort du bord gauche de l'écran, sur toute la hauteur
     sous la barre de menus ; ni déplacée, ni redimensionnée, ni agrandie ; sa poignée est la languette « Outils » */
  /* titre : un texte simple (un prénom, un nom de document), échappé ici */
  /** Ouvre une fenêtre (ou la ramène devant si elle est déjà ouverte).
   *  @param {string} id
   *  @param {OptionsDePanneau} options x et y absents : la fenêtre est centrée
   *  @param {(corps: ElementDePage, panneau: HTMLElement) => unknown} construire remplit le corps de la fenêtre */
  ouvrir(id, { titre, icone, x, y, largeur: largeurVoulue, h, agrandir = true, tiroir = false }, construire) {
    if (Crochets.traite("panneau:demande", id)) return panneauOuvert(id); // ex. fenêtre réduite : restaurée
    let panneau = panneauOuvert(id);
    if (panneau) {
      this.devant(panneau);
      Crochets.annoncer("panneau:ouvert", panneau, id, true);
      return panneau;
    }
    /* la copie qui joue encore la sortie de cette fenêtre (coeur/animations.js) porte les mêmes identifiants intérieurs :
       elle s'efface avant la construction, sinon getElementById trouverait la copie au lieu de la fenêtre vivante */
    document.querySelectorAll(`[data-sortie="${CSS.escape(id)}"]`).forEach(sortie => sortie.remove());
    panneau = el("div", { class: "panel" + (tiroir ? " tiroir" : ""), id: identifiantDuPanneau(id) });
    const largeurEcran = innerWidth,
      hauteurEcran = innerHeight;
    const defaut = this.tailleOrigine(/** @type {number} */ (largeurVoulue), /** @type {number} */ (h), x, y, tiroir);
    Object.assign(panneau.style, defaut);
    panneau.dataset.taille = JSON.stringify({ largeur: largeurVoulue, h });
    panneau.dataset.defaut = JSON.stringify(defaut);
    const memo = tiroir ? null : this.memoire()[id]; // taille et place choisies la dernière fois (sur ce poste)
    if (memo)
      Object.assign(panneau.style, {
        width: Math.min(memo.w, largeurEcran - 20) + "px",
        height: Math.min(memo.h, hauteurEcran - 20) + "px",
        left: Math.min(Math.max(memo.x, 0), largeurEcran - 120) + "px",
        top: Math.min(Math.max(memo.y, 0), hauteurEcran - 60) + "px",
      });
    const head = el(
      "div",
      { class: "panneauEntete", title: tiroir ? "" : "Tirer pour déplacer · double-clic : taille et place d'origine" },
      html`<div class="titreDuPanneau">${svg(/** @type {string} */ (icone))}${titre}</div>`
    );
    if (!tiroir)
      head.addEventListener("dblclick", evenement => {
        if (!(/** @type {HTMLElement} */ (evenement.target).closest("button"))) this.reinitialiser(panneau, id);
      });
    if (agrandir && !tiroir)
      head.append(
        el(
          "button",
          {
            type: "button",
            class: "boutonAgrandirPanneau",
            title: "Agrandir / réduire",
            "aria-label": "Agrandir ou rendre sa taille à la fenêtre",
            onclick: () => this.agrandir(panneau),
          },
          svg("fenetreAgrandir")
        )
      );
    head.append(
      el(
        "button",
        { type: "button", title: "Fermer", "aria-label": "Fermer", onclick: () => this.fermer(id) },
        svg("fermer")
      )
    );
    const body = el("div", { class: "panneauCorps", "data-tour": "corps." + id }); // repère des tutoriels : @corps.<id>
    panneau.append(head, body);
    document.body.append(panneau);
    this.devant(panneau);
    panneau.addEventListener("pointerdown", () => this.devant(panneau));
    if (!tiroir) {
      this.deplacable(panneau, head, id);
      this.redimensionnable(panneau, id);
    }
    construire(body, panneau);
    document.querySelector(`[data-act="${id}"]`)?.classList.add("on");
    Crochets.annoncer("panneau:ouvert", panneau, id, false); // icône, verre, animation d'arrivée, fenêtre minimale
    this.entrer(panneau);
    return panneau;
  },
  /** Le focus entre dans la fenêtre qui s'ouvre (audit d'interface) : Tab parcourt alors ses commandes, au lieu de
     traverser tout l'écran (la fenêtre est la dernière de la page : 42 tabulations depuis l'Accueil). Un champ en cours
     de saisie garde le focus ; Échap rend toujours le focus au bouton d'origine (voir plus bas). @param {HTMLElement} panneau */
  entrer(panneau) {
    const actif = /** @type {?HTMLElement} */ (document.activeElement);
    if (actif?.matches("button, a, [role=button]")) boutonsDOrigine.set(panneau, actif);
    if (actif?.matches?.("input:not([type=checkbox]):not([type=button]), textarea, select, [contenteditable]")) return;
    panneau.tabIndex = -1;
    panneau.focus({ preventScroll: true });
  },
  /** Une action propre à la fenêtre, à gauche du titre : bouton rond, pictogramme, nom obligatoire (infobulle et lecteurs d'écran).
   *  @param {HTMLElement} panneau @param {{icone: string, nom: string, clic: (evenement: MouseEvent) => unknown, class?: string,
   *    [attribut: string]: unknown}} options */
  action(panneau, { icone, nom, clic, ...attrs }) {
    const bouton = el(
      "button",
      {
        type: "button",
        title: nom,
        "aria-label": nom,
        ...attrs,
        class: "boutonEnTetePanneau " + (attrs.class || ""),
        onclick: clic,
      },
      svg(icone)
    );
    /** @type {HTMLElement} */ (panneau.querySelector(".panneauEntete .titreDuPanneau")).before(bouton);
    return bouton;
  },
  /** Les modes de la fenêtre en icônes, dans son en-tête (un choix segmenté : un seul est allumé).
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{id: string, icone: string, nom: string}[]} liste le nom sert d'étiquette et de nom pour les lecteurs d'écran
   *  @param {string} courant le mode allumé
   *  @param {(id: string) => void} choisir appelé au choix d'un mode
   *  @returns {ModesDePanneau} `choisir(id)` allume un mode sans appeler `choisir` */
  modes(panneau, liste, courant, choisir) {
    const seg = el(
      "div",
      { class: "boutonsSegmentes panneauModes", role: "tablist", "aria-label": "Modes" },
      html`${liste.map(
        mode =>
          html`<button type="button" class="boutonPictogramme${mode.id === courant ? " on" : ""}" role="tab" aria-selected="${mode.id === courant}" \
aria-label="${mode.nom}" title="${mode.nom}" data-mode="${mode.id}">${svg(mode.icone)}</button>`
      )}`
    );
    enTete(panneau).append(seg);
    seg.addEventListener("click", evenement => {
      const bouton = /** @type {HTMLElement} */ (evenement.target).closest("[data-mode]");
      if (bouton) choisir(/** @type {string} */ (bouton.dataset.mode));
    });
    return {
      /** Allume le mode choisi et prévient. @param {string} id */
      choisir(id) {
        seg.querySelectorAll("[data-mode]").forEach(bouton => {
          const allume = bouton.dataset.mode === id;
          bouton.classList.toggle("on", allume);
          bouton.setAttribute("aria-selected", String(allume));
        });
      },
    };
  },
  /** Les commandes toujours là de la fenêtre, à droite de son en-tête avant l'écrou : ↶ ↷ (seulement si l'annulation existe)
   *  et la corbeille (charte § 14, article 1). Un nouvel appel remplace les précédentes ; `contenuHtml` vide les retire.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {string} [contenuHtml] des `.boutonPictogramme` (la corbeille : `.boutonPictogramme.danger`)
   *  @returns {HTMLElement | null} le groupe, ou null */
  commandes(panneau, contenuHtml) {
    panneau?.querySelectorAll(":scope > .panneauEntete > .commandesEnTete").forEach(ancienne => ancienne.remove());
    if (!panneau || !contenuHtml) return null;
    const commandes = el("span", { class: "commandesEnTete" }, html.brut(contenuHtml));
    enTete(panneau).append(commandes);
    return commandes;
  },
  /** La capsule d'action de la fenêtre : en bas, au centre, en verre, avec l'action principale (`.btn.actionPrincipale`, icône et mot)
   *  et d'éventuelles actions en `.boutonPictogramme`. Il n'y en a qu'une par fenêtre : la nouvelle remplace l'ancienne ; `contenuHtml` vide la retire.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {string} [contenuHtml] le contenu de la capsule
   *  @returns {HTMLElement | null} la capsule, ou null */
  capsule(panneau, contenuHtml) {
    panneau?.querySelectorAll(":scope > .capsule").forEach(ancienne => ancienne.remove());
    if (!panneau || !contenuHtml) return null;
    const capsule = el("div", { class: "capsule" }, html.brut(contenuHtml));
    panneau.append(capsule);
    return capsule;
  },
  /** Le tiroir de réglages rares : un écrou dans l'en-tête, un tiroir qui glisse dans la fenêtre même (fermé par un clic
   *  à côté ou Échap). `construire(tiroir)` le remplit à chaque ouverture et à chaque `rendre()`.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{nom?: string, construire: (tiroir: HTMLElement) => void, sansEffet?: string}} o `sansEffet` : ce qui ne réagit pas au
   *    geste qui referme le tiroir (des prénoms : refermer ne doit marquer personne)
   *  @returns {TiroirDePanneau} */
  tiroir(panneau, { nom = "Réglages", construire, sansEffet = "" }) {
    const tiroir = el("aside", { class: "tiroirReglages", "aria-label": nom }),
      bouton = el(
        "button",
        {
          type: "button",
          class: "boutonPictogramme boutonReglagesPanneau",
          title: nom,
          "aria-label": nom,
          "aria-pressed": "false",
        },
        svg("rouage")
      );
    panneau.append(tiroir);
    enTete(panneau).append(bouton);
    const api = {
      bouton,
      element: tiroir,
      ouvert: () => tiroir.classList.contains("ouvert"),
      rendre() {
        if (api.ouvert()) construire(tiroir);
      },
      /** Ouvre le tiroir des réglages. */
      ouvrir() {
        construire(tiroir);
        tiroir.classList.add("ouvert");
        bouton.setAttribute("aria-pressed", "true");
      },
      fermer() {
        tiroir.classList.remove("ouvert");
        bouton.setAttribute("aria-pressed", "false");
      },
    };
    bouton.onclick = () => (api.ouvert() ? api.fermer() : api.ouvrir());
    panneau.addEventListener("pointerdown", evenement => {
      if (
        api.ouvert() &&
        !(/** @type {HTMLElement} */ (evenement.target).closest(".tiroirReglages, .boutonReglagesPanneau"))
      )
        api.fermer();
    });
    if (sansEffet)
      retenirLeGeste(panneau, touche => {
        if (!api.ouvert() || touche.closest(".tiroirReglages") || !touche.closest(sansEffet)) return false;
        api.fermer();
        this.devant(panneau);
        return true;
      });
    panneau.addEventListener("tiroir:ferme", () => api.fermer());
    return api;
  },
  /** Le « ? » de la fenêtre : il pose une bulle numérotée sur chaque commande (coeur/aide-bulles.js).
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{sur: string, texte: string}[] | (() => {sur: string, texte: string}[])} bulles ou une fonction qui les donne (le contenu change avec le mode) */
  aide(panneau, bulles) {
    const bouton = el(
      "button",
      {
        type: "button",
        class: "boutonPictogramme panneauAide",
        title: "Aide : une bulle par commande",
        "aria-label": "Aide",
        "aria-pressed": "false",
      },
      svg("aide")
    );
    enTete(panneau).append(bouton);
    bouton.onclick = () => {
      const oui = AideBulles.basculer(panneau, typeof bulles === "function" ? bulles() : bulles);
      bouton.setAttribute("aria-pressed", String(oui));
    };
    panneau.addEventListener("aide:retiree", () => bouton.setAttribute("aria-pressed", "false"));
    return bouton;
  },
  /** Le bouton de la corbeille d'une fenêtre (`.boutonPictogramme.danger`, pictogramme `corbeille`) : à donner à `commandes`.
   *  @param {string} nom ce qu'elle efface, en infobulle et pour les lecteurs d'écran
   *  @param {string} [id] identifiant du bouton (les scénarios le visent)
   *  @param {string} [icone] le pictogramme, « corbeille » par défaut
   *  @returns {string} le bouton en HTML */
  corbeille(nom, id = "", icone = "corbeille") {
    return `<button type="button" class="boutonPictogramme danger"${id ? ` id="${id}"` : ""} title="${esc(nom)}" aria-label="${esc(nom)}">${svg(icone)}</button>`;
  },
  /** Monte d'un coup l'en-tête d'une fenêtre d'outil dans le gabarit (charte § 14, article 1) : les modes, la corbeille, le
   *  tiroir ⚙ et le « ? ». Chaque pièce est facultative.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{modes?: {liste: {id: string, icone: string, nom: string}[], courant: string, choisir: (id: string) => void},
   *    corbeille?: {nom: string, id?: string, clic: (evenement: MouseEvent) => void, icone?: string},
   *    reglages?: {nom?: string, construire: (tiroir: HTMLElement) => void},
   *    aide?: {sur: string, texte: string}[] | (() => {sur: string, texte: string}[])}} o
   *  @returns {{modes: ModesDePanneau | null, tiroir: TiroirDePanneau | null, corbeille: HTMLElement | null}} les pièces montées */
  gabarit(panneau, { modes, corbeille, reglages, aide }) {
    const modesPoses = modes ? this.modes(panneau, modes.liste, modes.courant, modes.choisir) : null;
    let corbeillePosee = null;
    if (corbeille) {
      const groupe = this.commandes(panneau, this.corbeille(corbeille.nom, corbeille.id, corbeille.icone));
      corbeillePosee = /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (groupe).firstElementChild);
      corbeillePosee.onclick = corbeille.clic;
    }
    const tiroirPose = reglages ? this.tiroir(panneau, reglages) : null;
    if (aide) this.aide(panneau, aide);
    return { modes: modesPoses, tiroir: tiroirPose, corbeille: corbeillePosee };
  },
  /** Ferme un panneau. @param {string} id */
  fermer(id) {
    const panneau = panneauOuvert(id);
    Crochets.annoncer("panneau:fermeture", id, panneau);
    if (panneau) {
      panneau.dispatchEvent(new Event("fermeture"));
      panneau.remove();
    }
    document.querySelector(`[data-act="${id}"]`)?.classList.remove("on");
  },
  /** Ouvre la fenêtre si elle est fermée, la ferme sinon.
   *  @param {string} id @param {OptionsDePanneau} reglages @param {(corps: ElementDePage, panneau: HTMLElement) => unknown} construire mêmes réglages que « ouvrir » */
  basculer(id, reglages, construire) {
    if (Crochets.traite("panneau:demande", id)) return panneauOuvert(id);
    panneauOuvert(id) ? this.fermer(id) : this.ouvrir(id, reglages, construire);
  },
  /** Met un panneau devant les autres. @param {HTMLElement} panneau */
  devant(panneau) {
    panneau.style.zIndex = /** @type {string} */ (/** @type {unknown} */ (++this.dernierPlan));
  },
  /** Agrandit un panneau ou lui rend sa taille. @param {HTMLElement} panneau */
  agrandir(panneau) {
    if (panneau.classList.toggle("grand")) {
      panneau.dataset.avant = JSON.stringify({
        left: panneau.style.left,
        top: panneau.style.top,
        width: panneau.style.width,
        height: panneau.style.height,
      });
      Object.assign(panneau.style, {
        left: "2rem",
        top: "5.6rem",
        width: `calc(100vw - ${6.2 + 4}rem)`,
        height: `calc(100vh - 9rem)`,
      });
    } else Object.assign(panneau.style, JSON.parse(/** @type {string} */ (panneau.dataset.avant)));
    const boutonAgrandir = panneau.querySelector(".panneauEntete .boutonAgrandirPanneau");
    if (boutonAgrandir)
      boutonAgrandir.innerHTML = html`${svg(panneau.classList.contains("grand") ? "fenetreRestaurer" : "fenetreAgrandir")}`;
    panneau.dispatchEvent(new Event("taille"));
  },
  /** Rend un panneau déplaçable par sa poignée (panneaux-gestes.js) ; la place est retenue à la fin du geste.
   *  @param {HTMLElement} panneau @param {HTMLElement} poignee @param {string} [id] */
  deplacable(panneau, poignee, id) {
    rendreDeplacable(panneau, poignee, id ? () => this.retenir(panneau, id) : null);
  },
  /** Redimensionner : coin bas-droit (poignée visible), bords droit, gauche et bas (panneaux-gestes.js).
   *  @param {HTMLElement} panneau @param {string} id */
  redimensionnable(panneau, id) {
    rendreRedimensionnable(panneau, {
      devant: () => this.devant(panneau),
      retenir: () => this.retenir(panneau, id),
      marquer: enCours => panneau.classList.toggle("enRedimensionnement", enCours),
    });
  },
  CLE: DEMO ? "gldemo-panneaux" : "gl-panneaux", // réglage du poste, commun aux deux éditions ; la classe de démonstration a sa copie
  memoire() {
    try {
      return JSON.parse(localStorage.getItem(this.CLE) || "{}");
    } catch {
      return {};
    }
  },
  /** Retient la place et la taille d'un panneau. @param {HTMLElement} panneau @param {string} id */
  retenir(panneau, id) {
    if (!id) return;
    if (/^doc-/.test(id)) id = "doc"; // toutes les fenêtres de documents partagent la même taille et la même place
    this.noter(id, { w: panneau.offsetWidth, h: panneau.offsetHeight, x: panneau.offsetLeft, y: panneau.offsetTop });
  },
  /** Note la place d'un panneau dans le navigateur ; sans place (undefined), l'oublie : JSON.stringify omet une valeur
   *  undefined. @param {string} id @param {Rectangle} [place] */
  noter(id, place) {
    const memoire = this.memoire();
    memoire[id] = place;
    try {
      localStorage.setItem(this.CLE, JSON.stringify(memoire));
    } catch {
      // stockage du navigateur refusé (navigation privée) : la place sera oubliée au prochain lancement
    }
  },
  /** Rend à un panneau sa place et sa taille d'origine. @param {HTMLElement} panneau @param {string} id */
  reinitialiser(panneau, id) {
    this.noter(id, undefined);
    panneau.classList.remove("grand");
    delete panneau.dataset.avant;
    Object.assign(panneau.style, JSON.parse(/** @type {string} */ (panneau.dataset.defaut)));
    panneau.dispatchEvent(new Event("taille"));
  },
};

/** Échap seule, Glacis démarré, hors d'un champ de saisie, sans fenêtre de dialogue, menu, visite guidée ou autre
   élément qui la prend avant les panneaux. @param {KeyboardEvent} evenement */
function echapPourLesPanneaux(evenement) {
  if (evenement.key !== "Escape" || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return false;
  if (evenement.defaultPrevented || !demarre) return false;
  const champ =
    "input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable]:not([contenteditable=false])";
  if (/** @type {HTMLElement} */ (evenement.target).closest?.(champ)) return false;
  if (
    document.querySelector(".fondDeDialogue, :popover-open, .fenetreEditionCreneau, #panneauEdit, #panneau-assistant")
  )
    return false;
  return !(Visites.enCours() || Navigation.ouverte || SitesBarre.ouvert?.() || Panneaux.echapGardee());
}
/** Le panneau ouvert le plus en avant (le plus grand z-index), s'il y en a un. @returns {?HTMLElement} */
function panneauDeDevant() {
  return [...document.querySelectorAll(".panel[id^='panneau-']:not(.reduit):not(.enReduction)")]
    .filter(element => element.getClientRects().length)
    .sort((premier, second) => +second.style.zIndex - +premier.style.zIndex)[0];
}
/* ---------- Échap ferme la fenêtre du dessus (audit d'ergonomie du 11 novembre 2026, lot A) ----------
   Les fenêtres (Outils, Élèves, Appel, Rappels, Documents, Réglages, outils…) s'empilaient : Échap ne les fermait pas.
   Une seule à la fois, la plus en avant ; le focus revient au bouton qui l'avait ouverte. On laisse la touche à ce qui
   la gère déjà : saisie en cours, dialogue, visite guidée, présentation, assistant, navigation dépliée, menu ou
   palette ouverts, liste des sites, modification de l'Accueil, panneau d'édition de l'emploi du temps, écran Applis.
   Écoute en capture : décider avant que la touche ne descende vers le tableau ou un rituel. */
document.addEventListener(
  "keydown",
  evenement => {
    if (!echapPourLesPanneaux(evenement)) return;
    const panneau = panneauDeDevant();
    if (!panneau) return;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
    if (panneau.querySelector(":scope > .tiroirReglages.ouvert"))
      return panneau.dispatchEvent(new Event("tiroir:ferme")); // le tiroir d'abord
    /* le focus revient au bouton qui l'a ouverte ; s'il n'est plus là (grille des outils), au bouton du dock ; sinon à
       Explorer, où la fenêtre se trouve */
    const id = cleDuPanneau(panneau),
      retours = [
        boutonsDOrigine.get(panneau),
        document.querySelector(`[data-act="${id}"]`),
        Lanceur.clePanneau(id) ? document.querySelector('#side [data-act="applis"]') : null,
      ];
    Panneaux.fermer(id);
    /** @type {HTMLElement | undefined} */ (
      retours.find(retour => retour?.isConnected && retour.getClientRects().length && !retour.closest("[inert]"))
    )?.focus({ preventScroll: true });
  },
  true
);

export { Panneaux };

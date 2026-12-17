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
import { el, esc } from "./page.js";
import { Visites } from "./visites.js";

/** L'en-tête de la fenêtre dans le gabarit commun (charte § 14, article 1) : la fenêtre reçoit la classe « gabarit » (une
 *  fenêtre d'outil y gagne une vraie ligne d'en-tête, sa tuile et son nom à gauche) et un écart qui pousse à droite ce qui
 *  suit les modes. @param {HTMLElement} panneau la fenêtre @returns {HTMLElement} l'en-tête */
function enTete(panneau) {
  const h = panneau.querySelector(".phead");
  panneau.classList.add("gabarit");
  if (!h.querySelector(":scope > .pEcart")) h.append(el("span", { class: "pEcart" }));
  return h;
}

/** Ce qu'on dit à « ouvrir » d'une fenêtre : son titre, son icône, sa place (x, y : centrée si absents), sa taille.
 *  @typedef {{titre?: string, icone?: string, x?: number, y?: number, largeur?: number, h?: number, agrandir?: boolean,
 *    tiroir?: boolean}} OptionsDePanneau */

/** Les panneaux flottants : basculer (ouvrir ou fermer), devant, agrandir, fermer, la place retenue de chaque fenêtre ;
 *  le gabarit d'en-tête (nom à gauche, modes en icônes, ⚙ tiroir, ? bulles, pastilles : charte § 14). */
const Panneaux = {
  z: 60,
  /* ce qui garde la touche Échap pour soi (présentation, modification de l'Accueil, Explorer…) : chacun le déclare
     (Panneaux.garderEchap) ; Échap ne ferme alors pas la fenêtre du dessus (le socle ne connaît pas ces écrans) */
  _echap: [],
  /** @param {Function} fonction vrai quand ce module garde la touche Échap */
  garderEchap(fonction) {
    this._echap.push(fonction);
  },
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
   *  @param {(corps: ElementDePage, panneau: HTMLElement) => *} construire remplit le corps de la fenêtre */
  ouvrir(id, { titre, icone, x, y, largeur: largeurVoulue, h, agrandir = true, tiroir = false }, construire) {
    if (Crochets.traite("panneau:demande", id)) return document.getElementById("p-" + id); // ex. fenêtre réduite : restaurée
    let panneau = document.getElementById("p-" + id);
    if (panneau) {
      this.devant(panneau);
      Crochets.annoncer("panneau:ouvert", panneau, id, true);
      return panneau;
    }
    /* la copie qui joue encore la sortie de cette fenêtre (coeur/animations.js) porte les mêmes identifiants intérieurs :
       elle s'efface avant la construction, sinon getElementById trouverait la copie au lieu de la fenêtre vivante */
    document.querySelectorAll(`[data-sortie="${CSS.escape(id)}"]`).forEach(sortie => sortie.remove());
    panneau = el("div", { class: "panel" + (tiroir ? " tiroir" : ""), id: "p-" + id });
    const largeurEcran = innerWidth,
      hauteurEcran = innerHeight;
    const defaut = this.tailleOrigine(largeurVoulue, h, x, y, tiroir);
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
      { class: "phead", title: tiroir ? "" : "Tirer pour déplacer · double-clic : taille et place d'origine" },
      `<div class="pt">${svg(icone)}${esc(titre)}</div>`
    );
    if (!tiroir)
      head.addEventListener("dblclick", evenement => {
        if (!evenement.target.closest("button")) this.reinitialiser(panneau, id);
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
          svg("fenAgrandir")
        )
      );
    head.append(
      el(
        "button",
        { type: "button", title: "Fermer", "aria-label": "Fermer", onclick: () => this.fermer(id) },
        svg("fermer")
      )
    );
    const body = el("div", { class: "pbody", "data-tour": "corps." + id }); // repère des tutoriels : @corps.<id>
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
  /* le focus entre dans la fenêtre qui s'ouvre (audit d'interface) : Tab parcourt alors ses commandes, au lieu de
     traverser tout l'écran (la fenêtre est la dernière de la page : 42 tabulations depuis l'Accueil). Un champ en cours
     de saisie garde le focus ; Échap rend toujours le focus au bouton d'origine (voir plus bas). */
  entrer(panneau) {
    const actif = document.activeElement;
    if (actif?.matches?.("input:not([type=checkbox]):not([type=button]), textarea, select, [contenteditable]")) return;
    panneau.tabIndex = -1;
    panneau.focus({ preventScroll: true });
  },
  /* une action propre à la fenêtre, à gauche du titre : bouton rond, pictogramme, nom obligatoire (infobulle et lecteurs d'écran) */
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
    panneau.querySelector(".phead .pt").before(bouton);
    return bouton;
  },
  /** Les modes de la fenêtre en icônes, dans son en-tête (un choix segmenté : un seul est allumé).
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{id: string, icone: string, nom: string}[]} liste le nom sert d'étiquette et de nom pour les lecteurs d'écran
   *  @param {string} courant le mode allumé
   *  @param {(id: string) => void} choisir appelé au choix d'un mode
   *  @returns {{choisir: (id: string) => void}} `choisir(id)` allume un mode sans appeler `choisir` */
  modes(panneau, liste, courant, choisir) {
    const seg = el(
      "div",
      { class: "boutonsSegmentes pModes", role: "tablist", "aria-label": "Modes" },
      liste
        .map(
          mode =>
            `<button type="button" class="btnIc${mode.id === courant ? " on" : ""}" role="tab" aria-selected="${mode.id === courant}" ` +
            `aria-label="${esc(mode.nom)}" title="${esc(mode.nom)}" data-mode="${mode.id}">${svg(mode.icone)}</button>`
        )
        .join("")
    );
    enTete(panneau).append(seg);
    seg.addEventListener("click", evenement => {
      const bouton = evenement.target.closest("[data-mode]");
      if (bouton) choisir(bouton.dataset.mode);
    });
    return {
      /** Allume le mode choisi et prévient. */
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
   *  et la corbeille (charte § 14, article 1). Un nouvel appel remplace les précédentes ; `html` vide les retire.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {string} [html] des `.btnIc` (la corbeille : `.btnIc.danger`)
   *  @returns {HTMLElement | null} le groupe, ou null */
  commandes(panneau, html) {
    panneau?.querySelectorAll(":scope > .phead > .commandesEnTete").forEach(ancienne => ancienne.remove());
    if (!panneau || !html) return null;
    const commandes = el("span", { class: "commandesEnTete" }, html);
    enTete(panneau).append(commandes);
    return commandes;
  },
  /** La capsule d'action de la fenêtre : en bas, au centre, en verre, avec l'action principale (`.btn.actionPrincipale`, icône et mot)
   *  et d'éventuelles actions en `.btnIc`. Il n'y en a qu'une par fenêtre : la nouvelle remplace l'ancienne ; `html` vide la retire.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {string} [html] le contenu de la capsule
   *  @returns {HTMLElement | null} la capsule, ou null */
  capsule(panneau, html) {
    panneau?.querySelectorAll(":scope > .capsule").forEach(ancienne => ancienne.remove());
    if (!panneau || !html) return null;
    const capsule = el("div", { class: "capsule" }, html);
    panneau.append(capsule);
    return capsule;
  },
  /** Le tiroir de réglages rares : un écrou dans l'en-tête, un tiroir qui glisse dans la fenêtre même (fermé par un clic
   *  à côté ou Échap). `construire(tiroir)` le remplit à chaque ouverture et à chaque `rendre()`.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{nom?: string, construire: (tiroir: HTMLElement) => void}} o
   *  @returns {{ouvert: () => boolean, ouvrir: () => void, fermer: () => void, rendre: () => void, bouton: HTMLElement, element: HTMLElement}} */
  tiroir(panneau, { nom = "Réglages", construire }) {
    const tiroir = el("aside", { class: "tiroirReg", "aria-label": nom }),
      bouton = el(
        "button",
        {
          type: "button",
          class: "btnIc boutonReglagesPanneau",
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
      if (api.ouvert() && !evenement.target.closest(".tiroirReg, .boutonReglagesPanneau")) api.fermer();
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
        class: "btnIc pAide",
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
  /** Le bouton de la corbeille d'une fenêtre (`.btnIc.danger`, pictogramme `corbeille`) : à donner à `commandes`.
   *  @param {string} nom ce qu'elle efface, en infobulle et pour les lecteurs d'écran
   *  @param {string} [id] identifiant du bouton (les scénarios le visent)
   *  @param {string} [icone] le pictogramme, « corbeille » par défaut
   *  @returns {string} le bouton en HTML */
  corbeille(nom, id = "", icone = "corbeille") {
    return `<button type="button" class="btnIc danger"${id ? ` id="${id}"` : ""} title="${esc(nom)}" aria-label="${esc(nom)}">${svg(icone)}</button>`;
  },
  /** Monte d'un coup l'en-tête d'une fenêtre d'outil dans le gabarit (charte § 14, article 1) : les modes, la corbeille, le
   *  tiroir ⚙ et le « ? ». Chaque pièce est facultative.
   *  @param {HTMLElement} panneau la fenêtre
   *  @param {{modes?: {liste: {id: string, icone: string, nom: string}[], courant: string, choisir: (id: string) => void},
   *    corbeille?: {nom: string, id?: string, clic: (evenement: MouseEvent) => void, icone?: string},
   *    reglages?: {nom?: string, construire: (tiroir: HTMLElement) => void},
   *    aide?: {sur: string, texte: string}[] | (() => {sur: string, texte: string}[])}} o
   *  @returns {{modes: object | null, tiroir: object | null, corbeille: HTMLElement | null}} les pièces montées */
  gabarit(panneau, { modes, corbeille, reglages, aide }) {
    const modesPoses = modes ? this.modes(panneau, modes.liste, modes.courant, modes.choisir) : null;
    let corbeillePosee = null;
    if (corbeille) {
      const groupe = this.commandes(panneau, this.corbeille(corbeille.nom, corbeille.id, corbeille.icone));
      corbeillePosee = /** @type {HTMLElement} */ (groupe.firstElementChild);
      corbeillePosee.onclick = corbeille.clic;
    }
    const tiroirPose = reglages ? this.tiroir(panneau, reglages) : null;
    if (aide) this.aide(panneau, aide);
    return { modes: modesPoses, tiroir: tiroirPose, corbeille: corbeillePosee };
  },
  /** Ferme un panneau. */
  fermer(id) {
    const panneau = document.getElementById("p-" + id);
    Crochets.annoncer("panneau:fermeture", id, panneau);
    if (panneau) {
      panneau.dispatchEvent(new Event("fermeture"));
      panneau.remove();
    }
    document.querySelector(`[data-act="${id}"]`)?.classList.remove("on");
  },
  /** Ouvre la fenêtre si elle est fermée, la ferme sinon.
   *  @param {string} id @param {OptionsDePanneau} reglages @param {(corps: ElementDePage, panneau: HTMLElement) => *} construire mêmes réglages que « ouvrir » */
  basculer(id, reglages, construire) {
    if (Crochets.traite("panneau:demande", id)) return document.getElementById("p-" + id);
    document.getElementById("p-" + id) ? this.fermer(id) : this.ouvrir(id, reglages, construire);
  },
  devant(panneau) {
    panneau.style.zIndex = ++this.z;
  },
  /** Agrandit un panneau ou lui rend sa taille. */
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
    } else Object.assign(panneau.style, JSON.parse(panneau.dataset.avant));
    const boutonAgrandir = panneau.querySelector(".phead .boutonAgrandirPanneau");
    if (boutonAgrandir)
      boutonAgrandir.innerHTML = svg(panneau.classList.contains("grand") ? "fenRestaurer" : "fenAgrandir");
    panneau.dispatchEvent(new Event("taille"));
  },
  /** Rend un panneau déplaçable par sa poignée. */
  deplacable(panneau, poignee, id) {
    let origineX,
      origineY,
      departX,
      departY,
      actif = false,
      bouge = false;
    poignee.addEventListener("pointerdown", evenement => {
      if (evenement.target.closest("button")) return;
      actif = true;
      bouge = false;
      poignee.setPointerCapture(evenement.pointerId);
      origineX = evenement.clientX;
      origineY = evenement.clientY;
      departX = panneau.offsetLeft;
      departY = panneau.offsetTop;
    });
    poignee.addEventListener("pointermove", evenement => {
      if (!actif) return;
      if (Math.abs(evenement.clientX - origineX) + Math.abs(evenement.clientY - origineY) > 3) bouge = true;
      const nouveauX = Math.min(
          Math.max(departX + evenement.clientX - origineX, -panneau.offsetWidth + 120),
          innerWidth - 120
        ),
        nouveauY = Math.min(Math.max(departY + evenement.clientY - origineY, 0), innerHeight - 60);
      panneau.style.left = nouveauX + "px";
      panneau.style.top = nouveauY + "px";
    });
    poignee.addEventListener("pointerup", () => {
      actif = false;
      if (bouge && id && !panneau.classList.contains("grand")) this.retenir(panneau, id);
    });
  },
  /* redimensionner : coin bas-droit (poignée visible), bords droit, gauche et bas */
  redimensionnable(panneau, id) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const minW = 16 * rem,
      minH = 8 * rem,
      droite = () => innerWidth - 6.2 * rem - 4; // ne pas recouvrir la barre latérale
    const brancher = (poignee, sens) => {
      let origineX,
        origineY,
        largeurDepart,
        hauteurDepart,
        gaucheDepart,
        actif = false,
        raf = 0;
      poignee.addEventListener("pointerdown", evenement => {
        evenement.preventDefault();
        evenement.stopPropagation();
        actif = true;
        poignee.setPointerCapture(evenement.pointerId);
        this.devant(panneau);
        if (panneau.classList.contains("grand")) {
          panneau.classList.remove("grand");
          delete panneau.dataset.avant;
        }
        origineX = evenement.clientX;
        origineY = evenement.clientY;
        largeurDepart = panneau.offsetWidth;
        hauteurDepart = panneau.offsetHeight;
        gaucheDepart = panneau.offsetLeft;
        panneau.classList.add("redim");
      });
      poignee.addEventListener("pointermove", evenement => {
        if (!actif) return;
        const dx = evenement.clientX - origineX,
          dy = evenement.clientY - origineY;
        if (sens.includes("d"))
          panneau.style.width = Math.max(Math.min(largeurDepart + dx, droite() - panneau.offsetLeft), minW) + "px";
        if (sens.includes("g")) {
          const w = Math.min(Math.max(largeurDepart - dx, minW), gaucheDepart + largeurDepart);
          panneau.style.width = w + "px";
          panneau.style.left = gaucheDepart + largeurDepart - w + "px";
        }
        if (sens.includes("b"))
          panneau.style.height =
            Math.min(Math.max(hauteurDepart + dy, minH), innerHeight - panneau.offsetTop - 4) + "px";
        if (!raf)
          raf = requestAnimationFrame(() => {
            raf = 0;
            panneau.dispatchEvent(new Event("taille"));
          });
      });
      /** Termine le redimensionnement. */
      const fin = () => {
        if (!actif) return;
        actif = false;
        panneau.classList.remove("redim");
        this.retenir(panneau, id);
        panneau.dispatchEvent(new Event("taille"));
      };
      poignee.addEventListener("pointerup", fin);
      poignee.addEventListener("pointercancel", fin);
    };
    const coin = el("div", { class: "pgrip", title: "Tirer pour changer la taille de la fenêtre" });
    const bordDroit = el("div", { class: "pbord d" }),
      bordBas = el("div", { class: "pbord b" }),
      bordGauche = el("div", { class: "pbord g" });
    panneau.append(bordDroit, bordBas, bordGauche, coin);
    brancher(coin, "db");
    brancher(bordDroit, "d");
    brancher(bordBas, "b");
    brancher(bordGauche, "g");
  },
  CLE: DEMO ? "gldemo-panneaux" : "gl-panneaux", // réglage du poste, commun aux deux éditions ; la classe de démonstration a sa copie
  memoire() {
    try {
      return JSON.parse(localStorage.getItem(this.CLE) || "{}");
    } catch {
      return {};
    }
  },
  /** Retient la place et la taille d'un panneau. */
  retenir(panneau, id) {
    if (!id) return;
    if (/^doc-/.test(id)) id = "doc"; // toutes les fenêtres de documents partagent la même taille et la même place
    this.noter(id, { w: panneau.offsetWidth, h: panneau.offsetHeight, x: panneau.offsetLeft, y: panneau.offsetTop });
  },
  /** Note la place d'un panneau dans le navigateur ; sans place (undefined), l'oublie : JSON.stringify omet une valeur
   *  undefined. @param {string} id @param {object} [place] */
  noter(id, place) {
    const memoire = this.memoire();
    memoire[id] = place;
    try {
      localStorage.setItem(this.CLE, JSON.stringify(memoire));
    } catch {
      // stockage du navigateur refusé (navigation privée) : la place sera oubliée au prochain lancement
    }
  },
  /** Rend à un panneau sa place et sa taille d'origine. */
  reinitialiser(panneau, id) {
    this.noter(id, undefined);
    panneau.classList.remove("grand");
    delete panneau.dataset.avant;
    Object.assign(panneau.style, JSON.parse(panneau.dataset.defaut));
    panneau.dispatchEvent(new Event("taille"));
  },
};

/* Échap seule, Glacis démarré, hors d'un champ de saisie, sans fenêtre de dialogue, menu, visite guidée ou autre
   élément qui la prend avant les panneaux */
function echapPourLesPanneaux(evenement) {
  if (evenement.key !== "Escape" || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return false;
  if (evenement.defaultPrevented || !demarre) return false;
  const champ =
    "input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable]:not([contenteditable=false])";
  if (evenement.target.closest?.(champ)) return false;
  if (document.querySelector(".dlgFond, :popover-open, .edPop, #panneauEdit, #p-assistant")) return false;
  return !(Visites.enCours() || Navigation.ouverte || SitesBarre.ouvert?.() || Panneaux.echapGardee());
}
/* le panneau ouvert le plus en avant (le plus grand z-index), s'il y en a un */
function panneauDeDevant() {
  return [...document.querySelectorAll(".panel[id^='p-']:not(.reduit):not(.enReduction)")]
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
    if (panneau.querySelector(":scope > .tiroirReg.ouvert")) return panneau.dispatchEvent(new Event("tiroir:ferme")); // le tiroir d'abord
    /* le focus revient au bouton qui l'a ouverte ; s'il n'est pas dans le dock (grille des outils, fonction retirée) : à Explorer, où elle se trouve */
    const id = panneau.id.slice(2),
      retour =
        document.querySelector(`[data-act="${id}"]`) ||
        (Lanceur.clePanneau(id) ? document.querySelector('#side [data-act="applis"]') : null);
    Panneaux.fermer(id);
    if (retour?.getClientRects().length && !retour.closest("[inert]")) retour.focus({ preventScroll: true });
  },
  true
);

export { Panneaux };

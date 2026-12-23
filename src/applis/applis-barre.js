/* Explorer, la barre de l'appli : la barre de menus devenue celle de l'appli ouverte (nom, modes, réglages, aide, bord à bord,
   quitter), le menu de l'appli et les clics renvoyés à sa page (partie de Applis).
   Couche : fonctions (applis/). Emploie applis.js (l'objet Applis, auquel ce fichier ajoute ses membres) et le socle
     (AccesRapides, Lanceur, icônes, page, messages d'erreur).
   Données : aucune qui lui soit propre ; ce que l'appli déclare (barreSure) reste en mémoire dans sa scène.
   Accroches : AccesRapides.poser (la barre de menus de l'appli) ; Lanceur.retenirRetour (le menu de l'appli).
   Pourquoi ainsi : Applis tient en plusieurs fichiers pour rester lisible ; ses membres s'appellent par « this », jamais par
     une importation de ce module (il se charge après applis.js). */
import { Applis } from "./applis.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Mouv } from "../coeur/animations.js";
import { ICONES, svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Lanceur } from "../coeur/lanceur.js";
import { $, el, html } from "../coeur/page.js";

/** @typedef {{ modes: { id: string, nom: string, icone?: ?string }[], mode: ?string, reglages: ?string, aide: ?string }} BarreDeLAppli */
/** @typedef {import("./applis-lancement.js").SceneAppli} SceneAppli */
/** Ce que l'appli déclare par le pont pour son en-tête (op « barre ») : rien n'y est sûr, barreSure trie.
 *  @typedef {{modes?: {id?: unknown, nom?: unknown, icone?: unknown}[], mode?: unknown, reglages?: unknown,
 *    aide?: unknown}} DeclarationDeBarre */
/** La barre de menus devenue celle de l'appli, son menu et les clics renvoyés à sa page : la partie de Applis écrite ici.
 *  @typedef {{
 *    poserBarre(): void, menuAppli(cible: HTMLElement): void,
 *    signaler(scene: SceneAppli, evenement: string, donnees?: object): void,
 *    barreSure(declaration?: DeclarationDeBarre): BarreDeLAppli, placerCapsule(): void,
 *  }} MembresDeLaBarre */
/** Un élément de la barre ou du menu de l'appli, présent par construction. @param {string} selecteur @param {ParentNode} [racine] @returns {HTMLElement} */
const present = (selecteur, racine = document) => /** @type {HTMLElement} */ (racine.querySelector(selecteur));
/* la barre d'une appli : ses modes en onglets (rien si elle n'en déclare pas) */
/** @param {BarreDeLAppli} barre */
function modesDeLaBarreHtml(barre) {
  if (!barre.modes.length) return "";
  const onglet = (/** @type {BarreDeLAppli["modes"][number]} */ mode) =>
    html`<button type="button" class="ongletSegmente${mode.id === barre.mode ? " on" : ""}" role="tab" aria-selected="${mode.id === barre.mode}" \
data-mode="${mode.id}" title="${mode.nom}">${mode.icone ? svg(mode.icone) : ""}<span>${mode.nom}</span></button>`;
  return html`<span class="explorerSeparateur" aria-hidden="true"></span><div class="ongletsSegmentes" role="tablist" aria-label="Modes de l'appli">${barre.modes.map(onglet)}</div>`;
}
/* la barre d'une appli, à droite : ses réglages et son aide (si elle les déclare), bord à bord, quitter */
/** @param {BarreDeLAppli} barre */
function actionsDeLaBarreHtml(barre) {
  const reglages = html`<button type="button" class="appliBarreMenuBouton" id="appliBarreReglages" title="${barre.reglages}" aria-label="${barre.reglages}">${svg("rouage")}</button>`;
  const aide = html`<button type="button" class="appliBarreMenuBouton" id="appliBarreAide" title="${barre.aide}" aria-label="${barre.aide}">${svg("aide")}</button>`;
  const quitter = html`<button type="button" class="explorerFermer" id="appliBarreQuitter" title="Quitter l'appli : elle se ferme et quitte le dock (ce qu'elle a enregistré est gardé)" \
aria-label="Quitter l'appli">${svg("fermer")}</button>`;
  return html`<div class="seancesBarre appliBarreActions"><span class="explorerSeparateur" aria-hidden="true"></span>
        ${barre.reglages ? reglages : ""}
        ${barre.aide ? aide : ""}
        ${barre.reglages || barre.aide ? html`<span class="explorerSeparateur" aria-hidden="true"></span>` : ""}
        <button type="button" class="appliBarreMenuBouton" id="appliBarreBordABord" title="Bord à bord : l'appli sur tout l'écran" aria-label="Bord à bord">${svg("pleinEcran")}</button>
        ${quitter}</div>`;
}
/* le menu de l'appli : les applis ouvertes (s'il y en a plusieurs), celle qu'on regarde cochée */
/** @param {SceneAppli[]} scenes @param {SceneAppli} scene */
function applisOuvertesHtml(scenes, scene) {
  if (scenes.length <= 1) return html``;
  const ligne = (/** @type {SceneAppli} */ autreScene) =>
    html`<button type="button" role="menuitemradio" aria-checked="${autreScene === scene}" data-action-du-menu="ap"
      data-appli-ouverte="${autreScene.appli.id}"><span class="appliMenuCoche">${
        autreScene === scene ? svg("coche") : ""
      }</span>${autreScene.appli.nom}</button>`;
  return html`<span class="appliMenuTitre">Applis ouvertes</span>${scenes.map(ligne)}<hr>`;
}
/* le menu de l'appli, en haut : son icône, son nom, sa version et son auteur */
/** @param {import("./applis-lancement.js").Appli} appli @param {MorceauHtml} image @returns {MorceauHtml} */
function aProposHtml(appli, image) {
  const version = appli.version ? "version " + appli.version : "appli";
  const auteur = appli.auteur ? " · Conçu par " + appli.auteur : "";
  return html`<div class="appliMenuPropos">${image}<span><b>${appli.nom}</b><small>${version}${auteur}</small></span></div><hr>`;
}
Applis.declarerPartie(
  /** @satisfies {MembresDeLaBarre & ThisType<import("./applis.js").Explorer>} */ ({
    /* UN SEUL EN-TÊTE, CANEVAS COMMUN : la barre
     de menus devient la barre de l'appli, comme celle d'un tableau :
       · l'icône et le nom de l'appli, qui ouvrent son menu (à propos et crédit, réglages, aide, applis ouvertes,
         recharger, quitter) ;
       · ses modes en onglets, puis ses réglages et son aide : l'appli les déclare par le pont (op « barre », canevas de
         l'atelier des applis) et Glacis lui renvoie les clics (événements « mode », « reglages », « aide ») ;
       · bord à bord et la croix rouge « Quitter ».
     Les options du mode affiché sont dans la ligne d'options de l'appli, en haut de sa page. Bord à bord (la barre de
     menus disparaît) : une petite capsule reste en haut, à côté de l'heure : revenir, ou quitter. */
    poserBarre() {
      const scene = this.scene;
      if (!scene) return;
      const barre = scene.barre || { modes: [], mode: null, reglages: null, aide: null },
        appli = scene.appli;
      const image = scene.icone
        ? html`<img class="appliBarreIcone" src="${scene.icone}" alt="">`
        : this.iconeAppli(appli, "vignetteAppli appliBarreIcone iconeEnLettres");
      const rang = el("div", { class: "rangeeDeBarre appliBarreRang" });
      const nomDeLAppli = html`<button type="button" class="appliBarreBouton" id="appliBarreMenuAppli" aria-haspopup="menu" title="${appli.nom} : à propos, applis ouvertes, recharger, quitter">\
${image}<span>${appli.nom}</span>${svg("bas")}</button>`;
      rang.innerHTML = html`${nomDeLAppli}
      ${modesDeLaBarreHtml(barre)}
      ${actionsDeLaBarreHtml(barre)}`;
      rang.querySelectorAll("[data-mode]").forEach(
        element =>
          (element.onclick = () => {
            if (element.dataset.mode === barre.mode) return;
            barre.mode = /** @type {string} */ (element.dataset.mode);
            rang.querySelectorAll("[data-mode]").forEach(voisin => {
              voisin.classList.toggle("on", voisin === element);
              voisin.setAttribute("aria-selected", String(voisin === element));
            });
            this.signaler(scene, "mode", { id: barre.mode });
          })
      );
      /* l'appli place son panneau sous le bouton : sa position est donnée par rapport à son cadre */
      const position = (/** @type {HTMLElement} */ bouton) => {
        const rectBouton = bouton.getBoundingClientRect(),
          rectCadre = scene.cadre.getBoundingClientRect();
        return { x: Math.round(rectBouton.left - rectCadre.left), largeur: Math.round(rectBouton.width) };
      };
      $("#appliBarreReglages", rang)?.addEventListener("click", evenement =>
        this.signaler(scene, "reglages", position(/** @type {HTMLElement} */ (evenement.currentTarget)))
      );
      $("#appliBarreAide", rang)?.addEventListener("click", evenement =>
        this.signaler(scene, "aide", position(/** @type {HTMLElement} */ (evenement.currentTarget)))
      );
      /** Bascule le mode « bord à bord » (la barre du haut disparaît) et recalcule les tailles. */
      const bord = () => {
        document.body.classList.toggle("focus");
        this.placerCapsule();
        window.dispatchEvent(new Event("resize"));
      };
      present("#appliBarreMenuAppli", rang).onclick = evenement =>
        this.menuAppli(/** @type {HTMLElement} */ (evenement.currentTarget));
      present("#appliBarreBordABord", rang).onclick = bord;
      present("#appliBarreQuitter", rang).onclick = () => this.quitterScene(true);
      AccesRapides.poser(rang, "vueApplis");
      const cap = present("#appliBar");
      const sortir = html`<button type="button" class="appliBarreMenuBouton" id="appliCapsuleBordABord" title="Revenir à l'affichage habituel (barre du haut, navigation)">\
${svg("reduireEcran")}<span>Sortir du bord à bord</span></button>`;
      cap.innerHTML = html`${sortir}
      <button type="button" class="explorerFermer" id="appliFlottantQuitter" title="Quitter l'appli" aria-label="Quitter l'appli">${svg("fermer")}</button>`;
      present("#appliCapsuleBordABord", cap).onclick = bord;
      present("#appliFlottantQuitter", cap).onclick = () => this.quitterScene(true);
      this.placerCapsule();
    },
    /* le menu de l'appli (clic sur son nom) : à propos et crédit, réglages, aide, applis ouvertes, recharger, quitter */
    menuAppli(cible) {
      if (Lanceur.fermerMenu()) return;
      const scene = this.scene;
      if (!scene) return;
      const appli = scene.appli,
        barre = /** @type {Partial<BarreDeLAppli>} */ (scene.barre || {}),
        image = scene.icone ? html`<img src="${scene.icone}" alt="">` : this.iconeAppli(appli);
      const menu = el(
        "div",
        { class: "navMenu appliMenu", role: "menu", "aria-label": "Menu de " + appli.nom },
        html`${aProposHtml(appli, image)}${
          barre.reglages
            ? html`<button type="button" role="menuitem" data-action-du-menu="reglages">${svg("rouage")}${barre.reglages}…</button>`
            : ""
        }${
          barre.aide
            ? html`<button type="button" role="menuitem" data-action-du-menu="aide">${svg("aide")}${barre.aide}</button>`
            : ""
        }${barre.reglages || barre.aide ? html`<hr>` : ""}${applisOuvertesHtml(this.scenes, scene)}<button type="button"
        role="menuitem" data-action-du-menu="recharger">${svg("actualiser")}Recharger l'appli</button><button
        type="button" role="menuitem" data-action-du-menu="quitter" class="appliMenuQuitter">${svg("fermer")}Quitter ${appli.nom}</button>`
      );
      document.body.append(menu);
      const rectCible = cible.getBoundingClientRect();
      menu.style.left = Math.max(4, Math.min(rectCible.left, innerWidth - menu.offsetWidth - 4)) + "px";
      menu.style.top = rectCible.bottom + 6 + "px";
      const fermer = (/** @type {() => void} */ action) => () => {
        Lanceur.fermerMenu();
        action();
      };
      /** La position du bouton du menu par rapport au cadre de l'appli, pour que l'appli place son panneau dessous. */
      const positionPanneau = () => {
        const rectCadre = scene.cadre.getBoundingClientRect(),
          rectBouton = cible.getBoundingClientRect();
        return { x: Math.round(rectBouton.left - rectCadre.left), largeur: Math.round(rectBouton.width) };
      };
      menu.querySelector('[data-action-du-menu="reglages"]')?.addEventListener(
        "click",
        fermer(() => this.signaler(scene, "reglages", positionPanneau()))
      );
      menu.querySelector('[data-action-du-menu="aide"]')?.addEventListener(
        "click",
        fermer(() => this.signaler(scene, "aide", positionPanneau()))
      );
      menu.querySelectorAll('[data-action-du-menu="ap"]').forEach(
        element =>
          (element.onclick = fermer(() => {
            const autre = this.ouverte(/** @type {string} */ (element.dataset.appliOuverte));
            if (autre && autre !== this.scene) {
              this.scene = autre;
              this.montrer();
            }
          }))
      );
      present('[data-action-du-menu="recharger"]', menu).onclick = fermer(() => {
        scene.barre = null;
        try {
          /** @type {Window} */ (scene.cadre.contentWindow).location.reload();
        } catch (e) {
          scene.cadre.src = scene.cadre.src;
        }
        this.poserBarre();
      });
      present('[data-action-du-menu="quitter"]', menu).onclick = fermer(() => this.quitterScene(true));
      menu.querySelector("button")?.focus({ preventScroll: true });
      Lanceur.retenirRetour(cible);
      if (!Mouv.reduit())
        menu.animate(
          [
            { opacity: 0, scale: ".94" },
            { opacity: 1, scale: "1" },
          ],
          { duration: 160, easing: "ease-out" }
        );
    },
    /* un clic de la barre de menus qui concerne l'appli : un message à sa page (le pont le donne à qui l'écoute) */
    signaler(scene, evenement, donnees = {}) {
      try {
        /** @type {Window} */ (scene.cadre.contentWindow).postMessage({ pont: "ma-classe", evenement, donnees }, "*");
      } catch (e) {
        JournalErreurs.rattrapee(e, "applis:signaler");
      }
    },
    /* ce que l'appli déclare pour son en-tête : seulement du texte court, des icônes de Glacis connues */
    barreSure(declaration) {
      const texte = (/** @type {unknown} */ valeur, /** @type {number} */ n) =>
        typeof valeur === "string" && valeur.trim() ? valeur.trim().slice(0, n) : null;
      const modes = (Array.isArray(declaration?.modes) ? declaration.modes.slice(0, 6) : [])
        .map(mode => ({
          id: texte(mode?.id, 40),
          nom: texte(mode?.nom, 28),
          icone: typeof mode?.icone === "string" && Object.hasOwn(ICONES, mode.icone) ? mode.icone : null,
        }))
        .filter(mode => mode.id && mode.nom);
      return {
        modes: /** @type {BarreDeLAppli["modes"]} */ (modes),
        mode: modes.some(mode => mode.id === declaration?.mode)
          ? /** @type {{mode: string}} */ (declaration).mode
          : modes[0]?.id || null,
        reglages: texte(declaration?.reglages, 60),
        aide: texte(declaration?.aide, 60),
      };
    },
    /* bord à bord : la capsule se pose juste à gauche de l'heure, qui reste en haut à droite */
    placerCapsule() {
      const rectHorloge = $("#horlogeBandeau")?.getBoundingClientRect(),
        cap = $("#appliBar");
      if (cap && rectHorloge?.width) cap.style.right = Math.max(8, innerWidth - rectHorloge.left + 6) + "px";
    },
  })
);

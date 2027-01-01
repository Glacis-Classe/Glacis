/* Tableaux, dock : le dock en verre du bas (façon Dock d'Apple : pointeur, cache, dessin et sa palette, outils propres au
   tableau, épingle), sa lèvre qui le fait sortir, son animation, sa place sous le tableau, le focus du clavier gardé
   quand il est refait, et les actions de la barre du haut posées à la suite des options.
   Couche : fonctions (tableaux/).
   Données : lit l'épingle du dock (section « dockEpingle » des préférences) et l'écrit.
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie) ; écoute « resize » de la fenêtre.
   Pourquoi ainsi : sorti de actions.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer ; les gestes de ses boutons sont dans actions-dock-gestes.js. Typé en mode strict dès sa naissance. */
import { Mouv } from "../coeur/animations.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { EncreTab } from "./encre-tableaux.js";
import { HistoTab } from "./historique.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** Le bouton d'une action, en haut : un bouton-icône (avec son état enfoncé s'il en a un) ou un bouton en mots.
 *  @param {ActionDuTableau} action @returns {string} */
function boutonDActionHtml(action) {
  if (!action.icone)
    return html`<button class="btn ac${action.on ? " on" : ""}" id="${action.id}" title="${action.title}"${action.inactif ? html` disabled` : ""}>${action.contenu}</button>`;
  const enfonce = action.on !== undefined ? html` aria-pressed="${!!action.on}"` : "";
  return html`<button type="button" class="boutonPictogramme ac${action.on ? " on" : ""}" id="${action.id}" title="${action.title}" \
    aria-label="${action.nom}"${enfonce}>${svg(action.icone)}</button>`;
}
/** La tuile d'un outil : son id, son nom, son dessin, pris ou non, son aide.
 *  @param {string} id @param {string} nom @param {DessinDOutil} dessin @param {unknown} actif
 *  @param {string} title @param {string} [classe] une classe de plus @returns {MorceauHtml} */
const tuileDuDock = (id, nom, dessin, actif, title, classe = "") =>
  html`<button class="dockOutil ${classe}${actif ? " on" : ""}" id="${id}" title="${title}" aria-pressed="${!!actif}">${tuileOutil(dessin)}<span class="dockLibelle">${nom}</span></button>`;
/** La tuile d'un outil propre à un tableau. Gris, il reste un bouton : au doigt, où rien ne se survole, le toucher est la
 *  seule façon de savoir ce qui lui manque. @param {OutilDuDock} outil @returns {MorceauHtml} */
const tuileDeLOutil = outil =>
  outil.inactif
    ? html`<button class="dockOutil" id="${outil.id}" title="${outil.inactif}" aria-disabled="true">${tuileOutil(outil.dessin)}<span class="dockLibelle">${outil.nom}</span></button>`
    : tuileDuDock(outil.id, outil.nom, outil.dessin, outil.on, outil.title);
/** La tuile du pointeur géant. @param {boolean} actif */
const tuilePointeur = actif =>
  tuileDuDock(
    "tableauPointeur",
    "Pointeur",
    DOCK_ICONES.pointeur,
    actif,
    "Pointeur géant : un gros rond suit la souris pour montrer un endroit à la classe"
  );
/** La tuile du cache coulissant. @param {unknown} actif */
const tuileCache = actif =>
  tuileDuDock(
    "tbRid",
    "Cache",
    DOCK_ICONES.cache,
    actif,
    "Cache coulissant : masque le bas du tableau, à faire glisser pour découvrir"
  );
/** La tuile du projecteur (mode TBI : il n'est plus dans la barre du haut). */
const tuileDuProjecteur = () =>
  tuileDuDock(
    "tableauProjecteur",
    "Projecteur",
    DOCK_ICONES.projecteur,
    document.body.classList.contains("projecteurAllume"),
    "Projecteur : éclairer une partie de l'écran, assombrir le reste (touche P)",
    "boutonDuProjecteur"
  );
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./actions.js").ActionDuTableau} ActionDuTableau */
/** @typedef {import("./actions.js").DessinDOutil} DessinDOutil */
/** @typedef {import("./actions.js").OutilDuDock} OutilDuDock */
/** @typedef {import("./actions.js").OutilsDuDock} OutilsDuDock */
/** Le bouton qui avait le focus du clavier (actions.js). @typedef {import("./actions.js").FocusDuDock} FocusDuDock */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas) ; _dockResize : l'écoute de la taille de
 *  la fenêtre est posée.
 *  @typedef {{_dockResize?: boolean, outils: () => void, dockFocusAvant: (dock: HTMLElement) => FocusDuDock|null,
 *    dockRendreFocus: (dock: HTMLElement, focus: FocusDuDock) => void,
 *    dockEteindre: (outils: OutilsDuDock|null, tbi: boolean) => string,
 *    dockAnimer: (conteneur: HTMLElement, largeurAvant: number, avant: boolean) => void,
 *    dockEtat: (dock: HTMLElement, etat: ReglagesDuTableau) => void,
 *    dockActionsHaut: (options: HTMLElement|null, acts: ActionDuTableau[]) => void,
 *    dockHtml: (outils: OutilsDuDock|null, propres: OutilDuDock[]|null, enPlus: OutilDuDock[], encre: string,
 *      tbi: boolean, teintes: string[]) => string,
 *    dockLevre: (dock: HTMLElement & {_dock?: boolean}) => void, afficherDock: (ouvert: boolean) => void,
 *    placerDock: () => void}} MembresDuDock */
/** Le dock des tableaux (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDuDock & ThisType<TableauEntier>} */ ({
    /** Pose ou met à jour le dock d'outils du tableau. */
    outils() {
      this.masquerApercuGomme();
      const dock = $("#dockDesOutils"),
        etat = this.prefs(),
        options = $("#zoneOptionsDuTableau");
      if (!dock) return;
      if (etat.type !== "blanc") this.outilBlanc = null; // l'outil Flèches se pose en quittant le tableau blanc
      const focus = this.dockFocusAvant(dock);
      const teintes = [
        COULEURS_TABLEAUX.encre,
        COULEURS_TABLEAUX.rouge,
        COULEURS_TABLEAUX.bleu,
        COULEURS_TABLEAUX.vert,
        COULEURS_TABLEAUX.orange,
      ];
      const acts = this.actions(etat),
        outils = this.outilsDock(etat),
        propres = outils?.seuls ? outils.liste : null,
        enPlus = outils && !outils.seuls ? outils.liste : [];
      const tbi = ModeTBI.actif(),
        encre = this.dockEteindre(outils, tbi);
      this.dockActionsHaut(options, acts);
      /* (↶ ↷ et la corbeille rouge : au bout de la ligne d'options, à gauche de l'enregistrement, voir tableaux/pages-enregistrees.js) */
      HistoTab.maj();
      const largeurAvant = dock.offsetWidth,
        avant = dock.classList.contains("dessin");
      dock.innerHTML = html`${this.dockHtml(outils, propres, enPlus, encre, tbi, teintes)}`;
      dock.classList.remove("hidden");
      dock.classList.toggle("dessin", this.dessin);
      this.dockAnimer(dock, largeurAvant, avant);
      elementExige("#tableauEpingle", dock).onclick = () => {
        Prefs.ecrire({ dockEpingle: !Prefs.lire().dockEpingle });
        this.outils();
        if (this.plusieursNombres()) this.majNombre(); // les couloirs laissent la place du dock
        $("#tableauEpingle", dock)?.focus({ preventScroll: true });
      };
      this.dockLevre(dock);
      if (!this._dockResize) {
        this._dockResize = true;
        addEventListener("resize", () => this.placerDock());
      }
      this.dockEtat(dock, etat);
      this.dockBrancherDessin(dock);
      this.dockBrancherActions(acts, propres, enPlus);
      outils?.brancher?.(dock);
      EncreTab.brancherDock(dock);
      if (focus) this.dockRendreFocus(dock, focus);
    },
    /* le bouton du dock qui a le focus du clavier, pour le lui rendre une fois le dock refait */
    dockFocusAvant(dock) {
      // sans élément actif (null), dock.contains(null) est faux : actif n'est lu que s'il existe
      const actif = /** @type {HTMLElement} */ (document.activeElement);
      if (dock.contains(actif) && actif.matches(":focus-visible"))
        return { id: actif.id, donnees: { ...actif.dataset } };
      return null;
    },
    /* rend le focus au même bouton (par son id, ou par ses données quand il n'en a pas) */
    dockRendreFocus(dock, focus) {
      const cible = focus.id
        ? dock.querySelector("#" + CSS.escape(focus.id))
        : [...dock.querySelectorAll("button")].find(bouton =>
            Object.entries(focus.donnees).every(([cle, valeur]) => bouton.dataset[cle] === valeur)
          );
      cible?.focus({ preventScroll: true });
    },
    /* éteint les outils qui n'ont pas leur place dans ce dock ; rend les boutons d'encre du mode TBI */
    dockEteindre(outils, tbi) {
      /* un tableau qui n'a que ses propres outils de dock n'a ni pointeur ni cache (sauf le Tableau blanc) : on les éteint en y arrivant */
      if (outils?.seuls && !outils.avecPointeurEtCache && (this.pointeur || this.rideau)) {
        this.pointeur = false;
        this.rideau = null;
        this.majPointeur();
        this.majRideau();
      }
      /* mode TBI/ENI : « Écrire » et « Effacer » (tableaux/encre-tableaux.js) en tête du dock remplacent « Dessiner » ;
       un tableau qui n'a que ses propres outils ne l'a pas non plus. Le stylo pris sur le Tableau blanc se pose en
       arrivant sur un tableau qui ne l'a pas */
      if (!EncreTab.disponible()) EncreTab.relacher();
      const encre = EncreTab.dockHtml();
      if ((tbi || outils?.seuls) && this.dessin) {
        this.dessin = false;
        this.outil = "main";
        this.majCurseur();
      }
      return encre;
    },
    /* le dock s'élargit ou se resserre en douceur quand la palette s'ouvre ou se ferme */
    dockAnimer(conteneur, largeurAvant, avant) {
      if (
        avant !== this.dessin &&
        largeurAvant &&
        conteneur.classList.contains("ouvert") &&
        typeof Mouv !== "undefined" &&
        !Mouv.reduit()
      ) {
        const largeurApres = conteneur.offsetWidth;
        conteneur.classList.add("dockAnim");
        conteneur.animate([{ width: largeurAvant + "px" }, { width: largeurApres + "px" }], {
          duration: 360,
          easing: Mouv.ressort,
        }).onfinish = () => conteneur.classList.remove("dockAnim");
        if (this.dessin)
          conteneur.querySelectorAll(".dockPalette > *").forEach((element, indice) =>
            element.animate(
              [
                { opacity: 0, scale: ".5" },
                { opacity: 1, scale: "1" },
              ],
              { duration: 300, delay: 40 + indice * 18, easing: Mouv.ressort, fill: "backwards" }
            )
          );
      }
    },
    /* la lèvre signale un outil pris ; le dock épinglé reste sorti */
    dockEtat(dock, etat) {
      $("#languetteDuDock")?.classList.toggle(
        "actif",
        !!(
          this.pointeur ||
          this.rideau ||
          this.dessin ||
          EncreTab.outil ||
          (etat.type === "maths" && Manip.mode) ||
          (etat.type === "lignes" && OutilsLignes.mode)
        )
      );
      const epingle = !!Prefs.lire().dockEpingle;
      document.body.classList.toggle("dockEpingle", epingle);
      if (epingle) this.afficherDock(true);
      else this.afficherDock(dock.classList.contains("ouvert") || !!EncreTab.outil);
      const boutonEpingle = /** @type {HTMLElement} */ ($("#tableauEpingle", dock));
      boutonEpingle.title = epingle
        ? "Revenir au masquage automatique des outils"
        : "Garder les outils visibles en bas du tableau";
      boutonEpingle.setAttribute("aria-label", boutonEpingle.title);
      this.placerDock();
    },
    /* les actions du tableau : en haut, à la suite des options */
    dockActionsHaut(options, acts) {
      options?.querySelector(".actionsDuTableau")?.remove();
      if (acts.length && options) {
        options.append(el("span", { class: "actionsDuTableau" }, html`${acts.map(boutonDActionHtml)}`));
      }
    },
    /* le dock en verre, en bas du tableau (façon Dock d'Apple) : pointeur, cache, dessin, et les outils propres au tableau ;
     la palette de dessin s'ouvre dans le dock, au-dessus. La Numération n'a que ses trois outils de manipulation ;
     le Tableau blanc a le cache et le pointeur avant les siens. */
    dockHtml(outils, propres, enPlus, encre, tbi, teintes) {
      /** Un bouton de la palette : son icône (SVG), son nom, ses attributs (html``), pris ou non.
       *  @param {string} iconeHtml @param {string} label @param {string} attrs @param {boolean} actif */
      const icone = (iconeHtml, label, attrs, actif) =>
        html`<button class="dockBouton${actif ? " on" : ""}" ${attrs} title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${html.brut(iconeHtml)}</svg></button>`;
      const icones = DOCK_ICONES;
      const boutonEpingle = html`<button class="dockBoutonEpingle" id="tableauEpingle" type="button" aria-pressed="${!!Prefs.lire().dockEpingle}" title="Garder les outils visibles en bas du tableau"
      aria-label="Garder les outils visibles en bas du tableau">${svg("epingle")}</button>`;
      /* deux rangées quand on dessine : la palette au-dessus, les outils et les actions dessous (le dock garde la largeur de la plus longue) */
      if (propres) {
        const apres = /** @type {OutilsDuDock} */ (outils).apres || "";
        const cacherEtMontrer = [
          ...(outils?.avecPointeurEtCache ? [tuileCache(this.rideau), tuilePointeur(this.pointeur)] : []),
          ...(tbi ? [tuileDuProjecteur()] : []),
        ];
        const groupeDuCache = cacherEtMontrer.length
          ? html`<span class="dockGroupeOutils" role="group" aria-label="Cacher et montrer">${cacherEtMontrer}</span><span class="separateurDuDock"></span>`
          : "";
        return html`<span class="dockRang">${encre}${groupeDuCache}<span class="dockGroupeOutils"
        id="groupeOutilsDuDock">${propres.map(tuileDeLOutil)}</span>${apres}${boutonEpingle}</span>`;
      }
      /* la palette de dessin : main, stylo, gomme, puis les couleurs et les épaisseurs */
      const outilsDuStylo = [
        icone(
          icones.main,
          "Main : écrire dans les cases, déplacer les étiquettes",
          html`data-outil-dessin="main"`,
          this.outil === "main"
        ),
        icone(icones.stylo, "Stylo", html`data-outil-dessin="stylo"`, this.outil === "stylo"),
        icone(icones.gomme, "Gomme", html`data-outil-dessin="gomme"`, this.outil === "gomme"),
      ];
      const echantillons = teintes.map(
        teinte =>
          html`<button class="echantillonCouleur${this.couleur === teinte ? " on" : ""}" data-couleur-choix="${teinte}" style="--sw:${teinte}" title="Couleur" aria-label="Couleur"></button>`
      );
      /* les outils de tous les tableaux : pointeur, projecteur (mode TBI), cache et (hors mode TBI) dessin */
      const tuilesCommunes = [
        tuilePointeur(this.pointeur),
        tbi ? tuileDuProjecteur() : "",
        tuileCache(this.rideau),
        tbi ? "" : tuileDuDock("tbDes", "Dessiner", icones.dessin, this.dessin, "Stylo, gomme, couleurs"),
      ];
      const palette = this.dessin
        ? html`<span class="dockPalette">
        ${outilsDuStylo}<span class="dockPointe"></span>
        ${echantillons}<span class="dockPointe"></span>
        ${[3, 6, 12].map(
          epaisseur =>
            html`<button class="dockBouton boutonEpaisseur${this.epaisseur === epaisseur ? " on" : ""}" data-epaisseur-trait="${epaisseur}" title="Épaisseur" aria-label="Épaisseur"><i
              style="width:${epaisseur + 3}px;height:${epaisseur + 3}px"></i></button>`
        )}</span>`
        : "";
      const outilsEnPlus = enPlus.length
        ? html`<span class="separateurDuDock"></span><span class="dockGroupeOutils" role="group" aria-label="Outils du \
tableau">${enPlus.map(tuileDeLOutil)}</span>`
        : "";
      return html`${palette}
      <span class="dockRang">${encre}<span class="dockGroupeOutils" id="groupeOutilsDuDock">${tuilesCommunes}</span>
      ${outilsEnPlus}
      ${boutonEpingle}</span>`;
    },
    /* le dock est caché tout en bas de l'écran : seule dépasse une petite lèvre de verre.
     Quand la souris arrive sur la lèvre, le dock en jaillit ; il y rentre peu après le départ de la souris.
     Au doigt (pas de survol), un appui sur la lèvre le fait sortir. Pendant qu'on écrit (mode TBI), il reste sorti. */
    dockLevre(dock) {
      const levre = $("#languetteDuDock");
      if (levre && !dock._dock) {
        dock._dock = true;
        let compteur = 0;
        /** Ouvre le dock. */
        const ouvrir = () => {
          clearTimeout(compteur);
          this.placerDock();
          this.afficherDock(true);
        };
        /** Referme le dock. */
        const fermer = () => {
          clearTimeout(compteur);
          compteur = setTimeout(() => {
            if (
              !Prefs.lire().dockEpingle &&
              !EncreTab.outil &&
              !dock.matches(":hover") &&
              !dock.querySelector(":focus-visible") &&
              !levre.matches(":hover,:focus-visible")
            )
              this.afficherDock(false);
          }, 450);
        };
        [dock, levre].forEach(bord => {
          bord.addEventListener("pointerenter", ouvrir);
          bord.addEventListener("pointerleave", fermer);
        });
        dock.addEventListener("focusin", ouvrir);
        dock.addEventListener("focusout", fermer);
        levre.addEventListener("focus", ouvrir);
        levre.addEventListener("blur", fermer);
        levre.addEventListener("click", ouvrir);
      }
    },
    /* le dock et sa lèvre sont centrés sous le tableau, tout en bas de l'écran */
    afficherDock(ouvert) {
      const dock = $("#dockDesOutils"),
        levre = $("#languetteDuDock");
      if (!dock) return;
      dock.classList.toggle("ouvert", ouvert);
      dock.inert = !ouvert;
      levre?.classList.toggle("ouvert", ouvert);
      levre?.setAttribute("aria-expanded", String(ouvert));
    },
    /** Place le dock selon la position de l'écran du tableau. */
    placerDock() {
      const vueTab = $("#vueDesTableaux");
      if (!vueTab || vueTab.classList.contains("hidden")) return;
      const rect = vueTab.getBoundingClientRect(),
        x = rect.left + rect.width / 2 + "px";
      ["#dockDesOutils", "#languetteDuDock"].forEach(selecteur => $(selecteur)?.style.setProperty("--cx", x));
    },
  })
);

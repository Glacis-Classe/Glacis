/* ACCUEIL À WIDGETS, « MODIFIER L'ACCUEIL » : entrer dans le mode et en sortir, les voiles posés sur chaque widget
   (déplacer, taille, retirer), glisser un widget sur la grille, ajouter un widget depuis la galerie (rangée par
   groupes) ; les groupes de la galerie (declarerGroupesWidgets). Revenir à la disposition de départ reste au moteur
   (Widgets.reinitialiser), seul à écrire la section « accueil ».
   Couche : fonctions (journee/), widgets. Membres du moteur (Widgets, widgets.js), qui les reprend à sa création ;
     emploie la disposition (widgets-disposition.js) et le socle.
   Données : la disposition changée est écrite par le moteur (Widgets.enregistrer : section « accueil » des
     préférences).
   Accroches : aucune ; les modules de widgets y déclarent leurs groupes (declarerGroupesWidgets).
   Pourquoi ainsi : la modification de l'Accueil forme un tout ; à part, elle garde widgets.js sous les 400 lignes de
     code (décembre 2026). Ses membres restent ceux de Widgets : qui importe widgets.js les a tous, comme avant. */

import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { afficherVue, vue } from "../coeur/vues.js";
import { WG_COLS, WG_LIGNES } from "./widgets-disposition.js";

/** @type {Object<string, string>} */
const WG_TAILLES = {
  petit: "Petit",
  moyen: "Moyen",
  grand: "Grand",
  large: "Large",
  tresLarge: "Très large",
  bandeau: "Bandeau",
};
/** Les groupes de la galerie « Modifier l'accueil » : identifiant → nom. @type {Object<string, string>} */
const WG_GROUPES = { journee: "La journée", classe: "Outils de la classe" };

/** @typedef {import("./widgets.js").WidgetsEntier} WidgetsEntier */
/** @typedef {import("./widgets.js").PlaceDeWidget} PlaceDeWidget */
/** @typedef {import("./widgets.js").CaseDeGrille} CaseDeGrille */
/** @typedef {import("./widgets.js").CasesDeWidget} CasesDeWidget */
/** Les membres (signatures, pour typer « this » des parties sans boucle).
 *  @typedef {{modifier(actif: boolean): void,
 *    voiles(): void,
 *    deplacer(type: string, dx: number, dy: number): void,
 *    taille(type: string, taille: string): void,
 *    retirer(type: string): void,
 *    ajouter(type: string): boolean,
 *    brancherGlisser(voile: HTMLElement, w: HTMLElement): void,
 *    ouvrirGalerie(): void,
 *    galerie(): void}} MembresDeLEdition */
/** « Modifier l'accueil » (membres de Widgets) ; « satisfies » donne à « this » le moteur entier. */
const EDITION_DE_L_ACCUEIL = /** @type {MembresDeLEdition} */ (
  /** @satisfies {MembresDeLEdition & ThisType<WidgetsEntier>} */ ({
    /* ----- modifier l'accueil ----- */
    /** Entre dans le mode « Modifier l'accueil » (actif) ou en sort. @param {boolean} actif */
    modifier(actif) {
      if (actif && this.restreint()) return;
      if (actif && vue !== "journee") afficherVue("journee");
      this.edition = actif;
      elementExige("#vueJournee").classList.toggle("widgetsEnEdition", actif);
      const bouton = $("#boutonModifierAccueil");
      if (bouton) {
        bouton.setAttribute("aria-pressed", String(actif));
        bouton.classList.toggle("on", actif);
      }
      this.voiles();
      if (!actif) Panneaux.fermer("widgets");
    },
    /* en mode Modifier : un voile sur chaque widget (nom, tailles, retirer) qui capte les clics et sert de poignée */
    voiles() {
      const grille = this.grille();
      if (!grille) return;
      // un voile par widget en mode Modifier, retiré à la sortie du mode
      grille.querySelectorAll(":scope > .widgetDeGrille").forEach(widget => {
        let voile = $(":scope > .voileDeWidget", widget);
        if (!this.edition) {
          voile?.remove();
          return;
        }
        // le voile n'est refait que s'il manque ou si la taille du widget a changé
        const definition = this.types[widget.dataset.typeWidget],
          cle = JSON.stringify([widget.dataset.taille]);
        if (voile && voile.dataset.cle === cle) return;
        voile?.remove();
        voile = el("div", {
          class: "voileDeWidget",
          "data-cle": cle,
          tabindex: "0",
          role: "group",
          "aria-label": `${definition.nom} : glisser ou flèches du clavier pour déplacer`,
          title: `${definition.nom} : glisser pour déplacer`,
        });
        // le voile : nom, boutons de taille (s'il y en a plusieurs), bouton Retirer
        const tailles = Object.keys(definition.tailles);
        const taille = (/** @type {string} */ nom) =>
          html`<button type="button" data-taille="${nom}"${nom === widget.dataset.taille && html` class="on" aria-pressed="true"`}>${WG_TAILLES[nom]}</button>`;
        const taillesHtml =
          tailles.length > 1 &&
          html`<div class="taillesDeWidget" role="group" aria-label="Taille">${tailles.map(taille)}</div>`;
        voile.innerHTML = html`<button type="button" class="retirerWidget" title="Retirer « ${definition.nom} » de l'accueil" aria-label="Retirer ${definition.nom}">${svg("moins")}</button>
        <div class="nomDeWidget">${svg(definition.icone)}<span>${definition.nom}</span></div>
        ${taillesHtml}
        <div class="messageEdition" aria-live="polite"></div>`;
        // gestes : retirer, changer de taille, glisser pour déplacer
        elementExige(".retirerWidget", voile).onclick = () => this.retirer(widget.dataset.typeWidget);
        voile
          .querySelectorAll("[data-taille]")
          .forEach(bouton => (bouton.onclick = () => this.taille(widget.dataset.typeWidget, bouton.dataset.taille)));
        this.brancherGlisser(voile, widget);
        // au clavier, les flèches déplacent le widget quand le voile lui-même a le focus
        voile.addEventListener("keydown", evenement => {
          const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[evenement.key];
          if (dir && evenement.target === voile) {
            evenement.preventDefault();
            this.deplacer(widget.dataset.typeWidget, dir[0], dir[1]);
          }
        });
        widget.append(voile);
      });
    },
    /** Au clavier : une case dans la direction de la flèche. @param {string} type @param {number} dx @param {number} dy */
    deplacer(type, dx, dy) {
      const liste = this.disposition(),
        place = liste.find(autre => autre.type === type);
      if (!place) return;
      const n = this.poser(liste, { ...place, x: place.x + dx, y: place.y + dy }, { x: place.x, y: place.y });
      if (n) this.changer(n, "deplacement");
      else
        this.refuser(
          $(`#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="${type}"]`),
          "Pas de place de ce côté."
        );
      $(`#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="${type}"] > .voileDeWidget`)?.focus();
    },
    /** Change la taille d'un widget. @param {string} type @param {string} taille */
    taille(type, taille) {
      const liste = this.disposition(),
        place = liste.find(autre => autre.type === type);
      if (!place || place.taille === taille) return;
      const [largeurCases, hauteurCases] = this.types[type].tailles[taille];
      const nouvellePlace = {
        ...place,
        taille,
        x: Math.min(place.x, WG_COLS - largeurCases + 1),
        y: Math.min(place.y, WG_LIGNES - hauteurCases + 1),
      };
      const resultat = this.poser(liste, nouvellePlace, { x: place.x, y: place.y }, true);
      if (!resultat)
        return this.refuser(
          $(`#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="${type}"]`),
          "Pas assez de place : réduisez ou retirez un autre widget."
        );
      this.changer(resultat, "taille");
    },
    /** Retire un widget de l'accueil. @param {string} type */
    retirer(type) {
      const w = $(`#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="${type}"]`),
        /** Termine l'animation. */
        fin = () =>
          this.changer(
            this.disposition().filter(autre => autre.type !== type),
            "retrait"
          );
      if (w && !Mouv.reduit()) {
        w.style.pointerEvents = "none";
        w.animate(
          [
            { opacity: 1, scale: "1" },
            { opacity: 0, scale: ".86" },
          ],
          { duration: 200, easing: "ease-in", fill: "forwards" }
        ).finished.then(fin, fin);
      } else fin();
    },
    /** Ajoute un widget : sa taille par défaut, sinon une plus petite, à la première place libre.
     *  @param {string} type @returns {boolean} faux s'il n'y a plus de place (ou s'il est déjà posé) */
    ajouter(type) {
      const definition = this.types[type],
        liste = this.disposition();
      if (!definition || liste.some(autre => autre.type === type)) return false;
      const essais = [
        definition.defaut,
        ...Object.keys(definition.tailles)
          .filter(cle => cle !== definition.defaut)
          .sort(
            (premier, second) =>
              definition.tailles[premier][0] * definition.tailles[premier][1] -
              definition.tailles[second][0] * definition.tailles[second][1]
          ),
      ];
      for (const taille of essais) {
        const place = this.placeLibre(liste, type, taille);
        if (place) {
          this.changer(this.trier([...liste, { type: type, taille, ...place }]), "ajout");
          return true;
        }
      }
      return false;
    },
    /** Glisser un widget : il suit le pointeur, une case en pointillés montre où il ira (rouge : impossible).
     *  @param {HTMLElement} voile la poignée @param {HTMLElement} w le widget */
    brancherGlisser(voile, w) {
      voile.addEventListener("pointerdown", evenement => {
        if (evenement.button !== 0 || /** @type {Element} */ (evenement.target).closest("button")) return;
        evenement.preventDefault();
        const grille = /** @type {ElementDePage} */ (this.grille()),
          rectGrille = grille.getBoundingClientRect(),
          rectWidget = w.getBoundingClientRect(),
          styleGrille = getComputedStyle(grille);
        const ecartX = parseFloat(styleGrille.columnGap) || 0,
          ecartY = parseFloat(styleGrille.rowGap) || 0,
          largeurCase = (rectGrille.width - ecartX * (WG_COLS - 1)) / WG_COLS,
          hauteurCase = (rectGrille.height - ecartY * (WG_LIGNES - 1)) / WG_LIGNES;
        const liste = this.disposition(),
          place = liste.find(autre => autre.type === w.dataset.typeWidget);
        if (!place) return;
        const [largeurCases, hauteurCases] = this.dim(place);
        let tire = false,
          /** @type {?CaseDeGrille} */
          cible = null,
          possible = false,
          /** @type {?ElementDePage} */ // un élément « div », créé au premier mouvement
          fantome = null;
        /** Suit la souris pendant le glisser. @param {PointerEvent} e */
        const bouge = e => {
          const dx = e.clientX - evenement.clientX,
            dy = e.clientY - evenement.clientY;
          if (!tire && Math.hypot(dx, dy) < 6) return;
          if (!tire) {
            tire = true;
            w.classList.add("widgetDeplace");
            fantome = el("div", { class: "fantomeDeWidget", "aria-hidden": "true" });
            grille.append(fantome);
          }
          w.style.translate = `${dx}px ${dy}px`;
          const x = Math.min(
            Math.max(Math.round((rectWidget.left + dx - rectGrille.left) / (largeurCase + ecartX)) + 1, 1),
            WG_COLS - largeurCases + 1
          );
          const y = Math.min(
            Math.max(Math.round((rectWidget.top + dy - rectGrille.top) / (hauteurCase + ecartY)) + 1, 1),
            WG_LIGNES - hauteurCases + 1
          );
          if (cible?.x === x && cible?.y === y) return;
          cible = { x, y };
          possible =
            (x === place.x && y === place.y) || !!this.poser(liste, { ...place, x, y }, { x: place.x, y: place.y });
          /** @type {ElementDePage} */ (fantome).style.gridArea =
            `${y} / ${x} / span ${hauteurCases} / span ${largeurCases}`;
          /** @type {ElementDePage} */ (fantome).classList.toggle("refus", !possible);
        };
        /** Termine le glisser. */
        const fin = () => {
          removeEventListener("pointermove", bouge);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
          fantome?.remove();
          if (!tire) return;
          const avant = this.positions();
          w.classList.remove("widgetDeplace");
          w.style.translate = "";
          const n =
            possible && cible && (cible.x !== place.x || cible.y !== place.y)
              ? this.poser(liste, { ...place, ...cible }, { x: place.x, y: place.y })
              : null;
          if (n) {
            this.enregistrer(n);
            this.dessiner();
            Crochets.annoncer("accueil:change", "deplacement");
          } else if (cible && !possible) this.refuser(w, "Pas de place ici.");
          this.animer(avant); // le widget glisse depuis l'endroit où on l'a lâché
        };
        addEventListener("pointermove", bouge);
        addEventListener("pointerup", fin);
        addEventListener("pointercancel", fin);
      });
    },
    /* la fenêtre « Ajouter un widget » : un widget par carte, déjà présent ou à ajouter */
    ouvrirGalerie() {
      if (!this.edition) this.modifier(true);
      Panneaux.ouvrir(
        "widgets",
        {
          titre: "Ajouter un widget",
          icone: "ajouter",
          largeur: 44,
          h: 40,
          x: Math.max(16, innerWidth / 2 - 22 * parseFloat(getComputedStyle(document.documentElement).fontSize)),
          y: innerHeight * 0.12,
        },
        bouton => {
          bouton.classList.add("boutonGalerie");
          this.galerie();
        }
      );
    },
    /** Dessine la galerie des widgets disponibles. */
    galerie() {
      const barre = $("#panneau-widgets .boutonGalerie");
      if (!barre) return;
      const presents = new Set(this.disposition().map(place => place.type));
      /* la carte d'un type de widget : son nom, son aperçu, « Ajouter » s'il n'est pas déjà posé */
      const carte = (/** @type {string} */ type) => {
        const definition = this.types[type],
          estPresent = presents.has(type);
        const ajouter = html`<button type="button" class="btn actionPrincipale" data-ajout="${type}">${svg("ajouter")}<span>Ajouter</span></button>`;
        const debut = html`<div class="elementGalerieWidgets${estPresent ? " la" : ""}" data-type-galerie="${type}"><span class="iconeDeGalerie">${svg(definition.icone)}</span>`;
        const tailles = Object.keys(definition.tailles)
          .map(cle => WG_TAILLES[cle])
          .join(" · ");
        return html`${debut}<div class="texteDeGalerie"><b>${definition.nom}</b><span>${definition.description}</span>
          <small>${tailles}</small></div>
          ${estPresent ? html`<span class="dejaSurAccueil">${svg("coche")} Sur l'accueil</span>` : ajouter}</div>`;
      };
      const groupe = (/** @type {string} */ nom) =>
        html`<h4 class="titreGalerie">${WG_GROUPES[nom]}</h4><div class="groupeGalerie">${this.ordre.filter(type => this.types[type].groupe === nom).map(carte)}</div>`;
      barre.innerHTML = html`<p class="aideGalerie">Un clic sur « Ajouter » pose le widget à la première place libre. Glissez-le ensuite où vous voulez.</p>
      ${[...new Set(this.ordre.map(type => this.types[type].groupe))].map(groupe)}
      <p class="messageGalerie" aria-live="polite"></p>`;
      // « Ajouter » pose le widget ; sans place libre, un message le dit
      barre.querySelectorAll("[data-ajout]").forEach(
        element =>
          (element.onclick = () => {
            if (!this.ajouter(/** @type {string} */ (element.dataset.ajout)))
              elementExige(".messageGalerie", barre).textContent =
                "Plus de place sur l'accueil : réduisez ou retirez un widget, puis recommencez.";
          })
      );
    },
  })
);

/** Des widgets d'un autre module forment leur propre groupe dans « Modifier l'accueil » (ils n'écrivent pas dans WG_GROUPES). @param {Object<string, string>} groupes identifiant → nom */
function declarerGroupesWidgets(groupes) {
  Object.assign(WG_GROUPES, groupes);
}

export { EDITION_DE_L_ACCUEIL, declarerGroupesWidgets };

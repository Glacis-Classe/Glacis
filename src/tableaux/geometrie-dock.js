/* Géométrie, dock et palettes : le dock des outils (Crayon, Gomme, Règle, Équerre, Compas, Figures, zoom), les
   palettes de couleurs, de longueurs et d'écartement du compas, la pose d'un instrument et les options
   (quadrillage, aimant, tourner, retirer).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages de la Géométrie (prefs.tableau.geometrie, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de geometrie.js pour tenir le plafond de taille de ce fichier ; le dock est ce que
     l'enseignant touche. Membres ajoutés à Geometrie par declarerPartie, comme les autres objets écrits en
     plusieurs fichiers. */
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Geometrie } from "./geometrie.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").ReglagesGeometrie} ReglagesGeometrie */
/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** Un bouton du dock : son nom, son dessin, « on » quand c'est l'outil ou le menu actuel, et son aide.
 *  @typedef {{id: string, nom: string, dessin: import("../coeur/icones-outils.js").TuileMate, on?: boolean, title: string}} BoutonDuDock */
/** Le dock de la Géométrie : ses boutons, les commandes de zoom après eux, et comment les brancher.
 *  @typedef {{seuls: boolean, liste: BoutonDuDock[], apres: string, brancher: (conteneur: HTMLElement) => void}} DockDeGeometrie */
/** Les membres que ce module ajoute à la Géométrie : le dock, ses palettes, la pose d'un instrument et les options.
 *  @typedef {{dock: () => DockDeGeometrie, brancherDock: (conteneur: HTMLElement) => void,
 *    htmlMenu: (k: string) => MorceauHtml, brancherMenu: (k: string, pal: HTMLElement) => void,
 *    ecartementValide: (valeur: number) => number, compasSel: () => Figure|null, ecartement: () => number,
 *    ajouterInstrument: (type: string, centimetres: number) => void,
 *    options: (conteneur: HTMLElement) => void}} MembresDuDock */

const tableau = Tableau;

const GEO_TAILLES = [10, 15, 20];
const GEO_COULEURS = [
  COULEURS_TABLEAUX.encre,
  COULEURS_TABLEAUX.rouge,
  COULEURS_TABLEAUX.bleu,
  COULEURS_TABLEAUX.vert,
  COULEURS_TABLEAUX.orange,
  COULEURS_TABLEAUX.violet,
];
/* le nom d'une palette, pour un lecteur d'écran */
/** @param {string} k @returns {string} */
function nomDuMenu(k) {
  if (k === "crayon") return "Couleur et épaisseur du crayon";
  if (k === "compas") return "Écartement du compas";
  return "Longueur de l’instrument";
}
/* les couleurs du crayon, la choisie marquée (si le crayon n'est pas gris) */
/** @param {ReglagesGeometrie} geo @param {boolean} gris @returns {MorceauHtml[]} */
const echantillonsDeCouleur = (geo, gris) =>
  GEO_COULEURS.map(
    teinte =>
      html`<button type="button" class="echantillonCouleur${!gris && geo.couleur === teinte ? " on" : ""}" data-geo-c="${teinte}" style="--sw:${teinte}" title="Crayon de couleur"
        aria-label="Couleur ${teinte}"></button>`
  );
/* les épaisseurs du trait (2 par défaut) */
/** @param {ReglagesGeometrie} geo @returns {MorceauHtml[]} */
const optionsDEpaisseur = geo =>
  [1, 2, 4, 6].map(
    valeur =>
      html`<option value="${valeur}"${(geo.epaisseur || 2) === valeur ? html` selected` : ""}>${valeur}</option>`
  );
/** Le dock, ses palettes, la pose d'un instrument et les options de la Géométrie. */
Geometrie.declarerPartie(
  /** @type {MembresDuDock & ThisType<GeometrieComplete>} */ ({
    /** Le HTML du dock des outils de géométrie. @returns {DockDeGeometrie} */
    dock() {
      const icones = DOCK_ICONES;
      // le dock de l'outil : une liste de boutons, puis le zoom
      return {
        seuls: true,
        // chaque bouton : son nom, son icône, « on » quand c'est l'outil ou le menu actuel, et son aide (title)
        liste: [
          {
            id: "geoCrayon",
            nom: "Crayon",
            dessin: icones.crayonPapier,
            on: this.outil === "dessin",
            title:
              "Crayon : tracer librement ou contre un instrument (gris crayonné ou couleur, épaisseur : palette au-dessus) ; les instruments se prennent toujours",
          },
          {
            id: "geoGomme",
            nom: "Gomme",
            dessin: icones.gommeL,
            on: this.outil === "gomme",
            title: "Gommer seulement dans la zone montrée sous la souris",
          },
          {
            id: "geo-regle",
            nom: this.formes.regle,
            dessin: icones.regle,
            on: this.menu === "regle",
            title: "Poser une règle de 10, 15 ou 20 cm",
          },
          {
            id: "geo-equerre",
            nom: this.formes.equerre,
            dessin: icones.equerre,
            on: this.menu === "equerre",
            title: "Poser une équerre de 10, 15 ou 20 cm",
          },
          {
            id: "geo-compas",
            nom: this.formes.compas,
            dessin: icones.compas,
            on: this.menu === "compas",
            title: "Poser un compas, ou régler son écartement (1 à 10 cm)",
          },
          {
            id: "geoFigure",
            nom: "Figures",
            dessin: icones.figure,
            title: "Créer une figure aux mesures précises, à l’échelle des instruments",
          },
        ],
        // après les boutons : les commandes de zoom du tableau
        apres: tableau.zoomHtml("geo", this.zoom(), {
          nom: "Zoom du tableau",
          moins: "Zoom arrière",
          plus: "Zoom avant",
        }),
        /** @param {HTMLElement} conteneur */
        brancher: conteneur => this.brancherDock(conteneur),
      };
    },
    /** Branche les outils du dock de géométrie. @param {HTMLElement} conteneur */
    brancherDock(conteneur) {
      elementExige("#geoCrayon", conteneur).onclick = () => this.choisirCrayon();
      elementExige("#geoGomme", conteneur).onclick = () => this.choisir("gomme");
      elementExige("#geoFigure", conteneur).onclick = () => {
        this.menu = null;
        this.genererFigure();
      };
      for (const k of ["regle", "equerre", "compas"])
        elementExige("#geo-" + k, conteneur).onclick = () => this.ouvrirMenu(k);
      tableau.brancherZoom(conteneur, "geo", sens => this.zoomer(sens));
      conteneur.querySelector(".paletteDeGeometrie")?.remove();
      const k = this.menu || (this.outil === "dessin" ? "crayon" : null),
        tuile = k && $(k === "crayon" ? "#geoCrayon" : "#geo-" + k, conteneur);
      if (!tuile) return;
      const pal = el(
        "div",
        {
          class: "menuDuDock paletteDeGeometrie",
          "data-tour": k === "crayon" ? "geo.palette" : "geo.instrument",
          role: "group",
          "aria-label": nomDuMenu(k),
        },
        this.htmlMenu(k)
      );
      conteneur.append(pal);
      pal.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
      this.brancherMenu(k, pal);
    },
    /* palettes : couleurs du crayon (le gris crayonné d'abord), longueurs de la règle et de l'équerre, écartement du compas */
    /** @param {string} k @returns {MorceauHtml} */
    htmlMenu(k) {
      const geo = this.reglages();
      if (k === "crayon") {
        const gris = geo.mine !== "stylo";
        return html`<button type="button" class="echantillonCouleur swGraphite${gris ? " on" : ""}" data-geo-c="crayon" title="Gris crayonné (crayon de papier)"
          aria-label="Gris crayonné"></button><span class="separateurMenuDuDock"></span>${echantillonsDeCouleur(geo, gris)}<input type="color" id="geometrieEncre" value="${
            geo.couleur || COULEURS_TABLEAUX.bleu
          }"
          title="Autre couleur" aria-label="Autre couleur"><span class="separateurMenuDuDock"></span><label>Trait <select id="geometrieEpaisseur">${optionsDEpaisseur(geo)}</select></label>`;
      }
      if (k === "compas")
        return html`<label for="geometrieEcart">${this.compasSel() ? "Écartement du compas" : "Écartement"}</label><button type="button" class="geometrieEcartementBouton"
          data-geometrie-ecartement="-1" title="Écartement plus petit (0,5 cm)" aria-label="Écartement plus petit">${svg("moins")}</button><input id="geometrieEcart" type="number" min="1"
          max="10" step="0.5" value="${this.ecartement()}"><span class="geometrieCentimetres">cm</span><button type="button" class="geometrieEcartementBouton" data-geometrie-ecartement="1"
          title="Écartement plus grand (0,5 cm)" aria-label="Écartement plus grand">${svg("ajouter")}</button><span class="separateurMenuDuDock"></span><button type="button"
          id="geometriePoser">${svg("ajouter")}Poser un compas</button>`;
      return html`${GEO_TAILLES.map(
        taille =>
          html`<button type="button" data-taille="${taille}" title="${this.formes[k]} de ${taille} cm">${taille} cm</button>`
      )}`;
    },
    /** Branche le menu des couleurs, épaisseurs et écartements. @param {string} k @param {HTMLElement} pal */
    brancherMenu(k, pal) {
      if (k === "crayon") {
        /** Change la couleur de dessin (ou celle des figures choisies). @param {string} teinte */
        const couleur = teinte => {
          tableau.regler(etat => {
            if (teinte === "crayon") etat.geometrie.mine = "crayon";
            else {
              etat.geometrie.mine = "stylo";
              etat.geometrie.couleur = teinte;
            }
          });
          this.dessiner();
          tableau.outils();
        };
        pal
          .querySelectorAll("[data-geo-c]")
          .forEach(bouton => (bouton.onclick = () => couleur(bouton.dataset.geoC || "")));
        /** @type {HTMLInputElement} */ ($("#geometrieEncre", pal)).onchange = e =>
          couleur(/** @type {HTMLInputElement} */ (e.target).value);
        /** @type {HTMLSelectElement} */ ($("#geometrieEpaisseur", pal)).onchange = e => {
          tableau.regler(etat => (etat.geometrie.epaisseur = +(/** @type {HTMLSelectElement} */ (e.target).value)));
          this.dessiner();
        };
        return;
      }
      if (k === "compas") {
        const champ = /** @type {HTMLInputElement} */ ($("#geometrieEcart", pal));
        /** Règle l'écartement du compas à la valeur donnée. @param {number} valeur @returns {number} */
        const regler = valeur => {
          valeur = this.ecartementValide(valeur);
          champ.value = String(valeur);
          tableau.regler(etat => (etat.geometrie.ecartement = valeur));
          const compas = this.compasSel();
          if (compas && compas.rayon !== valeur * 50)
            this.changer(geo => {
              const figure = geo.figures.find(figure => figure.id === compas.id);
              if (figure) figure.rayon = valeur * 50;
            });
          return valeur;
        };
        pal
          .querySelectorAll("[data-geometrie-ecartement]")
          .forEach(
            bouton =>
              (bouton.onclick = () => regler((+champ.value || 3) + 0.5 * +(bouton.dataset.geometrieEcartement || 0)))
          );
        champ.onchange = () => regler(+champ.value);
        champ.onkeydown = e => {
          e.stopPropagation();
          if (e.key === "Enter") {
            const valeur = regler(+champ.value);
            if (!this.compasSel()) this.ajouterInstrument("compas", valeur);
          }
        };
        elementExige("#geometriePoser", pal).onclick = () => this.ajouterInstrument("compas", regler(+champ.value));
        return;
      }
      pal
        .querySelectorAll("[data-taille]")
        .forEach(bouton => (bouton.onclick = () => this.ajouterInstrument(k, +bouton.dataset.taille)));
    },
    /** @param {number} valeur @returns {number} */
    ecartementValide(valeur) {
      return Number.isFinite(valeur) ? Math.max(1, Math.min(10, Math.round(valeur * 2) / 2)) : 3;
    },
    /** @returns {Figure|null} */
    compasSel() {
      const figure = this.selection ? this.reglages().figures.find(figure => figure.id === this.selection) : null;
      return figure?.type === "compas" ? figure : null;
    },
    /** @returns {number} */
    ecartement() {
      const compas = this.compasSel();
      return this.ecartementValide(compas ? (compas.rayon || 100) / 50 : +this.reglages().ecartement || 3);
    },
    /* un instrument posé au milieu de la vue ; l'outil pris reste en main */
    /** @param {string} type @param {number} centimetres */
    ajouterInstrument(type, centimetres) {
      const id = crypto.randomUUID(),
        longueur = centimetres * 50,
        zone = this.vueBox(),
        k = (this.reglages().figures.filter(figure => this.instruments.includes(figure.type)).length % 4) * 16;
      const figure = {
        id,
        type,
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        longueur,
        rayon: longueur,
        angle: 0,
        couleur: COULEURS_TABLEAUX.figure,
      };
      if (type === "regle") {
        figure.x = zone.centreX - longueur / 2 + k;
        figure.y = zone.centreY - 32.5 + k;
      } else if (type === "equerre") {
        figure.x = zone.centreX - longueur / 2 + k;
        figure.y = zone.centreY - longueur / 3 + k;
      } // l'équerre entière au milieu de la vue
      else {
        figure.longueur = 100;
        figure.x = zone.centreX - longueur / 2 + k;
        figure.y = zone.centreY + 70 + k;
      }
      this.menu = null;
      this.changer(geo => {
        geo.figures.push(figure);
        if (type === "compas") geo.ecartement = centimetres;
      });
      this.selectionner([id]);
      this.dessiner();
      tableau.outils();
    },
    /** Branche les options de la géométrie. @param {HTMLElement} conteneur */
    options(conteneur) {
      conteneur.innerHTML = html`<label class="caseACocher"><input id="geometrieQuadrillage" type="checkbox" ${this.reglages().quadrillage ? html`checked` : ""}>Quadrillage</label
    ><label class="caseACocher"><input id="geometrieAimant" type="checkbox" ${this.reglages().aimant ? html`checked` : ""}>Aimant</label
    ><button class="btn" id="geometrieTourner" title="Tourner la sélection de 15°">Tourner</button
    ><button class="btn" id="geometrieSupprimer" title="Retirer la sélection (touche Suppr)">Retirer</button>`;
      for (const [id, cle] of /** @type {[string, "quadrillage"|"aimant"][]} */ ([
        ["geometrieQuadrillage", "quadrillage"],
        ["geometrieAimant", "aimant"],
      ]))
        /** @type {HTMLInputElement} */ ($("#" + id, conteneur)).onchange = e =>
          this.changer(geo => (geo[cle] = /** @type {HTMLInputElement} */ (e.target).checked));
      elementExige("#geometrieTourner", conteneur).onclick = () =>
        this.changer(geo => {
          for (const figure of geo.figures) if (this.choisies.has(figure.id)) this.tourner(figure, 15);
        });
      elementExige("#geometrieSupprimer", conteneur).onclick = () => this.retirerSelection();
    },
  })
);

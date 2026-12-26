/* Aspect des éléments de numération, panneau : représentations de la dizaine avec leur aperçu, forme des jetons, couleur de
   chaque rang (palette ou sélecteur du système), 2ᵉ couleur du 5 + 5, fond des boîtes, sens, total.
   Couche : fonctions (tableaux/).
   Données : lit le style des éléments (prefs.tableau.maths.boitesStyle) ; l'écrit par AspectBoites.regler (dizaines.js).
   Accroches : aucune.
   Pourquoi ainsi : sorti de dizaines.js pour tenir le plafond de taille de ce fichier ; AspectBoites reste écrit en deux
     fichiers (declarerPartie) : dizaines.js garde l'ouverture, le réglage et le dessin de la fenêtre, ce module le
     panneau et ses boutons. */
import { $, html } from "../coeur/page.js";
import {
  AspectBoites,
  couleurDuRang,
  COULEURS_BOITES,
  dessinDiz,
  FONDS_BOITES,
  FORMES_BOITES,
  REPRES_DIZ,
  SENS_REPR,
} from "./dizaines.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./dizaines.js").StyleBoites} StyleBoites */
/** @typedef {import("./dizaines.js").CouleursDesColonnes} CouleursDesColonnes */
/** Ce qu'AspectBoites (dizaines.js) a déjà et que ce panneau emploie. @typedef {{RANGS_C: string[][],
 *  regler: (modifier: (style: StyleBoites) => void) => void}} AspectDejaEcrit */
/** L'aspect de chaque nombre, quand il y en a plusieurs. @typedef {import("./dizaines-aspect-nombres.js").MembresDesNombres} AspectDesNombres */
/** Les membres que ce module ajoute à AspectBoites. @typedef {{rangeeHtml: (nom: string, cle: string, liste: string[], actuelle: string) => string,
 *  panneauHtml: (style: StyleBoites, couleurs: CouleursDesColonnes) => string,
 *  couleursDesElementsHtml: (style: StyleBoites, couleurs: CouleursDesColonnes) => string,
 *  brancher: (conteneur: HTMLElement, couleurs: CouleursDesColonnes) => void,
 *  brancherLesRangs: (conteneur: HTMLElement) => void}} MembresDuPanneau */

/* une pastille de couleur d'une rangée (marquée si c'est la couleur actuelle) */
/** @param {string} nom @param {string} teinte @param {string} actuelle @returns {string} */
const pastilleHtml = (nom, teinte, actuelle) =>
  html`<button class="echantillonCouleur${actuelle === teinte ? " on" : ""}" data-teinte="${teinte}" style="background:${teinte}" title="${nom}" aria-label="${nom} : ${teinte}"
    aria-pressed="${actuelle === teinte}"></button>`;
/* la petite image d'une représentation, pour le bouton qui la choisit */
/** @param {StyleBoites} style @param {string} niveauRang @returns {string} */
function apercuDeRepresentationHtml(style, niveauRang) {
  const piece = dessinDiz({ ...style, repr: niveauRang, sens: SENS_REPR[niveauRang] || "h" }, 10, false);
  const dessinHtml = piece.svg;
  return html`<span class="dizainesAspectApercu" style="aspect-ratio:${piece.w}/${piece.h}">${html.brut(dessinHtml)}</span>`;
}
/* un bouton par représentation de la dizaine, avec son aperçu */
/** @param {StyleBoites} style @returns {string} */
const boutonsDeRepresentationHtml = style =>
  html`${Object.entries(REPRES_DIZ).map(
    ([cle, valeur]) =>
      html`<button class="btn${style.repr === cle ? " on" : ""}" data-representation="${cle}">${apercuDeRepresentationHtml(style, cle)}<span>${valeur}</span></button>`
  )}`;
/* jetons et perles : le choix de leur forme */
/** @param {StyleBoites} style @returns {string} */
function formesDesJetonsHtml(style) {
  if (!["boite", "constellation", "perles"].includes(style.repr)) return "";
  return html`<h4>${style.repr === "perles" ? "Perles" : "Jetons"}</h4><div class="dizainesAspectFormes">${Object.entries(
    FORMES_BOITES
  ).map(([cle, forme]) => {
    const formeHtml = forme.svg(couleurDuRang(style, "d"));
    return html`<button class="btn${style.forme === cle ? " on" : ""}" data-forme-jeton="${cle}"><svg viewBox="0 0 10 10">${html.brut(formeHtml)}</svg>${forme.nom}</button>`;
  })}</div>`;
}
/* les noms des deux sens (couché, debout) selon la représentation */
const SENS_DES_REPRESENTATIONS = /** @type {Map<string, string[]>} */ (
  new Map([
    ["barre", ["Barres couchées", "Barres debout"]],
    ["buchettes", ["Fagots couchés", "Fagots debout"]],
    ["perles", ["Tiges couchées", "Tiges debout"]],
  ])
);
/* le choix du sens des éléments (rien pour la monnaie, ni quand les nombres n'ont pas tous la même forme) */
/** @param {StyleBoites} style @returns {string} */
function sensDesElementsHtml(style) {
  if (!style.repr || style.repr === "monnaie") return "";
  const sens = SENS_DES_REPRESENTATIONS.get(style.repr) || ["Couchée", "Debout"];
  return html`<div class="groupeTroisBoutons"><button class="btn${style.sens !== "v" ? " on" : ""}" data-sens="h">${sens[0]}</button><button class="btn${style.sens === "v" ? " on" : ""}"
    data-sens="v">${sens[1]}</button></div>`;
}
/* règle la couleur d'un seul rang (unités, dizaines…) sans toucher aux autres */
/** @param {string} niveauRang @param {string} teinte @returns {(style: StyleBoites) => void} */
const rang = (niveauRang, teinte) => style => {
  style.couleursDesRangs = { ...(style.couleursDesRangs || {}), [niveauRang]: teinte };
};
/** Ce que règle une rangée de couleurs, selon sa clé : la couleur d'un rang (« rang-u »…), la 2ᵉ couleur ou le fond.
 *  @param {string} cle @returns {(teinte: string) => (style: StyleBoites) => void} */
const reglageDeLaRangee = cle => teinte => {
  if (cle.startsWith("rang-")) return rang(cle.slice("rang-".length), teinte);
  if (cle === "couleur-deux") return style => (style.couleur2 = teinte);
  return style => (style.fond = teinte);
};
/** Le panneau « Aspect des éléments » : les membres que ce module ajoute à AspectBoites.
 *  @type {MembresDuPanneau & ThisType<MembresDuPanneau & AspectDejaEcrit & AspectDesNombres>} */
const PanneauAspect = {
  /* une rangée de couleurs : pastilles, puis « Autre » ; cle = ce que la rangée règle (« rang-u », « couleur-deux », « fond »),
     posée en data-rangee-couleurs ; chaque pastille porte sa teinte (data-teinte), le sélecteur « Autre » data-autre-teinte */
  /** @param {string} nom @param {string} cle @param {string[]} liste @param {string} actuelle @returns {string} */
  rangeeHtml(nom, cle, liste, actuelle) {
    const hex = /^#[0-9a-f]{6}$/i.test(actuelle) ? actuelle : COULEURS_TABLEAUX.rouge,
      perso = !liste.includes(actuelle);
    return html`<div class="dizainesAspectLigne" data-rangee-couleurs="${cle}"><span class="dizainesAspectNom">${nom}</span><span
      class="dizainesAspectCouleurs">${liste.map(teinte => pastilleHtml(nom, teinte, actuelle))}<label class="dizainesAspectPerso${perso ? " on" : ""}" title="Autre couleur"><input
        type="color" data-autre-teinte value="${hex}" aria-label="${nom} : autre couleur"><span>Autre</span></label></span></div>`;
  },
  /* le panneau : représentations (avec leur aperçu), jetons, couleurs de chaque rang, sens, total */
  /** @param {StyleBoites} style @param {CouleursDesColonnes} couleurs @returns {string} */
  panneauHtml(style, couleurs) {
    const placeDuTotal = Tableau.plusieursNombres() ? "à droite de ses éléments" : "sous les dizaines";
    return html`<div class="dizainesAspect">${this.pourQuiHtml()}
      <h4>Représentation</h4><div class="dizainesAspectRepresentations">${boutonsDeRepresentationHtml(style)}</div>
      ${formesDesJetonsHtml(style)}
      <h4>Couleurs des éléments</h4>
      ${this.couleursDesElementsHtml(style, couleurs)}
      ${sensDesElementsHtml(style)}
      <label class="boutonBascule"><input type="checkbox" id="dizainesAspectTotal" ${style.total ? html`checked` : ""}> Afficher le nombre ${placeDuTotal}</label></div>`;
  },
  /* les couleurs de chaque rang, de la 2ᵉ couleur (5 + 5) et du fond des boîtes ; la monnaie garde ses couleurs ; avec
     plusieurs nombres, une couleur par nombre : ni couleurs par rang, ni 2ᵉ couleur à choisir */
  /** @param {StyleBoites} style @param {CouleursDesColonnes} couleurs @returns {string} */
  couleursDesElementsHtml(style, couleurs) {
    const parNombreHtml = this.couleursDesNombresHtml();
    if (style.repr === "monnaie")
      return html`${parNombreHtml}<p class="small">La monnaie garde les vraies couleurs des pièces et des billets.</p>`;
    // ce qui change selon la représentation : 2ᵉ couleur des bûchettes (l'élastique), fond des boîtes
    const nomDesCinq = style.repr === "buchettes" ? "Élastique" : "5 suivantes",
      boites = ["boite", "constellation"].includes(style.repr),
      fondHtml = boites ? this.rangeeHtml("Fond des boîtes", "fond", FONDS_BOITES, style.fond || FONDS_BOITES[0]) : "",
      titreDeLaCase = style.repr === "buchettes" ? "Élastique de couleur" : "Deux couleurs : 5 + 5",
      cinqHtml = html`<label class="boutonBascule"><input type="checkbox" id="aspectCinq"
        ${style.cinq ? html`checked` : ""}> ${titreDeLaCase}</label>`;
    if (parNombreHtml) return html`${parNombreHtml}<div class="aspectCouleursParRang">${fondHtml}</div>${cinqHtml}`;
    const rangees = this.RANGS_C.map(([niveauRang, nom]) =>
      this.rangeeHtml(nom, `rang-${niveauRang}`, COULEURS_BOITES, couleurDuRang(style, niveauRang))
    );
    return html`<div class="aspectCouleursParRang">${rangees}
        ${style.cinq ? this.rangeeHtml(nomDesCinq, "couleur-deux", COULEURS_BOITES, style.couleur2) : ""}
        ${fondHtml}</div>
      <div class="aspectRaccourcis"><button class="btn" id="aspectColonnes" title="${couleurs.nom}">Comme les colonnes du tableau</button><button class="btn" id="dizainesAspectCouleurUnique"
        title="Toutes les \
couleurs comme celle des dizaines">Une seule couleur</button></div>
      ${cinqHtml}`;
  },
  /** Branche les boutons de la fenêtre d'aspect. @param {HTMLElement} conteneur @param {CouleursDesColonnes} couleurs */
  brancher(conteneur, couleurs) {
    // changer de représentation : le sens (couché ou debout) prend celui qui lui convient (SENS_REPR)
    conteneur.querySelectorAll("[data-representation]").forEach(
      element =>
        (element.onclick = () =>
          this.regler(style => {
            style.repr = /** @type {string} */ (element.dataset.representation);
            style.sens = SENS_REPR[/** @type {string} */ (element.dataset.representation)] || "h";
          }))
    );
    conteneur
      .querySelectorAll("[data-forme-jeton]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.regler(style => (style.forme = /** @type {string} */ (element.dataset.formeJeton))))
      );
    this.brancherLesRangs(conteneur);
    this.brancherLesNombres(conteneur);
    // « Comme les colonnes du tableau » : chaque rang prend la couleur de sa colonne ; « Une seule couleur » reprend celle des dizaines
    $("#aspectColonnes", conteneur)?.addEventListener("click", () =>
      this.regler(style => {
        style.couleursDesRangs = { u: couleurs.u, d: couleurs.d, c: couleurs.c, m: couleurs.m };
      })
    );
    $("#dizainesAspectCouleurUnique", conteneur)?.addEventListener("click", () =>
      this.regler(style => {
        style.couleur = couleurDuRang(style, "d");
        style.couleursDesRangs = null;
      })
    );
    conteneur
      .querySelectorAll("[data-sens]")
      .forEach(
        element =>
          (element.onclick = () =>
            this.regler(
              style => (style.sens = /** @type {import("./dizaines.js").SensDesElements} */ (element.dataset.sens))
            ))
      );
    $("#aspectCinq", conteneur)?.addEventListener("change", evenement =>
      this.regler(style => (style.cinq = /** @type {HTMLInputElement} */ (evenement.target).checked))
    );
    /** @type {HTMLInputElement} */ ($("#dizainesAspectTotal", conteneur)).onchange = evenement =>
      this.regler(style => (style.total = /** @type {HTMLInputElement} */ (evenement.target).checked));
  },
  /** Branche chaque rangée de couleurs (nombres, rangs, 2ᵉ couleur, fond) : une pastille à cliquer ou le sélecteur « Autre ».
   *  @param {HTMLElement} conteneur */
  brancherLesRangs(conteneur) {
    for (const rangee of /** @type {NodeListOf<HTMLElement>} */ (
      conteneur.querySelectorAll("[data-rangee-couleurs]")
    )) {
      const cle = /** @type {string} */ (rangee.dataset.rangeeCouleurs),
        choisir = /** @param {string} teinte */ teinte =>
          cle.startsWith("nombre-")
            ? this.colorerLeNombre(Number(cle.slice("nombre-".length)), teinte)
            : this.regler(reglageDeLaRangee(cle)(teinte));
      rangee
        .querySelectorAll("[data-teinte]")
        .forEach(
          element =>
            (element.onclick = () =>
              choisir(/** @type {string} */ (/** @type {HTMLElement} */ (element).dataset.teinte)))
        );
      const autre = /** @type {HTMLInputElement|null} */ (rangee.querySelector("[data-autre-teinte]"));
      if (autre) autre.onchange = () => choisir(autre.value);
    }
  },
};
AspectBoites.declarerPartie(PanneauAspect);

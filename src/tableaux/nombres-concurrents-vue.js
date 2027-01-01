/* Numération, plusieurs nombres : leurs commandes dans la barre d'options : les pastilles (choisir le nombre qu'on règle, en
   retirer un), « + Nombre » et, dès qu'il y a deux nombres, « Séparer », qui donne une bande à chacun.
   Couche : fonctions (tableaux/).
   Données : aucune en propre ; lit les nombres de Tableau.
   Accroches : aucune.
   Pourquoi ainsi : tout est dans la barre, le matériel garde la hauteur de l'écran. « Additionner », qui agit sur les éléments,
     est un outil du dock (manipulation-outils.js). Membres ajoutés à Tableau par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, html } from "../coeur/page.js";
import { couleurDuNombre, NOMBRES_AU_PLUS } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{pastillesDesNombresHtml: () => MorceauHtml | "", ajoutDeNombreHtml: () => MorceauHtml | "",
 *    separationDesNombresHtml: () => MorceauHtml | "", brancherLesPastilles: (conteneur: HTMLElement) => void,
 *    majPastillesDesNombres: () => void}} MembresDeLaVueDesNombres */

/** Le rang d'un nombre en toutes lettres courtes : « 1er », « 2e », « 3e ». @param {number} place */
const ordinal = place => (place ? `${place + 1}e` : "1er");

/** Les commandes des nombres dans la barre d'options (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDeLaVueDesNombres & ThisType<TableauEntier>} */ ({
    /** Les pastilles de la barre d'options : une par nombre, à sa couleur ; un clic choisit celui qu'on règle, la croix
     *  retire celui-là. Rien avec un seul nombre. */
    pastillesDesNombresHtml() {
      if (!this.plusieursNombres()) return "";
      const pastilles = this.nombres().map(
        (_, place) =>
          html`<button type="button" class="btn pastilleDuNombre" data-choisir-nombre="${place}" title="Régler le ${ordinal(place)} nombre">${ordinal(place)}</button>`
      );
      return html`<span class="pastillesDesNombres" role="group" aria-label="Le nombre à régler">${pastilles}<button type="button"
        class="btn retraitDuNombre" data-retirer-nombre>${svg("fermer")}</button></span>`;
    },
    /** Le bouton qui ajoute un nombre, tant qu'il en reste un à ajouter. */
    ajoutDeNombreHtml() {
      if (this.nombres().length >= NOMBRES_AU_PLUS) return "";
      return html`<button type="button" class="btn numerationReglages ajoutDeNombre" id="boutonAjouterNombre"
        title="Ajouter un nombre dans le même tableau (${NOMBRES_AU_PLUS} au plus)">${svg("ajouter")} Nombre</button>`;
    },
    /** Le bouton qui donne une bande à chaque nombre, ou les remet sur le même fond. Rien avec un seul nombre. */
    separationDesNombresHtml() {
      if (!this.plusieursNombres()) return "";
      const separes = this.enCouloirs();
      return html`<button type="button" class="btn numerationReglages separationDesNombres${separes ? " on" : ""}" id="boutonSeparerNombres"
        data-tour="numeration.separer" aria-pressed="${separes}"
        title="Séparer : une bande par nombre ; une dizaine ou une unité glissée dans une autre bande change de nombre">${svg("separer")} Séparer</button>`;
    },
    /** Branche les pastilles, le bouton d'ajout et « Séparer ». */
    brancherLesPastilles(conteneur) {
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-choisir-nombre]")).forEach(pastille => {
        pastille.onclick = () => this.choisirNombre(Number(pastille.dataset.choisirNombre));
      });
      $("[data-retirer-nombre]", conteneur)?.addEventListener("click", () => this.retirerNombre(this.nombreActif()));
      $("#boutonAjouterNombre", conteneur)?.addEventListener("click", () =>
        this.ajouterNombre(this.nombreDeLaLigneLibre())
      );
      $("#boutonSeparerNombres", conteneur)?.addEventListener("click", () => this.separerLesNombres());
      this.majPastillesDesNombres();
    },
    /** Les pastilles suivent le nombre actif et les couleurs. */
    majPastillesDesNombres() {
      const actif = this.nombreActif();
      document.querySelectorAll("#zoneOptionsDuTableau [data-choisir-nombre]").forEach((pastille, place) => {
        pastille.style.setProperty("--couleur-du-nombre", couleurDuNombre(place));
        pastille.classList.toggle("on", place === actif);
        pastille.setAttribute("aria-pressed", String(place === actif));
      });
      const croix = $("#zoneOptionsDuTableau [data-retirer-nombre]");
      if (!croix) return;
      croix.title = `Retirer le ${ordinal(actif)} nombre`;
      croix.setAttribute("aria-label", croix.title);
    },
  })
);

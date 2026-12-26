/* Numération, plusieurs nombres : ce qu'on en voit autour des éléments : les pastilles de la barre d'options (choisir le nombre
   qu'on règle, en ajouter un, en retirer un) et, sous les nombres, « Additionner » et « Comparer ». Tant qu'on n'a touché ni
   l'un ni l'autre, rien n'est écrit. Ensuite, le bandeau porte l'écriture (47 + 25 = ?, ou 47 ? 25) dont un clic montre
   la réponse, et la phrase qui l'accompagne.
   Couche : fonctions (tableaux/).
   Données : aucune en propre ; lit les nombres de Tableau et les éléments posés de Manip.
   Accroches : aucune.
   Pourquoi ainsi : la réponse reste cachée tant qu'on ne la demande pas : les élèves cherchent d'abord, comme avec « Masquer »
     et « Mystère ». Des nombres posés ensemble ne disent pas ce qu'on en fera : c'est l'enseignant qui pose la question. Le
     bandeau garde sa place même vide : l'écrire ne déplace aucun élément. « Réunir », qui agit sur les éléments, est un
     outil du dock (actions.js). Membres ajoutés à Tableau par declarerPartie. */
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import {
  collectionEnMots,
  placesDuPlusPetitAuPlusGrand,
  pourquoiCetOrdre,
  signeQuiCompare,
} from "./comparaison-nombres.js";
import { Manip } from "./manipulation.js";
import { couleurDuNombre, NOMBRES_AU_PLUS } from "./styles-des-nombres.js";
import { RANGS, rangsActifs, Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{pastillesDesNombresHtml: () => MorceauHtml | "", ajoutDeNombreHtml: () => MorceauHtml | "",
 *    brancherLesPastilles: (conteneur: HTMLElement) => void, majPastillesDesNombres: () => void,
 *    elBandeauDesNombres: () => HTMLElement, majBandeauDesNombres: () => void}} MembresDeLaVueDesNombres */

/** Le rang d'un nombre en toutes lettres courtes : « 1er », « 2e », « 3e ». @param {number} place */
const ordinal = place => (place ? `${place + 1}e` : "1er");

/** Un nombre écrit dans le bandeau, à sa couleur. @param {number} place */
const nombreHtml = place =>
  html`<b class="nombreDuBandeau" style="--couleur-du-nombre:${couleurDuNombre(place)}">${Tableau.nombres()[place].toLocaleString("fr-FR")}</b>`;

/** Le bouton de la réponse : « ? » tant qu'elle est cachée ; un clic la montre, un autre la cache.
 *  @param {string} nom ce qu'il montre @param {unknown} reponseHtml */
function reponseDuBandeauHtml(nom, reponseHtml) {
  const montree = Tableau.reponseMontree(),
    titre = montree ? `Cacher ${nom}` : `Montrer ${nom}`;
  return html`<button type="button" class="reponseDuBandeau${montree ? " montree" : ""}" data-montrer-la-reponse title="${titre}"
    aria-label="${titre}">${montree ? reponseHtml : "?"}</button>`;
}

/** Deux nombres et le signe entre eux ; trois nombres rangés du plus petit au plus grand. */
function comparaisonHtml() {
  const nombres = Tableau.nombres(),
    rangs = rangsActifs(),
    montree = Tableau.reponseMontree();
  if (nombres.length === 2) {
    const [premier, second] = nombres,
      signe = signeQuiCompare(premier, second);
    return html`${nombreHtml(0)}${reponseDuBandeauHtml("le signe", signe)}${nombreHtml(1)}
      <span class="phraseDuBandeau">${montree ? pourquoiCetOrdre(premier, second, rangs) : ""}</span>`;
  }
  const places = placesDuPlusPetitAuPlusGrand(nombres),
    ordreHtml = places.map((place, i) => {
      const signe = i ? html`<span>${signeQuiCompare(nombres[places[i - 1]], nombres[place])}</span>` : "";
      return html`${signe}${nombreHtml(place)}`;
    }),
    regle = [...rangs].reverse().map(rang => `les ${RANGS[rang].nom}`);
  return html`<span class="consigneDuBandeau">Du plus petit au plus grand</span>${reponseDuBandeauHtml("l'ordre", ordreHtml)}
    <span class="phraseDuBandeau">${montree ? `On compare d'abord ${regle.join(", puis ")}.` : ""}</span>`;
}

/** L'addition et sa réponse. Une fois les nombres réunis, la phrase dit la collection telle qu'elle est posée : « 6 dizaines et
 *  12 unités », puis « 7 dizaines et 2 unités » quand dix unités sont en paquet ; avant, elle dit quoi faire. */
function additionHtml() {
  const surUneLigne = Tableau.prefs().maths.numeration ? ", ou déposez un élément sur la ligne d'un autre nombre" : "",
    phrase = Tableau.nombresReunis() ? collectionEnMots(Manip.comptes()) : `Touchez « Réunir »${surUneLigne}.`;
  const termes = Tableau.nombres().map((_, place) => html`${place ? html`<span>+</span>` : ""}${nombreHtml(place)}`);
  return html`${termes}<span>=</span>${reponseDuBandeauHtml("la somme", Tableau.sommeDesNombres().toLocaleString("fr-FR"))}
    <span class="phraseDuBandeau">${phrase}</span>`;
}

/** Allume le bouton de la question posée. @param {HTMLElement} bouton @param {boolean} posee */
function marquerLaQuestion(bouton, posee) {
  bouton.classList.toggle("on", posee);
  bouton.setAttribute("aria-pressed", String(posee));
}

/** Ce qu'on voit des nombres autour des éléments (membres de Tableau). */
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
    /** Branche les pastilles et le bouton d'ajout. */
    brancherLesPastilles(conteneur) {
      /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-choisir-nombre]")).forEach(pastille => {
        pastille.onclick = () => this.choisirNombre(Number(pastille.dataset.choisirNombre));
      });
      $("[data-retirer-nombre]", conteneur)?.addEventListener("click", () => this.retirerNombre(this.nombreActif()));
      $("#boutonAjouterNombre", conteneur)?.addEventListener("click", () =>
        this.ajouterNombre(this.nombreDeLaLigneLibre())
      );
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
    /** Construit le bandeau : l'écriture à gauche, les deux questions à droite. */
    elBandeauDesNombres() {
      const bandeau = el(
        "div",
        { class: "bandeauDesNombres", "data-tour": "numeration.nombres" },
        html`<div class="ecritureDuBandeau"></div><button type="button" class="btn" data-additionner-les-nombres
            title="Additionner : écrit l'addition ; la somme reste cachée jusqu'au clic">${svg("ajouter")} Additionner</button
          ><button type="button" class="btn" data-comparer-les-nombres
            title="Comparer : chaque nombre a sa bande ; le signe, ou leur ordre, reste caché jusqu'au clic">${svg("comparer")} Comparer</button>`
      );
      elementExige("[data-additionner-les-nombres]", bandeau).onclick = () => this.additionnerLesNombres();
      elementExige("[data-comparer-les-nombres]", bandeau).onclick = () => this.comparerLesNombres();
      return bandeau;
    },
    /** Met le bandeau à jour : la question posée (aucune d'abord), la réponse, la phrase, les deux boutons. */
    majBandeauDesNombres() {
      const bandeau = $("#surfaceDuTableau .bandeauDesNombres");
      if (!bandeau) return;
      const compare = this.enCouloirs(),
        additionne = this.additionMontree(),
        ecriture = elementExige(".ecritureDuBandeau", bandeau);
      bandeau.classList.toggle("questionPosee", compare || additionne);
      ecriture.innerHTML = html`${compare ? comparaisonHtml() : ""}${additionne ? additionHtml() : ""}`;
      const reponse = $("[data-montrer-la-reponse]", ecriture);
      reponse?.addEventListener("click", () => {
        this.montrerLaReponse();
        const montree = $("#surfaceDuTableau .reponseDuBandeau.montree");
        if (montree) Physique.souder(montree);
      });
      marquerLaQuestion(elementExige("[data-additionner-les-nombres]", bandeau), additionne);
      marquerLaQuestion(elementExige("[data-comparer-les-nombres]", bandeau), compare);
    },
  })
);

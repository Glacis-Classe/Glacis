/* L'assistant, le volet : l'ouverture et la fermeture du panneau, son HTML, ses branchements, les onglets. Partie de
   l'objet Assistant (declarerPartie).
   Couche : haut (accompagnement/). Emploie assistant.js (Assistant.declarerPartie), le moteur des tutoriels, la démonstration et le socle.
   Données : aucune qui lui soit propre : lit l'état de l'Assistant (this) et les préférences par lui.
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant.js pour tenir sous 400 lignes de code ; l'état, les conseils et les gestes restent dans assistant.js
     et assistant-conseils.js, appelés par this (aucun import en retour). */

import { AideAssistant } from "./assistant-tutoriels.js";
import { Assistant } from "./assistant.js";
import { Demonstration } from "./demonstration.js";
import { Tour } from "./visites-guidees.js";
import { Mouv } from "../coeur/animations.js";
import { DEMO } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";

/** Un élément du volet, qui existe quand le volet est ouvert.
 *  @param {string} selecteur @param {ParentNode} [racine] @returns {ElementDePage} */
const elementDuVolet = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));

/** Les membres que cette partie ajoute à l'Assistant : l'ouverture du volet, sa page, ses branchements et ses onglets.
 *  @typedef {{ouvrir: (survol?: boolean) => void, voletHtml: () => MorceauHtml, brancherVolet: (volet: HTMLElement) => void,
 *    animerOuverture: (volet: HTMLElement) => void, choisirOnglet: (onglet: string) => void}} MembresDuVolet */

Assistant.declarerPartie(
  /** @satisfies {MembresDuVolet & ThisType<import("./assistant.js").MembresDeLAssistant>} */ ({
    /** Ouvre le volet de l'assistant (au survol ou au clic) et branche ses gestes. */
    ouvrir(survol = false) {
      clearTimeout(this._fermeture);
      if ($("#panneau-assistant")) {
        if (!survol) this.fermer();
        return;
      }
      this.temporaire = survol;
      this.retour = true;
      this.documents = null;
      /* Au survol, hors de la Journée : les tutoriels de l'écran affiché, s'il y en a. Sur la Journée, le dernier onglet
       choisi reste (les conseils du jour y ont leur place) ; une ouverture au clic le garde aussi, de même que la
       première ouverture après l'action d'un conseil (on revient chercher le conseil suivant). */
      if (
        survol &&
        !this.suiteConseils &&
        AideAssistant.contexte().cle !== "journee" &&
        AideAssistant.pourEcran().length
      ) {
        this.onglet = "apprendre";
        this.filtre = "contexte";
        this.recherche = "";
      }
      this.suiteConseils = false;
      this.voirTout = false;
      const volet = el("aside", {
        id: "panneau-assistant",
        class: "assistantVolet",
        role: "dialog",
        "aria-label": "Assistant de classe",
      });
      volet.innerHTML = html`${this.voletHtml()}`;
      document.body.append(volet);
      this.corps = $("#assistantSuivi", volet);
      document.body.classList.add("assistantOuvert");
      elementDuVolet("#assistantPoignee").setAttribute("aria-expanded", "true");
      this.brancherVolet(volet);
      this.marquerOnglet();
      this.choisirOnglet(this.onglet);
      this.garder(!survol);
      this.animerOuverture(volet);
      if (!survol) this.focus();
    },
    /* ouvrir, 1 : le volet (en-tête, onglets Apprendre et Conseils, recherche, filtres, liste, point du jour, conseils, journal) */
    voletHtml() {
      const demo =
        !DEMO &&
        !this.restreint() &&
        html`<div class="assistantDemonstration"><button class="btn" id="assistantDemonstrationBouton" title="Une classe fictive pour tout essayer : \
vos clics sont réels, rien n’est enregistré">${svg("eleves")} Classe de démonstration</button></div>`;
      return html`<header class="assistantEntete"><div><h2>Un coup de main ?</h2><p id="assistantSituation"></p></div>\
<div class="assistantCommandes">\
<button class="btn" id="assistantGarder" title="Garder l’assistant ouvert" aria-label="Garder l’assistant ouvert" aria-pressed="false">${svg("epingle")}</button>\
<button class="btn" id="assistantReplier" title="Replier l’assistant" aria-label="Replier l’assistant">${svg("fermer")}</button>\
</div></header>
      <nav class="assistantOnglets" aria-label="Rôle de l’assistant">\
<button class="btn" data-as-onglet="apprendre" aria-controls="assistantApprendreSection">Apprendre</button>\
<button class="btn" data-as-onglet="conseils" aria-controls="assistantSuivi">Conseils</button></nav>
      <section id="assistantApprendreSection" class="assistantApprendre"><div class="assistantRechercheZone">
        <label class="assistantChampRecherche">\
<span class="assistantTexteMasque">Chercher un écran, un outil, un réglage ou un tutoriel</span>\
<input type="search" id="assistantRecherche" placeholder="Chercher un écran, un outil, un tutoriel…" autocomplete="off" aria-keyshortcuts="Control+K">\
</label>
        <div class="assistantFiltres"><button class="btn" data-as-filtre="contexte">Cet écran</button><button class="btn" data-as-filtre="tout">Tout explorer</button></div>
        <label class="assistantChoixRubrique" id="assistantCategorieLabel"><span class="assistantTexteMasque">Rubrique</span><select id="assistantCategorie"></select></label>
        <p id="assistantNombreTexte" class="assistantNombre" role="status"></p></div>\
        <div id="assistantGuides" class="assistantListeGuides"></div><p id="assistantMessageTexte" class="assistantMessage" role="status"></p>
        ${demo}</section>
      <section id="assistantSuivi" class="assistantCorps" hidden><div class="assistantBarre"><span id="assistantDate"></span>\
<button class="btn" id="assistantActualiser">${svg("actualiser")} Actualiser</button></div>\
<section id="assistantPointSection" class="assistantPoint" aria-label="Le point du jour" hidden></section><div class="assistantIntroduction">\
<h3>Les conseils du jour</h3><p>À partir de ce qui est renseigné dans Glacis.</p></div>\
<div id="assistantConseils" aria-busy="false"></div>\
<section id="assistantJournalSection" class="assistantJournal" aria-label="Ce que j’ai fait aujourd’hui" hidden></section>\
<div class="assistantPied" id="assistantPiedZone"></div></section>`;
    },
    /* ouvrir, 2 : les gestes du volet (replier, garder, survol, actualiser, démonstration, onglets, filtres, recherche, rubrique, Échap) */
    brancherVolet(volet) {
      elementDuVolet("#assistantReplier", volet).onclick = () => this.fermer();
      elementDuVolet("#assistantGarder", volet).onclick = () => this.garder(this.temporaire);
      volet.addEventListener("pointerenter", () => clearTimeout(this._fermeture));
      volet.addEventListener("pointerleave", evenement => {
        if (evenement.pointerType === "mouse") this.fermerBientot();
      });
      volet.addEventListener("focusout", () => this.fermerBientot());
      elementDuVolet("#assistantActualiser", volet).onclick = () => this.actualiser(true);
      $("#assistantDemonstrationBouton", volet)?.addEventListener("click", () => {
        this.retour = false;
        Panneaux.fermer("assistant");
        Demonstration.ouvrir();
      });
      /** @type {NodeListOf<HTMLElement>} */ (volet.querySelectorAll("[data-as-onglet]")).forEach(
        bouton => (bouton.onclick = () => this.choisirOnglet(/** @type {string} */ (bouton.dataset.asOnglet)))
      );
      /** @type {NodeListOf<HTMLElement>} */ (volet.querySelectorAll("[data-as-filtre]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            this.filtre = /** @type {string} */ (bouton.dataset.asFiltre);
            AideAssistant.rendre();
          })
      );
      elementDuVolet("#assistantRecherche", volet).value = this.recherche;
      elementDuVolet("#assistantRecherche", volet).oninput = (/** @type {Event} */ evenement) => {
        this.recherche = /** @type {HTMLInputElement} */ (evenement.target).value;
        AideAssistant.rendre();
      };
      elementDuVolet("#assistantRecherche", volet).addEventListener(
        "keydown",
        (/** @type {KeyboardEvent} */ evenement) => {
          if (evenement.key === "Enter" && AideAssistant.acces.length) {
            evenement.preventDefault();
            AideAssistant.aller(0);
          }
        }
      ); // Entrée : le premier accès direct
      elementDuVolet("#assistantCategorie", volet).innerHTML =
        html`<option value="">Toutes les rubriques</option>${Object.entries(AideAssistant.CATEGORIES).map(
          ([cle, nom]) => html`<option value="${cle}">${nom}</option>`
        )}`;
      elementDuVolet("#assistantCategorie", volet).value = this.categorie;
      elementDuVolet("#assistantCategorie", volet).onchange = (/** @type {Event} */ evenement) => {
        this.categorie = /** @type {HTMLSelectElement} */ (evenement.target).value;
        AideAssistant.rendre();
      };
      volet.addEventListener("keydown", evenement => {
        if (document.querySelector(".fondDeDialogue") || Tour.actif) return;
        evenement.stopPropagation();
        if (evenement.key === "Escape") {
          evenement.preventDefault();
          this.fermer();
        }
      });
    },
    /* ouvrir, 3 : le volet sort de la languette (sauf mouvements réduits) */
    animerOuverture(volet) {
      if (Mouv.reduit()) return;
      const rectangle = volet.getBoundingClientRect(),
        poignee = elementDuVolet("#assistantPoignee").getBoundingClientRect();
      volet.style.transformOrigin = `${-rectangle.left}px ${poignee.top + poignee.height / 2 - rectangle.top}px`;
      volet.animate(
        [
          { opacity: 0, transform: "translateY(-50%) translateX(-2rem) scale(.76,.9)" },
          { opacity: 1, transform: "translateY(-50%) scale(1.015,1)", offset: 0.7 },
          { opacity: 1, transform: "translateY(-50%) scale(1)" },
        ],
        { duration: 420, easing: Mouv.doux }
      );
    },
    /** Affiche l'onglet choisi (apprendre ou conseils) et marque son bouton. */
    choisirOnglet(/** @type {string} */ onglet) {
      this.onglet = onglet;
      elementDuVolet("#assistantApprendreSection").hidden = onglet !== "apprendre";
      elementDuVolet("#assistantSuivi").hidden = onglet !== "conseils";
      /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("[data-as-onglet]")).forEach(bouton => {
        const actif = bouton.dataset.asOnglet === onglet;
        bouton.classList.toggle("on", actif);
        bouton.setAttribute("aria-pressed", String(actif));
      });
      if (onglet === "apprendre") AideAssistant.rendre();
      else {
        elementDuVolet("#assistantSituation").textContent = "Les conseils du jour";
        this.actualiser(true);
      }
    },
  })
);

/* =====================================================================
   NAVIGATION DE DROITE : visible, repliée ou épinglée (refonte visuelle du 4 novembre 2026)
   · ordre (14 novembre 2026) : Accueil, Rituels, Tableaux · Explorer, les deux derniers ouverts, les épinglés
     (coeur/lanceur.js) · Plein écran (hors de l'application), Réglages ;
   · visible sur l'Accueil, Préparer et Résultats ; repliée pendant les activités (Tableaux, Rituels,
     documents, sites, consignes en grand) : une languette au bord droit la fait revenir par-dessus la page ;
   · l'épingle la garde visible partout (préférence de ce poste, pas du dossier de la classe) ;
   · épinglée, chaque tuile porte son nom dessous (audit d'ergonomie, lot B : un collègue ou un remplaçant n'a pas à
     mémoriser les couleurs) ; non épinglée, le nom vient au survol, comme sur le Dock du Mac ;
   · languette : survol (pointeur précis, pas pendant un tracé), clic, toucher, clavier ; fermeture 600 ms
     après la sortie, ou après le choix d'une rubrique ; Échap la referme et rend le focus à la languette ;
   · repliée, elle est retirée du parcours au clavier (inert). Ouverte par-dessus, elle ne change
     pas la taille de la page (le tableau n'est pas redessiné).
   =====================================================================
   Couche : socle (coeur/). Emploie la barre de menus et les icônes ; employé par les panneaux et les visites.
   Données : clé du navigateur PREFIXE_DES_CLES + « -nav-epinglee ».
   Accroches : écoute « vue:changee » et « dock:rendu ». */
import { AccesRapides } from "./acces-rapides.js";
import { Crochets } from "./crochets.js";
import { PREFIXE_DES_CLES } from "./edition.js";
import { ICONES_ILLUSTREES, tuileIllustree } from "./icones-illustrees.js";
import { svg } from "./icones.js";
import { $, el, elementExige, html } from "./page.js";
import { suivreLaLargeur, vue } from "./vues.js";

/** Ce que la navigation offre aux autres modules (décrit un par un plus bas). lang : la languette qui ouvre le dock
 *  replié, epingle : son bouton d'épingle ; l'un et l'autre sont posés par init.
 *  @typedef {{CLE: string, ACTIVITES: string[], _minuterieFermeture: number, _instantOuverture: number, _echap: boolean,
 *    ouverte: boolean, lang?: HTMLElement, epingle?: HTMLElement, ICONES: Record<string, string>,
 *    epinglee: () => boolean, repliee: (nomVue?: string) => boolean, init: () => void,
 *    habiller: (bouton: HTMLElement) => void, appliquer: (nomVue?: string) => void, noms: () => void,
 *    ouvrir: () => void, fermerBientot: () => void, fermer: () => void,
 *    basculerEpingle: () => void}} MembresDeLaNavigation */

/** La languette « Menu » du dock replié : le bouton qui l'ouvre. @returns {HTMLButtonElement} */
function languetteDuDock() {
  return el(
    "button",
    {
      id: "navLang",
      type: "button",
      class: "navLang",
      "aria-controls": "side",
      "aria-expanded": "false",
      title: "Navigation : Accueil, Rituels, Tableaux, Outils, Élèves…",
    },
    html`${svg("precedent")}<span>Menu</span>`
  );
}
/** La navigation : le dock (barre latérale) épinglé ou replié, ouvrir, fermer, l'écran affiché allumé.
 *  @type {MembresDeLaNavigation & ThisType<MembresDeLaNavigation>} */
const Navigation = {
  CLE: PREFIXE_DES_CLES + "-nav-epinglee",
  ACTIVITES: ["tab", "rit", "doc", "visu", "site", "appli", "auto"],
  _minuterieFermeture: 0,
  _instantOuverture: 0,
  _echap: false,
  ouverte: false,
  /** Dit si la barre latérale est épinglée. */
  epinglee() {
    try {
      return localStorage.getItem(this.CLE) === "1";
    } catch {
      return false;
    }
  },
  /** Dit si le dock est replié pour cet écran. @param {string} [nomVue] */
  repliee(nomVue = vue) {
    return !this.epinglee() && this.ACTIVITES.includes(nomVue);
  },
  /** Installe la barre latérale et sa languette. */
  init() {
    /* dernier groupe, après le filet (14 novembre 2026) : Plein écran hors de l'application Windows (le plein écran y est celui
       de la fenêtre), puis Réglages. Le lecteur audio du dock a été retiré le 15 novembre 2026 (à réimplanter autrement) */
    /* le dock ne montre que des tuiles : le nom de chaque bouton sert à son infobulle (data-nom) et aux lecteurs d'écran */
    document.querySelectorAll("#side .boutonLateral").forEach(bouton => {
      const n = /** @type {string} */ (bouton.textContent).trim();
      if (n) {
        bouton.dataset.nom = n;
        bouton.setAttribute("aria-label", n);
      }
      this.habiller(bouton);
    });
    const barre = $("#side");
    if (!barre || $("#navLang")) return;
    barre.setAttribute("aria-label", "Navigation");
    const languette = (this.lang = languetteDuDock());
    barre.before(languette);
    const e = (this.epingle = el("button", { id: "navEpingle", type: "button", class: "navEpingle" }, svg("epingle")));
    barre.prepend(e);
    e.onclick = () => this.basculerEpingle();
    /* un clic juste après l'ouverture au survol (moins d'une demi-seconde) ne la referme pas : approcher puis cliquer */
    languette.addEventListener("click", () =>
      this.ouverte && performance.now() - this._instantOuverture > 450 ? this.fermer() : this.ouvrir()
    );
    /* après Échap, la souris restée au bord ne la rouvre pas : il faut d'abord quitter la languette */
    languette.addEventListener("pointerenter", evenement => {
      if (evenement.pointerType === "mouse" && !evenement.buttons && !this._echap && AccesRapides.survolPossible())
        this.ouvrir();
    });
    languette.addEventListener("pointerleave", () => {
      this._echap = false;
    });
    for (const zone of /** @type {HTMLElement[]} */ ([languette, barre])) {
      zone.addEventListener("pointerenter", () => clearTimeout(this._minuterieFermeture));
      zone.addEventListener("pointerleave", (/** @type {PointerEvent} */ evenement) => {
        if (evenement.pointerType === "mouse" && this.ouverte) this.fermerBientot();
      });
    }
    /* une rubrique choisie : la barre temporaire se range (le nouvel écran reste) */
    barre.addEventListener("click", evenement => {
      const cible = /** @type {HTMLElement} */ (evenement.target);
      if (this.ouverte && cible.closest(".boutonLateral") && !cible.closest("#navEpingle"))
        setTimeout(() => this.fermer(), 120);
    });
    document.addEventListener(
      "keydown",
      evenement => {
        if (evenement.key !== "Escape" || !this.ouverte || document.querySelector(".fondDeDialogue")) return;
        evenement.stopPropagation();
        this._echap = true;
        this.fermer();
        languette.focus();
      },
      true
    );
    document.addEventListener(
      "pointerdown",
      evenement => {
        if (
          this.ouverte &&
          !(/** @type {HTMLElement} */ (evenement.target).closest("#side,#navLang,#sideLiens,.fondDeDialogue"))
        )
          this.fermer();
      },
      true
    );
    addEventListener("resize", () => this.noms());
    this.appliquer();
  },
  /* l'icône illustrée d'un bouton fixe du dock (coeur/icones-illustrees.js) à la place de son pictogramme au trait ;
     les boutons qui changent (derniers ouverts, épinglés) sont posés par coeur/lanceur.js */
  ICONES: {
    journee: "accueil",
    rituels: "rituels",
    tableau: "tableau",
    applis: "explorer",
    visu: "visu",
    ecran: "ecran",
    reglages: "reglages",
  },
  /** Met l'icône illustrée sur un bouton de la barre. @param {HTMLElement} bouton */
  habiller(bouton) {
    const tuile = ICONES_ILLUSTREES[this.ICONES[/** @type {string} */ (bouton.dataset.act)]],
      icone = bouton.querySelector(":scope > svg.iconeSvg");
    if (!tuile || !icone) return;
    icone.replaceWith(el("span", { class: "tuileBoutonLateral" }, tuileIllustree(tuile)));
  },
  /** Appelé par afficherVue avant le dessin du nouvel écran (la place du tableau est déjà la bonne). @param {string} [nomVue] */
  appliquer(nomVue = vue) {
    const repliee = this.repliee(nomVue),
      corps = document.body;
    corps.classList.toggle("navRepliee", repliee);
    this.noms();
    if (!repliee) {
      this.ouverte = false;
      corps.classList.remove("navOuverte");
    }
    elementExige("#side").inert = repliee && !this.ouverte;
    this.lang?.setAttribute("aria-expanded", String(!repliee || this.ouverte));
    const epinglee = this.epinglee(),
      texte = epinglee
        ? "Ne plus garder la navigation affichée (elle se rangera pendant les activités)"
        : "Garder la navigation affichée sur tous les écrans";
    if (this.epingle) {
      this.epingle.classList.toggle("on", epinglee);
      this.epingle.setAttribute("aria-pressed", String(epinglee));
      this.epingle.title = texte;
      this.epingle.setAttribute("aria-label", texte);
    }
  },
  /* dock épinglé : le nom sous chaque tuile (coeur/navigation.css), seulement si le dock tient alors en hauteur
     (petit écran avec beaucoup de rubriques : on garde les tuiles seules et le nom au survol) */
  noms() {
    const corps = document.body,
      barre = $("#side");
    if (!barre) return;
    const trop = () =>
      barre.getClientRects().length && barre.offsetHeight > innerHeight - ($("#top")?.offsetHeight || 0) - 8;
    corps.classList.remove("navDense");
    corps.classList.toggle("navNoms", this.epinglee());
    if (corps.classList.contains("navNoms") && trop()) corps.classList.remove("navNoms");
    if (trop()) corps.classList.add("navDense"); /* beaucoup d'épinglés sur un petit écran : des tuiles plus petites */
  },
  /** Ouvre la barre latérale. */
  ouvrir() {
    clearTimeout(this._minuterieFermeture);
    if (!document.body.classList.contains("navRepliee") || this.ouverte) return;
    this.ouverte = true;
    this._instantOuverture = performance.now();
    document.body.classList.add("navOuverte");
    elementExige("#side").inert = false;
    /** @type {HTMLElement} */ (this.lang).setAttribute("aria-expanded", "true");
  },
  /** Ferme la barre latérale après un court délai. */
  fermerBientot() {
    clearTimeout(this._minuterieFermeture);
    this._minuterieFermeture = setTimeout(() => {
      if (
        elementExige("#side").matches(":hover") ||
        /** @type {HTMLElement} */ (this.lang).matches(":hover") ||
        elementExige("#side").querySelector(":focus-visible")
      )
        return;
      this.fermer();
    }, 600);
  },
  /** Ferme la barre latérale. */
  fermer() {
    clearTimeout(this._minuterieFermeture);
    if (!this.ouverte) return;
    this.ouverte = false;
    document.body.classList.remove("navOuverte");
    this.appliquer();
  },
  /** Épingle ou désépingle la barre latérale. */
  basculerEpingle() {
    try {
      localStorage.setItem(this.CLE, this.epinglee() ? "0" : "1");
    } catch {
      // stockage du navigateur refusé (navigation privée) : l'épingle vaut pour cette séance seulement
    }
    this.ouverte = false;
    document.body.classList.remove("navOuverte");
    this.appliquer();
    /* la page change de largeur : les écrans qui se dessinent à la taille de la page suivent */
    setTimeout(() => {
      window.dispatchEvent(new Event("resize"));
      suivreLaLargeur();
    }, 60);
  },
};
Navigation.init();
Crochets.sur("vue:changee", nomVue => Navigation.appliquer(nomVue)); // à chaque changement d'écran, avant son dessin (coeur/vues.js)
Crochets.sur("dock:rendu", () => Navigation.noms()); // le dock a changé (coeur/lanceur.js) : les noms tiennent-ils ?

export { Navigation };

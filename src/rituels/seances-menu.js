/* Séances : la barre, le menu et la liste des séances enregistrées.
   · la barre de la rangée des rituels : le bouton du menu, l'enregistrement et l'engrenage (créés une seule fois) ;
   · la fenêtre flottante des séances, rangées par niveau et période, ses touches (flèches, Début, Fin, Échap) ;
   · le menu se place sous son bouton, se ferme, se redessine à chaque rendu des rituels.
   Couche : fonctions (rituels/). Partie de RitSeances (seances.js), ajoutée par RitSeances.declarerPartie.
   Données : lit la liste des séances (RitSeances.liste) ; n'écrit rien.
   Accroches : écoute « rituels:rendu » (redessine la barre des séances).
   Pourquoi ainsi : coupé de seances.js pour que chaque fichier se lise en entier ; la partie ajoute ses membres à
     RitSeances sans en remplacer un, comme les autres objets écrits en plusieurs fichiers. */
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Crochets } from "../coeur/crochets.js";
import { DOCK_ICONES, tuileOutil } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { RitProgression } from "./progression.js";
import { ritNiveau } from "./rituels-multi-niveaux.js";
import { RitSeances } from "./seances.js";
import { groupeSeances, itemSeance } from "../tableaux/pages-enregistrees.js";

/** @typedef {import("./seances.js").MembresDeSeances} Seances */
/** Les membres que la barre et le menu des séances ajoutent à RitSeances.
 *  @typedef {{resizeLie?: boolean, fermerMenu: () => void, placerMenu: () => void, rendre: () => void,
 *    monterBarre: (rang: HTMLElement, zoneVue: HTMLElement) => {ligne: HTMLElement, menu: HTMLElement},
 *    monterPopover: (zoneVue: HTMLElement, ligne: HTMLElement, menu: HTMLElement) => HTMLElement,
 *    remplirPopover: (menu: HTMLElement, zone: HTMLElement) => void}} MembresDuMenu */

/** Le bouton à viser après une touche de la liste des séances : le premier (Début), le dernier (Fin), ou le suivant ou le précédent en bouclant.
 *  @param {string} touche @param {number} indice le bouton actuel @param {number} nombre @returns {number} */
const indiceApresTouche = (touche, indice, nombre) => {
  if (touche === "Home") return 0;
  if (touche === "End") return nombre - 1;
  return (indice + (touche === "ArrowDown" ? 1 : -1) + nombre) % nombre;
};

RitSeances.declarerPartie({
  /** Ferme le menu des séances s'il est ouvert.
   *  @this {Seances} */
  fermerMenu() {
    const zone = $("#rsSeances");
    if (zone?.matches(":popover-open")) zone.hidePopover();
  },
  /** Place le menu des séances sous son bouton.
   *  @this {Seances} */
  placerMenu() {
    const bouton = $("#boutonMenuSeances"),
      zone = $("#rsSeances");
    if (!bouton || !zone) return;
    const rect = bouton.getBoundingClientRect(),
      largeur = Math.min(27 * parseFloat(getComputedStyle(document.documentElement).fontSize), innerWidth - 32);
    zone.style.width = largeur + "px";
    zone.style.left = Math.max(16, Math.min(rect.left, innerWidth - largeur - 16)) + "px";
    zone.style.top = rect.bottom + 8 + "px";
    zone.style.maxHeight = Math.max(160, Math.min(560, innerHeight - rect.bottom - 24)) + "px";
  },
  /** Dessine la barre ou le menu des séances enregistrées.
   *  @this {Seances} */
  rendre() {
    /* la rangée des onglets est dans la barre de menus (coeur/acces-rapides.js) : le menu « Séances », l'enregistrement et le choix des rituels la suivent */
    const rang = AccesRapides.rang("vueRituels");
    if (!rang) return;
    const zoneVue = rang;
    const { ligne, menu } = this.monterBarre(rang, zoneVue);
    const zone = this.monterPopover(zoneVue, ligne, menu);
    this.remplirPopover(menu, zone);
  },
  /** La barre des séances : le bouton du menu, l'enregistrement et l'engrenage (créés une seule fois).
   *  @this {Seances} @param {HTMLElement} rang @param {HTMLElement} zoneVue @returns {{ligne: HTMLElement, menu: HTMLElement}} */
  monterBarre(rang, zoneVue) {
    // monterBarre peut être rappelée : chaque élément n'est créé que s'il manque encore
    const ligne =
      $("#barreDesSeancesDuRituel", zoneVue) ||
      rang.appendChild(el("div", { id: "barreDesSeancesDuRituel", class: "seancesBarre" }));
    let menu = $("#boutonMenuSeances", zoneVue);
    if (!menu) {
      menu = el("button", {
        id: "boutonMenuSeances",
        class: "btn boutonMenuDeBarre",
        type: "button",
        "aria-haspopup": "dialog",
        "aria-controls": "rsSeances",
        "aria-expanded": "false",
      });
      ligne.append(menu);
      menu.setAttribute("popovertarget", "rsSeances");
      menu.onclick = () => this.placerMenu();
      // flèche bas : ouvrir la liste et se placer sur la première séance
      menu.onkeydown = e => {
        e.stopPropagation();
        if (e.key === "ArrowDown") {
          e.preventDefault();
          this.placerMenu();
          const zone = /** @type {HTMLElement} */ ($("#rsSeances"));
          if (!zone.matches(":popover-open")) zone.showPopover();
          /** @type {?HTMLElement} */ (zone.querySelector("[data-ouvrir-seance]"))?.focus();
        }
      };
    }
    // la zone des actions : enregistrer, puis l'engrenage
    let actions = $("#seancesActionsDuRituel", zoneVue);
    if (!actions) {
      actions = el("div", { id: "seancesActionsDuRituel", class: "seancesActions" });
      actions.addEventListener("keydown", e => e.stopPropagation());
      ligne.append(actions);
    }
    if (!$("#seancesSauver", actions)) {
      const tuileHtml = tuileOutil(DOCK_ICONES.enregistrer);
      const bouton = el(
        "button",
        {
          id: "seancesSauver",
          class: "seanceSauvegarde",
          type: "button",
          title: "Sauvegarder les rituels",
          "aria-label": "Sauvegarder les rituels",
        },
        tuileHtml
      );
      bouton.onclick = () => {
        this.fermerMenu();
        this.enregistrer();
      };
      actions.append(bouton);
    }
    // l'engrenage est dessiné par l'onglet Rituels ; il est rangé ici à côté du bouton d'enregistrement
    const gear = $("#engrenageRituels", zoneVue);
    if (gear && gear.parentElement !== actions) actions.append(gear);
    return { ligne, menu };
  },
  /** La fenêtre flottante des séances sauvegardées (créée une seule fois), ses touches et son ouverture.
   *  @this {Seances} @param {HTMLElement} zoneVue @param {HTMLElement} ligne @param {HTMLElement} menu @returns {HTMLElement} */
  monterPopover(zoneVue, ligne, menu) {
    /** @type {?HTMLElement} */
    let zone = $("#rsSeances", zoneVue);
    if (!zone) {
      const fenetre = el("div", {
        id: "rsSeances",
        class: "seancesFenetre",
        popover: "auto",
        role: "dialog",
        "aria-label": "Séances sauvegardées",
      });
      zone = fenetre;
      ligne.append(fenetre);
      fenetre.addEventListener("toggle", () =>
        menu.setAttribute("aria-expanded", String(fenetre.matches(":popover-open")))
      );
      fenetre.addEventListener("keydown", e => {
        e.stopPropagation();
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          const boutons = [...fenetre.querySelectorAll("button")],
            i = boutons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
          if (!boutons.length) return;
          e.preventDefault();
          e.stopPropagation();
          boutons[indiceApresTouche(e.key, i, boutons.length)].focus();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          this.fermerMenu();
          menu.focus();
        }
      });
    }
    return /** @type {HTMLElement} */ (zone);
  },
  /** Le compte du bouton et la liste des séances rangées par niveau et période.
   *  @this {Seances} @param {HTMLElement} menu @param {HTMLElement} zone */
  remplirPopover(menu, zone) {
    const liste = this.liste();
    menu.innerHTML = html`${svg("livre")}<span>Séances</span><span class="seancesCompte">${liste.length}</span><svg class="seancesChevron"
      viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>`;
    /* rangées par niveau et période : le niveau et la période affichés d'abord,
       présentées comme les séances des tableaux et « Lier une séance » de Préparer (tableaux/pages-enregistrees.js) */
    const ordreDesNiveaux = ["GS", "CP", "CE1", "CE2", "CM1", "CM2"],
      rangDuNiveau = (/** @type {string} */ niveau) =>
        ordreDesNiveaux.includes(niveau) ? ordreDesNiveaux.indexOf(niveau) : 99;
    const cle = (/** @type {{niveau?: string, periode?: number}} */ seance) =>
        (seance.niveau || "?") + "|" + (Number(seance.periode) || 0),
      ici = ritNiveau() + "|" + RitProgression.periode();
    const groupes = [...new Set(liste.map(cle))].sort(
      (groupeA, groupeB) =>
        Number(groupeB === ici) - Number(groupeA === ici) ||
        rangDuNiveau(groupeA.split("|")[0]) - rangDuNiveau(groupeB.split("|")[0]) ||
        Number(groupeA.split("|")[1]) - Number(groupeB.split("|")[1])
    );
    zone.innerHTML = html`<div class="seancesFenetreTitre">Séances des rituels</div>${
      liste.length
        ? groupes.map(groupe => {
            const [n, partie] = groupe.split("|");
            return groupeSeances(
              n === "?" ? "Rituels" : n + (+partie ? " · période " + partie : ""),
              "rituel",
              groupe === ici ? "en cours" : "",
              liste
                .filter(seance => cle(seance) === groupe)
                .map(seance =>
                  itemSeance(seance, ["ouvrir-seance", "modifier-seance", "supprimer-seance"], "rituel", "")
                )
            );
          })
        : html`<p class="seancesVide">Aucune séance sauvegardée. Utilisez l'icône d'enregistrement pour garder les six rituels du niveau, avec leurs tirages.</p>`
    }`;
    zone
      .querySelectorAll("[data-ouvrir-seance]")
      .forEach(bouton => (bouton.onclick = () => this.ouvrir(bouton.dataset.ouvrirSeance ?? "")));
    zone
      .querySelectorAll("[data-modifier-seance]")
      .forEach(bouton => (bouton.onclick = () => this.modifier(bouton.dataset.modifierSeance ?? "")));
    zone
      .querySelectorAll("[data-supprimer-seance]")
      .forEach(bouton => (bouton.onclick = () => this.supprimer(bouton.dataset.supprimerSeance ?? "", true)));
    this.retrouver();
    if (!this.resizeLie) {
      this.resizeLie = true;
      addEventListener("resize", () => {
        if ($("#rsSeances")?.matches(":popover-open")) this.placerMenu();
      });
    }
  },
});
Crochets.sur("rituels:rendu", () => /** @type {Seances} */ (/** @type {unknown} */ (RitSeances)).rendre());

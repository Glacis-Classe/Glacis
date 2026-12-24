/* Tableaux, actions et dock : la barre d'actions propre à chaque tableau (en haut, après les options) et le dock en
   verre du bas (pointeur géant, cache coulissant, dessin repliable, outils propres au tableau, lèvre, épingle), le zoom
   des tableaux, le nombre caché et les cartes flash de la Numération, les aides de l'ancien tableau d'opérations.
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages du tableau (prefs.tableau, par Tableau.regler) et l'épingle du dock (section
     « dockEpingle » des préférences).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : ce fichier faisait 1 787 lignes de code ; les éléments posés du tableau blanc
     (blanc-elements.js), ses bulles d'écriture (blanc-bulles.js) et ses flèches (blanc-fleches.js), le modèle d'écriture
     du tableau avec lignages (lignes-modele.js) en sont sortis, sans rien changer ; outils() (273 lignes) est coupé en
     une fonction par partie du dock. */

import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { dessinDePictogramme, svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { styleBoites } from "./dizaines.js";
import { Geometrie } from "./geometrie.js";
import { Manip } from "./manipulation.js";
import { OutilsLignes } from "./outils-lignes.js";
import { reglagesNumeration, Tableau, ZOOMS_TAB } from "./tableaux.js";

/** Une action de la barre, en mots ; inactif : le bouton reste à sa place, grisé (il n'y a rien sur quoi agir).
 *  @param {string} id @param {string} contenu @param {string} title @param {boolean} [actif]
 *  @param {boolean} [inactif] @returns {ActionDuTableau} */
const fabriqueAction = (id, contenu, title, actif, inactif) => ({ id, contenu, title, on: actif, inactif });
/** Une action du lexique (charte § 14.2, article 3) : un bouton-icône, son nom dans l'infobulle et pour les lecteurs
 *  d'écran. @param {string} id @param {string} icone @param {string} nom @param {string} title @param {boolean} [actif]
 *  @returns {ActionDuTableau} */
const fabriqueIcone = (id, icone, nom, title, actif) => ({ id, icone, nom, title, on: actif });

/** Les bornes du nombre mystère selon le rang choisi : dizaines, centaines ou milliers.
 *  @param {string} rang @returns {number[]} */
function bornesDuMystere(rang) {
  if (rang === "d") return [11, 99];
  if (rang === "c") return [101, 999];
  return [1001, 9999];
}

/** Le dessin d'une tuile d'outil (coeur/icones-outils.js). @typedef {import("../coeur/icones-outils.js").TuileMate} DessinDOutil */
/** Une action de la barre du haut : un bouton en mots (contenu : un texte ordinaire, écrit tel quel, ou un morceau
 *  html`…` s'il porte un dessin) ou un bouton-icône (icone, nom) ; on : son état enfoncé ; inactif : grisé ; faire : son
 *  geste (sinon celui de dockBrancherActions, actions-dock-gestes.js, par son id).
 *  @typedef {{id: string, title: string, contenu?: string, icone?: string, nom?: string, on?: boolean,
 *    inactif?: boolean, faire?: () => void}} ActionDuTableau */
/** Un outil propre au dock d'un tableau : sa tuile (nom, dessin), « on » quand il est pris, son aide, son geste.
 *  @typedef {{id: string, nom: string, dessin: DessinDOutil, title: string, on?: boolean, faire?: () => void}} OutilDuDock */
/** Les outils propres au dock d'un tableau : seuls (à la place de Pointeur, Cache, Dessiner) ou en plus ; apres : du
 *  HTML posé après eux (le zoom) ; brancher : leurs gestes, une fois le dock posé.
 *  @typedef {{seuls?: boolean, liste: OutilDuDock[], apres?: string,
 *    brancher?: (conteneur: HTMLElement) => void}} OutilsDuDock */
/** Le bouton qui avait le focus du clavier : son id, ou ses données quand il n'en a pas.
 *  @typedef {{id: string, donnees: Object<string, string|undefined>}} FocusDuDock */
/** Les rangées d'une opération de l'ancien tableau : retenues, deux nombres, résultat.
 *  @typedef {{ret: Element, premier: Element, second: Element, resultat: Element}} LignesDUneOperation */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{dessin: boolean, pointeur: boolean, rideau: {y: number}|null, elementChoisi: string|null,
 *    colonnePas: number, blancSel: Set<string>, outilBlanc: string|null, flashCache?: boolean,
 *    _flash?: ReturnType<typeof setTimeout>,
 *    zoomHtml: (id: string, zoom: number, titre: {nom: string, moins: string, plus: string}) => string,
 *    brancherZoom: (conteneur: ParentNode, id: string, action: (sens: number) => void) => void,
 *    actionsLignes: (etat: ReglagesDuTableau) => ActionDuTableau[], actions: (etat: ReglagesDuTableau) => ActionDuTableau[],
 *    outilsDock: (etat: ReglagesDuTableau) => OutilsDuDock|null, majPointeur: () => void, majRideau: () => void,
 *    majCache: () => void, flash: () => void, mystere: () => void}} MembresDesActions */

/** Le dock et la barre d'actions des tableaux (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesActions & ThisType<TableauEntier>} */ ({
    dessin: false,
    pointeur: false,
    rideau: null,
    elementChoisi: null,
    colonnePas: 0,
    blancSel: new Set(),
    outilBlanc: null,
    /* zoom d'un tableau, dans son dock : − pourcentage + ; un clic sur le pourcentage revient à 100 %.
     id : préfixe des boutons (mnp : Numération, geo : Géométrie) ; t : {nom, moins, plus} pour les infobulles */
    zoomHtml(id, zoom, titre) {
      const i = ZOOMS_TAB.indexOf(zoom),
        pourcentage = Math.round(zoom * 100) + " %";
      /** Un bouton − ou + : son suffixe (Zm, Zp), le nom de son icône, son infobulle, grisé au bout des degrés.
       *  @param {string} k @param {string} nomIcone @param {string} titre @param {boolean} off */
      const boutonZoom = (k, nomIcone, titre, off) =>
        html`<button class="dockBouton" id="${id}${k}" type="button" title="${titre}" aria-label="${titre}"${off ? html` disabled` : ""}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round">${dessinDePictogramme(nomIcone)}</svg></button>`;
      return html`<span class="separateurDuDock"></span><span class="dockZoom" role="group" aria-label="${titre.nom}"><span
        class="dockZoomBoutons">${boutonZoom("Zm", "zoomMoins", titre.moins, i <= 0)}
      <button class="dockZoomRevenir" id="${id}Zv" type="button" title="Revenir à 100 %" aria-label="${titre.nom} : ${pourcentage} (revenir à 100 \
%)">${pourcentage}</button>${boutonZoom("Zp", "zoomPlus", titre.plus, i >= ZOOMS_TAB.length - 1)}</span><span class="dockLibelle">Zoom</span></span>`;
    },
    /** Branche les boutons de zoom (moins, plus, rétablir). */
    brancherZoom(conteneur, id, action) {
      /** @type {[string, number][]} */ ([
        ["Zm", -1],
        ["Zv", 0],
        ["Zp", 1],
      ]).forEach(([cle, sens]) => $(`#${id}${cle}`, conteneur)?.addEventListener("click", () => action(sens)));
    },
    /* les actions du tableau avec lignages : image ou PDF, puis celles du modèle écrit (gris, lettre par lettre, effacer) */
    actionsLignes(etat) {
      const modele = etat.lignes.modele || {},
        texte = this.texteModele(modele);
      /* surligner, tracer à la règle, remplir une ligne, gommer : outils du dock (tableaux/outils-lignes.js) ; ↶ ↷ et la corbeille en haut (tableaux/historique.js) */
      const image = [
        fabriqueIcone(
          "acImg",
          "importer",
          "Image ou PDF",
          "Image ou PDF : ajouter une image, ou une page de PDF, sur les lignes"
        ),
      ];
      /* les actions du modèle restent dans la barre, grisées tant que rien n'est écrit : la barre garde sa hauteur,
       donc la feuille et ses lignes ne bougent pas quand on écrit ou qu'on vide le tableau */
      const rienEcrit = !texte && !Object.values(modele.marge || {}).some(Boolean);
      return [
        ...image,
        fabriqueAction("acGris", "Lettres à repasser", "Le modèle en gris clair, à repasser", modele.gris, rienEcrit),
        fabriqueAction(
          "acPas",
          modele.pas != null
            ? html`${svg("suivant")}Lettre suivante (${modele.pas}/${[...texte].length})`
            : "Lettre par lettre",
          "Faire apparaître le modèle lettre après lettre",
          modele.pas != null,
          rienEcrit
        ),
        fabriqueAction("acModX", "Effacer le modèle", "Effacer tout ce qui est écrit sur les lignes", false, rienEcrit),
      ];
    },
    /** Les actions affichées dans la barre selon l'écran choisi. */
    actions(etat) {
      const definition = this.TYPES[etat.type];
      if (definition?.actions) return definition.actions(etat);
      if (etat.type === "blanc")
        return [
          fabriqueAction("acTxt", html`${svg("abc")}Texte`, "Écrire un texte au clavier (police scolaire)"),
          fabriqueAction(
            "acEti",
            html`${svg("etiquette")}Étiquettes`,
            "Créer des étiquettes à déplacer (mots, syllabes, nombres)"
          ),
          fabriqueIcone(
            "acImg",
            "importer",
            "Image ou PDF",
            "Image ou PDF : ajouter une image, ou une page de PDF, sur le tableau"
          ),
        ];
      if (etat.type === "lignes") return this.actionsLignes(etat);
      /* Numération : ses outils de manipulation sont dans son dock (outilsDock) */
      if (etat.type === "maths")
        return [
          fabriqueIcone(
            "acCache",
            etat.maths.cacheNombre ? "oeil" : "cache",
            etat.maths.cacheNombre ? "Montrer" : "Masquer",
            etat.maths.cacheNombre
              ? "Montrer le nombre"
              : "Masquer le nombre (tableau, bande, chiffres) pour que les élèves cherchent d'abord",
            etat.maths.cacheNombre
          ),
          fabriqueIcone("acMyst", "mystere", "Mystère", "Mystère : un nombre au hasard, caché, à trouver"),
        ];
      if (etat.type === "ops")
        return [
          fabriqueAction(
            "acGen",
            html`${svg("de")}Nouvelle opération`,
            "Remplir les opérations avec des nombres au hasard"
          ),
          fabriqueAction(
            "acCol",
            this.colonnePas ? html`${svg("suivant")}Colonne suivante` : html`${svg("suivant")}Colonne par colonne`,
            "Corriger en avançant colonne par colonne (unités, dizaines…) avec les retenues"
          ),
          fabriqueAction(
            "acCorr",
            html`${svg("coche")}Corriger`,
            "Vérifier le résultat écrit ; s'il est vide, montrer la réponse"
          ),
          fabriqueAction("acVide", "Vider", "Vider toutes les cases"),
        ];
      return [];
    },
    /* les outils propres au dock d'un tableau, à la place de Pointeur, Cache, Dessiner : la Numération, le Tableau avec lignages ;
     ce sont des outils, pas des réglages (les réglages et les actions restent en haut) */
    outilsDock(etat) {
      const icones = DOCK_ICONES;
      if (etat.type === "maths") {
        const mode = Manip.mode;
        /* sélectionner et déplacer se font sans outil : clic sur un élément, clic maintenu dans le vide (zone), Suppr */
        return {
          seuls: true,
          liste: [
            {
              id: "acPaquet",
              nom: "Faire un paquet",
              dessin: icones.paquet,
              on: mode === "paquet",
              title:
                "Entourer 10 éléments identiques (forme libre, rectangle ou ovale) pour les échanger contre 1 du rang supérieur" +
                " (10 unités → 1 dizaine) ; avec 10 éléments déjà sélectionnés, le paquet se fait tout de suite",
            },
            {
              id: "acCasser",
              nom: "Casser",
              dessin: icones.casser,
              on: mode === "casser",
              title:
                "Casser un paquet : cliquer sur une dizaine (centaine…) pour la changer en 10 éléments du rang inférieur ; les dizaines déjà sélectionnées sont cassées tout de suite",
            },
            /* colorier des éléments (pas la monnaie, qui garde ses vraies couleurs) : un paquet garde ensuite leurs couleurs */
            .../** @type {OutilDuDock[]} */ (
              /** @type {{repr?: string}} */ (styleBoites()).repr === "monnaie"
                ? []
                : [
                    {
                      id: "acColorier",
                      nom: "Colorier",
                      dessin: icones.colorier,
                      on: mode === "colorier",
                      title:
                        "Colorier des éléments : choisir la couleur au-dessus de l'outil, puis cliquer sur les éléments ou tracer une zone autour ; un paquet garde les couleurs de ses éléments",
                    },
                  ]
            ),
          ],
          apres: Manip.zoomDockHtml(),
          brancher: conteneur => Manip.brancherDock(conteneur),
        };
      }
      /* Tableau avec lignages : seulement ses outils (Surligneur, Règle, Remplir, Gomme), ↶ et la corbeille (tableaux/outils-lignes.js) */
      if (etat.type === "lignes") return OutilsLignes.dock();
      if (etat.type === "geometrie") return Geometrie.dock();
      /* Tableau blanc : sélectionner et déplacer se font sans outil (clic, clic maintenu dans le vide, Suppr) */
      if (etat.type === "blanc")
        return {
          seuls: true,
          liste: [
            {
              id: "acBulle",
              nom: "Bulle d’écriture",
              dessin: icones.bulle,
              title:
                "Ouvrir une bulle lignée sur le tableau, puis cliquer sur une ligne pour écrire (un clic par bulle)",
            },
            {
              id: "acBanque",
              nom: "Banque d’images",
              dessin: icones.banque,
              title: "Choisir une image dans la banque hors ligne",
            },
            {
              id: "acFleche",
              nom: "Flèches",
              dessin: icones.fleche,
              on: this.outilBlanc === "fleche",
              title:
                "Tracer une flèche en faisant glisser la souris, comme dans un traitement de texte ; forme, couleur et épaisseur dans la palette",
            },
          ],
          brancher: conteneur => this.brancherFleches(conteneur),
        };
      return null;
    },
    /* ---------- pointeur géant ---------- */
    majPointeur() {
      const zone = /** @type {(ElementDePage & { _ptr?: boolean }) | null} */ ($("#tableauZone"));
      if (!zone) return;
      let pointeur = $(".tableauPointeur", zone);
      zone.classList.toggle("pointeurActif", this.pointeur);
      if (!this.pointeur) {
        pointeur?.remove();
        return;
      }
      if (!pointeur) {
        pointeur = el("div", { class: "tableauPointeur" });
        zone.append(pointeur);
      }
      if (!zone._ptr) {
        zone._ptr = true;
        zone.addEventListener("pointermove", evenement => {
          const pointeur = $(".tableauPointeur", zone);
          if (!pointeur) return;
          const rect = zone.getBoundingClientRect();
          pointeur.style.left = evenement.clientX - rect.left + "px";
          pointeur.style.top = evenement.clientY - rect.top + "px";
        });
      }
    },
    /* ---------- cache coulissant ---------- */
    majRideau() {
      const zone = $("#tableauZone");
      if (!zone) return;
      let rideau = $(".tableauRideau", zone);
      if (!this.rideau) {
        rideau?.remove();
        return;
      }
      if (!rideau) {
        rideau = el(
          "div",
          { class: "tableauRideau" },
          html`<div class="poigneeDuRideau" title="Faire glisser pour découvrir ou cacher">⇕ glisser</div>`
        );
        zone.append(rideau);
        const poignee = /** @type {HTMLElement} */ ($(".poigneeDuRideau", rideau));
        let actif = false;
        poignee.addEventListener("pointerdown", evenement => {
          actif = true;
          poignee.setPointerCapture(evenement.pointerId);
        });
        poignee.addEventListener("pointermove", evenement => {
          if (!actif) return;
          const rectZone = zone.getBoundingClientRect();
          // le cache est posé tant que sa poignée existe
          /** @type {{y: number}} */ (this.rideau).y = Math.min(
            0.98,
            Math.max(0.02, (evenement.clientY - rectZone.top) / rectZone.height)
          );
          /** @type {HTMLElement} */ (rideau).style.top = /** @type {{y: number}} */ (this.rideau).y * 100 + "%";
        });
        poignee.addEventListener("pointerup", () => (actif = false));
      }
      rideau.style.top = this.rideau.y * 100 + "%";
    },
    /* ---------- numération ---------- */
    majCache() {
      $("#vueDesTableaux")?.classList.toggle(
        "nombresCaches",
        !!this.prefs().maths.cacheNombre && this.prefs().type === "maths"
      );
    },
    /** Montre le nombre un instant, puis le cache. */
    flash() {
      const zone = $("#surfaceDuTableau .tableauNumerationZone");
      if (!zone) return;
      if (this.flashCache) {
        this.flashCache = false;
        zone.classList.remove("flashCache");
        return this.outils();
      }
      clearTimeout(this._flash);
      zone.classList.remove("flashCache");
      this.regler(x => (x.maths.cacheNombre = true));
      this.majCache();
      this._flash = setTimeout(() => {
        this.flashCache = true;
        $("#surfaceDuTableau .tableauNumerationZone")?.classList.add("flashCache");
        this.outils();
      }, 2000);
    },
    /** Choisit un nombre au hasard selon le niveau et le cache. */
    mystere() {
      const rang = reglagesNumeration().rang,
        [petit, grand] = bornesDuMystere(rang); // selon le niveau choisi
      this.regler(x => (x.maths.cacheNombre = true));
      this.poserNombre(petit + Math.floor(Math.random() * (grand - petit + 1)));
      this.majCache();
      this.outils();
      toast("Nombre mystère : comptez, puis « Montrer ».");
    },
  })
);
/* le dock n'existe qu'avec les Tableaux : en arrivant sur les Tableaux, sa lèvre « pousse » doucement depuis le bas de l'écran */
{
  Crochets.sur("vue:affichee", (/** @type {string} */ nomVue, /** @type {string} */ avant) => {
    Tableau.masquerApercuGomme();
    document.body.classList.toggle("vueTab", nomVue === "tab");
    if (nomVue !== "tab") {
      Tableau.afficherDock(false);
      return;
    }
    Tableau.placerDock?.();
    const levre = $("#languetteDuDock");
    if (avant !== "tab" && levre && !Mouv.reduit())
      levre.animate(
        [
          { translate: "0 120%", opacity: 0.4 },
          { translate: "0 0", opacity: 1 },
        ],
        { duration: 620, delay: 220, easing: "cubic-bezier(.22,1.2,.36,1)", fill: "backwards" }
      );
  });
}

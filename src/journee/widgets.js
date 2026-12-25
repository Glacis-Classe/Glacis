/* ACCUEIL À WIDGETS : l'écran d'accueil de Glacis (l'ancienne « Journée ») est une
   grille magnétique de 4 × 4 cases, façon écran d'accueil de l'iPad.
   · chaque widget a des tailles fixes (petit, moyen, grand) déclarées par son type
     (journee/widgets-types.js : En ce moment, Ensuite, Journée, Horloge, Date) ;
   · « Modifier l'accueil » : glisser pour déplacer, choisir la taille, retirer, ajouter.
     Un widget posé sur d'autres les pousse : d'abord à la place qu'il quitte, sinon à la
     première place libre ; si l'un d'eux ne trouve plus de place, le geste est refusé ;
   · la disposition est enregistrée dans prefs.accueil (reglages/preferences.json, dans le
     dossier de la classe) ; sans disposition enregistrée, l'Accueil prend celle de départ, qui dépend du nombre de
     niveaux de la classe ;
   · édition remplaçant et mode remplaçant : l'Accueil s'affiche, il ne se modifie pas.
   L'identifiant interne de l'écran reste « journee » (vue, data-act, #vueJournee) : rien ne change
   pour les autres modules.
   Couche : fonctions (journee/), le moteur des widgets : n'emploie que le socle et les niveaux de la classe. Les modules de widgets s'y déclarent
     (Widgets.declarer, declarerGroupesWidgets) ; widgets-installer.js installe la grille.
   Données : écrit la section « accueil » des préférences (par Prefs : widgets posés, tailles, places).
   Accroches : émet « accueil:change » ; écoute « vue:affichee », « metiers:change » (eleves/metiers.js : les métiers
     de la semaine changent, les widgets se redessinent) et « classe:niveaux » (la disposition de départ en dépend). */
import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import { modeRestreint } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";
import { DISPOSITION_DES_WIDGETS } from "./widgets-disposition.js";
import { EDITION_DE_L_ACCUEIL } from "./widgets-edition.js";

/** Ce que le moteur sait de chaque widget : ce que son module déclare (nom, tailles…), plus ce que le moteur y garde.
 *  @typedef {{rang: number, nom: string, icone: string, description: string, groupe: string,
 *    tailles: Object<string, CasesDeWidget>,
 *    defaut: string, carte?: string, creer?: () => HTMLElement, maj?: (force?: boolean) => void,
 *    _el?: ?HTMLElement, _cle?: string}} DefinitionDeWidget */
/** Les cases qu'occupe un widget à une taille : [colonnes, lignes]. @typedef {[number, number]} CasesDeWidget */
/** Où est posé un widget sur la grille (x et y comptent depuis 1). @typedef {{type: string, x: number, y: number,
 *  taille: string}} PlaceDeWidget */
/** Un coin de la grille : la case où poser un widget. @typedef {{x: number, y: number}} CaseDeGrille */
/** Le moteur avec ses parties (disposition, « Modifier l'accueil ») : le « this » de chacune. @typedef {typeof Widgets} WidgetsEntier */

/** La disposition de l'Accueil la première fois : « Maintenant », « Ensuite » et « La journée ». */
const WG_DEFAUT = [
  { type: "maintenant", x: 1, y: 1, taille: "grand" },
  { type: "ensuite", x: 1, y: 4, taille: "moyen" },
  { type: "journee", x: 3, y: 1, taille: "grand" },
];
/** La même, à deux ou trois niveaux : « En ce moment » sur toute la largeur (une colonne par niveau, avec sa suite), la
 *  journée en bandeau dessous. */
const DISPOSITION_A_PLUSIEURS_NIVEAUX = [
  { type: "maintenant", x: 1, y: 1, taille: "tresLarge" },
  { type: "journee", x: 1, y: 4, taille: "bandeau" },
];
/** Le moteur des widgets de l'Accueil : déclarer un widget, l'installer, le dessiner, la grille (places, tailles), la section « accueil » des préférences (ecrireAccueil). */
const Widgets = {
  /* la disposition sur la grille (widgets-disposition.js) et « Modifier l'accueil » (widgets-edition.js) */
  ...DISPOSITION_DES_WIDGETS,
  ...EDITION_DE_L_ACCUEIL,
  /** @type {Object<string, DefinitionDeWidget>} */
  types: {},
  /** @type {string[]} */
  ordre: [],
  edition: false,
  /** Déclare un widget : son rang (sa place dans la galerie « Modifier l'accueil » : 110, 120… ; une centaine par
   *  module), puis nom, icône, description, groupe (« journee » par défaut, ou « classe »), tailles ({petit: [colonnes,
   *  lignes]…}), taille par défaut, carte (sélecteur d'une carte existante) ou creer(), maj(force). L'ordre des widgets,
   *  et celui des groupes (rangés d'après leur premier widget), suit les rangs, pas l'ordre où les modules se chargent.
   *  @param {string} type @param {number} rang
   *  @param {Omit<DefinitionDeWidget, "rang" | "groupe"> & {groupe?: string}} definition */
  declarer(type, rang, definition) {
    this.types[type] = { groupe: "journee", ...definition, rang };
    this.ordre = Object.keys(this.types).sort((premier, second) => this.types[premier].rang - this.types[second].rang);
  },
  grille() {
    return $("#grilleDesWidgetsAccueil");
  },
  restreint() {
    return !!modeRestreint();
  },
  /** @param {string} type */
  present(type) {
    return !!document.querySelector(`#grilleDesWidgetsAccueil > .widgetDeGrille[data-type-widget="${type}"]`);
  },

  /* ----- la disposition ----- */
  disposition() {
    const brut = Prefs.lire().accueil?.widgets,
      deDepart = niveauxClasse().length > 1 ? DISPOSITION_A_PLUSIEURS_NIVEAUX : WG_DEFAUT;
    return this.verifier(Array.isArray(brut) ? brut : deDepart);
  },
  /** Écrit des parties de la section « accueil » des préférences (seul point d'écriture) ; les autres parties restent.
   *  @param {object} parties { widgets, notes, postit, devoirs… } */
  ecrireAccueil(parties) {
    Prefs.ecrire({ accueil: { ...(Prefs.lire().accueil || {}), ...parties } });
  },
  /** prefs.accueil garde aussi le contenu de certains widgets (postit) : seule la disposition est remplacée.
   *  @param {PlaceDeWidget[]} liste */
  enregistrer(liste) {
    this.ecrireAccueil({
      version: 1,
      widgets: liste.map(({ type: type, x, y, taille }) => ({ type: type, x, y, taille })),
    });
  },
  /** Remet les widgets de l'accueil comme au départ. */
  reinitialiser() {
    const avant = this.positions(),
      accueil = Prefs.lire().accueil;
    if (accueil) {
      const reste = { ...accueil };
      delete reste.widgets;
      Prefs.ecrire({ accueil: reste });
    } else Prefs.ecrire({ accueil });
    this.dessiner();
    this.animer(avant);
    Crochets.annoncer("accueil:change", "defaut");
    this.galerie();
  },

  /* ----- l'affichage ----- */
  /** La carte d'un widget : celle de la journée, ou celle que son module fabrique (une seule fois).
   *  @param {string} type */
  carte(type) {
    const definition = this.types[type];
    if (definition.carte) return $(definition.carte);
    return (definition._el ||= /** @type {() => HTMLElement} */ (definition.creer)());
  },
  /** Range la carte d'un widget retiré dans la réserve (les cartes de la journée doivent toujours exister).
   *  @param {HTMLElement} w */
  ranger(w) {
    const carte = w.firstElementChild?.classList.contains("card") ? w.firstElementChild : null;
    if (carte) elementExige("#reserveDesWidgets").append(carte);
    w.remove();
  },
  /** Dessine les widgets de l'accueil. */
  dessiner() {
    const grille = this.grille();
    if (!grille) return;
    const liste = this.disposition(),
      presents = new Set(liste.map(place => place.type));
    grille.querySelectorAll(":scope > .widgetDeGrille").forEach(widget => {
      if (!presents.has(widget.dataset.typeWidget)) this.ranger(widget);
    });
    liste.forEach((place, i) => {
      const [largeurCases, hauteurCases] = this.dim(place);
      let widget = grille.querySelector(`:scope > .widgetDeGrille[data-type-widget="${place.type}"]`);
      if (!widget) {
        widget = el("div", { class: "widgetDeGrille", "data-type-widget": place.type });
        widget.append(/** @type {HTMLElement} */ (this.carte(place.type)));
      }
      widget.dataset.taille = place.taille;
      widget.style.gridArea = `${place.y} / ${place.x} / span ${hauteurCases} / span ${largeurCases}`;
      if (grille.children[i] !== widget) grille.insertBefore(widget, grille.children[i] || null); // ordre de lecture (clavier, lecteur d'écran)
    });
    $("#boutonModifierAccueil")?.classList.toggle("hidden", this.restreint());
    this.voiles();
    liste.forEach(place => this.types[place.type].maj?.(true));
  },
  /** Note la position de chaque widget à l'écran. */
  positions() {
    const positions = new Map();
    this.grille()
      ?.querySelectorAll(":scope > .widgetDeGrille")
      .forEach(widget => positions.set(widget.dataset.typeWidget, widget.getBoundingClientRect()));
    return positions;
  },
  /** Chaque widget glisse de son ancienne place à la nouvelle ; un nouveau venu apparaît avec un petit élan.
   *  @param {Map<string, DOMRect>} avant les places avant le changement (voir « positions ») */
  animer(avant) {
    if (Mouv.reduit()) return;
    this.grille()
      ?.querySelectorAll(":scope > .widgetDeGrille")
      .forEach(widget => {
        const positionAvant = avant.get(widget.dataset.typeWidget),
          positionApres = widget.getBoundingClientRect();
        if (!positionAvant) {
          widget.animate(
            [
              { opacity: 0, scale: ".88" },
              { opacity: 1, scale: "1" },
            ],
            { duration: 420, easing: Mouv.ressort }
          );
          return;
        }
        const dx = positionAvant.left - positionApres.left,
          dy = positionAvant.top - positionApres.top,
          taille =
            Math.abs(positionAvant.width - positionApres.width) +
              Math.abs(positionAvant.height - positionApres.height) >
            2;
        if (Math.abs(dx) + Math.abs(dy) < 1 && !taille) return;
        widget.animate(
          taille
            ? [
                { translate: `${dx}px ${dy}px`, opacity: 0.35, scale: ".97" },
                { translate: "0 0", opacity: 1, scale: "1" },
              ]
            : [{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }],
          { duration: taille ? 380 : 340, easing: Mouv.doux }
        );
      });
  },
  /** Pose une nouvelle disposition : l'enregistre, la dessine, l'anime.
   *  @param {PlaceDeWidget[]} n la disposition @param {string} [quoi] ce qui a changé (annoncé aux autres modules) */
  changer(n, quoi) {
    const avant = this.positions();
    this.enregistrer(n);
    this.dessiner();
    this.animer(avant);
    if (quoi) Crochets.annoncer("accueil:change", quoi);
    this.galerie();
  },
  /** Refuse un déplacement et affiche pourquoi. @param {?HTMLElement} w le widget @param {string} texte */
  refuser(w, texte) {
    if (!w) return;
    if (!Mouv.reduit())
      w.animate(
        [
          { translate: "0" },
          { translate: "-.5rem" },
          { translate: ".5rem" },
          { translate: "-.3rem" },
          { translate: "0" },
        ],
        { duration: 360, easing: "ease-in-out" }
      );
    const message = $(".messageEdition", w);
    if (message) {
      message.textContent = texte;
      message.classList.add("on");
      clearTimeout(message._t);
      message._t = setTimeout(() => message.classList.remove("on"), 2600);
    }
  },

  /** Installe le bouton et la galerie des widgets. */
  installer() {
    const ecran = $("#vueJournee");
    if (!ecran || $("#boutonModifierAccueil")) return;
    const fenetre = el(
      "button",
      {
        type: "button",
        id: "boutonModifierAccueil",
        class: "boutonModifierAccueil",
        "aria-pressed": "false",
        title: "Modifier l'accueil : déplacer, agrandir, ajouter ou retirer des widgets",
      },
      html`${svg("grille")}<span>Modifier l'accueil</span>`
    );
    fenetre.onclick = () => this.modifier(!this.edition);
    const barre = el(
      "div",
      { class: "barreDesWidgets", id: "barreDEditionDesWidgets", role: "toolbar", "aria-label": "Modifier l'accueil" },
      html`<button type="button" class="btn" id="boutonAjouterWidget">${svg("ajouter")}<span>Ajouter un widget</span></button>
       <button type="button" class="btn" id="boutonDispositionDeDepart" title="Revenir à la disposition de départ : En ce moment et Journée, selon le nombre de niveaux de la classe">\
${svg("annuler")}<span>Disposition de départ</span></button>
       <button type="button" class="btn actionPrincipale" id="boutonTerminerEdition">${svg("coche")}<span>Terminé</span></button>`
    );
    elementExige("#boutonAjouterWidget", barre).onclick = () => this.ouvrirGalerie();
    elementExige("#boutonDispositionDeDepart", barre).onclick = () => this.reinitialiser();
    elementExige("#boutonTerminerEdition", barre).onclick = () => this.modifier(false);
    ecran.append(fenetre, barre);
    this.dessiner();
  },
};
/* quitter l'Accueil, ou Échap, termine la modification */
Crochets.sur("vue:affichee", (/** @type {string} */ nomVue) => {
  if (nomVue !== "journee" && Widgets.edition) Widgets.modifier(false);
  if (nomVue === "journee") Widgets.dessiner();
});
document.addEventListener("keydown", evenement => {
  if (evenement.key === "Escape" && Widgets.edition && !document.querySelector(".fondDeDialogue")) {
    evenement.preventDefault();
    Widgets.modifier(false);
  }
});
/* les réglages de la classe relus (dossier branché ou rechargé) : la disposition enregistrée s'applique */
for (const nom of /** @type {const} */ (["dossier:branche", "dossier:recharge", "rafraichir"]))
  Crochets.sur(nom, () => Widgets.dessiner());

Panneaux.garderEchap(() => Widgets.edition); // Échap quitte la modification de l'Accueil

/* les métiers de la semaine viennent d'être attribués, ou retirés (eleves/metiers.js) : les widgets se redessinent
   (les métiers appellent Widgets.dessiner sans importer ce module) */
Crochets.sur("metiers:change", () => Widgets.dessiner());
/* la classe passe à deux ou trois niveaux, ou revient à un seul : la disposition de départ n'est plus la même */
Crochets.sur("classe:niveaux", () => Widgets.dessiner());

export { WG_DEFAUT, Widgets };

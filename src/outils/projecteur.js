/* Projecteur : un faisceau de lumière qui assombrit l'écran autour de ce qu'on veut montrer, sur n'importe quel écran
   de Glacis.
   · On l'allume par la lampe torche (dans la barre de menus ; en mode TBI, dans la capsule du bas ou le dock des
     tableaux), par la touche P (modifiable dans Réglages › Aide et raccourcis) ou par la boîte à outils.
   · Le faisceau, rond ou rectangulaire, suit la souris ; un clic le fixe (au doigt : là où l'on touche). Fixé, il laisse passer les clics (on manipule
     ce qui est éclairé) ; on le déplace en tirant son bord, on change sa taille par sa poignée.
   · Ses commandes sont dans une capsule de verre en bas au centre : forme, taille, obscurité, fixer, éteindre.
   · Projecteur allumé : Échap l'éteint, F le fixe ou le libère, + et − changent sa taille, les flèches le déplacent.
     Ces touches passent avant celles de l'écran (F n'est plus le plein écran tant que le projecteur est allumé).
   · Pendant la présentation d'un PDF, le voile et la capsule passent dans la présentation (sinon ils resteraient dessous).
   Couche : fonctions (outils/). Emploie le socle (préférences, icônes, mouvements) et documents/ (Presentation.hote) ;
     employé par la boîte à outils (déclaration en bas du module), les raccourcis (accompagnement/raccourcis.js), le
     démarrage (init), la capsule du mode TBI et le dock des tableaux (tableaux/surcouche.js, actions-dock.js).
   Données : lit et écrit la section « projecteur » des préférences : {forme, largeur, hauteur, obscurite}.
   Accroches : écoute « presentation:change » (le voile change d'hôte). Tout bouton de classe « boutonDuProjecteur »
     montre son état (allumé ou non).
   Pourquoi ainsi : une seule surface (l'ombre immense du faisceau fait le voile) plutôt qu'un masque ou un flou, pour
     rester fluide sur un vieux PC ; dans outils/ et pas dans coeur/, parce qu'il s'inscrit dans la boîte à outils. */

import { Mouv } from "../coeur/animations.js";
import { Crochets } from "../coeur/crochets.js";
import {
  aplatSansTrait,
  CRAYONS,
  dessinTourne,
  formeCernee,
  PAPIER_DES_ICONES,
  rectangleCerne,
} from "../coeur/icones-gamme.js";
import { declarerIconesIllustrees } from "../coeur/icones-illustrees.js";
import { svg } from "../coeur/icones.js";
import { el, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Presentation } from "../documents/presentation.js";
import { declarerOutils } from "./outils.js";

/** Les bornes du faisceau, en pixels : plus petit et plus grand côté. */
const TAILLE_MINIMUM = 80;
const TAILLE_MAXIMUM = 900;
/** Ce que change un cran de molette ou une touche + ou − (une part de la taille, pour un geste régulier). */
const PAS_DE_TAILLE = 0.12;
/** Le pas d'un déplacement au clavier (flèches), en pixels. */
const PAS_DE_DEPLACEMENT = 24;
/** La section « projecteur » des préférences.
 *  @typedef {{ forme: string, largeur: number, hauteur: number, obscurite: string }} PreferencesDuProjecteur */
/** Les éléments du projecteur à l'écran.
 *  @typedef {{ voile: HTMLElement, faisceau: HTMLElement, poignee: HTMLElement, capsule: HTMLElement,
 *    fixer: HTMLElement | null }} ElementsDuProjecteur */
/** Les trois obscurités proposées : identifiant, nom affiché, opacité du voile. */
const OBSCURITES = [
  ["leger", "Léger", 0.45],
  ["moyen", "Moyen", 0.7],
  ["noir", "Noir", 0.9],
];
/** Les formes proposées : identifiant et nom affiché. */
const FORMES_DU_FAISCEAU = [
  ["rond", "Rond"],
  ["rectangle", "Rectangle"],
];
/** Les réglages d'un premier allumage. */
const REGLAGES_DE_DEPART = { forme: "rond", largeur: 260, hauteur: 260, obscurite: "moyen" };
/** Attente avant d'enregistrer un réglage (molette, poignée) : un seul enregistrement par geste. */
const DELAI_ENREGISTREMENT = 600;
/** Les touches de déplacement : sens horizontal et vertical.
 *  @type {Record<string, number[]>} */
const DEPLACEMENTS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Une taille ramenée entre les bornes du faisceau. @param {number} valeur @returns {number} */
const bornerTaille = valeur => Math.max(TAILLE_MINIMUM, Math.min(TAILLE_MAXIMUM, Math.round(valeur)));

/** Le projecteur : allumer, eteindre, basculer (touche P), et ses gestes. */
const Projecteur = {
  /** Vrai quand le projecteur est allumé. */
  allume: false,
  /** Vrai quand le faisceau est fixé : il ne suit plus la souris, les clics passent dessous. */
  fixe: false,
  /** « rond » ou « rectangle ». */
  forme: REGLAGES_DE_DEPART.forme,
  /** La taille du faisceau en pixels (égales pour le rond). */
  largeur: REGLAGES_DE_DEPART.largeur,
  hauteur: REGLAGES_DE_DEPART.hauteur,
  /** « leger », « moyen » ou « noir ». */
  obscurite: REGLAGES_DE_DEPART.obscurite,
  /** Le centre du faisceau, en pixels depuis le coin haut gauche de l'écran. */
  centreX: 0,
  centreY: 0,
  /** La dernière position connue de la souris (le faisceau s'y allume), null avant le premier mouvement. */
  sourisX: /** @type {number | null} */ (null),
  sourisY: /** @type {number | null} */ (null),
  /** Les éléments du projecteur, fabriqués au premier allumage (creer). */
  elements: /** @type {ElementsDuProjecteur | null} */ (null),
  /** Le minuteur de l'enregistrement en attente (garderReglages). */
  attenteEnregistrement: 0,

  /** Branche l'icône de la barre de menus, le suivi de la souris, de l'écran affiché, et les touches du projecteur allumé. */
  init() {
    const bouton = document.querySelector("#chipProjecteur");
    if (bouton) bouton.onclick = () => this.basculer();
    Crochets.sur("projecteur:demande", auCentre => this.basculer(auCentre));
    Crochets.sur("presentation:change", () => this.suivreLEcran());
    document.addEventListener("fullscreenchange", () => this.suivreLEcran());
    document.addEventListener("pointermove", evenement => this.sourisBouge(evenement));
    /* phase de capture : projecteur allumé, ses touches (Échap, F, flèches) passent avant celles de l'écran */
    document.addEventListener("keydown", evenement => this.toucheAppuyee(evenement), true);
  },

  /** Allume ou éteint (touche P, lampe torche). @param {boolean} [auCentre] allumé au doigt : au centre de l'écran */
  basculer(auCentre = false) {
    if (this.allume) this.eteindre();
    else this.allumer(auCentre);
  },

  /** Allume le projecteur là où se trouve la souris, ou au centre de l'écran. @param {boolean} auCentre */
  allumer(auCentre = false) {
    if (!this.elements) this.creer();
    this.suivreLEcran();
    Object.assign(this, this.reglagesGardes());
    const { sourisX, sourisY } = this,
      sansSouris = auCentre || sourisX === null || sourisY === null;
    this.placer(sansSouris ? innerWidth / 2 : sourisX, sansSouris ? innerHeight / 2 : sourisY);
    this.allume = true;
    const elements = /** @type {ElementsDuProjecteur} */ (this.elements);
    elements.voile.hidden = elements.capsule.hidden = false;
    this.marquerEtat();
    this.animerOuverture();
  },

  /** Éteint, et remet le faisceau en mode « suivre la souris » pour la prochaine fois. */
  eteindre() {
    if (!this.allume) return;
    this.allume = false;
    const elements = /** @type {ElementsDuProjecteur} */ (this.elements);
    elements.voile.hidden = elements.capsule.hidden = true;
    if (this.fixe) this.basculerFixe();
    this.marquerEtat();
  },

  /** Pose le voile et la capsule dans ce qui est affiché : la présentation d'un PDF, sinon la page. */
  suivreLEcran() {
    if (!this.elements) return;
    const { voile, capsule } = this.elements,
      hote = Presentation.hote();
    if (voile.parentNode !== hote) hote.append(voile, capsule);
  },

  /** Passe de « suivre la souris » à « fixé », ou l'inverse. */
  basculerFixe() {
    this.fixe = !this.fixe;
    const elements = /** @type {ElementsDuProjecteur} */ (this.elements);
    elements.voile.classList.toggle("voileFixe", this.fixe);
    const bouton = /** @type {HTMLElement} */ (elements.fixer);
    bouton.setAttribute("aria-pressed", String(this.fixe));
    /** @type {HTMLSpanElement} */ (bouton.querySelector("span")).textContent = this.fixe ? "Suivre" : "Fixer";
    bouton.title = this.fixe ? "Le faisceau suit de nouveau la souris (touche F)" : "Fixer le faisceau ici (touche F)";
  },

  /** Change de forme : le rectangle part de la taille du rond, plus large (une ligne de texte, une image). @param {string} forme */
  changerForme(forme) {
    if (!FORMES_DU_FAISCEAU.some(([identifiant]) => identifiant === forme) || forme === this.forme) return;
    this.forme = forme;
    if (forme === "rectangle") this.largeur = bornerTaille(this.hauteur * 1.6);
    else this.largeur = this.hauteur = Math.min(this.largeur, this.hauteur);
    this.dessiner();
    this.marquerEtat();
    this.garderReglages();
  },

  /** Change l'obscurité autour du faisceau. @param {string} obscurite « leger », « moyen » ou « noir » */
  changerObscurite(obscurite) {
    if (!OBSCURITES.some(([identifiant]) => identifiant === obscurite)) return;
    this.obscurite = obscurite;
    this.marquerEtat();
    this.garderReglages();
  },

  /** Grandit (part positive) ou rétrécit (part négative) en gardant les proportions. @param {number} part */
  agrandir(part) {
    this.largeur = bornerTaille(this.largeur * (1 + part));
    this.hauteur = this.forme === "rond" ? this.largeur : bornerTaille(this.hauteur * (1 + part));
    this.dessiner();
    this.garderReglages();
  },

  /** Pose le centre du faisceau et le redessine. @param {number} centreX @param {number} centreY */
  placer(centreX, centreY) {
    this.centreX = centreX;
    this.centreY = centreY;
    this.dessiner();
  },

  /** Écrit la position, la taille et la forme dans le style du faisceau. */
  dessiner() {
    if (!this.elements) return;
    const faisceau = this.elements.faisceau;
    faisceau.classList.toggle("rectangle", this.forme === "rectangle");
    faisceau.style.width = `${this.largeur}px`;
    faisceau.style.height = `${this.hauteur}px`;
    faisceau.style.translate = `${this.centreX - this.largeur / 2}px ${this.centreY - this.hauteur / 2}px`;
  },

  /** Les réglages gardés dans les préférences, vérifiés un à un (un fichier modifié à la main ne casse rien). */
  reglagesGardes() {
    const gardes = /** @type {Partial<PreferencesDuProjecteur>} */ (Prefs.lire()?.projecteur || {});
    const forme = FORMES_DU_FAISCEAU.some(([identifiant]) => identifiant === gardes.forme)
      ? gardes.forme
      : REGLAGES_DE_DEPART.forme;
    /** La valeur gardée, bornée ; la taille de départ si ce n'est pas un nombre. @param {number | undefined} valeur */
    const taille = valeur =>
      Number.isFinite(valeur) ? bornerTaille(/** @type {number} */ (valeur)) : REGLAGES_DE_DEPART.largeur;
    const largeur = taille(gardes.largeur);
    const obscurite = OBSCURITES.some(([identifiant]) => identifiant === gardes.obscurite)
      ? gardes.obscurite
      : REGLAGES_DE_DEPART.obscurite;
    return { forme, largeur, hauteur: forme === "rond" ? largeur : taille(gardes.hauteur), obscurite };
  },

  /** Enregistre forme, taille et obscurité, un peu après le dernier changement (une molette tourne vite). */
  garderReglages() {
    clearTimeout(this.attenteEnregistrement);
    this.attenteEnregistrement = setTimeout(() => {
      const { forme, largeur, hauteur, obscurite } = this;
      Prefs.ecrire({ projecteur: { forme, largeur, hauteur, obscurite } });
    }, DELAI_ENREGISTREMENT);
  },

  /** Montre l'état dans chaque lampe torche (barre, capsule du mode TBI, dock) et dans la capsule des commandes (choix
   *  allumés, obscurité du voile). La page porte « projecteurAllume » : le dock des tableaux le lit quand il se redessine. */
  marquerEtat() {
    document.body.classList.toggle("projecteurAllume", this.allume);
    document.querySelectorAll(".boutonDuProjecteur").forEach(bouton => {
      bouton.classList.toggle("on", this.allume);
      bouton.setAttribute("aria-pressed", String(this.allume));
    });
    if (!this.elements) return;
    const { capsule } = this.elements;
    // allume le choix d'un groupe de la capsule qui correspond à la valeur, éteint les autres
    /**
     * @param {string} groupe
     * @param {string} valeur
     */
    const marquer = (groupe, valeur) =>
      capsule.querySelectorAll(`#${groupe} [data-valeur]`).forEach(choix => {
        choix.classList.toggle("on", choix.dataset.valeur === valeur);
        choix.setAttribute("aria-pressed", String(choix.dataset.valeur === valeur));
      });
    marquer("pjForme", this.forme);
    marquer("pjObscurite", this.obscurite);
    const opacite = /** @type {(string | number)[]} */ (
      OBSCURITES.find(([identifiant]) => identifiant === this.obscurite)
    )[2];
    this.elements.faisceau.style.setProperty("--pjObscurite", String(opacite));
  },

  /** À l'allumage, la lumière s'ouvre depuis un point (sauf si les mouvements sont réduits). */
  animerOuverture() {
    const { faisceau } = /** @type {ElementsDuProjecteur} */ (this.elements);
    faisceau.classList.remove("allumage");
    if (Mouv.reduit()) return;
    void faisceau.offsetWidth; // relance l'animation même si on rallume aussitôt
    faisceau.classList.add("allumage");
  },

  /* ---------- fabrication et gestes ---------- */
  /** Fabrique le voile, le faisceau, sa poignée et la capsule, une seule fois (au premier allumage). */
  creer() {
    const voile = el("div", { class: "projecteurVoile", id: "projecteurVoileCalque", hidden: "" });
    const faisceau = el("div", { class: "projecteurFaisceau", id: "pjFaisceau" });
    const poignee = el("span", { class: "projecteurPoignee", title: "Tirer pour changer la taille" });
    faisceau.append(poignee);
    voile.append(faisceau);
    const capsule = this.creerCapsule();
    this.elements = { voile, faisceau, poignee, capsule, fixer: capsule.querySelector("#projecteurFixer") };
    this.brancherVoile();
    /* pendant une présentation, un clic ou la molette sur le projecteur ne tourne pas la page */
    for (const type of ["click", "contextmenu", "wheel"])
      for (const element of [voile, capsule])
        element.addEventListener(type, evenement => {
          if (Presentation.actif) evenement.stopPropagation();
        });
  },

  /** La capsule des commandes : forme, plus petit, plus grand, obscurité, fixer, éteindre. */
  creerCapsule() {
    /**
     * @param {string} identifiant
     * @param {string} nom
     * @param {ReadonlyArray<ReadonlyArray<string | number>>} valeurs
     */
    const choix = (identifiant, nom, valeurs) =>
      html`<div class="segmentsDeBoutons" id="${identifiant}" role="group" aria-label="${nom}">${valeurs.map(
        ([valeur, texte]) => html`<button type="button" data-valeur="${valeur}">${texte}</button>`
      )}</div>`;
    const capsule = el(
      "nav",
      { class: "capsule projecteurCapsule", id: "pjCapsule", "aria-label": "Projecteur", hidden: "" },
      html`${[
        choix("pjForme", "Forme du faisceau", FORMES_DU_FAISCEAU),
        html`<button type="button" class="boutonPictogramme" id="projecteurMoins" title="Plus petit (touche moins)">${svg("moins")}</button>`,
        html`<button type="button" class="boutonPictogramme" id="projecteurBoutonPlusGrand" title="Plus grand (touche plus)">${svg("ajouter")}</button>`,
        choix("pjObscurite", "Obscurité autour", OBSCURITES),
        html`<button type="button" class="btn" id="projecteurFixer" aria-pressed="false" title="Fixer le faisceau ici (touche F)">${svg("epingle")}<span>Fixer</span></button>`,
        html`<button type="button" class="boutonPictogramme fermer" id="projecteurBoutonEteindre" title="Éteindre (Échap)" aria-label="Éteindre le projecteur">${svg("fermer")}</button>`,
      ]}`
    );
    this.brancherCapsule(capsule);
    return capsule;
  },

  /** Les clics de la capsule. @param {HTMLElement} capsule */
  brancherCapsule(capsule) {
    /**
     * @param {string} identifiant
     * @param {(evenement: Event) => void} geste
     */
    const surClic = (identifiant, geste) =>
      /** @type {HTMLElement} */ (capsule.querySelector("#" + identifiant)).addEventListener("click", geste);
    // un clic sur un des choix d'un groupe (forme, obscurité) donne sa valeur au geste
    /**
     * @param {string} identifiant
     * @param {(valeur: string) => void} geste
     */
    const surChoix = (identifiant, geste) =>
      surClic(identifiant, evenement => {
        const choix = /** @type {Element} */ (evenement.target).closest("[data-valeur]");
        if (choix) geste(/** @type {string} */ (choix.getAttribute("data-valeur")));
      });
    surChoix("pjForme", forme => this.changerForme(forme));
    surChoix("pjObscurite", obscurite => this.changerObscurite(obscurite));
    surClic("projecteurMoins", () => this.agrandir(-PAS_DE_TAILLE));
    surClic("projecteurBoutonPlusGrand", () => this.agrandir(PAS_DE_TAILLE));
    surClic("projecteurFixer", () => this.basculerFixe());
    surClic("projecteurBoutonEteindre", () => this.eteindre());
  },

  /** Le voile attrape le clic qui fixe et la molette ; fixé, on tire le faisceau par son bord ou par sa poignée. */
  brancherVoile() {
    const { voile, faisceau, poignee } = /** @type {ElementsDuProjecteur} */ (this.elements);
    voile.addEventListener("click", evenement => {
      if (this.fixe) return;
      /* au doigt, rien n'a suivi avant l'appui : le faisceau vient là où l'on touche */
      const auDoigt = /** @type {PointerEvent} */ (evenement).pointerType === "touch";
      if (auDoigt) this.placer(evenement.clientX, evenement.clientY);
      this.basculerFixe();
    });
    voile.addEventListener("wheel", evenement => this.molette(evenement), { passive: false });
    faisceau.addEventListener("pointerdown", evenement => this.commencerGlisser(evenement, "deplacer"));
    poignee.addEventListener("pointerdown", evenement => this.commencerGlisser(evenement, "taille"));
  },

  /** La souris bouge : on retient où elle est, et le faisceau la suit tant qu'il n'est pas fixé. @param {PointerEvent} evenement */
  sourisBouge(evenement) {
    this.sourisX = evenement.clientX;
    this.sourisY = evenement.clientY;
    if (this.allume && !this.fixe) this.placer(this.sourisX, this.sourisY);
  },

  /** La molette change la taille (et ne fait pas défiler la page dessous). @param {WheelEvent} evenement */
  molette(evenement) {
    evenement.preventDefault();
    this.agrandir(evenement.deltaY < 0 ? PAS_DE_TAILLE : -PAS_DE_TAILLE);
  },

  /** Commence un glissement (« deplacer » par le bord, « taille » par la poignée), suivi jusqu'au lâcher.
   *  @param {PointerEvent} evenement @param {string} geste */
  commencerGlisser(evenement, geste) {
    if (!this.fixe) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    const depart = { x: evenement.clientX, y: evenement.clientY, centreX: this.centreX, centreY: this.centreY };
    const tailleDepart = { largeur: this.largeur, hauteur: this.hauteur };
    // pendant le geste : déplacer le centre, ou changer la taille
    /** @param {PointerEvent} mouvement */
    const suivre = mouvement => {
      const ecartX = mouvement.clientX - depart.x,
        ecartY = mouvement.clientY - depart.y;
      if (geste === "deplacer") this.placer(depart.centreX + ecartX, depart.centreY + ecartY);
      else this.changerTailleALaMain(tailleDepart, ecartX, ecartY);
    };
    // au lâcher : ne plus suivre le pointeur, garder la nouvelle taille
    const lacher = () => {
      removeEventListener("pointermove", suivre);
      removeEventListener("pointerup", lacher);
      if (geste === "taille") this.garderReglages();
    };
    addEventListener("pointermove", suivre);
    addEventListener("pointerup", lacher);
  },

  /** La poignée tirée : le faisceau grandit autour de son centre (deux fois l'écart, puisque les deux bords bougent).
   *  @param {{ largeur: number, hauteur: number }} tailleDepart
   *  @param {number} ecartX
   *  @param {number} ecartY */
  changerTailleALaMain(tailleDepart, ecartX, ecartY) {
    if (this.forme === "rond") {
      this.largeur = this.hauteur = bornerTaille(tailleDepart.largeur + 2 * Math.max(ecartX, ecartY));
    } else {
      this.largeur = bornerTaille(tailleDepart.largeur + 2 * ecartX);
      this.hauteur = bornerTaille(tailleDepart.hauteur + 2 * ecartY);
    }
    this.dessiner();
  },

  /** Les touches du projecteur allumé ; un champ de saisie garde ses touches. @param {KeyboardEvent} evenement */
  toucheAppuyee(evenement) {
    if (!this.allume || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;
    if (
      /** @type {EventTarget} */ (evenement.target).closest?.(
        "input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable]"
      )
    )
      return;
    const geste = this.gesteDeLaTouche(evenement.key);
    if (!geste) return;
    evenement.preventDefault();
    evenement.stopImmediatePropagation();
    geste();
  },

  /** Le geste d'une touche quand le projecteur est allumé, ou null. @param {string} touche @returns {(() => void) | null} */
  gesteDeLaTouche(touche) {
    if (touche === "Escape") return () => this.eteindre();
    if (touche === "f" || touche === "F") return () => this.basculerFixe();
    if (touche === "+" || touche === "=") return () => this.agrandir(PAS_DE_TAILLE);
    if (touche === "-" || touche === "−") return () => this.agrandir(-PAS_DE_TAILLE);
    const sens = DEPLACEMENTS[touche];
    if (!sens) return null;
    return () => this.placer(this.centreX + sens[0] * PAS_DE_DEPLACEMENT, this.centreY + sens[1] * PAS_DE_DEPLACEMENT);
  },
};

/* La tuile de la boîte à outils et d'Explorer : la même lampe torche que dans la barre, et son faisceau. */
declarerIconesIllustrees({
  projecteur: {
    dessin: dessinTourne(
      -45,
      32,
      32,
      aplatSansTrait("M42 21 62 9.5v45L42 43Z", CRAYONS.miel) +
        rectangleCerne(3, 25.5, 29, 13, 3.5, CRAYONS.corail) +
        formeCernee("M32 25.5 42 19.5v25l-10-6Z", CRAYONS.ciel) +
        rectangleCerne(14, 29.5, 9, 5, 2.5, PAPIER_DES_ICONES)
    ),
  },
});

declarerOutils({
  id: "projecteur",
  rang: 180, // le dernier : il sert sur tous les écrans, pas seulement en maths
  nom: "Projecteur",
  icone: "projecteur",
  desc: "Éclairer une partie de l'écran, assombrir le reste (touche P)",
  ouvrir: () => Projecteur.allumer(true),
});

export { Projecteur };

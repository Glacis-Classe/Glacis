/* Tableaux, annuler, rétablir, tout supprimer : sur chaque tableau, en haut à
   droite, ↶ (annuler), ↷ (rétablir) et la corbeille rouge qui supprime tout, sans confirmation (↶ remet tout).
   Ces trois boutons remplacent les « Tout effacer », « Tout retirer », « Vider », « ↺ 0 », « ↺ Effacer », « ✕ Flèches »,
   les ↶ et corbeille du dock des Lignages et ceux de la palette de dessin.
   · Un état par tableau : ce qu'il garde dans les réglages (prefs.tableau.blanc, lignes et lignesEl, maths, ops, lecture),
     plus ce qu'il garde en mémoire (cases des opérations posées) et le dessin de son calque (image PNG, prise à la fin de
     chaque trait). L'encre du mode TBI (tableaux/encre-tableaux.js) est rangée dans ces réglages : elle suit d'elle-même.
   · Après chaque geste (relâcher la souris, une touche, une saisie, un réglage enregistré), l'état est relu un peu plus
     tard, ou dès que le geste suivant commence (appuyer sur la souris, une touche hors d'une zone de saisie) ; s'il a
     changé, l'état d'avant rejoint la pile « avant » (40 au plus) et la pile « après » se vide. Ainsi tout changement
     s'annule, quel que soit le module qui l'a fait : un clic = un pas, une frappe continue dans une case = un pas.
   · Dans le tableau Lecture, le texte choisi sur un document (lecture-historique.js) fait partie de l'état : ↶ et la corbeille
     l'enlèvent, et la fiche se recolorie sur place au lieu d'être redessinée.
   · Les réglages d'outil (couleur et forme des outils, zoom, retours d'outil) ne font pas partie de l'état : ↶ ne les
     défait pas et ne les remet pas.
   · Un changement venu sans geste depuis le dernier pas (rangement des éléments au premier affichage) rejoint l'état
     courant sans faire de pas : ↶ revient alors avant le geste qui l'a amené.
   · La Géométrie garde sa propre pile (Geometrie.historique) : les boutons s'en servent.
   · Ctrl+Z annule, Ctrl+Y (ou Ctrl+Maj+Z) rétablit, hors d'une zone de saisie et d'une fenêtre.
   La pile vit le temps de la session ; changer de tableau ne la perd pas.
   Couche : fonctions (tableaux/).
   Données : rien d'écrit à lui : il rétablit les réglages du tableau (prefs.tableau, par Tableau.regler) ; la pile reste en mémoire.
   Accroches : écoute « tableau:rendu » ; Ctrl+Z et Ctrl+Y au clavier de la page. */
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";
import { EncreTab } from "./encre-tableaux.js";
import { Geometrie } from "./geometrie.js";
import { HISTORIQUE_DE_LECTURE } from "./lecture-historique.js";
import { Manip } from "./manipulation.js";
import { OpsTab } from "./operations.js";
import { Tableau } from "./tableaux.js";

/** Un état gardé d'un tableau : ses réglages en texte, et l'image de son dessin (undefined tant qu'on n'a pas dessiné).
 *  @typedef {{etatEnTexte: string | null, image?: string | null}} EtatDePile */
/** La pile d'un tableau : états d'avant, états d'après, état courant, instant du dernier pas.
 *  @typedef {{avant: EtatDePile[], apres: EtatDePile[], courant: EtatDePile, depuis: number}} PileDeTableau */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** Ce qu'un tableau garde (lire), comment le remettre et comment le vider ; remettre et vider rendent vrai quand le tableau
 *  s'est déjà redessiné.
 *  @template Instantane @typedef {{lire: (etat: ReglagesDuTableau) => Instantane,
 *    remettre: (ancien: Instantane) => boolean | void, vider: () => boolean | void}} DefinitionDHistorique */
/** Une opération posée gardée : son étape et ses cases remplies.
 *  @typedef {{k: number, saisies: [string, string][], verifications: [string, string][]}} OperationGardee */
/** Les définitions, une par tableau annulable.
 *  @typedef {{blanc: DefinitionDHistorique<ReglagesDuTableau["blanc"]>,
 *    lignes: DefinitionDHistorique<{lignes: ReglagesDuTableau["lignes"], e: ReglagesDuTableau["lignesEl"]}>,
 *    maths: DefinitionDHistorique<ReglagesDuTableau["maths"]>,
 *    ops: DefinitionDHistorique<{operations: ReglagesDuTableau["ops"], e: (OperationGardee | undefined)[]}>,
 *    lecture: DefinitionDHistorique<import("./lecture-historique.js").LectureGardee>}} DefinitionsDHistorique */
/**
 * Ce que porte l'historique des tableaux.
 * @typedef {object} MembresDeHistoTab
 * @property {Object<string, PileDeTableau>} piles
 * @property {number} MAX
 * @property {Map<string, ReturnType<typeof setTimeout>>} attente
 * @property {Object<string, boolean>} dessinChange
 * @property {(type: string) => void} marquerDessin
 * @property {boolean} enCours
 * @property {number} geste
 * @property {DefinitionsDHistorique} DEF
 * @property {(OperationGardee | undefined)[] | null} [_ops] les opérations posées, remises après le rendu
 * @property {ReturnType<typeof setTimeout>} [_recal]
 * @property {() => string} type
 * @property {(type: string) => boolean} geo
 * @property {(type: string) => string | null} cle
 * @property {(type: string) => HTMLCanvasElement | null} calque
 * @property {(type: string) => string | null} image
 * @property {(type: string) => PileDeTableau} pile
 * @property {(type?: string) => void} signaler
 * @property {(type?: string, force?: boolean) => void} verifier
 * @property {() => void} clore
 * @property {(type: string) => void} avantTrait
 * @property {(type: string) => void} apresTrait
 * @property {(type?: string) => void} recaler
 * @property {(sens: number, type?: string) => boolean} peut
 * @property {(sens: number) => void} aller
 * @property {(type: keyof DefinitionsDHistorique, e: EtatDePile) => void} remettre
 * @property {() => void} vider
 * @property {() => string} barreHtml
 * @property {(conteneur: ElementDePage) => void} brancher
 * @property {() => void} maj
 */
/* réglages d'outil, hors de l'état annulable (ils restent tels quels quand ↶ remet un état) */
/** @type {Object<string, string[]>} */
const HISTO_REGLAGES = {
  blanc: ["styleFleche"],
  lignes: ["coulOutils", "remplirPar"],
  maths: ["retourOutils", "paquetForme", "selForme", "zoom", "pinceau", "garderCouleurs", "nombreActif"],
};
/** Copie les réglages d'un tableau sans ceux qui ne s'annulent pas (ils gardent leur valeur).
 *  @template {object} Reglages @param {Reglages | undefined} reglages @param {string} type @returns {Reglages} */
const histoSans = (reglages, type) => {
  const copie = /** @type {Record<string, unknown>} */ ({ ...(reglages || {}) });
  for (const k of HISTO_REGLAGES[type] || []) delete copie[k];
  return /** @type {Reglages} */ (/** @type {unknown} */ (copie));
};
/** Les réglages d'outil qui restent tels quels. @param {object | undefined} reglages @param {string} type */
const histoGarde = (reglages, type) =>
  Object.fromEntries(
    (HISTO_REGLAGES[type] || [])
      .filter(cle => /** @type {Record<string, unknown> | undefined} */ (reglages)?.[cle] !== undefined)
      .map(cle => [cle, /** @type {Record<string, unknown>} */ (reglages)[cle]])
  );
/**
 * Annuler, rétablir et tout supprimer, sur chaque tableau : une pile d'états par tableau, le temps de la session.
 * @type {MembresDeHistoTab & ThisType<MembresDeHistoTab>}
 */
const HistoTab = {
  piles: {},
  MAX: 40,
  attente: new Map(),
  dessinChange: {},
  /** Le dessin du tableau de ce type a changé (tableaux/tableaux.js, restauration d'une séance). @param {string} type */
  marquerDessin(type) {
    this.dessinChange[type] = true;
  },
  enCours: false,
  geste: 0,
  /* ce que chaque tableau garde, et comment le remettre (tous les tableaux se redessinent ensuite) */
  DEF: {
    blanc: {
      lire: etat => histoSans(etat.blanc, "blanc"),
      /** Remet l'état gardé de l'écran blanc (ses éléments). */
      remettre: ancien => {
        Tableau.viderSelectionBlanc();
        Tableau.choisirOutilBlanc(null);
        Tableau.regler(etat => {
          etat.blanc = /** @type {ReglagesDuTableau["blanc"]} */ ({ ...ancien, ...histoGarde(etat.blanc, "blanc") });
        });
      },
      /** Efface tout l'écran blanc. */
      vider: () => {
        Tableau.viderSelectionBlanc();
        Tableau.regler(etat => {
          etat.blanc = { ...(etat.blanc || {}), elements: [] };
        });
      },
    },
    lignes: {
      lire: etat => ({ lignes: histoSans(etat.lignes, "lignes"), e: etat.lignesEl || { elements: [] } }),
      /** Remet l'état gardé des lignes d'écriture. */
      remettre: ancien =>
        Tableau.regler(etat => {
          etat.lignes = { ...ancien.lignes, ...histoGarde(etat.lignes, "lignes") };
          etat.lignesEl = ancien.e;
        }),
      /** Efface les lignes d'écriture. */
      vider: () =>
        Tableau.regler(etat => {
          etat.lignes = {
            ...etat.lignes,
            modele: { ...(etat.lignes.modele || {}), lignes: {}, marge: {}, pas: null },
            couleursL: {},
            remplis: {},
            marques: [],
            effacements: {},
          };
          etat.lignesEl = { elements: [] };
        }),
    },
    maths: {
      lire: etat => histoSans(etat.maths, "maths"),
      /** Remet l'état gardé des mathématiques. */
      remettre: ancien => {
        Manip.viderSelection();
        Manip.oublierLeDecoupage();
        Tableau.regler(etat => {
          etat.maths = { ...ancien, ...histoGarde(etat.maths, "maths") };
        });
      },
      /** Efface les mathématiques : chaque nombre revient à zéro. */
      vider: () => {
        Manip.viderSelection();
        Tableau.poserNombres(Tableau.nombres().map(() => 0));
        /** @type {NodeListOf<HTMLInputElement>} */ (
          document.querySelectorAll("#surfaceDuTableau .ligneNumeration:not(.tableauNumerationNombre) input")
        ).forEach(i => (i.value = ""));
      },
    },
    ops: {
      /** Lit l'état des opérations posées (réglages et saisies de chaque opération). */
      lire: etat => ({
        operations: etat.ops || /** @type {ReglagesDuTableau["ops"]} */ ({}),
        e: OpsTab.etats.map(
          operation =>
            operation && { k: operation.k, saisies: [...operation.saisies], verifications: [...operation.verif] }
        ),
      }),
      /** Remet l'état gardé des opérations posées. */
      remettre: ancien => {
        Tableau.regler(etat => {
          etat.ops = ancien.operations;
        });
        HistoTab._ops = ancien.e;
      },
      /** Efface les opérations posées. */
      vider: () => {
        OpsTab.etats.forEach(operation => {
          if (operation) {
            operation.k = 0;
            operation.saisies = new Map();
            operation.verif = new Map();
          }
        });
      },
    },
    lecture: HISTORIQUE_DE_LECTURE,
  },
  type() {
    return Tableau.prefs().type;
  },
  geo(type) {
    return type === "geometrie";
  },
  /* l'état d'un tableau : texte (pour comparer) et image du dessin (gardée telle quelle d'un état à l'autre tant qu'on ne dessine pas) */
  cle(type) {
    const definition = this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)];
    if (!definition) return null;
    try {
      return JSON.stringify(definition.lire(Tableau.prefs()));
    } catch {
      return null;
    }
  },
  calque(type) {
    const calque = Tableau.calques[type];
    return calque?.width ? calque : null;
  },
  image(type) {
    const calque = this.calque(type);
    return calque ? calque.toDataURL("image/png") : null;
  },
  /** Rend la pile d'annulations de l'écran, la crée si besoin. */
  pile(type) {
    return (this.piles[type] ||= {
      avant: [],
      apres: [],
      courant: { etatEnTexte: this.cle(type), image: undefined },
      depuis: performance.now(),
    });
  },
  /** Un geste vient d'avoir lieu : relire l'état un peu plus tard (une frappe rapide ne fait qu'un pas). */
  signaler(type = HistoTab.type()) {
    if (this.enCours || !this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)] || vue !== "tab") return;
    clearTimeout(this.attente.get(type));
    this.attente.set(
      type,
      setTimeout(() => this.verifier(type), 350)
    );
  },
  /** L'état a-t-il changé ? L'état d'avant rejoint la pile « avant » (sans geste depuis le dernier pas : pas de nouveau pas). */
  verifier(type = HistoTab.type(), force = false) {
    clearTimeout(this.attente.get(type));
    this.attente.delete(type);
    if (this.enCours || !this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)]) return;
    const pile = this.pile(type),
      cle = this.cle(type),
      dessin = !!this.dessinChange[type];
    if (cle === pile.courant.etatEnTexte && !dessin) {
      this.maj();
      return;
    }
    this.dessinChange[type] = false;
    const courant = { etatEnTexte: cle, image: dessin ? this.image(type) : pile.courant.image };
    if (!force && this.geste <= pile.depuis) {
      pile.courant = courant;
      this.maj();
      return;
    }
    pile.avant.push(pile.courant);
    if (pile.avant.length > this.MAX) pile.avant.shift();
    pile.apres = [];
    pile.courant = courant;
    pile.depuis = performance.now();
    this.maj();
  },
  /* un nouveau geste commence : ce que le précédent a changé devient un pas */
  clore() {
    for (const type of [...this.attente.keys()]) this.verifier(type);
  },
  /* un trait commence sur le calque : l'image d'avant (gardée une fois) ; il finit : le dessin a changé */
  avantTrait(type) {
    const pile = this.pile(type);
    if (pile.courant.image !== undefined) return;
    const image = this.image(type);
    pile.courant.image = image;
    for (const entree of [...pile.avant, ...pile.apres]) if (entree.image === undefined) entree.image = image;
  },
  apresTrait(type) {
    this.dessinChange[type] = true;
    this.signaler(type);
  },
  /** Après le rendu d'un tableau : ce qu'il a écrit en se dessinant (rangement des éléments…) n'est pas un geste. */
  recaler(type = HistoTab.type()) {
    if (!this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)]) return;
    const pile = this.pile(type);
    clearTimeout(this._recal);
    this._recal = setTimeout(() => {
      if (!this.attente.has(type) && !this.enCours) {
        const cle = this.cle(type);
        if (cle !== null) pile.courant.etatEnTexte = cle;
      }
      this.maj();
    }, 120);
  },
  /** Dit s'il y a un pas à annuler (sens -1) ou à rétablir (sens 1). */
  peut(sens, type = HistoTab.type()) {
    if (this.geo(type)) return sens < 0 ? Geometrie.annules.length > 0 : Geometrie.retablis.length > 0;
    const pile = this.piles[type];
    return !!pile && (sens < 0 ? pile.avant.length : pile.apres.length) > 0;
  },
  /* ↶ (sens −1) ou ↷ (sens +1) */
  aller(sens) {
    const type = HistoTab.type();
    if (this.geo(type)) return Geometrie.historique(sens);
    if (!this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)]) return;
    this.verifier(type); // un geste pas encore noté passe d'abord
    const pile = this.pile(type),
      origine = sens < 0 ? pile.avant : pile.apres,
      vers = sens < 0 ? pile.apres : pile.avant;
    if (!origine.length) return;
    const e = /** @type {EtatDePile} */ (origine.pop());
    vers.push(pile.courant);
    this.remettre(/** @type {keyof DefinitionsDHistorique} */ (type), e);
    pile.courant = e;
    pile.depuis = performance.now();
    this.maj();
  },
  /** Remet un état gardé : réglages, puis dessin de l'encre. */
  remettre(type, e) {
    this.enCours = true;
    try {
      const dejaRedessine = this.DEF[type].remettre(JSON.parse(/** @type {string} */ (e.etatEnTexte)));
      if (e.image !== undefined) {
        const calque = this.calque(type);
        if (calque) {
          const contexte = /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d"));
          if (!e.image) contexte.clearRect(0, 0, calque.width, calque.height);
          else {
            const image = new Image();
            image.onload = () => {
              contexte.save();
              contexte.globalCompositeOperation = "source-over";
              contexte.clearRect(0, 0, calque.width, calque.height);
              contexte.drawImage(image, 0, 0, calque.width, calque.height);
              contexte.restore();
            };
            image.src = e.image;
          }
        }
      }
      if (!dejaRedessine) Tableau.rendre();
      /* opérations posées : leurs cases remplies reviennent après le rendu (qui repart de l'opération posée si elle a changé) */
      if (type === "ops" && this._ops) {
        this._ops.forEach((_op, i) => {
          if (!_op) return;
          const operation = OpsTab.etats[i];
          if (operation) {
            operation.k = _op.k;
            operation.saisies = new Map(_op.saisies);
            operation.verif = new Map(_op.verifications);
          }
        });
        this._ops = null;
        Tableau.fond(Tableau.prefs());
      }
    } finally {
      this.enCours = false;
    }
  },
  /* la corbeille : tout supprimer sur ce tableau, sans confirmation ; ↶ remet tout */
  vider() {
    const type = HistoTab.type();
    if (this.geo(type)) {
      const etatGeo = Geometrie.reglages();
      if (etatGeo.figures.length || etatGeo.encre?.length) {
        Geometrie.vider();
        Geometrie.changer(geometrie => {
          geometrie.figures = [];
          geometrie.encre = [];
        });
        Tableau.outils();
        EncreTab.poser();
      }
      return;
    }
    const definition = this.DEF[/** @type {keyof DefinitionsDHistorique} */ (type)];
    if (!definition) return;
    this.verifier(type);
    this.avantTrait(type);
    const dejaRedessine = definition.vider();
    EncreTab.vider(type);
    const calque = this.calque(type);
    if (calque) {
      /** @type {CanvasRenderingContext2D} */ (calque.getContext("2d")).clearRect(0, 0, calque.width, calque.height);
      this.dessinChange[type] = true;
    }
    if (type !== "maths" && !dejaRedessine) Tableau.fond(Tableau.prefs());
    Tableau.outils();
    EncreTab.poser();
    this.verifier(type, true);
  },
  /** Le HTML des boutons annuler, rétablir et tout supprimer. */
  barreHtml() {
    /** @param {string} id @param {string} icone @param {string} titre @param {string} [cls] */
    const boutonHisto = (id, icone, titre, cls = "") =>
      html`<button class="btn boutonHistoriqueDuTableau${cls}" id="${id}" type="button" title="${titre}" aria-label="${titre}">${svg(icone)}</button>`;
    return html`<span class="historiqueDuTableau" role="group" aria-label="Annuler, rétablir, tout \
supprimer">${boutonHisto("tbAnnuler", "annuler", "Annuler (Ctrl+Z)")}${boutonHisto("tbRetablir", "retablir", "Rétablir (Ctrl+Y)")}\
${boutonHisto("tbVider", "corbeille", "Tout supprimer sur ce tableau (↶ remet tout)", " tbVider")}</span>`;
  },
  /** Branche les boutons annuler, rétablir et tout supprimer. */
  brancher(conteneur) {
    elementExige("#tbAnnuler", conteneur).onclick = () => this.aller(-1);
    elementExige("#tbRetablir", conteneur).onclick = () => this.aller(1);
    elementExige("#tbVider", conteneur).onclick = () => this.vider();
    this.maj();
  },
  /** Grise les boutons quand il n'y a rien à annuler ou à rétablir. */
  maj() {
    const boutonAnnuler = $("#tbAnnuler"),
      boutonRetablir = $("#tbRetablir");
    if (boutonAnnuler) boutonAnnuler.disabled = !this.peut(-1);
    if (boutonRetablir) boutonRetablir.disabled = !this.peut(1);
  },
};
/* les gestes sur les tableaux : relâcher la souris, une touche, une saisie (une fenêtre validée compte comme geste) */
for (const nom of ["pointerup", "keyup", "input", "change"])
  document.addEventListener(
    nom,
    evenement => {
      if (vue !== "tab") return;
      HistoTab.geste = performance.now();
      if (
        /** @type {Element} */ (evenement.target).closest?.(
          "#historiqueAnnulerRetablir, .historiqueDuTableau, .fondDeDialogue"
        )
      )
        return;
      HistoTab.signaler();
    },
    true
  );
/* le début d'un geste (appuyer sur la souris, une touche hors d'une zone de saisie) clôt le pas du geste précédent */
document.addEventListener(
  "pointerdown",
  evenement => {
    if (
      vue === "tab" &&
      HistoTab.attente.size &&
      !(/** @type {Element} */ (evenement.target).closest?.(".historiqueDuTableau, .fondDeDialogue"))
    )
      HistoTab.clore();
  },
  true
);
document.addEventListener(
  "keydown",
  evenement => {
    if (
      vue !== "tab" ||
      !HistoTab.attente.size ||
      evenement.ctrlKey ||
      evenement.metaKey ||
      ["Shift", "Control", "Alt", "Meta"].includes(evenement.key)
    )
      return;
    if (
      !(
        /** @type {Element} */ (evenement.target).closest?.(
          "input,textarea,select,[contenteditable]:not([contenteditable=false]),.fondDeDialogue"
        )
      )
    )
      HistoTab.clore();
  },
  true
);
/** Ctrl+Z : −1 (annuler) ; Ctrl+Maj+Z ou Ctrl+Y : +1 (rétablir) ; une autre touche : 0. @param {KeyboardEvent} evenement */
function sensDuRaccourci(evenement) {
  const k = evenement.key?.toLowerCase();
  if (k === "z") return evenement.shiftKey ? 1 : -1;
  if (k === "y") return 1;
  return 0;
}
/* Ctrl+Z annule, Ctrl+Y ou Ctrl+Maj+Z rétablit (hors d'une zone de saisie et d'une fenêtre) */
document.addEventListener("keydown", evenement => {
  if (vue !== "tab" || !(evenement.ctrlKey || evenement.metaKey) || evenement.altKey) return;
  const sens = sensDuRaccourci(evenement);
  if (!sens) return;
  if (
    /** @type {Element} */ (evenement.target).closest?.(
      "input,textarea,select,[contenteditable]:not([contenteditable=false])"
    ) ||
    document.querySelector(".fondDeDialogue")
  )
    return;
  evenement.preventDefault();
  HistoTab.aller(sens);
});
/* le tableau signale chaque réglage enregistré et chaque séance ouverte (Tableau.regler, Tableau.restaurer) */
Tableau.declarerHistorique(HistoTab);
Crochets.sur("tableau:rendu", () => {
  HistoTab.pile(HistoTab.type());
  HistoTab.recaler();
});
/* ↶ ne ramène pas un tableau d'avant l'effacement d'un élève : les piles repartent des tableaux tels qu'ils sont */
Crochets.sur("eleve:efface", () => {
  HistoTab.clore();
  HistoTab.piles = {};
  HistoTab.pile(HistoTab.type());
  HistoTab.maj();
});

export { HistoTab };

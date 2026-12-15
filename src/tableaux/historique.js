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
import { $, esc } from "../coeur/page.js";
import { svg } from "../coeur/icones.js";
import { vue } from "../coeur/vues.js";
import { Tableau } from "./tableaux.js";
import { Geometrie } from "./geometrie.js";
import { Manip } from "./manipulation.js";
import { EncreTab } from "./encre-tableaux.js";
import { OpsTab } from "./operations.js";

/* réglages d'outil, hors de l'état annulable (ils restent tels quels quand ↶ remet un état) */
const HISTO_REGLAGES = {
  blanc: ["styleFleche"],
  lignes: ["coulOutils", "remplirPar"],
  maths: ["retourOutils", "paquetForme", "selForme", "zoom", "pinceau", "garderCouleurs"],
};
/** Copie les réglages d'un tableau sans ceux qui ne s'annulent pas (ils gardent leur valeur). */
const histoSans = (reglages, type) => {
  const copie = { ...(reglages || {}) };
  for (const k of HISTO_REGLAGES[type] || []) delete copie[k];
  return copie;
};
const histoGarde = (reglages, type) =>
  Object.fromEntries(
    (HISTO_REGLAGES[type] || []).filter(cle => reglages?.[cle] !== undefined).map(cle => [cle, reglages[cle]])
  );
/** Annuler, rétablir et tout supprimer, sur chaque tableau : une pile d'états par tableau, le temps de la session. */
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
          etat.blanc = { ...ancien, ...histoGarde(etat.blanc, "blanc") };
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
        Tableau.regler(etat => {
          etat.maths = { ...ancien, ...histoGarde(etat.maths, "maths") };
        });
      },
      /** Efface les mathématiques. */
      vider: () => {
        Manip.viderSelection();
        Tableau.poserNombre(0);
        document
          .querySelectorAll("#tbFond .ligneNumeration:not(.tableauNumerationNombre) input")
          .forEach(i => (i.value = ""));
      },
    },
    ops: {
      /** Lit l'état des opérations posées (réglages et saisies de chaque opération). */
      lire: etat => ({
        operations: etat.ops || {},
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
    lecture: {
      lire: etat => etat.lecture || {},
      remettre: ancien =>
        Tableau.regler(etat => {
          etat.lecture = ancien;
        }),
      vider: () => {},
    },
  },
  type() {
    return Tableau.prefs().type;
  },
  geo(type) {
    return type === "geometrie";
  },
  /* l'état d'un tableau : texte (pour comparer) et image du dessin (gardée telle quelle d'un état à l'autre tant qu'on ne dessine pas) */
  cle(type) {
    const definition = this.DEF[type];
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
      courant: { etatEnTexte: this.cle(type), img: undefined },
      depuis: performance.now(),
    });
  },
  /* un geste vient d'avoir lieu : relire l'état un peu plus tard (une frappe rapide ne fait qu'un pas) */
  signaler(type = this.type()) {
    if (this.enCours || !this.DEF[type] || vue !== "tab") return;
    clearTimeout(this.attente.get(type));
    this.attente.set(
      type,
      setTimeout(() => this.verifier(type), 350)
    );
  },
  /* l'état a-t-il changé ? l'état d'avant rejoint la pile « avant » (sans geste depuis le dernier pas : pas de nouveau pas) */
  verifier(type = this.type(), force = false) {
    clearTimeout(this.attente.get(type));
    this.attente.delete(type);
    if (this.enCours || !this.DEF[type]) return;
    const pile = this.pile(type),
      cle = this.cle(type),
      dessin = !!this.dessinChange[type];
    if (cle === pile.courant.etatEnTexte && !dessin) {
      this.maj();
      return;
    }
    this.dessinChange[type] = false;
    const courant = { etatEnTexte: cle, img: dessin ? this.image(type) : pile.courant.img };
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
    if (pile.courant.img !== undefined) return;
    const image = this.image(type);
    pile.courant.img = image;
    for (const e of [...pile.avant, ...pile.apres]) if (e.img === undefined) e.img = image;
  },
  apresTrait(type) {
    this.dessinChange[type] = true;
    this.signaler(type);
  },
  /* après le rendu d'un tableau : ce qu'il a écrit en se dessinant (rangement des éléments…) n'est pas un geste */
  recaler(type = this.type()) {
    if (!this.DEF[type]) return;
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
  peut(sens, type = this.type()) {
    if (this.geo(type)) return sens < 0 ? Geometrie.annules.length > 0 : Geometrie.retablis.length > 0;
    const pile = this.piles[type];
    return !!pile && (sens < 0 ? pile.avant.length : pile.apres.length) > 0;
  },
  /* ↶ (sens −1) ou ↷ (sens +1) */
  aller(sens) {
    const type = this.type();
    if (this.geo(type)) return Geometrie.historique(sens);
    if (!this.DEF[type]) return;
    this.verifier(type); // un geste pas encore noté passe d'abord
    const pile = this.pile(type),
      origine = sens < 0 ? pile.avant : pile.apres,
      vers = sens < 0 ? pile.apres : pile.avant;
    if (!origine.length) return;
    const e = origine.pop();
    vers.push(pile.courant);
    this.remettre(type, e);
    pile.courant = e;
    pile.depuis = performance.now();
    this.maj();
  },
  /** Remet un état gardé : réglages, puis dessin de l'encre. */
  remettre(type, e) {
    this.enCours = true;
    try {
      this.DEF[type].remettre(JSON.parse(e.etatEnTexte));
      if (e.img !== undefined) {
        const calque = this.calque(type);
        if (calque) {
          const contexte = calque.getContext("2d");
          if (!e.img) contexte.clearRect(0, 0, calque.width, calque.height);
          else {
            const image = new Image();
            image.onload = () => {
              contexte.save();
              contexte.globalCompositeOperation = "source-over";
              contexte.clearRect(0, 0, calque.width, calque.height);
              contexte.drawImage(image, 0, 0, calque.width, calque.height);
              contexte.restore();
            };
            image.src = e.img;
          }
        }
      }
      Tableau.rendre();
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
    const type = this.type();
    if (this.geo(type)) {
      const etatGeo = Geometrie.p();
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
    const definition = this.DEF[type];
    if (!definition) return;
    this.verifier(type);
    this.avantTrait(type);
    definition.vider();
    EncreTab.vider(type);
    const calque = this.calque(type);
    if (calque) {
      calque.getContext("2d").clearRect(0, 0, calque.width, calque.height);
      this.dessinChange[type] = true;
    }
    if (type !== "maths") Tableau.fond(Tableau.prefs());
    Tableau.outils();
    EncreTab.poser();
    this.verifier(type, true);
  },
  /** Le HTML des boutons annuler, rétablir et tout supprimer. */
  html() {
    const boutonHisto = (id, icone, titre, cls = "") =>
      `<button class="btn tbHistoB${cls}" id="${id}" type="button" title="${esc(titre)}" aria-label="${esc(titre)}">${svg(icone)}</button>`;
    return (
      `<span class="tbHisto" role="group" aria-label="Annuler, rétablir, tout ` +
      `supprimer">${boutonHisto("tbAnnuler", "annuler", "Annuler (Ctrl+Z)")}` +
      `${boutonHisto("tbRetablir", "retablir", "Rétablir (Ctrl+Y)")}` +
      `${boutonHisto("tbVider", "corbeille", "Tout supprimer sur ce tableau (↶ remet tout)", " tbVider")}</span>`
    );
  },
  /** Branche les boutons annuler, rétablir et tout supprimer. */
  brancher(conteneur) {
    $("#tbAnnuler", conteneur).onclick = () => this.aller(-1);
    $("#tbRetablir", conteneur).onclick = () => this.aller(1);
    $("#tbVider", conteneur).onclick = () => this.vider();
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
      if (evenement.target.closest?.("#tbHisto, .tbHisto, .dlgFond")) return;
      HistoTab.signaler();
    },
    true
  );
/* le début d'un geste (appuyer sur la souris, une touche hors d'une zone de saisie) clôt le pas du geste précédent */
document.addEventListener(
  "pointerdown",
  evenement => {
    if (vue === "tab" && HistoTab.attente.size && !evenement.target.closest?.(".tbHisto, .dlgFond")) HistoTab.clore();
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
    if (!evenement.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false]),.dlgFond"))
      HistoTab.clore();
  },
  true
);
/* Ctrl+Z : −1 (annuler) ; Ctrl+Maj+Z ou Ctrl+Y : +1 (rétablir) ; une autre touche : 0 */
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
    evenement.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])") ||
    document.querySelector(".dlgFond")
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

export { HistoTab };

/* Atelier, historique : annuler et rétablir : la frappe, les objets (poser, déplacer, agrandir, supprimer, les
   pages) et la mise en forme.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js ($).
   Données : rien ne s'enregistre : l'historique vit le temps de la séance et repart de zéro quand une autre fiche s'ouvre.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.garder (atelier-fiches.js), appelé après chaque
     changement, note l'état (noterHisto) ; Atelier.charger l'oublie (oublierHisto) ; écoute « eleve:efface ».
   Pourquoi ainsi : un seul point de passage (garder) plutôt qu'un appel dans chacun des gestes ; l'empreinte de la fiche
     dit s'il y a eu changement (un zoom, une page affichée ou un élément choisi n'en sont pas). Une copie garde les
     mêmes chaînes que la fiche : les images ne sont pas recopiées à chaque pas. Les frappes d'un même mot, ou les pas
     d'un même champ, forment un seul pas d'annulation. */
import { Atelier } from "./atelier.js";
import { Crochets } from "../coeur/crochets.js";
import { $ } from "../coeur/page.js";

/** Une photo de la fiche : son contenu, la page et l'élément choisis, son empreinte.
 *  @typedef {{ doc: import("./atelier.js").FicheAtelier, pageCourante: number, elementChoisi: ?string, sig: string }} InstantaneDeFiche */
/** L'historique d'annulation (voir histo).
 *  @typedef {{ avant: InstantaneDeFiche[], apres: InstantaneDeFiche[], base: ?InstantaneDeFiche, cle: string,
 *    instant: number, coupe: boolean }} HistoriqueDeLaFiche */

const PARTIE_HISTORIQUE_DE_L_ATELIER = {
  HISTO_MAX: 60,
  /* avant : les états à rétablir par « Annuler » ; apres : par « Rétablir » ; base : l'état actuel, déjà noté ;
     cle et t : le geste en cours et son heure (regroupement) ; coupe : le mot est fini (espace, entrée) */
  /** @type {HistoriqueDeLaFiche} */
  histo: { avant: [], apres: [], base: null, cle: "", instant: 0, coupe: false },

  /* copie profonde des objets et des listes ; les chaînes (images comprises) sont partagées, pas recopiées */
  /** @template T @param {T} fiche @returns {T} */
  copieFiche: fiche => {
    if (Array.isArray(fiche)) return /** @type {typeof fiche} */ (fiche.map(Atelier.copieFiche));
    if (!fiche || typeof fiche !== "object") return fiche;
    return /** @type {typeof fiche} */ (
      Object.fromEntries(Object.entries(fiche).map(([cle, valeur]) => [cle, Atelier.copieFiche(valeur)]))
    );
  },

  /* l'empreinte du contenu : ni l'identifiant de la fiche (l'enregistrer n'est pas un changement), ni ceux des éléments */
  /** @returns {string} */
  empreinteHisto: () => JSON.stringify({ ...Atelier.doc, id: null, modifiee: null }, Atelier.resumerPourLEmpreinte),

  /* une image se résume à sa longueur et sa fin ; les identifiants sont oubliés */
  /** @returns {unknown} */
  resumerPourLEmpreinte: (/** @type {string} */ k, /** @type {unknown} */ valeur) => {
    if (k === "src") return String(valeur).length + String(valeur).slice(-24);
    return k === "id" ? undefined : valeur;
  },

  /** Prend une photo de la fiche (contenu, page, sélection). @returns {InstantaneDeFiche} */
  instantane: () => ({
    doc: Atelier.copieFiche(Atelier.doc),
    pageCourante: Atelier.pageCourante,
    elementChoisi: Atelier.elementChoisi,
    sig: Atelier.empreinteHisto(),
  }),

  /* la nature du geste : la frappe dans un même texte, ou un même champ du ruban ou des réglages, se regroupent */
  /** @returns {string} */
  cleGeste() {
    if (Atelier.edition) return "t" + Atelier.edition.id;
    const actif = /** @type {HTMLInputElement | null} */ (document.activeElement);
    if (actif?.closest?.("#vueAtelier") && actif.matches("input, select, textarea"))
      return (
        "c" +
        (actif.id ||
          actif.dataset.commandeRuban ||
          actif.dataset.clePropriete ||
          actif.dataset.reglageDocument ||
          actif.name ||
          "")
      );
    return "";
  },

  /* après chaque changement (Atelier.garder) : l'état d'avant part dans « Annuler », sauf s'il continue le même geste */
  /** @returns {void} */
  noterHisto() {
    const h = Atelier.histo;
    if (!h.base) {
      h.base = Atelier.instantane();
      return Atelier.majHisto();
    }
    const sig = Atelier.empreinteHisto();
    if (sig === h.base.sig) return;
    const cle = Atelier.cleGeste(),
      instant = Date.now();
    if (!cle || cle !== h.cle || instant - h.instant > 1500 || h.coupe) {
      h.avant.push({ ...h.base, pageCourante: Atelier.pageCourante });
      if (h.avant.length > Atelier.HISTO_MAX) h.avant.shift();
    }
    h.apres = [];
    h.base = Atelier.instantane();
    Object.assign(h, { cle, instant: instant, coupe: false });
    Atelier.majHisto();
  },

  /* une autre fiche s'ouvre : on repart de zéro */
  oublierHisto() {
    Atelier.histo = { avant: [], apres: [], base: null, cle: "", instant: 0, coupe: false };
    Atelier.majHisto();
  },

  /* la fin d'un mot dans un texte en cours d'écriture : le mot suivant fera un autre pas */
  couperHisto() {
    Atelier.histo.coupe = true;
  },

  annuler() {
    Atelier.allerHisto(-1);
  },
  retablir() {
    Atelier.allerHisto(1);
  },
  /** Recule ou avance d'un cran dans l'historique. */
  allerHisto(/** @type {number} */ sens) {
    Atelier.validerTexte();
    Atelier.validerLigne();
    Atelier.noterHisto();
    const h = Atelier.histo,
      pile = sens < 0 ? h.avant : h.apres,
      vers = sens < 0 ? h.apres : h.avant;
    if (!pile.length) return;
    const x = /** @type {InstantaneDeFiche} */ (pile.pop());
    vers.push({ ...Atelier.instantane(), pageCourante: x.pageCourante });
    Atelier.doc = { ...Atelier.copieFiche(x.doc), id: Atelier.doc.id };
    Atelier.pageCourante = Math.max(0, Math.min(x.pageCourante, Atelier.doc.pages.length - 1));
    Atelier.elementChoisi = x.elementChoisi && Atelier.element(x.elementChoisi) ? x.elementChoisi : null;
    Atelier.edition = null;
    Atelier.caseAct = null;
    h.base = Atelier.instantane();
    h.cle = "";
    Atelier.dessiner();
    Atelier.majHisto();
  },

  /* ↶ ↷ de la barre : inactifs quand il n'y a rien à annuler ou à rétablir */
  majHisto() {
    const ecran = $("#vueAtelier"),
      boutonAnnuler = ecran && $("#atelierAnnuler", ecran),
      boutonRetablir = ecran && $("#atelierRetablir", ecran);
    if (boutonAnnuler) boutonAnnuler.disabled = !Atelier.histo.avant.length;
    if (boutonRetablir) boutonRetablir.disabled = !Atelier.histo.apres.length;
  },

  /* Ctrl (ou Cmd) + Z : annuler ; Ctrl + Y ou Ctrl + Maj + Z : rétablir. Renvoie vrai si la touche est prise. */
  /** @returns {boolean} */
  toucheHisto(/** @type {KeyboardEvent} */ evenement) {
    if (!(evenement.ctrlKey || evenement.metaKey) || evenement.altKey) return false;
    const k = evenement.key.toLowerCase();
    if (k !== "z" && k !== "y") return false;
    evenement.preventDefault();
    if (k === "y" || evenement.shiftKey) Atelier.retablir();
    else Atelier.annuler();
    return true;
  },
};
Atelier.declarerPartie(PARTIE_HISTORIQUE_DE_L_ATELIER);
/* « Annuler » ne ramène pas une fiche d'avant l'effacement d'un élève : l'historique repart de la fiche telle qu'elle est */
Crochets.sur("eleve:efface", () => {
  if (!Atelier.histo.base) return;
  Atelier.oublierHisto();
  Atelier.noterHisto();
});
/** Les membres de l'historique (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_HISTORIQUE_DE_L_ATELIER} MembresDeLHistorique */

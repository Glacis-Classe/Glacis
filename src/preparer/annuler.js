/* ANNULER (onglet Préparer) : les 20 derniers changements de l'emploi du temps et des jours préparés.
   · Un geste (glisser, retirer, renommer, copier, joindre…) ouvre un « lot » : Annuler.lot(libellé, fn, message).
   · Les écritures notent dans le lot ouvert leur état d'avant : le point d'écriture unique EdtDonnees (edt-modele.js)
     appelle Annuler.noter pour l'emploi du temps entier (Store « edt ») ou pour les jours préparés dont le plan change
     (Store « cj », jours[date]). Hors d'un lot, rien n'est noté. Le retour d'« Annuler » s'écrit sans être noté.
   · Annuler remet ces états, du plus récent au plus ancien : bouton « Annuler » en haut de Préparer, Ctrl+Z
     (hors d'une zone de saisie). Rétablir refait ce qui vient d'être annulé : bouton « Rétablir », Ctrl+Y ou
     Ctrl+Maj+Z (audit du 11 novembre 2026, lot A). Un nouveau geste vide la pile de « Rétablir ». Le message qui suivait un geste n'est plus affiché (10 novembre 2026 : plus de bandeaux).
   · L'import d'un fichier Excel (aperçu puis « Appliquer », edt-excel.js) est un geste : « Annuler » le défait.
     La lecture d'un cahier journal Word n'est pas notée : elle retire de la pile ce qu'elle a remplacé (Annuler.oublier).
     La pile vit le temps de la session.
   Couche : fonctions (preparer/) ; emploie le calendrier (dIso) et la journée (journee/edt-modele.js : creneaux,
     EdtDonnees ; journee/cahier-journal.js : CJ) ; Préparer (Preparer.rendre, Preparer.outil) pour se redessiner. Le modèle
     (journee/edt-modele.js) l'appelle à chaque écriture (noter, oublier, lotEnCours) sans l'importer : Annuler lui est
     inscrit par ma-journee.js (EdtDonnees.declarerHistorique), ce module étant chargé avant le modèle.
   Données : lit l'emploi du temps (Store « edt ») et les jours préparés (Store « cj ») ; les remet par EdtDonnees.ecrireEdt
     et EdtDonnees.ecrireCj (la pile elle-même n'est pas enregistrée).
   Accroches : aucune. */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { vue } from "../coeur/vues.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { creneaux, EdtDonnees } from "../journee/edt-modele.js";
import { Preparer } from "./preparer.js";

/** Annuler et Rétablir de Préparer : la pile des 20 derniers gestes sur l'emploi du temps et les jours préparés. */
const Annuler = {
  pile: [],
  refaire: [],
  MAX: 20,
  lotEnCours: null,
  /** le texte simple d'un message (les messages des gestes sont du HTML déjà protégé) */
  texte(html) {
    return new DOMParser().parseFromString(`<p>${html}</p>`, "text/html").body.textContent.trim();
  },
  /** un geste : fn() écrit ; le libellé dit ce qui s'annule (infobulle du bouton « Annuler »). Le message des gestes n'est
     plus affiché (10 novembre 2026). Dans un geste déjà ouvert, fn rejoint ce geste. */
  async lot(libelle, action, message) {
    if (this.lotEnCours) return action();
    const lot = (this.lotEnCours = { libelle, edt: undefined, jours: {} });
    let resultat;
    try {
      resultat = await action();
    } finally {
      this.lotEnCours = null;
    }
    if (lot.edt !== undefined || Object.keys(lot.jours).length) {
      this.pile.push(lot);
      if (this.pile.length > this.MAX) this.pile.shift();
      this.refaire = [];
      this.maj();
    }
    return resultat;
  },
  /** un ecrire(nv, msg) des colonnes de Préparer et du jour : chaque appel est un geste ; le message en donne le libellé */
  envelopper(ecrire, quoi) {
    return (nouveauPlan, message) =>
      this.lot(message ? this.texte(message) : `Modification ${quoi}`.trim(), () => ecrire(nouveauPlan, ""), message);
  },
  /** avant une écriture : l'état d'avant, si un geste est ouvert (le premier état noté compte)
   *  @param {{edt?: boolean, jours?: string[]}} [portee] ce que l'écriture va changer */
  noter({ edt, jours } = {}) {
    const lot = this.lotEnCours;
    if (!lot) return;
    if (edt && lot.edt === undefined) lot.edt = structuredClone(Store.get("edt"));
    const journaux = Store.get("cj").jours || {};
    for (const k of jours || [])
      if (!(k in lot.jours)) lot.jours[k] = journaux[k] ? structuredClone(journaux[k]) : null;
  },
  /** un fichier vient de remplacer ces données : les changements d'avant qui les touchent ne s'annulent plus
   *  @param {{edt?: boolean, jours?: string[]}} [portee] ce que le fichier a remplacé */
  oublier({ edt, jours } = {}) {
    for (const lot of [...this.pile, ...this.refaire]) {
      if (edt) lot.edt = undefined;
      for (const k of jours || []) delete lot.jours[k];
    }
    const garde = lot => lot.edt !== undefined || Object.keys(lot.jours).length;
    this.pile = this.pile.filter(garde);
    this.refaire = this.refaire.filter(garde);
    this.maj();
  },
  /** Vide les deux piles (Annuler et Rétablir). */
  vider() {
    this.pile = [];
    this.refaire = [];
    this.maj();
  },
  /* l'état actuel des données que touche le geste l (ce qu'il faudra remettre pour revenir sur un Annuler ou un Rétablir) */
  etat(lot) {
    const journaux = Store.get("cj").jours || {};
    return {
      libelle: lot.libelle,
      edt: lot.edt !== undefined ? structuredClone(Store.get("edt")) : undefined,
      jours: Object.fromEntries(
        Object.keys(lot.jours).map(cle => [cle, journaux[cle] ? structuredClone(journaux[cle]) : null])
      ),
    };
  },
  /* écrit les états notés dans l (sans les noter) ; la Journée, le calendrier et le minuteur suivent (⚓ edt:change) */
  remettre(lot) {
    const cles = Object.keys(lot.jours),
      avant = Object.fromEntries(cles.map(cle => [cle, creneaux(dateDuTexte(cle))]));
    if (lot.edt !== undefined) EdtDonnees.ecrireEdt(lot.edt, { technique: true });
    if (cles.length) {
      const copie = structuredClone(Store.get("cj"));
      copie.jours ||= {};
      for (const k of cles) {
        if (lot.jours[k]) copie.jours[k] = lot.jours[k];
        else delete copie.jours[k];
      }
      EdtDonnees.ecrireCj(copie, cles, { technique: true });
    }
    for (const k of cles)
      CahierJournal.recalerJournal(dateDuTexte(k), avant[k], creneaux(dateDuTexte(k))).catch(e => {
        console.warn("bilan", e);
        JournalErreurs.rattrapee(e, "annuler : bilan recalé");
      });
  },
  /** remet l'état d'avant le dernier geste (ou du geste l, s'il est le dernier) */
  async annuler(lot = this.pile.at(-1)) {
    if (!lot) return toast("Rien à annuler.");
    if (lot !== this.pile.at(-1))
      return toast(
        "D'autres changements ont suivi : utilisez « Annuler » en haut de Préparer pour revenir en arrière pas à pas.",
        "warn"
      );
    if (lot.edt !== undefined && !(await Code.exiger("Emploi du temps"))) return;
    if (lot !== this.pile.at(-1)) return;
    this.pile.pop();
    const apres = this.etat(lot); // l'activité en cours reste la même
    this.remettre(lot);
    this.refaire.push(apres);
    this.maj();
    if (vue === "prep") Preparer.rendre();
    toast(html`Annulé : ${lot.libelle}`);
  },
  /** refait le dernier geste annulé ; il redevient annulable */
  async retablir() {
    const lot = this.refaire.at(-1);
    if (!lot) return;
    if (lot.edt !== undefined && !(await Code.exiger("Emploi du temps"))) return;
    if (lot !== this.refaire.at(-1)) return;
    this.refaire.pop();
    const avant = this.etat(lot);
    this.remettre(lot);
    this.pile.push(avant);
    if (this.pile.length > this.MAX) this.pile.shift();
    this.maj();
    if (vue === "prep") Preparer.rendre();
  },
  titre() {
    const lot = this.pile.at(-1);
    return lot ? `Annuler : ${lot.libelle} (Ctrl+Z)` : "Rien à annuler";
  },
  titreR() {
    const lot = this.refaire.at(-1);
    return lot ? `Rétablir : ${lot.libelle} (Ctrl+Y)` : "Rien à rétablir";
  },
  /** ↶ ↷ ronds, le même composant que sur les Tableaux (tableaux/historique.css) ; l'infobulle dit ce qui s'annule */
  bouton() {
    const bouton = (id, icone, actif, titre, nom) =>
      html`<button class="btn tbHistoB" id="${id}" type="button"${actif ? "" : html` disabled`} title="${titre}" aria-label="${nom}">${html.brut(svg(icone))}</button>`;
    const annulerHtml = bouton("ppAnnuler", "annuler", this.pile.length, this.titre(), "Annuler le dernier changement");
    const retablirHtml = bouton(
      "ppRetablir",
      "retablir",
      this.refaire.length,
      this.titreR(),
      "Rétablir le dernier changement annulé"
    );
    return html`<span class="tbHisto" role="group" aria-label="Annuler, rétablir">${annulerHtml}${retablirHtml}</span>`;
  },
  /** Met à jour les boutons annuler et rétablir. */
  maj() {
    const bouton = $("#ppAnnuler");
    if (bouton) {
      bouton.disabled = !this.pile.length;
      bouton.title = this.titre();
    }
    const resultat = $("#ppRetablir");
    if (resultat) {
      resultat.disabled = !this.refaire.length;
      resultat.title = this.titreR();
    }
  },
};
/* Ctrl+Z (annuler), Ctrl+Y ou Ctrl+Maj+Z (rétablir) dans Préparer › Ma journée, hors d'une zone de saisie (qui garde
   sa propre annulation) et d'une fenêtre ouverte */
document.addEventListener("keydown", evenement => {
  const k = evenement.key?.toLowerCase();
  if (
    vue !== "prep" ||
    Preparer.outil !== "journee" ||
    !(evenement.ctrlKey || evenement.metaKey) ||
    evenement.altKey ||
    !["z", "y"].includes(k)
  )
    return;
  if (
    evenement.target.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])") ||
    document.querySelector(".dlgFond, .edPop")
  )
    return;
  evenement.preventDefault();
  if (k === "y" || evenement.shiftKey) Annuler.retablir();
  else Annuler.annuler();
});
/* les données viennent d'être lues dans le dossier : la pile ne vaut plus. Ordre 10 : après les abonnés qui corrigent
   les données lues (la remise en ordre du cahier journal, journee/cahier-journal.js, notée pour « Annuler ») : ces
   corrections ne sont pas des gestes de l'enseignant à annuler */
for (const nom of ["dossier:branche", "dossier:recharge"]) Crochets.sur(nom, () => Annuler.vider(), { ordre: 10 });

export { Annuler };

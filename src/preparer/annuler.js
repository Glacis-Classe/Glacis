/* ANNULER (onglet Préparer) : les 20 derniers changements de l'emploi du temps et des jours préparés.
   · Un geste (glisser, retirer, renommer, copier, joindre…) ouvre un « lot » : Annuler.lot(libellé, fn, message).
   · Les écritures notent dans le lot ouvert leur état d'avant : le point d'écriture unique EdtDonnees (edt-modele.js)
     appelle Annuler.noter pour l'emploi du temps entier (Store « edt ») ou pour les jours préparés dont le plan change
     (Store « cj », jours[date]). Hors d'un lot, rien n'est noté. Le retour d'« Annuler » s'écrit sans être noté.
   · Annuler remet ces états, du plus récent au plus ancien : bouton « Annuler » en haut de Préparer, Ctrl+Z
     (hors d'une zone de saisie, ou juste après Entrée dans le panneau d'une activité). Rétablir refait ce qui vient d'être annulé : bouton « Rétablir », Ctrl+Y ou
     Ctrl+Maj+Z (audit du 11 novembre 2026, lot A). Un nouveau geste vide la pile de « Rétablir ». Le message qui suivait un geste n'est plus affiché (10 novembre 2026 : plus de bandeaux).
   · L'import d'un fichier Excel (aperçu puis « Appliquer », edt-excel.js) est un geste : « Annuler » le défait.
     L'import d'un cahier journal Word (« Importer un .docx ») aussi. Un cahier relu tout seul n'est pas noté : il retire de la
     pile ce qu'il a remplacé (Annuler.oublier).
     La pile vit le temps de la session.
   · Un autre poste change l'emploi du temps ou un jour préparé (dossier:repris) : les gestes d'avant qui touchent la même
     donnée sortent des deux piles, en entier, et l'écran le dit (oublierApresReprise) ; les autres s'annulent toujours.
   Couche : fonctions (preparer/) ; emploie le calendrier (dIso) et la journée (journee/edt-modele.js : creneaux,
     EdtDonnees ; journee/cahier-journal.js : CJ) ; Préparer (Preparer.rendre, Preparer.outil) pour se redessiner. Le modèle
     (journee/edt-modele.js) l'appelle à chaque écriture (noter, oublier, lotEnCours) sans l'importer : Annuler lui est
     inscrit par ma-journee.js (EdtDonnees.declarerHistorique), ce module étant chargé avant le modèle.
   Données : lit l'emploi du temps (Store « edt ») et les jours préparés (Store « cj ») ; les remet par EdtDonnees.ecrireEdt
     et EdtDonnees.ecrireCj (la pile elle-même n'est pas enregistrée).
   Accroches : écoute « dossier:branche », « dossier:recharge » et « eleve:efface » (les piles se vident) et « dossier:repris ». */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { EMPLOI_DU_TEMPS } from "../journee/code-emploi-du-temps.js";
import { creneaux, EdtDonnees, jourPrepare } from "../journee/edt-modele.js";
import { noterLHeureEnregistree } from "./edt-grille-panneau-curseur.js";
import { Preparer } from "./preparer.js";

/** @typedef {{libelle: string, edt: import("../journee/edt-excel.js").EmploiDuTemps | undefined, perime?: boolean,
 *    jours: Record<string, ?import("../journee/edt-modele.js").JourPrepare>}} Lot un geste : son libellé et l'état d'avant
 *  des données touchées ; perime : un autre poste a changé la même donnée pendant qu'il s'enregistrait */
/** @typedef {{edt?: boolean, jours?: string[]}} Portee ce qu'une écriture change */

/** Le champ qui tient les jours préparés, une date par clé, dans les deux fichiers qui en ont : celui de l'enseignant
 *  (« cj »), et celui des journées qu'un remplaçant a changées (coeur/travail-remplacant.js), qui passent devant.
 *  @type {Map<string, "jours" | "programmes">} */
const CHAMP_DES_JOURS = new Map([
  ["cj", "jours"],
  ["remplacement", "programmes"],
]);
/** Un de ces fichiers. @typedef {{jours?: Record<string, unknown>, programmes?: Record<string, unknown>}} FichierDeJours */

/** Les dates dont la préparation n'est plus la même entre deux versions d'un fichier (aucune s'il ne range pas de jours).
 *  @param {string} cle @param {FichierDeJours} avant @param {FichierDeJours} apres @returns {string[]} */
function joursDifferents(cle, avant, apres) {
  const champ = CHAMP_DES_JOURS.get(cle);
  if (!champ) return [];
  const [anciens, nouveaux] = [avant?.[champ] || {}, apres?.[champ] || {}];
  return Object.keys({ ...anciens, ...nouveaux }).filter(
    jour => JSON.stringify(anciens[jour]) !== JSON.stringify(nouveaux[jour])
  );
}

/** Ce qu'un autre poste vient de changer, pour le dire à l'écran. @param {Portee} portee @returns {string} */
function ceQuiAChange({ edt, jours = [] }) {
  if (edt) return "L'emploi du temps vient d'être modifié";
  if (jours.length > 1) return "Des journées préparées viennent d'être modifiées";
  return `La journée du ${dateTexte(dateDuTexte(jours[0]))} vient d'être modifiée`;
}

/** Annuler et Rétablir de Préparer : la pile des 20 derniers gestes sur l'emploi du temps et les jours préparés. */
const Annuler = {
  /** @type {Lot[]} */
  pile: [],
  /** @type {Lot[]} */
  refaire: [],
  MAX: 20,
  /** @type {Lot|null} */
  lotEnCours: null,
  /** le texte simple d'un message (les messages des gestes sont du HTML déjà protégé)
   *  @param {string} html @returns {string} */
  texte(html) {
    return /** @type {string} */ (
      new DOMParser().parseFromString(`<p>${html}</p>`, "text/html").body.textContent
    ).trim();
  },
  /** un geste : fn() écrit ; le libellé dit ce qui s'annule (infobulle du bouton « Annuler »). Le message des gestes n'est
     plus affiché (10 novembre 2026). Dans un geste déjà ouvert, fn rejoint ce geste.
   *  @template R
   *  @param {string} libelle @param {() => R} action
   *  @param {string | ((resultat: Awaited<R>) => string)} [message] le message du geste (n'est plus affiché)
   *  @returns {Promise<Awaited<R>>} */
  async lot(libelle, action, message) {
    if (this.lotEnCours) return /** @type {Awaited<R>} */ (action());
    /** @type {Lot} */
    const lot = (this.lotEnCours = { libelle, edt: undefined, jours: {} });
    let resultat;
    try {
      resultat = await action();
    } finally {
      this.lotEnCours = null;
    }
    if (!lot.perime && (lot.edt !== undefined || Object.keys(lot.jours).length)) {
      this.pile.push(lot);
      if (this.pile.length > this.MAX) this.pile.shift();
      this.refaire = [];
      this.maj();
    }
    return resultat;
  },
  /** un ecrire(nv, msg) des colonnes de Préparer et du jour : chaque appel est un geste ; le message en donne le libellé
   *  @template P, R
   *  @param {(nouveauPlan: P, message: string) => R} ecrire @param {string} quoi
   *  @returns {(nouveauPlan: P, message?: string) => Promise<Awaited<R>>} */
  envelopper(ecrire, quoi) {
    return (nouveauPlan, message) =>
      this.lot(message ? this.texte(message) : `Modification ${quoi}`.trim(), () => ecrire(nouveauPlan, ""), message);
  },
  /** avant une écriture : l'état d'avant, si un geste est ouvert (le premier état noté compte)
   *  @param {Portee} [portee] ce que l'écriture va changer */
  noter({ edt, jours } = {}) {
    const lot = this.lotEnCours;
    if (!lot) return;
    if (edt && lot.edt === undefined) lot.edt = structuredClone(Store.get("edt"));
    for (const k of jours || []) if (!(k in lot.jours)) lot.jours[k] = structuredClone(jourPrepare(k));
  },
  /** un fichier vient de remplacer ces données : les changements d'avant qui les touchent ne s'annulent plus
   *  @param {Portee} [portee] ce que le fichier a remplacé */
  oublier({ edt, jours } = {}) {
    for (const lot of [...this.pile, ...this.refaire]) {
      if (edt) lot.edt = undefined;
      for (const k of jours || []) delete lot.jours[k];
    }
    const garde = (/** @type {Lot} */ lot) => lot.edt !== undefined || Object.keys(lot.jours).length;
    this.pile = this.pile.filter(garde);
    this.refaire = this.refaire.filter(garde);
    this.maj();
  },
  /** Un autre poste vient de changer ces données. Remettre leur état d'avant effacerait ce changement : les gestes qui les
   *  touchent ne s'annulent plus, même en partie. L'écran le dit : le bouton allait servir. @param {Portee} portee */
  oublierApresReprise({ edt, jours = [] }) {
    const perime = (/** @type {Lot} */ lot) =>
      (!!edt && lot.edt !== undefined) || jours.some(jour => jour in lot.jours);
    // le geste en train de s'enregistrer n'est pas encore dans la pile : il n'y entrera pas (lot)
    const enCours = !!this.lotEnCours && perime(this.lotEnCours);
    if (this.lotEnCours && enCours) this.lotEnCours.perime = true;
    if (!enCours && ![...this.pile, ...this.refaire].some(perime)) return;
    this.pile = this.pile.filter(lot => !perime(lot));
    this.refaire = this.refaire.filter(lot => !perime(lot));
    this.maj();
    toast(
      `${ceQuiAChange({ edt, jours })} sur un autre poste. Pour ne pas effacer ce changement, « Annuler » et « Rétablir » ne reviennent plus sur vos gestes d'avant.`,
      "warn",
      8000
    );
  },
  /** Vide les deux piles (Annuler et Rétablir). */
  vider() {
    this.pile = [];
    this.refaire = [];
    this.maj();
  },
  /** l'état actuel des données que touche le geste l (ce qu'il faudra remettre pour revenir sur un Annuler ou un Rétablir)
   * @param {Lot} lot @returns {Lot} */
  etat(lot) {
    return {
      libelle: lot.libelle,
      edt: lot.edt !== undefined ? structuredClone(Store.get("edt")) : undefined,
      jours: Object.fromEntries(Object.keys(lot.jours).map(cle => [cle, structuredClone(jourPrepare(cle))])),
    };
  },
  /** écrit les états notés dans l (sans les noter) ; la Journée, le calendrier et le minuteur suivent (⚓ edt:change)
   * @param {Lot} lot */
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
  /** remet l'état d'avant le dernier geste (ou du geste l, s'il est le dernier)
   *  @param {Lot} [lot] @returns {Promise<void>} */
  async annuler(lot) {
    lot ??= this.pile.at(-1);
    if (!lot) return toast("Rien à annuler.");
    if (lot !== this.pile.at(-1))
      return toast(
        "D'autres changements ont suivi : utilisez « Annuler » en haut de Préparer pour revenir en arrière pas à pas.",
        "warn"
      );
    if (lot.edt !== undefined && !(await Code.exiger(EMPLOI_DU_TEMPS))) return;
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
    if (lot.edt !== undefined && !(await Code.exiger(EMPLOI_DU_TEMPS))) return;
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
    /** un bouton rond (↶ ou ↷) : identifiant, pictogramme, état actif, infobulle et nom pour les lecteurs d'écran */
    const bouton = (
      /** @type {string} */ id,
      /** @type {string} */ icone,
      /** @type {number} */ actif,
      /** @type {string} */ titre,
      /** @type {string} */ nom
    ) =>
      html`<button class="btn boutonHistoriqueDuTableau" id="${id}" type="button"${actif ? "" : html` disabled`} title="${titre}" aria-label="${nom}">${svg(icone)}</button>`;
    const annulerHtml = bouton("ppAnnuler", "annuler", this.pile.length, this.titre(), "Annuler le dernier changement");
    const retablirHtml = bouton(
      "ppRetablir",
      "retablir",
      this.refaire.length,
      this.titreR(),
      "Rétablir le dernier changement annulé"
    );
    return html`<span class="historiqueDuTableau" role="group" aria-label="Annuler, rétablir">${annulerHtml}${retablirHtml}</span>`;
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
/** Entrée dans un champ du panneau d'une activité : le champ (son identifiant), le dernier geste d'avant, et si Ctrl+Z a défait
 *  depuis ce qu'Entrée a écrit. Oublié dès que l'on tape, que l'on clique ou que le curseur change de champ.
 *  @type {{champ: string, gesteDAvant: Lot | undefined, defait: boolean} | null} */
let entree = null;
document.addEventListener(
  "keydown",
  ({ key: touche, target: champ }) => {
    if (touche !== "Enter") return;
    const duPanneau = champ instanceof HTMLInputElement && champ.closest("#panneauEdit");
    entree = duPanneau ? { champ: champ.id, gesteDAvant: Annuler.pile.at(-1), defait: false } : null;
  },
  true
);
for (const evenement of ["input", "pointerdown"]) document.addEventListener(evenement, () => (entree = null), true);
document.addEventListener("focusin", ({ target: element }) => {
  if (element instanceof Element && element.id !== entree?.champ) entree = null;
});
/** Ctrl+Z ou Ctrl+Y vont-ils à « Annuler » alors que le curseur est dans un champ ? Seulement pour défaire, ou refaire, ce
 *  qu'Entrée vient d'y écrire : le champ, lui, n'a plus rien à défaire. Il garde le curseur.
 *  @param {HTMLElement} champ @param {boolean} retablir @returns {boolean} */
function defaitCeQuEntreeAEcrit(champ, retablir) {
  if (!entree || champ.id !== entree.champ) return false;
  const [avantDernier, dernier] = [Annuler.pile.at(-2), Annuler.pile.at(-1)],
    aEcrit = dernier !== entree.gesteDAvant && avantDernier === entree.gesteDAvant,
    possible = retablir ? entree.defait : !entree.defait && aEcrit;
  if (!possible) return false;
  entree.defait = !retablir;
  if (champ instanceof HTMLInputElement) noterLHeureEnregistree(champ); // le panneau se redessine sous le curseur
  return true;
}
/* Ctrl+Z (annuler), Ctrl+Y ou Ctrl+Maj+Z (rétablir) dans Préparer › Ma journée, hors d'une zone de saisie (qui garde
   sa propre annulation, sauf ce qu'Entrée vient d'écrire dans le panneau d'une activité) et d'une fenêtre ouverte */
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
  if (document.querySelector(".fondDeDialogue, .fenetreEditionCreneau")) return;
  const champ = /** @type {HTMLElement | null | undefined} */ (
    /** @type {Element} */ (evenement.target).closest?.(
      "input,textarea,select,[contenteditable]:not([contenteditable=false])"
    )
  );
  const retablir = k === "y" || evenement.shiftKey;
  if (champ && !defaitCeQuEntreeAEcrit(champ, retablir)) return;
  evenement.preventDefault();
  if (retablir) Annuler.retablir();
  else Annuler.annuler();
});
/* les données viennent d'être lues dans le dossier, ou un élève d'être effacé : la pile ne vaut plus. Ordre 10 : après les abonnés qui corrigent
   les données lues (la remise en ordre du cahier journal, journee/cahier-journal.js, notée pour « Annuler ») : ces
   corrections ne sont pas des gestes de l'enseignant à annuler */
for (const nom of /** @type {const} */ (["dossier:branche", "dossier:recharge", "eleve:efface"]))
  Crochets.sur(nom, () => Annuler.vider(), { ordre: 10 });
/* un autre poste a enregistré l'emploi du temps ou des jours préparés, repris ici */
Crochets.sur("dossier:repris", (cle, avant) => {
  const jours = joursDifferents(cle, /** @type {FichierDeJours} */ (avant), Store.get(cle));
  if (cle === "edt" || jours.length) Annuler.oublierApresReprise({ edt: cle === "edt", jours });
});

export { Annuler };

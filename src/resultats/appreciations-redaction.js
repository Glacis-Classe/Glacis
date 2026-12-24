/* Résultats · appréciations : la rédaction. Marquer un élève « à finir », proposer un brouillon d'après les résultats
   (une proposition, ou un brouillon dans chaque champ vide), supprimer des remarques après confirmation.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, messages, page,
     icônes), eleves/ (la liste de la classe) et propositions.js.
   Données : écrit les appréciations (et les marques « à finir ») de resultats/resultats.json par Resultats.ecrire.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; les boutons de l'écran des appréciations
     (appreciations-ecran.js) les appellent.
   Pourquoi ainsi : sortie de appreciations.js (plus de 400 lignes de code). */
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Propositions } from "./propositions.js";
import { Resultats } from "./resultats.js";

/** @typedef {import("./resultats.js").ResultatsComplet} ResultatsComplet */
/** @typedef {import("./resultats.js").Appreciation} Appreciation */
/** @typedef {import("./appreciations.js").ChampDAppreciation} ChampDAppreciation */
/** Ce que ces membres ajoutent à Resultats (voir resultats.js). @typedef {{
 *    dateFr: (date?: string) => string,
 *    aFinir: (e: string, i: number, marquer: boolean, demander?: boolean) => Promise<void>,
 *    panneauProposition: (zoneChamp: ElementDePage, e: string, k: string, i: number) => void,
 *    champsSelonRemarque: (liste: ChampDAppreciation[], i: number, avecRemarque: boolean) => ChampDAppreciation[],
 *    supprimerRemarques: (liste: ChampDAppreciation[], i: number, quoi: string) => Promise<void>,
 *    proposerVides: (liste: ChampDAppreciation[], i: number) => Promise<void>}} MembresDeLaRedaction */

/** Ce que la suppression des remarques laisse en place, rappelé dans la confirmation. */
const GARDES_A_LA_SUPPRESSION =
  "Les positionnements et les marques « à finir » sont gardés. Cette suppression ne peut pas être annulée.";
/** Le panneau d'une proposition : son texte, ses raisons et les boutons pour s'en servir (aDuTexte : le champ est déjà rempli). */
function propositionHtml(/** @type {PropositionDeTexte} */ proposition, /** @type {boolean} */ aDuTexte) {
  const raisons = proposition.raisons.map((/** @type {string} */ raison) => html`<li>${raison}</li>`);
  const utiliser = html`<button class="btn mini actionPrincipale" data-action-proposition="mettre">${aDuTexte ? "Remplacer mon texte" : "Utiliser"}</button>`;
  const ajouter = aDuTexte
    ? html`<button class="btn mini" data-action-proposition="ajout">Ajouter à la suite</button>`
    : "";
  const autre = html`<button class="btn mini" data-action-proposition="autre">${svg("actualiser")} Autre formulation</button>`;
  const fermer = html`<button class="btn mini" data-action-proposition="x" title="Fermer">${svg("fermer")}</button>`;
  return html`<div class="resultatsPropositionEntete">${svg("ampoule")}<b>Proposition d'après les résultats</b><span style="flex:1"></span>${fermer}</div>
        <p class="resultatsPropositionTexte">${proposition.texte}</p><ul class="resultatsPropositionRaisons">${raisons}</ul>
        <div class="resultatsPropositionBoutons">${utiliser}${ajouter}${autre}<span class="small">À relire et à personnaliser.</span></div>`;
}
/** Le panneau qui remplace la proposition quand l'élève n'a encore aucun résultat (k : "g" pour l'appréciation générale). */
function sansPropositionHtml(/** @type {string} */ k) {
  const precision = k === "g" ? "pour cette période" : "dans cette discipline pour cette période";
  const fermer = html`<button class="btn mini" data-action-proposition="x">${svg("fermer")}</button>`;
  const conseil = "Évaluez d'abord dans « Saisie » : la proposition s'appuie sur la grille.";
  return html`<div class="resultatsPropositionEntete"><b>Pas encore de résultats ${precision}</b><span style="flex:1"></span>${fermer}</div><p class="small">${conseil}</p>`;
}
/** Une proposition de brouillon. @typedef {{texte: string, raisons: string[]}} PropositionDeTexte */

/** @type {MembresDeLaRedaction & ThisType<ResultatsComplet>} */
const membresDeLaRedaction = {
  dateFr: date =>
    date
      ? new Date(date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
      : "?",
  /* marquer un élève « à finir » (pastille orange, avec un rappel facultatif) ou retirer la marque */
  async aFinir(e, i, marquer, demander = true) {
    /** @type {?string} */
    let rappel = "";
    if (marquer && demander) {
      rappel = await Dialogue.saisir({
        titre: `${e} : à finir`,
        aide: "Un rappel pour plus tard (facultatif). La pastille reste orange jusqu'à ce que vous retiriez la marque.",
        valeur: this.appr(i, e)?.rappel || "",
        placeholder: "Ex. : revoir l'appréciation de mathématiques",
        ok: "Marquer « à finir »",
      });
      if (rappel == null) return;
    }
    const appreciation = this.appr(i, e, true); // après la fenêtre : les résultats ont pu changer pendant ce temps
    if (marquer) appreciation.rappel = rappel.trim();
    else delete appreciation.rappel;
    this.ecrire();
    this.rendre();
  },
  /* un brouillon d'après les résultats, avec ce sur quoi il s'appuie ; rien n'est écrit sans clic */
  panneauProposition(zoneChamp, e, k, i) {
    zoneChamp.querySelector(".resultatsPropositionAffichee")?.remove();
    this._essai ||= {};
    const essais = this._essai;
    const cle = `${e}|${k}|${i}`,
      zoneTexte = /** @type {HTMLTextAreaElement} */ ($("textarea", zoneChamp)),
      max = +zoneTexte.maxLength;
    /** Affiche (ou met à jour) la proposition de brouillon sous le champ. */
    const montrer = () => {
      const proposition = Propositions.proposer(e, k, i, essais[cle] || 0);
      zoneChamp.querySelector(".resultatsPropositionAffichee")?.remove();
      const panneau = el(
        "div",
        { class: "resultatsPropositionAffichee" },
        proposition ? propositionHtml(proposition, !!zoneTexte.value.trim()) : sansPropositionHtml(k)
      );
      elementExige(".resultatsAppreciationOutils", zoneChamp).before(panneau);
      panneau.querySelectorAll("[data-action-proposition]").forEach(
        element =>
          (element.onclick = () => {
            const action = /** @type {string} */ (element.dataset.actionProposition);
            if (action === "x") return panneau.remove();
            if (action === "autre") {
              essais[cle] = (essais[cle] || 0) + 1;
              return montrer();
            }
            zoneTexte.value = (
              action === "ajout"
                ? zoneTexte.value.trimEnd() + " " + /** @type {PropositionDeTexte} */ (proposition).texte
                : /** @type {PropositionDeTexte} */ (proposition).texte
            ).slice(0, max);
            zoneTexte.oninput?.(new InputEvent("input"));
            panneau.remove();
            zoneTexte.focus();
          })
      );
    };
    montrer();
  },
  /** Les champs [discipline ou « g », élève] de la liste qui ont une remarque (`avecRemarque`) ou qui n'en ont pas.
   *  @param {ChampDAppreciation[]} liste @param {number} i la période @param {boolean} avecRemarque */
  champsSelonRemarque(liste, i, avecRemarque) {
    const texteDuChamp = (/** @type {string} */ cle, /** @type {Appreciation | null} */ appreciation) =>
      cle === "g" ? appreciation?.generale : appreciation?.disciplines?.[cle];
    return liste.filter(([cle, entree]) => Boolean(texteDuChamp(cle, this.appr(i, entree))?.trim()) === avecRemarque);
  },
  /* supprimer toutes les remarques de la page (liste [discipline ou "g", élève]), après confirmation ; positionnements et marques gardés */
  async supprimerRemarques(liste, i, quoi) {
    const pleins = this.champsSelonRemarque(liste, i, true);
    if (!pleins.length) return toast("Il n'y a aucune remarque à supprimer sur cette page.");
    const combien = pleins.length > 1 ? `les ${pleins.length} remarques` : "la remarque";
    if (
      !(await Dialogue.confirmer(
        html`Supprimer ${combien} ${quoi} (${this.perNom(i)}) ?<br><span class="small">${GARDES_A_LA_SUPPRESSION}</span>`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return;
    pleins.forEach(([cle, entree]) => {
      const appreciation = this.appr(i, entree, true);
      if (cle === "g") appreciation.generale = "";
      else delete appreciation.disciplines[cle];
    });
    this.ecrire();
    this.rendre();
    toast(`${pleins.length} remarque${pleins.length > 1 ? "s" : ""} supprimée${pleins.length > 1 ? "s" : ""}.`);
  },
  /* brouillons pour tous les champs encore vides d'une liste [discipline ou "g", élève] */
  async proposerVides(liste, i) {
    const vides = this.champsSelonRemarque(liste, i, false);
    if (!vides.length) return toast("Tous les champs sont déjà remplis.");
    const pluriel = vides.length > 1 ? "s" : "",
      rassurer = "Les textes déjà écrits ne sont pas touchés. Relisez et personnalisez chaque proposition.";
    if (
      !(await Dialogue.confirmer(
        html`Écrire un brouillon dans ${vides.length} champ${pluriel} encore vide${pluriel}, d'après les résultats ?<br><span class="small">${rassurer}</span>`,
        { ok: "Proposer" }
      ))
    )
      return;
    let n = 0;
    vides.forEach(([cle, entree]) => {
      const proposition = Propositions.proposer(entree, cle, i);
      if (!proposition) return;
      const appreciation = this.appr(i, entree, true);
      if (cle === "g") appreciation.generale = proposition.texte;
      else appreciation.disciplines[cle] = proposition.texte;
      n++;
    });
    this.ecrire();
    this.rendre();
    if (!n) return toast("Pas encore de résultats pour proposer une appréciation.", "warn", 7000);
    const plurielEcrits = n > 1 ? "s" : "",
      sansResultats = n < vides.length ? ` (${vides.length - n} sans résultats)` : "";
    toast(
      `${n} brouillon${plurielEcrits} écrit${plurielEcrits} d'après les résultats${sansResultats} : relisez-les et personnalisez-les.`,
      undefined,
      7000
    );
  },
};

Resultats.declarerPartie(membresDeLaRedaction);

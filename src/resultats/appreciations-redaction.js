/* Résultats · appréciations : la rédaction. Marquer un élève « à finir », proposer un brouillon d'après les résultats
   (une proposition, ou un brouillon dans chaque champ vide), supprimer des remarques après confirmation.
   Couche : fonctions (resultats/), partie de Resultats (voir resultats.js). Emploie coeur/ (dialogues, messages, page,
     icônes), appreciations.js (écrire dans un champ), propositions.js et propositions-nommer.js (les disciplines sans brouillon).
   Données : écrit les appréciations (et les marques « à finir ») de resultats/resultats.json par Resultats.ecrire.
   Accroches : ajoute ses membres à Resultats (declarerPartie) ; les boutons de l'écran des appréciations
     (appreciations-ecran.js) les appellent.
   Pourquoi ainsi : sortie de appreciations.js (plus de 400 lignes de code). */
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { ecrireDansLeChamp } from "./appreciations.js";
import { aUnBrouillon } from "./propositions-nommer.js";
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
/** Pourquoi Glacis ne propose rien en vie affective et relationnelle. */
const SANS_BROUILLON_EN_VIE_AFFECTIVE =
  "Glacis n'écrit pas de brouillon en vie affective : ce que vous voulez en dire aux familles s'écrit avec vos mots.";
/** Ce que dit le panneau quand il n'y a rien à proposer : un titre et une explication.
 *  @param {string} k « g » pour l'appréciation générale, sinon une discipline @param {boolean} evalue des résultats existent
 *  @param {boolean} observe l'élève a des observations (maternelle)
 *  @returns {{titre: string, conseil: string}} */
function raisonDuVide(k, evalue, observe) {
  if (!aUnBrouillon(k)) return { titre: "Pas de proposition ici", conseil: SANS_BROUILLON_EN_VIE_AFFECTIVE };
  if (evalue)
    return {
      titre: "Pas de proposition pour cette période",
      conseil: "Seule la vie affective a des résultats, et la proposition ne s'appuie pas sur elle.",
    };
  if (observe)
    return {
      titre: "Pas de proposition à partir des observations",
      conseil: "Vos phrases sont dans le menu « Amorces », en premier.",
    };
  return {
    titre: `Pas encore de résultats ${k === "g" ? "" : "dans cette discipline "}pour cette période`,
    conseil: "Évaluez d'abord dans « Saisie » : la proposition s'appuie sur la grille.",
  };
}
/** Le panneau qui remplace la proposition quand il n'y a rien à proposer (raisonDuVide). */
function sansPropositionHtml(/** @type {string} */ k, /** @type {boolean} */ evalue, /** @type {boolean} */ observe) {
  const { titre, conseil } = raisonDuVide(k, evalue, observe);
  const fermer = html`<button class="btn mini" data-action-proposition="x">${svg("fermer")}</button>`;
  return html`<div class="resultatsPropositionEntete"><b>${titre}</b><span style="flex:1"></span>${fermer}</div><p class="small">${conseil}</p>`;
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
    const periode = this.perNom(i); // avant la fenêtre : un autre poste peut changer de découpage pendant ce temps
    /** @type {?string} */
    let rappel = "";
    if (marquer && demander) {
      rappel = await DialogueProtege.saisir({
        titre: `${e} : à finir`,
        aide: "Un rappel pour plus tard (facultatif). La pastille reste orange jusqu'à ce que vous retiriez la marque.",
        valeur: this.appr(i, e)?.rappel || "",
        placeholder: "Ex. : revoir l'appréciation de mathématiques",
        ok: "Marquer « à finir »",
      });
      if (rappel == null) return;
    }
    if (!this.encoreUnEleve(e)) return;
    const appreciation = this.appr(periode, e, true); // après la fenêtre : les résultats ont pu changer pendant ce temps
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
      zoneTexte = /** @type {HTMLTextAreaElement} */ ($("textarea", zoneChamp));
    /** Affiche (ou met à jour) la proposition de brouillon sous le champ. */
    const montrer = () => {
      const proposition = Propositions.proposer(e, k, i, essais[cle] || 0);
      zoneChamp.querySelector(".resultatsPropositionAffichee")?.remove();
      const panneau = el(
        "div",
        { class: "resultatsPropositionAffichee" },
        proposition
          ? propositionHtml(proposition, !!zoneTexte.value.trim())
          : sansPropositionHtml(
              k,
              k === "g" && this.discsLsu(i).some(({ k: cle }) => this.bilanDe(e, this.compsLsu(cle, i))),
              this.discsLsu(i).some(
                ({ k: cle }) => (k === "g" || k === cle) && this.nombreObservations(e, this.compsLsu(cle, i)) > 0
              )
            )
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
            const { texte } = /** @type {PropositionDeTexte} */ (proposition),
              debut = action === "ajout" ? zoneTexte.value.trimEnd() + " " : "";
            // écrire dans le champ a pu refaire le panneau : on retire celui qui est là
            if (ecrireDansLeChamp(zoneTexte, debut + texte))
              zoneChamp.querySelector(".resultatsPropositionAffichee")?.remove();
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
    const periode = this.perNom(i); // avant la fenêtre, comme plus haut
    const pleins = this.champsSelonRemarque(liste, i, true);
    if (!pleins.length) return toast("Il n'y a aucune remarque à supprimer sur cette page.");
    const combien = pleins.length > 1 ? `les ${pleins.length} remarques` : "la remarque";
    if (
      !(await DialogueProtege.confirmer(
        html`Supprimer ${combien} ${quoi} (${this.perNom(i)}) ?<br><span class="small">${GARDES_A_LA_SUPPRESSION}</span>`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return;
    pleins.forEach(([cle, entree]) => {
      const appreciation = this.appr(periode, entree, true);
      if (cle === "g") appreciation.generale = "";
      else delete appreciation.disciplines[cle];
    });
    this.ecrire();
    this.rendre();
    toast(`${pleins.length} remarque${pleins.length > 1 ? "s" : ""} supprimée${pleins.length > 1 ? "s" : ""}.`);
  },
  /* brouillons pour tous les champs encore vides d'une liste [discipline ou "g", élève], sauf en vie affective */
  async proposerVides(liste, i) {
    const periode = this.perNom(i); // avant la fenêtre, comme plus haut
    const sansRemarque = this.champsSelonRemarque(liste, i, false),
      vides = sansRemarque.filter(([cle]) => aUnBrouillon(cle));
    if (!vides.length)
      return sansRemarque.length
        ? toast(SANS_BROUILLON_EN_VIE_AFFECTIVE, "warn", 7000)
        : toast("Tous les champs sont déjà remplis.");
    const pluriel = vides.length > 1 ? "s" : "",
      laisses = vides.length < sansRemarque.length ? " La vie affective reste à écrire avec vos mots." : "",
      rassurer = "Les textes déjà écrits ne sont pas touchés. Relisez et personnalisez chaque proposition.";
    if (
      !(await DialogueProtege.confirmer(
        html`Écrire un brouillon dans ${vides.length} champ${pluriel} encore vide${pluriel}, d'après les résultats ?<br><span class="small">${rassurer}${laisses}</span>`,
        { ok: "Proposer" }
      ))
    )
      return;
    let n = 0;
    vides.forEach(([cle, entree]) => {
      const proposition = Propositions.proposer(entree, cle, i);
      if (!proposition) return;
      const appreciation = this.appr(periode, entree, true);
      if (cle === "g") appreciation.generale = proposition.texte;
      else appreciation.disciplines[cle] = proposition.texte;
      n++;
    });
    this.ecrire();
    this.rendre();
    // l'appréciation générale ne s'appuie pas sur la vie affective : « sans résultats » serait faux d'un élève qui n'a que ceux-là
    const vieAffectiveSuivie = this.discsLsu(i).some(discipline => !aUnBrouillon(discipline.k)),
      deQuoi = vieAffectiveSuivie && liste.some(([cle]) => cle === "g") ? "résultats hors vie affective" : "résultats";
    if (!n) return toast(`Pas encore de ${deQuoi} pour proposer une appréciation.`, "warn", 7000);
    const plurielEcrits = n > 1 ? "s" : "",
      sansResultats = n < vides.length ? ` (${vides.length - n} sans ${deQuoi})` : "";
    toast(
      `${n} brouillon${plurielEcrits} écrit${plurielEcrits} d'après les résultats${sansResultats} : relisez-les et personnalisez-les.`,
      undefined,
      7000
    );
  },
};

Resultats.declarerPartie(membresDeLaRedaction);

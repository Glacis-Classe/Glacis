/* L'assistant, les actions : journal « Ce que j'ai fait », automatismes, réglage des actions, pastille de l'ampoule,
   gestes. Partie de l'objet Assistant (declarerPartie).
   Couche : haut (accompagnement/). Emploie assistant.js (Assistant.declarerPartie), le registre des actions (coeur/actions.js) et le socle.
   Données : écrit la section « assistant » des préférences (actions réglées) par Assistant.retenir ; lit le journal du registre.
   Accroches : aucune.
   Pourquoi ainsi : sorti de assistant.js pour tenir sous 400 lignes de code ; appelé par this depuis le volet et les conseils (aucun import en retour). */

import { ligneDuJournalHtml, ligneDuReglageHtml, ouvrirLEcranDuConseil, sSiPlusieurs } from "./assistant-cartes.js";
import { Assistant } from "./assistant.js";
import { Tour } from "./visites-guidees.js";
import { Actions } from "../coeur/actions.js";
import { demarre } from "../coeur/application.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { DialogueProtege } from "../coeur/dialogue-protege.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { Apercu } from "../journee/deroule.js";

/** @typedef {import("./assistant.js").ConseilDeAssistant} ConseilDeAssistant */
/** @typedef {import("./assistant-conseils.js").ContexteConseils} ContexteConseils */
/** @typedef {import("../coeur/actions.js").Action} Action */
/** Les membres que cette partie ajoute à l'Assistant : le journal, les actions automatiques, la pastille et les gestes.
 *  @typedef {{dessinerJournal: (contexte: ContexteConseils) => void,
 *    automatismesEmpeches: (contexte: ContexteConseils) => unknown,
 *    automatismes: (contexte: ContexteConseils) => Promise<boolean>, reglerActions: () => Promise<void>,
 *    poserPastille: (disponibles: ConseilDeAssistant[]) => void, marquerOnglet: () => void, signaler: () => Promise<void>,
 *    signalerBientot: () => void, agir: (cle: string) => Promise<void>, agirSur: (cle: string) => Promise<void>,
 *    geste: (cle: string, k: number) => Promise<void>, _annulation?: boolean, _auto?: boolean, _enCours?: boolean,
 *    _signalT?: ReturnType<typeof setTimeout>}} MembresDesGestesDeLAssistant */

const CE_QUE_L_ASSISTANT_PEUT_FAIRE = declarerEcranProtege("Ce que l’assistant peut faire", { seulementUnGeste: true });

Assistant.declarerPartie(
  /** @satisfies {MembresDesGestesDeLAssistant & ThisType<import("./assistant.js").MembresDeLAssistant>} */ ({
    /* « Ce que j'ai fait aujourd'hui » : le journal du registre, avec Annuler quand l'action sait se défaire */
    dessinerJournal(contexte) {
      const zone = $("#assistantJournalSection", /** @type {ElementDePage} */ (this.corps));
      if (!zone) return;
      const liste = contexte.remp ? [] : Actions.duJour(contexte.instant);
      zone.hidden = !liste.length;
      if (liste.length)
        zone.innerHTML = html`<h3>Ce que j’ai fait aujourd’hui</h3><ul>${liste.map(conseil => ligneDuJournalHtml(conseil))}</ul>`;
      else zone.replaceChildren();
      zone.querySelectorAll("[data-as-annuler]").forEach(
        element =>
          (element.onclick = async () => {
            if (this._annulation) return;
            this._annulation = true;
            /** @type {HTMLButtonElement} */ (element).disabled = true;
            try {
              await Actions.annuler(element.dataset.asAnnuler);
            } catch (e) {
              Crochets.signaler("action:annuler", e);
            }
            try {
              await this.actualiser(true);
            } finally {
              this._annulation = false;
            }
            $("#assistantActualiser", /** @type {ElementDePage} */ (this.corps))?.focus();
          })
      );
      Actions.voir();
    },
    /* pas d'action automatique : en remplacement, sans dossier, avant le démarrage, dossier gelé, pendant un tutoriel,
     en aperçu d'un autre jour, ou pendant une autre série d'actions automatiques */
    automatismesEmpeches(contexte) {
      return contexte.remp || !contexte.dossier || !demarre || Store.gele || Tour.actif || Apercu.date || this._auto;
    },
    /* actions réglées sur « Automatique » : faites une fois par occurrence (clé), jamais en remplacement, en aperçu d'un
     autre jour ni pendant un tutoriel ; notées au journal, signalées par la pastille jusqu'à leur lecture */
    async automatismes(contexte) {
      if (this.automatismesEmpeches(contexte)) return false;
      if (Dossier.autrePoste()) return false; // Glacis ouvert sur un autre poste : les actions restent proposées (stockage.js)
      this._auto = true;
      let fait = false;
      try {
        for (const proposition of contexte.actions || []) {
          if (
            proposition.mode !== "auto" ||
            !proposition.definition.niveaux.includes("auto") ||
            Actions.entree(proposition.cle)
          )
            continue;
          try {
            if (await Actions.executer(proposition, contexte, { auto: true })) fait = true;
          } catch (e) {
            Crochets.signaler("action:" + proposition.id, e);
          }
        }
      } finally {
        this._auto = false;
      }
      return fait;
    },
    /* réglage des actions du registre (protégé par le code, comme les Réglages) */
    async reglerActions() {
      if (this.restreint() || !(await Code.exiger(CE_QUE_L_ASSISTANT_PEUT_FAIRE))) return;
      /** Le HTML d'une ligne du réglage : une action et ses modes possibles. */
      const ligne = (/** @type {Action} */ action) => ligneDuReglageHtml(action);
      await DialogueProtege.ouvrir(
        html`<h3>Ce que l’assistant peut faire</h3>
      <p class="small">« Proposer » : l’assistant prépare, vous validez d’un clic, et « Ce que j’ai fait » permet d’annuler. \
« Automatique » (quand c’est sans risque) : il le fait seul et le note. L’appel n’est jamais validé à votre place.</p>
      <div class="assistantReglage">${Actions.liste.map(ligne)}</div>
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Terminé</button></div>`,
        (dialogue, fermer) => {
          dialogue.classList.add("assistantReglageDialogue");
          /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-mode]")).forEach(
            bouton =>
              (bouton.onclick = () => {
                const ligneAction = /** @type {HTMLElement} */ (bouton.closest("[data-action]"));
                Actions.regler(
                  /** @type {string} */ (ligneAction.dataset.action),
                  /** @type {string} */ (bouton.dataset.mode)
                );
                ligneAction.querySelectorAll("[data-mode]").forEach(element => {
                  const actif = element === bouton;
                  element.classList.toggle("on", actif);
                  element.setAttribute("aria-pressed", String(actif));
                });
              })
          );
          elementExige("[data-ok]", dialogue).onclick = () => fermer(true);
        }
      );
      this.actualiser();
      this.signalerBientot();
    },
    /* pastille de l’ampoule : nombre de conseils importants encore affichables (ni masqués ni remis à plus tard) */
    poserPastille(disponibles) {
      const n =
          disponibles.filter(disponible => disponible.priorite >= this.PASTILLE).length +
          (this.restreint() ? 0 : Actions.nonVues()),
        h = $("#assistantPoignee");
      this.signal = n;
      if (!h) return;
      if (n) h.dataset.signal = n > 9 ? "9+" : String(n);
      else delete h.dataset.signal;
      if (n) h.setAttribute("aria-label", `Ouvrir l’assistant · ${n} conseil${sSiPlusieurs(n)} à voir`);
      else h.setAttribute("aria-label", "Ouvrir l’assistant");
      this.marquerOnglet();
    },
    /* le même nombre sur l'onglet « Conseils » : l'assistant s'ouvre toujours sur l'onglet choisi, sans basculer seul */
    marquerOnglet() {
      const bouton = $('#panneau-assistant [data-as-onglet="conseils"]'),
        n = this.signal;
      if (!bouton) return;
      const compte = n > 9 ? "9+" : n;
      bouton.innerHTML = html`Conseils${n ? html`<span class="assistantCompte" aria-hidden="true">${compte}</span>` : ""}`;
      if (n) bouton.setAttribute("aria-label", `Conseils, ${n} à voir`);
      else bouton.removeAttribute("aria-label");
    },
    /* panneau fermé : recalcul des conseils pour la pastille (le panneau ouvert la tient à jour lui-même) */
    async signaler() {
      if (this._signalEnCours || !demarre || document.hidden || this.corps?.isConnected) return;
      this._signalEnCours = true;
      try {
        let contexte = await this.contexte(false);
        if (await this.automatismes(contexte)) contexte = await this.contexte(false);
        this.poserPastille(this.disponibles(this.conseils(contexte)));
      } catch (e) {
        console.warn("assistant", e);
        JournalErreurs.rattrapee(e, "assistant : pastille");
      } finally {
        this._signalEnCours = false;
      }
    },
    signalerBientot() {
      clearTimeout(this._signalT);
      this._signalT = setTimeout(() => this.signaler(), 400);
    },
    /* un seul clic à la fois : le second attend la fin du premier (double-clic sur « Tout est fait ») */
    async agir(/** @type {string} */ cle) {
      if (this._enCours) return;
      this._enCours = true;
      try {
        await this.agirSur(cle);
      } finally {
        this._enCours = false;
      }
    },
    /** Agit sur le conseil choisi, après avoir recalculé l'état pour ne pas agir sur du périmé. */
    async agirSur(/** @type {string} */ cle) {
      /* Recalcul avant l'action : une carte ne doit pas agir sur un état devenu périmé. */
      const contexte = await this.contexte(false),
        x = this.conseils(contexte).find(conseil => conseil.cle === cle);
      if (!x || !this.corps?.isConnected) return this.actualiser();
      if (x.action === "dossier") {
        if (await Dossier.choisir()) this.actualiser(true);
        return;
      }
      /* action du registre : faite ici, le panneau reste ouvert sur son compte rendu (« Ce que j'ai fait », Annuler) */
      if (x.action === "registre") {
        if (!x.bouton) return;
        try {
          await Actions.executer(
            /** @type {import("../coeur/actions.js").PropositionPrete} */ (x.proposition),
            contexte
          );
        } catch (e) {
          Crochets.signaler("action:" + x.regle, e);
        }
        await this.actualiser(true);
        $("#assistantActualiser", this.corps)?.focus();
        return;
      }
      this.retour = false;
      this.suiteConseils = true;
      Panneaux.fermer("assistant");
      ouvrirLEcranDuConseil(x);
    },
    /* geste d'une carte du registre : il ouvre l'écran concerné, comme les boutons des conseils d'avant */
    async geste(/** @type {string} */ cle, /** @type {number} */ k) {
      const contexte = await this.contexte(false),
        geste = this.conseils(contexte).find(conseil => conseil.cle === cle)?.gestes?.[k];
      if (!geste || !this.corps?.isConnected) return this.actualiser();
      this.retour = false;
      this.suiteConseils = true;
      Panneaux.fermer("assistant");
      await geste.faire();
    },
  })
);

/* Assistant sans IA : règles explicites, aucune écriture du plan ni du bilan.
   Ressources vérifiées à l'ouverture / Actualiser. Panneau fermé : les conseils sont recalculés chaque minute pour la
   pastille de l’ampoule (sans son ni ouverture automatique, accord du 12 novembre 2026), avec le cache des pièces jointes.
   Aucune note, aucun prénom ni résultat individuel dans les conseils, la pastille ou le point du jour.
   Les modules déclarent leurs actions dans le registre (coeur/actions.js) : l'assistant
   les montre en cartes (bouton qui fait, gestes qui ouvrent), en gestes sous le point du jour, et tient le journal
   « Ce que j'ai fait ». Rien n'est fait seul sauf les actions réglées sur « Automatique » par l'enseignant.
   Couche : haut (accompagnement/). Emploie le moteur des tutoriels (assistant-tutoriels.js : s'y inscrit), les visites
     guidées (Tour), la démonstration, les Réglages, la recherche commune (y déclare sa source « actions ») et le socle ;
     sa partie assistant-conseils.js (contexte, sonde, conseils, point du jour) ; employé par demarrage/ et les tutoriels.
   Données : écrit la section « assistant » des préférences (conseils masqués, « plus tard ») : le seul module qui l'écrit ;
     lit la clé du navigateur PREFIXE_DES_CLES + « -rg-rubrique » (rubrique des Réglages de la session).
   Accroches : écoute « panneau:fermeture », « dossier:branche », « dossier:recharge », « rafraichir », « edt:change »,
     « vue:affichee », « tableau:rendu », « rituels:rendu », « panneau:ouvert » ; signale « action:… » et
     « action:annuler » ; Cadence.chaque(60) recalcule la pastille. */
import { carteDeConseilHtml, sSiPlusieurs } from "./assistant-cartes.js";
import { AideAssistant } from "./assistant-tutoriels.js";
import { Recherche } from "./recherche.js";
import { Tour } from "./visites-guidees.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Actions } from "../coeur/actions.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { Crochets } from "../coeur/crochets.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule } from "../coeur/temps.js";
import { Presentation } from "../documents/presentation.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";

/** Un conseil de l'assistant : sa clé (règle, date, demi-journée), la règle qu'on peut masquer, sa priorité, sa carte
 *  (titre, raison, bouton, pictogramme), ce que fait son bouton (action : un écran à ouvrir, ou « registre » pour une
 *  action du registre, dont la proposition « o » est gardée pour la faire) et ses gestes.
 *  @typedef {{cle: string, regle: string, priorite: number, titre?: string, raison?: string, bouton?: ?string,
 *    action: string, date: string, gestes?: GesteDAction[], icone?: string, proposition?: PropositionPrete}} ConseilDeAssistant */
/** @typedef {import("../coeur/actions.js").GesteDAction} GesteDAction */
/** @typedef {import("../coeur/actions.js").PropositionPrete} PropositionPrete */
/** @typedef {import("./assistant-conseils.js").ContexteConseils} ContexteConseils */
/** Les réglages de l'assistant : règles masquées, conseils remis à plus tard (clé du conseil → échéance en ms). @typedef {{masques: string[],
 *  plusTard: Record<string, number>}} ReglagesDeLAssistant */
/** Ce que l'assistant sait faire : le cœur (ce module) et les membres de ses parties, qui entrent par declarerPartie
 *  (le contexte et les conseils : assistant-conseils.js ; le journal, la pastille et les gestes : assistant-actions.js ;
 *  le volet : assistant-volet.js).
 *  @typedef {CoeurDeLAssistant & import("./assistant-conseils.js").MembresDesConseils
 *    & import("./assistant-actions.js").MembresDesGestesDeLAssistant
 *    & import("./assistant-volet.js").MembresDuVolet} MembresDeLAssistant */
/** Les membres écrits dans ce module : l'état du volet, les réglages, la languette, la fermeture et le dessin des conseils.
 *  @typedef {{declarerPartie: (partie: PartieDObjet<MembresDeLAssistant>) => void, retablir: (etat: EtatDe<MembresDeLAssistant>) => void,
 *  REGLES: string[], PASTILLE: number, sequence: number, retour: boolean, liste: ConseilDeAssistant[],
 *  corps: ElementDePage | null, documents: ?import("./assistant-conseils.js").DocumentsVerifies, voirTout: boolean,
 *  signal: number, _signalEnCours: boolean, restreint: () => boolean, prefs: () => ReglagesDeLAssistant,
 *  retenir: (modifier: (reglages: ReglagesDeLAssistant) => void) => void, onglet: string, recherche: string, filtre: string,
 *  categorie: string, situation: string, suiteConseils: boolean, temporaire: boolean,
 *  _fermeture: ReturnType<typeof setTimeout> | number, _echap: boolean, init: () => void, ecouterLeDocument: () => void,
 *  focus: () => void, chercher: () => void, garder: (oui: boolean) => void, fermerBientot: () => void,
 *  fermer: (revenir?: boolean) => void,
 *  perime: (jeton: number, conteneur: Element, dir: ?DossierDeLaClasse, remp: boolean) => boolean,
 *  actualiser: (verifier?: boolean) => Promise<void>, aucunConseilHtml: (contexte: ContexteConseils) => MorceauHtml,
 *  piedHtml: (contexte: ContexteConseils, prefs: ReglagesDeLAssistant, instant: number,
 *  disponibles: ConseilDeAssistant[], vis: ConseilDeAssistant[]) => MorceauHtml, dessiner: (contexte: ContexteConseils) => void,
 *  disponibles: (liste: ConseilDeAssistant[]) => ConseilDeAssistant[]}} CoeurDeLAssistant */

/** Les membres de l'Assistant écrits dans ce fichier. */
/** @satisfies {CoeurDeLAssistant & ThisType<MembresDeLAssistant>} */
const coeurDeLAssistant = {
  /** Ajoute à l'Assistant les membres d'une partie écrite dans un autre fichier (assistant-conseils.js : le contexte, la
   *  sonde, les conseils, le point du jour) ; une partie ajoute, elle ne remplace pas. @param {PartieDObjet<MembresDeLAssistant>} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Assistant.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {EtatDe<MembresDeLAssistant>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /* toutes les règles qui émettent un conseil : chacune peut être masquée (avant le 12 novembre, « version » et
 « edt-excel » manquaient : « Masquer ce conseil » les laissait revenir aussitôt) */
  REGLES: ["dossier", "appel", "rappels", "documents", "preparation", "version", "edt-excel"], // « bilan » et « reprises » : actions du registre (preparer/apres-classe.js)
  /* priorité à partir de laquelle un conseil allume la pastille de l’ampoule (la préparation du prochain jour, presque
 toujours proposée, et l'emploi du temps Excel ne l'allument pas) */
  PASTILLE: 55,
  sequence: 0,
  retour: true,
  liste: [],
  corps: null,
  documents: null,
  voirTout: false,
  signal: 0,
  _signalEnCours: false,
  restreint() {
    return Remplacant.restreint();
  },
  /** Les réglages de l'assistant (conseils masqués, remis à plus tard), nettoyés des règles disparues. */
  prefs() {
    const sauvegarde = Prefs.lire().assistant || {};
    return {
      masques: (sauvegarde.masques || []).filter(
        (/** @type {string} */ cle) => this.REGLES.includes(cle) || Actions.trouver(cle)
      ),
      plusTard: sauvegarde.plusTard || {},
    };
  },
  /** Modifie les réglages de l'assistant (fonction donnée) et les enregistre, en oubliant les « plus tard » échus. */
  retenir(modifier) {
    const prefsAssistant = this.prefs(),
      instant = maintenant().getTime();
    prefsAssistant.plusTard = Object.fromEntries(
      Object.entries(prefsAssistant.plusTard).filter(([, echeance]) => Number.isFinite(echeance) && echeance > instant)
    );
    modifier(prefsAssistant);
    Prefs.ecrire({ assistant: prefsAssistant });
  },
  onglet: "apprendre",
  recherche: "",
  filtre: "contexte",
  categorie: "",
  situation: "",
  suiteConseils: false,
  temporaire: false,
  _fermeture: 0,
  _echap: false,
  /** Pose la languette de l'assistant au bord de l'écran et branche son survol et son clic, puis Ctrl+K (ou ⌘K) : la
   *  recherche commune, depuis n'importe quel écran (audit de l'assistant). */
  init() {
    if ($("#assistantPoignee")) return;
    // la languette, posée une seule fois au bord de l'écran
    const poignee = el(
      "button",
      {
        id: "assistantPoignee",
        type: "button",
        "aria-label": "Ouvrir l’assistant",
        title: "Assistant · survoler pour consulter, cliquer pour garder ouvert",
        "aria-controls": "panneau-assistant",
        "aria-expanded": "false",
      },
      svg("assistant")
    );
    document.body.append(poignee);
    // un clic garde l'assistant ouvert ; un survol à la souris l'ouvre le temps de le consulter
    poignee.onclick = () => {
      if ($("#panneau-assistant") && this.temporaire) {
        this.garder(true);
        this.focus();
      } else this.ouvrir();
    };
    poignee.addEventListener("pointerenter", evenement => {
      clearTimeout(this._fermeture);
      if (
        evenement.pointerType === "mouse" &&
        !evenement.buttons &&
        !this._echap &&
        AccesRapides.survolPossible() &&
        !Tour.actif &&
        !Presentation.actif &&
        !$(".fondDeDialogue")
      )
        this.ouvrir(true);
    });
    poignee.addEventListener("pointerleave", evenement => {
      this._echap = false;
      if (evenement.pointerType === "mouse") this.fermerBientot();
    });
    poignee.addEventListener("focusout", () => this.fermerBientot());
    // le reste vaut pour tout le document
    this.ecouterLeDocument();
  },
  /** Branche sur tout le document ce qui vaut hors de la languette : un clic ailleurs referme l'assistant, Ctrl+K (ou
   *  ⌘K) ouvre la recherche commune, Échap le referme. */
  ecouterLeDocument() {
    document.addEventListener(
      "pointerdown",
      evenement => {
        if (
          $("#panneau-assistant") &&
          !(
            /** @type {Element} */ (evenement.target).closest(
              "#panneau-assistant,#assistantPoignee,.fondDeDialogue,#tourBulle"
            )
          )
        )
          this.fermer(false); // la bulle d'un tutoriel qui montre l'assistant ne le referme pas
      },
      true
    );
    document.addEventListener(
      "keydown",
      evenement => {
        if (
          !(evenement.ctrlKey || evenement.metaKey) ||
          evenement.altKey ||
          evenement.shiftKey ||
          evenement.key.toLowerCase() !== "k" ||
          !demarre ||
          Tour.actif ||
          Presentation.actif ||
          $(".fondDeDialogue")
        )
          return;
        evenement.preventDefault();
        this.chercher();
      },
      true
    );
    document.addEventListener(
      "keydown",
      evenement => {
        if (evenement.key !== "Escape" || !$("#panneau-assistant") || Tour.actif || $(".fondDeDialogue")) return;
        evenement.preventDefault();
        evenement.stopPropagation();
        this.fermer(true);
      },
      true
    );
  },
  /** Met le curseur dans le champ de recherche (ou sur « Actualiser » selon l'onglet). */
  focus() {
    $(
      this.onglet === "apprendre" ? "#assistantRecherche" : "#assistantActualiser",
      /** @type {ElementDePage} */ ($("#panneau-assistant"))
    )?.focus({
      preventScroll: true,
    });
  },
  /* ouvrir l'assistant sur la recherche, texte sélectionné (Ctrl+K) */
  chercher() {
    this.onglet = "apprendre";
    if (!$("#panneau-assistant")) this.ouvrir();
    else {
      this.garder(true);
      this.choisirOnglet("apprendre");
    }
    const champ = /** @type {HTMLInputElement | null} */ ($("#assistantRecherche"));
    champ?.focus({ preventScroll: true });
    champ?.select();
  },
  /** Fixe l'assistant ouvert (oui) ou le laisse se refermer au survol. */
  garder(oui) {
    this.temporaire = !oui;
    clearTimeout(this._fermeture);
    const bouton = $("#assistantGarder");
    if (!bouton) return;
    bouton.classList.toggle("on", oui);
    bouton.setAttribute("aria-pressed", String(oui));
    bouton.title = oui ? "Revenir à l’ouverture au survol" : "Garder l’assistant ouvert";
    bouton.setAttribute("aria-label", bouton.title);
  },
  /** Referme l'assistant après un court délai, sauf si la souris ou le clavier y est encore. */
  fermerBientot() {
    clearTimeout(this._fermeture);
    if (!this.temporaire || !$("#panneau-assistant")) return;
    this._fermeture = setTimeout(() => {
      const volet = $("#panneau-assistant"),
        h = /** @type {ElementDePage} */ ($("#assistantPoignee"));
      if (
        !volet ||
        !this.temporaire ||
        volet.matches(":hover") ||
        h.matches(":hover") ||
        h.matches(":focus-visible") ||
        volet.querySelector(":focus-visible,input:focus,select:focus,textarea:focus") ||
        $(".fondDeDialogue")
      )
        return;
      this.fermer(false);
    }, 600);
  },
  /** Ferme le volet de l'assistant ; revenir remet le focus sur la languette. */
  fermer(revenir = true) {
    this.retour = revenir;
    this._echap = elementExige("#assistantPoignee").matches(":hover");
    clearTimeout(this._fermeture);
    Panneaux.fermer("assistant");
    if (revenir) elementExige("#assistantPoignee").focus({ preventScroll: true });
  },
  /** Dit si l'écran a changé depuis le début du calcul (autre calcul lancé, écran fermé, autre dossier, autre mode) :
   *  les conseils calculés ne sont alors plus à montrer. */
  perime(jeton, conteneur, dir, remp) {
    return jeton !== this.sequence || !conteneur.isConnected || dir !== Store.dir || remp !== this.restreint();
  },
  /** Recalcule les conseils et les redessine, sauf si l'écran a changé entre-temps. */
  async actualiser(verifier = false) {
    const conteneur = this.corps;
    if (!conteneur?.isConnected || document.hidden || this.onglet !== "conseils") return;
    const jeton = ++this.sequence,
      dir = Store.dir,
      remp = this.restreint();
    const zone = /** @type {ElementDePage} */ ($("#assistantConseils", conteneur));
    zone.setAttribute("aria-busy", "true");
    try {
      let contexte = await this.contexte(verifier);
      if (await this.automatismes(contexte)) contexte = await this.contexte(false);
      if (this.perime(jeton, conteneur, dir, remp)) return;
      this.liste = this.conseils(contexte);
      this.dessiner(contexte);
    } catch (e) {
      if (jeton !== this.sequence || !conteneur.isConnected) return;
      console.warn("assistant", e);
      JournalErreurs.rattrapee(e, "assistant : conseils");
      zone.textContent = "Vérification impossible pour le moment. Cliquez sur Actualiser pour réessayer.";
    } finally {
      if (jeton === this.sequence && conteneur.isConnected) zone.setAttribute("aria-busy", "false");
    }
  },
  /* aucun conseil à montrer : ils attendent (remis à plus tard), ou il n'y a rien à signaler */
  aucunConseilHtml(contexte) {
    const titre = this.liste.length ? "Les conseils attendent votre retour." : "Rien à signaler pour le moment.";
    const texte = contexte.remp
      ? "En remplacement, seuls les rappels sont proposés. Le suivi de la classe reste à part."
      : "Les conseils dépendent des informations renseignées ; ils ne certifient pas que tout est prêt.";
    return html`<div class="assistantVide">${svg("assistant")}<h3>${titre}</h3><p>${texte}</p></div>`;
  },
  /* le pied des conseils : combien attendent ou sont masqués, réglages de l'assistant, Voir les autres, Réafficher */
  piedHtml(contexte, prefs, instant, disponibles, vis) {
    const reste = disponibles.length - vis.length,
      caches = this.liste.length - disponibles.length;
    const enAttente = reste ? `${reste} autre${sSiPlusieurs(reste)} conseil${sSiPlusieurs(reste)} en attente. ` : "";
    const masques = caches
      ? `${caches} conseil${sSiPlusieurs(caches)} masqué${sSiPlusieurs(caches)} ou remis à plus tard. `
      : "";
    const regler =
      !contexte.remp &&
      contexte.dossier &&
      !!Actions.liste.length &&
      html`<button class="btn" id="assistantRegler">${svg("reglages")} Ce que l’assistant peut faire…</button>`;
    let tout = "";
    if (reste)
      tout = html`<button class="btn" id="assistantTout">Voir ${reste > 1 ? `les ${reste} autres` : "l’autre"}</button>`;
    else if (this.voirTout && disponibles.length > 3)
      tout = html`<button class="btn" id="assistantTout">Voir seulement les trois premiers</button>`;
    const retablir =
      (prefs.masques.length || Object.values(prefs.plusTard).some(echeance => echeance > instant)) &&
      html`<button class="btn" id="assistantRetablir">Réafficher les conseils</button>`;
    return html`<p>${enAttente}${masques}Vous gardez la main sur chaque action.</p>
  ${regler}
  ${tout}
  ${retablir}`;
  },
  /** Dessine les conseils du jour, le point du jour et le journal dans l'onglet des conseils. */
  dessiner(contexte) {
    const conteneur = /** @type {ElementDePage} */ (this.corps),
      prefs = this.prefs(),
      instant = maintenant().getTime();
    // trois conseils d'abord ; « Voir les autres » montre le reste
    const disponibles = this.disponibles(this.liste),
      vis = this.voirTout ? disponibles : disponibles.slice(0, 3);
    this.poserPastille(disponibles);
    elementExige("#assistantDate", conteneur).textContent = majuscule(dateTexte(contexte.instant));
    this.dessinerPoint(contexte);
    const zone = /** @type {ElementDePage} */ ($("#assistantConseils", conteneur));
    // une carte par conseil, avec sa raison dépliable ; sans conseil, un message qui dit pourquoi
    zone.innerHTML = html`${
      vis.length ? vis.map(conseil => carteDeConseilHtml(conseil)) : this.aucunConseilHtml(contexte)
    }`;
    zone
      .querySelectorAll("[data-as-action]")
      .forEach(element => (element.onclick = () => this.agir(/** @type {string} */ (element.dataset.asAction))));
    zone
      .querySelectorAll("[data-as-geste]")
      .forEach(
        element =>
          (element.onclick = () => this.geste(element.dataset.asGeste ?? "", Number(element.dataset.gesteNumero)))
      );
    // le journal des actions, puis les boutons « Plus tard » (15 min) et « Masquer »
    this.dessinerJournal(contexte);
    zone.querySelectorAll("[data-as-tard]").forEach(
      element =>
        (element.onclick = () => {
          this.retenir(
            copie => (copie.plusTard[/** @type {string} */ (element.dataset.asTard)] = instant + 15 * 60000)
          );
          this.dessiner(contexte);
          elementExige("#assistantActualiser", conteneur).focus();
        })
    );
    zone.querySelectorAll("[data-as-masque]").forEach(
      element =>
        (element.onclick = () => {
          this.retenir(
            copie =>
              (copie.masques = [...new Set([...copie.masques, /** @type {string} */ (element.dataset.asMasque)])])
          );
          this.dessiner(contexte);
          elementExige("#assistantActualiser", conteneur).focus();
        })
    );
    // le pied du panneau : conseils en attente ou masqués, et de quoi les réafficher
    elementExige("#assistantPiedZone", conteneur).innerHTML =
      html`${this.piedHtml(contexte, prefs, instant, disponibles, vis)}`;
    $("#assistantTout", conteneur)?.addEventListener("click", () => {
      this.voirTout = !this.voirTout;
      this.dessiner(contexte);
      $("#assistantTout", conteneur)?.focus();
    });
    $("#assistantRegler", conteneur)?.addEventListener("click", () => this.reglerActions());
    $("#assistantRetablir", conteneur)?.addEventListener("click", () => {
      this.retenir(copie => {
        copie.masques = [];
        copie.plusTard = {};
      });
      this.dessiner(contexte);
      elementExige("#assistantActualiser", conteneur).focus();
    });
  },
  /** Les conseils à montrer : ni masqués ni remis à plus tard. */
  disponibles(liste) {
    const prefs = this.prefs(),
      instant = maintenant().getTime();
    return liste.filter(conseil => !prefs.masques.includes(conseil.regle) && !(prefs.plusTard[conseil.cle] > instant));
  },
};
/** L'assistant de classe : le volet (ouvrir, fermer, onglets Apprendre et Conseils), les conseils et le point du jour (assistant-conseils.js), le journal des actions, la pastille de l'ampoule. */
const Assistant = /** @type {MembresDeLAssistant} */ (
  /** @type {unknown} les parties ajoutent les autres membres à leur chargement */ (coeurDeLAssistant)
);
Crochets.sur("panneau:fermeture", (/** @type {string} */ id, /** @type {Element | null} */ panneau) => {
  if (id !== "assistant") return;
  clearTimeout(Assistant._fermeture);
  Assistant.temporaire = false;
  Assistant.sequence++;
  Assistant.corps = null;
  elementExige("#assistantPoignee").setAttribute("aria-expanded", "false");
  document.body.classList.remove("assistantOuvert");
  if (Assistant.retour && panneau?.contains(document.activeElement)) {
    elementExige("#assistantPoignee").focus();
  }
});
for (const nom of /** @type {const} */ (["dossier:branche", "dossier:recharge", "rafraichir"]))
  Crochets.sur(nom, () => {
    Assistant.documents = null;
    Assistant.actualiser();
    Assistant.signalerBientot();
  });
/* la pastille suit l'emploi du temps et ce qui se fait dans les fenêtres (appel, rappels…) une fois refermées */
Crochets.sur("edt:change", () => Assistant.signalerBientot());
Crochets.sur("vue:affichee", () => {
  AideAssistant.rendre();
  Assistant.actualiser();
});
for (const nom of /** @type {const} */ (["tableau:rendu", "rituels:rendu", "panneau:ouvert"]))
  Crochets.sur(nom, () => AideAssistant.rendre());
Crochets.sur("panneau:fermeture", () => {
  queueMicrotask(() => AideAssistant.rendre());
  Assistant.signalerBientot();
});
Cadence.chaque(
  60,
  () => {
    if (Assistant.corps?.isConnected) {
      if (!Assistant.corps.contains(document.activeElement)) Assistant.actualiser();
    } else Assistant.signaler();
  },
  { visible: true }
);

/* ---------- la recherche commune (recherche.js) : ce que l'assistant peut faire (registre coeur/actions.js) mène à ses
   conseils. Cette source est déclarée ici pour que la recherche n'importe pas
   l'assistant ; c'est toujours la dernière source déclarée. ---------- */
Recherche.declarer({
  id: "actions",
  nom: "Assistant",
  /** Les actions de l'assistant proposées dans la recherche générale. */
  elements() {
    return /** @type {Array<{id: string, nom: string, description: string, icone: string, remplacant?: boolean}>} */ (
      Actions.liste
    ).map(action => ({
      cle: "x:" + action.id,
      nom: action.nom,
      desc: action.description,
      icone: action.icone,
      prive: !action.remplacant,
      /** Ouvre l'assistant sur l'onglet des conseils. */
      ouvrir: () => {
        Assistant.retablir({ onglet: "conseils" });
        if ($("#panneau-assistant")) Assistant.choisirOnglet("conseils");
        else Assistant.ouvrir();
      },
    }));
  },
});
/* le moteur des tutoriels lit l'état de l'assistant et le rouvre à la fin d'un tutoriel : inscription */
AideAssistant.declarerAssistant(Assistant);

export { Assistant };

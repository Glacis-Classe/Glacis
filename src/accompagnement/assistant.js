/* Assistant sans IA : règles explicites, aucune écriture du plan ni du bilan.
   Ressources vérifiées à l'ouverture / Actualiser. Panneau fermé : les conseils sont recalculés chaque minute pour la
   pastille de l’ampoule, avec le cache des pièces jointes.
   Aucune note, aucun prénom ni résultat individuel dans les conseils, la pastille ou le point du jour.
   Les modules déclarent leurs actions dans le registre (coeur/actions.js) : l'assistant
   les montre en cartes (bouton qui fait, gestes qui ouvrent), en gestes sous le point du jour, et tient le journal
   « Ce que j'ai fait ». Rien n'est fait seul sauf les actions réglées sur « Automatique » par l'enseignant.
   Couche : haut (accompagnement/). Emploie le moteur des tutoriels (assistant-tutoriels.js : s'y inscrit), les visites
     guidées (Tour), la démonstration, les Réglages, la recherche commune (y déclare sa source « actions ») et le socle ;
     sa partie assistant-conseils.js (contexte, sonde, conseils, point du jour) ; employé par demarrage/ et les tutoriels.
   Données : écrit la section « assistant » des préférences (conseils masqués, « plus tard ») : le seul module qui l'écrit ;
     lit la clé du navigateur MC + « -rg-rubrique » (rubrique des Réglages de la session).
   Accroches : écoute « panneau:fermeture », « dossier:branche », « dossier:recharge », « rafraichir », « edt:change »,
     « vue:affichee », « tableau:rendu », « rituels:rendu », « panneau:ouvert » ; signale « action:… » et
     « action:annuler » ; Cadence.chaque(60) recalcule la pastille. */
import { DEMO, MC } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { demarre } from "../coeur/application.js";
import { Cadence } from "../coeur/cadence.js";
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, heureTexte, maintenant, majuscule } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { Dossier, Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Actions } from "../coeur/actions.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Mouv } from "../coeur/animations.js";
import { AccesRapides } from "../coeur/acces-rapides.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Presentation } from "../documents/presentation.js";
import { Apercu } from "../journee/deroule.js";
import { Appel } from "../eleves/appel.js";
import { PanneauAppel } from "../eleves/panneau-eleves.js";
import { Remplacant } from "../remplacant/mode-remplacant.js";
import { Rappels } from "../entete/rappels.js";
import { Preparer } from "../preparer/preparer.js";
import { Demonstration } from "./demonstration.js";
import { Tour } from "./visites-guidees.js";
import { ouvrirReglages, RubriquesReglages } from "./reglages.js";
import { Recherche } from "./recherche.js";
import { AideAssistant } from "./assistant-tutoriels.js";

/* une ligne du réglage « Ce que l'assistant peut faire » : l'action et ses modes possibles */
function ligneDuReglageHtml(action) {
  const modesHtml = ["non", "proposer", "auto"]
    .filter(mode => mode === "non" || action.niveaux.includes(mode))
    .map(mode => {
      const nomDuModeHtml =
        mode === "proposer" && typeof action.faire !== "function" ? "Signaler" : Actions.MODES[mode];
      return (
        `<button class="btn${Actions.mode(action) === mode ? " on" : ""}" data-mode="${mode}" ` +
        `aria-pressed="${Actions.mode(action) === mode}">${nomDuModeHtml}</button>`
      );
    })
    .join("");
  return (
    `<div class="asReglL" data-action="${action.id}"><div class="asReglT"><b>${svg(action.icone)} ${esc(action.nom)}</b>` +
    `<small>${esc(action.description)}</small></div>
      <div class="boutonsSegmentes" role="group" aria-label="${esc(action.nom)}">${modesHtml}</div></div>`
  );
}
/* l'écran qu'ouvre le bouton d'un conseil : l'appel, les rappels, Préparer, ou les mises à jour des Réglages */
function ouvrirLEcranDuConseil(x) {
  if (x.action === "appel") {
    Appel.retablir({ demi: null });
    const fenetre = $("#p-appel");
    if (fenetre) {
      Panneaux.devant(fenetre);
      PanneauAppel.rendre();
    } else PanneauAppel.ouvrir();
  } else if (x.action === "rappels") {
    const fenetre = $("#p-rappels");
    if (fenetre) Panneaux.devant(fenetre);
    else Rappels.ouvrir();
  } else if (x.action === "preparer") Preparer.ouvrir("jour", dateDuTexte(x.date));
  else if (x.action === "edt") Preparer.ouvrir("type");
  else if (x.action === "majs") {
    try {
      sessionStorage.setItem(MC + "-rg-rubrique", "systeme");
    } catch {}
    if ($("#p-reglages")) RubriquesReglages.montrer(null, "systeme");
    else ouvrirReglages();
  }
}
/* « s » quand il y en a plusieurs */
function sSiPlusieurs(nombre) {
  return nombre > 1 ? "s" : "";
}
/* l'icône d'un conseil sans icône à lui, selon sa règle */
const ICONES_DES_REGLES = new Map([
  ["appel", "eleves"],
  ["documents", "dossier"],
  ["version", "actualiser"],
]);
/* la carte d'un conseil : titre, raison dépliable, bouton d'action ou gestes, Plus tard et Masquer */
function carteDeConseilHtml(conseil) {
  const icone = conseil.icone || (ICONES_DES_REGLES.get(conseil.regle) ?? "assistant");
  const boutonHtml = conseil.bouton
    ? `<button class="btn actionPrincipale asAction" data-as-action="${esc(conseil.cle)}">${esc(conseil.bouton)}</button>`
    : "";
  const gestesHtml = conseil.gestes?.length
    ? `<div class="asGestes">${conseil.gestes.map((geste, indice) => boutonDeGesteHtml(conseil, geste, indice)).join("")}</div>`
    : "";
  return (
    `<article class="asCarte" data-as="${conseil.regle}"><div class="asCarteH">${svg(icone)}<h3>${esc(conseil.titre)}</h3></div>
      <details><summary>Pourquoi ce conseil ?</summary><p>${esc(conseil.raison)}</p></details>${boutonHtml}
      ${gestesHtml}
      <div class="asChoix"><button class="btn" data-as-tard="${conseil.cle}" title="Reproposer ce conseil dans 15 minutes">` +
    `Plus tard · 15 min</button><button class="btn" data-as-masque="${conseil.regle}">Masquer ce conseil</button></div></article>`
  );
}
/* un geste d'un conseil (le premier est le bouton principal quand le conseil n'a pas de bouton d'action) */
function boutonDeGesteHtml(conseil, geste, indice) {
  return (
    `<button class="btn${!conseil.bouton && !indice ? " actionPrincipale asAction" : ""}" ` +
    `data-as-geste="${esc(conseil.cle)}" data-k="${indice}">${esc(geste.nom)}</button>`
  );
}
/* une ligne du journal « Ce que j'ai fait aujourd'hui » : heure, action, Annuler quand elle sait se défaire */
function ligneDuJournalHtml(conseil) {
  const moment = new Date(conseil.date);
  const annulerHtml = Actions.annulable(conseil)
    ? `<button class="btn" data-as-annuler="${conseil.n}">Annuler</button>`
    : "";
  return (
    `<li${conseil.annule ? ' class="annule"' : ""}><span><b>${heureTexte(moment.getHours() * 60 + moment.getMinutes())}</b> · ` +
    `${esc(conseil.texte)}${conseil.auto ? " (fait tout seul)" : ""}${conseil.annule ? " · annulé" : ""}</span>${annulerHtml}</li>`
  );
}
/** L'assistant de classe : le volet (ouvrir, fermer, onglets Apprendre et Conseils), les conseils et le point du jour (assistant-conseils.js), le journal des actions, la pastille de l'ampoule. */
const Assistant = {
  /** Ajoute à l'Assistant les membres d'une partie écrite dans un autre fichier (assistant-conseils.js : le contexte, la
   *  sonde, les conseils, le point du jour) ; une partie ajoute, elle ne remplace pas. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Assistant.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {object} etat */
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
      masques: (sauvegarde.masques || []).filter(cle => this.REGLES.includes(cle) || Actions.trouver(cle)),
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
  /** Pose la languette de l'assistant au bord de l'écran et branche son survol et son clic. */
  init() {
    if ($("#asPoignee")) return;
    const h = el(
      "button",
      {
        id: "asPoignee",
        type: "button",
        "aria-label": "Ouvrir l’assistant",
        title: "Assistant · survoler pour consulter, cliquer pour garder ouvert",
        "aria-controls": "p-assistant",
        "aria-expanded": "false",
      },
      svg("assistant")
    );
    document.body.append(h);
    h.onclick = () => {
      if ($("#p-assistant") && this.temporaire) {
        this.garder(true);
        this.focus();
      } else this.ouvrir();
    };
    h.addEventListener("pointerenter", evenement => {
      clearTimeout(this._fermeture);
      if (
        evenement.pointerType === "mouse" &&
        !evenement.buttons &&
        !this._echap &&
        AccesRapides.survolPossible() &&
        !Tour.actif &&
        !Presentation.actif &&
        !$(".dlgFond")
      )
        this.ouvrir(true);
    });
    h.addEventListener("pointerleave", evenement => {
      this._echap = false;
      if (evenement.pointerType === "mouse") this.fermerBientot();
    });
    h.addEventListener("focusout", () => this.fermerBientot());
    document.addEventListener(
      "pointerdown",
      evenement => {
        if ($("#p-assistant") && !evenement.target.closest("#p-assistant,#asPoignee,.dlgFond,#tourBulle"))
          this.fermer(false); // la bulle d'un tutoriel qui montre l'assistant ne le referme pas
      },
      true
    );
    /* Ctrl+K (ou ⌘K) : la recherche commune, depuis n'importe quel écran (audit de l'assistant) */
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
          $(".dlgFond")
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
        if (evenement.key !== "Escape" || !$("#p-assistant") || Tour.actif || $(".dlgFond")) return;
        evenement.preventDefault();
        evenement.stopPropagation();
        this.fermer(true);
      },
      true
    );
  },
  /** Met le curseur dans le champ de recherche (ou sur « Actualiser » selon l'onglet). */
  focus() {
    $(this.onglet === "apprendre" ? "#asRecherche" : "#asActualiser", $("#p-assistant"))?.focus({
      preventScroll: true,
    });
  },
  /* ouvrir l'assistant sur la recherche, texte sélectionné (Ctrl+K) */
  chercher() {
    this.onglet = "apprendre";
    if (!$("#p-assistant")) this.ouvrir();
    else {
      this.garder(true);
      this.choisirOnglet("apprendre");
    }
    const champ = $("#asRecherche");
    champ?.focus({ preventScroll: true });
    champ?.select();
  },
  /** Fixe l'assistant ouvert (oui) ou le laisse se refermer au survol. */
  garder(oui) {
    this.temporaire = !oui;
    clearTimeout(this._fermeture);
    const bouton = $("#asGarder");
    if (!bouton) return;
    bouton.classList.toggle("on", oui);
    bouton.setAttribute("aria-pressed", String(oui));
    bouton.title = oui ? "Revenir à l’ouverture au survol" : "Garder l’assistant ouvert";
    bouton.setAttribute("aria-label", bouton.title);
  },
  /** Referme l'assistant après un court délai, sauf si la souris ou le clavier y est encore. */
  fermerBientot() {
    clearTimeout(this._fermeture);
    if (!this.temporaire || !$("#p-assistant")) return;
    this._fermeture = setTimeout(() => {
      const volet = $("#p-assistant"),
        h = $("#asPoignee");
      if (
        !volet ||
        !this.temporaire ||
        volet.matches(":hover") ||
        h.matches(":hover") ||
        h.matches(":focus-visible") ||
        volet.querySelector(":focus-visible,input:focus,select:focus,textarea:focus") ||
        $(".dlgFond")
      )
        return;
      this.fermer(false);
    }, 600);
  },
  /** Ferme le volet de l'assistant ; revenir remet le focus sur la languette. */
  fermer(revenir = true) {
    this.retour = revenir;
    this._echap = $("#asPoignee").matches(":hover");
    clearTimeout(this._fermeture);
    Panneaux.fermer("assistant");
    if (revenir) $("#asPoignee").focus({ preventScroll: true });
  },
  /** Ouvre le volet de l'assistant (au survol ou au clic) et branche ses gestes. */
  ouvrir(survol = false) {
    clearTimeout(this._fermeture);
    if ($("#p-assistant")) {
      if (!survol) this.fermer();
      return;
    }
    this.temporaire = survol;
    this.retour = true;
    this.documents = null;
    /* Au survol, hors de la Journée : les tutoriels de l'écran affiché, s'il y en a. Sur la Journée, le dernier onglet
       choisi reste (les conseils du jour y ont leur place) ; une ouverture au clic le garde aussi, de même que la
       première ouverture après l'action d'un conseil (on revient chercher le conseil suivant). */
    if (
      survol &&
      !this.suiteConseils &&
      AideAssistant.contexte().cle !== "journee" &&
      AideAssistant.pourEcran().length
    ) {
      this.onglet = "apprendre";
      this.filtre = "contexte";
      this.recherche = "";
    }
    this.suiteConseils = false;
    this.voirTout = false;
    const volet = el("aside", {
      id: "p-assistant",
      class: "asVolet",
      role: "dialog",
      "aria-label": "Assistant de classe",
    });
    volet.innerHTML = this.htmlVolet();
    document.body.append(volet);
    this.corps = $("#asSuivi", volet);
    document.body.classList.add("asOuvert");
    $("#asPoignee").setAttribute("aria-expanded", "true");
    this.brancherVolet(volet);
    this.marquerOnglet();
    this.choisirOnglet(this.onglet);
    this.garder(!survol);
    this.animerOuverture(volet);
    if (!survol) this.focus();
  },
  /* ouvrir, 1 : le volet (en-tête, onglets Apprendre et Conseils, recherche, filtres, liste, point du jour, conseils, journal) */
  htmlVolet() {
    const demoHtml =
      DEMO || this.restreint()
        ? ""
        : `<div class="asDemo"><button class="btn" id="asDemo" title="Une classe fictive pour tout essayer : ` +
          `vos clics sont réels, rien n’est enregistré">${svg("eleves")} Classe de démonstration</button></div>`;
    return (
      `<header class="asEntete"><div><h2>Un coup de main ?</h2><p id="asSituation"></p></div>` +
      `<div class="asCommandes">` +
      `<button class="btn" id="asGarder" title="Garder l’assistant ouvert" aria-label="Garder l’assistant ouvert" aria-pressed="false">${svg("epingle")}</button>` +
      `<button class="btn" id="asReplier" title="Replier l’assistant" aria-label="Replier l’assistant">${svg("fermer")}</button>` +
      `</div></header>
      <nav class="asOnglets" aria-label="Rôle de l’assistant">` +
      `<button class="btn" data-as-onglet="apprendre" aria-controls="asApprendre">Apprendre</button>` +
      `<button class="btn" data-as-onglet="conseils" aria-controls="asSuivi">Conseils</button></nav>
      <section id="asApprendre" class="asApprendre"><div class="asRechercheZone">
        <label class="asRecherche">` +
      `<span class="assistantTexteMasque">Chercher un écran, un outil, un réglage ou un tutoriel</span>` +
      `<input type="search" id="asRecherche" placeholder="Chercher un écran, un outil, un tutoriel…" autocomplete="off" aria-keyshortcuts="Control+K">` +
      `</label>
        <div class="asFiltres"><button class="btn" data-as-filtre="contexte">Cet écran</button><button class="btn" data-as-filtre="tout">Tout explorer</button></div>
        <label class="asCategorie" id="asCategorieLabel"><span class="assistantTexteMasque">Rubrique</span><select id="asCategorie"></select></label>
        <p id="asNombre" class="asNombre" role="status"></p></div><div id="asGuides" class="asListeGuides"></div><p id="asMessage" class="asMessage" role="status"></p>
        ${demoHtml}</section>
      <section id="asSuivi" class="asCorps" hidden><div class="asBar"><span id="asDate"></span>` +
      `<button class="btn" id="asActualiser">${svg("actualiser")} Actualiser</button></div>` +
      `<section id="asPoint" class="asPoint" aria-label="Le point du jour" hidden></section><div class="asIntro">` +
      `<h3>Les conseils du jour</h3><p>À partir de ce qui est renseigné dans Glacis.</p></div>` +
      `<div id="asConseils" aria-busy="false"></div>` +
      `<section id="asJournal" class="asJournal" aria-label="Ce que j’ai fait aujourd’hui" hidden></section>` +
      `<div class="asPied" id="asPied"></div></section>`
    );
  },
  /* ouvrir, 2 : les gestes du volet (replier, garder, survol, actualiser, démonstration, onglets, filtres, recherche, rubrique, Échap) */
  brancherVolet(volet) {
    $("#asReplier", volet).onclick = () => this.fermer();
    $("#asGarder", volet).onclick = () => this.garder(this.temporaire);
    volet.addEventListener("pointerenter", () => clearTimeout(this._fermeture));
    volet.addEventListener("pointerleave", evenement => {
      if (evenement.pointerType === "mouse") this.fermerBientot();
    });
    volet.addEventListener("focusout", () => this.fermerBientot());
    $("#asActualiser", volet).onclick = () => this.actualiser(true);
    $("#asDemo", volet)?.addEventListener("click", () => {
      this.retour = false;
      Panneaux.fermer("assistant");
      Demonstration.ouvrir();
    });
    volet
      .querySelectorAll("[data-as-onglet]")
      .forEach(bouton => (bouton.onclick = () => this.choisirOnglet(bouton.dataset.asOnglet)));
    volet.querySelectorAll("[data-as-filtre]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.filtre = bouton.dataset.asFiltre;
          AideAssistant.rendre();
        })
    );
    $("#asRecherche", volet).value = this.recherche;
    $("#asRecherche", volet).oninput = evenement => {
      this.recherche = evenement.target.value;
      AideAssistant.rendre();
    };
    $("#asRecherche", volet).addEventListener("keydown", evenement => {
      if (evenement.key === "Enter" && AideAssistant.acces.length) {
        evenement.preventDefault();
        AideAssistant.aller(0);
      }
    }); // Entrée : le premier accès direct
    $("#asCategorie", volet).innerHTML =
      `<option value="">Toutes les rubriques</option>` +
      Object.entries(AideAssistant.CATEGORIES)
        .map(([cle, nom]) => `<option value="${cle}">${esc(nom)}</option>`)
        .join("");
    $("#asCategorie", volet).value = this.categorie;
    $("#asCategorie", volet).onchange = evenement => {
      this.categorie = evenement.target.value;
      AideAssistant.rendre();
    };
    volet.addEventListener("keydown", evenement => {
      if (document.querySelector(".dlgFond") || Tour.actif) return;
      evenement.stopPropagation();
      if (evenement.key === "Escape") {
        evenement.preventDefault();
        this.fermer();
      }
    });
  },
  /* ouvrir, 3 : le volet sort de la languette (sauf mouvements réduits) */
  animerOuverture(volet) {
    if (Mouv.reduit()) return;
    const rectangle = volet.getBoundingClientRect(),
      h = $("#asPoignee").getBoundingClientRect();
    volet.style.transformOrigin = `${-rectangle.left}px ${h.top + h.height / 2 - rectangle.top}px`;
    volet.animate(
      [
        { opacity: 0, transform: "translateY(-50%) translateX(-2rem) scale(.76,.9)" },
        { opacity: 1, transform: "translateY(-50%) scale(1.015,1)", offset: 0.7 },
        { opacity: 1, transform: "translateY(-50%) scale(1)" },
      ],
      { duration: 420, easing: Mouv.doux }
    );
  },
  /** Affiche l'onglet choisi (apprendre ou conseils) et marque son bouton. */
  choisirOnglet(onglet) {
    this.onglet = onglet;
    $("#asApprendre").hidden = onglet !== "apprendre";
    $("#asSuivi").hidden = onglet !== "conseils";
    document.querySelectorAll("[data-as-onglet]").forEach(bouton => {
      const actif = bouton.dataset.asOnglet === onglet;
      bouton.classList.toggle("on", actif);
      bouton.setAttribute("aria-pressed", String(actif));
    });
    if (onglet === "apprendre") AideAssistant.rendre();
    else {
      $("#asSituation").textContent = "Les conseils du jour";
      this.actualiser(true);
    }
  },
  /** Recalcule les conseils et les redessine, sauf si l'écran a changé entre-temps. */
  async actualiser(verifier = false) {
    const conteneur = this.corps;
    if (!conteneur?.isConnected || document.hidden || this.onglet !== "conseils") return;
    const jeton = ++this.sequence,
      dir = Store.dir,
      remp = this.restreint();
    const zone = $("#asConseils", conteneur);
    zone.setAttribute("aria-busy", "true");
    try {
      let contexte = await this.contexte(verifier);
      if (await this.automatismes(contexte)) contexte = await this.contexte(false);
      if (jeton !== this.sequence || !conteneur.isConnected || dir !== Store.dir || remp !== this.restreint()) return;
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
    const titreHtml = this.liste.length ? "Les conseils attendent votre retour." : "Rien à signaler pour le moment.";
    const texteHtml = contexte.remp
      ? "En remplacement, seuls les rappels sont proposés. Le suivi de la classe reste à part."
      : "Les conseils dépendent des informations renseignées ; ils ne certifient pas que tout est prêt.";
    return `<div class="asVide">${svg("assistant")}<h3>${titreHtml}</h3><p>${texteHtml}</p></div>`;
  },
  /* le pied des conseils : combien attendent ou sont masqués, réglages de l'assistant, Voir les autres, Réafficher */
  piedHtml(contexte, prefs, instant, disponibles, vis) {
    const reste = disponibles.length - vis.length,
      caches = this.liste.length - disponibles.length;
    const enAttente = reste ? `${reste} autre${sSiPlusieurs(reste)} conseil${sSiPlusieurs(reste)} en attente. ` : "";
    const masques = caches
      ? `${caches} conseil${sSiPlusieurs(caches)} masqué${sSiPlusieurs(caches)} ou remis à plus tard. `
      : "";
    const reglerHtml =
      !contexte.remp && contexte.dossier && Actions.liste.length
        ? `<button class="btn" id="asRegler">${svg("reglages")} Ce que l’assistant peut faire…</button>`
        : "";
    let toutHtml = "";
    if (reste)
      toutHtml = `<button class="btn" id="asTout">Voir ${reste > 1 ? `les ${reste} autres` : "l’autre"}</button>`;
    else if (this.voirTout && disponibles.length > 3)
      toutHtml = `<button class="btn" id="asTout">Voir seulement les trois premiers</button>`;
    const retablirHtml =
      prefs.masques.length || Object.values(prefs.plusTard).some(echeance => echeance > instant)
        ? `<button class="btn" id="asRetablir">Réafficher les conseils</button>`
        : "";
    return `<p>${enAttente}${masques}Vous gardez la main sur chaque action.</p>
      ${reglerHtml}
      ${toutHtml}
      ${retablirHtml}`;
  },
  /** Dessine les conseils du jour, le point du jour et le journal dans l'onglet des conseils. */
  dessiner(contexte) {
    const conteneur = this.corps,
      prefs = this.prefs(),
      instant = maintenant().getTime();
    // trois conseils d'abord ; « Voir les autres » montre le reste
    const disponibles = this.disponibles(this.liste),
      vis = this.voirTout ? disponibles : disponibles.slice(0, 3);
    this.poserPastille(disponibles);
    $("#asDate", conteneur).textContent = majuscule(dateTexte(contexte.instant));
    this.dessinerPoint(contexte);
    const zone = $("#asConseils", conteneur);
    // une carte par conseil, avec sa raison dépliable ; sans conseil, un message qui dit pourquoi
    zone.innerHTML = vis.map(conseil => carteDeConseilHtml(conseil)).join("") || this.aucunConseilHtml(contexte);
    zone
      .querySelectorAll("[data-as-action]")
      .forEach(element => (element.onclick = () => this.agir(element.dataset.asAction)));
    zone
      .querySelectorAll("[data-as-geste]")
      .forEach(element => (element.onclick = () => this.geste(element.dataset.asGeste, +element.dataset.k)));
    // le journal des actions, puis les boutons « Plus tard » (15 min) et « Masquer »
    this.dessinerJournal(contexte);
    zone.querySelectorAll("[data-as-tard]").forEach(
      element =>
        (element.onclick = () => {
          this.retenir(copie => (copie.plusTard[element.dataset.asTard] = instant + 15 * 60000));
          this.dessiner(contexte);
          $("#asActualiser", conteneur).focus();
        })
    );
    zone.querySelectorAll("[data-as-masque]").forEach(
      element =>
        (element.onclick = () => {
          this.retenir(copie => (copie.masques = [...new Set([...copie.masques, element.dataset.asMasque])]));
          this.dessiner(contexte);
          $("#asActualiser", conteneur).focus();
        })
    );
    // le pied du panneau : conseils en attente ou masqués, et de quoi les réafficher
    $("#asPied", conteneur).innerHTML = this.piedHtml(contexte, prefs, instant, disponibles, vis);
    $("#asTout", conteneur)?.addEventListener("click", () => {
      this.voirTout = !this.voirTout;
      this.dessiner(contexte);
      $("#asTout", conteneur)?.focus();
    });
    $("#asRegler", conteneur)?.addEventListener("click", () => this.reglerActions());
    $("#asRetablir", conteneur)?.addEventListener("click", () => {
      this.retenir(copie => {
        copie.masques = [];
        copie.plusTard = {};
      });
      this.dessiner(contexte);
      $("#asActualiser", conteneur).focus();
    });
  },
  /** Les conseils à montrer : ni masqués ni remis à plus tard. */
  disponibles(liste) {
    const prefs = this.prefs(),
      instant = maintenant().getTime();
    return liste.filter(conseil => !prefs.masques.includes(conseil.regle) && !(prefs.plusTard[conseil.cle] > instant));
  },
  /* « Ce que j'ai fait aujourd'hui » : le journal du registre, avec Annuler quand l'action sait se défaire */
  dessinerJournal(contexte) {
    const zone = $("#asJournal", this.corps);
    if (!zone) return;
    const liste = contexte.remp ? [] : Actions.duJour(contexte.instant);
    zone.hidden = !liste.length;
    zone.innerHTML = liste.length
      ? `<h3>Ce que j’ai fait aujourd’hui</h3><ul>${liste.map(conseil => ligneDuJournalHtml(conseil)).join("")}</ul>`
      : "";
    zone.querySelectorAll("[data-as-annuler]").forEach(
      element =>
        (element.onclick = async () => {
          if (this._annulation) return;
          this._annulation = true;
          element.disabled = true;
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
          $("#asActualiser", this.corps)?.focus();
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
    if (this.restreint() || !(await Code.exiger("Ce que l’assistant peut faire"))) return;
    /** Le HTML d'une ligne du réglage : une action et ses modes possibles. */
    const ligne = action => ligneDuReglageHtml(action);
    await Dialogue.ouvrir(
      `<h3>Ce que l’assistant peut faire</h3>
      <p class="small">« Proposer » : l’assistant prépare, vous validez d’un clic, et « Ce que j’ai fait » permet d’annuler. ` +
        `« Automatique » (quand c’est sans risque) : il le fait seul et le note. L’appel n’est jamais validé à votre place.</p>
      <div class="asRegl">${Actions.liste.map(ligne).join("")}</div>
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-ok>Terminé</button></div>`,
      (dialogue, fermer) => {
        dialogue.classList.add("asReglD");
        dialogue.querySelectorAll("[data-mode]").forEach(
          bouton =>
            (bouton.onclick = () => {
              const ligneAction = bouton.closest("[data-action]");
              Actions.regler(ligneAction.dataset.action, bouton.dataset.mode);
              ligneAction.querySelectorAll("[data-mode]").forEach(element => {
                const actif = element === bouton;
                element.classList.toggle("on", actif);
                element.setAttribute("aria-pressed", String(actif));
              });
            })
        );
        $("[data-ok]", dialogue).onclick = () => fermer(true);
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
      h = $("#asPoignee");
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
    const bouton = $('#p-assistant [data-as-onglet="conseils"]'),
      n = this.signal;
    if (!bouton) return;
    const compte = n > 9 ? "9+" : n;
    bouton.innerHTML = `Conseils${n ? `<span class="asCompte" aria-hidden="true">${compte}</span>` : ""}`;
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
  async agir(cle) {
    if (this._enCours) return;
    this._enCours = true;
    try {
      await this.agirSur(cle);
    } finally {
      this._enCours = false;
    }
  },
  /** Agit sur le conseil choisi, après avoir recalculé l'état pour ne pas agir sur du périmé. */
  async agirSur(cle) {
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
        await Actions.executer(x.o, contexte);
      } catch (e) {
        Crochets.signaler("action:" + x.regle, e);
      }
      await this.actualiser(true);
      $("#asActualiser", this.corps)?.focus();
      return;
    }
    this.retour = false;
    this.suiteConseils = true;
    Panneaux.fermer("assistant");
    ouvrirLEcranDuConseil(x);
  },
  /* geste d'une carte du registre : il ouvre l'écran concerné, comme les boutons des conseils d'avant */
  async geste(cle, k) {
    const contexte = await this.contexte(false),
      geste = this.conseils(contexte).find(conseil => conseil.cle === cle)?.gestes?.[k];
    if (!geste || !this.corps?.isConnected) return this.actualiser();
    this.retour = false;
    this.suiteConseils = true;
    Panneaux.fermer("assistant");
    await geste.faire();
  },
};
Crochets.sur("panneau:fermeture", (id, panneau) => {
  if (id !== "assistant") return;
  clearTimeout(Assistant._fermeture);
  Assistant.temporaire = false;
  Assistant.sequence++;
  Assistant.corps = null;
  $("#asPoignee").setAttribute("aria-expanded", "false");
  document.body.classList.remove("asOuvert");
  if (Assistant.retour && panneau?.contains(document.activeElement)) {
    $("#asPoignee").focus();
  }
});
for (const nom of ["dossier:branche", "dossier:recharge", "rafraichir"])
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
for (const nom of ["tableau:rendu", "rituels:rendu", "panneau:ouvert"]) Crochets.sur(nom, () => AideAssistant.rendre());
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
    return Actions.liste.map(action => ({
      cle: "x:" + action.id,
      nom: action.nom,
      desc: action.description,
      icone: action.icone,
      prive: !action.remplacant,
      /** Ouvre l'assistant sur l'onglet des conseils. */
      ouvrir: () => {
        Assistant.retablir({ onglet: "conseils" });
        if ($("#p-assistant")) Assistant.choisirOnglet("conseils");
        else Assistant.ouvrir();
      },
    }));
  },
});
/* le moteur des tutoriels lit l'état de l'assistant et le rouvre à la fin d'un tutoriel : inscription */
AideAssistant.declarerAssistant(Assistant);

export { Assistant };

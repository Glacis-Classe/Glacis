/* Cantine : appel du jour, inscriptions à l'avance, historique.
   Chaque jour : la liste des élèves qui mangent est dans suivi/AAAA-MM-JJ.json (champ « cantine »).
     reglages/cantine.json : listes habituelles par jour de la semaine + inscriptions à l'avance par date.
   Couche : fonctions (eleves/). Emploie coeur/ et calendrier/ (dont le prochain jour de classe : Cal.prochainJourDeClasse,
     inscrit par journee/edt-modele.js) ; employée par l'appel et la classe.
   Données : écrit cantine (reglages/cantine.json : habitudes, inscriptions) et la section « cantine » du fichier du
     jour (ecrireJour) ; l'historique du mois corrige les jours passés (code demandé s'il est défini).
   Accroches : déclare l'action « Cantine du jour » de l'assistant (Actions.declarer : valide la liste proposée une
     fois l'appel du matin validé) ; Cantine.retirerEleve suit la classe ; déclare ses
     prénoms (PrenomsSuivis). */
import { Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { DonneesFermees } from "../coeur/donnees-fermees.js";
import { DOSSIER_NOM, ModeRemplacant, PREFIXE_DES_CLES } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, heureTexte, JOURS, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { absents, ecrireJour, eleves } from "./eleves-et-appel.js";
import { prenomsRemplaces, PrenomsSuivis } from "./prenoms-suivis.js";

/** Ce que la proposition de la cantine lit de la situation de l'assistant : la date, l'appel et la cantine, le moment.
 *  @typedef {{date: string, etat?: import("../accompagnement/assistant-conseils.js").EtatDeLaSonde,
 *    moment?: string}} SituationDeLaCantine */
/** La cantine d'un jour (section « cantine » du fichier du jour) : la liste des élèves, si elle est validée, l'heure du
 *  dernier enregistrement. @typedef {{liste?: string[], valide?: boolean, maj?: string}} CantineDuJour */
/** Les listes de cantine (reglages/cantine.json) : la liste habituelle de chaque jour de la semaine, et les
 *  inscriptions à l'avance par date. @typedef {{habitudes?: Object<string, string[]>, inscriptions?: Object<string, string[]>}} DonneesDeLaCantine */
/** Les membres que Cantine a dès ce module (les écrans « Inscrire à l'avance » et « Historique » s'y ajoutent : leurs
 *  modules décrivent leurs membres).
 *  @typedef {{onglet: string, dateI: ?Date, moisH: ?Date, selectionHistorique: ?string, corps?: ?HTMLElement,
 *    retablir: (etat: EtatDe<CantineComplete>) => void, declarerPartie: (partie: object) => void, cle: (date: Date) => string,
 *    habitudes: () => Object<string, string[]>, inscriptions: () => Object<string, string[]>, nomJour: (date?: Date) => string,
 *    etat: (date?: Date) => ?CantineDuJour, liste: (date?: Date) => ?string[],
 *    source: (date?: Date) => ?("appel"|"inscription"|"habitude"), ecrire: (liste: string[], valide: boolean, date?: Date) => void,
 *    retirerEleve: (n: string) => void, memoriser: (nomDuJour: string, liste: string[]) => void,
 *    inscrire: (date: Date, liste: ?string[]) => void, nombre: () => ?number, rendreChip: () => void,
 *    ouvrir: (onglet?: string) => void, bulles: () => Array<{sur: string, texte: string}>, rendre: () => void,
 *    puces: (cont: HTMLElement, liste: string[], abs: string[], clic: (nom: string) => void) => void,
 *    rendreAppel: (zone: HTMLElement) => void}} MembresDuCoeurDeCantine */
/** Cantine avec ses écrans : ce qu'un module qui l'emploie y trouve, et ce que « this » désigne dans chaque méthode.
 *  @typedef {MembresDuCoeurDeCantine & import("./cantine-inscriptions.js").MembresDesInscriptions &
 *    import("./cantine-historique.js").MembresDeLHistorique} CantineComplete */

/* le message d'état de l'appel du jour : validé, pré-rempli (inscriptions ou liste habituelle), enregistré sans être validé, pas fait */
/** @param {?CantineDuJour} etatDuJour @param {?string} source @param {string} heure @param {string} endroit @param {string} nomDuJour @returns {string} HTML */
function statutDuJourHtml(etatDuJour, source, heure, endroit, nomDuJour) {
  if (etatDuJour?.valide)
    return html`<span class="cantineStatut ok">✓ Appel validé à ${heure}, enregistré ${endroit}</span>`;
  const attention = (/** @type {string} */ avertissement) =>
    html`<span class="cantineStatut cantineStatutAttention">${avertissement}</span>`;
  if (source === "inscription")
    return attention("Pré-rempli avec les inscriptions prévues pour aujourd'hui : vérifiez puis validez.");
  if (source === "habitude")
    return attention(`Pré-rempli avec la liste habituelle du ${nomDuJour} : vérifiez puis validez.`);
  if (etatDuJour) return attention(`Enregistré automatiquement à ${heure}. Pensez à valider.`);
  return html`<span class="cantineStatut">Pas encore fait aujourd'hui.</span>`;
}
/* « · 2 absents » après le bilan du jour, ou rien quand personne n'est absent */
/** @param {number} nombre les absents @returns {string} */
function absentsDuJourTexte(nombre) {
  if (!nombre) return "";
  return ` · ${nombre} absent${nombre > 1 ? "s" : ""}`;
}
/** La cantine : appel du jour, listes habituelles, inscriptions à l'avance, historique du mois. `Cantine.rendre`
 *  redessine l'écran ; `retirerEleve` suit les changements de la classe. */
const Cantine = /** @type {CantineComplete & ThisType<CantineComplete>} */ ({
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (règle « chacun chez soi »). @param {EtatDe<CantineComplete>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Une partie de Cantine écrite dans un autre module (les écrans « Inscrire » et « Historique ») y ajoute ses membres ;
   *  elle ne peut pas en remplacer un (règle « chacun chez soi »). @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`Cantine.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
  onglet: "appel",
  dateI: null,
  moisH: null,
  selectionHistorique: null,
  cle(date) {
    return "jour:" + texteDeLaDate(date);
  },
  habitudes() {
    return Store.get("cantine").habitudes || {};
  },
  inscriptions() {
    return Store.get("cantine").inscriptions || {};
  },
  nomJour(date = maintenant()) {
    return JOURS[date.getDay()];
  },
  /** La cantine du jour enregistrée par l'appel (liste, validation, heure), ou null si l'appel n'a pas été fait. */
  etat(date = maintenant()) {
    const k = this.cle(date);
    return k in Store.memoire || localStorage.getItem(PREFIXE_DES_CLES + ":" + k)
      ? Store.get(
          k,
          /** @type {import("./eleves-et-appel.js").FichierDuJour} */ ({ date: texteDeLaDate(date), absents: [] })
        ).cantine || null
      : null;
  },
  /** La liste des élèves à la cantine ce jour-là : celle de l'appel, sinon les inscriptions, sinon la liste
   *  habituelle, sinon null. */
  liste(date = maintenant()) {
    const etatDuJour = this.etat(date);
    if (etatDuJour) return [...(etatDuJour.liste || [])];
    const ins = this.inscriptions()[texteDeLaDate(date)];
    if (ins) return [...ins];
    const h = this.habitudes()[this.nomJour(date)];
    return h ? [...h] : null;
  },
  /** D'où vient la liste du jour : « appel », « inscription », « habitude », ou null. */
  source(date = maintenant()) {
    if (this.etat(date)) return "appel";
    if (this.inscriptions()[texteDeLaDate(date)]) return "inscription";
    if (this.habitudes()[this.nomJour(date)]) return "habitude";
    return null;
  },
  /** Enregistre la liste de la cantine d'un jour (validée ou non) et met à jour la pastille si c'est aujourd'hui. */
  ecrire(liste, valide, date = maintenant()) {
    ecrireJour(
      {
        cantine: {
          liste: [...new Set(liste)].filter(eleve => eleves().includes(eleve)),
          valide: !!valide,
          maj: maintenant().toISOString(),
        },
      },
      date
    );
    if (texteDeLaDate(date) === texteDeLaDate(maintenant())) this.rendreChip();
  },
  /** La liste d'un jour de la semaine devient la liste habituelle de ce jour. @param {string} nomDuJour @param {string[]} liste */
  memoriser(nomDuJour, liste) {
    const donnees = structuredClone(Store.get("cantine"));
    donnees.habitudes = { ...(donnees.habitudes || {}), [nomDuJour]: [...liste] };
    Store.set("cantine", donnees);
  },
  /** Un élève quitte la classe : il sort des habitudes de cantine. @param {string} n */
  retirerEleve(n) {
    const donnees = structuredClone(Store.get("cantine"));
    for (const k of Object.keys(donnees.habitudes || {}))
      donnees.habitudes[k] = donnees.habitudes[k].filter((/** @type {string} */ habitude) => habitude !== n);
    Store.set("cantine", donnees);
  },
  /** Enregistre les inscriptions à l'avance d'un jour (liste null : efface ces inscriptions). */
  inscrire(date, liste) {
    const donnees = structuredClone(Store.get("cantine"));
    donnees.inscriptions = { ...(donnees.inscriptions || {}) };
    if (liste) donnees.inscriptions[texteDeLaDate(date)] = [...new Set(liste)];
    else delete donnees.inscriptions[texteDeLaDate(date)];
    Store.set("cantine", donnees);
  },
  /** Le nombre d'élèves présents qui mangent à la cantine aujourd'hui, ou null si rien n'est prévu. */
  nombre() {
    const liste = this.liste();
    if (!liste) return null;
    const abs = absents();
    return liste.filter(eleve => !abs.includes(eleve) && eleves().includes(eleve)).length;
  },
  /** Met à jour la pastille « Cantine » de la barre : nombre de repas, ou « à faire » tant que l'appel n'est pas
   *  validé. */
  rendreChip() {
    const puce = $("#chipCantine");
    if (!puce) return;
    const ecole = Calendrier.estEcole(maintenant());
    puce.classList.remove("hidden");
    puce.classList.toggle("off", !ecole);
    if (!ecole) {
      puce.classList.remove("todo");
      puce.innerHTML = html`${svg("repas")}<span class="barreTexte">Cantine</span>`;
      puce.title = "Appel de la cantine (pas d'école aujourd'hui)";
      puce.setAttribute("aria-label", "Cantine");
      return;
    }
    const n = this.nombre(),
      etatDuJour = this.etat();
    puce.classList.toggle("todo", !etatDuJour?.valide);
    const nombreHtml =
      n == null
        ? html`<b>?</b><span class="barreTexte"> Cantine</span>`
        : html`<b>${n}</b><span class="barreTexte"> à la cantine</span>`;
    puce.innerHTML = html`${svg("repas")}${nombreHtml}${etatDuJour?.valide ? "" : html`<span class="pointAValider"></span>`}`;
    let etatDeLAppel = "pas encore fait";
    if (n != null) etatDeLAppel = `${n} à la cantine${etatDuJour?.valide ? "" : " · pas encore validé"}`;
    puce.title = `Appel de la cantine : ${etatDeLAppel}`;
    puce.setAttribute("aria-label", puce.title);
  },
  /** Ouvre le panneau Cantine (sur l'onglet demandé) ou le ramène devant. */
  ouvrir(onglet) {
    if (onglet) this.onglet = onglet;
    else if (!Calendrier.estEcole(maintenant()) && this.onglet === "appel") this.onglet = "inscrire";
    const panneau = $("#panneau-cantine");
    if (panneau) {
      Panneaux.devant(panneau);
      return this.rendre();
    }
    const fenetre = Panneaux.ouvrir("cantine", { titre: "Cantine", icone: "repas", largeur: 64, h: 44 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
    /* le « ? » remplace les phrases grises sous les listes (charte § 14, article 7) */
    Panneaux.aide(/** @type {HTMLElement} */ (fenetre), () => this.bulles());
  },
  /* une bulle par commande de l'onglet affiché ; une commande absente n'a pas de bulle */
  bulles() {
    const nomDuJour = this.nomJour();
    return [
      { sur: '[data-onglet-cantine="appel"]', texte: "L'appel de la cantine du jour : qui mange ce midi." },
      {
        sur: '[data-onglet-cantine="inscrire"]',
        texte: "Préparer à l'avance la liste d'un jour à venir. Le jour venu, l'appel est pré-rempli avec elle.",
      },
      {
        sur: '[data-onglet-cantine="historique"]',
        texte: "Les repas du mois, jour par jour ; on peut corriger un jour passé (code demandé s'il est défini).",
      },
      {
        sur: "#cantineEtiquettes",
        texte:
          "Un clic sur un prénom : mange / ne mange pas. Chaque clic est enregistré aussitôt, même si l'ordinateur s'éteint.",
      },
      { sur: "#cantineTous", texte: "Tout le monde mange à la cantine." },
      { sur: "#cantineAucun", texte: "Personne ne mange à la cantine." },
      { sur: "#cantineListeHabituelle", texte: `Reprend la liste habituelle du ${nomDuJour}.` },
      { sur: "#cantineListeMemoriser", texte: `Garde cette liste pour pré-remplir chaque ${nomDuJour}.` },
      { sur: "#cantineValider", texte: "Valide l'appel de la cantine et l'enregistre." },
      { sur: "#cantineInscriptionEleves", texte: "Un clic sur un prénom : inscrit / non inscrit pour le jour choisi." },
      {
        sur: "#cantineDateAvance",
        texte: "Choisir le jour à préparer ; un jour passé s'ouvre dans l'historique, pour le corriger.",
      },
      { sur: "#cantineInscriptionsEffacer", texte: "Efface les inscriptions de ce jour." },
      { sur: ".cantineHistoriqueListeJours", texte: "Un clic sur un jour : voir qui a mangé et corriger si besoin." },
      { sur: "#cantineHistoriqueEleves", texte: "Un clic sur un prénom corrige ce jour-là." },
      { sur: "#cantineTelechargerMois", texte: "Télécharge le mois dans un tableau à ouvrir dans un tableur." },
    ];
  },
  /** Dessine les onglets de la cantine et l'onglet affiché. */
  rendre() {
    const conteneur = this.corps;
    if (!conteneur || !conteneur.isConnected) return;
    conteneur.innerHTML = html`<div class="cantineEcran"><div class="ongletsEnPiste">${[
      ["appel", "Appel du jour"],
      ["inscrire", "Inscrire à l'avance"],
      ["historique", "Historique"],
    ].map(
      ([cle, libelle]) =>
        html`<button class="btn${this.onglet === cle ? " on" : ""}" data-onglet-cantine="${cle}">${libelle}</button>`
    )}</div><div class="cantineContenu" id="cantineZone"></div></div>`;
    conteneur.querySelectorAll("[data-onglet-cantine]").forEach(
      element =>
        (element.onclick = () => {
          this.onglet = /** @type {string} */ (element.dataset.ongletCantine);
          this.rendre();
        })
    );
    const zone = /** @type {HTMLElement} */ ($("#cantineZone", conteneur));
    if (ModeRemplacant.actif() && this.onglet !== "appel") {
      zone.innerHTML = html`${DonneesFermees.html("Cantine des autres jours")}`;
      return DonneesFermees.brancher(zone);
    }
    /** @type {Object<string, () => unknown>} */ ({
      appel: () => this.rendreAppel(zone),
      inscrire: () => this.rendreInscrire(zone),
      historique: () => this.rendreHisto(zone),
    })[this.onglet]();
  },
  /* liste de prénoms à cocher */
  puces(cont, liste, abs, clic) {
    eleves().forEach(nom => {
      const bouton = el(
        "button",
        { class: `tag${liste.includes(nom) ? " mange" : ""}${abs.includes(nom) ? " absent" : ""}` },
        html`${nom}`
      );
      bouton.onclick = () => clic(nom);
      cont.append(bouton);
    });
  },
  /* ----- appel du jour ----- */
  rendreAppel(zone) {
    const date = maintenant();
    // pas de classe aujourd'hui : il n'y a rien à appeler
    if (!Calendrier.estEcole(date)) {
      zone.innerHTML = html`<p class="cantineVide">Pas de classe aujourd'hui. Utilisez « Inscrire à l'avance » ou « Historique ».</p>`;
      return;
    }
    // d'où vient la liste du jour (source) : l'appel déjà enregistré, sinon les inscriptions à l'avance, sinon la liste habituelle de ce jour de la semaine
    const nomDuJour = this.nomJour(),
      etatDuJour = this.etat(),
      hab = this.habitudes()[nomDuJour],
      src = this.source();
    const liste = this.liste() || [],
      abs = absents();
    const heure = etatDuJour?.maj
      ? heureTexte(new Date(etatDuJour.maj).getHours() * 60 + new Date(etatDuJour.maj).getMinutes())
      : "";
    const endroit = Store.dir ? "dans le dossier « " + DOSSIER_NOM + " »" : "dans ce navigateur";
    // le message d'état dit d'où vient la liste et s'il reste à la valider
    const statut = statutDuJourHtml(etatDuJour, src, heure, endroit, nomDuJour);
    // mangent : sur la liste et présents ; ne mangent pas : présents mais pas sur la liste ; les absents sont comptés à part
    const mangent = liste.filter(eleve => !abs.includes(eleve)),
      pas = eleves().filter(eleve => !liste.includes(eleve) && !abs.includes(eleve));
    // la liste habituelle appartient à l'enseignant : un remplaçant s'en sert sans la changer
    const memoriser = ModeRemplacant.actif()
      ? ""
      : html`<button class="btn" id="cantineListeMemoriser" title="Servira à pré-remplir chaque ${nomDuJour}">Mémoriser comme liste du ${nomDuJour}</button>`;
    // la fenêtre : date et état, prénoms à cliquer, bilan, boutons d'action
    zone.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="cantineEntete"><b>${majuscule(dateTexte(date))}</b>${statut}</div>
      <div class="tags" id="cantineEtiquettes"></div>
      <div class="cantineResultat"><b class="compteDeLaCantine">${mangent.length}</b> mangent à la cantine · ${pas.length} ne mangent pas${absentsDuJourTexte(abs.length)}
        ${pas.length && pas.length <= 12 ? html`<br><span class="small">Ne mangent pas : ${pas.join(", ")}</span>` : ""}</div>
      <div class="cantineActions">
        <button class="btn" id="cantineTous">Tout le monde</button><button class="btn" id="cantineAucun">Personne</button>
        ${hab ? html`<button class="btn" id="cantineListeHabituelle">Liste habituelle du ${nomDuJour}</button>` : ""}
        ${memoriser}
        <button class="btn actionPrincipale" id="cantineValider">${svg("coche")} Valider et enregistrer</button></div></div>`;
    // un clic sur un prénom l'ajoute ou le retire de la liste, enregistrée sans être validée
    this.puces(/** @type {HTMLElement} */ ($("#cantineEtiquettes", zone)), liste, abs, nom => {
      const listeActuelle = this.liste() || [];
      this.ecrire(
        listeActuelle.includes(nom) ? listeActuelle.filter(autreEleve => autreEleve !== nom) : [...listeActuelle, nom],
        false
      );
      this.rendre();
    });
    elementExige("#cantineTous", zone).onclick = () => {
      this.ecrire(eleves(), false);
      this.rendre();
    };
    elementExige("#cantineAucun", zone).onclick = () => {
      this.ecrire([], false);
      this.rendre();
    };
    $("#cantineListeHabituelle", zone)?.addEventListener("click", () => {
      this.ecrire(hab, false);
      this.rendre();
    });
    // Mémoriser : la liste d'aujourd'hui devient la liste habituelle de ce jour de la semaine
    $("#cantineListeMemoriser", zone)?.addEventListener("click", () => {
      this.memoriser(nomDuJour, this.liste() || []);
      toast(`Liste habituelle du ${nomDuJour} mémorisée.`);
      this.rendre();
    });
    // Valider : la liste est écrite comme validée, puis enregistrée tout de suite sans attendre la minuterie de l'enregistrement
    elementExige("#cantineValider", zone).onclick = async () => {
      this.ecrire(this.liste() || [], true);
      clearTimeout(Store.minuterie);
      await Store.vider();
      toast(`Appel de la cantine enregistré ${endroit}.`);
      this.rendre();
    };
  },
});

/* d'où vient la liste proposée par l'assistant, dit en mots */
const ORIGINES_DE_LA_LISTE = {
  appel: "déjà commencée aujourd’hui",
  inscription: "inscriptions prévues pour aujourd’hui",
  habitude: "liste habituelle de ce jour",
};

/* ---------- action de l'assistant (registre coeur/actions.js) : la cantine, une fois l'appel du matin validé ---------- */
Actions.declarer({
  id: "cantine",
  rang: 20,
  nom: "Cantine du jour",
  icone: "repas",
  priorite: 85,
  rappel: true,
  description:
    "Le matin, une fois l’appel validé, si la cantine ne l’est pas : valide la liste proposée (habituelle ou inscriptions, absents retirés) d’un clic, ou ouvre la cantine pour la vérifier.",
  /** La proposition de l'assistant : valider la cantine une fois l'appel du matin validé. */
  quand(/** @type {SituationDeLaCantine} */ situation) {
    const e = situation.etat;
    if (
      !e ||
      e.demi !== "matin" ||
      !["classe", "pause"].includes(/** @type {string} */ (situation.moment)) ||
      !e.appel.matin.valide
    )
      return null;
    const liste = Cantine.liste();
    if (!liste || Cantine.etat()?.valide) return null;
    const n = Cantine.nombre();
    return {
      cle: "cantine:" + situation.date,
      titre: "La cantine reste à valider",
      bouton: `Valider ${n} repas`,
      raison:
        `L’appel du matin est validé. La liste proposée (${ORIGINES_DE_LA_LISTE[/** @type {"appel"|"inscription"|"habitude"} */ (Cantine.source())]}) compte ${n} repas, absents retirés. ` +
        "« Vérifier la liste » ouvre la cantine sans rien valider.",
      gestes: [{ nom: "Vérifier la liste", faire: () => Cantine.ouvrir("appel") }],
    };
  },
  /** Valide la liste proposée de la cantine. */
  async faire(/** @type {{date: string}} */ action) {
    const liste = Cantine.liste();
    if (!liste || Cantine.etat()?.valide) return null;
    Cantine.ecrire(liste, true);
    if ($("#panneau-cantine")) Cantine.rendre();
    return { texte: `Cantine validée : ${Cantine.nombre()} repas`, donnees: { date: action.date } };
  },
  /* la validation est retirée ; la liste reste, à vérifier */
  async annuler(/** @type {{date: string}} */ x) {
    const date = dateDuTexte(x.date),
      liste = Cantine.liste(date);
    if (liste) Cantine.ecrire(liste, false, date);
    if ($("#panneau-cantine")) Cantine.rendre();
  },
});

/** Des listes de cantine rangées par jour (de la semaine, ou par date), chaque prénom passé par « remplacer ».
 *  @param {Object<string, string[]>|undefined} listes @param {import("./prenoms-suivis.js").RemplacerPrenom} remplacer */
const listesParJour = (listes, remplacer) =>
  listes &&
  Object.fromEntries(Object.entries(listes).map(([jour, liste]) => [jour, prenomsRemplaces(liste, remplacer)]));
PrenomsSuivis.declarer({
  lieu: "Cantine",
  lire: () => /** @type {DonneesDeLaCantine} */ (Store.get("cantine")),
  remplacer: (donnees, remplacer) => ({
    ...donnees,
    habitudes: listesParJour(donnees.habitudes, remplacer),
    inscriptions: listesParJour(donnees.inscriptions, remplacer),
  }),
  ecrire: donnees => Store.set("cantine", donnees),
});
PrenomsSuivis.declarerDuJour({
  lieu: "Cantine",
  section: "cantine",
  remplacer: (cantine, remplacer) => ({ ...cantine, liste: prenomsRemplaces(cantine.liste, remplacer) }),
  ecrire: (cantine, date) => ecrireJour({ cantine }, date),
});

export { absentsDuJourTexte, Cantine };

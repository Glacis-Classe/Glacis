/* FICHES DE PRÉPARATION SIMPLIFIÉES
   Une fiche décrit une séance : titre, matière, objectif, matériel, déroulement en phases (durée, modalité,
   ce que fait l'enseignant, consigne pour les élèves), différenciation, bilan.
   · Préparer › Ma journée › « Fiches de préparation » (à côté de Le jour, La semaine, Emploi du temps) : la liste des
     fiches, l'éditeur avec son aperçu A4, l'impression et l'enregistrement en PDF (documents/export-pdf.js).
   · Une fiche se lie à une activité comme un document joint (s.ress : {type:"fiche", id, nom}), depuis la fiche
     (« Lier à une activité ») ou depuis l'activité (« Joindre › Fiche », Le jour, La semaine, Emploi du temps).
   · « En ce moment » (Accueil) et l'écran « Consignes » lisent la même fiche : l'extrait suit la phase en cours
     (d'après le temps écoulé, ou choisie d'un clic) ; « Consignes » montre en grand la consigne de cette phase.
     Sans fiche liée, tous deux gardent leur fonctionnement d'avant (description de l'activité, consignes du jour).
   · « Ensuite » rappelle le matériel de l'activité suivante.
   Les fiches sont rangées dans preparer/fiches-de-preparation.json (Store « fiches »).
   Couche : fonctions (preparer/) ; emploie Annuler, A4, le calendrier, les élèves, le minuteur (outils/), les consignes
     (documents/consignes.js) et la journée (journee/cours-double.js, deroule.js, edt-modele.js, cahier-journal.js,
     widgets.js) ; Préparer (ouvrir, rendre). La visualisation et les consignes en autonomie (journee/) les montrent :
     les fiches s'y inscrivent (Visu.declarerFiches, Autonomie.declarerFiches  ; elles n'importent pas ce module).
   Données : propriétaire de preparer/fiches-de-preparation.json (Store « fiches », declarerDonnee) ; écrit le lien d'une
     fiche dans l'emploi du temps (EdtDonnees.ecrireEdt) ou dans un jour préparé (CJ.enregistrerPlan).
   Accroches : écoute « journee:rendu » (« En ce moment ») et « edt:change ». */
import { dateDuTexte } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { dateTexte, heureTexte, JOURS, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Autonomie } from "../journee/cours-double.js";
import { couleur } from "../journee/deroule.js";
import { EdtDonnees, planComplet, typesActivites } from "../journee/edt-modele.js";
import { Visu } from "../journee/visualisation.js";
import { Widgets } from "../journee/widgets.js";
import { Annuler } from "./annuler.js";
import { brancherPhases, brancherSaisie, formulaireDeFicheHtml } from "./fiches-editeur.js";
import { apercuDeLaFiche, blocsDeLaFiche, CSS_DE_LA_FICHE, pagesDeLaFicheDePreparation } from "./fiches-impression.js";
import { rendreListe } from "./fiches-liste.js";
import { Preparer } from "./preparer.js";

/** @typedef {import("../journee/pieces-jointes.js").Ressource} Ressource */
/** Une phase de séance d'une fiche : son nom, sa durée en minutes (vide tant qu'elle n'est pas donnée), sa modalité,
 *  ce que fait l'enseignant et la consigne des élèves.
 *  @typedef {{id: string, nom: string, duree: number|string, modalite: string, role: string, consigne: string}} PhaseDeFiche */
/** Une fiche de préparation, telle qu'elle est rangée dans le Store « fiches ».
 *  @typedef {{id: string, titre: string, type: string, seance: string, objectif: string, competence: string,
 *    materiel: string, phases: PhaseDeFiche[], aide: string, plus: string, bilan: string, cree: string,
 *    modifie?: number, niveau?: string}} Fiche */
/** Une activité d'un jour préparé ou de l'emploi du temps : ce que ce module en lit.
 *  @typedef {{titre: string, contenu?: string, type: string, materiel?: string, niveau?: string, debut: string,
 *    fin: string, ressources?: Ressource[]}} ActiviteLiee */
/** Où une fiche est utilisée : un jour préparé (quoi « jour » et sa date) ou l'emploi du temps (quoi « type » et son
 *  jour de la semaine), à la place i du plan.
 *  @typedef {{quoi: string, date?: string, jour?: string, i: number, activite: ActiviteLiee}} UsageDeFiche */
/** Ce que la partie de fiches-accueil.js apporte à FichesPrep (la phase en cours, l'extrait sur l'Accueil) et que ce
 *  module emploie. @typedef {{majAccueil: (e: import("../journee/deroule.js").EtatDeLaJournee) => void}} ApportsDeLaPartie */
/** Les membres de FichesPrep, décrits un par un (le modèle de coeur/stockage-format.js : « this » est FichesPrep).
 *  @typedef {{courante: ?string, filtre: string, filtreMat: string, force: ?{cle: string, k: number}, sig: string,
 *    zone: ?ElementDePage, aOuvrir?: ?string, _ap?: number,
 *    declarerPartie: (partie: object) => void,
 *    liste: () => Fiche[], trouver: (id: ?string|undefined) => ?Fiche, nouvelId: (prefixe: string) => string,
 *    nouvelle: (base?: Partial<Fiche>) => Fiche, phase: (nom?: string, modalite?: string) => PhaseDeFiche,
 *    enregistrer: (fiche: Fiche) => Fiche, modifier: (id: string, action: (fiche: Fiche) => void) => ?Fiche,
 *    total: (fiche: Fiche) => number, matiere: (fiche: Fiche) => {nom: string, icone: string},
 *    lien: (activite: ?ActiviteLiee|undefined) => ?Ressource, deActivite: (activite: ?ActiviteLiee|undefined) => ?Fiche,
 *    usages: (id: string) => UsageDeFiche[], usageTexte: (usage: UsageDeFiche) => string,
 *    ecrireRess: (usage: UsageDeFiche, action: (ressources: Ressource[]) => Ressource[]) => Promise<boolean>,
 *    delier: (id: string, usage: UsageDeFiche) => Promise<boolean>,
 *    lier: (fiche: Fiche, usage: UsageDeFiche) => Promise<boolean>, supprimer: (id: string) => Promise<boolean>,
 *    dupliquer: (id: string) => ?Fiche, pourActivite: (activite: ActiviteLiee) => Fiche,
 *    choisir: (activite: ActiviteLiee) => Promise<?Ressource>, apresJoindre: () => void, editer: (id: string) => void,
 *    ouvrirFenetre: (id: string) => ?HTMLElement|void, majFenetre: () => void,
 *    rendre: (zone: ElementDePage, barre: ElementDePage) => void, creer: () => void,
 *    rendreEditeur: (zone: ElementDePage, barre: ElementDePage) => void, formulaire: () => void,
 *    dureeTexte: (minutes: number) => string, CSS: string, pages: (fiche: Fiche) => string[],
 *    apercu: (zone: ZoneObservee, fiche: Fiche) => number,
 *    majApercu: (fiche?: ?Fiche) => void}} MembresDeFichesPrep */
/** @typedef {import("./fiches-impression.js").ZoneObservee} ZoneObservee */

declarerDonnee("fiches", "preparer/fiches-de-preparation.json", { fiches: [] });
/** Une durée en minutes, écrite « 45 min » (ou en heures dès 60 minutes). @param {number} minutes @returns {string} */
const fpMin = minutes => (minutes >= 60 ? heureTexte(minutes) : `${minutes} min`);

/** La mise en garde avant de supprimer une fiche liée à des activités. @param {UsageDeFiche[]} usages @returns {string} */
function avertirDesLiens(usages) {
  if (!usages.length) return "";
  const pluriel = usages.length > 1 ? "s" : "";
  return html`<br><span class="small">Elle est liée à ${usages.length} activité${pluriel} : ces liens seront retirés.</span>`;
}

/** Les fiches de préparation : liste, éditeur, aperçu A4, liens aux activités, extrait sur l'Accueil et consignes.
 *  @type {MembresDeFichesPrep & ThisType<MembresDeFichesPrep & ApportsDeLaPartie>} */
const FichesPrep = {
  /** Une partie de l'objet écrite dans un autre fichier (fiches-accueil.js : la phase en cours, l'extrait sur
   *  l'Accueil, les consignes) ajoute ses membres ; elle ne remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`FichesPrep.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (this))[k] =
        /** @type {Record<string, unknown>} */ (partie)[k];
    }
  },
  /** L'identifiant de la fiche ouverte dans l'éditeur ; null : la liste. @type {?string} */
  courante: null,
  filtre: "",
  filtreMat: "",
  /** La phase choisie d'un clic sur l'Accueil (fiches-accueil.js). @type {?{cle: string, k: number}} */
  force: null,
  sig: "",
  /** La zone de l'écran de Préparer où l'éditeur est dessiné. @type {?ElementDePage} */
  zone: null,

  /* ----- les données ----- */
  /** Toutes les fiches. @returns {Fiche[]} */
  liste() {
    return Store.get("fiches").fiches || [];
  },
  /** La fiche d'identifiant id, ou null. @param {?string|undefined} id @returns {?Fiche} */
  trouver(id) {
    return this.liste().find(fiche => fiche.id === id) || null;
  },
  /** Un identifiant neuf. @param {string} prefixe @returns {string} */
  nouvelId(prefixe) {
    return prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },
  /** Fabrique une fiche neuve à partir d'une base. @param {Partial<Fiche>} [base] @returns {Fiche} */
  nouvelle(base = {}) {
    return {
      id: this.nouvelId("f"),
      titre: "",
      type: "francais",
      seance: "",
      objectif: "",
      competence: "",
      materiel: "",
      phases: [],
      aide: "",
      plus: "",
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      ...base,
    };
  },
  /** Une phase neuve. @param {string} [nom] @param {string} [modalite] @returns {PhaseDeFiche} */
  phase(nom = "", modalite = "Collectif") {
    return { id: this.nouvelId("p"), nom, duree: "", modalite, role: "", consigne: "" };
  },
  /** Range la fiche (nouvelle ou modifiée) dans les données. @param {Fiche} fiche @returns {Fiche} */
  enregistrer(fiche) {
    const donnees = structuredClone(Store.get("fiches")),
      liste = /** @type {Fiche[]} */ (donnees.fiches = donnees.fiches || []),
      i = liste.findIndex(existante => existante.id === fiche.id),
      enregistree = { ...fiche, modifie: Date.now() };
    if (i >= 0) liste[i] = enregistree;
    else liste.push(enregistree);
    Store.set("fiches", donnees);
    this.majFenetre();
    return enregistree;
  },
  /** Modifie la fiche voulue avec la fonction donnée.
   *  @param {string} id @param {(fiche: Fiche) => void} action @returns {?Fiche} */
  modifier(id, action) {
    const copie = structuredClone(this.trouver(id));
    if (!copie) return null;
    action(copie);
    return this.enregistrer(copie);
  },
  /** La durée totale des phases, en minutes. @param {Fiche} fiche @returns {number} */
  total(fiche) {
    return (fiche.phases || []).reduce((total, phase) => total + (+phase.duree || 0), 0);
  },
  /** La matière de la fiche (nom et icône). @param {Fiche} fiche @returns {{nom: string, icone: string}} */
  matiere(fiche) {
    return typesActivites()[fiche.type] || { nom: "Activité", icone: "etoile" };
  },
  /** La pièce jointe qui lie une fiche à l'activité (la première de ses pièces jointes).
   *  @param {?ActiviteLiee|undefined} activite @returns {?Ressource} */
  lien(activite) {
    return (
      (activite?.ressources || []).find(ressource => ressource.type === "fiche" && this.trouver(ressource.id)) || null
    );
  },
  /** La fiche liée à l'activité. @param {?ActiviteLiee|undefined} activite @returns {?Fiche} */
  deActivite(activite) {
    const ressource = this.lien(activite);
    return ressource ? this.trouver(ressource.id) : null;
  },

  /* ----- où une fiche est utilisée : jours préparés (du plus récent au plus ancien) et emploi du temps ----- */
  /** Les jours préparés et les créneaux de l'emploi du temps où la fiche est jointe.
   *  @param {string} id @returns {UsageDeFiche[]} */
  usages(id) {
    const usages = /** @type {UsageDeFiche[]} */ ([]),
      utilise = /** @param {ActiviteLiee} activite */ activite =>
        (activite.ressources || []).some(ressource => ressource.type === "fiche" && ressource.id === id);
    for (const [k, j] of Object.entries(Store.get("cj").jours || {}))
      /** @type {ActiviteLiee[]} */ (j.plan || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "jour", date: k, i, activite });
      });
    for (const [j, planJour] of Object.entries(Store.get("edt").jours || {}))
      /** @type {ActiviteLiee[]} */ (planJour || []).forEach((activite, i) => {
        if (utilise(activite)) usages.push({ quoi: "type", jour: j, i, activite });
      });
    return usages.sort((premier, second) => (second.date || "").localeCompare(premier.date || ""));
  },
  /** Écrit où la fiche est utilisée (jour et créneau). @param {UsageDeFiche} usage @returns {string} */
  usageTexte(usage) {
    if (usage.quoi === "type") return `Chaque ${usage.jour} · ${usage.activite.titre}`;
    const dateIso = dateDuTexte(/** @type {string} */ (usage.date));
    return `${majuscule(JOURS[dateIso.getDay()])} ${dateIso.getDate() === 1 ? "1er" : dateIso.getDate()} ${MOIS[dateIso.getMonth()]} · ${usage.activite.titre}`;
  },
  /** Écrit les pièces jointes d'une activité (un jour préparé ou l'emploi du temps).
   *  @param {UsageDeFiche} usage @param {(ressources: Ressource[]) => Ressource[]} action @returns {Promise<boolean>} */
  async ecrireRess(usage, action) {
    if (usage.quoi === "type") {
      if (!(await Code.exiger("Emploi du temps"))) return false;
      const e = structuredClone(Store.get("edt")),
        activite = e.jours?.[/** @type {string} */ (usage.jour)]?.[usage.i];
      if (!activite) return false;
      activite.ressources = action(activite.ressources || []);
      if (!activite.ressources.length) delete activite.ressources;
      await Annuler.lot(`Fiche de « ${usage.activite.titre} » (emploi du temps)`, () => EdtDonnees.ecrireEdt(e));
      return true;
    }
    const dateIso = dateDuTexte(/** @type {string} */ (usage.date)),
      plan = structuredClone(/** @type {ActiviteLiee[]} */ (planComplet(dateIso) || [])),
      activite = plan[usage.i];
    if (!activite) return false;
    activite.ressources = action(activite.ressources || []);
    if (!activite.ressources.length) delete activite.ressources;
    await Annuler.lot(`Fiche de « ${activite.titre} » (${dateTexte(dateIso)})`, () =>
      CahierJournal.enregistrerPlan(dateIso, plan, true)
    );
    return true;
  },
  /** Détache la fiche de ce créneau. @param {string} id @param {UsageDeFiche} usage @returns {Promise<boolean>} */
  async delier(id, usage) {
    return this.ecrireRess(usage, ressources =>
      ressources.filter(ressource => !(ressource.type === "fiche" && ressource.id === id))
    );
  },
  /** Lie la fiche à une activité : elle remplace la fiche déjà liée à cette activité.
   *  @param {Fiche} fiche @param {UsageDeFiche} usage @returns {Promise<boolean>} */
  async lier(fiche, usage) {
    return this.ecrireRess(usage, ressources => [
      ...ressources.filter(ressource => ressource.type !== "fiche"),
      { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" },
    ]);
  },
  /** Supprime la fiche (après confirmation). @param {string} id @returns {Promise<boolean>} */
  async supprimer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return false;
    const usages = this.usages(id);
    if (
      !(await Dialogue.confirmer(
        html`Supprimer la fiche « ${fiche.titre || "Sans titre"} » ?${avertirDesLiens(usages)}`,
        { ok: "Supprimer", danger: true }
      ))
    )
      return false;
    for (const usage of usages.filter(usage => usage.quoi === "jour")) await this.delier(id, usage);
    for (const usage of usages.filter(usage => usage.quoi === "type"))
      if (!(await this.delier(id, usage))) return false;
    const donnees = structuredClone(Store.get("fiches"));
    donnees.fiches = /** @type {Fiche[]} */ (donnees.fiches || []).filter(autre => autre.id !== id);
    Store.set("fiches", donnees);
    if (this.courante === id) this.courante = null;
    Panneaux.fermer("fiche");
    return true;
  },
  /** Fait une copie de la fiche. @param {string} id @returns {?Fiche} */
  dupliquer(id) {
    const fiche = this.trouver(id);
    if (!fiche) return null;
    const n = this.enregistrer({
      ...structuredClone(fiche),
      id: this.nouvelId("f"),
      titre: `${fiche.titre || "Fiche"} (copie)`,
      bilan: "",
      cree: texteDeLaDate(maintenant()),
      phases: (fiche.phases || []).map(phase => ({ ...phase, id: this.nouvelId("p") })),
    });
    return n;
  },
  /** Une fiche neuve, préremplie d'après une activité (titre, matière, matériel, durée).
   *  @param {ActiviteLiee} activite @returns {Fiche} */
  pourActivite(activite) {
    const texte = [activite.titre, activite.contenu].filter(Boolean).join(" : ");
    return this.nouvelle({
      titre: texte,
      type: typesActivites()[activite.type] && activite.type !== "pause" ? activite.type : "francais",
      materiel: activite.materiel || "",
      ...(activite.niveau ? { niveau: activite.niveau } : {}),
    });
  },

  /** ----- joindre une fiche à une activité (Préparer : Le jour, La semaine, Emploi du temps) ; rend la pièce jointe ou null -----
   *  @param {ActiviteLiee} activite @returns {Promise<?Ressource>} */
  async choisir(activite) {
    const liste = [...this.liste()].sort(
      (premiere, seconde) =>
        Number(seconde.type === activite.type) - Number(premiere.type === activite.type) ||
        (seconde.modifie || 0) - (premiere.modifie || 0)
    );
    const k = await Dialogue.ouvrir(
      html`<h3>Fiche de préparation : ${activite.titre}</h3>
      <p class="small">« En ce moment » et l'écran « Consignes » de l'Accueil liront cette fiche pendant l'activité.</p>
      <button type="button" class="btn actionPrincipale ficheChoixNavigation" data-fiche-choisie="nouvelle">${svg("ajouter")}<span>Nouvelle fiche pour cette activité</span></button>
      ${
        liste.length
          ? html`<h4 class="ficheChoixTitre">Ou une fiche déjà écrite</h4>\
<div class="seancesLieesListe ficheChoixListe">${liste.map(
              fiche =>
                html`<button type="button" class="seanceLieeChoix" data-fiche-choisie="${fiche.id}">\
<i style="--c:${couleur(fiche.type)}">${svg(this.matiere(fiche).icone)}</i><span>${fiche.titre || "Sans titre"}</span></button>`
            )}</div>`
          : ""
      }
      <div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button></div>`,
      /** @param {ElementDePage} dialogue @param {(reponse: ?string|undefined) => void} fermer */
      (dialogue, fermer) => {
        elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
        dialogue
          .querySelectorAll("[data-fiche-choisie]")
          .forEach(bouton => (bouton.onclick = () => fermer(bouton.dataset.ficheChoisie)));
      }
    );
    if (!k) return null;
    let fiche = k === "nouvelle" ? this.enregistrer(this.pourActivite(activite)) : this.trouver(k);
    if (!fiche) return null;
    if (k === "nouvelle") this.aOuvrir = fiche.id; // l'éditeur s'ouvre une fois la fiche jointe (Ressources.ajouterA)
    return { type: "fiche", id: fiche.id, nom: fiche.titre || "Fiche de préparation" };
  },
  /** après « Joindre › Fiche » : une fiche neuve s'ouvre dans l'éditeur. @returns {void} */
  apresJoindre() {
    const id = this.aOuvrir;
    this.aOuvrir = null;
    if (id) this.editer(id);
  },
  /** Ouvre la fiche pour l'éditer. @param {string} id */
  editer(id) {
    this.courante = id;
    Panneaux.fermer("fiche");
    Preparer.ouvrir("fiches");
    if (vue === "prep") Preparer.rendre();
  },

  /** ----- la fiche en fenêtre (depuis « En ce moment », le widget « Journée », une activité de Préparer) -----
   *  @param {string} id @returns {?HTMLElement|void} la fenêtre, ou rien si la fiche n'existe plus */
  ouvrirFenetre(id) {
    const fiche = this.trouver(id);
    if (!fiche) return toast("Fiche de préparation introuvable : elle a peut-être été supprimée.", "warn");
    const ancien = document.getElementById("panneau-fiche");
    if (ancien && ancien.dataset.fiche !== id) Panneaux.fermer("fiche");
    const panneau = Panneaux.ouvrir(
      "fiche",
      { titre: "Fiche de préparation", icone: "fichePrep", largeur: 46, h: 46 },
      (barre, panneau) => {
        panneau.dataset.fiche = id;
        barre.classList.add("ficheFenetre");
        if (!Widgets.restreint())
          Panneaux.action(panneau, {
            icone: "crayonEdit",
            nom: "Modifier la fiche (Préparer › Fiches de préparation)",
            clic: () => this.editer(id),
          });
        const zone = el("div", { class: "ficheFenetreZone" });
        barre.append(zone);
        this.apercu(zone, /** @type {Fiche} */ (this.trouver(id)));
      }
    );
    return panneau;
  },
  /* une fenêtre ouverte suit sa fiche */
  majFenetre() {
    const panneau = document.getElementById("panneau-fiche"),
      zone = panneau && $(".ficheFenetreZone", panneau);
    if (!zone) return;
    const fiche = this.trouver(panneau.dataset.fiche);
    if (fiche) this.apercu(zone, fiche);
    else Panneaux.fermer("fiche");
  },

  /** ----- l'écran de Préparer : la liste, puis l'éditeur d'une fiche et son aperçu -----
   *  @param {ElementDePage} zone @param {ElementDePage} barre */
  rendre(zone, barre) {
    this.zone = zone;
    zone.classList.add("ficheZoneEcran");
    if (this.courante && !this.trouver(this.courante)) this.courante = null;
    if (this.courante) this.rendreEditeur(zone, barre);
    else rendreListe(this, zone, barre);
  },
  /** Crée une fiche vide et l'ouvre. */
  creer() {
    const fiche = this.enregistrer(
      this.nouvelle(this.filtreMat && typesActivites()[this.filtreMat] ? { type: this.filtreMat } : {})
    );
    this.courante = fiche.id;
    Preparer.rendre();
    setTimeout(() => $("#ficheTitreChamp")?.focus(), 60);
  },
  /** Dessine l'éditeur d'une fiche. @param {ElementDePage} zone @param {ElementDePage} barre */
  rendreEditeur(zone, barre) {
    const id = /** @type {string} */ (this.courante);
    barre.innerHTML = html`<button class="btn" id="ficheDupliquer" title="Dupliquer cette fiche" aria-label="Dupliquer cette fiche">${svg("dupliquer")}</button><button class="btn" \
id="ficheSupprimer" title="Supprimer cette fiche" aria-label="Supprimer cette fiche">${svg("corbeille")}</button>
      <button class="btn" id="ficheRetourListe" title="Revenir à la liste des fiches">${svg("precedent", "iconeSvg iconeDansTexte")}Toutes les fiches</button>`;
    elementExige("#ficheRetourListe", barre).onclick = () => {
      this.courante = null;
      Preparer.rendre();
    };
    elementExige("#ficheDupliquer", barre).onclick = () => {
      const n = this.dupliquer(id);
      if (n) {
        this.courante = n.id;
        Preparer.rendre();
      }
    };
    elementExige("#ficheSupprimer", barre).onclick = async () => {
      if (await this.supprimer(id)) Preparer.rendre();
    };
    const imprimerHtml = BarreSortie.imprimer(
      "fpImp",
      "Imprimer",
      /** @type {Fiche} */ (this.trouver(id)).titre || "Fiche de préparation"
    );
    zone.innerHTML = html`<div class="editeurDisposition ficheGrille"><div class="card editeurFormulaire ficheFormulairePreparation" id="ficheFormulaire"></div><div class="card editeurApercu">\
<div class="editeurApercuEntete"><b id="ficheInformation"></b><span style="flex:1"></span>
      ${imprimerHtml}</div><div class="modeleZoneDeTravail a4Zone" id="ficheApercu"></div></div></div>`;
    elementExige("#fpImp", zone).onclick = () => {
      const fiche = /** @type {Fiche} */ (this.trouver(id));
      A4.imprimer(fiche.titre || "Fiche de préparation", this.pages(fiche), { css: this.CSS });
    };
    this.formulaire();
    this.majApercu();
  },
  /* le formulaire : chaque champ s'enregistre en quittant ; l'aperçu suit la frappe */
  formulaire() {
    const zone = this.zone,
      form = zone && $("#ficheFormulaire", zone),
      fiche = this.trouver(this.courante);
    if (!form || !fiche) return;
    const types = Object.entries(typesActivites()).filter(([cle]) => cle !== "pause"),
      usages = this.usages(fiche.id),
      total = this.total(fiche);
    form.innerHTML = html`${formulaireDeFicheHtml(this, fiche, types, usages, total)}`;
    brancherSaisie(this, form, fiche);
    brancherPhases(this, form, fiche, usages);
  },

  /* ----- la fiche en A4 : aperçu, impression, PDF (fiches-impression.js) ----- */
  CSS: CSS_DE_LA_FICHE,
  /** Une durée en minutes, écrite « 45 min » (ou en heures dès 60 minutes). @param {number} minutes @returns {string} */
  dureeTexte(minutes) {
    return fpMin(minutes);
  },
  /** Mise en pages de la fiche (les pages A4). @param {Fiche} fiche @returns {string[]} */
  pages(fiche) {
    return pagesDeLaFicheDePreparation(fiche, blocsDeLaFiche(this, fiche));
  },
  /** Aperçu à l'échelle de la zone (chaque zone garde son propre suivi de taille).
   *  @param {ZoneObservee} zone @param {Fiche} fiche @returns {number} le nombre de pages */
  apercu(zone, fiche) {
    return apercuDeLaFiche(zone, this.pages(fiche));
  },
  /** Redessine l'aperçu de la fiche. @param {?Fiche} [fiche] celle de l'éditeur par défaut */
  majApercu(fiche = FichesPrep.trouver(FichesPrep.courante)) {
    const zone = this.zone && $("#ficheApercu", this.zone);
    if (!zone || !fiche) return;
    const haut = zone.scrollTop,
      n = this.apercu(zone, fiche),
      total = this.total(fiche);
    zone.scrollTop = haut;
    elementExige("#ficheInformation", /** @type {ElementDePage} */ (this.zone)).textContent =
      `${(fiche.phases || []).length} phase${(fiche.phases || []).length > 1 ? "s" : ""}${total ? ` · ${fpMin(total)}` : ""} · ${n} page${n > 1 ? "s" : ""}`;
    const bouton = $("#fpImp", /** @type {ElementDePage} */ (this.zone));
    if (bouton) bouton.dataset.pdfNom = fiche.titre || "Fiche de préparation";
  },
};
/* l'Accueil se redessine (chaque seconde quand il est affiché) : l'extrait de la fiche suit la phase en cours */
Crochets.sur("journee:rendu", e =>
  /** @type {MembresDeFichesPrep & ApportsDeLaPartie} */ (FichesPrep).majAccueil(
    /** @type {import("../journee/deroule.js").EtatDeLaJournee} */ (e)
  )
);
/* une fiche ou un lien a changé : la fenêtre ouverte et la liste suivent */
Crochets.sur("edt:change", () => {
  FichesPrep.sig = "";
});

/* la visualisation (le titre d'une fiche jointe, l'ouvrir) et les consignes en autonomie (la consigne de la phase en
   cours) montrent les fiches sans importer Préparer */
Visu.declarerFiches(FichesPrep);
Autonomie.declarerFiches(FichesPrep);

export { fpMin, FichesPrep };

/* Préparer › Le jour : le bilan de la journée finie (à gauche) et la préparation du jour suivant (à droite), les reports,
   le bilan en un geste ; l'objet Apres (« après la classe »).
   Trois niveaux, toujours les mêmes mots :
   · la SEMAINE TYPE (emploi du temps, Réglages) : le cadre, rarement modifié
   · le JOUR (cahier journal) : ce qu'on prévoit pour une date ; on l'écrit directement ici
   · le BILAN : ce qui a été fait, avec les notes et les reports
   Le jour est rangé dans cahier-journal/journees.json, le bilan dans suivi/AAAA-MM-JJ.json.
   Couche : fonctions (preparer/). Emploie Préparer, la grille horaire (EdtGrille : le panneau d'une activité), le calque
     de chronobiologie, Annuler, l'édition d'un clic (edition-creneaux.js), les pièces jointes (ressources.js), la
     journée (journee/ : déroulé, modèle, cahier journal, rendu), les documents, les rappels et le mode (edition.js).
   Données : écrit le plan d'un jour par CJ.enregistrerPlan (Store « cj ») et le bilan par Deroule.enregistrer (section
     « deroule » des fichiers du jour).
   Accroches : déclare les actions « bilan » et « reprises » de l'assistant ; s'inscrit auprès du déroulé
     (EcranJournee.declarer : oublierBilan) et des pièces jointes (Ressources.declarerJour).
   Pourquoi ainsi : ce module vient de journee/journee.js ; il ne s'affiche que dans Préparer et emploie la
     grille de Préparer, que la journée ne doit plus importer. brancherPrep est coupé en trois gestes. */

import { ajouterJours, Calendrier, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { svg } from "../coeur/icones.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { dateTexte, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { vue } from "../coeur/vues.js";
import { Docs } from "../documents/documents.js";
import { jour } from "../eleves/eleves-et-appel.js";
import { noterBilan, sansEntreesVides } from "../journee/bilan-du-jour.js";
import {
  activitesANoter,
  bilanEnOrdre,
  cleDeLActivite,
  noterLActivite,
  statutDe,
} from "../journee/bilan-par-niveau.js";
import { CahierJournal } from "../journee/cahier-journal.js";
import { Apercu, couleur, Deroule, EcranJournee, etatJournee } from "../journee/deroule.js";
import { creneaux, planDuJour, prochainJourDeClasse } from "../journee/edt-modele.js";
import { pictogrammeDuCreneau } from "../journee/pictogramme-du-creneau.js";
import { rendreJournee } from "../journee/rendu.js";
import { boutonReporterHtml, pastilleDeNiveauHtml, reportFaitHtml, statutsDuBilanHtml } from "./apres-classe-html.js";
import { montrerLesNotes, noteHtml, NOTES_DU_BILAN, notesLisibles } from "./notes-du-bilan.js";
import { Preparer } from "./preparer.js";
import { Ressources } from "./ressources.js";

/** @typedef {import("../eleves/eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** Une activité du plan d'un jour (un créneau). @typedef {import("../journee/edt-modele.js").CreneauDuPlan} CreneauDuJour */
/** L'entrée du bilan d'une activité. @typedef {import("../journee/deroule.js").EntreeDuJournal} EntreeDuBilan */
/** Le déroulé d'un jour. @typedef {import("../journee/deroule.js").SuiviDuJour} DerouleDuJour */
/** Le déroulé et ses gestes. @typedef {import("../journee/gestes-du-deroule.js").DerouleAvecGestes} DerouleAvecGestes */
/** Où en est la journée (deroule.js : etatJournee). @typedef {ReturnType<typeof etatJournee>} EtatDeLaJournee */
/** Un report demandé : le jour d'arrivée, le rang du créneau d'arrivée et le texte à écrire.
 *  @typedef {{date: Date, j: number, texte: string}} ReportDemande */
/** Le créneau qui recevrait la suite d'une activité : son jour et son rang. @typedef {{date: Date, j: number}} SuiteProposee */
/** Une activité à reprendre : son créneau, son rang (dans activitesANoter) et son entrée du bilan.
 *  @typedef {{activite: import("../journee/bilan-par-niveau.js").ActiviteANoter, seance: CreneauDuJour, i: number,
 *    x: EntreeDuBilan}} ActiviteAReprendre */

/* ---------- l'écran « Après la classe » : Bilan (à gauche) et Préparer (à droite) ---------- */
/** Les membres propres d'Apres, un par un (décrits ici pour que « this » soit connu partout).
 *  @typedef {{declarerPartie: (partie: object) => void, oublierDessin: () => void, prep: boolean,
 *    datePrep: Date|null, sig: string, dernierJourClasse: (date: Date) => Date|null,
 *    jourBilan: (e: EtatDeLaJournee) => Date|null, jourPrep: (e: EtatDeLaJournee) => Date|null | undefined,
 *    donneesJour: (date: Date) => Promise<FichierDuJour>,
 *    modJour: (date: Date, action: (deroule: DerouleDuJour) => void) => Promise<void>,
 *    laisserAPreparer: (force?: boolean) => void,
 *    signature: (e: EtatDeLaJournee, dateBilan: Date|null, datePrep: Date|null|undefined,
 *      donneesBilan: FichierDuJour|null) => string,
 *    rendre: (e: EtatDeLaJournee, force?: boolean) => Promise<void>,
 *    htmlBilan: (date: Date, j: FichierDuJour) => string,
 *    ligneDuBilanHtml: (seance: CreneauDuJour, i: number, x: EntreeDuBilan|null|undefined) => string,
 *    brancherBilan: (date: Date, j: FichierDuJour|null, racine?: ParentNode) => void,
 *    noterStatut: (date: Date, i: number, statut: ?string) => Promise<void>,
 *    montrerLesNotes: () => Promise<void>, toutFait: (date: Date) => Promise<Array<string|number>>,
 *    defaireFait: (date: Date, notees: Array<string|number>) => Promise<void>, rafraichir: () => Promise<void>,
 *    ouvrirBilan: (date: Date) => void,
 *    enregistrerPlan: (date: Date, plan: CreneauDuJour[], complet?: boolean) => void}} MembresDuCoeurDApres */
/** Les membres que apres-classe-reports.js range dans Apres (par declarerPartie) : les reports d'une activité.
 *  @typedef {{suggestion: (dateDepart: Date, seance: CreneauDuJour) => SuiteProposee|null,
 *    reporter: (dateDepart: Date, i: number) => Promise<void>,
 *    ecrireReport: (dateDepart: Date, i: number, ligne: ReportDemande) => Promise<CreneauDuJour|null>,
 *    aReprendre: (dateDepart: Date, j: FichierDuJour|null) => ActiviteAReprendre[],
 *    reporterPlusieurs: (dateDepart: Date) => Promise<number[]|null>,
 *    annulerReport: (dateDepart: Date, i: number) => Promise<void>}} MembresDesReports */
/** Les membres que apres-classe-preparation.js range dans Apres (par declarerPartie) : la préparation d'un jour.
 *  @typedef {{htmlPrep: (date: Date) => string,
 *    cartePrep: (seance: CreneauDuJour, i: number, premier: boolean, date: Date) => string,
 *    brancherPrep: (date: Date, racine?: ParentNode) => void,
 *    brancherPrepListe: (date: Date, bloc: HTMLElement) => void,
 *    brancherPrepLignes: (date: Date, bloc: HTMLElement, planJour: CreneauDuJour[]) => void}} MembresDeLaPreparation */
/** Tout Apres : ses membres et ceux de ses deux parties.
 *  @typedef {MembresDuCoeurDApres & MembresDesReports & MembresDeLaPreparation} MembresDApres */

/** « Après la classe » (Préparer › Le jour) : le bilan d'un jour (htmlBilan, brancherBilan) ; ses reports
 *  (apres-classe-reports.js) et la préparation d'un jour (apres-classe-preparation.js) sont des parties ;
 *  enregistrerPlan écrit le plan d'un jour.
 */
const Apres = /** @type {MembresDApres} */ (
  /** @type {MembresDuCoeurDApres & ThisType<MembresDApres>} */ ({
    /** Une partie de l'objet écrite dans un autre fichier (apres-classe-reports.js : les reports ; apres-classe-preparation.js :
     *  la préparation du jour) ajoute ses membres ; elle ne remplace rien. @param {object} partie */
    declarerPartie(partie) {
      for (const k of Object.keys(partie)) {
        if (Object.hasOwn(this, k)) throw new Error(`Apres.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
        /** @type {Record<string, unknown>} */ (this)[k] = /** @type {Record<string, unknown>} */ (partie)[k];
      }
    },
    /** Fait redessiner le bilan et la préparation au prochain rendu (les autres modules n'écrivent pas sig). */
    oublierDessin() {
      this.sig = "";
    },
    prep: false,
    datePrep: null,
    sig: "",
    /** Cherche le dernier jour de classe avant la date donnée. */
    dernierJourClasse(date) {
      let jour = new Date(date);
      for (let k = 0; k < 15; k++) {
        if (Calendrier.estEcole(jour) && creneaux(jour)?.length) return jour;
        jour = ajouterJours(jour, -1);
      }
      return null;
    },
    /** Le jour dont on fait le bilan. */
    jourBilan(e) {
      const auj = maintenant();
      if (e.type === "apres") return auj;
      if (this.prep && e.type === "cours") return null;
      if (ModeRemplacant.actif()) return null; // les bilans des jours passés sont réservés à l'enseignant
      const x = this.dernierJourClasse(ajouterJours(auj, -1));
      return x && (+auj - +x) / 864e5 < 8 ? x : null;
    },
    /** Le jour à préparer. */
    jourPrep(e) {
      if (this.datePrep) return this.datePrep;
      const auj = maintenant();
      if (e.type === "apres" || (this.prep && e.type === "cours")) return prochainJourDeClasse(auj);
      if (e.type === "off") return e.jour || prochainJourDeClasse(auj);
      return prochainJourDeClasse(auj);
    },
    /** Lit les données d'un jour. */
    async donneesJour(date) {
      return memeJour(date, maintenant())
        ? jour()
        : (await Store.lireCle(Store.cleJour(date))) || { date: texteDeLaDate(date), absents: [] };
    },
    /** Modifie le déroulé d'un jour et l'enregistre. */
    async modJour(date, action) {
      const deroule = structuredClone((await this.donneesJour(date)).deroule) || { i: 0, debut: null, journal: [] };
      deroule.journal ||= [];
      action(deroule);
      Deroule.enregistrer(deroule, date);
    },
    /* dans l'onglet Préparer, c'est lui qui redessine (preparer.js) : on lui passe le jour demandé */
    laisserAPreparer(force) {
      if (this.datePrep) {
        Preparer.retablir({ date: this.datePrep });
        Preparer.retablir({ lundi: lundiDe(this.datePrep) });
        this.datePrep = null;
      }
      if (force) Preparer.plusTard();
    },
    /* ce qui, s'il change, demande de redessiner le bilan et la préparation */
    signature(e, dateBilan, datePrep, donneesBilan) {
      return JSON.stringify([
        e.type,
        this.prep,
        dateBilan && texteDeLaDate(dateBilan),
        datePrep && texteDeLaDate(datePrep),
        donneesBilan?.deroule?.journal,
        dateBilan && creneaux(dateBilan),
        datePrep && creneaux(datePrep),
        datePrep && planDuJour(datePrep)?.source,
        Docs.index.length,
      ]);
    },
    /** Dessine le bilan de la veille et la préparation du lendemain. */
    async rendre(e, force) {
      if (vue === "prep") return this.laisserAPreparer(force);
      const ecranJournee = /** @type {ElementDePage} */ ($("#vueJournee"));
      /** @type {HTMLElement|null} */
      let zone = $("#apres", ecranJournee);
      if (!zone) {
        zone = el("div", { id: "apres" });
        ecranJournee.append(zone);
      }
      if (
        !force &&
        zone.contains(document.activeElement) &&
        /INPUT|TEXTAREA/.test(/** @type {Element} */ (document.activeElement).tagName)
      )
        return;
      const dateBilan = this.jourBilan(e),
        datePrep = this.jourPrep(e);
      const donneesBilan = dateBilan ? await this.donneesJour(dateBilan) : null;
      const sig = this.signature(e, dateBilan, datePrep, donneesBilan);
      if (!force && sig === this.sig) return;
      this.sig = sig;
      $("#vuePreparer .preparerJour")?.remove(); // un seul #apresClasseBilan / #apresClassePreparation dans la page : Préparer redessine le sien à son ouverture
      const bilan =
        dateBilan &&
        html`<div class="card journeeBilan" id="apresClasseBilan">${this.htmlBilan(dateBilan, /** @type {FichierDuJour} */ (donneesBilan))}</div>`;
      const preparation = datePrep ? this.htmlPrep(datePrep) : html`<p class="small">Aucun jour de classe prévu.</p>`;
      zone.innerHTML = html`${bilan}<div class="card journeePreparation" id="apresClassePreparation">${preparation}</div>`;
      zone.classList.toggle("journeeSeule", !dateBilan);
      if (dateBilan) this.brancherBilan(dateBilan, donneesBilan, zone);
      if (datePrep) this.brancherPrep(datePrep, zone);
    },
    /* ----- bilan ----- */
    htmlBilan(date, j) {
      const acts = bilanEnOrdre(j.deroule?.journal, date),
        faits = acts.filter(({ entree }) => entree?.statut).length,
        auj = memeJour(date, maintenant());
      const aide =
        auj &&
        this.prep === false &&
        etatJournee().type === "apres" &&
        html`<p class="small journeeAide">La journée est finie. En une minute : cochez ce qui n'a pas été fait, notez ce qui compte, reportez ce qui reste à faire.</p>`;
      const lignes = acts.map(({ creneau, numero, entree }) => this.ligneDuBilanHtml(creneau, numero, entree));
      return html`<div class="journeeEntete"><div><div class="etiquetteTitre">Bilan</div><h2>${auj ? "Aujourd'hui" : majuscule(dateTexte(date))}</h2></div><span style="flex:1"></span>
        <span class="small">${faits} / ${acts.length} renseignées</span><button class="btn" id="apresClasseToutRenseigner" \
title="Marquer comme faites toutes les activités pas encore renseignées">${svg("coche")} Tout le reste est fait</button></div>
      ${aide}
      <div class="journeeListe">${lignes}</div>`;
    },
    /* une activité du bilan (i : son rang dans activitesANoter) : sa note, son report éventuel et les boutons de son statut */
    ligneDuBilanHtml(seance, i, x) {
      const statut = x?.statut;
      const detail =
        (seance.contenu || seance.detail) && html`<span class="small">${seance.contenu || seance.detail}</span>`;
      return html`<div class="ligneJour${statut ? " st-" + statut : ""}" data-rang-ligne="${i}">
          <div class="pictoActivite" style="background-color:${couleur(seance.type)}">${svg(pictogrammeDuCreneau(seance))}</div>
          <div class="journeeTexte"><b>${pastilleDeNiveauHtml(seance)}${seance.titre}</b>${detail}
            ${noteHtml(x)}
            ${boutonReporterHtml(statut, x)}
            ${reportFaitHtml(x)}</div>
          <div class="journeeStatut boutonsSegmentes">${statutsDuBilanHtml(statut)}</div>
          </div>`;
    },
    /* le statut d'une activité, choisi dans le bilan (null : le retirer). Aujourd'hui, c'est le même geste que la case de
       la Journée : noter l'activité en cours fait passer à la suivante, sinon « Valider » effacerait ce choix */
    async noterStatut(date, i, statut) {
      const activite = activitesANoter(date)[i];
      if (memeJour(date, maintenant()) && !Apercu.date)
        return /** @type {DerouleAvecGestes} */ (Deroule).statutDUneActivite(activite, statut);
      await this.modJour(date, deroule => {
        deroule.journal = noterLActivite(deroule.journal, date, activite, statut);
      });
    },
    /** Branche les boutons du bilan. @param {Date} date @param {FichierDuJour|null} j @param {ParentNode} [racine] */
    brancherBilan(date, j, racine = document) {
      const bloc = /** @type {ElementDePage} */ ($("#apresClasseBilan", racine)),
        activites = activitesANoter(date);
      bloc.dataset.jourDuBilan = texteDeLaDate(date);
      /** Écrit une valeur dans le déroulé du jour. @param {number} rang @param {(entree: EntreeDuBilan) => void} action */
      const ecrire = (rang, action) =>
        this.modJour(date, deroule => {
          const { creneau, i } = activites[rang];
          noterBilan(deroule.journal, creneau, i, action);
          deroule.journal = sansEntreesVides(deroule.journal);
        }).then(() => this.rendre(etatJournee(), !document.activeElement?.matches(".journeeNote")));
      bloc.querySelectorAll(".ligneJour").forEach(ligne => {
        const i = +(/** @type {string} */ (ligne.dataset.rangLigne));
        ligne.querySelectorAll("[data-statut-seance]").forEach(
          element =>
            (element.onclick = () => {
              const choisi = element.classList.contains("on") ? null : element.dataset.statutSeance || null;
              return this.noterStatut(date, i, choisi).then(() => this.rendre(etatJournee(), true));
            })
        );
        const n = /** @type {HTMLInputElement} */ (/** @type {unknown} */ ($(".journeeNote", ligne)));
        // la note protégée lâche le curseur le temps du code, puis le reprend si le code est juste : on tape la suite.
        // Préparer a pu se redessiner derrière le pavé du code : la note est alors cherchée dans le bilan neuf
        n.onfocus = async () => {
          if (notesLisibles()) return;
          n.blur();
          if (!(await Code.exiger(NOTES_DU_BILAN, { titre: "Notes de l'enseignant" }))) return;
          await this.montrerLesNotes();
          const note = n.isConnected ? n : $(`#apresClasseBilan [data-rang-ligne="${i}"] .journeeNote`);
          note?.focus();
        };
        // Entrée enregistre la note (évènement « change ») et garde le curseur : la suite tapée reste dans la note, au
        // lieu de partir en raccourcis ; tant que le curseur y est, le bilan ne se redessine pas (ecrire)
        n.onkeydown = evenement => evenement.stopPropagation();
        n.onchange = () => {
          if (!notesLisibles()) return;
          // lu tout de suite : le bilan s'enregistre un peu plus tard, et le verrou aura peut-être vidé le champ
          const texte = n.value.trim(),
            champ = ModeRemplacant.actif() ? "noteRemplacant" : "note";
          ecrire(i, x => {
            if (texte) x[champ] = texte;
            else delete x[champ];
          });
        };
        $("[data-rep]", ligne)?.addEventListener("click", () => this.reporter(date, i));
        $("[data-annrep]", ligne)?.addEventListener("click", () => this.annulerReport(date, i));
      });
      elementExige("#apresClasseToutRenseigner", bloc).onclick = () =>
        this.toutFait(date).then(() => this.rendre(etatJournee(), true));
    },
    /** Le code vient d'être donné : les notes reviennent dans les bilans déjà dessinés, sans les redessiner. */
    async montrerLesNotes() {
      for (const bilan of document.querySelectorAll("[data-jour-du-bilan]")) {
        const date = dateDuTexte(/** @type {HTMLElement} */ (bilan).dataset.jourDuBilan ?? ""),
          { deroule } = await this.donneesJour(date);
        montrerLesNotes(bilan, date, deroule?.journal);
      }
    },
    /* « Tout le reste est fait » : note faites les activités sans statut ; rend celles qui viennent d'être notées
     (cleDeLActivite), pour pouvoir le défaire (assistant : « Bilan en un geste ») */
    async toutFait(date) {
      const notees = /** @type {Array<string|number>} */ ([]);
      await this.modJour(date, deroule => {
        for (const activite of bilanEnOrdre(deroule.journal, date)) {
          if (activite.entree?.statut) continue;
          deroule.journal = noterLActivite(deroule.journal, date, activite, "fait");
          notees.push(cleDeLActivite(activite));
        }
      });
      return notees;
    },
    /** Remet à faire les activités notées comme faites. */
    async defaireFait(date, notees) {
      await this.modJour(date, deroule => {
        for (const activite of activitesANoter(date))
          if (notees.includes(cleDeLActivite(activite)) && statutDe(deroule.journal, activite) === "fait")
            deroule.journal = noterLActivite(deroule.journal, date, activite, null);
      });
    },
    /* après un changement fait hors de l'écran du bilan (assistant) : l'Accueil, ses cases « faite » et Préparer se redessinent */
    rafraichir() {
      this.sig = "";
      rendreJournee(true);
      return this.rendre(etatJournee(), true);
    },
    ouvrirBilan(date) {
      Preparer.montrerBilan(true);
      Preparer.ouvrir("jour", date);
    },
    /* le plan d'un jour : écrit par le cahier journal (CJ.enregistrerPlan, journee/cahier-journal.js), que les autres
     outils de Préparer appellent directement (ils n'importent pas ce module, qui les importe) */
    enregistrerPlan(date, plan, complet) {
      CahierJournal.enregistrerPlan(date, plan, complet);
    },
  })
);
/* joindre un document à une activité de « Le jour » redessine cet écran (preparer/ressources.js, chargé avant ce
   module : il ne l'importe pas, et ce module l'importe) */
Ressources.declarerJour({ rendre: (e, force) => Apres.rendre(/** @type {EtatDeLaJournee} */ (e), force) });
/* le déroulé de la journée et le cahier journal (journee/) font redessiner le bilan en entier (ils n'importent pas ce module) */
EcranJournee.declarer({ oublierBilan: () => Apres.oublierDessin() });
Crochets.sur("verrou:ouvert", () => Apres.montrerLesNotes());
/* pas de modification depuis la Journée : le bouton « Modifier » disparaît */
$("#btnPlan")?.classList.add("hidden");

/* ---------- actions de l'assistant (registre coeur/actions.js) : le bilan en un geste, les reports groupés ---------- */
Actions.declarer({
  id: "bilan",
  rang: 70,
  nom: "Bilan en un geste",
  icone: "cahierJ",
  priorite: 60,
  rappel: true,
  description:
    "Quand des activités d’une journée finie n’ont pas de bilan : « Tout est fait » les note faites d’un clic (annulable), « Je détaille » ouvre le bilan.",
  /** Dit quand cette tâche se déclenche.
   *  @param {unknown} seance @param {{bilan?: number, bilanDate: Date}} contexte */
  quand(seance, contexte) {
    if (!contexte.bilan) return null;
    const date = contexte.bilanDate,
      n = contexte.bilan;
    return {
      cle: "bilan:" + texteDeLaDate(date),
      date: texteDeLaDate(date),
      titre: `${n} activité${n > 1 ? "s" : ""} sans bilan renseigné`,
      raison:
        `Bilan du ${dateTexte(date)} : l’absence de statut ne signifie pas que l’activité n’a pas été ` +
        `faite. « Tout est fait » note faites les activités sans statut ; « Je détaille » ouvre le bilan.`,
      bouton: "Tout est fait",
      gestes: [{ nom: "Je détaille", faire: () => Apres.ouvrirBilan(date) }],
    };
  },
  /** Fait la tâche. @param {{date: string}} option */
  async faire(option) {
    const date = dateDuTexte(option.date),
      notees = await Apres.toutFait(date);
    if (!notees.length) return null;
    await Apres.rafraichir();
    return {
      texte: `Bilan du ${dateTexte(date)} : ${notees.length} activité${notees.length > 1 ? "s notées faites" : " notée faite"}`,
      donnees: { date: option.date, notees },
    };
  },
  /** @param {{date: string, notees: Array<string|number>}} x */
  async annuler(x) {
    await Apres.defaireFait(dateDuTexte(x.date), x.notees);
    await Apres.rafraichir();
  },
});
Actions.declarer({
  id: "reprises",
  rang: 80,
  nom: "Reporter les reprises",
  icone: "historique",
  priorite: 70,
  rappel: true,
  description:
    "Quand des activités sont notées en partie, à revoir ou pas faites : montre où irait la suite de chacune (prochain créneau de la même matière) et l’écrit après votre accord.",
  /** Dit quand cette tâche se déclenche.
   *  @param {unknown} seance @param {{reprises?: number, bilanDate: Date}} contexte */
  quand(seance, contexte) {
    if (!contexte.reprises) return null;
    const date = contexte.bilanDate,
      n = contexte.reprises;
    return {
      cle: "reprises:" + texteDeLaDate(date),
      date: texteDeLaDate(date),
      titre: `${n} activité${n > 1 ? "s" : ""} à examiner pour une reprise`,
      raison: `Bilan du ${dateTexte(date)} : activités marquées en partie, à revoir ou non faites, sans report enregistré. « Reporter la suite… » montre d’abord où irait chacune.`,
      bouton: "Reporter la suite…",
      gestes: [{ nom: "Voir le bilan", faire: () => Apres.ouvrirBilan(date) }],
    };
  },
  /** Fait la tâche. @param {{date: string}} option */
  async faire(option) {
    const date = dateDuTexte(option.date),
      faits = await /** @type {MembresDApres} */ (Apres).reporterPlusieurs(date);
    if (!faits) return null;
    await Apres.rafraichir();
    return {
      texte: `${faits.length} reprise${faits.length > 1 ? "s reportées" : " reportée"} (bilan du ${dateTexte(date)})`,
      donnees: { date: option.date, rangs: faits },
    };
  },
  /** @param {{date: string, rangs: number[]}} x */
  async annuler(x) {
    for (const i of x.rangs) await /** @type {MembresDApres} */ (Apres).annulerReport(dateDuTexte(x.date), i);
    await Apres.rafraichir();
  },
});

export { Apres };

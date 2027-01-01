/* LE RAPPORT DU JOUR : faites, en partie, à revoir, pas faites, passées, non cochées, notes et ce qui est à reprendre ; mêmes
   règles que le rapport de la semaine. Copier, télécharger, enregistrer dans le dossier « rapports ».
   Couche : fonctions (journee/). Emploie le déroulé (deroule.js), les statuts du bilan, le modèle, le rapport de la semaine (rapport.js) et le
     calendrier.
   Données : enregistre le rapport du jour dans le dossier « rapports » ; lit le bilan (section « deroule » des fichiers du jour).
   Accroches : écoute « journee:rendu » (le rapport ouvert suit la journée) ; déclare l'action « rapport » de l'assistant.
   Pourquoi ainsi : les cases de la Journée, le menu de « Valider » et le bilan de Préparer écrivent tous le même statut ; un
     seul endroit où l'information est rangée, donc un rapport cohérent. */
import { ajouterJours, dateDuTexte, lundiDe, memeJour } from "../calendrier/calendrier.js";
import { Actions } from "../coeur/actions.js";
import { Code } from "../coeur/code-protection.js";
import { Crochets } from "../coeur/crochets.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { toast } from "../coeur/messages.js";
import { elementExige, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Store } from "../coeur/stockage.js";
import { telechargerFichier } from "../coeur/telechargement.js";
import { dateTexte, heureTexte, maintenant, majuscule, plage, texteDeLaDate } from "../coeur/temps.js";
import { jour } from "../eleves/eleves-et-appel.js";
import { bilanEnOrdre, nomAvecNiveau } from "./bilan-par-niveau.js";
import { etatJournee } from "./deroule.js";
import { creneaux, planDuJour } from "./edt-modele.js";
import { hhmm, mdVersHtml, Rapport, surUneLigne } from "./rapport.js";
import { contenuPrepare } from "./seance-preparee.js";
import { compterLesStatuts, resumeDuBilan, statutDuBilan, STATUTS, texteDuStatut } from "./statuts-du-bilan.js";

/** @typedef {import("./deroule.js").ActiviteDuJour} ActiviteDuJour */
/** @typedef {import("./deroule.js").EntreeDuJournal} EntreeDuJournal */
/** @typedef {import("./edt-modele.js").JourPrepare} JourPrepare */
/** @typedef {import("../eleves/eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** Une activité du rapport avec son entrée du bilan. @typedef {{creneau: ActiviteDuJour, e: ?EntreeDuJournal}} ActiviteDuRapport */

/** « s » au pluriel @param {number} nombre */
function sAuPluriel(nombre) {
  return nombre > 1 ? "s" : "";
}
/** La note d'une activité et celle du remplaçant, sur une ligne. @param {?EntreeDuJournal} entree */
const notesDuRapport = entree =>
  [entree?.note, entree?.noteRemplacant && `Remplaçant : ${entree.noteRemplacant}`].filter(Boolean).join(" / ");
/** la ligne « Plan suivi » du rapport : le plan, le remplaçant, le nombre d'absents
 *  @param {?JourPrepare} planDuJourLu @param {Partial<FichierDuJour>} j le fichier du jour */
function lignePlanSuivi(planDuJourLu, j) {
  const source = planDuJourLu ? planDuJourLu.source : "emploi du temps type";
  const remplacant = j.remplacant ? " · journée assurée par un·e remplaçant·e" : "";
  const absents = j.absents?.length ? ` · ${j.absents.length} absent${sAuPluriel(j.absents.length)}` : "";
  return `Plan suivi : ${source}${remplacant}${absents}`;
}
/** Ce que montre la fenêtre du rapport, sans l'heure de rédaction : deux empreintes égales, rien à redessiner.
 *  @param {string} texte le rapport @returns {string} */
const empreinteDuRapport = texte => JSON.stringify([!!Store.dir, texte.replace(/^Généré par Glacis .*$/m, "")]);
const RAPPORT_DU_JOUR = declarerEcranProtege("Rapport du jour", { fenetres: ["rapportjour"] });

/** Le rapport du jour (texte, ouvrir, ecrire). */
const JourneeFaites = {
  /** le jour du rapport ouvert @type {?Date} */
  jourOuvert: null,
  /** le corps du panneau du rapport ouvert @type {?HTMLElement} */
  corps: null,
  /** le jour du rapport dessiné dans la fenêtre @type {?Date} */
  jourDessine: null,
  /** l'empreinte du rapport dessiné (empreinteDuRapport) */
  empreinteDessinee: "",
  /** la minuterie qui relit le rapport ouvert @type {ReturnType<typeof setTimeout> | null} */
  _minuterie: null,
  /* ---------- rapport du jour ---------- */
  /** @param {Date} date @returns {Promise<Partial<FichierDuJour>>} le fichier du jour */
  async donnees(date) {
    return memeJour(date, maintenant()) ? jour() : (await Store.lireCle("jour:" + texteDeLaDate(date))) || {};
  },
  /** Écrit le texte du rapport du jour. @param {Date} date @returns {Promise<string>} */
  async texte(date) {
    const j = await this.donnees(date),
      activites = bilanEnOrdre(j.deroule?.journal, date),
      planDuJourLu = planDuJour(date);
    const cell = (/** @type {unknown} */ valeur) =>
      String(valeur || "")
        .replace(/\|/g, "/")
        .replace(/\n/g, " ");
    /** @type {Object<string, ActiviteDuRapport[]>} */
    const groupes = { rien: [] },
      /** @type {string[]} */
      notes = [],
      lignes = [];
    lignes.push(
      `# Rapport du ${dateTexte(date)}`,
      "",
      `Généré par Glacis le ${dateTexte(maintenant())} à ${heureTexte(maintenant().getHours() * 60 + maintenant().getMinutes())}.`,
      "",
      lignePlanSuivi(planDuJourLu, j),
      ""
    );
    activites.forEach(({ creneau, entree }) => {
      const cle = entree?.statut && statutDuBilan(entree.statut) ? entree.statut : "rien",
        note = notesDuRapport(entree);
      (groupes[cle] ||= []).push({ creneau, e: entree });
      if (note) notes.push(`- ${surUneLigne(`${nomAvecNiveau(creneau)} : ${note}`)}`);
    });
    const compte = compterLesStatuts(activites.map(({ entree }) => entree?.statut));
    lignes.push(`Bilan : ${resumeDuBilan(compte, "non cochée")}`, "");
    lignes.push("| Prévu | Activité | Contenu prévu | Statut | Réel | Note |", "|---|---|---|---|---|---|");
    activites.forEach(({ creneau, entree }) => {
      const reel = entree?.debut && entree?.fin ? `${hhmm(entree.debut)} – ${hhmm(entree.fin)}` : "";
      lignes.push(
        `| ${plage(creneau)} | ${cell(nomAvecNiveau(creneau))} | ${cell(contenuPrepare(creneau) || creneau.detail)} ` +
          `| ${texteDuStatut(entree?.statut, "non cochée")} | ${reel} | ${cell(notesDuRapport(entree))} |`
      );
    });
    /** Écrit une liste d'activités sous un titre. @param {string} cle leur statut @param {string} titre */
    const liste = (cle, titre) => {
      if (groupes[cle]?.length)
        lignes.push(
          "",
          `## ${titre}`,
          "",
          ...groupes[cle].map(({ creneau, e: entree }) => {
            const contenu = contenuPrepare(creneau),
              report = entree?.reporte ? ` (reporté au ${dateTexte(dateDuTexte(entree.reporte.date))})` : "";
            return `- ${surUneLigne(`${nomAvecNiveau(creneau)}${contenu ? " : " + contenu : ""}${report}`)}`;
          })
        );
    };
    for (const [cle, statut] of Object.entries(STATUTS)) liste(cle, statut.titreDeListe);
    liste("rien", "Non cochées");
    if (notes.length) lignes.push("", "## Notes", "", ...notes);
    if (j.messageRemplacant) lignes.push("", `Message du remplaçant : ${j.messageRemplacant}`);
    return lignes.join("\n") + "\n";
  },
  /** @param {Date} date @returns {string} */
  nomFichier(date) {
    return `rapports/rapport-du-${texteDeLaDate(date)}.md`;
  },
  /** Écrit le rapport du jour dans un fichier. @param {Date} date */
  async ecrire(date) {
    if (!Store.dir) return false;
    try {
      await Store.ecrire(this.nomFichier(date), await this.texte(date));
      return true;
    } catch {
      return false;
    }
  },
  /* le jour du rapport par défaut : la journée en cours ou finie (rien sur un aperçu ou hors des jours de classe) */
  jourDefaut() {
    const e = etatJournee();
    if (e.apercu || !["cours", "apres"].includes(e.type)) return null;
    return e.jour || maintenant();
  },
  /** Ouvre le rapport du jour. @param {Date} [date] */
  async ouvrir(date) {
    if (!(await Code.exiger(RAPPORT_DU_JOUR))) return;
    this.jourOuvert = date || this.jourDefaut() || this.dernierJour();
    if (!this.jourOuvert) return toast("Aucun jour de classe à résumer.", "warn");
    Panneaux.fermer("rapportjour");
    Panneaux.ouvrir(
      "rapportjour",
      { titre: "Rapport du jour", icone: "fichier", largeur: 70, h: 46 },
      (/** @type {HTMLElement} */ bouton) => {
        this.corps = bouton;
        this.rendre();
      }
    );
  },
  /** Donne le dernier jour de classe passé. */
  dernierJour() {
    let x = maintenant();
    for (let k = 0; k < 30; k++) {
      if (creneaux(x)?.length) return x;
      x = ajouterJours(x, -1);
    }
    return null;
  },
  /** Redessine le rapport ouvert si la journée a changé. L'Accueil s'annonce chaque seconde : redessiner à chaque fois
   *  ramènerait la lecture en haut de la page. */
  async suivre() {
    const jourSuivi = this.jourOuvert;
    if (!this.corps?.isConnected || !jourSuivi) return;
    const empreinte = empreinteDuRapport(await this.texte(jourSuivi));
    if (jourSuivi === this.jourOuvert && empreinte !== this.empreinteDessinee) await this.rendre();
  },
  /** Dessine le rapport du jour ; le même jour redessiné garde la hauteur de lecture. */
  async rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    // rapport du jour, écrit en texte (markdown) puis affiché
    const jourRapport = /** @type {Date} */ (this.jourOuvert),
      texte = await this.texte(jourRapport);
    // le panneau : date avec flèches, texte du rapport, boutons Copier, Télécharger, Enregistrer
    const ouEstLeRapport = Store.dir
      ? html`Enregistré dans <b>${this.nomFichier(jourRapport)}</b>.`
      : "Dossier non connecté : utilisez « Télécharger ».";
    const rapportHtml = mdVersHtml(texte);
    const hauteurDeLecture =
      this.jourDessine === jourRapport ? corps.querySelector(".texteRapport")?.scrollTop || 0 : 0;
    this.jourDessine = jourRapport;
    this.empreinteDessinee = empreinteDuRapport(texte);
    corps.innerHTML = html`<div class="panneauEnColonne">
      <div class="enTeteNavigation"><button class="btn" data-saut-jours="-1" title="Jour de classe précédent">‹</button>\
<b>${majuscule(dateTexte(jourRapport))}</b><button class="btn" data-saut-jours="1" title="Jour de classe suivant">›</button>
        <span style="flex:1"></span><button class="btn mini" id="boutonRapportSemaine" title="Le rapport de toute la semaine">Rapport de la semaine</button></div>
      <div class="texteRapport">${rapportHtml}</div>
      <div class="rangeeBoutonsBas"><span class="small">${ouEstLeRapport} Cochez ou décochez dans la journée : le rapport suit.</span><span style="flex:1"></span>
        <button class="btn" id="boutonCopierRapportJour">Copier le texte</button><button class="btn" id="boutonTelechargerRapportJour">Télécharger</button>\
<button class="btn actionPrincipale" id="boutonValiderRapportJour">${Store.dir ? "Enregistrer" : "Fermer"}</button></div></div>`;
    elementExige(".texteRapport", corps).scrollTop = hauteurDeLecture;
    // flèches : jour de classe précédent ou suivant (les jours sans activité sont sautés, 60 jours au plus)
    corps.querySelectorAll("[data-saut-jours]").forEach(
      (/** @type {HTMLElement} */ element) =>
        (element.onclick = () => {
          let jourVise = new Date(jourRapport);
          for (let k = 0; k < 60; k++) {
            jourVise = ajouterJours(jourVise, +(/** @type {string} */ (element.dataset.sautJours)));
            if (creneaux(jourVise)?.length) break;
          }
          this.jourOuvert = jourVise;
          this.rendre();
        })
    );
    elementExige("#boutonRapportSemaine", corps).onclick = () => Rapport.ouvrir(lundiDe(jourRapport));
    // copier dans le presse-papiers ; le navigateur peut refuser
    elementExige("#boutonCopierRapportJour", corps).onclick = async () => {
      try {
        await navigator.clipboard.writeText(texte);
        toast("Rapport du jour copié.");
      } catch {
        toast("Copie impossible dans ce navigateur.", "warn");
      }
    };
    // télécharger : le fichier est fabriqué sur place à partir du texte
    elementExige("#boutonTelechargerRapportJour", corps).onclick = () => {
      telechargerFichier(new Blob([texte], { type: "text/markdown" }), this.nomFichier(jourRapport).split("/")[1]);
    };
    // Enregistrer écrit le rapport dans le dossier « rapports » (si connecté), puis ferme le panneau
    elementExige("#boutonValiderRapportJour", corps).onclick = async () => {
      if (Store.dir && (await this.ecrire(jourRapport)))
        toast("Rapport du jour enregistré dans le dossier « rapports ».");
      Panneaux.fermer("rapportjour");
    };
  },
};
/* le rapport ouvert suit les changements de la journée */
Crochets.sur("journee:rendu", () => {
  if (JourneeFaites.corps?.isConnected && JourneeFaites.jourOuvert && memeJour(JourneeFaites.jourOuvert, maintenant()))
    (clearTimeout(JourneeFaites._minuterie),
      (JourneeFaites._minuterie = setTimeout(() => JourneeFaites.suivre(), 300)));
});

/* ---------- action de l'assistant (registre coeur/actions.js) : le rapport du jour, une fois le bilan complet ---------- */
Actions.declarer({
  id: "rapport",
  rang: 90,
  nom: "Rapport du jour",
  icone: "fichier",
  priorite: 35,
  niveaux: ["proposer", "auto"],
  description:
    "Quand la journée est finie et que chaque activité a son bilan : écrit le rapport du jour dans le dossier « rapports » (le fichier se réécrit sans risque).",
  /** Dit quand proposer le rapport du jour.
   *  @param {import("../coeur/actions.js").Sujet} semaine @param {import("./rapport.js").ContexteDeFinDeSemaine} contexte */
  async quand(semaine, contexte) {
    if (!semaine.dossier || !contexte.bilanPret || !contexte.bilanDate) return null;
    const jourBilan = contexte.bilanDate,
      cle = "rapport:" + texteDeLaDate(jourBilan);
    const entree = Actions.entree(cle);
    if (entree && !entree.annule) return null;
    if ((this._ecrits ||= new Set()).has(cle)) return null;
    if ((await Store.lire(JourneeFaites.nomFichier(jourBilan))) != null) {
      this._ecrits.add(cle);
      return null;
    } // déjà écrit depuis la fenêtre « Rapport du jour »
    return {
      cle,
      date: texteDeLaDate(jourBilan),
      titre: `Écrire le rapport du ${dateTexte(jourBilan)}`,
      bouton: "Écrire le rapport",
      raison:
        "Le bilan de cette journée est complet. Le rapport (activités faites, à reprendre, notes) sera rangé dans le dossier « rapports » ; il reste modifiable depuis « Rapport du jour ».",
      gestes: [{ nom: "Voir le rapport", faire: () => JourneeFaites.ouvrir(jourBilan) }],
    };
  },
  /** Fait ce que propose le rapport du jour. @param {{date: string}} options */
  async faire(options) {
    const jourDemande = dateDuTexte(options.date);
    if (!(await JourneeFaites.ecrire(jourDemande))) return null;
    return { texte: `Rapport du ${dateTexte(jourDemande)} écrit dans le dossier « rapports »` };
  },
});

export { JourneeFaites };

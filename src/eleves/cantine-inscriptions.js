/* Cantine, inscriptions à l'avance : la liste des élèves qui mangent un jour à venir.
   Couche : fonctions (eleves/), partie de Cantine (voir cantine.js). Emploie coeur/, calendrier/ et eleves-et-appel.js.
   Données : écrit cantine (reglages/cantine.json : inscriptions) par Cantine.inscrire et Cantine.memoriser ; rien d'autre.
   Accroches : ajoute ses membres à Cantine (declarerPartie) ; Cantine.rendre les appelle selon l'onglet choisi.
   Pourquoi ainsi : l'écran des inscriptions est sorti de cantine.js pour que chaque écran de la cantine tienne dans son
     module ; il reste une partie de Cantine, qui garde son état (onglet, jour choisi). */
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, html } from "../coeur/page.js";
import { dateTexte, maintenant, majuscule, texteDeLaDate } from "../coeur/temps.js";
import { Cantine } from "./cantine.js";

/** @typedef {import("./cantine.js").CantineComplete} CantineComplete */
/** Les membres que cette partie ajoute à Cantine (l'écran « Inscrire à l'avance »).
 *  @typedef {{brancherFleches: (zone: HTMLElement, date: Date, aller: (jour: Date) => void) => void,
 *    joursPreparesHtml: (prevues: string[], date: Date) => string, rendreInscrire: (zone: HTMLElement) => void
 *  }} MembresDesInscriptions */

/* l'alerte de l'écran des inscriptions quand le jour choisi n'est pas un jour de classe */
const SANS_CLASSE_CE_JOUR = html`<p class="cantineStatut cantineStatutAttention" style="margin:0">Attention : pas de classe prévue ce jour-là dans le calendrier.</p>`;
/* écran des inscriptions : d'où vient la liste du jour choisi */
/** @param {?string} source @param {string} nomDuJour @returns {string} */
function origineDesInscriptions(source, nomDuJour) {
  if (source === "inscription") return "Inscriptions enregistrées pour ce jour.";
  if (source === "habitude") return `Liste habituelle du ${nomDuJour} (cliquez pour l'ajuster).`;
  return "Aucune liste prévue pour ce jour.";
}

/** @type {MembresDesInscriptions & ThisType<CantineComplete>} */
const membresDesInscriptions = {
  /** Les flèches de la fenêtre d'inscription : elles cherchent le prochain jour de classe (30 jours au plus). Reculer
   *  jusqu'à aujourd'hui ouvre le dernier jour de classe dans l'historique, où un jour passé se corrige. */
  brancherFleches(zone, date, aller) {
    zone.querySelectorAll("[data-decalage-jour]").forEach(
      element =>
        (element.onclick = () => {
          let jourVise = new Date(date);
          for (let k = 0; k < 30; k++) {
            jourVise = ajouterJours(jourVise, +(/** @type {string} */ (element.dataset.decalageJour)));
            if (Calendrier.estEcole(jourVise)) break;
          }
          aller(jourVise);
        })
    );
  },
  /* écran des inscriptions : les jours déjà préparés, à cliquer (nombre d'inscrits de chacun) ; rien s'il n'y en a pas */
  joursPreparesHtml(prevues, date) {
    if (!prevues.length) return "";
    const jourPrepare = (/** @type {string} */ prevue) => {
      const dateCourte = majuscule(dateTexte(dateDuTexte(prevue)).split(" ").slice(0, 3).join(" "));
      return html`<button class="tag${prevue === texteDeLaDate(date) ? " elementChoisi" : ""}" data-date-prevue="${prevue}">${dateCourte} · ${(this.liste(dateDuTexte(prevue)) || []).length}</button>`;
    };
    return html`<div class="cantineJoursPrepares"><span class="small">Jours déjà préparés :</span> ${prevues.map(jourPrepare)}</div>`;
  },
  /** Dessine la fenêtre des inscriptions à l'avance : un jour à venir, ses inscrits, les boutons et les jours déjà
   *  préparés. */
  rendreInscrire(zone) {
    const auj = maintenant();
    // la date choisie est toujours un jour à venir : par défaut, le prochain jour de classe
    if (!this.dateI || texteDeLaDate(this.dateI) <= texteDeLaDate(auj))
      this.dateI = Calendrier.prochainJourDeClasse(auj) || ajouterJours(auj, 1);
    const date = this.dateI,
      nomDuJour = this.nomJour(date),
      src = this.source(date),
      liste = this.liste(date) || [],
      hab = this.habitudes()[nomDuJour];
    const prevues = Object.keys(this.inscriptions())
      .filter(cle => cle > texteDeLaDate(auj))
      .sort();
    // la fenêtre : choix de la date, prénoms à cliquer, boutons d'action, jours déjà préparés
    zone.innerHTML = html`<div class="colonnePleineHauteur">
      <div class="enTeteNavigation"><button class="btn" data-decalage-jour="-1" title="Jour de classe précédent (un jour passé se corrige dans l'historique)">‹</button>\
<b>${majuscule(dateTexte(date))}</b><button class="btn" data-decalage-jour="1">›</button>
        <input type="date" id="cantineDateAvance" value="${texteDeLaDate(date)}">
        <span class="small">${origineDesInscriptions(src, nomDuJour)}</span></div>
      ${Calendrier.estEcole(date) ? "" : SANS_CLASSE_CE_JOUR}
      <div class="tags" id="cantineInscriptionEleves"></div>
      <div class="cantineResultat"><b class="compteDeLaCantine">${liste.length}</b> inscrit${liste.length > 1 ? "s" : ""} à la cantine</div>
      <div class="cantineActions"><button class="btn" id="cantineInscriptionTous">Tout le monde</button><button class="btn" id="cantineInscriptionAucun">Personne</button>
        ${hab ? html`<button class="btn" id="cantineInscriptionsHabituelle">Liste habituelle du ${nomDuJour}</button>` : ""}
        ${src === "inscription" ? html`<button class="btn" id="cantineInscriptionsEffacer">Effacer ces inscriptions</button>` : ""}
        <button class="btn" id="cantineInscriptionsMemoriser">Mémoriser comme liste du ${nomDuJour}</button></div>
      ${this.joursPreparesHtml(prevues, date)}</div>`;
    const aller = (/** @type {Date} */ x) => {
      if (texteDeLaDate(x) <= texteDeLaDate(auj)) return this.montrerDansLHistorique(x);
      this.dateI = x;
      this.rendre();
    };
    this.brancherFleches(zone, date, aller);
    elementExige("#cantineDateAvance", zone).onchange = evenement => {
      if (/** @type {HTMLInputElement} */ (evenement.target).value)
        aller(dateDuTexte(/** @type {HTMLInputElement} */ (evenement.target).value));
    };
    zone
      .querySelectorAll("[data-date-prevue]")
      .forEach(
        element => (element.onclick = () => aller(dateDuTexte(/** @type {string} */ (element.dataset.datePrevue))))
      );
    // un clic sur un prénom l'ajoute ou le retire de l'inscription de ce jour
    this.puces(
      /** @type {HTMLElement} */ ($("#cantineInscriptionEleves", zone)),
      this.elevesAMontrer(date),
      liste,
      [],
      nom => {
        const listeDuJour = this.liste(date) || [];
        this.inscrire(
          date,
          listeDuJour.includes(nom) ? listeDuJour.filter(autreEleve => autreEleve !== nom) : [...listeDuJour, nom]
        );
        this.rendre();
      }
    );
    elementExige("#cantineInscriptionTous", zone).onclick = () => {
      this.inscrire(date, this.elevesLe(date));
      this.rendre();
    };
    elementExige("#cantineInscriptionAucun", zone).onclick = () => {
      this.inscrire(date, []);
      this.rendre();
    };
    // « Liste habituelle » et « Effacer » retirent l'inscription : le jour retombe sur la liste habituelle
    $("#cantineInscriptionsHabituelle", zone)?.addEventListener("click", () => {
      this.inscrire(date, null);
      this.rendre();
    });
    $("#cantineInscriptionsEffacer", zone)?.addEventListener("click", () => {
      this.inscrire(date, null);
      this.rendre();
    });
    elementExige("#cantineInscriptionsMemoriser", zone).onclick = () => {
      this.memoriser(nomDuJour, liste);
      toast(`Liste habituelle du ${nomDuJour} mémorisée.`);
      this.rendre();
    };
  },
};
Cantine.declarerPartie(membresDesInscriptions);

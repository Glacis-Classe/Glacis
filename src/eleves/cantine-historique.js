/* Cantine, historique : les repas du mois jour par jour, le détail d'un jour, sa correction, l'export en tableau.
   Couche : fonctions (eleves/), partie de Cantine (voir cantine.js). Emploie coeur/ (stockage, code de protection) et
     calendrier/ ; eleves-et-appel.js.
   Données : lit les fichiers des jours (suivi/AAAA-MM-JJ.json, section « cantine ») ; corrige un jour passé par
     Cantine.ecrire (code demandé s'il est défini) ; rien d'autre.
   Accroches : ajoute ses membres à Cantine (declarerPartie) ; Cantine.rendre les appelle selon l'onglet choisi.
   Pourquoi ainsi : l'historique est sorti de cantine.js pour que chaque écran de la cantine tienne dans son module ; il
     reste une partie de Cantine, qui garde son état (mois affiché, jour choisi). */
import { ajouterJours, Calendrier } from "../calendrier/calendrier.js";
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { svg } from "../coeur/icones.js";
import { elementExige, html } from "../coeur/page.js";
import { Store } from "../coeur/stockage.js";
import { telechargerLeTableau } from "../coeur/tableau-csv.js";
import { dateTexte, jourEcrit, JOURS, maintenant, majuscule, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { absentsDuJourTexte, Cantine } from "./cantine.js";
import { disposerLesPrenoms } from "./colonnes-de-prenoms.js";
import { elevesEntre } from "./eleves-et-appel.js";
import { OrdreDesPrenoms } from "./ordre-des-prenoms.js";

/** @typedef {import("./cantine.js").CantineComplete} CantineComplete */
/** @typedef {import("./cantine.js").CantineDuJour} CantineDuJour */
/** Un jour de classe de l'historique : sa date, la cantine enregistrée ce jour-là (null : pas d'appel), ses absents.
 *  @typedef {{date: Date, can: ?CantineDuJour, abs: string[]}} JourDHistorique */
/** Les membres que cette partie ajoute à Cantine (l'écran « Historique »).
 *  @typedef {{rendreHisto: (zone: HTMLElement) => Promise<void>, lierMois: (zone: HTMLElement, y: number, mois: number) => void,
 *    exporterCsvHisto: (jours: JourDHistorique[], compte: Object<string, number>, y: number, mois: number) => void,
 *    corrigerJour: (zone: HTMLElement, selection: JourDHistorique) => void, detailHtml: (x: JourDHistorique) => string,
 *    montrerDansLHistorique: (date: Date) => void
 *  }} MembresDeLHistorique */
/* l'état de l'appel de la cantine d'un jour : validé (avec une coche), non validé, ou pas d'appel */
/** @param {?CantineDuJour} appelCantine @returns {string} un texte simple, ou du HTML quand la coche est dessinée */
function etatDeLAppelHtml(appelCantine) {
  if (!appelCantine) return "pas d'appel";
  // html`…` et non un gabarit ordinaire : le dessin de la coche, mis dans un texte simple, s'afficherait en code
  return appelCantine.valide ? html`${svg("coche", "iconeSvg iconeDansTexte")}validé` : "non validé";
}
/* les jours de classe du mois, le plus récent en haut : repas comptés (sans les absents), appel validé ou non */
/** @param {JourDHistorique[]} jours @param {?string} jourChoisi @returns {string[]} */
const cnListeJours = (jours, jourChoisi) =>
  jours
    .slice()
    .reverse()
    .map(donneesJour => {
      const n = (donneesJour.can?.liste || []).filter(eleve => !donneesJour.abs.includes(eleve)).length,
        date = texteDeLaDate(donneesJour.date);
      const nomDuJour = `${majuscule(JOURS[donneesJour.date.getDay()])} ${jourEcrit(donneesJour.date)}`;
      const contenuHtml = html`<span>${nomDuJour}</span><b>${donneesJour.can ? n : "—"}</b><i>${etatDeLAppelHtml(donneesJour.can)}</i>`;
      return html`<button class="jourHistoriqueCantine${jourChoisi === date ? " on" : ""}" data-jour-cantine="${date}">${contenuHtml}</button>`;
    });
/** Les élèves du mois : ceux de la classe à un moment du mois, même partis depuis, et tous ceux qui ont mangé.
 *  @param {Object<string, number>} compte @param {number} y @param {number} mois @returns {string[]} */
const elevesDuMois = (compte, y, mois) =>
  OrdreDesPrenoms.ranger("cantine", [
    ...new Set([
      ...elevesEntre(texteDeLaDate(new Date(y, mois, 1)), texteDeLaDate(new Date(y, mois + 1, 0))),
      ...Object.keys(compte),
    ]),
  ]);
/* le récapitulatif du mois : repas de chaque élève (affiché tant qu'aucun jour n'est choisi) */
/** @param {Object<string, number>} compte @param {string[]} noms @returns {string} HTML */
const cnRepasDuMois = (compte, noms) =>
  html`<h4>Repas du mois par élève</h4><div class="cantineCompteurRepas">${noms.map(
    eleve => html`<span class="tag">${eleve} <b>${compte[eleve] || 0}</b></span>`
  )}</div>`;

/* un repas se corrige d'un clic, code demandé à chaque fois ; l'historique lui-même se lit sans code */
const CORRIGER_LA_CANTINE = declarerEcranProtege("Corriger l'historique de la cantine", { seulementUnGeste: true });

/** @type {MembresDeLHistorique & ThisType<CantineComplete>} */
const membresDeLHistorique = {
  /** L'onglet « Historique » : le mois choisi, jour par jour, avec le compte des repas. @param {HTMLElement} zone */
  async rendreHisto(zone) {
    const auj = maintenant();
    // le mois affiché est le mois en cours au départ ; les flèches le changent
    if (!this.moisH) this.moisH = new Date(auj.getFullYear(), auj.getMonth(), 1);
    const y = this.moisH.getFullYear(),
      mois = this.moisH.getMonth();
    // « Chargement… » s'affiche d'abord : la lecture des fichiers des jours prend un instant
    const navigation = html`<button class="btn" data-decalage-mois="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-decalage-mois="1">›</button>`;
    zone.innerHTML = html`<div class="enTeteNavigation">${navigation}<span class="small">Chargement…</span></div>`;
    this.lierMois(zone, y, mois);
    // un fichier à lire par jour de classe du mois, jusqu'à aujourd'hui compris
    /** @type {JourDHistorique[]} */
    const jours = [];
    for (
      let date = new Date(y, mois, 1);
      date.getMonth() === mois && texteDeLaDate(date) <= texteDeLaDate(auj);
      date = ajouterJours(date, 1)
    ) {
      if (!Calendrier.estEcole(date)) continue;
      const j = await Store.lireCle(this.cle(date));
      jours.push({ date: date, can: j?.cantine || null, abs: j?.absents || [] });
    }
    // la zone a quitté la page pendant la lecture (fenêtre fermée ou redessinée) : on n'écrit plus dedans
    if (!zone.isConnected) return;
    // nombre de repas par élève ; un jour d'absence ne compte pas
    /** @type {Object<string, number>} */
    const compte = {};
    jours.forEach(donneesJour =>
      (donneesJour.can?.liste || []).forEach(eleve => {
        if (!donneesJour.abs.includes(eleve)) compte[eleve] = (compte[eleve] || 0) + 1;
      })
    );
    // le jour cliqué montre son détail, sinon on voit le total des repas du mois
    const selection = jours.find(
      donneesJour => this.selectionHistorique && texteDeLaDate(donneesJour.date) === this.selectionHistorique
    );
    zone.innerHTML = html`<div class="cantineHistorique">
      <div class="enTeteNavigation"><button class="btn" data-decalage-mois="-1">‹</button><b>${majuscule(MOIS[mois])} ${y}</b><button class="btn" data-decalage-mois="1">›</button>
        <span class="small">${jours.length} jour${jours.length > 1 ? "s" : ""} de classe · ${Object.values(compte).reduce((somme, nombre) => somme + nombre, 0)} repas</span>
        <button class="btn" id="cantineTelechargerMois" title="Tableau à ouvrir dans un tableur">Télécharger le mois (.csv)</button></div>
      <div class="cantineHistoriqueGrille">
        <div class="cantineHistoriqueListeJours">${jours.length ? cnListeJours(jours, this.selectionHistorique) : html`<p class="small">Aucun jour de classe passé ce mois-ci.</p>`}</div>
        <div class="cantineHistoriqueDetail">${selection ? this.detailHtml(selection) : cnRepasDuMois(compte, elevesDuMois(compte, y, mois))}</div></div></div>`;
    this.lierMois(zone, y, mois);
    // un clic sur un jour le sélectionne, un second clic le désélectionne
    zone.querySelectorAll("[data-jour-cantine]").forEach(
      element =>
        (element.onclick = () => {
          this.selectionHistorique =
            this.selectionHistorique === element.dataset.jourCantine
              ? null
              : /** @type {string} */ (element.dataset.jourCantine);
          this.rendre();
        })
    );
    elementExige("#cantineTelechargerMois", zone).onclick = () => this.exporterCsvHisto(jours, compte, y, mois);
    if (!selection) return;
    disposerLesPrenoms(elementExige("#cantineHistoriqueEleves", zone), "cantine");
    this.corrigerJour(zone, selection);
  },
  /** Ouvre l'historique sur ce jour, prêt à corriger (l'écran « Inscrire à l'avance » y mène pour un jour passé). */
  montrerDansLHistorique(date) {
    this.onglet = "historique";
    this.moisH = new Date(date.getFullYear(), date.getMonth(), 1);
    this.selectionHistorique = texteDeLaDate(date);
    this.rendre();
  },
  /* flèches du mois : ‹ mois précédent, mois suivant › */
  lierMois(zone, y, mois) {
    zone.querySelectorAll("[data-decalage-mois]").forEach(
      element =>
        (element.onclick = () => {
          this.moisH = new Date(y, mois + +(/** @type {string} */ (element.dataset.decalageMois)), 1);
          this.selectionHistorique = null;
          this.rendre();
        })
    );
  },
  /* télécharge le mois en .csv : un élève par ligne, un repas (1) par jour de classe, le total */
  exporterCsvHisto(jours, compte, y, mois) {
    const titres = ["Élève", ...jours.map(donneesJour => texteDeLaDate(donneesJour.date)), "Total"],
      lignes = elevesDuMois(compte, y, mois).map(eleve => [
        eleve,
        ...jours.map(donneesJour =>
          (donneesJour.can?.liste || []).includes(eleve) && !donneesJour.abs.includes(eleve) ? 1 : ""
        ),
        compte[eleve] || 0,
      ]);
    telechargerLeTableau([titres, ...lignes], `cantine-${y}-${String(mois + 1).padStart(2, "0")}.csv`);
  },
  /* correction d'un jour de l'historique : un clic sur un prénom ajoute ou retire le repas (code demandé) */
  corrigerJour(zone, selection) {
    zone.querySelectorAll("#cantineHistoriqueEleves [data-eleve]").forEach(
      bouton =>
        (bouton.onclick = async () => {
          if (!(await Code.exiger(CORRIGER_LA_CANTINE))) return;
          const liste = selection.can?.liste || [];
          const n = /** @type {string} */ (bouton.dataset.eleve);
          this.ecrire(
            liste.includes(n) ? liste.filter(autreEleve => autreEleve !== n) : [...liste, n],
            selection.can?.valide ?? true,
            selection.date
          );
          this.rendre();
        })
    );
  },
  /** Le détail d'un jour de l'historique : prénoms (qui a mangé) et totaux. */
  detailHtml(x) {
    const liste = x.can?.liste || [],
      noms = this.elevesAMontrer(x.date),
      mangent = liste.filter(eleve => !x.abs.includes(eleve)),
      pas = noms.filter(eleve => !liste.includes(eleve) && !x.abs.includes(eleve));
    return html`<h4>${majuscule(dateTexte(x.date))}</h4>
      <div class="tags" id="cantineHistoriqueEleves">${noms.map(
        eleve =>
          html`<button class="tag${liste.includes(eleve) ? " mange" : ""}${x.abs.includes(eleve) ? " absent" : ""}" data-eleve="${eleve}">${eleve}</button>`
      )}</div>
      <p><b>${mangent.length}</b> ont mangé · ${pas.length} n'ont pas mangé${absentsDuJourTexte(x.abs.length)}</p>`;
  },
};
Cantine.declarerPartie(membresDeLHistorique);

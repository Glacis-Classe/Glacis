/* Calendrier de l'année : les jours de classe et le calendrier de l'école, une fenêtre d'outil (« Calendrier »).
   Une ligne par semaine, une colonne par jour (L Ma Me J V S D) ; les jours de classe se calculent : lundi, mardi, jeudi,
   vendredi, hors vacances de la zone B et jours fériés (dont ceux d'Alsace-Moselle) ; chaque jour peut être coché, basculé
   avec ou sans école, étiqueté (piscine, sortie, évaluation…) et annoté (en mode modification, protégé par le code).
   Couche : fonctions (calendrier/). Emploie le socle (Store, Panneaux, Code, Crochets, vues ; l'en-tête à rafraîchir :
     rafraichirEntete). L'emploi du temps s'y inscrit (Cal.declarerEmploiDuTemps : le jour de classe suivant et les
     périodes particulières, journee/edt-modele.js ; leur étiquette, preparer/edt-periodes.js). L'objet Cal est le
     calendrier lui-même, employé par le journal de classe, l'emploi du temps, l'appel, les rituels et les résultats ;
     lundiDe (le lundi d'une semaine) est ici.
   Données : écrit la donnée « cal » (calendrier/calendrier-AAAA-AAAA.json dans le dossier de la classe : un fichier par année
     scolaire, choisie selon la date du jour) par Store.set (Cal.data, Cal.modifier, VueCal.cocherJusquaHier) ; les calendriers
     officiels de la zone B sont dans CALENDRIERS (lus ici seulement, jamais écrits).
   Accroches : Crochets.sur « edt:change » (le calendrier ouvert se redessine) ; declarerVue « cal » ; les fenêtres « calendrier »
     et « jour » du gestionnaire de panneaux ; VueCal.ouvrir est appelé par le démarrage, les outils permanents,
     l'organisation des rituels et les widgets de la journée.
   Pourquoi ainsi : l'année scolaire suit la date du jour (à partir du 1er août : l'année qui commence) et chaque année a son
     fichier : rien ne passe d'une année à l'autre ; une année pas encore intégrée reprend la dernière connue (signalé dans
     Réglages › À propos). */

import { Crochets } from "../coeur/crochets.js";
import { rafraichirEntete } from "../coeur/application.js";
import { $, el, html } from "../coeur/page.js";
import { dateTexte, JOURS, maintenant, majuscule, MOIS, MOIS_COURTS, texteDeLaDate } from "../coeur/temps.js";
import { svg } from "../coeur/icones.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { declarerVue } from "../coeur/vues.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Code } from "../coeur/code-protection.js";

const TYPES_DEFAUT = [
  { id: "piscine", nom: "Piscine", icone: "vague", couleur: "#1688b8" },
  { id: "sortie", nom: "Sortie", icone: "bus", couleur: "#2a8f51" },
  { id: "anniversaire", nom: "Anniversaire", icone: "gateau", couleur: "#d1497b" },
  { id: "spectacle", nom: "Spectacle", icone: "masque", couleur: "#7048c2" },
  { id: "fete", nom: "Fête", icone: "baudruche", couleur: "#e0761e" },
  { id: "intervenant", nom: "Intervenant", icone: "personne", couleur: "#0b8f8f" },
  { id: "bibliotheque", nom: "Bibliothèque", icone: "livre", couleur: "#2f6fd6" },
  { id: "sport", nom: "Rencontre sportive", icone: "coupe", couleur: "#b07a14" },
  { id: "evaluation", nom: "Évaluation", icone: "evaluation", couleur: "#a8323a" },
  { id: "photo", nom: "Photo de classe", icone: "photo", couleur: "#4a5563" },
  { id: "reunion", nom: "Réunion", icone: "groupe", couleur: "#56687b" },
  { id: "autre", nom: "Autre", icone: "etoile", couleur: "#8a6d3b" },
];
/* Calendriers officiels, zone B (académie de Nancy-Metz), jours fériés d'Alsace-Moselle compris (Vendredi saint, Saint-Étienne).
   Dans « vacances », « debut » = premier jour sans classe, « fin » = dernier jour sans classe ; « debut » et « fin » de l'année :
   jour de la rentrée des élèves et dernier jour de classe.
   L'année scolaire suit la date du jour (à partir du 1er août : l'année qui commence) ; chaque année a son fichier
   (calendrier/calendrier-AAAA-AAAA.json), avec ses jours marqués : rien ne passe d'une année à l'autre. Une année pas encore
   intégrée reprend la dernière connue (signalé dans Réglages › À propos). */
/** Calendriers officiels de la zone B (académie de Nancy-Metz) par année scolaire : rentrée, fin, vacances, jours fériés (Alsace-Moselle compris). */
const CALENDRIERS = {
  "2026-2027": {
    version: 1,
    annee: "2026-2027",
    zone: "B",
    debut: "2026-09-01",
    fin: "2027-07-02",
    joursClasse: [1, 2, 4, 5],
    vacances: [
      { nom: "Vacances de la Toussaint", debut: "2026-10-17", fin: "2026-11-01" },
      { nom: "Vacances de Noël", debut: "2026-12-19", fin: "2027-01-03" },
      { nom: "Vacances d'hiver", debut: "2027-02-20", fin: "2027-03-07" },
      { nom: "Vacances de printemps", debut: "2027-04-17", fin: "2027-05-02" },
      { nom: "Pont de l'Ascension", debut: "2027-05-07", fin: "2027-05-07" },
      { nom: "Vacances d'été", debut: "2027-07-03", fin: "2027-08-31" },
    ],
    feries: {
      "2026-11-01": "Toussaint",
      "2026-11-11": "Armistice",
      "2026-12-25": "Noël",
      "2026-12-26": "Saint-Étienne",
      "2027-01-01": "Jour de l'an",
      "2027-03-26": "Vendredi saint",
      "2027-03-29": "Lundi de Pâques",
      "2027-05-01": "Fête du Travail",
      "2027-05-06": "Ascension",
      "2027-05-08": "Victoire 1945",
      "2027-05-17": "Lundi de Pentecôte",
      "2027-07-14": "Fête nationale",
      "2027-08-15": "Assomption",
    },
  },
  /* arrêté du ministre de l'Éducation nationale publié au Journal officiel du 23 juillet 2026 : rentrée des élèves le jeudi
     2 septembre 2027 ; les classes vaquent le vendredi 26 mai 2028 (pont de l'Ascension) ; été le mardi 4 juillet après la classe */
  "2027-2028": {
    version: 1,
    annee: "2027-2028",
    zone: "B",
    debut: "2027-09-02",
    fin: "2028-07-04",
    joursClasse: [1, 2, 4, 5],
    vacances: [
      { nom: "Vacances de la Toussaint", debut: "2027-10-23", fin: "2027-11-07" },
      { nom: "Vacances de Noël", debut: "2027-12-18", fin: "2028-01-02" },
      { nom: "Vacances d'hiver", debut: "2028-02-05", fin: "2028-02-20" },
      { nom: "Vacances de printemps", debut: "2028-04-08", fin: "2028-04-23" },
      { nom: "Pont de l'Ascension", debut: "2028-05-26", fin: "2028-05-26" },
      { nom: "Vacances d'été", debut: "2028-07-05", fin: "2028-08-31" },
    ],
    feries: {
      "2027-11-01": "Toussaint",
      "2027-11-11": "Armistice",
      "2027-12-25": "Noël",
      "2027-12-26": "Saint-Étienne",
      "2028-01-01": "Jour de l'an",
      "2028-04-14": "Vendredi saint",
      "2028-04-17": "Lundi de Pâques",
      "2028-05-01": "Fête du Travail",
      "2028-05-08": "Victoire 1945",
      "2028-05-25": "Ascension",
      "2028-06-05": "Lundi de Pentecôte",
      "2028-07-14": "Fête nationale",
      "2028-08-15": "Assomption",
    },
  },
};
/** L'année scolaire d'une date : « 2026-2027 » du 1er août 2026 au 31 juillet 2027. */
const anneeScolaire = date => {
  const y = date.getFullYear();
  return date.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
};
/** L'année scolaire d'aujourd'hui (« 2026-2027 »), calculée au chargement. */
const ANNEE_CAL = anneeScolaire(maintenant());
/** Vrai quand un calendrier officiel est intégré pour l'année scolaire d'aujourd'hui (sinon on reprend la dernière année connue). */
const ANNEE_CAL_CONNUE = !!CALENDRIERS[ANNEE_CAL];
/** Le calendrier d'une année vierge : le calendrier officiel de l'année, les types d'étiquettes par défaut et aucun jour modifié. */
const CAL_DEFAUT = {
  ...structuredClone(CALENDRIERS[ANNEE_CAL] || CALENDRIERS[Object.keys(CALENDRIERS).at(-1)]),
  types: TYPES_DEFAUT,
  jours: {},
};
declarerDonnee("cal", `calendrier/calendrier-${CAL_DEFAUT.annee}.json`, CAL_DEFAUT);

/* le bouton qui ramène le calendrier au mois d'aujourd'hui (capsule de la fenêtre) */
const BOUTON_AUJOURD_HUI = html`<button type="button" class="btn actionPrincipale" id="calAuj" title="Revenir au mois d'aujourd'hui">Aujourd'hui</button>`;
/* « Encore 5 jours d'école avant les vacances de Noël » (colonne de côté du calendrier) */
function encoreAvantLesVacancesHtml(avantVac) {
  const vacances = avantVac.vac.nom.replace(/^Vacances /, "vacances ");
  return html`<div style="margin-top:.8rem">Encore <b style="font-size:1.6rem;color:var(--accent)">${avantVac.n}</b> jour${avantVac.n > 1 ? "s" : ""} d'école avant les ${vacances}</div>`;
}
/* un événement à venir (colonne de côté) : le jour, la date, ses étiquettes */
function evenementHtml(evenement) {
  const date = evenement.date;
  const quand = html`${JOURS[date.getDay()]}<b>${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS_COURTS[date.getMonth()]}</b>`;
  return html`<div class="calendrierEvenement" data-date-jour="${texteDeLaDate(date)}"><div class="d">${quand}</div>
        <div class="calendrierEtiquettes">${evenement.tags.map(etiquette => Calendrier.tagHtml(etiquette))}</div></div>`;
}
/* la croix rouge tracée sur un jour coché (jour passé) */
const CROIX_DU_JOUR_COCHE =
  '<svg class="croix" viewBox="0 0 100 100" preserveAspectRatio="none">' +
  '<path d="M16 18 Q48 50 84 84 M84 16 Q50 50 16 84" fill="none" stroke="rgba(200,40,50,.55)" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
const MOIS_PIC = [
  /* janvier */
  '<circle cx="24" cy="33" r="11" fill="#fff" stroke="#8fb0d8" stroke-width="2"/>' +
    '<circle cx="24" cy="16" r="7.5" fill="#fff" stroke="#8fb0d8" stroke-width="2"/><rect x="17.5" y="3" width="13" height="6" rx="1" fill="#2d3a4a"/>' +
    '<rect x="14.5" y="8" width="19" height="2.6" rx="1" fill="#2d3a4a"/>' +
    '<path d="M15.5 23.5h17" stroke="#d23b3b" stroke-width="3.6" stroke-linecap="round"/><circle cx="21.5" cy="15" r="1.3" fill="#2d3a4a"/>' +
    '<circle cx="26.5" cy="15" r="1.3" fill="#2d3a4a"/><path d="M24 17.2l4.5 1.6-4.5 1.1z" fill="#e8742a"/><circle cx="24" cy="31" r="1.3" fill="#2d3a4a"/>' +
    '<circle cx="24" cy="36" r="1.3" fill="#2d3a4a"/>',
  /* février */
  '<path d="M5 18c6-4 13-4 19 0 6-4 13-4 19 0-1 10-7 14-12 14-3 0-5-2-7-5-2 3-4 5-7 5-5 0-11-4-12-14z" fill="#7a43b8"/>' +
    '<ellipse cx="15" cy="22" rx="4" ry="3" fill="#fff"/><ellipse cx="33" cy="22" rx="4" ry="3" fill="#fff"/>' +
    '<circle cx="9" cy="10" r="2.2" fill="#f3c64d"/><circle cx="40" cy="9" r="2.6" fill="#e78ac3"/><circle cx="24" cy="8" r="2" fill="#2a8f51"/>' +
    '<rect x="31" y="38" width="4" height="4" rx="1" transform="rotate(20 33 40)" fill="#2f6fd6"/>' +
    '<rect x="11" y="38" width="4" height="4" rx="1" transform="rotate(-25 13 40)" fill="#e8742a"/>',
  /* mars */
  '<path d="M24 28v16" stroke="#2f7d3a" stroke-width="3" stroke-linecap="round"/><path d="M24 41c-7 0-10-3.5-11-8 6 0 10 2.5 11 8z" fill="#3c9a4a"/>' +
    '<g fill="#f6c94a"><circle cx="24" cy="12" r="6.5"/><circle cx="31.6" cy="17.5" r="6.5"/><circle cx="28.7" cy="26.5" r="6.5"/>' +
    '<circle cx="19.3" cy="26.5" r="6.5"/><circle cx="16.4" cy="17.5" r="6.5"/></g><circle cx="24" cy="20" r="4.5" fill="#e8742a"/>',
  /* avril */
  '<path d="M5 24c6-9 18-11 28-4l9-6v20l-9-6C23 35 11 33 5 24z" fill="#e8742a"/><circle cx="13" cy="22" r="2.2" fill="#2d3a4a"/>' +
    '<path d="M20 17c2.5 4 2.5 9 0 14M26 18c2 3.5 2 8 0 12" stroke="#f6c08a" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  /* mai */
  '<path d="M19 45C19 31 23 17 31 9" stroke="#3c7d2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
    '<path d="M9 45c0-14 6-25 13-29-2 11-5 21-7 29z" fill="#5aa64a"/><g fill="#fff" stroke="#a9b8a5" stroke-width="1.2">' +
    '<path d="M28 12a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/><path d="M23.5 20a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/>' +
    '<path d="M20 28a4 4 0 0 1 8 0c0 2-1 3-1 4h-6c0-1-1-2-1-4z"/></g>',
  /* juin */
  '<circle cx="24" cy="24" r="9.5" fill="#f6c34a"/><g stroke="#f0a821" stroke-width="3.2" stroke-linecap="round">' +
    '<path d="M24 4v6M24 38v6M4 24h6M38 24h6M9.9 9.9l4.2 4.2M33.9 33.9l4.2 4.2M9.9 38.1l4.2-4.2M33.9 14.1l4.2-4.2"/></g>',
  /* juillet */
  '<path d="M15.5 22l8.5 24 8.5-24z" fill="#e0b071"/><path d="M18 26l12 6M17.5 32l10-6M20 38l7-4" stroke="#c8925a" stroke-width="1.4"/>' +
    '<circle cx="18.5" cy="18" r="7" fill="#f0a7c2"/><circle cx="29.5" cy="18" r="7" fill="#f6e3a1"/><circle cx="24" cy="10" r="7" fill="#9fd39a"/>',
  /* août */
  '<path d="M5 22a19 14 0 0 1 38 0z" fill="#d23b3b"/><path d="M11 22c0-8 6-13 13-14 7 1 13 6 13 14" fill="none" stroke="#fff" stroke-width="2.2"/>' +
    '<path d="M24 8v32" stroke="#5a4a3a" stroke-width="2.6"/><path d="M3 45c9-5 33-5 42 0z" fill="#f3c64d"/>',
  /* septembre */
  '<rect x="8" y="16" width="32" height="26" rx="5" fill="#2a62c4"/><path d="M8 25h32" stroke="#1b4590" stroke-width="2.2"/>' +
    '<rect x="20" y="22" width="8" height="6.5" rx="1.6" fill="#f3c64d"/>' +
    '<path d="M17 16v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" fill="none" stroke="#1b4590" stroke-width="3.2"/>',
  /* octobre */
  '<ellipse cx="24" cy="29" rx="18" ry="14" fill="#e8742a"/><ellipse cx="24" cy="29" rx="7.5" ry="14" fill="#f08a3c"/>' +
    '<path d="M24 15c0-4 2-6 5.5-7" stroke="#3c7d2e" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
    '<path d="M14 33c5 3.5 15 3.5 20 0" stroke="#a24a14" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  /* novembre */
  '<path d="M8 40C8 20 20 8 40 8c0 20-12 32-32 32z" fill="#b5531a"/>' +
    '<path d="M8 40L30 18M17 31h9M23 25v-9" stroke="#f3c08a" stroke-width="2.3" fill="none" stroke-linecap="round"/>',
  /* décembre */
  '<path d="M24 5l11 14h-6l9 11h-7l9 11H8l9-11h-7l9-11h-6z" fill="#2f7d3a"/><rect x="21" y="41" width="6" height="5" fill="#7a5236"/>' +
    '<circle cx="18" cy="33" r="2" fill="#e04848"/><circle cx="29" cy="25" r="2" fill="#f3c64d"/><circle cx="28" cy="36" r="2" fill="#f3c64d"/>' +
    '<circle cx="20" cy="22" r="1.8" fill="#e04848"/>',
];
/** Initiales des jours, du lundi au dimanche (« L », « Ma », « Me », « J », « V », « S », « D »). */
const JOURS_COURTS = ["L", "Ma", "Me", "J", "V", "S", "D"];
/* MOIS_COURTS : coeur/temps.js */
/** La date locale d'un texte « AAAA-MM-JJ ». */
const dateDuTexte = texte => {
  const [y, mois, jourDuMois] = texte.split("-").map(Number);
  return new Date(y, mois - 1, jourDuMois);
};
/** La date décalée de n jours (négatif : en arrière), à la même heure. */
const ajouterJours = (date, n) => {
  const x = new Date(date);
  x.setDate(x.getDate() + n);
  return x;
};
/** Vrai si les deux dates tombent le même jour. */
const memeJour = (premier, second) => texteDeLaDate(premier) === texteDeLaDate(second);
const ordinal = n => (n === 1 ? "1er" : n + "e");

/** Le calendrier de l'année : jours de classe, vacances, jours fériés, étiquettes, jours cochés ; `Cal.estEcole(date)` dit si l'on a classe ce jour-là. */
const Calendrier = {
  /* L'emploi du temps s'inscrit ici (le calendrier n'importe ni journee/ ni preparer/, qui l'importent) :
     journee/edt-modele.js donne le prochain jour de classe et les périodes particulières d'un jour,
     preparer/edt-periodes.js l'étiquette d'une période. Dans la page construite, ils sont inscrits avant le premier dessin. */
  edt: {},
  /** L'emploi du temps s'inscrit (chaque partie une seule fois).
   *  @param {{prochainJourDeClasse?: function(Date): ?Date, periodesDu?: function(Date): object[], tag?: function(object): string}} parties */
  declarerEmploiDuTemps(parties) {
    for (const [k, partie] of Object.entries(parties)) {
      if (Object.hasOwn(this.edt, k)) throw new Error(`Cal.edt.${k} existe déjà`);
      this.edt[k] = partie;
    }
  },
  /** Le prochain jour de classe après d, d'après l'emploi du temps (journee/edt-modele.js) : la cantine, l'écran du
   *  calendrier. @param {Date} date @returns {?Date} */
  prochainJourDeClasse(date) {
    return this.edt.prochainJourDeClasse(date);
  },
  /** Le calendrier de l'année en cours, relu du stockage (un calendrier d'une autre année est remplacé par celui de
   *  l'année). */
  data() {
    let calendrier = Store.get("cal");
    /* un calendrier d'une autre année (gardé par le navigateur, sans dossier relié) : celui de l'année en cours le remplace,
       avec les types d'événements choisis ; l'ancien reste dans son fichier si un dossier est relié */
    if (calendrier.annee && calendrier.annee !== CAL_DEFAUT.annee) {
      calendrier = {
        ...structuredClone(CAL_DEFAUT),
        types: calendrier.types?.length ? calendrier.types : TYPES_DEFAUT,
      };
      Store.set("cal", calendrier);
    }
    if (!calendrier.jours) calendrier.jours = {};
    if (!calendrier.types?.length) calendrier.types = TYPES_DEFAUT;
    return calendrier;
  },
  type(id) {
    return this.data().types.find(genre => genre.id === id) || { id, nom: id, icone: "etoile", couleur: "#8a6d3b" };
  },
  vacance(date) {
    const jourIso = texteDeLaDate(date);
    return this.data().vacances.find(vacance => jourIso >= vacance.debut && jourIso <= vacance.fin) || null;
  },
  /* ce que dit le calendrier officiel, sans les modifications */
  defaut(date) {
    const calendrier = this.data(),
      jourIso = texteDeLaDate(date),
      jourSemaine = date.getDay();
    const ferie = calendrier.feries[jourIso] || null,
      vac = this.vacance(date);
    if (jourIso < calendrier.debut || jourIso > calendrier.fin)
      return { ecole: false, libelle: vac?.nom || null, ferie };
    if (ferie) return { ecole: false, libelle: ferie, ferie };
    if (vac) return { ecole: false, libelle: vac.nom, vac: true };
    return { ecole: calendrier.joursClasse.includes(jourSemaine), libelle: null };
  },
  jour(date) {
    return this.data().jours[texteDeLaDate(date)] || {};
  },
  estEcole(date) {
    const j = this.jour(date);
    return typeof j.ecole === "boolean" ? j.ecole : this.defaut(date).ecole;
  },
  tags(date) {
    return this.jour(date).tags || [];
  },
  /** Change le calendrier avec « modification » (qui reçoit une copie des données de l'année) et l'enregistre. */
  modifier(date, modification) {
    const copie = structuredClone(this.data());
    const k = texteDeLaDate(date);
    const j = copie.jours[k] || {};
    modification(j);
    if (!j.tags?.length) delete j.tags;
    if (!j.note) delete j.note;
    if (!j.coche) delete j.coche;
    if (typeof j.ecole === "boolean" && j.ecole === this.defaut(date).ecole) delete j.ecole;
    if (Object.keys(j).length) copie.jours[k] = j;
    else delete copie.jours[k];
    Store.set("cal", copie);
  },
  /* rang du jour d'école depuis la rentrée (0 si ce n'est pas un jour d'école) */
  rang(date) {
    if (!this.estEcole(date)) return 0;
    let n = 0;
    for (let x = dateDuTexte(this.data().debut); x <= date; x = ajouterJours(x, 1)) if (this.estEcole(x)) n++;
    return n;
  },
  /* jours d'école restants avant les prochaines vacances (aujourd'hui compris) */
  avantVacances(date) {
    const calendrier = this.data(),
      jourIso = texteDeLaDate(date);
    const vacance = calendrier.vacances
      .filter(vacance => vacance.nom.startsWith("Vacances") && vacance.fin >= jourIso)
      .sort((premier, second) => premier.debut.localeCompare(second.debut))[0];
    if (!vacance) return null;
    if (jourIso >= vacance.debut) return { n: 0, vac: vacance };
    let n = 0;
    for (let x = new Date(date); texteDeLaDate(x) < vacance.debut; x = ajouterJours(x, 1)) if (this.estEcole(x)) n++;
    return { n, vac: vacance };
  },
  /** Les prochains jours qui portent une étiquette, à partir du jour donné (au plus « max »). */
  prochainsEvenements(date, max = 8) {
    const calendrier = this.data(),
      jourIso = texteDeLaDate(date);
    return Object.entries(calendrier.jours)
      .filter(([dateIso, contenuJour]) => dateIso >= jourIso && contenuJour.tags?.length)
      .sort(([premier], [second]) => premier.localeCompare(second))
      .slice(0, max)
      .map(([dateIso, contenuJour]) => ({ date: dateDuTexte(dateIso), tags: contenuJour.tags }));
  },
  tagHtml(etiquette) {
    const genre = this.type(etiquette.type);
    return html`<span class="calendrierEtiquette" style="background:${genre.couleur}" title="${etiquette.texte || genre.nom}">${html.brut(svg(genre.icone))}${etiquette.texte || genre.nom}</span>`;
  },
};

/* ---------- Vue du calendrier ---------- */
/** La fenêtre « Calendrier » : le mois, ses cases, le côté « aujourd'hui » et « à venir » ; `VueCal.ouvrir()` l'affiche. */
const VueCal = {
  fenetre: null,
  mois: null,
  edition: false,
  /* une fenêtre d'outil (déplaçable, agrandissable) au lieu d'un plein écran */
  ouvrir() {
    if (!this.mois) {
      const date = maintenant();
      this.mois = new Date(date.getFullYear(), date.getMonth(), 1);
    }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    Panneaux.basculer(
      "calendrier",
      {
        titre: "Calendrier",
        icone: "calendrier",
        largeur: Math.min(104, innerWidth / rem - 12),
        h: Math.min(60, innerHeight / rem - 9),
        agrandir: true,
      },
      (corps, fenetre) => {
        corps.innerHTML = html`<div id="calendrierVue" class="calPan"></div>`;
        this.monterEnTete(fenetre);
        this.rendre();
        fenetre.addEventListener("fermeture", () => {
          this.fenetre = null;
          if (this.edition) {
            this.edition = false;
            Panneaux.fermer("jour");
          }
        });
      }
    );
  },
  /* l'en-tête dans le gabarit : modifier et imprimer (commandes de la fenêtre), « ? » ; le mois se change dans la capsule */
  monterEnTete(fenetre) {
    this.fenetre = fenetre;
    const bouton = (id, nom, icone) =>
      html`<button type="button" class="btnIc" id="${id}" title="${nom}" aria-label="${nom}">${html.brut(svg(icone))}</button>`;
    Panneaux.gabarit(fenetre, { aide: () => this.bulles() });
    Panneaux.commandes(
      fenetre,
      html`${bouton("calEdit", "Modifier le calendrier", "crayonEdit")}${bouton("calPrint", "Imprimer ce mois (A4 paysage)", "imprimer")}`
    );
    Panneaux.capsule(
      fenetre,
      html`${bouton("calPrec", "Mois précédent", "precedent")}${BOUTON_AUJOURD_HUI}${bouton("calSuiv", "Mois suivant", "suivant")}
       <span class="filet"></span>${bouton("calCocher", "Cocher tous les jours passés de ce mois", "coche")}`
    );
  },
  /** Les bulles d'aide de l'écran du calendrier : l'élément visé et ce que l'on peut y faire. */
  bulles() {
    return [
      { sur: "#calPrec", texte: "Mois précédent, mois suivant, ou retour à aujourd'hui." },
      { sur: "#calCocher", texte: "Cocher tous les jours passés de ce mois." },
      {
        sur: "#calEdit",
        texte: "Modifier : changer « école / pas d'école » d'un jour, ajouter une étiquette ou une note.",
      },
      { sur: "#calPrint", texte: "Imprimer ce mois (A4 paysage)." },
      { sur: ".cgrid", texte: "Un clic sur un jour le coche (en modification : l'éditeur du jour)." },
    ];
  },
  decaler(n) {
    this.mois = new Date(this.mois.getFullYear(), this.mois.getMonth() + n, 1);
    this.rendre();
  },
  /* dans sa fenêtre seulement ; le bouton 🖨 imprime le mois affiché */
  rendre() {
    const fenetreVue = $("#calendrierVue");
    if (!fenetreVue) return;
    this.dessiner();
  },
  /** Imprime le mois affiché, en A4 paysage. */
  imprimer() {
    const contenu = $("#calendrierVue .calMain");
    if (!contenu) return;
    const feuille = el("div", { id: "calImp" });
    feuille.append(contenu.cloneNode(true));
    document.body.append(feuille);
    document.body.classList.add("impCal");
    /** Fin de l'impression : la copie du mois est retirée de la page. */
    const fin = () => {
      feuille.remove();
      document.body.classList.remove("impCal");
      removeEventListener("afterprint", fin);
    };
    addEventListener("afterprint", fin);
    window.print();
    setTimeout(fin, 1500);
  },
  /** Dessine tout l'écran : le mois, la colonne de droite et les boutons. */
  dessiner() {
    const fenetreVue = $("#calendrierVue");
    if (!fenetreVue || (fenetreVue.classList.contains("hidden") && !this.impression)) return;
    const auj = maintenant(),
      y = this.mois.getFullYear(),
      mois = this.mois.getMonth();
    const premier = new Date(y, mois, 1),
      decal = (premier.getDay() + 6) % 7,
      nbj = new Date(y, mois + 1, 0).getDate();
    const semaines = Math.ceil((decal + nbj) / 7);
    const cases = JOURS_COURTS.map(j => html`<div class="calendrierJourSemaine">${j}</div>`);
    for (let i = 0; i < semaines * 7; i++) {
      const n = i - decal + 1;
      cases.push(
        n < 1 || n > nbj
          ? html`<div class="calendrierJour vide"></div>`
          : this.celluleJour(new Date(y, mois, n), i, n, semaines, auj)
      );
    }
    fenetreVue.innerHTML = html`<div class="card calMain">
        <div class="calHead">
          <div class="calPic"><svg viewBox="0 0 48 48">${html.brut(MOIS_PIC[mois])}</svg></div>
          <div class="calTitre">${MOIS[mois]}</div><div class="calAn">${y}</div>
        </div>
        ${this.edition ? html`<div class="calBandeau">Mode modification : cliquez sur un jour pour changer « école / pas d'école », ajouter une étiquette ou une note.</div>` : ""}
        <div class="cgrid${this.edition ? " calendrierEnEdition" : ""}" data-tour="calendrier.grille" style="grid-template-rows:3.1rem repeat(${semaines},minmax(0,1fr))">${cases}</div>
      </div>
      <div class="calSide">${this.cote(auj)}</div>`;
    this.brancherJours(fenetreVue, auj);
  },
  /* la case d'un jour du mois (i : rang dans la grille, n : numéro du jour, semaines : nombre de lignes de la grille) */
  celluleJour(date, i, n, semaines, auj) {
    const defaut = Calendrier.defaut(date),
      j = Calendrier.jour(date),
      ecole = Calendrier.estEcole(date);
    const cls = ["calendrierJour"];
    if (!ecole) cls.push("off");
    if (ecole && !defaut.ecole) cls.push("ecoleplus");
    if (memeJour(date, auj)) cls.push("today");
    const lab = this.libelleDuJourHtml(date, i, n, { defaut, j, ecole });
    /* étiquettes du jour, puis les périodes particulières de l'emploi du temps qui s'y appliquent (preparer/edt-periodes.js) */
    const tags = [
      ...(j.tags || []),
      ...(ecole ? Calendrier.edt.periodesDu(date).map(periode => ({ per: periode })) : []),
    ];
    const complet = tags.length === 1 || (tags.length === 2 && semaines <= 5 && !lab);
    const vis = complet ? this.etiquettesEntieresHtml(tags) : this.etiquettesEnIconesHtml(tags);
    return html`<div class="${cls.join(" ")}" data-date-jour="${texteDeLaDate(date)}">${lab}${vis}${this.edition && j.note ? html`<span class="note"></span>` : ""}
        ${j.coche ? html.brut(CROIX_DU_JOUR_COCHE) : ""}
        <span class="num">${n}</span></div>`;
  },
  /* le libellé d'une case : vacances ou férié (en début de ligne ou de période), jour de classe ajouté, classe retirée */
  libelleDuJourHtml(date, i, n, { defaut, j, ecole }) {
    if (ecole && !defaut.ecole) return html`<div class="lab">Jour de classe ajouté</div>`;
    if (!ecole && defaut.ecole && typeof j.ecole === "boolean") return html`<div class="lab">Pas de classe</div>`;
    if (ecole || !defaut.libelle) return "";
    // un libellé de vacances ne se répète pas : seulement au début d'une ligne ou d'une période
    const veille = ajouterJours(date, -1);
    const debutLigne =
      i % 7 === 0 || n === 1 || Calendrier.defaut(veille).libelle !== defaut.libelle || Calendrier.estEcole(veille);
    if (!defaut.ferie && !debutLigne) return "";
    return html`<div class="lab${defaut.ferie ? " ferie" : ""}">${defaut.libelle}</div>`;
  },
  /* les étiquettes d'une case, en entier (quand il y a la place) */
  etiquettesEntieresHtml(tags) {
    const { tag: tagDePeriodeHtml } = Calendrier.edt; // écrit par preparer/edt-periodes.js, qui échappe ses textes
    return html`${tags.map(etiquette => (etiquette.per ? html.brut(tagDePeriodeHtml(etiquette.per)) : Calendrier.tagHtml(etiquette)))}`;
  },
  /* les étiquettes d'une case en petites icônes (cinq au plus, puis « +n ») ; rien s'il n'y en a pas */
  etiquettesEnIconesHtml(tags) {
    if (!tags.length) return "";
    // une période particulière a l'icône du calendrier ; une étiquette, celle et la couleur de son genre
    const icone = etiquette => {
      if (etiquette.per)
        return html`<span class="calendrierEtiquetteIcone tgPer" title="Période particulière « ${etiquette.per.nom} »">${html.brut(svg("calendrier"))}</span>`;
      const genre = Calendrier.type(etiquette.type);
      return html`<span class="calendrierEtiquetteIcone" style="background:${genre.couleur}" title="${etiquette.texte || genre.nom}">${html.brut(svg(genre.icone))}</span>`;
    };
    const plus = tags.length > 5 ? html`<span class="calendrierPlusEtiquettes">+${tags.length - 5}</span>` : "";
    return html`<div class="tgrow">${tags.slice(0, 5).map(icone)}${plus}</div>`;
  },
  /* les clics du mois affiché : boutons du haut, jours (cocher ou modifier) et événements à venir */
  brancherJours(fenetreVue, auj) {
    const fenetre = this.fenetre;
    // les boutons du haut n'existent que si la fenêtre du calendrier est ouverte
    if (fenetre) {
      $("#calPrec", fenetre).onclick = () => this.decaler(-1);
      $("#calSuiv", fenetre).onclick = () => this.decaler(1);
      $("#calAuj", fenetre).onclick = () => {
        this.mois = new Date(auj.getFullYear(), auj.getMonth(), 1);
        this.rendre();
      };
      // entrer en modification demande le code ; en sortir non
      $("#calEdit", fenetre).onclick = async () => {
        if (!this.edition && !(await Code.exiger("Modifier le calendrier"))) return;
        this.edition = !this.edition;
        if (!this.edition) Panneaux.fermer("jour");
        this.rendre();
      };
      $("#calPrint", fenetre).onclick = () => this.imprimer();
      $("#calCocher", fenetre).onclick = () => this.cocherJusquaHier();
      const e = $("#calEdit", fenetre);
      e.classList.toggle("on", this.edition);
      e.setAttribute("aria-pressed", String(this.edition));
      e.title = e.ariaLabel = this.edition ? "Terminer la modification" : "Modifier le calendrier";
    }
    // un clic sur un jour : l'éditeur du jour en modification, sinon on coche ou décoche le jour
    fenetreVue.querySelectorAll(".calendrierJour[data-date-jour]").forEach(cellule =>
      cellule.addEventListener("click", () => {
        const date = dateDuTexte(cellule.dataset.dateJour);
        if (this.edition) EditeurJour.ouvrir(date);
        else {
          Calendrier.modifier(date, j => (j.coche = !j.coche));
          this.rendre();
        }
      })
    );
    // un événement à venir : le mois affiché saute à sa date
    fenetreVue.querySelectorAll(".calendrierEvenement[data-date-jour]").forEach(
      ligneEvenement =>
        (ligneEvenement.onclick = () => {
          const date = dateDuTexte(ligneEvenement.dataset.dateJour);
          this.mois = new Date(date.getFullYear(), date.getMonth(), 1);
          this.rendre();
        })
    );
  },
  /** Coche tous les jours de classe du mois affiché jusqu'à la veille d'aujourd'hui. */
  cocherJusquaHier() {
    const auj = maintenant(),
      y = this.mois.getFullYear(),
      mois = this.mois.getMonth();
    const copie = structuredClone(Calendrier.data());
    for (
      let date = new Date(y, mois, 1);
      date.getMonth() === mois && date < new Date(auj.getFullYear(), auj.getMonth(), auj.getDate());
      date = ajouterJours(date, 1)
    ) {
      const k = texteDeLaDate(date);
      copie.jours[k] = { ...(copie.jours[k] || {}), coche: true };
    }
    Store.set("cal", copie);
    this.rendre();
  },
  /** La colonne de droite : le jour d'école d'aujourd'hui, les prochaines vacances et le retour en classe. */
  cote(auj) {
    const ecole = Calendrier.estEcole(auj),
      rang = Calendrier.rang(auj),
      avantVac = Calendrier.avantVacances(auj),
      defaut = Calendrier.defaut(auj);
    let haut;
    if (ecole)
      haut = html`<h3>Aujourd'hui</h3><b class="gros">${ordinal(rang)}</b> jour d'école${rang === 100 ? html` : <b>c'est le 100e jour !</b>` : ""}`;
    else {
      const prochain = Calendrier.prochainJourDeClasse(auj);
      haut = html`<h3>Aujourd'hui</h3><b class="gros" style="font-size:2rem">${defaut.libelle || "Pas d'école"}</b>
      ${prochain ? html`<div class="sous">Retour en classe : ${dateTexte(prochain)}</div>` : ""}`;
    }
    const vac = avantVac && avantVac.n > 0 ? encoreAvantLesVacancesHtml(avantVac) : "";
    const evs = Calendrier.prochainsEvenements(auj);
    const liste = evs.length
      ? evs.map(evenementHtml)
      : html`<div class="small">Aucun événement prévu. Utilisez « Modifier » pour en ajouter.</div>`;
    return html`<div class="card cpt">${haut}${vac}</div><div class="card avenir"><h3>À venir</h3>${liste}</div>`;
  },
};

/* ---------- Éditeur d'un jour ---------- */
const EditeurJour = {
  date: null,
  typeChoisi: "piscine",
  /** Ouvre l'éditeur du jour donné : étiquettes, note et jour avec ou sans école. */
  ouvrir(date) {
    this.date = date;
    Panneaux.fermer("jour");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    Panneaux.ouvrir(
      "jour",
      {
        titre: majuscule(dateTexte(date)),
        icone: "calendrier",
        largeur: 34,
        h: 46,
        x: innerWidth - (6.2 + 36) * rem,
        y: 5.8 * rem,
      },
      corps => {
        this.corps = corps;
        this.rendre();
      }
    );
  },
  /** Dessine l'éditeur du jour : étiquettes posées, types à choisir, note. */
  rendre() {
    const corps = this.corps,
      date = this.date,
      defaut = Calendrier.defaut(date),
      j = Calendrier.jour(date),
      ecole = Calendrier.estEcole(date);
    const types = Calendrier.data().types;
    // les morceaux de la fenêtre : école ou pas, calendrier officiel, étiquettes du jour, genres d'étiquettes
    const ecoleOuPas = html`<button class="btn${ecole ? " on" : ""}" data-choix-ecole="1">École</button>\
<button class="btn${!ecole ? " on" : ""}" data-choix-ecole="0">Pas d'école</button>`;
    let officiel = "jour de classe";
    if (!defaut.ecole) officiel = "pas de classe" + (defaut.libelle ? ` (${defaut.libelle})` : "");
    const ligneEtiquette = (etiquette, i) =>
      html`<div class="calendrierEtiquetteLigne">${Calendrier.tagHtml(etiquette)}<button data-x="${i}" title="Retirer">${html.brut(svg("fermer"))}</button></div>`;
    const boutonGenre = genre => {
      const pastille = html`<span class="calendrierPastille" style="background:${genre.couleur}">${html.brut(svg(genre.icone))}</span>`;
      return html`<button class="boutonTypeEvenement${genre.id === this.typeChoisi ? " on" : ""}" data-genre-evenement="${genre.id}">${pastille}${genre.nom}</button>`;
    };
    const indication = `Texte (facultatif) : ${Calendrier.type(this.typeChoisi).nom}`;
    const etiquettes = (j.tags || []).map(ligneEtiquette);
    corps.innerHTML = html`<div class="calendrierEdition">
      <section><h3>Ce jour-là</h3>
        <div class="groupeTroisBoutons">${ecoleOuPas}
        ${typeof j.ecole === "boolean" ? html`<button class="btn" data-choix-ecole="r">Revenir au calendrier officiel</button>` : ""}</div>
        <p class="small">Calendrier officiel : ${officiel}.</p>
      </section>
      <section><h3>Étiquettes</h3>
        <div class="liste">${etiquettes.length ? etiquettes : html`<span class="small">Aucune étiquette.</span>`}</div>
        <div class="types">${types.map(boutonGenre)}</div>
        <div class="ligne"><input type="text" id="edTexte" placeholder="${indication}"><button class="btn actionPrincipale" id="edAjout">Ajouter</button></div>
      </section>
      <section><h3>Note personnelle</h3>
        <textarea id="edNote" placeholder="Visible seulement ici, en mode modification.">${j.note || ""}</textarea>
      </section></div>`;
    corps.querySelectorAll("[data-choix-ecole]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const numero = bouton.dataset.choixEcole;
          Calendrier.modifier(date, donneesJour => {
            if (numero === "r") delete donneesJour.ecole;
            else donneesJour.ecole = numero === "1";
          });
          this.apres();
        })
    );
    corps.querySelectorAll("[data-x]").forEach(
      bouton =>
        (bouton.onclick = () => {
          Calendrier.modifier(date, donneesJour => donneesJour.tags.splice(+bouton.dataset.x, 1));
          this.apres();
        })
    );
    corps.querySelectorAll("[data-genre-evenement]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.typeChoisi = bouton.dataset.genreEvenement;
          this.rendre();
          $("#edTexte", corps).focus();
        })
    );
    /** Ajoute l'étiquette tapée au jour édité. */
    const ajouter = () => {
      const texte = $("#edTexte", corps).value.trim();
      Calendrier.modifier(date, donneesJour => {
        donneesJour.tags = [...(donneesJour.tags || []), { type: this.typeChoisi, ...(texte ? { texte } : {}) }];
      });
      this.apres();
    };
    $("#edAjout", corps).onclick = ajouter;
    $("#edTexte", corps).addEventListener("keydown", evenement => {
      if (evenement.key === "Enter") ajouter();
    });
    $("#edNote", corps).addEventListener("change", evenement => {
      Calendrier.modifier(date, donneesJour => (donneesJour.note = evenement.target.value.trim()));
      VueCal.rendre();
    });
  },
  /** Après un changement : l'éditeur et le calendrier se redessinent, et l'en-tête se met à jour. */
  apres() {
    this.rendre();
    VueCal.rendre();
    rafraichirEntete();
  },
};

/* l'emploi du temps ou un jour préparé a changé : le calendrier ouvert se redessine (VueCal.rendre ne fait rien s'il est fermé) */
Crochets.sur("edt:change", () => VueCal.rendre());

declarerVue("cal", { rendre: () => VueCal.rendre() });
/** Le lundi de la semaine d'un jour, à minuit. @param {Date} date @returns {Date} */
const lundiDe = date =>
  ajouterJours(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -((date.getDay() + 6) % 7));

export {
  CALENDRIERS,
  anneeScolaire,
  ANNEE_CAL,
  ANNEE_CAL_CONNUE,
  CAL_DEFAUT,
  JOURS_COURTS,
  dateDuTexte,
  ajouterJours,
  memeJour,
  Calendrier,
  VueCal,
  lundiDe,
};

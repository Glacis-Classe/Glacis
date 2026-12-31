/* Calendrier de l'année : les jours de classe et le calendrier de l'école, une fenêtre d'outil (« Calendrier »).
   Une ligne par semaine, une colonne par jour (L Ma Me J V S D) ; les jours de classe se calculent : lundi, mardi, jeudi,
   vendredi, hors vacances de la zone B et jours fériés (dont ceux d'Alsace-Moselle) ; chaque jour peut être coché, basculé
   avec ou sans école, étiqueté (piscine, sortie, évaluation…) et annoté (en mode modification, protégé par le code).
   Couche : fonctions (calendrier/). Emploie le socle (Store, Panneaux, Code, Crochets, vues ; l'en-tête à rafraîchir :
     rafraichirEntete). L'emploi du temps s'y inscrit (Cal.declarerEmploiDuTemps : le jour de classe suivant et les
     périodes particulières, journee/edt-modele.js ; leur étiquette, preparer/edt-periodes.js). L'objet Cal est le
     calendrier lui-même, employé par le journal de classe, l'emploi du temps, l'appel, les rituels et les résultats ;
     lundiDe (le lundi d'une semaine) est ici. L'objet VueCal s'écrit aussi dans calendrier-vue.js (declarerPartie : le mois,
     ses cases, l'éditeur d'un jour).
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
import { svg } from "../coeur/icones.js";
import { html } from "../coeur/page.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { maintenant, texteDeLaDate } from "../coeur/temps.js";
import { declarerVue } from "../coeur/vues.js";

/** Un genre d'étiquette : son identifiant, son nom, son pictogramme et sa couleur.
 *  @typedef {{id: string, nom: string, icone: string, couleur: string}} GenreDEtiquette */
/** Une étiquette posée sur un jour : son genre et son texte libre. @typedef {{type: string, texte?: string}} Etiquette */
/** Ce que le calendrier garde d'un jour modifié (un jour intact n'y est pas).
 *  @typedef {{ecole?: boolean, tags?: Etiquette[], note?: string, coche?: boolean}} JourDuCalendrier */
/** Des vacances : du premier au dernier jour sans classe. @typedef {{nom: string, debut: string, fin: string}} Vacances */
/** Le calendrier officiel d'une année scolaire, tel qu'il est intégré ici.
 *  @typedef {{version: number, annee: string, zone: string, debut: string, fin: string, joursClasse: number[],
 *    vacances: Vacances[], feries: Record<string, string>}} CalendrierOfficiel */
/** La donnée « cal » : le calendrier de l'année, les genres d'étiquettes et les jours modifiés (par « AAAA-MM-JJ »).
 *  @typedef {CalendrierOfficiel & {types: GenreDEtiquette[], jours: Record<string, JourDuCalendrier>}} DonneesDuCalendrier */
/** @typedef {import("../journee/edt-modele.js").PeriodeParticuliere} PeriodeParticuliere */
/** Ce que l'emploi du temps inscrit dans le calendrier : le jour de classe suivant et les périodes d'un jour
 *  (journee/edt-modele.js), l'étiquette d'une période (preparer/edt-periodes.js).
 *  @typedef {{prochainJourDeClasse: (date: Date) => ?Date, periodesDu: (date: Date) => PeriodeParticuliere[],
 *    tag: (periode: PeriodeParticuliere) => string}} EmploiDuTempsDuCalendrier */
/** Une case du mois : une étiquette, ou une période particulière de l'emploi du temps.
 *  @typedef {(Etiquette & {per?: undefined}) | {per: PeriodeParticuliere, type?: undefined, texte?: undefined}} EtiquetteDeCase */
/** Ce que « libelleDuJourHtml » lit d'un jour : le calendrier officiel, les modifications, école ou pas.
 *  @typedef {{defaut: {ecole: boolean, libelle: ?string, ferie?: ?string}, j: JourDuCalendrier,
 *    ecole: boolean}} LectureDUnJour */
/** La fenêtre « Calendrier » : ses membres (déclarés ici, ajoutés par calendrier-vue.js).
 *  @typedef {{fenetre: ?HTMLElement, mois: Date, edition: boolean, impression?: boolean,
 *    declarerPartie: (partie: object) => void, ouvrir: () => void, quitterLaModification: () => void, monterEnTete: (fenetre: HTMLElement) => void,
 *    bulles: () => Array<{sur: string, texte: string}>, decaler: (n: number) => void, rendre: () => void,
 *    imprimer: () => void, dessiner: () => void,
 *    celluleJour: (date: Date, i: number, n: number, semaines: number, auj: Date) => MorceauHtml,
 *    libelleDuJourHtml: (date: Date, i: number, n: number, lecture: LectureDUnJour) => MorceauHtml|string,
 *    etiquettesEntieresHtml: (tags: EtiquetteDeCase[]) => MorceauHtml,
 *    etiquettesEnIconesHtml: (tags: EtiquetteDeCase[]) => MorceauHtml|string,
 *    brancherJours: (fenetreVue: HTMLElement, auj: Date) => void, cocherJusquaHier: () => void,
 *    cote: (auj: Date) => MorceauHtml}} MembresDeVueCal */
/** Les couleurs proposées d'office pour les étiquettes du calendrier : celles des types par défaut, gardées ensuite
 *  dans le fichier du calendrier (données de l'enseignant : elles ne suivent pas le thème). */
const COULEURS_DES_ETIQUETTES = Object.freeze({
  piscine: "#1688b8",
  sortie: "#2a8f51",
  anniversaire: "#d1497b",
  spectacle: "#7048c2",
  fete: "#e0761e",
  intervenant: "#0b8f8f",
  bibliotheque: "#2f6fd6",
  sport: "#b07a14",
  evaluation: "#a8323a",
  photo: "#4a5563",
  reunion: "#56687b",
  autre: "#8a6d3b",
});

const TYPES_DEFAUT = [
  { id: "piscine", nom: "Piscine", icone: "vague", couleur: COULEURS_DES_ETIQUETTES.piscine },
  { id: "sortie", nom: "Sortie", icone: "bus", couleur: COULEURS_DES_ETIQUETTES.sortie },
  { id: "anniversaire", nom: "Anniversaire", icone: "gateau", couleur: COULEURS_DES_ETIQUETTES.anniversaire },
  { id: "spectacle", nom: "Spectacle", icone: "masque", couleur: COULEURS_DES_ETIQUETTES.spectacle },
  { id: "fete", nom: "Fête", icone: "baudruche", couleur: COULEURS_DES_ETIQUETTES.fete },
  { id: "intervenant", nom: "Intervenant", icone: "personne", couleur: COULEURS_DES_ETIQUETTES.intervenant },
  { id: "bibliotheque", nom: "Bibliothèque", icone: "livre", couleur: COULEURS_DES_ETIQUETTES.bibliotheque },
  { id: "sport", nom: "Rencontre sportive", icone: "coupe", couleur: COULEURS_DES_ETIQUETTES.sport },
  { id: "evaluation", nom: "Évaluation", icone: "evaluation", couleur: COULEURS_DES_ETIQUETTES.evaluation },
  { id: "photo", nom: "Photo de classe", icone: "photo", couleur: COULEURS_DES_ETIQUETTES.photo },
  { id: "reunion", nom: "Réunion", icone: "groupe", couleur: COULEURS_DES_ETIQUETTES.reunion },
  { id: "autre", nom: "Autre", icone: "etoile", couleur: COULEURS_DES_ETIQUETTES.autre },
];
/* Calendriers officiels, zone B (académie de Nancy-Metz), jours fériés d'Alsace-Moselle compris (Vendredi saint, Saint-Étienne).
   Dans « vacances », « debut » = premier jour sans classe, « fin » = dernier jour sans classe ; « debut » et « fin » de l'année :
   jour de la rentrée des élèves et dernier jour de classe.
   L'année scolaire suit la date du jour (à partir du 1er août : l'année qui commence) ; chaque année a son fichier
   (calendrier/calendrier-AAAA-AAAA.json), avec ses jours marqués : rien ne passe d'une année à l'autre. Une année pas encore
   intégrée reprend la dernière connue (signalé dans Réglages › À propos). */
/** Calendriers officiels de la zone B (académie de Nancy-Metz) par année scolaire : rentrée, fin, vacances, jours fériés (Alsace-Moselle compris). */
const CALENDRIERS = /** @type {Record<string, CalendrierOfficiel>} */ ({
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
});
/** L'année scolaire d'une date : « 2026-2027 » du 1er août 2026 au 31 juillet 2027. */
/** @param {Date} date */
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
  ...structuredClone(CALENDRIERS[ANNEE_CAL] || CALENDRIERS[/** @type {string} */ (Object.keys(CALENDRIERS).at(-1))]),
  types: TYPES_DEFAUT,
  jours: {},
};
declarerDonnee("cal", `calendrier/calendrier-${CAL_DEFAUT.annee}.json`, CAL_DEFAUT);

/** Initiales des jours, du lundi au dimanche (« L », « Ma », « Me », « J », « V », « S », « D »). */
const JOURS_COURTS = ["L", "Ma", "Me", "J", "V", "S", "D"];
/* MOIS_COURTS : coeur/temps.js */
/** La date locale d'un texte « AAAA-MM-JJ ». */
/** @param {string} texte */
const dateDuTexte = texte => {
  const [annee, mois, jourDuMois] = texte.split("-").map(Number);
  return new Date(annee, mois - 1, jourDuMois);
};
/** La date décalée de n jours (négatif : en arrière), à la même heure. */
/** @param {Date} date @param {number} n */
const ajouterJours = (date, n) => {
  const jour = new Date(date);
  jour.setDate(jour.getDate() + n);
  return jour;
};
/** Vrai si les deux dates tombent le même jour. */
/** @param {Date} premier @param {Date} second */
const memeJour = (premier, second) => texteDeLaDate(premier) === texteDeLaDate(second);

/** Le calendrier de l'année : jours de classe, vacances, jours fériés, étiquettes, jours cochés ; `Cal.estEcole(date)` dit si l'on a classe ce jour-là. */
const Calendrier = {
  /* L'emploi du temps s'inscrit ici (le calendrier n'importe ni journee/ ni preparer/, qui l'importent) :
     journee/edt-modele.js donne le prochain jour de classe et les périodes particulières d'un jour,
     preparer/edt-periodes.js l'étiquette d'une période. Dans la page construite, ils sont inscrits avant le premier dessin. */
  edt: /** @type {EmploiDuTempsDuCalendrier} */ ({}),
  /** L'emploi du temps s'inscrit (chaque partie une seule fois).
   *  @param {Partial<EmploiDuTempsDuCalendrier>} parties */
  declarerEmploiDuTemps(parties) {
    for (const [k, partie] of Object.entries(parties)) {
      if (Object.hasOwn(this.edt, k)) throw new Error(`Cal.edt.${k} existe déjà`);
      /** @type {Record<string, unknown>} */ (this.edt)[k] = partie;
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
    let calendrier = /** @type {DonneesDuCalendrier} */ (Store.get("cal"));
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
  /** Le type d'étiquette d'un identifiant (un type inconnu garde son identifiant pour nom). @param {string} id */
  type(id) {
    return (
      this.data().types.find(genre => genre.id === id) || {
        id,
        nom: id,
        icone: "etoile",
        couleur: COULEURS_DES_ETIQUETTES.autre,
      }
    );
  },
  /** Les vacances qui couvrent ce jour, ou null. @param {Date} date */
  vacance(date) {
    const jourIso = texteDeLaDate(date);
    return this.data().vacances.find(vacance => jourIso >= vacance.debut && jourIso <= vacance.fin) || null;
  },
  /* ce que dit le calendrier officiel, sans les modifications */
  /** @param {Date} date @returns {{ecole: boolean, libelle: ?string, ferie?: ?string, vac?: boolean}} */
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
  /** Ce que le calendrier garde pour ce jour (rien : un objet vide). @param {Date} date @returns {JourDuCalendrier} */
  jour(date) {
    return this.data().jours[texteDeLaDate(date)] || {};
  },
  /** @param {Date} date @returns {boolean} */
  estEcole(date) {
    const j = this.jour(date);
    return typeof j.ecole === "boolean" ? j.ecole : this.defaut(date).ecole;
  },
  /** @param {Date} date @returns {Etiquette[]} */
  tags(date) {
    return this.jour(date).tags || [];
  },
  /** Change le calendrier avec « modification » (qui reçoit une copie des données de l'année) et l'enregistre. */
  /** @param {Date} date @param {(jour: JourDuCalendrier) => void} modification */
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
  /** Remplace les jours du calendrier par « copie » (propriétaire de la donnée « cal »). */
  /** @param {DonneesDuCalendrier} copie */
  remplacerLesJours(copie) {
    Store.set("cal", copie);
  },
  /* rang du jour d'école depuis la rentrée (0 si ce n'est pas un jour d'école) */
  /** @param {Date} date */
  rang(date) {
    if (!this.estEcole(date)) return 0;
    let n = 0;
    for (let x = dateDuTexte(this.data().debut); x <= date; x = ajouterJours(x, 1)) if (this.estEcole(x)) n++;
    return n;
  },
  /* jours d'école restants avant les prochaines vacances (aujourd'hui compris) */
  /** @param {Date} date @returns {?{n: number, vac: Vacances}} */
  avantVacances(date) {
    const calendrier = this.data(),
      jourIso = texteDeLaDate(date);
    const vacance = calendrier.vacances
      .filter(vacance => vacance.nom.startsWith("Vacances") && vacance.fin >= jourIso)
      .sort((premier, second) => premier.debut.localeCompare(second.debut))[0];
    if (!vacance) return null;
    if (jourIso >= vacance.debut) return { n: 0, vac: vacance };
    let n = 0;
    for (let jour = new Date(date); texteDeLaDate(jour) < vacance.debut; jour = ajouterJours(jour, 1))
      if (this.estEcole(jour)) n++;
    return { n, vac: vacance };
  },
  /** Les prochains jours qui portent une étiquette, à partir du jour donné (au plus « max »). */
  /** @param {Date} date @param {number} [max] */
  prochainsEvenements(date, max = 8) {
    const calendrier = this.data(),
      jourIso = texteDeLaDate(date);
    return Object.entries(calendrier.jours)
      .filter(([dateIso, contenuJour]) => dateIso >= jourIso && contenuJour.tags?.length)
      .sort(([premier], [second]) => premier.localeCompare(second))
      .slice(0, max)
      .map(([dateIso, contenuJour]) => ({
        date: dateDuTexte(dateIso),
        tags: /** @type {Etiquette[]} */ (contenuJour.tags),
      }));
  },
  /** @param {Etiquette} etiquette */
  tagHtml(etiquette) {
    const genre = this.type(etiquette.type),
      texte = etiquette.texte || genre.nom;
    return html`<span class="calendrierEtiquette" style="background:${genre.couleur}" title="${texte}">${svg(genre.icone)}<span class="texteDeLEtiquette">${texte}</span></span>`;
  },
};

/* ---------- Vue du calendrier ---------- */
/** La fenêtre « Calendrier » : le mois, ses cases, le côté « aujourd'hui » et « à venir » ; `VueCal.ouvrir()` l'affiche. */
const VueCal = /** @type {MembresDeVueCal} */ ({
  fenetre: null,
  mois: /** @type {Date} */ (/** @type {unknown} */ (null)), // posé par ouvrir avant tout dessin
  edition: false,
  /** Une partie de l'objet écrite dans un autre module (calendrier-vue.js) : elle ajoute ses membres ici, sans en remplacer un.
   *  @param {object} partie */
  declarerPartie(partie) {
    for (const cle of Object.keys(partie)) {
      if (Object.hasOwn(this, cle))
        throw new Error(`VueCal.${cle} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {Record<string, unknown>} */ (this)[cle] = /** @type {Record<string, unknown>} */ (partie)[cle];
    }
  },
});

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

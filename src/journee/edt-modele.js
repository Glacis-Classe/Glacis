/* L'emploi du temps, le modèle (sans écran) : les types d'activités, le plan d'un jour, les semaines A et B, les
   périodes particulières, le prochain jour de classe, et le seul point d'écriture de l'emploi du temps et des jours
   préparés (EdtDonnees).
   · les journées préparées sont rangées dans cahier-journal/journees.json (Store « cj ») :
     { jours: { "AAAA-MM-JJ": { plan:[créneaux], source, maj } }, imports:{ fichier: date }, bilans:{},
       lectures:{ fichier: ce que ce cahier journal Word disait la dernière fois } } ;
     la semaine type et ses variantes datées dans reglages/emploi-du-temps.json (Store « edt ») ;
   · le plan d'un jour : planComplet, creneaux, pisteNiveau, autresNiveaux, enMemeTemps (gardé en cache, PlanJour).
   Couche : fonctions (journee/), le bas du dossier. Emploie les listes de créneaux (glisser-creneaux.js : Creneaux), le
     calendrier et les niveaux de la classe (eleves/). « Annuler » de Préparer (EdtDonnees.declarerHistorique) et le
     suivi de l'activité en cours (EdtDonnees.declarerSuivi, cahier-journal.js) s'y inscrivent.
   Données : écrit cahier-journal/journees.json (Store « cj ») et reglages/emploi-du-temps.json (Store « edt ») : seul
     propriétaire des deux (EdtDonnees : ecrireEdt, ecrireCj, enregistrerCj, enregistrerEdt).
   Accroches : émet « edt:change » ({edt:true} ou {jours:[…]}) après chaque écriture du plan ; écoute « edt:change »
     (couleurs des types) et « rafraichir » (identifiants des créneaux) ; inscrit le prochain jour de classe et les
     périodes d'un jour auprès du calendrier (Cal.declarerEmploiDuTemps).
   Pourquoi ainsi : Excel (importer, exporter) est dans edt-excel.js et edt-excel-export.js, sa section des Réglages dans
     edt-reglages.js ; le modèle n'importe ni Préparer ni le cahier journal, qui l'importent. */
import { ajouterJours, Calendrier, dateDuTexte } from "../calendrier/calendrier.js";
import { Crochets } from "../coeur/crochets.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { declarerDonnee, Dossier, Store } from "../coeur/stockage.js";
import { JOURS, maintenant, minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";
import { TravailRemplacant } from "../coeur/travail-remplacant.js";
import { jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Creneaux } from "./glisser-creneaux.js";
import { avecSesMatieres, matiereReconnue, matieresDesProgrammes } from "./matieres-des-programmes.js";
import { reconnaitreLaMatiere } from "./reconnaitre-la-matiere.js";
import { avecLaPresencePrevue } from "./reglages-de-la-presence.js";
import { avecCetAutreContenu, sansSaFiche } from "./seance-preparee.js";

declarerDonnee("cj", "cahier-journal/journees.json", { jours: {}, imports: {}, bilans: {} });

/** @typedef {import("./pieces-jointes.js").Ressource} Ressource */
/** L'autre activité d'un créneau quand les semaines A et B diffèrent (ce qui n'est pas écrit reste celui du créneau).
 *  @typedef {{titre?: string, type?: string, icone?: string, detail?: string, modifType?: boolean}} ActiviteDeLaSemaineB */
/** Une activité d'un plan (emploi du temps type, jour préparé, période particulière) : ses heures « HH:MM », sa matière,
 *  son niveau (classe à plusieurs niveaux), « en parallèle » (atelier, groupe) ; le reste selon l'écran qui l'a écrite :
 *  · ce qu'on y fait : contenu, detail, materiel, lieu, intervenant, documents joints (ressources) ;
 *  · domaine et compte : où vont ses minutes dans le bilan des horaires ;
 *  · enseignant : ses moments avec l'enseignant et en autonomie, par niveau (presence-enseignant.js) ; avec : la même chose
 *    en un mot pour tout le créneau (« tous », un niveau), dans les fichiers d'avant la 6.2 ;
 *  · variantesParNiveau : ce que fait chacun des autres niveaux ; enSemaineB, lettreSemaine : semaines A et B ;
 *  · report : la suite d'une activité, reportée d'un autre jour ; variante : la période particulière d'où il vient ;
 *    diff : la colonne « Différenciation » du cahier journal ; principale : posé à l'affichage sur l'activité du niveau.
 *  @typedef {{id?: string, titre: string, debut: string, fin: string, type: string, icone?: string, niveau?: string,
 *    parallele?: boolean, contenu?: string, detail?: string, materiel?: string, lieu?: string, intervenant?: string,
 *    ressources?: Ressource[], domaine?: string, compte?: string, avec?: string,
 *    enseignant?: import("./presence-enseignant.js").MomentsParNiveau,
 *    variantesParNiveau?: Object<string, VarianteDeNiveau>, enSemaineB?: ActiviteDeLaSemaineB,
 *    lettreSemaine?: string, modifType?: boolean, variante?: string, report?: SuiteReportee, diff?: string,
 *    principale?: boolean}} CreneauDuPlan */
/** Ce qu'un autre niveau fait pendant une activité de la classe (colonnes de l'emploi du temps Excel ; contenu : la suite
 *  d'une de ses activités, reportée d'un autre jour).
 *  @typedef {{titre?: string, detail?: string, contenu?: string, report?: SuiteReportee}} VarianteDeNiveau */
/** D'où vient la suite écrite en tête d'une activité : le jour et l'activité (son niveau, si toute la classe ne la faisait
 *  pas), et le contenu d'avant, rendu quand on annule. @typedef {{de: string, titre: string, avant: string, niveau?: string}} SuiteReportee */
/** Une période particulière (variante datée de l'emploi du temps) : du … au …, un jour de la semaine ou « tous ».
 *  @typedef {{id?: string, nom?: string, du: string, au: string, jour: string, portee?: string,
 *    creneaux: CreneauDuPlan[]}} PeriodeParticuliere */
/** Les semaines A et B : allumées, et le début de la première semaine A (« AAAA-MM-JJ »).
 *  @typedef {{actif?: boolean, debut?: string}} AlternanceAB */
/** Un type d'activité (« Français », « Maths »…) tel que le fichier Excel peut le décrire ; retire, nouveau : marques de
 *  l'aperçu d'un import.
 *  @typedef {{nom?: string, icone?: string, couleur?: string, retire?: boolean, nouveau?: boolean}} TypeDActivite */
/** L'emploi du temps (Store « edt ») : la semaine type (par jour), les périodes particulières et les matières du
 *  fichier Excel ; d'où il vient (source, importe, exporte, fichier : le classeur du dossier lu ou écrit), ce qu'il faut
 *  vérifier (alertes) et les réglages propres à Glacis (remp, alternance, cibles d'horaires par niveau). « lu » : la date
 *  de lecture du temps où le fichier Excel était relu tout seul.
 *  @typedef {{version?: number, source?: string, jours: Object<string, CreneauDuPlan[]>,
 *    variantes?: PeriodeParticuliere[], types?: Object<string, TypeDActivite>,
 *    alertes?: import("./edt-excel.js").AlerteDeLecture[], importe?: {fichier?: string, quand: string, format?: string},
 *    exporte?: string, fichier?: {nom?: string, modif: number, taille: number}, remp?: boolean,
 *    alternance?: AlternanceAB, cibles?: Object<string, Object<string, number>>, lu?: string}} EmploiDuTemps */
/** Un jour préparé du cahier journal (Store « cj », jours) : son plan, d'où il vient, sa date d'écriture.
 *  @typedef {{plan?: CreneauDuPlan[], source?: string, maj?: string}} JourPrepare */
/** Ce qu'un cahier journal Word disait à sa dernière lecture (Store « cj », lectures) : contenu, l'empreinte du fichier ; jours,
 *  une ligne par activité du Word, sans son texte (ecart-du-cahier.js : ligneARetenir) ; ignorees, l'empreinte
 *  de ce que Glacis n'y lit pas, déjà signalé ; ecritParGlacis, il vient d'un cahier que Glacis a écrit : il redit donc un
 *  travail fait dans Glacis.
 *  @typedef {{contenu: string, jours: Record<string, string[]>, ignorees?: string[], ecritParGlacis?: boolean}} LectureDUnCahier */
/** « Annuler » de Préparer, tel que l'emploie l'écriture du plan (preparer/annuler.js, où ses autres membres sont
 *  décrits) ; lotEnCours : le geste en cours de plusieurs écritures (opaque ici).
 *  @typedef {{noter: function(object): void, oublier: function(object): void, lotEnCours?: object | null,
 *    lot: (libelle: string, action: () => Promise<unknown>) => Promise<unknown>}} HistoriqueDesPlans */
/** Le suivi de l'activité en cours (cahier-journal.js) : noté avant l'écriture du plan d'aujourd'hui, réaligné après.
 *  @typedef {{memoriser: function(): void, realigner: function(): void}} SuiviDuPlan */

/* ---------- types d'activités ---------- */
/** Les types d'activités de base (clé → nom, icône). iconeDAvant : celle que les emplois du temps et les classeurs Excel
 *  écrits avant les pictogrammes des matières donnent à celle-ci ; relue, elle vaut l'icône d'aujourd'hui. */
const TYPES_BASE = {
  rituel: { nom: "Rituel", icone: "matiere-rituels", iconeDAvant: "calendrier" },
  francais: { nom: "Français", icone: "matiere-francais", iconeDAvant: "livre" },
  maths: { nom: "Maths", icone: "matiere-maths", iconeDAvant: "nombres" },
  eps: { nom: "EPS", icone: "matiere-ballon", iconeDAvant: "ballon" },
  anglais: { nom: "Anglais", icone: "matiere-langues", iconeDAvant: "bulle" },
  musique: { nom: "Musique", icone: "matiere-note", iconeDAvant: "note" },
  arts: { nom: "Arts", icone: "matiere-palette", iconeDAvant: "palette" },
  qlm: { nom: "Questionner le monde", icone: "matiere-monde", iconeDAvant: "globe" },
  emc: { nom: "EMC", icone: "matiere-emc", iconeDAvant: "coeur" },
  pause: { nom: "Pause", icone: "matiere-toboggan", iconeDAvant: "soleil" },
};
/** Les matières que Glacis donne de lui-même : celles de base et les deux des programmes de 2026.
 *  @returns {Record<string, {nom: string, icone: string, couleur?: string}>} */
const matieresDeGlacis = () => ({
  ...Object.fromEntries(Object.entries(TYPES_BASE).map(([cle, { nom, icone }]) => [cle, { nom, icone }])),
  ...matieresDesProgrammes(),
});
/** L'icône d'un type, relue : celle d'avant devient celle d'aujourd'hui. @param {string} cle @param {string} icone */
const iconeRelue = (cle, icone) => {
  const deBase = /** @type {Record<string, {icone: string, iconeDAvant: string}>} */ (TYPES_BASE)[cle];
  return deBase?.iconeDAvant === icone ? deBase.icone : icone;
};
/* les types de base, complétés ou renommés par ceux du fichier Excel (edt.types) ; relus quand l'emploi du temps change.
   Rendus tels quels à chaque appel : ne pas les modifier. */
/** @type {{ref: object|undefined, types: ?Object<string, {nom: string, icone: string}>}} */
let _typesActivites = { ref: undefined, types: null };
/** Les types d'activités : ceux de base, complétés ou renommés par ceux du fichier Excel (edt.types).
 *  @returns {Object<string, {nom: string, icone: string}>} (le même objet tant que l'emploi du temps ne change pas : ne pas le modifier) */
function typesActivites() {
  const types = Store.get("edt").types;
  if (_typesActivites.ref !== types || !_typesActivites.types) {
    /** @type {Object<string, {nom: string, icone: string}>} */
    const resultat = {};
    for (const [k, type] of Object.entries(matieresDeGlacis())) resultat[k] = { nom: type.nom, icone: type.icone };
    for (const [k, type] of Object.entries(types || {}))
      resultat[k] = {
        nom: /** @type {string} */ (type.nom),
        icone: iconeRelue(k, /** @type {string} */ (type.icone)),
      };
    _typesActivites = { ref: types, types: resultat };
  }
  return /** @type {Object<string, {nom: string, icone: string}>} */ (_typesActivites.types);
}
/** la couleur d'un type venu des programmes de 2026 ou du fichier Excel : variable CSS --c-<type> (couleur(type), deroule.js) */
function appliquerCouleursTypes() {
  for (const [k, type] of [matieresDesProgrammes(), Store.get("edt").types || {}].flatMap(Object.entries))
    if (type.couleur) document.documentElement.style.setProperty("--c-" + k, type.couleur);
}
/** Le type d'une activité, deviné d'après son titre (« Dictée » → francais) ; « rituel » si rien ne se reconnaît.
 *  @param {string} titre @returns {string} */
const devinerType = titre => {
  const reconnue = reconnaitreLaMatiere(titre);
  return reconnue ? matiereReconnue(reconnue) : "rituel";
};

/** Le type de base d'une matière : elle-même, ou, pour une matière créée, celui que dit son nom (« Sciences et
 *  technologie » → qlm). @param {string} matiere @returns {string} */
const typeDeBase = matiere =>
  matiere in TYPES_BASE ? matiere : (reconnaitreLaMatiere(typesActivites()[matiere]?.nom || "")?.type ?? "rituel");

/** Le titre d'une activité dit-il sa matière ? Sinon, devinerType répond « rituel », faute de mieux. @param {string} titre */
const titreDitSaMatiere = titre => !!reconnaitreLaMatiere(titre);

/** La matière d'une activité, pour compter le temps par matière : un rituel compté dans une matière (s.compte, colonne
 *  « Compté en » de l'emploi du temps) prend cette matière, sinon son type.
 *  @param {CreneauDuPlan} creneau une activité @returns {string} */
function matiereDe(creneau) {
  return creneau.type === "rituel" && creneau.compte && typesActivites()[creneau.compte]
    ? creneau.compte
    : creneau.type;
}

/* ---------- le plan d'un jour ---------- */
/** créneaux d'un jour : journée planifiée (cahier journal / modifiée) sinon emploi du temps type
 *  @param {Date} date @returns {?JourPrepare} */
function planDuJour(date) {
  return jourPrepare(texteDeLaDate(date));
}
/** La même chose par la date écrite. La journée changée par un remplaçant passe devant celle de l'enseignant, qui reste
 *  dans son fichier (coeur/travail-remplacant.js). @param {string} jour AAAA-MM-JJ @returns {?JourPrepare} */
function jourPrepare(jour) {
  return /** @type {?JourPrepare} */ (TravailRemplacant.programme(jour)) || Store.get("cj").jours?.[jour] || null;
}
/** emploi du temps d'un jour : l'emploi du temps de l'année + les périodes particulières (variantes datées : créées dans
   Préparer › Emploi du temps, preparer/edt-periodes.js, ou lues dans la feuille « Variantes » d'un classeur Excel)
 *  @param {Date} date @returns {PeriodeParticuliere[]} */
function periodesDu(date) {
  const k = texteDeLaDate(date),
    nomJ = JOURS[date.getDay()];
  return (Store.get("edt").variantes || []).filter(
    /** @param {PeriodeParticuliere} periode */
    periode => periode && k >= periode.du && k <= periode.au && (periode.jour === "tous" || periode.jour === nomJ)
  );
}
/** SEMAINES A ET B (option, désactivée par défaut : edt.alternance = {actif, debut}) : une activité peut porter un autre
   contenu en semaine B (enSemaineB = {titre, type, icone?, detail}). On compte les semaines de classe (une semaine de vacances ne
   compte pas) depuis la semaine A qui contient edt.alternance.debut (par défaut la rentrée). Rend "A", "B" ou null.
 *  @param {Date} date @returns {?("A"|"B")} */
function semaineAB(date) {
  const alternance = Store.get("edt").alternance;
  if (!alternance?.actif) return null;
  const lundi = (/** @type {Date} */ x) =>
    ajouterJours(new Date(x.getFullYear(), x.getMonth(), x.getDate()), -((x.getDay() + 6) % 7));
  const lundiDebut = lundi(dateDuTexte(alternance.debut || Calendrier.data().debut)),
    lundiDate = lundi(date),
    classe = (/** @type {Date} */ x) =>
      [0, 1, 2, 3, 4, 5].some(decalage => Calendrier.estEcole(ajouterJours(x, decalage)));
  if (!classe(lundiDate)) return null; // une semaine sans classe n'est ni A ni B
  /* la semaine A : la première semaine de classe à partir de debut ; puis A, B, A… de semaine de classe en semaine de classe */
  let compte = 0;
  if (lundiDate >= lundiDebut) {
    for (let x = lundiDebut; x <= lundiDate; x = ajouterJours(x, 7)) if (classe(x)) compte++;
    compte--;
  } else for (let x = lundiDate; x < lundiDebut; x = ajouterJours(x, 7)) if (classe(x)) compte++;
  return compte % 2 ? "B" : "A";
}
/** le contenu d'une activité dans la semaine donnée (A : elle-même ; B : son contenu de semaine B, s'il en a un ; une
 *  autre activité a son pictogramme à elle : celui choisi pour la semaine A n'y passe pas)
 *  @param {CreneauDuPlan} creneau @param {?string} semaine @returns {CreneauDuPlan} */
const contenuAB = (creneau, semaine) =>
  semaine === "B" && creneau?.enSemaineB
    ? { ...avecCetAutreContenu(creneau, creneau.enSemaineB), enSemaineB: undefined, lettreSemaine: "B" }
    : creneau;
/** L'emploi du temps type d'un jour (semaine A ou B comprise), avec ses périodes particulières.
 *  @param {Date} date @returns {?CreneauDuPlan[]} les créneaux, ou null si ce jour de la semaine n'en a pas */
function edtType(date) {
  const e = Store.get("edt"),
    nomJ = JOURS[date.getDay()],
    k = texteDeLaDate(date),
    semaine = semaineAB(date);
  /** @type {?CreneauDuPlan[]} */
  let base = e.jours?.[nomJ]
    ? e.jours[nomJ].map((/** @type {CreneauDuPlan} */ creneau) => contenuAB(creneau, semaine))
    : null;
  for (const variante of /** @type {PeriodeParticuliere[]} */ (e.variantes || [])) {
    if (k < variante.du || k > variante.au || (variante.jour !== "tous" && variante.jour !== nomJ)) continue;
    const nouveaux = variante.creneaux.map(creneau => ({ ...creneau, variante: variante.nom }));
    /* une ligne de variante pour un niveau ne remplace que les créneaux de ce niveau ; sans niveau, elle remplace tout ce qu'elle chevauche */
    if (variante.portee === "journee" || !base) base = nouveaux;
    else
      base = base
        .filter(
          (/** @type {CreneauDuPlan} */ creneau) =>
            !nouveaux.some(
              nouveau => seChevauchent(nouveau, creneau) && (!nouveau.niveau || nouveau.niveau === creneau.niveau)
            )
        )
        .concat(nouveaux)
        .sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
  }
  return base;
}
/* PLUSIEURS ACTIVITÉS AU MÊME MOMENT (cours double, triple) : un créneau peut porter un niveau (s.niveau).
   - planComplet(d) : tous les créneaux du jour, tous niveaux ;
   - creneaux(d) : le fil principal (toute la classe et le premier niveau), celui que suit la Journée ;
   - pisteNiveau(d, v) : la journée vue par le niveau v (ses créneaux propres, avec leurs horaires,
     et les créneaux de toute la classe qu'ils ne recouvrent pas). */
/** une journée est toujours rangée dans l'ordre des heures (l'activité de la classe avant celle « en parallèle ») :
   la Journée la suit dans cet ordre ; le bilan suit les activités par leur identifiant (entreeBilan, deroule.js) */
/** @param {CreneauDuPlan[]} liste @returns {CreneauDuPlan[]} */
const trierPlan = liste =>
  liste
    .map((creneau, indice) => ({ creneau, k: indice }))
    .sort(
      (premier, second) =>
        Creneaux.minutes(premier.creneau.debut) - Creneaux.minutes(second.creneau.debut) ||
        (premier.creneau.parallele ? 1 : 0) - (second.creneau.parallele ? 1 : 0) ||
        premier.k - second.k
    )
    .map(entree => entree.creneau);
/** les activités « en parallèle » (atelier, groupe, dans une classe à un niveau) ne font pas partie du fil que suit la Journée */
/** @param {CreneauDuPlan[]} liste @returns {CreneauDuPlan[]} */
const filPrincipal = liste => {
  const niveaux = niveauxClasse();
  return liste.filter(creneau => !creneau.parallele && (!creneau.niveau || creneau.niveau === niveaux[0]));
};
/* PLAN DU JOUR EN CACHE : la Journée relit le plan d'aujourd'hui à chaque rafraîchissement, le calendrier et les rapports
   ceux de nombreux jours. Le plan et le fil principal d'une date sont gardés tant que l'emploi du temps, les jours préparés,
   le calendrier et les élèves (niveaux) restent les mêmes objets : Store.set remplace l'objet à chaque écriture.
   Chaque lecture rend une nouvelle liste (les créneaux, eux, sont partagés : ne pas les modifier sans structuredClone). */
const PlanJour = {
  /** @type {unknown[]} */
  refs: [],
  /** @type {Map<string, {plan: ?CreneauDuPlan[], fil: ?CreneauDuPlan[]}>} */
  memoire: new Map(),
  /** Lit le plan d'un jour (avec la mémoire pour ne pas le recalculer). @param {Date} date */
  lire(date) {
    const sources = ["edt", "cj", "remplacement", "cal", "eleves"].map(cle => Store.get(cle));
    if (sources.some((source, i) => source !== this.refs[i])) {
      this.refs = sources;
      this.memoire.clear();
    }
    const k = texteDeLaDate(date);
    let memoire = this.memoire.get(k);
    if (!memoire) {
      /** @type {?CreneauDuPlan[]} */
      let plan = null;
      if (Calendrier.estEcole(date)) {
        const planDuJourLu = planDuJour(date);
        plan = planDuJourLu?.plan?.length ? avecLaPresencePrevue(planDuJourLu.plan, edtType(date)) : edtType(date);
      }
      memoire = { plan, fil: plan ? filPrincipal(plan) : null };
      this.memoire.set(k, memoire);
    }
    return memoire;
  },
};
/** Tous les créneaux d'un jour, tous niveaux (null : pas de classe). @param {Date} date @returns {?CreneauDuPlan[]} */
function planComplet(date) {
  const liste = PlanJour.lire(date).plan;
  return liste ? [...liste] : null;
}
/** Le fil principal d'un jour (toute la classe et le premier niveau), celui que suit la Journée. @param {Date} date
 *  @returns {?CreneauDuPlan[]} */
function creneaux(date) {
  const liste = PlanJour.lire(date).fil;
  return liste ? [...liste] : null;
}
/** Le prochain jour qui a des activités, après d (dans 200 jours au plus) ; aussi offert au calendrier (Cal, inscrit
 *  plus bas). @param {Date} date @returns {?Date} */
function prochainJourDeClasse(date) {
  const jourSuivant = new Date(date);
  for (let i = 1; i <= 200; i++) {
    jourSuivant.setDate(jourSuivant.getDate() + 1);
    if (creneaux(jourSuivant)?.length) return new Date(jourSuivant);
  }
  return null;
}
/** Deux activités ont-elles lieu, même un moment, en même temps ? @param {{debut: string, fin: string}} premiere
 *  @param {{debut: string, fin: string}} seconde @returns {boolean} */
const seChevauchent = (premiere, seconde) =>
  minutesDepuisMinuit(premiere.debut) < minutesDepuisMinuit(seconde.fin) &&
  minutesDepuisMinuit(seconde.debut) < minutesDepuisMinuit(premiere.fin);
/** Les activités « en parallèle » (atelier, groupe) qui ont lieu en même temps que s, ce jour-là. @param {Date} date @param {CreneauDuPlan} creneau @returns {CreneauDuPlan[]} */
function enMemeTemps(date, creneau) {
  return (planComplet(date) || []).filter(
    autre => autre.parallele && autre !== creneau && seChevauchent(autre, creneau)
  );
}
/** Les activités d'un niveau un jour donné (sa colonne dans une classe à plusieurs niveaux ; le premier niveau suit
 *  le fil principal). @param {Date} date @param {string} niveau le niveau @returns {CreneauDuPlan[]} */
function pisteNiveau(date, niveau) {
  const liste = planComplet(date) || [],
    niveaux = niveauxClasse();
  if (!niveau || niveau === niveaux[0]) return filPrincipal(liste);
  const propres = liste.filter(creneau => creneau.niveau === niveau),
    // vrai si l'activité commune chevauche une activité propre à ce niveau
    chev = (/** @type {CreneauDuPlan} */ creneau) => propres.some(propre => seChevauchent(propre, creneau));
  return [
    ...liste
      .filter(creneau => !creneau.niveau && !creneau.parallele && !chev(creneau))
      .map(creneau =>
        creneau.variantesParNiveau?.[niveau]
          ? {
              ...avecCetAutreContenu(sansSaFiche(creneau), creneau.variantesParNiveau[niveau]),
              variantesParNiveau: undefined,
              commun: true,
            }
          : { ...creneau, commun: true }
      ),
    ...propres,
  ].sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
}
/** les créneaux propres aux autres niveaux, qui chevauchent [debut, fin[
 *  @param {Date} date @param {string} debut @param {string} fin @returns {Array<{niveau: string, creneaux: CreneauDuPlan[]}>} */
function autresNiveaux(date, debut, fin) {
  const liste = planComplet(date) || [],
    autres = niveauxClasse().slice(1);
  return autres
    .map(niveau => ({
      niveau,
      creneaux: liste.filter(
        (/** @type {CreneauDuPlan} */ creneau) => creneau.niveau === niveau && seChevauchent(creneau, { debut, fin })
      ),
    }))
    .filter(autre => autre.creneaux.length);
}

/* =====================================================================
   ÉCRIRE L'EMPLOI DU TEMPS ET LES JOURS PRÉPARÉS : un seul point d'écriture.
   · ecrireEdt(e) : l'emploi du temps entier (Store « edt ») ; si aujourd'hui le suit, l'activité en cours reste la même ;
   · ecrireCj(c, jours) : les jours préparés (Store « cj ») dont jours = les dates dont le plan change ;
     si le plan d'aujourd'hui change, l'activité en cours reste la même (memoriserActivite / realignerDeroule) ;
   Dans un geste de Préparer, l'état d'avant est noté pour « Annuler » (preparer/annuler.js), sauf pour une écriture
   technique ({technique:true} : identifiants complétés, retour d'« Annuler »). Puis ⚓ « edt:change » ({edt} ou {jours}).
   Les autres écritures de « cj » (imports et lectures des fichiers Word, bilans, archives) ne touchent pas aux plans : enregistrerCj.
   ===================================================================== */
/** Le seul point d'écriture de l'emploi du temps (ecrireEdt) et des jours préparés (ecrireCj, enregistrerCj). */
const EdtDonnees = {
  /* « Annuler » de Préparer (preparer/annuler.js, inscrit par preparer/ma-journee.js) et le suivi de l'activité en cours
     (journee/cahier-journal.js : memoriserActivite, realignerDeroule) s'inscrivent ici (ce module n'importe ni
     Préparer ni le cahier journal, qui l'importent). Dans la page construite, les deux sont inscrits
     avant la première écriture. */
  /** @type {?HistoriqueDesPlans} */
  historique: null,
  /** @type {?SuiviDuPlan} */
  suivi: null,
  /** « Annuler » de Préparer s'inscrit : noter, oublier, lot, lotEnCours. @param {HistoriqueDesPlans} h l'objet Annuler */
  declarerHistorique(h) {
    this.historique = h;
  },
  /** Le suivi de l'activité en cours s'inscrit : memoriser (avant l'écriture du plan d'aujourd'hui), realigner (après).
   *  @param {SuiviDuPlan} suivi */
  declarerSuivi(suivi) {
    this.suivi = suivi;
  },
  /** Enregistre l'emploi du temps. @param {EmploiDuTemps} e @param {{technique?: boolean}} [options] */
  ecrireEdt(e, { technique } = {}) {
    if (!technique) /** @type {HistoriqueDesPlans} */ (this.historique).noter({ edt: true });
    const auj = !planDuJour(maintenant())?.plan?.length;
    if (auj) /** @type {SuiviDuPlan} */ (this.suivi).memoriser();
    Store.set("edt", avecSesMatieres(e));
    if (auj) /** @type {SuiviDuPlan} */ (this.suivi).realigner();
    this.annoncer({ edt: true });
  },
  /** Enregistre le cahier journal. En mode remplaçant, les journées changées se rangent à part et celles de l'enseignant ne
   *  bougent pas. « enseignant » : c'est son programme à lui qui s'écrit, sans qu'il soit parti de la journée affichée (son
   *  cahier journal Word, ou un rangement de Glacis) ; une journée du remplaçant reste devant, jusqu'à ce qu'il choisisse.
   *  @param {{jours?: Object<string, JourPrepare>}} donnees @param {string[]} [jours]
   *  @param {{technique?: boolean, enseignant?: boolean}} [options] */
  ecrireCj(donnees, jours = [], { technique, enseignant } = {}) {
    if (!technique) /** @type {HistoriqueDesPlans} */ (this.historique).noter({ jours });
    const auj = jours.includes(texteDeLaDate(maintenant()));
    if (auj) /** @type {SuiviDuPlan} */ (this.suivi).memoriser();
    if (ModeRemplacant.actif() && !enseignant)
      jours.forEach(jour => this.ecrireLeProgrammeDuRemplacant(jour, donnees.jours?.[jour]));
    else {
      Store.set("cj", donnees, { enseignant });
      // la journée que l'enseignant vient d'écrire part de ce qu'il voyait : celle du remplaçant n'a plus à passer devant
      if (!enseignant) jours.forEach(jour => TravailRemplacant.ecrireProgramme(jour));
    }
    if (auj) /** @type {SuiviDuPlan} */ (this.suivi).realigner();
    this.annoncer({ jours });
  },
  /** Une journée changée en mode remplaçant : rangée à part, sauf si elle est redevenue celle de l'enseignant. Les jours
   *  passés ne changent pas. @param {string} jour AAAA-MM-JJ @param {JourPrepare} [prepare] */
  ecrireLeProgrammeDuRemplacant(jour, prepare) {
    if (jour < texteDeLaDate(maintenant())) return Store.refuser("cj");
    const plan = Store.get("cj").jours?.[jour]?.plan || edtType(dateDuTexte(jour)),
      pareil = !prepare?.plan?.length || JSON.stringify(prepare.plan) === JSON.stringify(plan);
    TravailRemplacant.ecrireProgramme(
      jour,
      pareil ? null : { ...prepare, source: "Préparé, puis changé par le remplaçant" }
    );
  },
  /** Les autres écritures du cahier journal (imports des fichiers Word, bilans de la semaine, archives, nouvelle classe) :
   *  elles ne touchent pas aux plans, donc ni « Annuler » ni ⚓ « edt:change ». @param {object} donnees le contenu complet
   *  @param {{enseignant?: boolean}} [options] voir ecrireCj */
  enregistrerCj(donnees, options) {
    Store.set("cj", donnees, options);
  },
  /** L'emploi du temps par défaut de l'édition Remplaçant, posé au démarrage : sans « Annuler » ni annonce.
   *  @param {EmploiDuTemps} e */
  enregistrerEdt(e) {
    Store.set("edt", avecSesMatieres(e));
  },
  /** @param {{edt?: boolean, jours?: string[]}} quoi */
  annoncer(quoi) {
    Crochets.annoncer("edt:change", quoi);
  },
  /* avant de changer l'emploi du temps (import d'un fichier Excel, Préparer › Emploi du temps, copie d'un jour) :
     aujourd'hui et les jours de classe des deux semaines passées qui suivaient l'emploi du temps (pas de préparation propre) ;
     plus : d'autres dates passées à garder aussi (les jours d'une période particulière, même anciens) */
  /** @param {Date[]} [plus] @returns {Object<string, CreneauDuPlan[]>} */
  avantChangement(plus = []) {
    /** @type {Object<string, CreneauDuPlan[]>} */
    const resultat = {},
      auj = maintenant(),
      aujourdhui = texteDeLaDate(auj);
    /** Note le plan d'un jour. @param {Date} date */
    const voir = date => {
      const k = texteDeLaDate(date);
      if (k > aujourdhui || resultat[k] || !Calendrier.estEcole(date) || planDuJour(date)?.plan?.length) return;
      const plan = edtType(date);
      if (plan?.length) resultat[k] = structuredClone(plan);
    };
    for (let k = 0; k <= 14; k++) voir(ajouterJours(auj, -k));
    plus.forEach(voir);
    return resultat;
  },
  /* les jours dont le plan a changé et où quelque chose est déjà noté : { jour : plan suivi }. Un jour sans rien de noté,
     même commencé, suit le nouvel emploi du temps. */
  /** @param {?Object<string, CreneauDuPlan[]>} avant @param {string} auj @returns {Promise<Object<string, CreneauDuPlan[]>>} */
  async plansAGeler(avant, auj) {
    /** @type {Object<string, CreneauDuPlan[]>} */
    const gel = {};
    for (const [k, plan] of Object.entries(avant || {})) {
      if (JSON.stringify(plan) === JSON.stringify(edtType(dateDuTexte(k)))) continue;
      const j = k === auj ? jour() : await Store.lireCle(Store.cleJour(dateDuTexte(k)));
      if (j?.deroule?.journal?.length) gel[k] = plan;
    }
    return gel;
  },
  /* après le changement : aujourd'hui ou un jour passé qui a un bilan (coches, notes) garde le plan qu'il a suivi,
     pour que le bilan, le rapport et les archives restent justes. Renvoie le nombre de jours gardés et si aujourd'hui en fait partie. */
  /** @param {?Object<string, CreneauDuPlan[]>} avant @param {string} source @returns {Promise<{n: number, ajd: boolean}>} */
  async figer(avant, source) {
    const auj = texteDeLaDate(maintenant()),
      gel = await this.plansAGeler(avant, auj);
    const cles = Object.keys(gel);
    if (!cles.length) return { n: 0, ajd: false };
    /* dans un geste de Préparer, ces jours s'annulent avec lui (ecrireCj) ; après la lecture d'un fichier, ils ne s'annulent plus */
    if (!(/** @type {HistoriqueDesPlans} */ (this.historique).lotEnCours))
      /** @type {HistoriqueDesPlans} */ (this.historique).oublier({ jours: cles });
    const copie = structuredClone(Store.get("cj"));
    copie.jours ||= {};
    for (const k of cles)
      if (!copie.jours[k]?.plan?.length) copie.jours[k] = { plan: gel[k], source, maj: new Date().toISOString() };
    this.ecrireCj(copie, cles);
    return { n: cles.length, ajd: cles.includes(auj) };
  },
};
/* les couleurs des types suivent l'emploi du temps */
Crochets.sur("edt:change", (/** @type {{edt?: boolean}} */ evenement) => {
  if (evenement.edt) appliquerCouleursTypes();
});
try {
  appliquerCouleursTypes();
} catch {
  // sans conséquence : les couleurs des types se posent aussi à chaque changement de l'emploi du temps (« edt:change »)
}
/** IDENTIFIANTS DES CRÉNEAUX (Creneaux.ids) : l'emploi du temps et les jours préparés enregistrés sans identifiants
   (avant la 5.2) en reçoivent une fois, dès que les données sont chargées ; chaque période particulière aussi (v.id). Rien n'est écrit quand le dossier est relié
   mais pas joignable : la copie du navigateur passerait alors avant celle du dossier. */
function assurerIdsCreneaux() {
  if (!Store.dir && Dossier.relie()) return 0;
  if (ModeRemplacant.actif()) return 0; // l'emploi du temps de l'enseignant ne s'écrit pas : ils viendront à son retour
  const manque = (/** @type {unknown} */ liste) =>
    Array.isArray(liste) && liste.some(creneau => creneau && typeof creneau === "object" && !creneau.id);
  let n = 0;
  const e = Store.get("edt");
  if (
    Object.values(e.jours || {}).some(manque) ||
    (e.variantes || []).some(
      (/** @type {?PeriodeParticuliere} */ variante) => !variante?.id || manque(variante.creneaux)
    )
  ) {
    const x = structuredClone(e);
    Object.values(x.jours || {}).forEach((/** @type {CreneauDuPlan[]} */ liste) => Creneaux.ids(liste));
    (x.variantes || []).forEach((/** @type {PeriodeParticuliere} */ variante) => {
      variante.id ||= Creneaux.nouvelId();
      Creneaux.ids(variante.creneaux);
    });
    EdtDonnees.ecrireEdt(x, { technique: true });
    n++;
  }
  const copie = Store.get("cj");
  if (Object.values(copie.jours || {}).some(j => manque(j?.plan))) {
    const x = structuredClone(copie),
      cles = Object.keys(x.jours || {}).filter(cle => manque(x.jours[cle]?.plan));
    cles.forEach(cle => Creneaux.ids(x.jours[cle].plan));
    EdtDonnees.ecrireCj(x, cles, { technique: true, enseignant: true });
    n++;
  }
  return n;
}
/* le calendrier montre le prochain jour de classe et les périodes particulières de chaque jour (il n'importe pas ce module) */
Calendrier.declarerEmploiDuTemps({ prochainJourDeClasse, periodesDu });
Crochets.sur("rafraichir", () => assurerIdsCreneaux());

export {
  TYPES_BASE,
  matieresDeGlacis,
  iconeRelue,
  typesActivites,
  appliquerCouleursTypes,
  devinerType,
  typeDeBase,
  titreDitSaMatiere,
  matiereDe,
  planDuJour,
  jourPrepare,
  periodesDu,
  semaineAB,
  contenuAB,
  edtType,
  trierPlan,
  filPrincipal,
  planComplet,
  creneaux,
  prochainJourDeClasse,
  seChevauchent,
  enMemeTemps,
  pisteNiveau,
  autresNiveaux,
  EdtDonnees,
  assurerIdsCreneaux,
};

/* L'emploi du temps, le modèle (sans écran) : les types d'activités, le plan d'un jour, les semaines A et B, les
   périodes particulières, le prochain jour de classe, et le seul point d'écriture de l'emploi du temps et des jours
   préparés (EdtDonnees).
   · les journées préparées sont rangées dans cahier-journal/journees.json (Store « cj ») :
     { jours: { "AAAA-MM-JJ": { plan:[créneaux], source, maj } }, imports:{ fichier: date }, bilans:{} } ;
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
import { declarerDonnee, Dossier, Store } from "../coeur/stockage.js";
import { JOURS, maintenant, minutesDepuisMinuit, texteDeLaDate, texteDeRecherche } from "../coeur/temps.js";
import { jour, niveauxClasse } from "../eleves/eleves-et-appel.js";
import { Creneaux } from "./glisser-creneaux.js";

declarerDonnee("cj", "cahier-journal/journees.json", { jours: {}, imports: {}, bilans: {} });

/* ---------- types d'activités ---------- */
/** Les types d'activités de base (clé → nom, icône). */
const TYPES_BASE = {
  rituel: { nom: "Rituel", icone: "calendrier" },
  francais: { nom: "Français", icone: "livre" },
  maths: { nom: "Maths", icone: "nombres" },
  eps: { nom: "EPS", icone: "ballon" },
  anglais: { nom: "Anglais", icone: "bulle" },
  musique: { nom: "Musique", icone: "note" },
  arts: { nom: "Arts", icone: "palette" },
  qlm: { nom: "Questionner le monde", icone: "globe" },
  emc: { nom: "EMC", icone: "coeur" },
  pause: { nom: "Pause", icone: "soleil" },
};
/* les types de base, complétés ou renommés par ceux du fichier Excel (edt.types) ; relus quand l'emploi du temps change.
   Rendus tels quels à chaque appel : ne pas les modifier. */
let _typesActivites = { ref: undefined, v: null };
/** Les types d'activités : ceux de base, complétés ou renommés par ceux du fichier Excel (edt.types).
 *  @returns {Object<string, {nom: string, icone: string}>} (le même objet tant que l'emploi du temps ne change pas : ne pas le modifier) */
function typesActivites() {
  const types = Store.get("edt").types;
  if (_typesActivites.ref !== types || !_typesActivites.v) {
    const resultat = {};
    for (const [k, x] of Object.entries(TYPES_BASE)) resultat[k] = { nom: x.nom, icone: x.icone };
    for (const [k, x] of Object.entries(types || {})) resultat[k] = { nom: x.nom, icone: x.icone };
    _typesActivites = { ref: types, v: resultat };
  }
  return _typesActivites.v;
}
/** la couleur d'un type venu du fichier Excel : variable CSS --c-<type> (couleur(type), deroule.js) */
function appliquerCouleursTypes() {
  for (const [k, type] of Object.entries(Store.get("edt").types || {}))
    if (type.couleur) document.documentElement.style.setProperty("--c-" + k, type.couleur);
}
/* les mots qui trahissent une matière, essayés dans l'ordre : [mots, type, icône ou icône choisie d'après le nom] */
/** @type {Array<[RegExp, string, string | ((normal: string) => string)]>} */
const INDICES_DES_MATIERES = [
  [
    /recre|pause|midi|repas|cantine/,
    "pause",
    normal => (/midi|repas|meridien|cantine/.test(normal) ? "repas" : "soleil"),
  ],
  [/calcul|math|numer|nombre|geometr|mesure|probleme/, "maths", "nombres"],
  [
    /ecriture|dictee|copie|production|graphisme|orthographe|grammaire/,
    "francais",
    normal => (/dictee/.test(normal) ? "ardoise" : "crayon"),
  ],
  [
    /lecture|lire|son |code|comprehension|vocabulaire|litterature|poesie|recit|album|fluence|phonolog/,
    "francais",
    "livre",
  ],
  [
    /eps|sport|piscine|natation|motricite|gym|danse|athle/,
    "eps",
    normal => (/piscine|natation/.test(normal) ? "vague" : "ballon"),
  ],
  [/anglais|english|langue/, "anglais", "bulle"],
  [/musique|musical|chant|chorale|rythme|ronde/, "musique", "note"],
  [/art|dessin|peinture|plastique/, "arts", "palette"],
  [
    /science|espace|temps|monde|vivant|matiere|histoire|geographie/,
    "qlm",
    normal => (/science|vivant|matiere/.test(normal) ? "loupe" : "globe"),
  ],
  [/emc|conseil|morale|civique|vie de classe|bilan/, "emc", "coeur"],
  [/accueil|rituel|appel|date/, "rituel", "calendrier"],
  [/francais/, "francais", "livre"],
];
/** La matière et l'icône d'une activité, devinées d'après son nom (« Dictée » → français, ardoise).
 *  @param {string} titre @returns {{type: string, icone: string}} */
function devinerType(titre) {
  const normal = texteDeRecherche(titre),
    indice = INDICES_DES_MATIERES.find(([mots]) => mots.test(normal));
  if (!indice) return { type: "rituel", icone: "etoile" };
  const [, type, icone] = indice;
  return { type, icone: typeof icone === "function" ? icone(normal) : icone };
}

/** La matière d'une activité, pour compter le temps par matière : un rituel compté dans une matière (s.compte, colonne
 *  « Compté en » de l'emploi du temps) prend cette matière, sinon son type.
 *  @param {object} creneau une activité @returns {string} */
function matiereDe(creneau) {
  return creneau.type === "rituel" && creneau.compte && typesActivites()[creneau.compte]
    ? creneau.compte
    : creneau.type;
}

/* ---------- le plan d'un jour ---------- */
/** créneaux d'un jour : journée planifiée (cahier journal / modifiée) sinon emploi du temps type */
function planDuJour(date) {
  return Store.get("cj").jours?.[texteDeLaDate(date)] || null;
}
/** emploi du temps d'un jour : l'emploi du temps de l'année + les périodes particulières (variantes datées : créées dans
   Préparer › Emploi du temps, preparer/edt-periodes.js, ou lues dans la feuille « Variantes » d'un classeur Excel) */
function periodesDu(date) {
  const k = texteDeLaDate(date),
    nomJ = JOURS[date.getDay()];
  return (Store.get("edt").variantes || []).filter(
    periode => periode && k >= periode.du && k <= periode.au && (periode.jour === "tous" || periode.jour === nomJ)
  );
}
/** SEMAINES A ET B (option, désactivée par défaut : edt.alternance = {actif, debut}) : une activité peut porter un autre
   contenu en semaine B (s.b = {titre, type, icone, detail}). On compte les semaines de classe (une semaine de vacances ne
   compte pas) depuis la semaine A qui contient edt.alternance.debut (par défaut la rentrée). Rend "A", "B" ou null. */
function semaineAB(date) {
  const alternance = Store.get("edt").alternance;
  if (!alternance?.actif) return null;
  const lundi = x => ajouterJours(new Date(x.getFullYear(), x.getMonth(), x.getDate()), -((x.getDay() + 6) % 7));
  const lundiDebut = lundi(dateDuTexte(alternance.debut || Calendrier.data().debut)),
    lundiDate = lundi(date),
    classe = x => [0, 1, 2, 3, 4, 5].some(decalage => Calendrier.estEcole(ajouterJours(x, decalage)));
  if (!classe(lundiDate)) return null; // une semaine sans classe n'est ni A ni B
  /* la semaine A : la première semaine de classe à partir de debut ; puis A, B, A… de semaine de classe en semaine de classe */
  let compte = 0;
  if (lundiDate >= lundiDebut) {
    for (let x = lundiDebut; x <= lundiDate; x = ajouterJours(x, 7)) if (classe(x)) compte++;
    compte--;
  } else for (let x = lundiDate; x < lundiDebut; x = ajouterJours(x, 7)) if (classe(x)) compte++;
  return compte % 2 ? "B" : "A";
}
/* le contenu d'une activité dans la semaine donnée (A : elle-même ; B : son contenu de semaine B, s'il en a un) */
const contenuAB = (creneau, semaine) =>
  semaine === "B" && creneau?.enSemaineB
    ? { ...creneau, ...creneau.enSemaineB, enSemaineB: undefined, lettreSemaine: "B" }
    : creneau;
/** L'emploi du temps type d'un jour (semaine A ou B comprise), avec ses périodes particulières.
 *  @param {Date} date @returns {?object[]} les créneaux, ou null si ce jour de la semaine n'en a pas */
function edtType(date) {
  const e = Store.get("edt"),
    nomJ = JOURS[date.getDay()],
    k = texteDeLaDate(date),
    semaine = semaineAB(date);
  let base = e.jours?.[nomJ] ? e.jours[nomJ].map(creneau => contenuAB(creneau, semaine)) : null;
  for (const variante of e.variantes || []) {
    if (k < variante.du || k > variante.au || (variante.jour !== "tous" && variante.jour !== nomJ)) continue;
    const nouveaux = variante.creneaux.map(creneau => ({ ...creneau, variante: variante.nom }));
    /* une ligne de variante pour un niveau ne remplace que les créneaux de ce niveau ; sans niveau, elle remplace tout ce qu'elle chevauche */
    if (variante.portee === "journee" || !base) base = nouveaux;
    else
      base = base
        .filter(
          creneau =>
            !nouveaux.some(
              nouveau =>
                minutesDepuisMinuit(nouveau.debut) < minutesDepuisMinuit(creneau.fin) &&
                minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(nouveau.fin) &&
                (!nouveau.niveau || nouveau.niveau === creneau.niveau)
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
const trierPlan = liste =>
  liste
    .map((creneau, indice) => ({ s: creneau, k: indice }))
    .sort(
      (premier, second) =>
        Creneaux.m(premier.s.debut) - Creneaux.m(second.s.debut) ||
        (premier.s.parallele ? 1 : 0) - (second.s.parallele ? 1 : 0) ||
        premier.k - second.k
    )
    .map(entree => entree.s);
/** les activités « en parallèle » (atelier, groupe, dans une classe à un niveau) ne font pas partie du fil que suit la Journée */
const filPrincipal = liste => {
  const niveaux = niveauxClasse();
  return liste.filter(creneau => !creneau.parallele && (!creneau.niveau || creneau.niveau === niveaux[0]));
};
/* PLAN DU JOUR EN CACHE : la Journée relit le plan d'aujourd'hui à chaque rafraîchissement, le calendrier et les rapports
   ceux de nombreux jours. Le plan et le fil principal d'une date sont gardés tant que l'emploi du temps, les jours préparés,
   le calendrier et les élèves (niveaux) restent les mêmes objets : Store.set remplace l'objet à chaque écriture.
   Chaque lecture rend une nouvelle liste (les créneaux, eux, sont partagés : ne pas les modifier sans structuredClone). */
const PlanJour = {
  refs: [],
  m: new Map(),
  /** Lit le plan d'un jour (avec la mémoire pour ne pas le recalculer). */
  lire(date) {
    const sources = [Store.get("edt"), Store.get("cj"), Store.get("cal"), Store.get("eleves")];
    if (sources.some((source, i) => source !== this.refs[i])) {
      this.refs = sources;
      this.m.clear();
    }
    const k = texteDeLaDate(date);
    let memoire = this.m.get(k);
    if (!memoire) {
      let plan = null;
      if (Calendrier.estEcole(date)) {
        const planDuJourLu = planDuJour(date);
        plan = planDuJourLu?.plan?.length ? planDuJourLu.plan : edtType(date);
      }
      memoire = { plan, fil: plan ? filPrincipal(plan) : null };
      this.m.set(k, memoire);
    }
    return memoire;
  },
};
/** Tous les créneaux d'un jour, tous niveaux (null : pas de classe). @param {Date} date @returns {?object[]} */
function planComplet(date) {
  const liste = PlanJour.lire(date).plan;
  return liste ? [...liste] : null;
}
/** Le fil principal d'un jour (toute la classe et le premier niveau), celui que suit la Journée. @param {Date} date
 *  @returns {?object[]} */
function creneaux(date) {
  const liste = PlanJour.lire(date).fil;
  return liste ? [...liste] : null;
}
/** Le prochain jour qui a des activités, après d (dans 200 jours au plus) ; aussi offert au calendrier (Cal, inscrit
 *  plus bas). @param {Date} date @returns {?Date} */
function prochainJourDeClasse(date) {
  const x = new Date(date);
  for (let i = 1; i <= 200; i++) {
    x.setDate(x.getDate() + 1);
    if (creneaux(x)?.length) return new Date(x);
  }
  return null;
}
/** Les activités « en parallèle » (atelier, groupe) qui ont lieu en même temps que s, ce jour-là. @param {Date} date @param {object} creneau @returns {object[]} */
function enMemeTemps(date, creneau) {
  return (planComplet(date) || []).filter(
    autre =>
      autre.parallele &&
      autre !== creneau &&
      minutesDepuisMinuit(autre.debut) < minutesDepuisMinuit(creneau.fin) &&
      minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(autre.fin)
  );
}
/** Les activités d'un niveau un jour donné (sa colonne dans une classe à plusieurs niveaux ; le premier niveau suit
 *  le fil principal). @param {Date} date @param {string} niveau le niveau @returns {object[]} */
function pisteNiveau(date, niveau) {
  const liste = planComplet(date) || [],
    niveaux = niveauxClasse();
  if (!niveau || niveau === niveaux[0]) return filPrincipal(liste);
  const propres = liste.filter(creneau => creneau.niveau === niveau),
    // vrai si l'activité commune chevauche une activité propre à ce niveau
    chev = creneau =>
      propres.some(
        propre =>
          minutesDepuisMinuit(propre.debut) < minutesDepuisMinuit(creneau.fin) &&
          minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(propre.fin)
      );
  return [
    ...liste
      .filter(creneau => !creneau.niveau && !creneau.parallele && !chev(creneau))
      .map(creneau =>
        creneau.variantesParNiveau?.[niveau]
          ? { ...creneau, ...creneau.variantesParNiveau[niveau], variantesParNiveau: undefined, commun: true }
          : { ...creneau, commun: true }
      ),
    ...propres,
  ].sort((premier, second) => minutesDepuisMinuit(premier.debut) - minutesDepuisMinuit(second.debut));
}
/** les créneaux propres aux autres niveaux, qui chevauchent [debut, fin[ */
function autresNiveaux(date, debut, fin) {
  const liste = planComplet(date) || [],
    autres = niveauxClasse().slice(1);
  return autres
    .map(niveau => ({
      v: niveau,
      sl: liste.filter(
        creneau =>
          creneau.niveau === niveau &&
          minutesDepuisMinuit(creneau.debut) < minutesDepuisMinuit(fin) &&
          minutesDepuisMinuit(debut) < minutesDepuisMinuit(creneau.fin)
      ),
    }))
    .filter(autre => autre.sl.length);
}

/* =====================================================================
   ÉCRIRE L'EMPLOI DU TEMPS ET LES JOURS PRÉPARÉS : un seul point d'écriture.
   · ecrireEdt(e) : l'emploi du temps entier (Store « edt ») ; si aujourd'hui le suit, l'activité en cours reste la même ;
   · ecrireCj(c, jours) : les jours préparés (Store « cj ») dont jours = les dates dont le plan change ;
     si le plan d'aujourd'hui change, l'activité en cours reste la même (memoriserActivite / realignerDeroule) ;
   Dans un geste de Préparer, l'état d'avant est noté pour « Annuler » (preparer/annuler.js), sauf pour une écriture
   technique ({technique:true} : identifiants complétés, retour d'« Annuler »). Puis ⚓ « edt:change » ({edt} ou {jours}).
   Les autres écritures de « cj » (imports des fichiers Word, bilans, archives) ne touchent pas aux plans : enregistrerCj.
   ===================================================================== */
/** Le seul point d'écriture de l'emploi du temps (ecrireEdt) et des jours préparés (ecrireCj, enregistrerCj). */
const EdtDonnees = {
  /* « Annuler » de Préparer (preparer/annuler.js, inscrit par preparer/ma-journee.js) et le suivi de l'activité en cours
     (journee/cahier-journal.js : memoriserActivite, realignerDeroule) s'inscrivent ici (ce module n'importe ni
     Préparer ni le cahier journal, qui l'importent). Dans la page construite, les deux sont inscrits
     avant la première écriture. */
  historique: null,
  suivi: null,
  /** « Annuler » de Préparer s'inscrit : noter, oublier, lot, lotEnCours. @param {object} h l'objet Annuler */
  declarerHistorique(h) {
    this.historique = h;
  },
  /** Le suivi de l'activité en cours s'inscrit : memoriser (avant l'écriture du plan d'aujourd'hui), realigner (après).
   *  @param {{memoriser: function(): void, realigner: function(): void}} suivi */
  declarerSuivi(suivi) {
    this.suivi = suivi;
  },
  /** Enregistre l'emploi du temps. @param {object} e @param {{technique?: boolean}} [options] */
  ecrireEdt(e, { technique } = {}) {
    if (!technique) this.historique.noter({ edt: true });
    const auj = !planDuJour(maintenant())?.plan?.length;
    if (auj) this.suivi.memoriser();
    Store.set("edt", e);
    if (auj) this.suivi.realigner();
    this.annoncer({ edt: true });
  },
  /** Enregistre le cahier journal. @param {object} donnees @param {string[]} [jours] @param {{technique?: boolean}} [options] */
  ecrireCj(donnees, jours = [], { technique } = {}) {
    if (!technique) this.historique.noter({ jours });
    const auj = jours.includes(texteDeLaDate(maintenant()));
    if (auj) this.suivi.memoriser();
    Store.set("cj", donnees);
    if (auj) this.suivi.realigner();
    this.annoncer({ jours });
  },
  /** Les autres écritures du cahier journal (imports des fichiers Word, bilans de la semaine, archives, nouvelle classe) :
   *  elles ne touchent pas aux plans, donc ni « Annuler » ni ⚓ « edt:change ». @param {object} donnees le contenu complet */
  enregistrerCj(donnees) {
    Store.set("cj", donnees);
  },
  /** L'emploi du temps par défaut de l'édition Remplaçant, posé au démarrage : sans « Annuler » ni annonce. @param {object} e */
  enregistrerEdt(e) {
    Store.set("edt", e);
  },
  annoncer(quoi) {
    Crochets.annoncer("edt:change", quoi);
  },
  /* avant de changer l'emploi du temps (import d'un fichier Excel, Préparer › Emploi du temps, copie d'un jour) :
     aujourd'hui et les jours de classe des deux semaines passées qui suivaient l'emploi du temps (pas de préparation propre) ;
     plus : d'autres dates passées à garder aussi (les jours d'une période particulière, même anciens) */
  avantChangement(plus = []) {
    const resultat = {},
      auj = maintenant(),
      aujourdhui = texteDeLaDate(auj);
    /** Note le plan d'un jour. */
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
  /* les jours dont le plan a changé et qui ont déjà un bilan : { jour : plan suivi } */
  async plansAGeler(avant, auj) {
    const gel = {};
    for (const [k, plan] of Object.entries(avant || {})) {
      if (JSON.stringify(plan) === JSON.stringify(edtType(dateDuTexte(k)))) continue;
      const j = k === auj ? jour() : await Store.lireCle(Store.cleJour(dateDuTexte(k)));
      if (j?.deroule?.debut || j?.deroule?.journal?.length) gel[k] = plan;
    }
    return gel;
  },
  /* après le changement : un jour commencé ou passé qui a un bilan (déroulé, coches, notes) garde le plan qu'il a suivi,
     pour que le bilan, le rapport et les archives restent justes. Renvoie le nombre de jours gardés et si aujourd'hui en fait partie. */
  async figer(avant, source) {
    const auj = texteDeLaDate(maintenant()),
      gel = await this.plansAGeler(avant, auj);
    const cles = Object.keys(gel);
    if (!cles.length) return { n: 0, ajd: false };
    /* dans un geste de Préparer, ces jours s'annulent avec lui (ecrireCj) ; après la lecture d'un fichier, ils ne s'annulent plus */
    if (!this.historique.lotEnCours) this.historique.oublier({ jours: cles });
    const copie = structuredClone(Store.get("cj"));
    copie.jours ||= {};
    for (const k of cles)
      if (!copie.jours[k]?.plan?.length) copie.jours[k] = { plan: gel[k], source, maj: new Date().toISOString() };
    this.ecrireCj(copie, cles);
    return { n: cles.length, ajd: cles.includes(auj) };
  },
};
/* les couleurs des types suivent l'emploi du temps */
Crochets.sur("edt:change", evenement => {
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
  const manque = liste =>
    Array.isArray(liste) && liste.some(creneau => creneau && typeof creneau === "object" && !creneau.id);
  let n = 0;
  const e = Store.get("edt");
  if (
    Object.values(e.jours || {}).some(manque) ||
    (e.variantes || []).some(variante => !variante?.id || manque(variante.creneaux))
  ) {
    const x = structuredClone(e);
    Object.values(x.jours || {}).forEach(liste => Creneaux.ids(liste));
    (x.variantes || []).forEach(variante => {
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
    EdtDonnees.ecrireCj(x, cles, { technique: true });
    n++;
  }
  return n;
}
/* le calendrier montre le prochain jour de classe et les périodes particulières de chaque jour (il n'importe pas ce module) */
Calendrier.declarerEmploiDuTemps({ prochainJourDeClasse, periodesDu });
Crochets.sur("rafraichir", () => assurerIdsCreneaux());

export {
  TYPES_BASE,
  typesActivites,
  appliquerCouleursTypes,
  devinerType,
  matiereDe,
  planDuJour,
  periodesDu,
  semaineAB,
  edtType,
  trierPlan,
  filPrincipal,
  planComplet,
  creneaux,
  prochainJourDeClasse,
  enMemeTemps,
  pisteNiveau,
  autresNiveaux,
  EdtDonnees,
  assurerIdsCreneaux,
};

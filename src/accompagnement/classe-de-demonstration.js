/* La classe de démonstration : une vraie classe fictive de CP, avec sa semaine du 9 au 13 novembre 2026, à n'importe quel moment de
   cette semaine. Son dossier est écrit dans classe-de-demonstration/ (dépôt), rangé comme celui d'une vraie classe, et voyage
   compressé dans la page.
   · ClasseDeDemonstration.dossier(instant, options) : le dossier en mémoire d'une classe, à ce moment de sa semaine ;
   · ClasseDeDemonstration.allerA(dossier, instant) : le même dossier avance (ou recule) jusqu'à un autre moment ; le
     lundi suivant, la classe a deux niveaux ;
   · ClasseDeDemonstration.changements(dossier)     : ce que le visiteur a changé dans la classe qu'il quitte ;
   · ClasseDeDemonstration.jours()                  : les jours d'école de la semaine du CP (« 2026-11-09 »…) ;
   · ClasseDeDemonstration.tutorielVivant()         : la liste des gestes à faire pendant cette semaine.
   Couche : haut (accompagnement/). Emploie dossier-en-memoire.js et page.js (paquetDeLaPage) ; employé par
     demonstration.js, qui montre le ruban et règle l'horloge.
   Données : le paquet « paquet-classe-de-demonstration » de la page (build/construire.py) : « dossier » (la classe avant cette
     semaine), « semaine » (pour chaque jour, les fichiers tels qu'ils sont ce soir-là), « coursDouble » (par jour, ce qui change
     quand la classe a deux niveaux) et « tutorielVivant » (la liste des gestes). N'écrit que dans le dossier en mémoire.
   Accroches : aucune.
   Pourquoi ainsi : une seule version de chaque jour est écrite, celle du soir ; le matin s'en déduit, en ne gardant que
     ce qui est déjà fini. Et ce que le visiteur a changé lui-même reste, quand il passe au jour suivant. La classe à deux
     niveaux vit dans une copie du dossier : en la quittant, le visiteur retrouve la sienne comme il l'a laissée. */
import { changements } from "./classes-quittees.js";
import { DossierMemoire } from "./dossier-en-memoire.js";
import { paquetDeLaPage } from "../coeur/page.js";
import { minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";

/** Un fichier du paquet : un texte, ou des octets écrits en base64 (PDF). @typedef {string | {base64: string}} FichierDuPaquet */
/** Une classe : son dossier, par jour les fichiers de ce soir-là, et ceux des jours où elle passe à deux niveaux.
 *  @typedef {{dossier: Record<string, FichierDuPaquet>, semaine: Record<string, Record<string, FichierDuPaquet>>,
 *  coursDouble: Record<string, Record<string, string>>}} ClasseDuPaquet */
/** Le paquet : la classe de CP, les autres par leur nom, et le tutoriel vivant.
 *  @typedef {ClasseDuPaquet & {autresClasses: Record<string, ClasseDuPaquet>,
 *  tutorielVivant: import("./tutoriel-vivant-parcours.js").ListeDesGestes}} Paquet */
/** @typedef {import("../eleves/eleves-et-appel.js").FichierDuJour} FichierDuJour */
/** L'appel d'un jour, matin et après-midi. @typedef {NonNullable<FichierDuJour["appel"]>} AppelDuJour */
/** Une activité prévue. @typedef {{id: string, titre: string, type: string, debut: string, fin: string}} ActivitePrevue */

/** Le soir, les activités d'après cette heure ne sont pas encore validées : le bilan de la journée est à faire. */
const DERNIERE_VALIDATION = "15:25";
/** L'heure où la classe est rentrée de la pause de midi : avant, pas d'appel de l'après-midi. */
const RETOUR_EN_CLASSE = "13:45";
/** Les fichiers d'un jour, en dehors de son suivi, sont posés à partir de cette heure. */
const FIN_DE_LA_CLASSE = "16:30";

/** @type {Promise<Paquet> | null} */
let paquetLu = null;
/** Le paquet de la page, lu une seule fois. @returns {Promise<Paquet>} */
const lePaquet = () => (paquetLu ??= paquetDeLaPage("paquet-classe-de-demonstration").then(texte => JSON.parse(texte)));

/** La classe ouverte, si ce n'est pas le CP. */
let classeOuverte = "";
/** Ce que le paquet dit de la classe ouverte. @returns {Promise<ClasseDuPaquet>} */
async function laClasse() {
  const paquet = await lePaquet();
  return paquet.autresClasses[classeOuverte] ?? paquet;
}

/** Ce qu'il faut écrire pour un fichier du paquet. @param {FichierDuPaquet} fichier @returns {BlobPart} */
function contenuDuFichier(fichier) {
  if (typeof fichier === "string") return fichier;
  return Uint8Array.from(atob(fichier.base64), signe => signe.charCodeAt(0));
}
/** Les minutes depuis minuit d'un instant. @param {Date} instant */
const minutesDe = instant => instant.getHours() * 60 + instant.getMinutes();
/** Vrai si une activité finit avant cette heure. @param {{fin: string}} activite @param {number} minutes */
const finitAvant = (activite, minutes) => minutesDepuisMinuit(activite.fin) <= minutes;

/** L'activité en cours à une heure donnée (le pointeur de la journée) ; rien pendant une récréation ou la pause de midi.
 *  @param {string} date @param {ActivitePrevue[]} plan @param {number} minutes */
function pointeurALHeure(date, plan, minutes) {
  const i = plan.findIndex(activite => !finitAvant(activite, minutes));
  if (i < 0 || plan[i].type === "pause") return {};
  const { id, titre, debut } = plan[i];
  return { enCours: { i, id, titre, depuis: new Date(`${date}T${debut}`).toISOString() } };
}

/** Le suivi d'un jour tel qu'il est à une heure donnée : seulement ce qui est déjà fini. Le premier matin, l'appel et la
 *  cantine restent à valider : c'est ce que le visiteur fait en premier.
 *  @param {FichierDuJour} soir le suivi de ce jour, le soir @param {ActivitePrevue[]} plan @param {number} minutes
 *  @param {boolean} premierJour @returns {FichierDuJour} */
function suiviALHeure(soir, plan, minutes, premierJour) {
  const heure = Math.min(minutes, minutesDepuisMinuit(DERNIERE_VALIDATION)),
    finies = new Set(plan.filter(activite => finitAvant(activite, heure)).map(activite => activite.id)),
    matin = minutes < minutesDepuisMinuit(RETOUR_EN_CLASSE),
    { appel, cantine, deroule, ...reste } = soir,
    journal = (deroule?.journal || []).filter(entree => entree.id && finies.has(entree.id)),
    suivi = { ...reste, deroule: { journal, ...pointeurALHeure(soir.date, plan, heure) } };
  if (!matin || !appel) return { ...suivi, appel, cantine };
  suivi.absents = appel.matin.absents;
  if (premierJour) return suivi;
  return { ...suivi, cantine, appel: { ...appel, apm: null } };
}

/** L'appel prévu, corrigé par le visiteur : son appel validé le remplace ; une absence qu'il a notée d'avance s'y ajoute.
 *  @param {AppelDuJour|undefined} prevu @param {FichierDuJour} duVisiteur @returns {AppelDuJour|undefined} */
function appelDuVisiteur(prevu, duVisiteur) {
  if (!prevu) return prevu;
  const { appel, absents = [] } = duVisiteur;
  if (appel?.matin.valide) return { ...prevu, ...appel, apm: appel.apm || prevu.apm };
  /** @param {string[]} noms */
  const avecLesPrevus = noms => [...new Set([...noms, ...absents])];
  const { matin, apm } = prevu;
  return {
    ...prevu,
    matin: { ...matin, absents: avecLesPrevus(matin.absents) },
    apm: apm && { ...apm, absents: avecLesPrevus(apm.absents) },
  };
}

/** Le suivi prévu, avec ce que le visiteur a noté : ses statuts, ses notes et ses appels validés passent devant.
 *  @param {FichierDuJour} prevu @param {?FichierDuJour} duVisiteur @returns {FichierDuJour} */
function avecCeQueLeVisiteurANote(prevu, duVisiteur) {
  if (!duVisiteur) return prevu;
  const sesEntrees = duVisiteur.deroule?.journal || [],
    /* ce qu'il a noté pour un seul niveau complète l'entrée de toute la classe, sans la remplacer */
    journal = (prevu.deroule?.journal || []).flatMap(entree => {
      const siennes = sesEntrees.filter(sienne => sienne.id === entree.id);
      return [siennes.find(sienne => !sienne.niveau) || entree, ...siennes.filter(sienne => sienne.niveau)];
    }),
    appel = appelDuVisiteur(prevu.appel, duVisiteur);
  return {
    ...duVisiteur,
    ...prevu,
    ...(appel ? { appel, absents: (appel.apm || appel.matin).absents } : {}),
    ...(duVisiteur.cantine?.valide ? { cantine: duVisiteur.cantine } : {}),
    deroule: { ...duVisiteur.deroule, enCours: undefined, ...prevu.deroule, journal },
  };
}

/** Le texte d'un fichier du dossier, relu comme du JSON ; null s'il manque ou s'il est illisible.
 *  @param {DossierMemoire} dossier @param {string} chemin */
async function lireJson(dossier, chemin) {
  try {
    return JSON.parse((await dossier.lire(chemin)) || "null");
  } catch {
    return null; // un fichier abîmé par le visiteur : celui de la classe de démonstration reprend sa place
  }
}

/** Pose le suivi d'un jour : complet s'il est passé, arrêté à l'heure si c'est aujourd'hui ; d'un jour à venir, il ne reste
 *  que ce que le visiteur a noté.
 *  @param {DossierMemoire} dossier @param {string} date @param {Date} instant @param {boolean} garder ce que le visiteur a noté */
async function poserLeSuivi(dossier, date, instant, garder) {
  const chemin = `suivi/${date}.json`,
    aujourdhui = texteDeLaDate(instant);
  if (date > aujourdhui && garder) return;
  if (date > aujourdhui) return dossier.retirer(chemin);
  const { semaine, dossier: base } = await laClasse(),
    soir = JSON.parse(/** @type {string} */ (semaine[date][chemin]));
  let prevu = soir;
  if (date === aujourdhui) {
    const { plan } = JSON.parse(/** @type {string} */ (base["cahier-journal/journees.json"])).jours[date];
    prevu = suiviALHeure(soir, plan, minutesDe(instant), date === Object.keys(semaine)[0]);
  }
  const suivi = garder ? avecCeQueLeVisiteurANote(prevu, await lireJson(dossier, chemin)) : prevu;
  dossier.poser(chemin, JSON.stringify(suivi, null, 2));
}

/** Pose un fichier qui change pendant la semaine (les métiers, les graphèmes étudiés), sauf si le visiteur l'a changé.
 *  @param {DossierMemoire} dossier @param {string} chemin @param {Date} instant */
async function poserLeFichierDuMoment(dossier, chemin, instant) {
  const { semaine, dossier: base } = await laClasse(),
    aCeMoment = (/** @type {Date} */ moment) => {
      const passes = Object.keys(semaine).filter(date => new Date(`${date}T${FIN_DE_LA_CLASSE}`) <= moment);
      return passes.map(date => semaine[date][chemin]).findLast(Boolean) || base[chemin];
    },
    empreinte = (/** @type {unknown} */ donnee) => JSON.stringify(donnee),
    versions = [base[chemin], ...Object.values(semaine).map(fichiers => fichiers[chemin])].filter(Boolean),
    actuel = empreinte(await lireJson(dossier, chemin)),
    intact = versions.some(version => empreinte(JSON.parse(/** @type {string} */ (version))) === actuel);
  if (intact) dossier.poser(chemin, contenuDuFichier(aCeMoment(instant)));
}

/** Le tableau est effacé d'un jour à l'autre, comme en classe ; les séances enregistrées restent.
 *  @param {DossierMemoire} dossier */
async function effacerLeTableau(dossier) {
  const chemin = "reglages/preferences.json",
    preferences = await lireJson(dossier, chemin);
  if (!preferences?.tableau) return;
  delete preferences.tableau;
  dossier.poser(chemin, JSON.stringify(preferences, null, 2));
}

/** Les dossiers où la classe a deux niveaux en ce moment, avec de quoi retrouver la classe d'un seul niveau.
 *  @type {WeakMap<DossierMemoire, () => void>} */
const RETOURS_A_UN_NIVEAU = new WeakMap();

/** La classe passe à deux niveaux, dans une copie de son dossier : ce que disent ces fichiers remplace, rubrique par
 *  rubrique, ce que disaient les siens ; le reste (les prénoms, le calendrier, les documents) ne change pas.
 *  @param {DossierMemoire} dossier @param {Record<string, string>} fichiers */
async function passerADeuxNiveaux(dossier, fichiers) {
  RETOURS_A_UN_NIVEAU.set(dossier, dossier.dedoubler());
  for (const [chemin, texte] of Object.entries(fichiers)) {
    const contenu = { ...(await lireJson(dossier, chemin)), ...JSON.parse(texte) };
    dossier.poser(chemin, JSON.stringify(contenu, null, 2));
  }
}

/** La classe retrouve son seul niveau, telle que le visiteur l'a laissée. @param {DossierMemoire} dossier */
function revenirAUnNiveau(dossier) {
  RETOURS_A_UN_NIVEAU.get(dossier)?.();
  RETOURS_A_UN_NIVEAU.delete(dossier);
}

/** La classe de démonstration : son dossier et le moment de la semaine où il en est. */
const ClasseDeDemonstration = {
  /** Le dossier d'une classe à un moment de sa semaine ; changes : ce que le visiteur y avait changé avant de la quitter.
   *  @param {Date} instant @param {{classe?: string, changes?: import("./classes-quittees.js").Changements}} [options]
   *  @returns {Promise<DossierMemoire>} */
  async dossier(instant, { classe = "", changes } = {}) {
    classeOuverte = classe;
    const dossier = new DossierMemoire("Classe de démonstration"),
      { dossier: fichiers, coursDouble } = await laClasse();
    for (const [chemin, fichier] of Object.entries({ ...fichiers, ...changes })) {
      if (fichier === null) dossier.retirer(chemin);
      else dossier.poser(chemin, contenuDuFichier(fichier));
    }
    const deuxNiveaux = coursDouble[texteDeLaDate(instant)];
    if (!changes) await this.allerA(dossier, instant, { garder: false });
    else if (deuxNiveaux) await passerADeuxNiveaux(dossier, deuxNiveaux);
    return dossier;
  },
  /** Ce que le visiteur a changé dans la classe ouverte, pour la retrouver plus tard. Un jour à deux niveaux dans une
   *  classe qui n'en a qu'un reprend depuis son début. @param {DossierMemoire} dossier */
  async changements(dossier) {
    revenirAUnNiveau(dossier);
    return changements(dossier, (await laClasse()).dossier);
  },
  /** Les classes de la page, en plus du CP. @returns {Promise<string[]>} */
  async autresClasses() {
    return Object.keys((await lePaquet()).autresClasses);
  },
  /** Les jours d'école de la semaine du CP, dans l'ordre. @returns {Promise<string[]>} */
  async jours() {
    return Object.keys((await lePaquet()).semaine);
  },
  /** La liste des gestes du tutoriel vivant (tutoriel-vivant.js). */
  async tutorielVivant() {
    return (await lePaquet()).tutorielVivant;
  },
  /** Le dossier passe à un autre moment de la semaine. garder : ce que le visiteur a noté reste (faux quand il revient
   *  en arrière : ces journées reprennent comme elles étaient).
   *  @param {DossierMemoire} dossier @param {Date} instant @param {{garder?: boolean}} [options] */
  async allerA(dossier, instant, { garder = true } = {}) {
    const { semaine, coursDouble } = await laClasse(),
      aujourdhui = texteDeLaDate(instant);
    revenirAUnNiveau(dossier);
    await effacerLeTableau(dossier);
    for (const date of Object.keys(semaine)) await poserLeSuivi(dossier, date, instant, garder || date < aujourdhui);
    const autres = new Set(Object.values(semaine).flatMap(fichiers => Object.keys(fichiers)));
    for (const chemin of autres)
      if (!chemin.startsWith("suivi/")) await poserLeFichierDuMoment(dossier, chemin, instant);
    if (coursDouble[aujourdhui]) await passerADeuxNiveaux(dossier, coursDouble[aujourdhui]);
  },
};

export { ClasseDeDemonstration };

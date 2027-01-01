/* La classe de démonstration : une vraie classe fictive de CP, avec sa semaine du 9 au 13 novembre 2026, à n'importe quel moment de
   cette semaine. Son dossier est écrit dans classe-de-demonstration/ (dépôt), rangé comme celui d'une vraie classe, et voyage
   compressé dans la page.
   · ClasseDeDemonstration.dossier(instant)         : le dossier en mémoire, tel qu'il est à ce moment de la semaine ;
   · ClasseDeDemonstration.allerA(dossier, instant) : le même dossier avance (ou recule) jusqu'à un autre moment ; le
     lundi suivant, la classe a deux niveaux ;
   · ClasseDeDemonstration.jours()                  : les jours d'école de la semaine (« 2026-11-09 »…) ;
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
import { DossierMemoire } from "./dossier-en-memoire.js";
import { paquetDeLaPage } from "../coeur/page.js";
import { minutesDepuisMinuit, texteDeLaDate } from "../coeur/temps.js";

/** Un fichier du paquet : un texte, ou des octets écrits en base64 (PDF). @typedef {string | {base64: string}} FichierDuPaquet */
/** Le paquet : le dossier de la classe, par jour les fichiers de ce soir-là, ceux de la classe à deux niveaux, et le
 *  tutoriel vivant. @typedef {{dossier: Record<string, FichierDuPaquet>, semaine: Record<string, Record<string, FichierDuPaquet>>,
 *  coursDouble: Record<string, Record<string, string>>,
 *  tutorielVivant: import("./tutoriel-vivant-bulle.js").Tutoriel}} Paquet */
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
  const sesEntrees = (duVisiteur.deroule?.journal || []).filter(entree => !entree.niveau),
    journal = (prevu.deroule?.journal || []).map(
      entree => sesEntrees.find(sienne => sienne.id === entree.id) || entree
    ),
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
  const { semaine, dossier: base } = await lePaquet(),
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
  const { semaine, dossier: base } = await lePaquet(),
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
  /** Le dossier de la classe à un moment de sa semaine. @param {Date} instant @returns {Promise<DossierMemoire>} */
  async dossier(instant) {
    const dossier = new DossierMemoire("Classe de démonstration"),
      { dossier: fichiers } = await lePaquet();
    for (const [chemin, fichier] of Object.entries(fichiers)) dossier.poser(chemin, contenuDuFichier(fichier));
    await this.allerA(dossier, instant, { garder: false });
    return dossier;
  },
  /** Les jours d'école de la semaine, dans l'ordre. @returns {Promise<string[]>} */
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
    const { semaine, coursDouble } = await lePaquet(),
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

/* Avec l'enseignant ou en autonomie, en toutes lettres : « CP jusqu'à 9 h 20, puis CE1 », « les deux », « autonomie » ; ce
   qu'Excel (colonne « Avec l'enseignant ») et le cahier journal Word (« Enseignant ou autonomie ») écrivent et relisent.
   Couche : fonctions (journee/), sans écran ni accès au stockage. Emploie la présence de l'enseignant (presence-enseignant.js),
     le temps du socle et la liste des niveaux ; employé par l'emploi du temps Excel et le cahier journal Word.
   Données : aucune en propre ; rend des moments à écrire dans « enseignant » (presence-enseignant.js).
   Accroches : aucune.
   Pourquoi ainsi : une seule écriture pour les deux fichiers, donc une seule à apprendre ; une phrase que l'on tape à la
     main se lit avec ses variantes (« 9h20 », « avec les CP »), et ce qui n'est pas compris est signalé, jamais deviné. */
import { heureTexte, minutesDepuisMinuit, texteDeRecherche } from "../coeur/temps.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import {
  enMemeTempsQue,
  momentsAEcrire,
  momentsDuNiveau,
  PAS_DES_RELAIS,
  passagesDeLEnseignant,
} from "./presence-enseignant.js";
import { sansSeance } from "./seance-preparee.js";

/** @typedef {import("./presence-enseignant.js").Moment} Moment */
/** @typedef {import("./presence-enseignant.js").MomentsParNiveau} MomentsParNiveau */
/** Ce qu'il faut savoir d'une activité pour lire ou écrire avec qui elle se fait.
 *  @typedef {{debut: string, fin: string, niveau?: string, enseignant?: MomentsParNiveau, avec?: string}} ActiviteSituee */
/** Un passage écrit : les niveaux avec qui est l'enseignant, et l'heure du relais (en minutes de la journée) si elle est
 *  écrite. @typedef {{avec: string[], finit?: number}} PassageEcrit */

/** Toute la classe avec l'enseignant, dans les mots d'une classe à un, deux ou trois niveaux. @param {string[]} niveaux */
const nomDeTous = niveaux => ["enseignant", "les deux"][niveaux.length - 1] ?? "tous";

/** Les réponses les plus courantes, proposées par la liste d'Excel. @param {string[]} niveaux ceux de la classe */
const choixDePresence = niveaux => [...(niveaux.length > 1 ? niveaux : []), nomDeTous(niveaux), "autonomie"];

/** Les niveaux qu'une activité concerne : le sien, sinon tous ceux de la classe.
 *  @param {{niveau?: string}} activite @param {string[]} niveaux */
const niveauxConcernes = ({ niveau }, niveaux) => (niveau ? [niveau] : niveaux);

/* ---------- écrire ---------- */

/** Avec qui se fait une activité, en toutes lettres ; vide quand rien n'est réglé.
 *  @param {import("./edt-modele.js").CreneauDuPlan} creneau @param {string[]} niveaux ceux de la classe @returns {string} */
function presenceEnTexte(creneau, niveaux) {
  const { avec, enseignant } = creneau;
  if (avec && !enseignant) return avec === "tous" ? nomDeTous(niveaux) : avec;
  // le réglage seul : ni les étapes de la séance, ni le travail à part d'un niveau
  const seul = { ...sansSeance(creneau), variantesParNiveau: undefined, parallele: false },
    passages = passagesDeLEnseignant([seul], niveauxConcernes(creneau, niveaux), creneau);
  return passages
    .map((passage, rang) => {
      const present = passage.niveaux.length === niveaux.length ? nomDeTous(niveaux) : passage.niveaux.join(" et "),
        qui = present || "autonomie";
      return rang < passages.length - 1 ? `${qui} jusqu'à ${heureTexte(passage.finit)}` : qui;
    })
    .join(", puis ");
}

/* ---------- lire ---------- */

/** Les niveaux nommés dans un texte. @param {string} texte déjà mis en forme pour la recherche */
const niveauxCites = texte => NIVEAUX.filter(niveau => texte.split(" ").includes(texteDeRecherche(niveau)));

/** La réponse des anciens fichiers Excel, pour tout le créneau : « tous », ou le niveau qui a l'enseignant ; null quand le
 *  texte dit autre chose. @param {string} texte déjà mis en forme pour la recherche */
function avecPourToutLeCreneau(texte) {
  if (/jusqu|puis|autonomie/.test(texte)) return null;
  if (/deux|tous|ensemble/.test(texte)) return "tous";
  return NIVEAUX.find(niveau => texteDeRecherche(niveau) === texte) ?? null;
}

/** Avec qui est l'enseignant pendant un passage ; null : le texte ne le dit pas clairement.
 *  @param {string} passage @param {ActiviteSituee} activite @param {string[]} niveaux ceux de la classe @returns {?string[]} */
function avecQuiDansLePassage(passage, activite, niveaux) {
  const cites = niveauxCites(passage);
  if (/autonomie|seul/.test(passage)) return cites.every(cite => cite === activite.niveau) ? [] : null;
  if (cites.length) return cites;
  if (/deux|tous|toute|ensemble|classe/.test(passage)) return niveaux;
  return /enseignant|maitre/.test(passage) ? niveauxConcernes(activite, niveaux) : null;
}

/** L'heure du relais écrite dans un passage, « jusqu'à 9 h 20 », en minutes de la journée ; undefined si elle n'y est pas.
 *  @param {string} passage */
function heureDuRelais(passage) {
  const trouvee = passage.match(/jusqu\w*(?: a)? (\d{1,2})(?: ?h)?(?: ?(\d{2}))?/);
  return trouvee ? Number(trouvee[1]) * 60 + Number(trouvee[2] || 0) : undefined;
}

/** Les passages, chacun avec son heure de fin : un relais sans heure partage également le temps qui le sépare du suivant.
 *  null quand une heure tombe hors de l'activité ou revient en arrière.
 *  @param {PassageEcrit[]} passages le dernier a son heure : la fin de l'activité @param {number} debut @param {number} fin
 *  @returns {?Array<{avec: string[], commence: number, finit: number}>} */
function passagesMinutes(passages, debut, fin) {
  let commence = debut;
  const places = passages.map(({ avec, finit }, rang) => {
    const rangDeLHeure = passages.findIndex((suivant, autre) => autre >= rang && suivant.finit !== undefined),
      part = (Number(passages[rangDeLHeure].finit) - commence) / (rangDeLHeure - rang + 1),
      place = { avec, commence, finit: finit ?? Math.round((commence + part) / PAS_DES_RELAIS) * PAS_DES_RELAIS };
    commence = place.finit;
    return place;
  });
  return places.every(place => place.finit > place.commence && place.finit <= fin) ? places : null;
}

/** Ce que dit un texte tapé à la main, niveau par niveau ; null quand il n'est pas compris. « CP jusqu'à 9 h 20 », sans suite :
 *  l'enseignant passe ensuite aux autres niveaux. Un niveau nommé par l'activité d'un autre y a sa réponse aussi
 *  (partagerLesPresences la lui porte).
 *  @param {string} texte @param {ActiviteSituee} activite @param {string[]} niveaux ceux de la classe
 *  @returns {?MomentsParNiveau} */
function presenceDuTexte(texte, activite, niveaux) {
  const debut = minutesDepuisMinuit(activite.debut),
    fin = minutesDepuisMinuit(activite.fin),
    concernes = niveauxConcernes(activite, niveaux);
  /** @type {PassageEcrit[]} */
  const ecrits = [];
  for (const passage of texteDeRecherche(texte).split(/\bpuis\b/)) {
    const avec = avecQuiDansLePassage(passage.trim(), activite, niveaux);
    if (!avec) return null;
    ecrits.push({ avec, finit: heureDuRelais(passage) });
  }
  const dernier = ecrits[ecrits.length - 1];
  if (dernier.finit !== undefined && dernier.finit < fin)
    ecrits.push({ avec: concernes.filter(niveau => !dernier.avec.includes(niveau)), finit: fin });
  else dernier.finit = fin;
  const passages = passagesMinutes(ecrits, debut, fin);
  if (!passages) return null;
  const repondus = new Set([...concernes, ...passages.flatMap(({ avec }) => avec)]);
  return Object.fromEntries(
    [...repondus].map(niveau => [
      niveau,
      momentsAEcrire(
        passages.map(({ avec, commence, finit }) => ({
          commence: commence - debut,
          finit: finit - debut,
          avec: avec.includes(niveau),
        }))
      ),
    ])
  );
}

/** Ce que l'activité d'un autre niveau, au même moment, dit de celui-ci. @param {ActiviteSituee[]} plan
 *  @param {ActiviteSituee} activite @param {string} niveau @returns {Moment[]|undefined} */
function presenceDiteAilleurs(plan, activite, niveau) {
  const autre = plan.find(
    voisine => voisine !== activite && voisine.enseignant?.[niveau] && enMemeTempsQue(voisine, activite)
  );
  if (!autre) return undefined;
  const decalage = minutesDepuisMinuit(autre.debut) - minutesDepuisMinuit(activite.debut);
  return momentsAEcrire(
    momentsDuNiveau(autre, niveau)
      .map(({ commence, finit, avec }) => ({
        commence: Math.max(0, commence + decalage),
        finit: finit + decalage,
        avec,
      }))
      .filter(({ finit }) => finit > 0)
  );
}

/** Un jour lu ligne par ligne : « CP jusqu'à 9 h 20, puis CE1 » écrit sur la ligne des CP règle aussi celle des CE1 du même
 *  moment, si elle ne dit rien ; chaque ligne d'un niveau ne garde que ce qui le concerne.
 *  @template {ActiviteSituee} Activite @param {Activite[]} plan @returns {Activite[]} */
function partagerLesPresences(plan) {
  return plan.map(activite => {
    const { niveau, enseignant, avec } = activite;
    if (!niveau) return activite;
    const moments = enseignant?.[niveau] ?? (avec ? undefined : presenceDiteAilleurs(plan, activite, niveau));
    return moments ? { ...activite, enseignant: { [niveau]: moments } } : activite;
  });
}

export { choixDePresence, presenceEnTexte, avecPourToutLeCreneau, presenceDuTexte, partagerLesPresences };

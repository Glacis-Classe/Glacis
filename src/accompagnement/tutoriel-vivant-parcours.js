/* Le tutoriel vivant, un parcours par classe : la liste (classe-de-demonstration/tutoriel-vivant.json) décrit la semaine du
   CP, puis ce que les autres classes ont de différent.
   · parcoursDeLaListe(liste, classes) : le tutoriel complet de chaque classe que la page sait ouvrir, le CP d'abord.
   · nombreDeGestes(gestes) : ce nombre en lettres, « Vingt-quatre gestes ».
   Couche : haut (accompagnement/). Emploie tutoriel-vivant-reussite.js (les gestes que ce Glacis sait reconnaître) et
     les nombres en lettres ; employé par tutoriel-vivant.js
     et tutoriel-vivant-bulle.js.
   Données : aucune ; les textes viennent de la liste.
   Accroches : aucune.
   Pourquoi ainsi : un geste commun à deux classes ne s'écrit qu'une fois. Celui d'une autre classe dit lequel il reprend, et
     ne donne que ce qui change : ses mots, parfois un bouton. */
import { gestesConnus } from "./tutoriel-vivant-reussite.js";
import { enLettres } from "../coeur/nombres-en-lettres.js";
import { majuscule } from "../coeur/temps.js";

/** @typedef {import("./tutoriel-vivant-reussite.js").Geste} Geste */
/** @typedef {import("./tutoriel-vivant-bulle.js").Tutoriel} Tutoriel */
/** Un geste d'une autre classe : celui qu'il reprend, et ce qui change.
 *  @typedef {Partial<Geste> & {reprend?: string}} GesteRepris */
/** Une autre classe : son nom et ce que sa semaine a de différent.
 *  @typedef {Partial<Omit<Tutoriel, "gestes">> & {classe: string, nom: string, resume: string, gestes: GesteRepris[]}} AutreClasse */
/** La liste telle qu'elle est écrite dans son fichier. @typedef {Tutoriel & {autresClasses?: AutreClasse[]}} ListeDesGestes */

/** Le geste complet : celui du CP, avec ce qui change. @param {GesteRepris} geste @param {Geste[]} gestesDuCp @returns {Geste} */
function gesteComplet({ reprend, ...ecarts }, gestesDuCp) {
  const repris = gestesDuCp.find(({ id }) => id === reprend);
  return /** @type {Geste} */ ({ ...repris, ...ecarts });
}

/** « Vingt-quatre gestes ». @param {Geste[]} gestes */
const nombreDeGestes = gestes => `${majuscule(enLettres(gestes.length))} gestes`;

/** Le tutoriel sans les gestes inconnus de ce Glacis ; « {nombre} gestes », à son accueil, devient leur nombre en lettres.
 *  @param {Tutoriel} tutoriel @returns {Tutoriel} */
function avecSesGestesComptes(tutoriel) {
  const gestes = gestesConnus(tutoriel.gestes),
    { accueil } = tutoriel,
    texte = accueil.texte.replace("{nombre} gestes", nombreDeGestes(gestes));
  return { ...tutoriel, gestes, accueil: { ...accueil, texte } };
}

/** Le tutoriel de chaque classe, le CP d'abord. Une classe que la page ne contient pas reste cachée : la liste posée à côté de
 *  la page peut être plus récente qu'elle.
 *  @param {ListeDesGestes} liste @param {string[]} classes les autres classes de la page @returns {Tutoriel[]} */
function parcoursDeLaListe({ autresClasses = [], ...duCp }, classes) {
  const autres = autresClasses
    .filter(({ classe }) => classes.includes(classe))
    .map(autre => ({ ...duCp, ...autre, gestes: autre.gestes.map(geste => gesteComplet(geste, duCp.gestes)) }));
  return [duCp, ...autres].map(avecSesGestesComptes);
}

export { nombreDeGestes, parcoursDeLaListe };

/* Les mots français connus : ceux dont le découpage en syllabes a été contrôlé.
   Couche : fonctions (lecture/). Emploie syllabes.js et le socle (page.js).
   Données : lit le paquet « paquet-mots-connus » de la page (vendor/lexique/mots.txt, base Lexique 3.83).
   Accroches : aucune ; employé par la liste des mots à relire (tableaux/lecture-document-mots.js).
   Pourquoi ainsi : un prénom ou un mot rare n'a pas été contrôlé, son découpage peut être faux : l'enseignant doit le
     savoir avant d'imprimer. La liste n'est lue que lorsqu'il ouvre la fenêtre des mots. */
import { paquetDeLaPage } from "../coeur/page.js";
import { Syllabes } from "./syllabes.js";

/** Relit la liste rangée dans la page : devant chaque mot, combien de lettres il partage avec le mot d'avant (de 0 à Z ;
 *  mots_connus, build/construire.py). @param {string} rangee @returns {Set<string>} */
function deplierLesMots(rangee) {
  /** @type {Set<string>} */
  const mots = new Set();
  let precedent = "";
  for (const [, communes, suite] of rangee.matchAll(/([0-9A-Z])([^0-9A-Z]*)/g)) {
    precedent = precedent.slice(0, parseInt(communes, 36)) + suite;
    mots.add(precedent);
  }
  return mots;
}

/** @type {?Promise<Set<string>>} */
let motsLus = null;

/** Prépare la question « ce mot est-il connu ? » ; un pluriel compte comme son singulier, « œ » comme « oe ».
 *  @returns {Promise<(mot: string) => boolean>} */
async function lireLesMotsConnus() {
  motsLus ??= paquetDeLaPage("paquet-mots-connus").then(deplierLesMots);
  const mots = await motsLus,
    connu = /** @param {string} mot */ mot => mots.has(mot) || Object.hasOwn(Syllabes.DICO, mot);
  return mot => [mot, mot.replace(/s$/, ""), mot.replace(/oe/g, "œ"), mot.replace(/œ/g, "oe")].some(connu);
}

export { lireLesMotsConnus };

/* Les consignes d'une activité : une consigne par ligne, chacune avec un pictogramme deviné d'après ses mots.
   Couche : fonctions (documents/). Emploie le socle (norm).
   Données : aucune.
   Accroches : aucune. Les consignes en autonomie (journee/cours-double.js), la visualisation, la fenêtre des documents et
     les fiches de préparation les affichent.
   Pourquoi ainsi : la fenêtre des documents montre aussi des consignes ; ces deux fonctions étaient dans
     journee/cours-double.js (Autonomie.etapes, Autonomie.picto), que documents/ devait alors importer. */
import { texteDeRecherche } from "../coeur/temps.js";

/** Les motifs de mots et le pictogramme de chacun. @type {[RegExp, string][]} */
const PICTOS = [
  [/lire|lecture|livre|album|texte/, "livre"],
  [/ecri|copi|dictee|recopi/, "crayon"],
  [/ardoise/, "ardoise"],
  [/colori|dessin|peins|peindre|decor/, "palette"],
  [/calcul|compte|nombre|math|addition|soustraction|fichier de maths/, "nombres"],
  [/mesur|regle|trace/, "regle"],
  [/range|ranger|rangement/, "panier"],
  [/ecoute|chant|chante/, "note"],
  [/montre|leve|demande|appelle/, "bulle"],
  [/fin|termine|fini|quand tu as/, "etoile"],
  [/son|syllabe|lettre/, "abc"],
  [/jeu|joue/, "de"],
  [/heure|minute|temps/, "horloge"],
];
/** Ce qui ouvre une ligne et ne se lit pas : une puce, un numéro (« 1. », « 2) »). Un nombre seul en fait partie : « 3 jetons ». */
const PUCE_OU_NUMERO = /^(?:[-•]\s*|\d+\s*[.)](?!\d)\s*)+/;
/** Les consignes d'un texte : une par ligne (ou séparées par « · », « ; », « / »), sans puce ni numéro en tête.
 *  @param {string|null|undefined} texte @returns {string[]} */
function etapesConsigne(texte) {
  return String(texte || "")
    .split(/\n|\s·\s|;|\s\/\s/)
    .map(ligne => ligne.trim().replace(PUCE_OU_NUMERO, ""))
    .filter(Boolean);
}
/** Le pictogramme d'une consigne, d'après ses mots (lire, écrire, colorier…) ; une étoile sinon.
 *  @param {string} texte la consigne @returns {string} le nom d'une icône (svg) */
function pictoConsigne(texte) {
  const n = texteDeRecherche(texte);
  return PICTOS.find(([motif]) => motif.test(n))?.[1] ?? "etoile";
}

export { etapesConsigne, pictoConsigne };

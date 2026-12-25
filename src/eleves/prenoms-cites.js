/* Les prénoms d'élèves écrits dans un texte libre : de quoi prévenir, avant d'enregistrer un texte que tout le monde peut lire.
   Couche : fonctions (eleves/). Emploie la liste des élèves et la recherche sans accents (coeur/temps.js) ; employé par le
     message du remplaçant et par les Réglages (repères et mot de l'enseignant).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : Glacis prévient, il ne bloque pas. « Rose » est aussi une couleur, « Pierre » un caillou : seul celui qui
     écrit sait. */
import { texteDeRecherche } from "../coeur/temps.js";
import { eleves } from "./eleves-et-appel.js";

/** Tout ce qui n'est ni une lettre ni un chiffre devient une espace : « l'ardoise de Zoé, » et « Jean-Baptiste » se
 *  comparent mot à mot. @param {string} texte */
const motsDe = texte => ` ${texteDeRecherche(texte).replace(/[^\p{L}\p{N}]+/gu, " ")} `;

/** Les prénoms de la liste présents dans le texte, comme mots entiers, sans tenir compte des accents ni des majuscules.
 *  @param {string} texte @param {string[]} [liste] les élèves de la classe par défaut @returns {string[]} */
function prenomsCites(texte, liste = eleves()) {
  const mots = motsDe(texte);
  return liste.filter(prenom => motsDe(prenom).trim() && mots.includes(motsDe(prenom)));
}

export { prenomsCites };

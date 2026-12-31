/* Tableau « Lecture » : ce que ↶ remet et ce que la corbeille vide.
   Couche : fonctions (tableaux/) ; employé par historique.js, qui tient les piles d'états de tous les tableaux.
   Données : réglages du tableau Lecture (prefs.tableau.lecture, par Tableau.regler), et le texte choisi sur un document
     (lecture-document-choix.js, le temps de la session).
   Accroches : annonce « lecture:choix » quand seul le texte choisi a changé (lecture-document.js recolorie la fiche).
   Pourquoi ainsi : redessiner tout le tableau à chaque ↶ ferait clignoter la fiche et relire le document. Quand seuls des
     mots choisis ont changé, ils sont donc recoloriés sur place, comme après un geste. */
import { Crochets } from "../coeur/crochets.js";
import {
  choisirLEtendue,
  choixARetenir,
  cleDuDocument,
  enChoix,
  remettreLeChoix,
  viderLeChoix,
} from "./lecture-document-choix.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").ReglagesDeLecture} ReglagesDeLecture */
/** Un état gardé. @typedef {{reglages: Omit<ReglagesDeLecture, "zoom" | "positions" | "recents">,
 *    choix: import("./lecture-document-choix.js").ChoixDeLecture}} LectureGardee */

/** Les réglages qui s'annulent, et ceux que ↶ laisse : la taille, la page où l'on en est, les documents récents.
 *  @param {ReglagesDeLecture} [reglages] */
function partagerLesReglages({ zoom, positions, recents, ...annulables } = /** @type {ReglagesDeLecture} */ ({})) {
  return { annulables, laisses: { zoom, positions, recents } };
}

/** @type {import("./historique.js").DefinitionDHistorique<LectureGardee>} */
const HISTORIQUE_DE_LECTURE = {
  lire: etat => ({ reglages: partagerLesReglages(etat.lecture).annulables, choix: choixARetenir() }),
  /** Remet les réglages, et le texte choisi sur un document. */
  remettre: ({ reglages, choix }) => {
    const { annulables, laisses } = partagerLesReglages(Tableau.prefs().lecture),
      memeVue = JSON.stringify(annulables) === JSON.stringify(reglages) && choixARetenir().etendue === choix.etendue;
    remettreLeChoix(choix);
    if (memeVue) {
      Crochets.annoncer("lecture:choix");
      return true;
    }
    choisirLEtendue(choix.etendue);
    Tableau.regler(etat => {
      etat.lecture = { ...reglages, ...laisses };
    });
    return false;
  },
  /** Enlève le texte choisi, si c'est lui que la fiche montre. */
  vider: () => {
    const { affichage, source } = Tableau.prefs().lecture;
    if (affichage !== "document" || !enChoix() || !viderLeChoix(String(cleDuDocument(source)))) return false;
    Crochets.annoncer("lecture:choix");
    return true;
  },
};

export { HISTORIQUE_DE_LECTURE };

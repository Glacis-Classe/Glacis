/* Syllabaire (Tableau › Lecture), la fenêtre des graphèmes étudiés : « Cocher jusqu'à » (ordre du guide Éduscol du CP), une puce par
   consonne, voyelle et règle de lecture ; chaque puce coche ou décoche aussitôt et le tableau suit.
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau), la liste des graphèmes étudiés (lecture/graphemes-etudies.js)
     et les listes du syllabaire (lecture/syllabaire-donnees.js) ; reçoit le syllabaire (tableaux/lecture-syllabaire.js).
   Données : lit et écrit la liste des graphèmes étudiés par lecture/graphemes-etudies.js (son seul point d'écriture).
   Accroches : aucune.
   Pourquoi ainsi : sortie de lecture-syllabaire.js (fichier sous 400 lignes) ; une fonction libre qui reçoit le syllabaire
     (elle remet ses volets au début après chaque changement). */

import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { elementExige, esc } from "../coeur/page.js";
import { GraphemesEtudies } from "../lecture/graphemes-etudies.js";
import {
  ATTAQUES,
  FINALES,
  PROGRESSION_EDUSCOL,
  REGLES_DE_LECTURE,
  SYLLABES_A_EVITER,
  VOYELLES,
} from "../lecture/syllabaire-donnees.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture-syllabaire.js").MembresDuSyllabaire} Syllabaire */

/** Le contenu de la fenêtre : « Cocher jusqu'à », puis une puce par graphème et par règle. @returns {string} */
function htmlDesGraphemes() {
  const coches = GraphemesEtudies.coches();
  /** Un titre, puis une puce par graphème ou règle ([clé, nom]), allumée quand elle est cochée.
   *  @param {string} titre @param {string[][]} liste @returns {string} */
  const puces = (titre, liste) =>
    `<h4>${esc(titre)}</h4><div class="syllabairePuces">${liste
      .map(
        ([cle, nom]) =>
          `<button type="button" class="syllabairePuce" data-cle="${esc(cle)}" aria-pressed="${coches.has(cle)}">${esc(nom)}</button>`
      )
      .join("")}</div>`;
  const etapes = PROGRESSION_EDUSCOL.map((etape, rang) => `<option value="${rang}">${esc(etape.titre)}</option>`).join(
    ""
  );
  return `<h3>${svg("abc", "iconeSvg iconeDansTexte")}Graphèmes étudiés</h3>
      <p class="small">Une seule liste pour toute la classe. Le syllabaire ne propose que les graphèmes cochés ; le hasard évite en plus les syllabes qui ne se lisent pas comme on l'a appris.</p>
      <label class="syllabaireJusqua">Cocher jusqu'à <select id="syllabaireJusqua"><option value="">choisir une étape…</option>${etapes}</select></label>
      <p class="small">Ordre du guide Éduscol du CP. Une autre méthode : cocher à la main.</p>
      ${puces(
        "Consonnes",
        [...new Set([...ATTAQUES, ...FINALES])].map(cle => [cle, cle])
      )}
      ${puces(
        "Voyelles",
        VOYELLES.map(cle => [cle, cle])
      )}
      ${puces(
        "Règles",
        REGLES_DE_LECTURE.map(regle => [regle.cle, regle.nom])
      )}
      <p class="small">Jamais tirées : ${SYLLABES_A_EVITER.join(", ")}.</p>
      <div class="boutonsDialogue"><span style="flex:1"></span><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`;
}
/** Ouvre la fenêtre des graphèmes étudiés ; chaque puce coche ou décoche aussitôt, et le tableau suit.
 *  @param {Syllabaire} syllabaire */
async function choisirLesGraphemes(syllabaire) {
  await Dialogue.ouvrir(
    htmlDesGraphemes(),
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<null>} */ fermer
    ) => {
      dialogue.classList.add("syllabaireDialogue");
      /* après chaque changement : la fenêtre et le tableau sont redessinés, les volets repartent du début */
      const apres = () => {
        syllabaire.positions = [0, 0, 0, 0];
        Tableau.rendre();
        dialogue
          .querySelectorAll(".syllabairePuce")
          .forEach(puce =>
            puce.setAttribute(
              "aria-pressed",
              String(
                GraphemesEtudies.coches().has(/** @type {string} */ (/** @type {HTMLElement} */ (puce).dataset.cle))
              )
            )
          );
      };
      dialogue.addEventListener("click", evenement => {
        const cible = /** @type {HTMLElement} */ (evenement.target);
        const puce = /** @type {HTMLElement | null} */ (cible.closest(".syllabairePuce"));
        if (cible.closest("[data-annuler]")) return fermer(null);
        if (!puce) return;
        GraphemesEtudies.basculer(/** @type {string} */ (puce.dataset.cle));
        apres();
      });
      elementExige("#syllabaireJusqua", dialogue).onchange = evenement => {
        const choix = /** @type {HTMLSelectElement} */ (evenement.target);
        if (choix.value === "") return;
        GraphemesEtudies.cocherJusqua(+choix.value);
        apres();
      };
    }
  );
}

export { choisirLesGraphemes };

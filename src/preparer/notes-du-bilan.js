/* La note de chaque activité, dans le bilan d'une journée (Préparer › Le jour, et l'Accueil une fois la classe finie) : ce
   que montre son champ, et ce qu'il devient quand Glacis se verrouille ou s'ouvre.
   Couche : fonctions (preparer/). Emploie le socle (code, écrans protégés, mode remplaçant) et le bilan en ordre
     (journee/) ; employé par apres-classe.js.
   Données : aucune : apres-classe.js lit et écrit le bilan.
   Accroches : inscrit l'écran protégé « Notes du bilan ».
   Pourquoi ainsi : le bilan reste ouvert à tous (cocher une activité est un geste de la classe), seules ses notes sont à
     l'enseignant, comme dans le déroulé (journee/gestes-du-deroule.js). Verrouiller vide donc les champs sur place, tout
     de suite, sans attendre une lecture du dossier ni redessiner l'écran. */
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { ModeRemplacant } from "../coeur/edition.js";
import { $, el, html } from "../coeur/page.js";
import { bilanEnOrdre } from "../journee/bilan-par-niveau.js";

/** @typedef {import("../journee/deroule.js").EntreeDuJournal} EntreeDuBilan */

/** Le code devant les notes du bilan ; leurs champs se vident quand Glacis se verrouille. */
const NOTES_DU_BILAN = declarerEcranProtege("Notes du bilan", { refermer: cacherLesNotes });

/** Les notes peuvent-elles se lire et s'écrire ? Le remplaçant n'a devant lui que les siennes. */
const notesLisibles = () => ModeRemplacant.actif() || Code.permet();

/** Ce que montre le champ d'une activité : sa note, celle du remplaçant que l'enseignant lit à côté, et l'invite. Chacun sa
 *  note : un remplaçant écrit la sienne et ne voit pas celle de l'enseignant, qui lit les deux.
 *  @param {EntreeDuBilan|null|undefined} entree */
function contenuDuChamp(entree) {
  if (!notesLisibles()) return { note: "", noteLue: "", invite: "Note protégée par le code" };
  const invite = "Note (à reprendre, élèves à revoir…)";
  if (ModeRemplacant.actif()) return { note: entree?.noteRemplacant || "", noteLue: "", invite };
  return { note: entree?.note || "", noteLue: entree?.noteRemplacant || "", invite };
}
/** @param {string} noteLue */
const texteDuRemplacant = noteLue => `Remplaçant·e : ${noteLue}`;

/** Le champ de la note d'une activité, et la note du remplaçant. @param {EntreeDuBilan|null|undefined} entree */
function noteHtml(entree) {
  const { note, noteLue, invite } = contenuDuChamp(entree);
  return html`<input class="journeeNote" placeholder="${invite}" value="${note}"${notesLisibles() ? "" : html` readonly`}>
    ${noteLue && html`<span class="small journeeRemplacant">${texteDuRemplacant(noteLue)}</span>`}`;
}

/** Remet un champ déjà dessiné en accord avec le code : lisible, ou vide. @param {HTMLInputElement} champ
 *  @param {EntreeDuBilan|null} [entree] */
function accorderLeChamp(champ, entree) {
  const { note, noteLue, invite } = contenuDuChamp(entree);
  $(".journeeRemplacant", /** @type {HTMLElement} */ (champ.parentElement))?.remove();
  champ.defaultValue = champ.value = note;
  champ.placeholder = invite;
  champ.readOnly = !notesLisibles();
  if (noteLue) champ.after(el("span", { class: "small journeeRemplacant" }, html`${texteDuRemplacant(noteLue)}`));
}

/** Glacis se verrouille : plus aucune note dans la page (Préparer et l'Accueil ont chacun leur bilan), ni celle de
 *  l'enseignant, ni celle du remplaçant. */
function cacherLesNotes() {
  /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll(".journeeNote")).forEach(champ =>
    accorderLeChamp(champ)
  );
}

/** Le code est donné : les champs encore fermés d'un bilan reçoivent leur note. @param {ParentNode} bilan
 *  @param {Date} date le jour du bilan @param {EntreeDuBilan[]|undefined} journal ce que le dossier en garde */
function montrerLesNotes(bilan, date, journal) {
  for (const { numero, entree } of bilanEnOrdre(journal, date)) {
    const champ = /** @type {?HTMLInputElement} */ ($(`[data-rang-ligne="${numero}"] .journeeNote`, bilan));
    if (champ?.readOnly) accorderLeChamp(champ, entree);
  }
}

export { NOTES_DU_BILAN, notesLisibles, noteHtml, montrerLesNotes };

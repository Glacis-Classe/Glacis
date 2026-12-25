/* Tableau « Lecture », vue « Document » : la liste des mots d'un document et de leur découpage, à relire avant de
   l'imprimer.
   Couche : fonctions (tableaux/) ; découpe par lecture/ (syllabes*.js, couleurs-du-texte.js, mots-connus.js) ; reçoit l'objet Lecture
     (tableaux/lecture.js) en premier argument.
   Données : aucune ; un clic sur un mot ouvre sa correction (lecture-corrections.js), qui l'enregistre.
   Accroches : aucune.
   Pourquoi ainsi : aucune règle ne sait lire un mot qui se prononce de deux façons (« les fils », « le fils ») : ces mots
     viennent en premier. Tous les autres sont là aussi : relire une liste va plus vite que relire les pages. */
import { Dialogue } from "../coeur/dialogues.js";
import { $, elementExige, html } from "../coeur/page.js";
import { texteDeRecherche } from "../coeur/temps.js";
import { couleursDuTexte } from "../lecture/couleurs-du-texte.js";
import { lireLesMotsConnus } from "../lecture/mots-connus.js";
import { syllabesDuTexte } from "../lecture/syllabes-blocs.js";
import { SYL_DEUX_LECTURES } from "../lecture/syllabes-lexique.js";
import { Syllabes } from "../lecture/syllabes.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** Pourquoi relire un mot, dans l'ordre de la liste : le découpage d'un mot inconnu n'a pas été contrôlé. */
const RAISONS = ["se lit de deux façons", "mot inconnu : à vérifier", ""];
/** Un mot de la liste : son écriture, son découpage, et le rang de sa raison d'être relu (RAISONS).
 *  @typedef {{mot: string, notation: string, raison: number}} MotARelire */

/** La raison de relire un mot. @param {string} mot @param {(mot: string) => boolean} connu @param {boolean} corrige */
function raisonDeRelire(mot, connu, corrige) {
  if (corrige) return 2;
  if (SYL_DEUX_LECTURES.has(mot)) return 0;
  return mot.length > 3 && !connu(mot) ? 1 : 2;
}

/** Les mots d'un texte, une fois chacun, dans l'ordre alphabétique ; ceux à relire d'abord.
 *  @param {string} texte @param {{oral: boolean, blocs?: boolean, corrections: Record<string, string>}} reglages
 *  @param {(mot: string) => boolean} connu @returns {MotARelire[]} */
function motsDuTexte(texte, reglages, connu) {
  const { corrections } = reglages;
  /** @type {Map<string, MotARelire>} */
  const trouves = new Map();
  for (const { mot } of couleursDuTexte(texte, { syllabes: [] }).mots) {
    const normal = Syllabes.normal(mot),
      corps = normal.slice(normal.lastIndexOf("'") + 1);
    if (corps.length < 2 || trouves.has(corps)) continue;
    const [decoupe] = syllabesDuTexte(corps, reglages),
      notation = corrections[corps] ?? ("syl" in decoupe ? Syllabes.versNotation(decoupe.syl) : corps);
    trouves.set(corps, { mot: corps, notation, raison: raisonDeRelire(corps, connu, corps in corrections) });
  }
  return [...trouves.values()].sort(
    (premier, second) => premier.raison - second.raison || premier.mot.localeCompare(second.mot, "fr")
  );
}

/** Le bouton d'un mot de la liste. @param {MotARelire} motARelire */
function boutonDuMotHtml({ mot, notation, raison }) {
  const precision = RAISONS[raison] && html`<span class="small">${RAISONS[raison]}</span>`;
  return html`<button class="lectureFichier" data-mot="${mot}" data-lecture-recherche="${texteDeRecherche(mot)}"
    ><b>${mot}</b><span>${notation}</span>${precision}</button>`;
}

/** Ouvre la liste des mots du document ; un clic corrige un mot, puis la liste revient. @param {Lecture} lecture
 *  @param {string} texte le texte lu dans le document */
async function choisirUnMotDuDocument(lecture, texte) {
  const connu = await lireLesMotsConnus();
  for (;;) {
    const { mode, blocs } = lecture.reglages(),
      mots = motsDuTexte(texte, { oral: mode === "orales", blocs, corrections: lecture.corrections() }, connu),
      choix = await Dialogue.ouvrir(htmlDesMots(mots), brancherLesMots);
    if (!choix) return;
    await lecture.corriger(choix);
  }
}

/** La fenêtre des mots. @param {MotARelire[]} mots @returns {string} */
function htmlDesMots(mots) {
  const aRelire = mots.filter(({ raison }) => RAISONS[raison]).length,
    conseil = aRelire ? html` <b>À relire : ${aRelire}</b>, en tête de liste.` : "";
  return html`<h3>Mots du document</h3>
    <p class="small">Un tiret sépare les syllabes, les parenthèses entourent les lettres muettes. Cliquez sur un mot pour corriger son découpage.${conseil}</p>
    <input type="search" id="lectureMotsRecherche" placeholder="Chercher un mot" aria-label="Chercher un mot" autocomplete="off">
    <div class="lectureListe lectureListeDesMots">${mots.map(boutonDuMotHtml)}</div>
    <div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`;
}

/** Les gestes de la fenêtre des mots. @param {HTMLElement} dialogue
 *  @param {import("../coeur/dialogues.js").FermetureDeDialogue<string>} fermer */
function brancherLesMots(dialogue, fermer) {
  const boutons = /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-mot]")),
    recherche = /** @type {HTMLInputElement} */ ($("#lectureMotsRecherche", dialogue));
  dialogue.classList.add("dialogueLarge");
  for (const bouton of boutons) bouton.onclick = () => fermer(bouton.dataset.mot);
  recherche.oninput = () => {
    const cherche = texteDeRecherche(recherche.value);
    for (const bouton of boutons)
      bouton.classList.toggle("hidden", !bouton.dataset.lectureRecherche?.includes(cherche));
  };
  elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
}

export { choisirUnMotDuDocument };

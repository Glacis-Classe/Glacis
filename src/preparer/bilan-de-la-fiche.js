/* Le bilan d'une fiche de préparation : ce que montrent son champ (Préparer › Fiches de préparation) et sa place dans
   l'aperçu et l'impression, code donné ou non ; et le code avant de supprimer une fiche dont le bilan est écrit.
   Couche : fonctions (preparer/). Emploie le socle (code, écrans protégés, morceaux de page) ; employé par les fiches de
     préparation, leur éditeur, leur saisie et leur impression ; reçoit FichesPrep en premier argument : il n'importe pas
     fiches-preparation.js (qui l'emploie).
   Données : aucune : fiches-saisie.js lit et écrit la fiche.
   Accroches : inscrit l'écran protégé « Bilan d'une fiche ».
   Pourquoi ainsi : une fiche s'ouvre à tous (sa fenêtre s'affiche pendant l'activité), son bilan est à l'enseignant, comme les
     notes d'une journée (notes-du-bilan.js). Un champ fermé est en lecture seule, et la saisie ne lit que les autres :
     Glacis n'enregistre jamais le vide qu'il montre à la place du texte. */
import { Code } from "../coeur/code-protection.js";
import { declarerEcranProtege } from "../coeur/ecrans-proteges.js";
import { $, html } from "../coeur/page.js";

/** @typedef {import("./fiches-preparation.js").Fiche} Fiche */
/** @typedef {import("./fiches-preparation.js").MembresDeFichesPrep} MembresDeFichesPrep */

/** Le code devant le bilan des fiches ; champs et aperçus se vident quand Glacis se verrouille. */
const BILAN_DE_LA_FICHE = declarerEcranProtege("Bilan d'une fiche", { refermer: cacherLeBilan });
const CHAMP = '[data-champ-fiche="bilan"]',
  INVITE = "Ce qui a marché, ce qui est à reprendre, les élèves à revoir…",
  INVITE_FERMEE = "Bilan protégé par le code";

/** Le champ du bilan dans le formulaire. @param {string} bilan @returns {string} */
function champDuBilanHtml(bilan) {
  if (!Code.permet())
    return html`<textarea data-champ-fiche="bilan" rows="2" placeholder="${INVITE_FERMEE}" readonly></textarea>`;
  return html`<textarea data-champ-fiche="bilan" rows="2" placeholder="${INVITE}">${bilan || ""}</textarea>`;
}

/** Le bilan sur la fiche en A4 : son texte, des lignes à remplir s'il n'est pas écrit ; sans le code, seulement qu'il est écrit.
 *  @param {string} bilan @param {(texte: string) => string} ligneHtml @returns {string} */
function bilanImprimeHtml(bilan, ligneHtml) {
  if (!bilan) return html`${[0, 1, 2].map(() => html`<div class="ficheLigneBilan"></div>`)}`;
  return html`<div class="ficheBilanEcrit">${Code.permet() ? ligneHtml(bilan) : BILAN_RESERVE}</div>`;
}
const BILAN_RESERVE = "Bilan écrit, réservé à l'enseignant.";

/** Glacis se verrouille : plus aucun bilan dans la page, ni dans le formulaire, ni dans l'aperçu, ni dans la fenêtre d'une
 *  fiche. */
function cacherLeBilan() {
  document.querySelectorAll(".ficheBilanEcrit").forEach(bloc => (bloc.textContent = BILAN_RESERVE));
  /** @type {NodeListOf<HTMLTextAreaElement>} */ (document.querySelectorAll(CHAMP)).forEach(champ => {
    champ.readOnly = true;
    champ.defaultValue = champ.value = "";
    champ.placeholder = INVITE_FERMEE;
    champ.style.height = "";
  });
}

/** Le code est donné : le champ fermé reçoit le bilan de sa fiche telle qu'elle est maintenant ; l'aperçu et la fenêtre
 *  suivent. @param {MembresDeFichesPrep} fiches les fiches de préparation */
function montrerLeBilan(fiches) {
  const champ = /** @type {?HTMLTextAreaElement} */ (/** @type {unknown} */ ($(CHAMP, fiches.zone ?? document))),
    fiche = fiches.trouver(fiches.saisie?.fiche.id);
  if (champ?.readOnly && fiche && Code.permet()) {
    champ.defaultValue = champ.value = fiche.bilan || "";
    champ.placeholder = INVITE;
    champ.readOnly = false;
    fiches.saisie?.enregistre.set("bilan", champ.value.replace(/\s+$/, ""));
    champ.dispatchEvent(new Event("input", { bubbles: true })); // sa hauteur suit, comme après une frappe
  }
  fiches.majApercu();
  fiches.majFenetre();
}

/** Le champ fermé demande le code au clic, ou quand on veut y écrire ; le code donné, on tape la suite. La touche Tab, elle,
 *  passe au champ suivant.
 *  @param {MembresDeFichesPrep} fiches les fiches de préparation @param {ElementDePage} form */
function brancherLeBilan(fiches, form) {
  const champ = /** @type {HTMLTextAreaElement} */ (/** @type {unknown} */ ($(CHAMP, form)));
  const demanderLeCode = async () => {
    if (!(await Code.exiger(BILAN_DE_LA_FICHE))) return;
    montrerLeBilan(fiches);
    $(CHAMP, form)?.focus(); // le formulaire a pu se redessiner derrière la fenêtre du code
  };
  champ.onclick = () => champ.readOnly && demanderLeCode();
  champ.onkeydown = evenement => {
    const ecrit = evenement.key === "Enter" || evenement.key.length === 1;
    if (!champ.readOnly || !ecrit || evenement.ctrlKey || evenement.metaKey || evenement.altKey) return;
    evenement.preventDefault();
    demanderLeCode();
  };
}

/** Supprimer une fiche emporte son bilan : s'il est écrit, il faut le code. @param {?Fiche} fiche la fiche telle qu'elle est
 *  maintenant @returns {Promise<boolean>} vrai si elle peut partir */
async function peutPartirAvecSonBilan(fiche) {
  return !fiche?.bilan?.trim() || Code.exiger(BILAN_DE_LA_FICHE, { titre: "Supprimer une fiche et son bilan" });
}

export { champDuBilanHtml, bilanImprimeHtml, montrerLeBilan, brancherLeBilan, peutPartirAvecSonBilan };

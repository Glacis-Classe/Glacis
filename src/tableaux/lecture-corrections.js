/* Tableau « Lecture », les corrections de l'enseignant : double-clic sur un mot pour corriger son découpage en syllabes
   (gardé pour tous les textes), liste des mots corrigés, avec retour au découpage automatique.
   Couche : fonctions (tableaux/) ; découpe par lecture/syllabes.js ; reçoit l'objet Lecture (tableaux/lecture.js) en
     premier argument.
   Données : lit et écrit la section « syllabes » des préférences (par Prefs).
   Accroches : aucune.
   Pourquoi ainsi : sorti de lecture.js (fichier sous 400 lignes) ; des fonctions libres qui reçoivent Lecture. */

import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Syllabes } from "../lecture/syllabes.js";
import { poserLesTeintes } from "./lecture-couleurs.js";

/* le message qui refuse un découpage dont les lettres ne font pas le mot */
const COULEURS_DE_CORRECTION = Object.freeze({ refus: "#b0413e" });

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */

/** Une ligne de la liste des mots corrigés, avec son bouton pour revenir au découpage automatique.
 *  @param {[string, string]} correction le mot et sa notation @returns {string} */
function ligneDeCorrectionHtml([mot, valeur]) {
  return (
    `<div><b>${esc(mot)}</b><span>${esc(valeur)}</span>` +
    `<button class="btn mini" data-del="${esc(mot)}" title="Revenir au découpage automatique">${svg("fermer")}</button></div>`
  );
}

/** Ouvre la fenêtre de correction du découpage d'un mot ; la correction sert ensuite dans tous les textes.
 *  @param {Lecture} lecture @param {string} mot */
async function corrigerUnMot(lecture, mot) {
  const motNormal = Syllabes.normal(mot),
    cor = lecture.corrections();
  const auto = Syllabes.versNotation(Syllabes.mot(mot, [], false, {}));
  const actuel = cor[motNormal] ?? auto;
  /** Montre l'analyse en syllabes du mot pour la notation tapée. @param {string} notation @returns {string} */
  const apercu = notation => {
    try {
      const analyse = analyseDeLaNotation(lecture, mot, notation);
      return analyse
        ? lecture.motHtml(mot, analyse, 0)
        : html`<span class="small" style="color:${COULEURS_DE_CORRECTION.refus}">Les lettres ne correspondent pas au mot « ${mot} ».</span>`;
    } catch {
      return "";
    }
  };
  const reponse = await Dialogue.ouvrir(
    `<h3>Découpage de « ${esc(mot)} »</h3>
      <p class="small">Un tiret entre les syllabes écrites, les lettres muettes entre parenthèses. ` +
      `Exemples : <b>to-ma-te</b>, <b>tem(ps)</b>, <b>man-ge(nt)</b>. ` +
      `Le mot sera découpé ainsi dans tous les textes.</p>
      <input type="text" id="lecturePageActuelle" value="${esc(actuel)}" autocomplete="off" spellcheck="false">
      <div class="lectureApercu ${lecture.classes(lecture.reglages())}" id="lectureApercuZone">${apercu(actuel)}</div>
      <div class="boutonsDialogue">${cor[motNormal] != null ? `<button class="btn" id="lectureAuto">Revenir à l'automatique (${esc(auto)})</button>` : ""}<span style="flex:1">` +
      `</span><button class="btn" data-annuler>Annuler</button>` +
      `<button class="btn actionPrincipale" data-ok>Enregistrer</button></div>`,
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<{valeur: string, auto?: undefined} | {auto: true, valeur?: undefined}>} */ fermer
    ) => {
      poserLesTeintes(elementExige("#lectureApercuZone", dialogue), lecture.reglages());
      const i = /** @type {HTMLInputElement} */ ($("#lecturePageActuelle", dialogue));
      setTimeout(() => {
        i.focus();
        i.select();
      }, 30);
      i.oninput = () => {
        const zone = /** @type {HTMLElement} */ ($("#lectureApercuZone", dialogue));
        zone.innerHTML = html`${apercu(i.value)}`;
      };
      i.onkeydown = evenement => {
        if (evenement.key === "Enter") {
          evenement.preventDefault();
          fermer({ valeur: i.value });
        }
      };
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      elementExige("[data-ok]", dialogue).onclick = () => fermer({ valeur: i.value });
      $("#lectureAuto", dialogue)?.addEventListener("click", () => fermer({ auto: true }));
    }
  );
  if (!reponse) return;
  const corrections = { ...(Prefs.lire().syllabes || {}) };
  if (reponse.auto) delete corrections[motNormal];
  else {
    const saisie = reponse.valeur.trim().toLowerCase();
    if (!analyseDeLaNotation(lecture, mot, saisie))
      return toast("Les lettres ne correspondent pas au mot : découpage non enregistré.", "warn");
    if (saisie === auto) delete corrections[motNormal];
    else corrections[motNormal] = saisie;
  }
  Prefs.ecrire({ syllabes: corrections });
  lecture.rafraichir();
  toast(reponse.auto ? `« ${mot} » : découpage automatique.` : `« ${mot} » sera découpé ainsi partout.`);
}

/** Le découpage du mot d'après la notation tapée (« to-ma-te »), ou null si les lettres ne correspondent pas au mot.
 *  @param {Lecture} lecture @param {string} mot @param {string} notation */
function analyseDeLaNotation(lecture, mot, notation) {
  if (Syllabes.normal(notation.replace(/[-/·()\s]/g, "")) !== Syllabes.normal(mot)) return null;
  return Syllabes.mot(mot, [], lecture.reglages().mode === "orales", {
    [Syllabes.normal(mot)]: notation.replace(/\s/g, ""),
  });
}

/** Ouvre la liste des corrections de syllabes déjà notées. @param {Lecture} lecture */
async function listerLesCorrections(lecture) {
  const cor = lecture.corrections(),
    lignesCor = Object.entries(cor).sort((premier, second) => premier[0].localeCompare(second[0], "fr"));
  const correctionsHtml = lignesCor.length
    ? `<div class="lectureCorrection">${lignesCor.map(ligneDeCorrectionHtml).join("")}</div>`
    : `<p>Aucune correction pour l'instant.</p>`;
  await Dialogue.ouvrir(
    `<h3>Mots corrigés</h3>
      <p class="small">Double-cliquez sur un mot du texte pour corriger son découpage. Ces corrections servent dans tous les textes.</p>
      ${correctionsHtml}
      <div class="boutonsDialogue"><button class="btn actionPrincipale" data-annuler>Fermer</button></div>`,
    (
      /** @type {HTMLElement} */ dialogue,
      /** @type {import("../coeur/dialogues.js").FermetureDeDialogue<null>} */ fermer
    ) => {
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      /** @type {NodeListOf<HTMLElement>} */ (dialogue.querySelectorAll("[data-del]")).forEach(
        bouton =>
          (bouton.onclick = () => {
            const corrections = { ...(Prefs.lire().syllabes || {}) };
            delete corrections[/** @type {string} */ (bouton.dataset.del)];
            Prefs.ecrire({ syllabes: corrections });
            /** @type {HTMLElement} */ (bouton.parentNode).remove();
            lecture.rafraichir();
          })
      );
    }
  );
}

export { corrigerUnMot, listerLesCorrections };

/* Tableau « Lecture », la ligne d'options et le dock : « Texte · Syllabaire », syllabes écrites ou orales, couleurs, ponts,
   lettres muettes, police, taille, interligne ; les actions du dock (document, texte, suivi, corrections, fluence).
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau), et le syllabaire ; reçoit l'objet Lecture
     (tableaux/lecture.js) en premier argument, qui lui donne la fluence (lecture.fluence()).
   Données : lit et écrit les réglages du tableau Lecture (prefs.tableau.lecture, par lecture.regler).
   Accroches : aucune ; lecture.js lui passe sa ligne d'options (options) et son dock (actions).
   Pourquoi ainsi : sorti de lecture.js (fichier sous 400 lignes) ; des fonctions libres qui reçoivent Lecture. */

import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Syllabaire } from "./lecture-syllabaire.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ActionDeLecture} ActionDeLecture */

/** Le choix « Texte · Syllabaire », en tête de la ligne d'options. @param {Lecture} lecture @param {HTMLElement} conteneur */
function optionAffichage(lecture, conteneur) {
  const affichage = lecture.enSyllabaire() ? "syllabaire" : "texte";
  const choix = [
    ["texte", "Texte", "Un document ou un texte tapé, syllabes en couleur"],
    [
      "syllabaire",
      "Syllabaire",
      "Un classeur à syllabes : volets qui tournent, hasard, défilé, comptage en une minute",
    ],
  ].map(
    ([cle, nom, titre]) =>
      html`<button class="btn${affichage === cle ? " on" : ""}" data-lecture-affichage="${cle}" title="${titre}">${nom}</button>`
  );
  conteneur.innerHTML = html`<span class="boutonsSegmentes lectureChoixAffichage">${choix}</span>`;
  /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-lecture-affichage]")).forEach(
    bouton =>
      (bouton.onclick = () => {
        if (lecture.fluence().actif) lecture.fluence().basculer();
        lecture.regler(x => (x.affichage = bouton.dataset.lectureAffichage));
        Tableau.rendre();
      })
  );
}

/** Les options de la barre du haut : affichage, mode des syllabes, couleurs, ponts, lettres muettes, police, taille.
 *  @param {Lecture} lecture @param {HTMLElement} conteneur */
function optionsDeLecture(lecture, conteneur) {
  const reglages = lecture.reglages();
  optionAffichage(lecture, conteneur);
  if (lecture.enSyllabaire()) return Syllabaire.options(conteneur);
  const polices = [
    ["script", "script"],
    ["cursive", "cursive"],
    ["capitales", "CAPITALES"],
  ].map(
    ([cle, libelle]) =>
      html`<option value="${cle}"${reglages.police === cle ? html` selected` : ""}>${libelle}</option>`
  );
  /** Le mot « selected » d'une option choisie. @param {boolean} vrai @returns {string} */
  const choisi = vrai => (vrai ? html` selected` : "");
  conteneur.insertAdjacentHTML(
    "beforeend",
    html`<span class="boutonsSegmentes"><button class="btn${reglages.mode === "ecrites" ? " on" : ""}" data-lecture-mode="ecrites"
        title="Syllabes écrites : ta-ble, to-ma-te (le e final forme une syllabe)">Syllabes écrites</button><button class="btn${reglages.mode === "orales" ? " on" : ""}" data-lecture-mode="orales"
        title="Syllabes orales : table, to-mate (comme on les dit)">orales</button></span>
      <label>Couleurs <select id="lectureCouleurs"><option value="2"${choisi(reglages.couleurs === 2)}>rouge, bleu</option><option
        value="3"${choisi(reglages.couleurs === 3)}>rouge, bleu, vert</option><option value="0"${choisi(!reglages.couleurs)}>sans couleur</option></select></label>
      <label class="caseACocher"><input type="checkbox" id="lecturePonts"${reglages.ponts ? html` checked` : ""}> ponts</label>
      <label class="caseACocher" title="Lettres qu'on ne prononce pas : grises"><input type="checkbox" id="lectureMuettes"${reglages.muettes ? html` checked` : ""}> lettres muettes</label>
      <label class="caseACocher" title="Le e final de « table », « tomate » : gris aussi"><input type="checkbox" id="lectureEFinal"${reglages.eFinal ? html` checked` : ""}> e final gris</label>
      <label>Police <select id="lecturePolice">${polices}</select></label>
      <label>Taille <input type="range" id="lectureTaille" min="1.4" max="7" step="0.1" value="${reglages.taille}"></label>
      <label>Interligne <input type="range" id="lectureInterligne" min="1.5" max="3.4" step="0.1" value="${reglages.interligne}"></label>`
  );
  /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-lecture-mode]")).forEach(
    bouton =>
      (bouton.onclick = () => {
        lecture.regler(x => (x.mode = /** @type {"ecrites" | "orales"} */ (bouton.dataset.lectureMode)));
        optionsDeLecture(lecture, conteneur);
        Tableau.outils();
        lecture.rafraichir();
      })
  );
  /** Le champ qui a reçu l'évènement. @param {Event} evenement @returns {HTMLInputElement} */
  const champDe = evenement => /** @type {HTMLInputElement} */ (evenement.target);
  elementExige("#lectureCouleurs", conteneur).onchange = evenement => {
    lecture.regler(x => (x.couleurs = +champDe(evenement).value));
    lecture.rafraichir();
  };
  /** Branche une case à cocher d'option. @param {string} id @param {"ponts" | "muettes" | "eFinal"} cle */
  const caseOption = (id, cle) => {
    const champ = /** @type {HTMLElement} */ ($(id, conteneur));
    champ.onchange = evenement => {
      lecture.regler(x => (x[cle] = champDe(evenement).checked));
      lecture.majClasses();
    };
  };
  caseOption("#lecturePonts", "ponts");
  caseOption("#lectureMuettes", "muettes");
  caseOption("#lectureEFinal", "eFinal");
  elementExige("#lecturePolice", conteneur).onchange = evenement => {
    lecture.regler(x => (x.police = champDe(evenement).value));
    lecture.majClasses();
  };
  elementExige("#lectureTaille", conteneur).oninput = evenement =>
    $("#surfaceDuTableau .lectureFeuille")?.style.setProperty("--lt", champDe(evenement).value + "rem");
  elementExige("#lectureTaille", conteneur).onchange = evenement =>
    lecture.regler(x => (x.taille = +champDe(evenement).value));
  elementExige("#lectureInterligne", conteneur).oninput = evenement =>
    $("#surfaceDuTableau .lectureFeuille")?.style.setProperty("--li", champDe(evenement).value);
  elementExige("#lectureInterligne", conteneur).onchange = evenement =>
    lecture.regler(x => (x.interligne = +champDe(evenement).value));
}

/** Les actions proposées dans le dock de lecture. @param {Lecture} lecture @returns {ActionDeLecture[]} */
function actionsDeLecture(lecture) {
  if (lecture.enSyllabaire()) return Syllabaire.actions();
  const reglages = lecture.reglages();
  /** Une action du dock. @param {string} id @param {string} contenuHtml @param {string} title @param {() => void} modifier
   *  @param {boolean} [actif] @returns {ActionDeLecture} */
  const fabrique = (id, contenuHtml, title, modifier, actif) => ({
    id,
    contenuHtml,
    title,
    faire: modifier,
    on: actif,
  });
  const libelleDuSuivi = lecture.suivi ? "■ Arrêter le suivi" : "👉 Suivre mot à mot";
  return lecture
    .fluence()
    .actionsLecture([
      fabrique(
        "acLOuv",
        svg("dossier", "iconeSvg iconeDansTexte") + "Document…",
        "Ouvrir un document Word, LibreOffice, PDF ou texte (dossier « documents »)",
        () => lecture.choisir()
      ),
      fabrique("acLTxt", svg("crayonEdit", "iconeSvg iconeDansTexte") + "Texte…", "Taper ou coller un texte", () =>
        lecture.saisir()
      ),
      ...(reglages.source
        ? [
            fabrique(
              "acLSui",
              libelleDuSuivi,
              "Un surligneur avance mot à mot : → ou espace, ← pour revenir (ou clic sur un mot)",
              () => lecture.basculerSuivi(),
              lecture.suivi
            ),
          ]
        : []),
      fabrique(
        "acLCor",
        svg("crayonEdit", "iconeSvg iconeDansTexte") + "Corrections",
        "Mots dont vous avez corrigé le découpage (double-clic sur un mot pour le corriger)",
        () => lecture.listeCorrections()
      ),
    ]);
}

export { optionsDeLecture, actionsDeLecture };

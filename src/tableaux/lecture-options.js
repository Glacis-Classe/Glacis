/* Tableau « Lecture », la ligne d'options et le dock : « Texte · Document · Syllabaire », syllabes écrites ou orales, couleurs, ponts,
   lettres muettes, police, taille, interligne ; les actions du dock (document, texte, suivi, corrections, fluence).
   Couche : fonctions (tableaux/) ; emploie le tableau (Tableau), et le syllabaire ; reçoit l'objet Lecture
     (tableaux/lecture.js) en premier argument, qui lui donne la fluence (lecture.fluence()).
   Données : lit et écrit les réglages du tableau Lecture (prefs.tableau.lecture, par lecture.regler).
   Accroches : aucune ; lecture.js lui passe sa ligne d'options (options) et son dock (actions).
   Pourquoi ainsi : sorti de lecture.js (fichier sous 400 lignes) ; des fonctions libres qui reçoivent Lecture. */

import { svg } from "../coeur/icones.js";
import { $, elementExige, html } from "../coeur/page.js";
import { choisirLesTeintes, choixDesCouleurs } from "./lecture-couleurs.js";
import { brancherLesOptionsDuDocument, optionsDuDocumentHtml } from "./lecture-document-options.js";
import { actionsDuDocument } from "./lecture-document.js";
import { Syllabaire } from "./lecture-syllabaire.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ActionDeLecture} ActionDeLecture */
/** @typedef {import("./lecture.js").ReglagesDeLecture} ReglagesDeLecture */

/** Le choix « Texte · Document · Syllabaire », en tête de la ligne d'options. @param {Lecture} lecture @param {HTMLElement} conteneur */
function optionAffichage(lecture, conteneur) {
  const affichage = lecture.reglages().affichage ?? "texte";
  const choix = [
    ["texte", "Texte", "Le texte d'un document, ou un texte tapé, syllabes en couleur"],
    [
      "document",
      "Document",
      "Le document lui-même (PDF, Word, LibreOffice), avec sa mise en page et ses images, syllabes en couleur",
    ],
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
        if (lecture.suivi) lecture.retablir({ suivi: false });
        lecture.regler(x => (x.affichage = bouton.dataset.lectureAffichage));
        Tableau.rendre();
      })
  );
}

/** Le mot « selected » d'une option choisie. @param {boolean} vrai @returns {string} */
const choisi = vrai => (vrai ? html` selected` : "");

/** Une case à cocher de la ligne d'options. @param {string} id @param {string} libelle @param {string} titre
 *  @param {boolean} cochee @returns {string} */
const caseHtml = (id, libelle, titre, cochee) =>
  html`<label class="caseACocher" title="${titre}"><input type="checkbox" id="${id}"${cochee ? html` checked` : ""}> ${libelle}</label>`;

const TITRE_DES_BLOCS =
  "« feuille », « lu-nette », « po-li-tesse » : la fin du mot d'un seul tenant, et le e final jamais gris";

/** Les options communes à un texte et à un document : le découpage des mots, les lettres muettes.
 *  @param {ReglagesDeLecture} reglages */
function optionsDesSyllabesHtml({ mode, blocs, muettes, eFinal }) {
  const decoupage = html`<span class="boutonsSegmentes"><button class="btn${mode === "ecrites" ? " on" : ""}" data-lecture-mode="ecrites"
        title="Syllabes écrites : ta-ble, to-ma-te (le e final forme une syllabe)">Syllabes écrites</button><button class="btn${mode === "orales" ? " on" : ""}" data-lecture-mode="orales"
        title="Syllabes orales : table, to-mate (comme on les dit)">orales</button></span>`;
  const lettres = html`${caseHtml("lectureMuettes", "lettres muettes", "Lettres qu'on ne prononce pas : grises", muettes)}
      ${caseHtml("lectureEFinal", "e final gris", "Le e final de « table », « tomate » : gris aussi", eFinal)}
      ${mode === "ecrites" && caseHtml("lectureBlocs", "blocs Lecture Piano", TITRE_DES_BLOCS, Boolean(blocs))}`;
  return { decoupage, lettres };
}

/** Les options d'un texte : découpage, couleurs, ponts, police, taille, interligne. @param {ReglagesDeLecture} reglages */
function optionsDuTexteHtml(reglages) {
  const { decoupage, lettres } = optionsDesSyllabesHtml(reglages),
    couleurs = choixDesCouleurs(reglages).map(
      ([combien, nom]) => html`<option value="${combien}"${choisi(reglages.couleurs === combien)}>${nom}</option>`
    );
  const polices = [
    ["script", "script"],
    ["cursive", "cursive"],
    ["capitales", "CAPITALES"],
  ].map(([cle, libelle]) => html`<option value="${cle}"${choisi(reglages.police === cle)}>${libelle}</option>`);
  return html`${decoupage}
      <label>Couleurs <select id="lectureCouleurs">${couleurs}</select></label>
      <button class="btn" id="lectureTeintes" title="Choisir les couleurs des syllabes et des lettres muettes" aria-label="Choisir les couleurs">${svg("palette")}</button>
      ${caseHtml("lecturePonts", "ponts", "Un pont sous chaque syllabe", reglages.ponts)}
      ${lettres}
      <label>Police <select id="lecturePolice">${polices}</select></label>
      <label>Taille <input type="range" id="lectureTaille" min="1.4" max="7" step="0.1" value="${reglages.taille}"></label>
      <label>Interligne <input type="range" id="lectureInterligne" min="1.5" max="3.4" step="0.1" value="${reglages.interligne}"></label>`;
}

/** Les options de la barre du haut : affichage, mode des syllabes, couleurs, ponts, lettres muettes, police, taille.
 *  @param {Lecture} lecture @param {HTMLElement} conteneur */
function optionsDeLecture(lecture, conteneur) {
  const reglages = lecture.reglages();
  optionAffichage(lecture, conteneur);
  if (lecture.enSyllabaire()) return Syllabaire.options(conteneur);
  conteneur.insertAdjacentHTML(
    "beforeend",
    html`${lecture.enDocument() ? optionsDuDocumentHtml(lecture, optionsDesSyllabesHtml(reglages)) : optionsDuTexteHtml(reglages)}`
  );
  brancherLesSyllabes(lecture, conteneur);
  if (lecture.enDocument()) brancherLesOptionsDuDocument(lecture, conteneur);
  else brancherLeTexte(lecture, conteneur);
}

/** Le champ qui a reçu l'évènement. @param {Event} evenement @returns {HTMLInputElement} */
const champDe = evenement => /** @type {HTMLInputElement} */ (evenement.target);

/** Branche les options communes à un texte et à un document. @param {Lecture} lecture @param {HTMLElement} conteneur */
function brancherLesSyllabes(lecture, conteneur) {
  /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll("[data-lecture-mode]")).forEach(
    bouton =>
      (bouton.onclick = () => {
        lecture.regler(x => (x.mode = /** @type {"ecrites" | "orales"} */ (bouton.dataset.lectureMode)));
        optionsDeLecture(lecture, conteneur);
        Tableau.outils();
        lecture.rafraichir();
      })
  );
  /** Branche une case à cocher d'option. @param {string} id @param {"ponts" | "muettes" | "eFinal"} cle */
  const caseOption = (id, cle) => {
    const champ = $(id, conteneur);
    if (!champ) return;
    champ.onchange = evenement => {
      lecture.regler(x => (x[cle] = champDe(evenement).checked));
      lecture.majClasses();
    };
  };
  caseOption("#lecturePonts", "ponts");
  const caseDesBlocs = $("#lectureBlocs", conteneur);
  if (caseDesBlocs)
    caseDesBlocs.onchange = evenement => {
      const blocs = champDe(evenement).checked;
      lecture.regler(x => {
        x.blocs = blocs;
        if (blocs) x.eFinal = false; // la méthode ne grise jamais le e final
      });
      optionsDeLecture(lecture, conteneur);
      Tableau.outils();
      lecture.rafraichir();
    };
  caseOption("#lectureMuettes", "muettes");
  caseOption("#lectureEFinal", "eFinal");
}

/** Branche les couleurs, la police, la taille et l'interligne d'un texte.
 *  @param {Lecture} lecture @param {HTMLElement} conteneur */
function brancherLeTexte(lecture, conteneur) {
  elementExige("#lectureCouleurs", conteneur).onchange = evenement => {
    lecture.regler(x => {
      const combien = Number(champDe(evenement).value);
      if (!combien && x.couleurs) x.alternance = x.couleurs; // la vue « Document » le retrouve après « sans couleur »
      x.couleurs = combien;
    });
    lecture.rafraichir();
  };
  elementExige("#lectureTeintes", conteneur).onclick = () => choisirLesTeintes(lecture);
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
  if (lecture.enDocument()) return actionsDuDocument(lecture);
  const reglages = lecture.reglages();
  /** Une action du dock. @param {string} id @param {string} contenu @param {string} title @param {() => void} modifier
   *  @param {boolean} [actif] @returns {ActionDeLecture} */
  const fabrique = (id, contenu, title, modifier, actif) => ({
    id,
    contenu,
    title,
    faire: modifier,
    on: actif,
  });
  const libelleDuSuivi = html`${svg(lecture.suivi ? "stop" : "main", "iconeSvg iconeDansTexte")}${lecture.suivi ? "Arrêter le suivi" : "Suivre mot à mot"}`;
  return lecture
    .fluence()
    .actionsLecture([
      fabrique(
        "acLOuv",
        html`${svg("dossier", "iconeSvg iconeDansTexte")}Document…`,
        "Ouvrir un document Word, LibreOffice, PDF ou texte (dossier « documents »)",
        () => lecture.choisir()
      ),
      fabrique("acLTxt", html`${svg("crayonEdit", "iconeSvg iconeDansTexte")}Texte…`, "Taper ou coller un texte", () =>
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
        html`${svg("crayonEdit", "iconeSvg iconeDansTexte")}Corrections`,
        "Mots dont vous avez corrigé le découpage (double-clic sur un mot pour le corriger)",
        () => lecture.listeCorrections()
      ),
    ]);
}

export { optionsDeLecture, actionsDeLecture };

/* =====================================================================
   VERSION EN LIGNE : LES FONCTIONS GRISÉES ET LEURS APERÇUS
   La version en ligne (python3 build/construire.py --en-ligne) est une classe de démonstration ouverte sur le site, qui
   sert aussi de version d'essai. Elle n'ouvre aucun fichier de l'ordinateur et ne connaît aucun prénom de la classe.
   Les fonctions qui ont besoin du dossier de la classe y sont grisées : un clic montre, à la place, un aperçu (une phrase
   et les captures du mode d'emploi) et le lien vers la version installée.

   · EnLigne.reservee(cle) : au début de chaque fonction réservée à la version installée. Dans la version en ligne, montre
     l'aperçu de cette fonction et rend vrai (la fonction s'arrête là) ; partout ailleurs, rend faux sans rien faire.
   · EnLigne.montrer(cle)  : montre l'aperçu d'une fonction (fenêtre de dialogue).
   Garde-fou commun : dans la version en ligne, un clic sur un champ « choisir un fichier » ou un fichier lâché sur la page
   montre l'aperçu « fichier » au lieu d'ouvrir le fichier, même pour une fonction qui n'appelle pas reservee.
   =====================================================================
   Couche : socle (coeur/). Emploie le socle (EN_LIGNE, Dialogue) ; employé par chaque fonction grisée (une ligne au début
     de la fonction qui s'ouvre).
   Données : aucune ; les captures sont des fichiers à côté de la page (apercus/<scène>.jpg), copiés par la construction
     depuis le mode d'emploi (build/construire.py, construire_en_ligne).
   Accroches : aucune.
   Pourquoi ainsi : chaque fonction garde la main chez elle (« chacun chez soi ») : elle demande elle-même si elle est
     réservée, plutôt qu'un module qui intercepterait les clics des autres. Le grisé se fait en CSS (coeur/en-ligne.css),
     sous la classe « enLigne » de la page. */
import { EN_LIGNE } from "./edition.js";
import { $, esc } from "./page.js";
import { Dialogue } from "./dialogues.js";

/** La page qui présente la version installée de Glacis et son téléchargement. */
const ADRESSE_VERSION_INSTALLEE = "https://glacis-classe.fr/";
/* le lien vers la page qui présente la version installée */
const DECOUVRIR_LA_VERSION_INSTALLEE = `<a class="btn" href="${ADRESSE_VERSION_INSTALLEE}" target="_blank" rel="noopener">Découvrir la version installée</a>`;

/** Ce que montre chaque fonction grisée : un titre, ce qu'elle fait dans la version installée, et les scènes du mode
   d'emploi (docs/manuel/scenes.json) dont la capture l'illustre. Une scène sans capture est simplement omise.
   @typedef {{titre: string, texte: string, scenes: string[]}} Apercu */
/** @type {Record<string, Apercu>} */
const APERCUS = {
  documents: {
    titre: "Documents de la classe",
    texte:
      "Vos PDF, fichiers Word et images sont rangés dans le dossier de la classe. Un clic les ouvre en fenêtre au tableau ; on peut aussi les lier à une activité de la journée.",
    scenes: ["documents"],
  },
  sites: {
    titre: "Mes sites",
    texte:
      "Vous enregistrez vos propres sites (ENT, manuels numériques…) et vous les ouvrez d'un clic, la page de Glacis restant derrière.",
    scenes: ["sites"],
  },
  atelier: {
    titre: "Atelier",
    texte:
      "L'Atelier fabrique vos fiches d'exercices, de la GS au CM2, à partir d'une banque de modèles. Les fiches sont enregistrées dans le dossier de la classe et s'impriment.",
    scenes: ["atelier"],
  },
  resultats: {
    titre: "Résultats",
    texte:
      "Vous saisissez les évaluations ; Glacis propose les appréciations et dresse le bilan de chaque élève, avec import et export Excel. " +
      "Les résultats restent dans le dossier de la classe, protégés par le code.",
    scenes: ["resultats"],
  },
  reglages: {
    titre: "Réglages de la classe",
    texte:
      "Le dossier et les sauvegardes, la classe, les sites, la notice du remplaçant, le code de protection et les mises à jour se règlent dans la version installée. Ici, seule l'apparence se règle.",
    scenes: ["reglages"],
  },
  "cahier-journal": {
    titre: "Cahier journal Word",
    texte:
      "Vous importez le cahier journal écrit dans Word ou OnlyOffice : Glacis en tire la journée, activité par activité.",
    scenes: ["preparer-journee"],
  },
  fichier: {
    titre: "Ouvrir un fichier",
    texte:
      "La version en ligne n'ouvre aucun fichier de votre ordinateur et n'enregistre rien. Dans la version installée, vos fichiers sont rangés dans le dossier de la classe.",
    scenes: ["documents"],
  },
};

/** Les fonctions grisées de la version en ligne. */
const EnLigne = {
  /** Dit si une fonction est réservée à la version installée ; dans la version en ligne, montre son aperçu.
   *  @param {string} cle la fonction (une clé de APERCUS)
   *  @returns {boolean} vrai si la fonction doit s'arrêter là */
  reservee(cle) {
    if (!EN_LIGNE) return false;
    this.montrer(cle);
    return true;
  },
  /** Montre l'aperçu d'une fonction : ce qu'elle fait, ses captures, le lien vers la version installée.
   *  @param {string} cle une clé de APERCUS (« fichier » si elle est inconnue) */
  montrer(cle) {
    const apercu = APERCUS[cle] || APERCUS.fichier;
    Dialogue.ouvrir(htmlApercu(apercu), (/** @type {HTMLElement} */ dialogue, /** @type {Function} */ fermer) => {
      const boutonFermer = /** @type {HTMLElement} */ ($("[data-fermer]", dialogue)); // écrit par htmlApercu
      boutonFermer.onclick = () => fermer(null);
      brancherCaptures(dialogue);
      setTimeout(() => boutonFermer.focus(), 30);
    });
  },
};

/** Le contenu de la fenêtre d'aperçu : étiquette, titre, texte, captures (la première affichée), boutons.
 *  @param {Apercu} apercu @returns {string} */
function htmlApercu(apercu) {
  const captures = apercu.scenes
    .map(
      (scene, i) =>
        `<img class="enLigneCapture${i ? " hidden" : ""}" src="apercus/${esc(scene)}.jpg" alt="Capture d'écran : ${esc(apercu.titre)}" data-rang="${i}">`
    )
    .join("");
  const vignettes =
    apercu.scenes.length > 1
      ? `<div class="enLigneVignettes">${apercu.scenes.map((scene, i) => `<button type="button" class="btn mini" data-voir="${i}" aria-label="Capture ${i + 1}">${i + 1}</button>`).join("")}</div>`
      : "";
  return `<div class="enLigneApercu">
    <p class="enLigneEtiquette">Dans la version installée</p>
    <h3>${esc(apercu.titre)}</h3>
    <p>${esc(apercu.texte)}</p>
    ${captures ? `<div class="enLigneCaptures">${captures}</div>${vignettes}` : ""}
    <div class="enLigneBoutons">${DECOUVRIR_LA_VERSION_INSTALLEE}<button type="button" class="btn" data-fermer>Fermer</button></div>
  </div>`;
}

/** Les captures : une absente (non copiée par la construction) disparaît ; les numéros passent d'une capture à l'autre.
 *  @param {HTMLElement} dialogue */
function brancherCaptures(dialogue) {
  const captures = [...dialogue.querySelectorAll(".enLigneCapture")];
  for (const capture of captures)
    capture.addEventListener("error", () => {
      capture.remove();
      if (!dialogue.querySelector(".enLigneCapture")) {
        dialogue.querySelector(".enLigneCaptures")?.remove();
        dialogue.querySelector(".enLigneVignettes")?.remove();
      }
    });
  dialogue.querySelectorAll("[data-voir]").forEach((/** @type {HTMLElement} */ bouton) => {
    bouton.onclick = () =>
      captures.forEach(capture => capture.classList.toggle("hidden", capture.dataset.rang !== bouton.dataset.voir));
  });
}

/** Garde-fou de la version en ligne : aucun fichier de l'ordinateur n'entre dans la page, ni par un champ « choisir un
   fichier » ni par un glisser-déposer. Écouté à la capture (avant les modules), pour toute la page. */
function garderLesFichiersDehors() {
  document.addEventListener(
    "click",
    evenement => {
      if (!(/** @type {Element} */ (evenement.target).closest?.('input[type="file"]'))) return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      EnLigne.montrer("fichier");
    },
    true
  );
  /* sans preventDefault au survol, le navigateur ouvrirait lui-même le fichier lâché à la place de la page */
  const apporteDesFichiers = (/** @type {DragEvent} */ evenement) =>
    [...(evenement.dataTransfer?.types || [])].includes("Files");
  document.addEventListener(
    "dragover",
    evenement => {
      if (apporteDesFichiers(evenement)) evenement.preventDefault();
    },
    true
  );
  document.addEventListener(
    "drop",
    evenement => {
      if (!apporteDesFichiers(evenement)) return;
      evenement.preventDefault();
      evenement.stopImmediatePropagation();
      EnLigne.montrer("fichier");
    },
    true
  );
}

if (EN_LIGNE) {
  document.documentElement.classList.add("enLigne");
  garderLesFichiersDehors();
}

export { EnLigne };

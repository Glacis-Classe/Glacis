/* Tableau « Lecture », vue « Document » : la ligne d'options : toute la fiche ou le texte choisi, ce que l'on pose, les
   couleurs, l'impression en couleur ou en noir et blanc, la taille.
   Couche : fonctions (tableaux/) ; reçoit l'objet Lecture (tableaux/lecture.js) en premier argument.
   Données : lit et écrit les réglages du tableau Lecture (prefs.tableau.lecture, par lecture.regler).
   Accroches : aucune ; employé par lecture-options.js.
   Pourquoi ainsi : « Je pose » dit d'un seul coup ce que la fiche reçoit. Dans la vue « Texte », deux réglages le disent
     (« sans couleur » et la case « ponts ») : ce sont les mêmes, et passer d'une vue à l'autre ne change rien. */
import { svg } from "../coeur/icones.js";
import { elementExige, html } from "../coeur/page.js";
import { choisirLesTeintes, choixDesTeintes, combienDeTeintes } from "./lecture-couleurs.js";
import {
  choisirLeGeste,
  choisirLEtendue,
  enChoix,
  gesteDuChoix,
  poseEnCours,
  reglerLaPose,
} from "./lecture-document-choix.js";
import { prevenirPourLesPonts } from "./lecture-document-enregistrer.js";
import { agrandirLeDocument, optionDeZoomHtml, recolorierEnDouceur } from "./lecture-document.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./lecture.js").MembresDeLecture} Lecture */
/** @typedef {import("./lecture.js").ReglagesDeLecture} ReglagesDeLecture */
/** @typedef {import("../lecture/mots-choisis.js").NomDePose} NomDePose */

/** Un choix entre des boutons collés. @param {string} libelle @param {(valeur: string) => MorceauHtml} attribut celui qui
 *  porte la valeur d'un bouton @param {string} choisi @param {Array<[string, string, string]>} boutons leur valeur, leur nom, ce qu'ils font */
function boutonsAuChoixHtml(libelle, attribut, choisi, boutons) {
  const boutonsHtml = boutons.map(
    ([valeur, nom, titre]) =>
      html`<button class="btn${valeur === choisi ? " on" : ""}" ${attribut(valeur)} aria-pressed="${valeur === choisi}" title="${titre}">${nom}</button>`
  );
  return html`<span class="numerationGroupeReglage" role="group" aria-label="${libelle}"><span class="libelleReglage">${libelle}</span><span
    class="boutonsSegmentes">${boutonsHtml}</span></span>`;
}

/** Une liste de choix. @param {string} id @param {string} libelle @param {string | number} choisi
 *  @param {Array<[string | number, string]>} choix @param {boolean} [inactive] */
const listeHtml = (id, libelle, choisi, choix, inactive = false) =>
  html`<label>${libelle} <select id="${id}"${inactive && html` disabled`}>${choix.map(
    ([valeur, nom]) => html`<option value="${valeur}"${valeur === choisi && html` selected`}>${nom}</option>`
  )}</select></label>`;

/** Ce que l'on peut poser. En noir et blanc, une syllabe n'a pas de couleur mais un trait. @param {boolean} enNoir
 *  @returns {Array<[NomDePose, string]>} */
const choixDesPoses = enNoir => [
  ["deux", enNoir ? "lettres et ponts" : "couleurs et ponts"],
  ["couleurs", enNoir ? "lettres" : "couleurs"],
  ["ponts", "ponts"],
  ["muettes", "muettes seules"],
];

/** Les options d'un document. @param {Lecture} lecture @param {{decoupage: MorceauHtml, lettres: MorceauHtml}} communes
 *  celles que la vue « Texte » a aussi @returns {MorceauHtml} */
function optionsDuDocumentHtml(lecture, { decoupage, lettres }) {
  const reglages = lecture.reglages(),
    enNoir = reglages.impression === "noir",
    auChoix = enChoix();
  return html`${boutonsAuChoixHtml(
    "Colorier",
    valeur => html`data-lecture-etendue="${valeur}"`,
    auChoix ? "choix" : "tout",
    [
      ["tout", "Tout", "Toute la fiche est préparée"],
      ["choix", "Ce que je choisis", "La fiche garde son aspect : seul le texte que vous touchez est préparé"],
    ]
  )}
    ${
      auChoix &&
      boutonsAuChoixHtml("Avec", valeur => html`data-lecture-geste="${valeur}"`, gesteDuChoix(), [
        ["mots", "Mot à mot", "Toucher un mot, ou glisser sur plusieurs"],
        ["rectangle", "Un rectangle", "Tracer un rectangle autour du texte"],
      ])
    }
    ${listeHtml("lecturePose", "Je pose", poseEnCours(reglages), choixDesPoses(enNoir))}
    <span class="numerationGroupeReglage">${listeHtml("lectureCouleurs", enNoir ? "Lettres" : "Couleurs", combienDeTeintes(reglages), choixDesTeintes(reglages), !auChoix && !reglages.couleurs)}
    ${!enNoir && html`<button class="btn" id="lectureTeintes" title="Choisir les couleurs des syllabes et des lettres muettes" aria-label="Choisir les couleurs">${svg("palette")}</button>`}</span>
    ${boutonsAuChoixHtml(
      "Imprimer en",
      valeur => html`data-lecture-impression="${valeur}"`,
      enNoir ? "noir" : "couleur",
      [
        ["couleur", "Couleur", "Les syllabes en couleur"],
        [
          "noir",
          "Noir et blanc",
          "Des lettres noires, grasses, creuses ou sur un fond gris, qui restent lisibles sans couleur",
        ],
      ]
    )}
    ${decoupage} ${lettres} ${optionDeZoomHtml(lecture)}`;
}

/** Branche les options d'un document. @param {Lecture} lecture @param {HTMLElement} conteneur */
function brancherLesOptionsDuDocument(lecture, conteneur) {
  /** Montre un changement : la ligne d'options, les actions, la fiche. */
  const montrer = () => {
    lecture.options(conteneur);
    Tableau.outils();
    recolorierEnDouceur(lecture);
  };
  /** Branche des boutons collés. @param {string} cle @param {(valeur: string) => void} faire */
  const auClic = (cle, faire) => {
    for (const bouton of /** @type {NodeListOf<HTMLElement>} */ (conteneur.querySelectorAll(`[data-${cle}]`)))
      bouton.onclick = () => {
        faire(String(bouton.getAttribute(`data-${cle}`)));
        montrer();
      };
  };
  /** Branche une liste. @param {string} id @param {(valeur: string) => void} faire */
  const auChangement = (id, faire) => {
    const liste = /** @type {HTMLSelectElement} */ (elementExige(id, conteneur));
    liste.onchange = () => {
      faire(liste.value);
      montrer();
    };
  };
  auClic("lecture-etendue", etendue => {
    choisirLEtendue(etendue === "choix" ? etendue : "tout");
    if (etendue === "choix") {
      Tableau.retablir({ dessin: false, outil: "main" }); // le calque de dessin est au-dessus de la fiche
      Tableau.majCurseur();
    }
  });
  auClic("lecture-geste", geste => choisirLeGeste(geste === "rectangle" ? geste : "mots"));
  auClic("lecture-impression", impression =>
    lecture.regler(x => (x.impression = impression === "noir" ? impression : "couleur"))
  );
  auChangement("#lecturePose", pose => {
    lecture.regler(x => reglerLaPose(x, /** @type {NomDePose} */ (pose)));
    prevenirPourLesPonts(lecture);
  });
  auChangement("#lectureCouleurs", combien =>
    lecture.regler(x => {
      if (x.couleurs) x.couleurs = Number(combien);
      else x.alternance = Number(combien);
    })
  );
  const palette = /** @type {HTMLElement | null} */ (conteneur.querySelector("#lectureTeintes"));
  if (palette) palette.onclick = () => choisirLesTeintes(lecture);
  const taille = /** @type {HTMLInputElement} */ (elementExige("#lectureZoom", conteneur));
  taille.oninput = () => agrandirLeDocument(lecture, Number(taille.value));
}

export { optionsDuDocumentHtml, brancherLesOptionsDuDocument };

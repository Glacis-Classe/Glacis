/* Géométrie, figures aux mesures : la fenêtre « Figures » (une figure aux mesures précises, dialogue avec aperçu),
   posée au milieu de la vue et sélectionnée, et les calculs de ses sommets et de ses mesures écrites.
   Couche : fonctions (tableaux/).
   Données : lit les réglages de la Géométrie ; la figure créée est écrite par Geometrie.changer.
   Accroches : aucune.
   Pourquoi ainsi : sorti de geometrie.js pour tenir le plafond de taille de ce fichier ; une figure aux mesures
     est un tout (dialogue, aperçu, calcul). Membres ajoutés à Geometrie par declarerPartie, comme les autres objets
     écrits en plusieurs fichiers. */
import { Dialogue } from "../coeur/dialogues.js";
import { $, elementExige, html } from "../coeur/page.js";
import { Geometrie } from "./geometrie.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./geometrie.js").Figure} Figure */
/** @typedef {import("./geometrie.js").MesureEcrite} MesureEcrite */
/** @typedef {import("./geometrie.js").GeometrieComplete} GeometrieComplete */
/** Ce que l'enseignant choisit dans la fenêtre : le type, les trois mesures (cm), la couleur, le remplissage et les
 *  mesures affichées. @typedef {{type: string, mesure1: number, mesure2: number, mesure3: number, couleur: string, plein: boolean,
 *    mesures: boolean}} ValeursDeFigure */
/** Les membres que ce module ajoute à la Géométrie : la fenêtre des figures aux mesures précises et ses calculs.
 *  @typedef {{genererFigure: () => Promise<void>, htmlFigure: () => string,
 *    brancherFigure: (dialogue: HTMLElement, fermer: (reponse: Figure|null) => void) => void,
 *    valeursFigure: (dialogue: HTMLElement) => ValeursDeFigure, apercuFigure: (dialogue: HTMLElement) => void,
 *    figureMesuree: (valeur: ValeursDeFigure) => Figure|null}} MembresDesFigures */

const tableau = Tableau;

/* les mesures proposées à l'ouverture du formulaire « figure aux mesures », en cm */
const MESURES_DE_DEPART = [4, 3, 5];
/* les champs de mesure de chaque type de figure (le point n'en a pas) */
const CHAMPS_DES_FIGURES = /** @type {Map<string, string[]>} */ (
  new Map([
    ["point", []],
    ["cercle", ["Rayon"]],
    ["carre", ["Côté"]],
    ["rectangle", ["Longueur", "Largeur"]],
    ["triangleCotes", ["Côté AB", "Côté AC", "Côté BC"]],
    ["triangle", ["Base", "Hauteur"]],
    ["triangleIso", ["Base", "Hauteur"]],
  ])
);
/* les noms des champs de mesure d'un type de figure */
/** @param {string} type @returns {string[]} */
const champsDeLaFigure = type => CHAMPS_DES_FIGURES.get(type) ?? ["Distance des repères"];
/* pourquoi la figure demandée ne peut pas se dessiner */
/** @param {string} type @returns {string} */
const erreurDeFigure = type =>
  type === "triangleCotes"
    ? "Ces trois longueurs ne forment pas un triangle."
    : "Choisissez des mesures de 0,1 à 10 cm (rayon : 5 cm au maximum).";
/* la hauteur du dessin (1 cm = 50 unités) : le côté d'un carré, la largeur d'un rectangle, sinon 0 */
/** @param {string} type @param {number} cote1 @param {number} cote2 @returns {number} */
function hauteurDeDepart(type, cote1, cote2) {
  if (type === "carre") return cote1 * 50;
  if (type === "rectangle") return cote2 * 50;
  return 0;
}
/* une longueur écrite en centimètres (« 4,5 cm ») */
/** @param {number} n @returns {string} */
const formatCm = n => Number(n.toFixed(2)).toLocaleString("fr-FR") + " cm";
/* trois longueurs forment un triangle si aucune n'atteint la somme des deux autres */
/** @param {number} cote1 @param {number} cote2 @param {number} cote3 @returns {boolean} */
const trianglePossible = (cote1, cote2, cote3) =>
  !(cote1 + cote2 <= cote3 || cote1 + cote3 <= cote2 || cote2 + cote3 <= cote1);
/* les sommets d'un triangle (1 cm = 50 unités) : par ses trois côtés (le troisième sommet par la loi des cosinus),
   rectangle (base, hauteur) ou isocèle (sommet au milieu de la base) ; rien pour une autre figure */
/** @param {string} type @param {number} cote1 @param {number} cote2 @param {number} cote3 @returns {number[][]|null} */
function sommetsDuTriangle(type, cote1, cote2, cote3) {
  if (type === "triangleCotes") {
    const x = (cote1 * cote1 + cote2 * cote2 - cote3 * cote3) / (2 * cote1),
      y = Math.sqrt(Math.max(0, cote2 * cote2 - x * x));
    return [
      [0, 0],
      [cote1 * 50, 0],
      [x * 50, y * 50],
    ];
  }
  if (type === "triangle" || type === "triangleIso")
    return [
      [0, 0],
      [cote1 * 50, 0],
      [type === "triangle" ? 0 : cote1 * 25, cote2 * 50],
    ];
  return null;
}
/* les mesures écrites : le 1er côté (ou le rayon), puis le 2e (« h = » pour l'isocèle), ou les deux autres côtés du
   triangle donné par ses côtés */
/** @param {Figure} figure @param {string} type @param {number} cote1 @param {number} cote2 @param {number} cote3
 *  @returns {MesureEcrite[]} */
function mesuresDesCotes(figure, type, cote1, cote2, cote3) {
  const sommets = /** @type {number[][]} */ (figure.sommets);
  /** @type {MesureEcrite[]} */
  const mesures = [{ x: cote1 * 25, y: -12, texte: type === "cercle" ? "r = " + formatCm(cote1) : formatCm(cote1) }];
  if (type === "rectangle" || type === "triangle" || type === "triangleIso")
    mesures.push({ x: -25, y: cote2 * 25, texte: (type === "triangleIso" ? "h = " : "") + formatCm(cote2) });
  if (type === "triangleCotes")
    mesures.push(
      { x: sommets[2][0] / 2 - 20, y: sommets[2][1] / 2, texte: formatCm(cote2) },
      { x: (cote1 * 50 + sommets[2][0]) / 2 + 20, y: sommets[2][1] / 2, texte: formatCm(cote3) }
    );
  return mesures;
}
/** La fenêtre des figures aux mesures précises. */
Geometrie.declarerPartie(
  /** @type {MembresDesFigures & ThisType<GeometrieComplete>} */ ({
    /* « Figures » : une figure aux mesures précises (dialogue avec aperçu), posée au milieu de la vue et sélectionnée */
    async genererFigure() {
      const reponse = /** @type {Figure|null} */ (
        await Dialogue.ouvrir(
          this.htmlFigure(),
          (/** @type {HTMLElement} */ dialogue, /** @type {(reponse: Figure|null) => void} */ fermer) =>
            this.brancherFigure(dialogue, fermer)
        )
      );
      if (!reponse) return;
      const limites = this.bornes(reponse),
        zone = this.vueBox();
      reponse.id = crypto.randomUUID();
      reponse.x = zone.centreX - limites.w / 2 - limites.x;
      reponse.y = zone.centreY - limites.h / 2 - limites.y;
      this.outil = "selection";
      this.changer(geo => geo.figures.push(reponse));
      this.selectionner([reponse.id]);
      this.dessiner();
      tableau.outils();
    },
    /** Le HTML de la fenêtre qui demande les mesures d'une figure. @returns {string} */
    htmlFigure() {
      const types = {
        point: "Point",
        segment: "Segment",
        droite: "Droite (deux repères)",
        cercle: "Cercle",
        carre: "Carré",
        rectangle: "Rectangle",
        triangle: "Triangle rectangle",
        triangleIso: "Triangle isocèle",
        triangleCotes: "Triangle par ses trois côtés",
      };
      return (
        `<h3>Figures aux mesures précises</h3><p class="small">Les mesures correspondent aux graduations des instruments du tableau.</p><label>Figure <select id="geometrieFigureType">${Object.entries(
          types
        )
          .map(([cle, valeur]) => `<option value="${cle}"${cle === "rectangle" ? " selected" : ""}>${valeur}</option>`)
          .join("")}</select></label><div class="geometrieDimensions">${[1, 2, 3]
          .map(
            i =>
              `<label id="geoChamp${i}"><span>` +
              `</span>` +
              `<input id="geoMesure${i}" type="number" min="0.1" max="10" step="0.1" value="${MESURES_DE_DEPART[i - 1]}"> cm</label>`
          )
          .join("")}</div>` +
        `<label>Couleur <input type="color" id="geometrieFigureCouleur" value="${this.reglages().couleur}"></label>` +
        `<label class="caseACocher"><input type="checkbox" id="geometrieFigurePlein">Remplir</label>` +
        `<label class="caseACocher"><input type="checkbox" id="geometrieFigureMesures" checked>Afficher les mesures</label>` +
        `<div class="geometrieFigureApercu" aria-label="Aperçu de la figure"></div><p id="geometrieFigureErreur" role="alert"></p>` +
        `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
        `<button class="btn actionPrincipale" data-ok>Créer la figure</button></div>`
      );
    },
    /** Branche la fenêtre de mesures (aperçu, valeurs). @param {HTMLElement} dialogue
     *  @param {(reponse: Figure|null) => void} fermer */
    brancherFigure(dialogue, fermer) {
      dialogue.classList.add("geometrieFigureDialogue");
      dialogue.querySelectorAll("input,select").forEach(element => {
        /** @type {HTMLElement} */ (element).oninput = () => this.apercuFigure(dialogue);
      });
      elementExige("[data-annuler]", dialogue).onclick = () => fermer(null);
      elementExige("[data-ok]", dialogue).onclick = () => {
        const figure = this.figureMesuree(this.valeursFigure(dialogue));
        if (figure) fermer(figure);
        else this.apercuFigure(dialogue);
      };
      this.apercuFigure(dialogue);
    },
    /* les choix du dialogue : type, trois mesures (cm), couleur, remplissage, mesures affichées */
    /** @param {HTMLElement} dialogue @returns {ValeursDeFigure} */
    valeursFigure(dialogue) {
      return {
        type: /** @type {HTMLSelectElement} */ ($("#geometrieFigureType", dialogue)).value,
        mesure1: +(/** @type {HTMLInputElement} */ ($("#geoMesure1", dialogue)).value),
        mesure2: +(/** @type {HTMLInputElement} */ ($("#geoMesure2", dialogue)).value),
        mesure3: +(/** @type {HTMLInputElement} */ ($("#geoMesure3", dialogue)).value),
        couleur: /** @type {HTMLInputElement} */ ($("#geometrieFigureCouleur", dialogue)).value,
        plein: /** @type {HTMLInputElement} */ ($("#geometrieFigurePlein", dialogue)).checked,
        mesures: /** @type {HTMLInputElement} */ ($("#geometrieFigureMesures", dialogue)).checked,
      };
    },
    /* l'aperçu : champs du type choisi, mesures permises, message d'erreur, figure dessinée */
    /** @param {HTMLElement} dialogue */
    apercuFigure(dialogue) {
      const valeurs = this.valeursFigure(dialogue),
        labels = champsDeLaFigure(valeurs.type);
      [1, 2, 3].forEach(i => {
        const champ = /** @type {HTMLElement} */ ($("#geoChamp" + i, dialogue));
        champ.hidden = !labels[i - 1];
        elementExige("span", champ).textContent = labels[i - 1] || "";
      });
      /** @type {HTMLInputElement} */ ($("#geoMesure1", dialogue)).max = valeurs.type === "cercle" ? "5" : "10";
      const figure = this.figureMesuree(valeurs),
        apercu = /** @type {HTMLElement} */ ($(".geometrieFigureApercu", dialogue));
      elementExige("#geometrieFigureErreur", dialogue).textContent = figure ? "" : erreurDeFigure(valeurs.type);
      if (figure) {
        const limites = this.bornes(figure, true);
        const figureHtml = this.figure(figure);
        apercu.innerHTML = html`<svg viewBox="${limites.x - 30} ${limites.y - 30} ${Math.max(80, limites.w + 60)} ${Math.max(80, limites.h + 60)}"
        aria-hidden="true">${html.brut(figureHtml)}</svg>`;
      } else apercu.replaceChildren();
    },
    /** Construit une figure à partir de ses mesures en centimètres. @param {ValeursDeFigure} valeur
     *  @returns {Figure|null} */
    figureMesuree(valeur) {
      // valeur vient du formulaire (type de figure, côtés a, b, c en cm) ; on rend la figure d'aperçu, ou null si une mesure est invalide
      const type = valeur.type,
        cote1 = valeur.mesure1,
        cote2 = valeur.mesure2,
        cote3 = valeur.mesure3,
        nombreChamps = champsDeLaFigure(type).length;
      // mesures acceptées : de 0,1 à 10 cm (5 au plus pour le rayon d'un cercle), pour les seuls champs que ce type utilise
      if (
        [cote1, cote2, cote3].slice(0, nombreChamps).some(cote => !Number.isFinite(cote) || cote < 0.1 || cote > 10) ||
        (type === "cercle" && cote1 > 5)
      )
        return null;
      // 1 cm vaut 50 unités du dessin ; la figure d'aperçu est posée à l'origine
      /** @type {Figure} */
      const figure = {
        id: "apercu",
        type: type.startsWith("triangle") ? "triangle" : type,
        x: 0,
        y: 0,
        w: type === "point" ? 0 : cote1 * 50,
        h: hauteurDeDepart(type, cote1, cote2),
        angle: 0,
        couleur: valeur.couleur,
        plein: valeur.plein,
      };
      // triangle donné par ses trois côtés : impossible si l'un atteint la somme des deux autres
      if (type === "triangleCotes" && !trianglePossible(cote1, cote2, cote3)) return null;
      const sommets = sommetsDuTriangle(type, cote1, cote2, cote3);
      if (sommets) figure.sommets = sommets;
      // mesures écrites, si demandé
      if (valeur.mesures && type !== "point") figure.mesures = mesuresDesCotes(figure, type, cote1, cote2, cote3);
      return figure;
    },
  })
);

/* Tableaux, ancien tableau d'opérations : ses cases (une colonne par rang, à la couleur du rang), ses réglages
   (nombre d'opérations, colonnes, signe, taille). Le tableau « Opérations » d'aujourd'hui (operations.js) le remplace ;
   ses aides (corriger, colonne par colonne) sont dans actions-operations.js.
   Couche : fonctions (tableaux/).
   Données : lit et écrit les réglages de l'ancien tableau d'opérations (prefs.tableau.ops, par Tableau.regler).
   Accroches : aucune ; ses membres sont ajoutés à Tableau (Tableau.declarerPartie).
   Pourquoi ainsi : sorti de tableaux.js pour tenir son plafond de taille (docs/REGLES_DU_CODE.md § 2), sans rien
     changer ; typé en mode strict dès sa naissance. */
import { el, elementExige, html } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

/* le gris de la colonne des milliers, qui n'a pas de couleur de rang */
const COULEUR_DES_MILLIERS = "#7a838e";

/* la couleur des colonnes de l'ancien tableau d'opérations (unités, dizaines, centaines ; gris pour les milliers) */
const COULEURS_DES_COLONNES = new Map([
  ["u", "var(--cu)"],
  ["d", "var(--cd)"],
  ["c", "var(--cc)"],
]);
/** Les choix d'une liste déroulante simple (le choisi marqué). @param {(string|number)[]} valeurs
 *  @param {string|number} choisie */
const optionsSimples = (valeurs, choisie) =>
  valeurs.map(valeur => `<option ${choisie === valeur ? "selected" : ""}>${valeur}</option>`).join("");
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** Les membres de Tableau écrits dans ce module (décrits un par un plus bas).
 *  @typedef {{fondOps: (reglages: ReglagesDuTableau, fond: HTMLElement) => void,
 *    optionsOps: (conteneur: HTMLElement, reglages: ReglagesDuTableau) => void}} MembresDesAnciennesOperations */
/** Les cases et la barre de l'ancien tableau d'opérations (membres de Tableau). */
Tableau.declarerPartie(
  /** @satisfies {MembresDesAnciennesOperations & ThisType<TableauEntier>} */ ({
    /* ancien tableau d'opérations (ses cases ; le tableau « Opérations » d'aujourd'hui les remplace : operations.js) */
    fondOps(reglages, fond) {
      fond.style.setProperty("--os", reglages.ops.taille + "rem");
      const k = reglages.ops.colonnes,
        colonnes = ["m", "c", "d", "u"].slice(4 - k),
        nom = /** @type {Object<string, string>} */ ({ m: "m", c: "c", d: "d", u: "u" });
      /** La couleur d'une colonne (u, d, c ; gris pour les milliers). @param {string} colonne */
      const couleurDeColonne = colonne => COULEURS_DES_COLONNES.get(colonne) || COULEUR_DES_MILLIERS;
      /** Une rangée de l'opération : son signe, puis une case par colonne, à la couleur de la colonne.
       *  @param {string} cls @param {string} signe */
      const ligne = (cls, signe) =>
        html`<div class="operationPoseeRangee ${cls}"><div class="operationPoseeSigne">${signe || ""}</div>${colonnes.map(
          colonne =>
            html`<input class="celluleNombre" maxlength="1" inputmode="numeric" style="color:${couleurDeColonne(colonne)}">`
        )}</div>`;
      const operation = el("div", { class: "operationPoseeTableau" });
      operation.innerHTML = html`<div class="operationPoseeRangee operationPoseeRangeeEntete"><div class="operationPoseeSigne"></div>${colonnes.map(
        colonne => html`<div style="color:${couleurDeColonne(colonne)}">${nom[colonne]}</div>`
      )}</div>
        ${ligne("ret", "")}${ligne("", "")}${ligne("", reglages.ops.signe)}<div class="operationBarre"></div>${ligne("res", "")}`;
      const nombre = Math.min(4, Math.max(1, reglages.ops.nombre || 2));
      for (let indice = 0; indice < nombre; indice++) fond.append(indice ? operation.cloneNode(true) : operation);
      /* si les opérations ne tiennent pas en largeur, on réduit la taille des cases */
      requestAnimationFrame(() => {
        let tailleOps = reglages.ops.taille;
        while (
          tailleOps > 2.5 &&
          (fond.scrollWidth > fond.clientWidth + 2 || fond.scrollHeight > fond.clientHeight + 2)
        ) {
          tailleOps -= 0.25;
          fond.style.setProperty("--os", tailleOps + "rem");
        }
      });
    },
    /** Les options des opérations posées (niveau, nombre, taille). */
    optionsOps(conteneur, reglages) {
      const nombreHtml = optionsSimples([1, 2, 3, 4], reglages.ops.nombre || 2),
        colonnesHtml = optionsSimples([2, 3, 4], reglages.ops.colonnes),
        signesHtml = optionsSimples(["+", "−", "×"], reglages.ops.signe);
      conteneur.innerHTML = html`<label>Opérations <select id="tableauxNiveauEcriture">${html.brut(nombreHtml)}</select></label>
        <label>Colonnes <select id="tableauxColonnes">${html.brut(colonnesHtml)}</select></label>
        <label>Signe <select id="tableauxSigne">${html.brut(signesHtml)}</select></label>
        <label>Taille <input type="range" id="tableauxTaille" min="3.5" max="9" step="0.25" value="${reglages.ops.taille}"></label>
        <button class="btn" id="tableauxVider">Vider les cases</button>`;
      elementExige("#tableauxColonnes", conteneur).onchange = evenement => {
        this.regler(x => (x.ops.colonnes = +(/** @type {HTMLInputElement} */ (evenement.target).value)));
        this.fond(this.prefs());
      };
      elementExige("#tableauxNiveauEcriture", conteneur).onchange = evenement => {
        this.regler(x => (x.ops.nombre = +(/** @type {HTMLInputElement} */ (evenement.target).value)));
        this.fond(this.prefs());
      };
      elementExige("#tableauxSigne", conteneur).onchange = evenement => {
        this.regler(x => (x.ops.signe = /** @type {HTMLInputElement} */ (evenement.target).value));
        this.fond(this.prefs());
      };
      elementExige("#tableauxTaille", conteneur).oninput = evenement =>
        elementExige("#surfaceDuTableau").style.setProperty(
          "--os",
          /** @type {HTMLInputElement} */ (evenement.target).value + "rem"
        );
      elementExige("#tableauxTaille", conteneur).onchange = evenement =>
        this.regler(x => (x.ops.taille = +(/** @type {HTMLInputElement} */ (evenement.target).value)));
      elementExige("#tableauxVider", conteneur).onclick = () =>
        elementExige("#surfaceDuTableau")
          .querySelectorAll("input.celluleNombre")
          .forEach(i => (i.value = ""));
    },
  })
);

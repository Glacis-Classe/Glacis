/* OPÉRATIONS › la barre d'options : le HTML de la ligne d'options (nombre d'opérations, type, nombres, hasard,
   explications, illustration, division, taille).
   Couche : fonctions (tableaux/). Sorti de operations.js sans rien changer ; du HTML fabriqué, rien de lu ni d'écrit.
   Données : aucune.
   Accroches : aucune. */
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, html } from "../coeur/page.js";

/** @typedef {import("./operations.js").ReglagesOperation} ReglagesOperation */
/** @typedef {import("./operations.js").TypeOperation} TypeOperation */
/** Ce que les gestes de la barre d'options emploient du tableau des opérations (OpsTab).
 *  @typedef {{nombreOps: (n: number) => void, regler: (modifier: (reglage: ReglagesOperation) => void) => void,
 *    options: (dock: HTMLElement|null) => void, rendre: () => void, hasard: (silence?: boolean) => void,
 *    ajuster: (taille: number) => void}} TableauDesOperations */

/** Combien de chiffres on peut écrire dans le deuxième nombre : 3 pour un diviseur, 6 pour une multiplication.
 *  @param {TypeOperation} operation */
function longueurDuSecond(operation) {
  if (operation === "div") return 3;
  if (operation === "mul") return 6;
  return 10;
}
/** Les choix « 1 ch. », « 2 ch. »… d'une liste de nombres de chiffres. @param {number[]} valeurs @param {number} choisie */
const optionsDeChiffresHtml = (valeurs, choisie) =>
  html`${valeurs.map(
    valeur => html`<option value="${valeur}"${valeur === choisie ? html` selected` : ""}>${valeur} ch.</option>`
  )}`;
/** Les choix de nombres décimaux pour « Au hasard ». @param {number} choisie */
const optionsDeDecimalesHtml = choisie =>
  html`${[1, 2, 3].map(
    valeur =>
      html`<option value="${valeur}"${choisie === valeur ? html` selected` : ""}>décimaux, ${valeur} ch. après la virgule</option>`
  )}`;
/** Addition et soustraction : la case « illustration » (matériel de numération qui suit le calcul).
 *  @param {ReglagesOperation} reglages */
function caseIllustrationHtml(reglages) {
  if (!["add", "cas", "comp"].includes(reglages.operation)) return "";
  return html`<label class="caseACocher" title="Cubes, barres et plaques qui suivent le calcul (nombres entiers jusqu'à 9 999)"><input type="checkbox"
    id="operationPoseeIllustration"${reglages.avecIllustration ? html` checked` : ""}> illustration</label>`;
}
/** Division : la précision du quotient, les soustractions écrites et la table des multiples.
 *  @param {ReglagesOperation} reglages */
function reglagesDeDivisionHtml(reglages) {
  if (reglages.operation !== "div") return "";
  return html`<label>Quotient <select id="operationPoseeQuotient">${[
    ["0", "entier, avec un reste"],
    ["1", "au dixième"],
    ["2", "au centième"],
    ["3", "au millième"],
  ].map(
    ([valeur, libelle]) =>
      html`<option value="${valeur}"${reglages.decimalesDuQuotient === +valeur ? html` selected` : ""}>${libelle}</option>`
  )}</select></label>
        <label class="caseACocher" title="Écrire chaque soustraction sous le dividende (sinon : seulement les restes, calculés de tête)"><input type="checkbox"
          id="operationPoseeSoustractionsPosees"${reglages.posees ? html` checked` : ""}> soustractions écrites</label>
        <label class="caseACocher"><input type="checkbox" id="operationPoseeMultiples"${reglages.multiples ? html` checked` : ""}> multiples du diviseur</label>`;
}

/** La ligne d'options : nombre d'opérations, type, nombres, « Au hasard », réglages de l'opération choisie.
 *  @param {ReglagesOperation} reglages @param {number} nombreOperations @param {number} indiceChoisi
 *  @param {Record<TypeOperation, [string, string]>} types les opérations et leur signe */
function optionsDeLaBarre(reglages, nombreOperations, indiceChoisi, types) {
  const type = types[reglages.operation];
  /* la barre : nombre d'opérations, type, les deux nombres, le hasard, puis explications, illustration, division et taille */
  return html`<span class="groupeOptions optionsNombreOperations"
    title="Nombre d'opérations au tableau ; cliquez sur une opération pour la choisir : les réglages et les boutons agissent sur elle"><span
      class="small">Opérations</span><span class="boutonsSegmentes">${[1, 2, 3, 4].map(
        valeur =>
          html`<button class="btn${valeur === nombreOperations ? " on" : ""}" data-nbo="${valeur}">${valeur}</button>`
      )}</span>${nombreOperations > 1 ? html`<b class="optionsOperationChoisie">n° ${indiceChoisi + 1}</b>` : ""}</span>
      <select id="operationPoseeType" aria-label="Opération">${Object.entries(types).map(
        ([cle, [valeur]]) =>
          html`<option value="${cle}"${cle === reglages.operation ? html` selected` : ""}>${valeur}</option>`
      )}</select>
      <span class="groupeOptions operationPoseeNombres"><input id="operationPoseePremier" value="${reglages.premier}" inputmode="decimal" maxlength="10"
        title="${reglages.operation === "div" ? "Dividende" : "Premier nombre"}"><b>${type[1]}</b><input id="operationPoseeSecond" value="${reglages.second}" inputmode="decimal"
          maxlength="${longueurDuSecond(reglages.operation)}" title="${reglages.operation === "div" ? "Diviseur" : "Deuxième nombre"}"><button class="btn actionPrincipale"
            id="operationPoseePoser">Poser</button></span>
      <span class="groupeOptions">${svg("de", "iconeSvg poDe")}<select id="operationPoseeChiffresPremier" title="Chiffres du premier \
nombre">${optionsDeChiffresHtml([1, 2, 3, 4, 5, 6], reglages.chiffresPremier)}</select>${type[1]}<select id="operationPoseeChiffresSecond" title="Chiffres du deuxième \
nombre">${optionsDeChiffresHtml([1, 2, 3], reglages.chiffresSecond)}</select><select id="operationPoseeDecimaux" title="Nombres décimaux pour « Au hasard »"><option
  value="0"${!reglages.decimales ? html` selected` : ""}>entiers</option>${optionsDeDecimalesHtml(reglages.decimales)}</select><button type="button" class="boutonPictogramme" id="operationPoseeHasard"
    title="Au hasard : deux nombres tirés selon les réglages" aria-label="Au hasard">${svg("de")}</button></span>
      <label class="caseACocher"><input type="checkbox" id="operationPoseeExplications"${reglages.avecExplication ? html` checked` : ""}> explications</label>
      ${caseIllustrationHtml(reglages)}
      ${reglagesDeDivisionHtml(reglages)}
      <label>Taille <input type="range" id="operationPoseeTaille" min="2.5" max="8" step="0.25" value="${reglages.taille}"></label>`;
}

/** Branche les options de la barre d'outils.
 *  @param {TableauDesOperations} tab @param {HTMLElement} dock @param {(texte: string) => string} nombreTape le nombre tapé dans
 *  « Poser » (défini par operations.js, qui l'offre aux tests) */
function brancherOptions(tab, dock, nombreTape) {
  dock
    .querySelectorAll("[data-nbo]")
    .forEach(
      /** @param {HTMLElement} bouton */ bouton =>
        (bouton.onclick = () => tab.nombreOps(+(/** @type {string} */ (bouton.dataset.nbo))))
    );
  /** @type {HTMLSelectElement} */ ($("#operationPoseeType", dock)).onchange = evenement => {
    tab.regler(reglage => {
      reglage.operation = /** @type {TypeOperation} */ (/** @type {HTMLSelectElement} */ (evenement.target).value);
      if (reglage.operation === "div" && +reglage.second > 999) reglage.second = "7";
      if ((reglage.operation === "cas" || reglage.operation === "comp") && +reglage.second > +reglage.premier)
        [reglage.premier, reglage.second] = [reglage.second, reglage.premier];
    });
    tab.options(dock);
    tab.rendre();
  };
  /** Pose l'opération saisie par l'enseignant. */
  const poser = () => {
    const premier = nombreTape(/** @type {HTMLInputElement} */ ($("#operationPoseePremier", dock)).value),
      second = nombreTape(/** @type {HTMLInputElement} */ ($("#operationPoseeSecond", dock)).value);
    if (!premier || !second) return toast("Écrivez les deux nombres.", "warn");
    tab.regler(reglage => {
      reglage.premier = premier;
      reglage.second = second;
    });
    /** @type {HTMLInputElement} */ ($("#operationPoseePremier", dock)).value = premier;
    /** @type {HTMLInputElement} */ ($("#operationPoseeSecond", dock)).value = second;
    tab.rendre();
  };
  /** @type {HTMLButtonElement} */ ($("#operationPoseePoser", dock)).onclick = poser;
  ["#operationPoseePremier", "#operationPoseeSecond"].forEach(id =>
    /** @type {HTMLInputElement} */ ($(id, dock)).addEventListener("keydown", evenement => {
      evenement.stopPropagation();
      if (evenement.key === "Enter") poser();
    })
  );
  /** @type {HTMLSelectElement} */ ($("#operationPoseeChiffresPremier", dock)).onchange = evenement =>
    tab.regler(reglage => (reglage.chiffresPremier = +(/** @type {HTMLSelectElement} */ (evenement.target).value)));
  /** @type {HTMLSelectElement} */ ($("#operationPoseeChiffresSecond", dock)).onchange = evenement =>
    tab.regler(reglage => (reglage.chiffresSecond = +(/** @type {HTMLSelectElement} */ (evenement.target).value)));
  /** @type {HTMLButtonElement} */ ($("#operationPoseeHasard", dock)).onclick = () => tab.hasard();
  /** @type {HTMLSelectElement} */ ($("#operationPoseeDecimaux", dock)).onchange = evenement =>
    tab.regler(reglage => (reglage.decimales = +(/** @type {HTMLSelectElement} */ (evenement.target).value)));
  /** @type {HTMLSelectElement|null} */ ($("#operationPoseeQuotient", dock))?.addEventListener("change", evenement => {
    tab.regler(reglage => (reglage.decimalesDuQuotient = +(/** @type {HTMLSelectElement} */ (evenement.target).value)));
    tab.rendre();
  });
  /** @type {HTMLInputElement} */ ($("#operationPoseeExplications", dock)).onchange = evenement => {
    tab.regler(reglage => (reglage.avecExplication = /** @type {HTMLInputElement} */ (evenement.target).checked));
    tab.rendre();
  };
  /** @type {HTMLInputElement|null} */ ($("#operationPoseeIllustration", dock))?.addEventListener(
    "change",
    evenement => {
      tab.regler(reglage => (reglage.avecIllustration = /** @type {HTMLInputElement} */ (evenement.target).checked));
      tab.rendre();
    }
  );
  /** @type {HTMLInputElement|null} */ ($("#operationPoseeSoustractionsPosees", dock))?.addEventListener(
    "change",
    evenement => {
      tab.regler(reglage => (reglage.posees = /** @type {HTMLInputElement} */ (evenement.target).checked));
      tab.rendre();
    }
  );
  /** @type {HTMLInputElement|null} */ ($("#operationPoseeMultiples", dock))?.addEventListener("change", evenement => {
    tab.regler(reglage => (reglage.multiples = /** @type {HTMLInputElement} */ (evenement.target).checked));
    tab.rendre();
  });
  /** @type {HTMLInputElement} */ ($("#operationPoseeTaille", dock)).oninput = evenement =>
    tab.ajuster(+(/** @type {HTMLSelectElement} */ (evenement.target).value));
  /** @type {HTMLInputElement} */ ($("#operationPoseeTaille", dock)).onchange = evenement =>
    tab.regler(reglage => (reglage.taille = +(/** @type {HTMLSelectElement} */ (evenement.target).value)));
}

export { optionsDeLaBarre, brancherOptions };

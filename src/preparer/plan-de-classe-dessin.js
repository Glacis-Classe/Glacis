/* PRÉPARER › PLAN DE CLASSE, le dessin : la feuille SVG de la salle, ses meubles et leurs places.
   Couche : fonctions (preparer/). Sorti de plan-de-classe.js sans rien changer : le plan est dessiné ici en morceau html,
     qu'il soit posé à l'écran, imprimé ou transformé en image.
   Données : lit le plan qu'on lui donne ; n'écrit rien.
   Accroches : aucune. */
import { html } from "../coeur/page.js";
import { PL_MEUBLES } from "./plan-de-classe-donnees.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les couleurs du plan de classe dessiné : salle, meubles et places. */
const COULEURS_PLAN_DE_CLASSE = Object.freeze({
  sol: "#fbfaf6",
  carrelage: "#eceae2",
  boisClair: "#f3e3c4",
  bordDeBois: "#8a6a3e",
  contourDeMeuble: "#7d8793",
  bordDeTapis: "#d9b85a",
  bordDePlaceVide: "#c9b48e",
  bordDePlaceOccupee: "#b8c2cc",
  marqueGaucher: "#8e44ad",
});

/** @typedef {import("./plan-de-classe-donnees.js").GabaritDeMeuble} GabaritDeMeuble */
/** @typedef {import("./plan-de-classe-donnees.js").MeubleDuPlan} MeubleDuPlan */
/** @typedef {import("./plan-de-classe-donnees.js").PlanDeClasse} PlanDeClasse */

/** La forme d'un meuble : ronde ou rectangulaire (les coins des tapis sont plus arrondis, leur bord en pointillés).
 *  @param {GabaritDeMeuble} gabarit @returns {MorceauHtml} */
function formeDuMeubleHtml(gabarit) {
  if (gabarit.rond)
    return html`<circle r="${gabarit.w / 2}" fill="${COULEURS_PLAN_DE_CLASSE.boisClair}" stroke="${COULEURS_PLAN_DE_CLASSE.bordDeBois}" stroke-width="2.5"/>`;
  /** @type {string} */
  let contour = gabarit.fond ? COULEURS_PLAN_DE_CLASSE.contourDeMeuble : COULEURS_PLAN_DE_CLASSE.bordDeBois;
  if (gabarit.tapis) contour = COULEURS_PLAN_DE_CLASSE.bordDeTapis;
  return html`<rect x="${-gabarit.w / 2}" y="${-gabarit.h / 2}" width="${gabarit.w}" height="${gabarit.h}" \
rx="${gabarit.tapis ? 18 : 4}" fill="${gabarit.fond || COULEURS_PLAN_DE_CLASSE.boisClair}" stroke="${contour}" \
stroke-width="${gabarit.tapis ? 3 : 2.5}"${gabarit.tapis ? html` stroke-dasharray="10 7"` : ""}/>`;
}

/** Un meuble sans place (tableau, porte…) affiche son nom, écrit droit malgré la rotation du meuble.
 *  @param {MeubleDuPlan} meuble @param {GabaritDeMeuble} gabarit @returns {MorceauHtml} */
function nomDuMeubleHtml(meuble, gabarit) {
  const nom = meuble.label || gabarit.nom;
  const petit = meuble.type === "tableau" || meuble.type === "porte" || meuble.type === "fenetre";
  return html`<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" \
font-size="${petit ? 11 : 17}" fill="${gabarit.couleurDuTexte || COULEURS_PREPARER.encreArdoise}" font-weight="700">${nom}</text>`;
}

/** Une place d'élève : son nom (réduit s'il est long, « G » pour un gaucher à l'écran) ; une place vide est en pointillés.
 *  @param {PlanDeClasse} plan @param {MeubleDuPlan} meuble @param {number} i le rang de la place
 *  @param {number[]} position le décalage de la place depuis le centre du meuble @param {boolean} ecran @returns {MorceauHtml} */
function placeDEleveHtml(plan, meuble, i, [placeX, placeY], ecran) {
  const nom = meuble.places[i],
    taillePolice = nom ? Math.min(15, 108 / Math.max(4, nom.length)) : 11,
    gaucher = !!nom && (plan.gauchers || []).includes(nom);
  let contour = ecran ? COULEURS_PLAN_DE_CLASSE.bordDePlaceVide : "none";
  if (nom) contour = COULEURS_PLAN_DE_CLASSE.bordDePlaceOccupee;
  const cadre = html`<rect x="-30" y="-21" width="60" height="42" rx="6" fill="${nom ? COULEURS_PREPARER.papier : "transparent"}" \
stroke="${contour}" stroke-width="1.5"${nom ? "" : html` stroke-dasharray="4 3"`}/>`;
  return html`<g class="planPlace" data-meuble="${meuble.id}" data-place-plan="${i}" transform="translate(${placeX} ${placeY})">\
${cadre}${nom ? nomDeLaPlaceHtml(meuble, nom, taillePolice, gaucher && ecran) : ""}</g>`;
}

/** Le nom d'un élève sur sa place, écrit droit, et la marque « G » d'un gaucher.
 *  @param {MeubleDuPlan} meuble @param {string} nom @param {number} taillePolice @param {boolean} marquerGaucher @returns {string} */
function nomDeLaPlaceHtml(meuble, nom, taillePolice, marquerGaucher) {
  const marque = marquerGaucher
    ? html`<text transform="rotate(${-meuble.rotation}) translate(-24 -13)" font-size="9" fill="${COULEURS_PLAN_DE_CLASSE.marqueGaucher}">G</text>`
    : "";
  return html`<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" \
font-size="${taillePolice}" font-weight="700" fill="${COULEURS_PREPARER.encre}">${nom}</text>${marque}`;
}

/** Le dessin du plan : une feuille SVG en morceau html (la salle vue du dessus, ses meubles et leurs places). À l'écran
 *  (ecran), le quadrillage, les places vides et la marque des gauchers s'ajoutent, et le meuble choisi est repéré.
 *  @param {PlanDeClasse} plan @param {{ ecran?: boolean, meubleChoisi?: ?string }} [options] @returns {string} */
function dessinDuPlan(plan, { ecran = false, meubleChoisi = null } = {}) {
  // le dessin du plan : une feuille SVG, la salle vue du dessus (avec 20 de marge autour)
  const salle = plan.salle,
    dessin = [
      html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${salle.largeur + 40} ${salle.profondeur + 40}" \
class="planDessin" font-family="${plan.police === "cursive" ? "Marelle" : "Glacis Lecture"}">`,
    ];
  dessin.push(
    html`<rect x="0" y="0" width="${salle.largeur}" height="${salle.profondeur}" fill="${COULEURS_PLAN_DE_CLASSE.sol}" stroke="${COULEURS_PREPARER.encreArdoise}" stroke-width="5"/>`
  );
  // quadrillage tous les 100, uniquement à l'écran
  if (ecran)
    for (let x = 100; x < salle.largeur; x += 100)
      dessin.push(
        html`<line x1="${x}" y1="0" x2="${x}" y2="${salle.profondeur}" stroke="${COULEURS_PLAN_DE_CLASSE.carrelage}" stroke-width="1.5"/>`
      );
  if (ecran)
    for (let y = 100; y < salle.profondeur; y += 100)
      dessin.push(
        html`<line x1="0" y1="${y}" x2="${salle.largeur}" y2="${y}" stroke="${COULEURS_PLAN_DE_CLASSE.carrelage}" stroke-width="1.5"/>`
      );
  // les tapis sont dessinés d'abord, pour que les meubles passent par-dessus
  const tri = [...plan.meubles].sort(
    (premier, second) => (PL_MEUBLES[second.type].tapis ? 1 : 0) - (PL_MEUBLES[premier.type].tapis ? 1 : 0)
  );
  // chaque meuble est placé par sa position (x, y) et tourné de son angle r
  for (const meuble of tri) {
    const gabarit = PL_MEUBLES[meuble.type],
      selection = ecran && meubleChoisi === meuble.id;
    dessin.push(
      html`<g class="planMeuble${selection ? " elementChoisi" : ""}" data-meuble="${meuble.id}" transform="translate(${meuble.x} ${meuble.y}) rotate(${meuble.rotation})">`
    );
    // forme ronde ou rectangulaire (les coins des tapis sont plus arrondis)
    dessin.push(formeDuMeubleHtml(gabarit));
    // un meuble sans place (tableau, porte…) affiche son nom, écrit droit malgré la rotation du meuble
    if (!gabarit.places.length) dessin.push(nomDuMeubleHtml(meuble, gabarit));
    // chaque place d'élève : son nom (réduit s'il est long) ; les places vides ne se voient qu'à l'écran
    gabarit.places.forEach((position, i) => {
      if (ecran || meuble.places[i]) dessin.push(placeDEleveHtml(plan, meuble, i, position, ecran));
    });
    dessin.push(html`</g>`);
  }
  dessin.push(html`</svg>`);
  return html`${dessin}`;
}

export { dessinDuPlan };

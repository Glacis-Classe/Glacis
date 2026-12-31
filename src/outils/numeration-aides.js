/* Aides du tableau de numération : lecture, unités de numération, décomposition, « combien de… ? » et représentations.
   Couche : fonctions (outils/).
   Données : aucune ; chaque fonction reçoit le nombre déjà lu (voir Numeration.valeur) et rend du HTML.
   Accroches : aucune.
   Pourquoi ainsi : les quatre premières aides sont du texte calculé à partir du nombre, sans écran ; elles sont séparées
   de la fenêtre pour se lire (et se tester) une par une. Les représentations réemploient les dessins de la fleur des
   nombres (rituels/) : c'est le seul lien de ce module vers un autre dossier que le socle. Les aides sont écrites dans
   le gabarit html`…` (le nombre lu ne peut rien casser) ; les dessins de fleur-dessins.js, faits de nombres et de formes
   seulement, y entrent par html.brut. */
import { enLettres, nombreEnLettres } from "../coeur/nombres-en-lettres.js";
import { html } from "../coeur/page.js";
import { dessinDuDe, flrBatons, flrDoigts, flrDroite, flrMateriel, flrMonnaie } from "./fleur-dessins.js";
import { NUM_DEC, NUM_RANGS, rangAuSingulier } from "./numeration-noms.js";

/** Le nombre lu dans une ligne du tableau (Numeration.valeur) : vide, sa partie entière (en nombre et en chiffres) et ses
 *  décimales.
 *  @typedef {{vide: boolean, ent: number, entS: string, decS: string}} NombreLu */
/** Ce que les aides lisent dans le nombre (voir contexte). @typedef {ReturnType<typeof contexte>} NombreAide */

/** Un nombre écrit avec une espace entre les groupes de trois chiffres (« 12 500 »).
 *  @param {string} texte */
const groupes = texte => texte.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
/** Le nom au pluriel s'il y en a plusieurs, au singulier sinon.
 *  @param {number} quantite
 *  @param {string} nom */
const accorder = (quantite, nom) => (quantite > 1 ? nom : rangAuSingulier(nom));
/** Le nom d'un rang (unités, dizaines…), accordé à la quantité.
 *  @param {number} rang
 *  @param {number} quantite */
const nomRang = (rang, quantite) => accorder(quantite, NUM_RANGS[rang]);

/** ce que toutes les aides lisent dans le nombre : partie entière, décimales, rangs (unités d'abord), écriture à l'espace
 *  @param {NombreLu} nombre */
function contexte(nombre) {
  const entier = nombre.ent,
    decimales = nombre.decS,
    nombreDeDecimales = decimales.length;
  return {
    n: entier,
    chiffresDecimaux: decimales,
    nombreDecimales: nombreDeDecimales,
    x: entier + (nombreDeDecimales ? +decimales / 10 ** nombreDeDecimales : 0),
    rangs: [...nombre.entS].reverse().map(Number),
    ecrit: groupes(nombre.entS) + (decimales ? "," + decimales : ""),
  };
}

/** Un nombre d'unités en toutes lettres : au féminin (« vingt-et-une unités »), et « d'unités » après un nom (« un million
 *  d'unités »). @param {number} entier @returns {string} */
function unitesEnLettres(entier) {
  const nombre = nombreEnLettres(entier).replace(/(^|-| )un$/, "$1une");
  return `${nombre} ${/illi(on|ard)s?$/.test(nombre) ? "d'" : ""}${accorder(entier, "unités")}`;
}
/** Les deux lectures d'un nombre décimal : avec ses unités (« trois unités et cinq centièmes ») et avec « virgule »
 *  (« trois virgule zéro cinq »). Le rituel du nombre du jour l'emploie aussi : un décimal se lit partout de la même façon.
 *  @param {number} entier la partie entière @param {string} decimales les chiffres après la virgule (« 05 »), trois au plus
 *  @returns {{enUnites: string, avecVirgule: string}} */
function lectureDuDecimal(entier, decimales) {
  const valeurDecimale = +decimales,
    nom = NUM_DEC[decimales.length - 1],
    partieEntiere = entier ? `${unitesEnLettres(entier)} et ` : "",
    zerosDevant = /** @type {RegExpMatchArray} */ (decimales.match(/^0*/))[0].length;
  return {
    enUnites: `${partieEntiere}${enLettres(valeurDecimale)} ${accorder(valeurDecimale, nom)}`,
    avecVirgule: `${nombreEnLettres(entier)} virgule ${"zéro ".repeat(zerosDevant)}${enLettres(+decimales.slice(zerosDevant))}`,
  };
}
/** « Se lit » : le nombre en toutes lettres ; pour un décimal, « trois unités et vingt-cinq centièmes », puis la
 *  lecture avec « virgule ».
 * @param {NombreAide} donnees
 */
function aideLire({ n: entier, chiffresDecimaux: decimales, ecrit }) {
  let lecture = html`${nombreEnLettres(entier)}`;
  if (decimales) {
    const { enUnites, avecVirgule } = lectureDuDecimal(entier, decimales);
    lecture = html`${enUnites} <span class="small">(${avecVirgule})</span>`;
  }
  return html`<div><b>${ecrit}</b> se lit : <span class="numerationEnLettres">${lecture}</span></div>`;
}

/** « En unités de numération » : 3 centaines, 2 dizaines et 5 unités.
 *  @param {NombreAide} donnees */
function aideUnites({ chiffresDecimaux: decimales, rangs, ecrit }) {
  const parts = rangs
    .map((chiffre, rang) => (chiffre ? `${chiffre} ${nomRang(rang, chiffre)}` : ""))
    .filter(Boolean)
    .reverse();
  [...decimales].forEach((chiffre, place) => {
    if (+chiffre) parts.push(`${chiffre} ${accorder(+chiffre, NUM_DEC[place])}`);
  });
  return html`<div><b>${ecrit}</b> = ${parts.length ? enumeration(parts) : "0"}</div>`;
}

/** « a, b et c » (un seul morceau : lui-même)
 *  @param {string[]} parts */
function enumeration(parts) {
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(", ") + " et " + parts.at(-1);
}

/** « Décomposition » : 300 + 20 + 5 et, à partir du CE1, (3 × 100) + (2 × 10) + (5 × 1).
 *  @param {NombreAide} donnees
 *  @param {string} niveau */
function aideDecomposition({ chiffresDecimaux: decimales, rangs, ecrit }, niveau) {
  const termes = rangs
    .map((chiffre, rang) => (chiffre ? groupes(String(chiffre * 10 ** rang)) : ""))
    .filter(Boolean)
    .reverse();
  [...decimales].forEach((chiffre, place) => {
    if (+chiffre) termes.push("0," + "0".repeat(place) + chiffre);
  });
  const sommes = html`<b>${ecrit}</b> = ${termes.join(" + ") || "0"}`;
  let produitsHtml = "";
  if (niveau !== "GS" && niveau !== "CP") {
    const produits = rangs
      .map((chiffre, rang) => (chiffre ? `(${chiffre} × ${groupes(String(10 ** rang))})` : ""))
      .filter(Boolean)
      .reverse();
    [...decimales].forEach((chiffre, place) => {
      if (+chiffre) produits.push(`(${chiffre} × 0,${"0".repeat(place)}1)`);
    });
    if (produits.length) produitsHtml = html`<br><b>${ecrit}</b> = ${produits.join(" + ")}`;
  }
  return html`<div>${sommes}${produitsHtml}</div>`;
}

/** « Combien de… » : le nombre de dizaines, de centaines… que contient le nombre (32 dizaines dans 325).
 *  @param {NombreAide} donnees */
function aideCombien({ n: entier, chiffresDecimaux: decimales, rangs }) {
  const lignes = [];
  for (let rang = 1; rang < rangs.length; rang++)
    lignes.push(
      html`<span>nombre de <b>${NUM_RANGS[rang]}</b> : <b>${Math.floor(entier / 10 ** rang).toLocaleString("fr-FR")}</b></span>`
    );
  if (decimales)
    for (let place = 0; place < decimales.length; place++) {
      const total = entier * 10 ** (place + 1) + +decimales.slice(0, place + 1);
      lignes.push(html`<span>nombre de <b>${NUM_DEC[place]}</b> : <b>${total.toLocaleString("fr-FR")}</b></span>`);
    }
  return lignes.length
    ? html`<div class="numerationAides">${lignes}</div>`
    : html`<div class="small">Un seul chiffre : il n'y a que des unités.</div>`;
}

/** le nombre en matériel de numération, ou pourquoi on ne peut pas le dessiner
 *  @param {number} entier
 *  @param {number} nombreDeDecimales */
function avecLeMateriel(entier, nombreDeDecimales) {
  if (!nombreDeDecimales && entier > 0 && entier <= 9999) {
    const materielHtml = flrMateriel(entier);
    return html.brut(materielHtml);
  }
  let raison = "Rien à dessiner pour zéro.";
  if (entier > 9999) raison = "Trop grand pour le matériel (jusqu'à 9 999).";
  if (nombreDeDecimales) raison = "Pas de matériel pour les nombres à virgule : voir la droite ou la monnaie.";
  return html`<span class="small">${raison}</span>`;
}

/** le nombre en billets et en pièces : jusqu'à 999 €, ou moins de 100 € avec des centimes
 *  @param {number} entier
 *  @param {number} nombreDeDecimales
 *  @param {number} valeur
 *  @param {string} ecrit */
function avecDesEuros(entier, nombreDeDecimales, valeur, ecrit) {
  if (!nombreDeDecimales && entier > 0 && entier <= 999) {
    const eurosHtml = flrMonnaie(entier * 100, true);
    return html`${html.brut(eurosHtml)}<span class="small">${entier >= 100 ? "billets de 100 €, " : ""}billets de 10 € et pièces de 1 €</span>`;
  }
  if (nombreDeDecimales && nombreDeDecimales <= 2 && valeur < 100 && valeur > 0) {
    const eurosHtml = flrMonnaie(Math.round(valeur * 100), false);
    return html`${html.brut(eurosHtml)}<span class="small">${ecrit} € avec le moins de pièces et de billets</span>`;
  }
  return html`<span class="small">Monnaie : jusqu'à 999 € (ou moins de 100 € avec des centimes).</span>`;
}

/** le nombre avec les doigts (jusqu'à 10), un dé (jusqu'à 12) ou des bâtons (jusqu'à 20)
 *  @param {number} entier
 *  @param {number} nombreDeDecimales */
function avecLesDoigts(entier, nombreDeDecimales) {
  if (!nombreDeDecimales && entier > 0 && entier <= 20) {
    const doigtsHtml = entier <= 10 ? flrDoigts(entier) : "",
      desOuBatonsHtml = entier <= 12 ? dessinDuDe(entier) : flrBatons(entier);
    return html`<div class="fleurRepresentation">${html.brut(doigtsHtml)}${html.brut(desOuBatonsHtml)}</div>`;
  }
  return html`<span class="small">Doigts et dés : jusqu'à 20.</span>`;
}

/** représentations (mêmes dessins que la fleur des nombres)
 *  @param {NombreAide} donnees
 *  @param {Set<string>} aides */
function aideRepresentations({ n: entier, nombreDecimales: nombreDeDecimales, x: valeur, ecrit }, aides) {
  const reponses = [],
    droiteHtml = aides.has("droite") ? flrDroite(valeur, nombreDeDecimales) : "";
  if (aides.has("materiel")) reponses.push(["Avec le matériel", avecLeMateriel(entier, nombreDeDecimales)]);
  if (aides.has("monnaie")) reponses.push(["Avec des euros", avecDesEuros(entier, nombreDeDecimales, valeur, ecrit)]);
  if (aides.has("droite")) reponses.push(["Sur la droite graduée", html.brut(droiteHtml)]);
  if (aides.has("doigts")) reponses.push(["Doigts et dés", avecLesDoigts(entier, nombreDeDecimales)]);
  return reponses.length
    ? html`<div class="numerationReponses">${reponses.map(([titre, dessin]) => html`<div class="numerationReponse"><b>${titre}</b>${dessin}</div>`)}</div>`
    : "";
}

/**
 * Le HTML de toutes les aides demandées pour un nombre.
 * @param {NombreLu} nombre le nombre lu dans une ligne (Numeration.valeur)
 * @param {Set<string>} aides celles qui sont révélées : lire, unites, decomp, combien, materiel, monnaie, droite, doigts
 * @param {string} niveau niveau de la classe (la décomposition en produits n'est pas montrée en GS et CP)
 * @returns {string}
 */
function aidesHtml(nombre, aides, niveau) {
  const donnees = contexte(nombre),
    morceaux = [];
  if (aides.has("lire")) morceaux.push(aideLire(donnees));
  if (aides.has("unites")) morceaux.push(aideUnites(donnees));
  if (aides.has("decomp")) morceaux.push(aideDecomposition(donnees, niveau));
  if (aides.has("combien")) morceaux.push(aideCombien(donnees));
  const reponses = aideRepresentations(donnees, aides);
  if (reponses) morceaux.push(reponses);
  return html`${morceaux}`;
}

export { unitesEnLettres, lectureDuDecimal, aidesHtml };

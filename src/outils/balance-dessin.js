/* Balance, dessin : l'écriture du fléau, des plateaux, des objets et du message (le dessin est construit une fois ;
   une image ne fait que changer des transformations).
   Couche : fonctions (outils/). Emploie coeur/page.js, balance-objets.js et balance-simulation.js ; employé par
     outils/balance.js.
   Données : ne lit ni n'écrit rien lui-même : il lit l'état de la Balance qui se donne à lui (fléau, plateaux, objets,
     modes).
   Accroches : aucune.
   Pourquoi ainsi : sorti de balance.js (fenêtre, glisser, plateaux) ; la Balance se passe elle-même en paramètre. */

import { $, html } from "../coeur/page.js";
import { dessinObjetHtml } from "./balance-objets.js";
import { COTES_DE_BALANCE, SIMULATION_DE_BALANCE } from "./balance-simulation.js";

/** @typedef {import("./balance-simulation.js").EtatDeLaBalance} EtatDeLaBalance */
/** @typedef {import("./balance-simulation.js").ObjetPose} ObjetPose */
/** @typedef {import("./balance-simulation.js").JetonDeBalance} JetonDeBalance */
/** @typedef {import("./balance-simulation.js").CoteDeBalance} CoteDeBalance */

/** La classe d'un jeton, à la réserve comme sur un plateau : elle porte la couleur de son type.
 *  @type {Readonly<Record<import("./balance-simulation.js").TypeDeJeton, string>>} */
const CLASSE_DU_JETON = Object.freeze({
  nombre: "jetonNombre",
  inconnue: "jetonInconnue",
  masse: "jetonMasse",
  objet: "jetonObjet",
});

/** la taille de l'étiquette d'un jeton : plus petite au-delà de trois, puis quatre caractères
 *  @param {number} longueur */
function tailleDEtiquette(longueur) {
  if (longueur > 4) return 11;
  return longueur > 3 ? 13 : 17;
}

/** une image : seulement des transformations
 *  @param {EtatDeLaBalance} balance */
function dessinerFleauEtPlateaux(balance) {
  const { elementsDom: elements, ressortFleau, ressortsPlateaux } = balance;
  if (!elements || !ressortFleau || !ressortsPlateaux || !balance.svg?.isConnected) return;
  const angle = ressortFleau.x,
    deuxDecimales = (/** @type {number} */ nombre) => nombre.toFixed(2);
  elements.fleau.setAttribute(
    "transform",
    `rotate(${((angle * 180) / Math.PI).toFixed(3)} ${SIMULATION_DE_BALANCE.centreX} ${SIMULATION_DE_BALANCE.centreY})`
  );
  for (const cote of COTES_DE_BALANCE) {
    const [boutX, boutY] = balance.bout(cote, angle),
      plateau = ressortsPlateaux[cote];
    elements.plateaux[cote].setAttribute(
      "transform",
      `translate(${deuxDecimales(boutX)} ${deuxDecimales(boutY + plateau.suspension.x)}) rotate(${((-plateau.pendule.x * 180) / Math.PI).toFixed(3)})`
    );
    elements.totaux[cote].setAttribute("transform", `translate(${deuxDecimales(boutX)} ${deuxDecimales(boutY)})`);
    balance[cote].forEach(placerPendantLaChute);
  }
}

/** Décale le dessin d'un objet qui tombe ; une fois posé, lui retire ce décalage.
 *  @param {ObjetPose} objet */
function placerPendantLaChute(objet) {
  const { element, chute } = objet;
  if (!element) return;
  if (chute) {
    const decalageX = chute.pose ? 0 : (chute.dx0 * chute.dy) / chute.dy0;
    element.setAttribute("transform", `translate(${decalageX.toFixed(2)} ${chute.dy.toFixed(2)})`);
    objet.deplace = true;
  } else if (objet.deplace) {
    element.removeAttribute("transform");
    objet.deplace = false;
  }
}

/** ce qu'on lit sur un jeton posé : sa valeur, « ? » pour une masse inconnue tant qu'on ne la montre pas
 *  @param {EtatDeLaBalance} balance @param {ObjetPose} objet */
function etiquette(balance, objet) {
  if (objet.type !== "inconnue") return objet.etiquette;
  return balance.voir ? String(objet.valeur) : "?";
}

/** ce qu'on lit sur le jeton qu'on fait glisser (une masse inconnue sans valeur reste « ? »)
 *  @param {EtatDeLaBalance} balance @param {JetonDeBalance} jeton */
function etiquetteQuiGlisse(balance, jeton) {
  if (jeton.type !== "inconnue") return jeton.etiquette;
  return balance.voir && jeton.valeur != null ? String(jeton.valeur) : "?";
}

/** ---------- contenu : seulement quand un objet est ajouté, déplacé ou retiré ----------
 *  @param {EtatDeLaBalance} balance @param {ObjetPose} objet @param {number} rang @param {CoteDeBalance} cote */
function objetHtml(balance, objet, rang, cote) {
  const [placeX, placeY] = balance.place(rang),
    texte = etiquette(balance, objet),
    dessine = objet.type === "objet";
  const sous =
    dessine && balance.voir
      ? html`<text x="${placeX}" y="${placeY + 26}" class="balanceValeurObjet">${balance.fmt(objet.valeur)}</text>`
      : "";
  const dessin = dessine
    ? dessinObjetHtml(texte, placeX, placeY)
    : html`<text x="${placeX}" y="${placeY}" class="balanceEtiquette" \
style="font-size:${tailleDEtiquette(texte.length)}px">${texte}</text>`;
  return html`<g class="balanceObjet ${CLASSE_DU_JETON[objet.type]}" data-cote="${cote}" data-id="${objet.id}">\
<title>Glisser vers l'autre plateau, ou hors de la balance pour retirer ; clic : retirer</title><rect
    x="${placeX - 21}" y="${placeY - 18}" width="42" height="36" rx="${dessine ? 18 : 6}"/>${dessin}${sous}</g>`;
}

/** le message sous la balance : la consigne, l'équilibre (avec les sommes s'il y a lieu), ou le côté qui descend
 *  @param {EtatDeLaBalance} balance @param {number} ecart total de droite moins total de gauche
 *  @param {boolean} egalites mode « Égalités » @param {string} sommes les deux sommes écrites, ou rien */
function messageHtml(balance, ecart, egalites, sommes) {
  if (!balance.gauche.length && !balance.droite.length) return html`Glissez des jetons sur les plateaux.`;
  if (ecart === 0)
    return egalites
      ? html`<b class="ok">Égalité : les deux côtés valent autant.${sommes}</b>`
      : html`<b class="ok">Équilibre : les deux plateaux ont la même masse.</b>`;
  const cote = ecart < 0 ? "gauche" : "droite";
  return egalites
    ? html`Le côté de <b>${cote}</b> est plus grand, l'autre est plus petit : le plateau de ${cote} descend.`
    : html`Le plateau de <b>${cote}</b> est plus lourd : il descend.`;
}

/** Réécrit les objets d'un plateau, et branche la reprise de chacun au doigt ou à la souris.
 *  @param {EtatDeLaBalance} balance @param {CoteDeBalance} cote @param {SVGElement} zone leur groupe dans le dessin */
function ecrireLesObjets(balance, cote, zone) {
  const objets = balance[cote];
  zone.innerHTML = html`${objets.map((objet, rang) => objetHtml(balance, objet, rang, cote))}`;
  /** @type {NodeListOf<SVGElement>} */ (zone.querySelectorAll(".balanceObjet")).forEach((element, rang) => {
    const objet = objets[rang];
    objet.element = element;
    objet.deplace = false;
    element.onpointerdown = evenement => balance.glisser(evenement, objet, { cote, id: objet.id, element });
  });
}

/** Réécrit les objets de chaque plateau, les totaux et le message ; « animer » relance la simulation.
 *  @param {EtatDeLaBalance} balance */
function contenu(balance, animer = true) {
  const elements = balance.elementsDom;
  if (!elements) return;
  const preferences = balance.prefs();
  for (const cote of COTES_DE_BALANCE) ecrireLesObjets(balance, cote, elements.objets[cote]);
  const totaux = { gauche: balance.total(balance.gauche), droite: balance.total(balance.droite) },
    cache = [...balance.gauche, ...balance.droite].some(objet => objet.type === "inconnue") && !balance.voir;
  for (const cote of COTES_DE_BALANCE) {
    const total = /** @type {Element} */ (elements.totaux[cote].firstElementChild),
      inconnu = balance[cote].some(objet => objet.type === "inconnue") && !balance.voir,
      valeur = inconnu ? "?" : balance.fmt(totaux[cote]);
    total.textContent = preferences.totaux ? valeur : "";
  }
  /* mode « Égalités » : des nombres, pas des masses ; les sommes ne sont données que si aucun « ? » n'est caché */
  const message = $("#balanceZoneMessage", /** @type {ElementDePage} */ (balance.corps)),
    egalites = preferences.mode === "nombres";
  const sommes = preferences.totaux && !cache ? ` ${totaux.gauche} = ${totaux.droite}.` : "";
  if (message) message.innerHTML = html`${messageHtml(balance, totaux.droite - totaux.gauche, egalites, sommes)}`;
  dessinerFleauEtPlateaux(balance);
  if (animer) balance.boucle();
}

export { CLASSE_DU_JETON, dessinerFleauEtPlateaux, etiquetteQuiGlisse, contenu };

/* LA TAILLE DU TEXTE DU WIDGET JOURNÉE : la plus grande où rien ne défile et où aucun titre n'est coupé.
   Couche : fonctions (journee/). N'emploie rien ; appelée par journee-affichee.js après chaque dessin, et quand le widget
     change de taille.
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : une demi-journée tient en trois activités ou en neuf ; toutes les mesures du widget sont proportionnelles
     à une seule taille (--taille-journee, en rem, journee-affichee.css), qu'il suffit alors de chercher. */

/** Les tailles essayées, en rem : de la plus petite, encore lisible au fond de la classe, à la plus grande. */
const PLUS_PETITE_TAILLE = 0.84,
  PLUS_GRANDE_TAILLE = 1.7,
  PAS_DE_TAILLE = 0.04;
/** Ce qu'on laisse de côté, tour à tour, quand le texte serait trop petit (journee-affichee.css) : rien, tant qu'il reste
 *  confortable ; les précisions des activités qui ne sont pas en cours ; toutes ; les titres se coupent entre deux syllabes. */
const RENONCEMENTS = [
  { classe: "", minimum: 1 },
  { classe: "precisionsEnCours", minimum: 1 },
  { classe: "sansPrecisions", minimum: 0.96 },
  { classe: "titresCoupes", minimum: PLUS_PETITE_TAILLE },
];
/** Ce que le contour de l'activité en cours dépasse d'elle, en pixels. */
const CONTOUR = 3;
/** La taille quand une activité est dépliée : elle se lit de près. */
const TAILLE_DEPLIEE = 1.2;

/** Aucun mot d'un titre n'est-il plus large que sa cellule ? @param {ParentNode} zone */
const lesTitresTiennent = zone =>
  [...zone.querySelectorAll(".texteDeLaCellule")].every(texte => texte.scrollWidth <= texte.clientWidth + 1);

/** Le texte de chaque cellule tient-il dans sa hauteur ? (Le trait de l'enseignant garde sa place, dessous.)
 *  @param {ParentNode} zone */
const lesCellulesTiennent = zone =>
  [...zone.querySelectorAll(".rangeeDeLaJournee:not(.resserree) .ouvrirLaCellule")].every(bouton => {
    const texte = /** @type {HTMLElement} */ (bouton.querySelector(".texteDeLaCellule"));
    return texte.offsetHeight <= bouton.clientHeight - parseFloat(getComputedStyle(bouton).paddingBottom) + 1;
  });

/** Rien ne dépasse de la zone, ni ne la fait défiler. @param {HTMLElement} zone @param {boolean} couche */
const toutTient = (zone, couche) =>
  zone.scrollHeight <= zone.clientHeight + 1 &&
  zone.scrollWidth <= zone.clientWidth + 1 &&
  lesTitresTiennent(zone) &&
  (!couche || lesCellulesTiennent(zone));

/** La plus grande taille où tout tient, posée sur la carte ; aucune (undefined) si même la plus petite déborde.
 *  @param {HTMLElement} carte la carte du widget @param {() => boolean} tient @param {number} minimum en rem
 *  @returns {number|undefined} */
function poserLaPlusGrande(carte, tient, minimum) {
  /** @param {number} cran */
  const essayer = cran => {
    carte.style.setProperty("--taille-journee", (minimum + cran * PAS_DE_TAILLE).toFixed(2));
    return tient();
  };
  if (!essayer(0)) return undefined;
  let bas = 0,
    haut = Math.round((PLUS_GRANDE_TAILLE - minimum) / PAS_DE_TAILLE);
  while (bas < haut) {
    const milieu = Math.ceil((bas + haut) / 2);
    if (essayer(milieu)) bas = milieu;
    else haut = milieu - 1;
  }
  essayer(bas);
  return minimum + bas * PAS_DE_TAILLE;
}

/** Cherche la plus grande taille, en ne laissant de côté que ce qu'il faut ; si même la dernière façon déborde, un mot trop
 *  long se coupe n'importe où. @param {HTMLElement} carte @param {() => boolean} tient */
function chercherLaTaille(carte, tient) {
  carte.classList.remove("motsCoupes");
  for (const { classe, minimum } of RENONCEMENTS) {
    for (const autre of RENONCEMENTS) if (autre.classe) carte.classList.toggle(autre.classe, autre.classe === classe);
    if (poserLaPlusGrande(carte, tient, minimum)) return;
  }
  carte.classList.add("motsCoupes");
}

/** Fait défiler les rangées jusqu'à la cellule ouverte, sinon jusqu'à l'activité en cours. @param {HTMLElement} zone */
function montrerLeRepere(zone) {
  const repere = /** @type {?HTMLElement} */ (
    zone.querySelector(".rangeeDeLaJournee.ouverte") || zone.querySelector(".enCours")?.closest(".rangeeDeLaJournee")
  );
  zone.scrollTop = repere ? repere.offsetTop - zone.offsetTop - CONTOUR : 0;
  zone.scrollLeft = repere ? repere.offsetLeft - zone.offsetLeft - CONTOUR : 0;
}

/** Ajuste le texte du widget à la place qu'il a. @param {?HTMLElement} carte @param {{couche: boolean, depliee: boolean}} forme */
function ajusterLaJournee(carte, { couche, depliee }) {
  const zone = /** @type {?HTMLElement} */ (carte?.querySelector(".rangeesDeLaJournee"));
  if (!carte || !zone?.clientHeight) return;
  if (depliee && !couche) carte.style.setProperty("--taille-journee", String(TAILLE_DEPLIEE));
  else chercherLaTaille(carte, () => toutTient(zone, couche));
  montrerLeRepere(zone);
}

export { ajusterLaJournee };

/* LA TAILLE DU TEXTE DE LA SÉANCE dans la carte « En ce moment » : la plus grande qui tient sans défiler.
   Couche : fonctions (journee/). N'emploie rien ; appelée par le calage de la carte sur ses lignes (lignage.js).
   Données : aucune.
   Accroches : aucune.
   Pourquoi ainsi : une séance tient en trois lignes ou en vingt ; une taille fixe cachait la fin des longues sous le bord
     de la carte. Le texte se règle par une variable de style (--taille-seance, en rem), dont dépendent les étapes, le
     matériel et les pastilles (feuille-de-route.css) : la mesure ne change rien d'autre. */

/** Bornes et pas de la taille du texte, en rem. En dessous de la plus petite, la séance défile. */
const PLUS_PETITE = 1,
  PLUS_GRANDE = 1.8,
  PAS = 0.04;
/** En dessous de cette taille, l'en-tête de la carte se resserre pour rendre de la place à la séance. */
const TAILLE_A_L_ETROIT = 1.16;

/** La zone de la séance dans la carte. @param {HTMLElement} carte */
const zoneDeLaSeance = carte => /** @type {?HTMLElement} */ (carte.querySelector(".nowCorps"));

/** Ce qui défile dans la carte : toute la séance d'un bloc, ses étapes à part de son matériel (moment-en-large.css), ou la
 *  séance de chaque niveau (colonne-d-un-niveau.css). Une partie montrée mais sans hauteur compte : rien n'y tient.
 *  @param {HTMLElement} zone @returns {HTMLElement[]} */
const partiesQuiDefilent = zone =>
  [zone, .../** @type {HTMLElement[]} */ ([...zone.children, ...zone.querySelectorAll(".corpsDeVoie")])].filter(
    partie => partie.getClientRects().length && getComputedStyle(partie).overflowY === "auto"
  );

/** Le texte tient-il à cette taille ? @param {HTMLElement} zone @param {number} taille en rem */
function tientA(zone, taille) {
  zone.style.setProperty("--taille-seance", taille.toFixed(2));
  return partiesQuiDefilent(zone).every(partie => partie.scrollHeight <= partie.clientHeight + 1);
}

/** Donne à la zone la plus grande taille qui tient, et la rend ; 0 si même la plus petite déborde. @param {HTMLElement} zone */
function plusGrandeTaille(zone) {
  if (!tientA(zone, PLUS_PETITE)) return 0;
  let petit = 0,
    grand = Math.round((PLUS_GRANDE - PLUS_PETITE) / PAS);
  while (petit < grand) {
    const milieu = Math.ceil((petit + grand) / 2);
    if (tientA(zone, PLUS_PETITE + milieu * PAS)) petit = milieu;
    else grand = milieu - 1;
  }
  const taille = PLUS_PETITE + petit * PAS;
  tientA(zone, taille);
  return taille;
}

/** Remet la séance à sa plus petite taille, avant de caler l'en-tête. @param {HTMLElement} carte */
function rapetisserLaSeance(carte) {
  carte.classList.remove("momentResserre");
  zoneDeLaSeance(carte)?.style.setProperty("--taille-seance", String(PLUS_PETITE));
}

/** Agrandit la séance autant que la carte le permet ; si elle reste petite, l'en-tête se resserre. Si elle défile
 *  malgré tout, l'étape ouverte est amenée en vue. @param {HTMLElement} carte */
function agrandirLaSeance(carte) {
  const zone = zoneDeLaSeance(carte);
  if (!zone || !partiesQuiDefilent(zone).length) return;
  let taille = plusGrandeTaille(zone);
  if (taille < TAILLE_A_L_ETROIT) {
    carte.classList.add("momentResserre");
    taille = plusGrandeTaille(zone);
  }
  if (taille) return;
  for (const partie of partiesQuiDefilent(zone)) {
    const ouverte = /** @type {?HTMLElement} */ (partie.querySelector(".etapeDeSeance.ouverte"));
    if (ouverte) partie.scrollTop = Math.max(0, ouverte.offsetTop - partie.clientHeight / 3);
  }
}

export { rapetisserLaSeance, agrandirLaSeance };

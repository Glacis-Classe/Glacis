/* Maquettes du 2 décembre 2026 : les petites aides communes (pictogrammes, tuiles, choix segmenté, mouvements).
   Ce qu'elles remplacent dans Glacis : svg() et IC (coeur/icones.js), tuileIllustree() (coeur/icones-illustrees.js),
   les choix segmentés de styles/composants.css et Mouv.reduit() (coeur/animations.js). Une maquette intégrée à Glacis
   emploie ces fonctions-là, pas celles-ci.
   Données : aucune. */

/** Les pictogrammes au trait dont les maquettes ont besoin (grille 24, trait 1,8, extrémités arrondies).
 *  Les premiers sont recopiés de coeur/icones.js ; les derniers sont NOUVEAUX et iront dans IC une fois validés. */
const PICTOGRAMMES = {
  fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
  oeil: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  ajouter: '<path d="M12 4v16M4 12h16"/>',
  moins: '<path d="M4 12h16"/>',
  loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  epingle: '<path d="m15 3 6 6-3 1-4 4v4l-4-4-5 7 4-8-3-3h4l4-4z"/>',
  applis:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2.2"/>',
  outils:
    '<path d="M14.7 6.3a4 4 0 0 0-5.4 5l-6 6a1.6 1.6 0 0 0 2.3 2.3l6-6a4 4 0 0 0 5-5.4l-2.4 2.4-2.2-.4-.4-2.2z"/><path d="M15 15l4.5 4.5M13.5 16.5l3-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.2 3.2 14.8 0 18M12 3c-3.2 3.2-3.2 14.8 0 18"/>',
  fichier: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  precedent: '<path d="M15 5l-7 7 7 7"/>',
  suivant: '<path d="M9 5l7 7-7 7"/>',
  rouage:
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.85 1.85M7.35 16.65L5.5 18.5M18.5 18.5l-1.85-1.85M7.35 7.35L5.5 5.5"/><circle cx="12" cy="12" r="6.6"/>',
  aide: '<path d="M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01"/><circle cx="12" cy="12" r="10"/>',
  mystere:
    '<rect x="4" y="4" width="16" height="16" rx="4" stroke-dasharray="3 2.4"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3 2.2c-.6.2-.8.6-.8 1.2v.6M12 16.4v.1"/>',
  multi: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
  casser:
    '<rect x="2.8" y="3" width="5.2" height="18" rx="1"/><path d="M2.8 7.5h5.2M2.8 12h5.2M2.8 16.5h5.2"/><path d="M10.2 12h3.4M12.2 10l1.8 2-1.8 2"/><rect x="16.2" y="3.2" width="4.6" height="4.6" rx=".8"/><rect x="16.2" y="9.7" width="4.6" height="4.6" rx=".8"/><rect x="16.2" y="16.2" width="4.6" height="4.6" rx=".8"/>',
  paquet:
    '<rect x="7" y="7.5" width="4" height="4" rx=".8"/><rect x="13" y="7.5" width="4" height="4" rx=".8"/><rect x="7" y="13" width="4" height="4" rx=".8"/><rect x="13" y="13" width="4" height="4" rx=".8"/><path d="M12 2.8c5.1 0 9.2 3.9 9.2 8.9s-4.1 9.4-9.2 9.4-9.2-4.4-9.2-9.4S6.9 2.8 12 2.8Z" stroke-dasharray="2.6 2.2"/>',
  de: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  /* ----- nouveaux pictogrammes proposés ----- */
  /* le projecteur : un faisceau qui s'élargit vers un rond de lumière */
  projecteur: '<path d="M3 6.5 9 9v6l-6 2.5z"/><path d="M9 10.2 14 8M9 13.8 14 16"/><circle cx="17.5" cy="12" r="4"/>',
  /* le marque-page : un ruban de livre */
  marquePage: '<path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z"/>',
  /* quart de tour : une flèche courbe autour d'un rectangle */
  quartDeTour:
    '<rect x="4" y="9" width="9" height="11" rx="1.5"/><path d="M11 4.5a8 8 0 0 1 8.5 8.5M19.5 13l-2.2-2.4M19.5 13l2.3-2.2"/>',
  /* le bâton des nombres : une règle partagée en parts égales */
  baton: '<rect x="2.5" y="9" width="19" height="6" rx="1.5"/><path d="M6.3 9v6M10.1 9v6M13.9 9v6M17.7 9v6"/>',
  /* la tablette : un rectangle quadrillé aux coins arrondis */
  tablette: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M3.5 12h17M9.2 5.5v13M14.8 5.5v13"/>',
  /* compter par rangées : trois rangées et une flèche qui descend */
  rangees: '<path d="M3 6h12M3 12h12M3 18h12"/><path d="M19.5 4v15M17 16.5l2.5 2.5 2.5-2.5"/>',
};

/** Le pictogramme « nom » en SVG, prêt à poser dans un bouton (comme svg(nom) dans Glacis). */
function pictogramme(nom) {
  return `<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">${PICTOGRAMMES[nom] || ""}</svg>`;
}

/** La tuile illustrée d'une fonction ou d'un outil de Glacis (copie de TUILES_GLACIS, commun/tuiles.js).
 *  @param {string} identifiant  « atelier », « minuteur »… @param {string} taille  taille CSS (2.2rem par défaut) */
function tuileGlacis(identifiant, taille = "") {
  const dessin = TUILES_GLACIS[identifiant];
  const style = `--g1:${dessin.fond[0]};--g2:${dessin.fond[1]}${taille ? `;--taille:${taille}` : ""}`;
  return `<span class="tuile" style="${style}"><svg viewBox="0 0 64 64" aria-hidden="true">${dessin.dessin}</svg></span>`;
}

/** Vrai si l'ordinateur demande de réduire les mouvements : les animations passent alors directement à la fin. */
function mouvementsReduits() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Branche un choix segmenté : un clic choisit un bouton, le fond blanc glisse sous lui, puis « quandChoisi » reçoit
 *  la valeur (attribut data-valeur du bouton).
 *  @param {HTMLElement} segment  l'élément .segment @param {(valeur: string) => void} quandChoisi */
function brancherSegment(segment, quandChoisi) {
  const glisseur = document.createElement("span");
  glisseur.className = "glisseur";
  segment.prepend(glisseur);
  const placer = bouton => {
    glisseur.style.left = `${bouton.offsetLeft}px`;
    glisseur.style.width = `${bouton.offsetWidth}px`;
  };
  for (const bouton of segment.querySelectorAll("button")) {
    bouton.addEventListener("click", () => {
      for (const autre of segment.querySelectorAll("button"))
        autre.setAttribute("aria-pressed", String(autre === bouton));
      placer(bouton);
      quandChoisi(bouton.dataset.valeur);
    });
  }
  const choisi = segment.querySelector('button[aria-pressed="true"]') || segment.querySelector("button");
  requestAnimationFrame(() => placer(choisi));
}

/** Pose les pictogrammes demandés dans la page : tout élément <i data-picto="nom"> devient son dessin. */
function poserPictogrammes(racine = document) {
  for (const marque of racine.querySelectorAll("i[data-picto]")) marque.outerHTML = pictogramme(marque.dataset.picto);
}

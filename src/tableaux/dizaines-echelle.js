/* Boîtes de dix et éléments de numération, taille des dessins : après l'affichage, quand la zone a ses vraies dimensions,
   choisit la plus grande échelle (taille d'une case) qui fait tenir toutes les pièces, et la pose.
   Couche : fonctions (tableaux/).
   Données : lit la taille de la zone et les tailles relatives des pièces ; n'écrit que le style des images.
   Accroches : aucune.
   Pourquoi ainsi : sorti de dizaines.js pour tenir le plafond de taille de ce fichier ; deux fonctions libres qui reçoivent
     la zone et les pièces en argument (les tailles relatives viennent des pièces, rangées dans l'ordre des images), sans rien emprunter à dizaines.js. */

/** @typedef {{w: number, h: number, svg: string}} Dessin */
/** @typedef {{max?: number}} OptionsEchelle */

/** Pose les pièces d'une rangée simple dans la zone : essaie 1, 2, 3… pièces par rang et garde la plus grande échelle.
 *  @param {HTMLElement} zone @param {HTMLElement} cont @param {Dessin[]} items @param {OptionsEchelle} options */
function ajusterLesPieces(zone, cont, items, options) {
  const largeurTotale = zone.clientWidth,
    hauteurTotale = zone.clientHeight - (zone.querySelector(".dizainesTotal")?.offsetHeight || 0) - 8;
  const n = items.length,
    espace = 0.7;
  // on essaie 1, 2, 3… pièces par rang et on retient la plus grande échelle obtenue
  let best = 0;
  for (let parLigne = 1; parLigne <= n; parLigne++) {
    const rangs = [];
    for (let i = 0; i < n; i += parLigne) rangs.push(items.slice(i, i + parLigne));
    const larg = Math.max(
      ...rangs.map(
        niveauRang => niveauRang.reduce((total, piece) => total + piece.w, 0) + (niveauRang.length - 1) * espace
      )
    );
    const haut =
      rangs.reduce((total, niveauRang) => total + Math.max(...niveauRang.map(piece => piece.h)), 0) +
      (rangs.length - 1) * espace;
    const echelle = Math.min(largeurTotale / larg, hauteurTotale / haut);
    if (echelle > best) best = echelle;
  }
  // échelle retenue : jamais sous 6, jamais au-dessus de 110 (ou options.max), avec 4 % de marge
  const cote = Math.max(6, Math.min(best * 0.96, options.max || 110));
  cont.style.gap = espace * cote + "px";
  cont.querySelectorAll(".dizainesBoiteImage").forEach((element, i) => {
    element.style.width = items[i].w * cote + "px";
    element.style.height = items[i].h * cote + "px";
  });
}
/** Pose les groupes d'un nombre en blocs (une rangée par ordre) : cherche par dichotomie la plus grande échelle qui tient
 *  dans la hauteur de la zone. @param {HTMLElement} zone @param {HTMLElement} cont @param {Dessin[][]} groupes
 *  @param {OptionsEchelle} options */
function ajusterLesBlocs(zone, cont, groupes, options) {
  const largeurTotale = zone.clientWidth,
    hauteurTotale = zone.clientHeight - (zone.querySelector(".dizainesTotal")?.offsetHeight || 0) - 8,
    espace = 0.7;
  /** La hauteur totale des groupes pour une échelle donnée. @param {number} echelle @returns {number} */
  const hauteur = echelle => {
    let total = 0;
    for (const groupe of groupes) {
      let largeurGroupe = 0,
        hauteurGroupe = 0;
      for (const piece of groupe) {
        const w = piece.w * echelle;
        if (largeurGroupe && largeurGroupe + espace * echelle + w > largeurTotale) {
          total += hauteurGroupe + espace * echelle;
          largeurGroupe = 0;
          hauteurGroupe = 0;
        }
        largeurGroupe += (largeurGroupe ? espace * echelle : 0) + w;
        hauteurGroupe = Math.max(hauteurGroupe, piece.h * echelle);
      }
      total += hauteurGroupe;
    }
    return total + (groupes.length - 1) * espace * echelle * 1.4;
  };
  let minimum = 1,
    maximum = Math.min(options.max || 110, largeurTotale / Math.max(...groupes.flat().map(piece => piece.w)));
  for (let i = 0; i < 28; i++) {
    const mid = (minimum + maximum) / 2;
    if (hauteur(mid) <= hauteurTotale) minimum = mid;
    else maximum = mid;
  }
  const echelle = minimum * 0.97;
  cont.style.gap = espace * echelle * 1.4 + "px";
  cont.querySelectorAll(".dizainesBoites").forEach(niveauRang => (niveauRang.style.gap = espace * echelle + "px"));
  const pieces = groupes.flat();
  cont.querySelectorAll(".dizainesBoiteImage").forEach((element, i) => {
    element.style.width = pieces[i].w * echelle + "px";
    element.style.height = pieces[i].h * echelle + "px";
  });
}

export { ajusterLesPieces, ajusterLesBlocs };

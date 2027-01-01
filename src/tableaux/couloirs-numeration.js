/* Numération avec plusieurs nombres : le découpage en couloirs, qu'on les voie (« Séparer ») ou non (le fond commun). Pour des
   éléments de telle taille, dans des couloirs de telle hauteur : la plus grande case possible, combien d'éléments par ligne,
   et où commence chaque rang. La case est la même pour tous les nombres, et chaque rang commence au même endroit dans tous
   les couloirs (les dizaines sous les dizaines, les unités sous les unités), même quand chaque nombre a sa représentation.
   Un couloir est prévu pour dix éléments de chaque rang ; une dizaine cassée en met davantage : grilleDuBloc leur fait de la
   place sans changer la taille de la case, qui ne diminue que si un rang ne tient vraiment plus.
   Couche : fonctions (tableaux/).
   Données : aucune ; reçoit des tailles, rend des places.
   Accroches : aucune.
   Pourquoi ainsi : des lignes de une, deux, cinq ou dix se comptent d'un regard ; on prend le moins d'éléments par ligne que
     la hauteur permet, ce qui laisse la case la plus grande, puis des lignes de cinq là où la largeur reste libre. */

/** Le cadre où vivent les éléments d'un nombre, en pixels dans la zone : toute la zone, ou un couloir.
 *  @typedef {{x: number, y: number, w: number, h: number}} CadreDuNombre */
/** Les éléments d'un rang à prévoir dans un couloir : la taille de chacun (en cases) et combien il y en aura au plus.
 *  @typedef {{rang: string, w: number, h: number, combien: number}} RangAPrevoir */
/** Le bloc d'un rang dans un couloir : les éléments par ligne, la taille d'un élément, le début du bloc et la largeur qu'il
 *  peut occuper, en cases.
 *  @typedef {{parLigne: number, w: number, h: number, depart: number, largeur: number}} BlocDuRang */
/** Comment se rangent les éléments d'un bloc : combien par ligne, le haut de la première ligne et l'écart d'une ligne à la
 *  suivante, en cases. @typedef {{parLigne: number, haut: number, pas: number}} GrilleDuBloc */
/** Un couloir découpé : le blanc au-dessus de ses blocs (en cases) et le bloc de chaque rang.
 *  @typedef {{marge: number, blocs: Record<string, BlocDuRang>}} CouloirDecoupe */
/** Le découpage : la taille d'une case (px), commune, et chaque couloir.
 *  @typedef {{cote: number, couloirs: CouloirDecoupe[]}} DecoupageDesCouloirs */

/** Le blanc entre deux éléments, et entre deux rangs (en cases). */
const ECART_DES_ELEMENTS = 0.4,
  ECART_DES_RANGS = 1;
/** Les tailles de case permises (px), avant et après le zoom du dock. */
const CASE_AU_MOINS = 3,
  CASE_ORDINAIRE_AU_PLUS = 56,
  CASE_AU_PLUS = 160;
/** Des lignes qui se comptent d'un regard ; les unités vont toujours par cinq (ou dix) : deux lignes font une dizaine. */
const PAR_LIGNE = [1, 2, 5, 10],
  UNITES_PAR_LIGNE = [5, 10];
/** Les lignes d'un bloc trop rempli : par cinq, puis par dizaines entières. */
const LIGNES_LONGUES = [5, 10, 20, 30, 40, 50];

/** La hauteur d'un bloc, en cases. @param {RangAPrevoir} rang @param {number} parLigne */
const hauteurDuBloc = ({ h, combien }, parLigne) =>
  Math.ceil(combien / parLigne) * (h + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS;
/** La largeur d'un bloc, en cases. @param {RangAPrevoir} rang @param {number} parLigne */
const largeurDuBloc = ({ w, combien }, parLigne) =>
  Math.min(parLigne, combien) * (w + ECART_DES_ELEMENTS) - ECART_DES_ELEMENTS;

/** Les éléments par ligne de chaque rang de chaque couloir : le moins possible dans cette hauteur (dix si rien ne tient).
 *  @param {RangAPrevoir[][]} couloirs @param {number} hauteur en cases */
const lignesLesPlusCourtes = (couloirs, hauteur) =>
  couloirs.map(rangs =>
    rangs.map(rang => {
      const permises = rang.rang === "u" ? UNITES_PAR_LIGNE : PAR_LIGNE;
      return permises.find(parLigne => hauteurDuBloc(rang, parLigne) <= hauteur) || 10;
    })
  );

/** La place de chaque rang : le bloc le plus large de tous les couloirs. @param {RangAPrevoir[][]} couloirs @param {number[][]} parLigne */
const largeursDesRangs = (couloirs, parLigne) =>
  couloirs[0].map((_, i) => Math.max(...couloirs.map((rangs, place) => largeurDuBloc(rangs[i], parLigne[place][i]))));

/** La largeur de tous les rangs côte à côte. @param {number[]} largeurs */
const largeurTotale = largeurs =>
  largeurs.reduce((somme, largeur) => somme + largeur + ECART_DES_RANGS, -ECART_DES_RANGS);

/** Vrai si tout tient dans un couloir avec des cases de cette taille.
 *  @param {RangAPrevoir[][]} couloirs @param {CadreDuNombre} cadre @param {number} cote */
function toutTient(couloirs, cadre, cote) {
  const parLigne = lignesLesPlusCourtes(couloirs, cadre.h / cote),
    enHauteur = couloirs.every((rangs, place) =>
      rangs.every((rang, i) => hauteurDuBloc(rang, parLigne[place][i]) <= cadre.h / cote)
    );
  return enHauteur && largeurTotale(largeursDesRangs(couloirs, parLigne)) <= cadre.w / cote;
}

/** La plus grande case qui laisse tout tenir (plus la case est petite, plus il reste de place : on cherche par moitiés).
 *  @param {RangAPrevoir[][]} couloirs @param {CadreDuNombre} cadre @param {number} auPlus */
function plusGrandeCase(couloirs, cadre, auPlus) {
  let petite = CASE_AU_MOINS,
    grande = auPlus;
  if (toutTient(couloirs, cadre, grande)) return grande;
  while (grande - petite > 0.05) {
    const milieu = (petite + grande) / 2;
    if (toutTient(couloirs, cadre, milieu)) petite = milieu;
    else grande = milieu;
  }
  return petite;
}

/** Des lignes de cinq, des unités au rang le plus haut, tant que la largeur le permet.
 *  @param {RangAPrevoir[][]} couloirs @param {number[][]} parLigne modifié sur place @param {number} largeur en cases */
function allongerLesLignes(couloirs, parLigne, largeur) {
  for (let i = couloirs[0].length - 1; i >= 0; i--) {
    const avant = parLigne.map(lignes => lignes[i]);
    parLigne.forEach(lignes => (lignes[i] = Math.max(5, lignes[i])));
    if (largeurTotale(largeursDesRangs(couloirs, parLigne)) > largeur)
      parLigne.forEach((lignes, place) => (lignes[i] = avant[place]));
  }
}

/** Des lignes plus longues aux rangs où il y a plus d'éléments que prévu (dix-sept dizaines), si la largeur le permet. Le
 *  dernier rang a déjà toute la place qui reste : grilleDuBloc s'en charge.
 *  @param {RangAPrevoir[][]} pleins @param {number[][]} parLigne modifié sur place @param {number} hauteur en cases
 *  @param {number} largeur en cases @returns {boolean} faux si un rang ne tient toujours pas */
function allongerLesRangsPleins(pleins, parLigne, hauteur, largeur) {
  return pleins.every((rangs, place) =>
    rangs.slice(0, -1).every((rang, i) => {
      const avant = parLigne[place][i],
        longueur = [avant, ...LIGNES_LONGUES.filter(essai => essai > avant)].find(
          essai => hauteurDuBloc(rang, essai) <= hauteur
        );
      parLigne[place][i] = longueur || avant;
      return longueur !== undefined && largeurTotale(largeursDesRangs(pleins, parLigne)) <= largeur;
    })
  );
}

/** Découpe les couloirs : la case commune, puis les blocs de chaque nombre. La case ordinaire ne dépend pas des nombres ;
 *  agrandis au zoom, les éléments se serrent d'après ceux qui sont là, sans jamais se recouvrir. Trop nombreux pour leur
 *  couloir (une somme de deux grands nombres), ils rapetissent.
 *  @param {RangAPrevoir[][]} prevus les rangs de chaque nombre, du plus haut aux unités, avec la place à prévoir
 *  @param {RangAPrevoir[][]} poses les mêmes, avec les éléments posés
 *  @param {CadreDuNombre} cadre @param {number} zoom @returns {DecoupageDesCouloirs} */
function decouperLesCouloirs(prevus, poses, cadre, zoom) {
  const ordinaire = plusGrandeCase(prevus, cadre, CASE_ORDINAIRE_AU_PLUS),
    couloirs = zoom > 1 ? poses : prevus,
    laPlusGrande = zoom > 1 ? plusGrandeCase(poses, cadre, CASE_AU_PLUS) : ordinaire,
    pleins = couloirs.map((rangs, place) =>
      rangs.map((rang, i) => ({ ...rang, combien: Math.max(rang.combien, poses[place][i].combien) }))
    );
  let cote = Math.max(CASE_AU_MOINS, Math.min(ordinaire * zoom, laPlusGrande)),
    parLigne = lignesLesPlusCourtes(couloirs, cadre.h / cote);
  if (!allongerLesRangsPleins(pleins, parLigne, cadre.h / cote, cadre.w / cote)) {
    cote = plusGrandeCase(pleins, cadre, cote);
    parLigne = lignesLesPlusCourtes(pleins, cadre.h / cote);
  }
  const hauteur = cadre.h / cote;
  allongerLesLignes(pleins, parLigne, cadre.w / cote);
  const largeurs = largeursDesRangs(pleins, parLigne),
    decoupes = couloirs.map((rangs, place) => {
      const haute = Math.max(...rangs.map((rang, i) => hauteurDuBloc(rang, parLigne[place][i])));
      const blocs = rangs.map(({ rang, w, h, combien }, i) => {
        const depart = largeurs.slice(0, i).reduce((somme, largeur) => somme + largeur + ECART_DES_RANGS, 0);
        const derniere = i === rangs.length - 1; // le dernier rang a toute la place qui reste
        const largeur = derniere ? cadre.w / cote - depart : largeurs[i];
        return [rang, { parLigne: Math.min(parLigne[place][i], pleins[place][i].combien), w, h, depart, largeur }];
      });
      return { marge: Math.max(0, (hauteur - haute) / 2), blocs: Object.fromEntries(blocs) };
    });
  return { cote, couloirs: decoupes };
}

/** Range un bloc où il y a plus d'éléments que prévu (douze unités, une dizaine cassée) : il remonte d'abord dans le blanc
 *  du couloir, puis ses lignes s'allongent dans la largeur libre ; en dernier recours elles se serrent, sans jamais se
 *  cacher l'une l'autre.
 *  @param {BlocDuRang} bloc @param {number} combien @param {number} marge le blanc au-dessus, en cases
 *  @param {number} hauteur celle du couloir, en cases @returns {GrilleDuBloc} */
function grilleDuBloc(bloc, combien, marge, hauteur) {
  const pas = bloc.h + ECART_DES_ELEMENTS,
    auPlus = Math.floor((bloc.largeur + ECART_DES_ELEMENTS) / (bloc.w + ECART_DES_ELEMENTS)),
    hauteurAvec = (/** @type {number} */ parLigne) => Math.ceil(combien / parLigne) * pas - ECART_DES_ELEMENTS,
    choix = [bloc.parLigne, ...LIGNES_LONGUES.filter(parLigne => parLigne > bloc.parLigne && parLigne <= auPlus)],
    parLigne = choix.find(essai => hauteurAvec(essai) <= hauteur) || /** @type {number} */ (choix.at(-1)),
    libre = hauteur - hauteurAvec(parLigne);
  if (libre >= 0) return { parLigne, haut: Math.min(marge, libre), pas };
  const lignes = Math.ceil(combien / parLigne);
  return { parLigne, haut: 0, pas: Math.max(0, hauteur - bloc.h) / Math.max(1, lignes - 1) };
}

export { ECART_DES_ELEMENTS, decouperLesCouloirs, grilleDuBloc };

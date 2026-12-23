/* ACCUEIL À WIDGETS, la DISPOSITION : la grille de 4 × 4 cases, les cases que prend un widget à sa taille, un widget
   dans la grille, deux widgets qui se chevauchent, la première place libre, poser un widget en poussant les autres ;
   une disposition lue (dossier, ancienne version) est remise d'aplomb (verifier).
   Couche : fonctions (journee/), widgets. Membres du moteur (Widgets, widgets.js), qui les reprend à sa création ;
     des calculs sur les places, sans page ni données.
   Données : aucune ; la disposition est écrite par le moteur (Widgets.enregistrer).
   Accroches : aucune.
   Pourquoi ainsi : les calculs de places forment un tout ; à part, ils gardent widgets.js sous les 400 lignes de code
     (décembre 2026). Ses membres restent ceux de Widgets : qui importe widgets.js les a tous, comme avant. */

/** La grille de l'Accueil : 4 colonnes et 4 lignes de cases. */
const WG_COLS = 4,
  WG_LIGNES = 4;

/** @typedef {import("./widgets.js").WidgetsEntier} WidgetsEntier */
/** @typedef {import("./widgets.js").PlaceDeWidget} PlaceDeWidget */
/** @typedef {import("./widgets.js").CaseDeGrille} CaseDeGrille */
/** @typedef {import("./widgets.js").CasesDeWidget} CasesDeWidget */
/** Les membres (signatures, pour typer « this » des parties sans boucle).
 *  @typedef {{verifier(liste: PlaceDeWidget[]): PlaceDeWidget[],
 *    trier(liste: PlaceDeWidget[]): PlaceDeWidget[],
 *    dim(place: PlaceDeWidget): CasesDeWidget,
 *    dedans(place: PlaceDeWidget): boolean,
 *    chevauche(placeA: PlaceDeWidget, placeB: PlaceDeWidget): boolean,
 *    placeLibre(liste: PlaceDeWidget[], type: string, taille: string, preferee?: CaseDeGrille): ?CaseDeGrille,
 *    poser(liste: PlaceDeWidget[], place: PlaceDeWidget, quitte: CaseDeGrille): ?PlaceDeWidget[]}} MembresDeLaDisposition */
/** La disposition des widgets sur la grille (membres de Widgets) ; « satisfies » donne à « this » le moteur entier. */
const DISPOSITION_DES_WIDGETS = /** @type {MembresDeLaDisposition} */ (
  /** @satisfies {MembresDeLaDisposition & ThisType<WidgetsEntier>} */ ({
    /** Types connus, une seule fois chacun, tailles permises, dans la grille et sans chevauchement (sinon : première
     *  place libre).
     *  @param {PlaceDeWidget[]} liste @returns {PlaceDeWidget[]} */
    verifier(liste) {
      /** @type {PlaceDeWidget[]} */
      const acceptes = [];
      for (const placeLue of liste) {
        const definition = this.types[placeLue?.type];
        if (!definition || acceptes.some(autre => autre.type === placeLue.type)) continue;
        const place = {
          type: placeLue.type,
          x: Math.round(+placeLue.x) || 1,
          y: Math.round(+placeLue.y) || 1,
          taille: definition.tailles[placeLue.taille] ? placeLue.taille : definition.defaut,
        };
        if (!this.dedans(place) || acceptes.some(autre => this.chevauche(autre, place))) {
          const libre = this.placeLibre(acceptes, place.type, place.taille);
          if (!libre) continue;
          Object.assign(place, libre);
        }
        acceptes.push(place);
      }
      return this.trier(acceptes);
    },
    /** @param {PlaceDeWidget[]} liste @returns {PlaceDeWidget[]} */
    trier(liste) {
      return liste.sort((premier, second) => premier.y - second.y || premier.x - second.x);
    },
    /** Les cases que prend un widget à sa taille. @param {PlaceDeWidget} place @returns {CasesDeWidget} */
    dim(place) {
      return this.types[place.type].tailles[place.taille];
    },
    /** @param {PlaceDeWidget} place */
    dedans(place) {
      const [w, h] = this.dim(place);
      return place.x >= 1 && place.y >= 1 && place.x + w - 1 <= WG_COLS && place.y + h - 1 <= WG_LIGNES;
    },
    /** Dit si deux widgets se chevauchent. @param {PlaceDeWidget} placeA @param {PlaceDeWidget} placeB */
    chevauche(placeA, placeB) {
      const [largeurA, hauteurA] = this.dim(placeA),
        [largeurB, hauteurB] = this.dim(placeB);
      return (
        placeA.x < placeB.x + largeurB &&
        placeB.x < placeA.x + largeurA &&
        placeA.y < placeB.y + hauteurB &&
        placeB.y < placeA.y + hauteurA
      );
    },
    /** Première place où le widget tient sans recouvrir les autres ; « preferee » est essayée d'abord.
     *  @param {PlaceDeWidget[]} liste @param {string} type @param {string} taille @param {CaseDeGrille} [preferee]
     *  @returns {?CaseDeGrille} */
    placeLibre(liste, type, taille, preferee) {
      /** @type {CaseDeGrille[]} */
      const essais = preferee ? [preferee] : [];
      for (let y = 1; y <= WG_LIGNES; y++) for (let x = 1; x <= WG_COLS; x++) essais.push({ x, y });
      for (const essai of essais) {
        const place = { type: type, taille, x: essai.x, y: essai.y };
        if (this.dedans(place) && !liste.some(autre => autre.type !== type && this.chevauche(autre, place)))
          return { x: essai.x, y: essai.y };
      }
      return null;
    },
    /** Pose un widget (déplacé, agrandi ou ajouté) ; ceux qu'il recouvre vont à la place qu'il quitte, sinon à la
     *  première place libre.
     *  @param {PlaceDeWidget[]} liste @param {PlaceDeWidget} place @param {CaseDeGrille} quitte @returns {?PlaceDeWidget[]} */
    poser(liste, place, quitte) {
      if (!this.types[place.type] || !this.dedans(place)) return null;
      const fixes = [place],
        /** @type {PlaceDeWidget[]} */
        pousses = [];
      for (const autre of liste)
        if (autre.type !== place.type) (this.chevauche(autre, place) ? pousses : fixes).push(autre);
      for (const autre of pousses) {
        const place = this.placeLibre(fixes, autre.type, autre.taille, quitte);
        if (!place) return null;
        fixes.push({ ...autre, ...place });
      }
      return this.trier(fixes);
    },
  })
);

export { WG_COLS, WG_LIGNES, DISPOSITION_DES_WIDGETS };

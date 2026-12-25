/* =====================================================================
   ÉCRITURE CURSIVE SUR SEYÈS : niveau CP = majuscules bâtons
   (les minuscules restent en cursive Marelle ; les capitales sont tracées
   en bâtons, d'un trait de même épaisseur, hautes de 3 interlignes)
   Glyphes : grille de 10 unités de haut (0 = haut, 10 = ligne d'écriture).
   =====================================================================
   Couche : socle (coeur/). Emploie les préférences ; employé par les tableaux, les rituels et Préparer (écriture).
   Données : écrit la section « ecriture » des préférences : le seul module qui l'écrit.
   Accroches : annonce « ecriture:chargee » quand la police est prête. */
import { COULEURS_COMMUNES } from "./coeur-couleurs.js";
import { Crochets } from "./crochets.js";
import { esc } from "./page.js";
import { Prefs } from "./preferences.js";

/** Les majuscules bâtons : la largeur et le tracé de chacune. @type {Record<string, [number, string]>} */
const MAJ_BATON = {
  A: [8, "M0 10L4 0L8 10M1.45 6.4H6.55"],
  B: [6.2, "M0 10V0H3.3A2.45 2.5 0 0 1 3.3 5H0M3.3 5H3.6A2.6 2.5 0 0 1 3.6 10H0"],
  C: [7.6, "M7.4 2A4.2 5 0 1 0 7.4 8"],
  D: [7.2, "M0 0V10H2.7A4.5 5 0 0 0 2.7 0Z"],
  E: [5.8, "M5.8 0H0V10H5.8M0 5H4.8"],
  F: [5.6, "M5.6 0H0V10M0 5H4.6"],
  G: [7.8, "M7.4 2A4.2 5 0 1 0 7.8 6.4V5.4H4.8"],
  H: [7, "M0 0V10M7 0V10M0 5H7"],
  I: [0, "M0 0V10"],
  J: [5, "M5 0V7.3A2.5 2.6 0 0 1 0 7.6"],
  K: [6.4, "M0 0V10M6.4 0L0 6.2M2.1 4.2L6.4 10"],
  L: [5.4, "M0 0V10H5.4"],
  M: [9, "M0 10V0L4.5 7.2L9 0V10"],
  N: [7, "M0 10V0L7 10V0"],
  O: [9, "M0 5A4.5 5 0 1 0 9 5A4.5 5 0 1 0 0 5"],
  P: [6, "M0 10V0H3.3A2.7 2.7 0 0 1 3.3 5.4H0"],
  Q: [9, "M0 5A4.5 5 0 1 0 9 5A4.5 5 0 1 0 0 5M5.4 7.2L8.8 10.6"],
  R: [6.3, "M0 10V0H3.3A2.7 2.7 0 0 1 3.3 5.4H0M3 5.4L6.3 10"],
  S: [6.4, "M6 1.5C4.8-.4 .5-.3 .5 2.6C.5 5.3 6.4 4.6 6.4 7.5C6.4 10.6 1.2 10.6 0 8.4"],
  T: [7, "M0 0H7M3.5 0V10"],
  U: [7, "M0 0V6.4A3.5 3.6 0 0 0 7 6.4V0"],
  V: [8, "M0 0L4 10L8 0"],
  W: [11, "M0 0L2.75 10L5.5 2L8.25 10L11 0"],
  X: [7, "M0 0L7 10M7 0L0 10"],
  Y: [7, "M0 0L3.5 5.2L7 0M3.5 5.2V10"],
  Z: [7, "M0 0H7L0 10H7"],
};
/** Les accents des majuscules : la lettre de base et le nom de l'accent. @type {Record<string, [string, string]>} */
const MAJ_ACCENTS = {
  É: ["E", "aigu"],
  È: ["E", "grave"],
  Ê: ["E", "circ"],
  Ë: ["E", "trema"],
  À: ["A", "grave"],
  Â: ["A", "circ"],
  Ä: ["A", "trema"],
  Ç: ["C", "ced"],
  Î: ["I", "circ"],
  Ï: ["I", "trema"],
  Ô: ["O", "circ"],
  Ö: ["O", "trema"],
  Ù: ["U", "grave"],
  Û: ["U", "circ"],
  Ü: ["U", "trema"],
  Ÿ: ["Y", "trema"],
};
/** Un morceau d'une ligne : texte cursif (t) ou majuscule bâton dessinée (g, avec la marge gl à gauche et l'unité u) ; i :
 *  premier caractère ; x, w : position et largeur en px.
 *  @typedef {{i: number, x: number, w: number, texte: string, glyphe?: undefined, margeGauche?: undefined, unite?: undefined}
 *    | {i: number, x: number, w: number, glyphe: {w: number, trace: string}, margeGauche: number, unite: number, texte?: undefined}} MorceauDeLigne */
/** La mise en place d'une ligne : ses morceaux, sa largeur, la position du curseur après k caractères.
 *  @typedef {{parts: MorceauDeLigne[], w: number, caret: (k: number) => number}} DispositionDeLigne */
/** Ce que l'écriture cursive offre aux autres modules (décrit un par un plus bas). charge : la police est chargée.
 *  @typedef {{retablir: (etat: EtatDe<MembresDeLEcriture>) => void, NIVEAUX: Record<string, string>, niveau: () => string,
 *    baton: () => boolean, regler: (n: string) => void, contexteDeMesure: ?CanvasRenderingContext2D, charge?: boolean,
 *    _att?: Promise<unknown>, mesure: (texte: string, taillePolice: number) => number,
 *    glyphe: (caractere: string) => ?{w: number, trace: string},
 *    disposer: (texte: string, taillePolice: number, hauteurLettre: number, baton?: boolean) => DispositionDeLigne,
 *    bloc: (texte: string, taillePolice: number, gras?: boolean) => string,
 *    largeur: (texte: string, taillePolice: number, hauteurLettre: number) => number,
 *    couper: (texte: string, taillePolice: number, hauteurLettre: number, largeurMax: number) => string[],
 *    svg: (texte: string, departX: number, y: number, taillePolice: number, hauteurLettre: number,
 *      options?: {fill?: string, reste?: number, gras?: boolean}) => string}} MembresDeLEcriture */

/** L'écriture cursive (police Marelle) : chargement à la demande, réglages de la section « ecriture » des préférences.
 *  @type {MembresDeLEcriture & ThisType<MembresDeLEcriture>} */
const Ecriture = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {EtatDe<MembresDeLEcriture>} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  NIVEAUX: { cp: "CP : majuscules bâtons", ce: "CE1 et + : majuscules cursives" },
  /** Le niveau d'écriture choisi : « cp » ou « ce ». */
  niveau() {
    return Prefs.lire().ecriture?.niveau || "cp";
  },
  /** Vrai si les majuscules sont des bâtons (CP). */
  baton() {
    return this.niveau() === "cp";
  },
  /** Choisit le niveau d'écriture. @param {string} n */
  regler(n) {
    Prefs.ecrire({ ecriture: { ...(Prefs.lire().ecriture || {}), niveau: n } });
  },
  contexteDeMesure: null,
  /** Mesure la largeur d'un texte dans la police cursive. @param {string} texte @param {number} taillePolice */
  mesure(texte, taillePolice) {
    /* tant que la police Marelle n'est pas chargée, les mesures sont fausses : on redessine une fois chargée */
    if (!this.charge) {
      if (document.fonts.check("40px Marelle")) this.charge = true;
      else
        this._att ||= document.fonts.load("40px Marelle").then(() => {
          this.charge = true;
          Crochets.annoncer("ecriture:chargee"); // le tableau affiché se redessine avec la police (tableaux/tableaux.js)
        });
    }
    const contexte = /** @type {CanvasRenderingContext2D} */ (
      this.contexteDeMesure ||= document.createElement("canvas").getContext("2d")
    );
    contexte.font = `${taillePolice}px Marelle`;
    return contexte.measureText(texte).width;
  },
  /** Donne le dessin d'une majuscule bâton (avec son accent). @param {string} caractere */
  glyphe(caractere) {
    if (MAJ_BATON[caractere]) return { w: MAJ_BATON[caractere][0], trace: MAJ_BATON[caractere][1] };
    const accent = MAJ_ACCENTS[caractere];
    if (!accent) return null;
    const [largeur, trace] = MAJ_BATON[accent[0]],
      centreX = accent[0] === "C" ? 4.4 : largeur / 2;
    const glypheAccent = {
      aigu: `M${centreX - 0.7} -1.1L${centreX + 0.9} -2.8`,
      grave: `M${centreX - 0.9} -2.8L${centreX + 0.7} -1.1`,
      circ: `M${centreX - 1.4} -1.1L${centreX} -2.7L${centreX + 1.4} -1.1`,
      trema: `M${centreX - 1.3} -1.9h.01M${centreX + 1.3} -1.9h.01`,
      ced: `M${centreX} 10V11.2Q${centreX + 1.7} 11.3 ${centreX + 0.5} 12.7`,
    }[accent[1]];
    return { w: largeur, trace: trace + glypheAccent };
  },
  /** Mise en place d'une ligne : morceaux cursifs et majuscules bâtons, positions en px.
   *  @param {string} texte @param {number} taillePolice @param {number} hauteurLettre @param {boolean} [baton] */
  disposer(texte, taillePolice, hauteurLettre, baton = Ecriture.baton()) {
    const unite = 0.3 * hauteurLettre,
      margeGauche = 0.22 * hauteurLettre,
      margeDroite = 0.32 * hauteurLettre,
      /** @type {MorceauDeLigne[]} */
      parts = [];
    let x = 0,
      morceauCourant = "",
      debutMorceau = 0;
    /** Range le morceau de texte en cours dans la liste. */
    const pousser = () => {
      if (morceauCourant) {
        const w = this.mesure(morceauCourant, taillePolice);
        parts.push({ texte: morceauCourant, i: debutMorceau, x, w });
        x += w;
        morceauCourant = "";
      }
    };
    for (let i = 0; i < texte.length; i++) {
      const glypheBaton = baton ? this.glyphe(texte[i]) : null;
      if (glypheBaton) {
        pousser();
        const w = margeGauche + glypheBaton.w * unite + margeDroite;
        parts.push({ glyphe: glypheBaton, i, x, w, margeGauche, unite });
        x += w;
        debutMorceau = i + 1;
      } else {
        if (!morceauCourant) debutMorceau = i;
        morceauCourant += texte[i];
      }
    }
    pousser();
    return {
      parts,
      w: x,
      /** Donne la position du curseur après un nombre de caractères. */
      caret: (/** @type {number} */ k) => {
        for (const morceau of parts) {
          if (morceau.glyphe) {
            if (k <= morceau.i) return morceau.x;
            if (k === morceau.i + 1) return morceau.x + morceau.w;
          } else if (k >= morceau.i && k <= morceau.i + morceau.texte.length)
            return morceau.x + this.mesure(morceau.texte.slice(0, k - morceau.i), taillePolice);
        }
        return x;
      },
    };
  },
  /** Un bloc de cursive libre (tableau blanc) : lignes séparées par des retours, interligne 2,2 (boucles hautes et basses).
   *  @param {string} texte @param {number} taillePolice @param {boolean} [gras] */
  bloc(texte, taillePolice, gras = false) {
    const hauteurLettre = 0.48 * taillePolice,
      interligne = 2.2 * taillePolice,
      lignes = String(texte).split("\n"),
      largeurBloc = Math.ceil(
        Math.max(1, ...lignes.map(ligne => this.largeur(ligne, taillePolice, hauteurLettre))) + 0.3 * hauteurLettre
      ),
      hauteurBloc = Math.ceil(lignes.length * interligne);
    const ligneSvg = (/** @type {string} */ ligne, /** @type {number} */ indice) =>
      this.svg(ligne, 0, indice * interligne + 1.58 * taillePolice, taillePolice, hauteurLettre, { gras });
    return (
      `<svg class="ecritureDessin" width="${largeurBloc}" height="${hauteurBloc}" viewBox="0 0 ${largeurBloc} ${hauteurBloc}" ` +
      `style="overflow:visible;display:block">${lignes.map(ligneSvg).join("")}</svg>`
    );
  },
  /** La largeur d'un texte en cursive. @param {string} texte @param {number} taillePolice @param {number} hauteurLettre */
  largeur(texte, taillePolice, hauteurLettre) {
    return this.disposer(texte, taillePolice, hauteurLettre).w;
  },
  /** Découpe un texte en lignes qui tiennent dans la largeur donnée. Les espaces sont gardés (plusieurs espaces, ou en
   *  début de ligne : on « avance » dans les carreaux).
   *  @param {string} texte @param {number} taillePolice @param {number} hauteurLettre @param {number} largeurMax */
  couper(texte, taillePolice, hauteurLettre, largeurMax) {
    /** @type {string[]} */
    const out = [];
    /** @type {?string} */
    let cour = null;
    for (const mot of String(texte).split(" ")) {
      /** @type {string} */
      const e = cour == null ? mot : cour + " " + mot;
      if (cour != null && cour.trim() && this.largeur(e, taillePolice, hauteurLettre) > largeurMax) {
        out.push(cour.trimEnd());
        cour = mot;
      } else cour = e;
    }
    out.push(cour ?? "");
    return out;
  },
  /** Le SVG d'une ligne posée sur la ligne d'écriture y ; reste = nombre de caractères visibles.
   *  @param {string} texte @param {number} departX @param {number} y @param {number} taillePolice
   *  @param {number} hauteurLettre @param {{fill?: string, reste?: number, gras?: boolean}} [options] */
  svg(
    texte,
    departX,
    y,
    taillePolice,
    hauteurLettre,
    { fill = COULEURS_COMMUNES.encre, reste = Infinity, gras = false } = {}
  ) {
    const disposition = this.disposer(texte, taillePolice, hauteurLettre);
    let dessin = "";
    for (const morceau of disposition.parts) {
      if (morceau.glyphe) {
        if (morceau.i < reste)
          dessin +=
            `<path d="${morceau.glyphe.trace}" transform="translate(${departX + morceau.x + morceau.margeGauche} ${y - 10 * morceau.unite}) scale(${morceau.unite})" ` +
            `fill="none" stroke="${fill}" stroke-width="${(((gras ? 0.25 : 0.17) * hauteurLettre) / morceau.unite).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        continue;
      }
      const n = Math.max(0, Math.min(morceau.texte.length, reste - morceau.i)),
        vis = morceau.texte.slice(0, n),
        cach = morceau.texte.slice(n);
      const cache = cach ? `<tspan fill="transparent">${esc(cach)}</tspan>` : "";
      dessin +=
        `<text x="${departX + morceau.x}" y="${y}" font-family="Marelle" font-size="${taillePolice}" style="white-space:pre">` +
        `<tspan fill="${fill}">${esc(vis)}</tspan>${cache}</text>`;
    }
    return dessin;
  },
};

export { Ecriture };

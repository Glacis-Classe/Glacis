/* Numération, manipulation : le dessin des éléments posés sur le tapis et leurs couleurs : la couleur d'une unité (dont
   « Deux couleurs : 5 + 5 »), les couleurs gardées d'un paquet (dizaine, centaine, millier), le style d'un élément (avec le
   sens propre d'un paquet formé) et son dessin en cases.
   Couche : fonctions (tableaux/).
   Données : aucune (lit seulement les réglages de style, par styleBoites).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipulation.js (typé en strict, puis coupé) ; membres ajoutés à Manip par declarerPartie,
     comme les autres objets écrits en plusieurs fichiers. */
import { couleurDuRang, dessinCentaine, dessinDiz, dessinMillier, jeton, styleBoites } from "./dizaines.js";
import { Manip } from "./manipulation.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").StyleDeBoites} StyleDeBoites */
/** @typedef {import("./manipulation.js").DessinDeBloc} DessinDeBloc */
/** @typedef {import("./manipulation.js").DescriptionDeCouleurs} DescriptionDeCouleurs */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */

/** Les membres de Manip écrits dans ce fichier (le dessin et les couleurs des éléments). « this » y est Manip entier.
 *  @typedef {{
 *    couleurUnite: (style: StyleDeBoites, k?: number) => string, rangLibre: (items: ElementManip[]) => number,
 *    couleurValide: (teinte: unknown) => string | null,
 *    couleurDeLUnite: (style: StyleDeBoites, unite: DescriptionDeCouleurs | undefined) => string,
 *    couleursDeLaDizaine: (style: StyleDeBoites, couleurs: DescriptionDeCouleurs | undefined) => string[],
 *    couleursDeLaCentaine: (style: StyleDeBoites, couleurs: DescriptionDeCouleurs | undefined) => string[][],
 *    couleursDuMillier: (style: StyleDeBoites, couleurs: DescriptionDeCouleurs | undefined) => string[][][],
 *    desc: (bloc: ElementManip) => DescriptionDeCouleurs,
 *    normaliser: (liste: DescriptionDeCouleurs[]) => DescriptionDeCouleurs,
 *    styleDe: (bloc: ElementManip, style?: StyleDeBoites) => StyleDeBoites,
 *    dessinItem: (bloc: ElementManip, styleDesReglages?: StyleDeBoites) => DessinDeBloc,
 *    dessin: (rang: Rang, style?: StyleDeBoites, k?: number, teinte?: string | null) => DessinDeBloc}} MembresDuDessin */

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDuDessin & ThisType<ManipComplet>} */
const membresDuDessin = {
  /* taille d'une case (px) et dessin d'un élément, en cases */
  /* couleur d'une unité : celle des unités, ou la 2ᵉ couleur pour les 5 suivantes d'un groupe de dix (« Deux couleurs : 5 + 5 ») */
  couleurUnite(style, k = 0) {
    return style.cinq && k % 10 >= 5 ? style.couleur2 : couleurDuRang(style, "u");
  },
  /* rang (0 à 9) à donner à une nouvelle unité : le moins utilisé, pour compter « 5 d'une couleur, 5 de l'autre » */
  rangLibre(items) {
    const n = Array(10).fill(0);
    items.forEach(i => {
      if (i.rang === "u" && i.numero != null) n[i.numero % 10]++;
    });
    return n.indexOf(Math.min(...n));
  },
  /* ----- couleurs gardées (cs) et choisies (c) ----- */
  couleurValide(teinte) {
    return typeof teinte === "string" && /^#[0-9a-f]{3,8}$/i.test(teinte) ? teinte : null;
  },
  /* une unité décrite par u : son rang k (couleur des unités, 5 + 5) ou sa couleur */
  couleurDeLUnite(style, unite) {
    return (
      this.couleurValide(unite) || this.couleurUnite(style, Number.isInteger(unite) ? /** @type {number} */ (unite) : 0)
    );
  },
  /* les 10 couleurs des unités d'une dizaine décrite par cs (absent : la dizaine ordinaire, à la couleur des dizaines) */
  couleursDeLaDizaine(style, couleurs) {
    if (Array.isArray(couleurs)) return Array.from({ length: 10 }, (_, i) => this.couleurDeLUnite(style, couleurs[i]));
    const teinte = this.couleurValide(couleurs);
    if (teinte) return Array(10).fill(teinte);
    const couleurDiz = couleurDuRang(style, "d");
    return Array.from({ length: 10 }, (_, i) =>
      style.cinq && i >= 5 && style.repr !== "buchettes" ? style.couleur2 : couleurDiz
    );
  },
  /* 10 × 10 couleurs d'une centaine ; 10 × 10 × 10 d'un millier */
  couleursDeLaCentaine(style, couleurs) {
    if (Array.isArray(couleurs))
      return Array.from({ length: 10 }, (_, i) => this.couleursDeLaDizaine(style, couleurs[i] ?? null));
    const teinte = this.couleurValide(couleurs) || couleurDuRang(style, "c");
    return Array.from({ length: 10 }, () => Array(10).fill(teinte));
  },
  /** Les couleurs des cases d'un millier. */
  couleursDuMillier(style, couleurs) {
    if (Array.isArray(couleurs))
      return Array.from({ length: 10 }, (_, i) => this.couleursDeLaCentaine(style, couleurs[i] ?? null));
    const teinte = this.couleurValide(couleurs) || couleurDuRang(style, "m");
    return Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => Array(10).fill(teinte)));
  },
  /* description d'un élément, gardée par le paquet qu'il rejoint */
  desc(bloc) {
    if (bloc.rang === "u")
      return (
        this.couleurValide(bloc.couleur) || (Number.isInteger(bloc.numero) ? /** @type {number} */ (bloc.numero) : 0)
      );
    return bloc.couleurs ?? null;
  },
  /* 10 descriptions de la même couleur : la couleur seule */
  normaliser(liste) {
    return liste.every(couleurElement => this.couleurValide(couleurElement) && couleurElement === liste[0])
      ? liste[0]
      : liste;
  },
  /** Le style d'un élément : celui des réglages, avec le sens propre (« h » couché, « v » debout) d'une dizaine ou d'une
   *  centaine formée par un paquet, qui suit l'alignement de ses éléments (manipulation-paquets.js, sensDuPaquet). */
  styleDe(bloc, style = styleBoites()) {
    const sensPropre = (bloc.sens === "h" || bloc.sens === "v") && style.repr !== "monnaie";
    return sensPropre && bloc.sens !== style.sens ? { ...style, sens: /** @type {"h" | "v"} */ (bloc.sens) } : style;
  },
  /* dessin d'un élément du tableau, avec ses couleurs et son sens */
  dessinItem(bloc, styleDesReglages = styleBoites()) {
    const style = this.styleDe(bloc, styleDesReglages);
    if (bloc.rang === "u") return this.dessin("u", style, bloc.numero, this.couleurValide(bloc.couleur));
    if (bloc.couleurs == null || style.repr === "monnaie") return this.dessin(bloc.rang, style);
    if (bloc.rang === "d")
      return dessinDiz({ ...style, teintes: this.couleursDeLaDizaine(style, bloc.couleurs) }, 10, false);
    if (bloc.rang === "c") return dessinCentaine(style, this.couleursDeLaCentaine(style, bloc.couleurs));
    return dessinMillier(style, this.couleursDuMillier(style, bloc.couleurs));
  },
  /** Le dessin d'un bloc de ce rang (couleur et taille). */
  dessin(rang, style = styleBoites(), k = 0, teinte = null) {
    if (rang === "u" && style.repr === "buchettes")
      return dessinDiz(teinte ? { ...style, teintes: [teinte] } : style, 1, true);
    if (rang === "u" && style.repr === "monnaie") return dessinDiz(style, 1, true);
    if (rang === "u") {
      const couleurUnite = teinte || this.couleurUnite(style, k);
      return style.repr === "barre"
        ? {
            w: 1.2,
            h: 1.2,
            svg:
              `<svg viewBox="0 0 12 12"><rect x="1" y="3" width="8" height="8" fill="${couleurUnite}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".6"/>` +
              `<path d="M1 3l2-2h8l-2 2z" fill="${couleurUnite}" opacity=".65" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".4"/>` +
              `<path d="M9 3l2-2v8l-2 2z" fill="${couleurUnite}" opacity=".8" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".4"/></svg>`,
          }
        : {
            w: 1,
            h: 1,
            svg: `<svg viewBox="0 0 10 10">${jeton({ ...style, couleur: couleurUnite, cinq: false }, 0, 0, 0)}</svg>`,
          };
    }
    if (rang === "d") return dessinDiz(style, 10, false); // dans le sens choisi (debout / couché)
    if (rang === "c") return dessinCentaine(style);
    return dessinMillier(style);
  },
};
Manip.declarerPartie(membresDuDessin);

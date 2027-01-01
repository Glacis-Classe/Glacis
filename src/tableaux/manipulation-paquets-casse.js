/* Numération, manipulation : « Casser » (un élément du rang supérieur redevient 10 éléments du rang inférieur) : la forme
   que prend le paquet défait (les 10 éléments gardent leurs places dans le dessin du paquet, agrandi juste assez pour
   qu'ils ne se touchent plus), l'endroit où le poser, les couleurs gardées, et les places des 10 éléments dans le dessin
   de chaque rang (qui servent aussi à « Faire un paquet »).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipulation-paquets.js (typé en strict, puis coupé) ; membres ajoutés à Manip par
     declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { toast } from "../coeur/messages.js";
import { PATRON, styleBoites } from "./dizaines.js";
import { Manip, MANIP_INF } from "./manipulation.js";
import { nombrePrincipal } from "./provenance-des-elements.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { RANGS } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").Point} Point */
/** @typedef {import("./manipulation.js").StyleDeBoites} StyleDeBoites */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").EtatManip} EtatManip */
/** @typedef {import("./manipulation.js").DescriptionDeCouleurs} DescriptionDeCouleurs */
/** @typedef {import("./couloirs-numeration.js").CadreDuNombre} CadreDuNombre */
/** @typedef {import("./provenance-des-elements.js").Provenance} Provenance */
/** @typedef {import("./provenance-des-elements.js").ListeDeProvenances} ListeDeProvenances */

/** Les places des 10 éléments du rang inférieur dans le dessin de l'élément du rang supérieur : centres en fractions de
 *  sa boîte (pts), taille d'une place en fractions (largeurCase, hauteurCase) ; plat : la place n'a pas la forme de
 *  l'élément (plaques en couches du gros cube).
 *  @typedef {{pts: Point[], largeurCase: number, hauteurCase: number, plat: boolean}} PlacesDuDessin */
/** Un paquet défait : les coins des 10 éléments (en cases, depuis le coin du groupe) et la taille du groupe.
 *  @typedef {{pts: Point[], w: number, h: number}} FormeDuGroupe */
/** Ce que le dessin d'un élément peut avoir de propre quand il est posé : son rang, sa couleur ou ses couleurs.
 *  @typedef {{numero?: number, couleur?: string, couleurs?: DescriptionDeCouleurs}} CouleurDePlace */

/** Un des dix éléments d'un paquet, avant qu'on lui donne une place.
 *  @typedef {CouleurDePlace & {id: string, rang: Rang, nombre?: number, provenance?: ListeDeProvenances}} ElementDuPaquet */

/** Les membres de Manip écrits dans ce fichier (« Casser » et les places des éléments d'un paquet). « this » y est
 *  Manip entier.
 *  @typedef {{
 *    casser: (bloc: ElementManip, zone: HTMLElement) => unknown,
 *    formes: (sup: Rang, style?: StyleDeBoites, zone?: {w: number, h: number}) => FormeDuGroupe[],
 *    formeCasse: (sup: Rang, style?: StyleDeBoites, zone?: {w: number, h: number}, ecart?: number,
 *      grille?: boolean) => FormeDuGroupe | null,
 *    placeLibre: (items: ElementManip[], zone: HTMLElement, cadre: CadreDuNombre, formeChoisie: FormeDuGroupe,
 *      voulue: {x: number, y: number}) => [number, number, number],
 *    eclater: (etat: EtatManip, bloc: ElementManip, zone: HTMLElement) => string[],
 *    contenuDuPaquet: (bloc: ElementManip) => ElementDuPaquet[], partsDuPaquet: (bloc: ElementManip) => ElementManip[],
 *    couleurDeLElement: (inf: Rang, x: DescriptionDeCouleurs | undefined, i: number) => CouleurDePlace,
 *    aQui: (provenance: Provenance) => {nombre?: number, provenance?: ListeDeProvenances},
 *    places: (sup: Rang, style?: StyleDeBoites) => PlacesDuDessin,
 *    etendue: (sup: Rang, style: StyleDeBoites) => {x: number, y: number}}} MembresDeLaCasse */

/** L'agrandissement qui écarte deux éléments d'au moins `besoin` sur un axe (sans limite s'ils sont au même niveau).
 *  @param {number} distance @param {number} besoin @returns {number} */
function agrandissementPour(distance, besoin) {
  return distance > 1e-6 ? besoin / distance : Infinity;
}

/** Le plus petit agrandissement e tel que deux éléments voisins soient séparés d'au moins l'écart, en largeur ou en hauteur.
 *  @param {Point[]} centres @param {{w: number, h: number}} tailleInf @param {number} ecart @returns {number} */
function agrandissementMinimal(centres, tailleInf, ecart) {
  let e = 1;
  for (let i = 0; i < 10; i++)
    for (let j = i + 1; j < 10; j++) {
      const dx = Math.abs(centres[i][0] - centres[j][0]),
        dy = Math.abs(centres[i][1] - centres[j][1]);
      e = Math.max(
        e,
        Math.min(agrandissementPour(dx, tailleInf.w + ecart), agrandissementPour(dy, tailleInf.h + ecart))
      );
    }
  return e;
}

/** La grille la plus carrée qui tient dans la zone (5, 10, 2 ou 1 colonnes) : son nombre de colonnes.
 *  @param {{w: number, h: number}} tailleInf @param {number} ecart @param {{w: number, h: number}} zone @returns {number} */
function colonnesDeLaGrille(tailleInf, ecart, zone) {
  /** @type {{colonnes: number, note: number} | null} */
  let meilleur = null;
  for (const colonnes of [5, 10, 2, 1]) {
    const ligne = 10 / colonnes,
      w = colonnes * tailleInf.w + (colonnes - 1) * ecart,
      h = ligne * tailleInf.h + (ligne - 1) * ecart;
    const note = (w > zone.w ? 10 : 0) + (h > zone.h ? 10 : 0) + Math.abs(Math.log(w / h));
    if (!meilleur || note < meilleur.note - 1e-9) meilleur = { colonnes, note };
  }
  return /** @type {{colonnes: number, note: number}} */ (meilleur).colonnes;
}

/** Décrit les places des éléments d'un bloc (positions, tailles de case).
 *  @param {number} largeurZone @param {number} hauteurZone @param {(i: number) => Point} formeEssai le centre de la
 *  place i, dans le dessin @param {number} largeurCase @param {number} hauteurCase @param {boolean} [plat]
 *  @returns {PlacesDuDessin} */
function placesDuDessin(largeurZone, hauteurZone, formeEssai, largeurCase, hauteurCase, plat) {
  return {
    pts: Array.from({ length: 10 }, (_, i) => formeEssai(i)).map(
      ([x, y]) => /** @type {Point} */ ([x / largeurZone, y / hauteurZone])
    ),
    largeurCase: largeurCase / largeurZone,
    hauteurCase: hauteurCase / hauteurZone,
    plat: !!plat,
  };
}

/** La monnaie : pièces posées sur le billet, ou billets en pile, un peu décalés.
 *  @param {Rang} sup @returns {PlacesDuDessin} */
function placesDeLaMonnaie(sup) {
  if (sup === "d") return placesDuDessin(64, 34, i => [6.4 + (i % 5) * 12.8, 8.5 + Math.floor(i / 5) * 17], 12.8, 17); // pièces posées sur le billet
  const decalage = sup === "c" ? 0 : 4; // billets en pile, un peu décalés
  return placesDuDessin(
    sup === "c" ? 74 : 86,
    sup === "c" ? 40 : 54,
    i => [decalage + 37 + (i - 4.5) * 1.2, decalage + 20 + (i - 4.5) * 0.8],
    74,
    40
  );
}

/** Deux constellations de 5, l'une sous l'autre (debout) ou côte à côte.
 *  @param {boolean} vertical @returns {PlacesDuDessin} */
function placesEnConstellation(vertical) {
  return vertical
    ? placesDuDessin(
        34,
        74,
        i => {
          const [x, y] = PATRON[5][i % 5];
          return [2 + x, (i < 5 ? 2 : 42) + y];
        },
        10,
        10
      )
    : placesDuDessin(
        74,
        34,
        i => {
          const [x, y] = PATRON[5][i % 5];
          return [(i < 5 ? 2 : 42) + x, 2 + y];
        },
        10,
        10
      );
}

/** Dix bûchettes serrées, debout ou couchées. @param {StyleDeBoites} style @returns {PlacesDuDessin} */
function placesDesBuchettes(style) {
  const pas = 2.45,
    largeur = 9 * pas + 4.2;
  return style.sens === "v"
    ? placesDuDessin(largeur, 42, i => [2.1 + i * pas, 21], pas, 40)
    : placesDuDessin(42, largeur, i => [21, 2.1 + i * pas], 40, pas);
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDeLaCasse & ThisType<ManipComplet>} */
const membresDeLaCasse = {
  /** Casse un bloc en ses éléments (avec animation) dans la zone. */
  casser(bloc, zone) {
    const inf = MANIP_INF[bloc.rang];
    if (!inf) return toast(`Une ${RANGS[bloc.rang].singulier} ne se casse pas : c'est le plus petit élément.`, "warn");
    const copie = this.copieDe(bloc.id);
    /** @type {string[]} */
    let ids = [];
    this.ecrire(etat => {
      ids = this.eclater(etat, bloc, zone);
    });
    this.choisis.delete(bloc.id);
    this.apresOutil("casser");
    if (copie) this.animerCasse(copie, ids, bloc.rang, 0, this.styleDe(bloc));
  },
  /* forme d'un paquet défait : les 10 éléments gardent exactement leurs places dans le dessin du paquet (places), et le
     dessin est agrandi juste assez pour qu'ils ne se touchent plus : barre couchée → ligne de 10, barre debout →
     colonne de 10, boîte de dix → 2 × 5, constellations, fagot, plaque → 10 rangées… Renvoie les coins des 10 éléments
     (en cases, depuis le coin du groupe) et la taille du groupe, pour un écart g (en cases) entre éléments voisins.
     zone = {w, h} en cases : null si la forme ne tient pas. Sans forme (gros cube, pile de billets) : grille. */
  formes(sup, style = styleBoites(), zone = { w: 1e6, h: 1e6 }) {
    /* formes à essayer, de la plus aérée à la plus serrée, puis la grille la plus carrée qui tient (eclater garde la
       première qui trouve une place libre) */
    return /** @type {FormeDuGroupe[]} */ ([
      ...[0.35, 0.2, 0.1].map(ecart => this.formeCasse(sup, style, zone, ecart)).filter(Boolean),
      this.formeCasse(sup, style, zone, 0.35, true),
    ]);
  },
  /** Calcule la forme que prend un bloc cassé, pour un espacement donné. */
  formeCasse(sup, style = styleBoites(), zone = { w: 1e6, h: 1e6 }, ecart = 0.35, grille = false) {
    const tailleInf = this.dessin(/** @type {Rang} */ (MANIP_INF[sup]), style),
      tailleSup = this.dessin(sup, style),
      places = this.places(sup, style),
      dix = /** @param {(i: number) => Point} fabrique */ fabrique => Array.from({ length: 10 }, (_, i) => fabrique(i));
    /** Un groupe de points avec la largeur et la hauteur qu'il occupe. @param {Point[]} pts */
    const groupe = pts => ({
      pts,
      w: Math.max(...pts.map(point => point[0])) + tailleInf.w,
      h: Math.max(...pts.map(point => point[1])) + tailleInf.h,
    });
    if (!grille && !places.plat && !(style.repr === "monnaie" && sup !== "d")) {
      const centres = places.pts.map(
        ([fracX, fracY]) => /** @type {Point} */ ([fracX * tailleSup.w, fracY * tailleSup.h])
      );
      /* plus petit agrandissement e tel que deux éléments voisins soient séparés d'au moins g, en largeur ou en hauteur */
      const e = agrandissementMinimal(centres, tailleInf, ecart);
      const minX = Math.min(...centres.map(point => point[0])),
        minY = Math.min(...centres.map(point => point[1])),
        formeChoisie = groupe(centres.map(([x, y]) => /** @type {Point} */ ([(x - minX) * e, (y - minY) * e])));
      return formeChoisie.w <= zone.w && formeChoisie.h <= zone.h ? formeChoisie : null;
    }
    if (!grille) return null;
    const colonnes = colonnesDeLaGrille(tailleInf, ecart, zone);
    return groupe(dix(i => [(i % colonnes) * (tailleInf.w + ecart), Math.floor(i / colonnes) * (tailleInf.h + ecart)]));
  },
  /* où poser le groupe d'un paquet défait (taille formeChoisie, en cases) : à la place voulue si elle est libre, sinon
     à la place libre la plus proche (celle qui recouvre le moins les autres éléments), sans sortir du cadre de son
     nombre ; renvoie [x, y, recouvrement] (recouvrement : surface recouverte, 0 si la place est libre) */
  placeLibre(items, zone, cadre, formeChoisie, { x, y }) {
    const cote = this.caseZ(zone),
      styles = stylesDesNombres(),
      w = formeChoisie.w * cote,
      h = formeChoisie.h * cote,
      marge = cote * 0.35,
      minX = cadre.x + 4,
      minY = cadre.y + 4,
      maxX = Math.max(minX, cadre.x + cadre.w - 4 - w),
      maxY = Math.max(minY, cadre.y + Math.max(40, cadre.h) - h);
    const occ = items.map(i => {
      const taille = this.dessinItem(i, styles);
      return [i.x * zone.clientWidth, i.y * zone.clientHeight, taille.w * cote, taille.h * cote];
    });
    /** Mesure à quel point une position gêne les blocs déjà placés. @param {number} candX @param {number} candY */
    const cout = (candX, candY) =>
      occ.reduce(
        (total, [occX, occY, occL, occH]) =>
          total +
          Math.max(0, Math.min(candX + w + marge, occX + occL) - Math.max(candX - marge, occX)) *
            Math.max(0, Math.min(candY + h + marge, occY + occH) - Math.max(candY - marge, occY)),
        0
      ) *
        1000 +
      Math.hypot(candX - x, candY - y);
    let meilleur = /** @type {Point} */ ([Math.max(minX, Math.min(maxX, x)), Math.max(minY, Math.min(maxY, y))]),
      best = cout(...meilleur);
    /** Le résultat de la recherche : la meilleure place et le nombre de chevauchements. */
    const fini = () =>
      /** @type {[number, number, number]} */ ([
        meilleur[0],
        meilleur[1],
        Math.floor((best - Math.hypot(meilleur[0] - x, meilleur[1] - y)) / 1000),
      ]);
    if (best < 1000 + Math.hypot(meilleur[0] - x, meilleur[1] - y)) return fini(); // la place de l'élément cassé est libre
    const pas = Math.max(cote / 2, Math.max(zone.clientWidth, zone.clientHeight) / 96);
    for (let candY = minY; candY <= maxY; candY += pas)
      for (let candX = minX; candX <= maxX; candX += pas) {
        const k = cout(candX, candY);
        if (k < best) {
          best = k;
          meilleur = [candX, candY];
        }
      }
    return fini();
  },
  /* remplace l'élément par 10 éléments du rang inférieur, disposés selon la forme du paquet (formeCasse), à sa place ou
     à la place libre la plus proche ; les unités gardent leur rang dans la dizaine (couleurs) ; renvoie leurs identifiants */
  eclater(etat, bloc, zone) {
    const inf = MANIP_INF[bloc.rang];
    if (!inf) return [];
    const cote = this.caseZ(zone),
      largeurZone = zone.clientWidth,
      hauteurZone = zone.clientHeight,
      cadre = this.cadreDuNombre(zone, this.placeDuNombre(bloc)),
      bas = Math.max(40, cadre.h);
    const k = etat.items.findIndex(i => i.id === bloc.id);
    if (k < 0) return [];
    etat.items.splice(k, 1);
    /* la forme la plus aérée qui trouve une place libre ; sinon celle qui recouvre le moins */
    /** @type {FormeDuGroupe | undefined} */
    let formeChoisie;
    /** @type {number} */
    let departX;
    /** @type {number} */
    let departY;
    let rec = Infinity;
    const styleDuBloc = this.styleDe(bloc);
    for (const formeEssai of this.formes(bloc.rang, styleDuBloc, { w: (cadre.w - 8) / cote, h: (bas - 8) / cote })) {
      const [candX, candY, chevauchements] = this.placeLibre(etat.items, zone, cadre, formeEssai, {
        x: bloc.x * largeurZone,
        y: bloc.y * hauteurZone,
      });
      if (chevauchements < rec) {
        [formeChoisie, departX, departY, rec] = [formeEssai, candX, candY, chevauchements];
      }
      if (!chevauchements) break;
    }
    const sensGarde = inf === "d" && styleDuBloc.sens !== this.styleDuNombreDe(bloc).sens ? { sens: bloc.sens } : {},
      contenu = this.contenuDuPaquet(bloc);
    /** @type {FormeDuGroupe} */ (formeChoisie).pts.forEach(([candX, candY], i) => {
      etat.items.push({
        ...contenu[i],
        x: Math.min(0.97, (departX + candX * cote) / largeurZone),
        y: Math.min(0.95, (departY + candY * cote) / hauteurZone),
        ...sensGarde,
      });
    });
    return contenu.map(element => element.id);
  },
  /** Les dix éléments d'un paquet, avec un nouvel identifiant : chacun reprend la couleur gardée à sa place et le nombre
   *  d'où il vient ; un élément ordinaire donne des éléments ordinaires. */
  contenuDuPaquet(bloc) {
    const rang = /** @type {Rang} */ (MANIP_INF[bloc.rang]),
      { couleurs } = bloc,
      provenance = this.provenanceDe(bloc);
    return Array.from({ length: 10 }, (_, i) => ({
      id: this.id(),
      rang,
      ...this.couleurDeLElement(
        rang,
        Array.isArray(couleurs) ? (couleurs[i] ?? null) : this.couleurValide(couleurs),
        i
      ),
      ...this.aQui(Array.isArray(provenance) ? provenance[i] : provenance),
    }));
  },
  /** Un paquet fait d'éléments de plusieurs nombres, défait jusqu'à ce que chaque part n'ait qu'un nombre ; un élément qui
   *  n'en a qu'un reste entier. */
  partsDuPaquet(bloc) {
    if (!Array.isArray(this.provenanceDe(bloc))) return [bloc];
    return this.contenuDuPaquet(bloc).flatMap(part => this.partsDuPaquet({ ...part, x: bloc.x, y: bloc.y }));
  },
  /* à quel nombre est un élément qui sort d'un paquet, ou un paquet qu'on forme : rien à écrire pour le premier nombre */
  aQui(provenance) {
    const nombre = nombrePrincipal(provenance);
    return { ...(nombre ? { nombre } : {}), ...(Array.isArray(provenance) ? { provenance } : {}) };
  },
  /* la couleur gardée pour le i-ème élément d'un paquet défait : une unité garde sa couleur ou son numéro */
  couleurDeLElement(inf, x, i) {
    if (inf === "u" && this.couleurValide(x)) return { numero: i, couleur: /** @type {string} */ (x) };
    if (inf === "u") return { numero: Number.isInteger(x) ? /** @type {number} */ (x) : i };
    return x != null ? { couleurs: x } : {};
  },
  /* ---------- animation du paquet et de la casse ---------- */
  /* places des 10 éléments du rang inférieur dans le dessin de l'élément sup (d, c, m) : centres en fractions de sa boîte,
     taille d'une place (largeurCase, hauteurCase, fractions) ; plat : la place n'a pas la forme de l'élément (plaques en couches du gros cube) */
  places(sup, style = styleBoites()) {
    const places = placesDuDessin;
    if (style.repr === "monnaie") return placesDeLaMonnaie(sup);
    const vertical = style.sens === "v";
    if (sup === "c") {
      const taille = this.dessin("d", style); // dix rangées de la plaque (dizaines debout : dix colonnes)
      return taille.h > taille.w
        ? places(102, 102, i => [6 + i * 10, 51], 10, 100)
        : places(102, 102, i => [51, 6 + i * 10], 100, 10);
    }
    if (sup === "m") return places(102, 102, i => [41, 25 + i * 8], 80, 8, true); // dix couches de la face avant du gros cube
    if (style.repr === "barre")
      return vertical ? places(14, 104, i => [6, 8 + i * 10], 10, 10) : places(104, 14, i => [6 + i * 10, 8], 10, 10);
    if (style.repr === "perles")
      return vertical ? places(12, 106, i => [6, 8 + i * 10], 10, 10) : places(106, 12, i => [8 + i * 10, 6], 10, 10);
    if (style.repr === "buchettes") return placesDesBuchettes(style);
    if (style.repr === "constellation") return placesEnConstellation(vertical);
    /* boîte de dix (et jetons, carrés, cœurs…) : 2 rangées de 5, ou 2 colonnes de 5 debout */
    return vertical
      ? places(22, 52, i => [6 + Math.floor(i / 5) * 10, 6 + (i % 5) * 10], 10, 10)
      : places(52, 22, i => [6 + (i % 5) * 10, 6 + Math.floor(i / 5) * 10], 10, 10);
  },
  /** Sur quelle longueur les places du paquet s'étalent, en largeur et en hauteur (en cases) : une barre couchée
   *  s'étale en largeur, un fagot de bûchettes debout aussi (ses tiges sont côte à côte). @returns {{x: number, y: number}} */
  etendue(sup, style) {
    const places = this.places(sup, style),
      taille = this.dessin(sup, style),
      ecart = /** @param {0 | 1} indice */ indice =>
        Math.max(...places.pts.map(point => point[indice])) - Math.min(...places.pts.map(point => point[indice]));
    return { x: ecart(0) * taille.w, y: ecart(1) * taille.h };
  },
};
Manip.declarerPartie(membresDeLaCasse);

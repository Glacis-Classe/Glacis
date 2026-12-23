/* Atelier, fiches de la banque : fabriquer les pages d'un modèle de la banque (un thème = une fiche A5 et une fiche A4),
   les poser sur la grille et contrôler qu'elles tiennent dans la page.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier.js, banque.js (les thèmes), coeur/ (page)
     et eleves/eleves-et-appel.js (niveauxClasse).
   Données : rien ne s'enregistre ici : les thèmes viennent de banque*.js (AtelierBanque), les fiches de la banque ne changent jamais.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.banque() (atelier.js) appelle ficheDeLaBanque au premier emploi.
   Pourquoi ainsi : un texte sans hauteur est mesuré comme la page le dessinera, et tout tombe sur la grille (multiples de 4 mm) ;
     chaque page est contrôlée, dessinée hors de l'écran, pour que les essais voient ce qui sort de la page ou se chevauche. */

import { Atelier } from "./atelier.js";
import { AtelierBanque } from "./banque.js";
import { html } from "../coeur/page.js";
import { niveauxClasse } from "../eleves/eleves-et-appel.js";

/** Un bloc d'un thème : sa consigne, son icône, ses objets [type, dx, dy, largeur, hauteur, réglages] et l'écart qui suit.
 *  @typedef {{ consigne?: string, i?: string, gap?: number,
 *    objets?: import("./banque.js").ObjetDeBloc[] }} BlocDeFiche */
/** Ce que rend la fonction d'un thème : ses blocs (ou ses pages de blocs), et parfois sa note.
 *  @typedef {{ blocs: BlocDeFiche[] | BlocDeFiche[][], note?: string | ((contexte: { a4: boolean }) => string) }} SortieDeTheme */
/** Un thème de la banque : ce qui classe la fiche et la fonction qui donne ses blocs (ou ses pages, ou {blocs, note}).
 *  @typedef {{ id: string, niveau: string, domaine: string, sous?: string, titre: string,
 *    note?: string | ((contexte: { a4: boolean }) => string),
 *    fabriquer: (contexte: import("./banque.js").FormatDeBanque) => SortieDeTheme | BlocDeFiche[] | BlocDeFiche[][] }} ThemeDeBanque */
/** Le cadre utile d'une page (millimètres) : où commence et finit ce qu'on peut poser.
 *  @typedef {{ x: number, y: number, W: number, H: number }} SocleDePage */
/** Ce qui crée un élément de la page : sorte, position, taille, réglages.
 *  @typedef {(type: string, x: number, y: number, w: number, h: number,
 *    plus?: Partial<import('./atelier.js').ReglagesDElement>) => import('./atelier.js').ElementAtelier} PoseurDElement */
/** Le compte des consignes numérotées d'une fiche.
 *  @typedef {{ n: number }} NumeroDeConsigne */
/** Un élément vu à l'écran, en millimètres, pour contrôler qu'il tient dans la page.
 *  @typedef {{ e: import('./atelier.js').ElementAtelier, x: number, y: number, w: number, h: number }} BoiteControlee */

const PARTIE_DES_FICHES_DE_LA_BANQUE = {
  /** Une fiche de la banque : un thème à un format (« a5 » ou « a4 »), avec sa note pour l'enseignant (Atelier.banque).
   *  @returns {import('./atelier-fiches-liste.js').ModeleDeLaBanque} */
  ficheDeLaBanque: (/** @type {ThemeDeBanque} */ theme, /** @type {string} */ fmt) => {
    const sortie = Atelier.sortie(theme, fmt),
      noteBrute = sortie.note ?? theme.note,
      note = (typeof noteBrute === "function" ? noteBrute({ a4: fmt === "a4" }) : noteBrute) ?? "";
    return {
      id: theme.id,
      niveau: theme.niveau,
      domaine: theme.domaine,
      sous: theme.sous,
      titre: theme.titre,
      note,
      fmt,
      fabriquer: () => Atelier.pagesTheme(theme, fmt),
    };
  },
  /* ---------- banque de fiches (atelier/banque*.js) : un thème = une fiche A5 et une fiche A4 ---------- */
  NIV: AtelierBanque.NIVEAUX,
  PARTIES: AtelierBanque.PARTIES,
  DEPART: "ma-cp-nombres-20",
  /** @returns {number} */
  auCranSuperieur: (/** @type {number} */ valeur) => Math.ceil(valeur / 4 - 1e-6) * 4,

  c2d: /** @type {CanvasRenderingContext2D} */ (document.createElement("canvas").getContext("2d")),

  /* hauteur (mm) d'un texte posé sur la fiche, comme .atelierTexte le dessine : retour à la ligne aux espaces, interligne 1,25 */
  /** @returns {number} */
  hauteurTexte(
    /** @type {string} */ texte,
    /** @type {number} */ corps,
    /** @type {number} */ w,
    gras = false,
    numero = 0,
    interligne = 1.25
  ) {
    const pixels = (corps * 96) / 72,
      largeurPx = w * Atelier.PX * 0.97;
    Atelier.c2d.font = `${gras ? "700 " : ""}${pixels}px "Glacis Lecture", sans-serif`;
    const esp = Atelier.c2d.measureText(" ").width;
    let n = 0;
    String(texte)
      .split("\n")
      .forEach((par, i) => {
        let x = i === 0 && numero ? pixels * 1.75 : 0,
          nombreLignes = 1,
          vide = !x;
        for (const mot of par.split(" ")) {
          const largeurMot = Atelier.c2d.measureText(mot).width;
          if (!vide && x + esp + largeurMot > largeurPx) {
            nombreLignes++;
            x = largeurMot;
          } else {
            x += (vide ? 0 : esp) + largeurMot;
          }
          vide = false;
        }
        n += nombreLignes;
      });
    return (n * corps * (+interligne || 1.25) * 25.4) / 72;
  },

  /* une page de fiche à partir des blocs d'un thème : en-tête (prénom, date, titre), consignes numérotées et leur icône,
     objets placés sous la consigne ; un texte sans hauteur est mesuré ; tout tombe sur la grille (multiples de 4 mm) */
  /* typographie française des fiches de la banque : espace insécable devant ? ! : ; » et après « (pas de « ? » seul en début de ligne) */
  /** @returns {string} */
  insec: (/** @type {string} */ texte) =>
    typeof texte === "string" ? texte.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : texte,

  /** Compose une page de fiche à partir de ses blocs (titre, consignes, objets).
   *  @returns {import('./atelier.js').PageAtelier} */
  composer(
    /** @type {string} */ fmt,
    /** @type {string} */ titre,
    /** @type {BlocDeFiche[]} */ blocs,
    k = 0,
    /** @type {NumeroDeConsigne} */ numero = { n: 0 }
  ) {
    const socle = Atelier.socle(fmt),
      els = /** @type {import('./atelier.js').ElementAtelier[]} */ ([]),
      estA4 = fmt === "a4",
      /** Crée un élément de la page. */
      element = /** @type {PoseurDElement} */ (
        (type, x, y, w, h, plus = {}) => {
          const nouvelElement = /** @type {import('./atelier.js').ElementAtelier} */ ({
            id: "e" + Atelier.compteur++,
            type,
            x,
            y,
            w,
            h,
            ...structuredClone(Atelier.TYPES[type].base),
            ...plus,
          });
          els.push(nouvelElement);
          return nouvelElement;
        }
      );
    let y = socle.y;
    if (!k) {
      element("texte", socle.x, y, socle.W, 8, {
        texte: "Prénom : " + ".".repeat(estA4 ? 40 : 26) + "      Date : " + ".".repeat(estA4 ? 30 : 20),
        taille: 11,
        couleur: Atelier.GRIS,
      });
      y += 8;
    }
    const corps = estA4 ? 20 : 17,
      titrePage = k ? titre + " (suite)" : titre,
      hauteurTitre = Atelier.auCranSuperieur(Atelier.hauteurTexte(titrePage, corps, socle.W, true));
    element("texte", socle.x, y, socle.W, hauteurTitre, {
      texte: titrePage,
      taille: corps,
      gras: true,
      couleur: Atelier.COUL[1],
    });
    y += hauteurTitre + 4;
    for (const bloc of blocs) {
      if (bloc.consigne) y = Atelier.poserLaConsigne(bloc, socle, y, element, numero);
      y += Atelier.poserLesObjets(bloc.objets || [], socle, y, element) + (bloc.gap ?? 8);
    }
    Atelier.suivre(els);
    return { elements: els };
  },
  /** Pose la consigne numérotée d'un bloc et son icône ; rend la hauteur où poser la suite. @returns {number} */
  poserLaConsigne(
    /** @type {BlocDeFiche} */ bloc,
    /** @type {SocleDePage} */ socle,
    /** @type {number} */ y,
    /** @type {PoseurDElement} */ element,
    /** @type {NumeroDeConsigne} */ numero
  ) {
    const consigne = Atelier.insec(/** @type {string} */ (bloc.consigne)),
      hauteurConsigne = Atelier.hauteurTexte(consigne, 13, socle.W - 8, true, 1),
      elementConsigne = element("consigne", socle.x + 8, y, socle.W - 8, Atelier.auCranSuperieur(hauteurConsigne), {
        texte: consigne,
        numero: ++numero.n,
      });
    element("icone", socle.x, y, 6, 6, { i: bloc.i || "ecris", attache: elementConsigne.id });
    return y + Atelier.auCranSuperieur(hauteurConsigne + 2);
  },
  /** Pose les objets d'un bloc (un texte sans hauteur prend celle de ses lignes) ; rend la hauteur du bloc, au cran
   *  supérieur. @returns {number} */
  poserLesObjets(
    /** @type {NonNullable<BlocDeFiche["objets"]>} */ objets,
    /** @type {SocleDePage} */ socle,
    /** @type {number} */ y,
    /** @type {PoseurDElement} */ element
  ) {
    let h = 0;
    for (const [type, decalageX, decalageY, largeur, hauteurObjet, plus] of objets) {
      const proprietes =
        type === "texte" ? { ...plus, texte: Atelier.insec(/** @type {string} */ (plus.texte)) } : plus;
      const objet = element(type, socle.x + decalageX, y + decalageY, largeur, hauteurObjet, proprietes);
      Atelier.taille(objet);
      if (Atelier.estTexte(objet) && !hauteurObjet)
        objet.h = Atelier.auCranSuperieur(
          Atelier.hauteurTexte(objet.texte, objet.taille, largeur, objet.gras, objet.numero, objet.interligne)
        );
      h = Math.max(h, decalageY + objet.h + (objet.type === "figure" && objet.cotes ? 6 : 0));
    }
    return Atelier.auCranSuperieur(h);
  },

  /* un thème donne ses pages (le résultat de sa fonction : des blocs, une liste de pages, ou {blocs, note}) */
  /** @returns {SortieDeTheme} */
  sortie: (/** @type {ThemeDeBanque} */ theme, /** @type {string} */ fmt) => {
    const sortie = theme.fabriquer({ a4: fmt === "a4", fmt, W: Atelier.socle(fmt).W });
    return Array.isArray(sortie) ? { blocs: sortie } : sortie;
  },

  /** Fabrique les pages d'un modèle de la banque. @returns {import('./atelier.js').PageAtelier[]} */
  pagesTheme(/** @type {ThemeDeBanque} */ theme, /** @type {string} */ fmt) {
    const { blocs: blocs } = Atelier.sortie(theme, fmt),
      pages = /** @type {BlocDeFiche[][]} */ (Array.isArray(blocs[0]) ? blocs : [blocs]),
      numero = { n: 0 };
    return pages.map((blocsPage, indice) => Atelier.composer(fmt, theme.titre, blocsPage, indice, numero));
  },

  /* le rangement d'une fiche (banque ou Mes fiches) en clair : « CP · Maths · Nombres » */
  /** @returns {string} */
  libelle: (/** @type {string} */ niveau, /** @type {string} */ dom, /** @type {string | undefined} */ sous) =>
    [niveau, dom ? AtelierBanque.court(dom) : "", dom && sous ? Atelier.PARTIES[dom]?.[sous] : ""]
      .filter(Boolean)
      .join(" · "),

  /** @returns {string} */
  niveauDeDepart: () => {
    const niveaux = niveauxClasse();
    return Atelier.NIV.includes(niveaux[0]) ? niveaux[0] : "CP";
  },

  /* essais : chaque page dessinée hors de l'écran, à sa vraie taille ; signale ce qui sort de la zone utile ou se chevauche
     (ce qui est posé DANS un quadrillage ou un cadre rectangulaire est voulu : un modèle à reproduire, une case, un tableau) */
  /** @returns {string[]} */
  controler(/** @type {import('./atelier.js').PageAtelier[]} */ pages, /** @type {string} */ fmt) {
    const zone = document.createElement("div"),
      socle = Atelier.socle(fmt),
      problemes = /** @type {string[]} */ ([]);
    zone.style.cssText = "position:fixed;left:-4000px;top:0;visibility:hidden";
    document.body.append(zone);
    pages.forEach((/** @type {import('./atelier.js').PageAtelier} */ page, /** @type {number} */ indice) => {
      zone.innerHTML = html`${Atelier.pageNue(page, fmt)}`;
      const pageVue = /** @type {Element} */ (zone.firstElementChild),
        rectPage = pageVue.getBoundingClientRect(),
        pixelsParMm = rectPage.width / Atelier.FORMATS[fmt].w;
      const boites = [...pageVue.querySelectorAll(".atelierElement")].map((/** @type {HTMLElement} */ elementVu) => {
        const e = /** @type {import('./atelier.js').ElementAtelier} */ (
            page.elements.find(element => element.id === elementVu.dataset.id)
          ),
          rect = elementVu.getBoundingClientRect(),
          avecCotes = e.type === "figure" && e.cotes;
        return {
          e,
          x: (rect.left - rectPage.left) / pixelsParMm,
          y: (rect.top - rectPage.top) / pixelsParMm,
          w: rect.width / pixelsParMm + (avecCotes && e.forme !== "segment" && e.forme !== "cercle" ? 12 : 0),
          h: rect.height / pixelsParMm + (avecCotes ? 6 : 0),
        };
      });
      const nom = (/** @type {BoiteControlee} */ boite) =>
        boite.e.type + (Atelier.estTexte(boite.e) ? ` « ${String(boite.e.texte).slice(0, 24)} »` : "");
      for (const boite of boites)
        if (
          boite.x < socle.x - 0.3 ||
          boite.y < socle.y - 0.3 ||
          boite.x + boite.w > socle.x + socle.W + 0.3 ||
          boite.y + boite.h > socle.y + socle.H + 0.3
        )
          problemes.push(`page ${indice + 1} : ${nom(boite)} sort de la zone utile`);
      /** Dit si une boîte est dans une autre. */
      const dans = (/** @type {BoiteControlee} */ boiteA, /** @type {BoiteControlee} */ boiteB) =>
        (boiteB.e.type === "quadrillage" || (boiteB.e.type === "figure" && boiteB.e.forme === "carre")) &&
        boiteA !== boiteB &&
        boiteA.x >= boiteB.x - 0.3 &&
        boiteA.y >= boiteB.y - 0.3 &&
        boiteA.x + boiteA.w <= boiteB.x + boiteB.w + 0.3 &&
        boiteA.y + boiteA.h <= boiteB.y + boiteB.h + 0.3;
      for (let i = 0; i < boites.length; i++)
        for (let j = i + 1; j < boites.length; j++) {
          const boiteA = boites[i],
            boiteB = boites[j];
          if (
            boiteA.x + boiteA.w <= boiteB.x + 0.2 ||
            boiteB.x + boiteB.w <= boiteA.x + 0.2 ||
            boiteA.y + boiteA.h <= boiteB.y + 0.2 ||
            boiteB.y + boiteB.h <= boiteA.y + 0.2 ||
            dans(boiteA, boiteB) ||
            dans(boiteB, boiteA)
          )
            continue;
          problemes.push(`page ${indice + 1} : ${nom(boiteA)} et ${nom(boiteB)} se chevauchent`);
        }
    });
    zone.remove();
    return problemes;
  },
};
Atelier.declarerPartie(PARTIE_DES_FICHES_DE_LA_BANQUE);
/** Les membres des fiches de la banque (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DES_FICHES_DE_LA_BANQUE} MembresDesFichesDeLaBanque */

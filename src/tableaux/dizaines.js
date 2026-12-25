/* Boîtes de dix et éléments de numération : dizaines (boîte de dix, double constellation, barre, bûchettes, boulier,
   monnaie), centaines et milliers dessinés en SVG, à la taille qui remplit leur zone ; panneaux « Réglages » de la
   numération et « Formes et couleurs ». Servent au tableau Numération, au rituel des présents, aux Flash Maths, aux
   problèmes et à l'outil Manipuler.
   Couche : fonctions (tableaux/) ; lit les images de la monnaie de coeur/monnaie-images.js.
   Données : lit et écrit le style des éléments (prefs.tableau.maths.boitesStyle, par Tableau.regler) et les réglages de
     numération (section « numeration », par ecrireNumeration de tableaux.js).
   Accroches : aucune ; écoute l'événement « securitypolicyviolation » du navigateur (repli des images de la monnaie).
   Pourquoi ainsi : un dessin par représentation, pour qu'une nouvelle représentation s'ajoute sans toucher aux autres :
     ils sont écrits dans dizaines-dessins.js et reçoivent en argument ce qu'ils empruntent à ce module ; le panneau « Aspect » (AspectBoites)
     est une partie écrite dans dizaines-aspect.js (declarerPartie) ; le calcul de la taille des cases est dans
     dizaines-echelle.js. Ce module garde le style, les images de la monnaie, les jetons, les dizaines, centaines,
     milliers et les blocs. */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { vue } from "../coeur/vues.js";
import { couleurElement, DESSINS_DIZ } from "./dizaines-dessins.js";
import { ajusterLesBlocs, ajusterLesPieces } from "./dizaines-echelle.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { COULEURS_NUM, ORDRE_R, RANGS, Tableau } from "./tableaux.js";

/* les couleurs des blocs que ce module est seul à dessiner */
const COULEURS_DES_BLOCS = Object.freeze({
  /** le contour d'un petit cube en relief */
  contourDuCube: "rgba(0,0,0,.35)",
  /** la face du gros cube qui est à l'ombre */
  ombre: "#000",
  /** la bande de papier qui tient la liasse de billets */
  bandeDeLiasse: "#f2e3b3",
});

/** Le sens des éléments : couchés (h) ou debout (v). @typedef {"h" | "v"} SensDesElements */
/** L'aspect des éléments de numération (prefs.tableau.maths.boitesStyle) : représentation, forme, couleurs, sens ; teintes :
 *  une couleur par élément (couleurs gardées d'un paquet) ; couleursDesRangs : une couleur par rang (u, d, c, m).
 *  @typedef {{repr: string, forme: string, couleur: string, couleur2: string, cinq: boolean, sens: SensDesElements, total: boolean,
 *    fond?: string, teintes?: string[], couleursDesRangs?: Object<string, string>|null}} StyleBoites */
/** Un dessin de la numération : sa taille en cases (10 unités SVG = 1 case) et son texte SVG.
 *  @typedef {{w: number, h: number, svg: string}} Dessin */
/** Les options d'affichage des dizaines et des blocs : taille de case maximale, pièce vide, total, décomposition.
 *  @typedef {{max?: number, vide?: boolean, total?: boolean, detail?: boolean}} OptionsDizaines */
/** Les chiffres d'un nombre, par rang (u, d, c, m). @typedef {Object<string, number>} ChiffresParRang */
/** Une couleur et un nom de rang du tableau de numération. @typedef {Object<string, {nom: string, singulier: string}>} NomsDesRangs */

/** L'aspect de départ des boîtes de dix du tableau de numération (représentation, forme, couleurs).
 *  @type {StyleBoites} */
const STYLE_BOITES = {
  repr: "boite",
  forme: "rond",
  couleur: COULEURS_TABLEAUX.rouge,
  couleur2: COULEURS_TABLEAUX.bleu,
  cinq: true,
  sens: "h",
  total: true,
};
/** @type {Object<string, {nom: string, svg: (teinte: string) => string}>} */
const FORMES_BOITES = {
  rond: {
    nom: "Jetons",
    svg: teinte =>
      `<circle cx="5" cy="5" r="3.9" fill="${teinte}"/><circle cx="3.8" cy="3.7" r="1.1" fill="${COULEURS_TABLEAUX.blanc}" opacity=".35"/>`,
  },
  point: { nom: "Points", svg: teinte => `<circle cx="5" cy="5" r="2.4" fill="${teinte}"/>` },
  carre: { nom: "Carrés", svg: teinte => `<rect x="1.3" y="1.3" width="7.4" height="7.4" rx=".9" fill="${teinte}"/>` },
  cube: {
    nom: "Cubes",
    /* un petit cube en relief : la face, le dessus et le côté plus clairs, puis le contour */
    svg: teinte =>
      `<rect x="1.2" y="2.6" width="6.2" height="6.2" fill="${teinte}"/>` +
      `<path d="M1.2 2.6L2.6 1.2h6.2L7.4 2.6z" fill="${teinte}" opacity=".6"/>` +
      `<path d="M7.4 2.6l1.4-1.4v6.2L7.4 8.8z" fill="${teinte}" opacity=".8"/>` +
      `<path d="M1.2 2.6L2.6 1.2h6.2v6.2L7.4 8.8H1.2z" fill="none" stroke="${COULEURS_DES_BLOCS.contourDuCube}" stroke-width=".35"/>`,
  },
  etoile: {
    nom: "Étoiles",
    svg: teinte =>
      `<path d="M5 .9l1.25 2.55 2.8.4-2.03 1.98.48 2.8L5 7.3 2.5 8.63l.48-2.8L.95 3.85l2.8-.4z" fill="${teinte}"/>`,
  },
  coeur: {
    nom: "Cœurs",
    svg: teinte =>
      `<path d="M5 8.6S1.1 6.2 1.1 3.6A2.1 2.1 0 0 1 5 2.6a2.1 2.1 0 0 1 3.9 1c0 2.6-3.9 5-3.9 5z" fill="${teinte}"/>`,
  },
  doigt: {
    nom: "Ronds vides",
    svg: teinte => `<circle cx="5" cy="5" r="3.5" fill="none" stroke="${teinte}" stroke-width="1.3"/>`,
  },
};
/** Palette des éléments (jetons, cubes, bûchettes…) proposée dans « Formes et couleurs ». */
const COULEURS_BOITES = [
  COULEURS_TABLEAUX.rouge,
  COULEURS_TABLEAUX.bleu,
  COULEURS_TABLEAUX.vert,
  COULEURS_TABLEAUX.orange,
  COULEURS_TABLEAUX.violet,
  COULEURS_TABLEAUX.rose,
  COULEURS_TABLEAUX.encre,
  COULEURS_TABLEAUX.jaune,
];
/** Fonds possibles des boîtes de dix et des cadres de la double constellation. */
const FONDS_BOITES = ["#ffffff", "#fff6d8", "#e9f1ff", "#e8f6ea", "#fdeaf1", "#f0ebfb"];
/* Couleur d'un rang (u, d, c, m) : celle choisie pour ce rang (style.couleursDesRangs, 10 novembre 2026), sinon la couleur commune
   des versions précédentes (style.couleur). La 2ᵉ couleur du « 5 + 5 » (couleur2) reste commune aux unités et aux dizaines. */
/** La couleur d'un rang (u, d, c, m) dans un style d'éléments. @param {StyleBoites} style style (styleBoites) @param {string} niveauRang rang @returns {string} */
const couleurDuRang = (style, niveauRang) => style.couleursDesRangs?.[niveauRang] || style.couleur;
/** Le style des éléments de numération (représentation, forme, couleurs, sens), d'après les réglages du tableau. @returns {StyleBoites} */
function styleBoites() {
  return { ...STYLE_BOITES, ...(Prefs.lire().tableau?.maths?.boitesStyle || {}) };
}
/* dessine n jetons dans des boîtes de dix, à la taille qui remplit la zone */
/* =====================================================================
   REPRÉSENTATIONS DE LA DIZAINE : boîte de dix · double constellation 5 + 5 · barre de dix
   Chaque dizaine (ou groupe d'unités) est un petit dessin SVG dont l'unité de mesure
   est la case (10 unités SVG = 1 case) ; on calcule ensuite la taille de case qui remplit la zone.
   ===================================================================== */
/** @type {Object<string, string>} */
const REPRES_DIZ = {
  boite: "Boîte de dix",
  constellation: "Double constellation (5 + 5)",
  barre: "Barre de dix",
  buchettes: "Bûchettes en fagots",
  perles: "Boulier (perles)",
  monnaie: "Monnaie (1 €, 10 €, 100 €)",
};
/* sens d'origine d'une représentation quand on la choisit : debout pour les barres et les fagots, couchée sinon */
/** @type {Object<string, SensDesElements>} */
const SENS_REPR = { barre: "v", buchettes: "v" };
/* images des pièces et billets de l'outil Monnaie (coeur/monnaie-images.js), converties une seule fois en adresses
   courtes « blob: » : chaque élément dessiné ne recopie pas les données de l'image */
/* Repli : une page dont la politique de
   sécurité refuse les images « blob: » (aperçu d'un fichier dans une autre application, site qui ne les permet pas)
   reçoit les adresses « data: » d'origine. Détecté au chargement (sonder) ou au premier refus (securitypolicyviolation) ;
   le tableau ouvert est alors redessiné. */
/** Images des pièces et billets de l'outil Monnaie, en adresses « blob: » courtes (repli sur les adresses « data: »). */
const ImgMonnaie = {
  cache: /** @type {Object<string, string>} */ ({}),
  donnees: false,
  /** L'adresse de l'image d'une pièce ou d'un billet (créée à la demande). @param {string} cle @returns {string} */
  url(cle) {
    const donnees = typeof MONNAIE_IMG !== "undefined" ? /** @type {Object<string, string>} */ (MONNAIE_IMG)[cle] : "";
    if (!donnees) return "";
    if (this.donnees) return donnees;
    if (this.cache[cle]) return this.cache[cle];
    try {
      const [type, base64] = donnees.split(","),
        bin = atob(base64),
        octets = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
      return (this.cache[cle] = URL.createObjectURL(new Blob([octets], { type: type.slice(5).split(";")[0] })));
    } catch (e) {
      JournalErreurs.rattrapee(e, "monnaie : image");
      return (this.cache[cle] = donnees);
    }
  },
  /** L'élément SVG d'une pièce ou d'un billet. @param {string} cle @param {number} x @param {number} y @param {number} w
   *  @param {number} h @returns {string} */
  image(cle, x, y, w, h) {
    return `<image href="${this.url(cle)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
  },
  /** Passe aux images en données intégrées quand le navigateur refuse les adresses créées. */
  repli() {
    if (this.donnees) return;
    this.donnees = true;
    Object.values(this.cache).forEach(url => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    });
    this.cache = {};
    if (typeof vue !== "undefined" && vue === "tab" && Tableau.prefs().type === "maths") Tableau.rendre();
  },
  /* une petite image « blob: » : refusée, on passe tout de suite aux adresses « data: » */
  sonder() {
    try {
      const adresse = URL.createObjectURL(
          new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'], { type: "image/svg+xml" })
        ),
        image = new Image();
      image.onload = () => URL.revokeObjectURL(adresse);
      image.onerror = () => {
        URL.revokeObjectURL(adresse);
        this.repli();
      };
      image.src = adresse;
    } catch (e) {
      this.repli();
    }
  },
};
addEventListener("securitypolicyviolation", evenement => {
  if (/^blob/.test(evenement.blockedURI || "")) ImgMonnaie.repli();
});
ImgMonnaie.sonder();
/** Positions des jetons d'une constellation de 1 à 5 (unités SVG, 10 = une case). */
/** @type {Object<number, number[][]>} */
const PATRON = {
  1: [[15, 15]],
  2: [
    [5, 5],
    [25, 25],
  ],
  3: [
    [5, 5],
    [15, 15],
    [25, 25],
  ],
  4: [
    [5, 5],
    [25, 5],
    [5, 25],
    [25, 25],
  ],
  5: [
    [5, 5],
    [25, 5],
    [15, 15],
    [5, 25],
    [25, 25],
  ],
};
/** Un jeton dessiné (forme du style), en texte SVG. @param {StyleBoites} style style @param {number} k rang de l'élément dans
 *  la dizaine (pour sa couleur) @param {number} x @param {number} y @returns {string} */
const jeton = (style, k, x, y) =>
  `<g transform="translate(${x} ${y})">${(FORMES_BOITES[style.forme] || FORMES_BOITES.rond).svg(couleurElement(style, k))}</g>`;
/** Ce que les dessins de représentation (dizaines-dessins.js) empruntent à ce module. */
const FOURNITURES_DES_DESSINS = { jeton, ImgMonnaie, PATRON };
/** Une dizaine (ou un groupe d'unités) dessinée : k éléments (10 pour une dizaine complète) ; rend {w, h, svg} en cases.
   Unités et dizaines ont chacune leur couleur ; st.teintes : une couleur par élément (dizaine faite d'unités de couleurs
   différentes : chacune garde la sienne, à sa place). Un dessin par représentation (DESSINS_DIZ), la boîte de dix sinon.
   @param {StyleBoites} style @param {number} k @param {boolean} [unites] @returns {Dessin} */
function dessinDiz(style, k, unites) {
  style = { ...style, couleur: couleurDuRang(style, unites ? "u" : "d") };
  const h = style.sens !== "v",
    fond = style.fond || COULEURS_TABLEAUX.blanc;
  return (Object.hasOwn(DESSINS_DIZ, style.repr) ? DESSINS_DIZ[style.repr] : DESSINS_DIZ.boite)(
    style,
    k,
    unites,
    h,
    fond,
    FOURNITURES_DES_DESSINS
  );
}
/* affiche d dizaines complètes et u unités dans la zone */
/** Affiche d dizaines complètes et u unités dans la zone, à la taille qui la remplit. @param {HTMLElement} zone
 *  @param {number} nombreDiz @param {number} nombreUnites @param {StyleBoites} [style] @param {OptionsDizaines} [options]
 *  max (taille de case), vide, total, detail */
function dizaines(zone, nombreDiz, nombreUnites, style = styleBoites(), options = {}) {
  // limites : de 0 à 10 dizaines, de 0 à 9 unités
  nombreDiz = Math.max(0, Math.min(10, nombreDiz | 0));
  nombreUnites = Math.max(0, Math.min(9, nombreUnites | 0));
  // une pièce par dizaine entière, puis une pièce pour les unités ; sans rien, une pièce d'unités vide (sauf si options.vide est faux)
  const items = /** @type {Dessin[]} */ ([]);
  for (let i = 0; i < nombreDiz; i++) items.push(dessinDiz(style, 10, false));
  if (nombreUnites) items.push(dessinDiz(style, nombreUnites, true));
  if (!items.length && options.vide !== false) items.push(dessinDiz(style, 0, true));
  // les pièces sont posées dans la zone ; leur taille relative (w, h) est gardée pour l'ajustement final
  const cont = el("div", { class: "dizainesBoites" });
  zone.replaceChildren(cont);
  items.forEach(piece => {
    const dessinHtml = piece.svg; // un dessin fabriqué par le code (dizaines-dessins.js), jamais un texte des données
    const boite = el("div", { class: "dizainesBoiteImage" }, html.brut(dessinHtml));
    cont.append(boite);
  });
  // sous les pièces : le nombre total et sa décomposition, si le style et les options le permettent
  const total = nombreDiz * 10 + nombreUnites;
  if (style.total && options.total !== false)
    zone.append(
      el(
        "div",
        { class: "dizainesTotal" },
        html`${total}${options.detail !== false && nombreDiz ? decompositionHtml(nombreDiz, nombreUnites) : ""}`
      )
    );
  // la taille se calcule après l'affichage, quand la zone a ses vraies dimensions
  requestAnimationFrame(() => ajusterLesPieces(zone, cont, items, options));
}
/* centaine : plaque de 10 × 10 ; millier : cube (base dix) */
/* suites de cases de même couleur : [[début, longueur, couleur], …] (moins de formes dans les dessins à plusieurs couleurs) */
/** @param {string[]} liste @returns {[number, number, string][]} */
function suitesCouleurs(liste) {
  const suites = /** @type {[number, number, string][]} */ ([]);
  liste.forEach((teinte, i) => {
    const derniere = suites.at(-1);
    if (derniere && derniere[2] === teinte) derniere[1]++;
    else suites.push([i, 1, teinte]);
  });
  return suites;
}
/** cells : couleurs gardées d'une centaine faite de dizaines de couleurs (cells[dizaine][unité], tableaux/manipulation.js) ;
   chaque dizaine est une rangée de la plaque, ou une colonne quand les dizaines sont debout */
/** @param {StyleBoites} style @param {string[][]} [cells] @returns {Dessin} */
function dessinCentaine(style, cells) {
  if (style.repr === "monnaie")
    return { w: 7.4, h: 4, svg: `<svg viewBox="0 0 74 40">${ImgMonnaie.image("10000", 0, 0, 74, 40)}</svg>` };
  let dessin = "";
  for (let i = 1; i < 10; i++) dessin += `<path d="M${1 + i * 10} 1V101M1 ${1 + i * 10}H101"/>`;
  let fond = `<rect x="1" y="1" width="100" height="100" rx="1.5" fill="${couleurDuRang(style, "c")}"/>`;
  if (cells) {
    const vertical = style.sens === "v";
    fond = cells
      .map((dizaine, i) =>
        suitesCouleurs(dizaine)
          .map(([j, longueur, teinte]) =>
            vertical
              ? `<rect x="${1 + i * 10}" y="${1 + j * 10}" width="10" height="${longueur * 10}" fill="${teinte}"/>`
              : `<rect x="${1 + j * 10}" y="${1 + i * 10}" width="${longueur * 10}" height="10" fill="${teinte}"/>`
          )
          .join("")
      )
      .join("");
  }
  return {
    w: 10.2,
    h: 10.2,
    svg:
      `<svg viewBox="0 0 102 102">${fond}<g stroke="${COULEURS_TABLEAUX.blanc}" stroke-opacity=".55" stroke-width=".8">${dessin}</g>` +
      `<rect x="1" y="1" width="100" height="100" rx="1.5" fill="none" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="1.6"/></svg>`,
  };
}
/* cells : couleurs gardées d'un millier fait de centaines de couleurs (cells[centaine][dizaine][unité]) : les centaines sont
   les couches (la première en haut), chaque plaque a ses dizaines de l'avant vers l'arrière et ses unités de gauche à
   droite ; on voit donc la dizaine de devant de chaque couche (face avant), toute la couche du haut (dessus) et la
   dernière unité de chaque dizaine (côté) */
/** Un millier dessiné (cube de base dix, ou une liasse de billets en monnaie) ; cells : couleurs gardées.
 *  @param {StyleBoites} style @param {string[][][]} [cells] @returns {Dessin} */
function dessinMillier(style, cells) {
  /* monnaie : une liasse de 10 billets de 100 € (il n'existe pas de billet de 1 000 €) */
  if (style.repr === "monnaie")
    return {
      w: 8.6,
      h: 5.4,
      svg:
        `<svg viewBox="0 0 86 54">${[0, 1, 2].map(i => ImgMonnaie.image("10000", i * 4, i * 4, 74, 40)).join("")}<rect ` +
        `x="30" y="7" width="14" height="44" rx="2" fill="${COULEURS_DES_BLOCS.bandeDeLiasse}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width=".8"/>` +
        (`<text x="37" y="29" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 37 29)" ` +
          `font-size="8.5" font-weight="800" fill="${COULEURS_TABLEAUX.encre}" font-family="sans-serif">1 000 €</text></svg>`),
    };
  const teinte = couleurDuRang(style, "m");
  let dessin = "",
    avant = `<path d="M0 20H80V100H0z" fill="${teinte}"/>`,
    dessus = `<path d="M0 20L20 0H100L80 20z" fill="${teinte}"/>`,
    cote = `<path d="M80 20L100 0V80L80 100z" fill="${teinte}"/>`;
  if (cells) {
    avant = cells
      .map((paquet, i) =>
        suitesCouleurs(paquet[0])
          .map(
            ([j, longueur, teinteSuite]) =>
              `<rect x="${j * 8}" y="${20 + i * 8}" width="${longueur * 8}" height="8" fill="${teinteSuite}"/>`
          )
          .join("")
      )
      .join("");
    dessus = cells[0]
      .map((dizaine, indice) =>
        suitesCouleurs(dizaine)
          .map(
            ([j, longueur, teinteSuite]) =>
              `<path d="M${j * 8 + 2 * indice} ${20 - 2 * indice}h${longueur * 8}l2-2h-${longueur * 8}z" fill="${teinteSuite}"/>`
          )
          .join("")
      )
      .join("");
    cote = cells
      .map((paquet, i) =>
        suitesCouleurs(paquet.map(ligne => ligne[9]))
          .map(
            ([debut, longueur, teinteSuite]) =>
              `<path d="M${80 + 2 * debut} ${20 - 2 * debut + i * 8}l${2 * longueur} -${2 * longueur}v8l-${2 * longueur} ${2 * longueur}z" fill="${teinteSuite}"/>`
          )
          .join("")
      )
      .join("");
  }
  for (let i = 1; i < 10; i++) {
    dessin += `<path d="M${i * 8} 20V100M0 ${20 + i * 8}H80"/>`; // face avant
    dessin += `<path d="M${i * 8} 20L${i * 8 + 20} 0M${2 * i} ${20 - 2 * i}H${80 + 2 * i}"/>`; // dessus
    dessin += `<path d="M${80 + 2 * i} ${20 - 2 * i}V${100 - 2 * i}M80 ${20 + i * 8}L100 ${i * 8}"/>`; // côté
  }
  return {
    w: 12.6,
    h: 12.6,
    svg:
      `<svg viewBox="-1 -1 102 102">${avant}${dessus}<path d="M0 20L20 0H100L80 20z" fill="${COULEURS_TABLEAUX.blanc}" fill-opacity=".38"/>
    ${cote}<path d="M80 20L100 0V80L80 100z" fill="${COULEURS_DES_BLOCS.ombre}" fill-opacity=".22"/>
    <g stroke="${COULEURS_TABLEAUX.blanc}" stroke-opacity=".5" stroke-width=".6">${dessin}</g>` +
      `<path d="M0 20H80V100H0zM0 20L20 0H100L80 20M80 100L100 80V0" fill="none" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  };
}
/* affiche un nombre en blocs : une rangée par ordre (milliers, centaines, dizaines, unités) */
/** Affiche un nombre en blocs (milliers, centaines, dizaines, unités) dans la zone. @param {HTMLElement} zone
 *  @param {ChiffresParRang} chiffres les chiffres de chaque rang @param {StyleBoites} [style] @param {OptionsDizaines} [options] */
function blocsNombre(zone, chiffres, style = styleBoites(), options = {}) {
  if (!chiffres.m && !chiffres.c) return dizaines(zone, chiffres.d, chiffres.u, style, options);
  const groupes = /** @type {Dessin[][]} */ ([]);
  if (chiffres.m) groupes.push(Array.from({ length: chiffres.m }, () => dessinMillier(style)));
  if (chiffres.c) groupes.push(Array.from({ length: chiffres.c }, () => dessinCentaine(style)));
  if (chiffres.d) groupes.push(Array.from({ length: chiffres.d }, () => dessinDiz(style, 10, false)));
  if (chiffres.u) groupes.push([dessinDiz(style, chiffres.u, true)]);
  const cont = el("div", { class: "dizainesRangee" });
  zone.replaceChildren(cont);
  groupes.forEach(groupe => {
    const row = el("div", { class: "dizainesBoites" });
    groupe.forEach(piece => {
      const dessinHtml = piece.svg; // un dessin fabriqué par le code (dizaines-dessins.js)
      const boite = el("div", { class: "dizainesBoiteImage" }, html.brut(dessinHtml));
      row.append(boite);
    });
    cont.append(row);
  });
  const n = chiffres.m * 1000 + chiffres.c * 100 + chiffres.d * 10 + chiffres.u;
  const parts = ORDRE_R.slice()
    .reverse()
    .filter(niveauRang => chiffres[niveauRang])
    .map(
      niveauRang =>
        `${chiffres[niveauRang]} ${chiffres[niveauRang] > 1 ? /** @type {NomsDesRangs} */ (RANGS)[niveauRang].nom : /** @type {NomsDesRangs} */ (RANGS)[niveauRang].singulier}`
    );
  if (style.total && options.total !== false)
    zone.append(
      el(
        "div",
        { class: "dizainesTotal" },
        html`${n.toLocaleString("fr-FR")} <small>= ${parts.length > 1 ? parts.slice(0, -1).join(", ") + " et " + parts.at(-1) : parts[0]}</small>`
      )
    );
  requestAnimationFrame(() => ajusterLesBlocs(zone, cont, groupes, options));
}
/* sous le total : « = 3 dizaines et 4 unités » */
/** @param {number} nombreDiz @param {number} nombreUnites @returns {MorceauHtml} */
function decompositionHtml(nombreDiz, nombreUnites) {
  /** @param {number} n @returns {string} */
  const pluriel = n => (n > 1 ? "s" : ""),
    unites = nombreUnites ? ` et ${nombreUnites} unité${pluriel(nombreUnites)}` : "";
  return html` <small>= ${nombreDiz} dizaine${pluriel(nombreDiz)}${unites}</small>`;
}
/** Les couleurs des colonnes du tableau de numération (COULEURS_NUM). @typedef {{u: string, d: string, c: string, m: string, nom: string}} CouleursDesColonnes */
/** Ce que le panneau (dizaines-aspect.js) et l'aspect de chaque nombre (dizaines-aspect-nombres.js) apportent à AspectBoites.
 *  @typedef {{panneauHtml: (style: StyleBoites, couleurs: CouleursDesColonnes) => string,
 *    brancher: (conteneur: HTMLElement, couleurs: CouleursDesColonnes) => void, styleMontre: () => StyleBoites,
 *    enregistrerLeStyle: (style: StyleBoites) => void}} PartieDeLAspect */
/** Des membres désignés par leur nom (AspectBoites et ses parties). @typedef {Record<string, unknown>} MembresParNom */
/** Les membres d'AspectBoites écrits dans ce module.
 *  @typedef {{RANGS_C: string[][], apres: (() => void)|null|undefined, corps: HTMLElement|null,
 *    declarerPartie: (partie: object) => void, ouvrir: (apres?: () => void) => void,
 *    regler: (modifier: (style: StyleBoites) => void) => void, rendre: () => void}} MembresDeLAspect */
/** panneau « Aspect des éléments » : représentation de la dizaine, jetons, couleur de chaque rang, 2ᵉ couleur du 5 + 5,
   fond des boîtes ; chaque couleur se choisit dans la palette ou avec « Autre » (sélecteur de couleur du système) */
/** @type {MembresDeLAspect & ThisType<MembresDeLAspect & PartieDeLAspect>} */
const AspectBoites = {
  /** Une partie de l'objet écrite dans un autre fichier (dizaines-aspect.js : le panneau) ajoute ses membres ; elle ne
   *  remplace rien. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`AspectBoites.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      /** @type {MembresParNom} */ (/** @type {unknown} */ (this))[k] = /** @type {MembresParNom} */ (partie)[k];
    }
  },
  apres: /** @type {(() => void)|null} */ (null), // ce qu'il faut refaire après chaque réglage
  corps: /** @type {HTMLElement|null} */ (null), // le contenu de la fenêtre ouverte
  RANGS_C: [
    ["u", "Unités"],
    ["d", "Dizaines"],
    ["c", "Centaines"],
    ["m", "Milliers"],
  ],
  /** Ouvre la fenêtre de réglage de l'aspect des éléments. @param {() => void} [apres] */
  ouvrir(apres) {
    this.apres = apres;
    Panneaux.basculer("aspect", { titre: "Aspect des éléments", icone: "grille", largeur: 44, h: 40 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
  },
  /** Modifie le style des éléments (fonction donnée) et redessine. @param {(style: StyleBoites) => void} modifier */
  regler(modifier) {
    const style = { ...this.styleMontre() };
    modifier(style);
    this.enregistrerLeStyle(style);
    this.rendre();
    this.apres?.();
  },
  /** Dessine la fenêtre des réglages d'aspect. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const style = this.styleMontre();
    const couleurs = /** @type {Object<string, CouleursDesColonnes>} */ (COULEURS_NUM)[
      Tableau.prefs().couleursNum || "classique"
    ];
    corps.innerHTML = html`${this.panneauHtml(style, couleurs)}`;
    this.brancher(corps, couleurs);
  },
};

export {
  STYLE_BOITES,
  FORMES_BOITES,
  COULEURS_BOITES,
  FONDS_BOITES,
  couleurDuRang,
  styleBoites,
  REPRES_DIZ,
  SENS_REPR,
  ImgMonnaie,
  PATRON,
  jeton,
  dessinDiz,
  dizaines,
  dessinCentaine,
  dessinMillier,
  blocsNombre,
  AspectBoites,
};

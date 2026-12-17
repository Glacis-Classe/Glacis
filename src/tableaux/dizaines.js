/* Boîtes de dix et éléments de numération : dizaines (boîte de dix, double constellation, barre, bûchettes, boulier,
   monnaie), centaines et milliers dessinés en SVG, à la taille qui remplit leur zone ; panneaux « Réglages » de la
   numération et « Formes et couleurs ». Servent au tableau Numération, au rituel des présents, aux Flash Maths, aux
   problèmes et à l'outil Manipuler.
   Couche : fonctions (tableaux/) ; lit les images de la monnaie de coeur/monnaie-images.js.
   Données : lit et écrit le style des éléments (prefs.tableau.maths.boitesStyle, par Tableau.regler) et les réglages de
     numération (section « numeration », par ecrireNumeration de tableaux.js).
   Accroches : aucune ; écoute l'événement « securitypolicyviolation » du navigateur (repli des images de la monnaie).
   Pourquoi ainsi : un dessin par représentation (DESSINS_DIZ), pour qu'une nouvelle représentation s'ajoute sans
     toucher aux autres (dessinDiz() de 115 lignes coupé ainsi, au texte SVG identique). */
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { $, el, html } from "../coeur/page.js";
import { Panneaux } from "../coeur/panneaux.js";
import { Prefs } from "../coeur/preferences.js";
import { vue } from "../coeur/vues.js";
import { COULEURS_NUM, ORDRE_R, RANGS, Tableau } from "./tableaux.js";

/** L'aspect de départ des boîtes de dix du tableau de numération (représentation, forme, couleurs). */
const STYLE_BOITES = {
  repr: "boite",
  forme: "rond",
  couleur: "#d23b3b",
  couleur2: "#2f6fd6",
  cinq: true,
  sens: "h",
  total: true,
};
const FORMES_BOITES = {
  rond: {
    nom: "Jetons",
    svg: teinte =>
      `<circle cx="5" cy="5" r="3.9" fill="${teinte}"/><circle cx="3.8" cy="3.7" r="1.1" fill="#fff" opacity=".35"/>`,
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
      `<path d="M1.2 2.6L2.6 1.2h6.2v6.2L7.4 8.8H1.2z" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".35"/>`,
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
const COULEURS_BOITES = ["#d23b3b", "#2f6fd6", "#2a8f51", "#e0761e", "#7048c2", "#d1497b", "#1d2733", "#f2b705"];
/* fonds possibles des boîtes de dix et des cadres de la double constellation */
const FONDS_BOITES = ["#ffffff", "#fff6d8", "#e9f1ff", "#e8f6ea", "#fdeaf1", "#f0ebfb"];
/* Couleur d'un rang (u, d, c, m) : celle choisie pour ce rang (style.couleursDesRangs, 10 novembre 2026), sinon la couleur commune
   des versions précédentes (style.couleur). La 2ᵉ couleur du « 5 + 5 » (couleur2) reste commune aux unités et aux dizaines. */
/** La couleur d'un rang (u, d, c, m) dans un style d'éléments. @param {object} style style (styleBoites) @param {string} niveauRang rang @returns {string} */
const couleurDuRang = (style, niveauRang) => style.couleursDesRangs?.[niveauRang] || style.couleur;
/** Le style des éléments de numération (représentation, forme, couleurs, sens), d'après les réglages du tableau. @returns {object} */
function styleBoites() {
  return { ...STYLE_BOITES, ...(Prefs.lire().tableau?.maths?.boitesStyle || {}) };
}
/* dessine n jetons dans des boîtes de dix, à la taille qui remplit la zone */
/* =====================================================================
   REPRÉSENTATIONS DE LA DIZAINE : boîte de dix · double constellation 5 + 5 · barre de dix
   Chaque dizaine (ou groupe d'unités) est un petit dessin SVG dont l'unité de mesure
   est la case (10 unités SVG = 1 case) ; on calcule ensuite la taille de case qui remplit la zone.
   ===================================================================== */
const REPRES_DIZ = {
  boite: "Boîte de dix",
  constellation: "Double constellation (5 + 5)",
  barre: "Barre de dix",
  buchettes: "Bûchettes en fagots",
  perles: "Boulier (perles)",
  monnaie: "Monnaie (1 €, 10 €, 100 €)",
};
/* sens d'origine d'une représentation quand on la choisit : debout pour les barres et les fagots, couchée sinon */
const SENS_REPR = { barre: "v", buchettes: "v" };
/* un dessin fait dans un sens (W × H, en unités : 10 = une case), tourné d'un quart de tour si demandé */
function orienterDessin(largeurTotale, hauteurTotale, dessin, tourner) {
  return tourner
    ? {
        w: hauteurTotale / 10,
        h: largeurTotale / 10,
        svg: `<svg viewBox="0 0 ${hauteurTotale} ${largeurTotale}"><g transform="translate(${hauteurTotale} 0) rotate(90)">${dessin}</g></svg>`,
      }
    : {
        w: largeurTotale / 10,
        h: hauteurTotale / 10,
        svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
      };
}
/* images des pièces et billets de l'outil Monnaie (coeur/monnaie-images.js), converties une seule fois en adresses
   courtes « blob: » : chaque élément dessiné ne recopie pas les données de l'image */
/* Repli : une page dont la politique de
   sécurité refuse les images « blob: » (aperçu d'un fichier dans une autre application, site qui ne les permet pas)
   reçoit les adresses « data: » d'origine. Détecté au chargement (sonder) ou au premier refus (securitypolicyviolation) ;
   le tableau ouvert est alors redessiné. */
/** Images des pièces et billets de l'outil Monnaie, en adresses « blob: » courtes (repli sur les adresses « data: »). */
const ImgMonnaie = {
  cache: {},
  donnees: false,
  /** L'adresse de l'image d'une pièce ou d'un billet (créée à la demande). */
  url(cle) {
    const donnees = typeof MONNAIE_IMG !== "undefined" ? MONNAIE_IMG[cle] : "";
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
        i = new Image();
      i.onload = () => URL.revokeObjectURL(adresse);
      i.onerror = () => {
        URL.revokeObjectURL(adresse);
        this.repli();
      };
      i.src = adresse;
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
/* couleur de l'élément i d'une dizaine : st.coulsI (couleurs gardées des unités d'un paquet, tableaux/manipulation.js), sinon
   la couleur du rang, ou la 2ᵉ couleur pour les 5 suivantes (« Deux couleurs : 5 + 5 ») */
const couleurElement = (style, i) => style.coulsI?.[i] || (style.cinq && i >= 5 ? style.couleur2 : style.couleur);
/** Un jeton dessiné (forme du style), en texte SVG. @param {object} style style @param {number} k rang de l'élément dans
 *  la dizaine (pour sa couleur) @param {number} x @param {number} y @returns {string} */
const jeton = (style, k, x, y) =>
  `<g transform="translate(${x} ${y})">${(FORMES_BOITES[style.forme] || FORMES_BOITES.rond).svg(couleurElement(style, k))}</g>`;
/** Une dizaine (ou un groupe d'unités) dessinée : k éléments (10 pour une dizaine complète) ; rend {w, h, svg} en cases.
   Unités et dizaines ont chacune leur couleur ; st.coulsI : une couleur par élément (dizaine faite d'unités de couleurs
   différentes : chacune garde la sienne, à sa place). Un dessin par représentation (DESSINS_DIZ), la boîte de dix sinon. */
function dessinDiz(style, k, unites) {
  style = { ...style, couleur: couleurDuRang(style, unites ? "u" : "d") };
  const h = style.sens !== "v",
    fond = style.fond || "#fff";
  return (Object.hasOwn(DESSINS_DIZ, style.repr) ? DESSINS_DIZ[style.repr] : dessinBoite)(style, k, unites, h, fond);
}
/* barre de dix : dix cubes collés ; unités : cubes isolés */
function dessinBarre(style, k, unites, h, fond) {
  if (unites) {
    // cubes isolés
    const cube = i => {
      const teinte = couleurElement(style, i);
      const x = h ? i * 13 : 0,
        y = h ? 0 : i * 13;
      return (
        `<g transform="translate(${x} ${y})">` +
        `<rect x="1" y="3" width="8" height="8" fill="${teinte}" stroke="#1d2733" stroke-width=".6"/>` +
        `<path d="M1 3l2-2h8l-2 2z" fill="${teinte}" opacity=".65" stroke="#1d2733" stroke-width=".4"/>` +
        `<path d="M9 3l2-2v8l-2 2z" fill="${teinte}" opacity=".8" stroke="#1d2733" stroke-width=".4"/></g>`
      );
    };
    const longueur = k * 13 - 1;
    let dessin = "";
    for (let i = 0; i < k; i++) dessin += cube(i);
    return h
      ? { w: longueur / 10, h: 1.2, svg: `<svg viewBox="0 0 ${longueur} 12">${dessin}</svg>` }
      : { w: 1.2, h: longueur / 10, svg: `<svg viewBox="0 0 12 ${longueur}">${dessin}</svg>` };
  }
  let dessin = "";
  for (let i = 0; i < 10; i++) {
    const teinte = couleurElement(style, i);
    dessin += h
      ? `<rect x="${1 + i * 10}" y="3" width="10" height="10" fill="${teinte}" stroke="#1d2733" stroke-width=".6"/>`
      : `<rect x="1" y="${3 + i * 10}" width="10" height="10" fill="${teinte}" stroke="#1d2733" stroke-width=".6"/>`;
  }
  const couleursPerso = facesDeLaBarre(style, h);
  return h
    ? { w: 10.4, h: 1.4, svg: `<svg viewBox="0 0 104 14">${dessin}${couleursPerso}</svg>` }
    : { w: 1.4, h: 10.4, svg: `<svg viewBox="0 0 14 104">${dessin}${couleursPerso}</svg>` };
}
/* barre couchée : le dessus d'un cube (et le bout droit de la barre après le dernier) */
function dessusDuCube(style, i) {
  const dessus =
    `<path d="M${1 + i * 10} 3l2-2h10l-2 2z" fill="${couleurElement(style, i)}" opacity=".6" ` +
    `stroke="#1d2733" stroke-width=".3"/>`;
  if (i !== 9) return dessus;
  return (
    dessus +
    `<path d="M101 3l2-2v10l-2 2z" fill="${couleurElement(style, 9)}" opacity=".8" stroke="#1d2733" stroke-width=".5"/>`
  );
}
/* barre debout : le côté d'un cube (et le dessus de la barre au-dessus du premier) */
function coteDuCube(style, i) {
  const cote =
    `<path d="M11 ${3 + i * 10}l2-2v10l-2 2z" fill="${couleurElement(style, i)}" opacity=".8" ` +
    `stroke="#1d2733" stroke-width=".3"/>`;
  if (i !== 0) return cote;
  return (
    cote +
    `<path d="M1 3l2-2h10l-2 2z" fill="${couleurElement(style, 0)}" opacity=".6" stroke="#1d2733" stroke-width=".5"/>`
  );
}
/* faces du dessus et du côté d'une barre : une par cube quand chaque cube a sa couleur, sinon une seule pour la barre */
function facesDeLaBarre(style, h) {
  if (style.coulsI)
    return Array.from({ length: 10 }, (_, i) => (h ? dessusDuCube(style, i) : coteDuCube(style, i))).join("");
  if (h)
    return (
      `<path d="M1 3l2-2h100l-2 2z" fill="${style.couleur}" opacity=".6" stroke="#1d2733" stroke-width=".5"/>` +
      `<path d="M101 3l2-2v10l-2 2z" fill="${style.cinq ? style.couleur2 : style.couleur}" opacity=".8" ` +
      `stroke="#1d2733" stroke-width=".5"/>`
    );
  return (
    `<path d="M1 3l2-2h10l-2 2z" fill="${style.couleur}" opacity=".6" stroke="#1d2733" stroke-width=".5"/>` +
    `<path d="M11 3l2-2v100l-2 2z" fill="${style.couleur}" opacity=".8" stroke="#1d2733" stroke-width=".5"/>`
  );
}
/** Dessine des bûchettes (paquets de dix et unités). */
function dessinBuchettes(style, k, unites, h, fond) {
  /* fagot : 10 bûchettes serrées, liées par un élastique (2ᵉ couleur si « 5 + 5 ») ; unités : bûchettes isolées ; dessinées debout */
  const longueur = 40,
    epaisseur = 2.2,
    pas = unites ? epaisseur + 2.4 : epaisseur + 0.25,
    largeurTotale = k ? (k - 1) * pas + epaisseur + 2 : 4,
    hauteurTotale = longueur + 2;
  let dessin = "";
  for (let i = 0; i < k; i++) {
    const x = 1 + i * pas;
    dessin +=
      `<rect x="${x}" y="1" width="${epaisseur}" height="${longueur}" rx="1.2" fill="${style.coulsI ? couleurElement(style, i) : style.couleur}" stroke="#1d2733" stroke-width=".45"/>` +
      `<rect x="${x + 0.55}" y="2.2" width=".7" height="${longueur - 2.4}" rx=".35" fill="#fff" opacity=".35"/>`;
  }
  if (!unites)
    dessin += `<rect x=".3" y="${longueur / 2 - 0.7}" width="${largeurTotale - 0.6}" height="3.4" rx="1.6" fill="${style.cinq ? style.couleur2 : "#1d2733"}" stroke="#1d2733" stroke-width=".4"/>`;
  return orienterDessin(largeurTotale, hauteurTotale, dessin, h);
}
/** Dessine un fil de perles. */
function dessinPerles(style, k, unites, h, fond) {
  /* boulier : une tige et ses 10 perles (forme des jetons au choix, 5 + 5 en deux couleurs) ; unités : perles sur une tige courte */
  const largeurTotale = Math.max(1, k) * 10 + 6,
    hauteurTotale = 12;
  let dessin = `<line x1="1" x2="${largeurTotale - 1}" y1="6" y2="6" stroke="#1d2733" stroke-width="1.3" stroke-linecap="round"/>`;
  if (!unites)
    dessin += `<rect x=".4" y="1.2" width="2" height="9.6" rx="1" fill="#1d2733"/><rect x="${largeurTotale - 2.4}" y="1.2" width="2" height="9.6" rx="1" fill="#1d2733"/>`;
  for (let i = 0; i < k; i++) dessin += jeton(style, i, 3 + i * 10, 1);
  return orienterDessin(largeurTotale, hauteurTotale, dessin, !h);
}
/** Dessine des pièces et des billets. */
function dessinMonnaie(style, k, unites, h, fond) {
  /* monnaie : un billet de 10 € pour une dizaine, des pièces de 1 € pour les unités (vraies couleurs) */
  if (!unites)
    return { w: 6.4, h: 3.4, svg: `<svg viewBox="0 0 64 34">${ImgMonnaie.image("1000", 0, 0, 64, 34)}</svg>` };
  const largeurTotale = Math.max(1, k) * 13 - 1;
  let dessin = "";
  for (let i = 0; i < k; i++) dessin += ImgMonnaie.image("100", i * 13, 0, 12, 12);
  return { w: largeurTotale / 10, h: 1.2, svg: `<svg viewBox="0 0 ${largeurTotale} 12">${dessin}</svg>` };
}
/** Dessine des étoiles groupées par cinq. */
function dessinConstellation(style, k, unites, h, fond) {
  /* un seul cadre contenant les deux constellations du 5 (5 + 5) */
  const pts = (n, depart, departX, departY) =>
    (PATRON[n] || []).map(([x, y], i) => jeton(style, depart + i, departX + x - 5, departY + y - 5)).join("");
  const gauche = Math.min(k, 5),
    droite = Math.max(0, k - 5);
  const largeurTotale = h ? 74 : 34,
    hauteurTotale = h ? 34 : 74;
  const dessin =
    `<rect x="1" y="1" width="${largeurTotale - 2}" height="${hauteurTotale - 2}" rx="5" fill="${fond}" stroke="#1d2733" stroke-width="1.4"/>` +
    pts(gauche, 0, 2, 2) +
    pts(droite, 5, h ? 42 : 2, h ? 2 : 42);
  return {
    w: largeurTotale / 10,
    h: hauteurTotale / 10,
    svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
  };
}
/** Dessine une boîte de dix cases avec ses jetons. */
function dessinBoite(style, k, unites, h, fond) {
  const colonnes = h ? 5 : 2,
    ligne = h ? 2 : 5,
    largeurTotale = colonnes * 10 + 2,
    hauteurTotale = ligne * 10 + 2;
  let dessin = `<rect x="1" y="1" width="${colonnes * 10}" height="${ligne * 10}" fill="${fond}" stroke="#1d2733" stroke-width="1.6" rx="1"/>`;
  for (let colonne = 1; colonne < colonnes; colonne++)
    dessin += `<line x1="${1 + colonne * 10}" x2="${1 + colonne * 10}" y1="1" y2="${1 + ligne * 10}" stroke="#9aa3ad" stroke-width=".5"/>`;
  for (let rangee = 1; rangee < ligne; rangee++)
    dessin += `<line y1="${1 + rangee * 10}" y2="${1 + rangee * 10}" x1="1" x2="${1 + colonnes * 10}" stroke="#9aa3ad" stroke-width=".5"/>`;
  for (let i = 0; i < k; i++) {
    const rangee = h ? Math.floor(i / 5) : i % 5,
      colonne = h ? i % 5 : Math.floor(i / 5);
    dessin += jeton(style, i, 1 + colonne * 10, 1 + rangee * 10);
  }
  return {
    w: largeurTotale / 10,
    h: hauteurTotale / 10,
    svg: `<svg viewBox="0 0 ${largeurTotale} ${hauteurTotale}">${dessin}</svg>`,
  };
}
const DESSINS_DIZ = {
  barre: dessinBarre,
  buchettes: dessinBuchettes,
  perles: dessinPerles,
  monnaie: dessinMonnaie,
  constellation: dessinConstellation,
};
/* affiche d dizaines complètes et u unités dans la zone */
/** Affiche d dizaines complètes et u unités dans la zone, à la taille qui la remplit. @param {HTMLElement} zone
 *  @param {number} nombreDiz @param {number} nombreUnites @param {object} [style] @param {object} [options] max (taille de case), vide,
 *  total, detail */
function dizaines(zone, nombreDiz, nombreUnites, style = styleBoites(), options = {}) {
  // limites : de 0 à 10 dizaines, de 0 à 9 unités
  nombreDiz = Math.max(0, Math.min(10, nombreDiz | 0));
  nombreUnites = Math.max(0, Math.min(9, nombreUnites | 0));
  // une pièce par dizaine entière, puis une pièce pour les unités ; sans rien, une pièce d'unités vide (sauf si options.vide est faux)
  const items = [];
  for (let i = 0; i < nombreDiz; i++) items.push(dessinDiz(style, 10, false));
  if (nombreUnites) items.push(dessinDiz(style, nombreUnites, true));
  if (!items.length && options.vide !== false) items.push(dessinDiz(style, 0, true));
  // les pièces sont posées dans la zone ; leur taille relative (w, h) est gardée pour l'ajustement final
  const cont = el("div", { class: "dizainesBoites" });
  zone.innerHTML = "";
  zone.append(cont);
  items.forEach(piece => {
    const e = el("div", { class: "dizainesBoiteImage" }, piece.svg);
    e.dataset.w = piece.w;
    e.dataset.h = piece.h;
    cont.append(e);
  });
  // sous les pièces : le nombre total et sa décomposition, si le style et les options le permettent
  const total = nombreDiz * 10 + nombreUnites;
  if (style.total && options.total !== false)
    zone.append(
      el(
        "div",
        { class: "dizainesTotal" },
        `${total}${options.detail !== false && nombreDiz ? decompositionHtml(nombreDiz, nombreUnites) : ""}`
      )
    );
  // la taille se calcule après l'affichage, quand la zone a ses vraies dimensions
  requestAnimationFrame(() => {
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
    cont.querySelectorAll(".dizainesBoiteImage").forEach(element => {
      element.style.width = +element.dataset.w * cote + "px";
      element.style.height = +element.dataset.h * cote + "px";
    });
  });
}
/* centaine : plaque de 10 × 10 ; millier : cube (base dix) */
/* suites de cases de même couleur : [[début, longueur, couleur], …] (moins de formes dans les dessins à plusieurs couleurs) */
function suitesCouleurs(liste) {
  const suites = [];
  liste.forEach((teinte, i) => {
    const derniere = suites.at(-1);
    if (derniere && derniere[2] === teinte) derniere[1]++;
    else suites.push([i, 1, teinte]);
  });
  return suites;
}
/** cells : couleurs gardées d'une centaine faite de dizaines de couleurs (cells[dizaine][unité], tableaux/manipulation.js) ;
   chaque dizaine est une rangée de la plaque, ou une colonne quand les dizaines sont debout */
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
      `<svg viewBox="0 0 102 102">${fond}<g stroke="#fff" stroke-opacity=".55" stroke-width=".8">${dessin}</g>` +
      `<rect x="1" y="1" width="100" height="100" rx="1.5" fill="none" stroke="#1d2733" stroke-width="1.6"/></svg>`,
  };
}
/* cells : couleurs gardées d'un millier fait de centaines de couleurs (cells[centaine][dizaine][unité]) : les centaines sont
   les couches (la première en haut), chaque plaque a ses dizaines de l'avant vers l'arrière et ses unités de gauche à
   droite ; on voit donc la dizaine de devant de chaque couche (face avant), toute la couche du haut (dessus) et la
   dernière unité de chaque dizaine (côté) */
/** Un millier dessiné (cube de base dix, ou une liasse de billets en monnaie) ; cells : couleurs gardées. @returns {{w: number, h: number, svg: string}} */
function dessinMillier(style, cells) {
  /* monnaie : une liasse de 10 billets de 100 € (il n'existe pas de billet de 1 000 €) */
  if (style.repr === "monnaie")
    return {
      w: 8.6,
      h: 5.4,
      svg:
        `<svg viewBox="0 0 86 54">${[0, 1, 2].map(i => ImgMonnaie.image("10000", i * 4, i * 4, 74, 40)).join("")}<rect ` +
        `x="30" y="7" width="14" height="44" rx="2" fill="#f2e3b3" stroke="#1d2733" stroke-width=".8"/>` +
        (`<text x="37" y="29" text-anchor="middle" dominant-baseline="middle" transform="rotate(-90 37 29)" ` +
          `font-size="8.5" font-weight="800" fill="#1d2733" font-family="sans-serif">1 000 €</text></svg>`),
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
      `<svg viewBox="-1 -1 102 102">${avant}${dessus}<path d="M0 20L20 0H100L80 20z" fill="#fff" fill-opacity=".38"/>
    ${cote}<path d="M80 20L100 0V80L80 100z" fill="#000" fill-opacity=".22"/>
    <g stroke="#fff" stroke-opacity=".5" stroke-width=".6">${dessin}</g>` +
      `<path d="M0 20H80V100H0zM0 20L20 0H100L80 20M80 100L100 80V0" fill="none" stroke="#1d2733" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  };
}
/* affiche un nombre en blocs : une rangée par ordre (milliers, centaines, dizaines, unités) */
/** Affiche un nombre en blocs (milliers, centaines, dizaines, unités) dans la zone. @param {HTMLElement} zone @param
 *  {{u: number, d: number, c: number, m: number}} chiffres les chiffres de chaque rang @param {object} [style] @param {object} [options] */
function blocsNombre(zone, chiffres, style = styleBoites(), options = {}) {
  if (!chiffres.m && !chiffres.c) return dizaines(zone, chiffres.d, chiffres.u, style, options);
  const groupes = [];
  if (chiffres.m) groupes.push(Array.from({ length: chiffres.m }, () => dessinMillier(style)));
  if (chiffres.c) groupes.push(Array.from({ length: chiffres.c }, () => dessinCentaine(style)));
  if (chiffres.d) groupes.push(Array.from({ length: chiffres.d }, () => dessinDiz(style, 10, false)));
  if (chiffres.u) groupes.push([dessinDiz(style, chiffres.u, true)]);
  zone.innerHTML = "";
  const cont = el("div", { class: "dizainesRangee" });
  zone.append(cont);
  groupes.forEach(groupe => {
    const row = el("div", { class: "dizainesBoites" });
    groupe.forEach(piece => {
      const e = el("div", { class: "dizainesBoiteImage" }, piece.svg);
      e.dataset.w = piece.w;
      e.dataset.h = piece.h;
      row.append(e);
    });
    cont.append(row);
  });
  const n = chiffres.m * 1000 + chiffres.c * 100 + chiffres.d * 10 + chiffres.u;
  const parts = ORDRE_R.slice()
    .reverse()
    .filter(niveauRang => chiffres[niveauRang])
    .map(
      niveauRang => `${chiffres[niveauRang]} ${chiffres[niveauRang] > 1 ? RANGS[niveauRang].nom : RANGS[niveauRang].sg}`
    );
  if (style.total && options.total !== false)
    zone.append(
      el(
        "div",
        { class: "dizainesTotal" },
        `${n.toLocaleString("fr-FR")} <small>= ${parts.length > 1 ? parts.slice(0, -1).join(", ") + " et " + parts.at(-1) : parts[0]}</small>`
      )
    );
  requestAnimationFrame(() => {
    const largeurTotale = zone.clientWidth,
      hauteurTotale = zone.clientHeight - (zone.querySelector(".dizainesTotal")?.offsetHeight || 0) - 8,
      espace = 0.7;
    /** La hauteur totale des groupes pour une échelle donnée. */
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
    cont.querySelectorAll(".dizainesBoiteImage").forEach(element => {
      element.style.width = +element.dataset.w * echelle + "px";
      element.style.height = +element.dataset.h * echelle + "px";
    });
  });
}
/* sous le total : « = 3 dizaines et 4 unités » */
function decompositionHtml(nombreDiz, nombreUnites) {
  const pluriel = n => (n > 1 ? "s" : ""),
    unites = nombreUnites ? ` et ${nombreUnites} unité${pluriel(nombreUnites)}` : "";
  return ` <small>= ${nombreDiz} dizaine${pluriel(nombreDiz)}${unites}</small>`;
}
/* une pastille de couleur d'une rangée (marquée si c'est la couleur actuelle) */
const pastilleHtml = (nom, cle, teinte, actuelle) =>
  html`<button class="echantillonCouleur${actuelle === teinte ? " on" : ""}" ${html`data-${cle}`}="${teinte}" style="background:${teinte}" title="${nom}" aria-label="${nom} : ${teinte}"
    aria-pressed="${actuelle === teinte}"></button>`;
/* la petite image d'une représentation, pour le bouton qui la choisit */
function apercuDeRepresentationHtml(style, niveauRang) {
  const piece = dessinDiz({ ...style, repr: niveauRang, sens: SENS_REPR[niveauRang] || "h" }, 10, false);
  const dessinHtml = piece.svg;
  return html`<span class="dizainesAspectApercu" style="aspect-ratio:${piece.w}/${piece.h}">${html.brut(dessinHtml)}</span>`;
}
/* un bouton par représentation de la dizaine, avec son aperçu */
const boutonsDeRepresentationHtml = style =>
  html`${Object.entries(REPRES_DIZ).map(
    ([cle, valeur]) =>
      html`<button class="btn${style.repr === cle ? " on" : ""}" data-representation="${cle}">${apercuDeRepresentationHtml(style, cle)}<span>${valeur}</span></button>`
  )}`;
/* jetons et perles : le choix de leur forme */
function formesDesJetonsHtml(style) {
  if (!["boite", "constellation", "perles"].includes(style.repr)) return "";
  return html`<h4>${style.repr === "perles" ? "Perles" : "Jetons"}</h4><div class="dizainesAspectFormes">${Object.entries(
    FORMES_BOITES
  ).map(([cle, forme]) => {
    const formeHtml = forme.svg(couleurDuRang(style, "d"));
    return html`<button class="btn${style.forme === cle ? " on" : ""}" data-forme-jeton="${cle}"><svg viewBox="0 0 10 10">${html.brut(formeHtml)}</svg>${forme.nom}</button>`;
  })}</div>`;
}
/* les noms des deux sens (couché, debout) selon la représentation */
const SENS_DES_REPRESENTATIONS = new Map([
  ["barre", ["Barres couchées", "Barres debout"]],
  ["buchettes", ["Fagots couchés", "Fagots debout"]],
  ["perles", ["Tiges couchées", "Tiges debout"]],
]);
/* le choix du sens des éléments (rien pour la monnaie) */
function sensDesElementsHtml(style) {
  if (style.repr === "monnaie") return "";
  const sens = SENS_DES_REPRESENTATIONS.get(style.repr) || ["Couchée", "Debout"];
  return html`<div class="groupeTroisBoutons"><button class="btn${style.sens !== "v" ? " on" : ""}" data-s="h">${sens[0]}</button><button class="btn${style.sens === "v" ? " on" : ""}"
    data-s="v">${sens[1]}</button></div>`;
}
/** panneau « Aspect des éléments » : représentation de la dizaine, jetons, couleur de chaque rang, 2ᵉ couleur du 5 + 5,
   fond des boîtes ; chaque couleur se choisit dans la palette ou avec « Autre » (sélecteur de couleur du système) */
const AspectBoites = {
  RANGS_C: [
    ["u", "Unités"],
    ["d", "Dizaines"],
    ["c", "Centaines"],
    ["m", "Milliers"],
  ],
  /** Ouvre la fenêtre de réglage de l'aspect des éléments. */
  ouvrir(apres) {
    this.apres = apres;
    Panneaux.basculer("aspect", { titre: "Aspect des éléments", icone: "grille", largeur: 44, h: 40 }, conteneur => {
      this.corps = conteneur;
      this.rendre();
    });
  },
  /** Modifie le style des éléments (fonction donnée) et redessine. */
  regler(modifier) {
    Tableau.regler(etat => {
      etat.maths.boitesStyle = { ...styleBoites() };
      modifier(etat.maths.boitesStyle);
    });
    this.rendre();
    this.apres?.();
  },
  /* une rangée de couleurs : pastilles, puis « Autre » ; cle = attribut data- de la rangée */
  rangeeHtml(nom, cle, liste, actuelle) {
    const hex = /^#[0-9a-f]{6}$/i.test(actuelle) ? actuelle : "#d23b3b",
      perso = !liste.includes(actuelle);
    return html`<div class="dizainesAspectLigne" data-ligne="${cle}"><span class="dizainesAspectNom">${nom}</span><span
      class="dizainesAspectCouleurs">${liste.map(teinte => pastilleHtml(nom, cle, teinte, actuelle))}<label class="dizainesAspectPerso${perso ? " on" : ""}" title="Autre couleur"><input
        type="color" ${html`data-${cle}-p`} value="${hex}" aria-label="${nom} : autre couleur"><span>Autre</span></label></span></div>`;
  },
  /** Dessine la fenêtre des réglages d'aspect. */
  rendre() {
    const corps = this.corps;
    if (!corps?.isConnected) return;
    const style = styleBoites();
    const couleurs = COULEURS_NUM[Tableau.prefs().couleursNum || "classique"];
    corps.innerHTML = this.panneauHtml(style, couleurs);
    this.brancher(corps, couleurs);
  },
  /* le panneau : représentations (avec leur aperçu), jetons, couleurs de chaque rang, sens, total */
  panneauHtml(style, couleurs) {
    return html`<div class="dizainesAspect">
      <h4>Représentation</h4><div class="dizainesAspectRepresentations">${boutonsDeRepresentationHtml(style)}</div>
      ${formesDesJetonsHtml(style)}
      <h4>Couleurs des éléments</h4>
      ${this.couleursDesElementsHtml(style, couleurs)}
      ${sensDesElementsHtml(style)}
      <label class="boutonBascule"><input type="checkbox" id="dizainesAspectTotal" ${style.total ? html`checked` : ""}> Afficher le nombre sous les dizaines</label></div>`;
  },
  /* les couleurs de chaque rang, de la 2ᵉ couleur (5 + 5) et du fond des boîtes ; la monnaie garde ses couleurs */
  couleursDesElementsHtml(style, couleurs) {
    if (style.repr === "monnaie")
      return html`<p class="small">La monnaie garde les vraies couleurs des pièces et des billets.</p>`;
    // ce qui change selon la représentation : 2ᵉ couleur des bûchettes (l'élastique), fond des boîtes
    const nomDesCinq = style.repr === "buchettes" ? "Élastique" : "5 suivantes",
      boites = ["boite", "constellation"].includes(style.repr);
    return html`<div class="aspCR">${this.RANGS_C.map(([niveauRang, valeur]) => this.rangeeHtml(valeur, "cr-" + niveauRang, COULEURS_BOITES, couleurDuRang(style, niveauRang)))}
        ${style.cinq ? this.rangeeHtml(nomDesCinq, "aspect-couleur-deux", COULEURS_BOITES, style.couleur2) : ""}
        ${boites ? this.rangeeHtml("Fond des boîtes", "aspect-fond", FONDS_BOITES, style.fond || "#ffffff") : ""}</div>
      <div class="aspRap"><button class="btn" id="asColonnes" title="${couleurs.nom}">Comme les colonnes du tableau</button><button class="btn" id="dizainesAspectUneCouleur" title="Toutes les \
couleurs comme celle des dizaines">Une seule couleur</button></div>
      <label class="boutonBascule"><input type="checkbox" id="asCinq" ${style.cinq ? html`checked` : ""}> ${style.repr === "buchettes" ? "Élastique de couleur" : "Deux couleurs : 5 + 5"}</label>`;
  },
  /** Branche les boutons de la fenêtre d'aspect. */
  brancher(conteneur, couleurs) {
    // règle la couleur d'un seul rang (unités, dizaines…) sans toucher aux autres
    const rang = (niveauRang, teinte) => style => {
      style.couleursDesRangs = { ...(style.couleursDesRangs || {}), [niveauRang]: teinte };
    };
    // changer de représentation : le sens (couché ou debout) prend celui qui lui convient (SENS_REPR)
    conteneur.querySelectorAll("[data-representation]").forEach(
      element =>
        (element.onclick = () =>
          this.regler(style => {
            style.repr = element.dataset.representation;
            style.sens = SENS_REPR[element.dataset.representation] || "h";
          }))
    );
    conteneur
      .querySelectorAll("[data-forme-jeton]")
      .forEach(element => (element.onclick = () => this.regler(style => (style.forme = element.dataset.formeJeton))));
    // couleurs : pour chaque rang, une pastille à cliquer ou un sélecteur de couleur
    for (const [niveauRang] of this.RANGS_C) {
      conteneur
        .querySelectorAll(`[data-cr-${niveauRang}]`)
        .forEach(
          element =>
            (element.onclick = () => this.regler(rang(niveauRang, element.getAttribute(`data-cr-${niveauRang}`))))
        );
      const paquet = conteneur.querySelector(`[data-cr-${niveauRang}-p]`);
      if (paquet) paquet.onchange = () => this.regler(rang(niveauRang, paquet.value));
    }
    conteneur
      .querySelectorAll("[data-aspect-couleur-deux]")
      .forEach(
        element => (element.onclick = () => this.regler(style => (style.couleur2 = element.dataset.aspectCouleurDeux)))
      );
    conteneur
      .querySelector("[data-aspect-couleur-deux-p]")
      ?.addEventListener("change", evenement => this.regler(style => (style.couleur2 = evenement.target.value)));
    conteneur
      .querySelectorAll("[data-aspect-fond]")
      .forEach(element => (element.onclick = () => this.regler(style => (style.fond = element.dataset.aspectFond))));
    conteneur
      .querySelector("[data-aspect-fond-p]")
      ?.addEventListener("change", evenement => this.regler(style => (style.fond = evenement.target.value)));
    // « Comme les colonnes du tableau » : chaque rang prend la couleur de sa colonne ; « Une seule couleur » reprend celle des dizaines
    $("#asColonnes", conteneur)?.addEventListener("click", () =>
      this.regler(style => {
        style.couleursDesRangs = { u: couleurs.u, d: couleurs.d, c: couleurs.c, m: couleurs.m };
      })
    );
    $("#dizainesAspectUneCouleur", conteneur)?.addEventListener("click", () =>
      this.regler(style => {
        style.couleur = couleurDuRang(style, "d");
        style.couleursDesRangs = null;
      })
    );
    conteneur
      .querySelectorAll("[data-s]")
      .forEach(element => (element.onclick = () => this.regler(style => (style.sens = element.dataset.s))));
    $("#asCinq", conteneur)?.addEventListener("change", evenement =>
      this.regler(style => (style.cinq = evenement.target.checked))
    );
    $("#dizainesAspectTotal", conteneur).onchange = evenement =>
      this.regler(style => (style.total = evenement.target.checked));
  },
};

export {
  STYLE_BOITES,
  COULEURS_BOITES,
  couleurDuRang,
  styleBoites,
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

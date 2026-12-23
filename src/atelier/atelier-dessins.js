/* Atelier, dessins : le dessin de chaque type d'élément et de chaque page, à l'écran comme à l'impression.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js (esc), coeur/monnaie-images.js,
     texte-riche.js, imagier.js et atelier-couleurs.js.
   Données : rien ne s'enregistre ici : chaque fonction rend du HTML ou du SVG (en millimètres) d'après un élément.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.DESSIN[type] rend l'élément d'un type, les icônes se
     calent près de leur consigne (aimant). */
import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { DESSINS_D_ECRITURE } from "./atelier-dessins-ecriture.js";
import { DESSINS_DES_FIGURES } from "./atelier-dessins-figures.js";
import { DESSINS_DES_NOMBRES } from "./atelier-dessins-nombres.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { esc, html } from "../coeur/page.js";

/** La mise en forme des mots d'un dessin (tableau, étiquettes…) : ses classes et son style, à ajouter à l'élément.
 *  @typedef {{ classes: string, style: string }} FormeDesMots */

const PARTIE_DESSINS_DE_L_ATELIER = {
  /* le dessin de chaque type d'élément : écriture, nombres, figures (trois modules voisins, un par famille) */
  DESSIN: { ...DESSINS_D_ECRITURE, ...DESSINS_DES_FIGURES, ...DESSINS_DES_NOMBRES },

  /** @returns {boolean} */
  estTexte: (/** @type {import('./atelier.js').ElementAtelier} */ e) => e.type === "texte" || e.type === "consigne",

  /* les éléments qui contiennent des mots, en dehors des textes : leur mise en forme vaut pour tous leurs mots (29 novembre
     2026) */
  MOTS: [
    "tableau",
    "reponse",
    "barres",
    "balance",
    "dessin",
    "relier",
    "etiquettes",
    "frise",
    "graphique",
    "droite",
    "tabnombres",
    "numeration",
  ],
  /** @returns {boolean} */
  aMots: (/** @type {import('./atelier.js').ElementAtelier | undefined} */ e) => !!e && Atelier.MOTS.includes(e.type),
  /* classes et variables de la mise en forme d'un élément à mots (lues par atelier.css sur ses textes) */
  /** @returns {FormeDesMots} */
  formeMots(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    if (!Atelier.aMots(e)) return { classes: "", style: "" };
    const teinte = TexteRiche.couleur(e.couleur),
      classes = [
        e.gras && "atelierFormeGras",
        e.italique && "atelierFormeItalique",
        e.souligne && "atelierFormeSouligne",
        teinte && "atelierFormeCouleur",
        e.police === "cursive" && "atelierPoliceCursive",
        e.police === "capitales" && "atelierPoliceCapitales",
      ]
        .filter(Boolean)
        .join(" ");
    return { classes: classes ? " " + classes : "", style: teinte ? `;--atC:${teinte}` : "" };
  },

  /** Écrit un élément de la page en HTML. @returns {string} */
  htmlEl(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {boolean} */ ecran) {
    const choisi = ecran && Atelier.elementChoisi === e.id;
    if (Atelier.estTexte(e)) return Atelier.htmlTexte(e, choisi);
    const zoneCases = choisi && Atelier.caseAct?.id === e.id ? Atelier.zoneCases(e) : null;
    const forme = Atelier.formeMots(e);
    const caseActive = zoneCases
      ? `<i class="atelierCaseActive" style="left:${zoneCases.x}mm;top:${zoneCases.y}mm;` +
        `width:${zoneCases.w}mm;height:${zoneCases.h}mm"></i>`
      : "";
    const place = `left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;height:${e.h}mm${forme.style}`;
    return (
      `<div class="atelierElement${choisi ? " elementChoisi" : ""}${forme.classes}" data-id="${e.id}" style="${place}">` +
      `${(Atelier.DESSIN[e.type] || Atelier.DESSIN.quadrillage)(e)}${caseActive}` +
      `${choisi && !e.attache ? '<i class="atelierPoignee"></i>' : ""}</div>`
    );
  },
  /** Écrit un texte ou une consigne de la page en HTML : sa mise en forme, son numéro, ses mots. @returns {string} */
  htmlTexte(/** @type {import('./atelier.js').ElementAtelier} */ e, /** @type {boolean} */ choisi) {
    const decoration = e.souligne && !TexteRiche.avecMorceaux(e) ? "underline" : "none";
    const style =
      `left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;font-size:${e.taille}pt;line-height:${+e.interligne || 1.25};` +
      `font-weight:${e.gras ? 700 : 400};font-style:${e.italique ? "italic" : "normal"};text-decoration:${decoration};` +
      `color:${esc(TexteRiche.couleur(e.couleur) || COULEURS_ATELIER.encreNoire)};text-align:${Atelier.AL[/** @type {string} */ (e.alignement)] || "left"};` +
      TexteRiche.police(e.police);
    const numero = e.numero ? `<span class="atelierNumero" contenteditable="false">${+e.numero}</span>` : "";
    return (
      `<div class="atelierElement atelierTexte${choisi ? " elementChoisi" : ""}" data-id="${e.id}" style="${style}">` +
      `${numero}<span class="texteElementAtelier">${TexteRiche.html(e, esc)}</span></div>`
    );
  },

  /** @returns {string} */
  pageHtml: (/** @type {import('./atelier.js').PageAtelier} */ page, ecran = false) =>
    page.elements
      .map((/** @type {import('./atelier.js').ElementAtelier} */ element) => Atelier.htmlEl(element, ecran))
      .join(""),

  /** @returns {MorceauHtml} */
  pageNue: (/** @type {import('./atelier.js').PageAtelier} */ page, /** @type {string} */ fmt) =>
    html`<div class="atelierPage" style="width:${Atelier.FORMATS[fmt].w}mm;height:${Atelier.FORMATS[fmt].h}mm">${page && html.brut(Atelier.pageHtml(page))}</div>`,

  /** Dessine la miniature d'une page. @returns {MorceauHtml} */
  mini: (
    /** @type {import('./atelier.js').PageAtelier} */ page,
    /** @type {string} */ fmt,
    /** @type {number} */ larg
  ) => {
    const format = Atelier.FORMATS[fmt],
      k = larg / (format.w * Atelier.PX);
    return html`<span class="atelierMiniature" style="width:${larg}px;height:${Math.round(format.h * Atelier.PX * k)}px">\
<span class="atelierPage" style="width:${format.w}mm;height:${format.h}mm;transform:scale(${k})">${html.brut(Atelier.pageHtml(page))}</span></span>`;
  },

  /* ---------- icônes aimantées à une consigne ---------- */
  /** @returns {number} */
  hLigne: (/** @type {import('./atelier.js').ElementAtelier} */ consigne) =>
    (consigne.taille * (+consigne.interligne || 1.25) * 25.4) / 72,
  /** Où poser une icône pour qu'elle se colle à gauche d'une consigne, au milieu de sa première ligne.
   *  @returns {PointXY} */
  ancre: (
    /** @type {import('./atelier.js').ElementAtelier} */ consigne,
    /** @type {import('./atelier.js').ElementAtelier} */ icone
  ) => ({
    x: consigne.x - icone.w - 2,
    y: consigne.y + (Atelier.hLigne(consigne) - icone.h) / 2,
  }),

  /** Cherche la consigne à laquelle accrocher une icône proche.
   *  @returns {import('./atelier.js').ElementAtelier | null} */
  aimant(
    /** @type {import("./atelier.js").ElementAtelier} */ icone,
    /** @type {import("./atelier.js").ElementAtelier[]} */ els = Atelier.P().elements
  ) {
    let meilleur = null;
    for (const consigne of els)
      if (Atelier.estTexte(consigne)) {
        const ancre = Atelier.ancre(consigne, icone),
          distance = Math.hypot(ancre.x - icone.x, ancre.y - icone.y);
        if (distance < 12 && (!meilleur || distance < meilleur.distance))
          meilleur = { consigne: consigne, distance: distance };
      }
    return meilleur?.consigne || null;
  },

  /** Fait suivre aux icônes attachées la consigne qu'elles accompagnent. */
  suivre(/** @type {import("./atelier.js").ElementAtelier[]} */ els = Atelier.P().elements) {
    for (const icone of els)
      if (icone.type === "icone" && icone.attache) {
        const consigne = els.find(
          (/** @type {import('./atelier.js').ElementAtelier} */ element) => element.id === icone.attache
        );
        if (!consigne || !Atelier.estTexte(consigne)) delete icone.attache;
        else Object.assign(icone, Atelier.ancre(consigne, icone));
      }
  },
};
Atelier.declarerPartie(PARTIE_DESSINS_DE_L_ATELIER);
/** Les membres des dessins (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DESSINS_DE_L_ATELIER} MembresDesDessins */

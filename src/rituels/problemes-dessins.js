/* Problèmes, dessins : le schéma en barres (SVG) d'un problème, avec ou sans objets dessinés (option « Illustrer ») ;
   « Manipuler » (problemes-manipuler.js) en reprend les éléments.
   Couche : fonctions (rituels/).
   Données : rien de lu ni d'écrit : des textes SVG rendus à partir d'un schéma.
   Accroches : aucune.
   Pourquoi ainsi : sorti de problemes.js ; Probleme.declarerPartie y ajoute ces membres, comme les autres objets écrits
     en plusieurs fichiers. schema() (112 lignes) est coupé en un schéma par forme : parties-tout, comparaison, groupes égaux. */
import { esc } from "../coeur/page.js";
import { Probleme } from "./problemes.js";
import { COULEURS_DES_FICHES, COULEURS_DES_PARTIES, COULEURS_DES_SCHEMAS } from "./rituels-couleurs.js";
import { ImgMonnaie } from "../tableaux/dizaines.js";

/** Les couleurs propres aux schémas : la correction, le texte posé sur une barre pleine et la pièce d'un euro dessinée
 *  quand son image manque. */
const COULEURS_DES_PROBLEMES = Object.freeze({
  correction: "#1d7a43",
  texteSurBarre: "#fff",
  piece: "#f2c94c",
  bordDePiece: "#a87b12",
  texteDePiece: "#5b3d00",
});

/** @typedef {import("./problemes.js").ProblemeAffiche} ProblemeAffiche */
/** Une quantité d'un schéma : sa valeur, si elle est cherchée, son étiquette, si elle est barrée, le nom de la personne.
 *  @typedef {{valeur: number, inconnue?: boolean, etiquette?: string, barre?: boolean, n?: string}} PartieDeSchema */
/** Un schéma en barres : sa forme (k : « pt » parties-tout, « comp » comparaison, sinon groupes égaux) et, selon elle, ses
 *  parties, ses quantités comparées et leur écart, la part répétée n fois ou le tout.
 *  @typedef {{k: string, tout: PartieDeSchema, parties: PartieDeSchema[], comparees: PartieDeSchema[],
 *    ecart: PartieDeSchema, part: PartieDeSchema, n: number, nombreInconnu?: boolean}} SchemaDeProbleme */
/** Un élément dessiné : sa taille en unités SVG (10 = une case) et son dessin. @typedef {{w: number, h: number, svg: string}} ElementDessine */
/** Ce que partagent les trois schémas : largeur, couleurs, étiquettes du nombre, accolade (voir outilsSchema).
 *  @typedef {{W: number, departX: number, inc: (partie: PartieDeSchema) => boolean|undefined,
 *    etiquette: (partie: PartieDeSchema, x: number, w: number, y: number, couleurObjet?: string) => string,
 *    sous: (partie: PartieDeSchema, x: number, w: number, y: number) => string,
 *    acc: (x: number, w: number, y: number, h: number) => string,
 *    opacite: (partie: PartieDeSchema) => number, couleurDuTexte: (partie: PartieDeSchema, teinte: string) => string,
 *    classe: string}} OutilsDeSchema */

/** Les objets à ranger dans un cadre (x, y, l, h). @typedef {{n: number, e: string, cadre: number[], couleurObjet?: string}} ObjetsARanger */
/** @typedef {import("./problemes.js").MembresDeProbleme} MembresDeProbleme */
/** Les membres du dessin (schémas, objets, monnaie) ajoutés à Probleme.
 *  @typedef {{illu: (probleme: ?ProblemeAffiche) => string, illustrable: (probleme: ?ProblemeAffiche) => boolean,
 *    element: (genre: string, e: string, couleurObjet?: string) => ElementDessine,
 *    poser: (element: ElementDessine, x: number, y: number, tailleCase: number) => string,
 *    objets: (n: number, e: string, x: number, y: number, w: number, h: number, opacite?: number, couleurObjet?: string,
 *      paquets?: boolean) => string,
 *    objetsRanges: (parametres: ObjetsARanger) => ?string, objetsEnPaquets: (parametres: ObjetsARanger) => ?string,
 *    enPaquets: (schema: SchemaDeProbleme) => boolean, schema: (schema: SchemaDeProbleme, e?: string, sol?: boolean) => string,
 *    outilsSchema: (e: string, sol: boolean) => OutilsDeSchema,
 *    schemaParties: (schema: SchemaDeProbleme, e: string, sol: boolean, outils: OutilsDeSchema) => string,
 *    schemaComparaison: (schema: SchemaDeProbleme, e: string, sol: boolean, outils: OutilsDeSchema) => string,
 *    schemaGroupes: (schema: SchemaDeProbleme, e: string, sol: boolean, outils: OutilsDeSchema) => string}} MembresDuDessin */

/** Les quantités dessinées d'un schéma : les parties (parties-tout), les quantités comparées (comparaison) ou la part seule.
 *  @param {SchemaDeProbleme} schema
 *  @returns {number[]} */
function valeursDuSchema(schema) {
  if (schema.k === "pt") return schema.parties.map(partie => partie.valeur);
  if (schema.k === "comp") return schema.comparees.map(partie => partie.valeur);
  return [schema.part.valeur];
}
/** La hauteur du libellé d'une barre : 98 sans objets ; avec des objets, au milieu de la barre si la quantité est cherchée, en bas sinon.
 *  @param {string} avecObjets l'objet dessiné (vide : aucun) @param {boolean|undefined} inconnue la quantité est cherchée @param {number} hauteur de la barre @returns {number} */
function ordonneeDuLibelle(avecObjets, inconnue, hauteur) {
  if (!avecObjets) return 98;
  return inconnue ? 52 + hauteur / 2 + 12 : 52 + hauteur - 12;
}
/** Le dessin des problèmes : schémas en barres, objets et monnaie (membres de Probleme). */
Probleme.declarerPartie({
  /* ---------- schéma en barres (SVG) ---------- */
  /** objet dessiné dans les barres (option « Illustrer ») : l'émoji de l'énoncé, ou la monnaie pour les prix ;
     problèmes gardés avant l'option : l'émoji des quantités, ou les euros de l'énoncé */
  /** @param {?ProblemeAffiche} probleme @returns {string} */
  illu(probleme) {
    return (
      probleme?.pictogramme ||
      (/euros?\b/.test(probleme?.texte || "") ? "€" : /** @type {string} */ (probleme?.quantites?.[0]?.[1])) ||
      ""
    );
  },
  /** Le problème a-t-il un schéma et un objet à dessiner ? @param {?ProblemeAffiche} probleme @returns {boolean} @this {MembresDeProbleme} */
  illustrable(probleme) {
    return !!(probleme?.schemas?.length && this.illu(probleme));
  },
  /** un élément de l'illustration et de « Manipuler », en unités SVG (10 = une case) : genre = "u" (un objet), "d" (une barquette
     de 10, comme la dizaine du tableau de numération), "c" (un plateau de 10 barquettes) ; avec la monnaie, comme la
     représentation « Monnaie » du tableau de numération : pièce de 1 €, billets de 10 € et de 100 € (vraies images).
     @param {string} genre @param {string} e @param {string} [couleurObjet] @returns {ElementDessine} */
  element(genre, e, couleurObjet = COULEURS_DES_SCHEMAS.neutre) {
    if (e === "€") {
      /** Une image de monnaie (billet ou pièce) avec sa taille, pour les schémas illustrés. */
      const image = (
        /** @type {string} */ valeur,
        /** @type {number} */ largeur,
        /** @type {number} */ hauteur,
        /** @type {string} */ classeCss
      ) => ({
        w: largeur / 10,
        h: hauteur / 10,
        svg: `<g class="${classeCss}">${ImgMonnaie.image(valeur, 0, 0, largeur, hauteur)}</g>`,
      });
      if (genre !== "u") return genre === "d" ? image("1000", 64, 34, "pbBillet") : image("10000", 74, 40, "pbBillet");
      return ImgMonnaie.url("100")
        ? image("100", 12, 12, "problemePiece")
        : {
            w: 1.2,
            h: 1.2,
            svg: `<g class="problemePiece"><circle cx="6" cy="6" r="5.4" fill="${COULEURS_DES_PROBLEMES.piece}" stroke="${COULEURS_DES_PROBLEMES.bordDePiece}" stroke-width=".8"/><text x="6" y="7.6" fill="${COULEURS_DES_PROBLEMES.texteDePiece}" text-anchor="middle" style="font:700 4.4px Glacis Lecture,sans-serif">1€</text></g>`,
          };
    }
    /** Écrit l'émoji de l'énoncé en (x, y), à la taille de police donnée. */
    const ecrireEmoji = (
      /** @type {number|string} */ x,
      /** @type {number|string} */ y,
      /** @type {number} */ taillePolice
    ) => `<text x="${x}" y="${y}" class="problemeDessinTexte" style="font-size:${taillePolice}px">${esc(e)}</text>`;
    if (genre === "u") return { w: 1, h: 1, svg: ecrireEmoji(5, 5.3, 7.8) };
    if (genre === "d") {
      let dessin = `<rect x=".6" y=".6" width="104.8" height="12.8" rx="4" fill="${couleurObjet}" fill-opacity=".13" stroke="${couleurObjet}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      for (let i = 0; i < 10; i++) dessin += ecrireEmoji(6 + i * 10.4, 7.2, 8.2);
      return { w: 10.6, h: 1.4, svg: dessin };
    }
    let dessin = `<rect x=".8" y=".8" width="104.4" height="104.4" rx="5" fill="${couleurObjet}" fill-opacity=".12" stroke="${couleurObjet}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
    for (let j = 0; j < 10; j++) {
      dessin += `<rect x="2.4" y="${(2.4 + j * 10.2).toFixed(1)}" width="101.2" height="9.4" rx="3" fill="none" stroke="${couleurObjet}" stroke-opacity=".45" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
      for (let i = 0; i < 10; i++) dessin += ecrireEmoji((7.4 + i * 10.1).toFixed(1), (7.1 + j * 10.2).toFixed(1), 7.6);
    }
    return { w: 10.6, h: 10.6, svg: dessin };
  },
  /** Un élément posé en (x, y), une case mesurant tailleCase.
   *  @param {ElementDessine} element @param {number} x @param {number} y @param {number} tailleCase @returns {string} */
  poser(element, x, y, tailleCase) {
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(tailleCase / 10).toFixed(4)})">${element.svg}</g>`;
  },
  /** n objets dans un cadre (x, y, l, h) : un à un, 1 à 4 rangées, le plus grand possible ; en paquets (dès qu'une quantité
     du schéma dépasse 20) : plateaux de 100, barquettes de 10 et objets seuls, rangés de gauche à droite.
     Rien si les objets seraient trop petits pour être vus.
     @param {number} n @param {string} e @param {number} x @param {number} y @param {number} w @param {number} h
     @param {number} [opacite] @param {string} [couleurObjet] @param {boolean} [paquets] @returns {string} @this {MembresDeProbleme} */
  objets(n, e, x, y, w, h, opacite = 1, couleurObjet, paquets = n > 20) {
    if (!e || !(n >= 1) || n > 999) return "";
    const rangement = !paquets || n < 10 ? this.objetsRanges : this.objetsEnPaquets;
    const out = rangement.call(this, { n, e, cadre: [x, y, w, h], couleurObjet });
    if (out === null) return "";
    return `<g class="problemeObjet"${opacite < 1 ? ` opacity="${opacite}"` : ""}>${out}</g>`;
  },
  /** Les objets un à un, sur 1 à 4 rangées, le plus grand possible ; null s'ils seraient trop petits.
   *  @param {ObjetsARanger} parametres @returns {?string} @this {MembresDeProbleme} */
  objetsRanges({ n, e, cadre: [x, y, w, h], couleurObjet }) {
    let out = "";
    const unite = this.element("u", e, couleurObjet);
    let best = /** @type {{nombreRangees: number, nombreColonnes: number, tailleDeCase: number}} */ (
      /** @type {unknown} */ (null)
    );
    for (let rangees = 1; rangees <= 4; rangees++) {
      const colonnes = Math.ceil(n / rangees),
        tailleCase = Math.min((w - 8) / (colonnes * unite.w), (h - 4) / (rangees * unite.h), 58 / unite.w);
      if (!best || tailleCase > best.tailleDeCase + 0.3)
        best = { nombreRangees: rangees, nombreColonnes: colonnes, tailleDeCase: tailleCase };
    }
    if (best.tailleDeCase * unite.w < 11) return null;
    const { nombreRangees: rangees, nombreColonnes: colonnes, tailleDeCase: tailleCase } = best,
      largeurCase = unite.w * tailleCase,
      chh = unite.h * tailleCase,
      departX = x + (w - colonnes * largeurCase) / 2,
      departY = y + (h - rangees * chh) / 2;
    for (let i = 0; i < n; i++)
      out += this.poser(
        unite,
        departX + (i % colonnes) * largeurCase,
        departY + Math.floor(i / colonnes) * chh,
        tailleCase
      );
    return out;
  },
  /** Les objets en paquets : plateaux de 100, barquettes de 10 et objets seuls ; null s'ils seraient trop petits.
   *  @param {ObjetsARanger} parametres @returns {?string} @this {MembresDeProbleme} */
  objetsEnPaquets({ n, e, cadre: [x, y, w, h], couleurObjet }) {
    let out = "";
    const elements = [
      ...Array(Math.floor(n / 100)).fill("c"),
      ...Array(Math.floor((n % 100) / 10)).fill("d"),
      ...Array(n % 10).fill("u"),
    ].map(genre => this.element(genre, e, couleurObjet));
    /** Essaie de ranger les éléments en lignes à une taille donnée ; rend leurs positions et la taille occupée. */
    const placer = (/** @type {number} */ tailleCase) => {
      const position = [];
      let curseurX = 0,
        curseurY = 0,
        hauteurLigne = 0,
        largeur = 0;
      for (const element of elements) {
        const largeurElement = element.w * tailleCase;
        if (curseurX > 0 && curseurX + largeurElement > w - 4) {
          curseurX = 0;
          curseurY += hauteurLigne + 0.35 * tailleCase;
          hauteurLigne = 0;
        }
        position.push([curseurX, curseurY]);
        curseurX += largeurElement + 0.35 * tailleCase;
        hauteurLigne = Math.max(hauteurLigne, element.h * tailleCase);
        largeur = Math.max(largeur, curseurX - 0.35 * tailleCase);
      }
      return { positions: position, largeur, haut: curseurY + hauteurLigne };
    };
    let petite = 1,
      grande = 40;
    for (let k = 0; k < 18; k++) {
      const milieu = (petite + grande) / 2,
        essai = placer(milieu);
      if (essai.haut <= h - 4 && essai.largeur <= w - 4) petite = milieu;
      else grande = milieu;
    }
    if (petite < 3) return null;
    const pose = placer(petite),
      departX = x + (w - pose.largeur) / 2,
      departY = y + (h - pose.haut) / 2;
    elements.forEach((element, i) => {
      out += this.poser(element, departX + pose.positions[i][0], departY + pose.positions[i][1], petite);
    });

    return out;
  },
  /** En paquets de 10 dès qu'une quantité dessinée du schéma dépasse 20 (les autres quantités de 10 et plus aussi).
   *  @param {SchemaDeProbleme} schema @returns {boolean} */
  enPaquets(schema) {
    return Math.max(...valeursDuSchema(schema)) > 20;
  },
  /** schéma s ; e : objet de l'illustration (vide : schéma seul) ; sol : correction montrée, les quantités
     écrites (en vert) et, illustrées, dessinées comme les autres.
     @param {SchemaDeProbleme} schema @param {string} [e] @param {boolean} [sol] @returns {string} @this {MembresDeProbleme} */
  schema(schema, e = "", sol = false) {
    const outils = this.outilsSchema(e, sol);
    if (schema.k === "pt") return this.schemaParties(schema, e, sol, outils);
    if (schema.k === "comp") return this.schemaComparaison(schema, e, sol, outils);
    return this.schemaGroupes(schema, e, sol, outils);
  },
  /** les outils que partagent les trois schémas (largeur, couleurs, étiquettes du nombre, accolade) pour l'illustration e
     (vide : schéma seul) et la correction sol. @param {string} e @param {boolean} sol @returns {OutilsDeSchema} */
  outilsSchema(e, sol) {
    const largeur = 820,
      departX = 10,
      inc = (/** @type {PartieDeSchema} */ partie) => partie.inconnue && !sol;
    const etiquette = (
      /** @type {PartieDeSchema} */ partie,
      /** @type {number} */ x,
      /** @type {number} */ w,
      /** @type {number} */ y,
      /** @type {string|undefined} */ couleurObjet
    ) =>
      `<text x="${x + w / 2}" y="${y}" class="etiquetteSchemaProbleme${partie.inconnue && sol ? " pbSol" : ""}" fill="${partie.inconnue && sol ? COULEURS_DES_PROBLEMES.correction : couleurObjet || COULEURS_DES_FICHES.encre}">${inc(partie) ? "?" : esc(partie.valeur)}</text>`;
    /** Écrit le nom d'une partie sous sa barre (rien sans nom). */
    const sous = (
      /** @type {PartieDeSchema} */ partie,
      /** @type {number} */ x,
      /** @type {number} */ w,
      /** @type {number} */ y
    ) =>
      partie.etiquette
        ? `<text x="${x + w / 2}" y="${y}" class="problemeDessinLibelle">${esc(partie.etiquette)}</text>`
        : "";
    const acc = (/** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ y, /** @type {number} */ h) =>
      `<path d="M${x} ${y + h}v${-h * 0.5}q0 ${-h * 0.5} ${h * 0.5} ${-h * 0.5}H${x + w / 2 - h * 0.5}q${h * 0.5} 0 ${h * 0.5} ${-h * 0.5}q0 ${h * 0.5} ${h * 0.5} ${h * 0.5}H${x + w - h * 0.5}q${h * 0.5} 0 ${h * 0.5} ${h * 0.5}v${h * 0.5}" fill="none" stroke="${COULEURS_DES_SCHEMAS.neutre}" stroke-width="3"/>`;
    /* illustré : barres claires et plus hautes, objets en haut, nombre en bas ; la quantité cherchée garde son « ? » jusqu'à la correction */
    const opacite = (/** @type {PartieDeSchema} */ partie) => {
        if (e) return 0.1;
        return partie.inconnue ? 0.18 : 0.85;
      },
      couleurT = (/** @type {PartieDeSchema} */ partie, /** @type {string} */ teinte) =>
        e || partie.inconnue ? teinte : COULEURS_DES_PROBLEMES.texteSurBarre;
    const classe = `cadreSchemaProbleme${e ? " illu" : ""}${sol ? " sol" : ""}`;
    return {
      W: largeur,
      departX,
      inc,
      etiquette,
      sous,
      acc,
      opacite,
      couleurDuTexte: couleurT,
      classe,
    };
  },
  /** Schéma parties-tout : une barre coupée en parties sous une accolade.
   *  @param {SchemaDeProbleme} schema @param {string} e @param {boolean} sol @param {OutilsDeSchema} outils @returns {string} @this {MembresDeProbleme} */
  schemaParties(schema, e, sol, outils) {
    const { W: largeur, departX, inc, etiquette, sous, acc, opacite, couleurDuTexte: couleurT, classe } = outils;
    // avec des objets à dessiner (e), les barres sont plus hautes pour les contenir
    const hauteur = e ? 124 : 70,
      total = schema.tout.valeur || 1,
      modePaquets = this.enPaquets(schema);
    // d'abord l'accolade du tout avec son étiquette, puis les parties de gauche à droite
    let x = departX,
      out =
        acc(departX, largeur, 22, 24) +
        etiquette(schema.tout, departX, largeur, 12) +
        (schema.tout.etiquette
          ? `<text x="${departX + largeur - 4}" y="12" class="problemeDessinLibelle" text-anchor="end">${esc(schema.tout.etiquette)}</text>`
          : "");
    // chaque partie est un rectangle dont la largeur suit sa valeur ; les couleurs tournent par trois ; une partie barrée est en pointillés avec une croix
    schema.parties.forEach((partie, i) => {
      const w = (largeur * partie.valeur) / total,
        teinte = COULEURS_DES_PARTIES[i % 3];
      out +=
        `<rect x="${x}" y="52" width="${w}" height="${hauteur}" rx="6" fill="${teinte}" fill-opacity="${opacite(partie)}" stroke="${teinte}" stroke-width="3"${partie.barre ? ' stroke-dasharray="10 6"' : ""}/>` +
        (e && !inc(partie)
          ? this.objets(partie.valeur, e, x + 2, 55, w - 4, hauteur - 42, 1, teinte, modePaquets)
          : "") +
        (partie.barre
          ? `<path d="M${x + 8} 62L${x + w - 8} ${52 + hauteur - 10}M${x + w - 8} 62L${x + 8} ${52 + hauteur - 10}" stroke="${teinte}" stroke-width="3" opacity=".55"/>`
          : "") +
        etiquette(partie, x, w, ordonneeDuLibelle(e, inc(partie), hauteur), couleurT(partie, teinte)) +
        sous(partie, x, w, 52 + hauteur + 28);
      x += w;
    });
    return `<svg viewBox="0 0 840 ${e ? 52 + hauteur + 40 : 160}" class="${classe}">${out}</svg>`;
  },
  /** Schéma de comparaison : deux barres l'une sous l'autre et l'écart en pointillés.
   *  @param {SchemaDeProbleme} schema @param {string} e @param {boolean} sol @param {OutilsDeSchema} outils @returns {string} @this {MembresDeProbleme} */
  schemaComparaison(schema, e, sol, outils) {
    const { W: largeur, departX, inc, etiquette, opacite, couleurDuTexte: couleurT, classe } = outils;
    const hauteurRangee = e ? 100 : 58,
      PAS = hauteurRangee + 16,
      maximum = Math.max(...schema.comparees.map(partie => partie.valeur)),
      largeurLibelle = 170,
      largeurBarres = largeur - largeurLibelle,
      largeurUnite = largeurBarres / maximum;
    /* un objet par unité, aligné d'une rangée à l'autre : la comparaison se voit terme à terme ; au-delà de 30, des
         barquettes de 10 (ou des billets) occupent la place de 10 unités */
    const tailleObjet = Math.min(largeurUnite * 0.92, hauteurRangee - 44, 54);
    const aligne = e && (maximum <= 30 ? tailleObjet >= 11 : largeurUnite >= 4);
    /** Dessine une rangée d'objets (ou de barquettes de 10) sur la barre. @param {number} n @param {number} y @param {number} x @param {string} couleurObjet @param {number} [opa] */
    const rangee = (n, y, x, couleurObjet, opa = 1) => {
      const centreY = y + (hauteurRangee - 34) / 2 + 2,
        barquette = /** @type {ElementDessine} */ (e && this.element("d", e, couleurObjet)),
        objet = /** @type {ElementDessine} */ (e && this.element("u", e, couleurObjet));
      let dessinRangee = "";
      const nombreBarquettes = maximum <= 30 ? 0 : Math.floor(n / 10);
      if (nombreBarquettes) {
        const echelleBarquette = Math.min((10 * largeurUnite * 0.96) / barquette.w, (hauteurRangee - 40) / barquette.h);
        for (let k = 0; k < nombreBarquettes; k++)
          dessinRangee += this.poser(
            barquette,
            x + k * 10 * largeurUnite + (10 * largeurUnite - barquette.w * echelleBarquette) / 2,
            centreY - (barquette.h * echelleBarquette) / 2,
            echelleBarquette
          );
      }
      for (let k = nombreBarquettes * 10; k < n; k++) {
        const echelleObjet = tailleObjet / objet.w;
        dessinRangee += this.poser(
          objet,
          x + (k + 0.5) * largeurUnite - tailleObjet / 2,
          centreY - (objet.h * echelleObjet) / 2,
          echelleObjet
        );
      }
      return `<g class="problemeObjet"${opa < 1 ? ` opacity="${opa}"` : ""}>${dessinRangee}</g>`;
    };
    // la hauteur de l'étiquette d'une valeur : en bas de la barre si elle contient des objets, sinon au milieu
    const yEtiquette = (/** @type {PartieDeSchema} */ partie, /** @type {number} */ y) =>
      e && !inc(partie) ? y + hauteurRangee - 10 : y + hauteurRangee / 2 + 12;
    let out = "";
    schema.comparees.forEach((partie, i) => {
      const y = 6 + i * PAS,
        w = (largeurBarres * partie.valeur) / maximum;
      out +=
        `<text x="${departX}" y="${y + hauteurRangee / 2 + 9}" class="problemeNomPartie">${esc(partie.n)}</text><rect x="${largeurLibelle}" y="${y}" width="${w}" height="${hauteurRangee}" rx="6" fill="${COULEURS_DES_PARTIES[i]}" fill-opacity="${opacite(partie)}" stroke="${COULEURS_DES_PARTIES[i]}" stroke-width="3"/>` +
        (aligne && !inc(partie) ? rangee(partie.valeur, y, largeurLibelle, COULEURS_DES_PARTIES[i]) : "") +
        etiquette(partie, largeurLibelle, w, yEtiquette(partie, y), couleurT(partie, COULEURS_DES_PARTIES[i]));
    });
    const [petite, grande] = schema.comparees[0].valeur <= schema.comparees[1].valeur ? [0, 1] : [1, 0],
      largeurPetite = (largeurBarres * schema.comparees[petite].valeur) / maximum,
      largeurGrande = (largeurBarres * schema.comparees[grande].valeur) / maximum,
      yEcart = 6 + petite * PAS;
    const ecartSol = schema.ecart?.inconnue && sol;
    // les objets estompés qui complètent la rangée la plus courte (des barquettes de 10 au-delà de 30)
    const objetsEcart = () => {
      const departEcart = largeurLibelle + largeurPetite;
      if (!aligne || inc(schema.ecart)) return "";
      if (maximum <= 30) return rangee(schema.ecart.valeur, yEcart, departEcart, COULEURS_DES_SCHEMAS.ecart, 0.4);
      return `<g opacity=".4">${rangee(schema.ecart.valeur, yEcart, departEcart, COULEURS_DES_SCHEMAS.ecart)}</g>`;
    };
    /* l'écart : en pointillés ; illustré, des objets estompés qui complètent la rangée la plus courte */
    if (largeurGrande > largeurPetite)
      out +=
        `<rect x="${largeurLibelle + largeurPetite}" y="${yEcart}" width="${largeurGrande - largeurPetite}" height="${hauteurRangee}" rx="6" fill="none" stroke="${COULEURS_DES_SCHEMAS.ecart}" stroke-width="3" stroke-dasharray="9 6"/>` +
        objetsEcart() +
        `<text x="${largeurLibelle + largeurPetite + (largeurGrande - largeurPetite) / 2}" y="${yEtiquette(schema.ecart, yEcart)}" class="etiquetteSchemaProbleme${ecartSol ? " pbSol" : ""}" fill="${ecartSol ? COULEURS_DES_PROBLEMES.correction : COULEURS_DES_SCHEMAS.ecart}">${inc(schema.ecart) ? "?" : esc(schema.ecart.valeur)}</text>`;
    const bas = 6 + PAS + hauteurRangee;
    if (schema.tout)
      out +=
        `<path d="M${largeur + 4} 6h10v${bas - 10}h-10" fill="none" stroke="${COULEURS_DES_SCHEMAS.neutre}" stroke-width="3"/>` +
        etiquette(schema.tout, largeur + 22, 0, (6 + bas) / 2 + 12).replace(
          'class="etiquetteSchemaProbleme',
          'text-anchor="start" class="etiquetteSchemaProbleme'
        );
    return `<svg viewBox="0 0 ${schema.tout ? 900 : 840} ${e ? bas + 6 : 142}" class="${classe}">${out}</svg>`;
  },
  /** Schéma de groupes égaux : n barres identiques sous l'accolade du tout.
   *  @param {SchemaDeProbleme} schema @param {string} e @param {boolean} sol @param {OutilsDeSchema} outils @returns {string} @this {MembresDeProbleme} */
  schemaGroupes(schema, e, sol, outils) {
    const { W: largeur, departX, inc, etiquette, acc, opacite, couleurDuTexte, classe } = outils;
    const hauteur = e ? 124 : 70,
      n = schema.n,
      w = largeur / n,
      modePaquets = this.enPaquets(schema);
    let out = acc(departX, largeur, 22, 24) + etiquette(schema.tout, departX, largeur, 12);
    for (let i = 0; i < n; i++)
      out +=
        `<rect x="${departX + i * w + 2}" y="52" width="${w - 4}" height="${hauteur}" rx="6" fill="${COULEURS_DES_SCHEMAS.groupesEgaux}" fill-opacity="${opacite(schema.part)}" stroke="${
          COULEURS_DES_SCHEMAS.groupesEgaux
        }" stroke-width="3"/>` +
        (e && !inc(schema.part)
          ? this.objets(
              schema.part.valeur,
              e,
              departX + i * w + 4,
              55,
              w - 8,
              hauteur - 42,
              1,
              COULEURS_DES_SCHEMAS.groupesEgaux,
              modePaquets
            )
          : "") +
        etiquette(
          schema.part,
          departX + i * w,
          w,
          ordonneeDuLibelle(e, inc(schema.part), hauteur),
          couleurDuTexte(schema.part, COULEURS_DES_SCHEMAS.groupesEgaux)
        );
    if (schema.nombreInconnu)
      out += `<text x="${departX + largeur / 2}" y="${52 + hauteur + 30}" class="problemeDessinLibelle${sol ? " pbSol" : ""}"${sol ? ` style="fill:${COULEURS_DES_PROBLEMES.correction};font-weight:700"` : ""}>${sol ? `${n} boîtes` : "combien de boîtes ?"}</text>`;
    return `<svg viewBox="0 0 840 ${52 + hauteur + (schema.nombreInconnu ? 40 : 10)}" class="${classe}">${out}</svg>`;
  },
  /** Les petits dessins d'une quantité (jusqu'à 20) : un émoji par objet.
   *  @param {Array<[number, string]>} [quantites] @returns {string} */
  dessins(quantites) {
    return quantites?.length && quantites.every(([quantite]) => quantite <= 20)
      ? `<div class="problemeQuantitesDessin">${quantites.map(([quantite, symbole]) => `<span class="problemeGroupeSymboles">${Array.from({ length: quantite }, (_, i) => `<i>${esc(symbole)}</i>${i % 5 === 4 && i < quantite - 1 ? "<br>" : ""}`).join("")}</span>`).join("")}</div>`
      : "";
  },
});

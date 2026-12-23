/* Tableau avec lignages, gestes des outils du dock : de l'appui au relâcher, Remplir agit tout de suite, Surligneur et Règle
   tracent une marque, la Gomme découpe ce qu'elle touche ; l'état du geste est gardé dans un objet (copies des marques,
   bandes et effacements) au lieu de variables de fermeture.
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.lignes (marques, remplis, couleursL, effacements), par Tableau.regler.
   Accroches : écoute le pointeur de la fenêtre pendant un geste (pointermove, pointerup, pointercancel, blur), puis s'en retire.
   Pourquoi ainsi : sorti de outils-lignes.js pour tenir le plafond de taille de ce fichier ; des fonctions libres qui
     reçoivent OutilsLignes en argument, pour que les autres modules gardent le même import. */
import { html } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./outils-lignes.js").Point} Point */
/** @typedef {import("./outils-lignes.js").Effacement} Effacement */
/** @typedef {import("./outils-lignes.js").Marque} Marque */
/** @typedef {import("./outils-lignes.js").EtatLignes} EtatLignes */
/** @typedef {import("./outils-lignes.js").Epaisseurs} Epaisseurs */
/** @typedef {import("./outils-lignes.js").MesuresLignes} MesuresLignes */
/** @typedef {import("./outils-lignes.js").ZoneColoree} ZoneColoree */
/** L'état d'un geste avec l'outil pris, de l'appui au relâcher (copies des marques, bandes et effacements).
 *  @typedef {{etat: EtatLignes, fond: HTMLElement, W: number, H: number, mode: string,
 *    pointDansFond: (evenement: PointerEvent) => Point, epaisseur: Epaisseurs, marques: Marque[],
 *    L: Object<string, string>, R: Object<string, string>, E: Object<string, Effacement[]>, change: boolean,
 *    tracer: boolean, pts: Point[], couleur: string, enCours: SVGGElement|null, dernierGomme: Point,
 *    gomme: Effacement, touches: Set<string>}} GesteDeLignes */
/** Ce que les gestes emploient d'OutilsLignes (outils-lignes.js).
 *  @typedef {{mode: string|null, couleur: (outil: string) => string, epaisseurs: (geometrie: MesuresLignes) => Epaisseurs,
 *    remplir: (etat: EtatLignes, fond: HTMLElement, x: number, y: number) => void,
 *    zonesRemplis: (etat: EtatLignes, fond: HTMLElement) => ZoneColoree[],
 *    zonesCouleurs: (etat: EtatLignes, fond: HTMLElement) => ZoneColoree[],
 *    marqueHtml: (trait: Marque, largeur: number, hauteur: number, epaisseur: Epaisseurs, id?: string|number) => string,
 *    rendre: (etat: EtatLignes, fond: HTMLElement|null) => void}} OutilsPourLesGestes */

/* un geste avec l'outil pris, de l'appui au relâcher : Remplir agit tout de suite ; Surligneur et Règle tracent une
   marque ; la Gomme découpe ce qu'elle touche. G garde l'état du geste (copies des marques, bandes et effacements). */
/** @param {OutilsPourLesGestes} outils @param {PointerEvent} evenement @param {HTMLElement} conteneur
 *  @param {HTMLElement} fond */
function commencerUnGeste(outils, evenement, conteneur, fond) {
  if (!outils.mode || evenement.button > 0) return;
  evenement.preventDefault();
  evenement.stopPropagation();
  const etat = Tableau.prefs(),
    rect = fond.getBoundingClientRect(),
    largeur = rect.width,
    hauteur = rect.height,
    mode = outils.mode;
  /** @param {PointerEvent} e @returns {Point} */
  const point = e => [
    Math.max(0, Math.min(largeur, e.clientX - rect.left)),
    Math.max(0, Math.min(hauteur, e.clientY - rect.top)),
  ];
  if (mode === "remplir") {
    const [x, y] = point(evenement);
    return outils.remplir(etat, fond, x, y);
  }
  const geometrie = Tableau.geoLignes(etat, fond),
    epaisseur = outils.epaisseurs(geometrie);
  // dernierGomme, gomme et touches sont posés juste après, avant tout appel qui lit le geste
  const geste = /** @type {GesteDeLignes} */ ({
    etat: etat,
    fond: fond,
    W: largeur,
    H: hauteur,
    mode,
    pointDansFond: point,
    epaisseur: epaisseur,
    marques: structuredClone(etat.lignes.marques || []),
    L: { ...(etat.lignes.couleursL || {}) },
    R: { ...(etat.lignes.remplis || {}) },
    E: structuredClone(etat.lignes.effacements || {}),
    change: false,
    tracer: mode === "surl" || mode === "regle",
    pts: [point(evenement)],
    couleur: outils.couleur(mode),
    enCours: null,
  });
  if (geste.tracer) {
    geste.enCours = document.createElementNS("http://www.w3.org/2000/svg", "g");
    conteneur.querySelector("svg")?.append(geste.enCours);
  }
  geste.dernierGomme = geste.pts[0];
  geste.gomme = {
    trajet: [geste.pts[0].map((valeur, i) => valeur / (i ? hauteur : largeur))],
    rayonX: 20 / largeur,
    rayonY: 20 / hauteur,
  };
  geste.touches = new Set();
  if (mode === "gomme") {
    Tableau.apercuGomme(evenement, 20, 20, fond);
    gommerSousLeGeste(outils, geste, geste.pts[0]);
  }
  /** @param {PointerEvent} e */
  const bouger = e => {
    if (e.buttons === 0) return fin();
    faireAvancerLeGeste(outils, geste, e);
  };
  /** Termine le geste : lâche le pointeur et enregistre la marque. @param {Event} [e] */
  const fin = e => {
    removeEventListener("pointermove", bouger);
    removeEventListener("pointerup", fin);
    removeEventListener("pointercancel", fin);
    removeEventListener("blur", fin);
    finirLeGeste(outils, geste, e);
  };
  addEventListener("pointermove", bouger);
  addEventListener("pointerup", fin);
  addEventListener("pointercancel", fin);
  addEventListener("blur", fin);
}
/* la gomme passe de son dernier point à p : les marques et les bandes touchées reçoivent cet effacement */
/** @param {OutilsPourLesGestes} outils @param {GesteDeLignes} geste @param {Point} point */
function gommerSousLeGeste(outils, geste, point) {
  const { etat: etat, fond: fond, W: largeur, H: hauteur, epaisseur: epaisseur } = geste,
    dernier = geste.dernierGomme;
  geste.dernierGomme = point;
  geste.gomme.trajet.push([point[0] / largeur, point[1] / hauteur]);
  geste.marques.forEach((marque, i) => {
    const cle = "m:" + i;
    if (
      !geste.touches.has(cle) &&
      Tableau.toucheTraitGomme(
        marque.points.map(([x, y]) => [x * largeur, y * hauteur]),
        dernier,
        point,
        20 + epaisseur[marque.outil] / 2
      )
    ) {
      (marque.effacements ||= []).push(geste.gomme);
      geste.touches.add(cle);
      geste.change = true;
    }
  });
  for (const zone of [...outils.zonesRemplis(etat, fond), ...outils.zonesCouleurs(etat, fond)])
    if (!geste.touches.has(zone.cle) && Tableau.toucheRectGomme(dernier, point, 20, zone)) {
      (geste.E[zone.cle] ||= []).push(geste.gomme);
      geste.touches.add(zone.cle);
      geste.change = true;
    }
  /* Le masque laisse visibles le papier, le modèle et les marques hors du passage. */
  if (geste.change)
    Tableau.rendreModele(
      {
        ...etat,
        lignes: {
          ...etat.lignes,
          couleursL: geste.L,
          remplis: geste.R,
          marques: geste.marques,
          effacements: geste.E,
        },
      },
      fond
    );
}
/* le geste continue : la gomme avance, la règle se cale à l'horizontale ou à la verticale, le surligneur suit */
/** @param {OutilsPourLesGestes} outils @param {GesteDeLignes} geste @param {PointerEvent} e */
function faireAvancerLeGeste(outils, geste, e) {
  const point = geste.pointDansFond(e),
    { mode, pts, W: largeur, H: hauteur } = geste;
  if (mode === "gomme") return gommerSousLeGeste(outils, geste, point);
  if (mode === "regle") {
    let [departX, departY] = pts[0],
      [x, y] = point;
    if (Math.abs(y - departY) < Math.abs(x - departX) * 0.14) y = departY;
    else if (Math.abs(x - departX) < Math.abs(y - departY) * 0.14) x = departX;
    pts[1] = [x, y];
  } else pts.push(point);
  const trait = { outil: mode, couleur: geste.couleur, points: pts.map(([x, y]) => [x / largeur, y / hauteur]) };
  /** @type {SVGGElement} */ (geste.enCours).innerHTML =
    html`${html.brut(outils.marqueHtml(trait, largeur, hauteur, geste.epaisseur))}`;
}
/* le geste finit : la marque tracée (plus longue que 3 px) ou les effacements de la gomme sont enregistrés ;
   un geste annulé par le système ne laisse rien */
/** @param {OutilsPourLesGestes} outils @param {GesteDeLignes} geste @param {Event} [e] */
function finirLeGeste(outils, geste, e) {
  const { etat: etat, fond: fond, W: largeur, H: hauteur, mode, pts } = geste;
  if (e?.type === "pointercancel") {
    Tableau.masquerApercuGomme();
    geste.enCours?.remove();
    Tableau.rendreModele(etat, fond);
    return;
  }
  if (geste.tracer) {
    geste.enCours?.remove();
    const long = pts.reduce(
      (total, point, indice) =>
        total + (indice ? Math.hypot(point[0] - pts[indice - 1][0], point[1] - pts[indice - 1][1]) : 0),
      0
    );
    if (long > 3) {
      const points = (
        mode === "surl"
          ? pts.filter((point, indice) => indice === 0 || indice === pts.length - 1 || indice % 2 === 0)
          : pts
      ).map(([x, y]) => [+(x / largeur).toFixed(4), +(y / hauteur).toFixed(4)]);
      Tableau.regler(x => {
        x.lignes.marques = [...(x.lignes.marques || []), { outil: mode, couleur: geste.couleur, points: points }];
      });
    }
    return outils.rendre(Tableau.prefs(), fond);
  }
  if (geste.change) {
    Tableau.regler(x => {
      x.lignes.marques = geste.marques;
      x.lignes.couleursL = geste.L;
      x.lignes.remplis = geste.R;
      x.lignes.effacements = geste.E;
    });
    Tableau.rendreModele(Tableau.prefs(), fond);
  }
}

export { commencerUnGeste };

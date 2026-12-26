/* Numération, manipulation : changer la forme des éléments déjà posés (boîtes, bûchettes, monnaie…). Chacun garde son nombre,
   ses couleurs et ce qu'on en a fait : une dizaine formée par un paquet reste une dizaine, dix unités sorties d'une dizaine
   cassée restent dix unités.
   · rien n'a été déplacé, ou les nombres sont réunis : les éléments se rangent de nouveau, à leur nouvelle taille ;
   · on en a déplacé à la main : chacun reste autour du même point, ou à la place libre la plus proche.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : une boîte de dix est couchée, un fagot est debout, un billet est plus grand : garder le coin de chaque
     élément les ferait se recouvrir. Les centres se relèvent avant le changement, quand on connaît encore les anciennes
     tailles. Membre ajouté à Manip par declarerPartie. */
import { $ } from "../coeur/page.js";
import { sansSensPropre } from "./manipulation-reunir.js";
import { Manip } from "./manipulation.js";
import { stylesDesNombres } from "./styles-des-nombres.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** Le milieu d'un élément, en pixels dans la zone. @typedef {{centreX: number, centreY: number}} CentreDUnElement */
/** Les membres de Manip écrits dans ce fichier. « this » y est Manip entier.
 *  @typedef {{
 *    changerDeForme: (enregistrer: () => void) => void,
 *    autourDeLeurCentre: (centres: CentreDUnElement[], zone: HTMLElement) => ElementManip[]}} MembresDeLaForme */

/** Ce qui rend caduc le sens pris par un paquet. */
const CLES_DU_SENS = /** @type {const} */ (["repr", "sens"]);

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDeLaForme & ThisType<ManipComplet>} */
const membresDeLaForme = {
  /** Change la forme des éléments posés, sans en perdre aucun. enregistrer : écrit la forme choisie dans les réglages. */
  changerDeForme(enregistrer) {
    const zone = $("#surfaceDuTableau .tableauNumerationZone");
    if (!zone?.clientWidth) {
      this.rangerAuProchainRendu();
      return enregistrer();
    }
    const avant = stylesDesNombres(),
      deplaces = this.elementsDeplaces(),
      centres = this.etat().items.map(bloc => this.centreDe(bloc, zone));
    this.noterLesPlaces();
    enregistrer();
    // le sens pris en formant un paquet ne vaut que pour l'ancienne forme
    const apres = stylesDesNombres();
    this.ecrire(etat => {
      etat.items = etat.items.map(bloc => {
        const place = this.placeDuNombre(bloc);
        return CLES_DU_SENS.some(cle => avant[place][cle] !== apres[place][cle]) ? sansSensPropre(bloc) : bloc;
      });
    });
    const reunis = Tableau.nombresReunis();
    let ranges;
    if (reunis) ranges = this.reunis(this.etat().items, zone);
    else if (deplaces) ranges = this.autourDeLeurCentre(centres, zone);
    else {
      const places = this.rangementDesNombres(zone); // les mêmes éléments, dans le même ordre
      ranges = this.etat().items.map((bloc, i) => ({ ...bloc, x: places[i].x, y: places[i].y }));
    }
    this.ecrire(etat => {
      etat.items = ranges;
    });
    if (reunis || !deplaces) this.noterLeRangement();
    this.oublierLeDecoupage();
  },
  /** Chaque élément autour du point où était le sien, ou à la place libre la plus proche, dans le cadre de son nombre. */
  autourDeLeurCentre(centres, zone) {
    /** @type {ElementManip[]} */
    const places = [];
    this.etat().items.forEach((bloc, i) => {
      const { w, h } = this.dessinItem(bloc),
        cote = this.caseZ(zone),
        voulue = { x: centres[i].centreX - (w * cote) / 2, y: centres[i].centreY - (h * cote) / 2 },
        cadre = this.cadreDuNombre(zone, this.placeDuNombre(bloc)),
        [x, y] = this.placeLibre(places, zone, cadre, { pts: [], w, h }, voulue);
      places.push({ ...bloc, x: x / zone.clientWidth, y: y / Math.max(1, zone.clientHeight) });
    });
    return places;
  },
};
Manip.declarerPartie(membresDeLaForme);

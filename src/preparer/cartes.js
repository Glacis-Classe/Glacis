/* PRÉPARER › CARTES DE GÉOGRAPHIE
   Fonds : France (régions, départements), Europe, monde, un continent.
   Couches : zones, relief, fleuves, villes, capitales, mers et océans ; repères.
   Modes : légendée, muette (numérotée ou non), à étiquettes ; corrigé.
   Projections d3-geo (vendor/geo/geo.min.js), données vendor/geo/cartes.json.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil), fiche par A4 (documents/fiche-a4.js) ; les
     données géographiques par coeur/geo-donnees.js (le widget Carte de l'Accueil les emploie aussi).
   Données : lit et écrit reglages/preferences.json, section « prep », clé « cartes » (par A4.lire et A4.ecrire).
   Accroches : aucune. */
import { Dialogue } from "../coeur/dialogues.js";
import { GeoDonnees } from "../coeur/geo-donnees.js";
import { toast } from "../coeur/messages.js";
import { $, elementExige, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { carteEnSvg, nomsCoches, numeroDeLaLegendeHtml } from "./cartes-dessin.js";
import { brancherFormulaire, CA_FONDS, formulaireDeCarteHtml } from "./cartes-formulaire.js";
import { couchesGeo } from "./cartes-geographie.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";
import { Preparer } from "./preparer.js";

/** Les couches choisies pour une carte (cases cochées) ; villesNiv : 1 chefs-lieux de région, 2 grandes villes.
 *  @typedef {{zones: boolean, nomsZones: boolean, relief: boolean, nomsRelief: boolean, fleuves: boolean,
 *    nomsFleuves: boolean, villes: boolean, nomsVilles: boolean, villesNiv: number, capitales: boolean,
 *    nomsCapitales: boolean, mers: boolean, nomsMers: boolean, drom: boolean, [cle: string]: boolean|number}} CouchesChoisies */
/** Un repère posé par un clic sur la carte. @typedef {{n: string, longitude: number, latitude: number}} RepereDeCarte */
/** Les réglages d'une carte, gardés dans les préférences (section « prep », clé « cartes »).
 *  @typedef {{fond: string, continent: string, mode: string, numeros: boolean, couleur: boolean, taille: string,
 *    orient: string, titre: boolean, prenom: boolean, corrige: boolean, nomsDep: string, couches: CouchesChoisies,
 *    reperes: RepereDeCarte[]}} ReglagesDeCarte */
/** Un lieu de la base : nom, longitude, latitude. @typedef {[string, number, number]} LieuDeCarte */
/** La géométrie d'une forme GeoJSON, comme la lit d3-geo.
 *  @typedef {{type: "Polygon", coordinates: number[][][]} | {type: "MultiPolygon", coordinates: number[][][][]}} GeometrieGeo */
/** Une forme GeoJSON : une entité (avec sa géométrie) ou une géométrie seule (frontière extérieure : le fichier de la
 *  page est lu par d3-geo, décrit nulle part ailleurs). @typedef {{type: string, geometry?: GeometrieGeo,
 *  coordinates?: number[][] | number[][][] | number[][][][], properties?: Record<string, string>}} ObjetGeo */
/** Une entité GeoJSON lue dans les données de la page : sa forme et ses propriétés (nom, code, continent…).
 *  @typedef {ObjetGeo & {properties: Object<string, string>}} EntiteGeo */
/** Une zone de la carte : sa forme, son nom, son code (numéro de département, code du pays…).
 *  @typedef {{geo: ObjetGeo, n: string, code: string}} ZoneDeCarte */
/** Ce que le traceur de d3-geo sait faire d'une forme. @typedef {{(objet: ObjetGeo): string,
 *  bounds: (objet: ObjetGeo) => number[][], centroid: (objet: ObjetGeo) => number[], area: (objet: ObjetGeo) => number}} TraceurDeCarte */
/** Une projection de d3-geo : un point (longitude, latitude) en un point de la page (null s'il est hors du cadre).
 *  @typedef {{(point: number[]): ?number[], invert?: (point: number[]) => ?number[]}} ProjectionDeCarte */
/** Les couches de géographie d'une carte : zones, décor, frontières, cadre, outre-mer.
 *  @typedef {{zones: ZoneDeCarte[], contexte: ObjetGeo[], frontieres?: ObjetGeo, cadre: object, drom?: ZoneDeCarte[],
 *    boite?: number[]}} CouchesGeo */
/** Les données de la page (vendor/geo/cartes.json), lues par coeur/geo-donnees.js (qui les rend comme « object »).
 *  @typedef {{objects: Object<string, {geometries: {properties: Object<string, string>}[]}>}} TopologieDeCarte
 *  @typedef {{france: TopologieDeCarte, europe: TopologieDeCarte, monde: TopologieDeCarte,
 *    mers: {france: LieuDeCarte[], monde: LieuDeCarte[], europe: LieuDeCarte[]},
 *    continents: Object<string, string>, regions: Object<string, string>,
 *    reliefFr: Object<string, number[][]>, fleuvesFr: Object<string, number[][]>,
 *    villesFr: [string, number, number, number][], capitales: Object<string, LieuDeCarte>}} DonneesGeo */
/** Un objet nommé de la carte : sa sorte (zone, ville, capitale, relief, fleuve, mer, repère), son nom, sa place en mm
 *  (absente pour l'outre-mer, qui n'a que sa ligne de légende), son code et son numéro.
 *  @typedef {{type: string, n: string, x?: number, y?: number, code?: string, numero?: number, aire?: number}} ElementDeCarte */
/** Un objet de la carte qui a sa place (x et y). @typedef {ElementDeCarte & {x: number, y: number}} ElementPlace */
/** La carte, ses données et sa projection, pour dessiner relief, fleuves et lieux.
 *  @typedef {{modele: ReglagesDeCarte, C: CouchesGeo, D: DonneesGeo, k: CouchesChoisies, enCouleur: boolean, france: boolean,
 *    W: number, H: number, proj: ProjectionDeCarte, path: TraceurDeCarte}} ParametresDeCarte */
/** La carte et ses réglages, pour écrire les étiquettes et l'outre-mer.
 *  @typedef {{modele: ReglagesDeCarte, C: CouchesGeo, k: CouchesChoisies, enCouleur: boolean, W: number, H: number,
 *    decalageX: number, noms: boolean, numeros: boolean}} InfosDeCarte */
/** Les membres de Cartes, décrits un par un (le modèle de coeur/stockage-format.js : « this » est Cartes).
 *  @typedef {{zone?: ?ElementDePage, proj?: ProjectionDeCarte, projBox?: number[], _cg?: {k: string, couches: CouchesGeo},
 *    modele: () => ReglagesDeCarte, regler: (modifier: (modele: ReglagesDeCarte) => void, form?: boolean) => void,
 *    D: () => DonneesGeo, estFrance: (modele: ReglagesDeCarte) => boolean, titre: (modele: ReglagesDeCarte) => string,
 *    remettre: (objet: ObjetGeo) => ObjetGeo, couchesGeo: (modele: ReglagesDeCarte) => CouchesGeo,
 *    carte: (modele: ReglagesDeCarte, largeurCarte: number, hauteurCarte: number, options: {noms: boolean, numeros: boolean})
 *      => {svg: string, items: ElementDeCarte[]},
 *    dims: (modele: ReglagesDeCarte) => {PW: number, PH: number, W: number, H: number},
 *    enTeteDeCarte: (modele: ReglagesDeCarte, cor: boolean|undefined) => string,
 *    pages: (modele: ReglagesDeCarte, cor: boolean|undefined) => string[], CSS: string,
 *    rendre: (zone: ElementDePage) => void, formulaire: () => void, apercu: () => void}} MembresDeCartes */

/** Les réglages de départ d'une carte. @returns {ReglagesDeCarte} */
const CA_DEF = () => ({
  fond: "france-regions",
  continent: "afrique",
  mode: "legendee",
  numeros: true,
  couleur: true,
  taille: "A4",
  orient: "portrait",
  titre: true,
  prenom: true,
  corrige: true,
  nomsDep: "codes",
  couches: {
    zones: true,
    nomsZones: true,
    relief: false,
    nomsRelief: true,
    fleuves: false,
    nomsFleuves: true,
    villes: false,
    nomsVilles: true,
    villesNiv: 1,
    capitales: false,
    nomsCapitales: true,
    mers: true,
    nomsMers: true,
    drom: true,
  },
  reperes: [],
});

/** L'outil « Cartes » de Préparer : cartes de géographie légendées, muettes ou à étiquettes, et leur corrigé.
 *  @type {MembresDeCartes & ThisType<MembresDeCartes>} */
const Cartes = {
  /** Les réglages de la carte courante. */
  modele() {
    const defaut = CA_DEF(),
      reglages = /** @type {ReglagesDeCarte} */ (A4.lire("cartes", CA_DEF));
    reglages.couches = { ...defaut.couches, ...(reglages.couches || {}) };
    return reglages;
  },
  /** Modifie les réglages de la carte, puis redessine (et refait le formulaire si besoin). */
  regler(modifier, form = true) {
    const modele = this.modele();
    modifier(modele);
    A4.ecrire("cartes", modele);
    if (form) this.formulaire();
    this.apercu();
  },
  /* les données géographiques et l'orientation des polygones : coeur/geo-donnees.js (le widget Carte de l'Accueil
     les emploie aussi) */
  D() {
    return /** @type {DonneesGeo} */ (GeoDonnees.lire());
  },
  estFrance(modele) {
    return modele.fond.startsWith("france");
  },
  /** Le titre de la carte. */
  titre(modele) {
    return modele.fond === "continent"
      ? this.D().continents[modele.continent] || "Un continent"
      : CA_FONDS[modele.fond];
  },
  /* d3 attend les contours dans le sens des aiguilles d'une montre : sinon le polygone devient « tout le globe sauf lui » */
  remettre(objet) {
    return /** @type {ObjetGeo} */ (GeoDonnees.remettre(objet));
  },
  /** Les couches de la carte, redessinées au besoin (cartes-geographie.js).
   *  @param {ReglagesDeCarte} modele @returns {CouchesGeo} */
  couchesGeo(modele) {
    return couchesGeo(this, modele);
  },
  /* ----- la carte (SVG en mm) et la liste des éléments nommés (cartes-dessin.js) ----- */
  carte(modele, largeurCarte, hauteurCarte, options) {
    return carteEnSvg(this, modele, largeurCarte, hauteurCarte, options);
  },
  /** Les dimensions de la page selon l'orientation. */
  dims(modele) {
    const [w, h] = modele.taille === "A3" ? [297, 420] : [210, 297],
      [largeurPage, hauteurPage] = modele.orient === "paysage" ? [h, w] : [w, h];
    return {
      PW: largeurPage,
      PH: hauteurPage,
      W: largeurPage - 24,
      H:
        hauteurPage -
        22 -
        (modele.titre || modele.prenom ? 17 : 0) -
        (modele.mode === "muette" && modele.numeros ? 0 : 0),
    };
  },
  /* l'en-tête de la page : différent pour le corrigé, pour la version avec prénom et pour le titre seul ; aucun sans
     titre ni prénom */
  enTeteDeCarte(modele, cor) {
    if (!(modele.titre || modele.prenom)) return "";
    if (cor) return A4.tete(esc(this.titre(modele)), "", true);
    if (modele.prenom) return A4.tete(modele.titre ? esc(this.titre(modele)) : "");
    return `<div class="ficheA4EnTete"><h1>${esc(this.titre(modele))}</h1></div>`;
  },
  /** Construit les pages (carte, légende, corrigé). */
  pages(modele, cor) {
    // carte muette : sans noms, sauf sur le corrigé
    const { W: largeurCarte, H: hauteurCarte } = this.dims(modele),
      muette = modele.mode !== "legendee" && !cor;
    const rendu = this.carte(modele, largeurCarte, hauteurCarte, { noms: !muette, numeros: modele.numeros });
    // en-tête : différent pour le corrigé, pour la version avec prénom et pour le titre seul ; aucun sans titre ni prénom
    const tete = this.enTeteDeCarte(modele, cor);
    const pages = [A4.page(`${tete}<div class="carteZone">${rendu.svg}</div>`, modele.orient, modele.taille)];
    // corrigé d'une carte muette numérotée : une page de plus donne le nom de chaque numéro
    if (cor && modele.numeros && modele.mode !== "legendee") {
      const zonesNumerotees = rendu.items
        .filter(item => item.type === "zone" && item.numero)
        .sort((premier, second) => /** @type {number} */ (premier.numero) - /** @type {number} */ (second.numero));
      if (zonesNumerotees.length)
        pages.push(
          A4.page(
            `${A4.tete(esc(this.titre(modele)) + " : les numéros", "", true)}<div class="cartesLegende">` +
              `${zonesNumerotees.map(zone => numeroDeLaLegendeHtml(zone, modele.fond === "france-dep")).join("")}</div>`,
            modele.orient,
            modele.taille
          )
        );
    }
    // mode étiquettes : une page de noms à découper, sans doublon, par ordre alphabétique
    if (!cor && modele.mode === "etiquettes") {
      const tous = this.carte(modele, largeurCarte, hauteurCarte, { noms: true, numeros: false }).items.filter(item =>
        nomsCoches(item.type, modele.couches)
      );
      const noms = [
        ...new Set(
          tous.map(tou =>
            modele.fond === "france-dep" && modele.nomsDep === "codes" && tou.type === "zone"
              ? `${tou.n} (${tou.code})`
              : tou.n
          )
        ),
      ].sort((premier, second) => premier.localeCompare(second, "fr"));
      pages.push(
        A4.page(
          `${A4.tete("Étiquettes à découper", esc(this.titre(modele)))}<div class="carteEtiquettes">${noms.map(nom => `<span>${esc(nom)}</span>`).join("")}</div>`,
          modele.orient,
          modele.taille
        )
      );
    }
    return pages;
  },
  CSS:
    `.carteZone{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center}.carteDessinSvg{display:block}
.cartesLegende{columns:3;column-gap:8mm;font-size:12pt;line-height:1.7}.cartesLegende span{display:block;break-inside:avoid}.cartesLegende b{display:inline-block;min-width:8mm}
.carteEtiquettes{display:flex;flex-wrap:wrap;gap:0;border-top:.3mm dashed ${COULEURS_PREPARER.trait};border-left:.3mm dashed ` +
    `${COULEURS_PREPARER.trait}}.carteEtiquettes span{border-right:.3mm dashed ${COULEURS_PREPARER.trait};border-bottom:.3mm dashed ` +
    `${COULEURS_PREPARER.trait};padding:2.5mm 4mm;font-size:12pt;font-weight:700}`,
  /** ----- écran ----- */
  rendre(zone) {
    this.zone = zone;
    const corrigeHtml = BarreSortie.corrige({ voir: "caVoirC", imprimer: "caImpC" }, "Cartes");
    const imprimerHtml = BarreSortie.imprimer("caImp", "Imprimer", "Cartes");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="cartesFormulaire"></div>\
<div class="card editeurApercu"><div class="editeurApercuEntete"><b id="carteInformation">\
</b><span style="flex:1"></span>
      ${corrigeHtml}${imprimerHtml}</div><div class="modeleZoneDeTravail a4Zone" id="cartesZone"></div></div></div>`;
    elementExige("#caImp", zone).onclick = () => {
      const modele = this.modele();
      A4.imprimer("Carte - " + this.titre(modele), this.pages(modele, false), {
        css: this.CSS,
        orient: modele.orient,
        taille: modele.taille,
      });
    };
    elementExige("#caImpC", zone).onclick = () => {
      const modele = this.modele();
      A4.imprimer("Carte - corrigé", this.pages(modele, true), {
        css: this.CSS,
        orient: modele.orient,
        taille: modele.taille,
      });
    };
    elementExige("#caVoirC", zone).onchange = () => this.apercu();
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#cartesFormulaire", /** @type {ElementDePage} */ (this.zone));
    if (!formulaire) return;
    const modele = this.modele(),
      k = modele.couches,
      france = this.estFrance(modele),
      base = this.D();
    formulaire.innerHTML = html`${formulaireDeCarteHtml(modele, k, france, base)}`;
    brancherFormulaire(this, formulaire);
  },
  /** Dessine l'aperçu de la carte. */
  apercu() {
    const zone = $("#cartesZone", /** @type {ElementDePage} */ (this.zone));
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele, $("#caVoirC", /** @type {ElementDePage} */ (this.zone))?.checked);
    A4.apercu(zone, pages, { css: this.CSS, orient: modele.orient });
    elementExige("#carteInformation", /** @type {ElementDePage} */ (this.zone)).textContent =
      `${this.titre(modele)} · ${modele.taille} ${modele.orient} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
    /* repères : un clic sur la carte */
    const carteSvg = zone.querySelector(".carteDessinSvg");
    if (!carteSvg) return;
    carteSvg.style.cursor = "crosshair";
    carteSvg.onclick = async evenement => {
      if ((modele.reperes || []).length >= 12) return toast("12 repères au plus.", "warn");
      const clic = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(
          /** @type {DOMMatrix} */ (
            /** @type {SVGGraphicsElement} */ (/** @type {unknown} */ (carteSvg)).getScreenCTM()
          ).inverse()
        ),
        coord = /** @type {ProjectionDeCarte} */ (this.proj).invert?.([clic.x, clic.y]);
      if (!coord || !isFinite(coord[0])) return;
      const n = await Dialogue.saisir({
        titre: "Nom du repère",
        valeur: "",
        placeholder: "Ex. : notre école, la mairie, le Mont-Blanc…",
      });
      if (n === null || !n.trim()) return;
      this.regler(x => {
        x.reperes = [
          ...(x.reperes || []),
          { n: n.trim(), longitude: +coord[0].toFixed(3), latitude: +coord[1].toFixed(3) },
        ];
      });
    };
  },
};
Preparer.declarerOutil("cartes", {
  rang: 60,
  nom: "Cartes",
  icone: "carteGeo",
  aide: "Cartes de géographie légendées, muettes ou à étiquettes : France, Europe, monde, continents.",
  rendre: /** @param {ElementDePage} zone */ zone => Cartes.rendre(zone),
});

export { Cartes };

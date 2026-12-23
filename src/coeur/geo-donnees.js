/* Données géographiques livrées avec la page (vendor/geo/cartes.json, rangé dans <script id="donneesGeographiques">) : pays,
   régions, départements, relief, fleuves, villes ; et l'orientation des polygones attendue par d3-geo.
   Couche : socle (coeur/). N'emploie rien (d3-geo : la bibliothèque Geo de la page).
   Données : aucune du dossier de la classe ; lit les données de la page une fois (gardées ensuite).
   Accroches : aucune. Préparer › Cartes (preparer/cartes.js) et le widget Carte de l'Accueil (journee/widgets-culture.js)
     les emploient.
   Pourquoi ainsi : le widget de l'Accueil prenait ces données dans preparer/cartes.js (Cartes.D, Cartes.remettre), et
     journee/ importait alors preparer/. Une seule lecture du texte pour les deux. */

/** La géométrie d'une forme GeoJSON (un polygone, ou plusieurs). @typedef {{type: string, coordinates: any[]}} GeometrieGeo */
/** Les données géographiques de la page. */
const GeoDonnees = {
  /** @type {?object} les données, une fois lues */
  _donnees: null,
  /** Les données (lues et analysées une fois). @returns {object} */
  lire() {
    // la balise est écrite par la construction dans chaque page : elle est toujours là
    return (this._donnees ||= JSON.parse(
      /** @type {HTMLElement} */ (document.getElementById("donneesGeographiques")).textContent
    ));
  },
  /** Remet un polygone dans le sens attendu par d3-geo (un anneau qui couvrirait plus d'une demi-sphère est retourné).
   *  @template {object} Forme @param {Forme} forme une entité ou une géométrie GeoJSON (modifiée sur place)
   *  @returns {Forme} la même */
  remettre(forme) {
    const geometrie = /** @type {{geometry?: GeometrieGeo}} */ (forme).geometry || /** @type {GeometrieGeo} */ (forme),
      inv = (/** @type {number[][][]} */ anneaux) =>
        Geo.geoArea({ type: "Polygon", coordinates: anneaux }) > 2 * Math.PI
          ? anneaux.map(anneau => [...anneau].reverse())
          : anneaux;
    if (geometrie.type === "Polygon") geometrie.coordinates = inv(geometrie.coordinates);
    else if (geometrie.type === "MultiPolygon") geometrie.coordinates = geometrie.coordinates.map(inv);
    return forme;
  },
};

export { GeoDonnees };

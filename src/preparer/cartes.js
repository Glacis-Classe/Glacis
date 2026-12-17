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
import { $, esc, html } from "../coeur/page.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { Preparer } from "./preparer.js";

const CA_FONDS = {
  "france-regions": "France : les régions",
  "france-dep": "France : les départements",
  europe: "L'Europe",
  monde: "Le monde : les continents",
  continent: "Un continent",
};
const CA_CONT_BOITE = {
  europe: [-25, 34, 45, 71],
  afrique: [-19, -36, 52, 38],
  asie: [26, -11, 150, 78],
  "amerique-nord": [-168, 7, -52, 83],
  "amerique-sud": [-82, -56, -34, 13],
  oceanie: [112, -48, 179, 0],
};
// la référence à l'une des huit trames (carteTrame0 à carteTrame7) du fond noir et blanc
const urlTrame = indice => `url(#carteTrame${indice})`;
const CA_PAL = ["#f6c6a8", "#bfe3c0", "#c8d8f4", "#f7e3a1", "#e4c8ee", "#bfe7e4", "#f4c0cf", "#dcd3b8"];
/** Les réglages de départ d'une carte. */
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
/* pour chaque sorte d'objet, la case qui dit si on écrit son nom (les repères ont toujours le leur) */
const CASE_DES_NOMS = new Map([
  ["zone", "nomsZones"],
  ["fleuve", "nomsFleuves"],
  ["relief", "nomsRelief"],
  ["ville", "nomsVilles"],
  ["capitale", "nomsCapitales"],
  ["mer", "nomsMers"],
]);

/* les noms de cette sorte d'objet sont cochés dans les couches */
function nomsCoches(type, couches) {
  const cle = CASE_DES_NOMS.get(type);
  return cle ? couches[cle] : true;
}

/* le fond d'une zone : couleur ou trame (noir et blanc) si les zones sont coloriées, sinon un fond clair */
function remplissageDeZone(avecZones, enCouleur, colonne) {
  if (!avecZones) return enCouleur ? "#fbfaf4" : "#fff";
  return enCouleur ? CA_PAL[colonne] : urlTrame(colonne % 8);
}

/* les mers à nommer sur ce fond de carte */
function mersDuFond(base, france, fond) {
  if (france) return base.mers.france;
  if (fond === "monde") return base.mers.monde;
  return base.mers.europe;
}

/* la taille du nom des zones : plus petite sur les fonds chargés (départements, continent, Europe) */
function tailleDuNomDesZones(fond) {
  if (fond === "france-dep") return 2.2;
  if (fond === "continent") return 2.3;
  if (fond === "europe") return 2.4;
  return 3.4;
}

/* le point d'une ville (plus gros pour Paris) ou le carré rouge d'une capitale */
function pointDeVilleHtml(objet) {
  if (objet.type === "capitale")
    return (
      `<rect x="${(objet.x - 0.9).toFixed(2)}" y="${(objet.y - 0.9).toFixed(2)}" width="1.8" height="1.8" ` +
      `fill="#c23b3b" stroke="#fff" stroke-width=".25"/>`
    );
  return (
    `<circle cx="${objet.x.toFixed(2)}" cy="${objet.y.toFixed(2)}" r="${objet.n === "Paris" ? 1.2 : 0.9}" ` +
    `fill="#1d2733" stroke="#fff" stroke-width=".25"/>`
  );
}

/* le nom d'une zone, écrit en son centre, détouré de blanc */
function nomDeZoneHtml(objet, taille, nom) {
  return (
    `<text x="${objet.x.toFixed(2)}" y="${(objet.y + taille * 0.35).toFixed(2)}" font-size="${taille}" ` +
    `text-anchor="middle" font-weight="700" fill="#1d2733" paint-order="stroke" stroke="#fff" ` +
    `stroke-width="${taille * 0.22}" stroke-opacity=".75">${esc(nom)}</text>`
  );
}

/* le numéro d'une zone dans un rond (plus petit pour les départements) */
function numeroDeZoneHtml(objet, departements) {
  return (
    `<g><circle cx="${objet.x.toFixed(2)}" cy="${objet.y.toFixed(2)}" r="${departements ? 1.7 : 2.4}" ` +
    `fill="#fff" stroke="#1d2733" stroke-width=".25"/>` +
    `<text x="${objet.x.toFixed(2)}" y="${(objet.y + (departements ? 0.7 : 1)).toFixed(2)}" ` +
    `font-size="${departements ? 2 : 2.8}" text-anchor="middle" font-weight="700">${objet.num}</text></g>`
  );
}

/* le style du nom selon la sorte d'objet : taille, couleur, italique, graisse */
const STYLES_DES_NOMS = new Map([
  ["fleuve", [2.6, "#1f4fa8", "italic", 400]],
  ["relief", [2.8, "#6b4a2b", "italic", 700]],
  ["ville", [2.4, "#1d2733", "normal", 700]],
  ["capitale", [2.2, "#8c2020", "normal", 700]],
  ["mer", [3, "#2a6fb0", "italic", 400]],
  ["repere", [2.5, "#7a3c0a", "normal", 700]],
]);

/* le nom d'un objet de la carte : villes, capitales et repères à droite du point ; les autres centrés */
function texteDEtiquetteHtml(objet, enCouleur) {
  const styleTexte = STYLES_DES_NOMS.get(objet.type);
  let dx = 0;
  if (objet.type === "ville" || objet.type === "capitale") dx = 1.4;
  else if (objet.type === "repere") dx = 2;
  const ancre = dx ? "start" : "middle";
  return (
    `<text x="${(objet.x + dx).toFixed(2)}" y="${(objet.y + (dx ? 0.8 : 1)).toFixed(2)}" font-size="${styleTexte[0]}" ` +
    `text-anchor="${ancre}" fill="${enCouleur ? styleTexte[1] : "#1d2733"}" font-style="${styleTexte[2]}" ` +
    `font-weight="${styleTexte[3]}" paint-order="stroke" stroke="#fff" stroke-width="${/** @type {number} */ (styleTexte[0]) * 0.25}" ` +
    `stroke-opacity=".8"${objet.type === "mer" ? ' letter-spacing=".4"' : ""}>${esc(objet.n)}</text>`
  );
}

/* une ligne de la légende du corrigé : le numéro et le nom (et le code d'un département) */
function numeroDeLaLegendeHtml(zone, departements) {
  return `<span><b>${zone.num}</b> ${esc(zone.n)}${departements ? ` (${esc(zone.code)})` : ""}</span>`;
}

/* une case de couche, avec (si cleNom) sa case « nommer » */
function caseDeCoucheHtml(couches, cle, nom, cleNom) {
  let nommer = "";
  if (cleNom) {
    const etat = html`${couches[cleNom] ? html` checked` : ""}${couches[cle] ? "" : html` disabled`}`;
    nommer = html`<label class="caseACocher small"><input type="checkbox" data-couche="${cleNom}"${etat}> nommer</label>`;
  }
  return html`<div class="carteCouche"><label class="caseACocher"><input type="checkbox" data-couche="${cle}"${couches[cle] ? html` checked` : ""}> ${nom}</label>${nommer}</div>`;
}

/* le nom de la couche des zones selon le fond de carte */
function nomDesZones(fond, france) {
  if (fond === "monde") return "Continents en couleur";
  if (!france) return "Pays en couleur";
  return fond === "france-dep" ? "Départements en couleur" : "Régions en couleur";
}

/* la couche des villes (France) : la case, le niveau des villes et la case « nommer » */
function coucheDesVillesHtml(couches) {
  const inactif = couches.villes ? "" : html` disabled`;
  return html`<div class="carteCouche"><label class="caseACocher"><input type="checkbox" data-couche="villes"${couches.villes ? html` checked` : ""}> Villes</label><select id="carteNiveauVilles" \
aria-label="Niveau des villes"${inactif}><option value="1"${couches.villesNiv == 1 ? html` selected` : ""}>Chefs-lieux de région</option>\
<option value="2"${couches.villesNiv == 2 ? html` selected` : ""}>Grandes villes</option></select><label class="caseACocher small"><input type="checkbox" \
data-couche="nomsVilles"${couches.nomsVilles ? html` checked` : ""}${inactif}> nommer</label></div>`;
}

/* la case « Zones numérotées » (cartes muettes et à étiquettes) */
function caseDesNumerosHtml(modele) {
  return html`<div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="carteNumeros"${modele.numeros ? html` checked` : ""}> Zones numérotées</label></div>`;
}

/* la valeur d'un bouton de réglage : « true » et « false » deviennent des booléens */
function valeurDuReglage(valeur) {
  if (valeur === "true") return true;
  if (valeur === "false") return false;
  return valeur;
}

/** L'outil « Cartes » de Préparer : cartes de géographie légendées, muettes ou à étiquettes, et leur corrigé. */
const Cartes = {
  /** Les réglages de la carte courante. */
  modele() {
    const defaut = CA_DEF(),
      reglages = A4.lire("cartes", CA_DEF);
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
    return GeoDonnees.lire();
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
    return GeoDonnees.remettre(objet);
  },
  /** Les couches de la carte, redessinées au besoin. */
  couchesGeo(modele) {
    const k = JSON.stringify([modele.fond, modele.continent]);
    if (this._cg?.k === k) return this._cg.couches;
    const couches = this.couchesGeo0(modele);
    [
      ...couches.zones.map(zone => zone.geo),
      ...(couches.contexte || []),
      ...(couches.drom || []).map(dom => dom.geo),
    ].forEach(objet => this.remettre(objet));
    /* carte d'un continent : on écarte les morceaux de pays très loin du cadre (ex. extrême-orient russe) */
    if (couches.boite) {
      const boite = couches.boite,
        /** Dit si un polygone est trop loin du pays (outre-mer à écarter). */
        loin = poly => {
          const centre = Geo.geoCentroid({ type: "Polygon", coordinates: poly }),
            abscisses = poly[0].map(sommet => sommet[0]),
            ordonnees = poly[0].map(sommet => sommet[1]);
          return (
            centre[0] < boite[0] - 25 ||
            centre[0] > boite[2] + 40 ||
            (Math.max(...abscisses) - Math.min(...abscisses) > 80 &&
              Math.max(...ordonnees) - Math.min(...ordonnees) < 5)
          );
        }; // ou bande parasite née du découpage
      [...couches.zones.map(zone => zone.geo), ...couches.contexte].forEach(objet => {
        const geometrie = objet.geometry;
        if (geometrie?.type === "MultiPolygon")
          geometrie.coordinates = geometrie.coordinates.filter(polygone => !loin(polygone));
      });
      /* les bords du découpage suivent un parallèle : on les densifie, sinon d3 les trace en arc de grand cercle (pointe en « toit ») */
      const dens = anneau =>
          anneau.flatMap((sommet, i) => {
            const suivant = anneau[i + 1];
            if (!suivant || Math.abs(suivant[0] - sommet[0]) < 3 || Math.abs(suivant[1] - sommet[1]) > 0.01)
              return [sommet];
            const n = Math.ceil(Math.abs(suivant[0] - sommet[0]));
            return Array.from({ length: n }, (_, j) => [sommet[0] + ((suivant[0] - sommet[0]) * j) / n, sommet[1]]);
          }),
        /** Ajoute des points au contour pour le lisser (densification). */
        densG = geometrie => {
          if (geometrie?.type === "Polygon") geometrie.coordinates = geometrie.coordinates.map(dens);
          else if (geometrie?.type === "MultiPolygon")
            geometrie.coordinates = geometrie.coordinates.map(polygone => polygone.map(dens));
        };
      [...couches.zones.map(zone => zone.geo), ...couches.contexte].forEach(objet => densG(objet.geometry || objet));
    }
    this._cg = { k, couches };
    return couches;
  },
  /** Fabrique les couches de la France (départements ou régions, pays voisins, outre-mer). */
  couchesFrance(modele, base) {
    const geo = Geo;
    const deps = geo.feature(base.france, base.france.objects.dep).features,
      metro = deps.filter(objet => objet.properties.c.length === 2);
    let zones;
    if (modele.fond === "france-dep")
      zones = metro.map(objet => ({ geo: objet, n: objet.properties.n, code: objet.properties.c }));
    else {
      const parR = {};
      base.france.objects.dep.geometries.forEach(geometrie => {
        if (geometrie.properties.c.length === 2) (parR[geometrie.properties.r] ||= []).push(geometrie);
      });
      zones = Object.entries(parR).map(([region, geometries]) => ({
        geo: { type: "Feature", geometry: geo.merge(base.france, geometries) },
        n: base.regions[region],
        code: region,
      }));
    }
    const contexte = geo
      .feature(base.europe, base.europe.objects.countries)
      .features.filter(objet => objet.properties.i !== "FRA");
    const drom = deps
      .filter(objet => objet.properties.c.length === 3)
      .map(objet => ({
        geo: objet,
        n: modele.fond === "france-dep" ? objet.properties.n : base.regions[objet.properties.r],
        code: objet.properties.c,
      }));
    return {
      zones,
      contexte,
      drom,
      cadre: {
        type: "MultiPoint",
        coordinates: metro.flatMap(objet => [geo.geoBounds(objet)[0], geo.geoBounds(objet)[1]]),
      },
    };
  },
  /** Fabrique les couches de la carte (zones, contexte, frontières) selon le fond choisi. */
  couchesGeo0(modele) {
    const base = this.D(),
      geo = Geo;
    // France : ses propres couches (régions ou départements)
    if (this.estFrance(modele)) return this.couchesFrance(modele, base);
    // fond : l'Europe (ou le continent Europe) a ses données, tout le reste vient de la carte du monde
    const topologie =
        modele.fond === "europe" || (modele.fond === "continent" && modele.continent === "europe")
          ? base.europe
          : base.monde,
      pays = geo.feature(topologie, topologie.objects.countries).features;
    // monde : les pays sont fusionnés par continent (une zone par continent) ; l'Antarctique reste en décor
    if (modele.fond === "monde") {
      const parC = {};
      topologie.objects.countries.geometries.forEach(geometrie => {
        if (geometrie.properties.k) (parC[geometrie.properties.k] ||= []).push(geometrie);
      });
      return {
        zones: Object.entries(parC)
          .filter(([cle]) => cle !== "antarctique")
          .map(([cle, geometries]) => ({
            geo: { type: "Feature", geometry: geo.merge(topologie, geometries) },
            n: base.continents[cle],
            code: cle,
          })),
        contexte: pays.filter(objet => objet.properties.k === "antarctique"),
        frontieres: geo.mesh(topologie, topologie.objects.countries, (premier, second) => premier !== second),
        cadre: { type: "Sphere" },
      };
    }
    // Europe ou un continent : une zone par pays du continent, les autres pays en décor ; le cadre est la boîte du continent
    const k = modele.fond === "europe" ? "europe" : modele.continent,
      boite = CA_CONT_BOITE[k] || CA_CONT_BOITE.europe;
    const dedans = pays.filter(objet => objet.properties.k === k);
    return {
      zones: dedans.map(objet => ({ geo: objet, n: objet.properties.n, code: objet.properties.i })),
      contexte: pays.filter(objet => objet.properties.k !== k),
      cadre: {
        type: "MultiPoint",
        coordinates: [
          [boite[0], boite[1]],
          [boite[2], boite[1]],
          [boite[0], boite[3]],
          [boite[2], boite[3]],
          [(boite[0] + boite[2]) / 2, boite[1]],
          [(boite[0] + boite[2]) / 2, boite[3]],
          [boite[0], (boite[1] + boite[3]) / 2],
          [boite[2], (boite[1] + boite[3]) / 2],
        ],
      },
      boite,
    };
  },
  /** Choisit la projection de la carte (cadre et orientation). */
  projection(modele, couches, x, y, w, h) {
    const geo = Geo;
    let projection;
    if (this.estFrance(modele)) projection = geo.geoConicConformal().parallels([44, 49]).rotate([-3, 0]);
    else if (modele.fond === "monde") projection = geo.geoNaturalEarth1();
    else {
      const boite = couches.boite;
      projection = geo.geoAzimuthalEqualArea().rotate([-(boite[0] + boite[2]) / 2, -(boite[1] + boite[3]) / 2]);
    }
    return projection.fitExtent(
      [
        [x, y],
        [x + w, y + h],
      ],
      couches.cadre
    );
  },
  /* coloriage : deux zones voisines n'ont jamais la même couleur (ou la même trame) */
  couleurs(zones, path) {
    const n = zones.length,
      boites = zones.map(zone => path.bounds(zone.geo)),
      colonne = Array(n).fill(-1);
    /** Donne les zones voisines de la zone numéro i. */
    const voisins = i => {
      const boiteA = boites[i],
        out = [];
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const boiteB = boites[j];
        if (
          boiteA[0][0] <= boiteB[1][0] + 0.5 &&
          boiteB[0][0] <= boiteA[1][0] + 0.5 &&
          boiteA[0][1] <= boiteB[1][1] + 0.5 &&
          boiteB[0][1] <= boiteA[1][1] + 0.5
        )
          out.push(j);
      }
      return out;
    };
    const ordre = [...zones.keys()].sort((premier, second) => voisins(second).length - voisins(premier).length);
    for (const i of ordre) {
      const pris = new Set(voisins(i).map(j => colonne[j]));
      let compteur = 0;
      while (pris.has(compteur)) compteur++;
      colonne[i] = compteur % CA_PAL.length;
    }
    return colonne;
  },
  TRAMES: `<pattern id="carteTrame0" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V2.4" stroke="#555" stroke-width=".35"/></pattern>
    <pattern id="carteTrame1" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".35" fill="#555"/></pattern>
    <pattern id="carteTrame2" width="2.6" height="2.6" patternUnits="userSpaceOnUse"><path d="M0 0H2.6M0 0V2.6" stroke="#666" stroke-width=".25" fill="none"/></pattern>
    <pattern id="carteTrame3" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><path d="M0 0V2.2" stroke="#555" stroke-width=".3"/></pattern>
    <pattern id="carteTrame4" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H2.6M0 0V2.6" stroke="#555" stroke-width=".3" fill="none"/></pattern>
    <pattern id="carteTrame5" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><path d="M0 1.1H2.2" stroke="#555" stroke-width=".3"/></pattern>
    <pattern id="carteTrame6" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".7" fill="none" stroke="#555" stroke-width=".25"/></pattern>
    <pattern id="carteTrame7" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#fff"/></pattern>
    <pattern id="carteTrameRelief" width="1.6" height="1.6" patternUnits="userSpaceOnUse"><circle cx=".8" cy=".8" r=".45" fill="#777"/></pattern>`,
  /** Les zones dont le centre tombe dans la carte, numérotées par bandes de haut en bas, puis de gauche à droite. */
  zonesNumerotees(zones, path, largeurCarte, hauteurCarte) {
    const lisibles = zones
      .map(zone => {
        const centre = path.centroid(zone.geo);
        return { type: "zone", n: zone.n, code: zone.code, x: centre[0], y: centre[1], aire: path.area(zone.geo) };
      })
      .filter(zone => isFinite(zone.x) && zone.x > 0 && zone.x < largeurCarte && zone.y > 0 && zone.y < hauteurCarte);
    lisibles
      .sort((premier, second) => Math.round(premier.y / 12) - Math.round(second.y / 12) || premier.x - second.x)
      .forEach((zone, i) => {
        zone.num = i + 1;
      });
    return lisibles;
  },
  /* ----- la carte (SVG en mm) et la liste des éléments nommés ----- */
  carte(modele, largeurCarte, hauteurCarte, { noms, numeros }) {
    const geo = Geo,
      base = this.D(),
      couches = this.couchesGeo(modele),
      enCouleur = modele.couleur,
      k = modele.couches,
      france = this.estFrance(modele);
    const avecDrom = france && k.drom,
      decalageX = avecDrom ? 30 : 0;
    const proj = this.projection(modele, couches, decalageX + 2, 2, largeurCarte - decalageX - 4, hauteurCarte - 4),
      path = geo.geoPath(proj);
    this.proj = proj;
    this.projBox = [largeurCarte, hauteurCarte];
    const dessin = [
      `<svg viewBox="0 0 ${largeurCarte} ${hauteurCarte}" width="${largeurCarte}mm" height="${hauteurCarte}mm" class="carteDessinSvg" font-family="Glacis Lecture">` +
        `<defs>${this.TRAMES}<clipPath id="caClip"><rect width="${largeurCarte}" height="${hauteurCarte}"/></clipPath>` +
        `</defs><g clip-path="url(#caClip)">`,
    ];
    dessin.push(`<rect width="${largeurCarte}" height="${hauteurCarte}" fill="${enCouleur ? "#e3f1fb" : "#fff"}"/>`);
    if (modele.fond === "monde")
      dessin.push(
        `<path d="${path({ type: "Sphere" })}" fill="${enCouleur ? "#e3f1fb" : "#fff"}" stroke="#7d8793" stroke-width=".3"/>`
      );
    for (const objet of couches.contexte || [])
      dessin.push(
        `<path d="${path(objet)}" fill="${enCouleur ? "#efefea" : "#fafafa"}" stroke="#9aa3ad" stroke-width=".2"/>`
      );
    const colonnes = this.couleurs(couches.zones, path),
      items = [];
    couches.zones.forEach((zone, i) => {
      const fill = remplissageDeZone(k.zones, enCouleur, colonnes[i]);
      dessin.push(
        `<path d="${path(zone.geo)}" fill="${fill}" stroke="#3a4552" stroke-width="${modele.fond === "france-dep" ? 0.22 : 0.32}" stroke-linejoin="round"/>`
      );
    });
    if (couches.frontieres)
      dessin.push(`<path d="${path(couches.frontieres)}" fill="none" stroke="#fff" stroke-width=".25" opacity=".9"/>`);
    const parametres = {
      modele,
      C: couches,
      D: base,
      k,
      coul: enCouleur,
      france,
      W: largeurCarte,
      H: hauteurCarte,
      proj,
      path,
    };
    this.reliefFleuves(dessin, items, parametres);
    /* zones : noms ou numéros */
    const zonesLisibles = this.zonesNumerotees(couches.zones, path, largeurCarte, hauteurCarte);
    items.push(...zonesLisibles);
    this.lieux(items, parametres);
    const infos = {
      modele,
      C: couches,
      k,
      coul: enCouleur,
      W: largeurCarte,
      H: hauteurCarte,
      decalageX,
      noms,
      numeros,
    };
    this.etiquettes(dessin, items, infos);
    if (avecDrom) this.outreMer(dessin, items, zonesLisibles, infos);
    dessin.push(
      `</g><rect width="${largeurCarte}" height="${hauteurCarte}" fill="none" stroke="#3a4552" stroke-width=".4"/></svg>`
    );
    return { svg: dessin.join(""), items };
  },
  /* relief et fleuves (France) (P : la carte, ses données et sa projection) */
  reliefFleuves(dessin, items, parametres) {
    const { D: base, k, coul: enCouleur, france, proj, path } = parametres;
    if (france && k.relief)
      for (const [n, pts] of Object.entries(base.reliefFr)) {
        const geometrie = this.remettre({ type: "Polygon", coordinates: [[...pts, pts[0]]] }),
          centre = path.centroid(geometrie);
        dessin.push(
          `<path d="${path(geometrie)}" fill="${enCouleur ? "#b98a5a" : "url(#carteTrameRelief)"}" fill-opacity="${enCouleur ? 0.5 : 0.8}" stroke="none"/>`
        );
        items.push({ type: "relief", n, x: centre[0], y: centre[1] });
      }
    if (france && k.fleuves)
      for (const [n, pts] of Object.entries(base.fleuvesFr)) {
        const geometrie = { type: "LineString", coordinates: pts },
          mid = proj(pts[Math.floor(pts.length / 2)]);
        dessin.push(
          `<path d="${path(geometrie)}" fill="none" stroke="${enCouleur ? "#2f6fd6" : "#333"}" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round"/>`
        );
        if (mid) items.push({ type: "fleuve", n, x: mid[0], y: mid[1] });
      }
  },
  /* villes, capitales, mers, repères : leur place sur la carte */
  lieux(items, parametres) {
    const { modele, C: couches, D: base, k, france, W: largeurCarte, H: hauteurCarte, proj } = parametres;
    if (france && k.villes)
      base.villesFr
        .filter(ville => ville[3] <= k.villesNiv)
        .forEach(([nom, longitude, latitude]) => {
          const point = proj([longitude, latitude]);
          if (point) items.push({ type: "ville", n: nom, x: point[0], y: point[1] });
        });
    if (!france && k.capitales)
      couches.zones.forEach(zone => {
        const capitale = base.capitales[zone.code];
        if (!capitale) return;
        const point = proj([capitale[1], capitale[2]]);
        if (point && point[0] > 0 && point[0] < largeurCarte && point[1] > 0 && point[1] < hauteurCarte)
          items.push({ type: "capitale", n: capitale[0], x: point[0], y: point[1] });
      });
    if (k.mers) {
      const mers = mersDuFond(base, france, modele.fond);
      mers.forEach(([mer, longitude, latitude]) => {
        const point = proj([longitude, latitude]);
        if (point && point[0] > 4 && point[0] < largeurCarte - 4 && point[1] > 4 && point[1] < hauteurCarte - 4)
          items.push({ type: "mer", n: mer, x: point[0], y: point[1] });
      });
    }
    (modele.reperes || []).forEach(repere => {
      const point = proj([repere.longitude, repere.latitude]);
      if (point) items.push({ type: "repere", n: repere.n, x: point[0], y: point[1] });
    });
  },
  /* les étiquettes de la carte : noms, numéros, villes, capitales, repères (X : la carte et ses réglages) */
  etiquettes(dessin, items, infos) {
    const { modele, k, coul: estEnCouleur, noms, numeros } = infos;
    // taille du nom des zones : plus petite sur les fonds chargés (départements, continent, Europe)
    const fsZ = tailleDuNomDesZones(modele.fond);
    const nomZ = zone => (modele.fond === "france-dep" && modele.nomsDep === "codes" ? zone.code : zone.n);
    // un objet de la carte à la fois : son repère (point, carré, étoile) puis son nom
    for (const objet of items) {
      // le nom n'est écrit que si la carte montre les noms et que les noms de cette couche sont cochés
      const nom = noms && nomsCoches(objet.type, k);
      if (objet.type === "ville" || objet.type === "capitale") dessin.push(pointDeVilleHtml(objet));
      if (objet.type === "repere")
        dessin.push(
          `<path d="M${objet.x} ${objet.y - 2.2}l.65 1.4 1.55.15-1.15 1.05.35 1.55-1.4-.8-1.4.8.35-1.55-1.15-1.05 1.55-.15z" fill="#e0761e" stroke="#7a3c0a" stroke-width=".2"/>`
        );
      // zone : nom au centre (si elle est assez grande, ou pour les départements) ; sans nom, un numéro dans un rond si la carte est numérotée
      if (objet.type === "zone") {
        if (nom && (objet.aire > 6 || modele.fond === "france-dep"))
          dessin.push(nomDeZoneHtml(objet, fsZ, nomZ(objet)));
        else if (!nom && numeros) dessin.push(numeroDeZoneHtml(objet, modele.fond === "france-dep"));
        continue;
      }
      if (!nom) continue;
      dessin.push(texteDEtiquetteHtml(objet, estEnCouleur));
    }
  },
  /* l'outre-mer en cartouches, à gauche de la carte de France (zl : les zones déjà numérotées) */
  outreMer(dessin, items, zonesLisibles, infos) {
    const { modele, C: couches, k, coul: estEnCouleur, H: hauteurCarte, decalageX, noms, numeros } = infos;
    const h = (hauteurCarte - 8) / 5;
    couches.drom.forEach((dom, i) => {
      const y = 2 + i * (h + 1),
        projectionDrom = Geo.geoMercator().fitExtent(
          [
            [3, y + 3],
            [decalageX - 3, y + h - 5],
          ],
          dom.geo
        ),
        trace = Geo.geoPath(projectionDrom),
        centre = trace.centroid(dom.geo);
      let fondDuCartouche = "#fbfaf4";
      if (k.zones) fondDuCartouche = estEnCouleur ? CA_PAL[i % CA_PAL.length] : urlTrame(i);
      dessin.push(
        `<rect x="1" y="${y}" width="${decalageX - 2}" height="${h}" fill="${estEnCouleur ? "#e3f1fb" : "#fff"}" stroke="#7d8793" stroke-width=".25"/>`
      );
      dessin.push(`<path d="${trace(dom.geo)}" fill="${fondDuCartouche}" stroke="#3a4552" stroke-width=".25"/>`);
      if (noms && k.nomsZones)
        dessin.push(
          `<text x="${decalageX / 2}" y="${y + h - 1.4}" font-size="2.2" text-anchor="middle" font-weight="700">` +
            `${esc(modele.fond === "france-dep" && modele.nomsDep === "codes" ? dom.code : dom.n)}</text>`
        );
      else if (!noms && numeros) {
        const numero = zonesLisibles.length + i + 1;
        dessin.push(
          `<circle cx="${centre[0].toFixed(2)}" cy="${centre[1].toFixed(2)}" r="2" fill="#fff" stroke="#1d2733" stroke-width=".25"/>` +
            `<text x="${centre[0].toFixed(2)}" y="${(centre[1] + 0.8).toFixed(2)}" font-size="2.3" text-anchor="middle" font-weight="700">${numero}</text>`
        );
        items.push({ type: "zone", n: dom.n, code: dom.code, num: numero });
      } else if (noms) items.push({ type: "zone", n: dom.n, code: dom.code });
    });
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
        .filter(item => item.type === "zone" && item.num)
        .sort((premier, second) => premier.num - second.num);
      if (zonesNumerotees.length)
        pages.push(
          A4.page(
            `${A4.tete(esc(this.titre(modele)) + " : les numéros", "", true)}<div class="caLeg">` +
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
.caLeg{columns:3;column-gap:8mm;font-size:12pt;line-height:1.7}.caLeg span{display:block;break-inside:avoid}.caLeg b{display:inline-block;min-width:8mm}
.carteEtiquettes{display:flex;flex-wrap:wrap;gap:0;border-top:.3mm dashed #8a929c;border-left:.3mm dashed ` +
    `#8a929c}.carteEtiquettes span{border-right:.3mm dashed #8a929c;border-bottom:.3mm dashed ` +
    `#8a929c;padding:2.5mm 4mm;font-size:12pt;font-weight:700}`,
  /** ----- écran ----- */
  rendre(zone) {
    this.zone = zone;
    const corrigeHtml = BarreSortie.corrige({ voir: "caVoirC", imprimer: "caImpC" }, "Cartes");
    const imprimerHtml = BarreSortie.imprimer("caImp", "Imprimer", "Cartes");
    zone.innerHTML = html`<div class="editeurDisposition"><div class="card editeurFormulaire" id="caForm"></div><div class="card editeurApercu"><div class="editeurApercuEntete"><b id="caInfo">\
</b><span style="flex:1"></span>
      ${html.brut(corrigeHtml)}${html.brut(imprimerHtml)}</div><div class="meZone a4Zone" id="caZone"></div></div></div>`;
    $("#caImp", zone).onclick = () => {
      const modele = this.modele();
      A4.imprimer("Carte - " + this.titre(modele), this.pages(modele, false), {
        css: this.CSS,
        orient: modele.orient,
        taille: modele.taille,
      });
    };
    $("#caImpC", zone).onclick = () => {
      const modele = this.modele();
      A4.imprimer("Carte - corrigé", this.pages(modele, true), {
        css: this.CSS,
        orient: modele.orient,
        taille: modele.taille,
      });
    };
    $("#caVoirC", zone).onchange = () => this.apercu();
    this.formulaire();
    this.apercu();
  },
  /** Dessine le formulaire de réglages. */
  formulaire() {
    const formulaire = $("#caForm", this.zone);
    if (!formulaire) return;
    const modele = this.modele(),
      k = modele.couches,
      france = this.estFrance(modele),
      base = this.D();
    formulaire.innerHTML = this.htmlFormulaire(modele, k, france, base);
    this.brancherFormulaire(formulaire);
  },
  /* le formulaire : le fond de carte, les couches, la page */
  htmlFormulaire(modele, k, france, base) {
    const couche = (cle, nom, cleNom, dispo = true) => dispo && caseDeCoucheHtml(k, cle, nom, cleNom);
    // le formulaire en quatre étapes : fond de carte, ce qu'on voit, l'exercice, la feuille
    const fonds = Object.entries(CA_FONDS).map(
      ([valeur, texte]) =>
        html`<button class="btn${modele.fond === valeur ? " on" : ""}" data-k="fond" data-v="${valeur}">${texte}</button>`
    );
    const continents = Object.entries(base.continents)
      .filter(([continent]) => CA_CONT_BOITE[continent])
      .map(
        ([continent, valeur]) =>
          html`<option value="${continent}"${modele.continent === continent ? html` selected` : ""}>${valeur}</option>`
      );
    const nomsDepHtml = A4.seg("nomsDep", modele.nomsDep, [
      ["codes", "Numéros (57…)"],
      ["noms", "Noms"],
    ]);
    const modeHtml = A4.seg("mode", modele.mode, [
      ["legendee", "Légendée"],
      ["muette", "Muette"],
      ["etiquettes", "À étiquettes"],
    ]);
    const feuilleHtml =
      A4.seg("taille", modele.taille, [
        ["A4", "A4"],
        ["A3", "A3"],
      ]) +
      A4.seg("orient", modele.orient, [
        ["portrait", "Portrait"],
        ["paysage", "Paysage"],
      ]);
    const couleurHtml = A4.seg("couleur", modele.couleur, [
      [true, "Couleur"],
      [false, "Noir et blanc (trames)"],
    ]);
    const reperes = (modele.reperes || []).length;
    return html`<h3>1. Le fond de carte</h3>
      <div class="caFonds">${fonds}</div>
      ${modele.fond === "continent" && html`<div class="editeurLigne"><span>Continent</span><select aria-label="Continent" id="caCont">${continents}</select></div>`}
      ${modele.fond === "france-dep" && html`<div class="editeurLigne"><span>Départements</span>${html.brut(nomsDepHtml)}</div>`}
      <h3>2. Ce qu'on voit</h3>
      ${couche("zones", nomDesZones(modele.fond, france), "nomsZones")}
      ${couche("relief", "Relief (massifs)", "nomsRelief", france)}${couche("fleuves", "Fleuves", "nomsFleuves", france)}
      ${france && coucheDesVillesHtml(k)}
      ${couche("capitales", "Capitales", "nomsCapitales", !france && modele.fond !== "monde")}${couche("mers", "Mers et océans", "nomsMers")}${couche("drom", "Outre-mer en cartouches", "", france)}
      <div class="editeurLigne"><span>Repères</span><span class="small">${reperes} / \
12</span>${reperes > 0 && html`<button class="btn mini" id="carteEffacerReperes">Effacer les repères</button>`}</div>
      <h3>3. L'exercice</h3>
      <div class="editeurLigne"><span>Carte</span>${html.brut(modeHtml)}</div>
      ${modele.mode !== "legendee" && caseDesNumerosHtml(modele)}
      <h3>4. La feuille</h3>
      <div class="editeurLigne"><span>Format</span>${html.brut(feuilleHtml)}</div>
      <div class="editeurLigne"><span>Couleur</span>${html.brut(couleurHtml)}</div>
      <div class="editeurLigne"><span></span><label class="caseACocher"><input type="checkbox" id="carteTitre"${modele.titre ? html` checked` : ""}> Titre</label><label class="caseACocher">\
<input type="checkbox" id="cartePrenom"${modele.prenom ? html` checked` : ""}> Prénom et date</label></div>
      <p class="small">Sources : Natural Earth (domaine public) ; fleuves et massifs : tracés simplifiés.</p>`;
  },
  /* les réglages de la carte */
  brancherFormulaire(formulaire) {
    formulaire.onkeydown = evenement => evenement.stopPropagation();
    // boutons de réglage : data-k nomme le réglage, data-v sa valeur (« true » et « false » deviennent des booléens)
    formulaire.querySelectorAll("[data-k]").forEach(
      second =>
        (second.onclick = () =>
          this.regler(x => {
            const valeur = second.dataset.v;
            x[second.dataset.k] = valeurDuReglage(valeur);
            // changer de fond efface les repères ; monde et Europe passent en paysage
            if (second.dataset.k === "fond") {
              x.reperes = [];
              x.orient = valeur === "monde" || valeur === "europe" ? "paysage" : x.orient;
            }
          }))
    );
    // cases des couches (relief, fleuves, villes…) et de leurs noms : cochée = affichée
    formulaire.querySelectorAll("[data-couche]").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.regler(x => {
            x.couches[bouton.dataset.couche] = bouton.checked;
          }))
    );
    // changer de continent efface aussi les repères
    $("#caCont", formulaire)?.addEventListener("change", evenement =>
      this.regler(x => {
        x.continent = evenement.target.value;
        x.reperes = [];
      })
    );
    $("#carteNiveauVilles", formulaire)?.addEventListener("change", evenement =>
      this.regler(x => {
        x.couches.villesNiv = +evenement.target.value;
      })
    );
    $("#carteNumeros", formulaire)?.addEventListener("change", evenement =>
      this.regler(x => {
        x.numeros = evenement.target.checked;
      })
    );
    $("#carteTitre", formulaire).onchange = evenement =>
      this.regler(x => {
        x.titre = evenement.target.checked;
      });
    $("#cartePrenom", formulaire).onchange = evenement =>
      this.regler(x => {
        x.prenom = evenement.target.checked;
      });
    $("#carteEffacerReperes", formulaire)?.addEventListener("click", () =>
      this.regler(x => {
        x.reperes = [];
      })
    );
  },
  /** Dessine l'aperçu de la carte. */
  apercu() {
    const zone = $("#caZone", this.zone);
    if (!zone) return;
    const modele = this.modele(),
      pages = this.pages(modele, $("#caVoirC", this.zone)?.checked);
    A4.apercu(zone, pages, { css: this.CSS, orient: modele.orient });
    $("#caInfo", this.zone).textContent =
      `${this.titre(modele)} · ${modele.taille} ${modele.orient} · ${pages.length} page${pages.length > 1 ? "s" : ""}`;
    /* repères : un clic sur la carte */
    const carteSvg = zone.querySelector(".carteDessinSvg");
    if (!carteSvg) return;
    carteSvg.style.cursor = "crosshair";
    carteSvg.onclick = async evenement => {
      if ((modele.reperes || []).length >= 12) return toast("12 repères au plus.", "warn");
      const clic = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(
          /** @type {SVGGraphicsElement} */ (/** @type {unknown} */ (carteSvg)).getScreenCTM().inverse()
        ),
        coord = this.proj.invert?.([clic.x, clic.y]);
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
  rendre: zone => Cartes.rendre(zone),
});

export { Cartes };

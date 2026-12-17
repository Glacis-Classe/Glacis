/* WIDGETS DE L'ACCUEIL : « Culture et découverte » (moteur : journee/widgets.js ; styles : journee/widgets-culture.css).
   · Ce jour-là : un fait de la date du jour (journee/culture-ephemeride.js) et « il y a N ans » ; au CE1 et après,
     un clic montre la soustraction (2026 − 1907 = 119) ; au CM, le siècle en chiffres romains. Journée internationale
     du jour s'il y en a une. ✎ « Mon fait » : le fait de l'enseignant pour cette date (prefs.accueil.cejour).
   · Où est-ce ? : une carte (fonds de vendor/geo/cartes.json, ceux de Préparer › Cartes de géographie, projections
     d3-geo) avec un lieu mis en évidence ; un clic sur la carte ou « Montrer » révèle son nom. Lieux selon le niveau :
     GS-CP continents, océans, la France ; CE1 la France, ses voisins, ses mers, Paris et Metz ; CE2 régions, grandes
     villes, grands fleuves ; CM1 régions, départements du Grand Est, reliefs, rivières ; CM2 pays et capitales
     d'Europe, continents.
   · Œuvre du jour : une œuvre du domaine public (journee/culture-oeuvres.js) et deux questions d'observation ou
     d'écoute du niveau ; aucune image intégrée, l'enseignant peut associer la sienne (« Mon image », copiée dans le
     dossier de la classe : documents/accueil/oeuvres/, prefs.accueil.oeuvresImages).
   Le choix du jour est stable toute la journée (date, niveau) ; « Autre » passe au suivant (décalage gardé pour la
   journée dans prefs.accueil.culture ; en remplacement, en mémoire seulement). En remplacement : lecture et « Autre »,
   rien d'autre ne se modifie.
   Couche : fonctions (journee/), widgets. Emploie le moteur (widgets.js), les données de culture (culture-ephemeride.js,
     culture-oeuvres.js), les rituels (ritNiveau, nbR), la fenêtre des documents, la visualisation et le socle (données
     géographiques : coeur/geo-donnees.js).
   Données : écrit la section « accueil » des préférences par Widgets (mon fait, images des œuvres) ; copie les images
     choisies dans documents/accueil/oeuvres/.
   Accroches : se déclare auprès du moteur (Widgets.declarer, declarerGroupesWidgets). */
import { DOSSIER_NOM } from "../coeur/edition.js";
import { EnLigne } from "../coeur/en-ligne.js";
import { GeoDonnees } from "../coeur/geo-donnees.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Prefs } from "../coeur/preferences.js";
import { Store } from "../coeur/stockage.js";
import { maintenant, MOIS, texteDeLaDate } from "../coeur/temps.js";
import { FenDoc } from "../documents/fenetre-document.js";
import { NIVEAUX } from "../eleves/eleves-et-appel.js";
import { CULTURE_DOMAINES, CULTURE_FAITS, CULTURE_JOURNEES } from "./culture-ephemeride.js";
import { CULTURE_OEUVRES, CULTURE_QTYPES, CULTURE_TYPES } from "./culture-oeuvres.js";
import { Visu } from "./visualisation.js";
import { wgEcrireAccueil, wgEditeur } from "./widgets-niveaux.js";
import { declarerGroupesWidgets, Widgets } from "./widgets.js";
import { nombreALaFrancaise, ritNiveau } from "../rituels/rituels-multi-niveaux.js";

declarerGroupesWidgets({ culture: "Culture et découverte" });
/** Calcule un nombre à partir d'un texte (pour tirer toujours le même résultat le même jour). */
const wgCultHash = texte => {
  let h = 5381;
  for (const caractere of texte) h = (h * 33 + caractere.charCodeAt(0)) >>> 0;
  return h;
};
const wgCultNiv = () => Math.max(0, NIVEAUX.indexOf(ritNiveau())); // 0 GS … 5 CM2
const wgCultCycle = () => {
  const i = wgCultNiv();
  if (i <= 1) return 0;
  return i <= 3 ? 1 : 2;
}; // GS-CP, CE1-CE2, CM1-CM2
/* typographie française : pas de retour à la ligne après « ni avant », :, ?, ! */
const wgCultTypo = texte =>
  String(texte)
    .replace(/« /g, "«\u00a0")
    .replace(/ (»|:|\?|!|;)/g, "\u00a0$1");
const wgCultBadge = () => html`<span class="wgNiv" title="Niveau de la classe (onglet Rituels)">${ritNiveau()}</span>`;
/** Écrit un nombre en chiffres romains. @param {number} n */
const wgCultRomain = n =>
  /** @type {Array<[number, string]>} */ ([
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ]).reduce((somme, [valeur, reste]) => {
    while (n >= valeur) {
      somme += reste;
      n -= valeur;
    }
    return somme;
  }, "");
/** le choix du jour : stable pour une date et un niveau ; « Autre » ajoute un décalage gardé pour la journée */
const WgCulture = {
  mem: { jour: "", decalages: {} },
  /** Les décalages de la culture selon la date. */
  decalages() {
    const auj = texteDeLaDate(maintenant()),
      prefs = Prefs.lire().accueil?.culture,
      garde = prefs?.jour === auj ? prefs.decalages || {} : {};
    if (!Widgets.restreint()) return garde;
    if (this.mem.jour !== auj) this.mem = { jour: auj, decalages: { ...garde } };
    return this.mem.decalages;
  },
  choisir(k, n, selection = "") {
    return n ? (wgCultHash(`${texteDeLaDate(maintenant())}|${k}|${selection}`) + (this.decalages()[k] || 0)) % n : -1;
  },
  /** Passe à un autre élément de la culture (suivant ou au hasard). */
  autre(k) {
    const auj = texteDeLaDate(maintenant());
    if (Widgets.restreint()) {
      this.decalages();
      this.mem.decalages[k] = (this.mem.decalages[k] || 0) + 1;
      return;
    }
    wgEcrireAccueil("culture", objet => {
      const date = objet?.jour === auj ? { ...(objet.decalages || {}) } : {};
      date[k] = (date[k] || 0) + 1;
      return { jour: auj, decalages: date };
    });
  },
};

/* ----- Ce jour-là ----- */
/* depuis combien d'années (rien pour un fait sans année) */
function ilYaCombienHtml(fait, n) {
  if (!fait?.annee) return "";
  if (n === 0) return "C'était cette année !";
  return html`Il y a <b>${nombreALaFrancaise(n)}</b> an${n > 1 ? "s" : ""}`;
}

/* le calcul des années (et le siècle, en chiffres romains, au cycle 3) */
function calculDesAnsHtml(annee, fait, n, cycle, siecle) {
  const siecleHtml = cycle === 2 ? html` · ${wgCultRomain(siecle)}<sup>e</sup> siècle` : "";
  return html`<span class="wgCjCalc">${annee} − ${fait.annee} = ${n}${siecleHtml}</span>`;
}

/* le domaine du fait, ou « Votre fait » pour un fait écrit par l'enseignant */
function domaineDuFait(fait) {
  return fait.perso ? "Votre fait" : CULTURE_DOMAINES[fait.dom] || "";
}

/* « 2 / 3 » quand la date a plusieurs faits */
function rangDuFaitHtml(i, liste) {
  return liste.length > 1 ? html`<span class="wgCjN">${i + 1} / ${liste.length}</span>` : "";
}

/** Le widget « Ce jour-là » de l'Accueil. */
const WidgetCeJour = {
  cle: "",
  calc: false,
  edition: false,
  jourTexte(date, annee) {
    return `Le ${date.getDate() === 1 ? "1er" : date.getDate()} ${MOIS[date.getMonth()]}${annee ? " " + annee : ""}`;
  },
  /* les faits d'une date : celui de l'enseignant d'abord (« 1907 : … » donne l'année), puis ceux de l'appli */
  faits(date) {
    const k = texteDeLaDate(date).slice(5),
      perso = String((Prefs.lire().accueil?.cejour || {})[k] || "").trim(),
      liste = (CULTURE_FAITS[k] || []).map(([annee, dom, texte]) => ({ annee: annee, dom, texte: texte }));
    if (perso) {
      const trouve = /^(\d{3,4})\s*[:,–-]\s*([\s\S]+)$/.exec(perso);
      liste.unshift(
        trouve
          ? { annee: +trouve[1], dom: "perso", texte: trouve[2].trim(), perso: true }
          : { annee: 0, dom: "perso", texte: perso, perso: true }
      );
    }
    return liste;
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgCult widgetCeJour" });
    carte.addEventListener("click", evenement => {
      if (evenement.target.closest(".wgCjAutre")) {
        WgCulture.autre("cejour");
        this.calc = false;
        this.maj(true);
      } else if (evenement.target.closest(".wgCjAns")) {
        if (wgCultCycle() > 0) {
          this.calc = !this.calc;
          this.maj(true);
        }
      } else if (evenement.target.closest(".wgLEcrire") && !Widgets.restreint()) {
        const k = texteDeLaDate(maintenant()).slice(5);
        this.edition = true;
        wgEditeur(
          carte,
          (Prefs.lire().accueil?.cejour || {})[k] || "",
          bouton =>
            wgEcrireAccueil("cejour", objet => {
              const copie = { ...(objet || {}) };
              if (bouton.trim()) copie[k] = bouton.trim().slice(0, 600);
              else delete copie[k];
              return copie;
            }),
          () => {
            this.edition = false;
            this.maj(true);
          }
        );
        const champ = $(".wgEdTx", carte);
        if (champ)
          champ.placeholder =
            "Votre fait pour aujourd'hui, par exemple : 1907 : Paul Cornu fait voler le premier hélicoptère.";
      }
    });
    return carte;
  },
  /* le fait du jour : sa date, son texte, depuis combien d'années (et le calcul), son domaine, son rang */
  faitHtml(fait, date, i, liste, cycle, ilya, calc) {
    return html`<div class="wgCjFait">
          <p class="wgCjTx"><span class="wgCjDate">${this.jourTexte(date, fait.annee)},</span> ${wgCultTypo(fait.texte)}</p>
          <div class="wgCjPied">${fait.annee ? this.boutonDesAnsHtml(cycle, ilya, calc) : ""}
            <span class="wgCjDom${fait.perso ? " perso" : ""}">${domaineDuFait(fait)}</span>${rangDuFaitHtml(i, liste)}</div></div>`;
  },
  /* le bouton « Il y a … ans » : un clic montre le calcul (pas avant le CE1) */
  boutonDesAnsHtml(cycle, ilya, calc) {
    const attribut = cycle > 0 ? html` title="Un clic : le calcul"` : html` disabled`;
    return html`<button type="button" class="wgCjAns${this.calc ? " vu" : ""}"${attribut}>${html.brut(svg("horloge"))}<span>${ilya}</span>${calc}</button>`;
  },
  /** Met à jour la carte du widget. */
  maj(force) {
    const carte = Widgets.types.cejour._el;
    if (!carte?.isConnected || this.edition) return;
    const date = maintenant(),
      liste = this.faits(date),
      i = WgCulture.choisir("cejour", liste.length),
      fait = liste[i],
      cycle = wgCultCycle(),
      restreint = Widgets.restreint();
    const cle = JSON.stringify([texteDeLaDate(date), ritNiveau(), i, fait?.texte, this.calc, restreint, liste.length]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    carte.innerHTML = this.contenu(date, { fait, i, liste, cycle, restreint });
  },
  /* la carte : l'en-tête (autre fait, mon fait), le fait et son calcul, la journée mondiale ou nationale */
  contenu(date, { fait, i, liste, cycle, restreint }) {
    const annee = date.getFullYear(),
      n = fait?.annee ? annee - fait.annee : 0,
      siecle = fait?.annee ? Math.floor((fait.annee - 1) / 100) + 1 : 0,
      journee = CULTURE_JOURNEES[texteDeLaDate(date).slice(5)];
    const ilya = ilYaCombienHtml(fait, n);
    const calc = this.calc && fait?.annee ? calculDesAnsHtml(annee, fait, n, cycle, siecle) : "";
    const autre = html`<button type="button" class="wgPetitB wgCjAutre" title="Un autre fait de cette date">${html.brut(svg("de"))}<span>Autre</span></button>`;
    const monFait = html`<button type="button" class="wgPetitB wgLEcrire" title="Écrire votre propre fait pour cette date (commencez par l'année : « 1907 : … »)">${html.brut(svg("crayon"))}<span>Mon fait</span></button>`;
    const rien = html`<div class="wgVide"><span>Rien de noté pour cette date : ✎ pour écrire votre fait.</span></div>`;
    return html`<div class="wgLTete">${html.brut(svg("calendrier"))}<b>Ce jour-là</b>${wgCultBadge()}
        ${liste.length > 1 ? autre : ""}
        ${restreint ? "" : monFait}</div>
      <div class="wgLCorps">${fait ? this.faitHtml(fait, date, i, liste, cycle, ilya, calc) : rien}
        ${journee ? html`<div class="wgCjJour">${html.brut(svg("globe"))}<span>Aujourd'hui : ${journee}</span></div>` : ""}</div>`;
  },
};
Widgets.declarer("cejour", 510, {
  nom: "Ce jour-là",
  icone: "calendrier",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Un fait marquant de la date du jour (sciences, espace, arts, livres, sport…) et il y a combien d'années.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetCeJour.creer(),
  maj: force => WidgetCeJour.maj(force),
});

/* ----- Où est-ce ? (carte) ----- */
const WG_CA_EUROPE = [
  "FRA",
  "DEU",
  "BEL",
  "LUX",
  "NLD",
  "CHE",
  "AUT",
  "ITA",
  "ESP",
  "PRT",
  "GBR",
  "IRL",
  "DNK",
  "NOR",
  "SWE",
  "FIN",
  "ISL",
  "POL",
  "CZE",
  "SVK",
  "HUN",
  "ROU",
  "BGR",
  "GRC",
  "HRV",
  "SVN",
  "SRB",
  "BIH",
  "MNE",
  "ALB",
  "MKD",
  "EST",
  "LVA",
  "LTU",
  "UKR",
  "BLR",
  "MDA",
  "RUS",
];
const WG_CA_CAPITALES = { UKR: "Kyiv (Kiev)", MDA: "Chișinău" };
const WG_CA_VOISINS = ["BEL", "LUX", "DEU", "CHE", "ITA", "ESP", "GBR"];
/* les lieux que la carte montre par leur forme (les autres par un point ou un tracé) */
const ZONES_DE_LA_CARTE = new Set(["continent", "region", "dep", "pays", "relief"]);
/* ce que la carte doit faire tenir : la France métropolitaine, le Grand Est, ou tous les départements */
function cadreDuFond(fond, departements) {
  if (fond === "france")
    return {
      type: "MultiPoint",
      coordinates: [
        [-6.5, 41.2],
        [11.5, 41.2],
        [-6.5, 52.4],
        [11.5, 52.4],
      ],
    };
  if (fond === "grandest")
    return { type: "FeatureCollection", features: departements.filter(x => x.properties.r === "GES") };
  return { type: "FeatureCollection", features: departements };
}

/** La carte du monde des widgets : pays, capitales, voisins de la France. */
const WgCarte = {
  _g: {},
  _b: {},
  D() {
    return GeoDonnees.lire();
  },
  /** Le nom d'un pays d'après son code. */
  nomPays(i) {
    const geometrie =
      this.D().europe.objects.countries.geometries.find(geometrie => geometrie.properties.i === i) ||
      this.D().monde.objects.countries.geometries.find(geometrie => geometrie.properties.i === i);
    return geometrie?.properties.n || i;
  },
  /** Les fleuves de France à trouver (nom et tracé). */
  fleuves(liste) {
    return liste.map(n => ({
      fond: "regions",
      type: "fleuve",
      n,
      q: n === "Moselle" || n === "Meuse" || n === "Saône" || n === "Dordogne" ? "Cette rivière" : "Ce fleuve",
    }));
  },
  /** Les continents à trouver (sauf l'Antarctique). */
  continents(donnees) {
    return Object.keys(donnees.continents)
      .filter(cle => cle !== "antarctique")
      .map(cle => ({
        fond: "monde",
        type: "continent",
        k: cle,
        n: donnees.continents[cle],
        q: "Ce continent",
      }));
  },
  /** Les océans du monde (un par nom de mer de la carte du monde). */
  oceans(donnees) {
    return [...new Set(donnees.mers.monde.map(mer => mer[0]))].map(n => ({
      fond: "monde",
      type: "ocean",
      n,
      q: "Cet océan",
    }));
  },
  /** Les régions de France (nom et code). */
  regions(donnees) {
    return Object.entries(donnees.regions)
      .filter(
        ([region]) =>
          region.length === 3 &&
          donnees.france.objects.dep.geometries.some(
            geometrie => geometrie.properties.r === region && geometrie.properties.c.length === 2
          )
      )
      .map(([region, n]) => ({ fond: "regions", type: "region", region: region, n, q: "Cette région" }));
  },
  /** Les villes de France jusqu'à un niveau. */
  villes(donnees, niveau) {
    return donnees.villesFr
      .filter(ville => ville[3] <= niveau)
      .map(([n]) => ({ fond: "regions", type: "ville", n, q: "Cette ville" }));
  },
  /* les lieux à trouver selon le niveau */
  cibles(niveau) {
    const donnees = this.D(),
      liste = [];
    /** Un pays voisin de la France, à trouver sur la carte. */
    const voisin = i => ({
      fond: "france",
      type: "pays",
      i,
      n: this.nomPays(i),
      q: "Ce pays voisin de la France",
    });
    // les lieux changent à chaque niveau : monde, voisins, régions, Grand Est, Europe
    if (niveau <= 1)
      liste.push(...this.continents(donnees), ...this.oceans(donnees), {
        fond: "monde",
        type: "pays",
        i: "FRA",
        n: "La France",
        q: "Ce pays",
      });
    else if (niveau === 2)
      liste.push(
        ...WG_CA_VOISINS.map(voisin),
        ...donnees.mers.france.map(([n]) => ({
          fond: "france",
          type: "mer",
          n,
          q: n.startsWith("Océan") ? "Cet océan" : "Cette mer",
        })),
        { fond: "france", type: "ville", n: "Paris", q: "Cette ville" },
        { fond: "france", type: "ville", n: "Metz", q: "Cette ville" }
      );
    else if (niveau === 3)
      liste.push(
        ...this.regions(donnees),
        ...this.villes(donnees, 1),
        ...this.fleuves(["Seine", "Loire", "Garonne", "Rhône", "Rhin"])
      );
    else if (niveau === 4)
      liste.push(
        ...this.regions(donnees),
        ...donnees.france.objects.dep.geometries
          .filter(geometrie => geometrie.properties.r === "GES")
          .map(geometrie => ({
            fond: "grandest",
            type: "dep",
            code: geometrie.properties.c,
            n: geometrie.properties.n,
            q: "Ce département du Grand Est",
          })),
        ...Object.keys(donnees.reliefFr).map(n => ({ fond: "regions", type: "relief", n, q: "Ce massif" })),
        ...this.fleuves(["Meuse", "Moselle", "Saône", "Dordogne"])
      );
    else
      liste.push(
        ...WG_CA_EUROPE.map(i => ({
          fond: "europe",
          type: "pays",
          i,
          n: this.nomPays(i),
          q: "Ce pays d'Europe",
        })),
        ...WG_CA_EUROPE.filter(i => donnees.capitales[i]).map(i => ({
          fond: "europe",
          type: "capitale",
          i,
          n: WG_CA_CAPITALES[i] || donnees.capitales[i][0],
          pays: this.nomPays(i),
          q: "Cette capitale",
        })),
        ...this.continents(donnees)
      );
    return liste;
  },
  /* géographie d'un fond (non projetée), une fois */
  geo(fond) {
    if (this._g[fond]) return this._g[fond];
    const donnees = this.D(),
      geoLib = Geo,
      rem = x => GeoDonnees.remettre(x),
      resultat = {};
    if (fond === "monde") {
      const topologie = donnees.monde;
      resultat.pays = geoLib.feature(topologie, topologie.objects.countries).features.map(rem);
      resultat.continents = {};
      const par = {};
      topologie.objects.countries.geometries.forEach(geometrie => {
        if (geometrie.properties.k) (par[geometrie.properties.k] ||= []).push(geometrie);
      });
      for (const [k, geometries] of Object.entries(par))
        resultat.continents[k] = rem({ type: "Feature", geometry: geoLib.merge(topologie, geometries) });
      resultat.bords = geoLib.mesh(topologie, topologie.objects.countries, (premier, second) => premier !== second);
      resultat.cadre = { type: "Sphere" };
    } else if (fond === "europe") {
      /* le fond du monde, qui n'est pas découpé (celui de l'Europe l'est, ce qui laisse une arête droite à l'est) */
      const topologie = donnees.monde;
      resultat.pays = geoLib.feature(topologie, topologie.objects.countries).features.map(rem);
      resultat.bords = geoLib.mesh(topologie, topologie.objects.countries, (premier, second) => premier !== second);
      const boite = [-24, 35, 42, 71];
      resultat.boite = boite;
      resultat.cadre = {
        type: "MultiPoint",
        coordinates: [
          [boite[0], boite[1]],
          [boite[2], boite[1]],
          [boite[0], boite[3]],
          [boite[2], boite[3]],
          [(boite[0] + boite[2]) / 2, boite[1]],
          [(boite[0] + boite[2]) / 2, boite[3]],
        ],
      };
    } else {
      const topologie = donnees.france,
        metro = topologie.objects.dep.geometries.filter(geometrie => geometrie.properties.c.length === 2);
      resultat.deps = geoLib.feature(topologie, { type: "GeometryCollection", geometries: metro }).features.map(rem);
      const par = {};
      metro.forEach(geometrie => (par[geometrie.properties.r] ||= []).push(geometrie));
      resultat.regions = Object.fromEntries(
        Object.entries(par).map(([region, geometries]) => [
          region,
          rem({ type: "Feature", geometry: geoLib.merge(topologie, geometries) }),
        ])
      );
      resultat.france = rem({ type: "Feature", geometry: geoLib.merge(topologie, metro) });
      resultat.bordsRegions = geoLib.mesh(
        topologie,
        { type: "GeometryCollection", geometries: metro },
        (premier, second) => premier !== second && premier.properties.r !== second.properties.r
      );
      resultat.bordsDeps = geoLib.mesh(
        topologie,
        { type: "GeometryCollection", geometries: metro.filter(geometrie => geometrie.properties.r === "GES") },
        (premier, second) => premier !== second
      );
      resultat.autres = geoLib
        .feature(donnees.europe, donnees.europe.objects.countries)
        .features.filter(feature => feature.properties.i !== "FRA")
        .map(rem);
      resultat.cadre = cadreDuFond(fond, resultat.deps);
    }
    return (this._g[fond] = resultat);
  },
  /** Choisit la projection de la carte selon le fond. */
  projection(fond, largeurCarte, hauteurCarte) {
    const geoLib = Geo,
      couchesGeo = this.geo(fond),
      marge = Math.round(Math.min(largeurCarte, hauteurCarte) * (fond === "grandest" ? 0.08 : 0.04));
    let projection;
    if (fond === "monde") projection = geoLib.geoNaturalEarth1();
    else if (fond === "europe")
      projection = geoLib
        .geoAzimuthalEqualArea()
        .rotate([-(couchesGeo.boite[0] + couchesGeo.boite[2]) / 2, -(couchesGeo.boite[1] + couchesGeo.boite[3]) / 2]);
    else projection = geoLib.geoConicConformal().parallels([44, 49]).rotate([-3, 0]);
    return projection.fitExtent(
      [
        [marge, marge],
        [largeurCarte - marge, hauteurCarte - marge],
      ],
      couchesGeo.cadre
    );
  },
  /* le fond de carte en SVG (gardé pour une taille donnée) */
  fond(fond, largeurCarte, hauteurCarte) {
    const k = `${fond}|${largeurCarte}|${hauteurCarte}`;
    if (this._b[k]) return this._b[k];
    const geoLib = Geo,
      couchesGeo = this.geo(fond),
      proj = this.projection(fond, largeurCarte, hauteurCarte),
      path = geoLib.geoPath(proj),
      texte = [`<rect class="wgCaMer" width="${largeurCarte}" height="${hauteurCarte}"/>`];
    if (fond === "monde") {
      texte.push(`<path class="wgCaMer wgCaGlobe" d="${path({ type: "Sphere" })}"/>`);
      texte.push(
        `<path class="wgCaTerre" d="${couchesGeo.pays.map(pays => path(pays) || "").join("")}"/>`,
        `<path class="wgCaBord" d="${path(couchesGeo.bords) || ""}"/>`
      );
    } else if (fond === "europe") {
      texte.push(
        `<path class="wgCaTerre" d="${couchesGeo.pays.map(pays => path(pays) || "").join("")}"/>`,
        `<path class="wgCaBord" d="${path(couchesGeo.bords) || ""}"/>`
      );
    } else {
      texte.push(
        `<path class="wgCaAutre" d="${couchesGeo.autres.map(autre => path(autre) || "").join("")}"/>`,
        `<path class="wgCaTerre" d="${path(couchesGeo.france) || ""}"/>`
      );
      if (fond !== "france") texte.push(`<path class="wgCaBord" d="${path(couchesGeo.bordsRegions) || ""}"/>`);
      if (fond === "grandest") texte.push(`<path class="wgCaBord fin" d="${path(couchesGeo.bordsDeps) || ""}"/>`);
    }
    return (this._b[k] = { svg: texte.join(""), proj, path });
  },
  /* le lieu mis en évidence et la place de son nom */
  marque(cible, largeurCarte, hauteurCarte, fond) {
    const donnees = this.D(),
      couchesGeo = this.geo(cible.fond),
      { proj, path } = fond,
      rayon = Math.max(4, largeurCarte / 95),
      projeter = (longitude, latitude) => proj([longitude, latitude]);
    /** Convertit une géométrie en zone dessinable. */
    const zone = geometrie => ({
      svg: `<path class="wgCaCible" d="${path(geometrie) || ""}"/>`,
      x: path.centroid(geometrie)[0],
      y: path.centroid(geometrie)[1],
    });
    /** Convertit un lieu en point dessinable. */
    const point = lieu =>
      lieu && {
        svg: `<circle class="wgCaHalo" cx="${lieu[0]}" cy="${lieu[1]}" r="${rayon * 2.4}"/><circle class="wgCaPoint" cx="${lieu[0]}" cy="${lieu[1]}" r="${rayon}"/>`,
        x: lieu[0],
        y: lieu[1] - rayon * 2.8,
      };
    const outils = { donnees, couchesGeo, path, proj, rayon, projeter, zone, point, largeurCarte };
    if (ZONES_DE_LA_CARTE.has(cible.type)) return this.marqueDUneZone(cible, outils);
    return this.marqueDUnLieu(cible, outils);
  },
  /* un continent, une région, un département, un pays ou un relief : sa forme */
  marqueDUneZone(cible, { couchesGeo, path, zone, largeurCarte, donnees }) {
    if (cible.type === "continent") return zone(couchesGeo.continents[cible.k]);
    if (cible.type === "region") return zone(couchesGeo.regions[cible.region]);
    if (cible.type === "dep") return zone(couchesGeo.deps.find(departement => departement.properties.c === cible.code));
    if (cible.type === "pays") {
      const geometrie =
        (couchesGeo.pays || couchesGeo.autres || []).find(forme => forme.properties.i === cible.i) ||
        (cible.i === "FRA" && couchesGeo.france);
      if (!geometrie) return null;
      const zoneCarte = zone(geometrie);
      if (cible.fond === "monde") {
        const centre = path.centroid(geometrie);
        zoneCarte.svg += `<circle class="wgCaHalo" cx="${centre[0]}" cy="${centre[1]}" r="${largeurCarte / 22}"/>`;
        zoneCarte.y = centre[1] - largeurCarte / 18;
      }
      return zoneCarte;
    }
    if (cible.type === "relief") {
      const points = donnees.reliefFr[cible.n];
      if (!points) return null;
      return zone(GeoDonnees.remettre({ type: "Polygon", coordinates: [[...points, points[0]]] }));
    }
    return null;
  },
  /* une capitale : son point, sur son pays légèrement teinté */
  marqueDUneCapitale(cible, { donnees, couchesGeo, path, projeter, point }) {
    const capitale = donnees.capitales[cible.i],
      pays = (couchesGeo.pays || []).find(forme => forme.properties.i === cible.i),
      repere = capitale && point(projeter(capitale[1], capitale[2]));
    if (repere && pays) repere.svg = `<path class="wgCaCible leger" d="${path(pays) || ""}"/>` + repere.svg;
    return repere;
  },
  /* un océan, une mer, une ville, une capitale ou un fleuve : son point ou son tracé */
  marqueDUnLieu(cible, { donnees, couchesGeo, path, proj, rayon, projeter, point, largeurCarte }) {
    if (cible.type === "ocean") {
      const points = donnees.mers.monde
        .filter(mer => mer[0] === cible.n)
        .map(mer => projeter(mer[1], mer[2]))
        .filter(Boolean);
      if (!points.length) return null;
      return { svg: points.map(lieu => point(lieu).svg).join(""), x: points[0][0], y: points[0][1] - rayon * 2.8 };
    }
    if (cible.type === "mer") {
      const mer = donnees.mers.france.find(ligne => ligne[0] === cible.n);
      return mer && point(projeter(mer[1], mer[2]));
    }
    if (cible.type === "ville") {
      const ville = donnees.villesFr.find(ligne => ligne[0] === cible.n);
      return ville && point(projeter(ville[1], ville[2]));
    }
    if (cible.type === "capitale")
      return this.marqueDUneCapitale(cible, { donnees, couchesGeo, path, projeter, point });
    if (cible.type === "fleuve") {
      const points = donnees.fleuvesFr[cible.n];
      if (!points) return null;
      const geometrie = { type: "LineString", coordinates: points },
        mid = proj(points[Math.floor(points.length / 2)]);
      return {
        svg: `<path class="wgCaFleuve" d="${path(geometrie)}" stroke-width="${Math.max(3, largeurCarte / 110)}"/>`,
        x: mid[0],
        y: mid[1] - rayon * 2,
      };
    }
    return null;
  },
};
/* la précision sous le nom du lieu : le pays d'une capitale, le numéro d'un département */
function detailDuLieu(cible) {
  if (cible.type === "capitale") return `capitale : ${cible.pays}`;
  if (cible.type === "dep") return `département ${cible.code}`;
  return "";
}

/* la réponse : le nom du lieu et sa précision */
function nomDuLieuHtml(cible, detail) {
  return html`${cible.n}${detail ? html`<small>${detail}</small>` : ""}`;
}

/* où écrire le nom du lieu : près de sa marque sans sortir de la carte, sinon au milieu */
function placeDuNom(marque, largeurCarte, hauteurCarte, taillePolice) {
  if (!marque) return [largeurCarte / 2, hauteurCarte / 2];
  return [
    Math.min(Math.max(marque.x, largeurCarte * 0.12), largeurCarte * 0.88),
    Math.min(Math.max(marque.y, taillePolice * 1.2), hauteurCarte - taillePolice * 0.4),
  ];
}

/* la boîte de la carte a changé de taille de plus de 6 pixels : il faut redessiner */
function tailleChangee(rect, dimensions) {
  return Math.abs(rect.width - dimensions[0]) > 6 || Math.abs(rect.height - dimensions[1]) > 6;
}

/** Le widget Carte de l'Accueil. */
const WidgetCarte = {
  cle: "",
  id: "",
  estReponseMontree: false,
  dim: [0, 0],
  liste() {
    return WgCarte.cibles(wgCultNiv());
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgCult widgetCarteCulture" });
    carte.addEventListener("click", evenement => {
      if (evenement.target.closest(".wgCaAutre")) {
        WgCulture.autre("carte");
        this.estReponseMontree = false;
      } else if (evenement.target.closest(".wgCaMontrer, .wgCaBoite")) this.estReponseMontree = !this.estReponseMontree;
      else return;
      this.maj(true);
    });
    carte.addEventListener("keydown", evenement => {
      if ((evenement.key === "Enter" || evenement.key === " ") && evenement.target.classList.contains("wgCaBoite")) {
        evenement.preventDefault();
        this.estReponseMontree = !this.estReponseMontree;
        this.maj(true);
        $(".wgCaBoite", carte)?.focus();
      }
    });
    return carte;
  },
  /* la question, la réponse (cachée ou montrée) et le bouton « Montrer » ou « Cacher » */
  ecrireLaQuestion(carte, cib) {
    const detail = detailDuLieu(cib);
    $(".wgCaTexte", carte).innerHTML = html`<span class="wgCaQ">${cib.q}…</span>
      <span class="wgCaRep${this.estReponseMontree ? " vu" : ""}" aria-live="polite">${this.estReponseMontree ? nomDuLieuHtml(cib, detail) : "?"}</span>
      <button type="button" class="wgPetitB wgCaMontrer">${html.brut(svg(this.estReponseMontree ? "masque" : "oeil"))}<span>${this.estReponseMontree ? "Cacher" : "Montrer"}</span></button>`;
  },
  /** Met à jour la carte du widget. */
  maj(force) {
    const carte = Widgets.types.carte._el;
    if (!carte?.isConnected) return;
    let liste;
    try {
      liste = this.liste();
    } catch (e) {
      carte.innerHTML = html`<div class="wgVide"><span>Carte indisponible.</span></div>`;
      return;
    }
    const i = WgCulture.choisir("carte", liste.length, ritNiveau()),
      cib = liste[i],
      id = JSON.stringify([texteDeLaDate(maintenant()), ritNiveau(), i]);
    if (id !== this.id) {
      this.id = id;
      this.estReponseMontree = false;
    }
    const boite = $(".wgCaBoite", carte),
      reste = boite?.getBoundingClientRect(),
      change = !!reste && tailleChangee(reste, this.dim);
    const cle = JSON.stringify([id, this.estReponseMontree]);
    if (!force && cle === this.cle && !change) return;
    this.cle = cle;
    /* d'abord la mise en page, puis la carte à la taille de sa boîte */
    if (!boite)
      carte.innerHTML = html`<div class="wgLTete">${html.brut(svg("carteGeo"))}<b>Où est-ce ?</b>${wgCultBadge()}
        <button type="button" class="wgPetitB wgCaAutre" title="Un autre lieu">${html.brut(svg("de"))}<span>Autre</span></button></div>
      <div class="wgCaCorps"><div class="wgCaBoite" role="button" tabindex="0" title="Un clic : le nom du lieu"></div><div class="wgCaTexte"></div></div>`;
    else $(".wgNiv", carte).textContent = ritNiveau();
    this.ecrireLaQuestion(carte, cib);
    const zoneBoite = $(".wgCaBoite", carte),
      rectBoite = zoneBoite.getBoundingClientRect(),
      largeurCarte = Math.max(160, Math.round(rectBoite.width)),
      hauteurCarte = Math.max(100, Math.round(rectBoite.height));
    this.dim = [largeurCarte, hauteurCarte];
    const fond = WgCarte.fond(cib.fond, largeurCarte, hauteurCarte),
      marque = WgCarte.marque(cib, largeurCarte, hauteurCarte, fond),
      taillePolice = Math.max(13, Math.min(largeurCarte, hauteurCarte * 1.6) / 22);
    const [positionX, positionY] = placeDuNom(marque, largeurCarte, hauteurCarte, taillePolice);
    const fondSvgHtml = fond.svg,
      marqueSvgHtml = marque?.svg || "";
    const nom = html`<text class="wgCaNom" x="${positionX}" y="${positionY}" font-size="${taillePolice}" text-anchor="middle">${cib.n}</text>`;
    zoneBoite.innerHTML = html`<svg viewBox="0 0 ${largeurCarte} ${hauteurCarte}" width="${largeurCarte}" height="${hauteurCarte}" role="img" aria-label="Carte : ${cib.q.toLowerCase()}">
      <g>${html.brut(fondSvgHtml)}${html.brut(marqueSvgHtml)}
      ${this.estReponseMontree ? nom : ""}</g></svg>`;
    zoneBoite.setAttribute("aria-pressed", String(this.estReponseMontree));
  },
};
Widgets.declarer("carte", 520, {
  nom: "Où est-ce ?",
  icone: "carteGeo",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Une carte avec un lieu à trouver (continents, pays, régions, villes, fleuves… selon le niveau) ; un clic révèle son nom.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetCarte.creer(),
  maj: force => WidgetCarte.maj(force),
});

/* ----- Œuvre du jour ----- */
const WG_OE_IC = {
  peinture: "palette",
  estampe: "pinceau",
  dessin: "crayon",
  sculpture: "main",
  architecture: "ecole",
  musique: "note",
  photographie: "photo",
  tapisserie: "etoile",
};
/* les boutons d'image d'une œuvre visuelle : voir et retirer son image, ou en associer une */
function boutonsDImageHtml(image, restreint) {
  const retirer = html`<button type="button" class="wgPetitB wgOeRetirer" title="Ne plus associer cette image à l'œuvre" aria-label="Retirer l'image">${html.brut(svg("fermer"))}</button>`;
  if (image)
    return html`<button type="button" class="wgPetitB wgOeVoir" title="Afficher votre image en grand">${html.brut(svg("loupe"))}<span>Voir l'image</span></button>
        ${restreint ? "" : retirer}`;
  if (restreint) return "";
  return html`<button type="button" class="wgPetitB wgOeJoindre" title="Associer à cette œuvre une image de votre choix (rangée dans le dossier de la classe)">${html.brut(svg("image"))}<span>Mon image</span></button>`;
}

/** Le widget Œuvre de l'Accueil. */
const WidgetOeuvre = {
  cle: "",
  urls: {},
  liste() {
    const n = wgCultNiv();
    return CULTURE_OEUVRES.filter(objet => (objet.n || 0) <= n);
  },
  images() {
    return Prefs.lire().accueil?.oeuvresImages || {};
  },
  visuelle(objet) {
    return objet.k !== "musique";
  },
  /** Crée la carte du widget. */
  creer() {
    const carte = el("div", { class: "card wgCarte wgCult widgetOeuvre" });
    carte.addEventListener("click", evenement => {
      const objet = this.oeuvre();
      if (!objet) return;
      if (evenement.target.closest(".wgOeAutre")) {
        WgCulture.autre("oeuvre");
        this.maj(true);
      } else if (evenement.target.closest(".wgOeJoindre")) this.joindre(objet);
      else if (evenement.target.closest(".wgOeRetirer")) this.retirer(objet);
      else if (evenement.target.closest(".wgOeVoir")) {
        const chemin = this.images()[objet.id];
        if (chemin)
          FenDoc.ouvrir({ type: "doc", nom: `${objet.titre}${chemin.slice(chemin.lastIndexOf("."))}`, chemin });
      }
    });
    return carte;
  },
  oeuvre() {
    const liste = this.liste();
    return liste[WgCulture.choisir("oeuvre", liste.length, ritNiveau())];
  },
  /* l'image de l'enseignant : copiée dans le dossier de la classe (documents/accueil/oeuvres/) */
  async joindre(objet) {
    if (Widgets.restreint()) return;
    if (!Store.dir)
      return toast(
        "Connectez le dossier « " +
          DOSSIER_NOM +
          " » (Réglages) pour associer une image : elle y sera rangée (documents/accueil/oeuvres).",
        "warn"
      );
    if (EnLigne.reservee("fichier")) return; // ce champ, hors de la page, échappe au garde-fou commun
    const reponse = await new Promise(accepter => {
      const champFichier = el("input", { type: "file", accept: "image/*" });
      champFichier.onchange = () => accepter(champFichier.files[0] || null);
      champFichier.click();
    });
    if (!reponse) return;
    const ext = (/\.(png|jpe?g|gif|webp|svg)$/i.exec(reponse.name) || [])[1];
    if (!ext) return toast("Choisissez une image (PNG, JPEG, GIF, WebP ou SVG).", "warn");
    const nom = `${objet.id}.${ext.toLowerCase()}`;
    try {
      const h = await (
          await Store.sousDossier(["documents", "accueil", "oeuvres"], true)
        ).getFileHandle(nom, { create: true }),
        w = await h.createWritable();
      await w.write(reponse);
      await w.close();
    } catch (e) {
      return toast("Impossible de ranger l'image : " + esc(e.message), "warn");
    }
    delete this.urls[objet.id];
    wgEcrireAccueil("oeuvresImages", images => ({ ...(images || {}), [objet.id]: "documents/accueil/oeuvres/" + nom }));
    this.maj(true);
  },
  /** Retire l'image de l'œuvre. */
  retirer(objet) {
    if (Widgets.restreint()) return;
    delete this.urls[objet.id];
    wgEcrireAccueil("oeuvresImages", images => {
      const copie = { ...(images || {}) };
      delete copie[objet.id];
      return copie;
    });
    this.maj(true);
  },
  /** Dessine la vignette de l'œuvre. */
  async vignette(objet, carte) {
    const chemin = this.images()[objet.id],
      visuel = $(".wgOeVis", carte);
    if (!chemin || !visuel) return;
    try {
      this.urls[objet.id] ||= URL.createObjectURL(await Visu.fichier(chemin));
      if (visuel.isConnected) visuel.innerHTML = html`<img src="${this.urls[objet.id]}" alt="${objet.titre}">`;
    } catch {
      if (visuel.isConnected) visuel.title = "Image introuvable dans le dossier de la classe";
    }
  },
  /** Met à jour la carte du widget. */
  maj(force) {
    const carte = Widgets.types.oeuvre._el;
    if (!carte?.isConnected) return;
    const objet = this.oeuvre(),
      cycle = wgCultCycle(),
      restreint = Widgets.restreint(),
      image = objet ? this.images()[objet.id] : "";
    const cle = JSON.stringify([texteDeLaDate(maintenant()), ritNiveau(), objet?.id, image, restreint, !!Store.dir]);
    if (!force && cle === this.cle) return;
    this.cle = cle;
    if (!objet) {
      carte.innerHTML = html`<div class="wgVide"><span>Aucune œuvre pour ce niveau.</span></div>`;
      return;
    }
    carte.innerHTML = this.contenu(objet, image, restreint, cycle);
    if (image) this.vignette(objet, carte);
  },
  /* la carte : l'en-tête (autre œuvre, image), le genre, le titre, l'artiste, le lieu et les questions du cycle */
  contenu(objet, image, restreint, cycle) {
    const questions = [objet.questions[cycle], CULTURE_QTYPES[objet.k]?.[cycle]].filter(Boolean);
    const boutonsImage = this.visuelle(objet) ? boutonsDImageHtml(image, restreint) : "";
    const lieu = html`<div class="wgOeLieu"${objet.lieu && html` title="${objet.lieu}"`}>${html.brut(svg(objet.lieu ? "globe" : "son"))}<span>${objet.lieu || "À écouter avec votre lecteur de musique"}</span></div>`;
    const lieuCourt = objet.lieu ? html`<span class="wgOeLieuC">${objet.lieu}</span>` : "";
    return html`<div class="wgLTete">${html.brut(svg("palette"))}<b>Œuvre du jour</b>${wgCultBadge()}
        <button type="button" class="wgPetitB wgOeAutre" title="Une autre œuvre">${html.brut(svg("de"))}<span>Autre</span></button>${boutonsImage}</div>
      <div class="wgOeCorps">
        <div class="wgOeVis${image ? " img" : ""}" data-genre-oeuvre="${objet.k}">${html.brut(svg(WG_OE_IC[objet.k] || "palette"))}<span>${CULTURE_TYPES[objet.k] || ""}</span></div>
        <div class="wgOeTx"><div class="wgOeTitre">${wgCultTypo(objet.titre)}</div>
          <div class="wgOeAut">${objet.artiste}<span class="wgOeDate">${objet.date}</span>${lieuCourt}</div>
          ${lieu}
          <ol class="wgOeQ">${questions.map(question => html`<li>${wgCultTypo(question)}</li>`)}</ol></div></div>`;
  },
};
Widgets.declarer("oeuvre", 530, {
  nom: "Œuvre du jour",
  icone: "palette",
  groupe: "culture",
  defaut: "moyen",
  description:
    "Une œuvre (peinture, sculpture, architecture, musique…) et deux questions d'observation ou d'écoute de votre niveau.",
  tailles: { moyen: [2, 1], grand: [2, 2] },
  creer: () => WidgetOeuvre.creer(),
  maj: force => WidgetOeuvre.maj(force),
});

export { WgCulture, WidgetCeJour, WgCarte, WidgetCarte, WidgetOeuvre };

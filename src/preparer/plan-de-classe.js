/* PRÉPARER › PLAN DE CLASSE
   Salle à l'échelle (cm), meubles à glisser et tourner, élèves à glisser,
   placement automatique avec des règles, plusieurs plans, enregistrement
   automatique (preparer/plans-de-classe.json), impression, image, étiquettes.
   Ce fichier : les données des plans (plans, meubles, places), le dessin de la salle et ses gestes, la barre ;
   le formulaire, le placement automatique et les sorties sont des parties (plan-de-classe-formulaire.js,
   -placement.js, -sorties.js : Plan.declarerPartie).
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil) ; emploie les élèves (eleves()).
   Données : propriétaire de preparer/plans-de-classe.json (Store « plans », declarerDonnee).
   Accroches : aucune. */
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { Dialogue } from "../coeur/dialogues.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { vue } from "../coeur/vues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Preparer } from "./preparer.js";

declarerDonnee("plans", "preparer/plans-de-classe.json", { plans: [], courant: null, voisins: {} });
/** Les meubles du plan : nom, taille en cm (w × h), places assises (décalage depuis le centre), fond. */
const PL_MEUBLES = {
  double: {
    nom: "Table double",
    w: 130,
    h: 50,
    places: [
      [-32, 0],
      [32, 0],
    ],
  },
  simple: { nom: "Table simple", w: 70, h: 50, places: [[0, 0]] },
  ilot4: {
    nom: "Îlot de 4",
    w: 130,
    h: 100,
    places: [
      [-32, -25],
      [32, -25],
      [-32, 25],
      [32, 25],
    ],
  },
  collective: {
    nom: "Table de 6",
    w: 180,
    h: 80,
    places: [
      [-60, -20],
      [0, -20],
      [60, -20],
      [-60, 20],
      [0, 20],
      [60, 20],
    ],
  },
  ronde: {
    nom: "Table ronde",
    w: 110,
    h: 110,
    rond: true,
    places: [
      [0, -32],
      [32, 0],
      [0, 32],
      [-32, 0],
    ],
  },
  bureau: { nom: "Bureau", w: 140, h: 70, places: [], fond: "#e8dcc8" },
  tableau: { nom: "Tableau", w: 320, h: 14, places: [], fond: "#2f4a3a", txt: "#fff" },
  porte: { nom: "Porte", w: 90, h: 14, places: [], fond: "#c99a6b" },
  fenetre: { nom: "Fenêtre", w: 200, h: 10, places: [], fond: "#bfe0f5" },
  meuble: { nom: "Rangement", w: 120, h: 45, places: [], fond: "#dfe3e8" },
  coin: { nom: "Coin regroupement", w: 220, h: 160, places: [], fond: "#fff5d6", tapis: true },
};
/** Les zones de la salle qu'une règle « Zone » peut demander, avec leur libellé. */
const PL_ZONES = {
  devant: "Devant (près du tableau)",
  fond: "Au fond",
  fenetre: "Côté fenêtre",
  porte: "Près de la porte",
  bureau: "Près du bureau",
};
/** Les sortes de règles de placement, avec leur libellé. */
const PL_REGLES = {
  separer: "Séparer",
  ensemble: "Ensemble (tutorat)",
  seul: "Seul à sa table",
  zone: "Zone",
  fixe: "Place fixe (sa place actuelle)",
};
/* la forme d'un meuble : ronde ou rectangulaire (les coins des tapis sont plus arrondis, leur bord en pointillés) */
function formeDuMeubleHtml(gabarit) {
  if (gabarit.rond) return `<circle r="${gabarit.w / 2}" fill="#f3e3c4" stroke="#8a6a3e" stroke-width="2.5"/>`;
  let contour = gabarit.fond ? "#7d8793" : "#8a6a3e";
  if (gabarit.tapis) contour = "#d9b85a";
  return (
    `<rect x="${-gabarit.w / 2}" y="${-gabarit.h / 2}" width="${gabarit.w}" height="${gabarit.h}" ` +
    `rx="${gabarit.tapis ? 18 : 4}" fill="${gabarit.fond || "#f3e3c4"}" stroke="${contour}" ` +
    `stroke-width="${gabarit.tapis ? 3 : 2.5}"${gabarit.tapis ? ' stroke-dasharray="10 7"' : ""}/>`
  );
}

/* un meuble sans place (tableau, porte…) affiche son nom, écrit droit malgré la rotation du meuble */
function nomDuMeubleHtml(meuble, gabarit) {
  const nom = meuble.label || gabarit.nom;
  const petit = meuble.type === "tableau" || meuble.type === "porte" || meuble.type === "fenetre";
  return (
    `<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" ` +
    `font-size="${petit ? 11 : 17}" fill="${gabarit.txt || "#3a4552"}" font-weight="700">${esc(nom)}</text>`
  );
}

/* une place d'élève : son nom (réduit s'il est long, « G » pour un gaucher à l'écran) ; une place vide est en pointillés */
function placeDEleveHtml(plan, meuble, i, [placeX, placeY], ecran) {
  const nom = meuble.places[i],
    taillePolice = nom ? Math.min(15, 108 / Math.max(4, nom.length)) : 11,
    gaucher = (plan.gauchers || []).includes(nom);
  let contour = ecran ? "#c9b48e" : "none";
  if (nom) contour = "#b8c2cc";
  const cadre =
    `<rect x="-30" y="-21" width="60" height="42" rx="6" fill="${nom ? "#fff" : "transparent"}" ` +
    `stroke="${contour}" stroke-width="1.5"${nom ? "" : ' stroke-dasharray="4 3"'}/>`;
  return (
    `<g class="planPlace" data-meuble="${meuble.id}" data-place-plan="${i}" transform="translate(${placeX} ${placeY})">` +
    cadre +
    (nom ? nomDeLaPlaceHtml(meuble, nom, taillePolice, gaucher && ecran) : "") +
    `</g>`
  );
}

/* le nom d'un élève sur sa place, écrit droit, et la marque « G » d'un gaucher */
function nomDeLaPlaceHtml(meuble, nom, taillePolice, marquerGaucher) {
  const marque = marquerGaucher
    ? `<text transform="rotate(${-meuble.rotation}) translate(-24 -13)" font-size="9" fill="#8e44ad">G</text>`
    : "";
  return (
    `<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" ` +
    `font-size="${taillePolice}" font-weight="700" fill="#1d2733">${esc(nom)}</text>${marque}`
  );
}

/** Préparer › Plan de classe : les tables, les élèves et leurs places. */
const Plan = {
  mode: "eleves",
  meubleChoisi: null,
  /** Ajoute au plan de classe les membres d'une partie écrite dans un autre fichier (plan-de-classe-formulaire.js,
   *  -placement.js, -sorties.js) ; une partie ajoute, elle ne remplace pas. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Plan.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  data() {
    return Store.get("plans");
  },
  sauver(donnees) {
    Store.set("plans", donnees);
  },
  courant() {
    const donnees = this.data();
    return donnees.plans.find(plan => plan.id === donnees.courant) || donnees.plans[0] || null;
  },
  /** Modifie une copie des données, puis la range et redessine. */
  modifier(action, redessiner = true) {
    const donnees = structuredClone(this.data()),
      plan = donnees.plans.find(plan => plan.id === (donnees.courant || donnees.plans[0]?.id));
    if (!plan) return;
    action(plan, donnees);
    plan.maj = new Date().toISOString();
    this.sauver(donnees);
    if (redessiner) this.rendreTout();
  },
  id() {
    return Math.random().toString(36).slice(2, 9);
  },
  /** Le plan d'un fichier exporté (« Fichier du plan », { maClassePlan, plan }) : un fichier écrit avec les anciens noms
   *  courts (« salle: { l, p } ») est d'abord relu avec les noms entiers (coeur/noms-des-formats.js, source
   *  « fichier:plan »), puis recopié champ par champ par planImporte. @param {string} texte @returns {object} */
  planDuFichier(texte) {
    const fichier = ConversionNoms.convertir("fichier:plan", JSON.parse(texte)).valeur;
    return this.planImporte(fichier?.plan);
  },
  /* Fichier de plan (« Ouvrir un fichier ») : il peut venir d'un autre ordinateur ou d'un collègue. Le plan est recopié
     champ par champ : nombres bornés, types et réglages pris dans les listes de l'appli, identifiants refaits, textes
     (noms, prénoms, étiquettes) gardés tels quels puisqu'ils sont échappés au dessin. Erreur si ce n'est pas un plan. */
  planImporte(brut) {
    // un plan importé vient d'un fichier : tout est vérifié et borné (types, longueurs, valeurs) avant d'être gardé
    const estObjet = valeur => !!valeur && typeof valeur === "object" && !Array.isArray(valeur),
      texteCourt = (valeur, n = 60) => (typeof valeur === "string" ? valeur.slice(0, n) : "");
    const nombreEntre = (valeur, minimum, maximum, defaut) =>
      Number.isFinite(+valeur) && valeur !== null && valeur !== ""
        ? Math.max(minimum, Math.min(maximum, +valeur))
        : defaut;
    if (!estObjet(brut) || !Array.isArray(brut.meubles)) throw new Error("ce n'est pas un plan de classe");
    // salle : dimensions bornées entre 200 et 5000, 900 par 700 par défaut
    const salle = {
        largeur: Math.round(nombreEntre(brut.salle?.largeur, 200, 5000, 900)),
        profondeur: Math.round(nombreEntre(brut.salle?.profondeur, 200, 5000, 700)),
      },
      ids = new Map();
    // meubles : les 300 premiers, d'un type connu ; chacun reçoit un identifiant neuf (ids garde la correspondance avec l'ancien, pour les règles)
    const meubles = brut.meubles
      .slice(0, 300)
      .filter(meuble => estObjet(meuble) && Object.hasOwn(PL_MEUBLES, meuble.type))
      .map(meuble => {
        const id = this.id();
        if (typeof meuble.id === "string") ids.set(meuble.id, id);
        const n = PL_MEUBLES[meuble.type].places.length,
          emplacements = Array.isArray(meuble.places) ? meuble.places : [];
        return {
          id,
          type: meuble.type,
          x: Math.round(nombreEntre(meuble.x, -500, 5500, 100)),
          y: Math.round(nombreEntre(meuble.y, -500, 5500, 100)),
          rotation: nombreEntre(meuble.rotation, -720, 720, 0),
          places: Array.from({ length: n }, (_, i) => texteCourt(emplacements[i]) || null),
          ...(texteCourt(meuble.label) ? { label: texteCourt(meuble.label) } : {}),
        };
      });
    // règles : les 200 premières, de type connu et avec un nom ; écartées si incomplètes (zone inconnue, meuble introuvable, second nom manquant)
    const regles = (Array.isArray(brut.regles) ? brut.regles : [])
      .slice(0, 200)
      .filter(regle => estObjet(regle) && Object.hasOwn(PL_REGLES, regle.type) && texteCourt(regle.eleve))
      .map(regle => ({
        type: regle.type,
        eleve: texteCourt(regle.eleve),
        ...(texteCourt(regle.autreEleve) ? { autreEleve: texteCourt(regle.autreEleve) } : {}),
        ...(Object.hasOwn(PL_ZONES, regle.zone) ? { zone: regle.zone } : {}),
        ...(ids.has(regle.meuble)
          ? { meuble: ids.get(regle.meuble), rang: Math.round(nombreEntre(regle.rang, 0, 20, 0)) }
          : {}),
        force: regle.force === "obligatoire" ? "obligatoire" : "souhaitee",
      }))
      .filter(
        regle =>
          (regle.type !== "zone" || regle.zone) &&
          (regle.type !== "fixe" || regle.meuble) &&
          (!["separer", "ensemble"].includes(regle.type) || regle.autreEleve)
      );
    // le plan nettoyé : nom, salle, meubles, règles, noms des gauchers (100 au plus), police
    return {
      id: this.id(),
      nom: texteCourt(brut.nom) || "Plan importé",
      salle,
      meubles,
      regles,
      gauchers: (Array.isArray(brut.gauchers) ? brut.gauchers : [])
        .map(nom => texteCourt(nom))
        .filter(Boolean)
        .slice(0, 100),
      police: brut.police === "cursive" ? "cursive" : "script",
    };
  },
  /** Fabrique un nouveau plan de classe à partir d'un modèle de disposition. */
  nouveau(nom, modele = "doubles") {
    const donnees = structuredClone(this.data()),
      plan = {
        id: this.id(),
        nom: nom || `Plan ${donnees.plans.length + 1}`,
        salle: { largeur: 900, profondeur: 700 },
        meubles: [],
        regles: [],
        gauchers: [],
        police: "script",
      };
    plan.meubles = this.modele(modele, plan.salle, eleves().length || 22);
    donnees.plans.push(plan);
    donnees.courant = plan.id;
    this.sauver(donnees);
    return plan;
  },
  /* ----- modèles de disposition (tableau en haut) ----- */
  modele(type, salle, n) {
    const meubles = [],
      /** Ajoute un meuble à la liste (type, position, rotation). */
      ajout = (type, x, y, rotation = 0, extra = {}) =>
        meubles.push({
          id: this.id(),
          type,
          x: Math.round(x),
          y: Math.round(y),
          rotation: rotation,
          places: Array(PL_MEUBLES[type].places.length).fill(null),
          ...extra,
        });
    ajout("tableau", salle.largeur / 2, 12);
    ajout("bureau", salle.largeur - 130, 85);
    ajout("porte", salle.largeur - 7, salle.profondeur - 90, 90);
    ajout("fenetre", 6, salle.profondeur / 2, 90);
    /** Pose une grille de meubles du même type. */
    const grille = (type, nombre, ecartX, ecartY, departY = 200) => {
      const gabarit = PL_MEUBLES[type],
        colonnes = Math.max(1, Math.floor((salle.largeur - 120) / (gabarit.w + ecartX))),
        rangs = Math.ceil(nombre / colonnes),
        departX = (salle.largeur - colonnes * gabarit.w - (colonnes - 1) * ecartX) / 2 + gabarit.w / 2;
      for (let k = 0; k < nombre; k++) {
        const colonne = k % colonnes,
          rangee = Math.floor(k / colonnes);
        ajout(type, departX + colonne * (gabarit.w + ecartX), departY + rangee * (gabarit.h + ecartY));
      }
      return rangs;
    };
    if (type === "doubles") grille("double", Math.ceil(n / 2), 60, 75);
    else if (type === "simples") grille("simple", n, 45, 65);
    else if (type === "ilots") grille("ilot4", Math.ceil(n / 4), 110, 100, 230);
    // évaluation : six colonnes, jusqu'à 24 élèves tiennent dans la salle de 9 m × 7 m
    else if (type === "evaluation") grille("simple", n, 60, 85, 190);
    else if (type === "u") {
      const nombre = Math.ceil(n / 2),
        cote = Math.max(1, Math.floor(nombre / 3)),
        bas = nombre - 2 * cote,
        gabarit = PL_MEUBLES.double;
      for (let k = 0; k < cote; k++) {
        ajout("double", 90, 230 + k * (gabarit.w + 10), 90);
        ajout("double", salle.largeur - 90, 230 + k * (gabarit.w + 10), 270);
      }
      const basY = 230 + cote * (gabarit.w + 10) + 40,
        departX = (salle.largeur - bas * gabarit.w - (bas - 1) * 10) / 2 + gabarit.w / 2;
      for (let k = 0; k < bas; k++)
        ajout("double", departX + k * (gabarit.w + 10), Math.min(basY, salle.profondeur - 60), 0);
    } else if (type === "ateliers") {
      const nombre = Math.ceil(n / 4),
        position = [
          [0.25, 0.38],
          [0.5, 0.38],
          [0.75, 0.38],
          [0.25, 0.68],
          [0.5, 0.68],
          [0.75, 0.68],
        ];
      for (let k = 0; k < nombre; k++) {
        const [abscisse, ordonnee] = position[k % position.length];
        ajout("ilot4", abscisse * salle.largeur, ordonnee * salle.profondeur + Math.floor(k / position.length) * 40);
      }
      ajout("coin", 150, salle.profondeur - 110, 0, { label: "Coin regroupement" });
      ajout("meuble", salle.largeur / 2, salle.profondeur - 30, 0, { label: "Bibliothèque" });
    }
    return meubles;
  },
  /* ----- géométrie ----- */
  places(plan) {
    const out = [];
    plan.meubles.forEach(meuble => {
      const gabarit = PL_MEUBLES[meuble.type],
        angle = (meuble.rotation * Math.PI) / 180;
      gabarit.places.forEach(([placeX, placeY], i) =>
        out.push({
          meuble: meuble,
          i,
          x: meuble.x + placeX * Math.cos(angle) - placeY * Math.sin(angle),
          y: meuble.y + placeX * Math.sin(angle) + placeY * Math.cos(angle),
          nom: meuble.places[i] || null,
        })
      );
    });
    return out;
  },
  voisins(premier, second) {
    return premier.meuble === second.meuble || Math.hypot(premier.x - second.x, premier.y - second.y) < 80;
  },
  placesLibres(plan) {
    return this.places(plan).filter(place => !place.nom).length;
  },
  /** Les élèves qui n'ont pas encore de place. */
  nonPlaces(plan) {
    const nomsPlaces = new Set(
      this.places(plan)
        .map(place => place.nom)
        .filter(Boolean)
    );
    return eleves().filter(eleve => !nomsPlaces.has(eleve));
  },
  /* ----- dessin ----- */
  svgHtml(plan, { ecran = false } = {}) {
    // le dessin du plan : une feuille SVG, la salle vue du dessus (avec 20 de marge autour)
    const salle = plan.salle,
      dessin = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${salle.largeur + 40} ${salle.profondeur + 40}"` +
          ` class="plSvg" font-family="${plan.police === "cursive" ? "Marelle" : "Glacis Lecture"}">`,
      ];
    dessin.push(
      `<rect x="0" y="0" width="${salle.largeur}" height="${salle.profondeur}" fill="#fbfaf6" stroke="#3a4552" stroke-width="5"/>`
    );
    // quadrillage tous les 100, uniquement à l'écran
    if (ecran)
      for (let x = 100; x < salle.largeur; x += 100)
        dessin.push(`<line x1="${x}" y1="0" x2="${x}" y2="${salle.profondeur}" stroke="#eceae2" stroke-width="1.5"/>`);
    if (ecran)
      for (let y = 100; y < salle.profondeur; y += 100)
        dessin.push(`<line x1="0" y1="${y}" x2="${salle.largeur}" y2="${y}" stroke="#eceae2" stroke-width="1.5"/>`);
    // les tapis sont dessinés d'abord, pour que les meubles passent par-dessus
    const tri = [...plan.meubles].sort(
      (premier, second) => (PL_MEUBLES[second.type].tapis ? 1 : 0) - (PL_MEUBLES[premier.type].tapis ? 1 : 0)
    );
    // chaque meuble est placé par sa position (x, y) et tourné de son angle r
    for (const meuble of tri) {
      const gabarit = PL_MEUBLES[meuble.type],
        selection = ecran && this.meubleChoisi === meuble.id;
      dessin.push(
        `<g class="plM${selection ? " elementChoisi" : ""}" data-meuble="${meuble.id}" transform="translate(${meuble.x} ${meuble.y}) rotate(${meuble.rotation})">`
      );
      // forme ronde ou rectangulaire (les coins des tapis sont plus arrondis)
      dessin.push(formeDuMeubleHtml(gabarit));
      // un meuble sans place (tableau, porte…) affiche son nom, écrit droit malgré la rotation du meuble
      if (!gabarit.places.length) dessin.push(nomDuMeubleHtml(meuble, gabarit));
      // chaque place d'élève : son nom (réduit s'il est long) ; les places vides ne se voient qu'à l'écran
      gabarit.places.forEach((position, i) => {
        if (ecran || meuble.places[i]) dessin.push(placeDEleveHtml(plan, meuble, i, position, ecran));
      });
      dessin.push(`</g>`);
    }
    dessin.push(`</svg>`);
    return dessin.join("");
  },
  /* ----- écran ----- */
  rendre(zone) {
    this.zone = zone;
    if (!this.data().plans.length) this.nouveau("Mon plan de classe");
    // la page : le formulaire, la barre, le plan et ses boutons de sortie
    const imprimerHtml = BarreSortie.imprimer("plImp", "Imprimer le plan", "Plan de classe", { prim: false });
    zone.innerHTML = html`<div class="grillePlan"><div class="card planFormulaire" id="plForm"></div><div class="card planApercu"><div class="plBar" id="planBarre"></div><div class="plZone" \
id="plZone"></div>
      <div class="plBas">${html.brut(imprimerHtml)}<button class="btn" id="planImagePng">${html.brut(svg("exporter", "iconeSvg iconeDansTexte"))}Image (PNG)</button><button class="btn" \
id="planEtiquettes">${html.brut(svg("etiquette", "iconeSvg iconeDansTexte"))}Étiquettes prénoms</button>
        <span style="flex:1"></span><button class="btn mini" id="planExporter" \
title="Fichier de ce plan, à rouvrir sur un autre ordinateur">${html.brut(svg("exporter", "iconeSvg iconeDansTexte"))}Fichier du plan</button><button class="btn mini" \
id="plImpF">${html.brut(svg("importer", "iconeSvg iconeDansTexte"))}Ouvrir un fichier</button><input type="file" id="planImporter" accept=".json" class="hidden"></div></div></div>`;
    // les sorties : imprimer, image, étiquettes, fichier du plan (l'enregistrer, en ouvrir un)
    $("#plImp", zone).onclick = () => this.imprimer();
    $("#planImagePng", zone).onclick = () => this.png();
    $("#planEtiquettes", zone).onclick = () => this.etiquettes();
    $("#planExporter", zone).onclick = () => {
      const plan = this.courant(),
        adresse = URL.createObjectURL(
          new Blob([JSON.stringify({ maClassePlan: 1, plan }, null, 2)], { type: "application/json" })
        ),
        lien = el("a", { href: adresse, download: `Plan de classe - ${plan.nom}.json` });
      document.body.append(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(adresse), 4000);
    };
    $("#plImpF", zone).onclick = () => $("#planImporter", zone).click();
    $("#planImporter", zone).onchange = async evenement => {
      const fichier = evenement.target.files[0];
      if (!fichier) return;
      try {
        const planLu = this.planDuFichier(await fichier.text());
        const donnees = structuredClone(this.data());
        donnees.plans.push(planLu);
        donnees.courant = planLu.id;
        this.sauver(donnees);
        this.rendreTout();
        toast(`Plan « ${esc(planLu.nom)} » ouvert.`);
      } catch {
        toast("Ce fichier n'est pas un plan de classe.", "warn");
      }
    };
    this.rendreTout();
  },
  /** Redessine la barre, le plan et le formulaire. */
  rendreTout() {
    if (!this.zone?.isConnected) return;
    this.formulaire();
    this.barre();
    this.dessin();
  },
  /** Dessine la barre d'outils du plan. */
  barre() {
    const barre = $("#planBarre", this.zone),
      plan = this.courant(),
      meuble = plan?.meubles.find(candidat => candidat.id === this.meubleChoisi);
    barre.innerHTML = html`<div class="ppSeg"><button class="${this.mode === "eleves" ? "on" : ""}" \
data-mode-plan="eleves">${html.brut(svg("personne", "iconeSvg iconeDansTexte"))}Placer les élèves</button><button class="${this.mode === "meubles" ? "on" : ""}" \
data-mode-plan="meubles">${html.brut(svg("main", "iconeSvg iconeDansTexte"))}Déplacer les meubles</button></div>
      ${this.outilsDuModeHtml(meuble)}
      <span style="flex:1"></span><span class="small">${this.compteDesPlacesHtml(plan)}</span>`;
    barre.querySelectorAll("[data-mode-plan]").forEach(
      element =>
        (element.onclick = () => {
          this.mode = element.dataset.modePlan;
          if (this.mode === "eleves") this.meubleChoisi = null;
          this.barre();
          this.dessin();
        })
    );
    barre.querySelectorAll("[data-a]").forEach(element => (element.onclick = () => this.action(element.dataset.a)));
  },
  /* au milieu de la barre : les gestes du meuble choisi, ou une aide selon le mode */
  outilsDuModeHtml(meuble) {
    if (this.mode !== "meubles")
      return html`<span class="small">Tirez un prénom (à gauche ou dans le plan) vers une place ; sur une place occupée, les deux élèves s'échangent.</span>`;
    if (!meuble)
      return html`<span class="small">Cliquez sur un meuble pour le choisir, tirez-le pour le déplacer.</span>`;
    const renommer =
      !PL_MEUBLES[meuble.type].places.length && html`<button class="btn mini" data-a="nom">Renommer</button>`;
    const tourner = html.brut(svg("actualiser"));
    return html`<b>${meuble.label || PL_MEUBLES[meuble.type].nom}</b><button class="btn mini" data-a="rot" title="Tourner d'un quart de tour (touche R)">${tourner} Tourner</button>\
<button class="btn mini" data-a="rot45">${tourner} 45°</button><button class="btn mini" data-a="dup">Dupliquer</button>${renommer}<button class="btn mini" \
data-a="sup">${html.brut(svg("fermer"))} Supprimer</button>`;
  },
  /* à droite de la barre : combien d'élèves sont placés et combien de places restent libres */
  compteDesPlacesHtml(plan) {
    if (!plan) return "";
    const places = this.places(plan).filter(place => place.nom).length;
    const libres = this.placesLibres(plan);
    return `${places} élève${places > 1 ? "s" : ""} placés · ${libres} place${libres > 1 ? "s" : ""} libre${libres > 1 ? "s" : ""}`;
  },
  /** Réagit à une commande de la barre (renommer, copier, supprimer…). */
  async action(commande) {
    const plan = this.courant(),
      meuble = plan?.meubles.find(candidat => candidat.id === this.meubleChoisi);
    if (!meuble) return;
    if (commande === "nom") {
      const nom = await Dialogue.saisir({
        titre: "Nom du meuble",
        valeur: meuble.label || PL_MEUBLES[meuble.type].nom,
      });
      if (nom === null) return;
      return this.modifier(brouillon => {
        brouillon.meubles.find(existant => existant.id === meuble.id).label = nom.trim();
      });
    }
    this.modifier(brouillon => {
      const k = brouillon.meubles.findIndex(existant => existant.id === meuble.id),
        x = brouillon.meubles[k];
      if (commande === "rot") x.rotation = (x.rotation + 90) % 360;
      if (commande === "rot45") x.rotation = (x.rotation + 45) % 360;
      if (commande === "dup") {
        const copie = { ...structuredClone(x), id: this.id(), x: x.x + 40, y: x.y + 40 };
        copie.places = copie.places.map(() => null);
        brouillon.meubles.push(copie);
        this.meubleChoisi = copie.id;
      }
      if (commande === "sup") {
        brouillon.meubles.splice(k, 1);
        this.meubleChoisi = null;
      }
    });
  },
  /* retirer une règle, gauchers, écriture, élèves à placer (glisser) */
  brancherListes(formulaire) {
    formulaire.querySelectorAll("[data-supprimer-regle]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.modifier(brouillon => {
            brouillon.regles.splice(+bouton.dataset.supprimerRegle, 1);
          }))
    );
    formulaire.querySelectorAll("[data-gaucher]").forEach(
      bouton =>
        (bouton.onchange = () =>
          this.modifier(brouillon => {
            const n = bouton.dataset.gaucher;
            brouillon.gauchers = bouton.checked
              ? [...new Set([...(brouillon.gauchers || []), n])]
              : (brouillon.gauchers || []).filter(eleve => eleve !== n);
          }))
    );
    formulaire.querySelectorAll("[data-k]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.modifier(brouillon => {
            brouillon[bouton.dataset.k] = bouton.dataset.v;
          }))
    );
    formulaire
      .querySelectorAll(".plChip")
      .forEach(puce =>
        puce.addEventListener("pointerdown", evenement => this.tirerEleve(evenement, puce.dataset.elevePlan, null))
      );
  },
  /** Dessine le plan et branche les gestes sur les meubles et les places. */
  dessin() {
    const zone = $("#plZone", this.zone),
      plan = this.courant();
    if (!zone || !plan) return;
    // dessiner le plan ; les gestes dépendent ensuite du mode : « meubles » (déplacer les meubles) ou « eleves » (déplacer les élèves)
    zone.innerHTML = html.brut(this.svgHtml(plan, { ecran: true }));
    zone.classList.toggle("meubles", this.mode === "meubles");
    const elementSvg = $("svg", zone);
    // mode meubles : saisir un meuble pour le tirer
    elementSvg.querySelectorAll(".plM").forEach(groupe =>
      groupe.addEventListener("pointerdown", evenement => {
        if (this.mode === "meubles") this.tirerMeuble(evenement, groupe.dataset.meuble, elementSvg);
      })
    );
    // mode élèves : saisir une place occupée pour déplacer l'élève (une place vide ne se saisit pas)
    elementSvg.querySelectorAll(".planPlace").forEach(groupe =>
      groupe.addEventListener("pointerdown", evenement => {
        if (this.mode !== "eleves") return;
        const meuble = plan.meubles.find(meuble => meuble.id === groupe.dataset.meuble),
          n = meuble?.places[+groupe.dataset.placePlan];
        if (n) this.tirerEleve(evenement, n, { meuble: meuble.id, i: +groupe.dataset.placePlan });
      })
    );
    // raccourcis clavier, posés une seule fois ; l'écoute passe avant celle des raccourcis généraux (R ouvre les Rituels)
    if (!this._clav) {
      this._clav = true;
      document.addEventListener("keydown", evenement => this.touche(evenement), true);
    }
  },
  /** R tourne le meuble choisi, Suppr le retire (outil Plan, mode meubles, hors champ de saisie et sans Ctrl, Alt ni
   *  Méta) ; la touche prise n'arrive pas aux raccourcis généraux. @param {KeyboardEvent} evenement */
  touche(evenement) {
    const avecModificateur = evenement.ctrlKey || evenement.metaKey || evenement.altKey;
    const commande = new Map([
      ["r", "rot"],
      ["delete", "sup"],
    ]).get(evenement.key.toLowerCase());
    if (!commande || avecModificateur || vue !== "prep" || Preparer.outil !== "plan") return;
    if (
      this.mode !== "meubles" ||
      !this.meubleChoisi ||
      /** @type {Element} */ (evenement.target).matches("input,textarea,select")
    )
      return;
    evenement.preventDefault();
    evenement.stopPropagation();
    this.action(commande);
  },
  /** Convertit un point de l'écran en point du dessin. */
  pointDuSvg(elementSvg, evenement) {
    const matrice = elementSvg.getScreenCTM().inverse(),
      point = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(matrice);
    return { x: point.x, y: point.y };
  },
  /** Déplace un meuble à la souris. */
  tirerMeuble(evenement, id, elementSvg) {
    evenement.preventDefault();
    this.meubleChoisi = id;
    const plan = this.courant(),
      meuble = plan.meubles.find(meuble => meuble.id === id),
      depart = this.pointDuSvg(elementSvg, evenement),
      departX = meuble.x,
      departY = meuble.y,
      groupe = elementSvg.querySelector(`.plM[data-meuble="${id}"]`);
    elementSvg.querySelectorAll(".plM.elementChoisi").forEach(element => element.classList.remove("elementChoisi"));
    groupe.classList.add("elementChoisi");
    let nouveauX = departX,
      nouveauY = departY,
      bouge = false;
    /** Suit le déplacement du meuble. */
    const deplacer = e => {
      const point = this.pointDuSvg(elementSvg, e);
      nouveauX = Math.round((departX + point.x - depart.x) / 5) * 5;
      nouveauY = Math.round((departY + point.y - depart.y) / 5) * 5;
      nouveauX = Math.max(0, Math.min(plan.salle.largeur, nouveauX));
      nouveauY = Math.max(0, Math.min(plan.salle.profondeur, nouveauY));
      bouge = true;
      groupe.setAttribute("transform", `translate(${nouveauX} ${nouveauY}) rotate(${meuble.rotation})`);
    };
    /** Pose le meuble quand on lâche. */
    const lacher = () => {
      removeEventListener("pointermove", deplacer);
      removeEventListener("pointerup", lacher);
      if (bouge)
        this.modifier(brouillon => {
          const x = brouillon.meubles.find(existant => existant.id === id);
          x.x = nouveauX;
          x.y = nouveauY;
        });
      else this.barre();
    };
    addEventListener("pointermove", deplacer);
    addEventListener("pointerup", lacher);
  },
  /* glisser un prénom : depuis la liste (de = null) ou depuis une place */
  tirerEleve(evenement, nom, origine) {
    evenement.preventDefault();
    const fant = el("div", { class: "plFant" }, esc(nom));
    document.body.append(fant);
    const position = e => {
      fant.style.left = e.clientX + "px";
      fant.style.top = e.clientY + "px";
    };
    position(evenement);
    const deplacer = e => position(e);
    /** Pose l'élève quand on lâche. */
    const lacher = e => {
      removeEventListener("pointermove", deplacer);
      removeEventListener("pointerup", lacher);
      fant.remove();
      const cible = document.elementFromPoint(e.clientX, e.clientY),
        seat = cible?.closest?.(".planPlace"),
        liste = cible?.closest?.("#planElevesNonPlaces");
      if (seat) {
        const mid = seat.dataset.meuble,
          i = +seat.dataset.placePlan;
        if (origine && origine.meuble === mid && origine.i === i) return;
        this.modifier(brouillon => {
          const meuble = brouillon.meubles.find(meuble => meuble.id === mid),
            ancien = meuble.places[i];
          meuble.places[i] = nom;
          if (origine) {
            brouillon.meubles.find(meuble => meuble.id === origine.meuble).places[origine.i] = ancien || null;
          }
        });
      } else if (liste && origine)
        this.modifier(brouillon => {
          brouillon.meubles.find(meuble => meuble.id === origine.meuble).places[origine.i] = null;
        });
    };
    addEventListener("pointermove", deplacer);
    addEventListener("pointerup", lacher);
  },
};
Preparer.declarerOutil("plan", {
  rang: 80,
  nom: "Plan de classe",
  icone: "planClasse",
  aide: "La salle à l'échelle : meubles, élèves, règles de placement. Tout est enregistré automatiquement.",
  rendre: zone => Plan.rendre(zone),
});

export { PL_MEUBLES, PL_ZONES, PL_REGLES, Plan };

/* PRÉPARER › PLAN DE CLASSE
   Salle à l'échelle (cm), meubles à glisser et tourner, élèves à glisser,
   placement automatique avec des règles, plusieurs plans, enregistrement
   automatique (preparer/plans-de-classe.json), impression, image, étiquettes.
   Couche : fonctions (preparer/) ; outil de Préparer (Preparer.declarerOutil) ; emploie les élèves (eleves()).
   Données : propriétaire de preparer/plans-de-classe.json (Store « plans », declarerDonnee).
   Accroches : aucune. */
import { $, el, esc } from "../coeur/page.js";
import { dateTexte, maintenant } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { ConversionNoms } from "../coeur/conversion-noms.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { Dialogue } from "../coeur/dialogues.js";
import { vue } from "../coeur/vues.js";
import { BarreSortie } from "../documents/barre-sortie.js";
import { A4 } from "../documents/fiche-a4.js";
import { eleves } from "../eleves/eleves-et-appel.js";
import { Preparer } from "./preparer.js";

declarerDonnee("plans", "preparer/plans-de-classe.json", { plans: [], courant: null, voisins: {} });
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
const PL_ZONES = {
  devant: "Devant (près du tableau)",
  fond: "Au fond",
  fenetre: "Côté fenêtre",
  porte: "Près de la porte",
  bureau: "Près du bureau",
};
const PL_REGLES = {
  separer: "Séparer",
  ensemble: "Ensemble (tutorat)",
  seul: "Seul à sa table",
  zone: "Zone",
  fixe: "Place fixe (sa place actuelle)",
};
/** Préparer › Plan de classe : les tables, les élèves et leurs places. */
const Plan = {
  mode: "eleves",
  meubleChoisi: null,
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
    else if (type === "evaluation") grille("simple", n, 90, 85, 190);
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
  svg(plan, { ecran = false } = {}) {
    // le dessin du plan : une feuille SVG, la salle vue du dessus (avec 20 de marge autour)
    const salle = plan.salle,
      dessin = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 ${salle.largeur + 40} ${salle.profondeur + 40}" class="plSvg" font-family="${plan.police === "cursive" ? "Marelle" : "Glacis Lecture"}">`,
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
      if (gabarit.rond)
        dessin.push(`<circle r="${gabarit.w / 2}" fill="#f3e3c4" stroke="#8a6a3e" stroke-width="2.5"/>`);
      else
        dessin.push(
          `<rect x="${-gabarit.w / 2}" y="${-gabarit.h / 2}" width="${gabarit.w}" height="${gabarit.h}" rx="${gabarit.tapis ? 18 : 4}" fill="${gabarit.fond || "#f3e3c4"}" stroke="${gabarit.tapis ? "#d9b85a" : gabarit.fond ? "#7d8793" : "#8a6a3e"}" stroke-width="${gabarit.tapis ? 3 : 2.5}"${gabarit.tapis ? ' stroke-dasharray="10 7"' : ""}/>`
        );
      // un meuble sans place (tableau, porte…) affiche son nom, écrit droit malgré la rotation du meuble
      if (!gabarit.places.length) {
        const lab = meuble.label || gabarit.nom,
          taillePolice = meuble.type === "tableau" || meuble.type === "porte" || meuble.type === "fenetre" ? 11 : 17;
        dessin.push(
          `<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" font-size="${taillePolice}" fill="${gabarit.txt || "#3a4552"}" font-weight="700">${esc(lab)}</text>`
        );
      }
      // chaque place d'élève : son nom (réduit s'il est long) ; les places vides ne se voient qu'à l'écran
      gabarit.places.forEach(([placeX, placeY], i) => {
        const nom = meuble.places[i],
          taillePolice = nom ? Math.min(15, 108 / Math.max(4, nom.length)) : 11,
          gaucher = (plan.gauchers || []).includes(nom);
        if (ecran || nom)
          dessin.push(
            `<g class="planPlace" data-meuble="${meuble.id}" data-place-plan="${i}" transform="translate(${placeX} ${placeY})"><rect x="-30" y="-21" width="60" height="42" rx="6" fill="${nom ? "#fff" : "transparent"}" stroke="${nom ? "#b8c2cc" : ecran ? "#c9b48e" : "none"}" stroke-width="1.5"${nom ? "" : ' stroke-dasharray="4 3"'}/>` +
              (nom
                ? `<text transform="rotate(${-meuble.rotation})" text-anchor="middle" dominant-baseline="central" font-size="${taillePolice}" font-weight="700" fill="#1d2733">${esc(nom)}</text>${gaucher && ecran ? `<text transform="rotate(${-meuble.rotation}) translate(-24 -13)" font-size="9" fill="#8e44ad">G</text>` : ""}`
                : "") +
              `</g>`
          );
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
    zone.innerHTML = `<div class="grillePlan"><div class="card planFormulaire" id="plForm"></div><div class="card planApercu"><div class="plBar" id="planBarre"></div><div class="plZone" id="plZone"></div>
      <div class="plBas">${BarreSortie.imprimer("plImp", "Imprimer le plan", "Plan de classe", { prim: false })}<button class="btn" id="planImagePng">${svg("exporter", "iconeSvg iconeDansTexte")}Image (PNG)</button><button class="btn" id="planEtiquettes">${svg("etiquette", "iconeSvg iconeDansTexte")}Étiquettes prénoms</button>
        <span style="flex:1"></span><button class="btn mini" id="planExporter" title="Fichier de ce plan, à rouvrir sur un autre ordinateur">${svg("exporter", "iconeSvg iconeDansTexte")}Fichier du plan</button><button class="btn mini" id="plImpF">${svg("importer", "iconeSvg iconeDansTexte")}Ouvrir un fichier</button><input type="file" id="planImporter" accept=".json" class="hidden"></div></div></div>`;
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
    barre.innerHTML = `<div class="ppSeg"><button class="${this.mode === "eleves" ? "on" : ""}" data-mode-plan="eleves">${svg("personne", "iconeSvg iconeDansTexte")}Placer les élèves</button><button class="${this.mode === "meubles" ? "on" : ""}" data-mode-plan="meubles">${svg("main", "iconeSvg iconeDansTexte")}Déplacer les meubles</button></div>
      ${
        this.mode === "meubles"
          ? meuble
            ? `<b>${esc(meuble.label || PL_MEUBLES[meuble.type].nom)}</b><button class="btn mini" data-a="rot" title="Tourner d'un quart de tour (touche R)">${svg("actualiser")} Tourner</button><button class="btn mini" data-a="rot45">${svg("actualiser")} 45°</button><button class="btn mini" data-a="dup">Dupliquer</button>${PL_MEUBLES[meuble.type].places.length ? "" : `<button class="btn mini" data-a="nom">Renommer</button>`}<button class="btn mini" data-a="sup">${svg("fermer")} Supprimer</button>`
            : `<span class="small">Cliquez sur un meuble pour le choisir, tirez-le pour le déplacer.</span>`
          : `<span class="small">Tirez un prénom (à gauche ou dans le plan) vers une place ; sur une place occupée, les deux élèves s'échangent.</span>`
      }
      <span style="flex:1"></span><span class="small">${plan ? `${this.places(plan).filter(place => place.nom).length} élève${this.places(plan).filter(place => place.nom).length > 1 ? "s" : ""} placés · ${this.placesLibres(plan)} place${this.placesLibres(plan) > 1 ? "s" : ""} libre${this.placesLibres(plan) > 1 ? "s" : ""}` : ""}</span>`;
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
  /** Dessine le formulaire de réglages du plan. */
  formulaire() {
    const formulaire = $("#plForm", this.zone),
      donnees = this.data(),
      plan = this.courant();
    if (!plan) return;
    const sansPlace = this.nonPlaces(plan),
      listeEleves = eleves();
    formulaire.innerHTML = this.htmlFormulaire(donnees, plan, sansPlace, listeEleves);
    this.brancherPlans(formulaire, plan);
    this.brancherSalle(formulaire, plan);
    this.brancherRegles(formulaire, plan);
    this.brancherListes(formulaire);
  },
  /* le formulaire : le plan, la salle, les élèves, les règles, les gauchers, l'écriture */
  htmlFormulaire(donnees, plan, sansPlace, listeEleves) {
    return `<div class="editeurLigne"><select id="planChoisir" aria-label="Plan de classe" style="flex:1">${donnees.plans.map(autrePlan => `<option value="${autrePlan.id}"${autrePlan.id === plan.id ? " selected" : ""}>${esc(autrePlan.nom)}</option>`).join("")}</select>
        <button type="button" class="btnIc" id="planNouveau" title="Nouveau plan" aria-label="Nouveau plan">${svg("ajouter")}</button><button type="button" class="btnIc" id="planDupliquer" title="Dupliquer ce plan" aria-label="Dupliquer ce plan">${svg("dupliquer")}</button><button type="button" class="btnIc" id="planRenommer" title="Renommer" aria-label="Renommer">${svg("crayonEdit")}</button><button type="button" class="btnIc danger" id="planSupprimer" title="Supprimer ce plan" aria-label="Supprimer ce plan">${svg("corbeille")}</button></div>
      <p class="small plAuto">Enregistré automatiquement${Store.dir ? " dans Glacis/preparer" : ""}.</p>
      <h3>La salle</h3>
      <div class="editeurLigne"><span>Largeur</span><input aria-label="Largeur" type="number" step="0.1" min="3" max="20" id="planLargeur" value="${plan.salle.largeur / 100}" style="width:5rem"> m <span style="width:.5rem"></span><span>Profondeur</span><input type="number" aria-label="Profondeur" step="0.1" min="3" max="20" id="planProfondeur" value="${plan.salle.profondeur / 100}" style="width:5rem"> m</div>
      <div class="editeurLigne"><span>Disposition</span><select aria-label="Disposition" id="planDisposition"><option value="">Choisir un modèle…</option><option value="doubles">Rangées de tables doubles</option><option value="simples">Tables simples</option><option value="ilots">Îlots de 4</option><option value="u">En U</option><option value="evaluation">Évaluation (tables écartées)</option><option value="ateliers">Ateliers</option></select></div>
      <div class="plAdd">${Object.entries(PL_MEUBLES)
        .map(([cle, type]) => `<button class="btn mini" data-add="${cle}">+ ${type.nom}</button>`)
        .join("")}</div>
      <h3>Les élèves <span class="small">(${listeEleves.length})</span></h3>
      ${listeEleves.length ? "" : `<p class="small">Aucun élève : ajoutez-les dans Réglages › Élèves de la classe.</p>`}
      <div class="planListeEleves" id="planElevesNonPlaces">${sansPlace.map(eleve => `<span class="plChip${(plan.gauchers || []).includes(eleve) ? " g" : ""}" data-eleve-plan="${esc(eleve)}">${esc(eleve)}</span>`).join("") || (listeEleves.length ? `<span class="small">Tout le monde est placé.</span>` : "")}</div>
      <div class="editeurLigne"><button class="btn actionPrincipale" id="plAutoB">${svg("eclair", "iconeSvg iconeDansTexte")}Placement automatique</button><button class="btn" id="plVide">Vider les places</button></div>
      <p class="small">Le placement automatique suit les règles ci-dessous et évite de remettre côte à côte des élèves déjà voisins dans les plans précédents.</p>
      <h3>Les règles</h3>
      <div class="planRegles">${(plan.regles || []).map((regle, i) => `<div class="plR${regle.force === "obligatoire" ? " ob" : ""}"><span>${this.texteRegle(regle)}</span><span class="small">${regle.force === "obligatoire" ? "obligatoire" : "souhaitée"}</span><button class="btn mini" data-supprimer-regle="${i}">${svg("fermer")}</button></div>`).join("") || `<p class="small">Aucune règle.</p>`}</div>
      <div class="planRegleAjout"><select id="planRegleType">${Object.entries(PL_REGLES)
        .map(([cle, texte]) => `<option value="${cle}">${texte}</option>`)
        .join("")}</select>
        <select id="planRegleEleveA">${listeEleves.map(eleve => `<option>${esc(eleve)}</option>`).join("")}</select><select id="planRegleEleveB">${listeEleves.map(eleve => `<option>${esc(eleve)}</option>`).join("")}</select>
        <select id="planRegleZone">${Object.entries(PL_ZONES)
          .map(([cle, texte]) => `<option value="${cle}">${texte}</option>`)
          .join("")}</select>
        <select id="planRegleForce"><option value="obligatoire">Obligatoire</option><option value="souhaitee">Souhaitée</option></select><button class="btn" id="plRAdd">Ajouter</button></div>
      <details class="planGauchers"><summary>Gauchers <span class="small">(placés à gauche des tables doubles)</span></summary><div class="planListeEleves">${listeEleves.map(eleve => `<label class="pastilleChoix${(plan.gauchers || []).includes(eleve) ? " on" : ""}"><input type="checkbox" data-gaucher="${esc(eleve)}"${(plan.gauchers || []).includes(eleve) ? " checked" : ""}>${esc(eleve)}</label>`).join("")}</div></details>
      <div class="editeurLigne"><span>Écriture</span>${A4.seg("police", plan.police || "script", [
        ["script", "Script"],
        ["cursive", "Cursive"],
      ])}</div>`;
  },
  /* choisir, créer, dupliquer, renommer, supprimer un plan */
  brancherPlans(formulaire, plan) {
    formulaire.addEventListener("keydown", evenement => evenement.stopPropagation());
    // changer de plan : il devient le plan courant, et on oublie le meuble sélectionné
    $("#planChoisir", formulaire).onchange = evenement => {
      const copieDonnees = structuredClone(this.data());
      copieDonnees.courant = evenement.target.value;
      this.sauver(copieDonnees);
      this.meubleChoisi = null;
      this.rendreTout();
    };
    // nouveau plan : on demande son nom (annuler ne crée rien)
    $("#planNouveau", formulaire).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nouveau plan", valeur: `Plan ${this.data().plans.length + 1}` });
      if (nom === null) return;
      this.nouveau(nom.trim() || "Plan");
      this.rendreTout();
    };
    // dupliquer : copie du plan courant avec un identifiant neuf, qui devient le plan courant
    $("#planDupliquer", formulaire).onclick = () => {
      const copieDonnees = structuredClone(this.data()),
        copie = { ...structuredClone(plan), id: this.id(), nom: plan.nom + " (copie)" };
      copieDonnees.plans.push(copie);
      copieDonnees.courant = copie.id;
      this.sauver(copieDonnees);
      this.rendreTout();
    };
    $("#planRenommer", formulaire).onclick = async () => {
      const nom = await Dialogue.saisir({ titre: "Nom du plan", valeur: plan.nom });
      if (nom === null || !nom.trim()) return;
      this.modifier(brouillon => {
        brouillon.nom = nom.trim();
      });
    };
    // supprimer après confirmation ; le premier plan restant devient le courant
    $("#planSupprimer", formulaire).onclick = async () => {
      if (!(await Dialogue.confirmer(`Supprimer le plan « ${esc(plan.nom)} » ?`, { ok: "Supprimer", danger: true })))
        return;
      const copieDonnees = structuredClone(this.data());
      copieDonnees.plans = copieDonnees.plans.filter(autrePlan => autrePlan.id !== plan.id);
      copieDonnees.courant = copieDonnees.plans[0]?.id || null;
      this.sauver(copieDonnees);
      this.rendreTout();
    };
  },
  /* les dimensions de la salle, un modèle de disposition, ajouter un meuble */
  brancherSalle(formulaire, plan) {
    /** Lit une dimension saisie de la salle, en centimètres. */
    const lire = (champ, defaut) => Math.round(Math.max(3, Math.min(20, +$(champ, formulaire).value || defaut)) * 100);
    /** Enregistre les dimensions saisies de la salle. */
    const dim = () =>
      this.modifier(brouillon => {
        brouillon.salle.largeur = lire("#planLargeur", 9);
        brouillon.salle.profondeur = lire("#planProfondeur", 7);
      });
    for (const champ of ["#planLargeur", "#planProfondeur"]) $(champ, formulaire).onchange = dim;
    $("#planDisposition", formulaire).onchange = async evenement => {
      const valeur = evenement.target.value;
      if (!valeur) return;
      if (
        plan.meubles.length > 4 &&
        !(await Dialogue.confirmer("Remplacer la disposition actuelle (les élèves seront à replacer) ?", {
          ok: "Remplacer",
        }))
      ) {
        evenement.target.value = "";
        return;
      }
      this.modifier(brouillon => {
        brouillon.meubles = this.modele(valeur, brouillon.salle, eleves().length || 22);
      });
    };
    formulaire.querySelectorAll("[data-add]").forEach(
      bouton =>
        (bouton.onclick = () =>
          this.modifier(brouillon => {
            const gabarit = PL_MEUBLES[bouton.dataset.add],
              meuble = {
                id: this.id(),
                type: bouton.dataset.add,
                x: Math.round(brouillon.salle.largeur / 2),
                y: Math.round(brouillon.salle.profondeur / 2),
                rotation: 0,
                places: Array(gabarit.places.length).fill(null),
              };
            brouillon.meubles.push(meuble);
            this.meubleChoisi = meuble.id;
            this.mode = "meubles";
          }))
    );
  },
  /* placement automatique, vider les places, ajouter une règle */
  brancherRegles(formulaire, plan) {
    $("#plAutoB", formulaire).onclick = () => this.auto();
    $("#plVide", formulaire).onclick = () =>
      this.modifier(brouillon =>
        brouillon.meubles.forEach(meuble => {
          meuble.places = meuble.places.map(() => null);
        })
      );
    /** Lit le type de règle choisi. */
    const typeR = () => {
      const type = $("#planRegleType", formulaire).value;
      $("#planRegleEleveB", formulaire).classList.toggle("hidden", !["separer", "ensemble"].includes(type));
      $("#planRegleZone", formulaire).classList.toggle("hidden", type !== "zone");
    };
    $("#planRegleType", formulaire).onchange = typeR;
    typeR();
    $("#plRAdd", formulaire).onclick = () => {
      const regle = {
        type: $("#planRegleType", formulaire).value,
        eleve: $("#planRegleEleveA", formulaire).value,
        force: $("#planRegleForce", formulaire).value,
      };
      if (!regle.eleve) return;
      if (["separer", "ensemble"].includes(regle.type)) {
        regle.autreEleve = $("#planRegleEleveB", formulaire).value;
        if (regle.autreEleve === regle.eleve) return toast("Choisissez deux élèves différents.", "warn");
      }
      if (regle.type === "zone") regle.zone = $("#planRegleZone", formulaire).value;
      if (regle.type === "fixe") {
        const place = this.places(plan).find(place => place.nom === regle.eleve);
        if (!place) return toast(`Placez d'abord ${esc(regle.eleve)} à sa place, puis ajoutez la règle.`, "warn");
        regle.meuble = place.meuble.id;
        regle.rang = place.i;
      }
      this.modifier(brouillon => {
        brouillon.regles = [...(brouillon.regles || []), regle];
      });
    };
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
  /** Écrit une règle en une phrase. */
  texteRegle(regle) {
    return regle.type === "separer"
      ? `Séparer <b>${esc(regle.eleve)}</b> et <b>${esc(regle.autreEleve)}</b>`
      : regle.type === "ensemble"
        ? `<b>${esc(regle.eleve)}</b> avec <b>${esc(regle.autreEleve)}</b>`
        : regle.type === "seul"
          ? `<b>${esc(regle.eleve)}</b> seul à sa table`
          : regle.type === "zone"
            ? `<b>${esc(regle.eleve)}</b> : ${PL_ZONES[regle.zone].toLowerCase()}`
            : `<b>${esc(regle.eleve)}</b> garde sa place`;
  },
  /** Dessine le plan et branche les gestes sur les meubles et les places. */
  dessin() {
    const zone = $("#plZone", this.zone),
      plan = this.courant();
    if (!zone || !plan) return;
    // dessiner le plan ; les gestes dépendent ensuite du mode : « meubles » (déplacer les meubles) ou « eleves » (déplacer les élèves)
    zone.innerHTML = this.svg(plan, { ecran: true });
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
    // raccourcis clavier, posés une seule fois : R tourne le meuble choisi, Suppr le retire (outil Plan, mode meubles, hors champ de saisie)
    if (!this._clav) {
      this._clav = true;
      document.addEventListener("keydown", evenement => {
        if (
          vue !== "prep" ||
          Preparer.outil !== "plan" ||
          this.mode !== "meubles" ||
          !this.meubleChoisi ||
          evenement.target.matches("input,textarea,select")
        )
          return;
        if (evenement.key === "r" || evenement.key === "R") {
          evenement.preventDefault();
          this.action("rot");
        }
        if (evenement.key === "Delete") {
          evenement.preventDefault();
          this.action("sup");
        }
      });
    }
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
  /* ----- placement automatique ----- */
  zoneRang(plan, places) {
    const el_ = type => plan.meubles.find(meuble => meuble.type === type),
      out = {};
    /** Classe les places selon une mesure (0 pour la première, 1 pour la dernière). */
    const rang = mesure => {
      const tri = [...places].sort((premier, second) => mesure(premier) - mesure(second)),
        classement = new Map();
      tri.forEach((place, rang) => classement.set(place, rang / Math.max(1, tri.length - 1)));
      return classement;
    };
    const dist = type => {
      const meuble = el_(type);
      return meuble ? place => Math.hypot(place.x - meuble.x, place.y - meuble.y) : null;
    };
    const distTableau = dist("tableau") || (place => place.y);
    out.devant = rang(distTableau);
    out.fond = new Map([...rang(distTableau)].map(([place, valeur]) => [place, 1 - valeur]));
    for (const zone of ["fenetre", "porte", "bureau"]) {
      const mesureZone = dist(zone);
      out[zone] = mesureZone ? rang(mesureZone) : null;
    }
    return out;
  },
  /** Note le plan : plus le coût est bas, mieux les règles sont respectées. */
  cout(plan, places, aff, rangs, histo) {
    let colonne = 0;
    const emplacements = new Map();
    aff.forEach((eleve, rang) => {
      if (eleve) emplacements.set(eleve, places[rang]);
    });
    const viol = [];
    /** Ajoute le coût d'une règle non respectée. */
    const noter = (regle, respecte) => {
      if (!respecte) {
        colonne += regle.force === "obligatoire" ? 1000 : 25;
        viol.push(regle);
      }
    };
    for (const regle of plan.regles || []) {
      const premier = emplacements.get(regle.eleve),
        second = regle.autreEleve && emplacements.get(regle.autreEleve);
      if (!premier) continue;
      if (regle.type === "separer" && second) noter(regle, !this.voisins(premier, second));
      if (regle.type === "ensemble" && second) noter(regle, premier.meuble === second.meuble);
      if (regle.type === "seul")
        noter(
          regle,
          !places.some((place, rang) => aff[rang] && aff[rang] !== regle.eleve && this.voisins(place, premier))
        );
      if (regle.type === "zone") {
        const zoneRang = rangs[regle.zone];
        if (zoneRang) noter(regle, zoneRang.get(premier) <= 0.34);
      }
      if (regle.type === "fixe") noter(regle, premier.meuble.id === regle.meuble && premier.i === regle.rang);
    }
    for (let i = 0; i < places.length; i++)
      for (let j = i + 1; j < places.length; j++) {
        if (!aff[i] || !aff[j] || places[i].meuble !== places[j].meuble) continue;
        colonne += 6 * (histo[[aff[i], aff[j]].sort().join("|")] || 0);
        const gauchers = plan.gauchers || [];
        if (PL_MEUBLES[places[i].meuble.type].places.length === 2) {
          const [gauche, droite] = places[i].i === 0 ? [i, j] : [j, i];
          if (gauchers.includes(aff[droite]) && !gauchers.includes(aff[gauche])) colonne += 8;
        }
      }
    return { total: colonne, viol };
  },
  /** Place les élèves automatiquement selon les règles. */
  auto() {
    const plan = structuredClone(this.courant()),
      listeEleves = eleves();
    if (!plan) return;
    const places = this.places(plan);
    if (places.length < listeEleves.length)
      toast(
        `Il manque ${listeEleves.length - places.length} place${listeEleves.length - places.length > 1 ? "s" : ""} : ajoutez des tables.`,
        "warn"
      );
    /* mémoire des voisins : le plan actuel compte comme « déjà vu » */
    const donnees = structuredClone(this.data());
    donnees.voisins ||= {};
    const deja = places.filter(place => place.nom);
    for (let i = 0; i < deja.length; i++)
      for (let j = i + 1; j < deja.length; j++)
        if (deja[i].meuble === deja[j].meuble) {
          const k = [deja[i].nom, deja[j].nom].sort().join("|");
          donnees.voisins[k] = (donnees.voisins[k] || 0) + 1;
        }
    const rangs = this.zoneRang(plan, places),
      fixes = new Map(
        (plan.regles || [])
          .filter(regle => regle.type === "fixe")
          .map(regle => [
            regle.eleve,
            places.findIndex(place => place.meuble.id === regle.meuble && place.i === regle.rang),
          ])
      );
    // les places que les règles « fixe » ne retiennent pas : celles où l'on peut déplacer un élève
    const mobiles = places
      .map((_, numeroPlace) => numeroPlace)
      .filter(numeroPlace => ![...fixes.values()].includes(numeroPlace));
    let best = null;
    for (let essai = 0; essai < 4; essai++) {
      const aff = Array(places.length).fill(null),
        libres = A4.melanger(mobiles);
      fixes.forEach((numeroPlace, eleve) => {
        if (numeroPlace >= 0 && listeEleves.includes(eleve)) aff[numeroPlace] = eleve;
      });
      A4.melanger(listeEleves.filter(eleve => !fixes.has(eleve) || fixes.get(eleve) < 0)).forEach(
        (eleve, numeroPlace) => {
          if (numeroPlace < libres.length) aff[libres[numeroPlace]] = eleve;
        }
      );
      let coutCourant = this.cout(plan, places, aff, rangs, donnees.voisins).total,
        temperature = 30;
      for (let essai = 0; essai < 6000; essai++) {
        const premier = mobiles[A4.hasard(mobiles.length)],
          second = mobiles[A4.hasard(mobiles.length)];
        if (premier === second || (!aff[premier] && !aff[second])) continue;
        [aff[premier], aff[second]] = [aff[second], aff[premier]];
        const n = this.cout(plan, places, aff, rangs, donnees.voisins).total;
        if (n <= coutCourant || Math.random() < Math.exp((coutCourant - n) / temperature)) coutCourant = n;
        else [aff[premier], aff[second]] = [aff[second], aff[premier]];
        temperature = Math.max(0.5, temperature * 0.999);
      }
      const resultat = this.cout(plan, places, aff, rangs, donnees.voisins);
      if (!best || resultat.total < best.total) best = { ...resultat, aff: [...aff] };
    }
    const planDonnees = donnees.plans.find(autrePlan => autrePlan.id === plan.id);
    planDonnees.meubles.forEach(meuble => (meuble.places = meuble.places.map(() => null)));
    places.forEach((place, numeroPlace) => {
      planDonnees.meubles.find(meuble => meuble.id === place.meuble.id).places[place.i] = best.aff[numeroPlace];
    });
    planDonnees.maj = new Date().toISOString();
    this.sauver(donnees);
    this.rendreTout();
    const obligatoires = best.viol.filter(regle => regle.force === "obligatoire");
    if (obligatoires.length)
      toast(
        `Règles impossibles à respecter toutes ensemble : ${obligatoires.map(regle => this.texteRegle(regle).replace(/<[^>]+>/g, "")).join(" ; ")}.`,
        "warn",
        12000
      );
    else
      toast(
        `Plan fait${best.viol.length ? ` (${best.viol.length} souhait${best.viol.length > 1 ? "s" : ""} non respecté${best.viol.length > 1 ? "s" : ""})` : ""}. Relancez pour une autre proposition.`
      );
  },
  /* ----- sorties ----- */
  imprimer() {
    const plan = this.courant();
    if (!plan) return;
    A4.imprimer(
      `Plan de classe - ${plan.nom}`,
      [
        A4.page(
          `<div class="ficheA4EnTete"><h1>${esc(plan.nom)}<small>Plan de classe</small></h1><div class="ficheA4PrenomDate">${esc(dateTexte(maintenant()))}</div></div><div class="planImpression">${this.svg(plan)}</div>`,
          "paysage"
        ),
      ],
      {
        orient: "paysage",
        css: `.planImpression{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.planImpression svg{max-width:100%;max-height:100%;width:100%;height:100%}`,
      }
    );
  },
  /** Exporte le plan en image PNG. */
  png() {
    const plan = this.courant();
    if (!plan) return;
    // une image SVG n'a pas accès aux polices de la page : on y recopie les règles @font-face de Glacis Lecture et Marelle
    const font = [...document.styleSheets]
      .flatMap(feuille => {
        try {
          return [...feuille.cssRules];
        } catch {
          return [];
        }
      })
      .filter(regleCss => regleCss.type === CSSRule.FONT_FACE_RULE && /Glacis Lecture|Marelle/.test(regleCss.cssText))
      .map(regleCss => regleCss.cssText)
      .join("");
    // taille de l'image : le plan agrandi 2,2 fois
    const largeurSvg = plan.salle.largeur + 40,
      hauteurSvg = plan.salle.profondeur + 40,
      k = 2.2,
      texteSvg = this.svg(plan)
        .replace('class="plSvg"', `width="${largeurSvg * k}" height="${hauteurSvg * k}"`)
        .replace("</svg>", `<style>${font}</style></svg>`);
    // le SVG est chargé comme une image, puis recopié sur un canvas pour devenir un PNG
    const image = new Image(),
      adresse = URL.createObjectURL(new Blob([texteSvg], { type: "image/svg+xml" }));
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = largeurSvg * k;
      canvas.height = hauteurSvg * k;
      const x = canvas.getContext("2d");
      // fond blanc : le dessin du plan est transparent autour de la salle
      x.fillStyle = "#fff";
      x.fillRect(0, 0, canvas.width, canvas.height);
      x.drawImage(image, 0, 0);
      URL.revokeObjectURL(adresse);
      // le PNG est téléchargé par un lien créé puis retiré aussitôt
      canvas.toBlob(blob => {
        const lien = el("a", { href: URL.createObjectURL(blob), download: `Plan de classe - ${plan.nom}.png` });
        document.body.append(lien);
        lien.click();
        lien.remove();
      }, "image/png");
    };
    image.onerror = () => toast("Image impossible à créer.", "warn");
    image.src = adresse;
  },
  /** Prépare les étiquettes de noms à imprimer. */
  etiquettes() {
    const plan = this.courant(),
      listeEleves = eleves();
    if (!listeEleves.length) return toast("Aucun élève dans la classe.", "warn");
    const estCursive = plan?.police === "cursive",
      pages = [];
    for (let k = 0; k < listeEleves.length; k += 8) {
      pages.push(
        A4.page(
          `<div class="planEtiquettesGrille">${listeEleves
            .slice(k, k + 8)
            .map(
              eleve =>
                `<div class="planEtiquette"><div class="planEtiquetteMoitie"><span>${esc(eleve)}</span></div><div class="planEtiquetteMoitie"><span>${esc(eleve)}</span></div></div>`
            )
            .join("")}</div>`
        )
      );
    }
    A4.imprimer("Étiquettes prénoms", pages, {
      css: `.pageA4{padding:8mm}.planEtiquettesGrille{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:68mm;gap:0;border-top:.3mm dashed #9aa3ad;border-left:.3mm dashed #9aa3ad}
.planEtiquette{border-right:.3mm dashed #9aa3ad;border-bottom:.3mm dashed #9aa3ad;display:grid;grid-template-rows:1fr 1fr}.planEtiquetteMoitie{display:flex;align-items:center;justify-content:center;font-family:${estCursive ? "Marelle" : "Glacis Lecture"},sans-serif;font-weight:700;font-size:${estCursive ? 34 : 30}pt}
.planEtiquetteMoitie:first-child{transform:rotate(180deg);border-top:.3mm dashed #c3c9cf}.planEtiquetteMoitie:last-child{border-top:.4mm dashed #6b7480}`,
    });
  },
};
Preparer.declarerOutil("plan", {
  rang: 80,
  nom: "Plan de classe",
  icone: "planClasse",
  aide: "La salle à l'échelle : meubles, élèves, règles de placement. Tout est enregistré automatiquement.",
  rendre: zone => Plan.rendre(zone),
});

export { Plan };

/* Géométrie : figures, instruments transparents et tracés guidés en coordonnées du tableau (1 cm = 50 unités).
   Instruments (10 novembre 2026) : toujours saisissables, quel que soit l'outil pris (le crayon peut rester en main) ;
   tout le dessin de l'instrument le déplace, ses ronds de côté le font tourner (plus de prise centrale). Un trait commencé
   hors d'un instrument reste un trait : il longe le bord sans jamais emporter l'instrument ; crayon ou gomme en main, un appui
   sur le bord lui-même (bande de 1,2 mm le long des côtés droits) trace ou gomme au lieu de prendre l'instrument.
   Dock : Crayon (gris crayonné ou couleur, épaisseur : palette au-dessus), Gomme, Règle et Équerre (palette 10, 15 ou 20 cm,
   graduées de 0,5 en 0,5 cm, entiers écrits), Compas (palette : écartement de 1 à 10 cm, par demi-centimètre ; il règle aussi
   le compas sélectionné), Figures, puis le zoom du tableau (− 100 % + ; molette avec Ctrl ; molette ou bouton du milieu pour
   se déplacer quand la vue est agrandie).
   Sélection, sans outil, comme le Tableau blanc et la Numération : clic court = sélectionner (Maj ou Ctrl : ajouter, retirer),
   clic maintenu dans le vide = sélection de zone, clic maintenu sur un objet = le déplacer avec la sélection, Suppr = retirer
   (↶ en haut, Ctrl+Z), Échap = vider la sélection. ↶ ↷ et la corbeille (tout supprimer) sont communs aux tableaux
   (tableaux/historique.js) ; ils se servent de la pile de la Géométrie (annules, retablis).
   Couche : fonctions (tableaux/).
   Données : lit et écrit les figures et réglages de la Géométrie (prefs.tableau.geometrie, par Tableau.regler).
   Accroches : aucune ; s'inscrit auprès de Tableau comme type « geometrie » (Tableau.declarerType).
   Pourquoi ainsi : le dessin des figures (geometrie-dessin.js) et les gestes sur la surface (geometrie-gestes.js) en sont
     sortis : ce module garde l'état, le dock, les instruments, le zoom, les figures aux mesures
     précises et les calculs (bornes, guides, bords des instruments). */
import { Dialogue } from "../coeur/dialogues.js";
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { svg } from "../coeur/icones.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Tableau, ZOOMS_TAB } from "./tableaux.js";

const GEO_TAILLES = [10, 15, 20];
const GEO_COULEURS = ["#1d2733", "#d23b3b", "#2f6fd6", "#2a8f51", "#e0761e", "#7048c2"];
/** Bout de la règle avant le 0 et après la dernière graduation, en unités du tableau (dessin et bornes). */
const GEO_MARGE = 24; // bout de la règle avant le 0 et après la dernière graduation (unités du tableau)
const GEO_BORD = 6; // crayon ou gomme en main : un appui à moins de 6 unités (1,2 mm) d'un bord droit, côté instrument, trace ou gomme
/* le nom d'une palette, pour un lecteur d'écran */
function nomDuMenu(k) {
  if (k === "crayon") return "Couleur et épaisseur du crayon";
  if (k === "compas") return "Écartement du compas";
  return "Longueur de l’instrument";
}
/* les couleurs du crayon, la choisie marquée (si le crayon n'est pas gris) */
const echantillonsDeCouleur = (geo, gris) =>
  GEO_COULEURS.map(
    teinte =>
      `<button type="button" class="echantillonCouleur${!gris && geo.couleur === teinte ? " on" : ""}" ` +
      `data-geo-c="${teinte}" style="--sw:${teinte}" title="Crayon de couleur" aria-label="Couleur ${teinte}"></button>`
  ).join("");
/* les épaisseurs du trait (2 par défaut) */
const optionsDEpaisseur = geo =>
  [1, 2, 4, 6]
    .map(valeur => `<option value="${valeur}"${(geo.epaisseur || 2) === valeur ? " selected" : ""}>${valeur}</option>`)
    .join("");
/* les mesures proposées à l'ouverture du formulaire « figure aux mesures », en cm */
const MESURES_DE_DEPART = [4, 3, 5];
/* les champs de mesure de chaque type de figure (le point n'en a pas) */
const CHAMPS_DES_FIGURES = new Map([
  ["point", []],
  ["cercle", ["Rayon"]],
  ["carre", ["Côté"]],
  ["rectangle", ["Longueur", "Largeur"]],
  ["triangleCotes", ["Côté AB", "Côté AC", "Côté BC"]],
  ["triangle", ["Base", "Hauteur"]],
  ["triangleIso", ["Base", "Hauteur"]],
]);
/* les noms des champs de mesure d'un type de figure */
const champsDeLaFigure = type => CHAMPS_DES_FIGURES.get(type) ?? ["Distance des repères"];
/* pourquoi la figure demandée ne peut pas se dessiner */
const erreurDeFigure = type =>
  type === "triangleCotes"
    ? "Ces trois longueurs ne forment pas un triangle."
    : "Choisissez des mesures de 0,1 à 10 cm (rayon : 5 cm au maximum).";
/* la hauteur du dessin (1 cm = 50 unités) : le côté d'un carré, la largeur d'un rectangle, sinon 0 */
function hauteurDeDepart(type, cote1, cote2) {
  if (type === "carre") return cote1 * 50;
  if (type === "rectangle") return cote2 * 50;
  return 0;
}
/* une longueur écrite en centimètres (« 4,5 cm ») */
const formatCm = n => Number(n.toFixed(2)).toLocaleString("fr-FR") + " cm";
/* trois longueurs forment un triangle si aucune n'atteint la somme des deux autres */
const trianglePossible = (cote1, cote2, cote3) =>
  !(cote1 + cote2 <= cote3 || cote1 + cote3 <= cote2 || cote2 + cote3 <= cote1);
/* les sommets d'un triangle (1 cm = 50 unités) : par ses trois côtés (le troisième sommet par la loi des cosinus),
   rectangle (base, hauteur) ou isocèle (sommet au milieu de la base) ; rien pour une autre figure */
function sommetsDuTriangle(type, cote1, cote2, cote3) {
  if (type === "triangleCotes") {
    const x = (cote1 * cote1 + cote2 * cote2 - cote3 * cote3) / (2 * cote1),
      y = Math.sqrt(Math.max(0, cote2 * cote2 - x * x));
    return [
      [0, 0],
      [cote1 * 50, 0],
      [x * 50, y * 50],
    ];
  }
  if (type === "triangle" || type === "triangleIso")
    return [
      [0, 0],
      [cote1 * 50, 0],
      [type === "triangle" ? 0 : cote1 * 25, cote2 * 50],
    ];
  return null;
}
/* les mesures écrites : le 1er côté (ou le rayon), puis le 2e (« h = » pour l'isocèle), ou les deux autres côtés du
   triangle donné par ses côtés */
function mesuresDesCotes(figure, type, cote1, cote2, cote3) {
  const mesures = [{ x: cote1 * 25, y: -12, texte: type === "cercle" ? "r = " + formatCm(cote1) : formatCm(cote1) }];
  if (type === "rectangle" || type === "triangle" || type === "triangleIso")
    mesures.push({ x: -25, y: cote2 * 25, texte: (type === "triangleIso" ? "h = " : "") + formatCm(cote2) });
  if (type === "triangleCotes")
    mesures.push(
      { x: figure.sommets[2][0] / 2 - 20, y: figure.sommets[2][1] / 2, texte: formatCm(cote2) },
      { x: (cote1 * 50 + figure.sommets[2][0]) / 2 + 20, y: figure.sommets[2][1] / 2, texte: formatCm(cote3) }
    );
  return mesures;
}
/* les points qui comptent pour le cadre d'une figure : le tracé libre, les sommets, ou deux coins (0, 0) et (largeur,
   hauteur) ; un cercle va de −rayon à +rayon (le rayon est la longueur du vecteur (w, h)), une droite de −20 à +21
   fois son vecteur */
function pointsDeLaFigure(figure) {
  if (figure.type === "cercle") {
    const rayon = Math.hypot(figure.w || 0, figure.h || 0);
    return [
      [-rayon, -rayon],
      [rayon, rayon],
    ];
  }
  if (figure.type === "droite") {
    const w = figure.w || 0,
      h = figure.h || 0;
    return [
      [-20 * w, -20 * h],
      [21 * w, 21 * h],
    ];
  }
  if (figure.type === "trace") return figure.points || [];
  return (
    figure.sommets || [
      [0, 0],
      [figure.w || 0, figure.h || 0],
    ]
  );
}
/* les bords d'un instrument, dans son repère (règle : avec ses bouts avant 0 et après la dernière graduation) ; rien
   pour une figure ni pour le compas */
function bordsDeLInstrument(figure) {
  const longueur = figure.longueur || 500,
    marge = GEO_MARGE;
  if (figure.type === "regle")
    return [
      [-marge, 0],
      [longueur + marge, 0],
      [longueur + marge, 65],
      [-marge, 65],
    ];
  if (figure.type === "equerre")
    return [
      [0, 0],
      [longueur, 0],
      [0, (longueur * 2) / 3],
    ];
  return null;
}
/* une ligne : sa longueur, sa direction (de longueur 1) et sa normale */
function reperesDeLaLigne(ligne) {
  const longueurLigne = Math.hypot(ligne.fin.x - ligne.debut.x, ligne.fin.y - ligne.debut.y),
    direction = {
      x: (ligne.fin.x - ligne.debut.x) / longueurLigne,
      y: (ligne.fin.y - ligne.debut.y) / longueurLigne,
    };
  return { longueurLigne, direction, normale: { x: -direction.y, y: direction.x } };
}
/* écart d'angle en degrés, à un demi-tour près (le côté peut être posé dans un sens ou dans l'autre) */
function ecartDAngle(angleCote, angleLigne) {
  let ecartAngle = (((angleCote - angleLigne) * 180) / Math.PI) % 180;
  if (ecartAngle > 90) ecartAngle -= 180;
  if (ecartAngle < -90) ecartAngle += 180;
  return ecartAngle;
}
/** Le tableau Géométrie : figures, instruments, tracés guidés, sélection, zoom, pile ↶ ↷ propre. */
const Geometrie = {
  /** Un autre module remet cet objet dans un état connu (visite guidée, tutoriel, séance reprise…) : il passe par ici au
   *  lieu d'écrire dans l'objet (chacun chez soi). @param {object} etat */
  retablir(etat) {
    Object.assign(this, etat);
  },
  /** Le dessin et les gestes de la Géométrie sont écrits dans geometrie-dessin.js et geometrie-gestes.js : ils ajoutent
   *  leurs membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k))
        throw new Error(`Geometrie.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  outil: "selection",
  selection: null,
  choisies: new Set(),
  menu: null,
  annules: [],
  retablis: [],
  apercu: null,
  apercus: new Map(),
  zone: null,
  vue: { centreX: 500, centreY: 300 },
  formes: {
    selection: "Déplacer",
    point: "Point",
    segment: "Segment",
    droite: "Droite",
    cercle: "Cercle",
    carre: "Carré",
    rectangle: "Rectangle",
    triangle: "Triangle",
    regle: "Règle",
    equerre: "Équerre",
    compas: "Compas",
    rapporteur: "Rapporteur",
    trace: "Dessin",
  },
  instruments: ["regle", "equerre", "compas", "rapporteur"],
  p() {
    return Tableau.prefs().geometrie;
  },
  /** Garde l'état d'avant pour pouvoir annuler. */
  memoriser(avant) {
    if (avant === JSON.stringify(this.p())) return;
    this.annules.push(avant);
    if (this.annules.length > 50) this.annules.shift();
    this.retablis = [];
  },
  /** Modifie la géométrie (fonction donnée) et l'enregistre. */
  changer(modifier) {
    const avant = JSON.stringify(this.p());
    Tableau.regler(etat => modifier(etat.geometrie));
    this.memoriser(avant);
    this.dessiner();
  },
  /** Annule (sens -1) ou rétablit (sens 1) un geste. */
  historique(sens) {
    const pileOrigine = sens < 0 ? this.annules : this.retablis,
      pileDestination = sens < 0 ? this.retablis : this.annules;
    if (!pileOrigine.length) return;
    pileDestination.push(JSON.stringify(this.p()));
    Tableau.regler(etat => (etat.geometrie = JSON.parse(pileOrigine.pop())));
    this.vider();
    Tableau.rendre();
  },
  /* ----- sélection : choisies (tous les objets choisis) ; selection = l'objet seul choisi (poignées de rotation d'une figure) ----- */
  syncSel() {
    this.selection = this.choisies.size === 1 ? [...this.choisies][0] : null;
  },
  selectionner(ids) {
    this.choisies = new Set(ids);
    this.syncSel();
  },
  vider() {
    this.choisies.clear();
    this.selection = null;
  },
  /** Retire une figure. */
  retirer(id) {
    if (!id) return;
    this.choisies.delete(id);
    this.syncSel();
    this.changer(geo => (geo.figures = geo.figures.filter(figure => figure.id !== id)));
  },
  /** Retire les figures sélectionnées. */
  retirerSelection() {
    const ids = new Set(this.choisies);
    if (!ids.size) return;
    this.vider();
    this.changer(geo => (geo.figures = geo.figures.filter(figure => !ids.has(figure.id))));
    Tableau.outils();
  },
  /** Réagit aux touches du clavier dans la géométrie. */
  touche(evenement) {
    if (["Delete", "Backspace"].includes(evenement.key) && this.choisies.size) {
      this.retirerSelection();
      return true;
    }
    if (evenement.key === "Escape" && (this.choisies.size || this.menu)) {
      this.vider();
      this.menu = null;
      this.dessiner();
      Tableau.outils();
      return true;
    }
    return false;
  },
  /* ----- outils du dock ----- */
  choisir(outil) {
    this.outil = this.outil === outil ? "selection" : outil;
    this.menu = null;
    this.vider();
    this.dessiner();
    Tableau.outils();
  },
  choisirCrayon() {
    this.choisir("dessin");
  },
  ouvrirMenu(k) {
    this.menu = this.menu === k ? null : k;
    Tableau.outils();
  },
  /** Le HTML du dock des outils de géométrie. */
  dock() {
    const icones = DOCK_ICONES;
    // le dock de l'outil : une liste de boutons, puis le zoom
    return {
      seuls: true,
      // chaque bouton : son nom, son icône, « on » quand c'est l'outil ou le menu actuel, et son aide (title)
      liste: [
        {
          id: "geoCrayon",
          nom: "Crayon",
          dessin: icones.crayonPapier,
          on: this.outil === "dessin",
          title:
            "Crayon : tracer librement ou contre un instrument (gris crayonné ou couleur, épaisseur : palette au-dessus) ; les instruments se prennent toujours",
        },
        {
          id: "geoGomme",
          nom: "Gomme",
          dessin: icones.gommeL,
          on: this.outil === "gomme",
          title: "Gommer seulement dans la zone montrée sous la souris",
        },
        {
          id: "geo-regle",
          nom: this.formes.regle,
          dessin: icones.regle,
          on: this.menu === "regle",
          title: "Poser une règle de 10, 15 ou 20 cm",
        },
        {
          id: "geo-equerre",
          nom: this.formes.equerre,
          dessin: icones.equerre,
          on: this.menu === "equerre",
          title: "Poser une équerre de 10, 15 ou 20 cm",
        },
        {
          id: "geo-compas",
          nom: this.formes.compas,
          dessin: icones.compas,
          on: this.menu === "compas",
          title: "Poser un compas, ou régler son écartement (1 à 10 cm)",
        },
        {
          id: "geoFigure",
          nom: "Figures",
          dessin: icones.figure,
          title: "Créer une figure aux mesures précises, à l’échelle des instruments",
        },
      ],
      // après les boutons : les commandes de zoom du tableau
      apres: Tableau.zoomHtml("geo", this.zoom(), {
        nom: "Zoom du tableau",
        moins: "Zoom arrière",
        plus: "Zoom avant",
      }),
      brancher: conteneur => this.brancherDock(conteneur),
    };
  },
  /** Branche les outils du dock de géométrie. */
  brancherDock(conteneur) {
    $("#geoCrayon", conteneur).onclick = () => this.choisirCrayon();
    $("#geoGomme", conteneur).onclick = () => this.choisir("gomme");
    $("#geoFigure", conteneur).onclick = () => {
      this.menu = null;
      this.genererFigure();
    };
    for (const k of ["regle", "equerre", "compas"]) $("#geo-" + k, conteneur).onclick = () => this.ouvrirMenu(k);
    Tableau.brancherZoom(conteneur, "geo", sens => this.zoomer(sens));
    conteneur.querySelector(".geoPalette")?.remove();
    const k = this.menu || (this.outil === "dessin" ? "crayon" : null),
      tuile = k && $(k === "crayon" ? "#geoCrayon" : "#geo-" + k, conteneur);
    if (!tuile) return;
    const pal = el(
      "div",
      {
        class: "dkMenu geoPalette",
        "data-tour": k === "crayon" ? "geo.palette" : "geo.instrument",
        role: "group",
        "aria-label": nomDuMenu(k),
      },
      this.htmlMenu(k)
    );
    conteneur.append(pal);
    pal.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
    this.brancherMenu(k, pal);
  },
  /* palettes : couleurs du crayon (le gris crayonné d'abord), longueurs de la règle et de l'équerre, écartement du compas */
  htmlMenu(k) {
    const geo = this.p();
    if (k === "crayon") {
      const gris = geo.mine !== "stylo";
      return (
        `<button type="button" class="echantillonCouleur swGraphite${gris ? " on" : ""}" data-geo-c="crayon" title="Gris ` +
        `crayonné (crayon de papier)" aria-label="Gris crayonné"></button><span class="dkMenuSep">` +
        (`</span>${echantillonsDeCouleur(geo, gris)}<input ` +
          `type="color" id="geoEncre" value="${esc(geo.couleur || "#2f6fd6")}" title="Autre `) +
        `couleur" aria-label="Autre couleur"><span class="dkMenuSep"></span><label>Trait ` +
        `<select id="geoEpaisseur">${optionsDEpaisseur(geo)}</select></label>`
      );
    }
    if (k === "compas")
      return (
        `<label for="geoEcart">${this.compasSel() ? "Écartement du compas" : "Écartement"}</label>` +
        `<button type="button" class="geoPas" data-geometrie-ecartement="-1" title="Écartement plus petit (0,5 cm)" aria-label="Écartement plus petit">${svg("moins")}</button>` +
        `<input id="geoEcart" type="number" min="1" max="10" step="0.5" value="${this.ecartement()}">` +
        `<span class="geoCm">cm</span>` +
        `<button type="button" class="geoPas" data-geometrie-ecartement="1" title="Écartement plus grand (0,5 cm)" aria-label="Écartement plus grand">${svg("ajouter")}</button>` +
        `<span class="dkMenuSep"></span><button type="button" id="geoPoser">${svg("ajouter")}Poser un compas</button>`
      );
    return GEO_TAILLES.map(
      taille =>
        `<button type="button" data-taille="${taille}" title="${this.formes[k]} de ${taille} cm">${taille} cm</button>`
    ).join("");
  },
  /** Branche le menu des couleurs, épaisseurs et écartements. */
  brancherMenu(k, pal) {
    if (k === "crayon") {
      /** Change la couleur de dessin (ou celle des figures choisies). */
      const couleur = teinte => {
        Tableau.regler(etat => {
          if (teinte === "crayon") etat.geometrie.mine = "crayon";
          else {
            etat.geometrie.mine = "stylo";
            etat.geometrie.couleur = teinte;
          }
        });
        this.dessiner();
        Tableau.outils();
      };
      pal.querySelectorAll("[data-geo-c]").forEach(bouton => (bouton.onclick = () => couleur(bouton.dataset.geoC)));
      $("#geoEncre", pal).onchange = e => couleur(e.target.value);
      $("#geoEpaisseur", pal).onchange = e => {
        Tableau.regler(etat => (etat.geometrie.epaisseur = +e.target.value));
        this.dessiner();
      };
      return;
    }
    if (k === "compas") {
      const champ = $("#geoEcart", pal);
      /** Règle l'écartement du compas à la valeur donnée. */
      const regler = valeur => {
        valeur = this.ecartementValide(valeur);
        champ.value = valeur;
        Tableau.regler(etat => (etat.geometrie.ecartement = valeur));
        const compas = this.compasSel();
        if (compas && compas.rayon !== valeur * 50)
          this.changer(geo => {
            const figure = geo.figures.find(figure => figure.id === compas.id);
            if (figure) figure.rayon = valeur * 50;
          });
        return valeur;
      };
      pal
        .querySelectorAll("[data-geometrie-ecartement]")
        .forEach(
          bouton => (bouton.onclick = () => regler((+champ.value || 3) + 0.5 * bouton.dataset.geometrieEcartement))
        );
      champ.onchange = () => regler(+champ.value);
      champ.onkeydown = e => {
        e.stopPropagation();
        if (e.key === "Enter") {
          const valeur = regler(+champ.value);
          if (!this.compasSel()) this.ajouterInstrument("compas", valeur);
        }
      };
      $("#geoPoser", pal).onclick = () => this.ajouterInstrument("compas", regler(+champ.value));
      return;
    }
    pal
      .querySelectorAll("[data-taille]")
      .forEach(bouton => (bouton.onclick = () => this.ajouterInstrument(k, +bouton.dataset.taille)));
  },
  ecartementValide(valeur) {
    return Number.isFinite(valeur) ? Math.max(1, Math.min(10, Math.round(valeur * 2) / 2)) : 3;
  },
  compasSel() {
    const figure = this.selection && this.p().figures.find(figure => figure.id === this.selection);
    return figure?.type === "compas" ? figure : null;
  },
  ecartement() {
    const compas = this.compasSel();
    return this.ecartementValide(compas ? (compas.rayon || 100) / 50 : +this.p().ecartement || 3);
  },
  /* un instrument posé au milieu de la vue ; l'outil pris reste en main */
  ajouterInstrument(type, centimetres) {
    const id = crypto.randomUUID(),
      longueur = centimetres * 50,
      zone = this.vueBox(),
      k = (this.p().figures.filter(figure => this.instruments.includes(figure.type)).length % 4) * 16;
    const figure = { id, type, x: 0, y: 0, w: 0, h: 0, longueur, rayon: longueur, angle: 0, couleur: "#1f4e8c" };
    if (type === "regle") {
      figure.x = zone.centreX - longueur / 2 + k;
      figure.y = zone.centreY - 32.5 + k;
    } else if (type === "equerre") {
      figure.x = zone.centreX - longueur / 2 + k;
      figure.y = zone.centreY - longueur / 3 + k;
    } // l'équerre entière au milieu de la vue
    else {
      figure.longueur = 100;
      figure.x = zone.centreX - longueur / 2 + k;
      figure.y = zone.centreY + 70 + k;
    }
    this.menu = null;
    this.changer(geo => {
      geo.figures.push(figure);
      if (type === "compas") geo.ecartement = centimetres;
    });
    this.selectionner([id]);
    this.dessiner();
    Tableau.outils();
  },
  /* ----- zoom et vue : 100 % = le tableau entier (1000 × 600) ; agrandi, la vue se déplace (molette, bouton du milieu) ----- */
  zoom() {
    const zoom = +this.p().zoom;
    return ZOOMS_TAB.includes(zoom) ? zoom : 1;
  },
  /** Le cadre visible de la surface (selon le zoom et le centre). */
  vueBox() {
    const zoom = this.zoom(),
      w = 1000 / zoom,
      h = 600 / zoom,
      centreX = zoom > 1 ? this.vue.centreX : 500,
      centreY = zoom > 1 ? this.vue.centreY : 300;
    return { x: centreX - w / 2, y: centreY - h / 2, w, h, centreX: centreX, centreY: centreY };
  },
  borner() {
    this.vue.centreX = Math.max(0, Math.min(1000, this.vue.centreX));
    this.vue.centreY = Math.max(0, Math.min(600, this.vue.centreY));
  },
  /** Zoome (sens) autour d'un point. */
  zoomer(sens, autour) {
    const zoom = this.zoom(),
      i = ZOOMS_TAB.indexOf(zoom),
      nouveauZoom = sens ? ZOOMS_TAB[Math.max(0, Math.min(ZOOMS_TAB.length - 1, i + sens))] : 1;
    if (nouveauZoom === zoom) return;
    const boite = this.vueBox();
    if (!sens) this.vue = { centreX: 500, centreY: 300 };
    else if (autour) {
      const w = 1000 / nouveauZoom,
        h = 600 / nouveauZoom,
        echelleX = (autour.x - boite.x) / boite.w,
        echelleY = (autour.y - boite.y) / boite.h;
      this.vue = { centreX: autour.x - echelleX * w + w / 2, centreY: autour.y - echelleY * h + h / 2 };
    } else this.vue = { centreX: boite.centreX, centreY: boite.centreY };
    this.borner();
    Tableau.regler(etat => (etat.geometrie.zoom = nouveauZoom));
    this.cadrer();
    Tableau.outils();
  },
  /** Place la vue sur la surface selon le zoom. */
  cadrer() {
    const surface = this.svg;
    if (!surface) return;
    const boite = this.vueBox();
    surface.setAttribute("viewBox", `${boite.x} ${boite.y} ${boite.w} ${boite.h}`);
    this.dessiner();
  },
  /* « Figures » : une figure aux mesures précises (dialogue avec aperçu), posée au milieu de la vue et sélectionnée */
  async genererFigure() {
    const reponse = await Dialogue.ouvrir(this.htmlFigure(), (dialogue, fermer) =>
      this.brancherFigure(dialogue, fermer)
    );
    if (!reponse) return;
    const limites = this.bornes(reponse),
      zone = this.vueBox();
    reponse.id = crypto.randomUUID();
    reponse.x = zone.centreX - limites.w / 2 - limites.x;
    reponse.y = zone.centreY - limites.h / 2 - limites.y;
    this.outil = "selection";
    this.changer(geo => geo.figures.push(reponse));
    this.selectionner([reponse.id]);
    this.dessiner();
    Tableau.outils();
  },
  /** Le HTML de la fenêtre qui demande les mesures d'une figure. */
  htmlFigure() {
    const types = {
      point: "Point",
      segment: "Segment",
      droite: "Droite (deux repères)",
      cercle: "Cercle",
      carre: "Carré",
      rectangle: "Rectangle",
      triangle: "Triangle rectangle",
      triangleIso: "Triangle isocèle",
      triangleCotes: "Triangle par ses trois côtés",
    };
    return (
      `<h3>Figures aux mesures précises</h3><p class="small">Les mesures correspondent aux graduations des instruments du tableau.</p><label>Figure <select id="geoFigureType">${Object.entries(
        types
      )
        .map(([cle, valeur]) => `<option value="${cle}"${cle === "rectangle" ? " selected" : ""}>${valeur}</option>`)
        .join("")}</select></label><div class="geoDimensions">${[1, 2, 3]
        .map(
          i =>
            `<label id="geoChamp${i}"><span>` +
            `</span>` +
            `<input id="geoMesure${i}" type="number" min="0.1" max="10" step="0.1" value="${MESURES_DE_DEPART[i - 1]}"> cm</label>`
        )
        .join("")}</div>` +
      `<label>Couleur <input type="color" id="geoFigureCouleur" value="${this.p().couleur}"></label>` +
      `<label class="caseACocher"><input type="checkbox" id="geoFigurePlein">Remplir</label>` +
      `<label class="caseACocher"><input type="checkbox" id="geoFigureMesures" checked>Afficher les mesures</label>` +
      `<div class="geoFigureApercu" aria-label="Aperçu de la figure"></div><p id="geoFigureErreur" role="alert"></p>` +
      `<div class="boutonsDialogue"><button class="btn" data-annuler>Annuler</button>` +
      `<button class="btn actionPrincipale" data-ok>Créer la figure</button></div>`
    );
  },
  /** Branche la fenêtre de mesures (aperçu, valeurs). */
  brancherFigure(dialogue, fermer) {
    dialogue.classList.add("geoFigureDialogue");
    dialogue.querySelectorAll("input,select").forEach(element => (element.oninput = () => this.apercuFigure(dialogue)));
    $("[data-annuler]", dialogue).onclick = () => fermer(null);
    $("[data-ok]", dialogue).onclick = () => {
      const figure = this.figureMesuree(this.valeursFigure(dialogue));
      if (figure) fermer(figure);
      else this.apercuFigure(dialogue);
    };
    this.apercuFigure(dialogue);
  },
  /* les choix du dialogue : type, trois mesures (cm), couleur, remplissage, mesures affichées */
  valeursFigure(dialogue) {
    return {
      type: $("#geoFigureType", dialogue).value,
      a: +$("#geoMesure1", dialogue).value,
      b: +$("#geoMesure2", dialogue).value,
      c: +$("#geoMesure3", dialogue).value,
      couleur: $("#geoFigureCouleur", dialogue).value,
      plein: $("#geoFigurePlein", dialogue).checked,
      mesures: $("#geoFigureMesures", dialogue).checked,
    };
  },
  /* l'aperçu : champs du type choisi, mesures permises, message d'erreur, figure dessinée */
  apercuFigure(dialogue) {
    const valeurs = this.valeursFigure(dialogue),
      labels = champsDeLaFigure(valeurs.type);
    [1, 2, 3].forEach(i => {
      const champ = $("#geoChamp" + i, dialogue);
      champ.hidden = !labels[i - 1];
      $("span", champ).textContent = labels[i - 1] || "";
    });
    /** @type {HTMLInputElement} */ ($("#geoMesure1", dialogue)).max = valeurs.type === "cercle" ? "5" : "10";
    const figure = this.figureMesuree(valeurs),
      apercu = $(".geoFigureApercu", dialogue);
    $("#geoFigureErreur", dialogue).textContent = figure ? "" : erreurDeFigure(valeurs.type);
    if (figure) {
      const limites = this.bornes(figure, true);
      const figureHtml = this.figure(figure);
      apercu.innerHTML = html`<svg viewBox="${limites.x - 30} ${limites.y - 30} ${Math.max(80, limites.w + 60)} ${Math.max(80, limites.h + 60)}"
        aria-hidden="true">${html.brut(figureHtml)}</svg>`;
    } else apercu.replaceChildren();
  },
  /** Construit une figure à partir de ses mesures en centimètres. */
  figureMesuree(valeur) {
    // valeur vient du formulaire (type de figure, côtés a, b, c en cm) ; on rend la figure d'aperçu, ou null si une mesure est invalide
    const type = valeur.type,
      cote1 = valeur.a,
      cote2 = valeur.b,
      cote3 = valeur.c,
      nombreChamps = champsDeLaFigure(type).length;
    // mesures acceptées : de 0,1 à 10 cm (5 au plus pour le rayon d'un cercle), pour les seuls champs que ce type utilise
    if (
      [cote1, cote2, cote3].slice(0, nombreChamps).some(cote => !Number.isFinite(cote) || cote < 0.1 || cote > 10) ||
      (type === "cercle" && cote1 > 5)
    )
      return null;
    // 1 cm vaut 50 unités du dessin ; la figure d'aperçu est posée à l'origine
    const figure = {
      id: "apercu",
      type: type.startsWith("triangle") ? "triangle" : type,
      x: 0,
      y: 0,
      w: type === "point" ? 0 : cote1 * 50,
      h: hauteurDeDepart(type, cote1, cote2),
      angle: 0,
      couleur: valeur.couleur,
      plein: valeur.plein,
    };
    // triangle donné par ses trois côtés : impossible si l'un atteint la somme des deux autres
    if (type === "triangleCotes" && !trianglePossible(cote1, cote2, cote3)) return null;
    const sommets = sommetsDuTriangle(type, cote1, cote2, cote3);
    if (sommets) figure.sommets = sommets;
    // mesures écrites, si demandé
    if (valeur.mesures && type !== "point") figure.mesures = mesuresDesCotes(figure, type, cote1, cote2, cote3);
    return figure;
  },
  /** Branche les options de la géométrie. */
  options(conteneur) {
    conteneur.innerHTML = html`<label class="caseACocher"><input id="geoQuad" type="checkbox" ${this.p().quadrillage ? html`checked` : ""}>Quadrillage</label
    ><label class="caseACocher"><input id="geoAimant" type="checkbox" ${this.p().aimant ? html`checked` : ""}>Aimant</label
    ><button class="btn" id="geoTourner" title="Tourner la sélection de 15°">Tourner</button
    ><button class="btn" id="geoSupprimer" title="Retirer la sélection (touche Suppr)">Retirer</button>`;
    for (const [id, cle] of [
      ["geoQuad", "quadrillage"],
      ["geoAimant", "aimant"],
    ])
      $("#" + id, conteneur).onchange = e => this.changer(geo => (geo[cle] = e.target.checked));
    $("#geoTourner", conteneur).onclick = () =>
      this.changer(geo => {
        for (const figure of geo.figures) if (this.choisies.has(figure.id)) this.tourner(figure, 15);
      });
    $("#geoSupprimer", conteneur).onclick = () => this.retirerSelection();
  },
  /** Le centre d'une figure. */
  centre(figure) {
    const longueur = figure.longueur || 500;
    if (figure.type === "regle") return { x: longueur / 2, y: 32.5 };
    if (figure.type === "equerre") return { x: longueur / 3, y: (longueur * 2) / 9 };
    if (this.instruments.includes(figure.type)) return { x: 0, y: 0 };
    const limites = this.bornes(figure);
    return { x: limites.x + limites.w / 2, y: limites.y + limites.h / 2 };
  },
  /** Passe d'un point du repère de la figure à la surface (inverse de local). */
  monde(figure, point) {
    const depart = ((figure.angle || 0) * Math.PI) / 180;
    return {
      x: figure.x + point.x * Math.cos(depart) - point.y * Math.sin(depart),
      y: figure.y + point.x * Math.sin(depart) + point.y * Math.cos(depart),
    };
  },
  /** Passe d'un point de la surface au repère de la figure (inverse de monde). */
  local(figure, point) {
    const depart = (-(figure.angle || 0) * Math.PI) / 180,
      x = point.x - figure.x,
      y = point.y - figure.y;
    return { x: x * Math.cos(depart) - y * Math.sin(depart), y: x * Math.sin(depart) + y * Math.cos(depart) };
  },
  /** Distance gardée entre le trait et le bord de la règle. */
  ecartTrait() {
    const matrice = this.svg?.getScreenCTM(),
      e = this.p();
    return 1 + (e.epaisseur || 2) / 2 + 2 / (matrice ? Math.hypot(matrice.a, matrice.b) : 1);
  },
  /** Le plus petit rectangle qui contient la figure (avec ses mesures si demandé). */
  bornes(figure, avecMesures = false) {
    // les points qui comptent : le tracé libre, les sommets, ou deux coins (0, 0) et (largeur, hauteur) ; marge autour
    let points = pointsDeLaFigure(figure);
    const marge = figure.type === "trace" ? Math.max(2, figure.epaisseur || 2) : 6;
    // avec les mesures : on ajoute la place de leurs textes (estimée à 9 unités par lettre)
    if (avecMesures && figure.mesures)
      points = [
        ...points,
        ...figure.mesures.flatMap(mesure => [
          [mesure.x - mesure.texte.length * 4.5, mesure.y - 16],
          [mesure.x + mesure.texte.length * 4.5, mesure.y + 4],
        ]),
      ];
    if (!points.length) points = [[0, 0]];
    // le plus petit rectangle qui contient tous les points
    const limites = points.reduce(
      (limites, point) => ({
        x: Math.min(limites.x, point[0]),
        y: Math.min(limites.y, point[1]),
        X: Math.max(limites.X, point[0]),
        Y: Math.max(limites.Y, point[1]),
      }),
      { x: Infinity, y: Infinity, X: -Infinity, Y: -Infinity }
    );
    // ce rectangle, agrandi de la marge de chaque côté
    return {
      x: limites.x - marge,
      y: limites.y - marge,
      w: limites.X - limites.x + 2 * marge,
      h: limites.Y - limites.y + 2 * marge,
    };
  },
  /** Tourne la figure autour de son centre. */
  tourner(figure, angle) {
    const centre = this.centre(figure),
      point = this.monde(figure, centre);
    figure.angle = (figure.angle || 0) + angle;
    const projete = this.monde(figure, centre);
    figure.x += point.x - projete.x;
    figure.y += point.y - projete.y;
  },
  /** Projette un point sur le segment [début, fin]. */
  projeter(point, depart, bouton) {
    const dx = bouton.x - depart.x,
      dy = bouton.y - depart.y,
      parametre = Math.max(
        0,
        Math.min(1, ((point.x - depart.x) * dx + (point.y - depart.y) * dy) / (dx * dx + dy * dy || 1))
      );
    return { x: depart.x + parametre * dx, y: depart.y + parametre * dy };
  },
  /* bords des instruments (règle : avec ses bouts avant 0 et après la dernière graduation) et cercle du compas */
  guides() {
    return this.p().figures.flatMap(figure => {
      const pts = bordsDeLInstrument(figure);
      if (pts) {
        const points = pts.map(([x, y]) => this.monde(figure, { x, y }));
        return points.map((point, i) => {
          const suivant = points[(i + 1) % points.length],
            longueur = Math.hypot(suivant.x - point.x, suivant.y - point.y);
          return {
            instrument: figure.id,
            debut: point,
            fin: suivant,
            n: { x: (suivant.y - point.y) / longueur, y: -(suivant.x - point.x) / longueur },
          };
        });
      }
      return figure.type === "compas" ? [{ centre: { x: figure.x, y: figure.y }, rayon: figure.rayon || 100 }] : [];
    });
  },
  /** Colle un point sur un guide (règle, équerre, compas). */
  surGuide(point, guide, ecart = 0) {
    if (!guide) return point;
    if (guide.centre) {
      const depart = Math.atan2(point.y - guide.centre.y, point.x - guide.centre.x);
      return { x: guide.centre.x + guide.rayon * Math.cos(depart), y: guide.centre.y + guide.rayon * Math.sin(depart) };
    }
    const projete = this.projeter(point, guide.debut, guide.fin);
    return { x: projete.x + (guide.n?.x || 0) * ecart, y: projete.y + (guide.n?.y || 0) * ecart };
  },
  /** Le guide le plus proche du point, s'il est assez près. */
  guide(point) {
    let best = null,
      portee = 18;
    for (const guide of this.guides()) {
      const projete = this.surGuide(point, guide),
        dist = Math.hypot(point.x - projete.x, point.y - projete.y);
      if (dist < portee) {
        best = guide;
        portee = dist;
      }
    }
    return best;
  },
  /* le point est-il sur le bord intérieur d'un instrument (bande de GEO_BORD unités le long d'un côté droit) ? */
  surBord(point, id) {
    return this.guides().some(guide => {
      if (!guide.n || guide.instrument !== id) return false;
      const dx = guide.fin.x - guide.debut.x,
        dy = guide.fin.y - guide.debut.y,
        parametre = ((point.x - guide.debut.x) * dx + (point.y - guide.debut.y) * dy) / (dx * dx + dy * dy || 1),
        distance = -((point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y);
      return parametre >= 0 && parametre <= 1 && distance >= -1 && distance <= GEO_BORD;
    });
  },
  /** Dit si un point est dans un instrument. */
  dansInstrument(point, id) {
    const guides = this.guides().filter(guide => guide.n && (!id || guide.instrument === id)),
      ids = [...new Set(guides.map(guide => guide.instrument))];
    return ids.some(i =>
      guides
        .filter(guide => guide.instrument === i)
        .every(guide => (point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y <= 0)
    );
  },
  /* Équerre « magnétique » : pendant qu'on la déplace, un de ses côtés proche
     d'une ligne et presque parallèle à elle s'y colle (tourné juste ce qu'il faut, plaqué contre elle) ; elle glisse
     ensuite le long de la ligne. La règle d'abord, puis une droite, un segment ou un trait droit tracé. Rend la ligne
     choisie (ou null). */
  lignesAimant() {
    const figures = this.p().figures,
      regles = this.guides().filter(
        guide => guide.n && figures.find(figure => figure.id === guide.instrument)?.type === "regle"
      ),
      traits = figures.flatMap(figure => {
        if (["segment", "droite"].includes(figure.type)) {
          const depart = this.monde(figure, { x: 0, y: 0 }),
            bouton = this.monde(figure, { x: figure.w || 0, y: figure.h || 0 });
          return Math.hypot(bouton.x - depart.x, bouton.y - depart.y) > 20
            ? [{ debut: depart, fin: bouton, droite: figure.type === "droite" }]
            : [];
        }
        if (figure.type !== "trace" || (figure.points || []).length < 2) return [];
        const points = figure.points.map(([x, y]) => this.monde(figure, { x, y })),
          depart = points[0],
          bouton = points[points.length - 1],
          longueur = Math.hypot(bouton.x - depart.x, bouton.y - depart.y);
        /* un trait de crayon compte s'il est droit : aucun point à plus de 2 unités (0,4 mm) de la corde */
        const droit =
          longueur > 40 &&
          points.every(
            point =>
              Math.abs((point.x - depart.x) * (bouton.y - depart.y) - (point.y - depart.y) * (bouton.x - depart.x)) /
                longueur <=
              2
          );
        return droit ? [{ debut: depart, fin: bouton }] : [];
      });
    return [
      ...regles.map(guide => ({ debut: guide.debut, fin: guide.fin, n: guide.n, regle: true })),
      ...traits.map(trait => ({ ...trait, regle: false })),
    ];
  },
  /* le côté de l'équerre le mieux placé pour se coller à une ligne : assez droit, assez près, une règle d'abord */
  meilleurCollage(figure, cotes, longueur) {
    const ANGLE = 9,
      PRES = 22;
    let mieux = null;
    for (const ligne of this.lignesAimant()) {
      const angleLigne = Math.atan2(ligne.fin.y - ligne.debut.y, ligne.fin.x - ligne.debut.x),
        { longueurLigne, direction, normale } = reperesDeLaLigne(ligne);
      for (const [premierPoint, secondPoint] of cotes) {
        const pointA = this.monde(figure, premierPoint),
          pointB = this.monde(figure, secondPoint),
          angleCote = Math.atan2(pointB.y - pointA.y, pointB.x - pointA.x);
        const ecartAngle = ecartDAngle(angleCote, angleLigne);
        if (Math.abs(ecartAngle) > ANGLE) continue;
        const marge = { x: (pointA.x + pointB.x) / 2, y: (pointA.y + pointB.y) / 2 },
          distance = (marge.x - ligne.debut.x) * normale.x + (marge.y - ligne.debut.y) * normale.y,
          parametre = (marge.x - ligne.debut.x) * direction.x + (marge.y - ligne.debut.y) * direction.y;
        if (
          Math.abs(distance) > PRES ||
          (!ligne.droite && (parametre < -longueur / 2 || parametre > longueurLigne + longueur / 2))
        )
          continue;
        /* la règle d'abord : une ligne tracée ne l'emporte que si aucune règle n'est assez proche */
        const score = Math.abs(distance) + Math.abs(ecartAngle) * 2 + (ligne.regle ? 0 : 1000);
        if (!mieux || score < mieux.score)
          mieux = { ligne: ligne, ecartAngle: ecartAngle, premierPoint: premierPoint, secondPoint: secondPoint, score };
      }
    }
    return mieux;
  },
  /** Colle l'équerre sur la ligne la plus proche. */
  aimanterEquerre(figure) {
    if (figure.type !== "equerre") return null;
    const longueur = figure.longueur || 500,
      cotes = [
        [
          { x: 0, y: 0 },
          { x: longueur, y: 0 },
        ],
        [
          { x: 0, y: 0 },
          { x: 0, y: (longueur * 2) / 3 },
        ],
      ];
    const mieux = this.meilleurCollage(figure, cotes, longueur);
    if (!mieux) return null;
    this.tourner(figure, -mieux.ecartAngle);
    const { ligne: ligne } = mieux,
      { normale } = reperesDeLaLigne(ligne),
      pointA = this.monde(figure, mieux.premierPoint),
      pointB = this.monde(figure, mieux.secondPoint),
      marge = { x: (pointA.x + pointB.x) / 2, y: (pointA.y + pointB.y) / 2 },
      distance = (marge.x - ligne.debut.x) * normale.x + (marge.y - ligne.debut.y) * normale.y;
    figure.x -= normale.x * distance;
    figure.y -= normale.y * distance;
    return ligne;
  },
  /** Cherche où le segment (début, fin) touche un guide. */
  contact(depart, bouton, ecart) {
    let best = null;
    for (const guide of this.guides()) {
      if (!guide.n) continue;
      const pointA = { x: guide.debut.x + guide.n.x * ecart, y: guide.debut.y + guide.n.y * ecart },
        pointB = { x: guide.fin.x + guide.n.x * ecart, y: guide.fin.y + guide.n.y * ecart },
        dx = bouton.x - depart.x,
        dy = bouton.y - depart.y,
        vecteurX = pointB.x - pointA.x,
        vecteurY = pointB.y - pointA.y,
        determinant = dx * vecteurY - dy * vecteurX;
      if (Math.abs(determinant) < 1e-8 || dx * guide.n.x + dy * guide.n.y >= 0) continue;
      const parametre = ((pointA.x - depart.x) * vecteurY - (pointA.y - depart.y) * vecteurX) / determinant,
        parametreU = ((pointA.x - depart.x) * dy - (pointA.y - depart.y) * dx) / determinant;
      if (
        parametre >= -1e-7 &&
        parametre <= 1 &&
        parametreU >= 0 &&
        parametreU <= 1 &&
        (!best || parametre < best.parametre)
      )
        best = {
          guide: guide,
          parametre: parametre,
          point: { x: depart.x + parametre * dx, y: depart.y + parametre * dy },
        };
    }
    return best;
  },
  /** Prolonge le tracé en suivant un guide. */
  poursuivre(dep, point) {
    const points = this.apercu.points,
      valeur = points.at(-1),
      depart = { x: valeur[0], y: valeur[1] },
      ecart = this.ecartTrait();
    let guide = dep.guide;
    if (guide?.n) {
      const dx = guide.fin.x - guide.debut.x,
        dy = guide.fin.y - guide.debut.y,
        parametre = ((point.x - guide.debut.x) * dx + (point.y - guide.debut.y) * dy) / (dx * dx + dy * dy),
        distance = (point.x - guide.debut.x) * guide.n.x + (point.y - guide.debut.y) * guide.n.y;
      if (
        distance > 18 + ecart ||
        ((parametre < -0.04 || parametre > 1.04) && !this.dansInstrument(point, guide.instrument))
      )
        guide = null;
    } else if (
      guide?.centre &&
      Math.abs(Math.hypot(point.x - guide.centre.x, point.y - guide.centre.y) - guide.rayon) > 18
    )
      guide = null;
    if (!guide) {
      const contact = this.contact(depart, point, ecart);
      if (contact) {
        guide = contact.guide;
        if (Math.hypot(contact.point.x - depart.x, contact.point.y - depart.y) > 0.5)
          points.push([contact.point.x, contact.point.y]);
      } else guide = this.guide(point);
    }
    dep.guide = guide;
    const projete = this.surGuide(point, guide, ecart),
      dernier = points.at(-1);
    if (Math.hypot(projete.x - dernier[0], projete.y - dernier[1]) > 0.5) points.push([projete.x, projete.y]);
  },
};
Tableau.declarerType("geometrie", {
  /** Les réglages de la géométrie. */
  prefs: reglages => ({
    figures: [],
    quadrillage: true,
    aimant: true,
    couleur: "#2f6fd6",
    plein: false,
    mine: "crayon",
    epaisseur: 2,
    ecartement: 3,
    zoom: 1,
    ...reglages.tableau?.geometrie,
  }),
  fond: fond => Geometrie.fond(fond),
  options: conteneur => Geometrie.options(conteneur),
  actions: () => [],
  touche: evenement => Geometrie.touche(evenement),
});

export { GEO_MARGE, Geometrie };

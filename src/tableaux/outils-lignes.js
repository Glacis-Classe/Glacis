/* Tableau avec lignages, outils du dock : Surligneur, Règle (trait droit et fin), Remplir (un interligne), Gomme.
   ↶ ↷ et la corbeille rouge (tout supprimer) sont en haut, communs à tous les tableaux (tableaux/historique.js).
   · Une petite palette de couleurs s'ouvre au-dessus de l'outil pris (Remplir : aussi « interligne » ou « carreau ») ;
   · Surligneur et Règle laissent des marques : prefs.tableau.lignes.marques = [{outil:"surl"|"regle", couleur, points:[[x, y]…]}]
     (x, y : fractions de la feuille, pour qu'elles suivent la taille du tableau) ;
   · Remplir colore seulement l'interligne cliqué (ou son carreau), dans la marge ou après elle, séparément :
     prefs.tableau.lignes.remplis = {"m12":c, "p12":c} (m : marge, p : page ; 12 : rang de l'interligne depuis le haut) ;
     les lignes colorées des versions précédentes (lignes.couleursL) restent affichées et s'effacent de même ;
   · la Gomme découpe localement les marques et bandes ; effacements = [{trajet,rayonX,rayonY}], en fractions de la feuille.
   Pendant qu'un outil est pris, la souris en prend la forme (surligneur, feutre, pinceau, gomme).
   Couche : fonctions (tableaux/).
   Données : lit et écrit prefs.tableau.lignes (marques, remplis, couleursL, effacements, coulOutils, remplirPar), par
     Tableau.regler.
   Accroches : écoute « tableau:rendu » (l'outil se pose en quittant le tableau avec lignages).
   Pourquoi ainsi : le geste (commencer, gommer, bouger, finir) est écrit dans outils-lignes-gestes.js, son état gardé dans
     un objet au lieu de variables de fermeture ; ce module garde le dock, la palette, les bandes et le calque. */
import { Crochets } from "../coeur/crochets.js";
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { $, el, html } from "../coeur/page.js";
import { commencerUnGeste } from "./outils-lignes-gestes.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** Un point de la feuille ou du tableau : [x, y]. @typedef {[number, number]} Point */
/** Un passage de gomme : son trajet et ses rayons, en fractions de la feuille.
 *  @typedef {{trajet: number[][], rayonX: number, rayonY: number}} Effacement */
/** Une marque du Surligneur ou de la Règle : ses points (fractions de la feuille) et les passages de gomme qui la découpent.
 *  @typedef {{outil: string, couleur: string, points: number[][], effacements?: Effacement[]}} Marque */
/** Les réglages du Tableau avec lignages (prefs.tableau.lignes).
 *  @typedef {import("./tableaux.js").ReglagesDesLignes} ReglagesLignes */
/** Les réglages du tableau tels que ce module les lit.
 *  @typedef {import("./tableaux.js").ReglagesDuTableau & {lignes: ReglagesLignes}} EtatLignes */
/** L'épaisseur du trait de chaque outil de tracé. @typedef {Object<string, number>} Epaisseurs */
/** Une zone du tableau, en pixels. @typedef {{x: number, y: number, w: number, h: number}} Zone */
/** Une zone remplie de couleur : sa clé d'effacement, sa couleur et sa place.
 *  @typedef {{cle: string, couleur: string, x: number, y: number, w: number, h: number}} ZoneColoree */
/** Les mesures des lignes d'écriture (Tableau.geoLignes).
 *  @typedef {{hauteurLigne: number, I: number, F: number, off: number, departX: number, W: number, n: number,
 *    base: (rang: number) => number}} MesuresLignes */
/** marge du Tableau avec lignages : sur un trait vertical du quadrillage (2 carreaux), sans couper un carreau */
const MARGE_C = 2;
/** couleurs pour colorer des lignes (Tableau avec lignages) */
const LIGNES_COUL = [
  "rgba(255,214,64,.45)",
  "rgba(120,200,110,.4)",
  "rgba(110,170,240,.4)",
  "rgba(240,130,175,.4)",
  "rgba(255,160,80,.42)",
];
/** @type {Object<string, string[]>} */
const LG_PAL = {
  surl: [
    "rgba(255,221,51,.55)",
    "rgba(120,220,110,.5)",
    "rgba(255,140,190,.5)",
    "rgba(110,190,255,.5)",
    "rgba(255,170,80,.55)",
  ],
  regle: [
    COULEURS_TABLEAUX.encre,
    COULEURS_TABLEAUX.rouge,
    COULEURS_TABLEAUX.bleu,
    COULEURS_TABLEAUX.vert,
    COULEURS_TABLEAUX.orange,
  ],
  remplir: LIGNES_COUL,
};
/** @type {Object<string, string>} */
const LG_TUILE = { surl: "lgSurl", regle: "lgRegle", remplir: "lgRemp", gomme: "lgGomme" };
/* où commence un remplissage : au bord pour la marge (clé en « m »), sinon juste après le trait de marge */
/** @param {string} cle @param {number} margeX @returns {number} */
function debutDuRemplissage(cle, margeX) {
  if (cle[0] === "m") return 0;
  return margeX ? margeX + 1 : 0;
}
/** Les outils du tableau avec lignages (Surligneur, Règle, Remplir, Gomme) : le dock, la palette, le calque des marques et les gestes. */
const OutilsLignes = {
  mode: /** @type {string|null} */ (null),
  /* un clic sur l'outil allumé le pose */
  /** @param {string} mode */
  choisir(mode) {
    this.mode = this.mode === mode ? null : mode;
    Tableau.outils();
    this.rendre(Tableau.prefs(), $("#surfaceDuTableau"));
  },
  /** La couleur choisie pour un outil de lignes (ou sa couleur par défaut). @param {string} k @returns {string} */
  couleur(k) {
    const choisie = /** @type {string} */ (Tableau.prefs().lignes.coulOutils?.[k]),
      carre = LG_PAL[k] || LG_PAL.surl;
    return carre.includes(choisie) ? choisie : carre[0];
  },
  /** @returns {boolean} */
  parCarreau() {
    return Tableau.prefs().lignes.remplirPar === "carreau";
  },
  /* Remplir : le choix entre remplir seulement l'interligne cliqué ou tout le carreau */
  /** @returns {MorceauHtml} */
  choixDuRemplissageHtml() {
    const choisi = this.parCarreau() ? "carreau" : "interligne";
    return html`<span class="choixDuRemplissage">${[
      ["interligne", "Interligne"],
      ["carreau", "Carreau"],
    ].map(
      ([cle, libelle]) =>
        html`<button class="${choisi === cle ? "on" : ""}" data-par="${cle}"
          title="${cle === "carreau" ? "Remplir tout le carreau (4 interlignes)" : "Remplir seulement l'interligne cliqué"}">${libelle}</button>`
    )}</span>`;
  },
  /** @param {MesuresLignes} geometrie @returns {Epaisseurs} */
  epaisseurs(geometrie) {
    return { surl: Math.max(8, geometrie.I * 1.05), regle: Math.max(2, Math.min(3.5, geometrie.hauteurLigne * 0.06)) };
  },
  /** Le dessin SVG d'une marque (trait, surlignage, souligné) sur les lignes d'écriture.
   *  @param {{outil: string, couleur: string, points: number[][], effacements?: Effacement[]}} trait
   *  @param {number} largeur @param {number} hauteur @param {Epaisseurs} epaisseur
   *  @param {string|number} [id] @returns {string} */
  marqueHtml(trait, largeur, hauteur, epaisseur, id = "apercu") {
    const points = trait.points.map(([x, y]) => [x * largeur, y * hauteur]),
      ligne =
        `<polyline points="${points.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ")}" ` +
        `fill="none" stroke="${trait.couleur}" stroke-width="${epaisseur[trait.outil]}" ` +
        `stroke-linecap="${trait.outil === "surl" ? "butt" : "round"}" ` +
        `stroke-linejoin="round"${trait.outil === "surl" ? ' style="mix-blend-mode:multiply"' : ""}/>`;
    if (!trait.effacements?.length) return ligne;
    const marge = epaisseur[trait.outil],
      listeX = points.map(point => point[0]),
      listeY = points.map(point => point[1]),
      x = Math.min(...listeX) - marge,
      y = Math.min(...listeY) - marge;
    return Tableau.masqueGomme(ligne, trait.effacements, "lg-marque-" + id, largeur, hauteur, {
      x,
      y,
      w: Math.max(...listeX) - x + marge,
      h: Math.max(...listeY) - y + marge,
    });
  },

  /* ---- le dock : les quatre outils ; la palette au-dessus de l'outil pris ---- */
  /** @returns {{seuls: boolean, liste: {id: string, nom: string, dessin: import("../coeur/icones-outils.js").TuileMate, on: boolean, title: string}[],
   *    brancher: (conteneur: HTMLElement) => void}} */
  dock() {
    const icones = DOCK_ICONES,
      mode = this.mode;
    // un bouton par outil (surligneur, règle, remplir, gomme), l'outil en cours est allumé (« on »)
    return {
      seuls: true,
      liste: [
        {
          id: "lgSurl",
          nom: "Surligneur",
          dessin: icones.surligneur,
          on: mode === "surl",
          title: "Surligner à main levée",
        },
        {
          id: "lgRegle",
          nom: "Règle",
          dessin: icones.regle,
          on: mode === "regle",
          title:
            "Tracer un trait droit et fin (souligner, barrer) ; il se cale tout seul à l'horizontale ou à la verticale",
        },
        {
          id: "lgRemp",
          nom: "Remplir",
          dessin: icones.remplir,
          on: mode === "remplir",
          title:
            "Remplir de couleur l'interligne cliqué (ou tout son carreau), dans la marge ou sur la page ; un 2e clic l'efface",
        },
        {
          id: "lgGomme",
          nom: "Gomme",
          dessin: icones.gommeL,
          on: mode === "gomme",
          title: "Gommer localement les surlignages, traits et remplissages sous la souris",
        },
      ],
      brancher: conteneur => this.brancherDock(conteneur),
    };
  },
  /** Branche les boutons de l'outil de lignes dans le dock. @param {HTMLElement} conteneur */
  brancherDock(conteneur) {
    // la palette de couleurs de l'outil est refaite à chaque fois : l'ancienne est retirée d'abord
    conteneur.querySelector(".paletteOutilLignes")?.remove();
    // pas de palette sans outil de couleur actif, ou si sa tuile n'est pas dans le dock
    const pal = LG_PAL[/** @type {string} */ (this.mode)],
      tuile = this.mode && /** @type {HTMLElement|null} */ ($("#" + LG_TUILE[this.mode], conteneur));
    if (!pal || !tuile) return;
    // la palette : une pastille par couleur proposée, celle de l'outil est marquée ; l'outil « remplir » a en plus le choix interligne ou carreau
    const teinte = this.couleur(/** @type {string} */ (this.mode)),
      barre = el(
        "span",
        { class: "paletteOutilLignes", role: "group", "aria-label": "Couleur de l'outil" },
        html`${pal.map(
          couleurProposee =>
            html`<button class="echantillonCouleur${couleurProposee === teinte ? " on" : ""}" data-ligne-couleur="${couleurProposee}" style="--sw:${couleurProposee}" title="Cette couleur"
              aria-label="Couleur"></button>`
        )}${this.mode === "remplir" ? this.choixDuRemplissageHtml() : ""}`
      );
    // la palette est centrée sur la tuile de l'outil
    conteneur.append(barre);
    barre.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
    // choisir une couleur l'enregistre pour cet outil seulement (coulOutils) et marque la pastille
    barre.querySelectorAll("[data-ligne-couleur]").forEach(
      bouton =>
        (bouton.onclick = () => {
          const k = this.mode;
          Tableau.regler(
            x =>
              (x.lignes.coulOutils = {
                ...(x.lignes.coulOutils || {}),
                [/** @type {string} */ (k)]: /** @type {string} */ (bouton.dataset.ligneCouleur),
              })
          );
          barre
            .querySelectorAll("[data-ligne-couleur]")
            .forEach(element => element.classList.toggle("on", element === bouton));
        })
    );
    // zone remplie : tout l'interligne, ou tout le carreau
    barre.querySelectorAll("[data-par]").forEach(
      bouton =>
        (bouton.onclick = () => {
          Tableau.regler(x => (x.lignes.remplirPar = bouton.dataset.par));
          barre.querySelectorAll("[data-par]").forEach(element => element.classList.toggle("on", element === bouton));
        })
    );
  },
  /* ---- les interlignes : bandes de la réglure, comptées depuis le haut de la feuille ---- */
  /** @param {EtatLignes} etat @param {HTMLElement} fond @returns {{geometrie: MesuresLignes, h: number, margeX: number}} */
  bandes(etat, fond) {
    const geometrie = Tableau.geoLignes(etat, fond),
      h = etat.lignes.lignage === "simple" ? geometrie.hauteurLigne : geometrie.I,
      margeX = etat.lignes.marge ? MARGE_C * geometrie.hauteurLigne : 0;
    return { geometrie: geometrie, h, margeX: margeX };
  },
  /* l'endroit cliqué : zone (m : marge, p : page) et rangs des interlignes à remplir */
  /** @param {EtatLignes} etat @param {HTMLElement} fond @param {number} x @param {number} y
   *  @returns {{zone: string, rangs: number[]}|null} */
  cible(etat, fond, x, y) {
    const { geometrie: geometrie, h, margeX: margeX } = this.bandes(etat, fond),
      k = Math.floor((y - geometrie.off) / h);
    if (k < 0 || y > fond.clientHeight) return null;
    const zone = margeX && x < margeX - 1 ? "m" : "p",
      car = this.parCarreau() && h === geometrie.I,
      debutGroupe = car ? Math.floor(k / 4) * 4 : k;
    return { zone: zone, rangs: car ? [debutGroupe, debutGroupe + 1, debutGroupe + 2, debutGroupe + 3] : [k] };
  },
  /* les bandes colorées (dans .tableauBandes, sous le modèle écrit) */
  /** @param {string} cle @param {string} teinte @param {Zone} zone @param {EtatLignes} etat @param {HTMLElement} fond
   *  @param {string} [cls] @returns {MorceauHtml} */
  bande(cle, teinte, zone, etat, fond, cls = "") {
    const dessinHtml = Tableau.masqueGomme(
      `<rect x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}" fill="${teinte}"/>`,
      etat.lignes.effacements?.[cle],
      "lg-bande-" + cle,
      fond.clientWidth,
      fond.clientHeight,
      zone
    );
    return html`<i class="${cls}" style="left:${zone.x}px;width:${zone.w}px;top:${zone.y}px;height:${zone.h}px"><svg width="100%" height="100%"
      viewBox="${zone.x} ${zone.y} ${zone.w} ${zone.h}" preserveAspectRatio="none">${html.brut(dessinHtml)}</svg></i>`;
  },
  /** Les zones d'interlignes remplies de couleur. @param {EtatLignes} etat @param {HTMLElement} fond
   *  @returns {ZoneColoree[]} */
  zonesRemplis(etat, fond) {
    const { geometrie: geometrie, h, margeX: margeX } = this.bandes(etat, fond),
      largeur = fond.clientWidth;
    return Object.keys(etat.lignes.remplis || {}).map(cle => {
      const x = debutDuRemplissage(cle, margeX);
      return {
        cle: "r:" + cle,
        couleur: /** @type {Object<string, string>} */ (etat.lignes.remplis)[cle],
        x,
        y: geometrie.off + +cle.slice(1) * h,
        w: cle[0] === "m" ? margeX - 2 : largeur - x,
        h,
      };
    });
  },
  /** Les bandes de lignes colorées d'un bout à l'autre. @param {EtatLignes} etat @param {HTMLElement} fond
   *  @returns {ZoneColoree[]} */
  zonesCouleurs(etat, fond) {
    const geometrie = Tableau.geoLignes(etat, fond),
      x = etat.lignes.marge ? MARGE_C * geometrie.hauteurLigne + 3 : 0,
      h = etat.lignes.bande === "carreau" ? geometrie.hauteurLigne : geometrie.I;
    return Object.entries(etat.lignes.couleursL || {})
      .filter(([i]) => +i < geometrie.n)
      .map(([i, teinte]) => ({
        cle: "l:" + i,
        couleur: teinte,
        x,
        y: geometrie.base(+i) - h,
        w: fond.clientWidth - x,
        h,
      }));
  },
  /** Le HTML des interlignes remplis. @param {EtatLignes} etat @param {HTMLElement} fond @returns {MorceauHtml} */
  htmlRemplis(etat, fond) {
    return html`${this.zonesRemplis(etat, fond).map(zone => this.bande(zone.cle, zone.couleur, zone, etat, fond, "ligneRemplie"))}`;
  },
  /** Le HTML des lignes colorées. @param {EtatLignes} etat @param {HTMLElement} fond @returns {MorceauHtml} */
  htmlCouleurs(etat, fond) {
    return html`${this.zonesCouleurs(etat, fond).map(zone => this.bande(zone.cle, zone.couleur, zone, etat, fond))}`;
  },
  /** Remplit de couleur l'interligne cliqué. @param {EtatLignes} etat @param {HTMLElement} fond @param {number} x
   *  @param {number} y */
  remplir(etat, fond, x, y) {
    const cible = this.cible(etat, fond, x, y);
    if (!cible) return;
    const teinte = this.couleur("remplir"),
      rect = { ...(etat.lignes.remplis || {}) },
      cles = cible.rangs.map(cle => cible.zone + cle);
    if (cles.every(cle => rect[cle] === teinte)) cles.forEach(cle => delete rect[cle]);
    else cles.forEach(cle => (rect[cle] = teinte));
    Tableau.regler(x => {
      x.lignes.remplis = rect;
      const effacements = { ...(x.lignes.effacements || {}) };
      cles.forEach(cle => delete effacements["r:" + cle]);
      x.lignes.effacements = effacements;
    });
    Tableau.rendreModele(Tableau.prefs(), fond);
  },

  /* ---- le calque des marques, au-dessus du modèle ; il ne prend la souris que pendant qu'un outil est pris ---- */
  /** @param {EtatLignes} etat @param {HTMLElement|null} fond */
  rendre(etat, fond) {
    if (!fond || etat.type !== "lignes") return;
    let couche = /** @type {HTMLElement|null} */ (fond.querySelector(":scope > .calqueDesMarques"));
    if (!couche) {
      couche = el("div", { class: "calqueDesMarques" });
      fond.append(couche);
      this.brancher(couche, fond);
    }
    couche.className = "calqueDesMarques" + (this.mode ? " on o-" + this.mode : "");
    const largeur = fond.clientWidth,
      hauteur = fond.clientHeight,
      epaisseur = this.epaisseurs(Tableau.geoLignes(etat, fond));
    const marquesHtml = (etat.lignes.marques || [])
      .map((marque, i) => this.marqueHtml(marque, largeur, hauteur, epaisseur, i))
      .join("");
    couche.innerHTML = html`<svg width="100%" height="100%" viewBox="0 0 ${largeur} ${hauteur}">${html.brut(marquesHtml)}</svg>`;
  },
  /* distance d'un point à un segment (gomme) */
  /** @param {Point} point @param {Point} debut @param {Point} fin @returns {number} */
  dist(point, debut, fin) {
    const dx = fin[0] - debut[0],
      dy = fin[1] - debut[1],
      carre = dx * dx + dy * dy,
      k = carre ? Math.max(0, Math.min(1, ((point[0] - debut[0]) * dx + (point[1] - debut[1]) * dy) / carre)) : 0;
    return Math.hypot(point[0] - debut[0] - k * dx, point[1] - debut[1] - k * dy);
  },
  /** Branche le tracé des marques à la souris sur la feuille. @param {HTMLElement} conteneur @param {HTMLElement} fond */
  brancher(conteneur, fond) {
    conteneur.addEventListener("pointermove", e => {
      if (this.mode === "gomme") Tableau.apercuGomme(e, 20, 20, fond);
    });
    conteneur.addEventListener("pointerleave", () => Tableau.masquerApercuGomme());
    conteneur.addEventListener("pointerdown", evenement => this.commencer(evenement, conteneur, fond));
  },
  /* un geste avec l'outil pris, de l'appui au relâcher (gestes dans outils-lignes-gestes.js) */
  /** @param {PointerEvent} evenement @param {HTMLElement} conteneur @param {HTMLElement} fond */
  commencer(evenement, conteneur, fond) {
    commencerUnGeste(this, evenement, conteneur, fond);
  },
};
/* en quittant le tableau avec lignages (autre tableau, autre vue), l'outil se pose */
Crochets.sur("tableau:rendu", () => {
  if (Tableau.prefs().type !== "lignes") OutilsLignes.mode = null;
});

export { MARGE_C, OutilsLignes };

/* Tableau avec lignages, outils du dock : Surligneur, Règle (trait droit et fin), Remplir (un interligne), Gomme.
   ↶ ↷ et la corbeille rouge (tout supprimer) sont en haut, communs à tous les tableaux (tableaux/historique.js).
   · Une petite palette de couleurs s'ouvre au-dessus de l'outil pris (Remplir : aussi « interligne » ou « carreau ») ;
   · Surligneur et Règle laissent des marques : prefs.tableau.lignes.marques = [{k:"surl"|"regle", c, p:[[x, y]…]}]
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
   Pourquoi ainsi : le geste (124 lignes dans brancher()) est coupé en commencer, gommer, bouger
     et finir, son état gardé dans un objet G au lieu de variables de fermeture. */
import { Crochets } from "../coeur/crochets.js";
import { DOCK_ICONES } from "../coeur/icones-outils.js";
import { $, el, esc, html } from "../coeur/page.js";
import { Tableau } from "./tableaux.js";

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
const LG_PAL = {
  surl: [
    "rgba(255,221,51,.55)",
    "rgba(120,220,110,.5)",
    "rgba(255,140,190,.5)",
    "rgba(110,190,255,.5)",
    "rgba(255,170,80,.55)",
  ],
  regle: ["#1d2733", "#d23b3b", "#2f6fd6", "#2a8f51", "#e0761e"],
  remplir: LIGNES_COUL,
};
const LG_TUILE = { surl: "lgSurl", regle: "lgRegle", remplir: "lgRemp", gomme: "lgGomme" };
/* où commence un remplissage : au bord pour la marge (clé en « m »), sinon juste après le trait de marge */
function debutDuRemplissage(cle, margeX) {
  if (cle[0] === "m") return 0;
  return margeX ? margeX + 1 : 0;
}
/** Les outils du tableau avec lignages (Surligneur, Règle, Remplir, Gomme) : le dock, la palette, le calque des marques et les gestes. */
const OutilsLignes = {
  mode: null,
  /* un clic sur l'outil allumé le pose */
  choisir(mode) {
    this.mode = this.mode === mode ? null : mode;
    Tableau.outils();
    this.rendre(Tableau.prefs(), $("#tbFond"));
  },
  /** La couleur choisie pour un outil de lignes (ou sa couleur par défaut). */
  couleur(k) {
    const choisie = Tableau.prefs().lignes.coulOutils?.[k],
      carre = LG_PAL[k] || LG_PAL.surl;
    return carre.includes(choisie) ? choisie : carre[0];
  },
  parCarreau() {
    return Tableau.prefs().lignes.remplirPar === "carreau";
  },
  /* Remplir : le choix entre remplir seulement l'interligne cliqué ou tout le carreau */
  choixDuRemplissageHtml() {
    const choisi = this.parCarreau() ? "carreau" : "interligne";
    return `<span class="lgPar">${[
      ["interligne", "Interligne"],
      ["carreau", "Carreau"],
    ]
      .map(
        ([cle, libelle]) =>
          `<button class="${choisi === cle ? "on" : ""}" ` +
          `data-par="${cle}" ` +
          `title="${cle === "carreau" ? "Remplir tout le carreau (4 interlignes)" : "Remplir seulement l'interligne cliqué"}">${esc(libelle)}</button>`
      )
      .join("")}</span>`;
  },
  epaisseurs(geometrie) {
    return { surl: Math.max(8, geometrie.I * 1.05), regle: Math.max(2, Math.min(3.5, geometrie.hauteurLigne * 0.06)) };
  },
  /** Le dessin SVG d'une marque (trait, surlignage, souligné) sur les lignes d'écriture. */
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
  /** Branche les boutons de l'outil de lignes dans le dock. */
  brancherDock(conteneur) {
    // la palette de couleurs de l'outil est refaite à chaque fois : l'ancienne est retirée d'abord
    conteneur.querySelector(".lgPal")?.remove();
    // pas de palette sans outil de couleur actif, ou si sa tuile n'est pas dans le dock
    const pal = LG_PAL[this.mode],
      tuile = this.mode && $("#" + LG_TUILE[this.mode], conteneur);
    if (!pal || !tuile) return;
    // la palette : une pastille par couleur proposée, celle de l'outil est marquée ; l'outil « remplir » a en plus le choix interligne ou carreau
    const teinte = this.couleur(this.mode),
      barre = el(
        "span",
        { class: "lgPal", role: "group", "aria-label": "Couleur de l'outil" },
        pal
          .map(
            couleurProposee =>
              `<button class="echantillonCouleur${couleurProposee === teinte ? " on" : ""}" ` +
              `data-ligne-couleur="${couleurProposee}" style="--sw:${couleurProposee}" title="Cette couleur" ` +
              `aria-label="Couleur"></button>`
          )
          .join("") + (this.mode === "remplir" ? this.choixDuRemplissageHtml() : "")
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
            x => (x.lignes.coulOutils = { ...(x.lignes.coulOutils || {}), [k]: bouton.dataset.ligneCouleur })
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
  bandes(etat, fond) {
    const geometrie = Tableau.geoLignes(etat, fond),
      h = etat.lignes.lignage === "simple" ? geometrie.hauteurLigne : geometrie.I,
      margeX = etat.lignes.marge ? MARGE_C * geometrie.hauteurLigne : 0;
    return { geometrie: geometrie, h, margeX: margeX };
  },
  /* l'endroit cliqué : zone (m : marge, p : page) et rangs des interlignes à remplir */
  cible(etat, fond, x, y) {
    const { geometrie: geometrie, h, margeX: margeX } = this.bandes(etat, fond),
      k = Math.floor((y - geometrie.off) / h);
    if (k < 0 || y > fond.clientHeight) return null;
    const zone = margeX && x < margeX - 1 ? "m" : "p",
      car = this.parCarreau() && h === geometrie.I,
      debutGroupe = car ? Math.floor(k / 4) * 4 : k;
    return { zone: zone, rangs: car ? [debutGroupe, debutGroupe + 1, debutGroupe + 2, debutGroupe + 3] : [k] };
  },
  /* les bandes colorées (dans .tbBandes, sous le modèle écrit) */
  bande(cle, teinte, zone, etat, fond, cls = "") {
    const dessinSvg = Tableau.masqueGomme(
      `<rect x="${zone.x}" y="${zone.y}" width="${zone.w}" height="${zone.h}" fill="${teinte}"/>`,
      etat.lignes.effacements?.[cle],
      "lg-bande-" + cle,
      fond.clientWidth,
      fond.clientHeight,
      zone
    );
    return (
      `<i class="${cls}" style="left:${zone.x}px;width:${zone.w}px;top:${zone.y}px;height:${zone.h}px">` +
      `<svg width="100%" height="100%" viewBox="${zone.x} ${zone.y} ${zone.w} ${zone.h}" preserveAspectRatio="none">${dessinSvg}</svg></i>`
    );
  },
  /** Les zones d'interlignes remplies de couleur. */
  zonesRemplis(etat, fond) {
    const { geometrie: geometrie, h, margeX: margeX } = this.bandes(etat, fond),
      largeur = fond.clientWidth;
    return Object.keys(etat.lignes.remplis || {}).map(cle => {
      const x = debutDuRemplissage(cle, margeX);
      return {
        cle: "r:" + cle,
        couleur: etat.lignes.remplis[cle],
        x,
        y: geometrie.off + +cle.slice(1) * h,
        w: cle[0] === "m" ? margeX - 2 : largeur - x,
        h,
      };
    });
  },
  /** Les bandes de lignes colorées d'un bout à l'autre. */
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
  /** Le HTML des interlignes remplis. */
  htmlRemplis(etat, fond) {
    return this.zonesRemplis(etat, fond)
      .map(zone => this.bande(zone.cle, zone.couleur, zone, etat, fond, "lgR"))
      .join("");
  },
  /** Le HTML des lignes colorées. */
  htmlCouleurs(etat, fond) {
    return this.zonesCouleurs(etat, fond)
      .map(zone => this.bande(zone.cle, zone.couleur, zone, etat, fond))
      .join("");
  },
  /** Remplit de couleur l'interligne cliqué. */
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
      const e = { ...(x.lignes.effacements || {}) };
      cles.forEach(cle => delete e["r:" + cle]);
      x.lignes.effacements = e;
    });
    Tableau.rendreModele(Tableau.prefs(), fond);
  },

  /* ---- le calque des marques, au-dessus du modèle ; il ne prend la souris que pendant qu'un outil est pris ---- */
  rendre(etat, fond) {
    if (!fond || etat.type !== "lignes") return;
    let couche = fond.querySelector(":scope > .lgOut");
    if (!couche) {
      couche = el("div", { class: "lgOut" });
      fond.append(couche);
      this.brancher(couche, fond);
    }
    couche.className = "lgOut" + (this.mode ? " on o-" + this.mode : "");
    const largeur = fond.clientWidth,
      hauteur = fond.clientHeight,
      epaisseur = this.epaisseurs(Tableau.geoLignes(etat, fond));
    const marquesHtml = (etat.lignes.marques || [])
      .map((marque, i) => this.marqueHtml(marque, largeur, hauteur, epaisseur, i))
      .join("");
    couche.innerHTML = html`<svg width="100%" height="100%" viewBox="0 0 ${largeur} ${hauteur}">${html.brut(marquesHtml)}</svg>`;
  },
  /* distance d'un point à un segment (gomme) */
  dist(point, debut, fin) {
    const dx = fin[0] - debut[0],
      dy = fin[1] - debut[1],
      carre = dx * dx + dy * dy,
      k = carre ? Math.max(0, Math.min(1, ((point[0] - debut[0]) * dx + (point[1] - debut[1]) * dy) / carre)) : 0;
    return Math.hypot(point[0] - debut[0] - k * dx, point[1] - debut[1] - k * dy);
  },
  /** Branche le tracé des marques à la souris sur la feuille. */
  brancher(conteneur, fond) {
    conteneur.addEventListener("pointermove", e => {
      if (this.mode === "gomme") Tableau.apercuGomme(e, 20, 20, fond);
    });
    conteneur.addEventListener("pointerleave", () => Tableau.masquerApercuGomme());
    conteneur.addEventListener("pointerdown", evenement => this.commencer(evenement, conteneur, fond));
  },
  /* un geste avec l'outil pris, de l'appui au relâcher : Remplir agit tout de suite ; Surligneur et Règle tracent une
     marque ; la Gomme découpe ce qu'elle touche. G garde l'état du geste (copies des marques, bandes et effacements). */
  commencer(evenement, conteneur, fond) {
    if (!this.mode || evenement.button > 0) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    const etat = Tableau.prefs(),
      rect = fond.getBoundingClientRect(),
      largeur = rect.width,
      hauteur = rect.height,
      mode = this.mode;
    const point = e => [
      Math.max(0, Math.min(largeur, e.clientX - rect.left)),
      Math.max(0, Math.min(hauteur, e.clientY - rect.top)),
    ];
    if (mode === "remplir") {
      const [x, y] = point(evenement);
      return this.remplir(etat, fond, x, y);
    }
    const geometrie = Tableau.geoLignes(etat, fond),
      epaisseur = this.epaisseurs(geometrie);
    const geste = {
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
      coul: this.couleur(mode),
      enCours: null,
    };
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
      this.gommer(geste, geste.pts[0]);
    }
    const bouger = e => {
      if (e.buttons === 0) return fin();
      this.bouger(geste, e);
    };
    /** Termine le geste : lâche le pointeur et enregistre la marque. */
    const fin = e => {
      removeEventListener("pointermove", bouger);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      removeEventListener("blur", fin);
      this.finir(geste, e);
    };
    addEventListener("pointermove", bouger);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
    addEventListener("blur", fin);
  },
  /* la gomme passe de son dernier point à p : les marques et les bandes touchées reçoivent cet effacement */
  gommer(geste, point) {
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
    for (const zone of [...this.zonesRemplis(etat, fond), ...this.zonesCouleurs(etat, fond)])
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
  },
  /* le geste continue : la gomme avance, la règle se cale à l'horizontale ou à la verticale, le surligneur suit */
  bouger(geste, e) {
    const point = geste.pointDansFond(e),
      { mode, pts, W: largeur, H: hauteur } = geste;
    if (mode === "gomme") return this.gommer(geste, point);
    if (mode === "regle") {
      let [departX, departY] = pts[0],
        [x, y] = point;
      if (Math.abs(y - departY) < Math.abs(x - departX) * 0.14) y = departY;
      else if (Math.abs(x - departX) < Math.abs(y - departY) * 0.14) x = departX;
      pts[1] = [x, y];
    } else pts.push(point);
    const trait = { outil: mode, couleur: geste.coul, points: pts.map(([x, y]) => [x / largeur, y / hauteur]) };
    geste.enCours.innerHTML = html.brut(this.marqueHtml(trait, largeur, hauteur, geste.epaisseur));
  },
  /* le geste finit : la marque tracée (plus longue que 3 px) ou les effacements de la gomme sont enregistrés ;
     un geste annulé par le système ne laisse rien */
  finir(geste, e) {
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
          x.lignes.marques = [...(x.lignes.marques || []), { outil: mode, couleur: geste.coul, points: points }];
        });
      }
      return this.rendre(Tableau.prefs(), fond);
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
  },
};
/* en quittant le tableau avec lignages (autre tableau, autre vue), l'outil se pose */
Crochets.sur("tableau:rendu", () => {
  if (Tableau.prefs().type !== "lignes") OutilsLignes.mode = null;
});

export { MARGE_C, OutilsLignes };

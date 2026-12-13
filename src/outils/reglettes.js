/* Réglettes Cuisenaire : réglettes de 1 à 10 sur un tapis d'unités.
   Couche : fonctions (outils/). Emploie aussi tableaux/ (Surcouche.ouvrir : l'encre posée sur le tableau).
   Données : lit et écrit la section « manipuler » des préférences par Manipuler.regler ; rgPrefs borne les réglages
     relus d'un fichier.
   Accroches : s'inscrit à Manipuler (declarerOutil « reglettes ») ; écoute « tbi:change » ; mouvements de
     coeur/physique.js ; Surcouche pour l'encre du tableau.
   Pourquoi ainsi (demandes et décisions d'origine) :
   OUTIL « RÉGLETTES CUISENAIRE » (17 novembre 2026). Fenêtre du menu Outils (Manipuler, outils/manipuler.js), après le Triangle.
   · La boîte (à gauche) : les réglettes de 1 à 10 en escalier, aux couleurs du commerce (1 blanche, 2 rouge, 3 vert
     clair, 4 rose, 5 jaune, 6 vert foncé, 7 noire, 8 marron, 9 bleue, 10 orange) ; « 1 à 5 » pour commencer.
   · Le tapis : une grille d'unités ; une réglette occupe des cases entières (x, y : case de son bout gauche). Prise,
     elle se soulève (ombre plus large), suit le doigt avec un léger retard (ressort amorti) et pivote un peu selon
     l'endroit où on la tient et la direction du geste, comme une baguette qu'on fait glisser sur une table. Une
     silhouette en pointillés montre où elle va se poser : aimantée au bout d'une réglette de la rangée (à moins de
     3/4 d'unité), sinon sur la case la plus proche ; une place prise la décale à la place libre la plus proche.
     Lâchée, elle glisse jusqu'à sa place, se tasse un peu et pousse doucement ses voisines. Lâchée hors du tapis ou
     sur la boîte, elle y retourne en rapetissant.
   · Un train (réglettes bout à bout sur une rangée) se déplace d'un bloc par sa poignée, à sa gauche.
   · Un clic sur la boîte : la réglette vole au bout du dernier train (sinon sur la rangée suivante). Un clic sur une
     réglette posée : son nombre apparaît un instant (nombres cachés).
   · Comparer : chaque rangée se tasse à gauche (glissement en ressort, rangée après rangée) et l'écart avec le plus long
     train apparaît en pointillés, avec sa longueur ; un clic sur l'écart y pose la réglette qui le comble (10 au plus).
   · Escalier : les réglettes de la boîte tombent l'une après l'autre, de la plus petite à la plus grande.
   · Affichage (ligne de réglages) : nombres, marques d'unités (étayage), quadrillage, règle graduée de 0 au bord du
     tapis (un train qui part de 0 projette sa longueur sur la règle : lien avec la demi-droite graduée) ;
     « Écrire les calculs » : 5 + 2 = 7 au bout de chaque train ; en mode TBI, « Écrire » ouvre la surcouche.
   · Mouvements : ressorts amortis, gestes et boucle d'images communs aux outils à manipuler (coeur/physique.js : un
     objet en vol est une simulation de Physique.animer à quatre oscillateurs ; refus : Physique.secouer ; voisines
     poussées : Physique.aimanter). Mouvements réduits (ou mode léger) : tout se pose d'un coup, sans vol ni rebond.
   État : prefs.manipuler.reglettes = {reglettes:[{numero, longueur, x, y}] (numero : numéro propre
   à la réglette), gamme (5 ou 10), afficherNombres, unites, quad, regle, calc, comparer} ; ↶ remet les réglettes (pas l'affichage). Le reste vit en mémoire. */
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { ModeTBI } from "../coeur/mode-tbi.js";
import { Mouv } from "../coeur/animations.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler, MP_DEFAUT } from "./manipuler.js";
import { CUISENAIRE } from "./couleurs-cuisenaire.js";
import { Surcouche } from "../tableaux/surcouche.js";

const REGLETTES = {
  coul: CUISENAIRE.coul,
  texte: CUISENAIRE.texte,
  nom: CUISENAIRE.nom,
  aimant: 0.75,
  max: 150,
  xmax: 60,
  ymax: 30,
};
/** réglages relus et bornés (appelé par mpPrefs) : pas deux réglettes sur une même case, un numéro k par réglette */
function rgPrefs(x) {
  x = { ...MP_DEFAUT.reglettes, ...(x && typeof x === "object" ? x : {}) };
  const ent = (nombre, mini, maxi) => Number.isInteger(nombre) && nombre >= mini && nombre <= maxi,
    occ = new Set(),
    liste = [];
  // chaque réglette relue est contrôlée (valeur de 1 à 10, place dans le tapis) ; celle qui chevauche une autre est ignorée
  for (const reglette of (Array.isArray(x.reglettes) ? x.reglettes : []).slice(0, REGLETTES.max)) {
    if (
      !reglette ||
      !ent(reglette.longueur, 1, 10) ||
      !ent(reglette.x, 0, REGLETTES.xmax) ||
      !ent(reglette.y, 0, REGLETTES.ymax)
    )
      continue;
    const cases = Array.from({ length: reglette.longueur }, (_, i) => reglette.y * 1000 + reglette.x + i);
    if (cases.some(numero => occ.has(numero))) continue;
    cases.forEach(numero => occ.add(numero));
    liste.push({
      numero: ent(reglette.numero, 1, 1e7) ? reglette.numero : 0,
      longueur: reglette.longueur,
      x: reglette.x,
      y: reglette.y,
    });
  }
  // chaque réglette a un numéro unique : un numéro absent ou déjà pris est remplacé par un nouveau, à la suite du plus grand
  const vus = new Set();
  let kmax = 0;
  liste.forEach(reglette => {
    if (reglette.numero && !vus.has(reglette.numero)) {
      vus.add(reglette.numero);
      kmax = Math.max(kmax, reglette.numero);
    } else reglette.numero = 0;
  });
  liste.forEach(reglette => {
    if (!reglette.numero) reglette.numero = ++kmax;
  });
  // la boîte propose les réglettes de 1 à 5 ou de 1 à 10 (gamme) ; le reste sont des réglages d'affichage
  return {
    reglettes: liste,
    gamme: x.gamme === 5 ? 5 : 10,
    afficherNombres: x.afficherNombres !== false,
    unites: !!x.unites,
    quad: x.quad !== false,
    regle: !!x.regle,
    calc: !!x.calc,
    comparer: !!x.comparer,
  };
}
/** Les réglettes (outil de manipulation, dans Manipuler) : poser, assembler, comparer des longueurs. */
const Reglettes = {
  geo: null,
  cachees: new Set(),
  vols: new Set(),
  prise: null,
  _ecarts: new Set(),
  lireReglages() {
    return Manipuler.lireReglages().reglettes;
  },
  regler(modification) {
    Manipuler.regler(manip => modification(manip.reglettes));
  },
  plan() {
    return Manipuler.trouver("reglettes", ".rgPlan");
  },
  zone() {
    return Manipuler.trouver("reglettes", ".rgZone");
  },
  kmax(reglages = this.lireReglages()) {
    return reglages.reglettes.reduce((plusGrand, reglette) => Math.max(plusGrand, reglette.numero), 0);
  },
  piece(valeur, cls = "", attrs = "", style = "") {
    return `<div class="rgR${cls}" style="--rc:${REGLETTES.coul[valeur]};--rt:${REGLETTES.texte[valeur]};--v:${valeur};${style}"${attrs}><span>${valeur}</span></div>`;
  },

  /* ---------- dessin ---------- */
  rendre(contenant) {
    if (!$(".rgZone", contenant)) {
      contenant.innerHTML = `<div class="rgZone" data-tour="manipuler.reglettes"><div class="rgBoite" role="group" aria-label="Boîte de réglettes"></div>
        <div class="rgPlan" role="group" aria-label="Tapis des réglettes"></div></div>`;
      if (!contenant._rgRo) {
        contenant._rgRo = new ResizeObserver(() => {
          if (contenant.isConnected) this.disposer();
        });
        contenant._rgRo.observe(contenant);
      }
    }
    this.boite();
    this.disposer({ flip: true });
  },
  /** Quitte l'outil : les vols en cours se terminent, plus rien n'est caché ni retenu. */
  quitter() {
    [...this.vols].forEach(vol => this.terminer(vol));
    this.cachees.clear();
    this.prise = null;
    this._ecarts.clear();
  },
  /* après ↶ ou « Tout enlever » : les vols en cours se posent d'un coup */
  reprendre() {
    [...this.vols].forEach(vol => this.terminer(vol));
    this.cachees.clear();
  },
  /** Dessine la boîte : une réglette de chaque longueur, à glisser sur le tapis. */
  boite() {
    const boite = Manipuler.trouver("reglettes", ".rgBoite"),
      reglages = this.lireReglages();
    if (!boite) return;
    boite.innerHTML =
      Array.from({ length: reglages.gamme }, (_, i) => i + 1)
        .map(
          valeur =>
            `<button type="button" class="rgPioche" data-v="${valeur}" title="Réglette ${REGLETTES.nom[valeur]} (${valeur}) : la glisser sur le tapis (un clic : au bout du dernier train)" aria-label="Réglette ${REGLETTES.nom[valeur]}, ${valeur}">${this.piece(valeur)}</button>`
        )
        .join("") + `<span class="rgBoiteN">Réglettes</span>`;
    boite
      .querySelectorAll(".rgPioche")
      .forEach(
        pioche => (pioche.onpointerdown = evenement => this.saisir(evenement, { v: +pioche.dataset.v, pioche }))
      );
  },
  /* taille d'une unité : tout le contenu tient (20 unités sur 8 rangées au moins), la règle en dessous */
  mesurer() {
    const plan = this.plan(),
      reglages = this.lireReglages();
    if (!plan) return null;
    const largeur = plan.clientWidth,
      hauteur = plan.clientHeight,
      bas = reglages.regle ? 1.7 : 0;
    const xMax = Math.max(20, ...reglages.reglettes.map(reglette => reglette.x + reglette.longueur)),
      yMax = Math.max(8, ...reglages.reglettes.map(reglette => reglette.y + 1));
    const unite = Math.max(14, Math.min(88, Math.floor(Math.min(largeur / (xMax + 1), hauteur / (yMax + 1 + bas)))));
    const colonnes = Math.max(xMax, Math.floor(largeur / unite - 1)),
      rows = Math.max(yMax, Math.floor(hauteur / unite - 1 - bas));
    return {
      unite: unite,
      cols: colonnes,
      rows,
      bas,
      origineX: Math.round((largeur - colonnes * unite) / 2),
      origineY: Math.round((hauteur - (rows + bas) * unite) / 2),
    };
  },
  /* les trains : réglettes bout à bout sur une rangée, de gauche à droite */
  trains(reglages = this.lireReglages()) {
    const rangs = new Map(),
      out = [];
    reglages.reglettes.forEach(reglette => {
      if (!rangs.has(reglette.y)) rangs.set(reglette.y, []);
      rangs.get(reglette.y).push(reglette);
    });
    rangs.forEach((rangee, indice) => {
      rangee.sort((premier, second) => premier.x - second.x);
      let train = null;
      rangee.forEach(reglette => {
        if (train && reglette.x === train.x + train.len) {
          train.ks.push(reglette.numero);
          train.vs.push(reglette.longueur);
          train.len += reglette.longueur;
        } else {
          train = { y: indice, x: reglette.x, len: reglette.longueur, ks: [reglette.numero], vs: [reglette.longueur] };
          out.push(train);
        }
      });
    });
    return out;
  },
  /* écarts (Comparer) : rangées d'un seul train, parties du même bout que le plus long */
  ecarts(trains) {
    const n = new Map();
    trains.forEach(train => n.set(train.y, (n.get(train.y) || 0) + 1));
    const seuls = trains.filter(train => n.get(train.y) === 1);
    if (seuls.length < 2) return [];
    const ref = seuls.reduce((plusLong, train) => (train.len > plusLong.len ? train : plusLong));
    return seuls
      .filter(train => train !== ref && train.x === ref.x && train.len < ref.len)
      .map(train => ({ x: train.x + train.len, y: train.y, v: ref.len - train.len }));
  },
  /* redessine le tapis ; flip : les réglettes déjà là glissent de leur ancienne place à la nouvelle (↶, Comparer, zoom) */
  disposer({ flip = false, parRang = false } = {}) {
    const plan = this.plan(),
      zone = this.zone(),
      reglages = this.lireReglages();
    if (!plan || !zone) return;
    const geometrie = (this.geo = this.mesurer()),
      { unite: unite } = geometrie;
    const uBoite = Math.max(12, Math.min(30, Math.floor((zone.clientHeight - 80) / (reglages.gamme * 1.34))));
    zone.style.setProperty("--u", unite + "px");
    zone.style.setProperty("--ru", uBoite + "px");
    zone.style.setProperty("--rgN", reglages.gamme);
    zone.classList.toggle("nb", reglages.afficherNombres);
    zone.classList.toggle("unites", reglages.unites);
    plan.classList.toggle("regletteQuadrille", reglages.quad);
    const anim = flip && !Mouv.reduit(),
      avant = new Map(),
      anciens = new Map();
    plan.querySelectorAll(".rgR[data-k]").forEach(element => {
      anciens.set(+element.dataset.k, element);
      if (anim) avant.set(+element.dataset.k, element.getBoundingClientRect());
    });
    const trains = this.trains(reglages),
      ecarts = reglages.comparer ? this.ecarts(trains) : [];
    plan.innerHTML = this.tapisHtml(geometrie, reglages, trains, ecarts);
    if (anim) {
      this.jouerGlissements(plan, reglages, avant, parRang);
      this.jouerRetraits(plan, reglages, anciens);
    }
    this.jouerEcarts(plan, ecarts, parRang);
    this.brancher(plan, trains);
  },
  /* le HTML du tapis : grille, règle, écarts, réglettes, poignées des trains, calculs */
  tapisHtml(geometrie, reglages, trains, ecarts) {
    const { unite: unite, origineX: origineX, origineY: origineY, cols: colonnes, rows } = geometrie,
      versEcranX = x => origineX + x * unite,
      versEcranY = y => origineY + y * unite;
    // la grille d'unités, en fond
    let h = `<div class="rgGrille" style="left:${origineX}px;top:${origineY}px;width:${colonnes * unite}px;height:${rows * unite}px"></div>`;
    // la règle graduée, si elle est demandée
    if (reglages.regle) h += this.regle(geometrie, trains);
    // les écarts du mode Comparer : un bouton en pointillés par rangée, où l'on clique pour poser la réglette qui comble
    h += ecarts
      .map(
        ecart =>
          `<button type="button" class="rgEcart" data-x="${ecart.x}" data-y="${ecart.y}" data-v="${ecart.v}" style="left:${versEcranX(ecart.x) + 1}px;top:${versEcranY(ecart.y) + 1.5}px;width:${ecart.v * unite - 2}px;height:${unite - 3}px" title="Écart : ${ecart.v}. Un clic : la réglette qui le comble" aria-label="Écart de ${ecart.v}"><span>${reglages.afficherNombres ? ecart.v : "?"}</span></button>`
      )
      .join("");
    // les réglettes ; celle qu'on tient en main reste dans la page mais cachée (« pris »)
    h += reglages.reglettes
      .map(reglette =>
        this.piece(
          reglette.longueur,
          this.cachees.has(reglette.numero) ? " pris" : "",
          ` data-k="${reglette.numero}" role="img" aria-label="Réglette ${REGLETTES.nom[reglette.longueur]}${reglages.afficherNombres ? ", " + reglette.longueur : ""}"`,
          `left:${versEcranX(reglette.x) + 1}px;top:${versEcranY(reglette.y) + 1.5}px;width:${reglette.longueur * unite - 2}px`
        )
      )
      .join("");
    // une poignée à gauche de chaque train (au moins deux réglettes) pour le déplacer d'un bloc
    h += trains
      .filter(train => train.ks.length > 1)
      .map(
        train =>
          `<div class="rgPoignee${train.ks.some(cle => this.cachees.has(cle)) ? " pris" : ""}" data-y="${train.y}" data-x="${train.x}" style="left:${versEcranX(train.x) - unite * 0.42}px;top:${versEcranY(train.y) + 1.5}px;height:${unite - 3}px" title="Déplacer tout le train"></div>`
      )
      .join("");
    // « Écrire les calculs » : la somme au bout de chaque train, sauf celui qu'on déplace
    if (reglages.calc)
      h += trains
        .filter(train => train.ks.length > 1 && !train.ks.some(cle => this.cachees.has(cle)))
        .map(
          train =>
            `<div class="rgCalc" style="left:${versEcranX(train.x + train.len + (ecarts.find(ecart => ecart.y === train.y)?.v || 0)) + unite * 0.22}px;top:${versEcranY(train.y) + 1.5}px;height:${unite - 3}px">${train.vs.join(" + ")} = ${train.len}</div>`
        )
        .join("");
    // la silhouette en pointillés qui montre où la réglette va se poser
    h += `<div class="rgFantome"></div>`;
    return h;
  },
  /* glissements (FLIP) : de l'ancienne place à la nouvelle ; une réglette en vol n'est pas concernée */
  jouerGlissements(plan, reglages, avant, parRang) {
    const ressort = Physique.courbe({ k: 17, zeta: 0.5, x: 1, duree: 560 }); // même ressort que Physique.aimanter
    plan.querySelectorAll(".rgR[data-k]").forEach(element => {
      const k = +element.dataset.k,
        avantCadre = avant.get(k);
      if (!avantCadre || this.cachees.has(k)) return;
      const apresCadre = element.getBoundingClientRect();
      const dx = avantCadre.left - apresCadre.left,
        dy = avantCadre.top - apresCadre.top,
        echelleX = avantCadre.width / (apresCadre.width || 1),
        echelleY = avantCadre.height / (apresCadre.height || 1);
      if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(echelleX - 1) < 0.01 && Math.abs(echelleY - 1) < 0.01) return;
      const reglette = reglages.reglettes.find(candidate => candidate.numero === k);
      element.animate(
        ressort.map(progres => ({
          transform: `translate(${(dx * progres).toFixed(2)}px, ${(dy * progres).toFixed(2)}px) scale(${1 + (echelleX - 1) * progres}, ${1 + (echelleY - 1) * progres})`,
          transformOrigin: "0 0",
        })),
        { duration: 560, delay: parRang && reglette ? Math.min(400, reglette.y * 45) : 0, fill: "backwards" }
      );
    });
  },
  /* réglettes retirées (corbeille, ↶) : elles s'effacent en rapetissant */
  jouerRetraits(plan, reglages, anciens) {
    anciens.forEach((ancien, indice) => {
      if (reglages.reglettes.some(reglette => reglette.numero === indice) || this.cachees.has(indice)) return;
      ancien.classList.add("reglettePartagee");
      plan.append(ancien);
      ancien.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(.6)" },
        ],
        { duration: 240, easing: "ease-in", fill: "forwards" }
      ).onfinish = () => ancien.remove();
    });
  },
  /* écarts qui apparaissent : ils se déroulent depuis le bout du train */
  jouerEcarts(plan, ecarts, parRang) {
    const vus = new Set(ecarts.map(ecart => `${ecart.x},${ecart.y},${ecart.v}`));
    if (!Mouv.reduit())
      plan.querySelectorAll(".rgEcart").forEach((bouton, i) => {
        if (this._ecarts.has(`${bouton.dataset.x},${bouton.dataset.y},${bouton.dataset.v}`)) return;
        bouton.animate(
          [
            { opacity: 0, transform: "scaleX(.15)", transformOrigin: "0 50%" },
            { opacity: 1, transform: "none", transformOrigin: "0 50%" },
          ],
          { duration: 420, delay: (parRang ? 420 : 0) + i * 50, easing: Mouv.ressort, fill: "backwards" }
        );
      });
    this._ecarts = vus;
  },
  /* règle graduée sous le tapis, de 0 au bord (demi-droite) ; un train parti de 0 y projette sa longueur */
  regle(geometrie, trains) {
    const { unite: unite, origineX: origineX, origineY: origineY, cols: colonnes, rows } = geometrie,
      yRegle = origineY + rows * unite + unite * 0.45,
      w = colonnes * unite,
      taillePolice = Math.max(10, Math.round(unite * 0.4)),
      tous = unite >= 24;
    let balise =
      `<svg class="rgRegle" style="left:${origineX - unite * 0.6}px;top:${yRegle - 4}px" width="${w + unite * 1.2}" height="${unite * 1.25}" viewBox="${-unite * 0.6} -4 ${w + unite * 1.2} ${unite * 1.25}" aria-hidden="true">` +
      `<path d="M0 0H${w + unite * 0.45}"/><path class="regletteFleche" d="M${w + unite * 0.22} ${-unite * 0.14}L${w + unite * 0.46} 0L${w + unite * 0.22} ${unite * 0.14}"/>`;
    for (let i = 0; i <= colonnes; i++) {
      const grande = i % 5 === 0;
      balise += `<path class="${grande ? "g" : ""}" d="M${i * unite} 0v${unite * (grande ? 0.3 : 0.17)}"/>`;
      if (grande || tous)
        balise += `<text x="${i * unite}" y="${unite * 0.3 + taillePolice + 2}" font-size="${taillePolice}" class="${grande ? "g" : ""}">${i}</text>`;
    }
    balise += `</svg>`;
    return (
      balise +
      trains
        .filter(train => train.x === 0)
        .map(train => {
          const x = origineX + train.len * unite,
            y = origineY + train.y * unite + unite - 1.5;
          return `<div class="rgProj" style="left:${x - 1}px;top:${y}px;height:${Math.max(0, yRegle - y)}px"></div><div class="rgProjPt" style="left:${x}px;top:${yRegle}px"></div>`;
        })
        .join("")
    );
  },
  /** Branche les réglettes, leurs poignées de train et les écarts du tapis. */
  brancher(plan, trains) {
    plan
      .querySelectorAll(".rgR[data-k]")
      .forEach(element => (element.onpointerdown = evenement => this.saisir(evenement, { ks: [+element.dataset.k] })));
    plan.querySelectorAll(".rgPoignee").forEach(
      poignee =>
        (poignee.onpointerdown = evenement => {
          const train = trains.find(train => train.y === +poignee.dataset.y && train.x === +poignee.dataset.x);
          if (train) this.saisir(evenement, { ks: train.ks });
        })
    );
    plan
      .querySelectorAll(".rgEcart")
      .forEach(
        bouton => (bouton.onclick = () => this.combler(+bouton.dataset.x, +bouton.dataset.y, +bouton.dataset.v))
      );
  },

  /* ---------- places ---------- */
  /* une place libre pour une longueur len, la plus proche de (fx, fy) (en unités, bout gauche) : aimantée au bout
     d'une réglette de la rangée, sinon la case la plus proche ; prise : la place libre la plus proche (rangée, puis voisines) */
  place(len, versX, versY, ign = []) {
    const reglages = this.lireReglages(),
      geometrie = this.geo;
    if (!geometrie) return null;
    const autres = reglages.reglettes.filter(reglette => !ign.includes(reglette.numero));
    /** Vrai quand la réglette de longueur « len » tient à la case (x, y) sans en recouvrir une autre. */
    const libre = (x, y) =>
      x >= 0 &&
      x + len <= geometrie.cols &&
      y >= 0 &&
      y < geometrie.rows &&
      !autres.some(reglette => reglette.y === y && reglette.x < x + len && x < reglette.x + reglette.longueur);
    const y = Math.max(0, Math.min(geometrie.rows - 1, Math.round(versY)));
    let x = Math.round(versX),
      ecartMin = REGLETTES.aimant;
    autres
      .filter(reglette => reglette.y === y)
      .forEach(reglette => {
        for (const bout of [reglette.x + reglette.longueur, reglette.x - len]) {
          const ecart = Math.abs(bout - versX);
          if (ecart < ecartMin) {
            ecartMin = ecart;
            x = bout;
          }
        }
      });
    x = Math.max(0, Math.min(geometrie.cols - len, x));
    const sens = versX >= x ? [1, -1] : [-1, 1];
    for (const dy of [0, 1, -1, 2, -2])
      for (let decalage = 0; decalage <= 5; decalage++)
        for (const signe of sens) {
          const xEssai = Math.max(0, Math.min(geometrie.cols - len, x + signe * decalage));
          if (libre(xEssai, y + dy)) return { x: xEssai, y: y + dy };
        }
    return null;
  },
  /* la première place libre en lisant le tapis (rangée après rangée) */
  premiere(len, rangeeDepart = 0) {
    const geometrie = this.geo,
      reglages = this.lireReglages();
    if (!geometrie) return null;
    for (let y = rangeeDepart; y <= REGLETTES.ymax; y++)
      for (let x = 0; x + len <= geometrie.cols; x++)
        if (
          !reglages.reglettes.some(
            reglette => reglette.y === y && reglette.x < x + len && x < reglette.x + reglette.longueur
          )
        )
          return { x, y };
    return null;
  },
  /* coordonnées d'écran du bout gauche de la case (x, y) */
  ecran(x, y) {
    const cadre = this.plan().getBoundingClientRect(),
      geometrie = this.geo;
    return [
      cadre.left + geometrie.origineX + x * geometrie.unite + 1,
      cadre.top + geometrie.origineY + y * geometrie.unite + 1.5,
    ];
  },

  /* ---------- objets en vol : quatre ressorts amortis (position x et y, taille, inclinaison), simulation menée par la
     boucle d'images commune (Physique.animer) ---------- */
  creerVol({ pieces, priseX: prisX, priseY: prisY, x, y, echelle: echelle = 1, ks: numeros = null }) {
    const unite = this.geo.unite,
      len = pieces.reduce((maximum, morceau) => Math.max(maximum, morceau.dx + morceau.v), 0),
      reglages = this.lireReglages(),
      moteur = Physique;
    const e = el(
      "div",
      {
        class: "rgVol" + (reglages.afficherNombres ? " nb" : "") + (reglages.unites ? " unites" : ""),
        "aria-hidden": "true",
      },
      pieces
        .map(morceau =>
          this.piece(morceau.v, "", "", `left:${morceau.dx * unite + 1}px;top:1.5px;width:${morceau.v * unite - 2}px`)
        )
        .join("")
    );
    Object.assign(e.style, {
      width: len * unite + "px",
      height: unite + "px",
      transformOrigin: `${prisX}px ${prisY}px`,
    });
    e.style.setProperty("--u", unite + "px");
    document.body.append(e);
    const vol = {
      e,
      pieces,
      len,
      unite: unite,
      priseX: prisX,
      priseY: prisY,
      ks: numeros,
      mode: "glisse",
      instantDepart: performance.now(),
      fin: null,
      ressortX: moteur.oscillateur({ k: 38, zeta: 0.9, x }),
      ressortY: moteur.oscillateur({ k: 38, zeta: 0.9, x: y }),
      ressortEchelle: moteur.oscillateur({ k: 26, zeta: 0.55, x: echelle }),
      ressortRotation: moteur.oscillateur({ k: 14, zeta: 0.5 }),
    };
    this.cibler(vol, x, y, echelle);
    vol.sim = {
      /** Un pas de la simulation : les ressorts avancent de « duree » secondes. */
      pas: duree => {
        vol.ressortX.pas(duree);
        vol.ressortY.pas(duree);
        vol.ressortEchelle.pas(duree);
        vol.ressortRotation.cible = this.pousse(vol);
        vol.ressortRotation.pas(duree);
      },
      dessiner: () => this.dessinerVol(vol),
      repos: () => vol.mode !== "glisse" && (this.calme(vol) || performance.now() - vol.instantDepart > 1400),
      /* posé (fin du vol, ou mouvements réduits) : un vol qui n'est plus tenu se termine */
      figer: () => {
        vol.ressortX.figer();
        vol.ressortY.figer();
        vol.ressortEchelle.figer();
        vol.ressortRotation.cible = 0;
        vol.ressortRotation.figer();
        if (vol.mode !== "glisse") queueMicrotask(() => this.terminer(vol));
      },
      vivant: () => vol.e.isConnected,
    };
    this.vols.add(vol);
    this.dessinerVol(vol);
    return vol;
  },
  /** Change la position (et la taille) visées par le vol. */
  cibler(vol, x, y, echelle) {
    vol.ressortX.cible = x;
    vol.ressortY.cible = y;
    if (echelle != null) vol.ressortEchelle.cible = echelle;
  },
  /* lâché : un ressort un peu plus souple qui dépasse légèrement sa place */
  poser(vol) {
    vol.mode = "pose";
    vol.instantDepart = performance.now();
    for (const ressort of [vol.ressortX, vol.ressortY]) {
      ressort.k = 19;
      ressort.zeta = 0.64;
    }
  },
  /* position du coin haut gauche pour que, à la taille sc, l'objet commence en (l, t) */
  coin(vol, gauche, haut, echelle) {
    return [gauche - vol.priseX * (1 - echelle), haut - vol.priseY * (1 - echelle)];
  },
  dessinerVol(vol) {
    vol.e.style.transform = `translate(${vol.ressortX.x}px, ${vol.ressortY.x}px) rotate(${vol.ressortRotation.x}rad) scale(${vol.ressortEchelle.x})`;
    vol.e.classList.toggle("haut", vol.mode === "glisse");
  },
  /* inclinaison visée : le frottement sur la table fait traîner la partie qu'on ne tient pas (9° au plus) */
  pousse(vol) {
    if (vol.mode !== "glisse") return 0;
    const longueur = vol.len * vol.unite,
      centreX = longueur / 2 - vol.priseX,
      centreY = vol.unite / 2 - vol.priseY;
    return Math.max(
      -0.17,
      Math.min(0.17, -(centreX * vol.ressortY.v - centreY * vol.ressortX.v) / (Math.max(longueur, vol.unite) * 3600))
    );
  },
  /** Vrai quand le vol a pratiquement fini de bouger. */
  calme(vol) {
    return (
      Math.hypot(vol.ressortX.cible - vol.ressortX.x, vol.ressortY.cible - vol.ressortY.x) < 0.6 &&
      Math.hypot(vol.ressortX.v, vol.ressortY.v) < 30 &&
      vol.ressortEchelle.repos(0.01, 0.08) &&
      Math.abs(vol.ressortRotation.x) < 0.004 &&
      Math.abs(vol.ressortRotation.v) < 0.04
    );
  },
  /* fin d'un vol : l'objet disparaît, ce qu'il représentait se montre (ou est rangé) */
  terminer(vol) {
    if (!this.vols.delete(vol)) return;
    Physique.arreter(vol.sim);
    vol.e.remove();
    if (this.prise === vol) this.prise = null;
    vol.fin?.();
  },
  /* faire voler une réglette déjà posée (clé k) depuis un élément de la boîte jusqu'à sa place */
  voler(k, origine, elan = -650) {
    const plan = this.plan(),
      e = plan?.querySelector(`.rgR[data-k="${k}"]`),
      reglette = this.lireReglages().reglettes.find(candidate => candidate.numero === k);
    const montrer = () => this.atterrir([k]);
    if (!e || !reglette || Mouv.reduit() || !origine?.isConnected) return montrer();
    const cadre = origine.getBoundingClientRect(),
      unite = this.geo.unite,
      echelle = Math.min(1, cadre.width / (reglette.longueur * unite)),
      prisX = (reglette.longueur * unite) / 2,
      prisY = unite / 2;
    const vol = this.creerVol({
      pieces: [{ v: reglette.longueur, dx: 0 }],
      priseX: prisX,
      priseY: prisY,
      x: 0,
      y: 0,
      echelle: echelle,
      ks: [k],
    });
    [vol.ressortX.x, vol.ressortY.x] = this.coin(vol, cadre.left, cadre.top, echelle);
    vol.ressortY.v = elan;
    vol.ressortX.v = 120;
    const [ecranX, ecranY] = this.ecran(reglette.x, reglette.y);
    this.cibler(vol, ecranX - 1, ecranY - 1.5, 1);
    this.poser(vol);
    vol.fin = montrer;
    this.dessinerVol(vol);
    Physique.animer(vol.sim);
  },

  /* ---------- glisser-déposer ---------- */
  saisir(evenement, source) {
    if (evenement.button > 0) return;
    evenement.preventDefault();
    const departX = evenement.clientX,
      departY = evenement.clientY,
      departT = performance.now();
    let parti = false;
    /** Pendant le geste : la souris a-t-elle assez bougé pour que le glissement commence ? */
    const bouge = e => {
      if (!parti && Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
      if (!parti) {
        parti = true;
        if (!this.partir(source, departX, departY)) return finir();
      }
      this.suivre(e.clientX, e.clientY);
    };
    /** Le glissement commence : les réglettes se cachent du tapis et un vol les remplace. */
    const finir = () => {
      removeEventListener("pointermove", bouge);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
    };
    /** Fin du geste : un simple clic envoie la réglette ; sinon le vol est lâché. */
    const fin = e => {
      finir();
      if (!parti) {
        if (e.type === "pointerup" && performance.now() - departT < 600) {
          if (source.ks) this.montrer(source.ks[0]);
          else this.ajouter(source.v, source.pioche);
        }
        return;
      }
      if (this.prise) this.lacher(e.type === "pointerup" ? e.clientX : null, e.clientY);
    };
    addEventListener("pointermove", bouge);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },
  /** Commence un vol depuis un point de l'écran : la réglette de la boîte, ou celles du tapis désignées par «
   *  source ». */
  partir(source, departX, departY) {
    // un seul vol à la fois : le précédent est terminé d'abord
    if (this.prise) this.terminer(this.prise);
    const reglages = this.lireReglages(),
      geometrie = this.geo,
      plan = this.plan();
    if (!geometrie || !plan) return false;
    let vol;
    // on prend sur le tapis une réglette ou tout un train : rangées de gauche à droite, chacune avec son écart à la première
    if (source.ks) {
      const choisies = source.ks
        .map(cle => reglages.reglettes.find(reglette => reglette.numero === cle))
        .filter(Boolean)
        .sort((premier, second) => premier.x - second.x);
      if (!choisies.length) return false;
      const [ecranX, ecranY] = this.ecran(choisies[0].x, choisies[0].y);
      vol = this.creerVol({
        pieces: choisies.map(reglette => ({ v: reglette.longueur, dx: reglette.x - choisies[0].x })),
        priseX: departX - ecranX + 1,
        priseY: departY - ecranY + 1.5,
        x: ecranX - 1,
        y: ecranY - 1.5,
        ks: choisies.map(reglette => reglette.numero),
      });
      // pendant le vol, les réglettes prises sont cachées sur le tapis (« pris »)
      vol.ks.forEach(cle => this.cachees.add(cle));
      vol.ks.forEach(cle => plan.querySelector(`.rgR[data-k="${cle}"]`)?.classList.add("pris"));
      // la poignée de cette rangée et tous les calculs du tapis sont cachés aussi
      plan.querySelectorAll(".rgPoignee, .rgCalc").forEach(element => {
        if (+element.dataset.y === choisies[0].y || element.classList.contains("rgCalc")) element.classList.add("pris");
      });
    } else {
      // on prend une réglette neuve dans la boîte : le vol part à l'échelle de la boîte (au plus 1), et la boîte fait un petit pincement
      const cadre = source.pioche.getBoundingClientRect(),
        echelle = Math.min(1, cadre.width / (source.v * geometrie.unite));
      const prisX = (departX - cadre.left) / echelle,
        prisY = (departY - cadre.top) / echelle;
      vol = this.creerVol({
        pieces: [{ v: source.v, dx: 0 }],
        priseX: prisX,
        priseY: prisY,
        x: departX - prisX,
        y: departY - prisY,
        echelle: echelle,
      });
      source.pioche.animate?.([{ scale: "1" }, { scale: ".92" }, { scale: "1" }], { duration: 220 });
    }
    // la réglette tenue grossit un peu, sauf avec les mouvements réduits
    vol.ressortEchelle.cible = Mouv.reduit() ? 1 : 1.06;
    this.prise = vol;
    Physique.animer(vol.sim);
    return true;
  },
  /* la réglette suit le doigt ; la silhouette montre sa place ; la boîte s'éclaire si on va l'y ranger */
  suivre(ecranX, ecranY) {
    const vol = this.prise;
    if (!vol) return;
    this.cibler(vol, ecranX - vol.priseX, ecranY - vol.priseY);
    Physique.animer(vol.sim); // mouvements réduits : posée tout de suite sous le doigt
    const cible = this.viser(vol, ecranX, ecranY);
    this.fantome(cible, vol);
    /* la boîte s'éclaire si on va y ranger la réglette (prise sur le tapis, ou sortie de la boîte puis revenue) */
    const surBoite = !!document.elementFromPoint(ecranX, ecranY)?.closest?.(".rgBoite");
    if (!surBoite) vol.sorti = true;
    Manipuler.trouver("reglettes", ".rgBoite")?.classList.toggle("vise", !cible && surBoite && !!(vol.ks || vol.sorti));
  },
  dansPlan(ecranX, ecranY) {
    const cadre = this.plan()?.getBoundingClientRect();
    return !!cadre && ecranX >= cadre.left && ecranX <= cadre.right && ecranY >= cadre.top && ecranY <= cadre.bottom;
  },
  /* place visée : le doigt est sur le tapis */
  viser(vol, ecranX, ecranY) {
    const plan = this.plan(),
      geometrie = this.geo;
    if (!plan || !geometrie || !this.dansPlan(ecranX, ecranY)) return null;
    const cadre = plan.getBoundingClientRect();
    return this.place(
      vol.len,
      (ecranX - vol.priseX - cadre.left - geometrie.origineX) / geometrie.unite,
      (ecranY - vol.priseY - cadre.top - geometrie.origineY) / geometrie.unite,
      vol.ks || []
    );
  },
  /** Montre (ou cache) le fantôme de la place visée. */
  fantome(cible, vol) {
    const fantomeEl = Manipuler.trouver("reglettes", ".rgFantome");
    if (!fantomeEl) return;
    if (!cible) {
      fantomeEl.classList.remove("on");
      return;
    }
    const geometrie = this.geo,
      x = geometrie.origineX + cible.x * geometrie.unite + 1,
      y = geometrie.origineY + cible.y * geometrie.unite + 1.5,
      w = vol.len * geometrie.unite - 2,
      neuf = !fantomeEl.classList.contains("on");
    fantomeEl.style.setProperty("--rc", REGLETTES.coul[vol.pieces[0].v]);
    if (neuf) fantomeEl.style.transition = "none";
    Object.assign(fantomeEl.style, { translate: `${x}px ${y}px`, width: w + "px" });
    if (neuf) {
      void fantomeEl.offsetWidth;
      fantomeEl.style.transition = "";
    }
    fantomeEl.classList.add("on");
  },
  /** Le vol est lâché : il se pose sur la place visée, sinon il retourne dans la boîte. */
  lacher(ecranX, ecranY) {
    const vol = this.prise;
    if (!vol) return;
    const cible = ecranX == null ? null : this.viser(vol, ecranX, ecranY),
      boite = Manipuler.trouver("reglettes", ".rgBoite");
    boite?.classList.remove("vise");
    this.fantome(null, vol);
    this.poser(vol);
    if (!vol.ks && !cible) vol.mode = "retour";
    this.prise = null;
    if (!cible && vol.ks && ecranX != null && this.dansPlan(ecranX, ecranY)) {
      /* sur le tapis mais sans place libre à cet endroit : elle revient où elle était */
      const reglages = this.lireReglages(),
        reglette = reglages.reglettes.find(candidate => candidate.numero === vol.ks[0]);
      if (reglette) {
        const [ecranX, ecranY] = this.ecran(reglette.x, reglette.y),
          echelle = this.geo.unite / vol.unite,
          numeros = vol.ks;
        this.cibler(vol, ...this.coin(vol, ecranX - 1, ecranY - 1.5, echelle), echelle);
        vol.fin = () => {
          this.atterrir(numeros);
          Physique.secouer(this.plan()?.querySelector(`.rgR[data-k="${numeros[0]}"]`), { amplitude: 6 });
        };
        toast("Pas de place libre à cet endroit.", "warn");
        Physique.animer(vol.sim);
        return;
      }
    }
    if (cible) {
      const numeros = vol.ks || vol.pieces.map((_, i) => this.kmax() + 1 + i);
      this.regler(reglages => {
        reglages.reglettes = reglages.reglettes.filter(reglette => !numeros.includes(reglette.numero));
        vol.pieces.forEach((morceau, i) =>
          reglages.reglettes.push({ numero: numeros[i], longueur: morceau.v, x: cible.x + morceau.dx, y: cible.y })
        );
      });
      vol.ks = numeros;
      numeros.forEach(numero => this.cachees.add(numero));
      this.disposer({ flip: true });
      Manipuler.acts("reglettes");
      const [ecranX, ecranY] = this.ecran(cible.x, cible.y),
        echelle = this.geo.unite / vol.unite;
      this.cibler(vol, ...this.coin(vol, ecranX - 1, ecranY - 1.5, echelle), echelle);
      vol.fin = () => this.atterrir(numeros);
    } else if (vol.ks) {
      /* lâchée hors du tapis ou sur la boîte : rangée */
      const numeros = vol.ks;
      this.regler(reglages => {
        reglages.reglettes = reglages.reglettes.filter(reglette => !numeros.includes(reglette.numero));
      });
      numeros.forEach(numero => this.cachees.delete(numero));
      this.disposer({ flip: true });
      Manipuler.acts("reglettes");
      vol.mode = "retour";
      this.ranger(vol);
    } else this.ranger(vol);
    Physique.animer(vol.sim);
  },
  /* retour dans la boîte : vers la réglette de même longueur (ou le milieu de la boîte), en rapetissant et s'effaçant */
  ranger(vol) {
    const boite = Manipuler.trouver("reglettes", ".rgBoite"),
      pioche = boite?.querySelector(`.rgPioche[data-v="${vol.pieces[0].v}"]`),
      cadre = (vol.pieces.length === 1 && pioche ? pioche : boite)?.getBoundingClientRect();
    if (!cadre) {
      vol.ressortEchelle.cible = 0.3;
      return;
    }
    const echelle = Math.max(0.15, Math.min(1, cadre.width / (vol.len * vol.unite)));
    this.cibler(
      vol,
      ...this.coin(
        vol,
        cadre.left + (cadre.width - vol.len * vol.unite * echelle) / 2,
        cadre.top + (cadre.height - vol.unite * echelle) / 2,
        echelle
      ),
      echelle
    );
    if (!Mouv.reduit())
      vol.e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], {
        duration: 520,
        fill: "forwards",
      });
    /** Fin du vol de retour : la réglette disparaît. */
    vol.fin = () => {
      if (pioche && !Mouv.reduit())
        pioche.animate([{ translate: "0 0" }, { translate: "4px 0" }, { translate: "0 0" }], {
          duration: 240,
          easing: "ease-out",
        });
    };
  },
  /* à l'arrivée : la réglette se tasse puis se détend ; ses voisines de rangée sont poussées un instant */
  atterrir(numeros) {
    const plan = this.plan(),
      reglages = this.lireReglages();
    numeros.forEach(numero => this.cachees.delete(numero));
    if (!plan) return;
    /* calculs et poignées du train : redessinés une fois la réglette posée */
    if (
      reglages.calc ||
      this.trains(reglages).some(train => train.ks.length > 1 && train.ks.some(cle => numeros.includes(cle)))
    )
      this.disposer();
    const els = numeros.map(numero => plan.querySelector(`.rgR[data-k="${numero}"]`)).filter(Boolean);
    els.forEach(element => element.classList.remove("pris"));
    plan.querySelectorAll(".rgPoignee.pris, .rgCalc.pris").forEach(element => element.classList.remove("pris"));
    if (Mouv.reduit()) return;
    els.forEach(element =>
      element.animate(
        [
          { transform: "scale(1.03, .82)", transformOrigin: "50% 100%" },
          { transform: "scale(.99, 1.05)", transformOrigin: "50% 100%", offset: 0.5 },
          { transform: "none", transformOrigin: "50% 100%" },
        ],
        { duration: 320, easing: "ease-out" }
      )
    );
    const choisies = numeros
      .map(numero => reglages.reglettes.find(reglette => reglette.numero === numero))
      .filter(Boolean);
    if (!choisies.length) return;
    const y = choisies[0].y,
      debutX = Math.min(...choisies.map(reglette => reglette.x)),
      finX = Math.max(...choisies.map(reglette => reglette.x + reglette.longueur));
    reglages.reglettes
      .filter(
        reglette =>
          reglette.y === y &&
          !numeros.includes(reglette.numero) &&
          (reglette.x + reglette.longueur === debutX || reglette.x === finX)
      )
      .forEach(reglette => {
        const sens = reglette.x === finX ? 1 : -1;
        Physique.aimanter(plan.querySelector(`.rgR[data-k="${reglette.numero}"]`), sens * 5, 0, { duree: 360 });
      });
  },

  /* ---------- gestes ---------- */
  /* un clic sur la boîte : au bout du dernier train s'il reste de la place, sinon la première place libre en dessous */
  ajouter(valeur, pioche) {
    const reglages = this.lireReglages(),
      trains = this.trains(reglages),
      geometrie = this.geo;
    if (!geometrie) return;
    let placeChoisie = null;
    if (trains.length) {
      const der = trains.reduce((precedent, train) =>
          train.y > precedent.y || (train.y === precedent.y && train.x > precedent.x) ? train : precedent
        ),
        x = der.x + der.len;
      if (
        x + valeur <= geometrie.cols &&
        !reglages.reglettes.some(
          reglette => reglette.y === der.y && reglette.x < x + valeur && x < reglette.x + reglette.longueur
        )
      )
        placeChoisie = { x, y: der.y };
      else placeChoisie = this.premiere(valeur, der.y + 1) || this.premiere(valeur);
    } else placeChoisie = { x: 0, y: 0 };
    if (!placeChoisie) {
      Physique.secouer(pioche);
      return toast("Le tapis est plein : rangez des réglettes dans la boîte.", "warn");
    }
    const k = this.kmax() + 1;
    this.regler(manip => {
      manip.reglettes.push({ numero: k, longueur: valeur, x: placeChoisie.x, y: placeChoisie.y });
    });
    if (!Mouv.reduit()) this.cachees.add(k);
    this.disposer({ flip: true });
    Manipuler.acts("reglettes");
    this.voler(k, pioche);
  },
  /* nombre caché : un clic le montre un instant */
  montrer(k) {
    const e = this.plan()?.querySelector(`.rgR[data-k="${k}"]`);
    if (!e) return;
    clearTimeout(e._rgT);
    e.classList.add("montre");
    e._rgT = setTimeout(() => e.classList.remove("montre"), 1600);
    if (!Mouv.reduit())
      e.animate(
        [{ transform: "none" }, { transform: "translateY(-8%) scale(1.04)", offset: 0.4 }, { transform: "none" }],
        { duration: 340, easing: "ease-out" }
      );
  },
  /* un clic sur un écart : la réglette qui le comble arrive de la boîte (10 au plus) */
  combler(x, y, valeur) {
    const n = Math.min(10, valeur),
      reglages = this.lireReglages();
    if (
      reglages.reglettes.some(reglette => reglette.y === y && reglette.x < x + n && x < reglette.x + reglette.longueur)
    )
      return;
    const k = this.kmax() + 1;
    this.regler(manip => {
      manip.reglettes.push({ numero: k, longueur: n, x, y });
    });
    if (!Mouv.reduit()) this.cachees.add(k);
    this.disposer({ flip: true });
    Manipuler.acts("reglettes");
    const boite = Manipuler.trouver("reglettes", ".rgBoite");
    this.voler(k, boite?.querySelector(`.rgPioche[data-v="${n}"]`) || boite);
  },
  /* l'escalier : les réglettes de la boîte, sous ce qui est déjà posé, tombent l'une après l'autre */
  escalier() {
    const reglages = this.lireReglages(),
      n = reglages.gamme,
      rangeeSous = reglages.reglettes.length ? Math.max(...reglages.reglettes.map(reglette => reglette.y)) + 2 : 0;
    if (rangeeSous + n - 1 > REGLETTES.ymax) {
      Physique.secouer(Manipuler.trouver("reglettes", ".rgBoite"));
      return toast("Plus de place sous les réglettes : rangez-en dans la boîte (corbeille).", "warn");
    }
    const premierK = this.kmax(),
      numeros = Array.from({ length: n }, (_, i) => premierK + 1 + i);
    this.regler(manip => {
      numeros.forEach((numero, i) =>
        manip.reglettes.push({ numero: numero, longueur: i + 1, x: 0, y: rangeeSous + i })
      );
    });
    if (!Mouv.reduit()) numeros.forEach(numero => this.cachees.add(numero));
    this.disposer({ flip: true });
    Manipuler.acts("reglettes");
    const boite = Manipuler.trouver("reglettes", ".rgBoite");
    numeros.forEach((numero, i) =>
      setTimeout(
        () => {
          if (this.cachees.has(numero))
            this.voler(numero, boite?.querySelector(`.rgPioche[data-v="${i + 1}"]`) || boite, -520);
        },
        Mouv.reduit() ? 0 : i * 95
      )
    );
  },
  /* Comparer : chaque rangée se tasse à gauche ; les écarts au plus long train apparaissent */
  comparer() {
    const actif = !this.lireReglages().comparer;
    this.regler(manip => {
      manip.comparer = actif;
      if (!actif) return;
      const rangs = new Map();
      manip.reglettes.forEach(reglette => {
        if (!rangs.has(reglette.y)) rangs.set(reglette.y, []);
        rangs.get(reglette.y).push(reglette);
      });
      rangs.forEach(rangee => {
        rangee.sort((premier, second) => premier.x - second.x);
        let x = 0;
        rangee.forEach(reglette => {
          reglette.x = x;
          x += reglette.longueur;
        });
      });
    });
    this.disposer({ flip: true, parRang: true });
    Manipuler.acts("reglettes");
  },
  /** Modifie les réglages de la vue (« modification » reçoit leur objet) et redessine. */
  reglerVue(modification) {
    this.regler(modification);
    Manipuler.barre("reglettes");
    this.boite();
    this.disposer({ flip: true });
  },
  /** Les boutons d'options : « options » donne les réglages ; un clic change l'un d'eux. */
  options(options) {
    const reglages = this.lireReglages(),
      bouton = (code, actif, label, title) =>
        `<button type="button" class="btn${actif ? " on" : ""}" data-rgo="${code}" aria-pressed="${actif}" title="${title}">${esc(label)}</button>`;
    options.insertAdjacentHTML(
      "beforeend",
      `<span class="numerationGroupeReglage"><span class="libelleReglage">Boîte</span><span class="boutonsSegmentes"><button class="btn${reglages.gamme === 5 ? " on" : ""}" data-rgg="5" title="Les réglettes de 1 à 5 (pour commencer)">1 à 5</button><button class="btn${reglages.gamme === 10 ? " on" : ""}" data-rgg="10" title="Les dix réglettes">1 à 10</button></span></span>
      <span class="numerationGroupeReglage rgVoir"><span class="libelleReglage">Voir</span>${bouton("afficherNombres", reglages.afficherNombres, "Nombres", "Le nombre écrit sur chaque réglette (caché : un clic sur une réglette le montre un instant)")}${bouton("unites", reglages.unites, "Unités", "Marquer les unités sur les réglettes (aide au comptage)")}${bouton("quad", reglages.quad, "Quadrillage", "Le quadrillage du tapis, une case par unité")}${bouton("regle", reglages.regle, "Règle", "Une règle graduée sous le tapis, de 0 au bord : un train parti de 0 y montre sa longueur")}</span>`
    );
    options.querySelectorAll("[data-rgg]").forEach(
      element =>
        (element.onclick = () =>
          this.reglerVue(manip => {
            manip.gamme = +element.dataset.rgg;
          }))
    );
    options.querySelectorAll("[data-rgo]").forEach(
      element =>
        (element.onclick = () => {
          const option = element.dataset.rgo;
          this.reglerVue(manip => {
            manip[option] = !manip[option];
          });
        })
    );
  },
  /** Les actions de la capsule : ajouter, ranger, comparer, tout enlever… */
  actions() {
    const reglages = this.lireReglages(),
      // les boutons de la capsule, dans l'ordre : Escalier, Comparer, Écrire les calculs
      boutons = [
        {
          id: "rgEsc",
          icone: "escalier",
          nom: "Escalier",
          prim: true,
          title: "Les réglettes de la boîte, de la plus petite à la plus grande",
          faire: () => this.escalier(),
        },
        {
          id: "rgCmp",
          icone: "comparer",
          nom: "Comparer",
          title: reglages.comparer
            ? "Ne plus montrer les écarts"
            : "Tasser chaque rangée à gauche et montrer l'écart avec le plus long train (un clic sur l'écart : la réglette qui le comble)",
          on: reglages.comparer,
          faire: () => this.comparer(),
        },
        {
          id: "rgCalc",
          icone: "operations",
          nom: reglages.calc ? "Cacher les calculs" : "Écrire les calculs",
          title: "5 + 2 = 7 au bout de chaque train",
          on: reglages.calc,
          faire: () =>
            this.reglerVue(manip => {
              manip.calc = !manip.calc;
            }),
        },
      ];
    // le bouton « Écrire » (surcouche du tableau) n'existe qu'en mode TBI
    if (ModeTBI.actif())
      boutons.push({
        id: "rgEcr",
        icone: "stylo",
        nom: "Écrire",
        title: "Écrire par-dessus les réglettes (surcouche du mode TBI)",
        faire: () => Surcouche.ouvrir(),
      });
    return boutons;
  },
};
Crochets.sur("tbi:change", () => {
  if (Manipuler.ouvert("reglettes")) Manipuler.acts("reglettes");
});

Manipuler.declarerOutil("reglettes", Reglettes, rgPrefs);

export { rgPrefs, Reglettes };

/* Tableau Numération, manipulation (toujours active) : les unités, dizaines, centaines se
   déplacent à la main (clic maintenu), on peut en mettre plus de 9 (13 unités).
   Sélection, sans outil (10 novembre 2026, comme le Tableau blanc et la Géométrie) :
   · un clic court sur un élément le sélectionne (Maj ou Ctrl : l'ajoute ou le retire) ;
   · maintenir le clic dans un espace vide trace une sélection de zone (rectangle par défaut ; ovale ou forme libre
     dans les Réglages de la Numération : prefs.tableau.maths.selForme) ; un clic dans le vide vide la sélection ;
   · maintenir le clic sur un élément (ou sur la sélection) le déplace, avec toute la sélection ;
   · Suppr ou ← efface retire les éléments sélectionnés, sans message (↶ ou Ctrl+Z les remet) ; Échap vide la sélection.
   Deux outils, dans le dock du tableau :
   · « Faire un paquet » : on entoure d'un tracé exactement 10 éléments identiques,
     qui deviennent 1 élément du rang supérieur (10 unités → 1 dizaine) ; sinon, un panneau « Attention » explique ;
     la forme du tracé (forme libre, rectangle, ovale) se choisit dans la petite palette au-dessus de l'outil pris :
     prefs.tableau.maths.paquetForme (forme libre par défaut) ;
   · « Casser un paquet » : un clic sur une dizaine (centaine…) la change en 10 éléments du rang inférieur
     (le double-clic le fait aussi, sans outil).
   Avec des éléments déjà sélectionnés (12 novembre 2026), un clic sur « Faire un paquet » ou « Casser » agit sur eux
   tout de suite, sans prendre l'outil : « Faire un paquet » dès que deux éléments au moins sont sélectionnés (exactement
   10 identiques : le paquet ; sinon le panneau « Attention ») ; « Casser » dès que la sélection contient une dizaine
   (centaine…), chacune étant cassée en 10. Sinon (un seul élément, ou seulement des unités), l'outil est pris.
   Après « Faire un paquet » et « Casser », on revient au déplacement (réglable dans les Réglages de la Numération).
   Animation : pour un paquet, les 10 éléments filent un à un, en 0,5 s environ, à leur place exacte dans le dessin du
   rang supérieur (cases de la boîte de dix, jetons de la constellation, cubes de la barre, bûchettes du fagot, perles de
   la tige, pièces sur le billet ; dizaines en rangées dans la plaque, plaques en couches dans le gros cube), puis
   l'élément du rang supérieur apparaît ; « Casser » fait l'inverse (les 10 sortent de leur place). Les éléments qui
   filent sont des copies posées au-dessus de la page (.mnpG) : l'état est enregistré tout de suite. Rien en mode léger
   ni quand le système demande moins d'animations (Mouv.reduit).
   Couleurs, forme et sens :
   · les unités suivent les couleurs choisies, y compris « Deux couleurs : 5 + 5 » : chaque unité garde son rang k dans
     un groupe de dix (0 à 4 : couleur des unités ; 5 à 9 : 2ᵉ couleur), donné quand elle est posée (ranger, + 1 unité)
     ou quand elle sort d'une dizaine cassée (sa place dans la dizaine) ; déplacer une unité ne change pas sa couleur ;
   · un paquet défait garde la forme de son dessin, les éléments seulement espacés (formeCasse, 17 novembre 2026) : ligne
     de 10 pour une barre couchée, colonne de 10 debout, boîte de dix en 2 × 5, constellations, plaque en 10 rangées… ; le
     groupe se pose à la place du paquet si elle est libre, sinon à la place libre la plus proche (placeLibre)
   · les dizaines suivent le sens choisi (debout / couché) pour toutes les représentations, plus seulement les fagots.
   Zoom des éléments (− 100 % +, dans le dock) : prefs.tableau.maths.zoom, multiplie la taille de case du niveau ;
   il ne dépend pas du niveau, et les éléments se rangent de nouveau quand il change.
   Couleurs gardées dans les paquets :
   · un paquet fait de 10 éléments garde leurs couleurs, chacun à la place qu'il prend dans le dessin, dans l'ordre où ils
     étaient (ordre de lecture : rangée après rangée ; colonne après colonne pour une boîte ou une barre debout ; pour la
     double constellation, au plus près) ; « Casser » rend à chaque élément sa couleur ; réglage « Un paquet garde les
     couleurs de ses éléments » (Réglages de la Numération, coché par défaut : maths.garderCouleurs) ; décoché, un paquet
     prend la couleur de son rang, comme avant ;
   · outil « Colorier » du dock : un clic (ou un glisser) sur un élément, ou une zone tracée dans le vide, lui donne la
     couleur choisie dans la palette au-dessus de l'outil (maths.pinceau) ; avec des éléments sélectionnés, un clic sur
     une couleur les colorie tout de suite ; « D'origine » rend la couleur du rang. Pas de couleurs pour la monnaie.
   État : prefs.tableau.maths.manip = {on, items:[{id, r, x, y, k, c, cs}]} (x, y : fraction de la zone ; k : rang d'une
   unité dans son groupe de dix, pour sa couleur ; c : couleur choisie d'une unité ; cs : couleurs gardées d'une dizaine,
   centaine ou millier : une couleur pour tout l'élément, ou 10 descriptions de ses éléments, dans l'ordre de leurs places
   (unité : rang k ou couleur ; dizaine, centaine : null pour l'élément ordinaire, une couleur, ou 10 descriptions)).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation et ses réglages (prefs.tableau.maths : manip, zoom, selForme,
     paquetForme, retourOutils, garderCouleurs, pinceau), par Tableau.regler.
   Accroches : aucune.
   Pourquoi ainsi : « Faire un paquet » et « Casser » (manipulation-paquets.js), la sélection de zone et « Colorier »
     (manipulation-gestes.js) en sont sortis ; le geste sur un élément (brancherItem, 90 lignes)
     est coupé en prendre, bouger, lâcher. */
import { $, el, esc } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { ICONES } from "../coeur/icones.js";
import { RANGS, rangsActifs, Tableau, ZOOMS_TAB } from "./tableaux.js";
import {
  couleurDuRang,
  COULEURS_BOITES,
  dessinCentaine,
  dessinDiz,
  dessinMillier,
  jeton,
  styleBoites,
} from "./dizaines.js";

/** Rangs voisins de la manipulation : le rang supérieur (MANIP_SUP) et inférieur (MANIP_INF) de chaque rang. */
const MANIP_SUP = { u: "d", d: "c", c: "m" },
  MANIP_INF = { d: "u", c: "d", m: "c" };
const FORMES_SEL = {
  libre: { nom: "Forme libre", ic: "selLibre" },
  rect: { nom: "Rectangle", ic: "selRect" },
  ovale: { nom: "Ovale", ic: "selOvale" },
};
/* le détail du total, en mots : « = 2 dizaines et 3 unités » (rien s'il n'y a aucun élément) */
function detailDuTotalHtml(parts) {
  if (!parts.length) return "";
  const enMots = parts.length > 1 ? parts.slice(0, -1).join(", ") + " et " + parts.at(-1) : parts[0];
  return ` <small>= ${enMots}</small>`;
}

/** La manipulation du tableau Numération : éléments posés, déplacés, sélectionnés, mis en paquets, cassés, coloriés. */
const Manip = {
  /** « Faire un paquet » et « Casser » (manipulation-paquets.js), la sélection et « Colorier » (manipulation-gestes.js)
   *  ajoutent leurs membres ici, sans en remplacer un. @param {object} partie */
  declarerPartie(partie) {
    for (const k of Object.keys(partie)) {
      if (Object.hasOwn(this, k)) throw new Error(`Manip.${k} existe déjà : une partie ajoute, elle ne remplace pas`);
      this[k] = partie[k];
    }
  },
  /** Vide la sélection des objets manipulés (tableaux/historique.js : annuler, rétablir). */
  viderSelection() {
    this.choisis.clear();
  },
  /* l'outil choisi dans le dock : null (sélectionner, déplacer), "paquet", "casser" ; choisis : les éléments sélectionnés */
  mode: null,
  choisis: new Set(),
  get lasso() {
    return this.mode === "paquet";
  },
  /* après « Faire un paquet » ou « Casser », revenir tout de suite au déplacement (par défaut) ; réglable dans les Réglages de la Numération */
  retour(outil) {
    const retours = Tableau.prefs().maths.retourOutils || {};
    return retours[outil] !== false;
  },
  /** Met l'écran à jour après le choix d'un outil. */
  apresOutil(outil) {
    if (this.retour(outil)) {
      this.mode = null;
      this.choisis.clear();
    }
    Tableau.majNombre();
    Tableau.outils();
  },
  set lasso(valeur) {
    if (valeur) this.mode = "paquet";
    else if (this.mode === "paquet") this.mode = null;
  },
  etat() {
    return Tableau.prefs().maths.manip || { on: true, items: [] };
  },
  actif() {
    return Tableau.prefs().type === "maths";
  },
  /* un clic sur l'outil allumé l'éteint (on revient au déplacement) */
  choisir(mode, silence) {
    /* éléments déjà choisis avec la sélection : « Faire un paquet » et « Casser »
       s'appliquent tout de suite à eux, sans prendre l'outil */
    if (
      !silence &&
      (mode === "paquet" || mode === "casser") &&
      this.mode !== mode &&
      this.choisis.size &&
      this.surSelection(mode)
    )
      return;
    /* « Colorier » garde la sélection : un clic sur une couleur de la palette la colorie */
    this.mode = this.mode === mode ? null : mode;
    if (mode !== "colorier" || !this.mode) this.choisis.clear();
    if (!silence) {
      Tableau.majNombre();
      Tableau.outils();
      this.annoncerOutil();
    }
  },
  /* le mode d'emploi de l'outil qu'on vient de prendre, en bas de l'écran */
  annoncerOutil() {
    if (this.mode === "casser") toast("Cliquez sur une dizaine (ou une centaine…) pour la casser en 10.");
    if (this.mode === "paquet")
      toast("Entourez 10 éléments identiques (forme libre, rectangle ou ovale : au-dessus de l'outil).");
    if (this.mode === "colorier")
      toast(
        this.choisis.size
          ? "Choisissez la couleur des éléments sélectionnés, au-dessus de l'outil."
          : "Choisissez une couleur au-dessus de l'outil, puis cliquez sur les éléments (ou tracez une zone autour)."
      );
  },
  /* forme de la sélection de zone (Réglages de la Numération) et du tracé de « Faire un paquet » (palette au-dessus de l'outil) */
  formeSel() {
    return this.forme("selection");
  },
  /** Lit la forme gardée pour cet outil dans les réglages. */
  forme(outil) {
    const k = outil === "paquet" ? "paquetForme" : "selForme",
      forme = Tableau.prefs().maths[k];
    if (FORMES_SEL[forme]) return forme;
    return outil === "paquet" ? "libre" : "rect";
  },
  /* contour d'une forme tracée de (x0, y0) à (x, y) : rectangle ou ovale inscrit (polygone de 40 points) */
  contour(forme, departX, departY, x, y) {
    const gauche = Math.min(departX, x),
      haut = Math.min(departY, y),
      droite = Math.max(departX, x),
      bas = Math.max(departY, y);
    if (forme === "rect")
      return [
        [gauche, haut],
        [droite, haut],
        [droite, bas],
        [gauche, bas],
      ];
    const centreX = (gauche + droite) / 2,
      centreY = (haut + bas) / 2,
      rayonX = (droite - gauche) / 2,
      rayonY = (bas - haut) / 2;
    return Array.from({ length: 40 }, (_, i) => [
      centreX + rayonX * Math.cos((i * Math.PI) / 20),
      centreY + rayonY * Math.sin((i * Math.PI) / 20),
    ]);
  },
  /* zoom des éléments : un degré de ZOOMS_TAB (tableaux/actions.js) ; sens +1 / −1, ou 0 pour revenir à 100 % */
  zoom() {
    const valeur = +Tableau.prefs().maths.zoom;
    return ZOOMS_TAB.includes(valeur) ? valeur : 1;
  },
  /** Change le zoom des blocs (sens -1 ou 1). */
  zoomer(sens) {
    const i = ZOOMS_TAB.indexOf(this.zoom()),
      valeur = sens ? ZOOMS_TAB[Math.max(0, Math.min(ZOOMS_TAB.length - 1, i + sens))] : 1;
    if (valeur === this.zoom()) return;
    Tableau.regler(x => {
      x.maths.zoom = valeur;
    });
    /* les éléments se rangent de nouveau à leur nouvelle taille (comme quand le niveau change) */
    const zone = $("#tbFond .tableauNumerationZone");
    if (zone) {
      const elements = this.ranger(Tableau.nombre(), zone);
      this.choisis.clear();
      this.ecrire(etat => {
        etat.items = elements;
      });
      this.rendre(zone);
    }
    Tableau.outils();
  },
  /** Le HTML du dock de manipulation. */
  htmlDock() {
    return Tableau.htmlZoom("mnp", this.zoom(), {
      nom: "Taille des éléments",
      moins: "Rapetisser les éléments",
      plus: "Agrandir les éléments",
    });
  },
  /* boutons de forme (forme libre, rectangle, ovale) : palette du paquet, Réglages de la Numération */
  htmlFormes(forme, titre) {
    return Object.entries(FORMES_SEL)
      .map(
        ([cle, x]) =>
          `<button type="button" class="${cle === forme ? "on" : ""}" data-forme-paquet="${cle}" aria-pressed="${cle === forme}" title="${esc(titre)} ` +
          `: ${x.nom.toLowerCase()}">` +
          (`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" ` +
            `stroke-linecap="round" stroke-linejoin="round" ` +
            `stroke-dasharray="3 2.6">${ICONES[x.ic]}</svg>${esc(x.nom)}</button>`)
      )
      .join("");
  },
  /** Branche les boutons du dock de manipulation. */
  brancherDock(dock) {
    Tableau.brancherZoom(dock, "mnp", sens => this.zoomer(sens));
    dock.querySelector(".mnpPal")?.remove();
    if (this.mode === "colorier") return this.brancherPinceau(dock);
    const tuile = this.mode === "paquet" && $("#acPaquet", dock);
    if (!tuile) return;
    const zone = el(
      "span",
      { class: "dkMenu mnpPal", role: "group", "aria-label": "Forme du tracé du paquet" },
      this.htmlFormes(this.forme("paquet"), "Entourer les éléments")
    );
    dock.append(zone);
    zone.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
    zone.querySelectorAll("[data-forme-paquet]").forEach(
      bouton =>
        (bouton.onclick = () => {
          Tableau.regler(x => {
            x.maths.paquetForme = bouton.dataset.formePaquet;
          });
          zone.querySelectorAll("[data-forme-paquet]").forEach(element => {
            element.classList.toggle("on", element === bouton);
            element.setAttribute("aria-pressed", String(element === bouton));
          });
        })
    );
  },
  /** Modifie l'état de la manipulation (fonction donnée) et redessine. */
  ecrire(modifier) {
    Tableau.regler(x => {
      x.maths.manip = { on: true, items: [], ...(x.maths.manip || {}) };
      modifier(x.maths.manip);
    });
  },
  total(items = this.etat().items) {
    return items.reduce((sens, bloc) => sens + RANGS[bloc.rang].v, 0);
  },
  id: () => "i" + Math.random().toString(36).slice(2, 8),
  /* taille d'une case (px) et dessin d'un élément, en cases */
  /* couleur d'une unité : celle des unités, ou la 2ᵉ couleur pour les 5 suivantes d'un groupe de dix (« Deux couleurs : 5 + 5 ») */
  coulUnite(style, k = 0) {
    return style.cinq && k % 10 >= 5 ? style.couleur2 : couleurDuRang(style, "u");
  },
  /* rang (0 à 9) à donner à une nouvelle unité : le moins utilisé, pour compter « 5 d'une couleur, 5 de l'autre » */
  rangLibre(items) {
    const n = Array(10).fill(0);
    items.forEach(i => {
      if (i.rang === "u" && i.numero != null) n[i.numero % 10]++;
    });
    return n.indexOf(Math.min(...n));
  },
  /* ----- couleurs gardées (cs) et choisies (c) ----- */
  coulSure(teinte) {
    return typeof teinte === "string" && /^#[0-9a-f]{3,8}$/i.test(teinte) ? teinte : null;
  },
  /* une unité décrite par u : son rang k (couleur des unités, 5 + 5) ou sa couleur */
  coulU(style, unite) {
    return this.coulSure(unite) || this.coulUnite(style, Number.isInteger(unite) ? unite : 0);
  },
  /* les 10 couleurs des unités d'une dizaine décrite par cs (absent : la dizaine ordinaire, à la couleur des dizaines) */
  coulsD(style, couleurs) {
    if (Array.isArray(couleurs)) return Array.from({ length: 10 }, (_, i) => this.coulU(style, couleurs[i]));
    const teinte = this.coulSure(couleurs);
    if (teinte) return Array(10).fill(teinte);
    const couleurDiz = couleurDuRang(style, "d");
    return Array.from({ length: 10 }, (_, i) =>
      style.cinq && i >= 5 && style.repr !== "buchettes" ? style.couleur2 : couleurDiz
    );
  },
  /* 10 × 10 couleurs d'une centaine ; 10 × 10 × 10 d'un millier */
  coulsC(style, couleurs) {
    if (Array.isArray(couleurs)) return Array.from({ length: 10 }, (_, i) => this.coulsD(style, couleurs[i] ?? null));
    const teinte = this.coulSure(couleurs) || couleurDuRang(style, "c");
    return Array.from({ length: 10 }, () => Array(10).fill(teinte));
  },
  /** Les couleurs des cases d'un millier. */
  coulsM(style, couleurs) {
    if (Array.isArray(couleurs)) return Array.from({ length: 10 }, (_, i) => this.coulsC(style, couleurs[i] ?? null));
    const teinte = this.coulSure(couleurs) || couleurDuRang(style, "m");
    return Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => Array(10).fill(teinte)));
  },
  /* description d'un élément, gardée par le paquet qu'il rejoint */
  desc(bloc) {
    if (bloc.rang === "u") return this.coulSure(bloc.couleur) || (Number.isInteger(bloc.numero) ? bloc.numero : 0);
    return bloc.couleurs ?? null;
  },
  /* 10 descriptions de la même couleur : la couleur seule */
  normaliser(liste) {
    return liste.every(couleurElement => this.coulSure(couleurElement) && couleurElement === liste[0])
      ? liste[0]
      : liste;
  },
  garder() {
    return Tableau.prefs().maths.garderCouleurs !== false;
  },
  /** Le style d'un élément : celui des réglages, avec le sens propre (« h » couché, « v » debout) d'une dizaine ou d'une
   *  centaine formée par un paquet, qui suit l'alignement de ses éléments (manipulation-paquets.js, sensDuPaquet).
   *  @param {object} bloc @param {object} style @returns {object} */
  styleDe(bloc, style = styleBoites()) {
    const sensPropre = (bloc.sens === "h" || bloc.sens === "v") && style.repr !== "monnaie";
    return sensPropre && bloc.sens !== style.sens ? { ...style, sens: bloc.sens } : style;
  },
  /* dessin d'un élément du tableau, avec ses couleurs et son sens */
  dessinItem(bloc, styleDesReglages = styleBoites()) {
    const style = this.styleDe(bloc, styleDesReglages);
    if (bloc.rang === "u") return this.dessin("u", style, bloc.numero, this.coulSure(bloc.couleur));
    if (bloc.couleurs == null || style.repr === "monnaie") return this.dessin(bloc.rang, style);
    if (bloc.rang === "d") return dessinDiz({ ...style, coulsI: this.coulsD(style, bloc.couleurs) }, 10, false);
    if (bloc.rang === "c") return dessinCentaine(style, this.coulsC(style, bloc.couleurs));
    return dessinMillier(style, this.coulsM(style, bloc.couleurs));
  },
  /** Le dessin d'un bloc de ce rang (couleur et taille). */
  dessin(rang, style = styleBoites(), k = 0, teinte = null) {
    if (rang === "u" && style.repr === "buchettes")
      return dessinDiz(teinte ? { ...style, coulsI: [teinte] } : style, 1, true);
    if (rang === "u" && style.repr === "monnaie") return dessinDiz(style, 1, true);
    if (rang === "u") {
      const couleurUnite = teinte || this.coulUnite(style, k);
      return style.repr === "barre"
        ? {
            w: 1.2,
            h: 1.2,
            svg:
              `<svg viewBox="0 0 12 12"><rect x="1" y="3" width="8" height="8" fill="${couleurUnite}" stroke="#1d2733" stroke-width=".6"/>` +
              `<path d="M1 3l2-2h8l-2 2z" fill="${couleurUnite}" opacity=".65" stroke="#1d2733" stroke-width=".4"/>` +
              `<path d="M9 3l2-2v8l-2 2z" fill="${couleurUnite}" opacity=".8" stroke="#1d2733" stroke-width=".4"/></svg>`,
          }
        : {
            w: 1,
            h: 1,
            svg: `<svg viewBox="0 0 10 10">${jeton({ ...style, couleur: couleurUnite, cinq: false }, 0, 0, 0)}</svg>`,
          };
    }
    if (rang === "d") return dessinDiz(style, 10, false); // dans le sens choisi (debout / couché)
    if (rang === "c") return dessinCentaine(style);
    return dessinMillier(style);
  },
  /* taille d'une case selon le niveau : la place la plus grande possible (10 éléments du rang le plus haut sur deux rangées,
     puis une rangée par rang inférieur) doit tenir dans la zone ; les dizaines, centaines, milliers restent lisibles */
  caseZ(zone) {
    return tailleCaseNiveau(zone);
  },
  /* disposition rangée : milliers, centaines, dizaines puis unités, de gauche à droite */
  ranger(n, zone) {
    const chiffres = Tableau.chiffres(n),
      teinte = this.caseZ(zone),
      largeurZone = zone.clientWidth,
      hauteurZone = zone.clientHeight - 70,
      items = [];
    let x = 8,
      y = 8,
      hauteurLigne = 0;
    for (const rang of ["m", "c", "d", "u"]) {
      if (!chiffres[rang]) continue;
      if (x > 8) {
        x = 8;
        y += hauteurLigne + teinte * 0.8;
        hauteurLigne = 0;
      }
      for (let k = 0; k < chiffres[rang]; k++) {
        const tailleBloc = this.dessin(rang),
          w = tailleBloc.w * teinte,
          h = tailleBloc.h * teinte;
        if (x + w > largeurZone - 8 && x > 8) {
          x = 8;
          y += hauteurLigne + teinte * 0.5;
          hauteurLigne = 0;
        }
        items.push({
          id: this.id(),
          rang: rang,
          x: x / largeurZone,
          y: Math.min(y, hauteurZone - h) / Math.max(1, zone.clientHeight),
          ...(rang === "u" ? { numero: k % 10 } : {}),
        });
        x += w + teinte * 0.5;
        hauteurLigne = Math.max(hauteurLigne, h);
      }
    }
    return items;
  },
  /* + / − d'un rang : on ajoute ou on retire un élément, sans échange (plus de 9 unités possibles) */
  pas(rang, sens) {
    const zone = $("#tbFond .tableauNumerationZone");
    if (!zone) return;
    const elements = this.etat().items;
    if (sens > 0) {
      if (this.total() + RANGS[rang].v > Tableau.maxNombre())
        return toast("C'est le plus grand nombre de ce niveau.", "warn");
      const teinte = this.caseZ(zone),
        tailleBloc = this.dessin(rang),
        memes = elements.filter(bloc => bloc.rang === rang),
        der = memes.at(-1);
      let x = der ? der.x + (tailleBloc.w * teinte + teinte * 0.5) / zone.clientWidth : 0.02,
        y = der ? der.y : 0.05 + 0.2 * ["m", "c", "d", "u"].indexOf(rang);
      if (x * zone.clientWidth + tailleBloc.w * teinte > zone.clientWidth) {
        x = 0.02;
        y = Math.min(0.8, y + (tailleBloc.h * teinte + teinte * 0.5) / zone.clientHeight);
      }
      this.ecrire(etat =>
        etat.items.push({
          id: this.id(),
          rang: rang,
          x,
          y,
          ...(rang === "u" ? { numero: this.rangLibre(etat.items) } : {}),
        })
      );
    } else {
      const k = elements.map(bloc => bloc.rang).lastIndexOf(rang);
      if (k < 0)
        return toast(
          `Plus de ${RANGS[rang].nom} à enlever${MANIP_SUP[rang] ? ` : cassez une ${RANGS[MANIP_SUP[rang]].sg} (outil « Casser » du dock)` : ""}.`,
          "warn"
        );
      this.ecrire(etat => etat.items.splice(k, 1));
    }
    this.majTotal();
  },
  /* le nombre du tableau suit les éléments ; un nombre posé autrement (bande, clavier…) les range de nouveau */
  majTotal() {
    Tableau.retablir({ _manipInterne: true });
    try {
      Tableau.poserNombre(this.total());
    } finally {
      Tableau.retablir({ _manipInterne: false });
    }
  },
  /** Dessine tous les blocs dans la zone et branche leurs gestes. */
  rendre(zone) {
    const style = styleBoites();
    let elements = this.etat().items;
    if (this.total(elements) !== Tableau.nombre() && !Tableau._manipInterne) {
      elements = this.ranger(Tableau.nombre(), zone);
      Tableau.regler(x => {
        x.maths.manip = { on: true, items: elements };
      });
    }
    /* unités posées avant le 16 novembre 2026 : sans rang, elles en reçoivent un (une fois), dans l'ordre */
    if (elements.some(bloc => bloc.rang === "u" && bloc.numero == null)) {
      this.ecrire(etat => {
        let n = 0;
        etat.items.forEach(bloc => {
          if (bloc.rang === "u") {
            if (bloc.numero == null) bloc.numero = n % 10;
            n++;
          }
        });
      });
      elements = this.etat().items;
    }
    zone.classList.add("manip");
    zone.innerHTML = `<div class="manipulationTapis${this.mode ? " m-" + this.mode : ""}${this.lasso ? " lasso" : ""}"></div>`;
    const plateau = $(".manipulationTapis", zone),
      teinte = this.caseZ(zone),
      ids = new Set(elements.map(bloc => bloc.id));
    [...this.choisis].forEach(id => {
      if (!ids.has(id)) this.choisis.delete(id);
    });
    for (const bloc of elements) {
      const tailleBloc = this.dessinItem(bloc, style),
        e = el(
          "div",
          { class: `pieceManipulable r-${bloc.rang}${this.choisis.has(bloc.id) ? " elementChoisi" : ""}` },
          tailleBloc.svg
        );
      Object.assign(e.style, {
        left: bloc.x * 100 + "%",
        top: bloc.y * 100 + "%",
        width: tailleBloc.w * teinte + "px",
        height: tailleBloc.h * teinte + "px",
      });
      e.dataset.id = bloc.id;
      plateau.append(e);
      this.brancherItem(e, bloc, zone);
    }
    const chiffres = { u: 0, d: 0, c: 0, m: 0 };
    elements.forEach(bloc => chiffres[bloc.rang]++);
    const parts = ["m", "c", "d", "u"]
      .filter(rang => chiffres[rang])
      .map(rang => `${chiffres[rang]} ${chiffres[rang] > 1 ? RANGS[rang].nom : RANGS[rang].sg}`);
    if (style.total)
      zone.append(
        el(
          "div",
          { class: "dizainesTotal manipulationTotal" },
          `${this.total(elements).toLocaleString("fr-FR")}${detailDuTotalHtml(parts)}`
        )
      );
    this.brancherLasso(plateau, zone);
    this.brancherCadre(plateau, zone);
  },
  /* sélection : vider, retirer du tableau (Suppr, sans message ; ↶ ou Ctrl+Z les remet) */
  viderSel() {
    this.choisis.clear();
    document
      .querySelectorAll("#tbFond .pieceManipulable.elementChoisi")
      .forEach(element => element.classList.remove("elementChoisi"));
  },
  /** Supprime les blocs sélectionnés. */
  supprimerSel() {
    if (!this.actif() || !this.choisis.size) return false;
    const ids = new Set(this.choisis);
    this.choisis.clear();
    this.ecrire(etat => {
      etat.items = etat.items.filter(i => !ids.has(i.id));
    });
    this.majTotal();
    return true;
  },
  /** Branche la prise, le déplacement et le double-clic d'un bloc. */
  brancherItem(e, bloc, zone) {
    /* le geste en cours sur cet élément */
    const geste = { dep: null };
    const lacher = () => this.lacherItem(e, bloc, zone, geste);
    e.addEventListener("pointerdown", evenement => this.prendreItem(evenement, e, bloc, zone, geste));
    e.addEventListener("pointermove", evenement => this.bougerItem(evenement, geste, lacher));
    e.addEventListener("pointerup", lacher);
    e.addEventListener("pointercancel", lacher);
    /* casser une dizaine (centaine…) : double-clic, ou un clic avec l'outil « Casser » */
    e.addEventListener("dblclick", evenement => {
      evenement.stopPropagation();
      if (!this.mode) this.casser(bloc, zone);
    });
  },
  /* appui sur un élément : il rejoint la sélection (ou la remplace) ; toute la sélection est prise */
  prendreItem(evenement, e, bloc, zone, geste) {
    if (this.lasso || evenement.button > 0) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    if (this.mode === "colorier") return this.peindreGlisse(evenement, zone);
    e.setPointerCapture(evenement.pointerId);
    /* un élément pris hors de la sélection devient la sélection (Maj ou Ctrl : s'y ajoute) ; toute la sélection se déplace avec lui */
    const etaitSel = this.choisis.has(bloc.id),
      ajout = evenement.shiftKey || evenement.ctrlKey || evenement.metaKey;
    if (this.mode !== "casser" && !etaitSel) {
      if (!ajout) this.viderSel();
      this.choisis.add(bloc.id);
      e.classList.add("elementChoisi");
    }
    const groupe = this.mode === "casser" ? [e] : [...zone.querySelectorAll(".pieceManipulable.elementChoisi")];
    geste.dep = {
      x: evenement.clientX,
      y: evenement.clientY,
      bouge: false,
      etaitSel,
      ajout,
      els: groupe.map(piece => ({ x: piece, gauche: piece.offsetLeft, haut: piece.offsetTop })),
    };
    groupe.forEach(piece => piece.classList.add("prise"));
  },
  /** Déplace les blocs pris pendant que la souris bouge. */
  bougerItem(evenement, geste, lacher) {
    if (!geste.dep) return;
    if (evenement.buttons === 0) return lacher();
    const dx = evenement.clientX - geste.dep.x,
      dy = evenement.clientY - geste.dep.y;
    if (Math.hypot(dx, dy) > 4) geste.dep.bouge = true;
    if (this.mode === "casser" || !geste.dep.bouge) return;
    geste.dep.els.forEach(element => {
      element.x.style.left = element.gauche + dx + "px";
      element.x.style.top = element.haut + dy + "px";
    });
  },
  /* relâcher : clic court (sélection, « Casser »), ou les éléments déplacés gardent leur nouvelle place */
  lacherItem(e, bloc, zone, geste) {
    if (!geste.dep) return;
    const suivi = geste.dep;
    geste.dep = null;
    suivi.els.forEach(element => element.x.classList.remove("prise"));
    if (this.mode === "casser") {
      if (!suivi.bouge) this.casser(bloc, zone);
      return;
    }
    /* clic court : Maj ou Ctrl retire un élément déjà sélectionné ; sinon, cet élément seul reste sélectionné */
    if (!suivi.bouge) {
      if (suivi.etaitSel && suivi.ajout) {
        this.choisis.delete(bloc.id);
        e.classList.remove("elementChoisi");
      } else if (suivi.etaitSel) {
        this.viderSel();
        this.choisis.add(bloc.id);
        e.classList.add("elementChoisi");
      }
      return;
    }
    const largeurTotale = zone.clientWidth,
      hauteurTotale = zone.clientHeight,
      positionsParId = Object.fromEntries(
        suivi.els.map(element => [
          element.x.dataset.id,
          {
            x: Math.max(-0.02, Math.min(0.98, element.x.offsetLeft / largeurTotale)),
            y: Math.max(-0.02, Math.min(0.95, element.x.offsetTop / hauteurTotale)),
          },
        ])
      );
    this.ecrire(etat => {
      for (const [id, position] of Object.entries(positionsParId)) {
        const k = etat.items.findIndex(i => i.id === id);
        if (k >= 0) {
          etat.items[k].x = position.x;
          etat.items[k].y = position.y;
          etat.items.push(etat.items.splice(k, 1)[0]);
        }
      }
    });
  },
  /* ----- outil « Colorier » : couleur du pinceau, palette au-dessus de l'outil, éléments coloriés ----- */
  COULEURS: COULEURS_BOITES,
};
/** taille de case (px) adaptée au niveau (CP : dizaines, CE1 : centaines, CE2 : milliers), commune à la manipulation
   et à la représentation rangée : en passant de l'une à l'autre, les éléments gardent la même taille */
function tailleCaseNiveau(zone) {
  const style = styleBoites(),
    rangs = rangsActifs(),
    top = rangs.at(-1),
    tailleBloc = rang => Manip.dessin(rang, style);
  const largeur = Math.max(60, zone.clientWidth - 16),
    hauteur = Math.max(60, zone.clientHeight - 70);
  /* 10 éléments du rang le plus haut sur deux rangées de 5, ou sur une seule rangée quand ils sont debout (barres, tiges,
     fagots) : la disposition qui donne la plus grande case ; puis une rangée par rang inférieur */
  const autres = rangs.slice(0, -1).reduce((total, rang) => total + tailleBloc(rang).h + 0.8, 0) + 0.5;
  const taille = par =>
    Math.min(largeur / (par * (tailleBloc(top).w + 0.5)), hauteur / ((10 / par) * (tailleBloc(top).h + 0.5) + autres));
  /* le zoom (dock) agrandit ou rapetisse à partir de la taille qui tient dans la zone, quel que soit le niveau */
  return Math.min(160, Math.max(6, Math.min(56, Math.max(taille(5), taille(10)))) * Manip.zoom());
}

export { MANIP_SUP, MANIP_INF, Manip, tailleCaseNiveau };

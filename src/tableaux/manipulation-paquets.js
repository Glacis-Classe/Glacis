/* Numération, manipulation : « Faire un paquet » (10 éléments identiques deviennent 1 élément du rang supérieur) : un paquet
   garde les couleurs de ses éléments, à leur place ; « Casser » (l'inverse) est dans manipulation-paquets-casse.js,
   l'animation dans manipulation-paquets-animation.js.
   Un paquet suit l'alignement de ses éléments : dix unités en rangée donnent une
   dizaine couchée, en colonne une dizaine debout, à la place où elles étaient ; un tas sans direction nette garde le sens
   des réglages ; dix dizaines donnent la centaine dans le sens de la plupart d'entre elles. Le sens est gardé dans
   l'élément (sens : « h » ou « v ») et suivi par son dessin (Manip.styleDe) et par sa casse.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipulation.js (1 151 lignes de code), sans rien changer, puis typé en strict et coupé en
     trois (la casse, l'animation) ; membres ajoutés à Manip par declarerPartie, comme les autres objets écrits en
     plusieurs fichiers. */
import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc, html } from "../coeur/page.js";
import { styleBoites } from "./dizaines.js";
import { Manip, MANIP_SUP } from "./manipulation.js";
import { provenanceDuPaquet } from "./provenance-des-elements.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { RANGS, Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").Rang} Rang */
/** @typedef {import("./manipulation.js").Point} Point */
/** @typedef {import("./manipulation.js").StyleDeBoites} StyleDeBoites */
/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").DescriptionDeCouleurs} DescriptionDeCouleurs */
/** @typedef {import("./manipulation-paquets-animation.js").CopieAnimee} CopieAnimee */
/** @typedef {import("./provenance-des-elements.js").ListeDeProvenances} ListeDeProvenances */

/** La direction d'un groupe de centres : horizontal (axe plus couché que debout), et le vecteur de l'axe.
 *  @typedef {{horizontal: boolean, versX: number, versY: number}} DirectionDesCentres */
/** Un élément posé, en pixels dans la zone : son centre, sa largeur et sa hauteur.
 *  @typedef {{centreX: number, centreY: number, w: number, h: number}} RectangleCentre */

/** Un paquet formé : l'élément à poser, son style (son sens compris) et la place qu'y prend chacun des dix (null : le paquet
 *  ne garde pas leurs couleurs). @typedef {{bloc: ElementManip, style: StyleDeBoites, lien: number[] | null}} PaquetForme */

/** Les membres de Manip écrits dans ce fichier (« Faire un paquet »). « this » y est Manip entier.
 *  @typedef {{
 *    ordrePaquet: (selection: ElementManip[], sup: Rang, zone: HTMLElement, styleDuPaquet?: StyleDeBoites,
 *      direction?: DirectionDesCentres | null) => number[],
 *    centreDe: (bloc: ElementManip, zone: HTMLElement) => RectangleCentre,
 *    sensDuPaquet: (selection: ElementManip[], sup: Rang, direction: DirectionDesCentres | null,
 *      style: StyleDeBoites) => "h" | "v" | null,
 *    coinDuPaquet: (selection: ElementManip[], sup: Rang, styleDuPaquet: StyleDeBoites,
 *      zone: HTMLElement) => {x: number, y: number},
 *    couleursDuPaquet: (selection: ElementManip[], lien: number[]) => DescriptionDeCouleurs,
 *    paquetForme: (selection: ElementManip[], sup: Rang, zone: HTMLElement) => PaquetForme,
 *    paquet: (poly: number[][], point: HTMLElement, zone: HTMLElement) => void,
 *    paquetDe: (selection: ElementManip[], pris: Element[], zone: HTMLElement, dejaSel?: boolean) => void,
 *    attention: (zone: HTMLElement, messageHtml: string) => void}} MembresDesPaquets */

/** Au-dessous de cet allongement (étalement le long de l'axe principal comparé à l'étalement en travers), les éléments
 *  forment un tas : on ne leur trouve pas de direction. */
const SEUIL_ALLONGEMENT = 2.2;

/** La direction d'un groupe de centres : l'axe le long duquel ils s'étalent le plus (axe principal d'un nuage de
 *  points), ou null pour un tas. Calcul : on mesure comment les points s'écartent de leur centre, en largeur, en hauteur
 *  et « en biais » ; l'angle où l'étalement est le plus grand est la direction de l'alignement.
 *  @param {{x: number, y: number}[]} centres en pixels
 *  @returns {DirectionDesCentres|null} horizontal : l'axe est plus couché que debout ;
 *    versX, versY : le vecteur de l'axe, orienté vers la droite (axe couché) ou vers le bas (axe debout) */
function directionDesCentres(centres) {
  /** @param {"x" | "y"} cle */
  const moyenne = cle => centres.reduce((somme, point) => somme + point[cle], 0) / centres.length;
  const centreX = moyenne("x"),
    centreY = moyenne("y");
  let ecartLargeur = 0,
    ecartHauteur = 0,
    ecartCroise = 0;
  for (const point of centres) {
    const dx = point.x - centreX,
      dy = point.y - centreY;
    ecartLargeur += dx * dx;
    ecartHauteur += dy * dy;
    ecartCroise += dx * dy;
  }
  // l'étalement le plus grand et le plus petit (valeurs propres), puis l'angle de l'axe du plus grand
  const milieu = (ecartLargeur + ecartHauteur) / 2,
    rayon = Math.hypot((ecartLargeur - ecartHauteur) / 2, ecartCroise);
  if (Math.sqrt((milieu + rayon) / Math.max(milieu - rayon, 1e-6)) < SEUIL_ALLONGEMENT) return null;
  const angle = 0.5 * Math.atan2(2 * ecartCroise, ecartLargeur - ecartHauteur);
  let versX = Math.cos(angle),
    versY = Math.sin(angle);
  const horizontal = Math.abs(versX) >= Math.abs(versY);
  if (horizontal ? versX < 0 : versY < 0) [versX, versY] = [-versX, -versY];
  return { horizontal, versX, versY };
}

/** Le sens de la plupart des dizaines (plus de 5 debout : debout ; moins : couché ; autant : aucun).
 *  @param {number} debout @returns {"h" | "v" | null} */
function sensDeLaPlupart(debout) {
  if (debout > 5) return "v";
  if (debout < 5) return "h";
  return null;
}

/** Des éléments de plusieurs nombres, chacun dans son couloir : on ne les échange pas sans les avoir réunis. */
const NOMBRES_MELANGES_HTML =
  "Ces éléments n'appartiennent pas au même nombre. Pour les mettre ensemble, touchez <b>Réunir</b>.";

/** Pourquoi le paquet ne se fait pas : des éléments différents, un rang sans paquet, ou pas exactement 10 éléments.
 *  @param {string[]} rangs les rangs des éléments entourés @param {Rang} rang le premier @param {string} decrit
 *  les éléments, en mots @param {Record<string, number>} comptes leur nombre par rang @returns {string} */
function pourquoiPasDePaquetHtml(rangs, rang, decrit, comptes) {
  if (rangs.length > 1) return `Un paquet se fait avec 10 éléments <b>identiques</b>. Ici, il y a ${decrit}.`;
  if (!MANIP_SUP[rang]) return `On ne fait pas de paquet de ${RANGS[rang].nom} ici.`;
  return `Il faut exactement <b>10 ${esc(RANGS[rang].nom)}</b> pour faire 1 ${RANGS[MANIP_SUP[rang]].singulier}. Ici, il y en a ${comptes[rang]}.`;
}

/** Les membres de Manip écrits dans ce fichier.
 *  @type {MembresDesPaquets & ThisType<ManipComplet>} */
const membresDesPaquets = {
  /* place (0 à 9) de chacun des 10 éléments d'un paquet qui garde leurs couleurs : on lit les éléments dans l'ordre où ils
     sont posés (rangée après rangée, de gauche à droite ; colonne après colonne quand la dizaine se remplit en colonnes :
     boîte, barre ou tige debout) et on remplit les places du dessin dans leur ordre (boîte de dix : la rangée du haut
     d'abord ; plaque : une dizaine par rangée ; gros cube : une plaque par couche). Pour la double constellation, chaque
     élément va à la place la plus proche dans le même ordre de lecture (Mouv.apparier). Ainsi « 8 oranges puis 2 rouges »
     donne une dizaine de 8 oranges puis 2 rouges, et un paquet défait puis refait retrouve ses couleurs. Une dizaine en
     une seule ligne (barre, perles, fagot) formée d'éléments alignés les prend dans l'ordre de leur alignement : une
     rangée en biais reste lue de gauche à droite.
     styleDuPaquet : le style du paquet formé (son sens) ; direction : celle des éléments (directionDesCentres) ou null. */
  ordrePaquet(selection, sup, zone, styleDuPaquet = styleBoites(), direction = null) {
    const places = this.places(sup, styleDuPaquet);
    const rects = selection.map(bloc => this.centreDe(bloc, zone));
    const etendue = this.etendue(sup, styleDuPaquet);
    if (sup === "d" && direction && Math.min(etendue.x, etendue.y) < 1e-6) {
      const position = /** @param {RectangleCentre} rect */ rect =>
        rect.centreX * direction.versX + rect.centreY * direction.versY;
      const lien = /** @type {number[]} */ ([]);
      [...rects.keys()].sort((i, j) => position(rects[i]) - position(rects[j])).forEach((i, rang) => (lien[i] = rang));
      return lien;
    }
    if (sup === "d" && styleDuPaquet.repr === "constellation")
      return Mouv.apparier(
        rects.map(rect => ({
          left: rect.centreX - rect.w / 2,
          top: rect.centreY - rect.h / 2,
          width: rect.w,
          height: rect.h,
        })),
        places.pts
      );
    // sinon les éléments se rangent par rangées (ou par colonnes), chacune lue dans son sens
    const colonnes =
      sup === "d" && Math.abs(places.pts[1][1] - places.pts[0][1]) > Math.abs(places.pts[1][0] - places.pts[0][0]);
    const [axePrincipal, axeSecondaire, taille] =
        /** @type {["centreX" | "centreY", "centreX" | "centreY", "w" | "h"]} */ (
          colonnes ? ["centreX", "centreY", "w"] : ["centreY", "centreX", "h"]
        ),
      lignes = /** @type {{centre: number, taille: number, indices: number[]}[]} */ ([]);
    [...rects.keys()]
      .sort((i, j) => rects[i][axePrincipal] - rects[j][axePrincipal])
      .forEach(i => {
        const ligne = lignes.at(-1),
          rect = rects[i];
        if (ligne && Math.abs(rect[axePrincipal] - ligne.centre) <= Math.max(ligne.taille, rect[taille]) * 0.5) {
          ligne.indices.push(i);
          ligne.centre =
            ligne.indices.reduce((total, indice) => total + rects[indice][axePrincipal], 0) / ligne.indices.length;
        } else lignes.push({ centre: rect[axePrincipal], taille: rect[taille], indices: [i] });
      });
    const lien = /** @type {number[]} */ ([]);
    lignes
      .flatMap(ligne => ligne.indices.sort((i, j) => rects[i][axeSecondaire] - rects[j][axeSecondaire]))
      .forEach((i, indice) => {
        lien[i] = indice;
      });
    return lien;
  },
  /** Le rectangle d'un élément posé, en pixels dans la zone : centre (centreX, centreY), largeur et hauteur. */
  centreDe(bloc, zone) {
    const cote = this.caseZ(zone),
      taille = this.dessinItem(bloc),
      w = taille.w * cote,
      h = taille.h * cote;
    return {
      centreX: bloc.x * (zone.clientWidth || 1) + w / 2,
      centreY: bloc.y * (zone.clientHeight || 1) + h / 2,
      w,
      h,
    };
  },
  /** Le sens du paquet formé : pour une dizaine, celui dont les places s'étalent le long de l'alignement des unités ;
   *  pour une centaine, celui de la plupart de ses dizaines quand certaines ont leur propre sens ; sinon null (un tas,
   *  la monnaie, un gros cube : le sens des réglages). @returns {"h"|"v"|null} */
  sensDuPaquet(selection, sup, direction, style) {
    if (style.repr === "monnaie") return null;
    if (sup === "c") {
      const sensDe = /** @param {ElementManip} bloc */ bloc => this.styleDe(bloc).sens;
      if (!selection.some(bloc => sensDe(bloc) !== style.sens)) return null;
      const debout = selection.filter(bloc => sensDe(bloc) === "v").length;
      return sensDeLaPlupart(debout);
    }
    if (sup !== "d" || !direction) return null;
    const suitLAxe = /** @param {"h" | "v"} sens */ sens => {
      const etendue = this.etendue(sup, { ...style, sens });
      return etendue.x >= etendue.y === direction.horizontal;
    };
    return /** @type {("h" | "v")[]} */ (["h", "v"]).find(suitLAxe) || null;
  },
  /** Le coin du paquet formé, en fractions de la zone : centré sur ses éléments, sans sortir du cadre de leur nombre (ni
   *  passer sous le total, en bas). @returns {{x: number, y: number}} */
  coinDuPaquet(selection, sup, styleDuPaquet, zone) {
    const cote = this.caseZ(zone),
      cadre = this.cadreDuNombre(zone, this.placeDuNombre(selection[0])),
      taille = this.dessin(sup, styleDuPaquet),
      w = taille.w * cote,
      h = taille.h * cote,
      rects = selection.map(bloc => this.centreDe(bloc, zone)),
      moyenne = /** @param {"centreX" | "centreY"} cle */ cle =>
        rects.reduce((somme, rect) => somme + rect[cle], 0) / rects.length,
      droite = cadre.x + cadre.w - w - 4,
      bas = cadre.y + Math.max(40, cadre.h) - h;
    return {
      x: Math.max(cadre.x, Math.min(droite, moyenne("centreX") - w / 2)) / (zone.clientWidth || 1),
      y: Math.max(cadre.y, Math.min(bas, moyenne("centreY") - h / 2)) / (zone.clientHeight || 1),
    };
  },
  /** Les couleurs que garde un paquet : celle de chaque élément, à la place qu'il y prend. */
  couleursDuPaquet(selection, lien) {
    const couleurs = /** @type {DescriptionDeCouleurs[]} */ ([]);
    selection.forEach((bloc, i) => {
      couleurs[lien[i]] = this.desc(bloc);
    });
    return this.normaliser(couleurs);
  },
  /** L'élément que forment dix éléments identiques : il suit leur alignement, se pose là où ils étaient (ou à la suite de ceux
   *  de son rang, si on a réuni les nombres) et garde leurs couleurs, chacun à sa place (réglage coché par défaut). Fait
   *  d'éléments de plusieurs nombres, il garde aussi à qui est chacun. */
  paquetForme(selection, sup, zone) {
    const style = this.styleDuNombreDe(selection[0]),
      reunis = Tableau.nombresReunis(),
      direction = directionDesCentres(
        selection.map(bloc => this.centreDe(bloc, zone)).map(rect => ({ x: rect.centreX, y: rect.centreY }))
      ),
      sens = reunis ? null : this.sensDuPaquet(selection, sup, direction, style),
      styleDuPaquet = sens ? { ...style, sens } : style,
      lien = this.garder() ? this.ordrePaquet(selection, sup, zone, styleDuPaquet, direction) : null,
      parts = /** @type {ListeDeProvenances} */ ([]);
    selection.forEach((element, i) => {
      parts[lien ? lien[i] : i] = this.provenanceDe(element);
    });
    const bloc = /** @type {ElementManip} */ ({
      id: this.id(),
      rang: sup,
      ...this.coinDuPaquet(selection, sup, styleDuPaquet, zone),
      ...(lien ? { couleurs: this.couleursDuPaquet(selection, lien) } : {}),
      ...(sens ? { sens } : {}),
      ...this.aQui(provenanceDuPaquet(parts)),
    });
    if (reunis)
      Object.assign(
        bloc,
        this.placeSuivante(
          bloc,
          this.etat().items.filter(element => !selection.includes(element)),
          zone
        )
      );
    return { bloc, style: styleDuPaquet, lien };
  },
  /** Réunit les blocs entourés par le polygone en un paquet. */
  paquet(poly, point, zone) {
    const pris = [...point.querySelectorAll(".pieceManipulable")].filter(element =>
      this.dedans([element.offsetLeft + element.offsetWidth / 2, element.offsetTop + element.offsetHeight / 2], poly)
    );
    const elements = this.etat().items;
    this.paquetDe(
      /** @type {ElementManip[]} */ (pris.map(pri => elements.find(i => i.id === pri.dataset.id)).filter(Boolean)),
      pris,
      zone
    );
  },
  /* choisis : les éléments (données), pris : leurs dessins ; dejaSel : choisis avec la sélection (l'outil n'était pas pris) */
  paquetDe(selection, pris, zone, dejaSel) {
    const comptes = /** @type {Record<string, number>} */ ({}),
      /** Termine l'animation du paquet. */
      fin = () => {
        if (dejaSel) {
          this.choisis.clear();
          Tableau.majNombre();
          Tableau.outils();
        } else this.apresOutil("paquet");
      };
    selection.forEach(i => (comptes[i.rang] = (comptes[i.rang] || 0) + 1));
    const rangs = Object.keys(comptes),
      rang = /** @type {Rang} */ (rangs[0]);
    if (!selection.length) return;
    const nombre = this.placeDuNombre(selection[0]),
      melange = Tableau.enCouloirs() && selection.some(bloc => this.placeDuNombre(bloc) !== nombre);
    if (!melange && rangs.length === 1 && comptes[rang] === 10 && MANIP_SUP[rang]) {
      const sup = MANIP_SUP[rang],
        ids = new Set(selection.map(i => i.id)),
        { bloc, style, lien } = this.paquetForme(selection, sup, zone);
      /* copies des 10 éléments avant le rendu ; l'état est enregistré tout de suite, l'animation se joue au-dessus */
      const fantomes = Mouv.reduit()
        ? []
        : /** @type {CopieAnimee[]} */ (selection.map(i => this.copieDe(i.id)).filter(Boolean));
      this.ecrire(etat => {
        etat.items = etat.items.filter(i => !ids.has(i.id));
        etat.items.push(bloc);
      });
      fin();
      if (fantomes.length === 10)
        this.animerPaquet(
          fantomes,
          bloc.id,
          sup,
          selection.map(i => i.numero),
          lien,
          style
        );
      else fantomes.forEach(fantome => fantome.element.remove());
      toast(`Bravo : 10 ${RANGS[rang].nom} font 1 ${RANGS[sup].singulier} !`);
      return;
    }
    const decrit = /** @type {Rang[]} */ (["m", "c", "d", "u"])
      .filter(cle => comptes[cle])
      .map(cle => `${comptes[cle]} ${comptes[cle] > 1 ? RANGS[cle].nom : RANGS[cle].singulier}`)
      .join(" et ");
    const messageHtml = melange ? NOMBRES_MELANGES_HTML : pourquoiPasDePaquetHtml(rangs, rang, decrit, comptes);
    /* un tracé = un essai : on revient au déplacement des éléments (sauf si les Réglages gardent l'outil) */
    fin();
    this.attention($("#surfaceDuTableau .tableauNumerationZone") || zone, messageHtml);
  },
  /** Montre un messageHtml d'attention près de la zone. */
  attention(zone, messageHtml) {
    zone.querySelector(".manipulationAnnonce")?.remove();
    const alerte = el(
      "div",
      { class: "manipulationAnnonce" },
      html`<div class="manipulationPictogrammeAttention"><svg viewBox="0 0 60 54">
        <path d="M30 3L57 50H3z" fill="${COULEURS_TABLEAUX.jaune}" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M30 18v16" stroke="${COULEURS_TABLEAUX.encre}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="30" cy="42" r="3.2" fill="${COULEURS_TABLEAUX.encre}"/></svg></div><div>
        <b>Attention !</b><p>${html.brut(messageHtml)}</p></div>`
    );
    alerte.onclick = () => alerte.remove();
    zone.append(alerte);
    setTimeout(() => alerte.remove(), 4500);
  },
};
Manip.declarerPartie(membresDesPaquets);

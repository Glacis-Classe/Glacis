/* PROBLÈMES · « MANIPULER » : les gestes sur le tapis et les paquets.
   · gestes : un clic sélectionne un objet, le glisser-déposer le déplace avec toute la sélection, le double-clic le casse ;
     maintenir le clic dans le vide entoure une zone (rectangle, ovale ou forme libre, comme le tableau de numération) ;
   · paquets : « Faire un paquet » (10 éléments identiques deviennent 1 élément du rang supérieur, par un tracé ou sur la
     sélection) et « Casser » (l'inverse, en éventail), avec le panneau « Attention » quand ce n'est pas 10 éléments identiques.
   Couche : fonctions (rituels/). Partie de PbManip (problemes-manipuler.js), ajoutée par PbManip.declarerPartie.
   Données : rien d'écrit : l'état du tapis reste en mémoire dans PbManip pour le problème affiché.
   Accroches : aucune.
   Pourquoi ainsi : coupé de problemes-manipuler.js pour que chaque fichier se lise en entier ; la partie ajoute ses
     membres à PbManip sans en remplacer un, comme les autres objets écrits en plusieurs fichiers (tableaux/manipulation.js). */
import { toast } from "../coeur/messages.js";
import { $, el, html } from "../coeur/page.js";
import { PbManip } from "./problemes-manipuler.js";
import { Probleme } from "./problemes.js";
import { Manip, MANIP_INF, MANIP_SUP } from "../tableaux/manipulation.js";
import { COULEURS_DU_LASSO } from "../tableaux/tableaux-couleurs.js";

/** Un objet posé sur le tapis : son rang (u, d, c), son groupe (-1 : aucun) et sa position en fraction du tapis.
 *  @typedef {{id: string, rang: string, numeroGroupe: number, x: number, y: number}} PieceDuTapis */
/** L'état du tapis du problème affiché. @typedef {{cle: string, pictogramme: string, groupes: import("./problemes-manipuler.js").GroupeDuTapis[], coefficientTaille: number,
 *    items: PieceDuTapis[]}} EtatDuTapis */
/** Ce que les gestes et les paquets emploient de PbManip : son état, ses deux listes (sélection, tapis) et ses petites
 *  actions. @typedef {{etat: EtatDuTapis, choisis: Set<string>, mode: ?string, zone: HTMLElement, id: () => string,
 *    nom: (rang: string, nombre: number, pictogramme: string) => string, rendre: () => void,
 *    marquer: (id: string, actif: boolean) => void, viderSel: () => void, apresOutil: (outil: string) => void,
 *    eclater: (piece: PieceDuTapis) => boolean, casser: (piece: PieceDuTapis) => void,
 *    surSelection: (outil: string) => boolean, paquetDe: (selection: PieceDuTapis[], dejaSel?: boolean) => void,
 *    pourquoiPasDePaquet: (comptes: Record<string, number>, pictogramme: string) => string}} Tapis */

/* Les modules voisins complètent leur objet par parties (Probleme.element, Manip.attention, Manip.dedans) ou écrivent leurs
   tables sans les décrire : les types les décrivent ici, pour la partie employée. */
const ProblemeVoisin = /** @type {{element: (rang: string, pictogramme: string) => {w: number, h: number}}} */ (
  /** @type {unknown} */ (Probleme)
);
/** Les membres que les gestes et les paquets ajoutent à PbManip.
 *  @typedef {{eclater: (piece: PieceDuTapis) => boolean, casser: (piece: PieceDuTapis) => void,
 *    surSelection: (outil: string) => boolean, paquetDe: (selection: PieceDuTapis[], dejaSel?: boolean) => void,
 *    pourquoiPasDePaquet: (comptes: Record<string, number>, pictogramme: string) => string,
 *    brancherItem: (pastille: HTMLElement, piece: PieceDuTapis) => void, brancherLasso: (surface: HTMLElement) => void,
 *    brancherCadre: (tapis: HTMLElement) => void}} MembresDesGestes */
/** Ce que le tableau Numération offre aux gestes du tapis. @typedef {{attention: (tapis: HTMLElement, texte: string) => void,
 *    dedans: (point: number[], contour: number[][]) => boolean, contour: (forme: string, ...bornes: number[]) => number[][],
 *    forme: (outil: string) => string, formeSel: () => string}} ManipulationVoisine */
const ManipVoisin = /** @type {ManipulationVoisine} */ (/** @type {unknown} */ (Manip));
/** @type {Record<string, string>} */
const RANG_INFERIEUR = MANIP_INF;
/** @type {Record<string, string>} */
const RANG_SUPERIEUR = MANIP_SUP;

/** La zone entourée par le geste, sous la forme d'un test « ce point est dedans » : forme libre (le tracé), ovale ou rectangle
 *  (le cadre). Retire le cadre de la page ; une zone minuscule est un simple clic : rien n'est entouré.
 *  @param {string} forme « libre », « ovale » ou « rect » @param {HTMLElement} cadre le cadre dessiné pendant le geste
 *  @param {number[][]} points le tracé, en pixels de la page
 *  @returns {?((positionX: number, positionY: number) => boolean)} le test, ou null s'il n'y a rien d'entouré */
function zoneEntouree(forme, cadre, points) {
  if (forme === "libre") {
    cadre.remove();
    const abscisses = points.map(point => point[0]),
      ordonnees = points.map(point => point[1]);
    if (
      points.length < 4 ||
      (Math.max(...abscisses) - Math.min(...abscisses) < 3 && Math.max(...ordonnees) - Math.min(...ordonnees) < 3)
    )
      return null;
    return (positionX, positionY) => ManipVoisin.dedans([positionX, positionY], points);
  }
  const limites = cadre.getBoundingClientRect();
  cadre.remove();
  if (limites.width < 3 && limites.height < 3) return null;
  const rayonX = limites.width / 2,
    rayonY = limites.height / 2;
  if (forme === "ovale")
    return (positionX, positionY) =>
      rayonX > 0 &&
      rayonY > 0 &&
      ((positionX - limites.left - rayonX) / rayonX) ** 2 + ((positionY - limites.top - rayonY) / rayonY) ** 2 <= 1;
  return (positionX, positionY) =>
    positionX >= limites.left && positionX <= limites.right && positionY >= limites.top && positionY <= limites.bottom;
}

PbManip.declarerPartie({
  /** Casse : 10 éléments du rang inférieur, en éventail (deux rangées de 5) ; ils gardent la couleur de leur groupe.
   *  @this {Tapis} @param {PieceDuTapis} piece l'objet cassé @returns {boolean} faux s'il n'y avait rien à casser */
  eclater(piece) {
    const inf = RANG_INFERIEUR[piece.rang];
    if (!inf || inf === "m") return false;
    const tapis = this.zone,
      largeur = tapis.clientWidth,
      hauteur = tapis.clientHeight,
      taille = this.etat.coefficientTaille * largeur,
      modele = ProblemeVoisin.element(inf, this.etat.pictogramme);
    const k = this.etat.items.findIndex(i => i.id === piece.id);
    if (k < 0) return false;
    this.etat.items.splice(k, 1);
    for (let i = 0; i < 10; i++) {
      const colonne = i % 5,
        row = Math.floor(i / 5);
      this.etat.items.push({
        id: this.id(),
        rang: inf,
        numeroGroupe: piece.numeroGroupe,
        x: Math.min(0.97, piece.x + (colonne * (modele.w * taille + taille * 0.3)) / largeur),
        y: Math.min(0.93, piece.y + (row * (modele.h * taille + taille * 0.3)) / hauteur),
      });
    }
    return true;
  },
  /** Casse un objet de rang supérieur en 10 éléments du rang inférieur.
   *  @this {Tapis} @param {PieceDuTapis} piece */
  casser(piece) {
    if (!RANG_INFERIEUR[piece.rang])
      return toast(`Un objet seul ne se casse pas : c'est le plus petit élément.`, "warn");
    this.eclater(piece);
    this.choisis.delete(piece.id);
    this.apresOutil("casser");
  },
  /** Applique l'outil choisi aux objets déjà sélectionnés ; dit si c'est fait.
   *  @this {Tapis} @param {string} outil « paquet » ou « casser » @returns {boolean} */
  surSelection(outil) {
    const selection = this.etat.items.filter(i => this.choisis.has(i.id));
    if (!selection.length) return false;
    if (outil === "casser") {
      const cassables = selection.filter(i => RANG_INFERIEUR[i.rang]);
      if (!cassables.length) return false;
      cassables.forEach(i => this.eclater(i));
      this.choisis.clear();
      this.rendre();
      return true;
    }
    if (selection.length < 2) return false;
    this.paquetDe(selection, true);
    return true;
  },
  /** « Faire un paquet » : exactement 10 éléments identiques ; sinon, le panneau « Attention » du tableau de numération.
   *  @this {Tapis} @param {PieceDuTapis[]} selection les objets entourés ou sélectionnés
   *  @param {boolean} [dejaSel] ils étaient déjà sélectionnés (la sélection est vidée à la fin) */
  paquetDe(selection, dejaSel) {
    const tapis = this.zone,
      e = this.etat.pictogramme,
      /** @type {Record<string, number>} */
      comptes = {};
    selection.forEach(i => (comptes[i.rang] = (comptes[i.rang] || 0) + 1));
    const rangs = Object.keys(comptes),
      rang = rangs[0],
      /** Termine l'outil « Faire un paquet » : vide la sélection ou quitte l'outil. */
      fin = () => {
        if (dejaSel) {
          this.choisis.clear();
          this.rendre();
        } else this.apresOutil("paquet");
      };
    if (!selection.length) return;
    if (rangs.length === 1 && comptes[rang] === 10 && rang !== "c") {
      const sup = RANG_SUPERIEUR[rang],
        centreX = selection.reduce((cumul, i) => cumul + i.x, 0) / 10,
        centreY = selection.reduce((cumul, i) => cumul + i.y, 0) / 10,
        ids = new Set(selection.map(i => i.id)),
        groupesPris = new Set(selection.map(i => i.numeroGroupe));
      tapis.querySelectorAll(".pieceManipulable").forEach(element => {
        if (ids.has(/** @type {HTMLElement} */ (element).dataset.id ?? "")) element.classList.add("pieceEchangee");
      });
      setTimeout(() => {
        this.etat.items = this.etat.items.filter(i => !ids.has(i.id));
        this.etat.items.push({
          id: this.id(),
          rang: sup,
          numeroGroupe: groupesPris.size === 1 ? [...groupesPris][0] : -1,
          x: Math.max(0, Math.min(0.8, centreX)),
          y: Math.max(0, Math.min(0.85, centreY)),
        });
        fin();
        toast(`Bravo : ${this.nom(rang, 10, e)} font ${this.nom(sup, 1, e)} !`);
      }, 380);
      return;
    }
    fin();
    ManipVoisin.attention(tapis, this.pourquoiPasDePaquet(comptes, e));
  },
  /** Ce que l'enseignant lit quand le tracé n'est pas un paquet de 10 éléments identiques : un mélange de rangs, une centaine
   *  (pas de paquet de 100), ou un nombre d'éléments qui n'est pas 10.
   *  @this {Tapis} @param {Record<string, number>} comptes le nombre d'éléments tracés par rang @param {string} e le pictogramme
   *  @returns {string} un morceau html */
  pourquoiPasDePaquet(comptes, e) {
    const [rang, ...autresRangs] = Object.keys(comptes);
    if (autresRangs.length) {
      const decrit = ["c", "d", "u"].filter(cle => comptes[cle]).map(cle => this.nom(cle, comptes[cle], e));
      return html`Un paquet se fait avec 10 éléments <b>identiques</b>. Ici, il y a ${decrit.join(" et ")}.`;
    }
    if (rang === "c") return html`On ne fait pas de paquet de ${e === "€" ? "billets de 100 €" : "centaines"} ici.`;
    return html`Il faut exactement <b>${this.nom(rang, 10, e)}</b> pour faire ${this.nom(RANG_SUPERIEUR[rang], 1, e)}. Ici, il y en a ${comptes[rang]}.`;
  },
  /** Branche sur un objet le clic, le glisser-déposer et le double-clic (casser).
   *  @this {Tapis} @param {HTMLElement} pastille l'objet dessiné @param {PieceDuTapis} piece sa description */
  brancherItem(pastille, piece) {
    /** @type {?{x: number, y: number, bouge: boolean, etaitSel: boolean, ajout: boolean, els: Array<{x: HTMLElement, gauche: number, haut: number}>}} */
    let dep = null;
    pastille.addEventListener("pointerdown", evenement => {
      if (this.mode === "paquet" || evenement.button > 0) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      pastille.setPointerCapture?.(evenement.pointerId);
      const etaitSel = this.choisis.has(piece.id),
        ajout = evenement.shiftKey || evenement.ctrlKey || evenement.metaKey;
      if (this.mode !== "casser" && !etaitSel) {
        if (!ajout) this.viderSel();
        this.marquer(piece.id, true);
      }
      const groupe =
        this.mode === "casser" ? [pastille] : [...this.zone.querySelectorAll(".pieceManipulable.elementChoisi")];
      dep = {
        x: evenement.clientX,
        y: evenement.clientY,
        bouge: false,
        etaitSel,
        ajout,
        els: groupe.map(piece => ({ x: piece, gauche: piece.offsetLeft, haut: piece.offsetTop })),
      };
      groupe.forEach(piece => piece.classList.add("prise"));
    });
    pastille.addEventListener("pointermove", evenement => {
      if (!dep) return;
      if (evenement.buttons === 0) return lacher();
      const dx = evenement.clientX - dep.x,
        dy = evenement.clientY - dep.y;
      if (Math.hypot(dx, dy) > 4) dep.bouge = true;
      if (this.mode === "casser" || !dep.bouge) return;
      dep.els.forEach(pris => {
        pris.x.style.left = pris.gauche + dx + "px";
        pris.x.style.top = pris.haut + dy + "px";
      });
    });
    /** Fin du geste : un clic simple (sélection) ou un objet déposé à son nouvel endroit. */
    const lacher = () => {
      if (!dep) return;
      const prise = dep;
      dep = null;
      prise.els.forEach(pris => pris.x.classList.remove("prise"));
      if (this.mode === "casser") {
        if (!prise.bouge) this.casser(piece);
        return;
      }
      if (!prise.bouge) {
        if (prise.etaitSel && prise.ajout) this.marquer(piece.id, false);
        else if (prise.etaitSel) {
          this.viderSel();
          this.marquer(piece.id, true);
        }
        return;
      }
      const largeur = this.zone.clientWidth,
        hauteur = this.zone.clientHeight;
      for (const pris of prise.els) {
        const k = this.etat.items.findIndex(i => i.id === pris.x.dataset.id);
        if (k < 0) continue;
        const i = this.etat.items[k];
        i.x = Math.max(-0.02, Math.min(0.98, pris.x.offsetLeft / largeur));
        i.y = Math.max(-0.02, Math.min(0.95, pris.x.offsetTop / hauteur));
        this.etat.items.push(this.etat.items.splice(k, 1)[0]);
      } // l'élément déplacé passe devant
      this.rendre();
    };
    pastille.addEventListener("pointerup", lacher);
    pastille.addEventListener("pointercancel", lacher);
    pastille.addEventListener("dblclick", evenement => {
      evenement.stopPropagation();
      if (this.mode !== "casser") this.casser(piece);
    });
  },
  /** Outil « Faire un paquet » : un tracé autour des éléments (forme du tableau de numération : libre, rectangle, ovale).
   *  @this {Tapis} @param {HTMLElement} surface le tapis */
  brancherLasso(surface) {
    if (this.mode !== "paquet") return;
    /** @type {?number[][]} */
    let pts = null;
    /** @type {?HTMLElement} */
    let trace = null;
    let forme = "libre";
    /** @returns {number[][]} */
    const contour = () => {
      const points = /** @type {number[][]} */ (pts);
      return forme === "libre" ? points : ManipVoisin.contour(forme, ...points[0], ...(points.at(-1) ?? []));
    };
    // début du tracé : bouton principal seulement ; la forme (libre, rectangle, ovale) est celle du tableau de numération
    surface.addEventListener("pointerdown", evenement => {
      if (evenement.button > 0) return;
      evenement.preventDefault();
      surface.setPointerCapture?.(evenement.pointerId);
      const limites = surface.getBoundingClientRect();
      pts = [[evenement.clientX - limites.left, evenement.clientY - limites.top]];
      forme = ManipVoisin.forme("paquet");
      trace = el(
        "div",
        { class: "calqueLasso" },
        html`<svg width="100%" height="100%"><path d="" fill="${COULEURS_DU_LASSO.voile}" stroke="${
          COULEURS_DU_LASSO.contour
        }" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      );
      surface.append(trace);
    });
    // pendant le geste, le contour est redessiné à chaque mouvement
    surface.addEventListener("pointermove", evenement => {
      if (!pts) return;
      const limites = surface.getBoundingClientRect();
      pts.push([evenement.clientX - limites.left, evenement.clientY - limites.top]);
      /** @type {Element} */ ($("path", /** @type {HTMLElement} */ (trace))).setAttribute(
        "d",
        "M" +
          contour()
            .map(point => point.map(coordonnee => coordonnee.toFixed(1)).join(" "))
            .join("L") +
          (forme === "libre" ? "" : "Z")
      );
    });
    // fin du geste : un tracé trop petit est ignoré ; sinon les pièces dont le centre est dans le contour forment un paquet
    surface.addEventListener("pointerup", () => {
      if (!pts) return;
      const points = contour(),
        n = pts.length;
      pts = null;
      setTimeout(() => trace?.remove(), 300);
      const abscisses = points.map(point => point[0]),
        ordonnees = points.map(point => point[1]),
        grand =
          Math.max(...abscisses) - Math.min(...abscisses) > 6 && Math.max(...ordonnees) - Math.min(...ordonnees) > 6;
      if (!(forme === "libre" ? n > 6 : grand)) return;
      const pris = new Set(
        [...surface.querySelectorAll(".pieceManipulable")]
          .filter(piece =>
            ManipVoisin.dedans(
              [piece.offsetLeft + piece.offsetWidth / 2, piece.offsetTop + piece.offsetHeight / 2],
              points
            )
          )
          .map(piece => piece.dataset.id)
      );
      this.paquetDe(this.etat.items.filter(i => pris.has(i.id)));
    });
  },
  /** Sélection de zone : maintenir le clic dans le vide du tapis (rectangle, ovale ou forme libre, comme le tableau de numération).
   *  @this {Tapis} @param {HTMLElement} tapis le tapis */
  brancherCadre(tapis) {
    tapis.addEventListener("pointerdown", evenement => {
      if (this.mode || evenement.button > 0 || /** @type {Element} */ (evenement.target).closest(".pieceManipulable"))
        return;
      evenement.preventDefault();
      const departX = evenement.clientX,
        departY = evenement.clientY,
        forme = ManipVoisin.formeSel(),
        pts = [[departX, departY]];
      const cadre =
        forme === "libre"
          ? el("div", { class: "manipulationLibre" }, html`<svg width="100%" height="100%"><path d=""/></svg>`)
          : el("div", { class: "manipulationCadre" + (forme === "ovale" ? " ovale" : "") });
      document.body.append(cadre);
      if (!(evenement.shiftKey || evenement.ctrlKey || evenement.metaKey)) this.viderSel();
      /** Met à jour le cadre de sélection pendant que la souris bouge. */
      const poser = (/** @type {PointerEvent} */ e) => {
        if (forme === "libre") {
          pts.push([e.clientX, e.clientY]);
          /** @type {Element} */ ($("path", cadre)).setAttribute(
            "d",
            "M" + pts.map(point => point.map(coordonnee => coordonnee.toFixed(1)).join(" ")).join("L") + "Z"
          );
        } else
          Object.assign(cadre.style, {
            left: Math.min(departX, e.clientX) + "px",
            top: Math.min(departY, e.clientY) + "px",
            width: Math.abs(e.clientX - departX) + "px",
            height: Math.abs(e.clientY - departY) + "px",
          });
      };
      const bouger = (/** @type {PointerEvent} */ e) => {
        if (e.buttons === 0) return fin();
        poser(e);
      };
      /** Fin du geste : trouve les objets entourés et les ajoute à la sélection. */
      const fin = () => {
        removeEventListener("pointermove", bouger, true);
        removeEventListener("pointerup", fin, true);
        removeEventListener("pointercancel", fin, true);
        const dedans = zoneEntouree(forme, cadre, pts);
        if (!dedans) return;
        tapis.querySelectorAll(".pieceManipulable").forEach(element => {
          const rect = element.getBoundingClientRect();
          if (dedans(rect.left + rect.width / 2, rect.top + rect.height / 2))
            this.marquer(/** @type {HTMLElement} */ (element).dataset.id ?? "", true);
        });
      };
      addEventListener("pointermove", bouger, true);
      addEventListener("pointerup", fin, true);
      addEventListener("pointercancel", fin, true);
    });
  },
});

/* Atelier, gestes : poser, déplacer, redimensionner et écrire sur la page, et mettre des images.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/ (temps, messages, vues), texte-riche.js
     et imagier.js.
   Données : rien ne s'enregistre ici : un geste change l'élément (Atelier.doc) et redessine ; une image collée ou choisie
     est réduite (1 400 px au plus) et gardée dans la fiche.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.brancherGestes écoute le toucher sur la page, les
     touches du clavier et le collage d'une image (les touches et le collage ne comptent que si la vue « atelier » est
     ouverte et qu'aucune fenêtre ne l'est). */
import { FORME_SELON_LE_TYPE, TAILLE_SELON_LE_TYPE } from "./atelier-gestes-tailles.js";
import { Atelier } from "./atelier.js";
import { Imagier } from "./imagier.js";
import { $, esc } from "../coeur/page.js";
import { vue } from "../coeur/vues.js";

/** La case touchée d'un tableau ou d'une opération : l'élément, la colonne et la rangée.
 *  @typedef {{ id: string, colonne: number, rangee: number }} CaseTouchee */
/** Un glissé en cours sur la page : l'élément touché, l'échelle (pixels par mm), le point de départ, l'élément tel qu'il
 *  était, la page à l'écran, et ce que le geste fait (« taille » : par la poignée ; « deja » : il était déjà choisi).
 *  @typedef {{ e: import("./atelier.js").ElementAtelier, k: number, socle: import("./atelier-fiches-banque.js").SocleDePage,
 *    deja: boolean, taille: boolean, departX: number, departY: number, origine: import("./atelier.js").ElementAtelier,
 *    rect: DOMRect, bouge: boolean }} GesteSurLaPage */

const PARTIE_GESTES_DE_L_ATELIER = {
  grilleImg: "",

  /** Écrit la grille des images de l'imagier. @returns {string} */
  grilleImagier: () =>
    (Atelier.grilleImg ||= `<div class="atelierImagier">${Imagier.CATS.map(
      categorie =>
        `<h4 class="atelierImagierCategorie">${categorie}</h4>${Imagier.liste()
          .filter(cle => Imagier.DESSINS[cle].cat === categorie)
          .map(
            cle =>
              `<button type="button" data-img="${cle}" class="" title="${esc(Imagier.DESSINS[cle].nom)}" aria-label="${esc(Imagier.DESSINS[cle].nom)}">` +
              `<svg viewBox="0 0 100 100" aria-hidden="true">${Imagier.svg(cle)}</svg></button>`
          )
          .join("")}`
    ).join("")}</div>`),

  /* dupliquer, mettre devant, supprimer, détacher (ruban et réglages) */
  objet(/** @type {string | undefined} */ action) {
    const e = Atelier.element(Atelier.elementChoisi),
      els = Atelier.P().elements;
    if (!e) return;
    if (Atelier.edition?.id === e.id && action !== "suppr") Atelier.validerTexte();
    else Atelier.edition = null;
    if (action === "suppr") {
      Atelier.P().elements = els.filter(
        (/** @type {import('./atelier.js').ElementAtelier} */ element) => element !== e && element.attache !== e.id
      );
      Atelier.elementChoisi = null;
    } else if (action === "devant") {
      const siens = els.filter(
        (/** @type {import('./atelier.js').ElementAtelier} */ element) => element.attache === e.id
      );
      Atelier.P().elements = [
        ...els.filter(
          (/** @type {import('./atelier.js').ElementAtelier} */ element) => element !== e && !siens.includes(element)
        ),
        e,
        ...siens,
      ];
    } else if (action === "detacher") {
      delete e.attache;
      e.x = Atelier.cran(e.x - 8, Atelier.socle().x);
    } else {
      const copie = { ...structuredClone(e), id: "e" + Atelier.compteur++, y: e.y + (Atelier.doc.grille ? 8 : 6) };
      if (!Atelier.doc.grille) copie.x += 4;
      delete copie.attache;
      els.push(copie);
      for (const i of els.filter(
        (/** @type {import('./atelier.js').ElementAtelier} */ element) => element.attache === e.id
      ))
        els.push({ ...structuredClone(i), id: "e" + Atelier.compteur++, attache: copie.id });
      Atelier.elementChoisi = copie.id;
    }
    Atelier.dessiner();
  },

  /* taille qui découle du contenu : cases d'une opération, lignes ou cases d'une réponse, hauteur d'un schéma ;
     sert aussi à la banque (composer) */
  taille(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    TAILLE_SELON_LE_TYPE.get(e.type)?.(e);
  },

  /* la taille suit le contenu : carreaux entiers, cases carrées, proportions d'une image */
  ajuster(/** @type {import('./atelier.js').ElementAtelier} */ e) {
    const format = Atelier.F();
    Atelier.taille(e);
    FORME_SELON_LE_TYPE.get(e.type)?.(e);
    e.w = Math.max(2, Math.min(format.w, +e.w || 2));
    e.x = Math.max(0, Math.min(format.w - 4, +e.x || 0));
    e.y = Math.max(0, Math.min(format.h - 4, +e.y || 0));
    Atelier.suivre();
  },

  /** Insère un nouvel élément sur la page.
   *  @param {string} type @param {Partial<import('./atelier.js').ReglagesDElement> & { w?: number, h?: number }} [plus]
   *  @param {?PointXY} [endroit]
   *  @returns {import('./atelier.js').ElementAtelier} */
  inserer(type, plus = {}, endroit = null) {
    const typeInfo = Atelier.TYPES[type],
      socle = Atelier.socle(),
      els = Atelier.P().elements,
      nouvelElement = /** @type {import('./atelier.js').ElementAtelier} */ ({
        id: "nouvelElement" + Atelier.compteur++,
        type,
        w: Math.min(typeInfo.w, socle.W),
        h: typeInfo.h,
        ...structuredClone(typeInfo.base),
        ...plus,
      }),
      cible = Atelier.element(Atelier.elementChoisi);
    if (type === "consigne") {
      nouvelElement.numero =
        els.filter((/** @type {import('./atelier.js').ElementAtelier} */ element) => element.numero).length + 1;
      nouvelElement.w = socle.W - 8;
    }
    if (endroit) {
      nouvelElement.x = Atelier.cran(endroit.x - nouvelElement.w / 2, socle.x);
      nouvelElement.y = Atelier.cran(endroit.y - nouvelElement.h / 2, socle.y);
    } else {
      const bas = Math.max(
        socle.y,
        ...els.map(
          (/** @type {import('./atelier.js').ElementAtelier} */ element) =>
            element.y + (Atelier.estTexte(element) ? 8 : element.h) + 4
        )
      );
      nouvelElement.x = type === "consigne" ? socle.x + 8 : socle.x;
      nouvelElement.y = Atelier.cran(bas + nouvelElement.h <= socle.y + socle.H ? bas : socle.y + socle.H / 2, socle.y);
    }
    Atelier.ajuster(nouvelElement);
    els.push(nouvelElement);
    if (type === "icone") {
      // posée à un endroit : sur le texte le plus proche ; sinon sur le texte choisi, s'il n'a pas déjà son icône
      const libre =
          cible &&
          Atelier.estTexte(cible) &&
          !els.some((/** @type {import('./atelier.js').ElementAtelier} */ element) => element.attache === cible.id),
        centre = endroit ? Atelier.aimant(nouvelElement) : libre && cible;
      if (centre) nouvelElement.attache = centre.id;
    }
    Atelier.elementChoisi = nouvelElement.id;
    Atelier.dessiner();
    return nouvelElement;
  },

  /* ---------- gestes : glisser, taille, écrire ---------- */
  /** @returns {?PointXY} */
  pointPage: (/** @type {MouseEvent} */ souris) => {
    const rect = Atelier.dansAtelier("#atelierPageEnCours").getBoundingClientRect(),
      k = +(/** @type {string} */ (Atelier.dansAtelier("#atelierPageEnCours").dataset.zoom)) * Atelier.PX;
    return souris.clientX > rect.left &&
      souris.clientX < rect.right &&
      souris.clientY > rect.top &&
      souris.clientY < rect.bottom
      ? { x: (souris.clientX - rect.left) / k, y: (souris.clientY - rect.top) / k }
      : null;
  },

  /* les gestes de la page : toucher et glisser un élément, touches du clavier, coller une image */
  brancherGestes() {
    Atelier.dansAtelier("#atelierPageEnCours").addEventListener(
      "pointerdown",
      (/** @type {PointerEvent} */ evenement) => Atelier.toucherPage(evenement)
    );
    document.addEventListener("keydown", evenement => Atelier.clavierPage(evenement));
    document.addEventListener("paste", evenement => Atelier.collerPage(evenement));
  },

  /* toucher la page : choisir un élément, puis le glisser (ou le redimensionner par sa poignée) ou le travailler au relâcher */
  toucherPage(/** @type {PointerEvent} */ evenement) {
    const cible = /** @type {HTMLElement} */ (evenement.target);
    if (cible.matches("input")) return;
    const elementVu = /** @type {?HTMLElement} */ (cible.closest(".atelierElement")),
      k = +(/** @type {string} */ (Atelier.dansAtelier("#atelierPageEnCours").dataset.zoom)) * Atelier.PX,
      socle = Atelier.socle();
    Atelier.validerLigne();
    if (!elementVu) {
      if (Atelier.elementChoisi) {
        Atelier.validerTexte();
        Atelier.elementChoisi = null;
        Atelier.dessiner();
      }
      return;
    }
    const e = Atelier.element(elementVu.dataset.id);
    if (!e || elementVu.isContentEditable) return;
    const deja = Atelier.elementChoisi === e.id,
      taille = cible.classList.contains("atelierPoignee"),
      departX = evenement.clientX,
      departY = evenement.clientY,
      origine = { ...e },
      rect = Atelier.dansAtelier("#atelierPageEnCours").getBoundingClientRect();
    const geste = {
      e,
      k,
      socle: socle,
      deja,
      taille,
      departX: departX,
      departY: departY,
      origine: origine,
      rect: rect,
      bouge: false,
    };
    Atelier.validerTexte();
    Atelier.elementChoisi = e.id;
    Atelier.dessiner();
    evenement.preventDefault();
    const suivre = (/** @type {PointerEvent} */ souris) => Atelier.suivreGeste(souris, geste);
    /** Termine le geste (déplacer ou redimensionner). */
    const fin = (/** @type {PointerEvent} */ souris) => {
      removeEventListener("pointermove", suivre);
      removeEventListener("pointerup", fin);
      removeEventListener("pointercancel", fin);
      Atelier.finGeste(souris, geste);
    };
    addEventListener("pointermove", suivre);
    addEventListener("pointerup", fin);
    addEventListener("pointercancel", fin);
  },

  /* pendant le glissé : l'élément suit le doigt (déplacé, ou agrandi par la poignée), calé sur la grille */
  suivreGeste(/** @type {PointerEvent} */ souris, /** @type {GesteSurLaPage} */ geste) {
    const { e, k, socle: socle, origine: origine, departX: departX, departY: departY, taille } = geste;
    const dx = (souris.clientX - departX) / k,
      dy = (souris.clientY - departY) / k;
    if (!geste.bouge && Math.hypot(dx, dy) < 0.8) return;
    geste.bouge = true;
    if (taille) {
      e.w = Math.max(4, Atelier.cranT(origine.w + dx));
      if (!Atelier.estTexte(e) && !(e.type === "image" && e.prop))
        e.h = Math.max(4, Atelier.cranT(origine.h + (e.type === "icone" ? dx : dy)));
    } else {
      e.x = Atelier.cran(origine.x + dx, socle.x);
      e.y = Atelier.cran(origine.y + dy, socle.y);
      if (e.type === "icone") {
        const aimante = Atelier.aimant({ ...e, x: origine.x + dx, y: origine.y + dy });
        if (aimante) e.attache = aimante.id;
        else delete e.attache;
      }
    }
    Atelier.ajuster(e);
    Atelier.dessinerPage();
  },

  /* au relâcher : un simple toucher sur l'élément déjà choisi l'écrit ; un glissé le remet au-dessus */
  /** @returns {void} */
  finGeste(/** @type {PointerEvent} */ souris, /** @type {GesteSurLaPage} */ geste) {
    const { e, deja } = geste;
    if (!geste.bouge && deja && Atelier.seRemplitAuToucher(e)) return Atelier.toucherLElementChoisi(souris, geste);
    /* le dernier déplacé passe au-dessus (une petite icône ne reste pas sous un tableau), ses icônes aimantées avec lui */
    if (geste.bouge) {
      const siens = Atelier.P().elements.filter(
        (/** @type {import('./atelier.js').ElementAtelier} */ element) => element.attache === e.id
      );
      Atelier.P().elements = [
        ...Atelier.P().elements.filter(
          (/** @type {import('./atelier.js').ElementAtelier} */ element) => element !== e && !siens.includes(element)
        ),
        e,
        ...siens,
      ];
    }
    Atelier.dessiner();
  },

  /* un élément qu'un toucher remplit quand il est déjà choisi : un texte, des lignes, une opération, un tableau */
  /** @returns {boolean} */
  seRemplitAuToucher: (/** @type {import('./atelier.js').ElementAtelier} */ e) =>
    Atelier.estTexte(e) || ["seyes", "operation", "tableau"].includes(e.type),

  /* un toucher sur l'élément déjà choisi : écrire le texte, la ligne, la case de l'opération ou du tableau touchée */
  /** @returns {void} */
  toucherLElementChoisi(/** @type {PointerEvent} */ souris, /** @type {GesteSurLaPage} */ geste) {
    const { e, k, rect } = geste,
      pointX = (souris.clientX - rect.left) / k - e.x,
      pointY = (souris.clientY - rect.top) / k - e.y;
    if (Atelier.estTexte(e)) return Atelier.ecrire(e);
    if (e.type === "seyes") return Atelier.ecrireLigne(e, Math.floor(pointY / (4 * e.pas)));
    if (e.type === "operation") {
      Atelier.caseAct = Atelier.caseToucheeDansLOperation(e, pointX, pointY);
      return Atelier.dessiner();
    }
    const x = Atelier.colonnesDuTableau(e);
    return Atelier.ecrireCase(
      e,
      Math.floor(pointY / (e.h / /** @type {number} */ (e.lignes))),
      Math.max(0, x.findIndex(valeur => valeur > pointX) - 1)
    );
  },

  /* la case d'une opération sous le point touché (en mm, depuis son coin) ; les retenues sont plus basses */
  /** @returns {CaseTouchee} */
  caseToucheeDansLOperation(
    /** @type {import('./atelier.js').ElementAtelier} */ e,
    /** @type {number} */ pointX,
    /** @type {number} */ pointY
  ) {
    const pose = Atelier.poseOp(e),
      decalageOp = pose.rangeesRetenue ? e.tailleCase * 0.55 : 0,
      rangee = pointY < decalageOp ? 0 : pose.rangeesRetenue + Math.floor((pointY - decalageOp) / e.tailleCase);
    return {
      id: e.id,
      colonne: Atelier.bornes(Math.floor(pointX / e.tailleCase), pose.de, pose.colonnes - 1),
      rangee: Atelier.bornes(rangee, 0, pose.rangees - 1),
    };
  },

  /* touches : Ctrl + Z et Ctrl + Y annulent et rétablissent (atelier-historique.js), Suppr efface l'élément choisi, les
     flèches le déplacent d'un cran */
  clavierPage(/** @type {KeyboardEvent} */ evenement) {
    if (vue !== "atelier" || $(".fondDeDialogue")) return;
    const cible = /** @type {HTMLElement} */ (evenement.target);
    const champ = cible.isContentEditable || cible.matches?.("input,select,textarea");
    if (!champ && Atelier.toucheHisto(evenement)) return;
    const e = Atelier.element(Atelier.elementChoisi);
    if (!e || champ) return;
    const pas = Atelier.doc.grille ? Atelier.G : 1;
    if (evenement.key === "Delete" || evenement.key === "Backspace") {
      Atelier.P().elements = Atelier.P().elements.filter(
        (/** @type {import('./atelier.js').ElementAtelier} */ element) => element !== e
      );
      Atelier.elementChoisi = null;
      Atelier.dessiner();
      evenement.preventDefault();
    }
    const deplacements = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[
      /** @type {"ArrowLeft"} */ (evenement.key)
    ];
    if (deplacements && !e.attache) {
      e.x += deplacements[0];
      e.y += deplacements[1];
      Atelier.ajuster(e);
      Atelier.dessiner();
      evenement.preventDefault();
    }
  },

  /* coller une image au clavier */
  collerPage(/** @type {ClipboardEvent} */ evenement) {
    if (vue !== "atelier" || $(".fondDeDialogue")) return;
    const fichier = [...(evenement.clipboardData?.files || [])].find(fichierDepose =>
      /^image\//.test(fichierDepose.type)
    );
    if (!fichier) return;
    evenement.preventDefault();
    Atelier.ajouterImage(fichier);
  },
};
Atelier.declarerPartie(PARTIE_GESTES_DE_L_ATELIER);
/** Les membres des gestes (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_GESTES_DE_L_ATELIER} MembresDesGestes */

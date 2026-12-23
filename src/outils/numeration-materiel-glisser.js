/* Tableau de numération, mode Matériel, glisser : prendre un bloc ou une pile de la réserve, le lâcher dans une colonne,
   les refus (avec leur explication), le retour d'un bloc refusé et l'arrivée d'un bloc.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js, coeur/physique.js et numeration-noms.js ;
     employé par outils/numeration.js (qui l'attend à son chargement).
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie le matériel de la Numération (compteurs de chaque
     colonne, blocs en vol).
   Accroches : ajoute ses membres à Numeration par Numeration.declarerPartie ; Manipuler.glisser fait le glisser.
   Pourquoi ainsi : sorti de numeration-materiel.js (dessin et commandes) : une partie ajoute des membres à l'objet, elle
     n'en remplace aucun. */

import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { el, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { Manipuler } from "./manipuler.js";
import { NUM_BLOC, NUM_PLEIN, NUM_RANGS, NUM_UN_BLOC } from "./numeration-noms.js";
import { Numeration } from "./numeration.js";

/** @typedef {import("./numeration.js").TableauDeNumeration} TableauDeNumeration */
/** @typedef {import("../coeur/physique.js").CopieVolante} CopieVolante la copie d'un bloc et la boîte de son dessin */
/** Le bloc qu'on tient : son rang et, pour un bloc déjà dans le tableau, sa colonne et son dessin.
 *  @typedef {{rang: number, i?: number, groupe?: SVGGraphicsElement}} BlocEnMain */
/** Le mode Matériel, glisser : prendre, viser, lâcher, refuser et faire arriver les blocs.
 *  @typedef {{centre: (element: Element) => [number, number], cellule: (colonne: number) => ?HTMLElement,
 *    blocVol: (rang: number, k?: number) => {html: MorceauHtml, w: number, h: number},
 *    colonneSous: (x: number, y: number) => number, viser: (x: number, y: number) => void,
 *    prendre: (evenement: PointerEvent, colonne: number, groupe: ?SVGGraphicsElement) => void,
 *    prendreReserve: (evenement: PointerEvent, rang: number, pile: Element) => void,
 *    ajouterBloc: (colonne: number, x: number, y: number, vol: boolean) => boolean,
 *    arrive: (colonne: number, numeroBloc: number, x: number, y: number, vol: boolean) => void,
 *    tomberBloc: (colonne: number, numeroBloc: number, x: number, y: number, vol: boolean) => void,
 *    signaler: (colonne: number) => void, lacher: (src: BlocEnMain, x: number, y: number) => boolean,
 *    fantome: (rang: number, x: number, y: number) => CopieVolante,
 *    refuser: (src: BlocEnMain, x: number, y: number, colonneCible: number, message: string) => boolean,
 *    pourquoi: (rang: number, rangCible: number) => string,
 *    retour: (src: BlocEnMain, x: number, y: number) => void}} MembresDuGlisser */

Numeration.declarerPartie(
  /** @satisfies {MembresDuGlisser & ThisType<TableauDeNumeration>} */ ({
    centre(e) {
      const numero = e.getBoundingClientRect();
      return [numero.left + numero.width / 2, numero.top + numero.height / 2];
    },
    cellule(i) {
      return this.corps?.querySelector(`.numerationPile td[data-colonne-pile="${i}"]`) || null;
    },
    /** un bloc de rang r tel qu'il est dessiné dans sa colonne (même échelle, 44 à 190 px) : html et taille de la copie qui suit le doigt */
    blocVol(rang, k = 1) {
      const dessin = this.dessin(rang, 1),
        svg = /** @type {SVGSVGElement | undefined} */ (
          this.corps?.querySelector(`.numerationPile td[data-colonne-pile="${this.colonnes().length - 1 - rang}"] svg`)
        ),
        largeur = dessin.largeur + 4,
        hauteur = dessin.hauteur + 4;
      let e = Math.max(0.5, svg?.getScreenCTM?.()?.a || 1.5);
      const cote = Math.max(largeur, hauteur) * e;
      if (cote < 44) e *= 44 / cote;
      else if (cote > 190) e *= 190 / cote;
      const dessinDesBlocsHtml = dessin.blocs;
      return {
        html: html`<svg viewBox="-2 -2 ${largeur} ${hauteur}">${html.brut(dessinDesBlocsHtml)}</svg>`,
        w: largeur * e * k,
        h: hauteur * e * k,
      };
    },
    /** la colonne (numéro) sous le point (x, y) de l'écran, −1 hors du tableau */
    colonneSous(x, y) {
      const tab = this.corps?.querySelector(".numerationMateriel .numerationTableau");
      if (!tab) return -1;
      const cadreTableau = tab.getBoundingClientRect();
      if (x < cadreTableau.left || x > cadreTableau.right || y < cadreTableau.top || y > cadreTableau.bottom) return -1;
      return [...tab.querySelectorAll(".numerationPile td")].findIndex(cellule => {
        const numero = cellule.getBoundingClientRect();
        return x >= numero.left && x <= numero.right;
      });
    },
    /** la colonne visée pendant le geste est entourée */
    viser(x, y) {
      const numeroCol = x < 0 ? -1 : this.colonneSous(x, y);
      this.corps
        ?.querySelectorAll(".numerationPile td")
        .forEach((cellule, i) => cellule.classList.toggle("cibleDuGlisser", i === numeroCol));
    },
    /** appui sur une colonne : un bloc du tableau qu'on emporte, ou (sans bloc, ou sans bouger) un clic : un de plus */
    prendre(evenement, i, groupe) {
      const rang = this.colonnes()[i]?.rang;
      if (rang == null) return;
      const clic = () => this.ajouterBloc(i, evenement.clientX, evenement.clientY, false);
      if (!groupe) return Manipuler.glisser(evenement, { html: html``, w: 1, h: 1, poser: () => false, clic });
      const volBloc = this.blocVol(rang);
      Manipuler.glisser(evenement, {
        html: volBloc.html,
        w: volBloc.w,
        h: volBloc.h,
        depart: () => {
          groupe.style.opacity = "0";
        },
        bouge: (/** @type {PointerEvent} */ e) => this.viser(e.clientX, e.clientY),
        poser: (/** @type {number} */ x, /** @type {number} */ y) =>
          this.lacher({ rang: rang, i, groupe: groupe }, x, y),
        annule: () => {
          groupe.style.opacity = "";
          this.viser(-1, -1);
        },
        clic,
      });
    },
    /** Glisser un bloc de la réserve : une copie suit la souris, lâchée sur une colonne elle y tombe. */
    prendreReserve(evenement, rang, pile) {
      const volBloc = this.blocVol(rang),
        i = this.colonnes().length - 1 - rang;
      Manipuler.glisser(evenement, {
        html: volBloc.html,
        w: volBloc.w,
        h: volBloc.h,
        bouge: (/** @type {PointerEvent} */ e) => this.viser(e.clientX, e.clientY),
        poser: (/** @type {number} */ x, /** @type {number} */ y) => this.lacher({ rang: rang }, x, y),
        annule: () => this.viser(-1, -1),
        clic: () => this.ajouterBloc(i, ...this.centre(pile), true),
      });
    },
    /** un bloc de plus dans la colonne i (clic, bouton +, réserve) : il tombe de (x, y) et la colonne l'accueille */
    ajouterBloc(i, x, y, vol) {
      const compteurs = this.compteurs;
      if (!compteurs || i < 0 || i >= compteurs.length) return false;
      if (compteurs[i] >= NUM_PLEIN) {
        Physique.secouer(this.cellule(i));
        toast("Cette colonne est pleine.", "warn");
        return false;
      }
      compteurs[i]++;
      this.voir = false;
      this.rendreMateriel();
      this.arrive(i, compteurs[i] - 1, x, y, vol);
      return true;
    },
    /** Un bloc arrive dans la colonne : il tombe, la colonne s'éclaire et le compteur bouge. */
    arrive(i, numeroBloc, x, y, vol) {
      this.tomberBloc(i, numeroBloc, x, y, vol);
      Physique.accueillir(this.cellule(i));
      this.signaler(i);
    },
    /** le bloc b de la colonne i arrive de (x, y) : sa copie tombe, rebondit ; le vrai bloc apparaît à l'arrivée */
    tomberBloc(i, numeroBloc, x, y, vol) {
      const groupe = this.bloc(i, numeroBloc);
      if (!groupe || Mouv.reduit()) return;
      const copies = this.copieBloc(groupe);
      if (!copies) return;
      copies.element.classList.add("numerationChute");
      Physique.doubler(groupe, copies, copie => Physique.tomber(copie.element, x, y, { vol }));
    },
    /** le 10ᵉ bloc d'une colonne (on passe de 9 à 10, une seule fois) : la colonne s'encadre, « 10 font 1 » se gonfle et la réserve en parle
     (les messages d'information ne s'affichent plus : décision du 10 novembre) ; jamais de groupement automatique */
    signaler(i) {
      const compteurs = /** @type {number[]} */ (this.compteurs),
        colonne = this.colonnes()[i];
      if (!colonne || i < 1 || compteurs[i] !== 10) return;
      if (Mouv.reduit()) return;
      this.corps.querySelector(".numerationProposition")?.animate(
        [
          { opacity: 0, transform: "translateY(.5rem)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 320, easing: "ease-out" }
      );
      this.cellule(i)?.animate(
        [
          { boxShadow: "inset 0 0 0 0 transparent" },
          { offset: 0.3, boxShadow: "inset 0 0 0 .6rem var(--rf-sel)" },
          { offset: 0.65, boxShadow: "inset 0 0 0 .3rem var(--rf-sel-doux)" },
          { boxShadow: "inset 0 0 0 0 transparent" },
        ],
        { duration: 900 }
      );
      this.corps
        .querySelector(`.numerationEchange [data-groupe-dix="${i}"]`)
        ?.animate(
          [
            { transform: "scale(1)" },
            { offset: 0.35, transform: "scale(1.22)" },
            { offset: 0.7, transform: "scale(.96)" },
            { transform: "scale(1)" },
          ],
          { duration: 600, easing: "ease-out" }
        );
    },
    /** lâcher un bloc en (x, y). src = {rang, i : colonne d'origine, groupe : son dessin} (i et groupe seulement pour un bloc du tableau).
     Renvoie vrai quand l'outil joue lui-même l'arrivée (la copie qui suivait le doigt disparaît alors tout de suite). */
    lacher(src, x, y) {
      this.viser(-1, -1);
      const compteurs = /** @type {number[]} */ (this.compteurs),
        colonnes = this.colonnes(),
        rang = src.rang,
        depuisColonne = src.i != null,
        colonneCible = this.colonneSous(x, y);
      if (colonneCible < 0) {
        /* hors du tableau : un bloc du tableau est retiré (rendu à la réserve si on l'y lâche) */
        if (!depuisColonne) return false;
        const rsv = !!document.elementFromPoint(x, y)?.closest?.(".numerationReserve");
        compteurs[/** @type {number} */ (src.i)] = Math.max(0, compteurs[/** @type {number} */ (src.i)] - 1);
        this.voir = false;
        this.rendreMateriel();
        if (rsv) Physique.accueillir(this.corps.querySelector(".numerationReserve"));
        return false; // la copie rapetisse et disparaît
      }
      const rangCible = colonnes[colonneCible].rang;
      if (rangCible === rang) {
        if (depuisColonne) {
          this.retour(src, x, y);
          return true;
        } // même colonne : il se cale à sa place
        if (compteurs[colonneCible] >= NUM_PLEIN)
          return this.refuser(src, x, y, colonneCible, "Cette colonne est pleine.");
        compteurs[colonneCible]++;
        this.voir = false;
        this.rendreMateriel();
        this.arrive(colonneCible, compteurs[colonneCible] - 1, x, y, false);
        return true;
      }
      if (rangCible === rang - 1) {
        /* un rang plus bas : le bloc se casse en 10, comme « 1 font 10 » */
        if (compteurs[colonneCible] >= NUM_PLEIN)
          return this.refuser(src, x, y, colonneCible, "Cette colonne est pleine.");
        if (depuisColonne) compteurs[/** @type {number} */ (src.i)]--;
        else this.voir = false;
        compteurs[colonneCible] += 10;
        this.rendreMateriel();
        this.eclat(colonneCible);
        if (!Mouv.reduit())
          this.animerCasse(this.fantome(rang, x, y), colonneCible, compteurs[colonneCible] - 10, rang);
        return true;
      }
      return this.refuser(src, x, y, colonneCible, this.pourquoi(rang, rangCible));
    },
    /** la copie fixe d'un bloc de rang r centrée en (x, y), à la taille de celle qui suivait le doigt */
    fantome(rang, x, y) {
      const volBloc = this.blocVol(rang, 1.14),
        dessin = el(
          "div",
          { class: "numerationCopieVolante numerationChute", "aria-hidden": "true" },
          html`${volBloc.html}`
        ),
        cadre = new DOMRect(x - volBloc.w / 2, y - volBloc.h / 2, volBloc.w, volBloc.h);
      Object.assign(dessin.style, {
        left: cadre.left + "px",
        top: cadre.top + "px",
        width: volBloc.w + "px",
        height: volBloc.h + "px",
      });
      document.body.append(dessin);
      return { element: dessin, rectangle: cadre };
    },
    /** refus : la colonne se secoue, un message dit pourquoi ; un bloc du tableau revient à sa place (un bloc de la réserve disparaît) */
    refuser(src, x, y, colonneCible, message) {
      Physique.secouer(this.cellule(colonneCible));
      document.querySelectorAll("#toasts .toast").forEach(element => {
        if (element.textContent.startsWith(message)) element.remove();
      }); // le même message ne s'empile pas
      toast(message, "warn");
      if (src.i == null) return false;
      this.retour(src, x, y);
      return true;
    },
    /** Le mot qui explique pourquoi le bloc ne va pas là : il se groupe vers le haut ou se casse vers le bas. */
    pourquoi(rang, rangCible) {
      const nom = NUM_UN_BLOC[rang],
        maj = nom[0].toUpperCase() + nom.slice(1);
      if (rangCible > rang)
        return `${maj} va dans les ${NUM_RANGS[rang]}.${rangCible === rang + 1 ? ` 10 ${NUM_BLOC[rang]}s font 1 ${NUM_BLOC[rangCible]}.` : ""}`;
      return `${maj} se casse en ${NUM_BLOC[rang - 1]}s : posez-${["le", "la", "la", "le"][rang]} dans les ${NUM_RANGS[rang - 1]}.`;
    },
    /** un bloc du tableau lâché pour rien revient de (x, y) à sa place et s'y cale en la dépassant un peu (Physique.aimanter) */
    retour(src, x, y) {
      const groupe = src.groupe;
      if (!groupe?.isConnected) return;
      const copies = Mouv.reduit() ? null : this.copieBloc(groupe);
      if (!copies) {
        groupe.style.opacity = "";
        return;
      }
      copies.element.classList.add("numerationChute");
      Physique.doubler(groupe, copies, copie =>
        Physique.aimanter(
          copie.element,
          x - (copie.rectangle.left + copie.rectangle.width / 2),
          y - (copie.rectangle.top + copie.rectangle.height / 2)
        )
      );
    },
  })
);

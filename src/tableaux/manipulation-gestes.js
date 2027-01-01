/* Numération, manipulation : la sélection de zone (rectangle, ovale, forme libre), le tracé de « Faire un paquet » et d'« Additionner »,
   les outils agissant sur la sélection, et « Colorier » (palette, clic ou glisser sur les éléments).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation et la couleur du pinceau (prefs.tableau.maths, par Manip.ecrire et
     Tableau.regler).
   Accroches : aucune ; gestes de la souris et du doigt sur la zone du tableau.
   Pourquoi ainsi : sorti de manipulation.js ; brancherCadre() (85 lignes) est coupé en début et
     fin du tracé. Membres ajoutés à Manip par declarerPartie. */
import { Mouv } from "../coeur/animations.js";
import { svg } from "../coeur/icones.js";
import { toast } from "../coeur/messages.js";
import { $, el, elementExige, html } from "../coeur/page.js";
import { Manip, MANIP_INF } from "./manipulation.js";
import { COULEURS_DU_LASSO } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./manipulation.js").ManipComplet} ManipComplet */
/** @typedef {import("./manipulation.js").ElementManip} ElementManip */
/** @typedef {import("./manipulation.js").EtatManip} EtatManip */
/** @typedef {import("./manipulation.js").FormeDeTrace} FormeDeTrace */
/** Les membres de Manip écrits dans ce module : sélection de zone, tracé des outils qui entourent et « Colorier ».
 *  @typedef {{pinceau: () => string,
 *    peindre: (ids: Iterable<string>, teinte: string) => unknown,
 *    peindreGlisse: (evenement: PointerEvent, surface: HTMLElement) => void,
 *    brancherPinceau: (conteneur: HTMLElement) => void,
 *    surSelection: (outil: "paquet" | "casser" | "additionner") => boolean,
 *    brancherCadre: (panneau: HTMLElement, surface: HTMLElement) => void,
 *    commencerCadre: (evenement: PointerEvent, zone: ElementDePage) => void,
 *    finCadre: (zone: ElementDePage, forme: FormeDeTrace, cadre: HTMLElement, pts: number[][]) => unknown,
 *    brancherLasso: (panneau: HTMLElement, surface: HTMLElement) => void,
 *    entourer: (polygone: number[][], panneau: HTMLElement, surface: HTMLElement) => void,
 *    dedans: (point: number[], polygone: number[][]) => boolean}} MembresDesGestes */

/** La sélection de zone, le tracé des outils qui entourent et « Colorier » (membres de Manip). */
Manip.declarerPartie(
  /** @satisfies {MembresDesGestes & ThisType<ManipComplet>} */ ({
    pinceau() {
      const teinte = Tableau.prefs().maths.pinceau;
      return teinte === "" ? "" : this.couleurValide(teinte) || this.COULEURS[3];
    },
    /* donner la couleur c ("" : celle du rang) aux éléments ids ; leurs dessins changent sur place */
    peindre(/** @type {Iterable<string>} */ ids, /** @type {string} */ teinte) {
      const choisis = new Set(ids);
      if (!choisis.size) return;
      const poses = this.etat().items.filter(bloc => choisis.has(bloc.id)),
        ensemble = new Set(poses.filter(bloc => this.styleDe(bloc).repr !== "monnaie").map(bloc => bloc.id));
      if (!ensemble.size) return toast("La monnaie garde les vraies couleurs des pièces et des billets.", "warn");
      this.ecrire(etat =>
        etat.items.forEach(bloc => {
          if (!ensemble.has(bloc.id)) return;
          const k = bloc.rang === "u" ? "couleur" : "couleurs";
          if (teinte) bloc[k] = teinte;
          else delete bloc[k];
        })
      );
      const elements = this.etat().items;
      ensemble.forEach(id => {
        const piece = document.querySelector(`#surfaceDuTableau .pieceManipulable[data-id="${id}"]`),
          bloc = elements.find(i => i.id === id);
        if (!piece || !bloc) return;
        const dessinHtml = this.dessinItem(bloc).svg;
        piece.innerHTML = html`${html.brut(dessinHtml)}`;
      });
    },
    /* un appui sur un élément le colorie ; en glissant, chaque élément touché l'est aussi (un seul pas pour ↶) */
    peindreGlisse(/** @type {PointerEvent} */ evenement, /** @type {HTMLElement} */ surface) {
      const teinte = this.pinceau(),
        faits = new Set(),
        /** Prend le bloc sous le pointeur (une seule fois) pour lui donner la couleur du pinceau. */
        prendre = (/** @type {number} */ x, /** @type {number} */ y) => {
          const e = /** @type {HTMLElement|null|undefined} */ (
            document.elementFromPoint(x, y)?.closest?.("#surfaceDuTableau .pieceManipulable")
          );
          if (!e || faits.has(e.dataset.id)) return;
          faits.add(e.dataset.id);
          this.peindre([/** @type {string} */ (e.dataset.id)], teinte);
          if (!Mouv.reduit())
            e.animate([{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 220, easing: Mouv.ressort });
        };
      prendre(evenement.clientX, evenement.clientY);
      const bouger = (/** @type {PointerEvent} */ e) => {
        if (e.buttons === 0) return lacher();
        prendre(e.clientX, e.clientY);
      };
      /** Arrête de suivre le pointeur quand on le relâche. */
      const lacher = () => {
        removeEventListener("pointermove", bouger, true);
        removeEventListener("pointerup", lacher, true);
        removeEventListener("pointercancel", lacher, true);
      };
      addEventListener("pointermove", bouger, true);
      addEventListener("pointerup", lacher, true);
      addEventListener("pointercancel", lacher, true);
    },
    /* palette au-dessus de « Colorier » : 8 couleurs et « D'origine » ; avec une sélection, la couleur choisie la colorie */
    brancherPinceau(/** @type {HTMLElement} */ conteneur) {
      const tuile = $("#acColorier", conteneur);
      if (!tuile) return;
      const teinte = this.pinceau(),
        surface = el(
          "span",
          {
            class: "menuDuDock paletteDeManipulation paletteDuPinceau",
            role: "group",
            "aria-label": "Couleur pour colorier les éléments",
          },
          html`${this.COULEURS.map(
            couleurProposee =>
              html`<button type="button" class="echantillonCouleur${couleurProposee === teinte ? " on" : ""}" data-pinceau-couleur="${couleurProposee}" style="--sw:${couleurProposee}"
                title="Colorier en ${couleurProposee}" aria-label="Couleur ${couleurProposee}" aria-pressed="${couleurProposee === teinte}"></button>`
          )}<span class="separateurMenuDuDock"></span><button type="button" data-pinceau-couleur="" class="${teinte === "" ? "on" : ""}" aria-pressed="${teinte === ""}"
            title="Rendre aux éléments la couleur de leur rang">${svg("annuler")}D'origine</button>`
        );
      conteneur.append(surface);
      surface.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
      surface.querySelectorAll("[data-pinceau-couleur]").forEach(
        bouton =>
          (bouton.onclick = () => {
            const valeur = bouton.dataset.pinceauCouleur;
            Tableau.regler(x => {
              x.maths.pinceau = valeur;
            });
            surface.querySelectorAll("[data-pinceau-couleur]").forEach(element => {
              element.classList.toggle("on", element === bouton);
              element.setAttribute("aria-pressed", String(element === bouton));
            });
            if (this.choisis.size) {
              this.peindre([...this.choisis], /** @type {string} */ (valeur));
              this.viderSel();
            }
          })
      );
    },
    /* « Faire un paquet », « Casser » ou « Additionner » sur les éléments sélectionnés ; renvoie false s'il n'y a rien à faire avec eux */
    surSelection(/** @type {"paquet"|"casser"|"additionner"} */ outil) {
      const surface = $("#surfaceDuTableau .tableauNumerationZone"),
        panneau = surface && $(".manipulationTapis", surface);
      if (!panneau) return false;
      const elements = this.etat().items,
        ids = new Set(this.choisis),
        items = elements.filter(i => ids.has(i.id));
      if (!items.length) return false;
      if (outil === "casser") {
        const blocs = items.filter(i => MANIP_INF[i.rang]);
        if (!blocs.length) return false; // rien à casser dans la sélection (des unités) : on prend l'outil
        const copies = blocs.map(bloc => this.copieDe(bloc.id)),
          ids = /** @type {string[][]} */ ([]);
        this.ecrire(etat => blocs.forEach(bloc => ids.push(this.eclater(etat, bloc, surface))));
        this.choisis.clear();
        Tableau.majNombre();
        Tableau.outils();
        copies.forEach((copie, indice) => {
          if (copie) this.animerCasse(copie, ids[indice], blocs[indice].rang, indice * 90, this.styleDe(blocs[indice]));
        });
        return true;
      }
      if (items.length < 2) return false; // un seul élément (souvent celui qu'on vient de déplacer) : on prend l'outil
      if (outil === "additionner") {
        this.additionner(items);
        return true;
      }
      this.paquetDe(
        items,
        [...panneau.querySelectorAll(".pieceManipulable")].filter(piece =>
          ids.has(/** @type {string} */ (piece.dataset.id))
        ),
        surface,
        true
      );
      return true;
    },
    /* sélection de zone : maintenir le clic dans un espace vide, n'importe où sur le tableau (pas seulement dans la zone des
     éléments), prend les éléments dont le centre est dedans : rectangle, ovale (inscrit dans le rectangle tracé) ou forme
     libre (contour à main levée, refermé en lâchant). Un clic dans le vide vide la sélection. Le tracé suit la souris même
     hors du tableau et se termine toujours en lâchant (ou si la fenêtre perd la main). Maj ou Ctrl : ajouter à la sélection. */
    brancherCadre(/** @type {HTMLElement} */ panneau, /** @type {HTMLElement} */ surface) {
      const fond = surface.closest(".fondDuTableau"),
        zone = /** @type {ElementDePage & {_cadreMnp?: boolean}} */ (surface.closest(".tableauZone") || fond);
      if (!fond || zone._cadreMnp) return;
      zone._cadreMnp = true;
      zone.addEventListener("pointerdown", evenement => this.commencerCadre(evenement, zone));
    },
    /* appui dans le vide : une zone tracée (rectangle, ovale ou forme libre) sélectionne, ou colorie, ce qu'elle entoure */
    commencerCadre(/** @type {PointerEvent} */ evenement, /** @type {ElementDePage} */ zone) {
      if (
        (this.mode && this.mode !== "colorier") ||
        evenement.button > 0 ||
        Tableau.prefs().type !== "maths" ||
        /** @type {Element} */ (evenement.target).closest(
          ".pieceManipulable, input, button, select, .bande, .tableNumeration, a, .manipulationAnnonce, .tableauPointeur, .tableauRideau"
        )
      )
        return;
      evenement.preventDefault();
      const departX = evenement.clientX,
        departY = evenement.clientY,
        forme = this.formeSel(),
        pts = [[departX, departY]];
      const classeDuCadre = "manipulationCadre" + (forme === "ovale" ? " ovale" : "");
      const cadre =
        forme === "libre"
          ? el("div", { class: "manipulationLibre" }, html`<svg width="100%" height="100%"><path d=""/></svg>`)
          : el("div", { class: classeDuCadre });
      document.body.append(cadre);
      if (!(evenement.shiftKey || evenement.ctrlKey || evenement.metaKey) && this.mode !== "colorier") this.viderSel();
      /** Ajoute le point sous le pointeur à la forme tracée et redessine le cadre. */
      const poser = (/** @type {PointerEvent} */ e) => {
        if (forme === "libre") {
          pts.push([e.clientX, e.clientY]);
          elementExige("path", cadre).setAttribute(
            "d",
            "M" + pts.map(point => point.map(valeur => valeur.toFixed(1)).join(" ")).join("L") + "Z"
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
      /** Termine le tracé : retire les écouteurs et sélectionne les blocs entourés. */
      const fin = () => {
        removeEventListener("pointermove", bouger, true);
        removeEventListener("pointerup", fin, true);
        removeEventListener("pointercancel", fin, true);
        removeEventListener("blur", fin);
        this.finCadre(zone, forme, cadre, pts);
      };
      addEventListener("pointermove", bouger, true);
      addEventListener("pointerup", fin, true);
      addEventListener("pointercancel", fin, true);
      addEventListener("blur", fin);
    },
    /* fin du tracé : les éléments dont le centre est dans la zone sont sélectionnés (ou coloriés avec « Colorier ») ;
     un tracé trop petit ne fait rien */
    finCadre(
      /** @type {ElementDePage} */ zone,
      /** @type {FormeDeTrace} */ forme,
      /** @type {HTMLElement} */ cadre,
      /** @type {number[][]} */ pts
    ) {
      let dedans;
      if (forme === "libre") {
        cadre.remove();
        const listeX = pts.map(point => point[0]),
          listeY = pts.map(point => point[1]);
        if (
          pts.length < 4 ||
          (Math.max(...listeX) - Math.min(...listeX) < 3 && Math.max(...listeY) - Math.min(...listeY) < 3)
        )
          return;
        dedans = (/** @type {number} */ pointX, /** @type {number} */ pointY) => this.dedans([pointX, pointY], pts);
      } else {
        const rect = cadre.getBoundingClientRect();
        cadre.remove();
        if (rect.width < 3 && rect.height < 3) return;
        const rayonX = rect.width / 2,
          rayonY = rect.height / 2;
        dedans =
          forme === "ovale"
            ? (/** @type {number} */ pointX, /** @type {number} */ pointY) =>
                rayonX > 0 &&
                rayonY > 0 &&
                ((pointX - rect.left - rayonX) / rayonX) ** 2 + ((pointY - rect.top - rayonY) / rayonY) ** 2 <= 1
            : (/** @type {number} */ pointX, /** @type {number} */ pointY) =>
                pointX >= rect.left && pointX <= rect.right && pointY >= rect.top && pointY <= rect.bottom;
      }
      /* avec « Colorier », la zone tracée colorie les éléments au lieu de les sélectionner */
      const pris = [...zone.querySelectorAll(".pieceManipulable")].filter(piece => {
        const rect = piece.getBoundingClientRect();
        return dedans(rect.left + rect.width / 2, rect.top + rect.height / 2);
      });
      if (this.mode === "colorier")
        return this.peindre(
          pris.map(pri => /** @type {string} */ (pri.dataset.id)),
          this.pinceau()
        );
      pris.forEach(pri => {
        this.choisis.add(/** @type {string} */ (pri.dataset.id));
        pri.classList.add("elementChoisi");
      });
    },
    /* « Faire un paquet » et « Additionner » : un tracé autour des éléments, à main levée (par défaut), en rectangle ou en ovale */
    brancherLasso(/** @type {HTMLElement} */ panneau, /** @type {HTMLElement} */ surface) {
      if (!this.lasso) return;
      let pts = /** @type {number[][]|null} */ (null),
        svgL = /** @type {HTMLElement|null} */ (null),
        forme = "libre"; // la forme est lue à chaque tracé : la palette peut changer sans redessiner
      const trace = () =>
        forme === "libre"
          ? pts
          : this.contour(
              forme,
              .../** @type {number[][]} */ (pts)[0],
              .../** @type {number[]} */ (/** @type {number[][]} */ (pts).at(-1))
            );
      panneau.addEventListener("pointerdown", evenement => {
        evenement.preventDefault();
        panneau.setPointerCapture(evenement.pointerId);
        const rect = panneau.getBoundingClientRect();
        pts = [[evenement.clientX - rect.left, evenement.clientY - rect.top]];
        forme = this.forme(/** @type {string} */ (this.mode));
        svgL = el(
          "div",
          { class: "calqueLasso" },
          html`<svg width="100%" height="100%"><path d="" fill="${
            COULEURS_DU_LASSO.voile
          }" stroke="${COULEURS_DU_LASSO.contour}" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
        );
        panneau.append(svgL);
      });
      panneau.addEventListener("pointermove", evenement => {
        if (!pts) return;
        const rect = panneau.getBoundingClientRect();
        pts.push([evenement.clientX - rect.left, evenement.clientY - rect.top]);
        elementExige("path", /** @type {HTMLElement} */ (svgL)).setAttribute(
          "d",
          "M" +
            /** @type {number[][]} */ (trace())
              .map(point => point.map(valeur => valeur.toFixed(1)).join(" "))
              .join("L") +
            (forme === "libre" ? "" : "Z")
        );
      });
      panneau.addEventListener("pointerup", () => {
        if (!pts) return;
        const polygone = /** @type {number[][]} */ (trace()),
          n = pts.length;
        pts = null;
        elementExige("path", /** @type {HTMLElement} */ (svgL)).setAttribute(
          "d",
          "M" + polygone.map(point => point.join(" ")).join("L") + "Z"
        );
        setTimeout(() => svgL?.remove(), 400);
        const listeX = polygone.map(point => point[0]),
          listeY = polygone.map(point => point[1]),
          grand = Math.max(...listeX) - Math.min(...listeX) > 6 && Math.max(...listeY) - Math.min(...listeY) > 6;
        if (forme === "libre" ? n > 6 : grand) this.entourer(polygone, panneau, surface);
      });
    },
    /** Donne à l'outil pris les éléments dont le centre est dans le tracé. */
    entourer(polygone, panneau, surface) {
      const pris = [...panneau.querySelectorAll(".pieceManipulable")].filter(piece =>
          this.dedans([piece.offsetLeft + piece.offsetWidth / 2, piece.offsetTop + piece.offsetHeight / 2], polygone)
        ),
        ids = pris.map(piece => piece.dataset.id),
        elements = this.etat().items.filter(bloc => ids.includes(bloc.id));
      if (this.mode === "additionner") this.additionner(elements);
      else this.paquetDe(elements, pris, surface);
    },
    /** Dit si un point est dans le polygone (méthode du rayon horizontal). */
    dedans(/** @type {number[]} */ point, /** @type {number[][]} */ poly) {
      let interieur = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xDebut, yDebut] = poly[i],
          [xFin, yFin] = poly[j];
        if (
          yDebut > point[1] !== yFin > point[1] &&
          point[0] < ((xFin - xDebut) * (point[1] - yDebut)) / (yFin - yDebut) + xDebut
        )
          interieur = !interieur;
      }
      return interieur;
    },
  })
);

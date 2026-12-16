/* Numération, manipulation : la sélection de zone (rectangle, ovale, forme libre), le tracé de « Faire un paquet »,
   les outils agissant sur la sélection, et « Colorier » (palette, clic ou glisser sur les éléments).
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation et la couleur du pinceau (prefs.tableau.maths, par Manip.ecrire et
     Tableau.regler).
   Accroches : aucune ; gestes de la souris et du doigt sur la zone du tableau.
   Pourquoi ainsi : sorti de manipulation.js ; brancherCadre() (85 lignes) est coupé en début et
     fin du tracé. Membres ajoutés à Manip par declarerPartie. */
import { $, el, esc, html } from "../coeur/page.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { Mouv } from "../coeur/animations.js";
import { Tableau } from "./tableaux.js";
import { styleBoites } from "./dizaines.js";
import { Manip, MANIP_INF } from "./manipulation.js";

/** La sélection de zone, le tracé du paquet et « Colorier » (membres de Manip). */
Manip.declarerPartie({
  pinceau() {
    const teinte = Tableau.prefs().maths.pinceau;
    return teinte === "" ? "" : this.coulSure(teinte) || this.COULEURS[3];
  },
  /* donner la couleur c ("" : celle du rang) aux éléments ids ; leurs dessins changent sur place */
  peindre(ids, teinte) {
    const ensemble = new Set(ids);
    if (!ensemble.size) return;
    if (styleBoites().repr === "monnaie")
      return toast("La monnaie garde les vraies couleurs des pièces et des billets.", "warn");
    this.ecrire(etat =>
      etat.items.forEach(bloc => {
        if (!ensemble.has(bloc.id)) return;
        const k = bloc.rang === "u" ? "couleur" : "couleurs";
        if (teinte) bloc[k] = teinte;
        else delete bloc[k];
      })
    );
    const styleCases = styleBoites(),
      elements = this.etat().items;
    ensemble.forEach(id => {
      const e = document.querySelector(`#tbFond .pieceManipulable[data-id="${id}"]`),
        bloc = elements.find(i => i.id === id);
      if (!e || !bloc) return;
      const dessinHtml = this.dessinItem(bloc, styleCases).svg;
      e.innerHTML = html.brut(dessinHtml);
    });
  },
  /* un appui sur un élément le colorie ; en glissant, chaque élément touché l'est aussi (un seul pas pour ↶) */
  peindreGlisse(evenement, surface) {
    const teinte = this.pinceau(),
      faits = new Set(),
      /** Prend le bloc sous le pointeur (une seule fois) pour lui donner la couleur du pinceau. */
      prendre = (x, y) => {
        const e = document.elementFromPoint(x, y)?.closest?.("#tbFond .pieceManipulable");
        if (!e || faits.has(e.dataset.id)) return;
        faits.add(e.dataset.id);
        this.peindre([e.dataset.id], teinte);
        if (!Mouv.reduit())
          e.animate([{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 220, easing: Mouv.ressort });
      };
    prendre(evenement.clientX, evenement.clientY);
    const bouger = e => {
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
  brancherPinceau(conteneur) {
    const tuile = $("#acColorier", conteneur);
    if (!tuile) return;
    const teinte = this.pinceau(),
      surface = el(
        "span",
        { class: "dkMenu mnpPal mnpPinceau", role: "group", "aria-label": "Couleur pour colorier les éléments" },
        this.COULEURS.map(
          couleurProposee =>
            `<button type="button" class="echantillonCouleur${couleurProposee === teinte ? " on" : ""}" data-pinceau-couleur="${couleurProposee}" style="--sw:${couleurProposee}" title="Colorier ` +
            `en ${esc(couleurProposee)}" aria-label="Couleur ${esc(couleurProposee)}" aria-pressed="${couleurProposee === teinte}"></button>`
        ).join("") +
          (`<span class="dkMenuSep"></span>` +
            `<button type="button" data-pinceau-couleur="" class="${teinte === "" ? "on" : ""}" aria-pressed="${teinte === ""}" title="Rendre ` +
            `aux éléments la couleur de leur rang">${svg("annuler")}D'origine</button>`)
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
            this.peindre([...this.choisis], valeur);
            this.viderSel();
          }
        })
    );
  },
  /* « Faire un paquet » ou « Casser » sur les éléments sélectionnés ; renvoie false s'il n'y a rien à faire avec eux */
  surSelection(outil) {
    const surface = $("#tbFond .tableauNumerationZone"),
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
        ids = [];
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
    this.paquetDe(
      items,
      [...panneau.querySelectorAll(".pieceManipulable")].filter(piece => ids.has(piece.dataset.id)),
      surface,
      true
    );
    return true;
  },
  /* sélection de zone : maintenir le clic dans un espace vide, n'importe où sur le tableau (pas seulement dans la zone des
     éléments), prend les éléments dont le centre est dedans : rectangle, ovale (inscrit dans le rectangle tracé) ou forme
     libre (contour à main levée, refermé en lâchant). Un clic dans le vide vide la sélection. Le tracé suit la souris même
     hors du tableau et se termine toujours en lâchant (ou si la fenêtre perd la main). Maj ou Ctrl : ajouter à la sélection. */
  brancherCadre(panneau, surface) {
    const fond = surface.closest(".tbFond"),
      zone = surface.closest(".tbZone") || fond;
    if (!fond || zone._cadreMnp) return;
    zone._cadreMnp = true;
    zone.addEventListener("pointerdown", evenement => this.commencerCadre(evenement, zone));
  },
  /* appui dans le vide : une zone tracée (rectangle, ovale ou forme libre) sélectionne, ou colorie, ce qu'elle entoure */
  commencerCadre(evenement, zone) {
    if (
      (this.mode && this.mode !== "colorier") ||
      evenement.button > 0 ||
      Tableau.prefs().type !== "maths" ||
      evenement.target.closest(
        ".pieceManipulable, input, button, select, .bande, .tableNumeration, a, .manipulationAnnonce, .tbPtr, .tbRideau"
      )
    )
      return;
    evenement.preventDefault();
    const departX = evenement.clientX,
      departY = evenement.clientY,
      forme = this.formeSel(),
      pts = [[departX, departY]];
    const classeDuCadre = "mnpCadre" + (forme === "ovale" ? " ovale" : "");
    const cadre =
      forme === "libre"
        ? el("div", { class: "mnpLibre" }, `<svg width="100%" height="100%"><path d=""/></svg>`)
        : el("div", { class: classeDuCadre });
    document.body.append(cadre);
    if (!(evenement.shiftKey || evenement.ctrlKey || evenement.metaKey) && this.mode !== "colorier") this.viderSel();
    /** Ajoute le point sous le pointeur à la forme tracée et redessine le cadre. */
    const poser = e => {
      if (forme === "libre") {
        pts.push([e.clientX, e.clientY]);
        $("path", cadre).setAttribute(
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
    const bouger = e => {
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
  finCadre(zone, forme, cadre, pts) {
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
      dedans = (pointX, pointY) => this.dedans([pointX, pointY], pts);
    } else {
      const rect = cadre.getBoundingClientRect();
      cadre.remove();
      if (rect.width < 3 && rect.height < 3) return;
      const rayonX = rect.width / 2,
        rayonY = rect.height / 2;
      dedans =
        forme === "ovale"
          ? (pointX, pointY) =>
              rayonX > 0 &&
              rayonY > 0 &&
              ((pointX - rect.left - rayonX) / rayonX) ** 2 + ((pointY - rect.top - rayonY) / rayonY) ** 2 <= 1
          : (pointX, pointY) =>
              pointX >= rect.left && pointX <= rect.right && pointY >= rect.top && pointY <= rect.bottom;
    }
    /* avec « Colorier », la zone tracée colorie les éléments au lieu de les sélectionner */
    const pris = [...zone.querySelectorAll(".pieceManipulable")].filter(piece => {
      const rect = piece.getBoundingClientRect();
      return dedans(rect.left + rect.width / 2, rect.top + rect.height / 2);
    });
    if (this.mode === "colorier")
      return this.peindre(
        pris.map(pri => pri.dataset.id),
        this.pinceau()
      );
    pris.forEach(pri => {
      this.choisis.add(pri.dataset.id);
      pri.classList.add("elementChoisi");
    });
  },
  /* « faire un paquet » : un tracé autour des éléments, à main levée (par défaut), en rectangle ou en ovale */
  brancherLasso(panneau, surface) {
    if (!this.lasso) return;
    let pts = null,
      svgL = null,
      forme = "libre"; // la forme est lue à chaque tracé : la palette peut changer sans redessiner
    const trace = () => (forme === "libre" ? pts : this.contour(forme, ...pts[0], ...pts.at(-1)));
    panneau.addEventListener("pointerdown", evenement => {
      evenement.preventDefault();
      panneau.setPointerCapture(evenement.pointerId);
      const rect = panneau.getBoundingClientRect();
      pts = [[evenement.clientX - rect.left, evenement.clientY - rect.top]];
      forme = this.forme("paquet");
      svgL = el(
        "div",
        { class: "calqueLasso" },
        `<svg width="100%" height="100%"><path d="" fill="rgba(242,183,5,.15)" stroke="#e0761e" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      );
      panneau.append(svgL);
    });
    panneau.addEventListener("pointermove", evenement => {
      if (!pts) return;
      const rect = panneau.getBoundingClientRect();
      pts.push([evenement.clientX - rect.left, evenement.clientY - rect.top]);
      $("path", svgL).setAttribute(
        "d",
        "M" +
          trace()
            .map(point => point.map(valeur => valeur.toFixed(1)).join(" "))
            .join("L") +
          (forme === "libre" ? "" : "Z")
      );
    });
    panneau.addEventListener("pointerup", () => {
      if (!pts) return;
      const polygone = trace(),
        n = pts.length;
      pts = null;
      $("path", svgL).setAttribute("d", "M" + polygone.map(point => point.join(" ")).join("L") + "Z");
      setTimeout(() => svgL?.remove(), 400);
      const listeX = polygone.map(point => point[0]),
        listeY = polygone.map(point => point[1]),
        grand = Math.max(...listeX) - Math.min(...listeX) > 6 && Math.max(...listeY) - Math.min(...listeY) > 6;
      if (forme === "libre" ? n > 6 : grand) this.paquet(polygone, panneau, surface);
    });
  },
  /** Dit si un point est dans le polygone (méthode du rayon horizontal). */
  dedans(point, poly) {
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
});

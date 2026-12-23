/* Tableau blanc, flèches, comme dans un traitement de texte (10 novembre 2026) : tracées à la souris, de leur départ à leur
   pointe ; formes simple, double, courbe et coudée ; poignées d'extrémité, de courbure et de coude ; palette (forme,
   couleur, épaisseur) au-dessus de « Flèches ».
   Couche : fonctions (tableaux/).
   Données : lit et écrit les flèches parmi les éléments posés et leur style (prefs.tableau.blanc, par Tableau.regler).
   Accroches : aucune.
   Pourquoi ainsi : sorti de actions.js, sans rien changer ; membres ajoutés à Tableau par
     declarerPartie. */
import { dessinDePictogramme } from "../coeur/icones.js";
import { $, el, html } from "../coeur/page.js";
import { COULEURS_TABLEAUX } from "./tableaux-couleurs.js";
import { Tableau } from "./tableaux.js";

/** @typedef {import("./tableaux.js").TableauEntier} TableauEntier */
/** @typedef {import("./tableaux.js").ElementPose} ElementPose */
/** @typedef {import("./tableaux.js").ReglagesDuTableau} ReglagesDuTableau */
/** Le style des flèches : forme (clé de FLECHES), couleur et épaisseur. @typedef {{forme: string, couleur: string,
 *    trait: number}} StyleDeFleche */
/** Le tracé d'une flèche, en pixels depuis son départ : sa pointe (dx, dy), son épaisseur, la poignée de réglage, le
 *  chemin du trait et de sa zone de prise, ses bornes et le dessin de ses pointes.
 *  @typedef {{dx: number, dy: number, epaisseur: number, prise: number[]|null, zone: string, trait: string,
 *    bornes: {gauche: number, haut: number, droite: number, bas: number}, pointes: string}} TraceDeFleche */
/** Les membres de Tableau écrits dans ce module.
 *  @typedef {{styleFleche: (etat?: ReglagesDuTableau) => StyleDeFleche,
 *    choisirFleche: () => void,
 *    flechesChoisies: () => ElementPose[],
 *    brancherFleches: (conteneur: HTMLElement) => void,
 *    angle15: (dx: number, dy: number) => [number, number],
 *    tracerFleche: (evenement: PointerEvent, lay: HTMLElement, fond: HTMLElement) => void,
 *    geoFleche: (e: Partial<ElementPose>, largeur: number, hauteur: number) => TraceDeFleche,
 *    rendreFleche: (element: HTMLElement, e: Partial<ElementPose>, fond: HTMLElement, selection?: boolean) => void,
 *    brancherFleche: (element: HTMLElement, e: ElementPose, fond: HTMLElement) => void}} MembresDesFleches */

/* flèches du Tableau blanc : formes, couleurs et épaisseurs de la palette (au-dessus de « Flèches ») */
/** @type {Object<string, {nom: string, icone: string}>} */
const FLECHES = {
  simple: { nom: "Simple", icone: "flecheSimple" },
  double: { nom: "Double", icone: "flecheDouble" },
  courbe: { nom: "Courbe", icone: "flecheCourbe" },
  coude: { nom: "Coudée", icone: "flecheCoude" },
};
const FLECHE_COUL = [
    COULEURS_TABLEAUX.bleu,
    COULEURS_TABLEAUX.rouge,
    COULEURS_TABLEAUX.vert,
    COULEURS_TABLEAUX.orange,
    COULEURS_TABLEAUX.encre,
  ],
  FLECHE_TRAIT = [3, 6, 10];
/** Les flèches du tableau blanc (membres de Tableau). */
/* le nom d'une épaisseur de flèche, pour son infobulle */
function nomDeLEpaisseur(/** @type {number} */ epaisseur) {
  if (epaisseur === 3) return "fine";
  if (epaisseur === 6) return "moyenne";
  return "épaisse";
}

/* la pointe : un triangle dont le sommet est au bout du trait, ses deux côtés longs de n, ouverts de k de part et d'autre */
function pointeSvg(
  /** @type {number[]} */ point,
  /** @type {number} */ angle,
  /** @type {number} */ n,
  /** @type {number} */ k
) {
  return (
    `<path class="tableauFlechePointe" d="M${point[0]} ${point[1]}` +
    `L${point[0] - n * Math.cos(angle - k)} ${point[1] - n * Math.sin(angle - k)}` +
    `L${point[0] - n * Math.cos(angle + k)} ${point[1] - n * Math.sin(angle + k)}Z"/>`
  );
}

/* la poignée qui règle la courbure (flèche courbe) ou déplace le coude (flèche coudée) */
function poigneeDAjustementSvg(/** @type {TraceDeFleche} */ geometrie, /** @type {string|undefined} */ forme) {
  if (!geometrie.prise || forme === "simple" || forme === "double") return "";
  return (
    `<rect class="tableauFlecheAjuste" data-ajuste="1" x="-6" y="-6" width="12" height="12" rx="2" transform="translate(${geometrie.prise[0]} ${geometrie.prise[1]}) rotate(45)">` +
    `<title>${forme === "courbe" ? "Régler la courbure" : "Déplacer le coude"}</title></rect>`
  );
}

Tableau.declarerPartie(
  /** @satisfies {MembresDesFleches & ThisType<TableauEntier>} */ ({
    /* ---------- flèches, comme dans un traitement de texte (10 novembre 2026) ----------
     « Flèches » prend l'outil et ouvre sa palette (forme, couleur, épaisseur) au-dessus : on trace la flèche en faisant glisser
     la souris, de son départ à sa pointe (Maj : angle par pas de 15°) ; l'outil se pose ensuite et la flèche reste sélectionnée.
     Sélectionnée, elle montre ses deux poignées d'extrémité (chacune bouge seule) et, si elle est courbe ou coudée, une poignée
     jaune qui règle la courbure ou la place du coude ; on la déplace en la prenant par son trait. Flèches sélectionnées (outil
     posé), la même palette s'ouvre au-dessus de « Flèches » et ses choix s'appliquent à elles, comme la mise en forme d'un
     traitement de texte. La flèche est redessinée sur place pendant le geste : aucune empreinte de la forme de départ
     ne reste. Élément : {kind:"fleche", forme, couleur, trait, x, y, dx, dy, courbure?, coude?} (fractions du
     tableau). */
    styleFleche(etat = Tableau.prefs()) {
      const style = /** @type {{forme: string, couleur?: string, trait: number}} */ (etat.blanc?.styleFleche || {});
      return {
        forme: FLECHES[style.forme] ? style.forme : "simple",
        couleur: style.couleur || FLECHE_COUL[0],
        trait: FLECHE_TRAIT.includes(style.trait) ? style.trait : 6,
      };
    },
    /** Choisit l'outil flèche et ouvre son menu de formes, couleurs et traits. */
    choisirFleche() {
      this.outilBlanc = this.outilBlanc === "fleche" ? null : "fleche";
      if (this.outilBlanc) this.blancSel.clear();
      this.fond(this.prefs());
      this.outils();
    },
    /* palette : outil pris (style de la prochaine flèche), ou flèches sélectionnées (leur mise en forme) */
    flechesChoisies() {
      return (this.prefs().blanc?.elements || []).filter(
        element => element.kind === "fleche" && this.blancSel.has(element.id)
      );
    },
    /** Branche le menu des flèches (forme, couleur, épaisseur). */
    brancherFleches(/** @type {HTMLElement} */ conteneur) {
      conteneur.querySelector(".tableauFlechePalette")?.remove();
      const choisies = this.outilBlanc ? [] : this.flechesChoisies(),
        tuile = (this.outilBlanc === "fleche" || choisies.length) && $("#acFleche", conteneur);
      if (!tuile) return;
      const style = choisies.length
          ? {
              ...this.styleFleche(),
              ...Object.fromEntries(
                /** @type {const} */ (["forme", "couleur", "trait"])
                  .filter(cle => choisies[0][cle] != null)
                  .map(cle => [cle, choisies[0][cle]])
              ),
            }
          : this.styleFleche(),
        menu = el(
          "span",
          {
            class: "menuDuDock tableauFlechePalette",
            "data-tour": "blanc.fleches",
            role: "group",
            "aria-label": "Forme, couleur et épaisseur des flèches",
          },
          html`${Object.entries(FLECHES).map(
            ([cle, reglage]) =>
              html`<button type="button" class="${style.forme === cle ? "on" : ""}" data-forme-fleche="${cle}" aria-pressed="${style.forme === cle}" title="Flèche ${reglage.nom.toLowerCase()}"><svg
                viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round">${dessinDePictogramme(reglage.icone)}</svg>${reglage.nom}</button>`
          )}<span class="separateurMenuDuDock"></span>${FLECHE_COUL.map(
            teinte =>
              html`<button type="button" class="echantillonCouleur${style.couleur === teinte ? " on" : ""}" data-fleche-couleur="${teinte}" style="--sw:${teinte}"
                title="Couleur de la flèche" aria-label="Couleur ${teinte}"></button>`
          )}<span class="separateurMenuDuDock"></span>${FLECHE_TRAIT.map(
            epaisseur =>
              html`<button type="button" class="tableauFlecheEpaisseur${style.trait === epaisseur ? " on" : ""}" data-fleche-epaisseur="${epaisseur}"
                title="Épaisseur ${nomDeLEpaisseur(epaisseur)}" aria-label="Épaisseur ${epaisseur}"><i style="height:${epaisseur}px"></i></button>`
          )}`
        );
      conteneur.append(menu);
      menu.style.left = tuile.offsetLeft + tuile.offsetWidth / 2 + "px";
      /** Change un réglage de la flèche (forme, couleur ou trait) pour les flèches choisies et le style. */
      const choisir = (/** @type {string} */ cle, /** @type {string|number|undefined} */ valeur) => {
        const ids = choisies.map(choisie => choisie.id);
        this.regler((/** @type {ReglagesDuTableau} */ x) => {
          x.blanc = { elements: [], ...(x.blanc || {}) };
          x.blanc.styleFleche = { ...this.styleFleche(x), [cle]: valeur };
          for (const element of x.blanc.elements)
            if (element.kind === "fleche" && ids.includes(element.id)) {
              /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (element))[cle] = valeur;
              if (cle === "forme" && valeur === "coude" && element.coude == null) element.coude = 0.5;
            }
        });
        this.fond(this.prefs());
        this.outils();
      };
      menu
        .querySelectorAll("[data-forme-fleche]")
        .forEach(bouton => (bouton.onclick = () => choisir("forme", bouton.dataset.formeFleche)));
      menu
        .querySelectorAll("[data-fleche-couleur]")
        .forEach(bouton => (bouton.onclick = () => choisir("couleur", bouton.dataset.flecheCouleur)));
      menu
        .querySelectorAll("[data-fleche-epaisseur]")
        .forEach(
          bouton => (bouton.onclick = () => choisir("trait", +(/** @type {string} */ (bouton.dataset.flecheEpaisseur))))
        );
    },
    /* Maj : angle arrondi au pas de 15° */
    angle15(/** @type {number} */ dx, /** @type {number} */ dy) {
      const longueur = Math.hypot(dx, dy),
        angle = (Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * Math.PI) / 12;
      return [longueur * Math.cos(angle), longueur * Math.sin(angle)];
    },
    /* tracer une flèche : le geste commence n'importe où (même sur un objet) tant que l'outil est pris */
    tracerFleche(
      /** @type {PointerEvent} */ evenement,
      /** @type {HTMLElement} */ lay,
      /** @type {HTMLElement} */ fond
    ) {
      evenement.preventDefault();
      evenement.stopPropagation();
      const rect = fond.getBoundingClientRect(),
        largeur = rect.width,
        hauteur = rect.height,
        departX = evenement.clientX - rect.left,
        departY = evenement.clientY - rect.top,
        style = this.styleFleche();
      const fleche = {
        id: "f" + Date.now().toString(36),
        kind: "fleche",
        ...style,
        x: departX / largeur,
        y: departY / hauteur,
        dx: 0,
        dy: 0,
        ...(style.forme === "coude" ? { coude: 0.5 } : {}),
      };
      const apercu = el("div", { class: "tableauBlancElement fleche apercu" });
      Object.assign(apercu.style, { left: fleche.x * 100 + "%", top: fleche.y * 100 + "%" });
      lay.append(apercu);
      let long = 0;
      /** Suit la souris pendant qu'on trace la flèche. */
      const bouger = (/** @type {PointerEvent} */ mouvement) => {
        let dx = mouvement.clientX - rect.left - departX,
          dy = mouvement.clientY - rect.top - departY;
        if (mouvement.shiftKey) [dx, dy] = this.angle15(dx, dy);
        long = Math.hypot(dx, dy);
        fleche.dx = dx / largeur;
        fleche.dy = dy / hauteur;
        if (long > 4) this.rendreFleche(apercu, fleche, fond);
      };
      /** Termine le tracé et pose la flèche sur le tableau. */
      const fin = (/** @type {PointerEvent} */ mouvement) => {
        removeEventListener("pointermove", bouger);
        removeEventListener("pointerup", fin);
        removeEventListener("pointercancel", fin);
        apercu.remove();
        this.outilBlanc = null;
        if (mouvement.type === "pointercancel" || long < 12) {
          this.fond(this.prefs());
          this.outils();
          return;
        }
        fleche.dx = +fleche.dx.toFixed(4);
        fleche.dy = +fleche.dy.toFixed(4);
        fleche.x = +fleche.x.toFixed(4);
        fleche.y = +fleche.y.toFixed(4);
        this.blancSel.clear();
        this.blancSel.add(fleche.id);
        this.regBlanc(objets => objets.push(fleche));
      };
      addEventListener("pointermove", bouger);
      addEventListener("pointerup", fin);
      addEventListener("pointercancel", fin);
    },
    /* tracé d'une flèche, en pixels depuis son départ : chemin, angles des pointes, poignée de réglage */
    geoFleche(/** @type {Partial<ElementPose>} */ e, /** @type {number} */ largeur, /** @type {number} */ hauteur) {
      const dx = (e.dx ?? 0.25) * largeur,
        dy = (e.dy || 0) * hauteur,
        epaisseur = e.trait || 6,
        n = 9 + epaisseur * 1.7,
        k = 0.46,
        recul = n * Math.cos(k) * 0.8,
        double = e.forme === "double";
      const pointe = (/** @type {number[]} */ point, /** @type {number} */ angle) => pointeSvg(point, angle, n, k);
      /** @type {(point: number[], angle: number) => number[]} */
      const reculer = (point, angle) => [point[0] - recul * Math.cos(angle), point[1] - recul * Math.sin(angle)];
      const arrondi = (/** @type {number} */ nombre) => +nombre.toFixed(2);
      let pts,
        zone,
        trait,
        aFin,
        aDebut,
        prise = null;
      if (e.forme === "courbe") {
        const courbure = e.courbure ?? 0.35,
          controle = [dx / 2 - dy * courbure, dy / 2 + dx * courbure];
        pts = [[0, 0], controle, [dx, dy]];
        aFin = Math.atan2(dy - controle[1], dx - controle[0]);
        aDebut = Math.atan2(-controle[1], -controle[0]);
        const courbe = (/** @type {number[]} */ depart, /** @type {number[]} */ arrivee) =>
          `M${arrondi(depart[0])} ${arrondi(depart[1])}Q${arrondi(controle[0])} ${arrondi(controle[1])} ${arrondi(arrivee[0])} ${arrondi(arrivee[1])}`;
        zone = courbe([0, 0], [dx, dy]);
        trait = courbe([0, 0], reculer([dx, dy], aFin));
        prise = [controle[0] / 2 + dx / 4, controle[1] / 2 + dy / 4];
      } else {
        /* droite, ou coudée : départ, coude (à la fraction « coude » de la largeur), pointe ; les anciennes flèches coudées gardent leur coude au bout */
        const coudeX = (e.forme === "coude" ? (e.coude ?? 1) : 1) * dx,
          points =
            e.forme === "coude"
              ? [
                  [0, 0],
                  [coudeX, 0],
                  [coudeX, dy],
                  [dx, dy],
                ]
              : [
                  [0, 0],
                  [dx, dy],
                ];
        pts = points.filter(
          (point, i) => !i || Math.hypot(point[0] - points[i - 1][0], point[1] - points[i - 1][1]) > 0.5
        );
        if (pts.length < 2)
          pts = [
            [0, 0],
            [dx + 0.01, dy],
          ];
        const dernier = pts.length - 1;
        aFin = Math.atan2(pts[dernier][1] - pts[dernier - 1][1], pts[dernier][0] - pts[dernier - 1][0]);
        aDebut = Math.atan2(pts[0][1] - pts[1][1], pts[0][0] - pts[1][0]);
        const ligne = (/** @type {number[][]} */ liste) =>
          "M" + liste.map(point => arrondi(point[0]) + " " + arrondi(point[1])).join("L");
        zone = ligne(pts);
        trait = ligne([double ? reculer(pts[0], aDebut) : pts[0], ...pts.slice(1, -1), reculer(pts[dernier], aFin)]);
        if (e.forme === "coude" && Math.abs(dx) > 2) prise = [coudeX, dy / 2];
      }
      const listeX = pts.map(point => point[0]),
        listeY = pts.map(point => point[1]);
      return {
        dx,
        dy,
        epaisseur: epaisseur,
        prise,
        zone,
        trait,
        bornes: {
          gauche: Math.min(...listeX),
          haut: Math.min(...listeY),
          droite: Math.max(...listeX),
          bas: Math.max(...listeY),
        },
        pointes: pointe([dx, dy], aFin) + (double ? pointe([0, 0], aDebut) : ""),
      };
    },
    /** Dessine une flèche sur le tableau blanc, avec sa pointe et ses poignées. */
    rendreFleche(
      /** @type {HTMLElement} */ element,
      /** @type {Partial<ElementPose>} */ e,
      /** @type {HTMLElement} */ fond,
      selection = element.classList.contains("elementChoisi")
    ) {
      const largeur = fond.clientWidth,
        hauteur = fond.clientHeight,
        geometrie = this.geoFleche(e, largeur, hauteur),
        pad = 34,
        bornes = geometrie.bornes,
        gauche = bornes.gauche - pad,
        haut = bornes.haut - pad,
        w = bornes.droite - bornes.gauche + 2 * pad,
        h = bornes.bas - bornes.haut + 2 * pad,
        teinte = e.couleur || COULEURS_TABLEAUX.bleu;
      Object.assign(element.style, { width: "0", height: "0", padding: "0", border: "0" });
      const poigneesHtml =
        selection && !element.classList.contains("apercu")
          ? `<circle class="tableauFlecheBout" data-bout="debut" r="8"/><circle class="tableauFlecheBout" data-bout="fin" cx="${geometrie.dx}" cy="${geometrie.dy}" r="8"/>` +
            poigneeDAjustementSvg(geometrie, e.forme)
          : "";
      const pointesHtml = geometrie.pointes;
      const provisoire = el("div");
      provisoire.innerHTML = html`<svg class="tableauFleche" width="${w}" height="${h}" viewBox="${gauche} ${haut} ${w} ${h}"
      style="left:${gauche}px;top:${haut}px" fill="none" stroke="${teinte}" stroke-width="${geometrie.epaisseur}"
      stroke-linecap="butt" stroke-linejoin="round"><path class="tableauFlecheZone" d="${geometrie.zone}"
      stroke-width="${geometrie.epaisseur + 16}"/><path class="tableauFlecheTrait" d="${geometrie.trait}"/><g fill="${teinte}" stroke-width="1">${html.brut(pointesHtml)}</g
      >${html.brut(poigneesHtml)}</svg
    >`;
      const dessin = provisoire.firstElementChild;
      const avant = element.querySelector(":scope > svg.tableauFleche");
      avant ? avant.replaceWith(/** @type {Element} */ (dessin)) : element.prepend(/** @type {Element} */ (dessin));
      /* le bouton × de la flèche sélectionnée, au-dessus de son milieu */
      const bouton = element.querySelector(":scope > .tableauElementBoutons");
      if (bouton)
        Object.assign(bouton.style, {
          left: (bornes.gauche + bornes.droite) / 2 - 16 + "px",
          top: bornes.haut - 52 + "px",
          right: "auto",
        });
    },
    /* poignées d'une flèche sélectionnée : extrémités (chacune bouge seule) et poignée jaune (courbure, coude) */
    brancherFleche(/** @type {HTMLElement} */ element, /** @type {ElementPose} */ e, /** @type {HTMLElement} */ fond) {
      element.addEventListener("pointerdown", evenement => {
        const poignee = /** @type {HTMLElement} */ (evenement.target).closest("[data-bout],[data-ajuste]");
        if (!poignee || evenement.button > 0) return;
        evenement.preventDefault();
        evenement.stopPropagation();
        const rect = fond.getBoundingClientRect(),
          largeur = rect.width,
          hauteur = rect.height,
          copie = { ...e };
        /** Suit la souris pendant qu'on déplace un bout de la flèche. */
        const bouger = (/** @type {PointerEvent} */ mouvement) => {
          const pointeurX = mouvement.clientX - rect.left,
            pointeurY = mouvement.clientY - rect.top;
          if (poignee.dataset.bout === "fin") {
            let dx = pointeurX - copie.x * largeur,
              dy = pointeurY - copie.y * hauteur;
            if (mouvement.shiftKey) [dx, dy] = this.angle15(dx, dy);
            e.dx = dx / largeur;
            e.dy = dy / hauteur;
          } else if (poignee.dataset.bout === "debut") {
            const finX = (copie.x + (copie.dx ?? 0.25)) * largeur,
              finY = (copie.y + (copie.dy || 0)) * hauteur;
            let dx = finX - pointeurX,
              dy = finY - pointeurY;
            if (mouvement.shiftKey) [dx, dy] = this.angle15(dx, dy);
            e.x = (finX - dx) / largeur;
            e.y = (finY - dy) / hauteur;
            e.dx = dx / largeur;
            e.dy = dy / hauteur;
          } else {
            const relX = pointeurX - copie.x * largeur,
              relY = pointeurY - copie.y * hauteur,
              longueurX = (copie.dx ?? 0.25) * largeur,
              longueurY = (copie.dy || 0) * hauteur;
            if (e.forme === "courbe") {
              const carre = longueurX * longueurX + longueurY * longueurY || 1;
              e.courbure = +Math.max(
                -1.5,
                Math.min(1.5, (2 * ((relX - longueurX / 2) * -longueurY + (relY - longueurY / 2) * longueurX)) / carre)
              ).toFixed(3);
            } else if (Math.abs(longueurX) > 2) e.coude = +Math.max(-1, Math.min(2, relX / longueurX)).toFixed(3);
          }
          element.style.left = e.x * 100 + "%";
          element.style.top = e.y * 100 + "%";
          this.rendreFleche(element, e, fond, true);
        };
        /** Termine le déplacement et enregistre la flèche. */
        const fin = (/** @type {PointerEvent} */ mouvement) => {
          removeEventListener("pointermove", bouger);
          removeEventListener("pointerup", fin);
          removeEventListener("pointercancel", fin);
          if (mouvement.type === "pointercancel") Object.assign(e, copie);
          const k = /** @type {const} */ (["x", "y", "dx", "dy", "courbure", "coude"]);
          this.regler(etat => {
            const fleche = etat[this.cleEls(etat)]?.elements?.find(fleche => fleche.id === e.id);
            if (fleche)
              for (const champ of k)
                if (e[champ] != null) fleche[champ] = typeof e[champ] === "number" ? +e[champ].toFixed(4) : e[champ];
          });
          this.fond(this.prefs());
        };
        addEventListener("pointermove", bouger);
        addEventListener("pointerup", fin);
        addEventListener("pointercancel", fin);
      });
    },
  })
);

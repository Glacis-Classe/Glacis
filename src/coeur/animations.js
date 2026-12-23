/* =====================================================================
   MOUVEMENTS (design 4.0)
   - changement de vue : la nouvelle vue glisse et apparaît en fondu ;
   - panneaux : ils « sortent » du bouton de la barre latérale, et y rentrent à la fermeture ;
   - sélecteurs (onglets, segments, barre latérale) : la pastille glisse d'un choix à l'autre.
   Tout est désactivé si le système demande de réduire les animations.
   =====================================================================
   Le glissement (Glis) anime la pastille d'un sélecteur (.ongletsSegmentes, .boutonsSegmentes, .ongletsEnPiste, le dock) quand le choix allumé change,
   quel que soit le module qui change la classe. Pas d'observateur de mutations : il regarde après chaque geste
   de l'utilisateur et chaque nouveau dessin (coeur/apres-geste.js) ; un changement sans geste ni accroche (minuterie)
   ne glisse pas.
   Couche : socle (coeur/). Emploie verre-liquide.js et apres-geste.js ; employé par les panneaux, les vues et beaucoup d'écrans (Mouv).
   Données : aucune.
   Accroches : écoute « vue:affichee », « panneau:ouvert » et « panneau:fermeture » (en plus de celles d'apres-geste.js). */
import { ApresGeste } from "./apres-geste.js";
import { Crochets } from "./crochets.js";
import { $, el } from "./page.js";
import { Verre } from "./verre-liquide.js";

/** La valeur que le navigateur calcule pour un fond transparent : comparée, jamais posée. */
const COULEURS_ANIMATIONS = Object.freeze({ fondTransparent: "rgba(0, 0, 0, 0)" });

/** Le rectangle d'un paquet de dix au départ d'un trajet (une partie de DOMRect). @typedef {{left: number, top: number,
 *  width: number, height: number}} RectangleDePaquet */
/** Ce que les mouvements offrent aux autres modules (décrit un par un plus bas) ; origine est posé plus bas, avec les
 *  panneaux. @typedef {{reduit: () => boolean, ressort: string, doux: string,
 *    apparier: (rects: RectangleDePaquet[], pts: number[][]) => number[],
 *    origine: (panneau: HTMLElement, id: string) => string}} MembresDeMouv */

/** Les mouvements communs : reduit() (mouvements réduits demandés), courbes (doux…), changement de vue, ouverture et fermeture des panneaux, pastilles qui glissent. */
const Mouv = /** @type {MembresDeMouv} */ ({
  reduit() {
    return matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("leger");
  }, // ou mode léger
  ressort: "cubic-bezier(.22,1.18,.36,1)", // léger rebond, façon Apple
  doux: "cubic-bezier(.25,.8,.25,1)",
  /* paquets de dix (Tableau Numération : tableaux/manipulation.js ; outil Tableau de numération : outils/numeration.js) :
     apparier 10 rectangles de départ et 10 points d'arrivée dans le même ordre de lecture, pour des trajets courts
     (renvoie, pour chaque rectangle, le numéro de son point) */
  /** @param {RectangleDePaquet[]} rects @param {number[][]} pts @returns {number[]} */
  apparier(rects, pts) {
    const abscisses = pts.map(point => point[0]),
      ordonnees = pts.map(point => point[1]),
      long = Math.max(...abscisses) - Math.min(...abscisses) >= Math.max(...ordonnees) - Math.min(...ordonnees);
    const cle = (/** @type {number[]} */ [x, y]) => (long ? x + y * 0.25 : y + x * 0.25),
      /** Range les points dans l'ordre de lecture. */
      tri = (/** @type {number[][]} */ liste) =>
        liste
          .map((point, i) => [i, cle(point)])
          .sort((premier, second) => premier[1] - second[1])
          .map(paire => paire[0]);
    const ordreRects = tri(rects.map(rect => [rect.left + rect.width / 2, rect.top + rect.height / 2])),
      ordrePoints = tri(pts),
      out = /** @type {number[]} */ ([]);
    ordreRects.forEach((i, rang) => {
      out[i] = ordrePoints[rang];
    });
    return out;
  },
});

/* ---------- vues ---------- */
Crochets.sur("vue:affichee", (nomVue, avant) => {
  if (avant === nomVue || Mouv.reduit()) return;
  const ids = /** @type {Record<string, string>} */ ({
    journee: "#vueJournee",
    doc: "#vueDocument",
    site: "#vueSite",
    appli: "#vueApplis",
    tab: "#vueDesTableaux",
    rit: "#vueRituels",
    auto: "#vueAutonomie",
    prep: "#vuePreparer",
    res: "#vueResultats",
  });
  $(ids[nomVue])?.animate(
    [
      { opacity: 0, transform: "translateY(.9rem) scale(.995)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 320, easing: Mouv.doux }
  );
});

/* ---------- panneaux ---------- */
/** Le point d'où un panneau sort et où il rentre : le bouton qui l'a ouvert. @param {HTMLElement} panneau @param {string} id */
Mouv.origine = function (panneau, id) {
  // le bouton qui a ouvert le panneau : la poignée de l'assistant ou de la boîte à outils, sinon son bouton de la barre
  let bouton = document.querySelector(`#side [data-act="${id}"]`);
  if (id === "assistant") bouton = $("#assistantPoignee");
  if (id === "outils") bouton = $("#boiteOutilsPoignee");
  const rectPanneau = panneau.getBoundingClientRect();
  if (!bouton || !rectPanneau.width) return "50% 40%";
  const rectBouton = bouton.getBoundingClientRect();
  return `${rectBouton.left + rectBouton.width / 2 - rectPanneau.left}px ${rectBouton.top + rectBouton.height / 2 - rectPanneau.top}px`;
};
Crochets.sur("panneau:ouvert", (panneau, id, deja) => {
  if (deja) return;
  /* la tuile du dock devant le titre : posée par coeur/lanceur.js, abonné avant (ordre -1) */
  const verre = typeof Verre !== "undefined" && Verre.est(id);
  if (verre) Verre.preparer(panneau, id);
  if (!Mouv.reduit()) {
    panneau.style.transformOrigin = Mouv.origine(panneau, id);
    if (panneau.classList.contains("tiroir"))
      /* un tiroir sort du bord de l'écran (outils/outils.js, BoiteOutils) */
      panneau.animate([{ transform: "translateX(-100%)" }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(.22,1,.36,1)",
      });
    else if (verre)
      /* verre liquide : la goutte s'étire puis se pose */
      panneau.animate(
        [
          { opacity: 0, scale: ".7 .62" },
          { opacity: 1, scale: "1.035 .97", offset: 0.55 },
          { scale: ".99 1.015", offset: 0.8 },
          { opacity: 1, scale: "1" },
        ],
        { duration: 560, easing: "cubic-bezier(.3,.7,.2,1)" }
      );
    else
      panneau.animate(
        [
          { opacity: 0, scale: ".86", filter: "blur(3px)" },
          { opacity: 1, scale: "1", filter: "blur(0)" },
        ],
        { duration: 380, easing: Mouv.ressort }
      );
    /* les tuiles d'outils arrivent les unes après les autres */
    panneau.querySelectorAll(".grilleOutils > *").forEach((tuile, i) =>
      tuile.animate(
        [
          { opacity: 0, transform: "translateY(.6rem) scale(.9)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 300, delay: 60 + i * 22, easing: Mouv.ressort, fill: "backwards" }
      )
    );
  }
});
Crochets.sur("panneau:fermeture", (id, panneau) => {
  /* une copie inerte joue la sortie : l'original disparaît tout de suite (rouvrir reste possible aussitôt) */
  if (panneau && !Mouv.reduit() && !panneau.querySelector("iframe,video,canvas")) {
    const rect = panneau.getBoundingClientRect(),
      copie = /** @type {HTMLElement} */ (panneau.cloneNode(true));
    copie.removeAttribute("id");
    copie.classList.add("panelSortie");
    copie.inert = true;
    copie.dataset.sortie = id; // une réouverture l'efface aussitôt (Panneaux.ouvrir) : jamais deux fois les mêmes identifiants
    Object.assign(copie.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
      pointerEvents: "none",
      transformOrigin: Mouv.origine(panneau, id),
    });
    if (id === "assistant") {
      copie.style.transform = "none"; // coordonnées finales déjà copiées pour cette bulle centrée
      copie.querySelectorAll("[id]").forEach(element => element.removeAttribute("id")); // ne pas capter le rendu d'une réouverture immédiate
    }
    document.body.append(copie);
    if (panneau.classList.contains("tiroir")) {
      /* le tiroir rentre dans le bord, d'où qu'il parte (il a pu être tiré à moitié) */
      copie.style.transform = "none";
      copie.animate([{ transform: "none" }, { transform: `translateX(${-Math.ceil(rect.right)}px)` }], {
        duration: 260,
        easing: "cubic-bezier(.4,0,.6,1)",
      }).onfinish = () => copie.remove();
    } else
      copie.animate(
        [
          { opacity: 1, scale: "1" },
          { opacity: 0, scale: ".88" },
        ],
        { duration: 200, easing: "cubic-bezier(.4,0,1,1)" }
      ).onfinish = () => copie.remove();
  }
});

/* ---------- pastilles qui glissent ---------- */
const Glis = {
  regles: [
    { selecteur: ".ongletsSegmentes", on: ":scope > .ongletSegmente.on" },
    { selecteur: ".boutonsSegmentes", on: ":scope > .btn.on" },
    { selecteur: ".ongletsEnPiste", on: ":scope > .btn.on" },
    {
      selecteur: "#side",
      on: ".boutonLateral.on:is([data-act=journee],[data-act=tableau],[data-act=rituels],[data-act=preparer],[data-act=resultats],[data-act=sites],[data-act=applis])",
    },
  ],
  /** clé du sélecteur → le bouton allumé, sa liste de boutons (sig) et sa place
   *  @type {Map<string, Rectangle & {conteneur: HTMLElement, cible: HTMLElement, sig: string}>} */
  memo: new Map(),
  /** La clé d'un sélecteur dans la page : son ancre, son sélecteur, son rang. @param {HTMLElement} conteneur @param {string} selecteur */
  cle(conteneur, selecteur) {
    const ancre = conteneur.parentElement?.closest("[id]"),
      liste = ancre ? [...ancre.querySelectorAll(selecteur)] : [conteneur];
    return (ancre?.id || "") + "|" + selecteur + "|" + liste.indexOf(conteneur);
  },
  /** Mesure la place du bouton allumé dans son conteneur. @param {HTMLElement} conteneur @param {HTMLElement} bouton */
  mesurer(conteneur, bouton) {
    const rectConteneur = conteneur.getBoundingClientRect(),
      rectBouton = bouton.getBoundingClientRect();
    return {
      x: rectBouton.left - rectConteneur.left,
      y: rectBouton.top - rectConteneur.top,
      w: rectBouton.width,
      h: rectBouton.height,
    };
  },
  /** Repère les boutons allumés qui ont changé et lance le glissement. */
  verifier() {
    for (const { selecteur: selecteur, on: selecteurActif } of this.regles)
      document.querySelectorAll(selecteur).forEach(conteneur => {
        if (!conteneur.isConnected || !conteneur.offsetParent) return;
        const bouton = conteneur.querySelector(selecteurActif),
          k = this.cle(conteneur, selecteur),
          memoire = this.memo.get(k);
        if (!bouton) {
          return;
        }
        const mesure = this.mesurer(conteneur, bouton),
          sig = [...conteneur.children]
            .filter(enfant => !enfant.classList.contains("fondGlissant"))
            .map(enfant => /** @type {string} */ (enfant.textContent).trim())
            .join("|");
        /* on ne glisse qu'entre les choix d'un même sélecteur (même liste de boutons) */
        if (
          memoire &&
          memoire.cible !== bouton &&
          memoire.sig === sig &&
          !Mouv.reduit() &&
          (memoire.x !== mesure.x || memoire.y !== mesure.y || memoire.w !== mesure.w)
        )
          this.glisser(conteneur, bouton, memoire, mesure);
        this.memo.set(k, { conteneur: conteneur, cible: bouton, sig, ...mesure });
      });
  },
  /** Fait glisser le fond coloré d'un bouton à l'autre. @param {HTMLElement} conteneur @param {HTMLElement} bouton
   *  @param {Rectangle} depart @param {Rectangle} arrivee */
  glisser(conteneur, bouton, depart, arrivee) {
    /* l'aspect final du choix allumé, sans sa transition de couleur (sinon on lirait la couleur de départ, transparente) */
    const net = bouton.classList.contains("glissementSansTransition");
    bouton.classList.add("glissementSansTransition");
    const styleBouton = getComputedStyle(bouton);
    const styleFond = {
      backgroundColor: styleBouton.backgroundColor,
      backgroundImage: styleBouton.backgroundImage,
      boxShadow: styleBouton.boxShadow,
      borderRadius: styleBouton.borderRadius,
    };
    if (!net) bouton.classList.remove("glissementSansTransition");
    if (
      styleFond.backgroundColor === COULEURS_ANIMATIONS.fondTransparent &&
      styleFond.backgroundImage === "none" &&
      styleFond.boxShadow === "none"
    )
      return;
    if (getComputedStyle(conteneur).position === "static") conteneur.style.position = "relative";
    const fond = el("i", { class: "fondGlissant" });
    Object.assign(fond.style, {
      left: arrivee.x + "px",
      top: arrivee.y + "px",
      width: arrivee.w + "px",
      height: arrivee.h + "px",
      backgroundColor: styleFond.backgroundColor,
      backgroundImage: styleFond.backgroundImage,
      boxShadow: styleFond.boxShadow,
      borderRadius: styleFond.borderRadius,
    }); // un dégradé (verre) compte aussi
    conteneur.classList.add("conteneurGlissant");
    bouton.classList.add("glisCache");
    conteneur.prepend(fond);
    /* à la fin, la vraie pastille réapparaît d'un coup (sans sa transition de couleur, qui la faisait clignoter) */
    const fin = () => {
      fond.remove();
      if (bouton.classList.contains("glisCache")) {
        bouton.classList.add("glissementSansTransition");
        bouton.classList.remove("glisCache");
        requestAnimationFrame(() => requestAnimationFrame(() => bouton.classList.remove("glissementSansTransition")));
      }
      if (!conteneur.querySelector(".fondGlissant")) conteneur.classList.remove("conteneurGlissant");
    };
    fond.animate(
      [
        {
          transform: `translate(${depart.x - arrivee.x}px, ${depart.y - arrivee.y}px)`,
          width: depart.w + "px",
          height: depart.h + "px",
        },
        { transform: "none", width: arrivee.w + "px", height: arrivee.h + "px" },
      ],
      { duration: 340, easing: Mouv.ressort }
    ).onfinish = fin;
    setTimeout(fin, 600);
  },
  demarrer() {
    ApresGeste.sur(() => this.verifier());
    this.verifier();
  },
};
Glis.demarrer();

export { Mouv };

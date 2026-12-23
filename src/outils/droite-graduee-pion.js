/* Droite graduée, pion : le pion (une coccinelle) et les gestes au doigt : glisser le pion, tracer un bond.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js et coeur/physique.js ; employé par
     outils/droite-graduee.js et outils/droite-graduee-etiquettes.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie l'état de la Droite qui se donne à lui (pion, geste,
     bonds, départ du prochain bond).
   Accroches : aucune.
   Pourquoi ainsi : sorti de droite-graduee.js (réglages, dessin de la droite) ; la Droite se passe elle-même en
     paramètre, elle reste la seule à déclarer ces données. Le dessin de la droite (droite.dessiner) reste dans la Droite :
     ce module l'appelle, jamais l'inverse (pas de boucle). */
import { Mouv } from "../coeur/animations.js";
import { COULEURS_COMMUNES } from "../coeur/coeur-couleurs.js";
import { $, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { nombreEcritEnFrancais } from "./droite-graduee-nombres.js";

/** La couleur propre à la coccinelle (son corps est le rouge commun). */
const COULEURS_PION = Object.freeze({ contour: "#7a1d1d" });

/** @typedef {import("./droite-graduee.js").LaDroite} LaDroite */
/** @typedef {import("./droite-graduee.js").GesteDeDroite} GesteDeDroite */

/** L'élément du dessin de la droite trouvé par son sélecteur : il existe tant que la droite est dessinée.
 *  @param {string} selecteur @param {ParentNode} racine @returns {ElementDePage} */
const trouver = (selecteur, racine) => /** @type {ElementDePage} */ ($(selecteur, racine));

/** ---------- le pion : une coccinelle dont la pointe touche la graduation (origine du dessin = la pointe) ----------
 *  @param {LaDroite} droite */
function pionHtml(droite) {
  return html`<g class="droitePionGroupe"><g class="droitePionSaut"><circle class="droitePionZoneDeClic" cx="0" cy="-34" r="32"/><path class="droitePionPied" d="M0 0L-8-15H8Z"/>
    <circle class="droitePionCorps" cx="0" cy="-34" r="20" fill="${COULEURS_COMMUNES.rouge}" stroke="${COULEURS_PION.contour}"/><path class="droitePionTete"
      d="M-15.8-46.3A20 20 0 0 1 15.8-46.3Q0-39-15.8-46.3Z"/><path class="droitePionAile"
      d="M0-39V-14"/>
    ${[
      [-9, -31],
      [9, -31],
      [-7, -21],
      [7, -21],
    ].map(
      ([x, y]) => html`<circle class="droitePionTache" cx="${x}" cy="${y}" r="3.4"/>`
    )}<circle class="droitePionOeil" cx="-5.5" cy="-49" r="2"/><circle class="droitePionOeil" cx="5.5" cy="-49" r="2"/></g>
    <g class="droiteBulle"><rect class="droiteBulleFond" x="-22" y="-94" width="44" height="30" rx="9"/><text class="droiteBulleTexte" x="0" y="-72"></text></g></g>`;
}

/** Le dessin du pion, ou null quand il n'est pas posé. @param {LaDroite} droite @returns {?ElementDePage} */
function pionEl(droite) {
  return $(".droitePionGroupe", droite.corps);
}

/** le pion se pose sur sa graduation (mode Pion : toujours ; mode Bonds : au départ du prochain bond)
 *  @param {LaDroite} droite */
function placerPion(droite) {
  const groupePion = $("#droitePionCalque", droite.corps);
  if (!groupePion) return;
  const preferences = droite.prefs();
  /** @type {number | null} */
  let graduation = null;
  if (preferences.mode === "pion") {
    droite.pion = Math.max(0, Math.min(droite.pion ?? 0, preferences.graduations));
    graduation = droite.pion;
  } else if (preferences.mode === "bonds" && droite.depart != null)
    graduation = Math.min(droite.depart, preferences.graduations);
  let pionDessin = pionEl(droite);
  if (graduation == null) {
    groupePion.replaceChildren();
    return;
  }
  if (!pionDessin) {
    groupePion.innerHTML = html`${pionHtml(droite)}`;
    pionDessin = trouver(".droitePionGroupe", droite.corps);
  }
  pionDessin.getAnimations({ subtree: true }).forEach((/** @type {Animation} */ animation) => animation.cancel());
  pionDessin.style.transform = `translate(${abscisseDeGraduation(droite, graduation)}px, ${droite.Y - 8}px)`;
  trouver(".droitePionSaut", pionDessin).style.transform = "";
  majBulle(droite, graduation);
}

/** Met à jour la bulle du pion : le nombre de sa graduation, ou cachée.
 *  @param {LaDroite} droite @param {number} graduation */
function majBulle(droite, graduation) {
  const pionDessin = pionEl(droite);
  if (!pionDessin) return;
  const bulle = trouver(".droiteBulle", pionDessin);
  bulle.style.display = droite.voirPion ? "" : "none";
  if (!droite.voirPion) return;
  const texte = nombreEcritEnFrancais(droite.valeur(graduation)),
    largeur = Math.max(44, 20 + texte.length * 15);
  trouver(".droiteBulleTexte", pionDessin).textContent = texte;
  trouver(".droiteBulleFond", pionDessin).setAttribute("x", String(-largeur / 2));
  trouver(".droiteBulleFond", pionDessin).setAttribute("width", String(largeur));
}

/** un pion qui apparaît (premier départ d'un bond) : il se pose d'un petit saut depuis le dessus
 *  @param {LaDroite} droite */
function pose(droite) {
  const pionDessin = pionEl(droite);
  if (pionDessin) Physique.aimanter(trouver(".droitePionSaut", pionDessin), 0, -26);
}

/** Le saut le long de l'arc de la graduation « origine » à la graduation « arrivee » : même courbe que le bond tracé
 *  (sommet à 28 + 0,35 × écart, 95 au plus) ; petit tassement à l'arrivée ; « trace » : l'arc se dessine en même temps
 *  (bond ajouté).
 *  @param {LaDroite} droite @param {number | null} origine @param {number} arrivee @param {boolean} [trace] */
function saut(droite, origine, arrivee, trace) {
  const pionDessin = pionEl(droite);
  if (!pionDessin || origine == null || origine === arrivee || Mouv.reduit()) return;
  const x1 = abscisseDeGraduation(droite, origine),
    x2 = abscisseDeGraduation(droite, arrivee),
    ordonneePion = droite.Y - 8,
    duree = Math.round(380 + Math.min(320, Math.abs(x2 - x1) * 0.5));
  majBulle(droite, origine);
  const vol = Physique.arc(pionDessin, x1, ordonneePion, x2, ordonneePion, {
    hauteur: Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
    duree,
  });
  if (trace) {
    const arc = [...droite.corps.querySelectorAll(".droiteBondCourbe")].at(-1),
      pte = [...droite.corps.querySelectorAll(".droitePointe")].at(-1),
      texte = [...droite.corps.querySelectorAll(".droiteBondTexte")].at(-1);
    arc?.animate(
      [
        { strokeDasharray: "1 1", strokeDashoffset: 1 },
        { strokeDasharray: "1 1", strokeDashoffset: 0 },
      ],
      { duration: duree, easing: "cubic-bezier(.45,0,.55,1)" }
    );
    [pte, texte].forEach(element =>
      element?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: duree })
    );
  }
  if (vol)
    vol.onfinish = () => {
      majBulle(droite, arrivee);
      const corpsPion = $(".droitePionSaut", pionDessin);
      corpsPion?.animate(
        [{ transform: "scale(1.2, .76)" }, { offset: 0.55, transform: "scale(.94, 1.08)" }, { transform: "none" }],
        { duration: 300, easing: "ease-out" }
      );
    };
}

/** ---------- glisser le pion, ou un bond d'une graduation à l'autre ----------
 *  @param {LaDroite} droite @param {PointerEvent} evenement */
function appui(droite, evenement) {
  const preferences = droite.prefs();
  if (evenement.button > 0 || (preferences.mode !== "pion" && preferences.mode !== "bonds")) return;
  const surPion = !!(/** @type {Element | null} */ (evenement.target)?.closest(".droitePionGroupe")),
    sourisY = versSvg(droite, evenement.clientX, evenement.clientY)[1];
  if (preferences.mode === "pion" ? !surPion : sourisY < 40 || sourisY > 235) return;
  evenement.preventDefault();
  const departX = evenement.clientX,
    departY = evenement.clientY,
    graduationDepart = indice(droite, evenement.clientX);
  let parti = false;
  /** Pendant le geste : démarre le tracé dès que la souris a bougé de 6 pixels. @param {PointerEvent} mouvement */
  const bouge = mouvement => {
    if (!parti) {
      if (Math.hypot(mouvement.clientX - departX, mouvement.clientY - departY) < 6) return;
      parti = true;
      debutGeste(droite, preferences.mode, surPion, graduationDepart);
    }
    if (droite.geste) suiteGeste(droite, mouvement.clientX);
  };
  /** Fin du geste : retire les écouteurs et termine le tracé. @param {PointerEvent} lacher */
  const fin = lacher => {
    removeEventListener("pointermove", bouge);
    removeEventListener("pointerup", fin);
    removeEventListener("pointercancel", fin);
    if (parti) {
      droite._finGlisse = performance.now();
      finGeste(droite, lacher.type === "pointerup");
    }
  };
  addEventListener("pointermove", bouge);
  addEventListener("pointerup", fin);
  addEventListener("pointercancel", fin);
}

/** Début d'un geste : le pion est saisi (mode Pion) ou un bond est amorcé depuis « graduationDepart » (mode
 *  Bonds). @param {LaDroite} droite @param {string} mode @param {boolean} surPion @param {number} graduationDepart */
function debutGeste(droite, mode, surPion, graduationDepart) {
  const preferences = droite.prefs(),
    groupePion = trouver("#droitePionCalque", droite.corps);
  droite.geste = null;
  if (mode === "pion") {
    const pionDessin = pionEl(droite);
    if (!pionDessin) return;
    pionDessin.getAnimations({ subtree: true }).forEach((/** @type {Animation} */ animation) => animation.cancel());
    trouver(".droitePionSaut", pionDessin).style.transform = "translateY(-8px) scale(1.1)";
    pionDessin.classList.add("tenuEnMain");
    groupePion.insertAdjacentHTML(
      "afterbegin",
      html`<circle class="droiteViseeCercle" cx="${abscisseDeGraduation(droite, /** @type {number} */ (droite.pion))}" cy="${droite.Y}" r="13"/>`
    );
    droite.geste = {
      mode,
      courante: /** @type {number} */ (droite.pion),
      abscisse: abscisseDeGraduation(droite, /** @type {number} */ (droite.pion)),
    };
  } else {
    const depart = surPion && droite.depart != null ? droite.depart : graduationDepart;
    if (depart < 0 || depart > preferences.graduations) return;
    if (droite.depart !== depart) {
      droite.depart = depart;
      droite.dessiner();
    }
    groupePion.insertAdjacentHTML(
      "afterbegin",
      html`<path class="droiteBond droiteApercu" d=""/><text class="droiteBondTexte droiteApercu" x="0" y="0"></text>`
    );
    droite.geste = { mode, depart, courante: depart };
  }
}

/** Suite du geste : le pion suit la souris, ou l'arc du bond se dessine jusqu'à la graduation visée.
 *  @param {LaDroite} droite @param {number} ecranX */
function suiteGeste(droite, ecranX) {
  const geste = /** @type {GesteDeDroite} */ (droite.geste),
    graduations = droite.prefs().graduations,
    visee = bornee(droite, ecranX);
  if (geste.mode === "pion") {
    const positionX = Math.max(
      abscisseDeGraduation(droite, 0),
      Math.min(abscisseDeGraduation(droite, graduations), versSvg(droite, ecranX, 0)[0])
    );
    geste.abscisse = positionX;
    trouver(".droitePionGroupe", droite.corps).style.transform = `translate(${positionX}px, ${droite.Y - 8}px)`;
    if (visee !== geste.courante) {
      geste.courante = visee;
      majBulle(droite, visee);
    }
    $(".droiteViseeCercle", droite.corps)?.setAttribute("cx", String(abscisseDeGraduation(droite, visee)));
  } else if (visee !== geste.courante) {
    geste.courante = visee;
    const apercu = trouver(".droiteApercu", droite.corps),
      texteApercu = trouver("text.droiteApercu", droite.corps);
    if (visee === geste.depart) {
      apercu.setAttribute("d", "");
      texteApercu.textContent = "";
      return;
    }
    const depart = geste.depart ?? visee,
      x1 = abscisseDeGraduation(droite, depart),
      x2 = abscisseDeGraduation(droite, visee),
      hauteurArc = Math.min(95, 28 + Math.abs(x2 - x1) * 0.35),
      milieu = (x1 + x2) / 2,
      ecart = Math.round((droite.valeur(visee) - droite.valeur(depart)) * 1000) / 1000;
    apercu.setAttribute("d", `M${x1} ${droite.Y - 6}Q${milieu} ${droite.Y - 6 - hauteurArc * 2} ${x2} ${droite.Y - 6}`);
    texteApercu.setAttribute("x", String(milieu));
    texteApercu.setAttribute("y", String(droite.Y - 12 - hauteurArc));
    texteApercu.textContent = `${ecart > 0 ? "+" : "−"}${nombreEcritEnFrancais(Math.abs(ecart))}`;
  }
}

/** Fin du geste : le pion se cale sur sa graduation, ou le bond tracé est enregistré (« valide » faux : geste
 *  annulé). @param {LaDroite} droite @param {boolean} valide */
function finGeste(droite, valide) {
  const geste = droite.geste;
  droite.geste = null;
  if (!geste) return;
  $(".droiteViseeCercle", droite.corps)?.remove();
  $(".droiteApercu", droite.corps)?.remove();
  $("text.droiteApercu", droite.corps)?.remove();
  if (geste.mode === "pion") {
    droite.pion = geste.courante;
    const pionDessin = pionEl(droite);
    if (!pionDessin) return;
    pionDessin.classList.remove("tenuEnMain");
    placerPion(droite); // posé sur la graduation, bulle à jour
    Physique.aimanter(pionDessin, (geste.abscisse ?? 0) - abscisseDeGraduation(droite, geste.courante), 0); // il se cale en dépassant un peu
    const corpsPion = trouver(".droitePionSaut", pionDessin);
    if (!Mouv.reduit())
      corpsPion.animate([{ transform: "translateY(-8px) scale(1.1)" }, { transform: "none" }], {
        duration: 200,
        easing: "ease-out",
      });
  } else if (valide && geste.courante !== geste.depart) {
    droite.bonds.push({ de: /** @type {number} */ (geste.depart), arrivee: geste.courante });
    droite.depart = geste.courante;
    droite.dessiner();
    saut(droite, geste.depart ?? null, geste.courante, true);
  }
}

/** @param {LaDroite} droite @param {number} ecranX @param {number} ecranY */
function versSvg(droite, ecranX, ecranY) {
  return Physique.versSvg(trouver("#droiteDessinSvg", droite.corps), ecranX, ecranY);
}

/** graduation la plus proche d'un point de l'écran (pas bornée : le clic l'ignore hors de la droite)
 *  @param {LaDroite} droite @param {number} ecranX */
function indice(droite, ecranX) {
  const preferences = droite.prefs();
  return Math.round((versSvg(droite, ecranX, 0)[0] - 50) / (900 / preferences.graduations));
}

/** @param {LaDroite} droite @param {number} ecranX */
function bornee(droite, ecranX) {
  return Math.max(0, Math.min(droite.prefs().graduations, indice(droite, ecranX)));
}

/** ---------- coordonnées : le dessin fait 1000 × 250, la droite va de x = 50 à x = 950 ----------
 *  @param {LaDroite} droite @param {number} i */
function abscisseDeGraduation(droite, i) {
  return 50 + (i * 900) / droite.prefs().graduations;
}

export { placerPion, pose, saut, appui, versSvg, indice, abscisseDeGraduation };

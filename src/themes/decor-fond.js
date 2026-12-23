/* Décor d'un thème qui prend de la place : fond plein écran, grande illustration de l'accueil (en diaporama s'il y en
   a plusieurs), mascotte de la carte « En ce moment », photos du bandeau du haut et de la barre de droite.
   Couche : fonctions (themes/). Emploie le socle (el, $, html, Mouv), les aquarelles (aquarelle.js) et les identifiants
     des dessins (identifiants-dessins.js). N'emploie ni Themes ni les autres modules de thèmes.
   Données : aucune ; pose des boîtes dans la page (#startFond, #themeFond, #nowMasc, #startScene, #bandeauDeTheme,
     #colonneDeTheme) et deux minuteries (diaporama de l'accueil, fondu des bandeaux), arrêtées et relancées à chaque pose.
   Accroches : aucune ; poserLeDecorDeFond est appelé par themes-importes.js (Themes.decor).
   Pourquoi ainsi : un thème peut nommer plusieurs illustrations pour le même emplacement ; elles défilent en fondu
     enchaîné (classe « on » sur la diapositive visible). Le défilement s'arrête si la boîte quitte la page, en
     mouvement réduit et en mode léger : la première illustration reste. */
import { Mouv } from "../coeur/animations.js";
import { $, el, html } from "../coeur/page.js";
import { aplatirLeDessin, cuireLeDessin, garderSeulement } from "./aquarelle.js";
import { dessinIsoleEnHtml } from "./identifiants-dessins.js";

/** Le thème tel que le décor le lit : ses illustrations (une ou plusieurs par emplacement) et ses réglages.
 *  @typedef {import("./nettoyage-dessins.js").Illustration} Illustration
 *  @typedef {{ fond?: Illustration | null, mascotte?: Illustration | null, scene?: Illustration | null,
 *    scenes?: Illustration[], scenePlace?: string, sceneDuree?: number, fondOpacite?: number,
 *    bandeaux?: Illustration[], colonnes?: Illustration[] }} ThemeDeDecor */

/** @type {number | undefined} la minuterie du diaporama de l'accueil */
let minuterieDuDiaporama;
/** @type {Map<string, number>} la minuterie du fondu de chaque bandeau, par identifiant de boîte */
const MINUTERIES_DES_FENTES = new Map();

/** Les diapositives d'une boîte : une par illustration, la première visible.
 *  @param {Illustration[]} illustrations @param {string} placement comment le dessin remplit sa diapositive (SVG)
 *  @returns {string[]} les morceaux de page, à poser dans un gabarit html`…` */
function diapositives(illustrations, placement) {
  return illustrations.map(
    (illustration, rang) =>
      html`<div class="diapositiveTheme${rang ? "" : " on"}"><svg viewBox="${illustration.viewBox}"
        preserveAspectRatio="${placement}">${dessinIsoleEnHtml(illustration.svg)}</svg></div>`
  );
}

/** Fait défiler les diapositives d'une boîte en fondu enchaîné ; le défilement s'arrête quand la boîte quitte la page.
 *  @param {HTMLElement} boite @param {number} duree le temps de chaque diapositive, en millisecondes
 *  @param {() => boolean} [peutDefiler] faux : cette fois, rien ne change (écran caché) @returns {number} la minuterie */
function faireDefiler(boite, duree, peutDefiler = () => true) {
  let courante = 0;
  const minuterie = setInterval(() => {
    if (!boite.isConnected) {
      clearInterval(minuterie);
      return;
    }
    if (Mouv.reduit() || !peutDefiler()) return; // mouvement réduit, mode léger : la première scène reste
    const diapositives = boite.querySelectorAll(".diapositiveTheme");
    diapositives[courante].classList.remove("on");
    courante = (courante + 1) % diapositives.length;
    diapositives[courante].classList.add("on");
  }, duree);
  return minuterie;
}

/** Pose (ou retire) une illustration dans un élément de la page. L'aquarelle du fond est d'abord posée à plat (sans
 *  filtre), puis recouverte de son image cuite une fois pour toutes ; en mode léger, l'image cuite reste masquée
 *  (ornements.css).
 *  @param {string} identifiant celui de la boîte @param {HTMLElement | null} parent où la poser
 *  @param {Illustration | null | undefined} illustration @param {string} classe la classe de la boîte
 *  @param {string} placement comment le dessin remplit la boîte @param {number | ""} opacite celle du fond */
function poserIllustration(identifiant, parent, illustration, classe, placement, opacite) {
  if (!parent) return;
  let boite = document.getElementById(identifiant);
  if (!illustration) {
    boite?.remove();
    return;
  }
  if (!boite) {
    boite = el("div", { id: identifiant, class: classe });
    parent.prepend(boite);
  }
  const cuit = !!illustration.cuire && classe === "fondDeTheme";
  const dessin = cuit ? aplatirLeDessin(illustration.svg) : illustration.svg;
  boite.style.opacity = classe === "fondDeTheme" ? String(opacite) : "";
  boite.innerHTML = html`<svg viewBox="${illustration.viewBox}" preserveAspectRatio="${placement}">${dessinIsoleEnHtml(dessin)}</svg>`;
  boite._ill = illustration;
  if (!cuit) return;
  const boiteDuFond = boite;
  cuireLeDessin(illustration).then(adresse => {
    if (
      adresse &&
      boiteDuFond.isConnected &&
      boiteDuFond._ill === illustration &&
      !boiteDuFond.querySelector(".imageCuite")
    )
      boiteDuFond.insertAdjacentHTML("beforeend", html`<img class="imageCuite" alt="" src="${adresse}">`);
  });
}

/** La grande illustration de l'accueil ; plusieurs : un diaporama en fondu enchaîné.
 *  @param {ThemeDeDecor} theme */
function poserLeDiaporama(theme) {
  const accueil = $("#start");
  if (!accueil) return;
  clearInterval(minuterieDuDiaporama);
  const scenes = theme.scenes || (theme.scene ? [theme.scene] : []),
    droite = theme.scenePlace === "droite" && scenes.length > 0;
  accueil.classList.toggle("sceneDroite", droite);
  let boite = $("#startScene");
  if (!scenes.length) {
    boite?.remove();
    return;
  }
  if (!boite) {
    boite = el("div", { id: "startScene" });
    accueil.prepend(boite);
  }
  boite.className = "themeScene" + (droite ? " droite" : "");
  boite.innerHTML = html`${diapositives(scenes, droite ? "xMidYMid slice" : "xMidYMax meet")}`;
  if (scenes.length > 1)
    minuterieDuDiaporama = faireDefiler(
      boite,
      (theme.sceneDuree || 8) * 1000,
      () => !!accueil.offsetParent || getComputedStyle(accueil).display !== "none" // l'accueil caché ne défile pas
    );
}

/** Remplit une zone de la page (bandeau ou colonne) avec des images, en fondu enchaîné s'il y en a plusieurs.
 *  @param {string} identifiant celui de la boîte @param {HTMLElement | null} parent @param {Illustration[]} images
 *  @param {number} duree le temps de chaque image, en millisecondes */
function poserUneFente(identifiant, parent, images, duree) {
  if (!parent) return;
  clearInterval(MINUTERIES_DES_FENTES.get(identifiant));
  let boite = document.getElementById(identifiant);
  if (!images.length) {
    boite?.remove();
    return;
  }
  if (!boite) {
    boite = el("div", { id: identifiant, class: "themeFente " + identifiant });
    parent.prepend(boite);
  }
  boite.innerHTML = html`${diapositives(images, "xMidYMid meet")}`;
  if (images.length > 1) MINUTERIES_DES_FENTES.set(identifiant, faireDefiler(boite, duree));
}

/** Pose le fond, la scène de l'accueil, la mascotte, le bandeau et la colonne du thème, et ne garde en mémoire que
 *  l'aquarelle du fond affiché. @param {ThemeDeDecor} theme */
function poserLeDecorDeFond(theme) {
  poserLeDiaporama(theme);
  const opacite = theme.fondOpacite ?? 1;
  poserIllustration("startFond", $("#start"), theme.fond, "fondDeTheme", "xMidYMid slice", opacite);
  poserIllustration("themeFond", document.body, theme.fond, "fondDeTheme", "xMidYMid slice", opacite);
  poserIllustration("nowMasc", $("#now"), theme.mascotte, "themeMascotte", "xMaxYMax meet", "");
  garderSeulement(theme.fond?.cuire ? [theme.fond.svg] : []);
  /* photos (ou dessins) dans le bandeau du haut et la barre de droite, en fondu enchaîné s'il y en a plusieurs */
  const duree = (theme.sceneDuree || 8) * 1000;
  poserUneFente("bandeauDeTheme", $("#top .spacer"), theme.bandeaux || [], duree + 1500);
  poserUneFente("colonneDeTheme", $("#side .separateurBarre"), theme.colonnes || [], duree + 3000);
  $("#decoSide")?.classList.toggle("hidden", !!theme.colonnes?.length);
  $("#decoTop")?.classList.toggle("hidden", !!theme.bandeaux?.length);
}

export { poserLeDecorDeFond };

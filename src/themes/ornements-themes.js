/* Ornements et style d'un thème : des illustrations posées sur l'en-tête, la date, la barre, les cartes… ; papier,
   cartes texturées, puces, couleur de la barre, cadre aquarelle, sans petites formes.
   Couche : fonctions (themes/). Emploie le socle (Crochets, el, html), les identifiants des dessins
     (identifiants-dessins.js) et la barre de menus (contraste-barre.js). N'emploie ni Themes ni les autres modules de
     thèmes.
   Données : aucune ; pose les calques « ornementDeTheme » dans la page, les variables --th… sur la racine et les classes de style
     sur le corps de la page (themeAvecStyle, themeAvecPapier…, lues par ornements.css et d'autres feuilles).
   Accroches : écoute « zone:redessinee » (la date et les icônes « En ce moment » et « Ensuite » sont réécrites au fil de
     la journée : leurs ornements sont reposés) ; poserLesOrnements et poserLeStyle sont appelés par themes-importes.js.
   Pourquoi ainsi : la couche d'ornements d'un thème ne connaît pas les écrans qui réécrivent la date et les icônes :
     ils annoncent « zone:redessinee » (sans observateur de mutations), et elle repose ses ornements. Un ornement est
     {ill, zone, x, y (en % de la zone, centre de l'image), w (% de la largeur) ou h (% de la hauteur), rot (degrés),
     miroir, dessus (au-dessus du contenu), opacite}. */
import { Crochets } from "../coeur/crochets.js";
import { el, html } from "../coeur/page.js";
import { adapterLaBarre } from "./contraste-barre.js";
import { dessinIsoleEnHtml } from "./identifiants-dessins.js";

/** @typedef {import("./nettoyage-dessins.js").Illustration} Illustration
 *  @typedef {{ ill: Illustration, zone: string, x: number, y: number, h?: number, w?: number, rot: number,
 *    miroir?: boolean, dessus?: boolean, opacite: number }} Ornement
 *  @typedef {{ papier?: string, carte?: string, puce?: string, puceBord?: string, barre?: string, cadre?: string,
 *    texteBarre?: string, entete?: string, texteEntete?: string, textePuce?: string, titre?: string,
 *    texteAccueil?: string, boutonAccueil?: string, texteBouton?: string, textureIll?: Illustration, texture?: string,
 *    textureTaille?: number, aquarelle?: boolean, sansFormes?: boolean, doux?: boolean, seyes?: boolean }} StyleDeTheme
 *  @typedef {{ bg: string, motif: string, accent: string, fond?: Illustration | null, ornements?: Ornement[],
 *    style?: StyleDeTheme }} ThemeAOrner */

/** Les zones de la page où un thème peut poser des ornements, avec leur sélecteur. « bas » : ancienne barre du bas
 *  (retirée en 5.2.9), gardée pour que les thèmes qui la décorent s'importent encore. */
const ZONES_DES_ORNEMENTS = {
  top: "#top",
  date: "#date",
  nowIc: "#iconeMaintenant",
  nextIc: "#iconeSuivante",
  side: "#side",
  sep: "#side .separateurBarre",
  now: "#now",
  next: "#carteSuivante",
  frise: "#friseJournee",
  journee: "#vueJournee",
  start: "#start",
  bas: "#bottom",
};
/** Les couleurs du style d'un thème, dans l'ordre de leur variable CSS. */
const COULEURS_DU_STYLE = [
  "papier",
  "carte",
  "puce",
  "puceBord",
  "barre",
  "cadre",
  "texteBarre",
  "entete",
  "texteEntete",
  "textePuce",
  "titre",
  "texteAccueil",
  "boutonAccueil",
  "texteBouton",
];
/** Les zones qu'un thème peut encore viser mais qui ne montrent plus rien (barre transparente, dock) : averties à
 *  l'import. */
const ZONES_MUETTES = {
  top: "la barre du haut",
  sep: "l'ancienne colonne de navigation",
  bas: "l'ancienne barre du bas",
};
/** Les zones dont le contenu est réécrit au fil de la journée : leurs ornements sont reposés aussitôt. */
const ZONES_REDESSINEES = ["date", "nowIc", "nextIc"];

/** Les ornements posés sur les zones réécrites au fil de la journée : [hôte, calque, au-dessus] (refait à chaque pose
 *  d'un thème). @type {Array<[HTMLElement, HTMLElement, boolean]>} */
let ornementsGardes = [];

/** Le style en ligne d'un ornement : sa place dans la zone, sa taille, son opacité et sa rotation.
 *  @param {Ornement} ornement @returns {string} */
function styleDeLOrnement(ornement) {
  const [, , largeurVue, hauteurVue] = ornement.ill.viewBox.split(/\s+/).map(Number);
  const taille =
    ornement.h != null
      ? `height:${ornement.h}%;aspect-ratio:${largeurVue}/${hauteurVue}`
      : `width:${ornement.w}%;aspect-ratio:${largeurVue}/${hauteurVue}`;
  const pose = `translate(-50%,-50%) rotate(${ornement.rot}deg)${ornement.miroir ? " scaleX(-1)" : ""}`;
  return `left:${ornement.x}%;top:${ornement.y}%;${taille};opacity:${ornement.opacite};transform:${pose}`;
}

/** Les ornements d'un thème, par zone (« zone+ » pour ceux qui passent au-dessus du contenu).
 *  @param {Ornement[]} ornements @returns {Record<string, Ornement[]>} */
function ornementsParZone(ornements) {
  /** @type {Record<string, Ornement[]>} */
  const parZone = {};
  for (const ornement of ornements) (parZone[ornement.zone + (ornement.dessus ? "+" : "")] ||= []).push(ornement);
  return parZone;
}

/** Pose les illustrations d'un thème sur les zones de la page (en-tête, date, barre, cartes…), chacune dans son calque.
 *  @param {{ ornements?: Ornement[] }} theme */
function poserLesOrnements(theme) {
  /** @type {Array<[HTMLElement, HTMLElement, boolean]>} */
  const gardes = [];
  document.querySelectorAll(".ornementDeTheme").forEach(element => element.remove());
  document.querySelectorAll(".hoteDesOrnements").forEach(element => element.classList.remove("hoteDesOrnements"));
  for (const [zone, ornements] of Object.entries(ornementsParZone(theme.ornements || []))) {
    const nomDeLaZone = /** @type {keyof typeof ZONES_DES_ORNEMENTS} */ (zone.replace("+", "")),
      dessus = zone.endsWith("+"),
      hote = /** @type {HTMLElement | null} */ (document.querySelector(ZONES_DES_ORNEMENTS[nomDeLaZone]));
    if (!hote) continue;
    hote.classList.add("hoteDesOrnements");
    const calque = el("div", { class: "ornementDeTheme" + (dessus ? " dessus" : ""), "aria-hidden": "true" });
    calque.innerHTML = html`${ornements.map(
      ornement =>
        html`<div class="ornementTheme" style="${styleDeLOrnement(ornement)}"><svg
          viewBox="${ornement.ill.viewBox}" preserveAspectRatio="xMidYMid meet">${dessinIsoleEnHtml(ornement.ill.svg)}</svg></div>`
    )}`;
    if (dessus) hote.append(calque);
    else hote.prepend(calque);
    if (ZONES_REDESSINEES.includes(nomDeLaZone)) gardes.push([hote, calque, dessus]);
  }
  /* la date et les icônes « En ce moment » et « Ensuite » sont réécrites au fil de la journée : on repose leurs
     ornements (« zone:redessinee ») */
  ornementsGardes = gardes;
}

/** Les variables CSS du style d'un thème, avec leur valeur (rien si le thème ne la donne pas).
 *  @param {StyleDeTheme} style @returns {Record<string, string | undefined>} */
function variablesDuStyle(style) {
  return {
    "--thPapier": style.papier,
    "--thCarte": style.carte,
    "--thPuce": style.puce,
    "--thPuceB": style.puceBord,
    "--thBarre": style.barre,
    "--thCadre": style.cadre,
    "--thTexteBarre": style.texteBarre,
    "--thEntete": style.entete,
    "--thTexteEntete": style.texteEntete,
    "--thTextePuce": style.textePuce,
    "--thTitre": style.titre,
    "--thTexteAccueil": style.texteAccueil,
    "--thBoutonAccueil": style.boutonAccueil,
    "--thTexteBouton": style.texteBouton,
  };
}

/** Pose la texture du thème (un dessin répété sur les cartes) ou la retire. @param {StyleDeTheme} style */
function poserLaTexture(style) {
  const racineStyle = document.documentElement.style;
  if (!style.textureIll) {
    racineStyle.removeProperty("--thTex");
    racineStyle.removeProperty("--thTexT");
    return;
  }
  const texture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${style.textureIll.viewBox}" preserveAspectRatio="none">${style.textureIll.svg}</svg>`;
  racineStyle.setProperty("--thTex", `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(texture)}")`);
  racineStyle.setProperty("--thTexT", style.textureTaille + "rem");
}

/** Pose les classes de style sur le corps de la page : lues par ornements.css et d'autres feuilles.
 *  @param {StyleDeTheme} style */
function poserLesClassesDeStyle(style) {
  const classes = document.body.classList;
  classes.toggle("themeAvecStyle", Object.keys(style).length > 0);
  classes.toggle("themeAvecPapier", !!style.papier);
  classes.toggle("thPuce", !!style.puce);
  classes.toggle("thBarre", !!style.barre);
  classes.toggle("thEntete", !!style.entete);
  classes.toggle("themeAvecTitre", !!style.titre);
  classes.toggle("thAccueil", !!style.texteAccueil);
  classes.toggle("thBoutonA", !!style.boutonAccueil);
  classes.toggle("themeAvecCartes", !!(style.carte || style.textureIll));
  classes.toggle("themeAvecCadre", !!style.cadre);
  classes.toggle("themeAquarelle", !!style.aquarelle);
  classes.toggle("thSansFormes", !!style.sansFormes);
  classes.toggle("thDoux", !!style.doux);
  classes.toggle("thSeyes", !!style.seyes); // fond doux et lignes de cahier (thème Glacis, styles/verre.css)
}

/** Pose, une fois, le filtre SVG caché qu'emploient le cadre et les cartes d'aquarelle (turbulence, déplacement, flou). */
function poserLeFiltreAquarelle() {
  if (document.getElementById("filtreAquarelleSvg")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    html`<svg id="filtreAquarelleSvg" width="0" height="0" style="position:absolute" aria-hidden="true">
      <filter id="filtreAquarelle" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/>
        <feGaussianBlur stdDeviation=".7"/>
      </filter></svg>`
  );
}

/** Applique le style du thème (papier, cartes, puces, barre, texture) aux variables et aux classes de la page.
 *  @param {ThemeAOrner} theme */
function poserLeStyle(theme) {
  const style = theme.style || {},
    racineStyle = document.documentElement.style;
  for (const [nom, valeur] of Object.entries(variablesDuStyle(style)))
    if (valeur) racineStyle.setProperty(nom, valeur);
    else racineStyle.removeProperty(nom);
  poserLaTexture(style);
  poserLesClassesDeStyle(style);
  adapterLaBarre(theme);
  if (style.aquarelle || style.cadre) poserLeFiltreAquarelle();
}

/* une zone réécrite (date, icônes « En ce moment » et « Ensuite ») a perdu ses ornements : on les repose */
Crochets.sur("zone:redessinee", () => {
  for (const [hote, calque, dessus] of ornementsGardes)
    if (!calque.isConnected) {
      hote.classList.add("hoteDesOrnements");
      if (dessus) hote.append(calque);
      else hote.prepend(calque);
    }
});

export { ZONES_DES_ORNEMENTS, COULEURS_DU_STYLE, ZONES_MUETTES, poserLesOrnements, poserLeStyle };

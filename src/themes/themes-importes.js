/* Thèmes importés et livrés avec Glacis : collections de thèmes, validation, dessin du décor, ornements, style, et
   rubrique « Thème » des Réglages.
   Couche : fonctions (themes/). Emploie themes-de-base.js (thèmes d'origine, choix et pose du thème : boucle de deux
     modules, voir « Pourquoi ainsi »), et le socle (dont norm : identifiants des thèmes importés).
   Données : Store « themes » (reglages/themes.json : { packs }, rangé en un fichier par collection par
     themes-dossier.js), seul point d'écriture : Themes.enregistrer ; préférences « themeCollection » et « themesMasques » ;
     collections livrées reçues à la construction (CONSTRUCTION.themesIntegres et themesTextures), ni retirables ni
     modifiables, seulement masquables.
   Accroches : écoute « zone:redessinee » (la date et les icônes « En ce moment » et « Ensuite » sont réécrites au fil de
     la journée : les ornements y sont reposés) ; reçoit l'inscription du dossier (Themes.declarerRelecture) ; deux minuteries d'animation (scène de l'Accueil,
     fondu des bandeaux) arrêtées et relancées à chaque pose d'un thème ; Themes.html et Themes.brancher sont appelés par
     accompagnement/reglages.js.
   Pourquoi ainsi : (1) boucle de deux modules avec themes-de-base.js, décrite dans ce module-là ; (2) la couche d'ornements
     d'un thème ne connaît pas les écrans qui réécrivent la date et les icônes : ils annoncent « zone:redessinee »
     (sans observateur de mutations), et elle repose ses ornements. */
import { DOSSIER_NOM } from "../coeur/edition.js";
import { Crochets } from "../coeur/crochets.js";
import { $, el, esc, html } from "../coeur/page.js";
import { maintenant } from "../coeur/temps.js";
import { toast } from "../coeur/messages.js";
import { svg } from "../coeur/icones.js";
import { JournalErreurs } from "../coeur/journal-erreurs.js";
import { CONSTRUCTION } from "../coeur/construction.js";
import { declarerDonnee, Store } from "../coeur/stockage.js";
import { Prefs } from "../coeur/preferences.js";
import { Dialogue } from "../coeur/dialogues.js";
import { Mouv } from "../coeur/animations.js";
import { estCouleurHex, moisDeLaCollection, nomDansLaCollection, themeValide } from "./collection-themes.js";
import { appliquerTheme, FORMES, retenirTheme, THEME_DU_MOIS, themeCourant, THEMES } from "./themes-de-base.js";

declarerDonnee("themes", "reglages/themes.json", { packs: {} });
/** thèmes livrés avec Glacis (20 novembre 2026) : collections écrites par les générateurs de themes/ (dessinés en code),
   reçues à la construction (coeur/construction.js, fabriqué par build/construire.py) ; proposées avec le thème Glacis, ni retirables ni modifiables,
   seulement masquables. L'import de fichiers reste possible à côté. */
const THEMES_INTEGRES = CONSTRUCTION.themesIntegres;
/** textures d'aquarelle des thèmes livrés (themes/textures), écrites une seule fois : « glacis-texture:N » y renvoie */
const THEMES_TEXTURES = CONSTRUCTION.themesTextures;
/* =====================================================================
   THÈMES ENRICHIS : ornements et style
   · ornements : des illustrations posées sur l'en-tête, la date, la barre, les cartes…
     {ill, zone, x, y (en % de la zone, centre de l'image), w (% de la largeur) ou h (% de la hauteur),
      rot (degrés), miroir, dessus (au-dessus du contenu), opacite}
   · style : papier, cartes texturées, puces, couleur de la barre, cadre aquarelle, sans petites formes
   ===================================================================== */
const TH_ZONES = {
  top: "#top",
  date: "#date",
  nowIc: "#nowIc",
  nextIc: "#nextIc",
  side: "#side",
  sep: "#side .separateurBarre",
  now: "#now",
  next: "#carteSuivante",
  frise: "#friseJournee",
  journee: "#vJournee",
  start: "#start",
  bas: "#bottom",
}; // « bas » : ancienne barre du bas (retirée en 5.2.9), gardée pour que les thèmes qui la décorent s'importent encore
const TH_STYLE_COUL = [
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
/* zones qu'un thème peut encore viser mais qui ne montrent plus rien (barre transparente, dock) : averties à l'import */
const TH_ZONES_MUETTES = {
  top: "la barre du haut",
  sep: "l'ancienne colonne de navigation",
  bas: "l'ancienne barre du bas",
};
/* zones dont le contenu est réécrit au fil de la journée : leurs ornements sont reposés aussitôt (Themes.orner) */
const TH_ZONES_REDESSINEES = ["date", "nowIc", "nextIc"];
/** les ornements posés sur les zones réécrites au fil de la journée : [hôte, couche, au-dessus] (refait à chaque pose d'un thème) */
let ornementsGardes = [];
/* la luminosité d'une couleur [rouge, vert, bleu], de 0 (noir) à 1 (blanc) (formule du WCAG) */
function luminosite(triplet) {
  const [x, y, bleu] = triplet.map(canal => {
    canal /= 255;
    return canal <= 0.03928 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x + 0.7152 * y + 0.0722 * bleu;
}
/* le mélange de deux couleurs [r, v, b] : k = 0 donne la première, k = 1 la seconde */
const melangeDeCouleurs = (depart, arrivee, k) => depart.map((canal, i) => canal * (1 - k) + arrivee[i] * k);
/* le contraste entre deux couleurs (de 1 à 21 ; 4,5 au moins pour un texte lisible) */
function contrasteEntre(premiere, seconde) {
  const [h, basse] = [luminosite(premiere), luminosite(seconde)].sort((premier, second) => second - premier);
  return (h + 0.05) / (basse + 0.05);
}
/* le voile derrière la barre : la couleur d'en-tête du thème si elle va dans le bon sens, sinon un bleu nuit (texte
   clair) ou un blanc (texte sombre) */
function teinteDuVoile(texteClair, entete) {
  if (texteClair) return entete && luminosite(entete) < 0.12 ? entete : [20, 28, 42];
  return entete && luminosite(entete) > 0.7 ? entete : [255, 253, 248];
}
/* les illustrations nommées par les thèmes d'une collection (fond, mascotte, scène, bandeau, colonne, texture,
   ornements) */
function illustrationsUtilisees(collection) {
  const utilise = new Set();
  Object.values(collection.themes).forEach(theme => {
    [
      theme.fond,
      theme.mascotte,
      ...(Array.isArray(theme.scene) ? theme.scene : [theme.scene]),
      ...(theme.bandeau || []),
      ...(theme.colonne || []),
      theme.style?.texture,
      ...(theme.ornements || []).map(ornement => ornement.ill),
    ].forEach(nom => nom && utilise.add(nom));
  });
  return utilise;
}
/* la question posée avant de masquer (thème de Glacis) ou de supprimer un thème */
function questionDeSuppression(theme, base, dernier, pack) {
  if (base)
    return `Masquer le thème « ${esc(theme.nom)} » ? Il ne sera plus proposé ; vous pourrez le réafficher plus tard.`;
  if (dernier)
    return (
      `Supprimer le thème « ${esc(theme.nom)} » ? C'est le dernier de la collection « ${esc(pack.nom)} » : ` +
      "la collection sera retirée."
    );
  return `Supprimer le thème « ${esc(theme.nom)} » de la collection « ${esc(pack.nom)} » ?`;
}
/* rubrique Thème des Réglages : bouton qui retire une collection importée */
const RETIRER_LA_COLLECTION =
  '<button class="btn" id="rgSupT" title="Retirer toute cette collection de « Glacis »">Retirer la collection</button>';
/* rubrique Thème : description et auteur d'une collection importée */
function presentationDeLaCollection(pack) {
  if (!pack || !(pack.description || pack.auteur)) return "";
  return `<p class="small">${esc(pack.description)}${pack.auteur ? ` <i>(${esc(pack.auteur)})</i>` : ""}</p>`;
}
/* rubrique Thème : bouton qui réaffiche les thèmes de Glacis masqués */
function reafficherLesThemesHtml(nombreMasques) {
  const lesThemes = nombreMasques > 1 ? `les ${nombreMasques} thèmes` : "le thème";
  return `<button class="btn mini" id="rgReaff">Réafficher ${lesThemes} de Glacis masqué${nombreMasques > 1 ? "s" : ""}</button>`;
}
/* rubrique Thème : où sont rangées les collections (dossier connecté ou non) */
const dossierDesThemesConnecte = () =>
  `${svg("dossier", "iconeSvg iconeDansTexte")}Les collections sont rangées dans le dossier <b>Glacis/themes</b>, ` +
  "un fichier par collection. Vous pouvez y déposer un fichier de thèmes, puis : " +
  '<button class="btn mini" id="boutonRelireDossierThemes">Relire le dossier</button>';
const dossierDesThemesAbsent = () =>
  "Sans dossier connecté, les thèmes restent dans ce navigateur. " +
  `Choisissez le dossier « ${DOSSIER_NOM} » pour les ranger dans Glacis/themes.`;
/** Les collections de thèmes (d'origine, livrées, importées) : définition d'un thème, validation d'un fichier, décor,
 *  ornements, style, choix, suppression et rubrique des Réglages (html, brancher). */
const Themes = {
  /** Enregistre les collections de thèmes (Store « themes », un fichier par collection : themes/themes-dossier.js) : seul
   *  point d'écriture ; la relecture du dossier y passe. @param {object} donneesThemes { packs } */
  enregistrer(donneesThemes) {
    Store.set("themes", donneesThemes);
  },
  /* ----- identifiants des dessins (20 novembre 2026) -----
     Les dessins d'un thème sont collés dans la page : un identifiant comme « date » y prenait la place de l'élément de
     Glacis, et un dessin posé deux fois répétait ses identifiants (sa copie masquée emportait les dégradés des autres).
     Chaque copie posée reçoit donc les siens (« thm12-ciel »), avec ses références url(#…). Les dessins nettoyés
     (nettoyerForme) écrivent toujours  id="…"  précédé d'une espace. */
  _copie: 0,
  /** Donne à chaque copie d'un dessin ses propres identifiants (« thm12-… »), pour que deux copies ne se mélangent
   *  pas. */
  isoler(svg) {
    if (!svg || !svg.includes(' id="')) return svg;
    const prefixe = "thm" + ++this._copie + "-";
    return svg
      .replace(/ id="([A-Za-z0-9_-]{1,40})"/g, (trouve, i) => ` id="${prefixe}${i}"`)
      .replace(/url\(#([A-Za-z0-9_-]{1,40})\)/g, (trouve, i) => `url(#${prefixe}${i})`);
  },
  /** Le module du dossier des thèmes s'inscrit ici : « Relire le dossier » (rubrique Thème des Réglages) le rappelle sans que
   *  Themes ait besoin de le connaître (themes-dossier.js emploie Themes, pas l'inverse).
   *  @param {() => Promise<void>} relire relit le dossier des thèmes et réapplique le thème */
  declarerRelecture(relire) {
    this._relireDossier = relire;
  },
  /* collections importées (fichiers, dossier Glacis/themes) */
  importes() {
    return Store.get("themes").packs || {};
  },
  /* collections livrées avec Glacis, validées une fois comme un import */
  _integres: null,
  /** Les collections livrées avec Glacis : validées une seule fois, puis gardées en mémoire. */
  integres() {
    if (!this._integres) {
      this._integres = {};
      for (const collectionBrute of THEMES_INTEGRES) {
        try {
          const source = THEMES_TEXTURES.length
            ? JSON.parse(
                JSON.stringify(collectionBrute).replace(
                  /glacis-texture:(\d+)/g,
                  (trouve, i) => THEMES_TEXTURES[+i] || ""
                )
              )
            : collectionBrute;
          const pack = this.valider(source);
          pack.id = "glacis-" + pack.id;
          pack.integre = true;
          this._integres[pack.id] = pack;
        } catch (e) {
          JournalErreurs.rattrapee(e, "thème livré avec Glacis");
        }
      }
    }
    return this._integres;
  },
  integre(id) {
    const k = String(id || "").indexOf("/");
    return k > 0 && !!this.integres()[String(id).slice(0, k)];
  },
  /* toutes les collections : les thèmes livrés avec Glacis passent avant un import du même nom */
  packs() {
    return { ...this.importes(), ...this.integres() };
  },
  collection() {
    const choisie = Prefs.lire().themeCollection;
    return choisie && this.importes()[choisie] ? choisie : "base";
  },
  /* définition complète d'un thème (id d'origine, ou « collection/thème ») avec le dessin de sa forme */
  /* le thème, avec les illustrations de ses ornements et de sa texture */
  def(id) {
    const definition = this.lireDef(id);
    if (!definition || THEMES[id]) return definition;
    const pack = this.packs()[String(id).slice(0, String(id).indexOf("/"))],
      ill = n => pack?.illustrations?.[n] || null;
    if (definition.ornements)
      definition.ornements = definition.ornements
        .map(ornement => ({ ...ornement, ill: ill(ornement.ill) }))
        .filter(ornement => ornement.ill);
    if (definition.style?.texture)
      definition.style = { ...definition.style, textureIll: ill(definition.style.texture) };
    return definition;
  },
  /** Lit la définition d'un thème (de base ou « collection/thème ») avec les illustrations qu'il utilise. */
  lireDef(id) {
    if (THEMES[id]) return { ...THEMES[id], svg: FORMES[THEMES[id].forme] || FORMES.point };
    const k = String(id || "").indexOf("/");
    if (k < 0) return null;
    const pack = this.packs()[id.slice(0, k)],
      theme = pack?.themes?.[id.slice(k + 1)];
    if (!theme) return null;
    const forme = nomForme => pack.formes?.[nomForme] || FORMES[nomForme] || FORMES.point,
      svgs = (theme.formes?.length ? theme.formes : [theme.forme]).map(forme);
    const ill = n => (n && pack.illustrations?.[n] ? pack.illustrations[n] : null);
    const liste = valeurs => (Array.isArray(valeurs) ? valeurs : [valeurs]).map(ill).filter(Boolean),
      scenes = liste(theme.scene);
    return {
      ...theme,
      svg: svgs[0],
      svgs,
      fond: ill(theme.fond),
      scene: scenes[0] || null,
      scenes,
      mascotte: ill(theme.mascotte),
      bandeaux: liste(theme.bandeau),
      colonnes: liste(theme.colonne),
    };
  },
  /* décor des thèmes enrichis : fond plein écran, grande illustration de l'accueil, mascotte de la carte « En ce moment » */
  /* fond, illustrations et mascotte (decorFond), puis ornements et style */
  decor(theme) {
    this.decorFond(theme);
    this.orner(theme);
    this.styler(theme);
  },
  /** Pose le fond, la scène de l'accueil, la mascotte, le bandeau et la colonne du thème. */
  decorFond(theme) {
    /** Pose (ou retire) une illustration dans un élément de la page ; l'aquarelle est recouverte de son image
     *  cuite. */
    const pose = (id, parent, ill, cls, ratio) => {
      if (!parent) return;
      let boite = document.getElementById(id);
      if (!ill) {
        boite?.remove();
        return;
      }
      if (!boite) {
        boite = el("div", { id, class: cls });
        parent.prepend(boite);
      }
      boite.style.opacity = cls === "thFond" ? (theme.fondOpacite ?? 1) : "";
      /* dessin à l'aquarelle : posé d'abord à plat (sans filtre), puis recouvert de son image cuite une fois pour toutes ;
         en mode léger, l'image cuite reste masquée (ornements.css) */
      const cuit = ill.cuire && cls === "thFond";
      boite.innerHTML = `<svg viewBox="${ill.viewBox}" preserveAspectRatio="${ratio}">${this.isoler(cuit ? this.aPlat(ill.svg) : ill.svg)}</svg>`;
      boite._ill = ill;
      if (cuit)
        this.cuire(ill).then(adresse => {
          if (adresse && boite.isConnected && boite._ill === ill && !boite.querySelector(".thCuit"))
            boite.insertAdjacentHTML("beforeend", html`<img class="thCuit" alt="" src="${adresse}">`);
        });
    };
    this.diaporama(theme);
    pose("startFond", $("#start"), theme.fond, "thFond", "xMidYMid slice");
    pose("themeFond", document.body, theme.fond, "thFond", "xMidYMid slice");
    pose("nowMasc", $("#now"), theme.mascotte, "thMasc", "xMaxYMax meet");
    /* photos (ou dessins) dans le bandeau du haut et la barre de droite, en fondu enchaîné s'il y en a plusieurs */
    this.fente("thBandeau", $("#top .spacer"), theme.bandeaux || [], (theme.sceneDuree || 8) * 1000 + 1500);
    this.fente("thColonne", $("#side .separateurBarre"), theme.colonnes || [], (theme.sceneDuree || 8) * 1000 + 3000);
    $("#decoSide")?.classList.toggle("hidden", !!theme.colonnes?.length);
    $("#decoTop")?.classList.toggle("hidden", !!theme.bandeaux?.length);
  },
  /* ----- aquarelle (docs/THEMES.md § 2 bis) : un dessin qui porte « cuire » est calculé UNE fois en image (filtres de
     turbulence, flou, grain : trop lents pour être recalculés à chaque affichage d'un vieux PC), à la taille de l'écran,
     puis affiché comme une simple image ; aPlat : le même dessin sans ses filtres (mode léger, attente de la cuisson) :
     un rectangle filtré n'est qu'un effet (grain du papier) et une tache très floue (ciel mouillé) n'a pas de forme
     montrable : ils disparaissent ; les autres formes restent, sans filtre. */
  aPlat(svg) {
    const doc = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`,
        "image/svg+xml"
      ),
      racine = doc.documentElement;
    if (doc.querySelector("parsererror")) return "";
    const flous = new Set(
      [...racine.querySelectorAll("filter")]
        .filter(filtre =>
          [...filtre.querySelectorAll("feGaussianBlur")].some(
            flou => parseFloat(flou.getAttribute("stdDeviation")) >= 8
          )
        )
        .map(filtre => filtre.id)
    );
    for (const e of [...racine.querySelectorAll("[filter]")]) {
      const id = (e.getAttribute("filter").match(/^url\(#([A-Za-z0-9_-]+)\)$/) || [])[1];
      if (e.localName === "rect" || flous.has(id)) e.remove();
      else e.removeAttribute("filter");
    }
    const x = new XMLSerializer();
    return [...racine.childNodes].map(noeud => x.serializeToString(noeud).replace(/ xmlns="[^"]*"/, "")).join("");
  },
  _cuits: new Map(),
  /** « Cuit » un dessin : le transforme une fois en image à la taille de l'écran (les filtres sont trop lents à
   *  recalculer). */
  cuire(ill) {
    // un dessin n'est cuit qu'une fois : la promesse du résultat est gardée sous son SVG
    let promesse = this._cuits.get(ill.svg);
    if (!promesse) {
      promesse = (async () => {
        // la taille du dessin vient de son viewBox ; sans largeur ni hauteur valides, pas de cuisson
        const [, , w, h] = String(ill.viewBox)
          .trim()
          .split(/[\s,]+/)
          .map(Number);
        if (!(w > 0 && h > 0)) return null;
        // l'image est faite à la taille de l'écran (densité 2 au plus), entre 960 et 2560 px de large
        const dpr = Math.min(2, window.devicePixelRatio || 1),
          largeurEcran = screen.width || 1920,
          hauteurEcran = screen.height || 1080;
        const largeur = Math.round(Math.min(2560, Math.max(960, Math.max(largeurEcran, (hauteurEcran * w) / h) * dpr))),
          hauteur = Math.round((largeur * h) / w),
          debut = performance.now();
        // le SVG passe par une adresse temporaire pour être décodé comme une image
        const adresseSvg = URL.createObjectURL(
          new Blob(
            [
              `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ill.viewBox}" width="${largeur}" height="${hauteur}">${ill.svg}</svg>`,
            ],
            { type: "image/svg+xml" }
          )
        );
        try {
          const imageSvg = new Image();
          imageSvg.src = adresseSvg;
          await imageSvg.decode();
          // l'image est posée sur un canvas puis convertie en WebP
          const toile = document.createElement("canvas");
          toile.width = largeur;
          toile.height = hauteur;
          toile.getContext("2d").drawImage(imageSvg, 0, 0, largeur, hauteur);
          const image = await new Promise(resoudre => toile.toBlob(resoudre, "image/webp", 0.9));
          this.dureeCuisson = Math.round(performance.now() - debut);
          return image ? URL.createObjectURL(image) : null;
        } finally {
          URL.revokeObjectURL(adresseSvg);
        }
        // un échec est rattrapé et noté au journal ; le résultat est alors null
      })().catch(e => {
        JournalErreurs.rattrapee(e, "aquarelle du thème");
        return null;
      });
      this._cuits.set(ill.svg, promesse);
    }
    return promesse;
  },
  /* grande illustration de l'accueil ; plusieurs = diaporama en fondu enchaîné */
  diaporama(theme) {
    const accueil = $("#start");
    if (!accueil) return;
    clearInterval(this._diapo);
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
    boite.className = "thScene" + (droite ? " droite" : "");
    boite.innerHTML = scenes
      .map(
        (scene, i) =>
          `<div class="diapositiveTheme${i ? "" : " on"}"><svg viewBox="${scene.viewBox}" preserveAspectRatio="${droite ? "xMidYMid slice" : "xMidYMax meet"}">${this.isoler(scene.svg)}</svg></div>`
      )
      .join("");
    if (scenes.length > 1) {
      let k = 0;
      this._diapo = setInterval(
        () => {
          if (!boite.isConnected) {
            clearInterval(this._diapo);
            return;
          }
          if (Mouv.reduit()) return; // mouvement réduit, mode léger : la première scène reste
          if (!accueil.offsetParent && getComputedStyle(accueil).display === "none") return;
          const diapos = boite.querySelectorAll(".diapositiveTheme");
          diapos[k].classList.remove("on");
          k = (k + 1) % diapos.length;
          diapos[k].classList.add("on");
        },
        (theme.sceneDuree || 8) * 1000
      );
    }
  },
  minuts: {},
  /** Remplit une zone de la page (bandeau ou colonne) avec des images, en fondu enchaîné s'il y en a plusieurs. */
  fente(id, parent, images, duree) {
    if (!parent) return;
    clearInterval(this.minuts[id]);
    let boite = document.getElementById(id);
    if (!images.length) {
      boite?.remove();
      return;
    }
    if (!boite) {
      boite = el("div", { id, class: "thFente " + id });
      parent.prepend(boite);
    }
    boite.innerHTML = images
      .map(
        (image, i) =>
          `<div class="diapositiveTheme${i ? "" : " on"}"><svg viewBox="${image.viewBox}" preserveAspectRatio="xMidYMid meet">${this.isoler(image.svg)}</svg></div>`
      )
      .join("");
    if (images.length > 1) {
      let k = 0;
      this.minuts[id] = setInterval(() => {
        if (!boite.isConnected) {
          clearInterval(this.minuts[id]);
          return;
        }
        if (Mouv.reduit()) return;
        const diapos = boite.querySelectorAll(".diapositiveTheme");
        diapos[k].classList.remove("on");
        k = (k + 1) % diapos.length;
        diapos[k].classList.add("on");
      }, duree);
    }
  },
  /** Les thèmes d'une collection, sous forme de paires [identifiant, thème]. */
  listeCollection(colonne = this.collection()) {
    if (colonne === "base")
      return [
        ...Object.entries(THEMES),
        ...Object.values(this.integres()).flatMap(pack =>
          Object.entries(pack.themes).map(([tid, theme]) => [pack.id + "/" + tid, theme])
        ),
      ];
    return Object.entries(this.packs()[colonne]?.themes || {}).map(([tid, theme]) => [colonne + "/" + tid, theme]);
  },
  /** Le thème choisi pour chacun des 12 mois de l'année dans une collection. */
  mois(colonne = this.collection()) {
    if (colonne === "base") return THEME_DU_MOIS;
    const pack = this.packs()[colonne],
      liste = this.liste(colonne);
    return Array.from({ length: 12 }, (_, numeroMois) => {
      const idTheme = pack?.mois?.[numeroMois];
      if (idTheme && pack.themes[idTheme]) return colonne + "/" + idTheme;
      return liste.length ? liste[numeroMois % liste.length][0] : "glacis";
    });
  },
  duMois(colonne = this.collection()) {
    return this.mois(colonne)[maintenant().getMonth()];
  },
  /* ----- import ----- */
  ATTR: new Set([
    "d",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "x",
    "y",
    "width",
    "height",
    "points",
    "x1",
    "x2",
    "y1",
    "y2",
    "transform",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "opacity",
    "fill-opacity",
    "stroke-opacity",
    "fill-rule",
    "stroke-dasharray",
  ]),
  BALISES: new Set([
    "g",
    "path",
    "circle",
    "ellipse",
    "rect",
    "polygon",
    "polyline",
    "line",
    "defs",
    "linearGradient",
    "radialGradient",
    "stop",
    "filter",
    "feGaussianBlur",
    "clipPath",
    "mask",
    "image",
  ]),
  ATTR2: new Set([
    "id",
    "offset",
    "stop-color",
    "stop-opacity",
    "gradientUnits",
    "gradientTransform",
    "fx",
    "fy",
    "stdDeviation",
    "filter",
    "clip-path",
    "in",
    "mask",
    "maskUnits",
    "maskContentUnits",
    "href",
    "preserveAspectRatio",
  ]),
  CONTENANTS: new Set(["g", "defs", "linearGradient", "radialGradient", "filter", "clipPath", "mask"]),
  /* dessin « à cuire » (aquarelle, docs/THEMES.md § 2 bis) : filtres complets, calculés une seule fois (cuire) */
  BALISES_CUITES: new Set([
    "feImage",
    "feTurbulence",
    "feDisplacementMap",
    "feMorphology",
    "feComposite",
    "feBlend",
    "feColorMatrix",
    "feComponentTransfer",
    "feFuncA",
    "feFuncR",
    "feFuncG",
    "feFuncB",
    "feFlood",
    "feOffset",
    "feMerge",
    "feMergeNode",
  ]),
  ATTR_CUITES: new Set([
    "type",
    "baseFrequency",
    "numOctaves",
    "seed",
    "stitchTiles",
    "scale",
    "xChannelSelector",
    "yChannelSelector",
    "operator",
    "radius",
    "in2",
    "mode",
    "values",
    "result",
    "k1",
    "k2",
    "k3",
    "k4",
    "slope",
    "intercept",
    "amplitude",
    "exponent",
    "tableValues",
    "filterUnits",
    "primitiveUnits",
    "color-interpolation-filters",
    "flood-color",
    "flood-opacity",
    "dx",
    "dy",
  ]),
  /** Nettoie un dessin SVG importé : ne garde que les balises et les attributs sûrs. */
  nettoyerForme(dessin, cuit = false) {
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${dessin}</svg>`,
      "image/svg+xml"
    );
    if (doc.querySelector("parsererror")) throw new Error("dessin illisible");
    /* couleurs, ou référence à un dégradé, un filtre ou un masque du même dessin : url(#nom) */
    const ref = valeur => /^url\(#[A-Za-z0-9_-]{1,40}\)$/.test(valeur.trim());
    const couleurPermise = valeur =>
      ref(valeur) || /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%]+\)|none|currentColor|white|black)$/i.test(valeur.trim());
    const balise = nomBalise => this.BALISES.has(nomBalise) || (cuit && this.BALISES_CUITES.has(nomBalise));
    const contenant = nomBalise =>
      this.CONTENANTS.has(nomBalise) || (cuit && (nomBalise === "feComponentTransfer" || nomBalise === "feMerge"));
    /** Dit si un attribut du dessin est autorisé (couleurs et références contrôlées, rien qui exécute du code). */
    const attributAutorise = attribut => {
      if (
        !this.ATTR.has(attribut.name) &&
        !this.ATTR2.has(attribut.name) &&
        !(cuit && this.ATTR_CUITES.has(attribut.name))
      )
        return false;
      if (/javascript|expression|[<>]/i.test(attribut.value)) return false;
      if (["fill", "stroke", "stop-color"].includes(attribut.name)) return couleurPermise(attribut.value);
      if (["filter", "clip-path", "mask"].includes(attribut.name)) return ref(attribut.value);
      if (attribut.name === "href") return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(attribut.value);
      if (attribut.name === "id") return /^[A-Za-z0-9_-]{1,40}$/.test(attribut.value);
      return !/url\(/i.test(attribut.value);
    };
    /** Recopie les éléments d'un dessin en ne gardant que ce qui est autorisé. */
    const net = n => {
      let code = "";
      for (const enfant of n.children) {
        if (!balise(enfant.localName)) continue;
        const attributs = [...enfant.attributes]
          .filter(attributAutorise)
          .map(attribut => `${attribut.name}="${attribut.value.replace(/[<>"&]/g, "")}"`)
          .join(" ");
        code += `<${enfant.localName} ${attributs}>${contenant(enfant.localName) ? net(enfant) : ""}</${enfant.localName}>`;
      }
      return code;
    };
    const propre = net(doc.documentElement);
    if (!propre) throw new Error("dessin vide");
    return propre;
  },
  /* la collection (validerCollection), puis les ornements et le style de chaque thème */
  valider(brut) {
    const validee = this.validerCollection(brut),
      slug = nomDansLaCollection,
      hex = estCouleurHex;
    const numero = (valeur, minimum, maximum, theme) =>
      typeof valeur === "number" && isFinite(valeur) ? Math.max(minimum, Math.min(maximum, valeur)) : theme;
    for (const [k, theme] of Object.entries(brut.themes || {})) {
      const cible = validee.themes[slug(k)];
      if (!cible) continue;
      if (Array.isArray(theme.ornements)) {
        cible.ornements = theme.ornements.slice(0, 60).map(ornement => {
          const ill = slug(ornement?.ill || "");
          if (!validee.illustrations[ill])
            throw new Error(`le thème « ${k} » utilise une illustration inconnue : ${ornement?.ill}`);
          if (!TH_ZONES[ornement.zone])
            throw new Error(`le thème « ${k} » utilise une zone inconnue : ${ornement.zone}`);
          return {
            ill,
            zone: ornement.zone,
            x: numero(ornement.x, -50, 150, 50),
            y: numero(ornement.y, -50, 150, 50),
            ...(typeof ornement.h === "number"
              ? { h: numero(ornement.h, 1, 300, 50) }
              : { w: numero(ornement.w, 1, 300, 20) }),
            rot: numero(ornement.rot, -360, 360, 0),
            ...(ornement.miroir ? { miroir: true } : {}),
            ...(ornement.dessus ? { dessus: true } : {}),
            opacite: numero(ornement.opacite, 0, 1, 1),
          };
        });
      }
      if (theme.style && typeof theme.style === "object") {
        const styleNet = {};
        for (const cle of TH_STYLE_COUL) if (hex(theme.style[cle])) styleNet[cle] = theme.style[cle];
        if (theme.style.texture) {
          const ill = slug(theme.style.texture);
          if (!validee.illustrations[ill])
            throw new Error(`le thème « ${k} » utilise une texture inconnue : ${theme.style.texture}`);
          styleNet.texture = ill;
          styleNet.textureTaille = numero(theme.style.textureTaille, 4, 60, 22);
        }
        for (const option of ["aquarelle", "sansFormes", "doux", "seyes"])
          if (theme.style[option] === true) styleNet[option] = true; // doux, seyes : le fond du thème Glacis
        cible.style = styleNet;
      }
    }
    return validee;
  },
  /** Vérifie le fichier de collection : format, formes, illustrations, thèmes et mois ; lève une erreur claire
   *  sinon. */
  validerCollection(brut) {
    if (!brut || typeof brut !== "object" || brut.format !== "ma-classe-themes")
      throw new Error("ce n'est pas un fichier de thèmes « Glacis »");
    const nom = String(brut.nom || "Thèmes importés").slice(0, 40),
      formes = {},
      themes = {};
    for (const [k, dessin] of Object.entries(brut.formes || {}))
      formes[nomDansLaCollection(k)] = this.nettoyerForme(String(dessin));
    const illustrations = this.illustrationsValides(brut.illustrations);
    for (const [k, theme] of Object.entries(brut.themes || {}))
      themes[nomDansLaCollection(k)] = themeValide(theme, k, formes, illustrations);
    if (!Object.keys(themes).length) throw new Error("aucun thème dans le fichier");
    return {
      id: nomDansLaCollection(nom),
      nom,
      auteur: String(brut.auteur || "").slice(0, 60),
      description: String(brut.description || "").slice(0, 300),
      version: brut.version || 1,
      formes,
      illustrations,
      themes,
      mois: moisDeLaCollection(brut.mois, themes),
    };
  },
  /** Les illustrations d'une collection (thèmes enrichis) : {viewBox, svg}, dessins nettoyés ; refuse une viewBox
   *  invalide. */
  illustrationsValides(illustrationsBrutes) {
    const illustrations = {};
    for (const [k, x] of Object.entries(illustrationsBrutes || {})) {
      if (!x || !/^-?[\d.]+( -?[\d.]+){3}$/.test(String(x.viewBox || "").trim()))
        throw new Error(`l'illustration « ${k} » n'a pas de viewBox valide`);
      illustrations[nomDansLaCollection(k)] = {
        viewBox: String(x.viewBox).trim(),
        svg: this.nettoyerForme(String(x.svg || ""), x.cuire === true),
        ...(x.cuire === true ? { cuire: true } : {}),
      };
    }
    return illustrations;
  },
  /* import d'un ou plusieurs fichiers de thèmes ; chaque fichier garde son nom dans le dossier themes */
  async importer(fichiers) {
    let n = 0,
      der = null;
    for (const fichier of fichiers) {
      try {
        const pack = this.valider(JSON.parse(await fichier.text()));
        pack._fichier = /\.json$/i.test(fichier.name)
          ? fichier.name.replace(/[\\/:*?"<>|]/g, "")
          : fichier.name + ".json";
        if (this.integres()[pack.id]) pack.id += "-perso"; // ne pas masquer une collection livrée avec Glacis
        const muettes = this.zonesMuettes(pack);
        if (muettes.length)
          toast(
            `« ${esc(pack.nom)} » : des décors visent ${muettes.join(", ")}, qui ne s'affiche${muettes.length > 1 ? "nt" : ""} plus dans Glacis ; ils resteront invisibles.`,
            "warn",
            9000
          );
        const donneesThemes = structuredClone(Store.get("themes"));
        donneesThemes.packs ||= {};
        donneesThemes.packs[pack.id] = pack;
        Store.set("themes", donneesThemes);
        n++;
        der = pack;
      } catch (e) {
        toast(`« ${esc(fichier.name)} » : ${esc(e.message)}`, "warn");
      }
    }
    if (!der) return false;
    Prefs.ecrire({ themeCollection: der.id });
    appliquerTheme();
    const nombreDeThemes = Object.keys(der.themes).length,
      themesDeLaCollection = nombreDeThemes + " thème" + (nombreDeThemes > 1 ? "s" : "");
    const importees =
      n > 1
        ? `${n} collections de thèmes importées`
        : `Collection « ${esc(der.nom)} » importée : ${themesDeLaCollection}`;
    const rangees = " et rangée" + (n > 1 ? "s" : "") + " dans Glacis/themes.";
    toast(importees + (Store.dir ? rangees : "."));
    /* le premier thème de la collection importée est choisi */
    const colonne = Prefs.lire().themeCollection,
      pack = this.packs()[colonne];
    if (pack) {
      const premierTheme = Object.keys(pack.themes)[0];
      if (premierTheme) this.choisir(colonne + "/" + premierTheme);
    }
    return true;
  },
  /* zones visées par une collection qui ne montrent plus rien (barre transparente, dock) */
  zonesMuettes(pack) {
    const zones = new Set();
    for (const theme of Object.values(pack.themes || {})) {
      for (const ornement of theme.ornements || [])
        if (TH_ZONES_MUETTES[ornement.zone]) zones.add(TH_ZONES_MUETTES[ornement.zone]);
      if (theme.bandeau?.length) zones.add(TH_ZONES_MUETTES.top);
      if (theme.colonne?.length) zones.add(TH_ZONES_MUETTES.sep);
    }
    return [...zones];
  },
  /** Retire une collection entière et revient au thème de base si c'était la collection choisie. */
  retirer(id) {
    const donneesThemes = structuredClone(Store.get("themes"));
    const nom = donneesThemes.packs?.[id]?.nom;
    delete donneesThemes.packs[id];
    Store.set("themes", donneesThemes);
    const prefs = Prefs.lire();
    if (String(prefs.theme || "").startsWith(id + "/")) retenirTheme("glacis", false);
    Prefs.ecrire({ themeCollection: prefs.themeCollection === id ? "base" : prefs.themeCollection });
    appliquerTheme();
    toast(`Collection « ${esc(nom || id)} » retirée.`);
  },
  /* ----- section des Réglages ----- */
  mini(id) {
    const theme = this.def(id);
    return theme
      ? `<svg viewBox="0 0 24 24" style="fill:${esc(theme.motif)};stroke:${esc(theme.motif)}">${this.isoler(theme.svg)}</svg>`
      : "";
  },
  /* ----- ornements et style (illustrations posées sur l'en-tête, la date, la barre… ; papier, cartes, puces, barre, cadre) ----- */
  orner(theme) {
    const garde = [];
    document.querySelectorAll(".thOrn").forEach(element => element.remove());
    document.querySelectorAll(".thOrnHote").forEach(element => element.classList.remove("thOrnHote"));
    const parZone = {};
    for (const ornement of theme.ornements || [])
      (parZone[ornement.zone + (ornement.dessus ? "+" : "")] ||= []).push(ornement);
    for (const [zone, ornements] of Object.entries(parZone)) {
      const hote = document.querySelector(TH_ZONES[zone.replace("+", "")]);
      if (!hote) continue;
      hote.classList.add("thOrnHote");
      const calque = el("div", { class: "thOrn" + (zone.endsWith("+") ? " dessus" : ""), "aria-hidden": "true" });
      calque.innerHTML = ornements
        .map(ornement => {
          const [, , largeurVue, hauteurVue] = ornement.ill.viewBox.split(/\s+/).map(Number);
          const taille =
            ornement.h != null
              ? `height:${ornement.h}%;aspect-ratio:${largeurVue}/${hauteurVue}`
              : `width:${ornement.w}%;aspect-ratio:${largeurVue}/${hauteurVue}`;
          const pose = `translate(-50%,-50%) rotate(${ornement.rot}deg)${ornement.miroir ? " scaleX(-1)" : ""}`;
          const place = `left:${ornement.x}%;top:${ornement.y}%;${taille};opacity:${ornement.opacite}`;
          return (
            `<div class="ornementTheme" style="${place};transform:${pose}">` +
            `<svg viewBox="${ornement.ill.viewBox}" preserveAspectRatio="xMidYMid meet">${this.isoler(ornement.ill.svg)}</svg></div>`
          );
        })
        .join("");
      zone.endsWith("+") ? hote.append(calque) : hote.prepend(calque);
      if (TH_ZONES_REDESSINEES.includes(zone.replace("+", ""))) garde.push([hote, calque, zone.endsWith("+")]);
    }
    /* la date et les icônes « En ce moment » et « Ensuite » sont réécrites au fil de la journée : on repose leurs ornements (« zone:redessinee ») */
    ornementsGardes = garde;
  },
  /** Applique le style du thème (papier, cartes, puces, barre, texture) aux variables de la page. */
  styler(theme) {
    const style = theme.style || {},
      racineStyle = document.documentElement.style,
      corps = document.body;
    const variables = {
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
    for (const [k, x] of Object.entries(variables)) x ? racineStyle.setProperty(k, x) : racineStyle.removeProperty(k);
    if (style.textureIll) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${style.textureIll.viewBox}" preserveAspectRatio="none">${style.textureIll.svg}</svg>`;
      racineStyle.setProperty("--thTex", `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`);
      racineStyle.setProperty("--thTexT", style.textureTaille + "rem");
    } else {
      racineStyle.removeProperty("--thTex");
      racineStyle.removeProperty("--thTexT");
    }
    corps.classList.toggle("thStyle", Object.keys(style).length > 0);
    corps.classList.toggle("thPapier", !!style.papier);
    corps.classList.toggle("thPuce", !!style.puce);
    corps.classList.toggle("thBarre", !!style.barre);
    corps.classList.toggle("thEntete", !!style.entete);
    corps.classList.toggle("thTitre", !!style.titre);
    corps.classList.toggle("thAccueil", !!style.texteAccueil);
    corps.classList.toggle("thBoutonA", !!style.boutonAccueil);
    corps.classList.toggle("thCarteS", !!(style.carte || style.textureIll));
    corps.classList.toggle("thCadre", !!style.cadre);
    corps.classList.toggle("thAqua", !!style.aquarelle);
    corps.classList.toggle("thSansFormes", !!style.sansFormes);
    corps.classList.toggle("thDoux", !!style.doux);
    corps.classList.toggle("thSeyes", !!style.seyes); // fond doux et lignes de cahier (thème Glacis, styles/verre.css)
    this.tonBarre(theme);
    if ((style.aquarelle || style.cadre) && !document.getElementById("thAquaSvg"))
      document.body.insertAdjacentHTML(
        "beforeend",
        `<svg id="thAquaSvg" width="0" height="0" style="position:absolute" aria-hidden="true">` +
          `<filter id="thAquaF" x="-10%" y="-10%" width="120%" height="120%">` +
          `<feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="7" result="n"/>` +
          `<feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/>` +
          `<feGaussianBlur stdDeviation=".7"/></filter></svg>`
      );
  },

  /** Les teintes du fond sous la barre du haut : le fond, et ses dégradés vers le motif et vers l'accent, teintés
   *  par la couleur d'en-tête du thème s'il en a une. */
  fondsSousLaBarre(theme, entete) {
    const fondBase = this.couleurEnRvb(theme.bg) || [238, 244, 251],
      motif = this.couleurEnRvb(theme.motif) || fondBase,
      accent = this.couleurEnRvb(theme.accent) || fondBase;
    const fonds = [fondBase, melangeDeCouleurs(fondBase, motif, 0.88), melangeDeCouleurs(fondBase, accent, 0.52)];
    return entete ? fonds.map(fond => melangeDeCouleurs(fond, entete, 0.14)) : fonds;
  },
  /** Lit une couleur CSS et la rend sous forme [rouge, vert, bleu] (rien si elle est invalide) : le navigateur la
   *  traduit sur un élément caché. */
  couleurEnRvb(texte) {
    if (!texte) return null;
    const e = (this._sonde ||= el("span", { style: "display:none" }));
    if (!e.isConnected) document.body.append(e);
    e.style.color = "";
    e.style.color = texte;
    if (!e.style.color) return null;
    const composantes = getComputedStyle(e).color.match(/[\d.]+/g);
    return composantes ? composantes.slice(0, 3).map(Number) : null;
  },
  /* ----- barre de menus transparente : son texte doit rester lisible sur le fond d'écran de N'IMPORTE quel thème -----
     (audit d'ergonomie, lot B : les thèmes d'origine sont clairs, mais un thème importé peut être sombre : nuit étoilée…)
     · texte clair (body.bmClair) si le thème le demande (style.texteEntete clair) ou si son fond est sombre ;
     · voile derrière la barre (body.bmVoile, --bm-voile) si le texte n'atteint pas 4,5 : 1 sur l'une des teintes du fond
       (dégradés de styles/verre.css : --bg, --motif en haut à gauche, --accent en haut à droite) ou si le thème a une
       image de fond, dont on ne connaît pas les couleurs. Les thèmes d'origine n'ont ni l'un ni l'autre. */
  tonBarre(theme) {
    const style = theme.style || {},
      corps = document.body,
      racineStyle = document.documentElement.style;
    const ent = this.couleurEnRvb(style.entete),
      texteE = this.couleurEnRvb(style.texteEntete);
    const fonds = this.fondsSousLaBarre(theme, ent);
    const SOMBRE = [32, 43, 55],
      CLAIR = [255, 255, 255],
      pire = teinte => Math.min(...fonds.map(fond => contrasteEntre(teinte, fond)));
    const clair = texteE ? luminosite(texteE) > 0.5 : pire(CLAIR) > pire(SOMBRE);
    const voile = !!theme.fond || pire(clair ? CLAIR : SOMBRE) < 4.5;
    corps.classList.toggle("bmClair", clair);
    corps.classList.toggle("bmVoile", voile);
    if (!voile) return racineStyle.removeProperty("--bm-voile");
    const base = teinteDuVoile(clair, ent);
    racineStyle.setProperty("--bm-voile", `rgba(${base.map(Math.round).join(",")},${clair ? 0.72 : 0.6})`);
  },

  /* ----- on choisit un thème, il reste ; un thème importé peut être supprimé, un thème d'origine masqué ----- */
  masques() {
    return Prefs.lire().themesMasques || [];
  },
  masque(id) {
    return (!!THEMES[id] || this.integre(id)) && this.masques().includes(id);
  },
  premier() {
    return Object.keys(THEMES).find(id => !this.masque(id)) || "glacis";
  },
  liste(colonne = this.collection()) {
    const themes = this.listeCollection(colonne);
    return colonne === "base" ? themes.filter(([id]) => !this.masque(id)) : themes;
  },
  choisir(id) {
    retenirTheme(id);
    appliquerTheme();
  },
  /** Retire un thème importé de sa collection, avec les illustrations qui ne servent plus à aucun autre thème. */
  retirerDeLaCollection(colonne, tid) {
    const donneesThemes = structuredClone(Store.get("themes")),
      x = donneesThemes.packs[colonne];
    delete x.themes[tid];
    if (x.mois) x.mois = x.mois.map(mois => (mois === tid ? null : mois));
    const utilise = illustrationsUtilisees(x);
    Object.keys(x.illustrations || {}).forEach(cle => {
      if (!utilise.has(cle)) delete x.illustrations[cle];
    });
    Store.set("themes", donneesThemes);
  },
  /** Masque un thème de base ou supprime un thème importé, après confirmation. */
  async supprimer(id) {
    const theme = this.def(id);
    if (!theme) return;
    const base = !!THEMES[id] || this.integre(id),
      k = id.indexOf("/"),
      colonne = base ? "base" : id.slice(0, k),
      pack = base ? null : this.packs()[colonne];
    const dernier = pack && Object.keys(pack.themes).length === 1;
    if (THEMES[id] && Object.keys(THEMES).filter(cle => !this.masque(cle)).length <= 1)
      return toast("Gardez au moins le thème Glacis.", "warn");
    const message = questionDeSuppression(theme, base, dernier, pack);
    if (!(await Dialogue.confirmer(message, { ok: base ? "Masquer" : "Supprimer", danger: true }))) return;
    const actif = themeCourant() === id;
    if (base) {
      Prefs.ecrire({ themesMasques: [...new Set([...this.masques(), id])] });
    } else if (dernier) {
      this.retirer(colonne);
      return;
    } else this.retirerDeLaCollection(colonne, id.slice(k + 1));
    this.remplacerSiActif(actif, colonne);
    toast(base ? `Thème « ${esc(theme.nom)} » masqué.` : `Thème « ${esc(theme.nom)} » supprimé.`);
  },
  /** Après le retrait d'un thème : s'il était affiché, le premier thème qui reste dans sa collection le remplace. */
  remplacerSiActif(actif, colonne) {
    if (!actif) return appliquerTheme();
    const reste = this.liste(colonne);
    this.choisir(reste[0]?.[0] || this.premier());
  },
  /** Le HTML de la rubrique Thème des Réglages : collection, thèmes à choisir, dossier. */
  html(reglages) {
    const colonne = this.collection(),
      packs = this.importes(),
      pack = packs[colonne],
      cour = themeCourant(),
      nombreMasques = this.masques().length;
    const options = Object.values(packs)
      .map(
        valeur =>
          `<option value="${esc(valeur.id)}"${valeur.id === colonne ? " selected" : ""}>${esc(valeur.nom)}</option>`
      )
      .join("");
    const cartes = this.liste(colonne)
      .map(([id, theme]) => this.carteDuThemeHtml(id, theme, cour === id, colonne === "base"))
      .join("");
    return (
      `<section><h3>Thème</h3>
      <div class="ligne thCol"><label>Collection <select id="choixCollectionThemes">` +
      `<option value="base">Thèmes de Glacis</option>${options}</select></label>
        <button class="btn" id="rgImpT" title="Ajouter une collection de thèmes (fichier .json)">` +
      `${svg("importer", "iconeSvg iconeDansTexte")}Importer des thèmes…</button>
        ${pack ? RETIRER_LA_COLLECTION : ""}
        <input type="file" id="rgImpF" class="hidden" accept=".json,application/json" multiple></div>
      ${presentationDeLaCollection(pack)}
      <p class="small">Cliquez sur un thème pour le choisir : il reste en place jusqu'à ce que vous en ` +
      `choisissiez un autre. ✕ : ${colonne === "base" ? "masquer un thème de Glacis" : "supprimer un thème"}.</p>
      <div class="themes">${cartes}</div>
      ${colonne === "base" && nombreMasques ? reafficherLesThemesHtml(nombreMasques) : ""}
    <p class="small thDos">${Store.dir ? dossierDesThemesConnecte() : dossierDesThemesAbsent()}</p></section>`
    );
  },
  /** La carte d'un thème à choisir, avec sa croix pour le masquer (thème de Glacis) ou le supprimer. */
  carteDuThemeHtml(id, theme, estChoisi, deGlacis) {
    const croix =
      `<span class="retirerTheme" role="button" data-sup="${esc(id)}" ` +
      `title="${deGlacis ? "Masquer" : "Supprimer"} ce thème">${svg("fermer")}</span>`;
    return (
      `<button class="thermometreCarte carteTheme${estChoisi ? " on" : ""}" data-identifiant-theme="${esc(id)}" ` +
      `title="Choisir ce thème"><i style="background:${theme.accent}">${this.mini(id)}</i>${esc(theme.nom)}${croix}</button>`
    );
  },
  /** Branche la rubrique Thème : choix de collection, import, retrait, réaffichage, choix et suppression d'un
   *  thème. */
  brancher(conteneur, rendre) {
    $("#choixCollectionThemes", conteneur).onchange = evenement => {
      Prefs.ecrire({ themeCollection: evenement.target.value });
      rendre();
    };
    $("#rgImpT", conteneur).onclick = () => $("#rgImpF", conteneur).click();
    $("#rgImpF", conteneur).onchange = async evenement => {
      if (await this.importer([...evenement.target.files])) rendre();
      evenement.target.value = "";
    };
    $("#rgSupT", conteneur)?.addEventListener("click", async () => {
      const id = this.collection();
      if (
        await Dialogue.confirmer(`Retirer toute la collection « ${esc(this.packs()[id]?.nom)} » ?`, {
          ok: "Retirer",
          danger: true,
        })
      ) {
        this.retirer(id);
        rendre();
      }
    });
    $("#rgReaff", conteneur)?.addEventListener("click", () => {
      Prefs.ecrire({ themesMasques: [] });
      rendre();
    });
    conteneur.querySelectorAll(".themes [data-identifiant-theme]").forEach(
      element =>
        (element.onclick = evenement => {
          const bouton = evenement.target.closest("[data-sup]");
          if (bouton) {
            evenement.stopPropagation();
            this.supprimer(bouton.dataset.sup).then(rendre);
            return;
          }
          this.choisir(element.dataset.identifiantTheme);
          rendre();
        })
    );
    /* le dossier des thèmes : « Relire le dossier » (themes-dossier.js) */
    $("#boutonRelireDossierThemes", conteneur)?.addEventListener("click", async () => {
      await this._relireDossier?.();
      toast("Dossier des thèmes relu.");
      rendre();
    });
  },
};

/* une zone réécrite (date, icônes « En ce moment » et « Ensuite ») a perdu ses ornements : on les repose */
Crochets.sur("zone:redessinee", () => {
  for (const [h, calque, dessus] of ornementsGardes)
    if (!calque.isConnected) {
      h.classList.add("thOrnHote");
      dessus ? h.append(calque) : h.prepend(calque);
    }
});

export { THEMES_INTEGRES, THEMES_TEXTURES, Themes };

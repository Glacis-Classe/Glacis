/* PRÉPARER › COMPTEURS › FORMES ILLUSTRÉES (maternelle et cycle 2)
   Chemin, escalier, fleur, gommettes. Chaque cran est une case à colorier ou à
   couvrir d'une gommette ; les paliers colorent les cases comme pour la barre.
   Chaque forme est dessinée dans son propre repère (viewBox), puis mise à
   l'échelle dans la case de la page.
   Couche : fonctions (preparer/) ; dessins seuls, employés par compteurs.js.
   Données : aucune.
   Accroches : aucune. */
import { esc } from "../coeur/page.js";
import { COULEURS_PREPARER } from "./preparer-couleurs.js";

/** Les couleurs des formes illustrées : chemin, escalier, fleur. */
const COULEURS_FORMES = Object.freeze({
  chemin: "#eadfca",
  cheminSansCouleur: "#e6e6e6",
  etoileEtCoeur: "#f6c945",
  drapeau: "#e74c3c",
  tige: "#3f8f3a",
  feuille: "#9fd58a",
});

/** @typedef {{limite: number, couleur: string, nom: string}} Palier un palier de réussite : jusqu'à quel pourcentage, sa couleur, son nom */
/** @typedef {{crans: number, couleur: boolean, forme: string, chiffres: string, paliers: Palier[]}} ModeleDesFormes
 *  ce que les dessins de forme lisent des réglages d'un compteur */
/** @typedef {{n: number, enCouleur: boolean, trait: string, fond: (k: number) => string, voirNum: boolean,
 *    numero: (k: number, x: number, y: number, taillePolice: number) => string}} ContexteDeForme les mesures communes d'une figure */
/** @typedef {{boiteVue: number[], svg: string}} Figure le dessin d'une forme et sa boîte (viewBox) */

/** Les formes de compteur : nom, nombre de crans au plus, forme illustrée (mat) ou jauge simple.
 *  @type {Object<string, {nom: string, max: number, mat?: boolean}>} */
const CPT_FORMES = {
  barre: { nom: "Barre", max: 250 },
  thermometre: { nom: "Thermomètre", max: 250 },
  crayon: { nom: "Crayon", max: 250 },
  chemin: { nom: "Chemin", max: 60, mat: true },
  escalier: { nom: "Escalier", max: 30, mat: true },
  fleur: { nom: "Fleur", max: 16, mat: true },
  gommettes: { nom: "Gommettes", max: 60, mat: true },
};
/** une ligne de la légende : la pastille du palier, ses crans (« 1 à 10 ») et son nom ; rien s'il n'a aucun cran
 *  @param {Palier} palier @param {number} deb @param {number} fin @param {boolean} enCouleur @returns {string} */
function trancheDuPalierHtml(palier, deb, fin, enCouleur) {
  if (!(fin > deb)) return "";
  return (
    `<span><i style="background:${enCouleur ? palier.couleur : COULEURS_PREPARER.papier}"></i>${deb + 1}${fin > deb + 1 ? ` à ${fin}` : ""}` +
    `${palier.nom ? ` : ${esc(palier.nom)}` : ""}</span>`
  );
}

/** @typedef {{colonnes: number, rangees: number, e: number}} Quadrillage une grille de cases */

/** Dessins des compteurs illustrés (chemin, escalier, fleur, gommettes) et couleur des paliers. */
const FormesDesCompteurs = {
  /** couleur du cran k (1..n) selon les paliers (écrite ici, GenCompteurs.palier y renvoie ; ce module n'emploie pas compteurs.js, qui l'emploie)
   *  @param {ModeleDesFormes} modele @param {number} k @returns {Palier} */
  palier(modele, k) {
    const pourcent = (k / modele.crans) * 100;
    return modele.paliers.find(palier => pourcent <= palier.limite + 1e-9) || modele.paliers[modele.paliers.length - 1];
  },
  /** Prépare les mesures communes à toutes les figures (nombre de crans, tailles).
   *  @param {ModeleDesFormes} modele @returns {ContexteDeForme} */
  contexte(modele) {
    const n = Math.max(1, Math.min(CPT_FORMES[modele.forme]?.max || 250, modele.crans)),
      estEnCouleur = modele.couleur;
    return {
      n,
      enCouleur: estEnCouleur,
      trait: COULEURS_PREPARER.encre,
      fond: (/** @type {number} */ k) =>
        estEnCouleur && modele.paliers.length
          ? FormesDesCompteurs.pale(FormesDesCompteurs.palier({ ...modele, crans: n }, k).couleur)
          : COULEURS_PREPARER.papier,
      voirNum: modele.chiffres === "tous" || (modele.chiffres === "auto" && n <= 40),
      /** Écrit le numéro d'un cran. @param {number} k @param {number} x @param {number} y @param {number} taillePolice @returns {string} */
      numero(k, x, y, taillePolice) {
        return this.voirNum
          ? `<text x="${x.toFixed(2)}" y="${(y + taillePolice * 0.36).toFixed(2)}" font-size="${taillePolice.toFixed(2)}" ` +
              `text-anchor="middle" font-family="Glacis Lecture" font-weight="700" fill="${COULEURS_PREPARER.encreArdoise}">${k}</text>`
          : "";
      },
    };
  },
  /** grille qui remplit au mieux une boîte de rapport « asp »
   *  @param {number} n @param {number} largeurCase @param {number} hauteurCase @param {number} asp @returns {Quadrillage} */
  grille(n, largeurCase, hauteurCase, asp) {
    /** @type {Quadrillage|null} */
    let best = null;
    for (let colonnes = 1; colonnes <= n; colonnes++) {
      const rangees = Math.ceil(n / colonnes),
        e = Math.abs(Math.log((colonnes * largeurCase) / (rangees * hauteurCase) / asp));
      if (!best || e < best.e) best = { colonnes, rangees, e };
    }
    return /** @type {Quadrillage} */ (best);
  },
  /** Dessine une étoile. @param {number} centreX @param {number} centreY @param {number} rayonExterne @param {number} [rayonInterne] @returns {string} */
  etoile(centreX, centreY, rayonExterne, rayonInterne = rayonExterne * 0.45) {
    let trace = "";
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5,
        rayonPointe = i % 2 ? rayonInterne : rayonExterne;
      trace += `${i ? "L" : "M"}${(centreX + rayonPointe * Math.cos(angle)).toFixed(2)} ${(centreY + rayonPointe * Math.sin(angle)).toFixed(2)}`;
    }
    return trace + "Z";
  },
  deuxDecimales: (/** @type {number} */ valeur) => valeur.toFixed(2),
  /** couleur pâle mais opaque : 22 % de la couleur, le reste en blanc @param {string} teinte @returns {string} */
  pale(teinte) {
    const h = teinte.replace("#", ""),
      couleurs = [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.22 + 255 * 0.78));
    return `rgb(${couleurs.join(",")})`;
  },

  /** Dessine un chemin de cases à parcourir. @param {ModeleDesFormes} modele @param {ContexteDeForme} contexte @param {number} asp @returns {Figure} */
  chemin(modele, contexte, asp) {
    const largeurCase = 14,
      hauteurCase = 16,
      rayon = 5.6,
      grille = this.grille(contexte.n + 1, largeurCase, hauteurCase, asp),
      /** @type {number[][]} */
      position = [],
      /** @type {string[]} */
      dessin = [];
    for (let k = 0; k <= contexte.n; k++) {
      const i = Math.floor(k / grille.colonnes),
        j = k % grille.colonnes,
        colonneSerpent = i % 2 ? grille.colonnes - 1 - j : j;
      position.push([colonneSerpent * largeurCase + largeurCase / 2, i * hauteurCase + hauteurCase / 2 + 4]);
    }
    dessin.push(
      `<path d="${position.map((point, i) => `${i ? "L" : "M"}${point[0]} ${point[1]}`).join("")}" fill="none" ` +
        `stroke="${contexte.enCouleur ? COULEURS_FORMES.chemin : COULEURS_FORMES.cheminSansCouleur}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    dessin.push(
      `<text x="${position[0][0]}" y="${position[0][1] - rayon - 1.6}" font-size="3.2" text-anchor="middle" font-family="Glacis Lecture" fill="${COULEURS_PREPARER.encreArdoise}">Départ</text>`
    );
    for (let k = 1; k <= contexte.n; k++) {
      const [x, y] = position[k - 1];
      dessin.push(
        `<circle cx="${x}" cy="${y}" r="${rayon}" fill="${contexte.fond(k)}" stroke="${contexte.trait}" stroke-width=".5"/>${contexte.numero(k, x, y, 4.2)}`
      );
    }
    const [x, y] = position[contexte.n];
    dessin.push(
      `<path d="${this.etoile(x, y, 7)}" fill="${contexte.enCouleur ? COULEURS_FORMES.etoileEtCoeur : COULEURS_PREPARER.papier}" ` +
        `stroke="${contexte.trait}" stroke-width=".55" stroke-linejoin="round"/>`
    );
    return { boiteVue: [0, 0, grille.colonnes * largeurCase, grille.rangees * hauteurCase + 4], svg: dessin.join("") };
  },
  /** Dessine un escalier de marches. @param {ModeleDesFormes} modele @param {ContexteDeForme} contexte @param {number} asp @returns {Figure} */
  escalier(modele, contexte, asp) {
    const largeurCase = 10,
      hauteurCase = Math.max(2.5, Math.min(14, ((contexte.n * largeurCase) / asp - 16) / contexte.n)),
      /** @type {string[]} */
      dessin = [],
      hauteurTotale = contexte.n * hauteurCase; // marches assez hautes pour remplir la case
    for (let k = 1; k <= contexte.n; k++) {
      const x = (k - 1) * largeurCase,
        y = hauteurTotale - k * hauteurCase;
      dessin.push(
        `<rect x="${x}" y="${this.deuxDecimales(y)}" width="${largeurCase}" height="${this.deuxDecimales(k * hauteurCase)}" ` +
          `fill="${contexte.fond(k)}" stroke="${contexte.trait}" stroke-width=".45"/>${contexte.numero(k, x + largeurCase / 2, y - 2.6, 4.2)}`
      );
    }
    const finX = contexte.n * largeurCase + 1.5;
    dessin.push(
      `<path d="M${finX} ${-1}v-12" stroke="${contexte.trait}" stroke-width=".7"/>` +
        `<path d="M${finX} ${-13}l7 2.6l-7 2.6z" fill="${contexte.enCouleur ? COULEURS_FORMES.drapeau : COULEURS_PREPARER.papier}" stroke="${contexte.trait}" stroke-width=".45"/>`
    );
    return { boiteVue: [-2, -16, contexte.n * largeurCase + 11, hauteurTotale + 17], svg: dessin.join("") };
  },
  /** Dessine une fleur aux pétales à colorier. @param {ModeleDesFormes} modele @param {ContexteDeForme} contexte @returns {Figure} */
  fleur(modele, contexte) {
    /** @type {string[]} */
    const dessin = [],
      rayonCentre = 11,
      longueurPetale = 15,
      distance = rayonCentre + longueurPetale * 0.55,
      w = Math.max(3.5, Math.min(8.5, ((Math.PI * distance) / contexte.n) * 0.62));
    dessin.push(`<path d="M0 ${this.deuxDecimales(distance + longueurPetale * 0.55)}C3 44 -3 60 0 74" fill="none" \
stroke="${contexte.enCouleur ? COULEURS_FORMES.tige : contexte.trait}" stroke-width="1.6"/>
      <path d="M0 56c8 -10 18 -10 22 -6c-6 8 -14 10 -22 6z" fill="${contexte.enCouleur ? COULEURS_FORMES.feuille : COULEURS_PREPARER.papier}" stroke="${contexte.trait}" stroke-width=".5"/>`);
    for (let k = 1; k <= contexte.n; k++) {
      const angle = -90 + ((k - 1) * 360) / contexte.n,
        angleRad = (angle * Math.PI) / 180,
        x = distance * Math.cos(angleRad),
        y = distance * Math.sin(angleRad);
      dessin.push(
        `<ellipse cx="${this.deuxDecimales(x)}" cy="${this.deuxDecimales(y)}" rx="${longueurPetale * 0.62}" ry="${this.deuxDecimales(w)}" ` +
          `transform="rotate(${this.deuxDecimales(angle)} ${this.deuxDecimales(x)} ${this.deuxDecimales(y)})" ` +
          `fill="${contexte.fond(k)}" stroke="${contexte.trait}" stroke-width=".5"/>`
      );
      dessin.push(
        contexte.numero(
          k,
          distance * 1.08 * Math.cos(angleRad),
          distance * 1.08 * Math.sin(angleRad),
          Math.min(4.6, w * 0.9)
        )
      );
    }
    dessin.push(
      `<circle r="${rayonCentre}" fill="${contexte.enCouleur ? COULEURS_FORMES.etoileEtCoeur : COULEURS_PREPARER.papier}" stroke="${contexte.trait}" stroke-width=".6"/>`
    );
    const rayonTotal = distance + longueurPetale * 0.65;
    return { boiteVue: [-rayonTotal, -rayonTotal, 2 * rayonTotal, rayonTotal + 76], svg: dessin.join("") };
  },
  /** Dessine une grille de gommettes. @param {ModeleDesFormes} modele @param {ContexteDeForme} contexte @param {number} asp @returns {Figure} */
  gommettes(modele, contexte, asp) {
    const cote = 19,
      grille = this.grille(contexte.n, cote, cote, asp),
      /** @type {string[]} */
      dessin = [];
    for (let k = 1; k <= contexte.n; k++) {
      const x = ((k - 1) % grille.colonnes) * cote + cote / 2,
        y = Math.floor((k - 1) / grille.colonnes) * cote + cote / 2;
      dessin.push(
        `<circle cx="${x}" cy="${y}" r="7.8" fill="${contexte.fond(k)}" stroke="${contexte.trait}" stroke-width=".5" stroke-dasharray="1.6 1.1"/>${contexte.numero(k, x, y, 4.2)}`
      );
    }
    return { boiteVue: [0, 0, grille.colonnes * cote, grille.rangees * cote], svg: dessin.join("") };
  },
  /** Écrit la légende des paliers. @param {ModeleDesFormes} modele @param {number} n @returns {string} */
  legende(modele, n) {
    if (!modele.paliers.some(palier => palier.nom)) return "";
    let deb = 0;
    return `<div class="compteurLegendePaliers">${modele.paliers
      .map(palier => {
        const fin = Math.round((palier.limite / 100) * n),
          texte = trancheDuPalierHtml(palier, deb, fin, modele.couleur);
        deb = Math.max(deb, fin);
        return texte;
      })
      .join("")}</div>`;
  },
  /** Dessine la figure du compteur dans la boîte donnée.
   *  @param {ModeleDesFormes} modele @param {number} largeurBoite @param {number} hauteurBoite @returns {string} */
  dessiner(modele, largeurBoite, hauteurBoite) {
    const contexte = this.contexte(modele),
      figure =
        /** @type {Object<string, (modele: ModeleDesFormes, contexte: ContexteDeForme, asp: number) => Figure>} */ (
          /** @type {unknown} */ (this)
        )[modele.forme](modele, contexte, largeurBoite / hauteurBoite),
      boiteVue = figure.boiteVue;
    return (
      `<svg viewBox="${boiteVue.map(valeur => this.deuxDecimales(valeur)).join(" ")}" width="${this.deuxDecimales(largeurBoite)}mm" ` +
      `height="${this.deuxDecimales(hauteurBoite)}mm" preserveAspectRatio="xMidYMid meet" class="compteurDessinSvg">${figure.svg}</svg>`
    );
  },
};

export { CPT_FORMES, FormesDesCompteurs };

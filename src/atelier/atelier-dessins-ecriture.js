/* Atelier, dessins d'écriture : les lignes Seyès, les tableaux, les réponses, les liens à tracer, les étiquettes, les
   graphiques, les sons, les icônes et les images.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie imagier.js, texte-riche.js et atelier-couleurs.js.
   Données : rien ne s'enregistre ici : chaque dessin rend du HTML ou du SVG (en millimètres) d'après un élément.
   Accroches : aucune ; atelier-dessins.js range ces dessins dans Atelier.DESSIN, par type d'élément.
   Pourquoi ainsi : les dessins sont rangés par ce que l'élève fait de la page (écrire, relier, répondre) pour que chaque module reste court. */

import { COULEURS_ATELIER } from "./atelier-couleurs.js";
import { Atelier } from "./atelier.js";
import { Imagier } from "./imagier.js";
import { TexteRiche } from "./texte-riche.js";
import { esc } from "../coeur/page.js";

/** Les couleurs propres aux dessins d'écriture. */
const COULEURS_DESSINS_D_ECRITURE = Object.freeze({
  /** la ligne épaisse des lignes Seyès, une sur quatre */
  ligneSeyesForte: "#4a6fc0",
  /** les interlignes et les marges verticales */
  ligneSeyesFine: "#9db2e0",
  /** le modèle d'écriture en pointillés */
  pointillesAEcrire: "#6b7684",
  /** le modèle d'écriture en plein */
  modeleEnEncre: "#1f2a44",
  /** le point d'interrogation d'une image absente de l'imagier */
  imageInconnue: "#999",
  /** les lignes de l'échelle d'un graphique */
  ligneDEchelle: "#c9cdd3",
});

/** Les dessins des éléments d'écriture : un type d'élément donne le HTML ou le SVG qui le dessine.
 *  @type {TableParSorte<"seyes" | "tableau" | "reponse" | "dessin" | "relier" | "etiquettes" | "graphique" | "sons" | "icone" | "image", string>} */
const DESSINS_D_ECRITURE = {
  /** Dessine des lignes d'écriture (Seyès). */
  seyes(e) {
    const pasLigne = e.pas,
      morceaux = [];
    for (let y = 0, i = 0; y <= e.h + 0.01; y += pasLigne, i++) {
      const gros = i % 4 === 3;
      morceaux.push(
        `<path d="M0 ${y}H${e.w}" ` +
          `stroke="${gros ? COULEURS_DESSINS_D_ECRITURE.ligneSeyesForte : COULEURS_DESSINS_D_ECRITURE.ligneSeyesFine}" stroke-width="${gros ? 0.28 : 0.12}"/>`
      );
    }
    if (e.vert)
      for (let x = 0; x <= e.w + 0.01; x += 4 * pasLigne)
        morceaux.push(
          `<path d="M${x} 0V${e.h}" stroke="${COULEURS_DESSINS_D_ECRITURE.ligneSeyesFine}" stroke-width=".12"/>`
        );
    const taillePolice = pasLigne / Atelier.ratioX;
    for (let k = 0; k < Atelier.nombreDeLignes(e); k++) {
      const ligne = /** @type {ElementDeSorte<"seyes">} */ (e).lignes?.[k];
      if (!ligne?.texte) continue;
      const styleLigne = ligne.style || e.style;
      const pointilles =
        `fill="none" stroke="${COULEURS_DESSINS_D_ECRITURE.pointillesAEcrire}" ` +
        `stroke-width="${Math.max(0.2, pasLigne * 0.09)}" ` +
        `stroke-dasharray="${pasLigne * 0.3} ${pasLigne * 0.22}" stroke-linecap="round"`;
      const couleurPleine =
        styleLigne === "plein" ? COULEURS_DESSINS_D_ECRITURE.modeleEnEncre : COULEURS_ATELIER.traitPale;
      const traitLigne = styleLigne === "pointille" ? pointilles : `fill="${couleurPleine}"`;
      morceaux.push(
        `<text x="${4 * pasLigne + 1}" y="${(4 * k + 3) * pasLigne}" font-family="Marelle" ` +
          `font-size="${taillePolice}" xml:space="preserve" ${traitLigne}>${esc(ligne.texte)}</text>`
      );
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine un tableau. */
  tableau(e) {
    const bordsDesColonnes = Atelier.colonnesDuTableau(e),
      hauteurLigne = e.h / /** @type {number} */ (e.lignes);
    let tableauHtml = `<table class="atelierTableau" style="font-size:${+e.taille || 12}pt;color:${COULEURS_ATELIER.noir}"><colgroup>${bordsDesColonnes
      .slice(1)
      .map(
        (/** @type {number} */ valeur, /** @type {number} */ indice) =>
          `<col style="width:${valeur - bordsDesColonnes[indice]}mm">`
      )
      .join("")}</colgroup>`;
    for (let rangee = 0; rangee < /** @type {number} */ (e.lignes); rangee++) {
      tableauHtml += `<tr style="height:${hauteurLigne}mm">`;
      for (let k = 0; k < e.colonnes; k++) {
        const estTitre = (e.entete && rangee === 0) || (e.titres1 && k === 0);
        const fond =
          TexteRiche.couleur(e.fonds?.[rangee + "," + k]) ||
          (estTitre ? COULEURS_ATELIER.fondDeTitre : COULEURS_ATELIER.papier);
        tableauHtml +=
          `<td style="background:${fond};font-weight:${estTitre || e.gras ? 700 : 400};` +
          `text-align:${Atelier.alignCase(e, rangee, k)}">` +
          `<span class="atelierTexteCase">${esc(e.cases?.[rangee]?.[k] || "")}</span></td>`;
      }
      tableauHtml += "</tr>";
    }
    return tableauHtml + "</table>";
  },
  /** Dessine une zone de réponse. */
  reponse(e) {
    const morceaux = [],
      largeurLibelle = Atelier.largeurEtiquette(e),
      y1 = e.esp - 1.4;
    if (e.label)
      morceaux.push(
        `<text x="0" y="${y1 - 0.3}" font-size="${(13 * 25.4) / 72}" ` +
          `font-family="Glacis Lecture">${esc(e.label)}</text>`
      );
    if (e.forme === "cases") {
      const espace = e.esp;
      for (let i = 0; i < e.nbc; i++)
        morceaux.push(
          `<rect x="${largeurLibelle + i * (espace + 2) + 0.3}" y=".3" width="${espace - 0.6}" ` +
            `height="${espace - 0.6}" rx=".8" fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" ` +
            `stroke-width=".3"/>`
        );
    } else {
      const styleTrait =
        e.style === "plein"
          ? `stroke="${COULEURS_ATELIER.encreGrise}" stroke-width=".25"`
          : `stroke="${COULEURS_ATELIER.encreGrise}" stroke-width=".4" stroke-dasharray="0 1.3" stroke-linecap="round"`;
      for (let k = 0; k < e.n; k++)
        morceaux.push(`<path d="M${k === 0 ? largeurLibelle : 0} ${(k + 1) * e.esp - 1.4}H${e.w}" ${styleTrait}/>`);
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine une image de l'imagier. */
  dessin(e) {
    const cote = e.w,
      taillePolice = (+e.taille || 14) * 0.3528,
      connu = Imagier.DESSINS[e.nom];
    const cadre =
        `<rect x=".3" y=".3" width="${cote - 0.6}" height="${cote - 0.6}" rx="2" fill="none" ` +
        `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>`,
      inconnu = `<text x="50" y="64" text-anchor="middle" font-size="40" fill="${COULEURS_DESSINS_D_ECRITURE.imageInconnue}">?</text>`,
      image = connu ? Imagier.svg(e.nom, { enNoirEtBlanc: e.enNoirEtBlanc }) : inconnu,
      motHtml =
        `<text x="${cote / 2}" y="${cote + taillePolice * 1.05}" text-anchor="middle" font-size="${taillePolice}" ` +
        `font-family="Glacis Lecture">${esc(e.mot)}</text>`;
    const place = `x="${cote * 0.06}" y="${cote * 0.06}" width="${cote * 0.88}" height="${cote * 0.88}"`;
    return Atelier.svgmm(
      e,
      `${e.cadre ? cadre : ""}<svg ${place} viewBox="0 0 100 100">${image}</svg>${e.mot ? motHtml : ""}`
    );
  },
  /** Dessine un exercice « relier ». */
  relier(e) {
    const gauche = Atelier.liste(e.gauche),
      droite = Atelier.liste(e.droite),
      n = Math.max(gauche.length, droite.length, 1),
      pasLigne = e.h / n,
      corps = +e.taille || 15,
      taillePolice = corps * 0.3528,
      tailleImage = Math.min(pasLigne - 2, 30),
      morceaux = /** @type {string[]} */ ([]);
    const largeurGauche = Atelier.colonneRelier(gauche, e.dessinsAGauche, tailleImage, corps),
      largeurDroite = Atelier.colonneRelier(droite, e.dessinsADroite, tailleImage, corps),
      pt0 = (/** @type {number} */ x, /** @type {number} */ y) =>
        `<circle cx="${x}" cy="${y}" r="1.3" fill="${COULEURS_ATELIER.noir}"/>`;
    gauche.forEach((/** @type {string} */ texte, /** @type {number} */ i) => {
      const y = (i + 0.5) * pasLigne;
      morceaux.push(
        Atelier.itemRelier(texte, e.dessinsAGauche, 0, y, tailleImage, taillePolice),
        pt0(largeurGauche + 3, y)
      );
    });
    droite.forEach((/** @type {string} */ texte, /** @type {number} */ i) => {
      const y = (i + 0.5) * pasLigne;
      morceaux.push(
        Atelier.itemRelier(texte, e.dessinsADroite, e.w - largeurDroite, y, tailleImage, taillePolice),
        pt0(e.w - largeurDroite - 3, y)
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine des étiquettes. */
  etiquettes(e) {
    const placement = Atelier.placerEtiq(e),
      styleTrait =
        e.style === "cadre"
          ? `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"`
          : `stroke="${COULEURS_ATELIER.noir}" stroke-width=".3" stroke-dasharray="1.6 1"`;
    return Atelier.svgmm(
      e,
      placement.items
        .map((/** @type {{ x: number, y: number, w: number, mot: string }} */ etiquette) => {
          const texteY = etiquette.y + placement.hauteurLigne / 2 + placement.taillePolice * 0.35,
            mot = Atelier.texteSvg(
              etiquette.x + etiquette.w / 2,
              texteY,
              etiquette.mot,
              placement.taillePolice,
              'text-anchor="middle"'
            );
          return (
            `<rect x="${etiquette.x + 0.2}" y="${etiquette.y + 0.2}" width="${etiquette.w - 0.4}" ` +
            `height="${placement.hauteurLigne - 0.4}" ` +
            `rx="${e.style === "cadre" ? 1 : 0}" fill="${COULEURS_ATELIER.papier}" ${styleTrait}/>${mot}`
          );
        })
        .join("")
    );
  },
  /** Dessine un graphique en barres. */
  graphique(e) {
    const donnees = Atelier.donneesGraph(e.donnees),
      corps = +e.taille || 11,
      taillePolice = corps * 0.3528,
      { pas, max } = Atelier.echelleGraph(e, donnees),
      vid = Atelier.liste(e.vides).map((/** @type {string} */ mot) => Imagier.norm(mot)),
      morceaux = [];
    // les marges : titre en haut, libellés en bas, axe des valeurs à gauche (sa largeur suit le plus grand nombre)
    const top = (e.titre ? taillePolice * 1.9 : 0) + 2,
      hauteurLibelles = taillePolice * 1.9,
      largeurAxe = Math.max(6, Atelier.largeurTexte(String(max), corps * 0.9) + 2.5),
      ligneBase = e.h - hauteurLibelles,
      hauteurUtile = Math.max(1, ligneBase - top),
      largeurUtile = e.w - largeurAxe - 1,
      n = Math.max(1, donnees.length),
      largeurColonne = largeurUtile / n,
      largeurBarre = largeurColonne * 0.56;
    if (e.titre)
      morceaux.push(
        Atelier.texteSvg(e.w / 2, taillePolice * 1.2, e.titre, taillePolice, 'text-anchor="middle" font-weight="700"')
      );
    // les lignes de l'échelle avec leur valeur ; la ligne du zéro est plus foncée
    for (let valeur = 0; valeur <= max + 1e-9; valeur += pas) {
      const y = ligneBase - (valeur / max) * hauteurUtile;
      morceaux.push(
        `<path d="M${largeurAxe} ${y}H${largeurAxe + largeurUtile}" ` +
          `stroke="${valeur ? COULEURS_DESSINS_D_ECRITURE.ligneDEchelle : COULEURS_ATELIER.noir}" ` +
          `stroke-width="${valeur ? 0.2 : 0.35}"/>`,
        Atelier.texteSvg(
          largeurAxe - 1.2,
          y + taillePolice * 0.3,
          Atelier.nombreEcrit(Math.round(valeur * 100) / 100),
          taillePolice * 0.9,
          'text-anchor="end"'
        )
      );
    }
    morceaux.push(
      `<path d="M${largeurAxe} ${top - 1}V${ligneBase}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>`
    );
    // une barre par donnée, sauf si le graphique est vierge ou si la donnée est dans « vides » (à tracer par l'élève)
    donnees.forEach((/** @type {{ nom: string, valeur: number }} */ donnee, /** @type {number} */ i) => {
      const centreX = largeurAxe + largeurColonne * (i + 0.5),
        h = (Math.min(donnee.valeur, max) / max) * hauteurUtile;
      if (e.modele !== "vide" && !vid.includes(Imagier.norm(donnee.nom)) && h > 0)
        morceaux.push(
          `<rect x="${centreX - largeurBarre / 2}" y="${ligneBase - h}" width="${largeurBarre}" height="${h}" ` +
            `fill="${COULEURS_ATELIER.partColoriee}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>`
        );
      // le libellé est réduit s'il dépasse la largeur de sa colonne
      const largeurLibelle = Atelier.largeurTexte(donnee.nom, corps),
        tailleAjustee =
          largeurLibelle > largeurColonne - 1 ? (taillePolice * (largeurColonne - 1)) / largeurLibelle : taillePolice;
      morceaux.push(
        Atelier.texteSvg(centreX, ligneBase + taillePolice * 1.25, donnee.nom, tailleAjustee, 'text-anchor="middle"')
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine les cases des sons. */
  sons(e) {
    const cote = e.h,
      ecart = cote * 0.25,
      morceaux = [];
    for (let i = 0; i < e.n; i++) {
      const x = i * (cote + ecart),
        fond = +e.caseColoriee === i + 1 ? COULEURS_ATELIER.pastelJaune : COULEURS_ATELIER.papier;
      morceaux.push(
        e.forme === "ronds"
          ? `<circle cx="${x + cote / 2}" cy="${cote / 2}" r="${cote / 2 - 0.3}" fill="${fond}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>`
          : `<rect x="${x + 0.2}" y=".2" width="${cote - 0.4}" height="${cote - 0.4}" fill="${fond}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>`
      );
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  icone(e) {
    return Atelier.ico(e.i, e.couleur);
  },
  image(e) {
    return `<img src="${esc(e.src)}" alt="" draggable="false"${e.enNoirEtBlanc ? ' style="filter:grayscale(1) contrast(1.15)"' : ""}>`;
  },
};

export { DESSINS_D_ECRITURE };

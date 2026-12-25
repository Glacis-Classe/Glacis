/* Atelier, dessins des nombres : les droites graduées, les tableaux de nombres, la numération, la balance, les
   opérations posées, les barres, le matériel, la monnaie et l'horloge.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie atelier-geometrie.js (mesures), imagier.js,
     coeur/monnaie-images.js, texte-riche.js et atelier-couleurs.js.
   Données : rien ne s'enregistre ici : chaque dessin rend du HTML ou du SVG (en millimètres) d'après un élément.
   Accroches : aucune ; atelier-dessins.js range ces dessins dans Atelier.DESSIN, par type d'élément.
   Pourquoi ainsi : tout ce qui se compte et se mesure vit ici, à part des figures et des écritures, pour que chaque module reste court. */

import { COULEURS_ATELIER, COULEURS_DES_RANGS, COULEURS_DU_MATERIEL } from "./atelier-couleurs.js";
import { IMAGES_DE_MONNAIE } from "./atelier-geometrie-mesures.js";
import { Atelier } from "./atelier.js";
import { TexteRiche } from "./texte-riche.js";
import { esc } from "../coeur/page.js";

/* l'inclinaison du fléau de la balance (en degrés) selon le côté qui penche */
const ANGLES_DE_LA_BALANCE = new Map([
  ["gauche", -7],
  ["droite", 7],
]);

/** Les traits qui coupent une barre ou une plaque de matériel en dizaines d'unités (cases d'une unité de côté).
 *  @param {{ k: string, x: number, y: number }} piece la pièce ; k : « plaque » ou « barre »
 *  @param {number} cote le côté d'une unité, en millimètres @param {number} largeur @param {number} hauteur
 *  @returns {string} le trait SVG */
const graduationsDeLaPiece = (piece, cote, largeur, hauteur) => {
  const traits = [];
  for (let i = 1; i < 10; i++) {
    traits.push(`M${piece.x} ${piece.y + i * cote}h${largeur}`);
    if (piece.k === "plaque") traits.push(`M${piece.x + i * cote} ${piece.y}v${hauteur}`);
  }
  return `<path d="${traits.join("")}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".12"/>`;
};

/** Les dessins des éléments de nombres : un type d'élément donne le HTML ou le SVG qui le dessine.
 *  @type {TableParSorte<"droite" | "tabnombres" | "numeration" | "balance" | "operation" | "barres" | "materiel" | "horloge" | "monnaie", string>} */
const DESSINS_DES_NOMBRES = {
  /** Dessine une droite graduée. */
  droite(e) {
    const pas = Math.max(0.001, +e.pas || 1),
      nombreGraduations = Math.max(1, Math.min(60, Math.round((e.jusqua - e.de) / pas))),
      departX = 4,
      x1 = e.w - 7,
      ecartGraduation = (x1 - departX) / nombreGraduations,
      y = 5,
      vides = Atelier.valeurs(e.vides),
      morceaux = [
        `<path d="M${departX - 2} ${y}H${e.w - 1.5}M${e.w - 4} ${y - 1.7}l2.5 1.7-2.5 1.7" fill="none" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".4" stroke-linecap="round"/>`,
      ];
    for (let i = 0; i <= nombreGraduations; i++) {
      const valeur = Math.round((e.de + i * pas) * 1000) / 1000,
        x = departX + i * ecartGraduation,
        grande = !e.etiq || i % e.etiq === 0,
        texte = Atelier.nombreEcrit(valeur),
        largeurCase = Math.max(6.4, texte.length * 2.3),
        taillePolice = Math.min(4.2, (ecartGraduation * (e.etiq || 1) * 1.5) / Math.max(2, texte.length));
      morceaux.push(
        `<path d="M${x} ${y - (grande ? 2 : 1.3)}V${y + (grande ? 2 : 1.3)}" stroke="${COULEURS_ATELIER.noir}" ` +
          `stroke-width=".35"/>`
      );
      const largeurVide = Math.min(largeurCase, ecartGraduation * 0.9);
      if (vides.some((/** @type {number} */ vide) => Math.abs(vide - valeur) < 1e-6))
        morceaux.push(
          `<rect x="${x - largeurVide / 2}" y="${y + 3.2}" width="${largeurVide}" height="6.4" rx=".8" ` +
            `fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>`
        );
      else if (e.etiq && i % e.etiq === 0)
        morceaux.push(
          `<text x="${x}" y="${y + 7.8}" text-anchor="middle" font-size="${taillePolice}" ` +
            `font-family="Glacis Lecture">${esc(texte)}</text>`
        );
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine un tableau de nombres. */
  tabnombres(e) {
    const cote = e.w / 10,
      vides = Atelier.nombres(e.vides),
      morceaux = [];
    for (let rangee = 0; rangee < /** @type {number} */ (e.lignes); rangee++)
      for (let k = 0; k < 10; k++) {
        const valeur = e.de + rangee * 10 + k;
        morceaux.push(
          `<rect x="${k * cote}" y="${rangee * cote}" width="${cote}" height="${cote}" ` +
            `fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>`
        );
        if (!vides.includes(valeur))
          morceaux.push(
            `<text x="${k * cote + cote / 2}" y="${rangee * cote + cote * 0.66}" text-anchor="middle" ` +
              `font-size="${cote * (valeur > 99 ? 0.36 : 0.46)}" font-family="Glacis Lecture">${valeur}</text>`
          );
      }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine un tableau de numération. */
  numeration(e) {
    const colonnes = /** @type {Array<"m" | "c" | "d" | "u">} */ ([...e.rangs]),
      largeurCol = e.w / colonnes.length,
      hauteurTitre = 8,
      hauteurRangee = (e.h - hauteurTitre) / /** @type {number} */ (e.lignes),
      nomsRang = new Map([
        ["m", "milliers"],
        ["c", "centaines"],
        ["d", "dizaines"],
        ["u", "unités"],
      ]),
      morceaux = /** @type {string[]} */ ([]);
    colonnes.forEach((cleRang, i) => {
      const fondTitre = e.couleurs ? COULEURS_DES_RANGS.get(cleRang) : COULEURS_ATELIER.papier,
        encre = e.couleurs ? COULEURS_ATELIER.papier : COULEURS_ATELIER.noir,
        nomDuRang = largeurCol > 18 ? nomsRang.get(cleRang) : cleRang;
      morceaux.push(
        `<rect x="${i * largeurCol}" y="0" width="${largeurCol}" height="${hauteurTitre}" fill="${fondTitre}" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>` +
          `<text x="${i * largeurCol + largeurCol / 2}" y="5.4" text-anchor="middle" font-size="3.3" ` +
          `font-weight="700" font-family="Glacis Lecture" fill="${encre}">${nomDuRang}</text>`
      );
      for (let rangee = 0; rangee < /** @type {number} */ (e.lignes); rangee++)
        morceaux.push(
          `<rect x="${i * largeurCol}" y="${hauteurTitre + rangee * hauteurRangee}" width="${largeurCol}" ` +
            `height="${hauteurRangee}" fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" ` +
            `stroke-width=".35"/>`
        );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine une balance. */
  balance(e) {
    const centreX = e.w / 2,
      angle = ANGLES_DE_LA_BALANCE.get(e.etat) || 0,
      hautBras = 7,
      bras = e.w * 0.36,
      largeurPlateau = e.w * 0.36,
      hauteurPlateau = e.h * 0.3,
      rad = (angle * Math.PI) / 180;
    const bout = (/** @type {number} */ cote) => [
        centreX + cote * bras * Math.cos(rad),
        hautBras + cote * bras * Math.sin(rad),
      ],
      /** Dessine un plateau de la balance et son contenu. */
      plat = (/** @type {number} */ cote, /** @type {string} */ texte) => {
        const [x, y] = bout(cote),
          plateauY = y + e.h * 0.22,
          taillePolice = Math.min(5, hauteurPlateau * 0.5, (largeurPlateau * 1.7) / Math.max(4, String(texte).length));
        return (
          `<path d="M${x} ${y}L${x - largeurPlateau / 2} ${plateauY}M${x} ${y}L${x + largeurPlateau / 2} ${plateauY}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>` +
          `<rect x="${x - largeurPlateau / 2}" y="${plateauY}" width="${largeurPlateau}" height="${hauteurPlateau}" ` +
          `rx="1.2" fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".4"/>` +
          `<text x="${x}" y="${plateauY + hauteurPlateau / 2 + taillePolice * 0.35}" text-anchor="middle" ` +
          `font-size="${taillePolice}" font-family="Glacis Lecture">${esc(texte)}</text>`
        );
      };
    const [gaucheX, gaucheY] = bout(-1),
      [dx, dy] = bout(1);
    return Atelier.svgmm(
      e,
      `<path d="M${centreX} ${hautBras}V${e.h - 2.5}M${centreX - 8} ${e.h - 1}h16l-3-2.5h-10z" ` +
        `fill="${COULEURS_ATELIER.papier}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".5" ` +
        `stroke-linejoin="round"/>` +
        `<path d="M${gaucheX} ${gaucheY}L${dx} ${dy}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".7" ` +
        `stroke-linecap="round"/>` +
        `<circle cx="${centreX}" cy="${hautBras}" r="1.3" fill="${COULEURS_ATELIER.noir}"/>` +
        `${plat(-1, e.gauche)}${plat(1, e.droite)}`
    );
  },
  /** Dessine une opération posée. */
  operation(e) {
    const pose = Atelier.poseOp(e),
      cote = e.tailleCase,
      morceaux = [],
      taillePolice = cote * 0.72,
      premiereColonne = pose.de;
    // les fonds de couleur d'abord : chiffres et traits se dessinent par-dessus
    morceaux.push(...Atelier.fondsDOperation(e, pose, cote));
    // le quadrillage est facultatif ; la rangée des retenues est plus basse (55 % d'une case)
    if (e.grille) morceaux.push(...Atelier.grilleDOperation(pose, cote, premiereColonne));
    // les chiffres ; ceux qui sont grisés sont les zéros de décalage d'un produit partiel
    for (const chiffre of pose.C)
      morceaux.push(
        `<text x="${(chiffre.colonne + 0.5) * cote}" y="${Atelier.yOp(pose, cote, chiffre.rangee) + cote * 0.76}" ` +
          `text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture"` +
          `${chiffre.gris ? ` fill="${COULEURS_ATELIER.chiffreDAide}"` : ""}>${chiffre.chiffre}</text>`
      );
    for (const virgule of pose.V)
      morceaux.push(
        `<text x="${(virgule.colonne + 1) * cote}" y="${Atelier.yOp(pose, cote, virgule.rangee) + cote * 0.84}" ` +
          `text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture">,</text>`
      );
    // les traits horizontaux, tracés au bas de leur rangée
    for (const trait of pose.T)
      morceaux.push(
        `<path d="M${trait.debutX * cote} ${Atelier.yOp(pose, cote, trait.rangee) + cote}H${trait.finX * cote}" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".45"/>`
      );
    // la potence verticale de la division
    if (pose.barre !== undefined)
      morceaux.push(
        `<path d="M${pose.barre * cote} ${Atelier.yOp(pose, cote, pose.rangeesRetenue)}V${Atelier.hOp(pose, cote)}" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".45"/>`
      );
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine un schéma en barres. */
  barres(e) {
    const morceaux = [],
      taillePolice = 4.2,
      largeurUtile = e.w - 0.4,
      departX = 0.2,
      h = 9,
      /** Une étiquette centrée ; le « ? » s'écrit plus gros et en gras. */
      etiquette = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ texte) => {
        const question = texte === "?";
        return (
          `<text x="${x}" y="${y}" text-anchor="middle" font-size="${question ? taillePolice * 1.2 : taillePolice}" ` +
          `font-weight="${question ? 700 : 400}" font-family="Glacis Lecture">${esc(texte)}</text>`
        );
      };
    /** Une barre et son étiquette ; en pointillé (fond blanc) pour l'écart d'une comparaison. */
    const boite = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ w,
      /** @type {string} */ couleurBoite,
      /** @type {string} */ texte,
      poin = false
    ) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${poin ? COULEURS_ATELIER.papier : couleurBoite}" ` +
      `stroke="${COULEURS_ATELIER.noir}" ` +
      `stroke-width=".3"${poin ? ' stroke-dasharray="1 .8"' : ""}/>` +
      etiquette(x + w / 2, y + h / 2 + 1.5, texte);
    // modèle « comparaison » : une barre longue, une barre courte et, en pointillé, l'écart qui les sépare
    if (e.modele === "comparaison") {
      const [valeurHaut, valeurBas] = Atelier.valeursComparees(e);
      // la barre du bas garde au moins 15 % de la largeur pour rester visible
      const largeurBas = Math.max(largeurUtile * 0.15, (largeurUtile * valeurBas) / valeurHaut);
      morceaux.push(
        boite(departX, 1, largeurUtile, Atelier.TEINTES[0], e.haut),
        boite(departX, 14, largeurBas, Atelier.TEINTES[1], e.bas),
        boite(departX + largeurBas, 14, largeurUtile - largeurBas, "", e.ecart, true)
      );
      return Atelier.svgmm(e, morceaux.join(""));
    }
    // autres modèles : des parts égales (même nom répété) ou les parts listées, séparées par « ; »
    const egales = e.modele === "egales",
      noms = egales
        ? Array(Atelier.bornes(Math.round(+e.nbp || 4), 1, 12)).fill(e.part || "?")
        : String(e.parts ?? "?").split(/\s*;\s*/);
    let valeurs = noms.map(egales ? () => 1 : Atelier.valeurBarre);
    const total = Atelier.valeurBarre(e.total),
      connues = /** @type {number[]} */ (valeurs.filter(valeur => valeur !== null)),
      inc = valeurs.length - connues.length,
      somme = connues.reduce((cumul, connue) => cumul + connue, 0);
    // une part inconnue (?) prend sa part de ce qui reste du total, sinon la moyenne des parts connues
    if (inc) {
      const moyenne = connues.length ? somme / connues.length : 1;
      const partInconnue = total !== null && total > somme ? (total - somme) / inc : moyenne;
      valeurs = valeurs.map(valeur => valeur ?? partInconnue);
    }
    const parts = /** @type {number[]} */ (valeurs),
      sommeValeurs = parts.reduce((cumul, valeur) => cumul + valeur, 0);
    // aucune part sous 10 % de la somme, pour y écrire son nom
    const largeurs = parts.map(valeur => Math.max(valeur, sommeValeurs * 0.1));
    const sommeFinale = largeurs.reduce((cumul, valeur) => cumul + valeur, 0);
    // les parts côte à côte, de largeur proportionnelle à leur valeur
    let x = departX;
    largeurs.forEach((valeur, i) => {
      const w = (largeurUtile * valeur) / sommeFinale;
      morceaux.push(boite(x, 7, w, egales ? Atelier.TEINTES[0] : Atelier.TEINTES[i % Atelier.TEINTES.length], noms[i]));
      x += w;
    });
    // le crochet du total, au-dessus des parts
    morceaux.push(
      `<path d="M${departX} 6V4H${departX + largeurUtile}V6" fill="none" stroke="${COULEURS_ATELIER.noir}" ` +
        `stroke-width=".3"/>` +
        etiquette(departX + largeurUtile / 2, 3.2, e.total)
    );
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine le matériel de numération. */
  materiel(e) {
    const cote = e.cote,
      geometrie = Atelier.geoMat(e),
      morceaux = [];
    for (const piece of geometrie.P) {
      if (piece.k === "case")
        morceaux.push(
          `<rect x="${piece.x}" y="${piece.y}" width="${cote}" height="${cote}" fill="${COULEURS_ATELIER.papier}" ` +
            `stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>` +
            (piece.plein
              ? `<circle cx="${piece.x + cote / 2}" cy="${piece.y + cote / 2}" r="${cote * 0.33}" fill="${COULEURS_ATELIER.encreRouge}"/>`
              : "")
        );
      else if (piece.k === "jeton")
        morceaux.push(
          `<circle cx="${piece.x + cote / 2}" cy="${piece.y + cote / 2}" r="${cote / 2 - 0.15}" ` +
            `fill="${COULEURS_DU_MATERIEL.jeton}" stroke="${COULEURS_ATELIER.noir}" stroke-width=".25"/>`
        );
      else {
        const w = piece.k === "plaque" ? 10 * cote : cote,
          h = piece.k === "cube" ? cote : 10 * cote;
        morceaux.push(
          `<rect x="${piece.x}" y="${piece.y}" width="${w}" height="${h}" fill="${COULEURS_DU_MATERIEL[/** @type {keyof typeof COULEURS_DU_MATERIEL} */ (piece.k)]}" ` +
            `stroke="${COULEURS_ATELIER.noir}" stroke-width=".3"/>`
        );
        if (piece.k !== "cube") morceaux.push(graduationsDeLaPiece(piece, cote, w, h));
      }
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine une horloge. */
  horloge(e) {
    const diametre = e.w,
      rayon = diametre / 2 - 0.4,
      centre = diametre / 2,
      morceaux = [
        `<circle cx="${centre}" cy="${centre}" r="${rayon}" fill="${COULEURS_ATELIER.papier}" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".55"/>`,
      ],
      point = (/** @type {number} */ angle, /** @type {number} */ distance) => [
        centre + distance * Math.sin(angle),
        centre - distance * Math.cos(angle),
      ];
    // 60 graduations, plus longues et plus épaisses toutes les 5 (les heures)
    for (let i = 0; i < 60; i++) {
      const angle = (i * Math.PI) / 30,
        grande = i % 5 === 0,
        [x1, y1] = point(angle, rayon * (grande ? 0.86 : 0.92)),
        [x2, y2] = point(angle, rayon * 0.97);
      morceaux.push(
        `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${COULEURS_ATELIER.noir}" stroke-width="${grande ? 0.45 : 0.2}"/>`
      );
    }
    // les chiffres des heures, de 1 à 12
    if (e.chiffres)
      for (let i = 1; i <= 12; i++) {
        const [x, y] = point((i * Math.PI) / 6, rayon * 0.7);
        morceaux.push(
          `<text x="${x}" y="${y + rayon * 0.075}" text-anchor="middle" font-size="${rayon * 0.21}" ` +
            `font-family="Glacis Lecture">${i}</text>`
        );
      }
    // les minutes de 5 en 5, en bleu, à l'intérieur des heures
    if (e.minutes)
      for (let i = 5; i <= 60; i += 5) {
        const [x, y] = point((i * Math.PI) / 30, rayon * 0.48);
        morceaux.push(
          `<text x="${x}" y="${y + rayon * 0.04}" text-anchor="middle" font-size="${rayon * 0.11}" ` +
            `font-family="Glacis Lecture" fill="${COULEURS_ATELIER.encreBleue}">${i}</text>`
        );
      }
    // les aiguilles ; celle des heures avance avec les minutes, comme sur une vraie horloge
    if (e.aiguilles) {
      const [heures, minutes] = Atelier.lireHeure(e.heure),
        [minuteX, minuteY] = point((minutes * Math.PI) / 30, rayon * 0.8),
        [heureX, heureY] = point((((heures % 12) + minutes / 60) * Math.PI) / 6, rayon * 0.5);
      morceaux.push(
        `<path d="M${centre} ${centre}L${heureX} ${heureY}" stroke="${COULEURS_ATELIER.noir}" ` +
          `stroke-width="${Math.max(0.9, rayon * 0.07)}" stroke-linecap="round"/>` +
          `<path d="M${centre} ${centre}L${minuteX} ${minuteY}" stroke="${COULEURS_ATELIER.noir}" ` +
          `stroke-width="${Math.max(0.5, rayon * 0.035)}" stroke-linecap="round"/>`
      );
    }
    morceaux.push(
      `<circle cx="${centre}" cy="${centre}" r="${Math.max(0.6, rayon * 0.05)}" fill="${COULEURS_ATELIER.noir}"/>`
    );
    // l'affichage numérique sous l'horloge : l'heure écrite, ou des pointillés à remplir
    if (e.numerique !== "aucun") {
      const [heures, minutes] = Atelier.lireHeure(e.heure),
        y = diametre + 2,
        w = Math.min(diametre, 28),
        x = (diametre - w) / 2;
      const heureEcrite =
        e.numerique === "heure" ? `${heures} h ${String(minutes).padStart(2, "0")}` : "...... h ......";
      morceaux.push(
        `<rect x="${x}" y="${y}" width="${w}" height="8" rx="1.2" fill="${COULEURS_ATELIER.papier}" ` +
          `stroke="${COULEURS_ATELIER.noir}" stroke-width=".35"/>` +
          `<text x="${diametre / 2}" y="${y + 5.8}" text-anchor="middle" font-size="5" ` +
          `font-family="Glacis Lecture">${heureEcrite}</text>`
      );
    }
    return Atelier.svgmm(e, morceaux.join(""));
  },
  /** Dessine des pièces et des billets. */
  monnaie(e) {
    return Atelier.svgmm(
      e,
      Atelier.placerMonnaie(e)
        .items.map(
          (/** @type {{ valeur: number, x: number, y: number, w: number, h: number }} */ piece) =>
            `<image href="${IMAGES_DE_MONNAIE[piece.valeur]}" x="${piece.x}" y="${piece.y}" width="${piece.w}" ` +
            `height="${piece.h}" preserveAspectRatio="none"/>`
        )
        .join("")
    );
  },
};

const PARTIE_DES_NOMBRES = {
  /** Les fonds de couleur des cases d'une opération posée (la rangée des retenues est plus basse).
   *  @returns {string[]} */
  fondsDOperation(
    /** @type {ElementDeSorte<"operation">} */ e,
    /** @type {import('./atelier.js').PoseAtelier} */ pose,
    /** @type {number} */ cote
  ) {
    const morceaux = [];
    for (const [k, valeur] of Object.entries(e.fonds || {})) {
      const [rangee, colonne] = k.split(",").map(Number),
        fond = TexteRiche.couleur(valeur);
      if (!fond || rangee >= pose.rangees || colonne >= pose.colonnes) continue;
      const hauteur = rangee < pose.rangeesRetenue ? cote * 0.55 : cote;
      morceaux.push(
        `<rect x="${colonne * cote}" y="${Atelier.yOp(pose, cote, rangee)}" width="${cote}" height="${hauteur}" ` +
          `fill="${fond}"/>`
      );
    }
    return morceaux;
  },
  /** Le quadrillage d'une opération posée, sans case sur la colonne de la potence d'une division.
   *  @returns {string[]} */
  grilleDOperation(
    /** @type {import('./atelier.js').PoseAtelier} */ pose,
    /** @type {number} */ cote,
    /** @type {number} */ premiereColonne
  ) {
    const morceaux = [],
      styleGrille = `stroke="${COULEURS_ATELIER.traitPale}" stroke-width=".15"`;
    for (let rangee = 0; rangee < pose.rangees; rangee++) {
      const y = Atelier.yOp(pose, cote, rangee),
        hauteurRangee = rangee < pose.rangeesRetenue ? cote * 0.55 : cote;
      for (let k = premiereColonne; k < pose.colonnes; k++)
        if (pose.barre === undefined || Math.abs(k - (pose.barre - 0.5)) > 0.1)
          morceaux.push(
            `<rect x="${k * cote}" y="${y}" width="${cote}" height="${hauteurRangee}" fill="none" ${styleGrille}/>`
          );
    }
    return morceaux;
  },
  /** Les deux valeurs d'une comparaison en barres : celle qui manque se déduit de l'écart ; absentes ou
   *  incohérentes, on dessine quand même un schéma lisible (10 et 6). @returns {number[]} */
  valeursComparees(/** @type {ElementDeSorte<"barres">} */ e) {
    let valeurHaut = Atelier.valeurBarre(e.haut),
      valeurBas = Atelier.valeurBarre(e.bas);
    const ecart = Atelier.valeurBarre(e.ecart);
    if (valeurHaut === null && valeurBas !== null && ecart !== null) valeurHaut = valeurBas + ecart;
    if (valeurBas === null && valeurHaut !== null && ecart !== null) valeurBas = valeurHaut - ecart;
    if (valeurHaut === null || valeurBas === null || valeurBas <= 0 || valeurBas >= valeurHaut) return [10, 6];
    return [valeurHaut, valeurBas];
  },
};
Atelier.declarerPartie(PARTIE_DES_NOMBRES);
/** Les membres des dessins de nombres (« Atelier » entier : atelier.js). @typedef {typeof PARTIE_DES_NOMBRES} MembresDesDessinsDeNombres */

export { DESSINS_DES_NOMBRES };

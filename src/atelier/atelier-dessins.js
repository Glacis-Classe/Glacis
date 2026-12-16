/* Atelier, dessins : le dessin de chaque type d'élément et de chaque page, à l'écran comme à l'impression.
   Couche : fonctions (atelier/), partie de Atelier (voir atelier.js). Emploie coeur/temps.js (esc), coeur/monnaie-images.js,
     texte-riche.js et imagier.js.
   Données : rien ne s'enregistre ici : chaque fonction rend du HTML ou du SVG (en millimètres) d'après un élément.
   Accroches : ajoute ses membres à Atelier (declarerPartie) ; Atelier.DESSIN[type] rend l'élément d'un type, les icônes se
     calent près de leur consigne (aimant). */
import { esc, html } from "../coeur/page.js";
import { MONNAIE_IMG } from "../coeur/monnaie-images.js";
import { TexteRiche } from "./texte-riche.js";
import { Imagier } from "./imagier.js";
import { Atelier } from "./atelier.js";

/* l'inclinaison du fléau de la balance (en degrés) selon le côté qui penche */
const ANGLES_DE_LA_BALANCE = new Map([
  ["gauche", -7],
  ["droite", 7],
]);

Atelier.declarerPartie({
  DESSIN: {
    /** Dessine des lignes d'écriture (Seyès). */
    seyes(e) {
      const pasLigne = e.pas,
        morceaux = [];
      for (let y = 0, i = 0; y <= e.h + 0.01; y += pasLigne, i++) {
        const gros = i % 4 === 3;
        morceaux.push(
          `<path d="M0 ${y}H${e.w}" stroke="${gros ? "#4a6fc0" : "#9db2e0"}" stroke-width="${gros ? 0.28 : 0.12}"/>`
        );
      }
      if (e.vert)
        for (let x = 0; x <= e.w + 0.01; x += 4 * pasLigne)
          morceaux.push(`<path d="M${x} 0V${e.h}" stroke="#9db2e0" stroke-width=".12"/>`);
      const taillePolice = pasLigne / Atelier.ratioX;
      for (let k = 0; k < Atelier.nbLignes(e); k++) {
        const ligne = e.lignes?.[k];
        if (!ligne?.texte) continue;
        const styleLigne = ligne.style || e.style;
        const pointilles =
          `fill="none" stroke="#6b7684" stroke-width="${Math.max(0.2, pasLigne * 0.09)}" ` +
          `stroke-dasharray="${pasLigne * 0.3} ${pasLigne * 0.22}" stroke-linecap="round"`;
        const couleurPleine = styleLigne === "plein" ? "#1f2a44" : "#c3cad3";
        const traitLigne = styleLigne === "pointille" ? pointilles : `fill="${couleurPleine}"`;
        morceaux.push(
          `<text x="${4 * pasLigne + 1}" y="${(4 * k + 3) * pasLigne}" font-family="Marelle" font-size="${taillePolice}" xml:space="preserve" ${traitLigne}>${esc(ligne.texte)}</text>`
        );
      }
      return Atelier.svgmm(e, morceaux.join(""));
    },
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
          `<path d="M${departX - 2} ${y}H${e.w - 1.5}M${e.w - 4} ${y - 1.7}l2.5 1.7-2.5 1.7" fill="none" stroke="#111" stroke-width=".4" stroke-linecap="round"/>`,
        ];
      for (let i = 0; i <= nombreGraduations; i++) {
        const valeur = Math.round((e.de + i * pas) * 1000) / 1000,
          x = departX + i * ecartGraduation,
          grande = !e.etiq || i % e.etiq === 0,
          texte = Atelier.nombreEcrit(valeur),
          largeurCase = Math.max(6.4, texte.length * 2.3),
          taillePolice = Math.min(4.2, (ecartGraduation * (e.etiq || 1) * 1.5) / Math.max(2, texte.length));
        morceaux.push(
          `<path d="M${x} ${y - (grande ? 2 : 1.3)}V${y + (grande ? 2 : 1.3)}" stroke="#111" stroke-width=".35"/>`
        );
        const largeurVide = Math.min(largeurCase, ecartGraduation * 0.9);
        if (vides.some(vide => Math.abs(vide - valeur) < 1e-6))
          morceaux.push(
            `<rect x="${x - largeurVide / 2}" y="${y + 3.2}" width="${largeurVide}" height="6.4" rx=".8" ` +
              `fill="#fff" stroke="#111" stroke-width=".3"/>`
          );
        else if (e.etiq && i % e.etiq === 0)
          morceaux.push(
            `<text x="${x}" y="${y + 7.8}" text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture">${esc(texte)}</text>`
          );
      }
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine un tableau de nombres. */
    tabnombres(e) {
      const cote = e.w / 10,
        vides = Atelier.nombres(e.vides),
        morceaux = [];
      for (let rangee = 0; rangee < e.lignes; rangee++)
        for (let k = 0; k < 10; k++) {
          const valeur = e.de + rangee * 10 + k;
          morceaux.push(
            `<rect x="${k * cote}" y="${rangee * cote}" width="${cote}" height="${cote}" fill="#fff" stroke="#111" stroke-width=".3"/>`
          );
          if (!vides.includes(valeur))
            morceaux.push(
              `<text x="${k * cote + cote / 2}" y="${rangee * cote + cote * 0.66}" text-anchor="middle" font-size="${cote * (valeur > 99 ? 0.36 : 0.46)}" font-family="Glacis Lecture">${valeur}</text>`
            );
        }
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine un tableau de numération. */
    numeration(e) {
      const colonnes = [...e.rangs],
        largeurCol = e.w / colonnes.length,
        hauteurTitre = 8,
        hauteurRangee = (e.h - hauteurTitre) / e.lignes,
        couleursRang = { m: "#e07a26", c: "#2a8f51", d: "#d23b3b", u: "#2f6fd6" },
        nomsRang = { m: "milliers", c: "centaines", d: "dizaines", u: "unités" },
        morceaux = [];
      colonnes.forEach((cleRang, i) => {
        const fondTitre = e.couleurs ? couleursRang[cleRang] : "#fff",
          encre = e.couleurs ? "#fff" : "#111",
          nomDuRang = largeurCol > 18 ? nomsRang[cleRang] : cleRang;
        morceaux.push(
          `<rect x="${i * largeurCol}" y="0" width="${largeurCol}" height="${hauteurTitre}" fill="${fondTitre}" ` +
            `stroke="#111" stroke-width=".35"/>` +
            `<text x="${i * largeurCol + largeurCol / 2}" y="5.4" text-anchor="middle" font-size="3.3" ` +
            `font-weight="700" font-family="Glacis Lecture" fill="${encre}">${nomDuRang}</text>`
        );
        for (let rangee = 0; rangee < e.lignes; rangee++)
          morceaux.push(
            `<rect x="${i * largeurCol}" y="${hauteurTitre + rangee * hauteurRangee}" width="${largeurCol}" height="${hauteurRangee}" fill="#fff" stroke="#111" stroke-width=".35"/>`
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
      const bout = cote => [centreX + cote * bras * Math.cos(rad), hautBras + cote * bras * Math.sin(rad)],
        /** Dessine un plateau de la balance et son contenu. */
        plat = (cote, texte) => {
          const [x, y] = bout(cote),
            plateauY = y + e.h * 0.22,
            taillePolice = Math.min(
              5,
              hauteurPlateau * 0.5,
              (largeurPlateau * 1.7) / Math.max(4, String(texte).length)
            );
          return (
            `<path d="M${x} ${y}L${x - largeurPlateau / 2} ${plateauY}M${x} ${y}L${x + largeurPlateau / 2} ${plateauY}" stroke="#111" stroke-width=".3"/>` +
            `<rect x="${x - largeurPlateau / 2}" y="${plateauY}" width="${largeurPlateau}" height="${hauteurPlateau}" rx="1.2" fill="#fff" stroke="#111" stroke-width=".4"/>` +
            `<text x="${x}" y="${plateauY + hauteurPlateau / 2 + taillePolice * 0.35}" text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture">${esc(texte)}</text>`
          );
        };
      const [gaucheX, gaucheY] = bout(-1),
        [dx, dy] = bout(1);
      return Atelier.svgmm(
        e,
        `<path d="M${centreX} ${hautBras}V${e.h - 2.5}M${centreX - 8} ${e.h - 1}h16l-3-2.5h-10z" fill="#fff" stroke="#111" stroke-width=".5" stroke-linejoin="round"/>` +
          `<path d="M${gaucheX} ${gaucheY}L${dx} ${dy}" stroke="#111" stroke-width=".7" stroke-linecap="round"/>` +
          `<circle cx="${centreX}" cy="${hautBras}" r="1.3" fill="#111"/>${plat(-1, e.gauche)}${plat(1, e.droite)}`
      );
    },
    /** Dessine une figure géométrique. */
    figure(e) {
      const styleForme = `fill="none" stroke="#111" stroke-width=".4" stroke-linejoin="round"`,
        forme = e.forme,
        enCm = valeur => String(Math.round(valeur) / 10).replace(".", ",") + " cm",
        sommets = Atelier.sommets(e);
      const corps = Atelier.contourDeFigure(e, sommets, styleForme);
      const extra = Atelier.figureExtra(e, sommets);
      const cotes =
        !e.cotes || !["carre", "triangle", "segment", "cercle"].includes(forme) ? "" : Atelier.cotesDeFigure(e, enCm);
      return Atelier.svgmm(e, corps + cotes + extra);
    },
    /** Dessine un quadrillage. */
    quadrillage(e) {
      const morceaux = [];
      if (e.style === "points") {
        for (let x = 0; x <= e.w + 0.01; x += e.pas)
          for (let y = 0; y <= e.h + 0.01; y += e.pas) morceaux.push(`<circle cx="${x}" cy="${y}" r=".35"/>`);
        morceaux.unshift('<g fill="#5b6573">');
        morceaux.push("</g>");
      } else {
        for (let x = 0; x <= e.w + 0.01; x += e.pas) morceaux.push(`<path d="M${x} 0V${e.h}"/>`);
        for (let y = 0; y <= e.h + 0.01; y += e.pas) morceaux.push(`<path d="M0 ${y}H${e.w}"/>`);
        morceaux.unshift('<g stroke="#7d8794" stroke-width=".2">');
        morceaux.push("</g>");
      }
      if (e.axe === "vertical") {
        const x = Math.round(e.w / 2 / e.pas) * e.pas;
        morceaux.push(`<path d="M${x} 0V${e.h}" stroke="#d23b3b" stroke-width=".45" stroke-dasharray="2 1.2"/>`);
      }
      if (e.axe === "horizontal") {
        const y = Math.round(e.h / 2 / e.pas) * e.pas;
        morceaux.push(`<path d="M0 ${y}H${e.w}" stroke="#d23b3b" stroke-width=".45" stroke-dasharray="2 1.2"/>`);
      }
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine un tableau. */
    tableau(e) {
      const x = Atelier.colsTab(e),
        hauteurLigne = e.h / e.lignes;
      let h = `<table class="atTab" style="font-size:${+e.taille || 12}pt;color:#111"><colgroup>${x
        .slice(1)
        .map((valeur, indice) => `<col style="width:${valeur - x[indice]}mm">`)
        .join("")}</colgroup>`;
      for (let rangee = 0; rangee < e.lignes; rangee++) {
        h += `<tr style="height:${hauteurLigne}mm">`;
        for (let k = 0; k < e.colonnes; k++) {
          const estTitre = (e.entete && rangee === 0) || (e.titres1 && k === 0);
          const fond = TexteRiche.couleur(e.fonds?.[rangee + "," + k]) || (estTitre ? "#e6ecf8" : "#fff");
          h +=
            `<td style="background:${fond};font-weight:${estTitre || e.gras ? 700 : 400};` +
            `text-align:${Atelier.alignCase(e, rangee, k)}">` +
            `<span class="atTxtC">${esc(e.cases?.[rangee]?.[k] || "")}</span></td>`;
        }
        h += "</tr>";
      }
      return h + "</table>";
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
      for (const x of pose.C)
        morceaux.push(
          `<text x="${(x.col + 0.5) * cote}" y="${Atelier.yOp(pose, cote, x.row) + cote * 0.76}" ` +
            `text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture"` +
            `${x.gris ? ' fill="#8a94a3"' : ""}>${x.chiffre}</text>`
        );
      for (const virgule of pose.V)
        morceaux.push(
          `<text x="${(virgule.col + 1) * cote}" y="${Atelier.yOp(pose, cote, virgule.row) + cote * 0.84}" text-anchor="middle" font-size="${taillePolice}" font-family="Glacis Lecture">,</text>`
        );
      // les traits horizontaux, tracés au bas de leur rangée
      for (const trait of pose.T)
        morceaux.push(
          `<path d="M${trait.debutX * cote} ${Atelier.yOp(pose, cote, trait.row) + cote}H${trait.finX * cote}" stroke="#111" stroke-width=".45"/>`
        );
      // la potence verticale de la division
      if (pose.barre !== undefined)
        morceaux.push(
          `<path d="M${pose.barre * cote} ${Atelier.yOp(pose, cote, pose.rangeesRetenue)}V${Atelier.hOp(pose, cote)}" stroke="#111" stroke-width=".45"/>`
        );
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine une zone de réponse. */
    reponse(e) {
      const morceaux = [],
        largeurLibelle = Atelier.largeurEtiquette(e),
        y1 = e.esp - 1.4;
      if (e.label)
        morceaux.push(
          `<text x="0" y="${y1 - 0.3}" font-size="${(13 * 25.4) / 72}" font-family="Glacis Lecture">${esc(e.label)}</text>`
        );
      if (e.forme === "cases") {
        const espace = e.esp;
        for (let i = 0; i < e.nbc; i++)
          morceaux.push(
            `<rect x="${largeurLibelle + i * (espace + 2) + 0.3}" y=".3" width="${espace - 0.6}" height="${espace - 0.6}" rx=".8" fill="#fff" stroke="#111" stroke-width=".3"/>`
          );
      } else {
        const styleTrait =
          e.style === "plein"
            ? `stroke="#596575" stroke-width=".25"`
            : `stroke="#596575" stroke-width=".4" stroke-dasharray="0 1.3" stroke-linecap="round"`;
        for (let k = 0; k < e.n; k++)
          morceaux.push(`<path d="M${k === 0 ? largeurLibelle : 0} ${(k + 1) * e.esp - 1.4}H${e.w}" ${styleTrait}/>`);
      }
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
        etiquette = (x, y, texte) => {
          const question = texte === "?";
          return (
            `<text x="${x}" y="${y}" text-anchor="middle" font-size="${question ? taillePolice * 1.2 : taillePolice}" ` +
            `font-weight="${question ? 700 : 400}" font-family="Glacis Lecture">${esc(texte)}</text>`
          );
        };
      /** Une barre et son étiquette ; en pointillé (fond blanc) pour l'écart d'une comparaison. */
      const boite = (x, y, w, couleurBoite, texte, poin) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${poin ? "#fff" : couleurBoite}" stroke="#111" ` +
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
        connues = valeurs.filter(valeur => valeur !== null),
        inc = valeurs.length - connues.length,
        somme = connues.reduce((cumul, connue) => cumul + connue, 0);
      // une part inconnue (?) prend sa part de ce qui reste du total, sinon la moyenne des parts connues
      if (inc) {
        const moyenne = connues.length ? somme / connues.length : 1;
        const partInconnue = total !== null && total > somme ? (total - somme) / inc : moyenne;
        valeurs = valeurs.map(valeur => valeur ?? partInconnue);
      }
      const sommeValeurs = valeurs.reduce((cumul, valeur) => cumul + valeur, 0);
      // aucune part sous 10 % de la somme, pour y écrire son nom
      valeurs = valeurs.map(valeur => Math.max(valeur, sommeValeurs * 0.1));
      const sommeFinale = valeurs.reduce((cumul, valeur) => cumul + valeur, 0);
      // les parts côte à côte, de largeur proportionnelle à leur valeur
      let x = departX;
      valeurs.forEach((valeur, i) => {
        const w = (largeurUtile * valeur) / sommeFinale;
        morceaux.push(
          boite(x, 7, w, egales ? Atelier.TEINTES[0] : Atelier.TEINTES[i % Atelier.TEINTES.length], noms[i])
        );
        x += w;
      });
      // le crochet du total, au-dessus des parts
      morceaux.push(
        `<path d="M${departX} 6V4H${departX + largeurUtile}V6" fill="none" stroke="#111" stroke-width=".3"/>` +
          etiquette(departX + largeurUtile / 2, 3.2, e.total)
      );
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine le matériel de numération. */
    materiel(e) {
      const cote = e.cote,
        geometrie = Atelier.geoMat(e),
        morceaux = [],
        couleursPieces = { plaque: "#d8efe0", barre: "#f6d6d3", cube: "#dbe5fb" };
      for (const piece of geometrie.P) {
        if (piece.k === "case")
          morceaux.push(
            `<rect x="${piece.x}" y="${piece.y}" width="${cote}" height="${cote}" fill="#fff" stroke="#111" stroke-width=".3"/>` +
              (piece.plein
                ? `<circle cx="${piece.x + cote / 2}" cy="${piece.y + cote / 2}" r="${cote * 0.33}" fill="#d23b3b"/>`
                : "")
          );
        else if (piece.k === "jeton")
          morceaux.push(
            `<circle cx="${piece.x + cote / 2}" cy="${piece.y + cote / 2}" r="${cote / 2 - 0.15}" fill="#f0c54a" stroke="#111" stroke-width=".25"/>`
          );
        else {
          const w = piece.k === "plaque" ? 10 * cote : cote,
            h = piece.k === "cube" ? cote : 10 * cote;
          morceaux.push(
            `<rect x="${piece.x}" y="${piece.y}" width="${w}" height="${h}" fill="${couleursPieces[piece.k]}" stroke="#111" stroke-width=".3"/>`
          );
          if (piece.k !== "cube") {
            const lignesCube = [];
            for (let i = 1; i < 10; i++) {
              lignesCube.push(`M${piece.x} ${piece.y + i * cote}h${w}`);
              if (piece.k === "plaque") lignesCube.push(`M${piece.x + i * cote} ${piece.y}v${h}`);
            }
            morceaux.push(`<path d="${lignesCube.join("")}" stroke="#111" stroke-width=".12"/>`);
          }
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
          `<circle cx="${centre}" cy="${centre}" r="${rayon}" fill="#fff" stroke="#111" stroke-width=".55"/>`,
        ],
        point = (angle, distance) => [centre + distance * Math.sin(angle), centre - distance * Math.cos(angle)];
      // 60 graduations, plus longues et plus épaisses toutes les 5 (les heures)
      for (let i = 0; i < 60; i++) {
        const angle = (i * Math.PI) / 30,
          grande = i % 5 === 0,
          [x1, y1] = point(angle, rayon * (grande ? 0.86 : 0.92)),
          [x2, y2] = point(angle, rayon * 0.97);
        morceaux.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#111" stroke-width="${grande ? 0.45 : 0.2}"/>`);
      }
      // les chiffres des heures, de 1 à 12
      if (e.chiffres)
        for (let i = 1; i <= 12; i++) {
          const [x, y] = point((i * Math.PI) / 6, rayon * 0.7);
          morceaux.push(
            `<text x="${x}" y="${y + rayon * 0.075}" text-anchor="middle" font-size="${rayon * 0.21}" font-family="Glacis Lecture">${i}</text>`
          );
        }
      // les minutes de 5 en 5, en bleu, à l'intérieur des heures
      if (e.minutes)
        for (let i = 5; i <= 60; i += 5) {
          const [x, y] = point((i * Math.PI) / 30, rayon * 0.48);
          morceaux.push(
            `<text x="${x}" y="${y + rayon * 0.04}" text-anchor="middle" font-size="${rayon * 0.11}" font-family="Glacis Lecture" fill="#2f4fa8">${i}</text>`
          );
        }
      // les aiguilles ; celle des heures avance avec les minutes, comme sur une vraie horloge
      if (e.aiguilles) {
        const [h, minutes] = Atelier.lireHeure(e.heure),
          [minuteX, minuteY] = point((minutes * Math.PI) / 30, rayon * 0.8),
          [heureX, heureY] = point((((h % 12) + minutes / 60) * Math.PI) / 6, rayon * 0.5);
        morceaux.push(
          `<path d="M${centre} ${centre}L${heureX} ${heureY}" stroke="#111" stroke-width="${Math.max(0.9, rayon * 0.07)}" stroke-linecap="round"/>` +
            `<path d="M${centre} ${centre}L${minuteX} ${minuteY}" stroke="#111" stroke-width="${Math.max(0.5, rayon * 0.035)}" stroke-linecap="round"/>`
        );
      }
      morceaux.push(`<circle cx="${centre}" cy="${centre}" r="${Math.max(0.6, rayon * 0.05)}" fill="#111"/>`);
      // l'affichage numérique sous l'horloge : l'heure écrite, ou des pointillés à remplir
      if (e.numerique !== "aucun") {
        const [h, minutes] = Atelier.lireHeure(e.heure),
          y = diametre + 2,
          w = Math.min(diametre, 28),
          x = (diametre - w) / 2;
        const heureEcrite = e.numerique === "heure" ? `${h} h ${String(minutes).padStart(2, "0")}` : "...... h ......";
        morceaux.push(
          `<rect x="${x}" y="${y}" width="${w}" height="8" rx="1.2" fill="#fff" stroke="#111" stroke-width=".35"/>` +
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
            i =>
              `<image href="${MONNAIE_IMG[i.valeur]}" x="${i.x}" y="${i.y}" width="${i.w}" height="${i.h}" preserveAspectRatio="none"/>`
          )
          .join("")
      );
    },
    /** Dessine une image de l'imagier. */
    dessin(e) {
      const cote = e.w,
        taillePolice = (+e.taille || 14) * 0.3528,
        connu = Imagier.DESSINS[e.nom];
      const cadre =
          `<rect x=".3" y=".3" width="${cote - 0.6}" height="${cote - 0.6}" rx="2" fill="none" ` +
          `stroke="#111" stroke-width=".35"/>`,
        inconnu = '<text x="50" y="64" text-anchor="middle" font-size="40" fill="#999">?</text>',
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
        morceaux = [];
      const largeurGauche = Atelier.colRelier(gauche, e.dessinsAGauche, tailleImage, corps),
        largeurDroite = Atelier.colRelier(droite, e.dessinsADroite, tailleImage, corps),
        pt0 = (x, y) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#111"/>`;
      gauche.forEach((texte, i) => {
        const y = (i + 0.5) * pasLigne;
        morceaux.push(
          Atelier.itemRelier(texte, e.dessinsAGauche, 0, y, tailleImage, taillePolice),
          pt0(largeurGauche + 3, y)
        );
      });
      droite.forEach((texte, i) => {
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
            ? 'stroke="#111" stroke-width=".35"'
            : 'stroke="#111" stroke-width=".3" stroke-dasharray="1.6 1"';
      return Atelier.svgmm(
        e,
        placement.items
          .map(i => {
            const texteY = i.y + placement.hauteurLigne / 2 + placement.taillePolice * 0.35,
              mot = Atelier.txtSvg(i.x + i.w / 2, texteY, i.mot, placement.taillePolice, 'text-anchor="middle"');
            return (
              `<rect x="${i.x + 0.2}" y="${i.y + 0.2}" width="${i.w - 0.4}" height="${placement.hauteurLigne - 0.4}" ` +
              `rx="${e.style === "cadre" ? 1 : 0}" fill="#fff" ${styleTrait}/>${mot}`
            );
          })
          .join("")
      );
    },
    frise(e) {
      const corps = +e.taille || 12;
      return e.modele === "dates" ? Atelier.friseDates(e, corps) : Atelier.friseCases(e, corps);
    },
    /** Dessine un graphique en barres. */
    graphique(e) {
      const donnees = Atelier.donneesGraph(e.donnees),
        corps = +e.taille || 11,
        taillePolice = corps * 0.3528,
        { pas, max } = Atelier.echelleGraph(e, donnees),
        vid = Atelier.liste(e.vides).map(mot => Imagier.norm(mot)),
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
          Atelier.txtSvg(e.w / 2, taillePolice * 1.2, e.titre, taillePolice, 'text-anchor="middle" font-weight="700"')
        );
      // les lignes de l'échelle avec leur valeur ; la ligne du zéro est plus foncée
      for (let valeur = 0; valeur <= max + 1e-9; valeur += pas) {
        const y = ligneBase - (valeur / max) * hauteurUtile;
        morceaux.push(
          `<path d="M${largeurAxe} ${y}H${largeurAxe + largeurUtile}" stroke="${valeur ? "#c9cdd3" : "#111"}" stroke-width="${valeur ? 0.2 : 0.35}"/>`,
          Atelier.txtSvg(
            largeurAxe - 1.2,
            y + taillePolice * 0.3,
            Atelier.nombreEcrit(Math.round(valeur * 100) / 100),
            taillePolice * 0.9,
            'text-anchor="end"'
          )
        );
      }
      morceaux.push(`<path d="M${largeurAxe} ${top - 1}V${ligneBase}" stroke="#111" stroke-width=".35"/>`);
      // une barre par donnée, sauf si le graphique est vierge ou si la donnée est dans « vides » (à tracer par l'élève)
      donnees.forEach((donnee, i) => {
        const centreX = largeurAxe + largeurColonne * (i + 0.5),
          h = (Math.min(donnee.valeur, max) / max) * hauteurUtile;
        if (e.modele !== "vide" && !vid.includes(Imagier.norm(donnee.nom)) && h > 0)
          morceaux.push(
            `<rect x="${centreX - largeurBarre / 2}" y="${ligneBase - h}" width="${largeurBarre}" height="${h}" fill="#bcd0f5" stroke="#111" stroke-width=".3"/>`
          );
        // le libellé est réduit s'il dépasse la largeur de sa colonne
        const largeurLibelle = Atelier.largeurTexte(donnee.nom, corps),
          tailleAjustee =
            largeurLibelle > largeurColonne - 1 ? (taillePolice * (largeurColonne - 1)) / largeurLibelle : taillePolice;
        morceaux.push(
          Atelier.txtSvg(centreX, ligneBase + taillePolice * 1.25, donnee.nom, tailleAjustee, 'text-anchor="middle"')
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
          fond = +e.caseColoriee === i + 1 ? "#fff3a3" : "#fff";
        morceaux.push(
          e.forme === "ronds"
            ? `<circle cx="${x + cote / 2}" cy="${cote / 2}" r="${cote / 2 - 0.3}" fill="${fond}" stroke="#111" stroke-width=".35"/>`
            : `<rect x="${x + 0.2}" y=".2" width="${cote - 0.4}" height="${cote - 0.4}" fill="${fond}" stroke="#111" stroke-width=".35"/>`
        );
      }
      return Atelier.svgmm(e, morceaux.join(""));
    },
    /** Dessine une fraction : disque, droite graduée ou bande partagée. */
    fraction(e) {
      if (e.modele === "disque") return Atelier.svgmm(e, Atelier.fractionDisque(e).join(""));
      if (e.modele === "droite") return Atelier.svgmm(e, Atelier.fractionDroite(e).join(""));
      return Atelier.svgmm(e, Atelier.fractionBande(e).join(""));
    },
    icone(e) {
      return Atelier.ico(e.i, e.couleur);
    },
    image(e) {
      return `<img src="${esc(e.src)}" alt="" draggable="false"${e.enNoirEtBlanc ? ' style="filter:grayscale(1) contrast(1.15)"' : ""}>`;
    },
  },

  /** Le contour d'une figure : cercle, triangle rectangle, segment, carré ou polygone de ses sommets. */
  contourDeFigure(e, sommets, styleForme) {
    if (e.forme === "cercle")
      return `<ellipse cx="${e.w / 2}" cy="${e.h / 2}" rx="${e.w / 2}" ry="${e.h / 2}" ${styleForme}/>`;
    if (e.forme === "triangle") return `<path d="M0 ${e.h}H${e.w}L0 0z" ${styleForme}/>`;
    if (e.forme === "segment")
      return `<path d="M0 ${e.h / 2}H${e.w}M0 ${e.h / 2 - 1.5}v3M${e.w} ${e.h / 2 - 1.5}v3" ${styleForme}/>`;
    if (e.forme === "carre") return `<rect width="${e.w}" height="${e.h}" ${styleForme}/>`;
    return `<path d="M${sommets.map(point => point.join(" ")).join("L")}z" ${styleForme}/>`;
  },
  /** Les longueurs écrites d'une figure : la largeur dessous, la hauteur à droite (sauf segment et cercle). */
  cotesDeFigure(e, enCm) {
    const police = `font-size="3.4" font-family="Glacis Lecture" fill="#596575"`;
    const basY = (e.forme === "segment" ? e.h / 2 : e.h) + 4.3;
    const largeur = `<text x="${e.w / 2}" y="${basY}" text-anchor="middle" ${police}>${enCm(e.w)}</text>`;
    if (e.forme === "segment" || e.forme === "cercle") return largeur;
    return largeur + `<text x="${e.w + 1.5}" y="${e.h / 2 + 1.2}" ${police}>${enCm(e.h)}</text>`;
  },
  /** Les fonds de couleur des cases d'une opération posée (la rangée des retenues est plus basse). */
  fondsDOperation(e, pose, cote) {
    const morceaux = [];
    for (const [k, valeur] of Object.entries(e.fonds || {})) {
      const [rangee, x] = k.split(",").map(Number),
        fond = TexteRiche.couleur(valeur);
      if (!fond || rangee >= pose.rows || x >= pose.cols) continue;
      const hauteur = rangee < pose.rangeesRetenue ? cote * 0.55 : cote;
      morceaux.push(
        `<rect x="${x * cote}" y="${Atelier.yOp(pose, cote, rangee)}" width="${cote}" height="${hauteur}" fill="${fond}"/>`
      );
    }
    return morceaux;
  },
  /** Le quadrillage d'une opération posée, sans case sur la colonne de la potence d'une division. */
  grilleDOperation(pose, cote, premiereColonne) {
    const morceaux = [],
      styleGrille = `stroke="#c3cad3" stroke-width=".15"`;
    for (let rangee = 0; rangee < pose.rows; rangee++) {
      const y = Atelier.yOp(pose, cote, rangee),
        hauteurRangee = rangee < pose.rangeesRetenue ? cote * 0.55 : cote;
      for (let k = premiereColonne; k < pose.cols; k++)
        if (pose.barre === undefined || Math.abs(k - (pose.barre - 0.5)) > 0.1)
          morceaux.push(
            `<rect x="${k * cote}" y="${y}" width="${cote}" height="${hauteurRangee}" fill="none" ${styleGrille}/>`
          );
    }
    return morceaux;
  },
  /** Les deux valeurs d'une comparaison en barres : celle qui manque se déduit de l'écart ; absentes ou
   *  incohérentes, on dessine quand même un schéma lisible (10 et 6). */
  valeursComparees(e) {
    let valeurHaut = Atelier.valeurBarre(e.haut),
      valeurBas = Atelier.valeurBarre(e.bas);
    const ecart = Atelier.valeurBarre(e.ecart);
    if (valeurHaut === null && valeurBas !== null && ecart !== null) valeurHaut = valeurBas + ecart;
    if (valeurBas === null && valeurHaut !== null && ecart !== null) valeurBas = valeurHaut - ecart;
    if (valeurHaut === null || valeurBas === null || valeurBas <= 0 || valeurBas >= valeurHaut) return [10, 6];
    return [valeurHaut, valeurBas];
  },
  /** Fraction en disque : n parts égales dont les k premières sont colorées. */
  fractionDisque(e) {
    const n = e.n,
      k = e.partsColoriees,
      couleurPart = "#bcd0f5",
      morceaux = [],
      styleTrait = `stroke="#111" stroke-width=".35"`;
    const rayon = Math.min(e.w, e.h) / 2 - 0.3,
      centreX = e.w / 2,
      centreY = e.h / 2;
    if (n === 1)
      morceaux.push(
        `<circle cx="${centreX}" cy="${centreY}" r="${rayon}" fill="${k ? couleurPart : "#fff"}" ${styleTrait}/>`
      );
    else
      for (let i = 0; i < n; i++) {
        const angleDebut = (i * 2 * Math.PI) / n,
          angleFin = ((i + 1) * 2 * Math.PI) / n,
          point = angle => `${centreX + rayon * Math.sin(angle)} ${centreY - rayon * Math.cos(angle)}`;
        const grandArc = angleFin - angleDebut > Math.PI ? 1 : 0,
          arc = `A${rayon} ${rayon} 0 ${grandArc} 1 ${point(angleFin)}`;
        morceaux.push(
          `<path d="M${centreX} ${centreY}L${point(angleDebut)}${arc}z" fill="${i < k ? couleurPart : "#fff"}" ` +
            `${styleTrait} stroke-linejoin="round"/>`
        );
      }
    return morceaux;
  },
  /** Fraction sur une droite graduée de 0 à a, partagée en n parts par unité ; les fractions de « vides » sont des
   *  cases à remplir. */
  fractionDroite(e) {
    const n = e.n,
      morceaux = [];
    const departX = 4,
      unite = (e.w - 9) / e.unites,
      y = 5,
      vides = String(e.vides ?? "")
        .split(/[\s;]+/)
        .map(fraction => {
          const [numerateur, denominateur] = fraction.split("/").map(Number);
          return denominateur ? numerateur / denominateur : NaN;
        })
        .filter(Number.isFinite);
    morceaux.push(
      `<path d="M${departX - 2} ${y}H${e.w - 1.5}M${e.w - 4} ${y - 1.7}l2.5 1.7-2.5 1.7" fill="none" stroke="#111" stroke-width=".4" stroke-linecap="round"/>`
    );
    for (let j = 0; j <= e.unites * n; j++) {
      const x = departX + (j * unite) / n,
        ent = j % n === 0;
      morceaux.push(
        `<path d="M${x} ${y - (ent ? 2.2 : 1.3)}V${y + (ent ? 2.2 : 1.3)}" stroke="#111" stroke-width="${ent ? 0.4 : 0.25}"/>`
      );
      if (vides.some(vide => Math.abs(vide - j / n) < 1e-6))
        morceaux.push(
          `<rect x="${x - 4}" y="${y + 3.2}" width="8" height="6.4" rx=".8" fill="#fff" stroke="#111" stroke-width=".3"/>`
        );
      else if (ent)
        morceaux.push(
          `<text x="${x}" y="${y + 7.8}" text-anchor="middle" font-size="4" font-family="Glacis Lecture">${j / n}</text>`
        );
    }
    return morceaux;
  },
  /** Fraction en bande découpée en n parts dont les k premières sont colorées. */
  fractionBande(e) {
    const n = e.n,
      k = e.partsColoriees,
      couleurPart = "#bcd0f5",
      morceaux = [],
      styleTrait = `stroke="#111" stroke-width=".35"`;
    for (let i = 0; i < n; i++)
      morceaux.push(
        `<rect x="${0.2 + (i * (e.w - 0.4)) / n}" y=".2" width="${(e.w - 0.4) / n}" height="${e.h - 0.4}" fill="${i < k ? couleurPart : "#fff"}" ${styleTrait}/>`
      );
    return morceaux;
  },
  /* frise graduée en années : axe, graduations, évènements (traits puis étiquettes) */
  friseDates(e, corps) {
    const taillePolice = corps * 0.3528,
      largeurFleche = 5,
      morceaux = [],
      styleTrait = 'stroke="#111" stroke-width=".35"';
    const debut = +e.de,
      fin = Math.max(+e.jusqua, debut + 1),
      pas = Math.max(+e.pas || 1, (fin - debut) / 300),
      evenements = Atelier.evenements(e.evenements),
      axeY = e.h - taillePolice * 1.4 - 3,
      largeurUtile = e.w - largeurFleche - 2,
      x = valeur => 1 + ((valeur - debut) / (fin - debut)) * largeurUtile,
      pasEtiquette = Math.max(1, +e.etiq || 1);
    morceaux.push(
      `<path d="M0 ${axeY}H${e.w - largeurFleche}" fill="none" ${styleTrait}/><path d="M${e.w - largeurFleche} ${axeY - 2}L${e.w} ${axeY}L${e.w - largeurFleche} ${axeY + 2}Z" fill="#111"/>`
    );
    for (let k = 0; debut + k * pas <= fin + 1e-9; k++) {
      const valeur = debut + k * pas,
        positionX = x(valeur),
        lab = k % pasEtiquette === 0;
      morceaux.push(`<path d="M${positionX} ${axeY - (lab ? 1.8 : 1)}V${axeY + (lab ? 1.8 : 1)}" ${styleTrait}/>`);
      if (lab)
        morceaux.push(
          Atelier.txtSvg(
            positionX,
            axeY + 2.2 + taillePolice,
            Atelier.annee(Math.round(valeur * 100) / 100),
            taillePolice * 0.9,
            'text-anchor="middle"'
          )
        );
    }
    /* les traits d'abord, puis les étiquettes (un trait ne barre pas l'étiquette d'un autre évènement) */
    const nombreNiveaux = evenements.length > 4 ? 3 : 2,
      places = evenements.map((evenement, i) => {
        const positionX = x(evenement.annee),
          boiteY = axeY - 4 - (i % nombreNiveaux) * (taillePolice * 1.6 + 3),
          vide = evenement.texte === "?" || !evenement.texte,
          w = vide ? 26 : Atelier.largeurTexte(evenement.texte, corps) + 3;
        return {
          evenement: evenement,
          X: positionX,
          boiteY: boiteY,
          vide,
          w,
          centreX: Math.max(w / 2, Math.min(e.w - w / 2, positionX)),
        };
      });
    for (const { X: positionX, boiteY: boiteY } of places)
      morceaux.push(
        `<path d="M${positionX} ${axeY}V${boiteY}" fill="none" stroke="#d23b3b" stroke-width=".35"/><circle cx="${positionX}" cy="${axeY}" r="1" fill="#d23b3b"/>`
      );
    places.forEach(({ evenement: evenement, boiteY: boiteY, vide, w, centreX: centreX }) => {
      const hauteurVide = Math.max(7, taillePolice * 1.5),
        hauteur = taillePolice * 1.5;
      const caseVide =
        `<rect x="${centreX - w / 2}" y="${boiteY - hauteurVide}" width="${w}" height="${hauteurVide}" fill="#fff" ` +
        `stroke="#111" stroke-width=".3" stroke-dasharray="1.2 .8"/>`;
      const texte = () =>
        Atelier.txtSvg(centreX, boiteY - taillePolice * 0.4, evenement.texte, taillePolice, 'text-anchor="middle"');
      morceaux.push(
        vide
          ? caseVide
          : `<rect x="${centreX - w / 2}" y="${boiteY - hauteur}" width="${w}" height="${hauteur}" rx="1" ` +
              `fill="#fff3a3" stroke="none"/>${texte()}`
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },

  /* frise en cases : une case par étape, bornes graduées dessous */
  friseCases(e, corps) {
    const taillePolice = corps * 0.3528,
      largeurFleche = 5,
      morceaux = [],
      styleTrait = 'stroke="#111" stroke-width=".35"';
    const cases = Atelier.liste(e.cases),
      n = Math.max(1, cases.length),
      vid = Atelier.nombres(e.vides),
      hauteurCase = Math.max(8, taillePolice * 2.4),
      hautCases = 1.5,
      largeurUtile = e.w - largeurFleche,
      largeurCase = largeurUtile / n,
      bornes = Atelier.liste(e.bornes);
    // une case colorée par étape ; sa phrase est réduite pour tenir, et omise pour les cases « vides » à remplir
    cases.forEach((texte, i) => {
      morceaux.push(
        `<rect x="${i * largeurCase}" y="${hautCases}" width="${largeurCase}" height="${hauteurCase}" fill="${Atelier.PASTEL[i % 6]}" ${styleTrait}/>`
      );
      if (!vid.includes(i + 1)) {
        const largeurLibelle = Atelier.largeurTexte(texte, corps),
          tailleAjustee =
            largeurLibelle > largeurCase - 1.5 ? (taillePolice * (largeurCase - 1.5)) / largeurLibelle : taillePolice;
        morceaux.push(
          Atelier.txtSvg(
            i * largeurCase + largeurCase / 2,
            hautCases + hauteurCase / 2 + tailleAjustee * 0.35,
            texte,
            tailleAjustee,
            'text-anchor="middle"'
          )
        );
      }
    });
    // la pointe de flèche au bout de la frise
    morceaux.push(
      `<path d="M${largeurUtile} ${hautCases - 1.5}L${e.w} ${hautCases + hauteurCase / 2}L${largeurUtile} ${hautCases + hauteurCase + 1.5}Z" fill="${Atelier.PASTEL[(n - 1) % 6]}" ${styleTrait}/>`
    );
    // avec n + 1 bornes, la première est au début de la frise ; sinon la borne n° i marque la fin de la case n° i
    const rangs = bornes.length === n + 1 ? bornes.map((_, indice) => indice) : bornes.map((_, indice) => indice + 1);
    // les bornes graduées sous la frise ; collées au bord, elles s'alignent vers l'intérieur pour ne pas sortir de la page
    bornes.forEach((texte, i) => {
      const positionX = rangs[i] * largeurCase;
      morceaux.push(
        `<path d="M${positionX} ${hautCases + hauteurCase}v2.2" ${styleTrait}/>`,
        Atelier.txtSvg(
          Math.max(0, Math.min(e.w, positionX)),
          hautCases + hauteurCase + 2.4 + taillePolice * 0.85,
          texte,
          taillePolice * 0.85,
          `text-anchor="${Atelier.ancrageDeBorne(positionX, largeurUtile)}"`
        )
      );
    });
    return Atelier.svgmm(e, morceaux.join(""));
  },

  /* une borne collée au bord de la frise s'aligne vers l'intérieur */
  ancrageDeBorne(positionX, largeurUtile) {
    if (positionX < 1) return "start";
    return positionX > largeurUtile - 1 ? "end" : "middle";
  },

  estTexte: e => e.type === "texte" || e.type === "consigne",

  /* les éléments qui contiennent des mots, en dehors des textes : leur mise en forme vaut pour tous leurs mots (29 novembre
     2026) */
  MOTS: [
    "tableau",
    "reponse",
    "barres",
    "balance",
    "dessin",
    "relier",
    "etiquettes",
    "frise",
    "graphique",
    "droite",
    "tabnombres",
    "numeration",
  ],
  aMots: e => !!e && Atelier.MOTS.includes(e.type),
  /* classes et variables de la mise en forme d'un élément à mots (lues par atelier.css sur ses textes) */
  formeMots(e) {
    if (!Atelier.aMots(e)) return { classes: "", style: "" };
    const teinte = TexteRiche.couleur(e.couleur),
      classes = [
        e.gras && "atelierFormeGras",
        e.italique && "atelierFormeItalique",
        e.souligne && "atelierFormeSouligne",
        teinte && "atelierFormeCouleur",
        e.police === "cursive" && "atelierPoliceCursive",
        e.police === "capitales" && "atelierPoliceCapitales",
      ]
        .filter(Boolean)
        .join(" ");
    return { classes: classes ? " " + classes : "", style: teinte ? `;--atC:${teinte}` : "" };
  },

  /** Écrit un élément de la page en HTML. */
  htmlEl(e, ecran) {
    const choisi = ecran && Atelier.elementChoisi === e.id;
    if (Atelier.estTexte(e)) return Atelier.htmlTexte(e, choisi);
    const zoneCases = choisi && Atelier.caseAct?.id === e.id ? Atelier.zoneCases(e) : null;
    const forme = Atelier.formeMots(e);
    const caseActive = zoneCases
      ? `<i class="atCaseAct" style="left:${zoneCases.x}mm;top:${zoneCases.y}mm;` +
        `width:${zoneCases.w}mm;height:${zoneCases.h}mm"></i>`
      : "";
    const place = `left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;height:${e.h}mm${forme.style}`;
    return (
      `<div class="atelierElement${choisi ? " elementChoisi" : ""}${forme.classes}" data-id="${e.id}" style="${place}">` +
      `${(Atelier.DESSIN[e.type] || Atelier.DESSIN.quadrillage)(e)}${caseActive}` +
      `${choisi && !e.attache ? '<i class="atPoignee"></i>' : ""}</div>`
    );
  },
  /** Écrit un texte ou une consigne de la page en HTML : sa mise en forme, son numéro, ses mots. */
  htmlTexte(e, choisi) {
    const decoration = e.souligne && !TexteRiche.avecMorceaux(e) ? "underline" : "none";
    const style =
      `left:${e.x}mm;top:${e.y}mm;width:${e.w}mm;font-size:${e.taille}pt;line-height:${+e.interligne || 1.25};` +
      `font-weight:${e.gras ? 700 : 400};font-style:${e.italique ? "italic" : "normal"};text-decoration:${decoration};` +
      `color:${esc(TexteRiche.couleur(e.couleur) || "#111111")};text-align:${Atelier.AL[e.alignement] || "left"};` +
      TexteRiche.police(e.police);
    const numero = e.numero ? `<span class="atNum" contenteditable="false">${+e.numero}</span>` : "";
    return (
      `<div class="atelierElement atTxt${choisi ? " elementChoisi" : ""}" data-id="${e.id}" style="${style}">` +
      `${numero}<span class="t">${TexteRiche.html(e, esc)}</span></div>`
    );
  },

  pageHtml: (page, ecran = false) => page.elements.map(element => Atelier.htmlEl(element, ecran)).join(""),

  pageNue: (page, fmt) =>
    html`<div class="atelierPage" style="width:${Atelier.FORMATS[fmt].w}mm;height:${Atelier.FORMATS[fmt].h}mm">${page && html.brut(Atelier.pageHtml(page))}</div>`,

  /** Dessine la miniature d'une page. */
  mini: (page, fmt, larg) => {
    const format = Atelier.FORMATS[fmt],
      k = larg / (format.w * Atelier.PX);
    return html`<span class="atMini" style="width:${larg}px;height:${Math.round(format.h * Atelier.PX * k)}px">\
<span class="atelierPage" style="width:${format.w}mm;height:${format.h}mm;transform:scale(${k})">${html.brut(Atelier.pageHtml(page))}</span></span>`;
  },

  /* ---------- icônes aimantées à une consigne ---------- */
  hLigne: consigne => (consigne.taille * (+consigne.interligne || 1.25) * 25.4) / 72,
  ancre: (consigne, icone) => ({
    x: consigne.x - icone.w - 2,
    y: consigne.y + (Atelier.hLigne(consigne) - icone.h) / 2,
  }),

  /** Cherche la consigne à laquelle accrocher une icône proche. */
  aimant(icone, els = Atelier.P().elements) {
    let meilleur = null;
    for (const consigne of els)
      if (Atelier.estTexte(consigne)) {
        const ancre = Atelier.ancre(consigne, icone),
          distance = Math.hypot(ancre.x - icone.x, ancre.y - icone.y);
        if (distance < 12 && (!meilleur || distance < meilleur.distance))
          meilleur = { consigne: consigne, distance: distance };
      }
    return meilleur?.consigne || null;
  },

  /** Fait suivre aux icônes attachées la consigne qu'elles accompagnent. */
  suivre(els = Atelier.P().elements) {
    for (const e of els)
      if (e.type === "icone" && e.attache) {
        const consigne = els.find(element => element.id === e.attache);
        if (!consigne || !Atelier.estTexte(consigne)) delete e.attache;
        else Object.assign(e, Atelier.ancre(consigne, e));
      }
  },
});

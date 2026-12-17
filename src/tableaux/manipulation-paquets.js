/* Numération, manipulation : « Faire un paquet » (10 éléments identiques deviennent 1 élément du rang supérieur) et
   « Casser » (l'inverse), avec leurs animations : les 10 éléments filent à leur place exacte dans le dessin du rang
   supérieur, ou en sortent ; un paquet garde les couleurs de ses éléments, à leur place.
   Un paquet suit l'alignement de ses éléments : dix unités en rangée donnent une
   dizaine couchée, en colonne une dizaine debout, à la place où elles étaient ; un tas sans direction nette garde le sens
   des réglages ; dix dizaines donnent la centaine dans le sens de la plupart d'entre elles. Le sens est gardé dans
   l'élément (sens : « h » ou « v ») et suivi par son dessin (Manip.styleDe) et par sa casse.
   Couche : fonctions (tableaux/).
   Données : lit et écrit l'état de la manipulation (prefs.tableau.maths.manip, par Manip.ecrire).
   Accroches : aucune.
   Pourquoi ainsi : sorti de manipulation.js (1 151 lignes de code), sans rien changer ; membres
     ajoutés à Manip par declarerPartie, comme les autres objets écrits en plusieurs fichiers. */
import { Mouv } from "../coeur/animations.js";
import { toast } from "../coeur/messages.js";
import { $, el, esc } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { PATRON, styleBoites } from "./dizaines.js";
import { Manip, MANIP_INF, MANIP_SUP } from "./manipulation.js";
import { RANGS, Tableau } from "./tableaux.js";

/** Au-dessous de cet allongement (étalement le long de l'axe principal comparé à l'étalement en travers), les éléments
 *  forment un tas : on ne leur trouve pas de direction. */
const SEUIL_ALLONGEMENT = 2.2;

/** La direction d'un groupe de centres : l'axe le long duquel ils s'étalent le plus (axe principal d'un nuage de
 *  points), ou null pour un tas. Calcul : on mesure comment les points s'écartent de leur centre, en largeur, en hauteur
 *  et « en biais » ; l'angle où l'étalement est le plus grand est la direction de l'alignement.
 *  @param {{x: number, y: number}[]} centres en pixels
 *  @returns {{horizontal: boolean, versX: number, versY: number}|null} horizontal : l'axe est plus couché que debout ;
 *    versX, versY : le vecteur de l'axe, orienté vers la droite (axe couché) ou vers le bas (axe debout) */
function directionDesCentres(centres) {
  const moyenne = cle => centres.reduce((somme, point) => somme + point[cle], 0) / centres.length;
  const centreX = moyenne("x"),
    centreY = moyenne("y");
  let ecartLargeur = 0,
    ecartHauteur = 0,
    ecartCroise = 0;
  for (const point of centres) {
    const dx = point.x - centreX,
      dy = point.y - centreY;
    ecartLargeur += dx * dx;
    ecartHauteur += dy * dy;
    ecartCroise += dx * dy;
  }
  // l'étalement le plus grand et le plus petit (valeurs propres), puis l'angle de l'axe du plus grand
  const milieu = (ecartLargeur + ecartHauteur) / 2,
    rayon = Math.hypot((ecartLargeur - ecartHauteur) / 2, ecartCroise);
  if (Math.sqrt((milieu + rayon) / Math.max(milieu - rayon, 1e-6)) < SEUIL_ALLONGEMENT) return null;
  const angle = 0.5 * Math.atan2(2 * ecartCroise, ecartLargeur - ecartHauteur);
  let versX = Math.cos(angle),
    versY = Math.sin(angle);
  const horizontal = Math.abs(versX) >= Math.abs(versY);
  if (horizontal ? versX < 0 : versY < 0) [versX, versY] = [-versX, -versY];
  return { horizontal, versX, versY };
}

/** « Faire un paquet » et « Casser » (membres de Manip). */
/* l'agrandissement qui écarte deux éléments d'au moins `besoin` sur un axe (sans limite s'ils sont au même niveau) */
function agrandissementPour(distance, besoin) {
  return distance > 1e-6 ? besoin / distance : Infinity;
}

/* plus petit agrandissement e tel que deux éléments voisins soient séparés d'au moins l'écart, en largeur ou en hauteur */
function agrandissementMinimal(centres, tailleInf, ecart) {
  let e = 1;
  for (let i = 0; i < 10; i++)
    for (let j = i + 1; j < 10; j++) {
      const dx = Math.abs(centres[i][0] - centres[j][0]),
        dy = Math.abs(centres[i][1] - centres[j][1]);
      e = Math.max(
        e,
        Math.min(agrandissementPour(dx, tailleInf.w + ecart), agrandissementPour(dy, tailleInf.h + ecart))
      );
    }
  return e;
}

/* la grille la plus carrée qui tient dans la zone (5, 10, 2 ou 1 colonnes) : son nombre de colonnes */
function colonnesDeLaGrille(tailleInf, ecart, zone) {
  let meilleur = null;
  for (const colonnes of [5, 10, 2, 1]) {
    const ligne = 10 / colonnes,
      w = colonnes * tailleInf.w + (colonnes - 1) * ecart,
      h = ligne * tailleInf.h + (ligne - 1) * ecart;
    const note = (w > zone.w ? 10 : 0) + (h > zone.h ? 10 : 0) + Math.abs(Math.log(w / h));
    if (!meilleur || note < meilleur.note - 1e-9) meilleur = { cols: colonnes, note };
  }
  return meilleur.cols;
}

/** Décrit les places des éléments d'un bloc (positions, tailles de case). */
function placesDuDessin(largeurZone, hauteurZone, formeEssai, largeurCase, hauteurCase, plat) {
  return {
    pts: Array.from({ length: 10 }, (_, i) => formeEssai(i)).map(([x, y]) => [x / largeurZone, y / hauteurZone]),
    largeurCase: largeurCase / largeurZone,
    hauteurCase: hauteurCase / hauteurZone,
    plat: !!plat,
  };
}

/* la monnaie : pièces posées sur le billet, ou billets en pile, un peu décalés */
function placesDeLaMonnaie(sup) {
  if (sup === "d") return placesDuDessin(64, 34, i => [6.4 + (i % 5) * 12.8, 8.5 + Math.floor(i / 5) * 17], 12.8, 17); // pièces posées sur le billet
  const decalage = sup === "c" ? 0 : 4; // billets en pile, un peu décalés
  return placesDuDessin(
    sup === "c" ? 74 : 86,
    sup === "c" ? 40 : 54,
    i => [decalage + 37 + (i - 4.5) * 1.2, decalage + 20 + (i - 4.5) * 0.8],
    74,
    40
  );
}

/* deux constellations de 5, l'une sous l'autre (debout) ou côte à côte */
function placesEnConstellation(vertical) {
  return vertical
    ? placesDuDessin(
        34,
        74,
        i => {
          const [x, y] = PATRON[5][i % 5];
          return [2 + x, (i < 5 ? 2 : 42) + y];
        },
        10,
        10
      )
    : placesDuDessin(
        74,
        34,
        i => {
          const [x, y] = PATRON[5][i % 5];
          return [(i < 5 ? 2 : 42) + x, 2 + y];
        },
        10,
        10
      );
}

/* dix bûchettes serrées, debout ou couchées */
function placesDesBuchettes(style) {
  const pas = 2.45,
    largeur = 9 * pas + 4.2;
  return style.sens === "v"
    ? placesDuDessin(largeur, 42, i => [2.1 + i * pas, 21], pas, 40)
    : placesDuDessin(42, largeur, i => [21, 2.1 + i * pas], 40, pas);
}

/* le sens de la plupart des dizaines (plus de 5 debout : debout ; moins : couché ; autant : aucun) */
function sensDeLaPlupart(debout) {
  if (debout > 5) return "v";
  if (debout < 5) return "h";
  return null;
}

/* pourquoi le paquet ne se fait pas : des éléments différents, un rang sans paquet, ou pas exactement 10 éléments */
function pourquoiPasDePaquetHtml(rangs, rang, decrit, comptes) {
  if (rangs.length > 1) return `Un paquet se fait avec 10 éléments <b>identiques</b>. Ici, il y a ${decrit}.`;
  if (!MANIP_SUP[rang]) return `On ne fait pas de paquet de ${RANGS[rang].nom} ici.`;
  return `Il faut exactement <b>10 ${esc(RANGS[rang].nom)}</b> pour faire 1 ${RANGS[MANIP_SUP[rang]].sg}. Ici, il y en a ${comptes[rang]}.`;
}

/* une seule échelle pour les deux sens (sans agrandir) : la plus grande pour une dizaine, la plus petite sinon */
function echelleUnique(sup, echelleX, echelleY) {
  return sup === "d" ? Math.min(1, Math.max(echelleX, echelleY)) : Math.min(1, echelleX, echelleY);
}

Manip.declarerPartie({
  /** Casse un bloc en ses éléments (avec animation) dans la zone. */
  casser(bloc, zone) {
    const inf = MANIP_INF[bloc.rang];
    if (!inf) return toast(`Une ${RANGS[bloc.rang].sg} ne se casse pas : c'est le plus petit élément.`, "warn");
    const copie = this.copieDe(bloc.id);
    let ids = [];
    this.ecrire(etat => {
      ids = this.eclater(etat, bloc, zone);
    });
    this.choisis.delete(bloc.id);
    this.apresOutil("casser");
    if (copie) this.animerCasse(copie, ids, bloc.rang, 0, this.styleDe(bloc));
  },
  /* forme d'un paquet défait : les 10 éléments gardent exactement leurs places dans le dessin du paquet (places), et le
     dessin est agrandi juste assez pour qu'ils ne se touchent plus : barre couchée → ligne de 10, barre debout →
     colonne de 10, boîte de dix → 2 × 5, constellations, fagot, plaque → 10 rangées… Renvoie les coins des 10 éléments
     (en cases, depuis le coin du groupe) et la taille du groupe, pour un écart g (en cases) entre éléments voisins.
     zone = {w, h} en cases : null si la forme ne tient pas. Sans forme (gros cube, pile de billets) : grille. */
  formes(sup, style = styleBoites(), zone = { w: 1e6, h: 1e6 }) {
    /* formes à essayer, de la plus aérée à la plus serrée, puis la grille la plus carrée qui tient (eclater garde la
       première qui trouve une place libre) */
    return [
      ...[0.35, 0.2, 0.1].map(ecart => this.formeCasse(sup, style, zone, ecart)).filter(Boolean),
      this.formeCasse(sup, style, zone, 0.35, true),
    ];
  },
  /** Calcule la forme que prend un bloc cassé, pour un espacement donné. */
  formeCasse(sup, style = styleBoites(), zone = { w: 1e6, h: 1e6 }, ecart = 0.35, grille = false) {
    const tailleInf = this.dessin(MANIP_INF[sup], style),
      tailleSup = this.dessin(sup, style),
      places = this.places(sup, style),
      dix = fabrique => Array.from({ length: 10 }, (_, i) => fabrique(i));
    /** Un groupe de points avec la largeur et la hauteur qu'il occupe. */
    const groupe = pts => ({
      pts,
      w: Math.max(...pts.map(point => point[0])) + tailleInf.w,
      h: Math.max(...pts.map(point => point[1])) + tailleInf.h,
    });
    if (!grille && !places.plat && !(style.repr === "monnaie" && sup !== "d")) {
      const centres = places.pts.map(([fracX, fracY]) => [fracX * tailleSup.w, fracY * tailleSup.h]);
      /* plus petit agrandissement e tel que deux éléments voisins soient séparés d'au moins g, en largeur ou en hauteur */
      const e = agrandissementMinimal(centres, tailleInf, ecart);
      const minX = Math.min(...centres.map(point => point[0])),
        minY = Math.min(...centres.map(point => point[1])),
        formeChoisie = groupe(centres.map(([x, y]) => [(x - minX) * e, (y - minY) * e]));
      return formeChoisie.w <= zone.w && formeChoisie.h <= zone.h ? formeChoisie : null;
    }
    if (!grille) return null;
    const colonnes = colonnesDeLaGrille(tailleInf, ecart, zone);
    return groupe(dix(i => [(i % colonnes) * (tailleInf.w + ecart), Math.floor(i / colonnes) * (tailleInf.h + ecart)]));
  },
  /* où poser le groupe d'un paquet défait (taille F, en cases) : à la place de l'élément cassé si elle est libre, sinon
     à la place libre la plus proche (celle qui recouvre le moins les autres éléments), sans sortir de la zone ;
     renvoie [x, y, recouvrement] (recouvrement : surface recouverte, 0 si la place est libre) */
  placeLibre(items, style, cote, largeurZone, hauteurZone, bas, formeChoisie, x, y) {
    const w = formeChoisie.w * cote,
      h = formeChoisie.h * cote,
      marge = cote * 0.35,
      maxX = Math.max(4, largeurZone - 4 - w),
      maxY = Math.max(4, bas - h),
      borne = (valeur, maximum) => Math.max(4, Math.min(maximum, valeur));
    const occ = items.map(i => {
      const taille = this.dessinItem(i, style);
      return [i.x * largeurZone, i.y * hauteurZone, taille.w * cote, taille.h * cote];
    });
    /** Mesure à quel point une position gêne les blocs déjà placés. */
    const cout = (candX, candY) =>
      occ.reduce(
        (total, [occX, occY, occL, occH]) =>
          total +
          Math.max(0, Math.min(candX + w + marge, occX + occL) - Math.max(candX - marge, occX)) *
            Math.max(0, Math.min(candY + h + marge, occY + occH) - Math.max(candY - marge, occY)),
        0
      ) *
        1000 +
      Math.hypot(candX - x, candY - y);
    let meilleur = [borne(x, maxX), borne(y, maxY)],
      best = cout(...meilleur);
    /** Le résultat de la recherche : la meilleure place et le nombre de chevauchements. */
    const fini = () => [
      meilleur[0],
      meilleur[1],
      Math.floor((best - Math.hypot(meilleur[0] - x, meilleur[1] - y)) / 1000),
    ];
    if (best < 1000 + Math.hypot(meilleur[0] - x, meilleur[1] - y)) return fini(); // la place de l'élément cassé est libre
    const pas = Math.max(cote / 2, Math.max(largeurZone, hauteurZone) / 96);
    for (let candY = 4; candY <= maxY; candY += pas)
      for (let candX = 4; candX <= maxX; candX += pas) {
        const k = cout(candX, candY);
        if (k < best) {
          best = k;
          meilleur = [candX, candY];
        }
      }
    return fini();
  },
  /* remplace l'élément par 10 éléments du rang inférieur, disposés selon la forme du paquet (formeCasse), à sa place ou
     à la place libre la plus proche ; les unités gardent leur rang dans la dizaine (couleurs) ; renvoie leurs identifiants */
  eclater(etat, bloc, zone) {
    const inf = MANIP_INF[bloc.rang];
    if (!inf) return [];
    const cote = this.caseZ(zone),
      style = styleBoites(),
      largeurZone = zone.clientWidth,
      hauteurZone = zone.clientHeight,
      bas = Math.max(40, hauteurZone - 70);
    const k = etat.items.findIndex(i => i.id === bloc.id);
    if (k < 0) return [];
    etat.items.splice(k, 1);
    /* la forme la plus aérée qui trouve une place libre ; sinon celle qui recouvre le moins */
    let formeChoisie,
      departX,
      departY,
      rec = Infinity;
    const styleDuBloc = this.styleDe(bloc, style);
    for (const formeEssai of this.formes(bloc.rang, styleDuBloc, {
      w: (largeurZone - 8) / cote,
      h: (bas - 8) / cote,
    })) {
      const [candX, candY, chevauchements] = this.placeLibre(
        etat.items,
        style,
        cote,
        largeurZone,
        hauteurZone,
        bas,
        formeEssai,
        bloc.x * largeurZone,
        bloc.y * hauteurZone
      );
      if (chevauchements < rec) {
        [formeChoisie, departX, departY, rec] = [formeEssai, candX, candY, chevauchements];
      }
      if (!chevauchements) break;
    }
    /* chaque élément reprend la couleur gardée à sa place (cs) ; un élément ordinaire donne des éléments ordinaires */
    const ids = [],
      couleurs = bloc.couleurs,
      couleurDe = i => (Array.isArray(couleurs) ? (couleurs[i] ?? null) : this.coulSure(couleurs));
    formeChoisie.pts.forEach(([candX, candY], i) => {
      const id = this.id(),
        x = couleurDe(i);
      ids.push(id);
      const couleurPaquet = this.couleurDeLElement(inf, x, i);
      const sensGarde = inf === "d" && styleDuBloc !== style ? { sens: styleDuBloc.sens } : {};
      etat.items.push({
        id,
        rang: inf,
        x: Math.min(0.97, (departX + candX * cote) / largeurZone),
        y: Math.min(0.95, (departY + candY * cote) / hauteurZone),
        ...couleurPaquet,
        ...sensGarde,
      });
    });
    return ids;
  },
  /* la couleur gardée pour le i-ème élément d'un paquet défait : une unité garde sa couleur ou son numéro */
  couleurDeLElement(inf, x, i) {
    if (inf === "u" && this.coulSure(x)) return { numero: i, couleur: x };
    if (inf === "u") return { numero: Number.isInteger(x) ? x : i };
    return x != null ? { couleurs: x } : {};
  },
  /* ---------- animation du paquet et de la casse ---------- */
  /* places des 10 éléments du rang inférieur dans le dessin de l'élément sup (d, c, m) : centres en fractions de sa boîte,
     taille d'une place (largeurCase, hauteurCase, fractions) ; plat : la place n'a pas la forme de l'élément (plaques en couches du gros cube) */
  places(sup, style = styleBoites()) {
    const places = placesDuDessin;
    if (style.repr === "monnaie") return placesDeLaMonnaie(sup);
    const vertical = style.sens === "v";
    if (sup === "c") {
      const taille = this.dessin("d", style); // dix rangées de la plaque (dizaines debout : dix colonnes)
      return taille.h > taille.w
        ? places(102, 102, i => [6 + i * 10, 51], 10, 100)
        : places(102, 102, i => [51, 6 + i * 10], 100, 10);
    }
    if (sup === "m") return places(102, 102, i => [41, 25 + i * 8], 80, 8, true); // dix couches de la face avant du gros cube
    if (style.repr === "barre")
      return vertical ? places(14, 104, i => [6, 8 + i * 10], 10, 10) : places(104, 14, i => [6 + i * 10, 8], 10, 10);
    if (style.repr === "perles")
      return vertical ? places(12, 106, i => [6, 8 + i * 10], 10, 10) : places(106, 12, i => [8 + i * 10, 6], 10, 10);
    if (style.repr === "buchettes") return placesDesBuchettes(style);
    if (style.repr === "constellation") return placesEnConstellation(vertical);
    /* boîte de dix (et jetons, carrés, cœurs…) : 2 rangées de 5, ou 2 colonnes de 5 debout */
    return vertical
      ? places(22, 52, i => [6 + Math.floor(i / 5) * 10, 6 + (i % 5) * 10], 10, 10)
      : places(52, 22, i => [6 + (i % 5) * 10, 6 + Math.floor(i / 5) * 10], 10, 10);
  },
  /* copie d'un élément dessiné, posée au-dessus de la page à la même place : elle survit au rendu de la zone */
  copieDe(id) {
    if (Mouv.reduit()) return null;
    const e = document.querySelector(`#tbFond .pieceManipulable[data-id="${id}"]`);
    if (!e) return null;
    const rect = e.getBoundingClientRect();
    if (!rect.width) return null;
    const fantome = el("div", { class: "manipulationFantome", "aria-hidden": "true" }, e.innerHTML);
    Object.assign(fantome.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
    });
    document.body.append(fantome);
    return { element: fantome, rectangle: rect };
  },
  /* déplacement (et échelle) qui amène le rectangle r sur la place k de l'élément de rectangle R */
  versPlace(rectPiece, rectZone, places, k, sup) {
    const [fracX, fracY] = places.pts[k],
      centreX = rectZone.left + fracX * rectZone.width,
      centreY = rectZone.top + fracY * rectZone.height,
      echelleX = (places.largeurCase * rectZone.width) / rectPiece.width,
      echelleY = (places.hauteurCase * rectZone.height) / rectPiece.height;
    const echelle = places.plat ? [echelleX, echelleY] : Array(2).fill(echelleUnique(sup, echelleX, echelleY));
    return {
      dx: centreX - (rectPiece.left + rectPiece.width / 2),
      dy: centreY - (rectPiece.top + rectPiece.height / 2),
      sx: echelle[0],
      sy: echelle[1],
    };
  },
  /* 10 éléments associés aux 10 places du paquet : dans le même ordre de lecture ; avec deux couleurs (5 + 5) et cinq
     unités de chaque couleur, chaque unité rejoint une place de sa couleur */
  lier(rects, ancres, liens) {
    const debuts = [],
      fins = [];
    (liens || []).forEach((lien, i) => (lien != null && lien % 10 >= 5 ? fins : debuts).push(i));
    if (!styleBoites().cinq || debuts.length !== 5 || fins.length !== 5) return Mouv.apparier(rects, ancres);
    const lien = [],
      /** Sépare une liste en deux moitiés autour de la valeur donnée. */
      moitie = (liste, valeur) =>
        Mouv.apparier(
          liste.map(i => rects[i]),
          ancres.slice(valeur, valeur + 5)
        ).forEach((groupe, j) => {
          lien[liste[j]] = groupe + valeur;
        });
    moitie(debuts, 0);
    moitie(fins, 5);
    return lien;
  },
  /* place (0 à 9) de chacun des 10 éléments d'un paquet qui garde leurs couleurs : on lit les éléments dans l'ordre où ils
     sont posés (rangée après rangée, de gauche à droite ; colonne après colonne quand la dizaine se remplit en colonnes :
     boîte, barre ou tige debout) et on remplit les places du dessin dans leur ordre (boîte de dix : la rangée du haut
     d'abord ; plaque : une dizaine par rangée ; gros cube : une plaque par couche). Pour la double constellation, chaque
     élément va à la place la plus proche dans le même ordre de lecture (Mouv.apparier). Ainsi « 8 oranges puis 2 rouges »
     donne une dizaine de 8 oranges puis 2 rouges, et un paquet défait puis refait retrouve ses couleurs. Une dizaine en
     une seule ligne (barre, perles, fagot) formée d'éléments alignés les prend dans l'ordre de leur alignement : une
     rangée en biais reste lue de gauche à droite.
     styleDuPaquet : le style du paquet formé (son sens) ; direction : celle des éléments (directionDesCentres) ou null. */
  ordrePaquet(selection, sup, zone, styleDuPaquet = styleBoites(), direction = null) {
    const style = styleBoites(),
      places = this.places(sup, styleDuPaquet);
    const rects = selection.map(bloc => this.centreDe(bloc, style, zone));
    const etendue = this.etendue(sup, styleDuPaquet);
    if (sup === "d" && direction && Math.min(etendue.x, etendue.y) < 1e-6) {
      const position = rect => rect.centreX * direction.versX + rect.centreY * direction.versY;
      const lien = [];
      [...rects.keys()].sort((i, j) => position(rects[i]) - position(rects[j])).forEach((i, rang) => (lien[i] = rang));
      return lien;
    }
    if (sup === "d" && style.repr === "constellation")
      return Mouv.apparier(
        rects.map(rect => ({
          left: rect.centreX - rect.w / 2,
          top: rect.centreY - rect.h / 2,
          width: rect.w,
          height: rect.h,
        })),
        places.pts
      );
    // sinon les éléments se rangent par rangées (ou par colonnes), chacune lue dans son sens
    const colonnes =
      sup === "d" && Math.abs(places.pts[1][1] - places.pts[0][1]) > Math.abs(places.pts[1][0] - places.pts[0][0]);
    const [axePrincipal, axeSecondaire, taille] = colonnes ? ["centreX", "centreY", "w"] : ["centreY", "centreX", "h"],
      lignes = [];
    [...rects.keys()]
      .sort((i, j) => rects[i][axePrincipal] - rects[j][axePrincipal])
      .forEach(i => {
        const ligne = lignes.at(-1),
          rect = rects[i];
        if (ligne && Math.abs(rect[axePrincipal] - ligne.centre) <= Math.max(ligne.taille, rect[taille]) * 0.5) {
          ligne.indices.push(i);
          ligne.centre =
            ligne.indices.reduce((total, indice) => total + rects[indice][axePrincipal], 0) / ligne.indices.length;
        } else lignes.push({ centre: rect[axePrincipal], taille: rect[taille], indices: [i] });
      });
    const lien = [];
    lignes
      .flatMap(ligne => ligne.indices.sort((i, j) => rects[i][axeSecondaire] - rects[j][axeSecondaire]))
      .forEach((i, indice) => {
        lien[i] = indice;
      });
    return lien;
  },
  /* lienDonne : la place de chaque élément, quand le paquet garde leurs couleurs (ordrePaquet) */
  animerPaquet(fantomes, id, sup, liens, lienDonne, style = styleBoites()) {
    const n = document.querySelector(`#tbFond .pieceManipulable[data-id="${id}"]`),
      fin = () => fantomes.forEach(fantome => fantome.element.remove());
    if (!n || fantomes.length !== 10) {
      fin();
      return;
    }
    const rect = n.getBoundingClientRect(),
      places = this.places(sup, style),
      lien =
        lienDonne ||
        this.lier(
          fantomes.map(fantome => fantome.rectangle),
          places.pts.map(([fracX, fracY]) => [rect.left + fracX * rect.width, rect.top + fracY * rect.height]),
          sup === "d" ? liens : null
        );
    n.style.transition = "none";
    n.style.opacity = "0";
    let reste = fantomes.length;
    /** Fait apparaître les éléments cassés et lance leur animation. */
    const montrer = () => {
      clearTimeout(secours);
      if (!n.isConnected) {
        fin();
        return;
      }
      n.style.opacity = "";
      const soudure = Physique.souder(n, { opacite: 0.2 });
      if (soudure)
        soudure.onfinish = () => {
          n.style.transition = "";
        };
      else n.style.transition = "";
      fantomes.forEach(fantome => {
        fantome.element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
          fantome.element.remove();
      });
    };
    const secours = setTimeout(() => {
      reste = -1;
      n.style.opacity = "";
      n.style.transition = "";
      fin();
    }, 1600);
    [...fantomes.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((i, indice) => {
        const { element: fantome, rectangle: rectFantome } = fantomes[i],
          destination = this.versPlace(rectFantome, rect, places, lien[i], sup);
        const trajet = Physique.rejoindre(fantome, destination, { retard: indice * 22 });
        if (trajet)
          trajet.onfinish = () => {
            if (--reste === 0) montrer();
          };
      });
  },
  /* « Casser » : l'élément cassé s'efface, ses 10 éléments sortent de leur place et filent à la leur */
  animerCasse(fantome, ids, sup, retard = 0, style = styleBoites()) {
    const els = ids.map(id => document.querySelector(`#tbFond .pieceManipulable[data-id="${id}"]`));
    fantome.element.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.04)" }], {
      duration: 170,
      delay: retard,
      fill: "forwards",
    }).onfinish = () => fantome.element.remove();
    setTimeout(() => fantome.element.remove(), retard + 1000);
    if (els.length !== 10 || els.some(element => !element)) return;
    /* chacun des 10 éléments sort de sa place dans le paquet (même rang, même couleur : eclater pose l'élément i à la place i) */
    const places = this.places(sup, style),
      rects = els.map(element => element.getBoundingClientRect()),
      lien = [...els.keys()];
    [...els.keys()]
      .sort((premier, second) => lien[premier] - lien[second])
      .forEach((i, indice) => {
        const destination = this.versPlace(rects[i], fantome.rectangle, places, lien[i], sup);
        Physique.rejoindre(els[i], destination, { depuis: true, retard: retard + 110 + indice * 20 });
      });
  },
  /** Le rectangle d'un élément posé, en pixels dans la zone : centre (centreX, centreY), largeur et hauteur.
   *  @param {object} bloc @param {object} style le style des réglages @param {HTMLElement} zone */
  centreDe(bloc, style, zone) {
    const cote = this.caseZ(zone),
      taille = this.dessinItem(bloc, style),
      w = taille.w * cote,
      h = taille.h * cote;
    return {
      centreX: bloc.x * (zone.clientWidth || 1) + w / 2,
      centreY: bloc.y * (zone.clientHeight || 1) + h / 2,
      w,
      h,
    };
  },
  /** Sur quelle longueur les places du paquet s'étalent, en largeur et en hauteur (en cases) : une barre couchée
   *  s'étale en largeur, un fagot de bûchettes debout aussi (ses tiges sont côte à côte). @returns {{x: number, y: number}} */
  etendue(sup, style) {
    const places = this.places(sup, style),
      taille = this.dessin(sup, style),
      ecart = indice =>
        Math.max(...places.pts.map(point => point[indice])) - Math.min(...places.pts.map(point => point[indice]));
    return { x: ecart(0) * taille.w, y: ecart(1) * taille.h };
  },
  /** Le sens du paquet formé : pour une dizaine, celui dont les places s'étalent le long de l'alignement des unités ;
   *  pour une centaine, celui de la plupart de ses dizaines quand certaines ont leur propre sens ; sinon null (un tas,
   *  la monnaie, un gros cube : le sens des réglages). @returns {"h"|"v"|null} */
  sensDuPaquet(selection, sup, direction, style) {
    if (style.repr === "monnaie") return null;
    if (sup === "c") {
      if (!selection.some(bloc => this.styleDe(bloc, style) !== style)) return null;
      const debout = selection.filter(bloc => this.styleDe(bloc, style).sens === "v").length;
      return sensDeLaPlupart(debout);
    }
    if (sup !== "d" || !direction) return null;
    const suitLAxe = sens => {
      const etendue = this.etendue(sup, { ...style, sens });
      return etendue.x >= etendue.y === direction.horizontal;
    };
    return /** @type {("h" | "v")[]} */ (["h", "v"]).find(suitLAxe) || null;
  },
  /** Le coin du paquet formé, en fractions de la zone : centré sur ses éléments, sans sortir de la zone (ni passer
   *  sous le total, en bas). @returns {{x: number, y: number}} */
  coinDuPaquet(selection, sup, styleDuPaquet, zone) {
    const style = styleBoites(),
      cote = this.caseZ(zone),
      largeur = zone.clientWidth || 1,
      hauteur = zone.clientHeight || 1,
      taille = this.dessin(sup, styleDuPaquet),
      w = taille.w * cote,
      h = taille.h * cote,
      rects = selection.map(bloc => this.centreDe(bloc, style, zone)),
      moyenne = cle => rects.reduce((somme, rect) => somme + rect[cle], 0) / rects.length,
      bas = Math.max(40, hauteur - 70);
    return {
      x: Math.max(0, Math.min(largeur - w - 4, moyenne("centreX") - w / 2)) / largeur,
      y: Math.max(0, Math.min(bas - h, moyenne("centreY") - h / 2)) / hauteur,
    };
  },
  /** Réunit les blocs entourés par le polygone en un paquet. */
  paquet(poly, point, zone) {
    const pris = [...point.querySelectorAll(".pieceManipulable")].filter(element =>
      this.dedans([element.offsetLeft + element.offsetWidth / 2, element.offsetTop + element.offsetHeight / 2], poly)
    );
    const elements = this.etat().items;
    this.paquetDe(pris.map(pri => elements.find(i => i.id === pri.dataset.id)).filter(Boolean), pris, zone);
  },
  /* choisis : les éléments (données), pris : leurs dessins ; dejaSel : choisis avec la sélection (l'outil n'était pas pris) */
  paquetDe(selection, pris, zone, dejaSel) {
    const comptes = {},
      /** Termine l'animation du paquet. */
      fin = () => {
        if (dejaSel) {
          this.choisis.clear();
          Tableau.majNombre();
          Tableau.outils();
        } else this.apresOutil("paquet");
      };
    selection.forEach(i => (comptes[i.rang] = (comptes[i.rang] || 0) + 1));
    const rangs = Object.keys(comptes),
      rang = rangs[0];
    if (!selection.length) return;
    if (rangs.length === 1 && comptes[rang] === 10 && MANIP_SUP[rang]) {
      const sup = MANIP_SUP[rang],
        ids = new Set(selection.map(i => i.id)),
        nid = this.id();
      /* le paquet suit l'alignement de ses éléments et se pose là où ils étaient */
      const style = styleBoites(),
        direction = directionDesCentres(
          selection.map(bloc => this.centreDe(bloc, style, zone)).map(rect => ({ x: rect.centreX, y: rect.centreY }))
        ),
        sens = this.sensDuPaquet(selection, sup, direction, style),
        styleDuPaquet = sens ? { ...style, sens } : style,
        coin = this.coinDuPaquet(selection, sup, styleDuPaquet, zone);
      /* le paquet garde les couleurs de ses éléments, chacun à sa place (réglage coché par défaut) */
      const lien = this.garder() ? this.ordrePaquet(selection, sup, zone, styleDuPaquet, direction) : null,
        centres = [];
      if (lien)
        selection.forEach((bloc, i) => {
          centres[lien[i]] = this.desc(bloc);
        });
      /* copies des 10 éléments avant le rendu ; l'état est enregistré tout de suite, l'animation se joue au-dessus */
      const fantomes = Mouv.reduit() ? [] : selection.map(i => this.copieDe(i.id)).filter(Boolean);
      this.ecrire(etat => {
        etat.items = etat.items.filter(i => !ids.has(i.id));
        etat.items.push({
          id: nid,
          rang: sup,
          x: coin.x,
          y: coin.y,
          ...(lien ? { couleurs: this.normaliser(centres) } : {}),
          ...(sens ? { sens } : {}),
        });
      });
      fin();
      if (fantomes.length === 10)
        this.animerPaquet(
          fantomes,
          nid,
          sup,
          selection.map(i => i.numero),
          lien,
          styleDuPaquet
        );
      else fantomes.forEach(fantome => fantome.element.remove());
      toast(`Bravo : 10 ${RANGS[rang].nom} font 1 ${RANGS[sup].sg} !`);
      return;
    }
    const decrit = ["m", "c", "d", "u"]
      .filter(cle => comptes[cle])
      .map(cle => `${comptes[cle]} ${comptes[cle] > 1 ? RANGS[cle].nom : RANGS[cle].sg}`)
      .join(" et ");
    const messageHtml = pourquoiPasDePaquetHtml(rangs, rang, decrit, comptes);
    /* un tracé = un essai : on revient au déplacement des éléments (sauf si les Réglages gardent l'outil) */
    fin();
    this.attention($("#tbFond .tableauNumerationZone") || zone, messageHtml);
  },
  /** Montre un messageHtml d'attention près de la zone. */
  attention(zone, messageHtml) {
    zone.querySelector(".manipulationAnnonce")?.remove();
    const alerte = el(
      "div",
      { class: "manipulationAnnonce" },
      `<div class="mnpAP"><svg viewBox="0 0 60 54">` +
        `<path d="M30 3L57 50H3z" fill="#f2b705" stroke="#1d2733" stroke-width="3" stroke-linejoin="round"/>` +
        `<path d="M30 18v16" stroke="#1d2733" stroke-width="5" stroke-linecap="round"/>` +
        `<circle cx="30" cy="42" r="3.2" fill="#1d2733"/></svg></div><div>` +
        `<b>Attention !</b><p>${messageHtml}</p></div>`
    );
    alerte.onclick = () => alerte.remove();
    zone.append(alerte);
    setTimeout(() => alerte.remove(), 4500);
  },
});

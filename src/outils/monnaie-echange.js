/* Monnaie, échanges : échanger 10 pièces ou billets identiques contre 1 qui vaut dix fois plus, casser l'inverse.
   Couche : fonctions (outils/). Emploie coeur/animations.js, coeur/page.js, coeur/physique.js, monnaie-historique.js et
     monnaie-pieces.js ; employé par outils/monnaie.js et outils/monnaie-tapis.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie le tapis de la Monnaie qui se donne à lui (liste des
     pièces posées, outil armé, verdict, note).
   Accroches : aucune.
   Pourquoi ainsi : sorti de monnaie.js (fenêtre, réglages, réserve) ; la Monnaie se passe elle-même en paramètre. Ce
     qui touche au tapis (le redessiner, retirer une pièce, mesurer une pièce) passe par les méthodes de la Monnaie : le
     tapis (monnaie-tapis.js) emploie ce module, et non l'inverse (pas de boucle). */
import { Mouv } from "../coeur/animations.js";
import { $, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { retenir } from "./monnaie-historique.js";

/** @typedef {import("./monnaie.js").PieceDeMonnaie} PieceDeMonnaie */
/** @typedef {import("./monnaie.js").OutilMonnaie} OutilMonnaie */
/** @typedef {import("./monnaie.js").PieceDuTapis} PieceDuTapis */

/** La pièce ou le billet dix fois plus grand que cette valeur, parmi ceux qu'on peut poser.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @returns {PieceDeMonnaie | undefined} */
function superieure(monnaie, valeur) {
  return monnaie.dispo().find((/** @type {PieceDeMonnaie} */ candidat) => candidat.valeur === valeur * 10);
}

/** La pièce ou le billet dix fois plus petit que cette valeur, parmi ceux qu'on peut poser.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @returns {PieceDeMonnaie | null | undefined} */
function inferieure(monnaie, valeur) {
  return valeur % 10 === 0
    ? monnaie.dispo().find((/** @type {PieceDeMonnaie} */ candidat) => candidat.valeur === valeur / 10)
    : null;
}

/** Vrai si cette pièce ou ce billet se casse (il y a plus petit).
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece @returns {boolean} */
function peutCasser(monnaie, piece) {
  return !!inferieure(monnaie, piece.valeur);
}

/** Les valeurs dont le tapis porte au moins 10 éléments identiques et qui ont une valeur dix fois plus grande.
 *  @param {OutilMonnaie} monnaie la Monnaie @returns {number[]} */
function echangeables(monnaie) {
  /** @type {Record<number, number>} */
  const comptes = {};
  monnaie.tapis.forEach(
    (/** @type {PieceDuTapis} */ piece) => (comptes[piece.valeur] = (comptes[piece.valeur] || 0) + 1)
  );
  return Object.keys(comptes)
    .map(Number)
    .filter(valeur => comptes[valeur] >= 10 && superieure(monnaie, valeur));
}

/** « 10 pièces de 1 € », « 1 billet de 10 € ».
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @param {number} nombre @returns {string} */
function nomPiece(monnaie, valeur, nombre) {
  const billet = !!monnaie.modele(valeur)?.w;
  return `${nombre} ${billet ? "billet" : "pièce"}${nombre > 1 ? "s" : ""} de ${monnaie.nomDeValeur(valeur)}`;
}

/** Arme l'outil Échanger ou Casser (« mode ») ; s'il n'y a qu'un seul choix possible, l'action se fait tout de suite.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {"echange" | "casse"} mode */
function armer(monnaie, mode) {
  const pretes = echangeables(monnaie),
    cassables = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => peutCasser(monnaie, piece));
  monnaie.outil = monnaie.outil === mode ? null : mode;
  monnaie.verdict = "";
  if (monnaie.outil === "echange") {
    /* une seule pile de 10 identiques prête : l'échange se fait tout de suite */
    if (pretes.length === 1) {
      monnaie.outil = null;
      return echanger(
        monnaie,
        /** @type {PieceDuTapis} */ (
          monnaie.tapis.find((/** @type {PieceDuTapis} */ piece) => piece.valeur === pretes[0])
        )
      );
    }
    monnaie.note = pretes.length
      ? "Touchez une pile de 10 pièces ou billets identiques (entourée) : elle s'échange contre 1 plus grand."
      : "Il faut 10 pièces ou billets identiques pour échanger. Posez-en 10, puis touchez une pièce.";
  } else if (monnaie.outil === "casse") {
    if (cassables.length === 1) {
      monnaie.outil = null;
      return casser(monnaie, cassables[0]);
    }
    monnaie.note = cassables.length
      ? "Touchez un billet ou une pièce (entouré) : il se casse en 10 plus petits."
      : "Rien à casser pour l'instant : posez un billet ou une pièce de 10 c ou plus.";
  } else monnaie.note = "";
  monnaie.dessinerTapis();
}

/** Un clic sur un élément du tapis.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function toucher(monnaie, piece) {
  if (monnaie.outil === "echange") return tenterEchange(monnaie, piece);
  if (monnaie.outil === "casse") return tenterCasse(monnaie, piece);
  const retirer = () => {
    retenir(monnaie);
    monnaie.retirerPiece(piece);
  };
  if (!peutCasser(monnaie, piece)) return retirer();
  /* un clic retire, deux clics cassent : le retrait attend un instant le second clic */
  const maintenant = performance.now();
  if (piece.dernierClic && maintenant - piece.dernierClic < 320) {
    clearTimeout(piece.minuterieDuRetrait);
    piece.dernierClic = 0;
    return tenterCasse(monnaie, piece);
  }
  piece.dernierClic = maintenant;
  piece.minuterieDuRetrait = setTimeout(() => {
    piece.dernierClic = 0;
    if (monnaie.tapis.includes(piece)) retirer();
  }, 320);
}

/** Refus : les éléments de cette valeur se secouent et un mot dit pourquoi.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @param {string} message */
function refuser(monnaie, valeur, message) {
  monnaie.note = html`<span class="verdictFaux">${message}</span>`;
  monnaie.verdict = "";
  monnaie.dessinerTapis();
  monnaie.tapis
    .filter((/** @type {PieceDuTapis} */ piece) => piece.valeur === valeur)
    .forEach((/** @type {PieceDuTapis} */ piece) =>
      Physique.secouer(/** @type {HTMLElement} */ (monnaie.elements.get(piece.id)))
    );
}

/** Un clic en mode Échanger : l'échange se fait s'il y a 10 identiques, sinon un mot dit pourquoi.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function tenterEchange(monnaie, piece) {
  const valeur = piece.valeur,
    nombre = monnaie.tapis.filter((/** @type {PieceDuTapis} */ surLeTapis) => surLeTapis.valeur === valeur).length,
    plusGrande = superieure(monnaie, valeur);
  if (!plusGrande) {
    const grand = monnaie.modele(valeur * 10);
    return refuser(
      monnaie,
      valeur,
      grand
        ? `Pour faire ${nomPiece(monnaie, valeur * 10, 1)}, cochez « 200 € et 500 € ».`
        : `Il n'y a pas de pièce ou de billet de ${monnaie.nomDeValeur(valeur * 10)} : on ne peut pas échanger plus.`
    );
  }
  if (nombre < 10)
    return refuser(
      monnaie,
      valeur,
      `Il faut ${nomPiece(monnaie, valeur, 10)} pour faire ${nomPiece(monnaie, valeur * 10, 1)}. Ici, il y en a ${nombre}.`
    );
  monnaie.outil = null;
  echanger(monnaie, piece);
}

/** Un clic en mode Casser : le billet ou la pièce se casse s'il y a plus petit, sinon un mot dit pourquoi.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function tenterCasse(monnaie, piece) {
  if (peutCasser(monnaie, piece)) {
    monnaie.outil = null;
    return casser(monnaie, piece);
  }
  const bas = piece.valeur % 10 === 0 && !!monnaie.modele(piece.valeur / 10),
    billet = !!monnaie.modele(piece.valeur)?.w;
  const nature = billet ? "Un billet" : "Une pièce";
  refuser(
    monnaie,
    piece.valeur,
    bas
      ? `Pour casser ${nomPiece(monnaie, piece.valeur, 1)}, cochez « centimes ».`
      : `${nature} de ${monnaie.nomDeValeur(piece.valeur)} ne se casse pas : il n'y a rien de plus petit.`
  );
}

/** La phrase qui dit que la valeur ne change pas (et le total, quand il est affiché).
 *  @param {OutilMonnaie} monnaie la Monnaie @param {string} gauche @param {string} droite @param {string} [verbe]
 *  @returns {string} */
function phraseEchange(monnaie, gauche, droite, verbe = "valent") {
  const total = monnaie.prefs().total
    ? html` Le total ne change pas : <b>${monnaie.ecrireSomme(monnaie.total())}</b>.`
    : "";
  return html`<b>${gauche}</b> ${verbe} autant que <b>${droite}</b>.${total}`;
}

/** « Échanger » : les 10 éléments les plus proches de la pièce touchée (de même valeur) filent un à un jusqu'à la place
 *  du nouveau billet, puis il apparaît. @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function echanger(monnaie, piece) {
  const zone = $("#tapisDeMonnaie", monnaie.corps);
  if (!zone) return;
  const valeur = piece.valeur,
    plusGrande = superieure(monnaie, valeur);
  if (!plusGrande) return;
  const dix = dixProches(monnaie, piece);
  if (dix.length < 10) return;
  retenir(monnaie);
  const nouveau = billetDeChange(monnaie, plusGrande, dix, zone);
  const ids = new Set(dix.map(membre => membre.id)),
    elements = /** @type {HTMLElement[]} */ (dix.map(membre => monnaie.elements.get(membre.id)).filter(Boolean));
  /* l'état change tout de suite (le total reste le même) ; les 10 copies vivantes restent sur le tapis le temps de filer */
  elements.forEach(element => element.classList.add("monnaiePieceEnMouvement"));
  monnaie.tapis = monnaie.tapis.filter((/** @type {PieceDuTapis} */ membre) => !ids.has(membre.id));
  monnaie.tapis.push(nouveau);
  monnaie.verdict = "";
  monnaie.note = phraseEchange(monnaie, nomPiece(monnaie, valeur, 10), nomPiece(monnaie, plusGrande.valeur, 1));
  monnaie.dessinerTapis();
  animerEchange(monnaie, nouveau, elements);
}

/** Le centre d'une pièce posée, d'après la taille d'une pièce de sa valeur.
 *  @param {PieceDuTapis} membre @param {number} largeurPiece @param {number} hauteurPiece @returns {number[]} x et y */
const centreDe = (membre, largeurPiece, hauteurPiece) => [membre.x + largeurPiece / 2, membre.y + hauteurPiece / 2];

/** Les 10 éléments de même valeur les plus proches de la pièce touchée.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece @returns {PieceDuTapis[]} */
function dixProches(monnaie, piece) {
  const valeur = piece.valeur;
  const [largeurPiece, hauteurPiece] = monnaie.taille(monnaie.modele(valeur)),
    centre = (/** @type {PieceDuTapis} */ membre) => centreDe(membre, largeurPiece, hauteurPiece);
  return monnaie.tapis
    .filter((/** @type {PieceDuTapis} */ surLeTapis) => surLeTapis.valeur === valeur)
    .sort(
      (/** @type {PieceDuTapis} */ premier, /** @type {PieceDuTapis} */ second) =>
        Math.hypot(centre(premier)[0] - centre(piece)[0], centre(premier)[1] - centre(piece)[1]) -
        Math.hypot(centre(second)[0] - centre(piece)[0], centre(second)[1] - centre(piece)[1])
    )
    .slice(0, 10);
}

/** Le nouveau billet, posé au centre des dix éléments qu'il remplace.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDeMonnaie} plusGrande @param {PieceDuTapis[]} dix
 *  @param {HTMLElement} zone le tapis @returns {PieceDuTapis} */
function billetDeChange(monnaie, plusGrande, dix, zone) {
  const [largeurPiece, hauteurPiece] = monnaie.taille(monnaie.modele(dix[0].valeur)),
    centre = (/** @type {PieceDuTapis} */ membre) => centreDe(membre, largeurPiece, hauteurPiece);
  const [largeur, hauteur] = monnaie.taille(plusGrande),
    centreX = dix.reduce((somme, membre) => somme + centre(membre)[0], 0) / 10,
    centreY = dix.reduce((somme, membre) => somme + centre(membre)[1], 0) / 10;
  return {
    id: monnaie.prochainNumero++,
    valeur: plusGrande.valeur,
    x: Math.max(0, Math.min(centreX - largeur / 2, (zone.clientWidth || largeur) - largeur)),
    y: Math.max(0, Math.min(centreY - hauteur / 2, (zone.clientHeight || hauteur) - hauteur)),
  };
}

/** Les 10 éléments filent un à un jusqu'à la place du nouveau billet, puis il apparaît.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} nouveau @param {HTMLElement[]} elements les dix éléments */
function animerEchange(monnaie, nouveau, elements) {
  const billet = monnaie.elements.get(nouveau.id),
    fin = () => elements.forEach(element => element.remove());
  if (!billet || Mouv.reduit() || elements.length !== 10) {
    fin();
    return;
  }
  billet.style.opacity = "0";
  const cadreBillet = billet.getBoundingClientRect(),
    points = Array.from({ length: 10 }, (_, rang) => [
      cadreBillet.left + (((rang % 5) + 0.5) * cadreBillet.width) / 5,
      cadreBillet.top + ((Math.floor(rang / 5) + 0.5) * cadreBillet.height) / 2,
    ]);
  const cadres = elements.map(element => element.getBoundingClientRect()),
    lien = Mouv.apparier(cadres, points);
  let reste = elements.length;
  /** Fin de l'animation : le nouveau billet apparaît, les dix éléments s'effacent. */
  const montrer = () => {
    clearTimeout(secours);
    if (!billet.isConnected) {
      fin();
      return;
    }
    billet.style.opacity = "";
    Physique.souder(billet, { opacite: 0.2 });
    elements.forEach(
      element =>
        (element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).onfinish = () =>
          element.remove())
    );
    Physique.accueillir($("#monnaieTotal", monnaie.corps)); // le total, lui, n'a pas bougé
  };
  const secours = setTimeout(() => {
    reste = -1;
    billet.style.opacity = "";
    fin();
  }, 1600);
  [...elements.keys()]
    .sort((premier, second) => lien[premier] - lien[second])
    .forEach((rang, indice) => {
      const cadre = cadres[rang],
        [cibleX, cibleY] = points[lien[rang]],
        reduction = Math.min(
          1,
          ((cadreBillet.width / 5) * 0.9) / cadre.width,
          ((cadreBillet.height / 2) * 0.9) / cadre.height
        );
      const trajet = Physique.rejoindre(
        elements[rang],
        {
          dx: cibleX - (cadre.left + cadre.width / 2),
          dy: cibleY - (cadre.top + cadre.height / 2),
          sx: reduction,
          sy: reduction,
        },
        { retard: indice * 22 }
      );
      if (trajet)
        trajet.onfinish = () => {
          if (--reste === 0) montrer();
        };
    });
}

/** « Casser » : le billet s'efface et 10 plus petits jaillissent de sa place, en deux rangées de 5.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function casser(monnaie, piece) {
  const zone = $("#tapisDeMonnaie", monnaie.corps),
    plusPetite = inferieure(monnaie, piece.valeur);
  if (!zone || !plusPetite) return;
  retenir(monnaie);
  // la taille de la pièce cassée et celle des dix plus petites
  const [largeurPiece, hauteurPiece] = monnaie.taille(monnaie.modele(piece.valeur)),
    [w, h] = monnaie.taille(plusPetite),
    largeur = zone.clientWidth || 900,
    hauteur = zone.clientHeight || 400,
    billet = !!plusPetite.w;
  // l'espacement des dix : des billets qui se chevauchent, des pièces qui ne se touchent pas ; réduit au besoin pour tenir dans le tapis
  let dx = billet ? w * 0.34 : w * 1.02,
    dy = billet ? h * 0.5 : h * 1.02;
  dx = Math.max(w * 0.3, Math.min(dx, (largeur - 8 - w) / 4));
  dy = Math.max(h * 0.3, Math.min(dy, hauteur - 8 - h));
  // les deux rangées de 5 sont centrées sur la pièce cassée, sans sortir du tapis
  const centreX = piece.x + largeurPiece / 2,
    centreY = piece.y + hauteurPiece / 2,
    coinX = Math.max(4, Math.min(centreX - (dx * 4 + w) / 2, largeur - dx * 4 - w - 4)),
    coinY = Math.max(4, Math.min(centreY - (dy + h) / 2, hauteur - dy - h - 4));
  const nouveaux = Array.from({ length: 10 }, (_, rang) => ({
    id: monnaie.prochainNumero++,
    valeur: plusPetite.valeur,
    x: coinX + (rang % 5) * dx,
    y: coinY + Math.floor(rang / 5) * dy,
  }));
  // la pièce cassée s'efface mais reste marquée « vol », pour que dessinerTapis ne la retire pas en pleine animation
  const vieux = monnaie.elements.get(piece.id);
  vieux?.classList.add("monnaiePieceEnMouvement");
  monnaie.tapis = monnaie.tapis.filter((/** @type {PieceDuTapis} */ membre) => membre !== piece);
  monnaie.tapis.push(...nouveaux);
  monnaie.verdict = "";
  monnaie.note = phraseEchange(
    monnaie,
    nomPiece(monnaie, piece.valeur, 1),
    nomPiece(monnaie, plusPetite.valeur, 10),
    "vaut"
  );
  monnaie.dessinerTapis();
  // mouvements réduits : pas d'animation
  if (Mouv.reduit()) {
    vieux?.remove();
    return;
  }
  if (vieux) {
    vieux.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.04)" }], {
      duration: 170,
      fill: "forwards",
    }).onfinish = () => vieux.remove();
    setTimeout(() => vieux.remove(), 1000);
  }
  // chaque nouvelle pièce part du centre de l'ancienne, toute petite, et rejoint sa place avec un léger retard
  nouveaux.forEach((membre, indice) => {
    const element = monnaie.elements.get(membre.id);
    if (!element) return;
    Physique.rejoindre(
      element,
      { dx: centreX - (membre.x + w / 2), dy: centreY - (membre.y + h / 2), sx: 0.25, sy: 0.25 },
      { depuis: true, retard: 110 + indice * 20 }
    );
  });
  // quand toutes les pièces sont arrivées, le total ondule
  setTimeout(() => Physique.accueillir($("#monnaieTotal", monnaie.corps)), 110 + 9 * 20 + 420);
}

export { peutCasser, echangeables, armer, toucher };

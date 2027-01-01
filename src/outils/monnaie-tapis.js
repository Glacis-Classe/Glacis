/* Monnaie, tapis : poser, ranger, retirer et dessiner les pièces et les billets du tapis, glisser depuis la réserve.
   Couche : fonctions (outils/). Emploie coeur/page.js, coeur/physique.js, monnaie-echange.js, monnaie-historique.js
     et monnaie-pieces.js ; employé par outils/monnaie.js.
   Données : ne lit ni n'écrit rien lui-même : il lit et modifie le tapis de la Monnaie qui se donne à lui (liste des
     pièces posées, échelle, verdict, note).
   Accroches : aucune.
   Pourquoi ainsi : sorti de monnaie.js (fenêtre, réglages, réserve) ; la Monnaie se passe elle-même en paramètre, elle
     reste la seule à déclarer ces données. Le tapis est mis à jour pièce par pièce (rien n'est réécrit) pour que les
     mouvements d'une pièce qui vole ou qui tombe ne soient pas coupés. */
import { $, el, html } from "../coeur/page.js";
import { Physique } from "../coeur/physique.js";
import { echangeables, peutCasser, toucher } from "./monnaie-echange.js";
import { etatDuTapis, retenir } from "./monnaie-historique.js";

/** @typedef {import("./monnaie.js").PieceDeMonnaie} PieceDeMonnaie */
/** @typedef {import("./monnaie.js").OutilMonnaie} OutilMonnaie */
/** @typedef {import("./monnaie.js").PieceDuTapis} PieceDuTapis */
/** @typedef {import("./monnaie-historique.js").EtatDuTapis} EtatDuTapis */
/** D'où une pièce tombe : un point de l'écran, « vol » si elle vient de loin, ou « centre » : le centre de son élément.
 *  @typedef {{ x?: number, y?: number, vol?: boolean, centre?: boolean }} DepartDeChute */

/** Pose une pièce ou un billet sur le tapis, à la place donnée (sinon à la première place libre de sa rangée).
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @param {number} [x] @param {number} [y]
 *  @param {DepartDeChute} [depart] d'où il tombe @returns {PieceDuTapis | undefined} */
function poser(monnaie, valeur, x, y, depart) {
  const zone = $("#tapisDeMonnaie", monnaie.corps);
  if (!zone) return;
  const modele = monnaie.modele(valeur),
    largeurPiece = modele.w ? modele.w * 1.25 : /** @type {number} */ (modele.diametre) * 2.6;
  if (x == null) {
    // place libre : billets en haut, pièces en dessous, rangées par valeur
    const largeur = zone.clientWidth || 900,
      memes = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => piece.valeur === valeur);
    if (memes.length) {
      const dernier = /** @type {PieceDuTapis} */ (memes.at(-1));
      x = dernier.x + (modele.w ? 26 : largeurPiece * 0.55);
      y = dernier.y + (modele.w ? 14 : 0);
    } else {
      const memeFamille = monnaie
          .dispo()
          .filter((/** @type {PieceDeMonnaie} */ candidat) => !!candidat.w === !!modele.w),
        colonne = memeFamille.findIndex((/** @type {PieceDeMonnaie} */ candidat) => candidat.valeur === valeur),
        nombre = memeFamille.length;
      x =
        12 +
        (modele.w
          ? colonne * ((largeur - 40) / Math.max(1, nombre))
          : (nombre - 1 - colonne) * ((largeur - 40) / Math.max(1, nombre)));
      y = modele.w ? 12 : Math.max(200, (zone.clientHeight || 400) - 90);
    }
    x = Math.min(Math.max(4, /** @type {number} */ (x)), largeur - largeurPiece - 4);
  }
  const piece = { id: monnaie.prochainNumero++, valeur: valeur, x, y: /** @type {number} */ (y) };
  monnaie.tapis.push(piece);
  monnaie.verdict = "";
  monnaie.note = "";
  rendreTapis(monnaie);
  const element = depart && monnaie.elements.get(piece.id);
  if (element) {
    let { x: departX, y: departY } = depart;
    if (depart.centre) {
      const cadre = element.getBoundingClientRect();
      departX = cadre.left + cadre.width / 2;
      departY = cadre.top + cadre.height / 2;
    }
    Physique.tomber(element, /** @type {number} */ (departX), /** @type {number} */ (departY), { vol: !!depart.vol });
  }
  return piece;
}

/** Dessine le tapis, élément par élément : un billet qui vole ou qui tombe n'est jamais réécrit sous ses mouvements.
 *  @param {OutilMonnaie} monnaie la Monnaie */
function dessinerTapis(monnaie) {
  const zone = $("#tapisDeMonnaie", monnaie.corps);
  if (!zone) return;
  const preferences = monnaie.prefs();
  // la zone du tapis a été recréée (fenêtre rouverte ou reconstruite) : on repart d'une table d'éléments vide
  if (monnaie.zoneDessinee !== zone) {
    monnaie.zoneDessinee = zone;
    monnaie.elements = new Map();
  }
  // on retire les éléments dont la pièce n'est plus sur le tapis, sauf ceux qui volent encore (animation en cours)
  const ids = new Set(monnaie.tapis.map((/** @type {PieceDuTapis} */ piece) => piece.id));
  /** @type {HTMLElement[]} */ ([...zone.children]).forEach(element => {
    if (!ids.has(+(element.dataset.id ?? NaN)) && !element.classList.contains("monnaiePieceEnMouvement"))
      element.remove();
  });
  for (const id of [...monnaie.elements.keys()]) if (!ids.has(id)) monnaie.elements.delete(id);
  // marque « piecePrete » : les valeurs échangeables avec l'outil Échanger, les pièces cassables avec l'outil Casser
  const prets = monnaie.outil === "echange" ? new Set(echangeables(monnaie)) : null;
  // chaque pièce garde son élément : créé s'il manque, sinon mis à jour (image, place, marque « piecePrete »)
  for (const piece of monnaie.tapis) {
    let element = monnaie.elements.get(piece.id);
    const modele = monnaie.modele(piece.valeur);
    if (!element) {
      element = elementTapis(monnaie, piece, modele);
      monnaie.elements.set(piece.id, element);
      zone.append(element);
    } else if (element.dataset.monnaieEtat !== String(monnaie.echelle)) {
      element.innerHTML = html`${monnaie.dessin(modele)}`;
    }
    element.dataset.monnaieEtat = String(monnaie.echelle);
    element.style.left = piece.x + "px";
    element.style.top = piece.y + "px";
    element.classList.toggle("piecePrete", estPrete(monnaie, piece, prets));
  }
  // l'ordre des éléments suit celui du tapis (la dernière pièce posée est dessus) ; seuls les éléments mal rangés sont déplacés
  const ordre = monnaie.tapis.map((/** @type {PieceDuTapis} */ piece) => monnaie.elements.get(piece.id)),
    reels = [...zone.children].filter(element => !element.classList.contains("monnaiePieceEnMouvement"));
  const premierMalRange = ordre.findIndex((element, rang) => element !== reels[rang]);
  if (premierMalRange >= 0)
    ordre.slice(premierMalRange).forEach(element => zone.append(/** @type {HTMLElement} */ (element)));
  majAutourDuTapis(monnaie, zone, preferences);
}

/** Marque « piecePrete » : avec Échanger, une valeur échangeable ; avec Casser, une pièce qui se casse.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece @param {Set<number> | null} prets les valeurs échangeables
 *  @returns {boolean} */
function estPrete(monnaie, piece, prets) {
  return monnaie.outil === "echange"
    ? !!prets?.has(piece.valeur)
    : monnaie.outil === "casse" && peutCasser(monnaie, piece);
}

/** Autour du tapis : le total (ou « ? € » s'il est caché), le verdict du prix, la note, les boutons Échanger et Casser.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {HTMLElement} zone le tapis @param {{ total: boolean }} preferences */
function majAutourDuTapis(monnaie, zone, preferences) {
  const zoneTotal = $("#monnaieTotal", monnaie.corps);
  if (zoneTotal)
    zoneTotal.innerHTML = preferences.total
      ? html`Sur le tapis : <b>${monnaie.ecrireSomme(monnaie.total())}</b>`
      : html`Sur le tapis : <b class="cache">? €</b>`;
  const zoneVerdict = $("#monnaieVerdict", monnaie.corps);
  if (zoneVerdict) zoneVerdict.innerHTML = html`${monnaie.verdict}`;
  const zoneNote = $("#monnaieMessageZone", monnaie.corps);
  if (zoneNote) zoneNote.innerHTML = html`${monnaie.note}`;
  // les boutons Échanger et Casser s'allument selon l'outil ; Échanger signale qu'un échange est possible
  const boutonEchange = $("#monnaieEchanger", /** @type {HTMLElement} */ (monnaie.fenetre)),
    boutonCasse = $("#monnaieCasser", /** @type {HTMLElement} */ (monnaie.fenetre));
  boutonEchange?.classList.toggle("on", monnaie.outil === "echange");
  boutonEchange?.classList.toggle("piecePrete", monnaie.outil !== "echange" && echangeables(monnaie).length > 0);
  boutonCasse?.classList.toggle("on", monnaie.outil === "casse");
  zone.classList.toggle("outil", !!monnaie.outil);
}

/** Un billet ou une pièce du tapis : on le tire pour le déplacer (il retombe), on le tire vers la réserve pour le
 *  retirer ; un clic le retire, ou agit selon l'outil Échanger / Casser ; deux clics rapprochés le cassent.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece @param {PieceDeMonnaie} modele @returns {HTMLElement} */
function elementTapis(monnaie, piece, modele) {
  const element = el(
    "div",
    { class: "monnaiePiece", title: monnaie.nomDeValeur(piece.valeur) },
    html`${monnaie.dessin(modele)}`
  );
  element.dataset.id = String(piece.id);
  /** @type {{ x: number, y: number, departX: number, departY: number, bouge: boolean, avant: EtatDuTapis } | null} */
  let geste = null;
  const reserve = () => $("#monnaieReserveZone", monnaie.corps);
  element.addEventListener("pointerdown", evenement => {
    if (evenement.button > 0) return;
    geste = {
      x: evenement.clientX,
      y: evenement.clientY,
      departX: piece.x,
      departY: piece.y,
      bouge: false,
      avant: etatDuTapis(monnaie), // relevé avant que la pièce suive la souris
    };
    element.setPointerCapture(evenement.pointerId);
    element.style.zIndex = "5";
  });
  element.addEventListener("pointermove", evenement => {
    if (!geste) return;
    const dx = evenement.clientX - geste.x,
      dy = evenement.clientY - geste.y;
    if (Math.hypot(dx, dy) > 5) geste.bouge = true;
    if (geste.bouge) {
      piece.x = geste.departX + dx;
      piece.y = geste.departY + dy;
      element.style.left = piece.x + "px";
      element.style.top = piece.y + "px";
      const cadre = reserve()?.getBoundingClientRect();
      reserve()?.classList.toggle(
        "cible",
        !!cadre && evenement.clientY > cadre.top && evenement.clientX > cadre.left && evenement.clientX < cadre.right
      );
    }
  });
  element.addEventListener("pointerup", evenement => {
    const resultat = reserve(),
      cadre = resultat?.getBoundingClientRect();
    resultat?.classList.remove("cible");
    element.style.zIndex = "";
    if (!geste) return;
    const { bouge, avant } = geste;
    geste = null;
    if (!bouge) return toucher(monnaie, piece);
    retenir(monnaie, avant);
    if (cadre && evenement.clientY > cadre.top && evenement.clientX > cadre.left && evenement.clientX < cadre.right) {
      retirerPiece(monnaie, piece);
      return;
    }
    const rang = monnaie.tapis.indexOf(piece);
    if (rang >= 0) {
      monnaie.tapis.splice(rang, 1);
      monnaie.tapis.push(piece);
    }
    rendreTapis(monnaie);
    const cadreFinal = element.getBoundingClientRect();
    Physique.tomber(element, cadreFinal.left + cadreFinal.width / 2, cadreFinal.top + cadreFinal.height / 2); // lâché : il retombe
  });
  element.addEventListener("pointercancel", () => {
    geste = null;
    element.style.zIndex = "";
  });
  return element;
}

/** Retire une pièce ou un billet du tapis. @param {OutilMonnaie} monnaie la Monnaie @param {PieceDuTapis} piece */
function retirerPiece(monnaie, piece) {
  monnaie.tapis = monnaie.tapis.filter((/** @type {PieceDuTapis} */ surLeTapis) => surLeTapis !== piece);
  monnaie.verdict = "";
  monnaie.note = "";
  rendreTapis(monnaie);
}

/** Remet le tapis à l'échelle de sa fenêtre, puis le redessine. @param {OutilMonnaie} monnaie la Monnaie */
function rendreTapis(monnaie) {
  majEchelle(monnaie);
  dessinerTapis(monnaie);
}

/** Ajoute une pièce ou un billet (à la place donnée, sinon à la première place libre) ; « depart » : d'où il tombe.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {number} valeur en centimes @param {number} [x] @param {number} [y]
 *  @param {DepartDeChute} [depart] @returns {PieceDuTapis | undefined} */
function ajouter(monnaie, valeur, x, y, depart) {
  if (x == null) {
    const zone = $("#tapisDeMonnaie", monnaie.corps),
      largeur = zone?.clientWidth || 1200,
      hauteur = zone?.clientHeight || 500,
      modele = monnaie.modele(valeur),
      [w, h] = taille(monnaie, modele);
    /** @param {PieceDuTapis} piece @returns {PieceDeMonnaie} */
    const modeleDe = piece => monnaie.modele(piece.valeur);
    const memes = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => piece.valeur === valeur);
    if (memes.length) {
      const dernier = /** @type {PieceDuTapis} */ (memes.at(-1));
      x = dernier.x + (modele.w ? 26 : w * 0.45);
      y = dernier.y + (modele.w ? 8 : 0);
    } else {
      const billets = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => modeleDe(piece).w),
        basBillets = billets.length
          ? Math.max(
              ...billets.map((/** @type {PieceDuTapis} */ piece) => piece.y + taille(monnaie, modeleDe(piece))[1])
            )
          : 0;
      const bande = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => !!modeleDe(piece).w === !!modele.w);
      y = !modele.w && basBillets ? basBillets + 24 : 12;
      x = bande.length
        ? Math.max(...bande.map((/** @type {PieceDuTapis} */ piece) => piece.x + taille(monnaie, modeleDe(piece))[0])) +
          22
        : 12;
      if (x + w > largeur - 6) {
        x = 12;
        y =
          Math.max(...bande.map((/** @type {PieceDuTapis} */ piece) => piece.y + taille(monnaie, modeleDe(piece))[1])) +
          14;
      }
    }
    x = Math.max(4, Math.min(/** @type {number} */ (x), largeur - w - 4));
    y = Math.max(4, Math.min(/** @type {number} */ (y), hauteur - h - 4));
  }
  return poser(monnaie, valeur, x, y, depart);
}

/** Range le tapis : billets en haut, pièces en dessous, du plus grand au plus petit, en piles.
 *  @param {OutilMonnaie} monnaie la Monnaie */
function ranger(monnaie) {
  const zone = $("#tapisDeMonnaie", monnaie.corps);
  if (!zone || !monnaie.tapis.length) return;
  retenir(monnaie);
  const largeur = zone.clientWidth || 900,
    groupes = [...new Set(monnaie.tapis.map((/** @type {PieceDuTapis} */ piece) => piece.valeur))].sort(
      (premier, second) => /** @type {number} */ (second) - /** @type {number} */ (premier)
    );
  let x = 12,
    y = 12,
    hauteurDeLigne = 0,
    billets = true;
  for (const valeur of /** @type {number[]} */ (groupes)) {
    const modele = monnaie.modele(valeur),
      [w, h] = taille(monnaie, modele),
      lot = monnaie.tapis.filter((/** @type {PieceDuTapis} */ piece) => piece.valeur === valeur),
      nombre = lot.length;
    if (billets && !modele.w) {
      billets = false;
      x = 12;
      y += hauteurDeLigne + 16;
      hauteurDeLigne = 0;
    }
    const decalage = modele.w ? 22 : w * 0.42,
      largeurDuLot = w + (nombre - 1) * decalage;
    if (x + largeurDuLot > largeur - 8 && x > 12) {
      x = 12;
      y += hauteurDeLigne + 14;
      hauteurDeLigne = 0;
    }
    lot.forEach((/** @type {PieceDuTapis} */ piece, /** @type {number} */ indice) => {
      piece.x = x + indice * decalage;
      piece.y = y + (modele.w ? indice * 6 : 0);
    });
    x += largeurDuLot + 22;
    hauteurDeLigne = Math.max(hauteurDeLigne, h + (modele.w ? (nombre - 1) * 6 : 0));
  }
  rendreTapis(monnaie);
}

/** Un clic (ou Entrée, Espace) sur la réserve : la pièce ou le billet vole jusqu'au tapis, à la première place libre.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {HTMLElement} bouton le bouton de la réserve */
function prendreDansLaReserve(monnaie, bouton) {
  const { left, top, width, height } = bouton.getBoundingClientRect();
  retenir(monnaie);
  ajouter(monnaie, +(bouton.dataset.valeurPiece ?? NaN), undefined, undefined, {
    x: left + width / 2,
    y: top + height / 2,
    vol: true,
  });
}

/** Glisser depuis la réserve : un fantôme suit la souris ; lâché sur le tapis, la pièce ou le billet y tombe.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PointerEvent} evenement @param {HTMLElement} bouton le bouton de la réserve
 *  @param {HTMLElement} corps le corps de la fenêtre */
function glisserReserve(monnaie, evenement, bouton, corps) {
  if (evenement.button > 0) return;
  evenement.preventDefault();
  const valeur = +(bouton.dataset.valeurPiece ?? NaN),
    modele = monnaie.modele(valeur),
    [w, h] = taille(monnaie, modele);
  /** @type {{ x: number, y: number, bouge: boolean, fantome: HTMLElement | null }} */
  const geste = { x: evenement.clientX, y: evenement.clientY, bouge: false, fantome: null };
  const tapis = /** @type {HTMLElement} */ ($("#tapisDeMonnaie", corps));
  /** Pendant le glissement : le fantôme suit la souris et le tapis s'éclaire quand on le survole.
   *  @param {PointerEvent} suite */
  const deplacer = suite => {
    if (!geste.bouge && Math.hypot(suite.clientX - geste.x, suite.clientY - geste.y) < 6) return;
    if (!geste.fantome) {
      geste.bouge = true;
      geste.fantome = el("div", { class: "monnaieFantome" }, html`${monnaie.dessin(modele)}`);
      document.body.append(geste.fantome);
    }
    geste.fantome.style.left = suite.clientX - w / 2 + "px";
    geste.fantome.style.top = suite.clientY - h / 2 + "px";
    const cadre = tapis.getBoundingClientRect();
    tapis.classList.toggle(
      "cible",
      suite.clientX > cadre.left &&
        suite.clientX < cadre.right &&
        suite.clientY > cadre.top &&
        suite.clientY < cadre.bottom
    );
  };
  /** Fin du glissement : un simple clic pose la pièce, un lâcher sur le tapis la pose à cet endroit.
   *  @param {PointerEvent} fin */
  const lacher = fin => {
    document.removeEventListener("pointermove", deplacer);
    document.removeEventListener("pointerup", lacher);
    geste.fantome?.remove();
    tapis.classList.remove("cible");
    if (!geste.bouge) return prendreDansLaReserve(monnaie, bouton);
    const cadre = tapis.getBoundingClientRect();
    if (
      fin.clientX > cadre.left &&
      fin.clientX < cadre.right &&
      fin.clientY > cadre.top &&
      fin.clientY < cadre.bottom
    ) {
      retenir(monnaie);
      ajouter(
        monnaie,
        valeur,
        Math.max(0, Math.min(cadre.width - w, fin.clientX - cadre.left - w / 2)),
        Math.max(0, Math.min(cadre.height - h, fin.clientY - cadre.top - h / 2)),
        { x: fin.clientX, y: fin.clientY }
      ); // lâché : il tombe de la main
    }
  };
  document.addEventListener("pointermove", deplacer);
  document.addEventListener("pointerup", lacher);
}

/** Glisser une pièce ou un billet de la réserve vers le tapis, cliquer dessus, ou le prendre au clavier (Entrée, Espace).
 *  @param {OutilMonnaie} monnaie la Monnaie @param {HTMLElement} corps le corps de la fenêtre */
function brancherReserve(monnaie, corps) {
  /** @type {NodeListOf<HTMLElement>} */ (corps.querySelectorAll(".monnaieBoutonPiece[data-valeur-piece]")).forEach(
    bouton => {
      bouton.addEventListener("pointerdown", evenement => glisserReserve(monnaie, evenement, bouton, corps));
      // Entrée gardée enfoncée ne pose qu'une pièce
      bouton.addEventListener("keydown", evenement => {
        if (evenement.repeat && evenement.key === "Enter") evenement.preventDefault();
      });
      // un clic fait au clavier n'a pas d'appui (detail vaut 0) ; celui de la souris est déjà compté au relâchement
      bouton.addEventListener("click", evenement => {
        if (evenement.detail === 0) prendreDansLaReserve(monnaie, bouton);
      });
    }
  );
}

/** Le tapis suit la taille de sa fenêtre : l'échelle des pièces change.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {HTMLElement} corps le corps de la fenêtre */
function suivreTapis(monnaie, corps) {
  const zoneTapis = $("#tapisDeMonnaie", corps);
  monnaie.observateurDuTapis?.disconnect();
  if (zoneTapis && typeof ResizeObserver !== "undefined") {
    monnaie.observateurDuTapis = new ResizeObserver(() => {
      if (zoneTapis.isConnected && Math.abs(echelle(monnaie) - (monnaie.echelle || 1)) > 0.005) rendreTapis(monnaie);
    });
    monnaie.observateurDuTapis.observe(zoneTapis);
  }
}

/** Tout le tapis suit l'échelle, et rien ne déborde du tapis. @param {OutilMonnaie} monnaie la Monnaie */
function majEchelle(monnaie) {
  const nouvelleEchelle = echelle(monnaie),
    zone = $("#tapisDeMonnaie", monnaie.corps);
  if (monnaie.echelle && Math.abs(nouvelleEchelle - monnaie.echelle) > 0.005) {
    const facteur = nouvelleEchelle / monnaie.echelle;
    monnaie.tapis.forEach((/** @type {PieceDuTapis} */ piece) => {
      piece.x *= facteur;
      piece.y *= facteur;
    });
  }
  monnaie.echelle = nouvelleEchelle;
  if (zone?.clientWidth && zone.clientHeight)
    monnaie.tapis.forEach((/** @type {PieceDuTapis} */ piece) => {
      const [w, h] = taille(monnaie, monnaie.modele(piece.valeur));
      piece.x = Math.max(0, Math.min(piece.x, zone.clientWidth - w));
      piece.y = Math.max(0, Math.min(piece.y, zone.clientHeight - h));
    });
}

/** Billets et pièces à l'échelle du tapis : un billet tient sur un quart de sa largeur et un peu plus de la moitié de sa
 *  hauteur (taille d'origine au plus, le tiers au moins) ; quand la fenêtre change de taille, tout le tapis suit.
 *  @param {OutilMonnaie} monnaie la Monnaie @returns {number} */
function echelle(monnaie) {
  const zone = $("#tapisDeMonnaie", monnaie.corps);
  if (!zone?.clientWidth || !zone.clientHeight) return monnaie.echelle || 1;
  return Math.max(0.3, Math.min(1, (zone.clientWidth * 0.24) / 294, (zone.clientHeight * 0.45) / 154));
}

/** La taille (largeur, hauteur) d'une pièce ou d'un billet à l'échelle du tapis.
 *  @param {OutilMonnaie} monnaie la Monnaie @param {PieceDeMonnaie} modele @returns {number[]} */
function taille(monnaie, modele) {
  const nombre = monnaie.echelle || 1;
  if (!modele.w) {
    const diametre = /** @type {number} */ (modele.diametre) * monnaie.pixelsParMillimetre * nombre;
    return [diametre, diametre];
  }
  /* les grands billets (200 € et 500 €) sont dessinés plus allongés */
  const rapport = modele.valeur >= 20000 ? 0.5125 : /** @type {number} */ (modele.h) / modele.w;
  return [modele.w * 2 * nombre, modele.w * 2 * nombre * rapport];
}

export { dessinerTapis, retirerPiece, rendreTapis, ajouter, ranger, brancherReserve, suivreTapis, taille };

/* =====================================================================
   ÉCHECS : moteur de règles (coups légaux, échec, mat, pat, roque,
   prise en passant, promotion, nulles) · notation française
   Case : 0 = a8 … 63 = h1 · pièces « FEN » : PNBRQK blancs, pnbrqk noirs
   État d'une partie : « plateau » (64 cases), « trait », droits de roque « roques »,
   « caseEnPassant », demi-coups « h », numéro du coup « n ».
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   ===================================================================== */
function fabriqueMoteur() {
  /** La couleur d'une pièce : « w » (blancs), « b » (noirs) ou null s'il n'y a rien. */
  function couleurDe(piece) {
    if (!piece) return null;
    return piece === piece.toUpperCase() ? "w" : "b";
  }
  const typeDe = piece => (piece ? piece.toLowerCase() : null);
  const colonneDe = indice => indice & 7,
    rangeeDe = indice => indice >> 3;
  const LETTRES_COLONNES = "abcdefgh";
  const nomDeCase = indice => LETTRES_COLONNES[colonneDe(indice)] + (8 - rangeeDe(indice));
  const indiceDeCase = nom => (8 - +nom[1]) * 8 + LETTRES_COLONNES.indexOf(nom[0]);
  const DEPART = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const REGLES = { tour: true, doublePas: true, ep: true, roque: true, promo: "choix" };
  /** Lit une position écrite en FEN et rend l'état de la partie. */
  function lireFen(texteFen) {
    const [positionTexte, trait = "w", droits = "-", priseEnPassant = "-", demiCoups = "0", numero = "1"] = texteFen
      .trim()
      .split(/\s+/);
    const plateau = [];
    for (const caractere of positionTexte.replace(/\//g, "")) {
      if (/\d/.test(caractere)) for (let vide = 0; vide < +caractere; vide++) plateau.push(null);
      else plateau.push(caractere);
    }
    while (plateau.length < 64) plateau.push(null);
    return {
      plateau: plateau.slice(0, 64),
      trait,
      roques: { K: droits.includes("K"), Q: droits.includes("Q"), k: droits.includes("k"), q: droits.includes("q") },
      caseEnPassant: priseEnPassant === "-" ? null : indiceDeCase(priseEnPassant),
      h: +demiCoups || 0,
      n: +numero || 1,
    };
  }
  /** Écrit l'état en FEN ; « court » enlève les deux compteurs (comparaison de positions). */
  function notationFen(etat, court) {
    let positionTexte = "";
    for (let rangee = 0; rangee < 8; rangee++) {
      let vides = 0;
      for (let colonne = 0; colonne < 8; colonne++) {
        const piece = etat.plateau[rangee * 8 + colonne];
        if (!piece) vides++;
        else {
          if (vides) positionTexte += vides;
          vides = 0;
          positionTexte += piece;
        }
      }
      if (vides) positionTexte += vides;
      if (rangee < 7) positionTexte += "/";
    }
    const droits = [..."KQkq"].filter(lettre => etat.roques[lettre]).join("") || "-";
    const base = `${positionTexte} ${etat.trait} ${droits} ${etat.caseEnPassant == null ? "-" : nomDeCase(etat.caseEnPassant)}`;
    return court ? base : `${base} ${etat.h} ${etat.n}`;
  }
  /** Une copie de l'état de la partie : le plateau et les droits au roque sont recopiés, rien n'est partagé. */
  const cloner = etat => ({
    plateau: etat.plateau.slice(),
    trait: etat.trait,
    roques: { ...etat.roques },
    caseEnPassant: etat.caseEnPassant,
    h: etat.h,
    n: etat.n,
  });
  const SAUTS_CAVALIER = [
    [1, 2],
    [2, 1],
    [-1, 2],
    [-2, 1],
    [1, -2],
    [2, -1],
    [-1, -2],
    [-2, -1],
  ];
  const PAS_ROI = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const DIAGONALES = [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ],
    DROITES = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
  const dansLePlateau = (colonne, rangee) => colonne >= 0 && colonne < 8 && rangee >= 0 && rangee < 8;
  /** Les directions d'une pièce qui glisse : fou (diagonales), tour (droites) ou dame (les deux). */
  function directionsDe(type) {
    if (type === "b") return DIAGONALES;
    if (type === "r") return DROITES;
    return [...DIAGONALES, ...DROITES];
  }
  /** La case (colonne, rangée) porte-t-elle une pièce de cette couleur et d'un de ces types ? */
  function pieceDeCouleurEtType(plateau, colonne, rangee, couleur, types) {
    if (!dansLePlateau(colonne, rangee)) return false;
    const piece = plateau[rangee * 8 + colonne];
    return !!piece && couleurDe(piece) === couleur && types.includes(typeDe(piece));
  }
  /** En glissant depuis (colonne, rangée) dans une direction, la première pièce rencontrée attaque-t-elle ? */
  function glisseJusqua(plateau, colonne, rangee, direction, couleur, type) {
    const [pasColonne, pasRangee] = direction;
    let colonneVisee = colonne + pasColonne,
      rangeeVisee = rangee + pasRangee;
    while (dansLePlateau(colonneVisee, rangeeVisee)) {
      const piece = plateau[rangeeVisee * 8 + colonneVisee];
      if (piece) return couleurDe(piece) === couleur && (typeDe(piece) === type || typeDe(piece) === "q");
      colonneVisee += pasColonne;
      rangeeVisee += pasRangee;
    }
    return false;
  }
  /* la case « indice » est-elle attaquée par la couleur « couleur » ? */
  function attaquee(etat, indice, couleur) {
    const colonne = colonneDe(indice),
      rangee = rangeeDe(indice),
      plateau = etat.plateau,
      versLeHaut = couleur === "w" ? 1 : -1; // un pion blanc attaque vers le haut (rangée - 1)
    for (const ecart of [-1, 1])
      if (pieceDeCouleurEtType(plateau, colonne + ecart, rangee + versLeHaut, couleur, ["p"])) return true;
    for (const [pasColonne, pasRangee] of SAUTS_CAVALIER)
      if (pieceDeCouleurEtType(plateau, colonne + pasColonne, rangee + pasRangee, couleur, ["n"])) return true;
    for (const [pasColonne, pasRangee] of PAS_ROI)
      if (pieceDeCouleurEtType(plateau, colonne + pasColonne, rangee + pasRangee, couleur, ["k"])) return true;
    for (const [directions, type] of [
      [DIAGONALES, "b"],
      [DROITES, "r"],
    ])
      for (const direction of directions)
        if (glisseJusqua(plateau, colonne, rangee, direction, couleur, type)) return true;
    return false;
  }
  const roi = (etat, couleur) => etat.plateau.indexOf(couleur === "w" ? "K" : "k");
  const enEchec = (etat, couleur) => {
    const caseDuRoi = roi(etat, couleur);
    return caseDuRoi >= 0 && attaquee(etat, caseDuRoi, couleur === "w" ? "b" : "w");
  };
  /** Les coups d'un pion : avance d'une ou deux cases, promotion, prises (dont la prise en passant). */
  function coupsDePion(etat, indice, regles) {
    const plateau = etat.plateau,
      sortie = [],
      couleur = couleurDe(plateau[indice]),
      colonne = colonneDe(indice),
      rangee = rangeeDe(indice);
    const ajoute = (arrivee, supplement = {}) => sortie.push({ depart: indice, arrivee, ...supplement });
    const sens = couleur === "w" ? -1 : 1,
      rangeeDepart = couleur === "w" ? 6 : 1,
      derniereRangee = couleur === "w" ? 0 : 7;
    /** Arriver sur la dernière rangée donne quatre coups (dame, tour, fou, cavalier) sauf au mini-jeu « victoire ». */
    const avecPromotion = (arrivee, supplement = {}) => {
      if (rangeeDe(arrivee) === derniereRangee && regles.promo !== "victoire")
        for (const promotion of ["q", "r", "b", "n"]) ajoute(arrivee, { ...supplement, promo: promotion });
      else ajoute(arrivee, supplement);
    };
    const rangeeSuivante = rangee + sens;
    if (dansLePlateau(colonne, rangeeSuivante) && !plateau[rangeeSuivante * 8 + colonne]) {
      avecPromotion(rangeeSuivante * 8 + colonne);
      const rangeeDouble = rangee + 2 * sens;
      if (regles.doublePas && rangee === rangeeDepart && !plateau[rangeeDouble * 8 + colonne])
        ajoute(rangeeDouble * 8 + colonne, { double: true });
    }
    for (const ecart of [-1, 1]) {
      const colonneVisee = colonne + ecart;
      if (dansLePlateau(colonneVisee, rangeeSuivante))
        prisesDePion(etat, indice, regles, rangeeSuivante * 8 + colonneVisee, colonneVisee, avecPromotion, ajoute);
    }
    return sortie;
  }
  /** La prise d'un pion sur la case « arrivee » : pièce adverse, ou prise en passant sur une case vide. */
  function prisesDePion(etat, indice, regles, arrivee, colonneVisee, avecPromotion, ajoute) {
    const plateau = etat.plateau,
      adversaire = couleurDe(plateau[indice]) === "w" ? "b" : "w";
    if (plateau[arrivee] && couleurDe(plateau[arrivee]) === adversaire)
      avecPromotion(arrivee, { prise: plateau[arrivee] });
    else if (regles.ep && etat.caseEnPassant === arrivee && !plateau[arrivee])
      ajoute(arrivee, { enPassant: true, prise: plateau[rangeeDe(indice) * 8 + colonneVisee] });
  }
  const DROITS_DE_ROQUE = { w: { k: "K", q: "Q" }, b: { k: "k", q: "q" } };
  /** Le roque d'un côté est-il possible ? Droit conservé, tour en place, cases entre elles libres, roi non menacé en chemin. */
  function roquePossible(etat, indice, couleur, cote) {
    const droit = DROITS_DE_ROQUE[couleur][cote],
      sens = cote === "k" ? 1 : -1,
      distanceTour = cote === "k" ? 3 : 4,
      tour = couleur === "w" ? "R" : "r",
      adversaire = couleur === "w" ? "b" : "w";
    if (!etat.roques[droit] || etat.plateau[indice + sens * distanceTour] !== tour) return false;
    for (let pas = 1; pas < distanceTour; pas++) if (etat.plateau[indice + sens * pas]) return false;
    return [0, 1, 2].every(pas => !attaquee(etat, indice + sens * pas, adversaire));
  }
  /** Les deux roques possibles du roi en « indice » (cases libres, non attaquées, droits conservés). */
  function coupsDeRoque(etat, indice, couleur) {
    const sortie = [];
    if (roquePossible(etat, indice, couleur, "k")) sortie.push({ depart: indice, arrivee: indice + 2, roque: "k" });
    if (roquePossible(etat, indice, couleur, "q")) sortie.push({ depart: indice, arrivee: indice - 2, roque: "q" });
    return sortie;
  }
  /** Les coups d'un cavalier ou d'un roi (et le roque du roi resté sur sa case de départ). */
  function coupsDeSaut(etat, indice, regles) {
    const plateau = etat.plateau,
      sortie = [],
      piece = plateau[indice],
      couleur = couleurDe(piece),
      type = typeDe(piece),
      adversaire = couleur === "w" ? "b" : "w",
      colonne = colonneDe(indice),
      rangee = rangeeDe(indice);
    for (const [pasColonne, pasRangee] of type === "n" ? SAUTS_CAVALIER : PAS_ROI) {
      const colonneVisee = colonne + pasColonne,
        rangeeVisee = rangee + pasRangee;
      if (!dansLePlateau(colonneVisee, rangeeVisee)) continue;
      const arrivee = rangeeVisee * 8 + colonneVisee;
      if (!plateau[arrivee]) sortie.push({ depart: indice, arrivee });
      else if (couleurDe(plateau[arrivee]) === adversaire)
        sortie.push({ depart: indice, arrivee, prise: plateau[arrivee] });
    }
    if (type === "k" && regles.roque && indice === (couleur === "w" ? 60 : 4))
      sortie.push(...coupsDeRoque(etat, indice, couleur));
    return sortie;
  }
  /** Les coups d'un fou, d'une tour ou d'une dame : on glisse jusqu'à une pièce ou au bord. */
  function coupsGlissants(etat, indice) {
    const plateau = etat.plateau,
      sortie = [],
      piece = plateau[indice],
      adversaire = couleurDe(piece) === "w" ? "b" : "w",
      colonne = colonneDe(indice),
      rangee = rangeeDe(indice);
    for (const [pasColonne, pasRangee] of directionsDe(typeDe(piece))) {
      let colonneVisee = colonne + pasColonne,
        rangeeVisee = rangee + pasRangee;
      while (dansLePlateau(colonneVisee, rangeeVisee)) {
        const arrivee = rangeeVisee * 8 + colonneVisee;
        if (!plateau[arrivee]) sortie.push({ depart: indice, arrivee });
        else {
          if (couleurDe(plateau[arrivee]) === adversaire)
            sortie.push({ depart: indice, arrivee, prise: plateau[arrivee] });
          break;
        }
        colonneVisee += pasColonne;
        rangeeVisee += pasRangee;
      }
    }
    return sortie;
  }
  /* coups « possibles » d'une pièce, sans vérifier la mise en échec de son roi */
  function pseudo(etat, indice, regles = REGLES) {
    const piece = etat.plateau[indice];
    if (!piece) return [];
    const type = typeDe(piece);
    if (type === "p") return coupsDePion(etat, indice, regles);
    if (type === "n" || type === "k") return coupsDeSaut(etat, indice, regles);
    return coupsGlissants(etat, indice);
  }
  /** Retire au bon camp les droits de roque quand le roi ou une tour bouge, ou qu'une tour est prise. */
  function retirerLesDroitsDeRoque(nouvelEtat, coup, couleur, type) {
    if (type === "k") {
      if (couleur === "w") nouvelEtat.roques.K = nouvelEtat.roques.Q = false;
      else nouvelEtat.roques.k = nouvelEtat.roques.q = false;
    }
    for (const [caseDeTour, droit] of [
      [63, "K"],
      [56, "Q"],
      [7, "k"],
      [0, "q"],
    ])
      if (coup.depart === caseDeTour || coup.arrivee === caseDeTour) nouvelEtat.roques[droit] = false;
  }
  /** Joue un coup sur une copie de l'état : déplacement, promotion, prise en passant, roque, compteurs, trait. */
  function jouer(etat, coup) {
    const nouvelEtat = cloner(etat),
      piece = nouvelEtat.plateau[coup.depart],
      couleur = couleurDe(piece),
      type = typeDe(piece);
    let pieceArrivee = piece;
    if (coup.promo) pieceArrivee = couleur === "w" ? coup.promo.toUpperCase() : coup.promo;
    nouvelEtat.plateau[coup.arrivee] = pieceArrivee;
    nouvelEtat.plateau[coup.depart] = null;
    if (coup.enPassant) nouvelEtat.plateau[coup.arrivee + (couleur === "w" ? 8 : -8)] = null;
    if (coup.roque === "k") {
      nouvelEtat.plateau[coup.depart + 1] = nouvelEtat.plateau[coup.depart + 3];
      nouvelEtat.plateau[coup.depart + 3] = null;
    }
    if (coup.roque === "q") {
      nouvelEtat.plateau[coup.depart - 1] = nouvelEtat.plateau[coup.depart - 4];
      nouvelEtat.plateau[coup.depart - 4] = null;
    }
    retirerLesDroitsDeRoque(nouvelEtat, coup, couleur, type);
    nouvelEtat.caseEnPassant = coup.double ? (coup.depart + coup.arrivee) / 2 : null;
    nouvelEtat.h = type === "p" || coup.prise ? 0 : etat.h + 1;
    if (couleur === "b") nouvelEtat.n = etat.n + 1;
    nouvelEtat.trait = couleur === "w" ? "b" : "w";
    return nouvelEtat;
  }
  /* coups légaux : le roi de celui qui joue ne doit pas rester en échec (s'il y a un roi) */
  function legaux(etat, regles = REGLES, caseDeDepart = null, couleurImposee = null) {
    const sortie = [];
    for (let indice = 0; indice < 64; indice++) {
      const piece = etat.plateau[indice];
      if (!piece || (caseDeDepart != null && indice !== caseDeDepart)) continue;
      const couleur = couleurDe(piece);
      if (couleurImposee ? couleur !== couleurImposee : regles.tour && couleur !== etat.trait) continue;
      for (const coup of pseudo(etat, indice, regles)) {
        if (!enEchec(jouer(etat, coup), couleur)) sortie.push(coup);
      }
    }
    return sortie;
  }
  const LETTRE = { k: "R", q: "D", r: "T", b: "F", n: "C", p: "" };
  /** Ce qu'il faut ajouter à la notation quand deux pièces identiques peuvent aller sur la même case. */
  function precisionDeDepart(coup, autres) {
    if (!autres.some(autre => colonneDe(autre.depart) === colonneDe(coup.depart)))
      return LETTRES_COLONNES[colonneDe(coup.depart)];
    if (!autres.some(autre => rangeeDe(autre.depart) === rangeeDe(coup.depart))) return 8 - rangeeDe(coup.depart);
    return nomDeCase(coup.depart);
  }
  /** La notation française d'un coup (« Cf3 », « exd5 », « O-O », avec « + » pour l'échec et « # » pour le mat). */
  function san(etat, coup, regles = REGLES) {
    const piece = etat.plateau[coup.depart],
      type = typeDe(piece),
      couleur = couleurDe(piece);
    let notation;
    if (coup.roque) notation = coup.roque === "k" ? "O-O" : "O-O-O";
    else {
      notation = LETTRE[type];
      if (type === "p") {
        if (coup.prise) notation += LETTRES_COLONNES[colonneDe(coup.depart)] + "x";
      } else {
        const autres = legaux(etat, { ...regles, tour: false }, null, couleur).filter(
          autre =>
            autre.arrivee === coup.arrivee && autre.depart !== coup.depart && etat.plateau[autre.depart] === piece
        );
        if (autres.length) notation += precisionDeDepart(coup, autres);
        if (coup.prise) notation += "x";
      }
      notation += nomDeCase(coup.arrivee);
      if (coup.promo) notation += "=" + LETTRE[coup.promo];
    }
    const apres = jouer(etat, coup),
      adversaire = couleur === "w" ? "b" : "w";
    if (enEchec(apres, adversaire))
      notation += legaux(apres, { ...regles, tour: true }, null, adversaire).length ? "+" : "#";
    return notation;
  }
  /* matériel insuffisant pour mater (avec les deux rois) */
  function insuffisant(etat) {
    const pieces = etat.plateau
      .filter(Boolean)
      .map(piece => piece.toLowerCase())
      .filter(piece => piece !== "k");
    return pieces.length === 0 || (pieces.length === 1 && (pieces[0] === "b" || pieces[0] === "n"));
  }
  /** Les cases contrôlées (attaquées) par un pion, un cavalier ou un roi. */
  function controleDePionOuSaut(etat, indice) {
    const piece = etat.plateau[indice],
      type = typeDe(piece),
      colonne = colonneDe(indice),
      rangee = rangeeDe(indice),
      sortie = [];
    if (type === "p") {
      const rangeeVisee = rangee + (couleurDe(piece) === "w" ? -1 : 1);
      for (const ecart of [-1, 1])
        if (dansLePlateau(colonne + ecart, rangeeVisee)) sortie.push(rangeeVisee * 8 + colonne + ecart);
      return sortie;
    }
    for (const [pasColonne, pasRangee] of type === "n" ? SAUTS_CAVALIER : PAS_ROI)
      if (dansLePlateau(colonne + pasColonne, rangee + pasRangee))
        sortie.push((rangee + pasRangee) * 8 + colonne + pasColonne);
    return sortie;
  }
  /* cases contrôlées (attaquées) par la pièce en « indice » */
  function controle(etat, indice) {
    const piece = etat.plateau[indice];
    if (!piece) return [];
    const type = typeDe(piece);
    if (type === "p" || type === "n" || type === "k") return controleDePionOuSaut(etat, indice);
    const colonne = colonneDe(indice),
      rangee = rangeeDe(indice),
      sortie = [];
    for (const [pasColonne, pasRangee] of directionsDe(type)) {
      let colonneVisee = colonne + pasColonne,
        rangeeVisee = rangee + pasRangee;
      while (dansLePlateau(colonneVisee, rangeeVisee)) {
        sortie.push(rangeeVisee * 8 + colonneVisee);
        if (etat.plateau[rangeeVisee * 8 + colonneVisee]) break;
        colonneVisee += pasColonne;
        rangeeVisee += pasRangee;
      }
    }
    return sortie;
  }
  return {
    controle,
    lireFen,
    notationFen,
    jouer,
    legaux,
    pseudo,
    san,
    enEchec,
    attaquee,
    roi,
    insuffisant,
    couleurDe,
    typeDe,
    nomDeCase,
    indiceDeCase,
    colonneDe,
    rangeeDe,
    DEPART,
    REGLES,
    LETTRE,
  };
}
const Moteur = fabriqueMoteur();

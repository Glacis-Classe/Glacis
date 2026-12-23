/* =====================================================================
   ÉCHECS : le robot adversaire. Recherche alpha-bêta (négamax) avec
   quiescence, tables de position des pièces, cinq niveaux.
   chercherCoup n'utilise que ses paramètres : il tourne dans un Worker.
   © 2026 Franck VARAULT — licence GNU GPL version 3 ou ultérieure
   (SPDX : GPL-3.0-or-later).
   Tables de position (PST) et valeurs des pièces : « Simplified Evaluation
   Function » de Tomasz Michniewski (Chess Programming Wiki), publiée pour
   être réutilisée.
   ===================================================================== */
/** Cherche le meilleur coup du trait pour le niveau demandé (1 à 5) ; rend { de, a, promo } ou null s'il n'y a aucun coup. */
function chercherCoup(moteur, positionFen, reglesDemandees, niveau) {
  const etatDepart = moteur.lireFen(positionFen);
  const regles = { ...reglesDemandees, tour: true };
  const coupsDepart = moteur.legaux(etatDepart, regles);
  if (!coupsDepart.length) return null;
  const auHasard = liste => liste[Math.floor(Math.random() * liste.length)];
  const versCoupSimple = coup => ({ depart: coup.depart, arrivee: coup.arrivee, promo: coup.promo || null });
  if (niveau <= 1) {
    // débutant : au hasard, avec un faible pour les prises
    const prises = coupsDepart.filter(coup => coup.prise);
    return versCoupSimple(prises.length && Math.random() < 0.45 ? auHasard(prises) : auHasard(coupsDepart));
  }
  const VALEUR_DES_PIECES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const TABLES_DE_POSITION = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5,
      5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5,
      15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20,
      -40, -50, -40, -30, -30, -30, -30, -40, -50,
    ],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10,
      10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20,
      -10, -10, -10, -10, -10, -10, -20,
    ],
    r: [
      0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0,
      0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
    ],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5,
      0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5,
      -10, -10, -20,
    ],
    k: [
      -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
      -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20,
      -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
    ],
    roiEnFinale: [
      -50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30,
      -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50,
    ],
  };
  const GAIN = 90000,
    MAT = 100000;
  const victoire = regles.promo === "victoire";
  const sansRois = etatDepart.plateau.indexOf("K") < 0 && etatDepart.plateau.indexOf("k") < 0;
  /** Le signe d'une couleur : +1 pour les blancs, −1 pour les noirs. */
  const signeDe = couleur => (couleur === "w" ? 1 : -1);
  /** Le matériel total d'une couleur (somme des valeurs de ses pièces). */
  const materielDe = (etat, couleur) =>
    etat.plateau.reduce(
      (total, piece) =>
        total + (piece && moteur.couleurDe(piece) === couleur ? VALEUR_DES_PIECES[moteur.typeDe(piece)] : 0),
      0
    );
  /** Score des pièces vu des blancs : valeur, case (tables de position), et avance des pions aux mini-jeux. */
  function scoreDesPieces(etat) {
    let score = 0,
      lourdes = 0;
    for (const piece of etat.plateau) if (piece && "qQrR".includes(piece)) lourdes++;
    const finale = lourdes <= 2;
    for (let indice = 0; indice < 64; indice++) {
      const piece = etat.plateau[indice];
      if (!piece) continue;
      const couleur = moteur.couleurDe(piece),
        type = moteur.typeDe(piece),
        caseDeLaTable = couleur === "w" ? indice : (7 - (indice >> 3)) * 8 + (indice & 7);
      let valeur =
        VALEUR_DES_PIECES[type] +
        ((type === "k" && finale ? TABLES_DE_POSITION.roiEnFinale : TABLES_DE_POSITION[type])[caseDeLaTable] || 0);
      if (type === "p" && (victoire || sansRois)) {
        const avance = couleur === "w" ? 6 - (indice >> 3) : (indice >> 3) - 1;
        valeur += avance * avance * 14;
      }
      score += signeDe(couleur) * valeur;
    }
    return score;
  }
  /** Finale « roi seul » : le camp qui a tout le matériel gagne des points en poussant le roi adverse vers le bord. */
  function bonusRoiSeul(etat) {
    const materielBlanc = materielDe(etat, "w"),
      materielNoir = materielDe(etat, "b");
    if (Math.abs(materielBlanc - materielNoir) < 400 || Math.min(materielBlanc, materielNoir) !== 0) return 0;
    const fort = materielBlanc > materielNoir ? "w" : "b",
      faible = fort === "w" ? "b" : "w",
      roiFaible = moteur.roi(etat, faible),
      roiFort = moteur.roi(etat, fort);
    if (roiFaible < 0 || roiFort < 0) return 0;
    const colonne = roiFaible & 7,
      rangee = roiFaible >> 3,
      eloignementDuCentre = Math.max(3 - colonne, colonne - 4) + Math.max(3 - rangee, rangee - 4);
    const distanceEntreRois = Math.abs(colonne - (roiFort & 7)) + Math.abs(rangee - (roiFort >> 3));
    return signeDe(fort) * (eloignementDuCentre * 30 + (14 - distanceEntreRois) * 12);
  }
  /** Évalue une position du point de vue de celui qui a le trait (positif : il est mieux). */
  function evaluer(etat) {
    const score = scoreDesPieces(etat) + (sansRois ? 0 : bonusRoiSeul(etat));
    return etat.trait === "w" ? score : -score;
  }
  /* fins de partie propres aux mini-jeux (score pour celui qui a le trait) */
  function terminal(etat, profondeurAtteinte) {
    if (victoire)
      for (let colonne = 0; colonne < 8; colonne++) {
        if (etat.plateau[colonne] === "P") return (etat.trait === "w" ? 1 : -1) * (GAIN - profondeurAtteinte);
        if (etat.plateau[56 + colonne] === "p") return (etat.trait === "b" ? 1 : -1) * (GAIN - profondeurAtteinte);
      }
    if (sansRois) {
      const resteDesPieces = couleur => etat.plateau.some(piece => piece && moteur.couleurDe(piece) === couleur);
      if (!resteDesPieces(etat.trait)) return -(GAIN - profondeurAtteinte);
      if (!resteDesPieces(etat.trait === "w" ? "b" : "w")) return GAIN - profondeurAtteinte;
    }
    return null;
  }
  /** L'intérêt d'un coup pour l'ordre d'essai : les prises (de grosses pièces) et les promotions d'abord. */
  const interetDuCoup = coup =>
    (coup.prise ? 10 * VALEUR_DES_PIECES[moteur.typeDe(coup.prise)] : 0) + (coup.promo ? 800 : 0);
  /** Trie les coups du plus intéressant au moins intéressant (essayer d'abord les meilleurs coupe plus de branches). */
  const ordonner = coups => coups.sort((premier, second) => interetDuCoup(second) - interetDuCoup(premier));
  let noeuds = 0,
    limite = Infinity,
    stop = false;
  /** Recherche de quiescence : on continue les prises et promotions en dame pour ne pas s'arrêter au milieu d'un échange. */
  function quiescence(etat, alpha, beta, profondeurAtteinte, reste) {
    const fin = terminal(etat, profondeurAtteinte);
    if (fin !== null) return fin;
    const pose = evaluer(etat);
    if (pose >= beta) return beta;
    if (pose > alpha) alpha = pose;
    if (reste <= 0) return alpha;
    for (const coup of ordonner(
      moteur.legaux(etat, regles).filter(candidat => candidat.prise || candidat.promo === "q")
    )) {
      const note = -quiescence(moteur.jouer(etat, coup), -beta, -alpha, profondeurAtteinte + 1, reste - 1);
      if (note >= beta) return beta;
      if (note > alpha) alpha = note;
    }
    return alpha;
  }
  /** Négamax avec élagage alpha-bêta : la note de la position pour celui qui a le trait, à « profondeur » demi-coups. */
  function negamax(etat, profondeur, alpha, beta, profondeurAtteinte, profondeurCalme) {
    if ((++noeuds & 255) === 0 && Date.now() > limite) stop = true;
    if (stop) return 0;
    const fin = terminal(etat, profondeurAtteinte);
    if (fin !== null) return fin;
    if (profondeur === 0) return quiescence(etat, alpha, beta, profondeurAtteinte, profondeurCalme);
    const coups = moteur.legaux(etat, regles);
    if (!coups.length) return moteur.enEchec(etat, etat.trait) ? -(MAT - profondeurAtteinte) : 0;
    for (const coup of ordonner(coups)) {
      const note = -negamax(
        moteur.jouer(etat, coup),
        profondeur - 1,
        -beta,
        -alpha,
        profondeurAtteinte + 1,
        profondeurCalme
      );
      if (note >= beta) return beta;
      if (note > alpha) alpha = note;
    }
    return alpha;
  }
  /** Les réglages d'un niveau : profondeur de recherche, profondeur de quiescence, bruit ajouté aux notes, temps limite. */
  const REGLAGES_PAR_NIVEAU = {
    2: { profondeur: 1, profondeurCalme: 0, bruit: 90 },
    3: { profondeur: 2, profondeurCalme: 2, bruit: 30 },
    4: { profondeur: 3, profondeurCalme: 4, bruit: 8 },
    5: { profondeur: 5, profondeurCalme: 6, bruit: 0, temps: 2500 },
  };
  const reglage = REGLAGES_PAR_NIVEAU[niveau] || { profondeur: 2, profondeurCalme: 2, bruit: 30 };
  /** Approfondissement itératif : on cherche à 1, 2, 3… demi-coups, en réessayant d'abord les meilleurs coups trouvés. */
  function meilleurCoupTrouve() {
    let meilleurs = ordonner(coupsDepart.slice());
    limite = reglage.temps ? Date.now() + reglage.temps : Infinity;
    let choix = meilleurs[0];
    for (let profondeur = 1; profondeur <= reglage.profondeur; profondeur++) {
      const notes = [];
      for (const coup of meilleurs) {
        const note = -negamax(
          moteur.jouer(etatDepart, coup),
          profondeur - 1,
          -Infinity,
          Infinity,
          1,
          reglage.profondeurCalme
        );
        if (stop) break;
        notes.push({ coup, note: note + (Math.random() * 2 - 1) * reglage.bruit });
        if (note >= GAIN - 50) break; // gain immédiat trouvé
      }
      if (stop && profondeur > 1) break;
      notes.sort((premier, second) => second.note - premier.note);
      meilleurs = [
        ...notes.map(entree => entree.coup),
        ...meilleurs.filter(coup => !notes.some(entree => entree.coup === coup)),
      ];
      choix = notes[0]?.coup || choix;
      if (stop) break;
    }

    return choix;
  }
  const choix = meilleurCoupTrouve();
  return versCoupSimple(choix);
}

const NIVEAUX_BOT = [
  [1, "Débutant", "joue un peu au hasard"],
  [2, "Facile", "prend ce qui traîne"],
  [3, "Moyen", "réfléchit 2 coups à l'avance"],
  [4, "Fort", "réfléchit 3 coups à l'avance"],
  [5, "Expert", "réfléchit jusqu'à 2 secondes"],
];

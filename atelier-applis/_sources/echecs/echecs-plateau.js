/* =====================================================================
   ÉCHECS — la page, l'échiquier, les pièces prises, le panneau de côté
   Suite de echecs.js : les fichiers des échecs forment UN seul script (construire.py les pose, dans cet ordre) ; les
   méthodes de ces fichiers complètent l'objet Echecs (Echecs.declarerPartie), donc « this » y est toujours Echecs.
   ===================================================================== */

Echecs.declarerPartie({
  /* ----- mise en place de la page ----- */
  monter() {
    const zone = chercher("#zone");
    poser(
      zone,
      html`<div class="echiquier"><div class="colonneEchiquier"><div class="piecesCapturees" id="capturesHaut"></div><div class="casesEchiquier" id="zoneEchiquier" aria-label="Échiquier"></div><div class="piecesCapturees" id="capturesBas"></div></div><div class="panneauLateral" id="zonePanneauLateral"></div></div>`
    );
    this.assurer();
    this.brancherPlateau(chercher("#zoneEchiquier"));
    new ResizeObserver(() => this.dimensionner()).observe(zone);
    document.addEventListener("keydown", evenement => {
      if (this.touche(evenement)) evenement.preventDefault();
    });
    this.rendreBarre();
    this.dimensionner();
    this.rendre();
    setTimeout(() => this.botJouer(), 300);
  },
  /** Règle la taille de l'échiquier d'après la place libre ; sur un écran étroit, le panneau passe sous
   *  l'échiquier. */
  dimensionner() {
    const zone = chercher("#zone"),
      e = chercher(".echiquier");
    if (!zone || !e) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize),
      largeur = zone.clientWidth;
    const etroit = largeur < 52 * rem;
    document.body.classList.toggle("ecranEtroit", etroit);
    e.classList.toggle("enColonne", etroit);
    const brut = etroit
      ? Math.min(largeur - 2 * rem, 40 * rem)
      : Math.min(zone.clientHeight - 5.6 * rem, largeur - 27.5 * rem);
    e.style.setProperty("--plat", Math.floor(Math.max(200, brut) / 8) * 8 + "px");
  },
  vers(k) {
    return this.prefs().sens === "w" ? k : 63 - k;
  },
  /** Les coups légaux de la pièce choisie (ou aucun si rien n'est choisi ou si la partie est finie). */
  coupsDeLaSelection() {
    if (this.selection == null || this.fin) return [];
    const piece = this.etat.plateau[this.selection];
    if (!piece) return [];
    const regles = this.reglesActives();
    return Moteur.legaux(this.etat, regles, this.selection, regles.tour ? null : Moteur.couleurDe(piece));
  },
  /** Le bouton de la palette qui choisit une pièce à poser (« lettre » : son code FEN). */
  htmlOutilPiece(lettre) {
    const nom = `${NOM_PIECE[lettre.toLowerCase()]} ${lettre === lettre.toUpperCase() ? "blanc" : "noir"}`;
    return html`<button class="${this.outil === lettre ? "on" : ""}" data-outil="${lettre}" title="${nom}">${pieceSvg(lettre)}</button>`;
  },
  /** Les classes CSS d'une case : couleur, dernier coup, sélection, roi en échec, case contrôlée, annotation. */
  classesDeCase(i, contexte) {
    const { placer, roiEchec, ctrl } = contexte;
    const clair = (Moteur.colonneDe(i) + Moteur.rangeeDe(i)) % 2 === 0;
    const dernierCoup = !placer && this.dernier && (this.dernier.depart === i || this.dernier.arrivee === i);
    return [
      "caseEchiquier",
      clair ? "l" : "d",
      dernierCoup ? "der" : "",
      this.selection === i ? "sel" : "",
      roiEchec.includes(i) ? "echec" : "",
      ctrl.has(i) ? "ctrl" : "",
      this.cases.has(i) ? "an-" + this.cases.get(i) : "",
    ]
      .filter(Boolean)
      .join(" ");
  },
  /** Le point (déplacement possible) ou l'anneau (prise) posé sur une case où la pièce choisie peut aller. */
  htmlDuCoupPossible(i, piece, cibles) {
    if (!cibles.has(i)) return "";
    return html`<b class="${piece || cibles.get(i).enPassant ? "marquePrise" : "coupPossible"}"></b>`;
  },
  /** Le code HTML de la case affichée en position k (0 = en haut à gauche) : coordonnées, étoile, pièce, coup possible. */
  htmlDeCase(k, contexte) {
    const { preferences, etat, cibles } = contexte;
    const i = this.vers(k),
      piece = etat.plateau[i],
      colonneAffichee = k % 8,
      rangeeAffichee = Math.floor(k / 8);
    const chiffre =
      preferences.coord && colonneAffichee === 0
        ? html`<i class="coordonnee chiffreRangee">${8 - Moteur.rangeeDe(i)}</i>`
        : "";
    const lettre =
      preferences.coord && rangeeAffichee === 7
        ? html`<i class="coordonnee lettreColonne">${"abcdefgh"[Moteur.colonneDe(i)]}</i>`
        : "";
    const etoile = this.etoiles.has(i) ? html`<span class="etoileObjectif">★</span>` : "";
    const possible = preferences.coups ? this.htmlDuCoupPossible(i, piece, cibles) : "";
    return html`<div class="${this.classesDeCase(i, contexte)}" data-case="${i}">${chiffre}${lettre}
        ${etoile}${piece ? pieceSvg(piece) : ""}${possible}</div>`;
  },
  /** Dessine tout l'échiquier : cases, pièces, coups possibles, flèches, puis les pièces prises et le panneau de
   *  côté. */
  rendre() {
    const plateauHtml = chercher("#zoneEchiquier");
    if (!plateauHtml) return;
    const preferences = this.prefs(),
      etat = this.etat,
      placer = preferences.mode === "placer";
    const coups = placer ? [] : this.coupsDeLaSelection(),
      cibles = new Map(coups.map(coup => [coup.arrivee, coup]));
    const ctrl =
      !placer && preferences.controle && this.selection != null
        ? new Set(Moteur.controle(etat, this.selection))
        : new Set();
    const roiEchec =
      !placer && etat.plateau.some(Boolean)
        ? ["w", "b"].filter(couleur => Moteur.enEchec(etat, couleur)).map(couleur => Moteur.roi(etat, couleur))
        : [];
    const cases = Array.from({ length: 64 }, (_, k) =>
      this.htmlDeCase(k, { preferences, etat, placer, cibles, ctrl, roiEchec })
    );
    poser(
      plateauHtml,
      html`${cases}<svg class="flechesEchiquier" viewBox="0 0 800 800">${this.fleches.map(({ depart, arrivee }) => this.fleche(depart, arrivee))}</svg>${this.attentePromo ? this.htmlPromo() : ""}`
    );
    plateauHtml.querySelectorAll("[data-promotion]").forEach(
      bouton =>
        (bouton.onpointerdown = evenement => {
          evenement.stopPropagation();
          const coup = this.attentePromo;
          this.attentePromo = null;
          this.executer({ ...coup, promo: bouton.dataset.promotion });
        })
    );
    const eff = chercher("#boutonEffacerMarques");
    if (eff) eff.hidden = !this.fleches.length && !this.cases.size;
    this.rendreCaptures();
    this.rendreCote();
  },
  centre(i) {
    const k = this.vers(i);
    return [(k % 8) * 100 + 50, Math.floor(k / 8) * 100 + 50];
  },
  /** Dessine une flèche d'annotation d'une case de départ à une case d'arrivée (code SVG). */
  fleche(depart, arrivee) {
    const [x1, y1] = this.centre(depart),
      [x2, y2] = this.centre(arrivee),
      dx = x2 - x1,
      dy = y2 - y1,
      longueur = Math.hypot(dx, dy),
      unitaireX = dx / longueur,
      unitaireY = dy / longueur;
    const finX = x2 - unitaireX * 30,
      finY = y2 - unitaireY * 30,
      departX = x1 + unitaireX * 22,
      departY = y1 + unitaireY * 22;
    const trait = html`<line x1="${departX}" y1="${departY}" x2="${finX}" y2="${finY}" class="traitFleche"/>`;
    const pointe = html`<path d="M${x2 - unitaireX * 8} ${y2 - unitaireY * 8}L${finX - unitaireY * 24} ${finY + unitaireX * 24}L${finX + unitaireY * 24} ${finY - unitaireX * 24}Z" class="pointeFleche"/>`;
    return html`${trait}${pointe}`;
  },
  /** Le choix de la pièce de promotion, posé près de la case d'arrivée du pion. */
  htmlPromo() {
    const coup = this.attentePromo,
      couleur = Moteur.couleurDe(this.etat.plateau[coup.depart]),
      k = this.vers(coup.arrivee),
      x = k % 8,
      haut = Math.floor(k / 8) < 4;
    const bouton = type =>
      html`<button data-promotion="${type}" title="${NOM_PIECE[type]}">${pieceSvg(couleur === "w" ? type.toUpperCase() : type)}</button>`;
    const boutons = ["q", "r", "b", "n"].map(bouton);
    return html`<div class="choixPromotion" style="left:${x * 12.5}%;${haut ? "top:0" : "bottom:0"}">${boutons}</div>`;
  },
  /** Les pièces prises de chaque couleur (pièces de départ moins pièces restantes ; les promotions ne comptent pas comme prises). */
  piecesPrises() {
    const pris = { w: [], b: [] };
    const depart = Moteur.lireFen(this.init?.fen || Moteur.DEPART).plateau.filter(Boolean),
      actuelles = this.etat.plateau.filter(Boolean);
    for (const couleur of ["w", "b"]) {
      // pièces de la couleur qui ont disparu (promotions comptées à part)
      const compter = pieces => {
        const nombres = {};
        pieces
          .filter(piece => Moteur.couleurDe(piece) === couleur)
          .forEach(piece => (nombres[Moteur.typeDe(piece)] = (nombres[Moteur.typeDe(piece)] || 0) + 1));
        return nombres;
      };
      const auDepart = compter(depart),
        maintenant = compter(actuelles);
      for (const type of ["q", "r", "b", "n", "p"]) {
        let disparues = (auDepart[type] || 0) - (maintenant[type] || 0);
        if (type === "p") {
          const promues = ["q", "r", "b", "n"].reduce(
            (total, autre) => total + Math.max(0, (maintenant[autre] || 0) - (auDepart[autre] || 0)),
            0
          );
          disparues -= promues;
        }
        for (let numero = 0; numero < disparues; numero++) pris[couleur].push(type);
      }
    }
    return pris;
  },
  /** Affiche, de chaque côté de l'échiquier, les pièces prises et l'avantage de matériel. */
  rendreCaptures() {
    const capturesHaut = chercher("#capturesHaut"),
      capturesBas = chercher("#capturesBas");
    if (!capturesHaut || !capturesBas) return;
    if (this.prefs().mode === "placer") {
      poser(capturesHaut, "");
      poser(capturesBas, "");
      return;
    }
    const valeurs = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },
      pris = this.piecesPrises();
    const materiel = couleur =>
        this.etat.plateau
          .filter(piece => piece && Moteur.couleurDe(piece) === couleur)
          .reduce((total, piece) => total + valeurs[Moteur.typeDe(piece)], 0),
      diff = materiel("w") - materiel("b");
    // une ligne de captures : les pièces prises par ce joueur, puis son avance de matériel s'il en a une
    const ligne = (couleur, avance) => {
      const pieces = pris[couleur].map(
        type => html`<span class="pieceCapturee">${pieceSvg(couleur === "w" ? type.toUpperCase() : type)}</span>`
      );
      return html`${pieces}${avance > 0 ? html`<b class="avantageMateriel">+${avance}</b>` : ""}`;
    };
    const bas = this.prefs().sens === "w" ? "w" : "b",
      haut = bas === "w" ? "b" : "w";
    poser(capturesBas, ligne(haut, bas === "w" ? diff : -diff)); // sous l'échiquier : ce que le joueur du bas a pris
    poser(capturesHaut, ligne(bas, bas === "w" ? -diff : diff));
  },
  /* le panneau de côté, avec la partie « robot » quand on joue */
  rendreCote() {
    this.dessinerCote();
    const panneau = chercher("#zonePanneauLateral");
    if (!panneau || this.prefs().mode === "placer") return;
    const ref = chercher(".listeCoups", panneau);
    if (!ref) return;
    poserAvant(ref, this.htmlBot());
    this.brancherBot(panneau);
  },
  /* le rappel des règles de la partie (affiché par « ? ») */
  resumeRegles() {
    const regles = this.reglesActives();
    return [
      regles.tour ? "chacun son tour" : "sans tour",
      regles.doublePas ? "pion : 1 ou 2 cases au départ" : "pion : 1 case",
      regles.roque ? "roque" : "",
      regles.ep ? "prise en passant" : "",
      LIBELLE_PROMOTION[regles.promo] || "promotion au choix",
    ]
      .filter(Boolean)
      .join(" · ");
  },
  /** Le panneau de côté en mode « composer une situation » : palette de pièces, trait, départ, vider, jouer, garder. */
  dessinerComposition(panneau) {
    // la palette des douze pièces, les boutons de la situation, puis leur branchement
    const etat = this.etat;
    const outils = ["K", "Q", "R", "B", "N", "P", "k", "q", "r", "b", "n", "p"];
    poser(
      panneau,
      html`<div class="titreSituation">${ico("composer")} Composer une situation</div>
      <div class="paletteOutils">${outils.map(lettre => this.htmlOutilPiece(lettre))}
        <button class="${this.outil === "*" ? "on" : ""}" data-outil="*" title="Étoile à ramasser"><span class="etoileObjectif">★</span></button>
        <button class="${this.outil === "x" ? "on" : ""}" data-outil="x" title="Gomme : retirer une pièce ou une étoile" aria-label="Gomme">${ico("gomme")}</button>
        <button class="${this.outil === "m" ? "on" : ""}" data-outil="m" title="Main : déplacer les pièces librement (les sortir de l'échiquier pour les enlever)" aria-label="Main">${ico("main")}</button></div>
      <p class="small">Choisissez une pièce, puis cliquez sur les cases. Re-clic : la pièce est retirée.</p>
      <div class="ligneReglage"><span>Trait aux</span><span class="selecteurSegmente"><button class="btn${etat.trait === "w" ? " on" : ""}" data-trait="w">Blancs</button><button class="btn${etat.trait === "b" ? " on" : ""}" data-trait="b">Noirs</button></span></div>
      <div class="rangeeBoutons"><button class="btn" id="boutonDepart">Position de départ</button><button class="btn" id="boutonViderPlateau">Vider</button></div>
      <button class="btn principal boutonJouer" id="boutonJouerSituation">${ico("jouer")} Jouer cette situation</button>
      <button class="btn" id="boutonGarderSituation">${ico("garder")} Garder cette situation…</button>`
    );
    panneau.querySelectorAll("[data-outil]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.outil = bouton.dataset.outil;
          this.rendreCote();
        })
    );
    panneau.querySelectorAll("[data-trait]").forEach(
      bouton =>
        (bouton.onclick = () => {
          this.etat.trait = bouton.dataset.trait;
          this.rendreCote();
        })
    );
    chercher("#boutonDepart", panneau).onclick = () => {
      this.etat = Moteur.lireFen(Moteur.DEPART);
      this.etoiles.clear();
      this.rendre();
    };
    chercher("#boutonViderPlateau", panneau).onclick = () => {
      this.etat = Moteur.lireFen("8/8/8/8/8/8/8/8 w - - 0 1");
      this.etoiles.clear();
      this.rendre();
    };
    chercher("#boutonJouerSituation", panneau).onclick = () => this.versJouer();
    chercher("#boutonGarderSituation", panneau).onclick = () => this.garder();
  },
  /** La ligne « Aux Blancs de jouer », « Échec ! » ou le message de fin de partie. */
  htmlDuTrait(regles, echec) {
    const etat = this.etat;
    if (this.fin) return html`<div class="finDePartie">${this.fin}</div>`;
    if (!regles.tour)
      return html`<div class="traitDuJoueur"><i class="libre"></i>Déplacements libres (sans tour)</div>`;
    return html`<div class="traitDuJoueur"><i data-couleur="${etat.trait}"></i>Aux <b>${etat.trait === "w" ? "Blancs" : "Noirs"}</b> de jouer${echec ? html` · <b class="rouge">Échec !</b>` : ""}</div>`;
  },
  /** La liste des coups joués : deux par ligne (blancs, noirs) avec tour, un par ligne sans tour. */
  htmlListeDesCoups(regles) {
    const sans = this.hist.map(coupJoue => coupJoue.san);
    if (!regles.tour)
      return sans.map(
        (coup, rang) => html`<span class="numeroCoup">${rang + 1}.</span><span class="coupEcrit">${coup}</span>`
      );
    const liste = [];
    const debut = this.init && Moteur.lireFen(this.init.fen).trait === "b" ? 1 : 0,
      lignes = debut ? ["…", ...sans] : sans;
    for (let k = 0; k < lignes.length; k += 2)
      liste.push(
        html`<span class="numeroCoup">${k / 2 + 1}.</span><span>${lignes[k]}</span><span>${lignes[k + 1] || ""}</span>`
      );
    return liste;
  },
  /** Le compteur « ★ 2 / 5 étoiles · 7 coups » des mini-jeux d'étoiles (rien s'il n'y a pas d'étoile). */
  htmlDesEtoiles() {
    const nombreEtoiles = (this.init?.etoiles || []).length,
      nombreCoups = this.hist.length;
    if (!nombreEtoiles) return "";
    return html`<div class="compteEtoiles">★ ${nombreEtoiles - this.etoiles.size} / ${nombreEtoiles} étoiles · ${nombreCoups} coup${nombreCoups > 1 ? "s" : ""}</div>`;
  },
  /** Dessine le panneau de côté : titre, tour de jeu, étoiles, liste des coups et boutons (ou la palette en mode «
   *  composer »). */
  dessinerCote() {
    // le titre et le tour, puis les listes de coups, puis les boutons (ou la palette en mode composer)
    const panneau = chercher("#zonePanneauLateral");
    if (!panneau) return;
    const preferences = this.prefs(),
      regles = preferences.regles,
      situation = this.situation(preferences.situation),
      etat = this.etat;
    if (preferences.mode === "placer") {
      this.dessinerComposition(panneau);
      return;
    }
    const echec = regles.tour && etat.plateau.some(Boolean) && Moteur.enEchec(etat, etat.trait);
    const liste = this.htmlListeDesCoups(regles);
    poser(
      panneau,
      html`<div class="titreSituation">${this.init?.nom || situation.nom}</div>
      ${this.htmlDuTrait(regles, echec)}
      ${this.htmlDesEtoiles()}
      ${situation.aide && !this.init?.nom ? html`<p class="aideSituation">${situation.aide}</p>` : ""}
      <div class="listeCoups" id="zoneListeCoups">${liste.length ? liste : html`<span class="small">Les coups joués s'écrivent ici.</span>`}</div>
      <div class="rangeeBoutons"><button class="btn boutonIcone" id="boutonAnnuler" title="Annuler le dernier coup (flèche ←)" aria-label="Annuler le dernier coup"${this.hist.some(coupJoue => !coupJoue.ancien) ? "" : " disabled"}>${ico("annuler")}</button><button class="btn" id="boutonRecommencer" title="Revenir au début de la situation">${ico("recommencer")} Recommencer</button></div>
`
    );
    chercher("#boutonAnnuler", panneau).onclick = () => this.annuler();
    chercher("#boutonRecommencer", panneau).onclick = () => this.demarrer(this.init);
    const zoneCoups = chercher("#zoneListeCoups", panneau);
    zoneCoups.scrollTop = zoneCoups.scrollHeight;
  },
});

/* =====================================================================
   ÉCHECS — la souris : clic, glisser, clic droit (annotations), coups et fin de partie
   Suite de echecs.js : les fichiers des échecs forment UN seul script (construire.py les pose, dans cet ordre) ; les
   méthodes de ces fichiers complètent l'objet Echecs (Echecs.declarerPartie), donc « this » y est toujours Echecs.
   ===================================================================== */

Echecs.declarerPartie({
  /* ----- souris : clic, glisser, clic droit (annotations) ----- */
  caseSous(x, y) {
    const e = document.elementFromPoint(x, y)?.closest?.(".caseEchiquier");
    return e && chercher("#zoneEchiquier")?.contains(e) ? +e.dataset.case : null;
  },
  /** Branche la souris sur l'échiquier : clic, glisser-déposer, clic droit pour les flèches et les cases colorées. */
  brancherPlateau(plateauHtml) {
    plateauHtml.addEventListener("contextmenu", evenement => evenement.preventDefault());
    plateauHtml.addEventListener("pointerdown", evenement => {
      if (evenement.target.closest(".choixPromotion")) return;
      const i = this.caseSous(evenement.clientX, evenement.clientY);
      if (i == null) return;
      if (evenement.button === 2) {
        this.droit = i;
        return;
      }
      if (evenement.button !== 0) return;
      if (this.attentePromo) {
        this.attentePromo = null;
        this.rendre();
        return;
      }
      this.prefs().mode === "placer" ? this.clicPlacer(i, evenement) : this.clicJouer(i, evenement);
    });
    plateauHtml.addEventListener("pointerup", evenement => {
      if (evenement.button === 2 && this.droit != null) {
        const arrivee = this.caseSous(evenement.clientX, evenement.clientY),
          depart = this.droit;
        this.droit = null;
        if (arrivee == null) return;
        const couleurAnnotation = this.couleurDAnnotation(evenement);
        if (arrivee === depart) {
          this.cases.get(depart) === couleurAnnotation
            ? this.cases.delete(depart)
            : this.cases.set(depart, couleurAnnotation);
        } else {
          const rang = this.fleches.findIndex(fleche => fleche.depart === depart && fleche.arrivee === arrivee);
          rang >= 0 ? this.fleches.splice(rang, 1) : this.fleches.push({ depart, arrivee });
        }
        this.rendre();
      }
    });
  },
  /** La couleur d'une annotation : Maj bleu, Ctrl jaune, Alt vert, sinon rouge. */
  couleurDAnnotation(evenement) {
    if (evenement.shiftKey) return "b";
    if (evenement.ctrlKey) return "j";
    return evenement.altKey ? "v" : "r";
  },
  /** La pièce de cette case peut-elle être déplacée maintenant (pas pendant que le robot joue, bon camp seulement)
   *  ? */
  peutBouger(i) {
    if (this.reflexion || this.botTour()) return false; // le robot réfléchit ou c'est à lui
    const piece = this.etat.plateau[i];
    if (!piece || this.fin) return false;
    return !this.reglesActives().tour || Moteur.couleurDe(piece) === this.etat.trait;
  },
  /** Un clic en mode jeu : jouer un coup vers cette case, ou choisir la pièce, ou tout désélectionner. */
  clicJouer(i, evenement) {
    const coup = this.coupsDeLaSelection().find(candidat => candidat.arrivee === i);
    if (coup) {
      this.coup(coup);
      return;
    }
    if (this.peutBouger(i)) {
      this.effacerAnnot();
      this.selection = i;
      this.rendre();
      this.glisser(i, evenement, arrivee => {
        const coupChoisi = this.coupsDeLaSelection().find(candidat => candidat.arrivee === arrivee);
        if (coupChoisi) this.coup(coupChoisi);
      });
    } else {
      this.selection = null;
      this.effacerAnnot();
      this.rendre();
    }
  },
  /* pièce qui suit la souris */
  glisser(i, evenement, lacher) {
    const sqEl = chercher(`#zoneEchiquier .caseEchiquier[data-case="${i}"]`),
      svgP = sqEl?.querySelector(".pieceEchecs");
    if (!svgP) return;
    const rectangle = sqEl.getBoundingClientRect(),
      fant = svgP.cloneNode(true);
    fant.classList.add("pieceGlissee");
    fant.style.width = fant.style.height = rectangle.width + "px";
    document.body.append(fant);
    svgP.style.opacity = ".35";
    let bouge = false;
    const departX = evenement.clientX,
      departY = evenement.clientY;
    const place = e => {
      fant.style.left = e.clientX - rectangle.width / 2 + "px";
      fant.style.top = e.clientY - rectangle.height / 2 + "px";
    };
    place(evenement);
    fant.style.display = "none";
    /** Fait suivre la souris à la pièce que l'on glisse. */
    const deplacerLaPiece = e => {
      if (!bouge && Math.hypot(e.clientX - departX, e.clientY - departY) > 6) {
        bouge = true;
        fant.style.display = "";
      }
      if (bouge) place(e);
    };
    /** Quand on lâche la pièce : joue le coup si la case d'arrivée est permise, sinon la pièce revient. */
    const finDuGlisser = e => {
      document.removeEventListener("pointermove", deplacerLaPiece);
      document.removeEventListener("pointerup", finDuGlisser);
      document.removeEventListener("pointercancel", finDuGlisser);
      fant.remove();
      svgP.style.opacity = "";
      if (bouge && e.type === "pointerup") {
        const arrivee = this.caseSous(e.clientX, e.clientY);
        if (arrivee !== i) lacher(arrivee);
      }
    };
    document.addEventListener("pointermove", deplacerLaPiece);
    document.addEventListener("pointerup", finDuGlisser);
    document.addEventListener("pointercancel", finDuGlisser);
  },
  /** Joue un coup : propose la promotion au choix si le pion arrive au bout, sinon l'exécute. */
  coup(coup) {
    const regles = this.reglesActives(),
      autres = this.coupsDeLaSelection().filter(candidat => candidat.arrivee === coup.arrivee && candidat.promo);
    if (autres.length) {
      if (regles.promo === "dame") return this.executer({ ...coup, promo: "q" });
      this.attentePromo = { ...coup };
      return this.rendre();
    }
    this.executer(coup);
  },
  /** Exécute un coup : met à jour la position, les étoiles, le son, la fin de partie, l'enregistrement, puis laisse
   *  jouer le robot. */
  executer(coup) {
    const regles = this.reglesActives(),
      etat = this.etat,
      piece = etat.plateau[coup.depart],
      san = Moteur.san(etat, coup, { ...regles, tour: true });
    this.hist.push({ etat, etoiles: new Set(this.etoiles), dernier: this.dernier, san, fin: this.fin });
    this.etat = Moteur.jouer(etat, coup);
    this.dernier = { depart: coup.depart, arrivee: coup.arrivee };
    this.selection = null;
    this.effacerAnnot();
    if (!regles.tour) this.etat.trait = etat.trait; // sans tour : le trait ne change pas
    let gain = false;
    if (this.etoiles.has(coup.arrivee)) {
      this.etoiles.delete(coup.arrivee);
      gain = true;
    }
    son(notesDuCoup(gain, coup));
    this.verifierFin(coup, piece);
    this.sauver();
    this.rendre();
    this.botJouer(); // le robot répond
  },
  /** Les pièces de cette couleur sur l'échiquier. */
  nombreDePieces(couleur) {
    return this.etat.plateau.filter(piece => piece && Moteur.couleurDe(piece) === couleur).length;
  },
  /** La fin d'un mini-jeu : pion arrivé au bout, toutes les étoiles ramassées, plus de pièce adverse. Rend { texte, fete } ou null. */
  finDeMiniJeu(coup, piece, regles) {
    const nombreEtoiles = (this.init?.etoiles || []).length;
    if (
      coup &&
      regles.promo === "victoire" &&
      Moteur.typeDe(piece) === "p" &&
      (Moteur.rangeeDe(coup.arrivee) === 0 || Moteur.rangeeDe(coup.arrivee) === 7)
    )
      return {
        texte: html`${ico("coupe")} Les <b>${Moteur.couleurDe(piece) === "w" ? "Blancs" : "Noirs"}</b> gagnent : un pion est arrivé au bout !`,
        fete: true,
      };
    if (nombreEtoiles && !this.etoiles.size)
      return {
        texte: html`<span class="etoileObjectif">★</span> Toutes les étoiles sont ramassées en <b>${this.hist.length} coup${this.hist.length > 1 ? "s" : ""}</b> !`,
        fete: true,
      };
    return this.finParPlusDePieceAdverse();
  },
  /** Mini-jeu sans roi : le camp qui n'a plus aucune pièce a perdu. Rend { texte, fete } ou null. */
  finParPlusDePieceAdverse() {
    const aucunRoi = ["w", "b"].every(couleur => Moteur.roi(this.etat, couleur) < 0);
    const departAvecDeuxCamps = ["w", "b"].every(couleur =>
      Moteur.lireFen(this.init?.fen || Moteur.DEPART).plateau.some(
        piece => piece && Moteur.couleurDe(piece) === couleur
      )
    );
    if (!aucunRoi || !departAvecDeuxCamps) return null;
    for (const couleur of ["w", "b"])
      if (!this.nombreDePieces(couleur))
        return {
          texte: html`${ico("coupe")} Les <b>${couleur === "w" ? "Noirs" : "Blancs"}</b> gagnent : il n'y a plus de pièce adverse !`,
          fete: true,
        };
    return null;
  },
  /** Le camp qui a le trait n'a aucun coup : mat, pat ou plus de pièce mobile. Rend { texte, fete } ou null. */
  finParManqueDeCoups(regles) {
    const etat = this.etat;
    if (Moteur.legaux(etat, regles).length || !this.nombreDePieces(etat.trait)) return null;
    if (Moteur.enEchec(etat, etat.trait))
      return {
        texte: html`${ico("coupe")} <b>Échec et mat !</b> Les ${etat.trait === "w" ? "Noirs" : "Blancs"} gagnent.`,
        fete: true,
      };
    if (Moteur.roi(etat, etat.trait) >= 0)
      return {
        texte: html`${ico("egal")} <b>Pat</b> : le roi n'est pas en échec mais aucun coup n'est possible. Partie nulle.`,
        fete: false,
      };
    return { texte: html`Les ${etat.trait === "w" ? "Blancs" : "Noirs"} ne peuvent plus bouger.`, fete: false };
  },
  /** Les parties nulles : matériel insuffisant, 50 coups sans prise ni pion, même position trois fois. Rend { texte, fete } ou null. */
  finParNulle() {
    const etat = this.etat;
    const deuxRois = ["w", "b"].every(couleur => Moteur.roi(etat, couleur) >= 0);
    if (deuxRois && Moteur.insuffisant(etat))
      return { texte: html`${ico("egal")} Partie nulle : il ne reste pas assez de pièces pour mater.`, fete: false };
    if (etat.h >= 100)
      return { texte: html`${ico("egal")} Partie nulle : 50 coups sans prise ni mouvement de pion.`, fete: false };
    const cle = Moteur.notationFen(etat, true),
      fois = this.hist.filter(coupJoue => coupJoue.etat && Moteur.notationFen(coupJoue.etat, true) === cle).length + 1;
    if (fois >= 3)
      return { texte: html`${ico("egal")} Partie nulle : la même position est revenue trois fois.`, fete: false };
    return null;
  },
  /** Cherche si la partie est finie (mini-jeu gagné, mat, pat, nulle) et prépare le message de fin. */
  verifierFin(coup, piece) {
    const regles = this.reglesActives();
    this.fin = null;
    const fin =
      this.finDeMiniJeu(coup, piece, regles) ||
      (regles.tour ? this.finParManqueDeCoups(regles) || this.finParNulle() : null);
    if (!fin) return;
    this.fin = fin.texte;
    if (fin.fete) this.fete();
  },
  /** Petite musique de victoire. */
  fete() {
    son([
      [784, 0, 0.15, 0.25],
      [988, 0.15, 0.15, 0.25],
      [1175, 0.3, 0.3, 0.25],
    ]);
  },
  /* annuler : contre le robot, on annule aussi sa réponse (deux coups) */
  annuler() {
    this.arreterBot();
    this.annulerCoup();
    const reglagesRobot = this.bot();
    if (
      reglagesRobot.actif &&
      this.reglesActives().tour &&
      this.etat.trait === reglagesRobot.couleur &&
      this.hist.length &&
      !this.hist.at(-1).ancien
    )
      this.annulerCoup();
    this.rendre();
    this.botJouer();
  },
  /** Reprend le dernier coup joué (position, étoiles, dernier coup) comme avant. */
  annulerCoup() {
    const h = this.hist.at(-1);
    if (!h || h.ancien) return;
    this.hist.pop();
    this.etat = h.etat;
    this.etoiles = h.etoiles;
    this.dernier = h.dernier;
    this.fin = null;
    this.selection = null;
    this.attentePromo = null;
    this.effacerAnnot();
    this.verifierFin();
    this.sauver();
    this.rendre();
  },
});

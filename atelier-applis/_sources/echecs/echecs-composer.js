/* =====================================================================
   ÉCHECS — composer une situation, la barre d'options et les règles du jeu
   Suite de echecs.js : les fichiers des échecs forment UN seul script (construire.py les pose, dans cet ordre) ; les
   méthodes de ces fichiers complètent l'objet Echecs (Echecs.declarerPartie), donc « this » y est toujours Echecs.
   ===================================================================== */

Echecs.declarerPartie({
  /* ----- composer ----- */
  clicPlacer(i, evenement) {
    const outil = this.outil,
      plateau = this.etat.plateau;
    if (outil === "m") {
      if (!plateau[i]) return;
      this.glisser(i, evenement, arrivee => {
        const piece = plateau[i];
        plateau[i] = null;
        if (arrivee != null) {
          plateau[arrivee] = piece;
          this.etoiles.delete(arrivee);
        }
        this.rendre();
      });
      return;
    }
    if (outil === "x") {
      plateau[i] = null;
      this.etoiles.delete(i);
    } else if (outil === "*") {
      this.etoiles.has(i) ? this.etoiles.delete(i) : (this.etoiles.add(i), (plateau[i] = null));
    } else {
      if (plateau[i] === outil) plateau[i] = null;
      else {
        if ((outil === "K" || outil === "k") && plateau.includes(outil)) plateau[plateau.indexOf(outil)] = null; // un seul roi par couleur
        if ((outil === "P" || outil === "p") && (Moteur.rangeeDe(i) === 0 || Moteur.rangeeDe(i) === 7))
          return toast("Un pion ne peut pas être sur la première ou la dernière rangée.", "warn");
        plateau[i] = outil;
        this.etoiles.delete(i);
      }
    }
    this.rendre();
  },
  /** Les droits de roque d'une situation composée : permis seulement si le roi et la tour sont sur leur case de
   *  départ. */
  droitsRoque() {
    const plateau = this.etat.plateau;
    this.etat.roques = {
      K: plateau[60] === "K" && plateau[63] === "R",
      Q: plateau[60] === "K" && plateau[56] === "R",
      k: plateau[4] === "k" && plateau[7] === "r",
      q: plateau[4] === "k" && plateau[0] === "r",
    };
    this.etat.caseEnPassant = null;
  },
  /** Passe du mode « composer » au mode « jouer » avec la situation composée, si elle est possible. */
  versJouer() {
    this.droitsRoque();
    const adv = this.etat.trait === "w" ? "b" : "w";
    if (this.reglesActives().tour && Moteur.enEchec(this.etat, adv))
      return toast("Position impossible : le roi qui ne joue pas est déjà en échec.", "warn");
    this.regler(x => (x.mode = "jouer"));
    this.demarrer({
      fen: Moteur.notationFen(this.etat),
      etoiles: [...this.etoiles].map(Moteur.nomDeCase),
      nom: "Situation composée",
    });
    this.rendreBarre();
  },
  /** Garde la situation composée sous un nom, pour la retrouver dans la liste des situations. */
  async garder() {
    const nom = await Dialogue.saisir({
      titre: "Garder cette situation",
      aide: "Elle apparaîtra dans la liste « Situation », avec les règles actuelles.",
      placeholder: "Ex. : La tour et les 3 étoiles",
      libelleValider: "Garder",
    });
    if (!nom?.trim()) return;
    this.droitsRoque();
    const id = "p" + Date.now().toString(36),
      regles = this.reglesActives();
    this.regler(x => {
      x.perso = [
        ...x.perso,
        {
          id,
          nom: nom.trim(),
          fen: Moteur.notationFen(this.etat),
          etoiles: [...this.etoiles].map(Moteur.nomDeCase),
          regles: { ...regles },
        },
      ];
      x.situation = id;
    });
    toast(`Situation « ${nom.trim()} » gardée.`);
    this.rendreBarre();
    this.rendreCote();
  },
  /** Supprime une situation gardée, après confirmation, et revient à la partie complète. */
  async supprimerPerso() {
    const preferences = this.prefs(),
      situationPerso = preferences.perso.find(situation => situation.id === preferences.situation);
    if (!situationPerso) return;
    const confirme = await Dialogue.confirmer({
      titre: "Supprimer cette situation ?",
      texte: `« ${situationPerso.nom} » sera retirée de la liste « Vos situations ».`,
      libelleValider: "Supprimer",
    });
    if (!confirme) return;
    this.regler(x => (x.perso = x.perso.filter(situation => situation.id !== situationPerso.id)));
    this.charger("depart");
    this.rendreBarre();
  },
  /* ----- canevas commun des applis de Glacis (20 novembre 2026) : les modes, les règles (réglages) sont dans
     l'en-tête, c'est-à-dire la barre de menus de Glacis (ou l'en-tête de la page ouverte seule) ; la ligne d'options
     porte la situation et l'affichage à gauche, les actions à droite ----- */
  choisirMode(id) {
    if (id === this.prefs().mode) return;
    if (id === "jouer") return this.versJouer();
    this.arreterBot();
    this.regler(y => (y.mode = "placer"));
    this.selection = null;
    this.attentePromo = null;
    this.rendreBarre();
    this.rendre();
  },
  /** Les situations composées par l'utilisateur, en groupe de la liste déroulante (rien s'il n'y en a pas). */
  htmlSituationsPerso() {
    const preferences = this.prefs();
    if (!preferences.perso.length) return "";
    const choix = preferences.perso.map(
      situationPerso =>
        html`<option value="${situationPerso.id}"${situationPerso.id === preferences.situation ? " selected" : ""}>${situationPerso.nom}</option>`
    );
    return html`<optgroup label="Vos situations">${choix}</optgroup>`;
  },
  /** Dessine la barre de commandes : situation, mode, aides à cocher, retourner l'échiquier, règles. */
  rendreBarre() {
    const zoneOptions = chercher("#options"),
      zoneDroite = chercher("#droite");
    if (!zoneOptions) return;
    const preferences = this.prefs(),
      situationChoisie = preferences.situation,
      perso = preferences.perso.some(situationPerso => situationPerso.id === situationChoisie);
    Canevas.mode(preferences.mode);
    poser(
      zoneOptions,
      html`<label class="canevasGroupe"><span class="canevasNomGroupe">Situation</span><select class="canevasListe" id="choixSituation"><optgroup label="Situations">${Object.entries(
        ECH_SITUATIONS
      ).map(
        ([cle, definition]) =>
          html`<option value="${cle}"${cle === situationChoisie ? " selected" : ""}>${definition.nom}</option>`
      )}</optgroup>
        ${this.htmlSituationsPerso()}</select></label>
      ${perso ? html`<button type="button" class="canevasBouton" id="boutonRetirer" title="Retirer cette situation de « Vos situations »">Retirer</button>` : ""}
      <span class="canevasGroupe"><span class="canevasNomGroupe">Afficher</span>
        <label class="canevasPastille"><input type="checkbox" id="caseCoupsPossibles"${preferences.coups ? " checked" : ""}>coups possibles</label>
        <label class="canevasPastille" title="Les cases que la pièce choisie attaque"><input type="checkbox" id="caseControlees"${preferences.controle ? " checked" : ""}>cases contrôlées</label>
        <label class="canevasPastille"><input type="checkbox" id="caseCoordonnees"${preferences.coord ? " checked" : ""}>coordonnées</label></span>`
    );
    poser(
      zoneDroite,
      html`<button type="button" class="canevasBouton" id="boutonEffacerMarques" title="Effacer les flèches et les cases colorées (clic droit sur l'échiquier pour en tracer)"${this.fleches.length || this.cases.size ? "" : " hidden"}>${ico("fermer")} Flèches</button>
      <button type="button" class="canevasBouton" id="boutonRetourner" title="Tourner l'échiquier (voir du côté des Noirs)">${ico("retourner")} Retourner l'échiquier</button>`
    );
    chercher("#choixSituation", zoneOptions).onchange = evenement => {
      this.charger(evenement.target.value);
      this.rendreBarre();
    };
    chercher("#boutonRetirer", zoneOptions)?.addEventListener("click", () => this.supprimerPerso());
    /** Branche une case à cocher d'aide : le réglage est gardé et l'échiquier redessiné. */
    const caseACocher = (id, k) =>
      (chercher(id, zoneOptions).onchange = evenement => {
        this.regler(x => (x[k] = evenement.target.checked));
        this.rendre();
      });
    caseACocher("#caseCoupsPossibles", "coups");
    caseACocher("#caseControlees", "controle");
    caseACocher("#caseCoordonnees", "coord");
    chercher("#boutonRetourner", zoneDroite).onclick = () => {
      this.regler(x => (x.sens = x.sens === "w" ? "b" : "w"));
      this.rendre();
    };
    chercher("#boutonEffacerMarques", zoneDroite).onclick = () => {
      this.effacerAnnot();
      this.rendre();
    };
  },
  /** La fenêtre des règles de la partie (chacun son tour, roque, prise en passant, promotion). */
  async dialogueRegles() {
    // la fenêtre montre les règles actuelles ; si on valide, la partie reprend avec les nouvelles
    const regles = this.reglesActives();
    const reponse = await Dialogue.ouvrir(
      html`<h3>Règles du jeu</h3><p class="small">Activez les règles au fur et à mesure qu'elles sont apprises. L'échec, le mat et le pat s'appliquent dès que les deux rois sont sur l'échiquier.</p>
      <div class="listeRegles">
        <label><input type="checkbox" id="regleTourParTour"${regles.tour ? " checked" : ""}><span><b>Chacun son tour</b> <span class="small">(décoché : on déplace les pièces librement, pour les exercices)</span></span></label>
        <label><input type="checkbox" id="regleDoublePas"${regles.doublePas ? " checked" : ""}><span><b>Le pion peut avancer de 2 cases</b> à son premier coup</span></label>
        <label><input type="checkbox" id="regleEnPassant"${regles.ep ? " checked" : ""}><span><b>Prise en passant</b></span></label>
        <label><input type="checkbox" id="regleRoque"${regles.roque ? " checked" : ""}><span><b>Roque</b></span></label>
        <label class="ligne"><b>Pion arrivé au bout</b> <select id="reglePromotion"><option value="choix"${regles.promo === "choix" ? " selected" : ""}>il se transforme : on choisit la pièce</option><option value="dame"${regles.promo === "dame" ? " selected" : ""}>il devient une dame</option><option value="victoire"${regles.promo === "victoire" ? " selected" : ""}>il fait gagner la partie (mini-jeu)</option></select></label>
      </div>
      <p class="conseilClicDroit">Clic droit sur l'échiquier : une case colorée (clic sur place) ou une flèche (en glissant). Avec Maj : bleu, Ctrl : jaune, Alt : vert. Flèche ← : annuler le dernier coup.</p>
      <div class="basDialogue"><button type="button" class="canevasBouton" data-annuler>Annuler</button><button type="button" class="canevasBouton validation" data-valider>Appliquer</button></div>`,
      (boite, fermer) => {
        chercher("[data-annuler]", boite).onclick = () => fermer(null);
        chercher("[data-valider]", boite).onclick = () =>
          fermer({
            tour: chercher("#regleTourParTour", boite).checked,
            doublePas: chercher("#regleDoublePas", boite).checked,
            ep: chercher("#regleEnPassant", boite).checked,
            roque: chercher("#regleRoque", boite).checked,
            promo: chercher("#reglePromotion", boite).value,
          });
      }
    );
    if (!reponse) return;
    this.arreterBot();
    this.regler(x => (x.regles = reponse));
    this.selection = null;
    this.verifierFin();
    this.sauver();
    this.rendre();
    this.botJouer();
  },
  /** Raccourcis clavier : flèche gauche ou Ctrl+Z annule, Échap désélectionne ; rend true si la touche a servi. */
  touche(evenement) {
    if (document.querySelector("dialog[open]") || evenement.target.closest?.("input, select, textarea")) return false;
    if (
      this.prefs().mode === "jouer" &&
      (evenement.key === "ArrowLeft" ||
        ((evenement.ctrlKey || evenement.metaKey) && evenement.key.toLowerCase() === "z"))
    ) {
      this.annuler();
      return true;
    }
    if (evenement.key === "Escape" && (this.selection != null || this.attentePromo)) {
      this.selection = null;
      this.attentePromo = null;
      this.rendre();
      return true;
    }
    return false;
  },
});
